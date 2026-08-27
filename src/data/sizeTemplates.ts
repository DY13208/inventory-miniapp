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

export function sortBySize<T extends { color?: string; size?: string; sizeOrder?: number }>(items: T[]) {
  return items.slice().sort((a, b) => {
    const color = String(a.color || '').localeCompare(String(b.color || ''), 'en', { sensitivity: 'base' })
    if (color) return color
    return sizeRank(String(a.size || ''), a.sizeOrder) - sizeRank(String(b.size || ''), b.sizeOrder)
  })
}

export function templateById(id: string) {
  return sizeTemplates.find(item => item.id === id) || sizeTemplates[0]
}
