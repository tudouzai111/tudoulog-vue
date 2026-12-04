import type { InjectionKey, Ref } from 'vue'

/**
 * 主色主题（与深浅色模式无关，两者独立叠加）。
 * 带 label 是为了让选择器不必再写 `theme === 'teal' ? '青绿' : ...` 这种三元链。
 */
export const THEMES = [
  { id: 'teal', label: '青绿' },
  { id: 'pink', label: '粉色' },
  { id: 'purple', label: '紫色' },
] as const

export type Theme = (typeof THEMES)[number]['id']

export const DEFAULT_THEME: Theme = 'teal'
export const THEME_STORAGE_KEY = 'theme'

export interface ThemeContext {
  activeTheme: Ref<Theme>
  setTheme: (theme: Theme) => void
}

/** 具名注入键：字符串 key + `as` 断言在 provide 缺失时会静默变成 undefined */
export const THEME_KEY: InjectionKey<ThemeContext> = Symbol('tudou-theme')

export function isTheme(value: unknown): value is Theme {
  return THEMES.some((theme) => theme.id === value)
}
