<script setup lang="ts">
import { useLoadingBar } from '@/composables/useLoadingBar'
const { progress, visible } = useLoadingBar()
</script>

<template>
  <div
    aria-hidden="true"
    class="loading-bar"
    :class="{ visible }"
    :style="{ width: `${progress * 100}%` }"
  />
</template>

<style scoped>
.loading-bar {
  position: fixed;
  top: 0;
  left: 0;
  height: 3px;
  width: 0;
  background: var(--main);
  z-index: 9999;
  opacity: 0;
  /* 宽度由 JS 逐帧推进（每 120ms 走一小步），这里只负责把离散跳变抹平；
     完成时从当前值平滑冲到 100%，不再出现"归零重跑" */
  transition:
    width 0.2s ease-out,
    opacity 0.3s;
}

.loading-bar.visible {
  opacity: 1;
}
</style>
