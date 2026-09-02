import type { InventoryItem } from '../types'
import { sortBySize } from './sizeTemplates'

/** 云函数未部署时用于核对查询交互；正式数据仍以云数据库为准。 */
export const demoCatalog: InventoryItem[] = [
  { _id: 'demo-1', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black', size: 'XS', quantity: 1, price: 2800, sizeOrder: 3, displayOrder: 0 },
  { _id: 'demo-2', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black', size: 'S', quantity: 2, price: 2600, sizeOrder: 4, displayOrder: 1 },
  { _id: 'demo-3', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black', size: 'M', quantity: 3, price: 2600, sizeOrder: 5, displayOrder: 2 },
  { _id: 'demo-4', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black', size: 'L', quantity: 2, price: 2500, sizeOrder: 6, displayOrder: 3 },
  { _id: 'demo-5', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black', size: 'XL', quantity: 1, price: 2400, sizeOrder: 7, displayOrder: 4 },
  { _id: 'demo-6', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black', size: 'XXL', quantity: 1, price: 2300, sizeOrder: 8, displayOrder: 5 },
  { _id: 'demo-7', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black Sapphire Heather', size: 'M', quantity: 1, price: 2900, sizeOrder: 5, displayOrder: 6 },
  { _id: 'demo-8', productName: 'Gamma Hoody M', sku: 'X000009905', color: 'Black Sapphire Heather', size: 'L', quantity: 1, price: 2700, sizeOrder: 6, displayOrder: 7 }
]

export function styleKey(sku: string) {
  const value = sku.trim().toUpperCase()
  const arcteryx = value.match(/^(X\d{9})/)
  return arcteryx ? arcteryx[1] : value
}

export function searchDemoCatalog(sku: string) {
  const query = sku.trim().toUpperCase()
  const style = styleKey(query)
  const items = sortBySize(
    demoCatalog.filter(item => {
      const itemSku = item.sku.toUpperCase()
      return itemSku === query || itemSku === style || itemSku.startsWith(style)
    })
  )
  if (!items.length) return null
  return {
    sku: styleKey(items[0].sku),
    productName: items[0].productName,
    total: items.reduce((sum, item) => sum + item.quantity, 0),
    items
  }
}
