import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import { useDidShow } from '@tarojs/taro'
import { resolveIsAdmin } from '../../services/adminGuard'
import AdminUsersPanel from '../../components/admin-users-panel'
import { PageNav, usePageNavMetrics } from '../../components/page-nav'
import './index.css'

export default function Admin() {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const nav = usePageNavMetrics()

  useDidShow(() => {
    setAllowed(null)
    void resolveIsAdmin().then(setAllowed)
  })

  return (
    <View className="account-admin-page" style={{ paddingTop: nav.totalHeight }}>
      <PageNav title="账号管理" metrics={nav} />
      {allowed === null ? (
        <View className="users-page"><Text className="state">核对权限…</Text></View>
      ) : !allowed ? (
        <View className="users-page"><Text className="state">无权限访问</Text></View>
      ) : (
        <AdminUsersPanel />
      )}
    </View>
  )
}
