/** 购物车、收货地址、订单、个人中心 */
const express = require('express')
const { all, get, run } = require('../db')
const { requireLogin } = require('../auth')
const { nowStr, genOrderNo, ORDER_STATUS_TEXT } = require('../utils')

const router = express.Router()

/* ------------------------------------------------------------------ 购物车 */
function cartVO(userId) {
  const rows = all(
    `SELECT c.*, g.name, g.cover, s.spec_name, s.price, s.stock
       FROM cart_item c
       JOIN goods g ON g.id = c.goods_id
       JOIN goods_sku s ON s.id = c.sku_id
      WHERE c.user_id = ?
      ORDER BY c.id DESC`, userId)
  const list = rows.map((r) => ({
    id: r.id, goodsId: r.goods_id, skuId: r.sku_id, name: r.name,
    specName: r.spec_name, cover: r.cover, price: Number(r.price),
    qty: r.qty, stock: r.stock, checked: !!r.checked,
  }))
  const checked = list.filter((i) => i.checked)
  return {
    list,
    totalQty: list.reduce((s, i) => s + i.qty, 0),
    totalAmount: Number(list.reduce((s, i) => s + i.price * i.qty, 0).toFixed(2)),
    checkedCount: checked.reduce((s, i) => s + i.qty, 0),
    checkedAmount: Number(checked.reduce((s, i) => s + i.price * i.qty, 0).toFixed(2)),
  }
}

router.get('/cart', requireLogin, (req, res) => {
  res.json({ code: 0, msg: 'ok', data: cartVO(req.user.id) })
})

router.post('/cart', requireLogin, (req, res) => {
  const { goodsId, skuId, qty = 1 } = req.body || {}
  const sku = get('SELECT * FROM goods_sku WHERE id = ? AND goods_id = ?', skuId, goodsId)
  if (!sku) return res.json({ code: 4001, msg: '规格不存在', data: null })
  if (sku.stock < qty) return res.json({ code: 4002, msg: '库存不足', data: null })

  const exist = get('SELECT * FROM cart_item WHERE user_id = ? AND sku_id = ?', req.user.id, skuId)
  if (exist) {
    const next = Math.min(exist.qty + qty, sku.stock)
    run('UPDATE cart_item SET qty = ?, checked = 1 WHERE id = ?', next, exist.id)
    return res.json({ code: 0, msg: '已更新购物车', data: { cartId: exist.id } })
  }
  run('INSERT INTO cart_item (user_id, goods_id, sku_id, qty, checked, created_at) VALUES (?,?,?,?,1,?)',
    req.user.id, goodsId, skuId, qty, nowStr())
  const row = get('SELECT id FROM cart_item WHERE user_id = ? AND sku_id = ?', req.user.id, skuId)
  res.json({ code: 0, msg: '已加入购物车', data: { cartId: row.id } })
})

