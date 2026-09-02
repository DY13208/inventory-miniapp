const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function styleKey(sku) {
  const value = String(sku || '').trim().toUpperCase()
  const arcteryx = value.match(/^(X\d{9})/)
  return arcteryx ? arcteryx[1] : value
}

function escapeReg(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sortRows(items) {
  const colorOrder = new Map()
  for (const item of items) {
    const key = `${String(item.color || '').trim().toUpperCase()}`
    const order = typeof item.displayOrder === 'number' ? item.displayOrder : Number.POSITIVE_INFINITY
    colorOrder.set(key, Math.min(colorOrder.get(key) ?? Number.POSITIVE_INFINITY, order))
  }
  return items.slice().sort((a, b) => {
    const aOrder = colorOrder.get(String(a.color || '').trim().toUpperCase()) ?? Number.POSITIVE_INFINITY
    const bOrder = colorOrder.get(String(b.color || '').trim().toUpperCase()) ?? Number.POSITIVE_INFINITY
    if (aOrder !== bOrder) return aOrder - bOrder
    const color = String(a.color || '').localeCompare(String(b.color || ''), 'en', { sensitivity: 'base' })
    if (color) return color
    const ranks = { XXXS: 1, XXS: 2, XS: 3, S: 4, M: 5, L: 6, XL: 7, XXL: 8, XXXL: 9, XXXXL: 10 }
    const aRank = ranks[String(a.size || '').trim().toUpperCase()] ?? 900
    const bRank = ranks[String(b.size || '').trim().toUpperCase()] ?? 900
    return aRank - bRank || String(a.size || '').localeCompare(String(b.size || ''), 'en', { numeric: true, sensitivity: 'base' })
  })
}

exports.main = async (event) => {
  const sku = String(event.sku || '').trim()
  if (!sku) return { success: false, message: '请输入货号' }
  try {
    const query = sku.toUpperCase()
    const style = styleKey(query)
    const collection = db.collection('inventory')
    const _ = db.command
    const { data } = await collection.where(_.or([
      { sku: query },
      { sku: sku },
      { sku: style },
      { sku: db.RegExp({ regexp: `^${escapeReg(style)}`, options: 'i' }) }
    ])).limit(200).get()
    const items = sortRows(data.filter(item => {
      const itemSku = String(item.sku || '').toUpperCase()
      return itemSku === query || itemSku === style || itemSku.startsWith(style)
    }))
    if (!items.length) return { success: false, message: '未找到该货号' }
    return {
      success: true,
      data: {
        sku: styleKey(items[0].sku),
        productName: items[0].productName,
        total: items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
        items
      }
    }
  } catch (error) {
    return { success: false, message: error.message || '查询失败' }
  }
}
