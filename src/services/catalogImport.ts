import Taro from '@tarojs/taro'
import { api } from './cloud'

function userDataPath() {
  const env = (Taro as any).env || (typeof wx !== 'undefined' ? (wx as any).env : null)
  if (!env?.USER_DATA_PATH) throw new Error('无法保存模板文件')
  return String(env.USER_DATA_PATH)
}

export async function downloadImportTemplate() {
  const rows = [
    ['产品名称', '货号', '颜色', '尺码', '数量', '售价'],
    ['男士夹克', 'A001', '黑色', 'M', '10', '599'],
    ['男士夹克', 'A001', '黑色', 'L', '8', '599']
  ]
  const table = rows.map(row => `<tr>${row.map(cell => `<td>${cell}</td>`).join('')}</tr>`).join('')
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><table>${table}</table></body></html>`
  const filePath = `${userDataPath()}/库存导入模板.xls`
  const fs = Taro.getFileSystemManager()
  await new Promise<void>((resolve, reject) => {
    fs.writeFile({
      filePath,
      data: html,
      encoding: 'utf8',
      success: () => resolve(),
      fail: err => reject(err)
    })
  })
  await Taro.openDocument({ filePath, fileType: 'xls', showMenu: true })
}

export async function importInventorySpreadsheet() {
  const sheet = await Taro.showActionSheet({
    itemList: ['更新导入（保留原数据）', '覆盖全部记录']
  }).catch(() => null)
  if (!sheet) return
  const mode = sheet.tapIndex === 0 ? 'update' as const : 'replace' as const
  if (mode === 'replace') {
    const confirm = await Taro.showModal({
      title: '覆盖全部记录？',
      content: '将先清空现有库存再导入，请确认已备份。',
      confirmColor: '#dc2626'
    })
    if (!confirm.confirm) return
  }
  const choose = await Taro.chooseMessageFile({ count: 1, type: 'file', extension: ['xlsx', 'xls', 'csv'] })
  const file = choose.tempFiles[0]
  Taro.showLoading({ title: '导入中', mask: true })
  try {
    const up = await Taro.cloud.uploadFile({
      cloudPath: `catalog-import/${Date.now()}-${file.name}`,
      filePath: file.path
    })
    const res = await api.importCatalog(up.fileID, mode)
    Taro.showToast({ title: `已处理 ${res.inserted + res.updated} 条`, icon: 'none' })
    return res
  } finally {
    Taro.hideLoading()
  }
}
