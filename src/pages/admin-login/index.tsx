import { useState } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../services/cloud'
import './index.css'

export default function AdminLogin() {
  const [loading, setLoading] = useState(false)
  const verify = async () => {
    const confirm = await Taro.showModal({
      title: '确认登录',
      content: '使用当前微信身份登录，并将该账号设为超级管理员。',
      confirmText: '确认登录',
      cancelText: '取消'
    })
    if (!confirm.confirm) {
      Taro.showToast({ title: '已取消', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      await api.login()
      Taro.redirectTo({ url: '/pages/admin/index' })
    } finally {
      setLoading(false)
    }
  }
  return (
    <View className="admin-login-page">
      <View className="login-card">
        <View className="shield">◆</View>
        <Text className="login-title">管理登录</Text>
        <Text className="login-copy">点击后将弹出确认框，使用当前微信身份登录</Text>
        <View className="identity-box">
          <Text className="identity-icon">♙</Text>
          <Text>微信身份验证</Text>
        </View>
        <Button loading={loading} onClick={verify} className="verify-button">确认身份</Button>
        <Text className="safe-tip">⚠　仅限已授权管理员访问</Text>
      </View>
      <Text className="home-link" onClick={() => Taro.reLaunch({ url: '/pages/index/index' })}>←　返回首页</Text>
    </View>
  )
}
