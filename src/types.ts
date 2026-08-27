export interface InventoryItem {
  _id?: string
  productName: string
  sku: string
  color: string
  size: string
  quantity: number
  price: number
  sizeOrder?: number
  updatedAt?: string | Date
}
