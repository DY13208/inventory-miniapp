import { View, Text } from '@tarojs/components'
import './index.css'

type Props = {
  visible: boolean
  loading?: boolean
  onAllow: () => void
  onDeny: () => void
}

export function WechatAuthSheet({ visible, loading, onAllow, onDeny }: Props) {
  if (!visible) return null
  return (
    <View className="wx-auth-mask" catchMove>
      <View className="wx-auth-sheet">
        <View className="wx-auth-brand">
          <View className="wx-auth-logo">微</View>
          <Text className="wx-auth-app">个人库存管理</Text>
        </View>
        <Text className="wx-auth-title">申请使用你的微信身份</Text>
        <Text className="wx-auth-sub">快速注册或登录</Text>
        <View className={`wx-auth-option ${loading ? 'busy' : ''}`} hoverClass="none" onClick={() => !loading && onAllow()}>
          <View>
            <Text className="wx-auth-option-name">当前微信账号</Text>
            <Text className="wx-auth-option-tip">微信绑定身份</Text>
          </View>
          <Text className="wx-auth-option-go">{loading ? '登录中' : '允许'}</Text>
        </View>
        <View className="wx-auth-deny" hoverClass="none" onClick={() => !loading && onDeny()}>
          <Text>不允许</Text>
        </View>
      </View>
    </View>
  )
}
