import type { InventoryItem } from '../types'
import { sortBySize, withDisplayOrder } from '../data/sizeTemplates'

export function formatValue(value?: number) {
  return `¥${Number(value || 0).toFixed(2)}`
}

export function skuKey(sku: string) {
  return String(sku || '').trim().toUpperCase()
}

export type CatalogGroup = {
  sku: string
  productName: string
  total: number
  items: InventoryItem[]
}

export function mergeCatalogItems(primary: InventoryItem[], secondary: InventoryItem[]) {
  const map = new Map<string, InventoryItem>()
  const put = (item: InventoryItem) => {
    const key = item._id || `${skuKey(item.sku)}|${item.color}|${item.size}|${item.price}`
    map.set(key, item)
  }
  primary.forEach(put)
  secondary.forEach(put)
  return sortBySize([...map.values()])
}

export function groupCatalog(items?: InventoryItem[] | null): CatalogGroup[] {
  const map = new Map<string, InventoryItem[]>()
  for (const item of Array.isArray(items) ? items : []) {
    if (!item) continue
    const key = skuKey(item.sku)
    if (!key) continue
    const rows = map.get(key) || []
    rows.push(item)
    map.set(key, rows)
  }
  return Array.from(map.entries()).map(([sku, rows]) => {
    const sorted = sortBySize(rows)
    const namedRow = sorted.find(item => String(item.productName || '').trim())
    return {
      sku,
      productName: namedRow?.productName || '',
      total: sorted.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      items: sorted
    }
  })
}

export function orderedIdsForMove(items: InventoryItem[], id: string, dir: -1 | 1) {
  const ordered = withDisplayOrder(items)
  const target = ordered.find(item => item._id === id)
  if (!target) return null
  const colors: string[] = []
  for (const item of ordered) {
    const color = String(item.color || '')
    if (!colors.includes(color)) colors.push(color)
  }
  const index = colors.indexOf(String(target.color || ''))
  const swap = index + dir
  if (index < 0 || swap < 0 || swap >= colors.length) return null
  const nextColors = colors.slice()
  ;[nextColors[index], nextColors[swap]] = [nextColors[swap], nextColors[index]]
  return nextColors.flatMap(color => ordered.filter(item => String(item.color || '') === color).map(item => item._id as string))
}