router.post('/cart/:id', requireLogin, (req, res) => {
  const item = get('SELECT * FROM cart_item WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!item) return res.json({ code: 4003, msg: '购物车条目不存在', data: null })
  const { qty, checked } = req.body || {}
  if (qty != null) {
    const sku = get('SELECT stock FROM goods_sku WHERE id = ?', item.sku_id)
    const next = Math.max(1, Math.min(Number(qty), sku.stock))
    run('UPDATE cart_item SET qty = ? WHERE id = ?', next, item.id)
  }
  if (checked != null) run('UPDATE cart_item SET checked = ? WHERE id = ?', checked ? 1 : 0, item.id)
  res.json({ code: 0, msg: 'ok', data: { ok: true } })
})

router.delete('/cart/:id', requireLogin, (req, res) => {
  run('DELETE FROM cart_item WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  res.json({ code: 0, msg: '已删除', data: { ok: true } })
})

/* ------------------------------------------------------------------ 地址 */
function addressVO(a) {
  return {
    id: a.id, name: a.name, phone: a.phone, region: a.region,
    detail: a.detail, isDefault: !!a.is_default,
  }
}

router.get('/address', requireLogin, (req, res) => {
  const rows = all('SELECT * FROM address WHERE user_id = ? ORDER BY is_default DESC, id DESC', req.user.id)
  res.json({ code: 0, msg: 'ok', data: { list: rows.map(addressVO) } })
})

router.post('/address', requireLogin, (req, res) => {
  const { name, phone, region, detail, isDefault } = req.body || {}
  if (!name || !/^1[3-9]\d{9}$/.test(phone || '') || !region || !detail) {
    return res.json({ code: 5001, msg: '请填写完整的收货信息', data: null })
  }
  if (isDefault) run('UPDATE address SET is_default = 0 WHERE user_id = ?', req.user.id)
  run('INSERT INTO address (user_id, name, phone, region, detail, is_default) VALUES (?,?,?,?,?,?)',
    req.user.id, name, phone, region, detail, isDefault ? 1 : 0)
  const row = get('SELECT id FROM address WHERE user_id = ? ORDER BY id DESC LIMIT 1', req.user.id)
  res.json({ code: 0, msg: '保存成功', data: { id: row.id } })
})

router.delete('/address/:id', requireLogin, (req, res) => {
  run('DELETE FROM address WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  res.json({ code: 0, msg: '已删除', data: { ok: true } })
})

/* ------------------------------------------------------------------ 订单 */
function orderVO(o) {
  const items = all('SELECT * FROM order_item WHERE order_id = ?', o.id).map((i) => ({
    name: i.name, specName: i.spec_name, cover: i.cover, price: Number(i.price), qty: i.qty,
  }))
  return {
    id: o.id, orderNo: o.order_no, status: o.status,
    statusText: ORDER_STATUS_TEXT[o.status], totalAmount: Number(o.total_amount),
    goodsAmount: Number(o.goods_amount), freight: Number(o.freight),
    remark: o.remark, createTime: o.created_at, payTime: o.pay_time,
    count: items.reduce((s, i) => s + i.qty, 0),
    items,
  }
}

router.post('/orders', requireLogin, (req, res) => {
  const { addressId, remark, items, fromCart } = req.body || {}
  const address = get('SELECT * FROM address WHERE id = ? AND user_id = ?', addressId, req.user.id)
  if (!address) return res.json({ code: 6001, msg: '请选择收货地址', data: null })

  let rows = []
  if (fromCart) {
    rows = all(
      `SELECT c.goods_id, c.sku_id, c.qty, g.name, s.spec_name, s.price, g.cover, s.stock
         FROM cart_item c JOIN goods g ON g.id = c.goods_id JOIN goods_sku s ON s.id = c.sku_id
        WHERE c.user_id = ? AND c.checked = 1`, req.user.id)
  } else if (Array.isArray(items)) {
    rows = items.map((it) => {
      const sku = get('SELECT * FROM goods_sku WHERE id = ? AND goods_id = ?', it.skuId, it.goodsId)
      const g = get('SELECT * FROM goods WHERE id = ?', it.goodsId)
      return sku && g
        ? { goods_id: g.id, sku_id: sku.id, qty: it.qty, name: g.name, spec_name: sku.spec_name,
            price: sku.price, cover: g.cover, stock: sku.stock }
        : null
    }).filter(Boolean)
  }
  if (!rows.length) return res.json({ code: 6002, msg: '请选择要购买的商品', data: null })

  for (const r of rows) {
    if (r.qty > r.stock) return res.json({ code: 6003, msg: `「${r.name}」库存不足`, data: null })
  }

  const goodsAmount = Number(rows.reduce((s, r) => s + r.price * r.qty, 0).toFixed(2))
  const freight = goodsAmount >= 39 ? 0 : 6
  const totalAmount = Number((goodsAmount + freight).toFixed(2))
  const orderNo = genOrderNo()
  const created = nowStr()

  run(`INSERT INTO orders (order_no, user_id, address_id, goods_amount, freight, total_amount,
                           status, remark, created_at) VALUES (?,?,?,?,?,?, 'unpaid', ?, ?)`,
    orderNo, req.user.id, addressId, goodsAmount, freight, totalAmount, remark || '', created)
  const order = get('SELECT * FROM orders WHERE order_no = ?', orderNo)

  for (const r of rows) {
    run('INSERT INTO order_item (order_id, goods_id, sku_id, name, spec_name, cover, price, qty) VALUES (?,?,?,?,?,?,?,?)',
      order.id, r.goods_id, r.sku_id, r.name, r.spec_name, r.cover, r.price, r.qty)
    run('UPDATE goods_sku SET stock = stock - ? WHERE id = ?', r.qty, r.sku_id)
  }
  if (fromCart) run('DELETE FROM cart_item WHERE user_id = ? AND checked = 1', req.user.id)

  res.json({ code: 0, msg: '下单成功', data: { orderId: order.id, orderNo, payAmount: totalAmount } })
})

router.post('/orders/:id/pay', requireLogin, (req, res) => {
  const order = get('SELECT * FROM orders WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!order) return res.json({ code: 6004, msg: '订单不存在', data: null })
  if (order.status === 'unpaid') {
    run("UPDATE orders SET status = 'paid', pay_time = ? WHERE id = ?", nowStr(), order.id)
  }
  run('UPDATE goods SET sales = sales + (SELECT IFNULL(SUM(qty),0) FROM order_item WHERE order_id = ?) WHERE id IN (SELECT goods_id FROM order_item WHERE order_id = ?)',
    order.id, order.id)
  res.json({ code: 0, msg: '支付成功', data: { orderNo: order.order_no, payTime: nowStr(), status: 'paid' } })
})

router.get('/orders', requireLogin, (req, res) => {
  const status = req.query.status || 'all'
  const rows = all(
    `SELECT * FROM orders WHERE user_id = ? AND (? = 'all' OR status = ?) ORDER BY created_at DESC`,
    req.user.id, status, status)
  res.json({ code: 0, msg: 'ok', data: { list: rows.map(orderVO) } })
})

router.get('/orders/:id', requireLogin, (req, res) => {
  const o = get('SELECT * FROM orders WHERE id = ? AND user_id = ?', req.params.id, req.user.id)
  if (!o) return res.json({ code: 6004, msg: '订单不存在', data: null })
  const address = get('SELECT * FROM address WHERE id = ?', o.address_id)
  const vo = orderVO(o)
  const timeline = [{ time: o.created_at, text: '提交订单' }]
  if (o.pay_time) timeline.push({ time: o.pay_time, text: '支付成功，等待商家发货' })
  if (o.status === 'shipped' || o.status === 'finished') timeline.push({ time: o.pay_time, text: '商家已发货' })
  if (o.status === 'finished') timeline.push({ time: o.pay_time, text: '确认收货，交易完成' })

  res.json({
    code: 0, msg: 'ok',
    data: {
      order: Object.assign(vo, {
        address: address ? addressVO(address) : null,
        timeline,
      }),
    },
  })
})

/* ------------------------------------------------------------------ 个人中心 */
router.get('/user/profile', requireLogin, (req, res) => {
  const stats = {
    unpaid: get("SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status = 'unpaid'", req.user.id).c,
    paid: get("SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status = 'paid'", req.user.id).c,
    shipped: get("SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status = 'shipped'", req.user.id).c,
    finished: get("SELECT COUNT(*) c FROM orders WHERE user_id = ? AND status = 'finished'", req.user.id).c,
  }
  const cartCount = get('SELECT IFNULL(SUM(qty),0) c FROM cart_item WHERE user_id = ?', req.user.id).c
  res.json({ code: 0, msg: 'ok', data: { user: req.user, stats, cartCount } })
})

module.exports = router