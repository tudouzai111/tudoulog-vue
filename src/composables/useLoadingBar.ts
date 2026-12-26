import { ref } from 'vue'

// 进度 0~1。宽度完全由 progress 驱动，visible 只管淡入淡出，
// 这样完成时能从"当前走到哪"平滑冲到 100%，而不是像 CSS 动画那样归零重跑
const progress = ref(0)
const visible = ref(false)

// 导航在 150ms 内完成就不显示：组件已缓存时导航只有几毫秒，显示只会闪一下
const SHOW_DELAY = 150
// 冲到 100% 后停留多久再淡出
const HIDE_DELAY = 350
// 淡出动画结束后才复位宽度，避免看到进度条缩回去
const FADE_MS = 300
// 开始时立刻跳到 12%，让用户马上看到反馈；加载中最多爬到 90%，剩下 10% 留给完成那一下
const START_AT = 0.12
const CEILING = 0.9
const TICK_MS = 120
const TICK_RATIO = 0.12
// 兜底：导航被中止时 router.afterEach 不会触发，别让进度条永远停在 90%
const SAFETY_MS = 10_000

type Timer = ReturnType<typeof setTimeout>

let showTimer: Timer | null = null
let tickTimer: Timer | null = null
let hideTimer: Timer | null = null
let safetyTimer: Timer | null = null

const stop = (timer: Timer | null): null => {
  if (timer) clearTimeout(timer)
  return null
}

function tick() {
  tickTimer = setTimeout(() => {
    const rest = CEILING - progress.value
    if (rest <= 0.005) return
    // 越接近上限走得越慢：每次只吃掉剩余距离的一小部分
    progress.value += rest * TICK_RATIO
    tick()
  }, TICK_MS)
}

function start() {
  showTimer = stop(showTimer)
  tickTimer = stop(tickTimer)
  hideTimer = stop(hideTimer)
  safetyTimer = stop(safetyTimer)

  progress.value = 0
  visible.value = false
  safetyTimer = setTimeout(finish, SAFETY_MS)

  showTimer = setTimeout(() => {
    visible.value = true
    progress.value = START_AT
    tick()
  }, SHOW_DELAY)
}

function finish() {
  showTimer = stop(showTimer)
  tickTimer = stop(tickTimer)
  hideTimer = stop(hideTimer)
  safetyTimer = stop(safetyTimer)

  // 还没显示就完成了：说明导航很快，当作什么都没发生
  if (!visible.value) {
    progress.value = 0
    return
  }

  progress.value = 1
  hideTimer = setTimeout(() => {
    visible.value = false
    hideTimer = setTimeout(() => {
      progress.value = 0
    }, FADE_MS)
  }, HIDE_DELAY)
}

export function useLoadingBar() {
  return { progress, visible, start, finish }
}
