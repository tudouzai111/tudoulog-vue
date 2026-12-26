/**
 * AI 摘要的 Markdown 渲染器（按需加载 markdown-it）。
 *
 * - 只有点开「AI 总结」并收到内容后才会加载 markdown-it 的独立 chunk，
 *   不拖累文章详情页首屏；
 * - html: false 关闭原始 HTML，模型输出里的标签只会被转义显示，避免注入；
 * - 链接统一新标签页打开并带 noopener noreferrer。
 */
async function createRenderer() {
  const { default: MarkdownIt } = await import('markdown-it')
  const md = new MarkdownIt({
    html: false,
    linkify: true,
    breaks: true,
  })
  md.renderer.rules.link_open = (tokens, idx, options, _env, self) => {
    tokens[idx]!.attrSet('target', '_blank')
    tokens[idx]!.attrSet('rel', 'noopener noreferrer')
    return self.renderToken(tokens, idx, options)
  }
  return md
}

type MarkdownRenderer = Awaited<ReturnType<typeof createRenderer>>

let renderer: MarkdownRenderer | null = null
let loading: Promise<MarkdownRenderer> | null = null

async function getRenderer(): Promise<MarkdownRenderer> {
  if (renderer) return renderer
  if (!loading) {
    loading = createRenderer().then((md) => {
      renderer = md
      return md
    })
  }
  return loading
}

export async function renderAiMarkdown(markdown: string): Promise<string> {
  if (!markdown) return ''
  const md = await getRenderer()
  return md.render(markdown)
}
