/**
 * 文章 AI 总结接口（Cloudflare Pages Function，dev 由 build/devAi.ts 复用同一实现）
 *
 * POST /api/ai/summary
 *   body: { id?: string, title: string, content: string }
 *   → 200 text/plain（流式返回纯文本摘要，前端边收边显示）
 *   → 4xx/5xx application/json { error }
 *
 * 说明：
 * - 调用任意 OpenAI 兼容的 /chat/completions 接口，只在这里拼 prompt，
 *   前端不接触密钥与第三方地址；换模型只改环境变量。
 * - 必须配置环境变量 AI_API_KEY；AI_BASE_URL / AI_MODEL 可选。
 *   AI_MODEL 支持用逗号配置备选链（如 `glm-4.7-flash,glm-4-flash-250414`），
 *   前一个限流/不可用时自动尝试下一个。
 *   Cloudflare Pages：项目 Settings → Environment variables；
 *   本地 dev：.env.local（参考 .env.example）。
 */

interface AiEnv {
  AI_API_KEY?: string
  AI_BASE_URL?: string
  AI_MODEL?: string
}

interface FunctionContext {
  request: Request
  env: AiEnv
}

// 默认接智谱 BigModel 的免费模型；glm-4.7-flash 高峰期常报 429/1305（模型整体访问量过大），
// 备选 glm-4-flash-250414 同样是官方免费模型且非思考模式，响应更稳
const DEFAULT_BASE_URL = 'https://open.bigmodel.cn/api/paas/v4'
const DEFAULT_MODEL = 'glm-4.7-flash,glm-4-flash-250414'

// 正文送进模型的上限：21 篇里最长的文章也在这个范围内，避免异常输入烧 token
const MAX_CONTENT_CHARS = 20000
const MAX_TITLE_CHARS = 200
// 摘要输出上限（max_tokens），3-5 条要点足够
const MAX_OUTPUT_TOKENS = 600
// 单个模型遇到限流/5xx 时的退避间隔；配置了多个模型时直接切下一个，不原地等
const RETRY_DELAYS_MS = [1200, 2500]
const MODEL_CHAIN_LIMIT = 5

const SYSTEM_PROMPT = [
  '你是中文技术博客的阅读助手。请用 3-5 条要点概括这篇文章的核心内容，帮助读者快速判断是否值得细读。',
  '要求：',
  '- 用简洁的中文，每条一点，以「- 」开头',
  '- 优先概括主题、要解决的问题、关键步骤或结论',
  '- 直接输出摘要正文，不要寒暄、不要复述标题、不要编造文中没有的信息',
].join('\n')

function json(data: object, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function resolveChatCompletionsUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  return trimmed.endsWith('/chat/completions') ? trimmed : `${trimmed}/chat/completions`
}

function resolveModels(raw?: string): string[] {
  const models = (raw?.trim() || DEFAULT_MODEL)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
  return [...new Set(models)].slice(0, MODEL_CHAIN_LIMIT)
}

function buildMessages(title: string, content: string) {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `标题：${title}\n\n正文：\n${content}` },
  ]
}

function buildRequestBody(model: string, title: string, content: string) {
  const payload: Record<string, unknown> = {
    model,
    messages: buildMessages(title, content),
    stream: true,
    temperature: 0.3,
    max_tokens: MAX_OUTPUT_TOKENS,
  }
  // 智谱 GLM-4.7 / GLM-5 系列默认开启思考模式：推理内容走 reasoning_content，
  // 会先把 max_tokens 耗光导致 content 为空（页面表现为「模型没有返回内容」）。
  // 摘要用不到思考链，显式关闭；其他厂商模型不发这个字段，避免不认识报错。
  if (/^glm-(?:4\.[67]|5)/i.test(model)) {
    payload.thinking = { type: 'disabled' }
  }
  return payload
}

interface UpstreamFailure {
  status: number
  detail: string
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 408 || status >= 500
}

