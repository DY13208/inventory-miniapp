import { useEffect, useState } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../services/cloud'
import './index.css'

type User = { nickName: string; openid?: string }

export default function Profile() {
  const [user, setUser] = useState<User | null>(() => Taro.getStorageSync('tagUser') || Taro.getStorageSync('inventoryUser') || null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showLoginDialog, setShowLoginDialog] = useState(false)

  const maskOpenid = (openid?: string) => {
    if (!openid) return ''
    if (openid === 'local-owner' || openid === 'wx-user') return '尚未从云函数取到 OpenID'
    return openid
  }

  const copyOpenid = () => {
    if (!user?.openid || user.openid === 'local-owner' || user.openid === 'wx-user') {
      Taro.showModal({
        title: '还没有 OpenID',
        content: '云端测试拿不到。请用微信开发者工具编译小程序后打开「我的」，或先上传 getOpenId 云函数。',
        showCancel: false
      })
      return
    }
    Taro.setClipboardData({ data: user.openid })
  }

  const applyIdentity = async () => {
    const identity = await api.login()
    setUser({ nickName: identity.nickName, openid: identity.openid })
    setIsAdmin(true)
    return identity
  }

  useEffect(() => {
    applyIdentity().catch(() => {})
  }, [])

  const confirmLogin = async () => {
    if (loading) return
    setLoading(true)
    try {
      await applyIdentity()
      setShowLoginDialog(false)
      Taro.showToast({ title: '已设为超级管理员', icon: 'success' })
    } finally {
      setLoading(false)
    }
  }

  const cancelLogin = () => {
    setShowLoginDialog(false)
    Taro.showToast({ title: '已取消', icon: 'none' })
  }

  const adminEntry = () => {
    if (!user) return Taro.showToast({ title: '请先登录', icon: 'none' })
    Taro.navigateTo({ url: isAdmin ? '/pages/admin/index' : '/pages/admin-login/index' })
  }

  return (
    <View className="profile-page">
      <View className="profile-card">
        <View className="profile-head">
          {user ? (
            <>
              <View className="avatar">♙</View>
              <View>
                <Text className="nickname">{user.nickName}</Text>
                <Text className="login-badge">{isAdmin ? '超级管理员' : '已登录'}</Text>
                {user.openid && <Text className="openid" onClick={copyOpenid}>{maskOpenid(user.openid)}</Text>}
                {user.openid && user.openid !== 'local-owner' && user.openid !== 'wx-user' && (
                  <Text className="copy-openid" onClick={copyOpenid}>点击复制 OpenID</Text>
                )}
              </View>
            </>
          ) : (
            <>
              <View className="avatar">♙</View>
              <Text className="login-tip">登录后可进入管理入口，维护吊牌记录</Text>
              <Button disabled={loading} onClick={() => setShowLoginDialog(true)} className="wechat-button">微信登录</Button>
            </>
          )}
        </View>
        <View className="menu">
          <View className="menu-item" onClick={adminEntry}>
            <Text><Text className="menu-icon">◆</Text>管理入口</Text>
            <Text className="arrow">{user ? '›' : '登录后可见'}</Text>
          </View>
          <View
            className="menu-item"
            onClick={() => Taro.showModal({
              title: '关于',
              content: '个人吊牌查询工具，仅供本人核对款号、颜色、尺码与价值记录。',
              showCancel: false
            })}
          >
            <Text><Text className="menu-icon">ⓘ</Text>关于</Text>
            <Text className="arrow">›</Text>
          </View>
        </View>
      </View>
      <View className="tabbar">
        <View className="tab" onClick={() => Taro.redirectTo({ url: '/pages/index/index' })}>
          <Text className="tab-icon">⌂</Text><Text>首页</Text>
        </View>
        <View className="tab active"><Text className="tab-icon">♙</Text><Text>我的</Text></View>
      </View>

      {showLoginDialog && (
        <View className="dialog-mask">
          <View className="login-dialog">
            <Text className="dialog-kicker">微信登录</Text>
            <Text className="dialog-title">确认使用当前微信身份登录？</Text>
            <Text className="dialog-copy">登录后将把当前账号设为超级管理员，用于维护吊牌记录。不会读取头像和昵称。</Text>
            <View className="dialog-actions">
              <Button className="dialog-cancel" onClick={cancelLogin}>取消</Button>
              <Button loading={loading} disabled={loading} className="dialog-confirm" onClick={confirmLogin}>确认登录</Button>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
