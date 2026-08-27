import './app.css'

try {
  if (typeof wx !== 'undefined' && wx.cloud && typeof wx.cloud.init === 'function') {
    wx.cloud.init({ traceUser: true })
  }
} catch (error) {
  console.warn('云开发初始化失败，页面将以本地模式运行', error)
}

export default function App({ children }) {
  return children
}
