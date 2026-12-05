/**
 * 文章浏览量与点赞接口（Cloudflare Pages Functions）
 * GET  /api/stats?slug=<文章id>          → { views, likes }
 * POST /api/stats  { slug, action }      → 自增后返回 { views, likes }
 *
 * 依赖 Cloudflare Pages 项目里绑定的 D1 数据库（变量名 DB），
 * 建表语句见 README 或下方注释：
 * CREATE TABLE IF NOT EXISTS stats (
 *   slug TEXT PRIMARY KEY,
 *   views INTEGER NOT NULL DEFAULT 0,
 *   likes INTEGER NOT NULL DEFAULT 0
 * );
 */

interface StatsRow {
  views: number
  likes: number
}

interface D1PreparedStatement {
  first<T = StatsRow>(): Promise<T | null>
  all<T = StatsRow>(): Promise<{ results: T[] | null }>
  run(): Promise<unknown>
}

interface D1DatabaseLike {
  prepare(query: string): {
    bind(...values: unknown[]): D1PreparedStatement
  }
}

interface FunctionContext {
  request: Request
  env: { DB: D1DatabaseLike }
}

function json(data: object, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

// GET 允许边缘缓存一分钟：列表页卡片会批量拉一遍，rating 变化容忍 60s 延迟，
// 换来把高频查询挡在 D1 之外（POST 不带缓存头，保证写入结果实时可见）
const CACHEABLE = { 'cache-control': 'public, max-age=60' }

// 刷量防护：同一 IP 对同一篇文章的同一动作，60 秒内只接受一次。
// 用边缘 Cache API 计数而不是加 D1 表——线上无需做 schema 迁移。
// 缓存是 best-effort（可能被驱逐），所以挡得住脚本、挡不住刻意绕过；
// 任何异常都放行，绝不让限流逻辑本身把计数接口打挂。
const RATE_LIMIT_SECONDS = 60

interface CacheLike {
  match(request: Request): Promise<Response | undefined>
  put(request: Request, response: Response): Promise<void>
}

function edgeCache(): CacheLike | undefined {
  // Cloudflare Workers 的 caches.default。这里用 unknown 收窄而不能直接引用全局 caches：
  // 本项目没装 @cloudflare/workers-types，tsconfig.node.json 只带 node 类型
  const storage = (globalThis as unknown as { caches?: { default?: CacheLike } }).caches
  return storage?.default
}

async function isRateLimited(request: Request, slug: string, action: string): Promise<boolean> {
  try {
    const cache = edgeCache()
    if (!cache) return false
    const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
    const key = new Request(
      `https://ratelimit.tudoulog.invalid/${action}/${ip}/${encodeURIComponent(slug)}`,
    )
    if (await cache.match(key)) return true
    await cache.put(
      key,
      new Response('1', { headers: { 'cache-control': `max-age=${RATE_LIMIT_SECONDS}` } }),
    )
    return false
  } catch {
    return false
  }
}

async function readStats(db: D1DatabaseLike, slug: string): Promise<StatsRow> {
  const row = await db.prepare('SELECT views, likes FROM stats WHERE slug = ?')
    .bind(slug)
    .first<StatsRow>()
  return { views: row?.views ?? 0, likes: row?.likes ?? 0 }
}

export async function onRequestGet(context: FunctionContext): Promise<Response> {
  const url = new URL(context.request.url)
  const slug = url.searchParams.get('slug')
  const slugs = url.searchParams.get('slugs')
  if (!slug && !slugs) return json({ error: 'slug or slugs is required' }, 400)
  try {
    // 批量模式：?slugs=a,b,c → { a: {views,likes}, ... }（列表卡片用）
    if (!slug) {
      const ids = slugs!
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 50)
      if (!ids.length) return json({})
      const placeholders = ids.map(() => '?').join(',')
      const { results } = await context.env.DB.prepare(
        `SELECT slug, views, likes FROM stats WHERE slug IN (${placeholders})`,
      )
        .bind(...ids)
        .all<StatsRow & { slug: string }>()
      const out: Record<string, StatsRow> = {}
      for (const row of results ?? []) out[row.slug] = { views: row.views, likes: row.likes }
      return json(out, 200, CACHEABLE)
    }
    return json({ [slug]: await readStats(context.env.DB, slug) }, 200, CACHEABLE)
  } catch {
    return json({ error: 'database unavailable' }, 500)
  }
}

export async function onRequestPost(context: FunctionContext): Promise<Response> {
  let body: { slug?: string; action?: string }
  try {
    body = (await context.request.json()) as { slug?: string; action?: string }
  } catch {
    return json({ error: 'invalid json' }, 400)
  }
  const { slug, action } = body
  if (!slug || (action !== 'view' && action !== 'like')) {
    return json({ error: 'slug and action (view|like) are required' }, 400)
  }
  const column = action === 'view' ? 'views' : 'likes'
  if (await isRateLimited(context.request, slug, action)) {
    return json({ error: 'too many requests' }, 429)
  }
  try {
    await context.env.DB.prepare(
      `INSERT INTO stats (slug, ${column}) VALUES (?, 1)
       ON CONFLICT(slug) DO UPDATE SET ${column} = ${column} + 1`,
    )
      .bind(slug)
      .run()
    // 不带 CACHEABLE：写入后的结果必须实时可见
    return json(await readStats(context.env.DB, slug))
  } catch {
    return json({ error: 'database unavailable' }, 500)
  }
}
