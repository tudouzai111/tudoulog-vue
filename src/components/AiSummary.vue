<script lang="ts" setup>
import { onUnmounted, ref, watch } from 'vue'
import { renderAiMarkdown } from '@/utils/renderAiMarkdown'

/**
 * 文章 AI 总结。
 *
 * - 文章正文由父组件从渲染后的 DOM 提取传入（草稿本来就不会渲染，天然不泄露）。
 * - 请求走同源 /api/ai/summary（dev 由 build/devAi.ts 代理，线上由 Pages Function 代理），
 *   密钥与模型配置都在服务端，前端只收流式纯文本。
 * - 结果按「文章 id + 正文 hash」缓存在 localStorage，同一篇文章再次展开不重复调用模型。
 */
const props = defineProps<{
  articleId: string
  title: string
  content: string
}>()

type SummaryStatus = 'idle' | 'loading' | 'streaming' | 'done' | 'error'

const CACHE_PREFIX = 'tudoulog:ai-summary:v1:'

const open = ref(false)
const status = ref<SummaryStatus>('idle')
const summary = ref('')
const errorMessage = ref('')

// 摘要按 Markdown 渲染（markdown-it 按需加载，未加载前先显示转义后的纯文本）
const summaryHtml = ref('')
let renderToken = 0

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

async function updateSummaryHtml(raw: string): Promise<void> {
  const token = ++renderToken
  if (!raw) {
    summaryHtml.value = ''
    return
  }
  // 渲染器 chunk 还没到时先展示纯文本，避免面板空白
  summaryHtml.value = escapeHtml(raw).replace(/\n/g, '<br>')
  const html = await renderAiMarkdown(raw).catch(() => '')
  if (token === renderToken && html) summaryHtml.value = html
}

watch(summary, (raw) => void updateSummaryHtml(raw))

let controller: AbortController | null = null
// 竞态守卫：切换文章 / 取消后，旧请求的流式片段不允许再写进当前状态
let requestToken = 0

// FNV-1a：正文变化（编辑文章）后缓存自然失效，不必手动清
function hashText(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `${text.length.toString(36)}-${hash.toString(36)}`
}

function cacheKey(): string {
  return `${CACHE_PREFIX}${props.articleId}:${hashText(props.content)}`
}

function readCache(): string {
  try {
    return localStorage.getItem(cacheKey()) ?? ''
  } catch {
    return ''
  }
}

function writeCache(text: string): void {
  try {
    localStorage.setItem(cacheKey(), text)
  } catch {
    // 隐私模式 / 配额满：缓存失败不影响本次展示
  }
}

function abortInFlight(): void {
  requestToken++
  controller?.abort()
  controller = null
}

async function generate(): Promise<void> {
  abortInFlight()
  const token = requestToken
  const ctrl = new AbortController()
  controller = ctrl

  status.value = 'loading'
  summary.value = ''
  errorMessage.value = ''

  try {
    const res = await fetch('/api/ai/summary', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: props.articleId,
        title: props.title,
        content: props.content,
      }),
      signal: ctrl.signal,
    })

    if (!res.ok) {
      let message = `生成失败（HTTP ${res.status}）`
      try {
        const data = (await res.json()) as { error?: string }
        if (data.error) message = data.error
      } catch {
        // 非 JSON 错误体，保留默认提示
      }
      throw new Error(message)
    }
    if (!res.body) throw new Error('接口没有返回内容')

    status.value = 'streaming'
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let received = ''

    for (;;) {
      const { done, value } = await reader.read()
      if (token !== requestToken) return
      if (done) break
      received += decoder.decode(value, { stream: true })
      summary.value = received
    }
    received += decoder.decode()
    if (token !== requestToken) return

    const text = received.trim()
    if (!text) throw new Error('模型没有返回内容')

    summary.value = text
    status.value = 'done'
    writeCache(text)
  } catch (error) {
    if (ctrl.signal.aborted || token !== requestToken) return
    status.value = 'error'
    summary.value = ''
    errorMessage.value = error instanceof Error ? error.message : '生成失败，请稍后重试'
  } finally {
    if (controller === ctrl) controller = null
  }
}

function toggle(): void {
  if (open.value) {
    open.value = false
    // 收起即停止生成，已经拿到的部分不写入缓存
    if (status.value === 'loading' || status.value === 'streaming') {
      abortInFlight()
      status.value = 'idle'
      summary.value = ''
    }
    return
  }

  open.value = true
  if (status.value === 'done') return

  const cached = readCache()
  if (cached) {
    summary.value = cached
    status.value = 'done'
    return
  }
  void generate()
}

function retry(): void {
  void generate()
}

// 切换文章（或正文刷新）时丢弃旧状态：组件实例会被复用，不重置会串到下一篇
watch(
  [() => props.articleId, () => props.content],
  () => {
    abortInFlight()
    open.value = false
    status.value = 'idle'
    summary.value = ''
    errorMessage.value = ''
  },
  { flush: 'sync' },
)

onUnmounted(abortInFlight)
</script>

