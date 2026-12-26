# 土豆博客使用指南

土豆博客是一个**纯静态 Markdown 博客系统**：用 Vue 3 + Vite 构建，文章写进 `src/articles/` 就能自动发现、生成路由、RSS、sitemap 和站内搜索索引。没有数据库也能跑，部署到 Cloudflare Pages 或 GitHub Pages 都是零成本方案。

> 这份指南按“从零搭一个自己的博客”的顺序写，跟着做一遍大约 30 分钟（不含部署等待时间）。

---

## 目录

1. [你需要准备什么](#1-你需要准备什么)
2. [本地跑起来](#2-本地跑起来)
3. [改成你自己的站点信息](#3-改成你自己的站点信息)
4. [写文章和废话](#4-写文章和废话)
5. [图片与封面](#5-图片与封面)
6. [部署到 Cloudflare Pages（推荐）](#6-部署到-cloudflare-pages推荐)
7. [部署到 GitHub Pages（可选）](#7-部署到-github-pages可选)
8. [浏览量与点赞（D1 数据库，可选）](#8-浏览量与点赞d1-数据库可选)
9. [AI 总结（可选）](#9-ai-总结可选)
10. [内容管理后台 CMS（可选）](#10-内容管理后台-cms可选)
11. [本地开发与常用命令](#11-本地开发与常用命令)
12. [常见问题](#12-常见问题)
13. [项目结构与约定](#13-项目结构与约定)
14. [License](#14-license)

---

## 1. 你需要准备什么

- **Node.js**：`^20.19.0 || >=22.12.0`（推荐 22 LTS）
- **pnpm**：`npm i -g pnpm`（仓库用 pnpm 9 验证）
- **Git** 和一个代码托管账号（GitHub；国内可再同步一份 Gitee）
- 可选：
  - Cloudflare 账号（部署、浏览量/点赞 D1、AI 总结代理）
  - 智谱开放平台等模型 API Key（AI 总结）
  - GitHub OAuth App + Cloudflare Worker（网页版 CMS 后台）

---

## 2. 本地跑起来

推荐在 GitHub 打开模板仓库后先点 **Fork** 创建自己的仓库（以后模板更新可以点 **Sync fork** 一键同步）；Fork 完再克隆自己的仓库（把地址换成你自己的）：

```bash
git clone https://github.com/<你的用户名>/tudoulog-vue.git
cd tudoulog-vue

# 2. 安装依赖
pnpm install

# 3. 启动开发服务器
pnpm dev
```

打开 <http://localhost:5173> 就能看到博客了。

构建生产版本：

```bash
pnpm build     # 类型检查 + 打包 + 生成 Pagefind 搜索索引
pnpm preview   # 本地预览 dist/
```

> 注意：`pnpm preview` 不会运行 `functions/` 下的接口，浏览量和点赞会自动隐藏、AI 总结会提示未配置，这是预期行为；线上 Cloudflare Pages 会正常提供。

---

## 3. 改成你自己的站点信息

所有个人化配置都集中在这几个地方，按顺序改一遍即可：

| 位置                      | 改什么                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/constants/site.ts`   | `SITE_URL`（你的最终域名）、`SITE_TITLE`、`SITE_AUTHOR`、`SITE_DESCRIPTION`                          |
| `src/constants/social.ts` | GitHub / Gitee / 邮箱等社交链接                                                                      |
| `src/views/AboutPage.vue` | 关于页的介绍、项目地址、联系方式                                                                     |
| `src/views/HomePage.vue`  | 首页打字机文案 `PHRASES`、头像路径                                                                   |
| `index.html`              | 浏览器标题、`description`、Open Graph 标题/描述（`og:url` 等已用 `%SITE_URL%` 占位，构建时自动替换） |
| `public/admin/config.yml` | CMS 后台配置（见第 10 节）                                                                           |
| `public/img/`             | `tudou.png`（站点图标/分享图）、`tudouzai.webp`（首页头像）、`cover/`（文章封面）                    |

`SITE_URL` 是唯一需要改的域名来源：RSS、sitemap、canonical、`index.html` 里的绝对地址都会在构建时换成它。换域名后记得重新构建部署。

如果连「土豆博客」这个名字也要改，全局搜索 `土豆博客` 和 `src/constants/site.ts` 里的作者名，把路由标题（`src/router/index.ts`）、页脚（`src/components/layout/AppFooter.vue`）、404 页里的字一并替换。

---

## 4. 写文章和废话

### 文章

在 `src/articles/` 下新建一个 `.md` 文件，**文件名就是文章 ID**（不含 `.md`），例如 `hello.md` 对应 `/article/hello`。不需要手动注册路由。

```markdown
---
title: '文章标题'
date: '2026-02-22'
tags: ['Vue', 'Markdown', '博客']
excerpt: '一句话摘要，不填会自动截取正文开头'
coverImage: 'coverImage.webp'
---

正文内容……
```

| 字段         | 必填 | 说明                                                              |
| ------------ | ---- | ----------------------------------------------------------------- |
| `title`      | ✅   | 文章标题                                                          |
| `date`       | ✅   | 发布日期，格式 `YYYY-MM-DD`，文章按日期倒序排列                   |
| `tags`       |      | 标签数组，用于分类筛选；大小写/别名会自动折算统一                 |
| `excerpt`    |      | 摘要，列表、RSS 展示；不填时构建期截取正文开头                    |
| `coverImage` |      | 封面图**文件名**，图片放 `public/img/cover/`，这里只写 `xxx.webp` |
| `updated`    |      | 更新日期 `YYYY-MM-DD`，用于 sitemap 的 lastmod                    |
| `draft`      |      | `true` 时不发布（不进列表、不进构建产物、不进搜索索引）           |
| `ai`         |      | `true` 时文章显示「AI 辅助」徽章（列表和详情页都会显示）          |

- 文件名尽量避免空格和特殊字符（中文文件名也能用，URL 会自动编码）。
- 正文图片一律写根路径 `/img/xxx.webp`，**不要**写 `/public/img/...`。

### 废话（微型博客）

在 `src/words/` 下新建 `YYYY-MM-DD-HHmm.md` 之类的文件，frontmatter 只需要 `date`：

```markdown
---
date: '2026-02-22'
---

今天折腾了……（正文可以直接写 Markdown）
```

---

## 5. 图片与封面

- 站内图片统一放 `public/img/`，引用路径写 `/img/文件名`。
- 封面放 `public/img/cover/`，frontmatter 的 `coverImage` 只写文件名。
- 建议上传前把 PNG/JPEG 转成 WebP：

```bash
# 转换指定文件（按文件名匹配，可一次多个）
node scripts/convert-images.mjs a.png b.jpeg

# 转换整个 public/img 目录（favicon tudou.png 会自动跳过）
node scripts/convert-images.mjs

# 检查有没有没被引用的孤儿图片（只报告不删除）
pnpm images:check
```

转换脚本会删除原图（git 历史中仍保留原图）。

---

## 6. 部署到 Cloudflare Pages（推荐）

Cloudflare Pages 免费额度足够个人博客使用，还自带 Pages Functions（浏览/点赞、AI 总结）和全球 CDN。

1. 把仓库推到 GitHub（Cloudflare Pages 直接支持 GitHub；Gitee 仓库需要先同步到 GitHub）。
2. 打开 Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**，选择你的仓库。
3. 构建设置：
   - Framework preset：`Vite`（或 None）
   - Build command：`pnpm build`
   - Build output directory：`dist`
   - Node 版本：在环境变量里加 `NODE_VERSION=22`（或 `20`）
4. 保存并部署。部署成功后 Cloudflare 会给一个 `https://<项目名>.pages.dev` 地址。
5. 换自定义域名：Pages 项目 → Custom domains → Set up a custom domain；然后把 `src/constants/site.ts` 的 `SITE_URL` 改成最终域名并重新部署。
6. 可选：在 Pages 项目 → Settings → Environment variables 配置第 8、9、10 节用到的变量。

> **重要**：Cloudflare Pages 构建产物里**不能放 `404.html`**。没有 `404.html` 时 Pages 会把未知路径回退到 `index.html`（SPA 路由正常）；如果放了，深链接会直接返回 404 状态码。仓库的 GitHub Actions 会复制 `404.html`，那是给 GitHub Pages 用的，Cloudflare Pages 这里不要手动加。

`public/_headers` 只在 Cloudflare Pages 生效，已配好静态资源长缓存，可按需修改。

---

## 7. 部署到 GitHub Pages（可选）

仓库自带 `.github/workflows/deploy.yml`，push 到 `master` 分支会自动跑 lint + build 并发布到 `gh-pages` 分支：

1. 仓库 **Settings → Pages → Build and deployment → Source** 选 `Deploy from a branch`，分支选 `gh-pages` / `/ (root)`。
2. 确认仓库 **Settings → Actions → General** 允许 Actions 写入（默认的 `GITHUB_TOKEN` 权限即可，workflow 里已声明 `contents: write`）。
3. push 到 `master`，等待 Actions 完成。

注意：

- GitHub Pages **不会运行** `functions/`，所以浏览/点赞接口不可用（会自动隐藏），AI 总结也不可用；需要这些功能请用 Cloudflare Pages。
- 如果用默认分支名 `main`，把 `.github/workflows/deploy.yml` 里的 `branches: ["master"]` 改成 `main`。
- GitHub Pages 的站点地址不是根路径时（如 `https://<user>.github.io/<repo>/`），需要把 `vite.config.ts` 的 `base` 和 `SITE_URL` 一起改，一般建议绑定自定义域名或者直接用 Cloudflare Pages。

---

## 8. 浏览量与点赞（D1 数据库，可选）

统计接口在 `functions/api/stats.ts`，依赖 Cloudflare Pages 的 D1 绑定，变量名固定为 **`DB`**。不配置时前端会自动隐藏浏览/点赞。

1. 创建 D1 数据库：Cloudflare Dashboard → **Storage & Databases → D1 → Create**（也可以用 `wrangler d1 create tudoulog-stats`）。
2. 建表（在 D1 控制台执行）：

```sql
CREATE TABLE IF NOT EXISTS stats (
  slug TEXT PRIMARY KEY,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0
);
```

3. 在 Pages 项目 → **Settings → Bindings → Add → D1 database**：
   - Variable name：`DB`
   - D1 database：选择刚建的库
4. 重新部署一次，访问文章即可看到浏览量/点赞生效。

接口约定（前端 `src/utils/statsApi.ts` 已封装）：

- `GET /api/stats?slug=<文章id>` → `{ [slug]: { views, likes } }`
- `GET /api/stats?slugs=a,b,c` → 批量查询（最多 50 个）
- `POST /api/stats`，body `{ slug, action: "view" | "like" }` → 自增并返回最新值

本地 `pnpm dev` 用的是内存模拟（`build/devStats.ts`），重启清零，方便调试。

---

## 9. AI 总结（可选）

文章详情页的「AI 总结」按钮会调用 `/api/ai/summary`，由服务端代理任意 OpenAI 兼容的模型接口，流式返回 Markdown 摘要；结果按正文内容缓存在浏览器本地。

1. 复制 `.env.example` 为 `.env.local`（本地开发用，已被 `.gitignore` 忽略）：

```env
AI_API_KEY=你的模型APIKey
AI_BASE_URL=https://open.bigmodel.cn/api/paas/v4
AI_MODEL=glm-4.7-flash,glm-4-flash-250414
```

2. 线上 Cloudflare Pages：在项目 **Settings → Environment variables** 配同名三个变量（`AI_API_KEY` 建议设为加密变量）。
3. 重新部署即可；未配置 `AI_API_KEY` 时按钮仍可点，会提示 AI 未配置，不影响其他功能。

说明：

- 默认接入智谱 BigModel 的两个免费模型。`glm-4.7-flash` 高峰期可能返回 429 / 错误码 1305「访问量过大」，代码已自动关闭其思考模式，并在 `AI_MODEL` 里支持用逗号配置备选链，前一个限流或没有返回正文时自动切下一个；只配一个模型时会自动退避重试。
- 换 DeepSeek、通义千问、SiliconFlow、OpenRouter 等只需改 `AI_BASE_URL` / `AI_MODEL` / `AI_API_KEY`，模型名以各服务商控制台为准。
- `dev` 环境由 `build/devAi.ts` 复用同一份 `functions/api/ai/summary.ts`；`preview` 和 GH Pages 没有该接口，会提示失败。
- 密钥只保存在服务端环境变量，不会进入前端产物；请不要把 key 写进 `.env.example` 或提交的代码里。

---

## 10. 内容管理后台 CMS（可选）

后台基于 [Sveltia CMS](https://github.com/sveltia/sveltia-cms)（纯静态，入口 `public/admin/`），保存内容时通过 GitHub OAuth 直接 commit 到仓库，Cloudflare Pages 会自动重新部署。

### 配置步骤（约 5 分钟）

1. **创建 GitHub OAuth App**：GitHub → Settings → Developer settings → OAuth Apps → New OAuth App：
   - Homepage URL：`https://<你的博客域名>`
   - Authorization callback URL：`https://<你的 Worker 域名>/callback`（下一步会创建）
   - 记下 Client ID，生成 Client Secret。
2. **部署认证 Worker**：使用 [sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth)，按仓库说明部署到 Cloudflare Workers，并配置环境变量：
   - `GITHUB_CLIENT_ID`
   - `GITHUB_CLIENT_SECRET`

   得到一个 `https://<name>.<subdomain>.workers.dev` 地址（国内访问如遇 DNS 污染，建议给 Worker 绑定自定义域名或使用代理）。

3. **填写 `public/admin/config.yml`**：

```yaml
backend:
  name: github
  repo: <你的GitHub用户名>/<仓库名> # 私有仓库也可以
  branch: master # 改成你的默认分支
  base_url: https://<你的Worker域名>

site_url: https://<你的博客域名>
logo_url: /img/tudou.png

media_folder: public/img
public_folder: /img
```

4. 重新部署后访问 `https://<你的博客域名>/admin/`，用 GitHub 登录即可写文章、传封面、发废话。

### 注意

- **媒体路径不能写错**：`media_folder` 是 `public/img`（相对仓库根），`public_folder` 是 `/img`。封面字段的 `media_folder: /public/img/cover` 必须从仓库根以 `/` 开头，`public_folder: /img/cover` 同理——写成不带前导 `/` 的相对路径会把封面存到文章目录旁边导致 404。
- 草稿开关 `draft` 勾选后不发布、不打包、不进搜索。
- 本地调试：`pnpm exec @sveltia-cms-proxy-server`，然后访问 `http://localhost:5173/admin/index.html`，可免 OAuth 登录（`config.yml` 里 `local_backend: true` 已开启）。
- 后台页面从 unpkg 加载 Sveltia CMS 脚本，需要能访问外网。

---

## 11. 本地开发与常用命令

```bash
pnpm dev         # 开发服务器 http://localhost:5173
pnpm build       # 类型检查 + 构建 + 生成 Pagefind 搜索索引
pnpm preview     # 预览 dist/
pnpm type-check  # vue-tsc 类型检查
pnpm lint        # oxlint + eslint（自动修复）
pnpm format      # prettier 格式化 src/
pnpm images:check # 检查未引用的图片
```

开发提示：

- 代码编辑器也可以用 AI 协助开发，仓库里的 `AGENTS.md` 记录了目录约定和常见坑。
- Shiki 高亮语言集在 dev server 启动时扫描一次；dev 期间新文章用了新语言可能降级为无高亮，重启 `pnpm dev` 即可。
- 文章正文里的 Vue 组件（如 `<DemoPreview>`）由 `vite-plugin-vue-markdown` 在构建期编译，写 Markdown 时可以直接使用。
- 搜索索引由构建末尾的 `pagefind --site dist` 生成，所以需要先 `pnpm build` 才能在 `preview` / 线上体验全文搜索；`dev` 下搜索弹窗会提示索引缺失。

---

## 12. 常见问题

**Q：文章写好了列表里没有？**
检查 frontmatter 的 `title` / `date` 是否合法、`draft` 是否为 `true`，以及正文开头是不是完整的三横线 frontmatter。

**Q：图片不显示？**
正文写 `/img/xxx.webp`（不要带 `/public`），确认文件在 `public/img/` 下；封面图放 `public/img/cover/` 且 `coverImage` 只写文件名。

**Q：`pnpm build` 提示标签折算建议？**
构建期会自动统一大小写和常见别名（如 `opencode` → `OpenCode`），日志只是建议你改源文件 frontmatter，不改也不影响展示。

**Q：Cloudflare Pages 深链接 404？**
确认产物里没有 `404.html`；Pages 在没有 404 文件时会自动回退到 `index.html`。

**Q：AI 总结报 429 / 1305？**
免费模型高峰期拥堵，代码已自动切换 `AI_MODEL` 备选链，一般稍后点「重试」即可；长期频繁可换付费模型或其他服务商。

**Q：AI 总结显示「模型没有返回内容」？**
`glm-4.7-flash` 默认开启思考模式会吃光 `max_tokens`，`functions/api/ai/summary.ts` 已对 GLM-4.7/GLM-5 系列自动加 `thinking: { type: "disabled" }`，若你换了其他思考型模型需自行关闭思考或加大 `max_tokens`。

**Q：CMS 登录回调失败？**
检查 OAuth App 的 callback URL 是否是 `<Worker域名>/callback`、Worker 的环境变量是否填了 Client ID/Secret、`public/admin/config.yml` 的 `repo` 和 `branch` 是否与实际仓库一致。

---

## 13. 项目结构与约定

```
├── build/              # 构建期插件（文章元数据、RSS/sitemap、dev 代理）
├── functions/          # Cloudflare Pages Functions（/api/stats、/api/ai/summary）
├── public/             # 静态资源（图片、图标、CMS 后台 admin/）
├── scripts/            # 图片转 WebP、孤儿图检测
├── src/
│   ├── articles/       # Markdown 文章（文件名即 ID）
│   ├── words/          # 废话（每条一个 md，frontmatter 只有 date）
│   ├── components/     # 组件（含 AI 总结 AiSummary.vue、标签 TagComponent.vue 等）
│   ├── composables/    # 组合式函数（色彩模式、统计、搜索等）
│   ├── constants/      # 站点/社交/主题/路由常量
│   ├── router/         # 路由
│   ├── styles/         # 样式
│   ├── utils/          # 工具函数
│   └── views/          # 页面
└── .github/workflows/  # GitHub Pages 自动部署
```

技术栈：Vue 3.5 + Vue Router 5 + Vite 7 + TypeScript 5.9 + vite-plugin-vue-markdown + Shiki（双主题高亮）+ Pagefind（全文搜索）+ Cloudflare Pages Functions / D1（统计与 AI 代理）。

---

## 14. License

- **源码**（`.js` / `.ts` / `.vue` / `.css` / `.html` 等）采用 **MIT License**，详见 `LICENSE`。
- **博客文章内容**（`src/articles/` 下的 Markdown）采用 **CC BY-NC 4.0**，详见 `LICENSE-CC-BY-NC.md`。

> 使用本模板搭建自己的博客时，请把 `src/articles/` 里的示例文章替换成你自己的内容。
