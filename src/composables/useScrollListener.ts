import { onMounted, onUnmounted } from 'vue'

/**
 * 统一的滚动 / 窗口尺寸监听。
 *
 * 文章阅读进度、目录高亮、回到顶部按钮都要读滚动位置，之前三处各写一套：
 * 两处每个 scroll 事件都完整计算并写 ref，一处用 setTimeout 节流。
 * 这里统一成 rAF 节流——一帧最多算一次，且回调在布局稳定后执行。
 *
 * @param onScroll 滚动回调
 * @param onResize 可选，窗口尺寸变化回调（两者各自独立节流，互不吞并）
 */
export function useScrollListener(onScroll: () => void, onResize?: () => void) {
  const scroll = createRafTask(onScroll)
  const resize = onResize ? createRafTask(onResize) : null

  onMounted(() => {
    window.addEventListener('scroll', scroll.run, { passive: true })
    if (resize) window.addEventListener('resize', resize.run)
    // 首屏先算一次，别等用户先滚一下
    onScroll()
    onResize?.()
  })

  onUnmounted(() => {
    window.removeEventListener('scroll', scroll.run)
    if (resize) window.removeEventListener('resize', resize.run)
    scroll.cancel()
    resize?.cancel()
  })
}

function createRafTask(handler: () => void) {
  let frame = 0
  const run = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      handler()
    })
  }
  const cancel = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }
  return { run, cancel }
}
