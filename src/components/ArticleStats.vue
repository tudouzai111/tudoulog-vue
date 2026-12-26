<script lang="ts" setup>
import { ref, watch } from 'vue'
import { fetchStatsWithRetry, sendStatsAction } from '@/utils/statsApi'
import IconEye from '@/components/icons/IconEye.vue'
import IconHeart from '@/components/icons/IconHeart.vue'

const props = defineProps<{ slug: string }>()

// 接口不可用（D1 未配置/构建未部署）时整个组件保持隐藏
const available = ref(false)
const views = ref(0)
const likes = ref(0)
const liked = ref(false)

const storageKey = (prefix: string, slug: string) => `${prefix}:${slug}`

// 竞态守卫：快速切换文章时，先发出的请求可能后返回，别把旧数据写到新文章上
let requestId = 0

// 文章之间跳转时本组件会被复用（布局层按路由名做 key），所以不能只在 onMounted 取一次：
// slug 一变就重置状态重新拉取
async function load(slug: string) {
  if (!slug) return
  const id = ++requestId
  available.value = false
  views.value = 0
  likes.value = 0
  liked.value = false

  try {
    const stats = await fetchStatsWithRetry(slug)
    if (id !== requestId) return
    views.value = stats.views
    likes.value = stats.likes
    available.value = true
    liked.value = localStorage.getItem(storageKey('liked', slug)) === '1'
  } catch {
    return
  }

  // 浏览计数失败只影响计数，不隐藏整个组件；同一会话内同篇只计一次
  const viewKey = storageKey('viewed', slug)
  if (sessionStorage.getItem(viewKey) === '1') return
  sessionStorage.setItem(viewKey, '1')
  try {
    const after = await sendStatsAction(slug, 'view')
    if (id === requestId) views.value = after.views
  } catch {
    // 忽略
  }
}

watch(() => props.slug, (slug) => void load(slug), { immediate: true })

async function like() {
  if (liked.value) return
  const slug = props.slug
  liked.value = true
  localStorage.setItem(storageKey('liked', slug), '1')
  likes.value += 1 // 乐观更新
  try {
    const after = await sendStatsAction(slug, 'like')
    views.value = after.views
    likes.value = after.likes
  } catch {
    liked.value = false
    localStorage.removeItem(storageKey('liked', slug))
    likes.value -= 1
  }
}
</script>

<template>
  <span v-if="available" class="article-interactions">
    <span class="interaction-item" title="浏览量">
      <IconEye />
      {{ views }}
    </span>
    <button
      :class="{ liked }"
      aria-label="点赞"
      class="interaction-item like-btn"
      type="button"
      @click="like"
    >
      <IconHeart :filled="liked" />
      {{ likes }}
    </button>
  </span>
</template>

<style scoped>
.article-interactions {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-sm);
  color: var(--mid-gray);
  font-size: 0.8125rem;
}

.interaction-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.interaction-item svg {
  width: 15px;
  height: 15px;
}

.like-btn {
  border: none;
  background: none;
  padding: 2px 4px;
  border-radius: 6px;
  cursor: pointer;
  font: inherit;
  color: inherit;
  transition: var(--transition-fast);
}

.like-btn:hover {
  color: var(--pink);
  background: color-mix(in srgb, var(--pink) 12%, transparent);
}

.like-btn.liked {
  color: var(--pink);
  font-weight: 600;
}
</style>
