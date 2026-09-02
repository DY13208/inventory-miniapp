import { useRef, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../services/cloud'
import { WechatAuthSheet } from '../../components/wechat-auth-sheet'
import './index.css'

export default function AdminLogin() {
  const [sheetOpen, setSheetOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const busyRef = useRef(false)

  const allow = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setLoading(true)
    try {
      const identity = await api.login()
      if (!identity.isAdmin) throw new Error('当前账号尚未被授权为管理员')
      setSheetOpen(false)
      Taro.redirectTo({ url: '/pages/admin/index' })
    } catch (error: any) {
      const detail = String(error?.errMsg || error?.message || '').replace(/^\w+:fail\s*/i, '')
      Taro.showToast({ title: detail || '身份验证失败', icon: 'none' })
    } finally {
      busyRef.current = false
      setLoading(false)
    }
  }

  return (
    <View className="admin-login-page">
      <View className="login-card">
        <View className="shield">◆</View>
        <Text className="login-title">管理登录</Text>
        <Text className="login-copy">点击后从底部弹出授权，验证管理员身份</Text>
        <View className="identity-box">
          <Text className="identity-icon">♙</Text>
          <Text>微信身份验证</Text>
        </View>
        <View className="verify-button" hoverClass="none" onClick={() => setSheetOpen(true)}>确认身份</View>
        <Text className="safe-tip">⚠　仅限已授权管理员访问</Text>
      </View>
      <Text className="home-link" onClick={() => Taro.reLaunch({ url: '/pages/index/index' })}>←　返回首页</Text>
      <WechatAuthSheet visible={sheetOpen} loading={loading} onAllow={allow} onDeny={() => !loading && setSheetOpen(false)} />
    </View>
  )
}
