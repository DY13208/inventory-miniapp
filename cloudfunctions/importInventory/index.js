const cloud = require('wx-server-sdk')
const XLSX = require('xlsx')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

async function admin() {
  const { OPENID } = cloud.getWXContext()
  return (await db.collection('admins').where({ openid: OPENID, role: 'super_admin', enabled: true }).count()).total > 0
}

function pick(row, names) {
  for (const n of names) {
    if (row[n] !== undefined && row[n] !== null && String(row[n]).trim() !== '') return row[n]
  }
  return ''
}

const LETTER_RANK = { XXXS: 1, XXS: 2, XS: 3, S: 4, M: 5, L: 6, XL: 7, XXL: 8, '2XL': 8, XXXL: 9, '3XL': 9, XXXXL: 10, '4XL': 10, OSFA: 50 }

function sizeOrderOf(size) {
  const raw = String(size || '').trim().toUpperCase()
  const letterInParen = raw.match(/\((XXXS|XXS|XS|S|M|L|XL|XXL|XXXL|XXXXL|2XL|3XL|4XL)\)/)
  const key = (letterInParen ? letterInParen[1] : raw).replace(/\s+/g, '')
  if (LETTER_RANK[key] != null) return LETTER_RANK[key]
  const numeric = parseFloat(raw)
  if (!Number.isNaN(numeric)) return 300 + numeric
  return 900
}

function clean(value, max = 80) {
  return String(value || '').trim().slice(0, max)
}

function keyPart(value) {
  return clean(value).replace(/\s+/g, ' ').toUpperCase()
}

function uniqueKey(row) {
  return `${keyPart(row.sku)}|${keyPart(row.color)}|${keyPart(row.size)}`
}

async function readAllInventory() {
  const collection = db.collection('inventory')
  const rows = []
  let lastId = ''
  while (true) {
    const query = lastId ? collection.where({ _id: db.command.gt(lastId) }) : collection
    const result = await query.orderBy('_id', 'asc').limit(100).get()
    if (!result.data.length) break
    rows.push(...result.data)
    lastId = result.data[result.data.length - 1]._id
    if (result.data.length < 100) break
  }
  return rows
}

async function runBatches(tasks, size = 20) {
  for (let start = 0; start < tasks.length; start += size) {
    await Promise.all(tasks.slice(start, start + size).map(task => task()))
  }
}

exports.main = async (e) => {
  if (!await admin()) return { success: false, message: '无权限' }
  if (!e.fileID) return { success: false, message: '缺少文件' }
  const dl = await cloud.downloadFile({ fileID: e.fileID })
  const wb = XLSX.read(dl.fileContent, { type: 'buffer' })
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' })
  const parsed = rows.map((r, index) => {
    const size = clean(pick(r, ['尺码', 'size']), 20)
    return {
      rowNumber: index + 2,
      productName: clean(pick(r, ['品名', '产品名称', 'productName'])),
      sku: clean(pick(r, ['款号', '货号', 'sku']), 50),
      color: clean(pick(r, ['颜色', 'color']), 50),
      size,
      quantity: Number(pick(r, ['数量', 'quantity']) || 0),
      price: Number(pick(r, ['价值', '售价', 'price']) || 0),
      sizeOrder: sizeOrderOf(size)
    }
  })
  if (!parsed.length) return { success: false, message: '表格中没有数据' }
  if (parsed.length > 5000) return { success: false, message: '单次最多导入 5000 条记录' }
  const invalid = parsed.find(row => !row.productName || !row.sku || !row.color || !row.size || !Number.isInteger(row.quantity) || row.quantity < 0 || !Number.isFinite(row.price) || row.price < 0)
  if (invalid) return { success: false, message: `第 ${invalid.rowNumber} 行数据无效，请检查品名、货号、颜色、尺码、数量和售价` }

  const deduped = new Map()
  for (const row of parsed) {
    const key = uniqueKey(row)
    if (deduped.has(key)) return { success: false, message: `第 ${row.rowNumber} 行与前面的货号、颜色、尺码重复` }
    const { rowNumber, ...data } = row
    deduped.set(key, { ...data, uniqueKey: key })
  }

  try {
    const collection = db.collection('inventory')
    const existing = await readAllInventory()
    const existingByKey = new Map()
    const duplicateIds = []
    for (const row of existing) {
      const key = row.uniqueKey || uniqueKey(row)
      if (existingByKey.has(key)) duplicateIds.push(row._id)
      else existingByKey.set(key, row)
    }

    let inserted = 0
    let updated = 0
    const desiredKeys = new Set(deduped.keys())
    const tasks = []
    let displayOrder = existing.length
    for (const [index, [key, row]] of Array.from(deduped.entries()).entries()) {
      const old = existingByKey.get(key)
      if (old) {
        tasks.push(() => collection.doc(old._id).update({ data: { ...row, ...(e.mode === 'replace' ? { displayOrder: index } : {}), updatedAt: db.serverDate() } }).then(() => { updated += 1 }))
      } else {
        const order = e.mode === 'replace' ? index : displayOrder++
        tasks.push(() => collection.add({ data: { ...row, displayOrder: order, createdAt: db.serverDate(), updatedAt: db.serverDate() } }).then(() => { inserted += 1 }))
      }
    }
    // 所有目标数据先写入成功；覆盖模式最后才清理不在新表格中的旧记录。
    await runBatches(tasks)
    if (e.mode === 'replace') {
      const staleIds = existing.filter(row => !desiredKeys.has(row.uniqueKey || uniqueKey(row))).map(row => row._id)
      await runBatches([...staleIds, ...duplicateIds].map(id => () => collection.doc(id).remove()))
    }
    return { success: true, data: { inserted, updated } }
  } catch (error) {
    return { success: false, message: error.message || '导入失败，原有记录未被预先清空，请重试' }
  }
}
