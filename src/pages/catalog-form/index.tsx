import { useEffect, useMemo, useState } from 'react'
import { View, Text, Input, Button } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { api } from '../../services/cloud'
import { ensureAdminAccess } from '../../services/adminGuard'
import type { InventoryItem } from '../../types'
import { parseSizes, sameSize, sizeRank, sizeTemplates } from '../../data/sizeTemplates'
import { PageNav, usePageNavMetrics } from '../../components/page-nav'
import './index.css'

const empty = { productName: '', sku: '', color: '', size: '', quantity: '1', price: '' }

type SizeLine = {
  key: string
  size: string
  quantity: string
}

let sizeLineSeed = 0
function nextSizeLine(size = '', quantity = '1'): SizeLine {
  sizeLineSeed += 1
  return { key: `size-${sizeLineSeed}`, size, quantity }
}

export default function CatalogForm() {
  const router = useRouter()
  const editId = router.params.id || ''
  const nameMode = router.params.mode === 'name'
  const presetSku = decodeURIComponent(router.params.sku || '')
  const presetProductName = decodeURIComponent(router.params.productName || '')
  const directAddMode = !editId && !!presetSku
  const addMode = !editId && !nameMode
  const [current, setCurrent] = useState<InventoryItem | null>(null)
  const [form, setForm] = useState(empty)
  const [sizeDraft, setSizeDraft] = useState('')
  const [sizeLines, setSizeLines] = useState<SizeLine[]>([nextSizeLine()])
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [allowed, setAllowed] = useState(false)
  const nav = usePageNavMetrics()

  const title = useMemo(() => (nameMode ? '修改品名' : editId ? '修改记录' : directAddMode ? '新增颜色 / 尺码' : '添加记录'), [directAddMode, editId, nameMode])
  const filledSizes = sizeLines.map(line => line.size.trim()).filter(Boolean)

  useEffect(() => {
    Taro.setNavigationBarTitle({ title })
    const loadForm = async () => {
      const ok = await ensureAdminAccess()
      if (!ok) {
        setReady(true)
        return
      }
      setAllowed(true)
      if (directAddMode) setForm(current => ({ ...current, sku: presetSku, productName: presetProductName }))
      if (editId) {
        try {
          const { items } = await api.listCatalog('', { authoritative: !editId.startsWith('local-') })
          const found = items.find(item => item._id === editId)
          if (!found) throw new Error('记录不存在或已被删除')
          setCurrent(found)
          setForm({
            productName: found.productName,
            sku: found.sku,
            color: found.color,
            size: found.size,
            quantity: String(found.quantity ?? 0),
            price: String(found.price ?? '')
          })
        } catch (error: any) {
          Taro.showToast({ title: error?.message || '加载失败', icon: 'none' })
          setAllowed(false)
        }
      }
      setReady(true)
    }
    void loadForm()
  }, [editId, title])

  const addSizes = (raw: string | string[], quantity = form.quantity || '1') => {
    const incoming = Array.isArray(raw) ? raw.map(item => item.trim()).filter(Boolean) : parseSizes(raw)
    if (!incoming.length) return 0
    const taken = new Set(sizeLines.map(line => line.size.trim().toUpperCase()).filter(Boolean))
    const fresh = incoming.filter(size => {
      const key = size.toUpperCase()
      if (taken.has(key)) return false
      taken.add(key)
      return true
    })
    if (!fresh.length) return 0
    setSizeLines(current => {
      const next = current.map(line => ({ ...line }))
      for (const size of fresh) {
        const emptyIndex = next.findIndex(line => !line.size.trim())
        if (emptyIndex >= 0) {
          next[emptyIndex] = { ...next[emptyIndex], size, quantity: next[emptyIndex].quantity || quantity }
        } else {
          next.push(nextSizeLine(size, quantity))
        }
      }
      return next
    })
    return fresh.length
  }

  const applyTemplate = (sizes: string[]) => {
    const added = addSizes(sizes, form.quantity || '1')
    Taro.showToast({ title: added ? `已加入 ${added} 个尺码` : '这些尺码已在列表中', icon: 'none' })
  }

  const addDraftSizes = () => {
    const incoming = parseSizes(sizeDraft)
    if (!incoming.length) return Taro.showToast({ title: '请输入尺码，多个用逗号分开', icon: 'none' })
    const added = addSizes(incoming, form.quantity || '1')
    if (!added) return Taro.showToast({ title: '这些尺码已在列表中', icon: 'none' })
    setSizeDraft('')
  }

  const updateSizeLine = (key: string, patch: Partial<SizeLine>) => {
    setSizeLines(current => current.map(line => line.key === key ? { ...line, ...patch } : line))
  }

  const removeSizeLine = (key: string) => {
    setSizeLines(current => {
      const next = current.filter(line => line.key !== key)
      return next.length ? next : [nextSizeLine()]
    })
  }

  const save = async () => {
    const productName = nameMode
      ? form.productName.trim()
      : editId
        ? String(current?.productName || '').trim()
        : form.productName.trim()
    const sku = editId ? String(current?.sku || '').trim() : form.sku.trim()
    const color = nameMode ? String(current?.color || '').trim() : form.color.trim()
    const size = nameMode ? String(current?.size || '').trim() : form.size.trim()
    const quantity = nameMode ? Number(current?.quantity ?? 0) : Number(form.quantity)
    const price = nameMode ? Number(current?.price || 0) : Number(form.price)
    if (!sku) return Taro.showToast({ title: '请填写货号', icon: 'none' })
    if ((nameMode || !editId) && !productName) return Taro.showToast({ title: '请填写品名', icon: 'none' })
    if (!Number.isFinite(price) || price < 0) return Taro.showToast({ title: '请填写正确价值', icon: 'none' })

    if (addMode) {
      const leftover = parseSizes(sizeDraft)
      const rows = sizeLines
        .map(line => ({ size: line.size.trim(), quantity: Number(line.quantity) }))
        .filter(line => line.size)
      for (const size of leftover) {
        if (!rows.some(line => sameSize(line.size, size))) rows.push({ size, quantity: Number(form.quantity || 1) })
      }
      if (!rows.length) return Taro.showToast({ title: '请至少填写一个尺码', icon: 'none' })
      const duplicated = rows.find((line, index) => rows.slice(0, index).some(item => sameSize(item.size, line.size)))
      if (duplicated) return Taro.showToast({ title: `尺码 ${duplicated.size} 重复了`, icon: 'none' })
      if (rows.some(line => !Number.isInteger(line.quantity) || line.quantity < 0)) {
        return Taro.showToast({ title: '数量必须是非负整数', icon: 'none' })
      }
      setSaving(true)
      try {
        await api.createCatalogMany(rows.map(line => ({
          productName,
          sku,
          color,
          size: line.size,
          quantity: line.quantity,
          price,
          sizeOrder: sizeRank(line.size)
        })))
        await Taro.showToast({ title: rows.length > 1 ? `已添加 ${rows.length} 个尺码` : '已添加', icon: 'success' })
        setTimeout(() => Taro.navigateBack(), 350)
      } catch (error: any) {
        Taro.showToast({ title: error.message || '保存失败', icon: 'none' })
      } finally {
        setSaving(false)
      }
      return
    }

    if (!size) return Taro.showToast({ title: '请填写尺码', icon: 'none' })
    if (!Number.isInteger(quantity) || quantity < 0) return Taro.showToast({ title: '数量必须是非负整数', icon: 'none' })
    setSaving(true)
    try {
      const payload: InventoryItem = {
        _id: editId || undefined,
        productName,
        sku,
        color,
        size,
        quantity,
        price,
        sizeOrder: sizeRank(size),
        displayOrder: current?.displayOrder
      }
      if (nameMode) await api.renameCatalog(sku, productName, editId)
      else await api.updateCatalog(payload)
      await Taro.showToast({ title: '已修改', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 350)
    } catch (error: any) {
      Taro.showToast({ title: error.message || '保存失败', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  if (!ready) return <View className="form-page" style={{ paddingTop: nav.totalHeight + 32 }}><PageNav title={title} metrics={nav} /><Text className="form-loading">准备中…</Text></View>
  if (!allowed) return <View className="form-page" style={{ paddingTop: nav.totalHeight + 32 }}><PageNav title={title} metrics={nav} /><Text className="form-loading">无权限访问</Text></View>

  const fields: Array<[keyof typeof empty, string, boolean]> = nameMode
    ? [['productName', '品名', false]]
    : editId
      ? [
          ['color', '颜色', false],
          ['size', '尺码', false],
          ['quantity', '数量', true],
          ['price', '价值', true]
        ]
      : directAddMode
        ? [
          ['color', '颜色', false],
          ['price', '价值', true]
        ]
        : [
          ['sku', '货号', false],
          ['productName', '品名', false],
          ['color', '颜色', false],
          ['price', '价值', true]
        ]

  return (
    <View className="form-page" style={{ paddingTop: nav.totalHeight + 32 }}>
      <PageNav title={title} metrics={nav} />
      <View className="form-card">
        <Text className="form-kicker">INVENTORY</Text>
        <Text className="form-title">{title}</Text>
        <Text className="form-copy">{nameMode ? `修改后将同步到货号 ${current?.sku || ''} 的全部尺码记录。` : editId ? '修改当前尺码记录的颜色、尺码、数量和价值。' : directAddMode ? `货号 ${presetSku} · ${presetProductName}，只需填写颜色、尺码、数量和价值。` : '同一货号、颜色可一次录入多个尺码，每个尺码单独填写数量。'}</Text>
        {fields.map(([key, label, digit]) => (
          <View className="form-field" key={key}>
            <Text>{label}</Text>
            <Input
              type={digit ? 'digit' : 'text'}
              value={form[key]}
              maxlength={40}
              placeholder={`请输入${label}`}
              onInput={e => setForm({ ...form, [key]: e.detail.value })}
            />
          </View>
        ))}
        {addMode ? (
          <View className="size-board">
            <View className="size-head">
              <Text className="size-label">尺码</Text>
              <Text className="size-count">{filledSizes.length ? `已选 ${filledSizes.length} 个` : '可一次添加多个'}</Text>
            </View>
            <View className="template-row">
              {sizeTemplates.map(template => (
                <Text
                  className="template-chip"
                  key={template.id}
                  onClick={() => applyTemplate(template.sizes)}
                >
                  {template.name}
                </Text>
              ))}
            </View>
            <View className="size-composer">
              <Input
                className="size-composer-input"
                value={sizeDraft}
                maxlength={80}
                placeholder="例如 S, M, L 或 28 30 32"
                confirmType="done"
                onInput={e => setSizeDraft(e.detail.value)}
                onConfirm={addDraftSizes}
              />
              <Text className="size-add" onClick={addDraftSizes}>加入</Text>
            </View>
            <View className="size-cols">
              <Text>序号</Text>
              <Text>尺码</Text>
              <Text>数量</Text>
              <Text></Text>
            </View>
            {sizeLines.map((line, index) => (
              <View className="size-line" key={line.key}>
                <Text className="size-index">{String(index + 1).padStart(2, '0')}</Text>
                <Input
                  className="size-name"
                  value={line.size}
                  maxlength={20}
                  placeholder="尺码"
                  onInput={e => updateSizeLine(line.key, { size: e.detail.value })}
                />
                <Input
                  className="size-qty"
                  type="digit"
                  value={line.quantity}
                  maxlength={8}
                  placeholder="数量"
                  onInput={e => updateSizeLine(line.key, { quantity: e.detail.value })}
                />
                <Text className="size-remove" onClick={() => removeSizeLine(line.key)}>删除</Text>
              </View>
            ))}
            <Text className="size-more" onClick={() => setSizeLines(current => [...current, nextSizeLine('', form.quantity || '1')])}>再加一个尺码</Text>
          </View>
        ) : null}
        <Button loading={saving} disabled={saving} onClick={save} className="form-save">{editId ? '保存修改' : filledSizes.length > 1 ? `添加 ${filledSizes.length} 个尺码` : '添加库存'}</Button>
      </View>
    </View>
  )
}