function describeFailure(failure: UpstreamFailure | undefined): string {
  if (!failure) return '模型服务暂时不可用，请稍后重试'
  const { status, detail } = failure
  if (status === 401 || status === 403) return '模型服务鉴权失败，请检查 AI_API_KEY'

  let code = ''
  let message = ''
  try {
    const parsed = JSON.parse(detail) as {
      error?: { code?: string | number; message?: string } | string
      message?: string
    }
    if (typeof parsed.error === 'object' && parsed.error) {
      code = String(parsed.error.code ?? '')
      message = parsed.error.message ?? ''
    } else if (typeof parsed.error === 'string') {
      message = parsed.error
    } else if (typeof parsed.message === 'string') {
      message = parsed.message
    }
  } catch {
    // 非 JSON 错误体，按状态码兜底
  }

  if (status === 429) {
    if (code === '1305' || /访问量过大|繁忙|overload|busy/i.test(message)) {
      return '免费模型当前访问量过大（高峰期拥堵），已自动切换备选/重试仍失败，请稍等片刻再点重试'
    }
    return '模型服务限流或额度不足，请稍后重试'
  }
  if (status === 0) return '模型服务连接失败，请稍后重试'
  if (status === 502) return '模型没有返回有效内容，请稍后重试'
  return `模型服务请求失败（HTTP ${status}）`
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

const decoder = new TextDecoder()
const encoder = new TextEncoder()

// 从一段 SSE 文本里抽取 delta.content；只取 content，推理模型的 reasoning_content 不算摘要
function extractSseDeltas(raw: string): { text: string; error: string } {
  let text = ''
  let error = ''
  for (const rawLine of raw.split('\n')) {
    const line = rawLine.replace(/\r$/, '')
    if (!line.startsWith('data:')) continue
    const payload = line.slice(5).trim()
    if (!payload || payload === '[DONE]') continue
    try {
      const parsed = JSON.parse(payload) as {
        choices?: { delta?: { content?: string | null } }[]
        error?: { code?: string | number; message?: string } | string
      }
      if (parsed.error) {
        error =
          typeof parsed.error === 'string'
            ? parsed.error
            : (parsed.error.message ?? String(parsed.error.code ?? 'unknown error'))
      }
      const delta = parsed.choices?.[0]?.delta?.content
      if (typeof delta === 'string') text += delta
    } catch {
      // 单行解析失败不影响后续内容
    }
  }
  return { text, error }
}

interface SseHead {
  text: string
  error: string
  /** 已读未拆完的半行 */
  buffer: string
  reader: ReadableStreamDefaultReader<Uint8Array>
  done: boolean
}

// 预读上游流直到出现第一段正文（或流结束）：
// 用来识别「HTTP 200 但 content 为空 / SSE 里报错」的情况，便于切换备选模型。
async function readSseHead(body: ReadableStream<Uint8Array>): Promise<SseHead> {
  const reader = body.getReader()
  let buffer = ''
  let text = ''
  let error = ''

  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      buffer += decoder.decode()
      if (buffer) {
        const parsed = extractSseDeltas(buffer)
        text += parsed.text
        error ||= parsed.error
        buffer = ''
      }
      return { text, error, buffer, reader, done: true }
    }
    buffer += decoder.decode(value, { stream: true })
    const lastNewline = buffer.lastIndexOf('\n')
    if (lastNewline < 0) continue
    const complete = buffer.slice(0, lastNewline + 1)
    buffer = buffer.slice(lastNewline + 1)
    const parsed = extractSseDeltas(complete)
    text += parsed.text
    error ||= parsed.error
    if (text || error) return { text, error, buffer, reader, done: false }
  }
}

// 把预读到的第一段文本和剩余流拼回一条纯文本流
function continueTextStream(head: SseHead): ReadableStream<Uint8Array> {
  let buffer = head.buffer
  let finished = head.done
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (head.text) controller.enqueue(encoder.encode(head.text))
    },
    async pull(controller) {
      try {
        for (;;) {
          if (finished) {
            controller.close()
            return
          }
          const { done, value } = await head.reader.read()
          if (done) {
            finished = true
            buffer += decoder.decode()
            const parsed = extractSseDeltas(buffer)
            buffer = ''
            if (parsed.text) {
              controller.enqueue(encoder.encode(parsed.text))
              return
            }
            controller.close()
            return
          }
          buffer += decoder.decode(value, { stream: true })
          const lastNewline = buffer.lastIndexOf('\n')
          if (lastNewline < 0) continue
          const complete = buffer.slice(0, lastNewline + 1)
          buffer = buffer.slice(lastNewline + 1)
          const parsed = extractSseDeltas(complete)
          if (parsed.text) {
            controller.enqueue(encoder.encode(parsed.text))
            return
          }
        }
      } catch (error) {
        controller.error(error)
      }
    },
    cancel(reason) {
      return head.reader.cancel(reason)
    },
  })
}

// 非流式 / 忽略 stream:true 的兼容实现：读出完整 JSON 的 content
async function readJsonContent(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as {
      choices?: { message?: { content?: string | null } }[]
    }
    return data.choices?.[0]?.message?.content?.trim() ?? ''
  } catch {
    return ''
  }
}

