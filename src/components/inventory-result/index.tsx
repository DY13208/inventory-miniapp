import { View, Text } from '@tarojs/components'
import type { InventoryItem } from '../../types'
import { formatValue } from '../../utils/catalog'
import { LucideIcon } from '../lucide-icon'
import './index.css'

type Props = {
  sku: string
  productName: string
  items: InventoryItem[]
  total: number
  manage?: boolean
  onMove?: (item: InventoryItem, dir: -1 | 1) => void
  onEdit?: (item: InventoryItem) => void
  onDeleteMenu?: (item: InventoryItem) => void
}

export default function InventoryResult({ sku, productName, items, total, manage, onMove, onEdit, onDeleteMenu }: Props) {
  return (
    <View>
      <View className="product-card">
        <View className="product-head">
          <View className="product-icon">
            <LucideIcon name="package-search" size="md" />
          </View>
          <View className="product-copy">
            <Text className="product-name">{productName}</Text>
            <Text className="sku">货号：{sku}</Text>
          </View>
          <Text className="stock-badge">● 已收录</Text>
        </View>
      </View>
      <View className="detail-card">
        <Text className="detail-title">明细</Text>
        <View className="table-row table-head">
          <Text className="cell-color column-label">颜色</Text>
          <Text className="cell-size column-label">尺码</Text>
          <Text className="cell-qty column-label">数量</Text>
          <Text className="cell-value column-label">价值</Text>
        </View>
        {items.map((item, index) => (
          <View className="result-block" key={item._id || `${item.color}-${item.size}-${index}`}>
            <View className="table-row">
              <Text className="cell-color">{item.color || '-'}</Text>
              <Text className="cell-size">{item.size || '-'}</Text>
              <Text className="cell-qty qty">{item.quantity}</Text>
              <Text className="cell-value">{formatValue(item.price)}</Text>
            </View>
            {manage && (
              <View className="row-toolbar">
                <Text className={`order-btn ${index === 0 ? 'disabled' : ''}`} onClick={() => index > 0 && onMove?.(item, -1)}>上移</Text>
                <Text className={`order-btn ${index === items.length - 1 ? 'disabled' : ''}`} onClick={() => index < items.length - 1 && onMove?.(item, 1)}>下移</Text>
                <Text className="order-btn edit" onClick={() => onEdit?.(item)}>修改</Text>
                <Text className="order-btn delete" onClick={() => onDeleteMenu?.(item)}>删除</Text>
              </View>
            )}
          </View>
        ))}
        <View className="total">
          <Text>总计</Text>
          <Text>{total}</Text>
        </View>
      </View>
    </View>
  )
}
