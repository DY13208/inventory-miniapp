export type SizeTemplate = {
  id: string
  name: string
  group: string
  sizes: string[]
}

/** 上衣、长短裤、男女裤的常用尺码模板，后台可一键套用。 */
export const sizeTemplates: SizeTemplate[] = [
  {
    id: 'tops',
    name: '上衣 / 外套',
    group: '上装',
    sizes: ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']
  },
  {
    id: 'men-pants',
    name: '男生长裤',
    group: '下装',
    sizes: ['28', '29', '30', '31', '32', '33', '34', '36', '38']
  },
  {
    id: 'women-pants',
    name: '女生长裤',
    group: '下装',
    sizes: ['00', '0', '2', '4', '6', '8', '10', '12', '14']
  },
  {
    id: 'men-shorts',
    name: '男生短裤',
    group: '下装',
    sizes: ['28', '30', '32', '34', '36', '38']
  },
  {
    id: 'women-shorts',
    name: '女生短裤',
    group: '下装',
    sizes: ['00', '0', '2', '4', '6', '8', '10', '12']
  },
  {
    id: 'one-size',
    name: '均码',
    group: '其他',
    sizes: ['OSFA']
  }
]

const LETTER_RANK: Record<string, number> = {
  XXXS: 1,
  XXS: 2,
  XS: 3,
  S: 4,
  M: 5,
  L: 6,
  XL: 7,
  XXL: 8,
  '2XL': 8,
  XXXL: 9,
  '3XL': 9,
  XXXXL: 10,
  '4XL': 10,
  OSFA: 50,
  '均码': 50
}

const WOMEN_RANK: Record<string, number> = {
  '00': 200,
  '0': 201,
  '2': 202,
  '4': 203,
  '6': 204,
  '8': 205,
  '10': 206,
  '12': 207,
  '14': 208,
  '16': 209
}

export function sizeRank(size: string, sizeOrder?: number) {
  if (typeof sizeOrder === 'number' && Number.isFinite(sizeOrder) && sizeOrder > 0) return sizeOrder
  const raw = String(size || '').trim()
  const upper = raw.toUpperCase()
  const letterInParen = upper.match(/\((XXXS|XXS|XS|S|M|L|XL|XXL|XXXL|XXXXL|2XL|3XL|4XL)\)/)
  const key = (letterInParen?.[1] || upper).replace(/\s+/g, '')
  if (LETTER_RANK[key] != null) return LETTER_RANK[key]
  if (WOMEN_RANK[raw] != null) return WOMEN_RANK[raw]
  if (WOMEN_RANK[key] != null) return WOMEN_RANK[key]
  const numeric = parseFloat(raw)
  if (!Number.isNaN(numeric)) return 300 + numeric
  return 900
}

export function sortBySize<T extends { sku?: string; color?: string; size?: string; sizeOrder?: number; displayOrder?: number }>(items: T[]) {
  const colorOrder = new Map<string, number>()
  for (const item of items) {
    const key = `${String(item.sku || '').trim().toUpperCase()}\u0000${String(item.color || '').trim().toUpperCase()}`
    const order = typeof item.displayOrder === 'number' ? item.displayOrder : Number.POSITIVE_INFINITY
    colorOrder.set(key, Math.min(colorOrder.get(key) ?? Number.POSITIVE_INFINITY, order))
  }
  return items.slice().sort((a, b) => {
    const sku = String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { sensitivity: 'base' })
    if (sku) return sku
    const aKey = `${String(a.sku || '').trim().toUpperCase()}\u0000${String(a.color || '').trim().toUpperCase()}`
    const bKey = `${String(b.sku || '').trim().toUpperCase()}\u0000${String(b.color || '').trim().toUpperCase()}`
    const aOrder = colorOrder.get(aKey) ?? Number.POSITIVE_INFINITY
    const bOrder = colorOrder.get(bKey) ?? Number.POSITIVE_INFINITY
    if (aOrder !== bOrder) return aOrder - bOrder
    const color = String(a.color || '').localeCompare(String(b.color || ''), 'en', { sensitivity: 'base' })
    if (color) return color
    const size = sizeRank(String(a.size || ''), a.sizeOrder) - sizeRank(String(b.size || ''), b.sizeOrder)
    if (size) return size
    return String(a.size || '').localeCompare(String(b.size || ''), 'en', { numeric: true, sensitivity: 'base' })
  })
}

export function withDisplayOrder<T extends { color?: string; size?: string; sizeOrder?: number; displayOrder?: number }>(items: T[]) {
  return sortBySize(items).map((item, index) => ({ ...item, displayOrder: index }))
}

export function templateById(id: string) {
  return sizeTemplates.find(item => item.id === id) || sizeTemplates[0]
}

export function parseSizes(raw: string): string[] {
  const seen = new Set<string>()
  const sizes: string[] = []
  for (const part of String(raw || '').split(/[,，、;；|/+\s]+/)) {
    const size = part.trim()
    if (!size) continue
    const key = size.toUpperCase()
    if (seen.has(key)) continue
    seen.add(key)
    sizes.push(size)
  }
  return sizes
}

export function sameSize(a: string, b: string) {
  return String(a || '').trim().toUpperCase() === String(b || '').trim().toUpperCase()
}
