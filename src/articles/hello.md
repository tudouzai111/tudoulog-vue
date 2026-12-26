---
title: '欢迎使用土豆博客'
date: '2026-01-01'
tags: ['Vue', 'Markdown', '博客']
excerpt: '一个纯静态 Markdown 博客的示例文章：把 Markdown 放进目录，就能自动生成页面、搜索索引与 RSS。'
coverImage: 'coverImage.webp'
---

欢迎使用土豆博客！这是一篇示例文章，用来演示 frontmatter、代码高亮、目录导航和搜索索引。部署前你可以直接修改或删除它，换成自己的第一篇博客。

## 为什么是纯静态博客

土豆博客基于 **Vue 3 + Vite**，构建时扫描 `src/articles/*.md` 自动生成文章路由、RSS、sitemap 和 Pagefind 全文搜索索引，不需要服务器和数据库。

## 写文章只需要三步

1. 在 `src/articles/` 下新建一个 `.md` 文件（文件名就是文章 ID）；
2. 填好 `title`、`date` 等 frontmatter；
3. 提交并推送，剩下的交给自动部署。

```markdown
---
title: '文章标题'
date: '2026-02-22'
tags: ['学习', '笔记']
excerpt: '一句话摘要'
coverImage: 'coverImage.webp'
---

正文内容……
```

## 下一步

- 修改 `src/constants/site.ts` 换成你的站点信息；
- 把 `public/img/tudou.png` 和 `public/img/tudouzai.webp` 换成你的图标和头像；
- 阅读项目根目录的 `GUIDE.md`，按步骤部署到 Cloudflare Pages，启用搜索、统计、AI 总结和网页后台。
