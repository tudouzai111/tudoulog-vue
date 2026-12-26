# 土豆博客（tudoulog）

一个用 **Vue 3 + Vite** 构建的纯静态 Markdown 博客系统模板：文章放进 `src/articles/` 就会自动发现并生成动态路由，支持代码高亮（亮暗双主题）、标签分类、全文搜索、深色模式、RSS 订阅，以及可选的浏览/点赞统计、AI 总结和网页版内容后台。

> 这是一个「开箱即用的空博客」模板：仓库里只有一篇示例文章和占位图片，按 **[使用指南（GUIDE.md）](./GUIDE.md)** 改成你自己的即可。

## 主要功能

- ✨ Vue 3 + TypeScript + Vite 7
- 📝 Markdown 文章支持（构建期自动提取 frontmatter 元数据、摘要、阅读时长）
- 🌗 浅色 / 深色 / 跟随系统 三态色彩模式
- 🌈 Shiki 双主题代码高亮 + 代码复制按钮
- 🏷️ 文章标签管理与筛选（含「AI 辅助」伪标签样式）
- 🔍 全文搜索（Pagefind，Ctrl + K）、分页、文章目录导航
- 🧭 上一篇/下一篇导航、相关文章、阅读进度条、图片点击放大
- 🤖 AI 总结（OpenAI 兼容接口，流式输出 + Markdown 渲染 + 本地缓存）
- 📊 浏览量与点赞（Cloudflare Pages Functions + D1，可选）
- 🎨 三套主色主题（青绿 / 粉 / 紫）+ 响应式设计，支持 prefers-reduced-motion
- 📮 RSS 订阅（rss.xml）、sitemap.xml、robots.txt 自动生成
- ✍️ 可选 Sveltia CMS 网页后台（GitHub OAuth，免服务器）

## 技术栈

- Vue 3.5 + Vue Router 5
- Vite 7 + TypeScript 5.9
- vite-plugin-vue-markdown（Markdown 转 Vue 组件）
- Shiki（代码高亮，双主题）
- github-markdown-css（文章排版）
- Pagefind（构建期生成的全文搜索索引）
- Cloudflare Pages Functions + D1（统计与 AI 总结代理，可选）

## 快速开始

确保已安装 Node.js (>=20.19.0) 和 pnpm：

```bash
pnpm install
pnpm dev       # http://localhost:5173
pnpm build     # 类型检查 + 构建 + 生成 Pagefind 搜索索引
pnpm preview   # 本地预览 dist/（不含 functions 接口）
```

## 三步改成你自己的博客

1. **改站点信息**：`src/constants/site.ts`（域名/标题/作者/简介）、`src/constants/social.ts`、`src/views/AboutPage.vue`、`src/views/HomePage.vue`、`index.html` 与 `public/img/`（图标/头像）；后台再改 `public/admin/config.yml`。
2. **写文章**：在 `src/articles/` 下新建 `.md` 文件，文件名即文章 ID；在 `src/words/` 下可以发短动态（每条一个 md）。
3. **部署上线**：推荐 **Cloudflare Pages**（构建命令 `pnpm build`，输出目录 `dist`），也可以走自带的 GitHub Actions 部署到 GitHub Pages。

完整步骤（包括统计 D1 建表、AI 总结环境变量、Sveltia CMS + OAuth Worker 配置、常见问题）见 **[GUIDE.md](./GUIDE.md)**。

## 文章书写约定

```markdown
---
title: '文章标题'
date: '2026-01-01'
tags: ['Vue', 'Markdown', '博客']
excerpt: '文章摘要（不填时自动截取正文开头）'
coverImage: 'coverImage.webp'
---

正文内容……
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | ✅ | 文章标题 |
| `date` | ✅ | 发布日期 `YYYY-MM-DD` |
| `tags` | | 标签数组 |
| `excerpt` | | 摘要（列表 / RSS 展示） |
| `coverImage` | | 封面图文件名（图片放 `public/img/cover/`） |
| `updated` | | 更新日期 `YYYY-MM-DD` |
| `draft` | | `true` 时不发布、不进构建产物与搜索索引 |
| `ai` | | `true` 时显示「AI 辅助」徽章 |

正文图片放 `public/img/`，用根路径引用：`![说明](/img/xxx.webp)`。

## 项目结构

```
├── build/              # 构建期插件（文章元数据、RSS/sitemap、dev AI 代理）
├── functions/          # Cloudflare Pages Functions（浏览量/点赞、AI 总结）
├── public/             # 静态资源（图片、图标、CMS 后台 admin/）
├── scripts/            # 手动运维脚本（图片转 WebP、孤儿图检测）
├── src/
│   ├── articles/       # Markdown 文章
│   ├── words/          # 废话（微型博客，每条一个 md）
│   ├── components/     # 组件
│   ├── composables/    # 组合式函数
│   ├── constants/      # 站点配置、主题常量
│   ├── router/         # 路由
│   ├── styles/         # 样式
│   ├── utils/          # 工具函数
│   └── views/          # 页面
├── GUIDE.md            # 详细使用指南
└── .github/workflows/  # GitHub Pages 自动部署
```

## License

- **源码**采用 **MIT License**，详见 `LICENSE`。
- **博客文章内容**（`src/articles/` 下的 Markdown 示例）采用 **CC BY-NC 4.0**，详见 `LICENSE-CC-BY-NC.md`；替换成你自己的内容后不受此限制。