<template>
  <section class="ai-summary">
    <button
      :aria-expanded="open"
      aria-controls="ai-summary-panel"
      class="ai-summary-toggle"
      type="button"
      @click="toggle"
    >
      <svg
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2"
        viewBox="0 0 24 24"
      >
        <path
          d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3z"
        />
      </svg>
      <span>AI 总结</span>
      <span class="ai-summary-toggle-hint">{{ open ? '收起' : 'Beta' }}</span>
    </button>

    <Transition name="ai-summary">
      <div v-if="open" id="ai-summary-panel" aria-live="polite" class="ai-summary-panel">
        <p v-if="status === 'loading'" class="ai-summary-status">AI 正在阅读这篇文章…</p>
        <div v-else-if="status === 'error'" class="ai-summary-error" role="alert">
          <span>{{ errorMessage }}</span>
          <button class="ai-summary-retry" type="button" @click="retry">重试</button>
        </div>
        <template v-else>
          <p v-if="status === 'streaming'" class="ai-summary-status">正在生成摘要…</p>
          <!-- 内容经 markdown-it（html: false）转义渲染，无原始 HTML 注入 -->
          <!-- eslint-disable-next-line vue/no-v-html -->
          <div class="ai-summary-text" v-html="summaryHtml" />
          <p v-if="status === 'done'" class="ai-summary-note">摘要由 AI 生成，仅供参考</p>
        </template>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.ai-summary {
  padding: var(--spacing) var(--spacing-lg) 0;
}

.ai-summary-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0.25rem 0.5rem;
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.4;
  color: var(--dark-gray);
  background: var(--off-white);
  border: 2px solid var(--light-gray);
  border-radius: var(--border-radius-sm);
  cursor: pointer;
  transition: var(--transition);
}

.ai-summary-toggle:hover {
  background: var(--light-gray);
  border-color: var(--mid-gray);
}

.ai-summary-toggle:focus-visible {
  outline: 2px solid var(--main);
  outline-offset: 2px;
}

.ai-summary-toggle svg {
  width: 13px;
  height: 13px;
  flex-shrink: 0;
  color: var(--main);
}

.ai-summary-toggle-hint {
  font-size: 0.6875rem;
  font-weight: 500;
  color: var(--mid-gray);
}

.ai-summary-panel {
  margin-top: var(--spacing-sm);
  padding: var(--spacing);
  background: var(--off-white);
  border: var(--border);
  border-radius: var(--border-radius-sm);
  box-shadow: var(--shadow);
}

.ai-summary-status {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--mid-gray);
}

.ai-summary-text {
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--dark-gray);
  overflow-wrap: anywhere;
}

.ai-summary-text :deep(p) {
  margin: 0 0 var(--spacing-sm);
}

.ai-summary-text :deep(p:last-child) {
  margin-bottom: 0;
}

.ai-summary-text :deep(ul),
.ai-summary-text :deep(ol) {
  margin: 0 0 var(--spacing-sm);
  padding-left: 1.25rem;
}

.ai-summary-text :deep(ul:last-child),
.ai-summary-text :deep(ol:last-child) {
  margin-bottom: 0;
}

.ai-summary-text :deep(li) {
  margin: 0.15rem 0;
}

.ai-summary-text :deep(li > p) {
  margin: 0;
}

.ai-summary-text :deep(strong) {
  font-weight: 700;
  color: var(--dark-gray);
}

.ai-summary-text :deep(code) {
  padding: 1px 5px;
  font-size: 0.8125rem;
  background: var(--light-gray);
  border-radius: 4px;
}

.ai-summary-text :deep(pre) {
  margin: 0 0 var(--spacing-sm);
  padding: var(--spacing-sm);
  background: var(--light-gray);
  border-radius: var(--border-radius-sm);
  overflow-x: auto;
}

.ai-summary-text :deep(pre code) {
  padding: 0;
  background: transparent;
}

.ai-summary-text :deep(a) {
  color: var(--main);
}

.ai-summary-text :deep(h1),
.ai-summary-text :deep(h2),
.ai-summary-text :deep(h3),
.ai-summary-text :deep(h4) {
  margin: 0 0 var(--spacing-sm);
  font-size: 0.9375rem;
  font-weight: 700;
  color: var(--dark-gray);
}

.ai-summary-note {
  margin: var(--spacing-sm) 0 0;
  font-size: 0.75rem;
  color: var(--mid-gray);
}

.ai-summary-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  flex-wrap: wrap;
  font-size: 0.8125rem;
  color: var(--dark-gray);
}

.ai-summary-retry {
  padding: 0.25rem 0.75rem;
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  color: #fff;
  background: var(--main);
  border: none;
  border-radius: var(--border-radius-sm);
  box-shadow: var(--shadow-main);
  cursor: pointer;
}

.ai-summary-retry:focus-visible {
  outline: 2px solid var(--main);
  outline-offset: 2px;
}

.ai-summary-enter-active,
.ai-summary-leave-active {
  transition: var(--transition-fast);
}

.ai-summary-enter-from,
.ai-summary-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 768px) {
  .ai-summary {
    padding: var(--spacing) var(--spacing) 0;
  }
}
</style>
