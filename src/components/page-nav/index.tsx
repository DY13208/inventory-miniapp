import { useMemo } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { LucideIcon } from '../lucide-icon'
import './index.css'

export type PageNavMetrics = {
  statusBarHeight: number
  navHeight: number
  menuHeight: number
  totalHeight: number
}

function readNavMetrics(): PageNavMetrics {
  const sys = Taro.getSystemInfoSync()
  const menu = Taro.getMenuButtonBoundingClientRect()
  const statusBarHeight = sys.statusBarHeight || 44
  const gap = Math.max(menu.top - statusBarHeight, 4)
  const menuHeight = menu.height || 32
  const navHeight = menuHeight + gap * 2
  return { statusBarHeight, navHeight, menuHeight, totalHeight: statusBarHeight + navHeight }
}

export function usePageNavMetrics() {
  return useMemo(readNavMetrics, [])
}

export function PageNav({ title, metrics }: { title: string; metrics: PageNavMetrics }) {
  const back = () => {
    if (Taro.getCurrentPages().length > 1) Taro.navigateBack({ delta: 1 })
    else Taro.reLaunch({ url: '/pages/index/index' })
  }

  return (
    <View className="page-nav" style={{ paddingTop: metrics.statusBarHeight, height: metrics.totalHeight }}>
      <View className="page-nav-inner" style={{ height: metrics.navHeight }}>
        <View className="page-nav-back" style={{ height: metrics.menuHeight, width: metrics.menuHeight }} onClick={back}>
          <LucideIcon name="chevron-left" size="sm" />
        </View>
        <Text className="page-nav-title">{title}</Text>
      </View>
    </View>
  )
}
