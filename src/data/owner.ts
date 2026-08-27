export const OWNER_OPENID = 'odkUjxhxWkULvFId1hd_5VbzWdkE'

export function isOwnerOpenid(openid?: string) {
  return !!openid && openid === OWNER_OPENID
}
