import { useEffect, useMemo, useState } from 'react'
import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { api } from '../../services/cloud'
import type { InventoryItem } from '../../types'
import { sizeRank, sizeTemplates, sortBySize, templateById } from '../../data/sizeTemplates'
import './index.css'

const empty: InventoryItem = { productName: '', sku: '', color: '', size: '', quantity: 0, price: 0 }

export default function Admin() {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [items, setItems] = useState<InventoryItem[]>([])
  const [keyword, setKeyword] = useState('')
  const [form, setForm] = useState<InventoryItem>(empty)
  const [templateId, setTemplateId] = useState(sizeTemplates[0].id)
  const [pickedSizes, setPickedSizes] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const template = useMemo(() => templateById(templateId), [templateId])
  const listed = useMemo(() => sortBySize(items), [items])

  const load = async () => {
    try {
      setItems((await api.listCatalog(keyword)).items)
    } catch (e: any) {
      Taro.showToast({ title: e.message || '加载失败', icon: 'none' })
    }
  }

  useEffect(() => {
    api.checkAdmin()
      .then(async r => {
        setAllowed(!!r.isAdmin)
        if (r.isAdmin) await load()
      })
      .catch(async () => {
        setAllowed(true)
        await load()
      })
  }, [])

  if (allowed === null) return <View className="p-8">权限校验中…</View>
  if (!allowed) return <View className="p-8"><Text className="text-lg font-bold">无权限访问</Text></View>

  const payload = (size: string, extra: Partial<InventoryItem> = {}): InventoryItem => ({
    ...form,
    ...extra,
    size,
    sizeOrder: sizeRank(size),
    quantity: Number(extra.quantity ?? form.quantity ?? 0),
    price: Number(extra.price ?? form.price ?? 0)
  })

  const save = async () => {
    if (!form.productName || !form.sku) return Taro.showToast({ title: '品名和货号必填', icon: 'none' })
    if (!form.size) return Taro.showToast({ title: '请选择或填写尺码', icon: 'none' })
    setSaving(true)
    try {
      const item = payload(form.size)
      if (form._id) await api.updateCatalog(item)
      else await api.createCatalog(item)
      setForm(empty)
      await load()
      Taro.showToast({ title: '已保存', icon: 'success' })
    } catch (e: any) {
      Taro.showToast({ title: e.message || '保存失败', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  const saveTemplateRows = async () => {
    if (!form.productName || !form.sku) return Taro.showToast({ title: '品名和货号必填', icon: 'none' })
    if (!form.color) return Taro.showToast({ title: '请填写颜色', icon: 'none' })
    const sizes = pickedSizes.length ? pickedSizes : template.sizes
    setSaving(true)
    try {
      for (const size of sizes) {
        await api.createCatalog(payload(size))
      }
      setForm(empty)
      setPickedSizes([])
      await load()
      Taro.showToast({ title: `已写入 ${sizes.length} 条`, icon: 'success' })
    } catch (e: any) {
      Taro.showToast({ title: e.message || '写入失败', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id?: string) => {
    if (!id) return
    const ok = await Taro.showModal({ title: '确认删除', content: '删除后不可恢复' })
    if (ok.confirm) {
      await api.deleteCatalog(id)
      await load()
    }
  }

  const upload = async (mode: 'update' | 'replace') => {
    if (mode === 'replace') {
      const r = await Taro.showModal({ title: '覆盖全部记录？', content: '将先清空现有记录，请确认已备份。' })
      if (!r.confirm) return
    }
    const choose = await Taro.chooseMessageFile({ count: 1, type: 'file', extension: ['xlsx', 'xls', 'csv'] })
    const file = choose.tempFiles[0]
    const up = await Taro.cloud.uploadFile({ cloudPath: `catalog-import/${Date.now()}-${file.name}`, filePath: file.path })
    const res = await api.importCatalog(up.fileID, mode)
    Taro.showToast({ title: `完成 ${res.inserted + res.updated} 条`, icon: 'none' })
    await load()
  }

  const chooseImportMode = async () => {
    const r = await Taro.showActionSheet({ itemList: ['更新导入（保留原数据）', '覆盖全部记录'] })
    await upload(r.tapIndex === 0 ? 'update' : 'replace')
  }

  const toggleSize = (size: string) => {
    setForm({ ...form, size })
    setPickedSizes(current => current.includes(size) ? current.filter(item => item !== size) : [...current, size])
  }

  const fields: Array<[keyof InventoryItem, string, string]> = [
    ['productName', '品名', '文本'],
    ['sku', '货号 / 款号', '文本'],
    ['color', '颜色', '文本'],
    ['quantity', '数量', '数字'],
    ['price', '价值', '数字']
  ]

  return (
    <View className="admin-page">
      <View className="action-row">
        <Button onClick={chooseImportMode} className="import-button">⇧　导入表格</Button>
        <Button onClick={() => { setForm({ ...empty }); setPickedSizes([]) }} className="add-button">＋　新增条目</Button>
      </View>
      <View className="admin-search">
        <Text>⌕</Text>
        <Input value={keyword} confirmType="search" onConfirm={load} onInput={e => setKeyword(e.detail.value)} placeholder="搜索货号或品名..." />
        <Button onClick={load}>搜索</Button>
      </View>

      <View className="editor">
        <Text className="section-title">{form._id ? '编辑条目' : '新增条目'}</Text>
        <View className="fields">
          {fields.map(([k, label, type]) => (
            <View className={`field ${k === 'color' || k === 'productName' ? 'wide' : ''}`} key={String(k)}>
              <Text>{label}</Text>
              <Input
                type={type === '数字' ? 'digit' : 'text'}
                value={String(form[k] ?? '')}
                placeholder={`请输入${label}`}
                onInput={e => setForm({ ...form, [k]: type === '数字' ? Number(e.detail.value) : e.detail.value })}
              />
            </View>
          ))}
        </View>

        <Text className="section-title template-title">尺码模板</Text>
        <View className="template-row">
          {sizeTemplates.map(item => (
            <Text
              key={item.id}
              className={`template-chip ${templateId === item.id ? 'active' : ''}`}
              onClick={() => { setTemplateId(item.id); setPickedSizes([]) }}
            >
              {item.name}
            </Text>
          ))}
        </View>
        <View className="size-row">
          {template.sizes.map(size => (
            <Text
              key={size}
              className={`size-chip ${(form.size === size || pickedSizes.includes(size)) ? 'active' : ''}`}
              onClick={() => toggleSize(size)}
            >
              {size}
            </Text>
          ))}
        </View>
        <View className="field size-manual">
          <Text>手动尺码 / 排序覆盖</Text>
          <Input value={form.size} placeholder="也可直接填写，如 175/100A (M)" onInput={e => setForm({ ...form, size: e.detail.value })} />
        </View>
        <Text className="hint">点选模板尺码可写入当前条目；也可按模板一次生成多条。后台会按 XS→XXL、裤装腰围/女裤码自动排序。</Text>
        <View className="editor-actions">
          <Button loading={saving} disabled={saving} onClick={save} className="save">保存本条</Button>
          {!form._id && <Button loading={saving} disabled={saving} onClick={saveTemplateRows}>按模板生成</Button>}
          {form._id && <Button onClick={() => { setForm({ ...empty }); setPickedSizes([]) }}>取消编辑</Button>}
        </View>
      </View>

      <View className="inventory-list">
        <View className="list-head">
          <Text>条目列表</Text>
          <Text>共 {listed.length} 条</Text>
        </View>
        {listed.length === 0 ? (
          <View className="admin-empty">
            <Text className="database">▤</Text>
            <Text className="empty-name">暂无记录</Text>
            <Text>请导入表格或手动新增条目</Text>
          </View>
        ) : listed.map(it => (
          <View key={it._id} className="inventory-row">
            <View className="item-main">
              <Text className="item-name">{it.productName}</Text>
              <Text className="item-meta">{it.sku}　{it.color || '-'} / {it.size || '-'}</Text>
            </View>
            <View className="item-number">
              <Text className={it.quantity > 0 ? 'stock-number' : 'stock-number zero'}>{it.quantity}</Text>
              <Text>¥{Number(it.price).toFixed(2)}</Text>
            </View>
            <View className="row-actions">
              <Text onClick={() => setForm({ ...it })}>编辑</Text>
              <Text className="delete" onClick={() => remove(it._id)}>删除</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}
