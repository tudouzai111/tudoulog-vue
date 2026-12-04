<script lang="ts" setup>
// 点赞图标：filled 用于已点赞（实心）状态
withDefaults(defineProps<{ filled?: boolean }>(), { filled: false })
</script>

<template>
  <svg
    aria-hidden="true"
    :fill="filled ? 'currentColor' : 'none'"
    stroke="currentColor"
    stroke-width="2"
    viewBox="0 0 24 24"
  >
    <path
      d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
    />
  </svg>
</template>
