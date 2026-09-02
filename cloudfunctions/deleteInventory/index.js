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

async function removeMany(where) {
  const collection = db.collection('inventory')
  let removed = 0
  for (let i = 0; i < 20; i++) {
    const { data } = await collection.where(where).limit(100).get()
    if (!data.length) break
    for (const row of data) {
      await collection.doc(row._id).remove()
      removed += 1
    }
  }
  return removed
}

exports.main = async (event) => {
  const auth = await requireAdmin()
  if (!auth.ok) return { success: false, message: auth.message }
  try {
    if (event._id) {
      const result = await db.collection('inventory').doc(event._id).remove()
      const removed = Number(result?.stats?.removed || 0)
      if (!removed) return { success: false, message: '记录不存在或已被删除' }
      return { success: true, data: { removed } }
    }
    const sku = String(event.sku || '').trim()
    if (!sku) return { success: false, message: '缺少货号' }
    const where = { sku }
    if (event.color != null && event.color !== '') where.color = String(event.color)
    if (event.size != null && event.size !== '') where.size = String(event.size)
    const removed = await removeMany(where)
    if (!removed) return { success: false, message: '未找到可删除的记录' }
    return { success: true, data: { removed } }
  } catch (error) {
    return { success: false, message: error.message || '删除失败' }
  }
}
