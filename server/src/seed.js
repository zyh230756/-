/**
 * 初始化演示数据：分类、商品、SKU、评价、溯源、演示用户与历史订单
 * 数据来源：《助农产品销售系统》MySQL 库 zhunong 导出的商品目录
 * 执行：npm run seed
 */
const fs = require('fs')
const path = require('path')
const { db, all, get, run } = require('./db')

const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'seed.json'), 'utf8'))
const pad = (n) => String(n).padStart(2, '0')

function nowStr(offsetDays = 0, hour = 10) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  d.setHours(hour, 0, 0, 0)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`
}
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
const pick = (arr) => arr[rand(0, arr.length - 1)]

console.log('清理旧数据 ...')
;['trace_record', 'trace', 'order_item', 'orders', 'cart_item', 'address',
  'goods_review', 'goods_sku', 'goods', 'category', 'user'].forEach((t) => db.exec(`DELETE FROM ${t}`))
db.exec("DELETE FROM sqlite_sequence WHERE name IN ('user','category','goods','goods_sku','goods_review','cart_item','address','orders','order_item','trace','trace_record')")

// --------------------------------------------------------------- 用户
const users = [
  ['demo_user', '助农用户', '/static/avatar/u1.png', '13800000001'],
  ['demo_li', '李小雨', '/static/avatar/u2.png', '13800000002'],
  ['demo_wang', '王小满', '/static/avatar/u3.png', '13800000003'],
]
for (const u of users) {
  run('INSERT INTO user (openid, nickname, avatar, phone, created_at) VALUES (?,?,?,?,?)',
    u[0], u[1], u[2], u[3], nowStr(-60))
}

// --------------------------------------------------------------- 分类
for (const c of raw.categories) {
  run('INSERT INTO category (id, name, parent_id, sort) VALUES (?,?,?,?)',
    Number(c.id), c.name, Number(c.parent_id), Number(c.sort || 0))
}

// --------------------------------------------------------------- 商品
const DETAIL_TPL = (g) =>
  `产地：${g.origin}。${g.name}，由${g.shop_name}直供，当日采摘、次日发货，全程冷链。` +
  '不催熟、不打蜡、不使用保鲜剂，收到如有坏果可拍照联系客服补发。'

for (const g of raw.goods) {
  const imgs = [g.cover, g.cover, g.cover]
  run(`INSERT INTO goods (id, category_id, name, subtitle, cover, images, origin, is_zhunong,
                          min_price, max_price, sales, rating, review_count, shop_name, detail,
                          trace_code, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    Number(g.id), Number(g.category_id), g.name, g.subtitle, g.cover, JSON.stringify(imgs), g.origin,
    Number(g.is_zhunong || 0), Number(g.min_price), Number(g.max_price), Number(g.sales),
    Number(g.rating), Number(g.review_count), g.shop_name, DETAIL_TPL(g),
    Number(g.id) === 1 ? 'ZNBFFQF89K' : '',
    nowStr(-30))
}

// --------------------------------------------------------------- SKU
for (const s of raw.skus) {
  run('INSERT INTO goods_sku (id, goods_id, spec_name, price, stock) VALUES (?,?,?,?,?)',
    Number(s.id), Number(s.goods_id), s.spec_name, Number(s.price), Number(s.stock))
}

// --------------------------------------------------------------- 评价
const REVIEW_TPL = [
  '果子很新鲜，个头均匀，孩子爱吃，会回购。',
  '产地直发确实快，隔天就到，包装很扎实。',
  '价格实惠，助农产品值得支持，希望农户多卖点。',
  '口感和超市买的差不多，但便宜不少。',
  '有一两个坏的，客服很快补了，态度不错。',
]
const AVATARS = ['/static/avatar/u1.png', '/static/avatar/u2.png', '/static/avatar/u3.png']
const NAMES = ['赵**', '李**', '王**', '陈**', '刘**']
for (const g of raw.goods) {
  const gid = Number(g.id)
  const n = Math.min(3, Math.max(1, Number(g.review_count) || 2))
  for (let i = 0; i < n; i++) {
    run('INSERT INTO goods_review (goods_id, user_name, avatar, rating, content, created_at) VALUES (?,?,?,?,?,?)',
      gid, pick(NAMES), pick(AVATARS), rand(4, 5), pick(REVIEW_TPL), nowStr(-rand(1, 40)))
  }
}

