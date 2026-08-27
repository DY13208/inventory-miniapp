import { useState } from 'react'
import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../services/cloud'
import { searchDemoCatalog } from '../../data/demoCatalog'
import './index.css'
import './icons.css'

export default function Index() {
  const [sku, setSku] = useState('')
  const [loading, setLoading] = useState(false)

  const search = async () => {
    const value = sku.trim()
    if (!value) return Taro.showToast({ title: '请输入完整货号', icon: 'none' })
    setLoading(true)
    try {
      const data = await api.searchCatalog(value)
      Taro.setStorageSync('tagSearchResult', { empty: false, query: value, ...data })
    } catch (error: any) {
      const demo = searchDemoCatalog(value)
      Taro.setStorageSync(
        'tagSearchResult',
        demo
          ? { empty: false, query: value, demo: true, ...demo }
          : { empty: true, query: value, message: error?.message || '未找到该货号' }
      )
    } finally {
      setLoading(false)
    }
    Taro.navigateTo({ url: '/pages/result/index' })
  }

  return (
    <View className="home-page">
      <View className="home-main">
        <View className="search-card">
          <View className="hero-icon"><View className="search-symbol" /></View>
          <Text className="card-title">货号查询</Text>
          <Text className="card-subtitle">按国行吊牌款号查看记录</Text>
          <View className="input-wrap">
            <Input
              value={sku}
              maxlength={50}
              confirmType="search"
              onConfirm={search}
              onInput={e => setSku(e.detail.value)}
              className="sku-input"
              placeholder="请输入款号，如：X000009905"
            />
            {sku && <Text className="clear" onClick={() => setSku('')}>×</Text>}
          </View>
          <Button loading={loading} disabled={loading} onClick={search} className="primary-button">查询</Button>
          <Text className="hint">示例款号：X000009905（品名 Gamma Hoody M）</Text>
        </View>
        <View className="feature-row">
          <Text>即时查询</Text>
          <Text>数据安全</Text>
          <Text>本地记录</Text>
        </View>
      </View>
      <Text className="footer-copy">仅供个人查询使用</Text>
      <View className="tabbar">
        <View className="tab active"><View className="home-icon" /><Text>首页</Text></View>
        <View className="tab" onClick={() => Taro.redirectTo({ url: '/pages/profile/index' })}>
          <View className="user-icon" /><Text>我的</Text>
        </View>
      </View>
    </View>
  )
}
