import { useEffect, useRef, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import type { InventoryItem } from '../../types'
import InventoryResult from '../../components/inventory-result'
import { LucideIcon } from '../../components/lucide-icon'
import { sortBySize } from '../../data/sizeTemplates'
import { api, CATALOG_CHANGED } from '../../services/cloud'
import './index.css'

type Result = {
  empty: boolean
  query: string
  demo?: boolean
  sku?: string
  productName?: string
  total?: number
  items?: InventoryItem[]
  message?: string
}

function readStored(): Result {
  return Taro.getStorageSync('tagSearchResult') || Taro.getStorageSync('inventorySearchResult') || { empty: true, query: '' }
}

export default function ResultPage() {
  const router = useRouter()
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(true)
  const lastQuery = useRef('')

  const refresh = async (query: string) => {
    const value = query.trim()
    if (!value) {
      setResult({ empty: true, query: '' })
      setLoading(false)
      return
    }
    lastQuery.current = value
    try {
      const data = await api.searchCatalog(value)
      const next = { empty: false, query: value, ...data }
      Taro.setStorageSync('tagSearchResult', next)
      setResult(next)
    } catch (error: any) {
      const next = { empty: true, query: value, message: error?.message || '未找到该货号' }
      Taro.setStorageSync('tagSearchResult', next)
      setResult(next)
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    const fromRoute = decodeURIComponent(String(router.params.sku || '')).trim()
    const query = fromRoute || readStored().query || ''
    const cached = readStored()
    if (cached.query === query && (cached.items?.length || cached.empty)) {
      setResult(cached)
      setLoading(false)
    } else {
      setLoading(true)
    }
    if (query) void refresh(query)
    else {
      setResult({ empty: true, query: '' })
      setLoading(false)
    }
  })

  useEffect(() => {
    const onChange = () => {
      if (lastQuery.current) void refresh(lastQuery.current)
    }
    Taro.eventCenter.on(CATALOG_CHANGED, onChange)
    return () => {
      Taro.eventCenter.off(CATALOG_CHANGED, onChange)
    }
  }, [])

  const goBack = () => Taro.navigateBack()

  if (loading && !result) {
    return (
      <View className="result-page empty-page">
        <View className="empty-icon"><View className="search-wait" /></View>
        <Text className="empty-title">正在查询</Text>
        <Text className="empty-copy">正在按货号匹配库存记录。</Text>
      </View>
    )
  }

  const current = result || { empty: true, query: '' }
  const items = sortBySize(current.items || [])

  if (current.empty) {
    return (
      <View className="result-page empty-page">
        <View className="empty-icon">
          <LucideIcon name="package-search" size="xl" />
        </View>
        <Text className="empty-title">{current.message && current.message !== '未找到该货号' ? '库存服务暂不可用' : '未找到该货号'}</Text>
        <Text className="empty-copy">{current.message && current.message !== '未找到该货号' ? `${current.message}，请稍后重试。` : `货号 ${current.query || '-'} 没有对应记录，请核对后再试。`}</Text>
        <View className="back-btn" hoverClass="none" onClick={goBack}>
          <View className="back-icon" />
          <Text>返回查询</Text>
        </View>
      </View>
    )
  }

  return (
    <View className="result-page">
      <InventoryResult
        sku={current.sku || current.query}
        productName={current.productName || ''}
        items={items}
        total={current.total || items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}
      />
      <Text className="notice">ⓘ　{current.demo ? '当前为本地测试数据' : '数据以实际记录为准'}</Text>
      <View className="back-btn inline" hoverClass="none" onClick={goBack}>
        <View className="back-icon" />
        <Text>返回查询</Text>
      </View>
    </View>
  )
}
