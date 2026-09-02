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
  const productName = clean(event.productName)
  const sku = clean(event.sku, 50)
  const color = clean(event.color, 50)
  if (!productName || !sku || !color) return { success: false, message: '品名、货号和颜色必填' }
  const source = Array.isArray(event.sizes) && event.sizes.length ? event.sizes : [event]
  const rows = source.map((row) => ({
    size: clean(row.size, 20),
    quantity: Number(row.quantity ?? event.quantity ?? 1),
    price: Number(row.price ?? event.price ?? 0),
    sizeOrder: Number(row.sizeOrder || 0),
    displayOrder: typeof row.displayOrder === 'number' ? row.displayOrder : undefined
  })).filter(row => row.size)
  if (!rows.length) return { success: false, message: '请填写尺码' }
  if (rows.some(row => !Number.isInteger(row.quantity) || row.quantity < 0)) return { success: false, message: '数量必须是非负整数' }
  if (rows.some(row => !Number.isFinite(row.price) || row.price < 0)) return { success: false, message: '价值必须是非负数字' }
  const keys = rows.map(row => uniqueKey(sku, color, row.size))
  if (new Set(keys).size !== keys.length) return { success: false, message: '提交内容中存在重复尺码' }
  try {
    const collection = db.collection('inventory')
    const existing = await collection.where({ sku }).count()
    const ids = []
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const rowKey = keys[index]
      const duplicate = await collection.where({ uniqueKey: rowKey }).limit(1).get()
      const legacyDuplicate = duplicate.data.length ? duplicate : await collection.where({ sku, color, size: row.size }).limit(1).get()
      if (legacyDuplicate.data.length) return { success: false, message: `${color} / ${row.size} 已存在，请直接修改原记录` }
    }
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const rowKey = keys[index]
      const added = await collection.add({
        data: {
          productName,
          sku,
          color,
          size: row.size,
          quantity: row.quantity,
          price: row.price,
          sizeOrder: row.sizeOrder,
          uniqueKey: rowKey,
          displayOrder: typeof row.displayOrder === 'number' ? row.displayOrder : existing.total + index,
          createdAt: db.serverDate(),
          updatedAt: db.serverDate()
        }
      })
      ids.push(added._id)
    }
    return { success: true, data: { _id: ids[0], ids, inserted: ids.length } }
  } catch (error) {
    return { success: false, message: error.message || '新增失败' }
  }
}
