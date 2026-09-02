import Taro from '@tarojs/taro'
import type { InventoryItem } from '../types'
import { localCatalog } from './localCatalog'
import { saveSession } from './session'
import { mergeCatalogItems, skuKey } from '../utils/catalog'

export const CATALOG_CHANGED = 'catalog:changed'
const CATALOG_CACHE_KEY = 'tagCatalogRemoteCache'
const CATALOG_CACHE_TTL = 2 * 60 * 1000

type CatalogCache = {
  items: InventoryItem[]
  savedAt: number
}

let catalogListRequest: Promise<{ items: InventoryItem[] }> | null = null

function notifyCatalogChanged() {
  Taro.removeStorageSync(CATALOG_CACHE_KEY)
  Taro.eventCenter.trigger(CATALOG_CHANGED)
}

function localDrafts() {
  return localCatalog.list().items.filter(item => String(item._id || '').startsWith('local-'))
}

function readCatalogCache(): CatalogCache | null {
  const cached = Taro.getStorageSync(CATALOG_CACHE_KEY) as CatalogCache | null
  if (!cached || !Array.isArray(cached.items) || !Number.isFinite(cached.savedAt)) return null
  return cached
}

function cachedCatalog(keyword = '') {
  const cached = readCatalogCache()
  if (!cached) return null
  const q = keyword.trim().toUpperCase()
  const remote = q
    ? cached.items.filter(item => `${item.sku || ''} ${item.productName || ''} ${item.color || ''}`.toUpperCase().includes(q))
    : cached.items
  const drafts = localDrafts().filter(item => !q || `${item.sku || ''} ${item.productName || ''} ${item.color || ''}`.toUpperCase().includes(q))
  return { items: mergeCatalogItems(remote, drafts), savedAt: cached.savedAt }
}

async function fetchCatalog(keyword = '', allowLocalFallback = true) {
  const q = keyword.trim().toUpperCase()
  const extras = q
    ? localDrafts().filter(item => `${item.sku || ''} ${item.productName || ''} ${item.color || ''}`.toUpperCase().includes(q))
    : localDrafts()
  try {
    const remote = await call<{ items: InventoryItem[] }>('getInventoryList', { keyword })
    if (!q) {
      Taro.setStorageSync(CATALOG_CACHE_KEY, { items: remote.items || [], savedAt: Date.now() } satisfies CatalogCache)
    }
    return { items: mergeCatalogItems(remote.items || [], allowLocalFallback ? extras : []) }
  } catch (error) {
    if (!allowLocalFallback) throw error
    return cachedCatalog(keyword) || localCatalog.list(keyword)
  }
}

export type ManagedUser = {
  _id: string
  displayName: string
  userCode: string
  role: 'super_admin' | 'user'
  enabled: boolean
  lastLoginAt?: string | Date
}

function getWxCloud() {
  try {
    const cloud = typeof wx !== 'undefined' ? wx.cloud : undefined
    if (cloud && typeof cloud.callFunction === 'function') return cloud
  } catch (_) {}
  return null
}

async function call<T>(name: string, data: Record<string, any> = {}): Promise<T> {
  const cloud = getWxCloud()
  if (!cloud) throw new Error('云能力不可用')
  let res: { result: unknown }
  try {
    res = await cloud.callFunction({ name, data })
  } catch (error: any) {
    const code = error?.errCode ?? error?.code
    const raw = String(error?.errMsg || error?.message || '').replace(/^cloud\.callFunction:fail\s*/i, '')
    if (Number(code) === -504002 || raw.includes('-504002')) {
      throw new Error(`云函数 ${name} 执行失败，请确认已重新部署`)
    }
    throw new Error(raw || `云函数 ${name} 调用失败`)
  }
  const result = res.result as any
  if (!result?.success) throw new Error(result?.message || '请求失败')
  return result.data as T
}

