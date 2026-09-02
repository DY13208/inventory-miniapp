import { View } from '@tarojs/components'
import './index.css'

export type LucideName =
  | 'search'
  | 'square-plus'
  | 'clipboard-list'
  | 'house'
  | 'user-round'
  | 'package-search'
  | 'square-pen'
  | 'layout-grid'
  | 'info'
  | 'log-out'
  | 'shield-check'
  | 'shield'
  | 'shield-user'
  | 'chevron-right'
  | 'chevron-left'
  | 'file-check'
  | 'download'
  | 'upload'
  | 'circle-plus'
  | 'arrow-up'
  | 'arrow-down'

type Size = 'sm' | 'md' | 'lg' | 'xl' | 'tab'

type Props = {
  name: LucideName
  size?: Size
  className?: string
}

export function LucideIcon({ name, size, className = '' }: Props) {
  const sizeClass = size ? `lucide-${size}` : ''
  return <View className={`lucide lucide-${name} ${sizeClass} ${className}`.trim()} />
}
