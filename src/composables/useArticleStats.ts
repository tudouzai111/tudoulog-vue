import { reactive } from 'vue'
import { fetchStatsBatch, type ArticleStats } from '@/utils/statsApi'

/** 列表卡片用的统计结构（保留旧名字，避免调用方大改） */
export type CardStats = ArticleStats

// 模块级缓存：列表页/首页共享，已加载过的 slug 不再重复请求
const statsMap = reactive<Record<string, ArticleStats>>({})
// D1 不可用（未绑定/接口故障）时置为 true，本会话不再重试，卡片静默隐藏统计。
// 批量接口一次失败通常意味着后端整体不可用，逐个重试只会放大请求量；
// 详情页的 ArticleStats 走单篇接口，那边才做退避重试。
let unavailable = false

// 用 hasOwnProperty 而不是 `in`：后者会命中原型链（文章 id 叫 toString 就中招了）
const hasStats = (id: string) => Object.prototype.hasOwnProperty.call(statsMap, id)

export function useArticleStats() {
  async function loadStats(ids: string[]) {
    if (unavailable) return
    const missing = [...new Set(ids.filter((id) => id && !hasStats(id)))]
    if (!missing.length) return
    try {
      const data = await fetchStatsBatch(missing)
      for (const [slug, stats] of Object.entries(data)) statsMap[slug] = stats
      // 没查到的 slug 记为 0，避免下次列表翻页又发起同样的请求
      for (const id of missing) if (!hasStats(id)) statsMap[id] = { views: 0, likes: 0 }
    } catch {
      unavailable = true
    }
  }

  return { statsMap, loadStats }
}
