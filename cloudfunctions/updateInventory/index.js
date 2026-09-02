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

function clean(value, max = 80) {
  return String(value || '').trim().slice(0, max)
}

function keyPart(value) {
  return clean(value).replace(/\s+/g, ' ').toUpperCase()
}

function uniqueKey(sku, color, size) {
  return `${keyPart(sku)}|${keyPart(color)}|${keyPart(size)}`
}

exports.main = async (event) => {
  const auth = await requireAdmin()
  if (!auth.ok) return { success: false, message: auth.message }
  try {
    if (event.action === 'renameSku') {
      const sku = String(event.sku || '').trim()
      const productName = String(event.productName || '').trim()
      if (!sku || !productName) return { success: false, message: '货号和品名不能为空' }
      const result = await db.collection('inventory').where({ sku }).update({
        data: { productName, updatedAt: db.serverDate() }
      })
      const updated = Number(result?.stats?.updated || 0)
      if (!updated) return { success: false, message: '未找到该货号的库存记录' }
      return { success: true, data: { updated } }
    }

    const id = String(event._id || '')
    if (!id) return { success: false, message: '缺少记录编号' }
    const patch = {
      productName: clean(event.productName),
      sku: clean(event.sku, 50),
      color: clean(event.color, 50),
      size: clean(event.size, 20),
      quantity: Number(event.quantity ?? 1),
      price: Number(event.price || 0),
      sizeOrder: Number(event.sizeOrder || 0),
      updatedAt: db.serverDate()
    }
    if (!patch.productName || !patch.sku || !patch.color || !patch.size) return { success: false, message: '品名、货号、颜色和尺码必填' }
    if (!Number.isInteger(patch.quantity) || patch.quantity < 0) return { success: false, message: '数量必须是非负整数' }
    if (!Number.isFinite(patch.price) || patch.price < 0) return { success: false, message: '价值必须是非负数字' }
    patch.uniqueKey = uniqueKey(patch.sku, patch.color, patch.size)
    const duplicate = await db.collection('inventory').where({ uniqueKey: patch.uniqueKey }).limit(2).get()
    if (duplicate.data.some(row => row._id !== id)) return { success: false, message: `${patch.color} / ${patch.size} 已存在` }
    const legacyDuplicate = await db.collection('inventory').where({ sku: patch.sku, color: patch.color, size: patch.size }).limit(2).get()
    if (legacyDuplicate.data.some(row => row._id !== id)) return { success: false, message: `${patch.color} / ${patch.size} 已存在` }
    if (typeof event.displayOrder === 'number') patch.displayOrder = event.displayOrder
    const result = await db.collection('inventory').doc(id).update({ data: patch })
    if (!Number(result?.stats?.updated || 0)) return { success: false, message: '记录不存在或已被删除' }
    if (event.syncName && patch.sku && patch.productName) {
      await db.collection('inventory').where({ sku: patch.sku }).update({
        data: { productName: patch.productName, updatedAt: db.serverDate() }
      })
    }
    return { success: true, data: { updated: Number(result.stats.updated) } }
  } catch (error) {
    return { success: false, message: error.message || '更新失败' }
  }
}
