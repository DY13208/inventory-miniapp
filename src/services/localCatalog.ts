import Taro from '@tarojs/taro'
import type { InventoryItem } from '../types'
import { demoCatalog, searchDemoCatalog, styleKey } from '../data/demoCatalog'
import { sizeRank, sortBySize, withDisplayOrder } from '../data/sizeTemplates'
import { skuKey } from '../utils/catalog'

const KEY = 'tagCatalog'

function text(value?: string) {
  return String(value || '').toUpperCase()
}

function read(): InventoryItem[] {
  const stored = Taro.getStorageSync(KEY)
  if (Array.isArray(stored)) return stored
  if (stored == null || stored === '') {
    Taro.setStorageSync(KEY, demoCatalog)
    return demoCatalog.slice()
  }
  return []
}

function write(items: InventoryItem[]) {
  Taro.setStorageSync(KEY, items)
}

function matchesGroup(item: InventoryItem, sku: string, color?: string, size?: string) {
  if (skuKey(item.sku) !== skuKey(sku)) return false
  if (color != null && String(item.color) !== String(color)) return false
  if (size != null && String(item.size) !== String(size)) return false
  return true
}

export const localCatalog = {
  list(keyword = '') {
    const q = keyword.trim().toUpperCase()
    const items = read()
    if (!q) return { items: sortBySize(items) }
    return {
      items: sortBySize(items.filter(item =>
        text(item.sku).includes(q) ||
        text(item.productName).includes(q) ||
        text(item.color).includes(q)
      ))
    }
  },
  search(sku: string) {
    const local = read()
    const query = sku.trim().toUpperCase()
    const style = styleKey(query)
    const items = sortBySize(
      local.filter(item => {
        const itemSku = text(item.sku)
        return itemSku === query || itemSku === style || itemSku.startsWith(style)
      })
    )
    if (items.length) {
      return {
        sku: styleKey(items[0].sku),
        productName: items[0].productName,
        total: items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
        items
      }
    }
    return searchDemoCatalog(sku)
  },
  create(item: InventoryItem) {
    this.createMany([item])
  },
  createMany(rows: InventoryItem[]) {
    if (!rows.length) return
    const items = read()
    const stamp = Date.now()
    rows.forEach((item, index) => {
      const skuItems = items.filter(row => skuKey(row.sku) === skuKey(item.sku))
      const maxOrder = skuItems.reduce((max, row) => Math.max(max, Number(row.displayOrder ?? -1)), -1)
      items.unshift({
        ...item,
        sku: item.sku.trim(),
        quantity: Number(item.quantity ?? 1),
        price: Number(item.price || 0),
        sizeOrder: item.sizeOrder ?? sizeRank(item.size),
        displayOrder: item.displayOrder ?? maxOrder + 1,
        _id: item._id || `local-${stamp}-${index}-${Math.random().toString(36).slice(2, 8)}`
      })
    })
    write(items)
  },
  update(item: InventoryItem) {
    write(read().map(row => {
      if (row._id !== item._id) return row
      const next = { ...row, ...item }
      if (typeof item.displayOrder !== 'number') next.displayOrder = row.displayOrder
      return next
    }))
  },
  renameSku(sku: string, productName: string) {
    write(read().map(row => skuKey(row.sku) === skuKey(sku) ? { ...row, productName } : row))
  },
  remove(id: string) {
    write(read().filter(row => row._id !== id))
  },
  removeGroup(sku: string, color?: string, size?: string) {
    write(read().filter(row => !matchesGroup(row, sku, color, size)))
  },
  reorder(sku: string, orderedIds: string[]) {
    const items = read()
    const group = withDisplayOrder(items.filter(row => skuKey(row.sku) === skuKey(sku)))
    const rank = new Map(orderedIds.map((id, index) => [id, index]))
    const next = items.map(row => {
      if (skuKey(row.sku) !== skuKey(sku) || !row._id) return row
      if (rank.has(row._id)) return { ...row, displayOrder: rank.get(row._id) }
      const fallback = group.findIndex(item => item._id === row._id)
      return { ...row, displayOrder: fallback < 0 ? row.displayOrder : fallback }
    })
    write(next)
    return { items: sortBySize(next.filter(row => skuKey(row.sku) === skuKey(sku))) }
  }
}
