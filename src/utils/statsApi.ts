/**
 * 文章浏览量 / 点赞接口的统一客户端。
 *
 * 线上由 Cloudflare Pages Function（functions/api/stats.ts）提供，本地 dev 由
 * build/devStats.ts 提供内存实现，两边契约一致：
 * - GET  ?slug=<id>       → { [slug]: { views, likes } }
 * - GET  ?slugs=a,b,c     → { a: {...}, b: {...} }（未请求过的 slug 不出现）
 * - POST { slug, action } → { views, likes }
 *
 * 之前列表页与详情页各写一套 fetch，失败策略也不一致（一个首次失败就永久隐藏、
 * 一个退避重试三次）。现在只在这一处定义请求与错误语义，策略由调用方决定。
 */

export interface ArticleStats {
  views: number
  likes: number
}

export type StatsAction = 'view' | 'like'

const ENDPOINT = '/api/stats'
// 与线上 Function 的批量上限保持一致，超出部分服务端会静默丢弃
export const STATS_BATCH_LIMIT = 50

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, init)
  if (!res.ok) throw new Error(`stats api ${res.status}`)
  return res
}

/** 单篇查询；服务端没这行记录时返回 0/0 */
export async function fetchStats(slug: string): Promise<ArticleStats> {
  const res = await request(`${ENDPOINT}?slug=${encodeURIComponent(slug)}`)
  const data = (await res.json()) as Record<string, ArticleStats>
  return data[slug] ?? { views: 0, likes: 0 }
}

/** 批量查询；返回结果只包含服务端存在的 slug，调用方自行兜底 */
export async function fetchStatsBatch(slugs: string[]): Promise<Record<string, ArticleStats>> {
  const ids = [...new Set(slugs.filter(Boolean))].slice(0, STATS_BATCH_LIMIT)
  if (!ids.length) return {}
  const query = ids.map(encodeURIComponent).join(',')
  const res = await request(`${ENDPOINT}?slugs=${query}`)
  return (await res.json()) as Record<string, ArticleStats>
}

/** 计数自增（浏览 / 点赞），返回自增后的最新值 */
export async function sendStatsAction(slug: string, action: StatsAction): Promise<ArticleStats> {
  const res = await request(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ slug, action }),
  })
  return (await res.json()) as ArticleStats
}

/** 线性退避重试：详情页的统计不该因为一次网络抖动就整块消失 */
export async function fetchStatsWithRetry(slug: string, attempts = 3): Promise<ArticleStats> {
  let lastError: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await fetchStats(slug)
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 800 * (i + 1)))
    }
  }
  throw lastError
}
