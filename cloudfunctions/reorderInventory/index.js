const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const OWNER_OPENID = 'odkUjxhxWkULvFId1hd_5VbzWdkE'

async function requireAdmin() {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { ok: false, message: '未能获取微信身份' }
  const current = await db.collection('admins').where({ openid: OPENID, role: 'super_admin', enabled: true }).count()
  if (current.total > 0) return { ok: true }
  if (OPENID === OWNER_OPENID) return { ok: true }
  return { ok: false, message: '无权限访问' }
}

function sortRows(items) {
  const colorOrder = new Map()
  for (const item of items) {
    const key = String(item.color || '').trim().toUpperCase()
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
  const auth = await requireAdmin()
  if (!auth.ok) return { success: false, message: auth.message }
  const sku = String(event.sku || '').trim()
  const orderedIds = Array.isArray(event.orderedIds) ? event.orderedIds.map(String) : []
  if (!sku || !orderedIds.length) return { success: false, message: '缺少排序数据' }
  try {
    const collection = db.collection('inventory')
    const updates = orderedIds.map((id, index) => () => collection.doc(id).update({
      data: { displayOrder: index, updatedAt: db.serverDate() }
    }))
    // 云开发单次并发过高容易限流；每批并行 20 条，避免逐条等待。
    for (let start = 0; start < updates.length; start += 20) {
      await Promise.all(updates.slice(start, start + 20).map(update => update()))
    }
    return { success: true, data: { updated: orderedIds.length } }
  } catch (error) {
    return { success: false, message: error.message || '排序失败' }
  }
}
