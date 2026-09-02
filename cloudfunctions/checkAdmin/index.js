const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const OWNER_OPENID = 'odkUjxhxWkULvFId1hd_5VbzWdkE'

exports.main = async () => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { success: false, message: '未能获取微信身份' }
  try {
    const admins = db.collection('admins')
    const current = await admins.where({ openid: OPENID, role: 'super_admin', enabled: true }).count()
    if (current.total > 0) return { success: true, data: { isAdmin: true } }

    if (OPENID === OWNER_OPENID) {
      await admins.add({ data: { openid: OPENID, role: 'super_admin', enabled: true, createdAt: db.serverDate(), updatedAt: db.serverDate() } })
      const users = await db.collection('users').where({ openid: OPENID }).limit(1).get()
      if (users.data.length) await db.collection('users').doc(users.data[0]._id).update({ data: { role: 'super_admin', enabled: true, updatedAt: db.serverDate() } })
      return { success: true, data: { isAdmin: true, bootstrapped: true } }
    }
    return { success: true, data: { isAdmin: false } }
  } catch (error) {
    const message = error && error.message ? String(error.message) : ''
    if (message.includes('not exist') || error.errCode === -502005) return { success: false, message: '请先创建 admins 和 users 数据库集合' }
    return { success: false, message: message || '管理员权限校验失败' }
  }
}
