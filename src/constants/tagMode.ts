/** 模式：select=可选中，navigate=点击跳转，readonly=只读 */
export const TAG_MODE = {
  SELECT: 'select',
  NAVIGATE: 'navigate',
  READONLY: 'readonly',
} as const

export type TagMode = (typeof TAG_MODE)[keyof typeof TAG_MODE]
export const TAG_MODE_DEFAULT: TagMode = TAG_MODE.SELECT
