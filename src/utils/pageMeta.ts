import { SITE_AUTHOR, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '@/constants/site'

/**
 * 页面级 meta 同步（document.title / description / canonical / Open Graph）。
 *
 * 站点是 SPA，index.html 里的 og:* 与 canonical 是首页的静态值，路由切换时只有
 * document.title 会变——结果是所有文章页的规范地址都指向首页（搜索引擎会当成重复内容），
 * 分享到社交平台时卡片也是首页的标题和描述。详情页用这里把标签改成文章自己的。
 *
 * 局限：客户端改 meta 只对会渲染 JS 的爬虫（如 Googlebot）有效，
 * 微信 / Twitter 这类不执行 JS 的抓取器仍然拿到首页卡片——那需要在服务端按 bot UA
 * 返回预渲染 HTML（可复用 build/articlePlugin.ts 产出的 dist/_index/<id>.html）。
 */

export interface PageMeta {
  title: string
  description: string
  /** 站内路径，如 /article/hello */
  path: string
  /** 站内路径或绝对地址；不填则用默认分享图 */
  image?: string
}

const DEFAULT_IMAGE = '/img/tudou.png'

const DEFAULT_META: PageMeta = {
  title: `${SITE_TITLE} - ${SITE_AUTHOR}的个人博客`,
  description: SITE_DESCRIPTION,
  path: '/',
  image: DEFAULT_IMAGE,
}

const absolute = (path: string) => (path.startsWith('http') ? path : SITE_URL + path)

function setContent(selector: string, value: string) {
  document.head.querySelector(selector)?.setAttribute('content', value)
}

function setTags(meta: PageMeta) {
  const url = absolute(meta.path)
  setContent('meta[name="description"]', meta.description)
  setContent('meta[property="og:title"]', meta.title)
  setContent('meta[property="og:description"]', meta.description)
  setContent('meta[property="og:url"]', url)
  setContent('meta[property="og:image"]', absolute(meta.image ?? DEFAULT_IMAGE))
  document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', url)
}

/** 进入某个页面时调用：标题与全部 meta 一起改 */
export function applyPageMeta(meta: PageMeta): void {
  document.title = meta.title
  setTags(meta)
}

/**
 * 离开页面时恢复默认标签。
 * 故意不动 document.title：组件卸载发生在 router.afterEach 之后，
 * 路由守卫此时已经把目标页的标题设好了，这里覆盖掉会出错。
 */
export function resetPageMeta(): void {
  setTags(DEFAULT_META)
}
