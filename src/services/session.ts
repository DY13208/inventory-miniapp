import Taro from '@tarojs/taro'
import { isOwnerOpenid } from '../data/owner'

export type Session = {
  nickName: string
  openid: string
  isAdmin: boolean
  role: 'super_admin'
}

const KEY = 'tagSession'

export function getSession(): Session | null {
  return Taro.getStorageSync(KEY) || null
}

export function saveSuperAdmin(openid: string): Session {
  const session: Session = {
    nickName: '超级管理员',
    openid,
    isAdmin: true,
    role: 'super_admin'
  }
  Taro.setStorageSync(KEY, session)
  Taro.setStorageSync('tagUser', session)
  return session
}

export function isSuperAdmin() {
  const session = getSession()
  return !!session?.isAdmin || isOwnerOpenid(session?.openid)
}
