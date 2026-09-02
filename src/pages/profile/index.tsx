import { useMemo, useRef, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../services/cloud'
import { clearSession, type Session } from '../../services/session'
import { WechatAuthSheet } from '../../components/wechat-auth-sheet'
import { LucideIcon } from '../../components/lucide-icon'
import './index.css'

function navMetrics() {
  const sys = Taro.getSystemInfoSync()
  const menu = Taro.getMenuButtonBoundingClientRect()
  const statusBar = sys.statusBarHeight || 44
  const gap = Math.max(menu.top - statusBar, 4)
  const menuHeight = menu.height || 32
  return {
    statusBarHeight: statusBar,
    navHeight: menuHeight + gap * 2,
    menuHeight
  }
}

export default function Profile() {
  const [user, setUser] = useState<Session | null>(() => Taro.getStorageSync('tagSession') || null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const busyRef = useRef(false)
  const nav = useMemo(navMetrics, [])

  const openSheet = () => {
    if (busyRef.current || loading) return
    setSheetOpen(true)
  }

  const deny = () => {
    if (loading) return
    setSheetOpen(false)
  }

  const allow = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setLoading(true)
    try {
      const identity = await api.login()
      setSheetOpen(false)
      setUser(identity)
      Taro.showToast({ title: '登录成功', icon: 'success' })
    } catch (error: any) {
      const detail = String(error?.errMsg || error?.message || '').replace(/^\w+:fail\s*/i, '')
      Taro.showToast({ title: detail || '登录失败', icon: 'none' })
    } finally {
      busyRef.current = false
      setLoading(false)
    }
  }

  const adminEntry = () => {
    if (!user) return Taro.showToast({ title: '请先登录', icon: 'none' })
    Taro.navigateTo({ url: user.isAdmin ? '/pages/admin/index' : '/pages/admin-login/index' })
  }

  const logout = async () => {
    const result = await Taro.showModal({
      title: '退出登录？',
      content: '退出后需要重新确认微信身份才能管理库存。',
      confirmText: '退出登录',
      confirmColor: '#EF4444'
    })
    if (!result.confirm) return
    clearSession()
    setUser(null)
    Taro.showToast({ title: '已退出登录', icon: 'success' })
  }

  const editProfile = () => {
    if (!user) return openSheet()
    Taro.showToast({ title: '资料由微信身份生成', icon: 'none' })
  }

  const about = () => {
    Taro.showModal({
      title: '关于',
      content: '个人库存管理工具，用于录入、查询和整理货号、颜色、尺码与价值记录。',
      showCancel: false
    })
  }

  return (
    <View className="profile-page" style={{ paddingTop: nav.statusBarHeight + nav.navHeight }}>
      <View className="profile-nav" style={{ paddingTop: nav.statusBarHeight, height: nav.statusBarHeight + nav.navHeight }}>
        <View className="nav-inner" style={{ height: nav.navHeight }}>
          <View className="nav-home" style={{ height: nav.menuHeight, width: nav.menuHeight }} onClick={() => Taro.redirectTo({ url: '/pages/index/index' })}>
            <LucideIcon name="house" size="sm" />
          </View>
          <Text className="nav-title">我的</Text>
        </View>
      </View>

      <View className="profile-card">
        <View className="user-row">
          <View className="avatar-wrap" onClick={!user ? openSheet : undefined}>
            <View className="avatar">
              <LucideIcon name="user-round" size="lg" />
            </View>
            <View className="avatar-badge">
              <LucideIcon name="shield-user" size="sm" />
            </View>
          </View>
          <View className="user-meta">
            <Text className="nickname" onClick={!user ? openSheet : undefined}>{user?.nickName || '点击登录'}</Text>
            <View className={`role-pill ${user?.isAdmin ? 'admin' : ''}`}>
              <LucideIcon name="shield-user" size="sm" />
              <Text>{user ? (user.isAdmin ? '超级管理员' : '普通用户') : '未登录'}</Text>
            </View>
            <View className="user-foot">
              <Text className="account-code">{user?.userCode ? `账号编号 ${user.userCode}` : '登录后同步账号编号'}</Text>
              <View className="edit-btn" hoverClass="none" onClick={editProfile}>
                <LucideIcon name="square-pen" size="sm" />
                <Text>编辑资料</Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      <Text className="section-title">服务与设置</Text>
      <View className="menu">
        <View className="menu-item" onClick={adminEntry}>
          <View className="menu-left">
            <View className="menu-icon">
              <LucideIcon name="shield-user" size="md" />
            </View>
            <Text className="menu-label">账号管理</Text>
          </View>
          <LucideIcon name="chevron-right" className="menu-chevron" />
        </View>
        <View className="menu-item" onClick={about}>
          <View className="menu-left">
            <View className="menu-icon">
              <LucideIcon name="info" size="md" />
            </View>
            <Text className="menu-label">关于</Text>
          </View>
          <LucideIcon name="chevron-right" className="menu-chevron" />
        </View>
        {user && (
          <View className="menu-item logout" onClick={logout}>
            <View className="menu-left">
              <View className="menu-icon">
                <LucideIcon name="log-out" size="md" />
              </View>
              <Text className="menu-label">退出登录</Text>
            </View>
            <LucideIcon name="chevron-right" className="menu-chevron" />
          </View>
        )}
      </View>

      <View className="promo">
        <View className="promo-icon">
          <LucideIcon name="shield" size="md" />
        </View>
        <View className="promo-copy">
          <Text className="promo-title">个人库存管理 · 安全可靠的数据管理</Text>
          <Text className="promo-sub">随时随地掌握您的库存情况</Text>
        </View>
        <View className="promo-mark">
          <LucideIcon name="file-check" size="xl" />
        </View>
      </View>

      <View className="tabbar">
        <View className="tab" onClick={() => Taro.redirectTo({ url: '/pages/index/index' })}>
          <LucideIcon name="house" size="tab" />
          <Text>首页</Text>
        </View>
        <View className="tab active">
          <LucideIcon name="user-round" size="tab" />
          <Text>我的</Text>
        </View>
      </View>
      <WechatAuthSheet visible={sheetOpen} loading={loading} onAllow={allow} onDeny={deny} />
    </View>
  )
}
