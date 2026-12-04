/**
 * 站点静态页面路径，供路由注册与构建期 sitemap 共用。
 *
 * 单独成文件是因为 build/articlePlugin.ts 在 Node 环境执行，
 * 不能 import src/router/index.ts（那份会执行 createWebHistory、访问 window）。
 * 新增页面时在这里加一行，路由与 sitemap 同时生效，不会再漏。
 */
export const STATIC_PAGES = ['/', '/article', '/archive', '/word', '/about'] as const

export type StaticPage = (typeof STATIC_PAGES)[number]
