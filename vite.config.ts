import { fileURLToPath, URL } from 'node:url'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import { defineConfig, loadEnv, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import Markdown from 'vite-plugin-vue-markdown'
import {
  bundledLanguages,
  createHighlighter,
  type BuiltinLanguage,
  type Highlighter,
  type ShikiTransformer,
} from 'shiki'
import { articlePlugin } from './build/articlePlugin'
import { devAiApiPlugin } from './build/devAi'
import { devStatsApiPlugin } from './build/devStats'
import { readImageSize } from './build/imageSize'
import { createSlugger } from './src/utils/slugify'
import { SITE_URL } from './src/constants/site'

// index.html 里的 og:url / canonical / og:image 与 src/constants/site.ts 保持单一来源，
// 换域名只改 site.ts，index.html 里的 %SITE_URL% 占位符构建期整体替换
function siteMetaHtmlPlugin(): Plugin {
  return {
    name: 'tudou-site-meta-html',
    transformIndexHtml(html) {
      return html.replaceAll('%SITE_URL%', SITE_URL)
    },
  }
}

// 给代码块注入复制按钮（点击行为由文章详情页统一代理）
function copyButtonTransformer(): ShikiTransformer {
  return {
    name: 'tudou-copy-button',
    pre(node) {
      this.addClassToHast(node, 'shiki-has-copy')
      node.children.push({
        type: 'element',
        tagName: 'button',
        properties: {
          class: 'shiki-copy-btn',
          type: 'button',
          'aria-label': '复制代码',
        },
        children: [{ type: 'text', value: '复制' }],
      })
    },
  }
}

// 扫描文章里的代码围栏，收集实际用到的语言，避免构建时加载全部语法
function collectArticleLangs(): BuiltinLanguage[] {
  const articlesDir = fileURLToPath(new URL('./src/articles', import.meta.url))
  const langSet = new Set<string>(['text'])
  for (const file of readdirSync(articlesDir)) {
    if (!file.endsWith('.md')) continue
    const raw = readFileSync(join(articlesDir, file), 'utf8')
    for (const match of raw.matchAll(/^```(\S+)/gm)) {
      langSet.add(match[1]!)
    }
  }
  return [...langSet].filter((lang): lang is BuiltinLanguage => lang in bundledLanguages)
}

// 构建期为标题生成 id 和悬停锚点，运行时目录直接复用同一 slugify（src/utils/slugify.ts）

// 构建期为标题生成 id 和悬停锚点，运行时目录直接复用
/* eslint-disable @typescript-eslint/no-explicit-any */
function headingAnchorPlugin(md: any) {
  // markdown-it 实例跨文件复用，重名计数必须按"篇"重置：
  // 否则第二篇文章里的同名标题会接着第一篇的序号变成 xxx-1
  let nextSlug = createSlugger()
  md.core.ruler.push('tudou-reset-heading-slugs', () => {
    nextSlug = createSlugger()
  })

  const defaultOpen =
    md.renderer.rules.heading_open ||
    ((tokens: any, idx: any, options: any, env: any, self: any) =>
      self.renderToken(tokens, idx, options))

  md.renderer.rules.heading_open = (
    tokens: any,
    idx: any,
    options: any,
    env: any,
    self: any,
  ) => {
    const token = tokens[idx]
    if (!token.attrGet('id')) {
      const inline = tokens[idx + 1]
      const text = (inline?.children ?? [])
        .filter((c: any) => c.type === 'text' || c.type === 'code_inline')
        .map((c: any) => c.content)
        .join('')
      token.attrSet('id', nextSlug(text))
    }
    return defaultOpen(tokens, idx, options, env, self)
  }

  md.renderer.rules.heading_close = (
    tokens: any,
    idx: any,
    options: any,
    env: any,
    self: any,
  ) => {
    // heading_close 的 token 流为 [heading_open, inline, heading_close]，open 在 idx-2
    const open = tokens[idx - 2]
    const id = open?.attrGet?.('id')
    const tag = tokens[idx].tag
    if (id && ['h1', 'h2', 'h3', 'h4'].includes(tag)) {
      return `<a class="heading-anchor" href="#${id}" aria-label="跳转到此标题">#</a>${self.renderToken(tokens, idx, options)}`
    }
    return self.renderToken(tokens, idx, options)
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// 构建期读取本地图片的实际尺寸，给正文 <img> 注入 width/height（浏览器下载图片
// 前就能锁定占位，消除多图文章的版面跳动），并统一挂 lazy/async。只处理根路径
// /img/**（对应 public/img/ 下的真实文件）；外链图没有本地文件可查，原样输出。
/* eslint-disable @typescript-eslint/no-explicit-any */
function imageSizePlugin(rootDir: string) {
  return (md: any) => {
    const defaultRender =
      md.renderer.rules.image ||
      ((tokens: any, idx: any, options: any, env: any, self: any) =>
        self.renderToken(tokens, idx, options))

    md.renderer.rules.image = (
      tokens: any,
      idx: any,
      options: any,
      env: any,
      self: any,
    ) => {
      const token = tokens[idx]
      const src = token.attrGet('src') ?? ''
      if (src.startsWith('/img/')) {
        const size = readImageSize(join(rootDir, 'public', src))
        if (size) {
          token.attrSet('width', String(size.width))
          token.attrSet('height', String(size.height))
        }
        // 文章图片几乎都在首屏之下：懒加载 + 异步解码，正文先渲染不等图
        token.attrSet('loading', 'lazy')
        token.attrSet('decoding', 'async')
      }
      return defaultRender(tokens, idx, options, env, self)
    }
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export default defineConfig(async ({ mode }) => {
  // 项目根目录：articlePlugin 扫描 src/articles、图片尺寸插件映射 public/img 共用
  const rootDir = fileURLToPath(new URL('.', import.meta.url))
  // 读取 .env / .env.local 等文件里的全部环境变量（前缀为空），供 dev 的 AI 代理使用
  const env = loadEnv(mode, rootDir, '')
  const highlighter: Highlighter = await createHighlighter({
    themes: ['github-light', 'one-dark-pro'],
    langs: collectArticleLangs(),
  })

  return {
    base: '/',
    plugins: [
      articlePlugin(rootDir),
      // dev 环境的 /api/stats 内存实现（preview/线上仍走 functions/api/stats.ts）
      devStatsApiPlugin(),
      // dev 环境的 /api/ai/summary（复用 functions/api/ai/summary.ts，密钥从 .env.local 读）
      devAiApiPlugin(env),
      siteMetaHtmlPlugin(),
      vue({
        include: [/\.vue$/, /\.md$/], // 让 Vue 处理 .md 文件
      }),
      vueDevTools(),
      Markdown({
        markdownItOptions: {
          html: true,
          linkify: true,
          typographer: true,
          // Shiki 双主题：单份 HTML 同时带亮/暗两套行内颜色，暗色走 CSS 变量
          highlight(code, lang) {
            const realLang = (lang && lang in bundledLanguages ? lang : 'text') as BuiltinLanguage
            try {
              return highlighter.codeToHtml(code, {
                lang: realLang,
                themes: { light: 'github-light', dark: 'one-dark-pro' },
                defaultColor: 'light',
                transformers: [copyButtonTransformer()],
              })
            } catch {
              return `<pre class="shiki"><code>${escapeHtml(code)}</code></pre>`
            }
          },
        },
        markdownItUses: [
          headingAnchorPlugin,
          // 本地图片注入真实宽高 + 懒加载（外链图没有文件可查，自动跳过）
          imageSizePlugin(rootDir),
          // 自定义链接渲染器，使外部链接在新标签页中打开
          /* eslint-disable @typescript-eslint/no-explicit-any */
          (md: any) => {
            const defaultRender =
              md.renderer.rules.link_open ||
              ((tokens: any, idx: any, options: any, env: any, self: any) => {
                return self.renderToken(tokens, idx, options)
              })

            md.renderer.rules.link_open = (
              tokens: any,
              idx: any,
              options: any,
              env: any,
              self: any,
            ) => {
              const hrefIndex = tokens[idx].attrIndex('href')
              if (hrefIndex >= 0) {
                const href = tokens[idx].attrs[hrefIndex][1]
                // 判断是否为外部链接（以 http:// 或 https:// 开头）
                if (/^https?:\/\//.test(href)) {
                  // 添加 target="_blank" 和 rel="noopener noreferrer"
                  tokens[idx].attrSet('target', '_blank')
                  tokens[idx].attrSet('rel', 'noopener noreferrer')
                }
              }
              return defaultRender(tokens, idx, options, env, self)
            }
          },
          /* eslint-enable @typescript-eslint/no-explicit-any */
        ],
        frontmatter: true,
        exportFrontmatter: true,
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    // 构建优化
    build: {
      // 代码分割
      rollupOptions: {
        output: {
          manualChunks: {
            // 将 vendor 代码分离
            vendor: ['vue', 'vue-router'],
          },
        },
      },
    },
  }
})

function escapeHtml(code: string): string {
  return code
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
