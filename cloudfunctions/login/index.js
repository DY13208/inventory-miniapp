const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const OWNER_OPENID = 'odkUjxhxWkULvFId1hd_5VbzWdkE'

function userCode(openid) {
  let hash = 2166136261
  for (let i = 0; i < openid.length; i++) hash = Math.imul(hash ^ openid.charCodeAt(i), 16777619)
  return `U${(hash >>> 0).toString(36).toUpperCase().padStart(7, '0')}`
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { success: false, message: '未能获取微信身份，请在真机或已登录的开发者工具中重试' }
  try {
    const adminCollection = db.collection('admins')
    const admins = await adminCollection.where({ openid: OPENID, role: 'super_admin', enabled: true }).limit(1).get()
    const isAdmin = OPENID === OWNER_OPENID || admins.data.length > 0
    if (isAdmin && admins.data.length === 0) {
      await db.collection('admins').add({ data: { openid: OPENID, role: 'super_admin', enabled: true, createdAt: db.serverDate(), updatedAt: db.serverDate() } })
    }
    const users = db.collection('users')
    const found = await users.where({ openid: OPENID }).limit(1).get()
    const code = userCode(OPENID)
    const requestedName = String(event.displayName || '').trim().slice(0, 24)
    const displayName = requestedName || found.data[0]?.displayName || `微信用户 ${code.slice(-4)}`
    const payload = { openid: OPENID, displayName, userCode: code, role: isAdmin ? 'super_admin' : 'user', enabled: true, lastLoginAt: db.serverDate(), updatedAt: db.serverDate() }
    if (found.data.length) await users.doc(found.data[0]._id).update({ data: payload })
    else await users.add({ data: { ...payload, createdAt: db.serverDate() } })
    return { success: true, data: { nickName: displayName, userCode: code, role: payload.role, isAdmin } }
  } catch (error) {
    const message = error && error.message ? String(error.message) : ''
    if (message.includes('not exist') || error.errCode === -502005) {
      return { success: false, message: '请先在云开发数据库中创建 admins 和 users 集合，然后重新部署云函数。' }
    }
    return { success: false, message: message || '写入管理员身份失败' }
  }
}