export const api = {
  async login(displayName = '') {
    const data = await call<{ nickName: string; userCode: string; role: 'super_admin' | 'user'; isAdmin: boolean }>('login', { displayName })
    return saveSession(data)
  },
  async checkAdmin() {
    return call<{ isAdmin: boolean }>('checkAdmin')
  },
  async listUsers(keyword = '') {
    return call<{ users: ManagedUser[] }>('listUsers', { keyword })
  },
  async updateUserRole(userId: string, role: 'super_admin' | 'user', enabled = true) {
    return call<{ updated: boolean }>('updateUserRole', { userId, role, enabled })
  },
  async searchCatalog(sku: string) {
    const extras = localDrafts().filter(item => {
      const value = skuKey(item.sku)
      const query = skuKey(sku)
      return value === query || value.startsWith(query) || query.startsWith(value)
    })
    if (getWxCloud()) {
      const data = await call<{ sku: string; productName: string; total: number; items: InventoryItem[] }>('searchInventory', { sku })
      const items = mergeCatalogItems(data.items || [], extras)
      return {
        ...data,
        items,
        total: items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
      }
    }
    const data = localCatalog.search(sku)
    if (!data) throw new Error('未找到该货号')
    return { ...data, demo: true }
  },
  async listCatalog(keyword = '', options: { authoritative?: boolean } = {}) {
    if (options.authoritative) return fetchCatalog(keyword, false)
    if (keyword.trim()) return fetchCatalog(keyword)
    if (catalogListRequest) return catalogListRequest
    catalogListRequest = fetchCatalog()
    try {
      return await catalogListRequest
    } finally {
      catalogListRequest = null
    }
  },
  getCachedCatalog(keyword = '') {
    return cachedCatalog(keyword)
  },
  async prefetchCatalog() {
    const cached = readCatalogCache()
    if (cached && Date.now() - cached.savedAt < CATALOG_CACHE_TTL) return cachedCatalog()
    return this.listCatalog()
  },
  async createCatalog(item: InventoryItem) {
    return this.createCatalogMany([item])
  },
  async createCatalogMany(items: InventoryItem[]) {
    const rows = items.filter(item => String(item.size || '').trim())
    if (!rows.length) throw new Error('请填写尺码')
    if (!getWxCloud()) {
      localCatalog.createMany(rows)
      notifyCatalogChanged()
      return { inserted: rows.length }
    }
    const first = rows[0]
    const data = await call<{ inserted: number }>('createInventory', {
      productName: first.productName,
      sku: first.sku,
      color: first.color,
      price: first.price,
      sizes: rows.map(item => ({
        size: item.size,
        quantity: item.quantity,
        price: item.price,
        sizeOrder: item.sizeOrder,
        displayOrder: item.displayOrder
      }))
    })
    notifyCatalogChanged()
    return { inserted: Number(data.inserted || rows.length) }
  },
  async renameCatalog(sku: string, productName: string, sourceId = '') {
    const normalizedSku = skuKey(sku)
    const nextName = String(productName || '').trim()
    if (!normalizedSku || !nextName) throw new Error('货号和品名不能为空')

    if (String(sourceId).startsWith('local-')) {
      localCatalog.renameSku(sku, nextName)
      notifyCatalogChanged()
      return { updated: true }
    }

    await call('updateInventory', { action: 'renameSku', sku, productName: nextName })
    notifyCatalogChanged()
    return { updated: true }
  },
  async updateCatalog(item: InventoryItem, options: { syncName?: boolean } = {}) {
    if (String(item._id || '').startsWith('local-') || !getWxCloud()) {
      localCatalog.update(item)
      if (options.syncName && item.sku && item.productName) localCatalog.renameSku(item.sku, item.productName)
      notifyCatalogChanged()
      return { updated: true }
    }
    const data = await call('updateInventory', { ...item, syncName: !!options.syncName })
    notifyCatalogChanged()
    return data
  },
  async deleteCatalog(_id: string) {
    if (String(_id).startsWith('local-') || !getWxCloud()) {
      localCatalog.remove(_id)
      notifyCatalogChanged()
      return { removed: 1 }
    }
    const data = await call('deleteInventory', { _id })
    notifyCatalogChanged()
    return data
  },
  async deleteCatalogGroup(sku: string, color?: string, size?: string) {
    if (!getWxCloud()) {
      localCatalog.removeGroup(sku, color, size)
      notifyCatalogChanged()
      return { removed: true }
    }
    const data = await call('deleteInventory', { sku, color, size })
    notifyCatalogChanged()
    return data
  },
  async reorderCatalog(sku: string, orderedIds: string[]) {
    if (!getWxCloud() || orderedIds.every(id => String(id).startsWith('local-'))) {
      const data = localCatalog.reorder(sku, orderedIds)
      notifyCatalogChanged()
      return data
    }
    const data = await call<{ updated: number }>('reorderInventory', { sku, orderedIds })
    notifyCatalogChanged()
    return data
  },
  async importCatalog(fileID: string, mode: 'update' | 'replace') {
    const data = await call<{ inserted: number; updated: number }>('importInventory', { fileID, mode })
    notifyCatalogChanged()
    return data
  }
}
