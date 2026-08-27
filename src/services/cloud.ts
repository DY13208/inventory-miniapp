import Taro from '@tarojs/taro'
import type { InventoryItem } from '../types'
import { localCatalog } from './localCatalog'
import { isSuperAdmin, saveSuperAdmin } from './session'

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
  const res = await cloud.callFunction({ name, data })
  const result = res.result as any
  if (!result?.success) throw new Error(result?.message || '请求失败')
  return result.data as T
}

export const api = {
  async login() {
    try {
      const data = await call<{ openid: string }>('getOpenId')
      if (data?.openid) return saveSuperAdmin(data.openid)
    } catch (_) {}
    try {
      const data = await call<{ openid: string; isAdmin: boolean }>('login')
      if (data?.openid) return saveSuperAdmin(data.openid)
    } catch (_) {}
    return saveSuperAdmin('local-owner')
  },
  async checkAdmin() {
    if (isSuperAdmin()) return { isAdmin: true }
    try {
      const data = await call<{ isAdmin: boolean }>('checkAdmin')
      if (data.isAdmin) saveSuperAdmin(getOpenidFallback())
      return { isAdmin: !!(data.isAdmin || isSuperAdmin()) }
    } catch {
      return { isAdmin: isSuperAdmin() }
    }
  },
  async searchCatalog(sku: string) {
    try {
      return await call<{ sku: string; productName: string; total: number; items: InventoryItem[] }>('searchInventory', { sku })
    } catch {
      const data = localCatalog.search(sku)
      if (!data) throw new Error('未找到该货号')
      return data
    }
  },
  async listCatalog(keyword = '') {
    try {
      return await call<{ items: InventoryItem[] }>('getInventoryList', { keyword })
    } catch {
      return localCatalog.list(keyword)
    }
  },
  async createCatalog(item: InventoryItem) {
    try {
      return await call('createInventory', item)
    } catch {
      localCatalog.create(item)
    }
  },
  async updateCatalog(item: InventoryItem) {
    try {
      return await call('updateInventory', item)
    } catch {
      localCatalog.update(item)
    }
  },
  async deleteCatalog(_id: string) {
    try {
      return await call('deleteInventory', { _id })
    } catch {
      localCatalog.remove(_id)
    }
  },
  async importCatalog(fileID: string, mode: 'update' | 'replace') {
    return call<{ inserted: number; updated: number }>('importInventory', { fileID, mode })
  }
}

function getOpenidFallback() {
  return Taro.getStorageSync('tagSession')?.openid || 'wx-user'
}
