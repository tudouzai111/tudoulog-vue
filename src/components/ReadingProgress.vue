<script lang="ts" setup>
import { ref } from 'vue'
import { useScrollListener } from '@/composables/useScrollListener'

// 独立组件而不是内联在 ArticleDetail：进度百分比每帧都变，
// 内联会让整个详情页（模板很大）跟着重渲染，拆出来后只有这 3px 的条子更新
const progress = ref(0)

const update = () => {
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  progress.value = max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0
}

useScrollListener(update, update)
</script>

<template>
  <div aria-hidden="true" class="reading-progress" :style="{ width: progress + '%' }" />
</template>

<style scoped>
/* 固定在视口最顶端（高于吸顶导航） */
.reading-progress {
  position: fixed;
  top: 0;
  left: 0;
  height: 3px;
  background: var(--main);
  z-index: 50;
  pointer-events: none;
}
</style>
