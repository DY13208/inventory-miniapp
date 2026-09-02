import { useState } from 'react'
import { View, Text, Input, Button } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { resolveIsAdmin } from '../../services/adminGuard'
import { api } from '../../services/cloud'
import { LucideIcon } from '../../components/lucide-icon'
import './index.css'

export default function Index() {
  const [sku, setSku] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)

  useDidShow(() => {
    setIsAdmin(false)
    void resolveIsAdmin().then(allowed => {
      setIsAdmin(allowed)
      if (allowed) void api.prefetchCatalog()
    })
  })

  const search = () => {
    const value = sku.trim()
    if (!value) return Taro.showToast({ title: '请输入完整货号', icon: 'none' })
    Taro.navigateTo({ url: `/pages/result/index?sku=${encodeURIComponent(value)}` })
  }

  return (
    <View className="home-page">
      <View className="home-main">
        <View className="search-card">
          <View className="card-head">
            <LucideIcon name="search" />
            <Text className="card-title">库存查询</Text>
          </View>
          <Text className="card-subtitle">输入货号，查看颜色、尺码与库存</Text>
          <View className="input-wrap">
            <View className="input-icon">
              <LucideIcon name="search" size="sm" />
            </View>
            <Input
              value={sku}
              maxlength={50}
              confirmType="search"
              onConfirm={search}
              onInput={e => setSku(e.detail.value)}
              className="sku-input"
              placeholder="请输入货号，如：X000009905"
            />
            {sku && (
              <Text className="clear" onClick={() => setSku('')}>
                ×
              </Text>
            )}
          </View>
          <Button onClick={search} className="primary-button">
            查询
          </Button>
          <Text className="hint">示例货号：X000009905（Gamma Hoody M）</Text>
        </View>
        {isAdmin && (
          <View>
            <Text className="section-label">快捷操作</Text>
            <View className="quick-row">
              <View className="quick-card" onClick={() => Taro.navigateTo({ url: '/pages/catalog-form/index' })}>
                <View className="quick-icon"><LucideIcon name="square-plus" size="lg" /></View>
                <View className="quick-copy">
                  <Text className="quick-label">添加记录</Text>
                  <Text className="quick-subtitle">添加库存记录</Text>
                </View>
                <LucideIcon name="chevron-right" className="quick-arrow" />
              </View>
              <View className="quick-card" onClick={() => Taro.navigateTo({ url: '/pages/catalog-manage/index' })}>
                <View className="quick-icon"><LucideIcon name="clipboard-list" size="lg" /></View>
                <View className="quick-copy">
                  <Text className="quick-label">记录管理</Text>
                  <Text className="quick-subtitle">查看与管理记录</Text>
                </View>
                <LucideIcon name="chevron-right" className="quick-arrow" />
              </View>
            </View>
          </View>
        )}
      </View>
      <View className="tabbar">
        <View className="tab active">
          <LucideIcon name="house" size="tab" />
          <Text>首页</Text>
        </View>
        <View className="tab" onClick={() => Taro.redirectTo({ url: '/pages/profile/index' })}>
          <LucideIcon name="user-round" size="tab" />
          <Text>我的</Text>
        </View>
      </View>
    </View>
  )
}