export async function handleAiSummary(request: Request, env: AiEnv): Promise<Response> {
  const apiKey = env.AI_API_KEY?.trim()
  if (!apiKey) {
    return json(
      {
        error:
          'AI 未配置：请设置环境变量 AI_API_KEY（本地写入 .env.local，线上配在 Pages 环境变量）',
      },
      503,
    )
  }

  let body: { title?: unknown; content?: unknown }
  try {
    body = (await request.json()) as { title?: unknown; content?: unknown }
  } catch {
    return json({ error: 'invalid json' }, 400)
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, MAX_TITLE_CHARS) : ''
  const content = typeof body.content === 'string' ? body.content.trim() : ''
  if (!content) return json({ error: 'content is required' }, 400)

  const baseUrl = env.AI_BASE_URL?.trim() || DEFAULT_BASE_URL
  const models = resolveModels(env.AI_MODEL)
  const url = resolveChatCompletionsUrl(baseUrl)
  const trimmedContent = content.slice(0, MAX_CONTENT_CHARS)

  let result:
    | { kind: 'stream'; head: SseHead; model: string }
    | { kind: 'text'; text: string }
    | null = null
  const failures: UpstreamFailure[] = []

  outer: for (const model of models) {
    // 只配了一个模型时，同一模型按退避间隔重试（429/5xx 常是瞬时拥堵）；
    // 配了备选链时每个模型只试一次，失败立刻切下一个，避免在拥堵模型上干等
    const attempts = models.length === 1 ? RETRY_DELAYS_MS.length + 1 : 1
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (attempt > 0) await sleep(RETRY_DELAYS_MS[attempt - 1] ?? 2500)
      if (request.signal.aborted) return new Response(null, { status: 499 })

      let res: Response
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(buildRequestBody(model, title, trimmedContent)),
          signal: request.signal,
        })
      } catch (error) {
        if (request.signal.aborted) return new Response(null, { status: 499 })
        console.error(`[tudou-ai] 请求模型 ${model} 失败：`, error)
        failures.push({ status: 0, detail: String(error) })
        if (models.length === 1) continue
        continue outer
      }

      if (!res.ok) {
        // 不把上游的鉴权细节原样吐给前端，只在日志里保留排错线索
        const detail = (await res.text().catch(() => '')).slice(0, 2000)
        failures.push({ status: res.status, detail })
        console.error(`[tudou-ai] 模型 ${model} 返回 ${res.status}：${detail.slice(0, 500)}`)
        // 鉴权失败是全局问题（同一把 key），换模型没意义
        if (res.status === 401 || res.status === 403) break outer
        // 不可重试的 4xx（如模型名不存在）直接换下一个模型
        if (!isRetryableStatus(res.status)) break
        continue
      }

      const contentType = res.headers.get('content-type') ?? ''
      if (!contentType.includes('text/event-stream')) {
        const text = await readJsonContent(res)
        if (text) {
          result = { kind: 'text', text }
          break outer
        }
        failures.push({ status: 502, detail: 'empty non-stream response' })
        console.error(`[tudou-ai] 模型 ${model} 返回 200 但 content 为空`)
        continue
      }

      if (!res.body) {
        failures.push({ status: 502, detail: 'empty stream body' })
        continue
      }

      try {
        const head = await readSseHead(res.body)
        if (head.text) {
          result = { kind: 'stream', head, model }
          break outer
        }
        // HTTP 200 但一行正文都没有：常见于思考模型把 max_tokens 全花在 reasoning_content，
        // 或上游把错误塞进 SSE。记录后切换备选模型
        failures.push({ status: 502, detail: head.error || 'empty stream content' })
        console.error(
          `[tudou-ai] 模型 ${model} 流式返回无正文${head.error ? `：${head.error.slice(0, 300)}` : ''}`,
        )
        await head.reader.cancel().catch(() => {})
      } catch (error) {
        if (request.signal.aborted) return new Response(null, { status: 499 })
        failures.push({ status: 0, detail: String(error) })
        console.error(`[tudou-ai] 读取模型 ${model} 流失败：`, error)
      }
    }
  }

  if (!result) {
    if (request.signal.aborted) return new Response(null, { status: 499 })
    const failure =
      failures.find((f) => f.status === 401 || f.status === 403) ??
      failures.find((f) => f.status === 429) ??
      failures[failures.length - 1]
    const message = describeFailure(failure)
    return json({ error: message }, failure?.status === 429 ? 429 : 502)
  }

  if (result.kind === 'text') {
    return new Response(result.text, {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    })
  }

  // 记一笔实际命中的模型，排查备选链是否生效（不打印正文与密钥）
  if (models.length > 1) console.log(`[tudou-ai] 摘要使用模型 ${result.model}`)

  return new Response(continueTextStream(result.head), {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  })
}

export async function onRequestPost(context: FunctionContext): Promise<Response> {
  return handleAiSummary(context.request, context.env)
}
