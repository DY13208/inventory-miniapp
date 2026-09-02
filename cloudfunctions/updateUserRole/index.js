const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const OWNER_OPENID = 'odkUjxhxWkULvFId1hd_5VbzWdkE'

async function isSuperAdmin(openid) {
  if (openid === OWNER_OPENID) return true
  return (await db.collection('admins').where({ openid, role: 'super_admin', enabled: true }).count()).total > 0
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!await isSuperAdmin(OPENID)) return { success: false, message: '仅超级管理员可调整权限' }
  const role = event.role === 'super_admin' ? 'super_admin' : 'user'
  const user = await db.collection('users').doc(String(event.userId || '')).get()
  if (!user.data) return { success: false, message: '账号不存在' }
  if (user.data.openid === OWNER_OPENID && role !== 'super_admin') return { success: false, message: '不能移除初始超级管理员' }
  const admins = db.collection('admins')
  const found = await admins.where({ openid: user.data.openid }).limit(1).get()
  const adminPayload = { openid: user.data.openid, role: 'super_admin', enabled: role === 'super_admin' && event.enabled !== false, updatedAt: db.serverDate() }
  if (found.data.length) await admins.doc(found.data[0]._id).update({ data: adminPayload })
  else if (role === 'super_admin') await admins.add({ data: { ...adminPayload, createdAt: db.serverDate() } })
  await db.collection('users').doc(user.data._id).update({ data: { role, enabled: event.enabled !== false, updatedAt: db.serverDate() } })
  return { success: true, data: { updated: true } }
}