// --------------------------------------------------------------- 溯源
const t = raw.trace[0]
run(`INSERT INTO trace (trace_code, batch_no, goods_id, goods_name, shop_name, origin, farmer,
                        production_date, shelf_life) VALUES (?,?,?,?,?,?,?,?,?)`,
  t.trace_code, t.batch_no, Number(t.goods_id), t.goods_name, t.shop_name, t.origin,
  t.farmer, t.production_date, t.shelf_life)
const traceId = get('SELECT id FROM trace WHERE trace_code = ?', t.trace_code).id
const RECORDS = [
  ['2026-12-05 07:20:00', '采摘下树', `${t.farmer} 在信丰县果园完成采摘，单果称重分级`],
  ['2026-12-05 11:40:00', '分拣打包', '按 5 斤/10 斤规格装箱，附溯源二维码'],
  ['2026-12-05 18:10:00', '冷链发运', '信丰冷链仓发出，全程 4-8℃'],
  ['2026-12-06 09:30:00', '到达分拨', '到达洛阳分拨中心，等待派送'],
  ['2026-12-06 15:05:00', '签收', '买家签收，品质正常'],
]
for (const r of RECORDS) {
  run('INSERT INTO trace_record (trace_id, time, node, desc) VALUES (?,?,?,?)', traceId, r[0], r[1], r[2])
}

// --------------------------------------------------------------- 地址
run('INSERT INTO address (user_id, name, phone, region, detail, is_default) VALUES (?,?,?,?,?,1)',
  1, '助农用户', '13800000001', '河南省 洛阳市 涧西区', '示范路 88 号 幸福小区 3 栋 2 单元 501')
run('INSERT INTO address (user_id, name, phone, region, detail, is_default) VALUES (?,?,?,?,?,0)',
  1, '助农用户', '13800000001', '河南省 洛阳市 西工区', '建设路 66 号 阳光花园 9 栋 1 单元 202')

// --------------------------------------------------------------- 演示订单
const STATUSES = ['unpaid', 'paid', 'shipped', 'finished', 'paid', 'finished']
for (let i = 0; i < STATUSES.length; i++) {
  const status = STATUSES[i]
  const goodsIdx = rand(0, raw.goods.length - 1)
  const g = raw.goods[goodsIdx]
  const gid = Number(g.id)
  const sku = get('SELECT * FROM goods_sku WHERE goods_id = ? ORDER BY id LIMIT 1', gid)
  const qty = rand(1, 2)
  const goodsAmount = Number((sku.price * qty).toFixed(2))
  const freight = goodsAmount >= 39 ? 0 : 6
  const total = Number((goodsAmount + freight).toFixed(2))
  const created = nowStr(-rand(1, 12), rand(9, 20))
  const orderNo = `ZN${created.slice(0, 10).replace(/-/g, '')}${pad(i + 1)}${rand(100, 999)}`
  run(`INSERT INTO orders (order_no, user_id, address_id, goods_amount, freight, total_amount,
                           status, remark, created_at, pay_time)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
    orderNo, 1, 1, goodsAmount, freight, total, status,
    i % 2 ? '麻烦放门口快递柜，谢谢' : '',
    created, status === 'unpaid' ? null : created)
  const oid = get('SELECT id FROM orders WHERE order_no = ?', orderNo).id
  run('INSERT INTO order_item (order_id, goods_id, sku_id, name, spec_name, cover, price, qty) VALUES (?,?,?,?,?,?,?,?)',
    oid, gid, sku.id, g.name, sku.spec_name, g.cover, sku.price, qty)
}

// 购物车放两件商品，便于截图
const cartGoods = [1, 3, 9]
for (const gid of cartGoods) {
  const sku = get('SELECT * FROM goods_sku WHERE goods_id = ? ORDER BY id LIMIT 1', gid)
  run('INSERT INTO cart_item (user_id, goods_id, sku_id, qty, checked, created_at) VALUES (?,?,?,?,?,?)',
    1, gid, sku.id, rand(1, 2), 1, nowStr(0))
}

console.log('演示数据导入完成：')
console.log('  分类', get('SELECT COUNT(*) c FROM category').c,
  '| 商品', get('SELECT COUNT(*) c FROM goods').c,
  '| SKU', get('SELECT COUNT(*) c FROM goods_sku').c,
  '| 评价', get('SELECT COUNT(*) c FROM goods_review').c,
  '| 订单', get('SELECT COUNT(*) c FROM orders').c,
  '| 购物车', get('SELECT COUNT(*) c FROM cart_item').c)