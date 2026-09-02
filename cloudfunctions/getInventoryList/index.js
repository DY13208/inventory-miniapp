const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const OWNER_OPENID = 'odkUjxhxWkULvFId1hd_5VbzWdkE'
const ADMIN_CACHE_TTL = 60 * 1000
const adminCache = new Map()

async function requireAdmin() {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { ok: false, message: '未能获取微信身份' }
  const cached = adminCache.get(OPENID)
  if (cached && Date.now() - cached.checkedAt < ADMIN_CACHE_TTL) return { ok: cached.allowed, message: cached.allowed ? undefined : '无权限访问' }
  const current = await db.collection('admins').where({ openid: OPENID, role: 'super_admin', enabled: true }).count()
  if (current.total > 0) {
    adminCache.set(OPENID, { allowed: true, checkedAt: Date.now() })
    return { ok: true }
  }
  if (OPENID === OWNER_OPENID) {
    adminCache.set(OPENID, { allowed: true, checkedAt: Date.now() })
    return { ok: true }
  }
  adminCache.set(OPENID, { allowed: false, checkedAt: Date.now() })
  return { ok: false, message: '无权限访问' }
}

function escapeReg(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sortRows(items) {
  const colorOrder = new Map()
  for (const item of items) {
    const key = `${String(item.sku || '').trim().toUpperCase()}\u0000${String(item.color || '').trim().toUpperCase()}`
    const order = typeof item.displayOrder === 'number' ? item.displayOrder : Number.POSITIVE_INFINITY
    colorOrder.set(key, Math.min(colorOrder.get(key) ?? Number.POSITIVE_INFINITY, order))
  }
  return items.slice().sort((a, b) => {
    const sku = String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { sensitivity: 'base' })
    if (sku) return sku
    const aOrder = colorOrder.get(`${String(a.sku || '').trim().toUpperCase()}\u0000${String(a.color || '').trim().toUpperCase()}`) ?? Number.POSITIVE_INFINITY
    const bOrder = colorOrder.get(`${String(b.sku || '').trim().toUpperCase()}\u0000${String(b.color || '').trim().toUpperCase()}`) ?? Number.POSITIVE_INFINITY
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
  try {
    const keyword = String(event.keyword || '').trim()
    const collection = db.collection('inventory')
    const _ = db.command
    const { data } = keyword
      ? await collection.where(_.or([
        { sku: db.RegExp({ regexp: escapeReg(keyword), options: 'i' }) },
        { productName: db.RegExp({ regexp: escapeReg(keyword), options: 'i' }) },
        { color: db.RegExp({ regexp: escapeReg(keyword), options: 'i' }) }
      ])).limit(1000).get()
      : await collection.limit(1000).get()
    return { success: true, data: { items: sortRows(data) } }
  } catch (error) {
    return { success: false, message: error.message || '加载失败' }
  }
}
