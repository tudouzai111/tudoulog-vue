<script lang="ts" setup>
import { onErrorCaptured, provide, ref } from 'vue'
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

// 错误边界：子组件渲染抛错时 Vue 会中断整棵树渲染，页面直接变成一片空白。
// 在根组件兜住并换成提示页，错误细节打到控制台方便排查。
const hasError = ref(false)

onErrorCaptured((error, _instance, info) => {
  console.error('[tudoulog] 渲染出错：', error, info)
  hasError.value = true
  return false
})

const reload = () => window.location.reload()
</script>
<template>
  <div class="app">
    <div v-if="hasError" class="app-error">
      <p class="app-error-title">页面出错了</p>
      <p class="app-error-hint">刷新通常能恢复；如果反复出现，可以把控制台里的报错发出来排查。</p>
      <button class="app-error-btn" type="button" @click="reload">刷新页面</button>
    </div>
    <router-view v-else />
  </div>
</template>

<style scoped>
.app-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-sm);
  min-height: 100vh;
  padding: var(--spacing-lg);
  text-align: center;
}

.app-error-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--dark-gray);
}

.app-error-hint {
  margin: 0;
  max-width: 32rem;
  color: var(--mid-gray);
}

.app-error-btn {
  margin-top: var(--spacing);
  padding: 0.5rem 1.25rem;
  font: inherit;
  font-weight: 600;
  color: #fff;
  background: var(--main);
  border: none;
  border-radius: var(--border-radius-sm);
  cursor: pointer;
}
</style>
