<script lang="ts" setup>
import { provide, ref } from 'vue'
import {
  DEFAULT_THEME,
  isTheme,
  THEME_KEY,
  THEME_STORAGE_KEY,
  type Theme,
} from '@/constants/theme.ts'

function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (isTheme(saved)) return saved
  } catch {
    // 隐私模式下 localStorage 不可用，落到默认主题
  }
  return DEFAULT_THEME
}

const activeTheme = ref<Theme>(readStoredTheme())

// 应用主题：只覆盖 --main 系列变量，三套主色本身仍由 styles/global.css 定义
const applyTheme = (theme: Theme) => {
  const root = document.documentElement
  root.style.setProperty('--main', `var(--${theme})`)
  root.style.setProperty('--main-light', `var(--${theme}-light)`)
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 存储失败不影响本次会话
  }
  activeTheme.value = theme
}

// 在 setup 顶层同步执行（原先是 onMounted）：挂载后再切会让首屏先闪一下默认青色。
// index.html 的内联脚本已做同一件事，这里是状态对齐 + 内联脚本被拦时的兜底。
applyTheme(activeTheme.value)

provide(THEME_KEY, {
  activeTheme,
  setTheme: applyTheme,
})
</script>
<template>
  <div class="app">
    <router-view />
  </div>
</template>
