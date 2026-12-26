import type { Plugin } from 'vite'
import { onRequestPost } from '../functions/api/ai/summary'

/**
 * 开发环境的 /api/ai/summary 适配层。
 *
 * 直接复用 Cloudflare Pages Function（functions/api/ai/summary.ts）的实现，
 * 把 Vite 加载到的环境变量（.env.local）和 Node 请求桥接成 Web Request/Response，
 * 这样 dev 与线上跑的是同一份 prompt、模型配置和流式解析，不会两边行为漂移。
 */
export function devAiApiPlugin(env: Record<string, string>): Plugin {
  const aiEnv = {
    AI_API_KEY: env.AI_API_KEY || undefined,
    AI_BASE_URL: env.AI_BASE_URL || undefined,
    AI_MODEL: env.AI_MODEL || undefined,
  }

  return {
    name: 'tudou-dev-ai-api',
    configureServer(server) {
      server.middlewares.use('/api/ai/summary', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: 'method not allowed' }))
          return
        }

        const chunks: Buffer[] = []
        const controller = new AbortController()
        // 浏览器中途关闭页面/取消请求时，一并中止上游模型请求，避免白烧 token
        res.on('close', () => {
          if (!res.writableEnded) controller.abort()
        })

        req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
        req.on('end', () => {
          const request = new Request('http://dev.local/api/ai/summary', {
            method: 'POST',
            headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
            body: Buffer.concat(chunks).toString('utf8'),
            signal: controller.signal,
          })

          void onRequestPost({ request, env: aiEnv })
            .then(async (response) => {
              if (res.destroyed) return
              res.statusCode = response.status
              response.headers.forEach((value, key) => res.setHeader(key, value))
              if (!response.body) {
                res.end()
                return
              }
              const reader = response.body.getReader()
              try {
                for (;;) {
                  const { done, value } = await reader.read()
                  if (done) break
                  if (res.destroyed) {
                    await reader.cancel()
                    return
                  }
                  res.write(Buffer.from(value))
                }
              } catch {
                // 客户端断开或上游流中断：结束响应即可，前端会按未完成状态提示重试
              }
              if (!res.writableEnded) res.end()
            })
            .catch((error) => {
              console.error('[tudou-ai] dev 适配层异常：', error)
              if (!res.headersSent) {
                res.statusCode = 500
                res.setHeader('content-type', 'application/json; charset=utf-8')
                res.end(JSON.stringify({ error: 'AI 服务内部错误' }))
              } else if (!res.writableEnded) {
                res.end()
              }
            })
        })
        req.on('error', () => {
          if (!res.headersSent) {
            res.statusCode = 400
            res.setHeader('content-type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: 'request stream error' }))
          }
        })
      })
    },
  }
}
