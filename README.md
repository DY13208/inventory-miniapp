# 库存查询微信小程序

技术栈：Taro + React + TypeScript + Tailwind CSS + weapp-tailwindcss + 微信云开发 CloudBase。

## 功能
- 普通用户：首页输入货号，查看产品名称、货号、颜色、尺码、数量、售价。
- 无库存：显示“暂无现货库存”，并提供“联系我定制”。
- 超级管理员：可在“账号与权限”页面授权或移除其他超级管理员。
- 管理后台：搜索、手动新增、编辑、删除库存。
- Excel/CSV：支持更新导入和覆盖导入。
- 安全：所有写操作都在云函数内再次验证 openid 是否属于 `super_admin`。

## 1. 安装
```bash
npm install
npm run dev:weapp
```
然后用微信开发者工具打开项目根目录。

## 2. 开通云开发
在微信开发者工具中开通 CloudBase，并把 `project.config.json` 的 `appid` 改成你自己的小程序 AppID。

## 3. 创建数据库集合
创建：
- `inventory`
- `admins`
- `users`

`admins` 示例：
```json
{
  "openid": "你的微信 OPENID",
  "role": "super_admin",
  "enabled": true
}
```
仅首次初始化需要在云端写入一个初始管理员。此后新用户打开“我的”页面会自动登记，超级管理员可直接在页面中授权；页面和管理接口均不会返回 OpenID。

建议把两个集合权限设置为：客户端不可直接写；业务统一通过云函数访问。

## 4. 部署云函数
在微信开发者工具中，对 `cloudfunctions` 下面每一个目录执行：
“上传并部署：云端安装依赖”。

需要部署：
- login
- checkAdmin
- searchInventory
- getInventoryList
- createInventory
- updateInventory
- deleteInventory
- reorderInventory
- importInventory
- listUsers
- updateUserRole

## 5. Excel 导入格式
第一行必须包含以下中文字段或对应英文名：

| 产品名称 | 货号 | 颜色 | 尺码 | 数量 | 售价 |
|---|---|---|---|---:|---:|
| 男士夹克 | A001 | 黑色 | M | 10 | 599 |
| 男士夹克 | A001 | 黑色 | L | 8 | 599 |

更新模式唯一匹配规则：`货号 + 颜色 + 尺码`。
覆盖模式会先清空库存再导入，因此页面有二次确认。

## 6. 生产建议
- 为 `inventory.sku` 建索引。
- 数据较大时把导入函数升级为批处理/事务或后端任务。
- `联系我定制` 当前使用微信客服 `openType=contact`，需要在小程序后台配置客服能力。
# inventory-miniapp
