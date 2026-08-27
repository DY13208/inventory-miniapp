import { useState } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { InventoryItem } from '../../types'
import { sortBySize } from '../../data/sizeTemplates'
import './index.css'

type Result = {
  empty: boolean
  query: string
  demo?: boolean
  sku?: string
  productName?: string
  total?: number
  items?: InventoryItem[]
}

function formatValue(value?: number) {
  return `¥${Number(value || 0).toFixed(2)}`
}

export default function ResultPage() {
  const [result] = useState<Result>(() => Taro.getStorageSync('tagSearchResult') || Taro.getStorageSync('inventorySearchResult') || { empty: true, query: '' })
  const items = sortBySize(result.items || [])

  if (result.empty) {
    return (
      <View className="result-page empty-page">
        <View className="empty-icon">□</View>
        <Text className="empty-title">未找到该货号</Text>
        <Text className="empty-copy">货号 {result.query || '-'} 没有对应记录，请核对国行吊牌上的款号后再试。</Text>
        <Button onClick={() => Taro.navigateBack()} className="back-button">←　返回查询</Button>
      </View>
    )
  }

  return (
    <View className="result-page">
      <View className="product-card">
        <View className="product-head">
          <View className="product-copy">
            <Text className="product-name">{result.productName}</Text>
            <Text className="sku">款号 / 货号：{result.sku}</Text>
          </View>
          <Text className="stock-badge">● 已收录</Text>
        </View>
      </View>
      <View className="detail-card">
        <Text className="detail-title">明细</Text>
        <View className="table-row table-head">
          <Text>颜色</Text>
          <Text>尺码</Text>
          <Text>数量</Text>
          <Text>价值</Text>
        </View>
        {items.map((item, index) => (
          <View className="table-row" key={item._id || `${item.color}-${item.size}-${index}`}>
            <Text className="cell-color">{item.color || '-'}</Text>
            <Text className="cell-size">{item.size || '-'}</Text>
            <Text className="qty">{item.quantity}</Text>
            <Text className="cell-value">{formatValue(item.price)}</Text>
          </View>
        ))}
        <View className="total">
          <Text>总计</Text>
          <Text>{result.total}</Text>
        </View>
      </View>
      <Text className="notice">ⓘ　{result.demo ? '当前为本地测试数据' : '数据以实际记录为准'}</Text>
    </View>
  )
}
