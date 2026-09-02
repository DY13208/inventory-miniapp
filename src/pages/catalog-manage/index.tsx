import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View, Text, Input, Button } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { api, CATALOG_CHANGED } from '../../services/cloud'
import { ensureAdminAccess } from '../../services/adminGuard'
import { importInventorySpreadsheet, downloadImportTemplate } from '../../services/catalogImport'
import type { InventoryItem } from '../../types'
import { formatValue, groupCatalog, orderedIdsForMove, type CatalogGroup } from '../../utils/catalog'
import { LucideIcon } from '../../components/lucide-icon'
import { PageNav, usePageNavMetrics } from '../../components/page-nav'
import './index.css'

export default function CatalogManage() {
  const [keyword, setKeyword] = useState('')
  const [groups, setGroups] = useState<CatalogGroup[]>(() => groupCatalog(api.getCachedCatalog()?.items))
  const [visibleGroupCount, setVisibleGroupCount] = useState(8)
  const [loading, setLoading] = useState(false)
  const [moving, setMoving] = useState(false)
  const [ready, setReady] = useState(false)
  const [allowed, setAllowed] = useState(false)
  const nav = usePageNavMetrics()
  const keywordRef = useRef('')
  const loadRef = useRef<(value?: string) => Promise<void>>(async () => {})
  const suppressNextCatalogReload = useRef(false)
  const visibleGroups = useMemo(() => groups.slice(0, visibleGroupCount), [groups, visibleGroupCount])

  keywordRef.current = keyword

  const load = useCallback(async (value?: string) => {
    const query = value ?? keywordRef.current
    setLoading(true)
    try {
      const data = await api.listCatalog(query, { authoritative: true })
      setGroups(groupCatalog(data?.items))
      setVisibleGroupCount(8)
    } catch (error: any) {
      setGroups([])
      Taro.showToast({ title: error.message || '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
      Taro.stopPullDownRefresh()
    }
  }, [])

  loadRef.current = load

  useDidShow(() => {
    setAllowed(false)
    setReady(false)
    void (async () => {
      const ok = await ensureAdminAccess()
      setAllowed(ok)
      setReady(true)
      if (ok) await loadRef.current()
    })()
  })

  usePullDownRefresh(() => {
    if (allowed) void loadRef.current()
    else Taro.stopPullDownRefresh()
  })

  useEffect(() => {
    const onChange = () => {
      if (suppressNextCatalogReload.current) {
        suppressNextCatalogReload.current = false
        return
      }
      if (allowed) void loadRef.current()
    }
    Taro.eventCenter.on(CATALOG_CHANGED, onChange)
    return () => {
      Taro.eventCenter.off(CATALOG_CHANGED, onChange)
    }
  }, [allowed])

  const move = async (group: CatalogGroup, item: InventoryItem, dir: -1 | 1) => {
    if (!item._id || moving) return
    const orderedIds = orderedIdsForMove(group.items, item._id, dir)
    if (!orderedIds) return
    const order = new Map(orderedIds.map((id, index) => [id, index]))
    setGroups(current => groupCatalog(current.flatMap(currentGroup =>
      currentGroup.sku !== group.sku
        ? currentGroup.items
        : currentGroup.items.map(row => row._id && order.has(row._id) ? { ...row, displayOrder: order.get(row._id) } : row)
    )))
    setMoving(true)
    suppressNextCatalogReload.current = true
    try {
      await api.reorderCatalog(group.sku, orderedIds)
      Taro.showToast({ title: `已移动颜色 ${item.color || '-'}`, icon: 'success' })
    } catch (error: any) {
      suppressNextCatalogReload.current = false
      await load()
      Taro.showToast({ title: error.message || '排序失败', icon: 'none' })
    } finally {
      setMoving(false)
    }
  }

  const edit = (item: InventoryItem) => {
    if (!item._id) return
    Taro.navigateTo({ url: `/pages/catalog-form/index?id=${item._id}` })
  }

  const addColor = (group: CatalogGroup) => {
    const query = `sku=${encodeURIComponent(group.sku)}&productName=${encodeURIComponent(group.productName)}`
    Taro.navigateTo({ url: `/pages/catalog-form/index?${query}` })
  }

  const editProductName = (group: CatalogGroup) => {
    const item = group.items.find(row => row._id)
    if (!item?._id) return
    Taro.navigateTo({ url: `/pages/catalog-form/index?id=${item._id}&mode=name` })
  }

  const removeSku = async (group: CatalogGroup) => {
    const confirm = await Taro.showModal({
      title: '删除本货号？',
      content: `将删除 ${group.sku} 下全部颜色和尺码，不可恢复。`,
      confirmColor: '#EF4444'
    })
    if (!confirm.confirm) return
    try {
      await api.deleteCatalogGroup(group.sku)
      await load()
      Taro.showToast({ title: '已删除', icon: 'success' })
    } catch (error: any) {
      Taro.showToast({ title: error.message || '删除失败', icon: 'none' })
    }
  }

  const remove = async (group: CatalogGroup, item: InventoryItem) => {
    const sheet = await Taro.showActionSheet({
      itemList: ['删除此尺码', '删除此颜色', '删除本货号']
    }).catch(() => null)
    if (!sheet) return
    const labels = ['此尺码', `颜色 ${item.color || '-'}`, `货号 ${group.sku}`]
    const confirm = await Taro.showModal({
      title: '确认删除',
      content: `将删除${labels[sheet.tapIndex]}，删除后不可恢复。`,
      confirmColor: '#EF4444'
    })
    if (!confirm.confirm) return
    try {
      if (sheet.tapIndex === 0) await api.deleteCatalogGroup(group.sku, item.color, item.size)
      if (sheet.tapIndex === 1) await api.deleteCatalogGroup(group.sku, item.color)
      if (sheet.tapIndex === 2) await api.deleteCatalogGroup(group.sku)
      await load()
      Taro.showToast({ title: '已删除', icon: 'success' })
    } catch (error: any) {
      Taro.showToast({ title: error.message || '删除失败', icon: 'none' })
    }
  }

  const onDownloadTemplate = async () => {
    try {
      await downloadImportTemplate()
    } catch (error: any) {
      const msg = String(error?.errMsg || error?.message || '')
      if (msg.includes('cancel')) return
      Taro.showToast({ title: msg.replace(/^\w+:fail\s*/i, '') || '模板打开失败', icon: 'none' })
    }
  }

  const onImport = async () => {
    try {
      await importInventorySpreadsheet()
      await load()
    } catch (error: any) {
      const msg = String(error?.errMsg || error?.message || '')
      if (msg.includes('cancel')) return
      Taro.showToast({ title: msg.replace(/^\w+:fail\s*/i, '') || '导入失败', icon: 'none' })
    }
  }

  if (!ready) return <View className="ledger-page" style={{ paddingTop: nav.totalHeight + 24 }}><PageNav title="记录管理" metrics={nav} /><Text className="ledger-status">核对权限…</Text></View>
  if (!allowed) return <View className="ledger-page" style={{ paddingTop: nav.totalHeight + 24 }}><PageNav title="记录管理" metrics={nav} /><Text className="ledger-status">无权限访问</Text></View>

  return (
    <View className="ledger-page" style={{ paddingTop: nav.totalHeight + 24 }}>
      <PageNav title="记录管理" metrics={nav} />

      <View className="ledger-toolbar">
        <View className="ledger-search">
          <LucideIcon name="search" size="sm" />
          <Input
            value={keyword}
            confirmType="search"
            placeholder="搜索货号、品名、颜色"
            onConfirm={() => load()}
            onInput={e => setKeyword(e.detail.value)}
          />
          <Text className="search-go" onClick={() => load()}>{loading ? '…' : '搜索'}</Text>
        </View>
        <View className="ledger-ops">
          <Button className="op-btn" onClick={onDownloadTemplate}><LucideIcon name="download" size="sm" /><Text>下载模板</Text></Button>
          <Button className="op-btn" onClick={onImport}><LucideIcon name="upload" size="sm" /><Text>导入表格</Text></Button>
          <Button className="op-btn primary" onClick={() => Taro.navigateTo({ url: '/pages/catalog-form/index' })}><LucideIcon name="circle-plus" size="sm" /><Text>添加记录</Text></Button>
        </View>
        <Text className="ledger-hint">先下载模板填写：产品名称、货号、颜色、尺码、数量、售价</Text>
      </View>

      {!groups.length && (
        <View className="ledger-empty">
          <Text className="empty-title">没有可管理的记录</Text>
          <Text className="empty-copy">用表格批量导入，或逐条添加货号、颜色和尺码。</Text>
        </View>
      )}
      {visibleGroups.map(group => (
        <View className="sheet" key={group.sku}>
          <View className="sheet-head">
            <View className="sheet-copy">
              <View className="sheet-identity">
                <Text className="sheet-sku">{group.sku}</Text>
                <Text className={`sheet-name ${group.productName ? '' : 'empty'}`}>{group.productName || '未设置品名'}</Text>
                <Text className="sheet-rename" onClick={() => editProductName(group)}>修改品名</Text>
              </View>
              <Text className="sheet-add" onClick={() => addColor(group)}>+ 新增颜色 / 尺码</Text>
            </View>
            <Text className="sheet-wipe" onClick={() => removeSku(group)}>删除货号</Text>
          </View>
          <View className="grid-row grid-head">
            <Text>颜色</Text>
            <Text>尺码</Text>
            <Text>数量</Text>
            <Text>价值</Text>
            <Text>颜色排序</Text>
            <Text>操作</Text>
          </View>
          {(group.items || []).map((item, index) => (
            <View className="grid-block" key={item._id || `${item.color}-${item.size}-${index}`}>
              <View className="grid-row">
                <Text className="g-color">{item.color || '-'}</Text>
                <Text className="g-size">{item.size || '-'}</Text>
                <Text className="g-qty">{item.quantity}</Text>
                <Text className="g-price">{formatValue(item.price)}</Text>
                <View className="g-sort">
                  <View className={moving || index === 0 || group.items[index - 1]?.color === item.color ? 'step off' : 'step'} onClick={() => !moving && index > 0 && group.items[index - 1]?.color !== item.color && move(group, item, -1)}><LucideIcon name="arrow-up" size="sm" /></View>
                  <View className={moving || index === group.items.length - 1 || group.items[index + 1]?.color === item.color ? 'step off' : 'step'} onClick={() => !moving && index < group.items.length - 1 && group.items[index + 1]?.color !== item.color && move(group, item, 1)}><LucideIcon name="arrow-down" size="sm" /></View>
                </View>
                <Text className="row-wipe" onClick={() => remove(group, item)}>删除</Text>
              </View>
              <View className="grid-edit">
                <Text onClick={() => edit(item)}>修改颜色 / 尺码 / 数量 / 价值</Text>
              </View>
            </View>
          ))}
          <View className="sheet-foot">
            <Text>本货号合计</Text>
            <Text>{group.total}</Text>
          </View>
        </View>
      ))}
      {visibleGroupCount < groups.length && (
        <View className="ledger-more" onClick={() => setVisibleGroupCount(count => count + 8)}>
          <Text>加载更多</Text>
          <Text>{visibleGroupCount} / {groups.length}</Text>
        </View>
      )}
    </View>
  )
}
