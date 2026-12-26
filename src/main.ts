import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/global.css'
import DemoPreview from './components/DemoPreview.vue'

const app = createApp(App)

app.use(router)

// 兜住不在组件渲染树里的异常（生命周期钩子、事件处理器等）；
// 渲染错误由 App.vue 的 onErrorCaptured 接住并展示提示页
app.config.errorHandler = (error, _instance, info) => {
  console.error('[tudoulog] 未捕获错误：', error, info)
}

app.component('DemoPreview', DemoPreview)

app.mount('#app')
