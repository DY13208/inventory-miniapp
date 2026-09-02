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
  if (!await isSuperAdmin(OPENID)) return { success: false, message: '仅超级管理员可查看账号' }
  const keyword = String(event.keyword || '').trim().toLowerCase()
  const result = await db.collection('users').orderBy('lastLoginAt', 'desc').limit(100).get()
  const users = result.data.filter(item => !keyword || String(item.displayName).toLowerCase().includes(keyword) || String(item.userCode).toLowerCase().includes(keyword)).map(({ _id, displayName, userCode, role, enabled, lastLoginAt }) => ({ _id, displayName, userCode, role, enabled, lastLoginAt }))
  return { success: true, data: { users } }
}
