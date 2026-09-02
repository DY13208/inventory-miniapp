import Taro from '@tarojs/taro'

export async function requestWechatLoginConsent() {
  const confirm = await Taro.showModal({
    title: '申请使用你的微信身份',
    content: '用于快捷登录和个人库存管理。',
    confirmText: '允许',
    cancelText: '不允许'
  })
  if (!confirm.confirm) throw new Error('cancel')
}
