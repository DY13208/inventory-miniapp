import Taro from '@tarojs/taro'
import { api } from './cloud'
import { getSession } from './session'

export async function resolveIsAdmin() {
  if (!getSession()) return false
  try {
    const result = await api.checkAdmin()
    return !!result.isAdmin
  } catch {
    return false
  }
}

export async function ensureAdminAccess() {
  if (!getSession()) {
    Taro.showToast({ title: '请先登录', icon: 'none' })
    setTimeout(() => Taro.redirectTo({ url: '/pages/profile/index' }), 350)
    return false
  }
  const allowed = await resolveIsAdmin()
  if (allowed) return true
  Taro.showToast({ title: '仅管理员可维护库存', icon: 'none' })
  setTimeout(() => Taro.navigateTo({ url: '/pages/admin-login/index' }), 350)
  return false
}
