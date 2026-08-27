import Taro from '@tarojs/taro'
import type { InventoryItem } from '../types'
import { demoCatalog, searchDemoCatalog, styleKey } from '../data/demoCatalog'
import { sortBySize } from '../data/sizeTemplates'

const KEY = 'tagCatalog'

function read(): InventoryItem[] {
  const stored = Taro.getStorageSync(KEY)
  if (Array.isArray(stored) && stored.length) return stored
  Taro.setStorageSync(KEY, demoCatalog)
  return demoCatalog
}

function write(items: InventoryItem[]) {
  Taro.setStorageSync(KEY, items)
}

export const localCatalog = {
  list(keyword = '') {
    const q = keyword.trim().toUpperCase()
    const items = read()
    if (!q) return { items }
    return {
      items: items.filter(item =>
        item.sku.toUpperCase().includes(q) ||
        item.productName.toUpperCase().includes(q) ||
        item.color.toUpperCase().includes(q)
      )
    }
  },
  search(sku: string) {
    const local = read()
    const query = sku.trim().toUpperCase()
    const style = styleKey(query)
    const items = sortBySize(
      local.filter(item => {
        const itemSku = item.sku.toUpperCase()
        return (itemSku === query || itemSku === style || itemSku.startsWith(style)) && item.quantity > 0
      })
    )
    if (items.length) {
      return {
        sku: styleKey(items[0].sku),
        productName: items[0].productName,
        total: items.reduce((sum, item) => sum + item.quantity, 0),
        items
      }
    }
    return searchDemoCatalog(sku)
  },
  create(item: InventoryItem) {
    const items = read()
    items.unshift({ ...item, _id: item._id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` })
    write(items)
  },
  update(item: InventoryItem) {
    write(read().map(row => row._id === item._id ? { ...row, ...item } : row))
  },
  remove(id: string) {
    write(read().filter(row => row._id !== id))
  }
}
