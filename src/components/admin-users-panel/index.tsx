import { useEffect, useMemo, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api, type ManagedUser } from '../../services/cloud'
import '../../pages/admin-users/index.css'
import '../../pages/admin-users/embedded.css'

export default function AdminUsersPanel({ embedded = false }: { embedded?: boolean } = {}) {
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [keyword, setKeyword] = useState('')
  const [loading, setLoading] = useState(true)
  const shown = useMemo(() => users.filter(user => !keyword || user.displayName.includes(keyword) || user.userCode.toLowerCase().includes(keyword.toLowerCase())), [users, keyword])
  const admins = users.filter(user => user.role === 'super_admin' && user.enabled).length
  const load = async () => { try { setUsers((await api.listUsers()).users) } catch (error: any) { Taro.showToast({ title: error.message || '加载失败', icon: 'none' }) } finally { setLoading(false) } }
  useEffect(() => { load() }, [])

  const changeRole = async (user: ManagedUser) => {
    const promote = user.role !== 'super_admin'
    const modal = await Taro.showModal({
      title: promote ? '设为超级管理员？' : '移除超级管理员权限？',
      content: promote ? `${user.displayName} 将可以管理库存和其他管理员。` : `${user.displayName} 将恢复为普通用户。`,
      confirmText: promote ? '确认授权' : '确认移除',
      confirmColor: promote ? '#2563eb' : '#dc2626'
    })
    if (!modal.confirm) return
    try {
      await api.updateUserRole(user._id, promote ? 'super_admin' : 'user')
      await load()
      Taro.showToast({ title: promote ? '授权成功' : '权限已移除', icon: 'success' })
    } catch (error: any) {
      Taro.showToast({ title: error.message || '操作失败', icon: 'none' })
    }
  }

  return (
    <View className={`users-page ${embedded ? 'embedded' : ''}`}>
      <View className="users-hero">
        <Text className="eyebrow">安全与权限</Text>
        <Text className="title">账号管理</Text>
        <Text className="subtitle">使用公开账号编号识别用户，敏感身份标识仅保存在云端。</Text>
        <View className="stats">
          <View><Text className="stat-num">{users.length}</Text><Text>全部账号</Text></View>
          <View><Text className="stat-num">{admins}</Text><Text>超级管理员</Text></View>
        </View>
      </View>
      <View className="search-box"><Text>⌕</Text><Input value={keyword} onInput={event => setKeyword(event.detail.value)} placeholder="搜索昵称或账号编号" /></View>
      <View className="user-list">
        <View className="list-title"><Text>账号列表</Text><Text>{shown.length} 人</Text></View>
        {loading ? <View className="state">正在加载…</View> : shown.length === 0 ? <View className="state">暂无匹配账号</View> : shown.map(user => (
          <View className="user-row" key={user._id}>
            <View className="avatar">{user.displayName.slice(0, 1)}</View>
            <View className="identity"><Text className="name">{user.displayName}</Text><Text className="code">账号编号 {user.userCode}</Text></View>
            <View className="role-area">
              <Text className={`badge ${user.role === 'super_admin' ? 'admin' : ''}`}>{user.role === 'super_admin' ? '超级管理员' : '普通用户'}</Text>
              <Text className={`role-action ${user.role === 'super_admin' ? 'remove' : ''}`} onClick={() => changeRole(user)}>{user.role === 'super_admin' ? '移除权限' : '设为管理员'}</Text>
            </View>
          </View>
        ))}
      </View>
      <View className="security-note"><Text className="note-icon">✓</Text><View><Text className="note-title">身份信息已保护</Text><Text className="note-copy">页面和接口均不会返回 OpenID。新用户首次打开“我的”页面后，会自动出现在此列表。</Text></View></View>
    </View>
  )
}
