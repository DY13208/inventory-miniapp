import Taro from '@tarojs/taro'
export type Session = {
  nickName: string
  isAdmin: boolean
  role: 'super_admin' | 'user'
  userCode?: string
  phoneMasked?: string
}

const KEY = 'tagSession'

export function getSession(): Session | null {
  return Taro.getStorageSync(KEY) || null
}

export function saveSession(session: Session): Session {
  Taro.setStorageSync(KEY, session)
  Taro.setStorageSync('tagUser', session)
  return session
}

export function isSuperAdmin() {
  const session = getSession()
  return !!session?.isAdmin && session.role === 'super_admin'
}

export function clearSession() {
  Taro.removeStorageSync(KEY)
  Taro.removeStorageSync('tagUser')
  Taro.removeStorageSync('inventoryUser')
}
