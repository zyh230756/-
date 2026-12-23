/** 登录、首页聚合、分类、商品、溯源 */
const express = require('express')
const { all, get, run } = require('../db')
const { createToken } = require('../auth')
const { nowStr, goodsVO } = require('../utils')

const router = express.Router()

const BANNERS = [
  { id: 1, image: '/static/banner/b1.jpg', title: '果园现摘 48 小时到家', link: '/pages/list/list?zhunong=1' },
  { id: 2, image: '/static/banner/b2.jpg', title: '滞销帮扶 一起搭把手', link: '/pages/list/list?sort=sales' },
  { id: 3, image: '/static/banner/b3.jpg', title: '五常新米上市', link: '/pages/list/list?categoryId=15' },
]

/** 演示登录：昵称即账号 */
router.post('/auth/login', (req, res) => {
  const nickname = (req.body.nickname || '').trim() || '助农用户'
  let user = get('SELECT * FROM user WHERE nickname = ?', nickname)
  if (!user) {
    const openid = 'demo_' + Buffer.from(nickname).toString('hex').slice(0, 16)
    run('INSERT INTO user (openid, nickname, avatar, phone, created_at) VALUES (?,?,?,?,?)',
      openid, nickname, '/static/avatar/u1.png', '', nowStr())
    user = get('SELECT * FROM user WHERE openid = ?', openid)
  }
  res.json({
    code: 0, msg: 'ok',
    data: { token: createToken(user), user: { id: user.id, nickname: user.nickname, avatar: user.avatar, phone: user.phone } },
  })
})

/** 首页聚合数据 */
router.get('/home', (req, res) => {
  const ICONS = { 1: '🍊', 2: '🥬', 3: '🌾', 4: '🥚' }
  const categories = all("SELECT * FROM category WHERE parent_id = 0 ORDER BY sort LIMIT 4").map((c) => ({
    id: c.id, name: c.name, icon: ICONS[c.id] || '🌱',
    childCount: get('SELECT COUNT(*) c FROM category WHERE parent_id = ?', c.id).c,
  }))
  const zhunong = all('SELECT * FROM goods WHERE is_zhunong = 1 ORDER BY sales DESC LIMIT 6').map(goodsVO)
  const hot = all('SELECT * FROM goods ORDER BY sales DESC LIMIT 3').map(goodsVO)
  const recommend = all('SELECT * FROM goods ORDER BY rating DESC, sales DESC LIMIT 10').map(goodsVO)
  res.json({ code: 0, msg: 'ok', data: { banners: BANNERS, categories, zhunong, hot, recommend } })
})

/** 分类树 */
router.get('/categories', (req, res) => {
  const roots = all('SELECT * FROM category WHERE parent_id = 0 ORDER BY sort')
  res.json({
    code: 0, msg: 'ok',
    data: {
      list: roots.map((r) => ({
        id: r.id, name: r.name,
        children: all('SELECT * FROM category WHERE parent_id = ? ORDER BY sort', r.id)
          .map((c) => ({
            id: c.id,
            name: c.name,
            goodsCount: get('SELECT COUNT(*) n FROM goods WHERE category_id = ?', c.id).n,
          })),
      })),
    },
  })
})

/** 商品列表：分类、关键词、排序、分页 */
router.get('/goods', (req, res) => {
  const { categoryId, keyword, sort = 'default', zhunong } = req.query
  const page = Number(req.query.page) || 1
  const pageSize = Number(req.query.pageSize) || 10

  const where = ['1 = 1']
  const args = []
  if (categoryId) {
    // 支持一级分类（含子分类）
    const children = all('SELECT id FROM category WHERE parent_id = ?', Number(categoryId)).map((c) => c.id)
    const ids = [Number(categoryId), ...children]
    const inClause = ids.map(() => '?').join(',')
    where.push(`category_id IN (${inClause})`)
    args.push(...ids)
  }
  if (keyword) {
    where.push('(name LIKE ? OR subtitle LIKE ? OR origin LIKE ?)')
    args.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`)
  }
  if (zhunong === '1') where.push('is_zhunong = 1')

  const orderBy = {
    sales: 'sales DESC',
    price_asc: 'min_price ASC',
    price_desc: 'min_price DESC',
    default: 'id DESC',
  }[sort] || 'id DESC'

  const total = get(`SELECT COUNT(*) c FROM goods WHERE ${where.join(' AND ')}`, ...args).c
  const rows = all(
    `SELECT * FROM goods WHERE ${where.join(' AND ')} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    ...args, pageSize, (page - 1) * pageSize)

  res.json({
    code: 0, msg: 'ok',
    data: { list: rows.map(goodsVO), total, page, hasMore: page * pageSize < total },
  })
})

/** 商品详情 */
router.get('/goods/:id', (req, res) => {
  const g = get('SELECT * FROM goods WHERE id = ?', req.params.id)
  if (!g) return res.json({ code: 2001, msg: '商品不存在', data: null })

  const skus = all('SELECT * FROM goods_sku WHERE goods_id = ? ORDER BY price', g.id)
  const reviews = all('SELECT * FROM goods_review WHERE goods_id = ? ORDER BY id DESC LIMIT 5', g.id)
  const params = [
    { label: '产地', value: g.origin || '—' },
    { label: '规格', value: skus.map((s) => s.spec_name).join(' / ') },
    { label: '保质期', value: '常温 15 天' },
    { label: '发货地', value: (g.origin || '').split('省')[0] + '省' },
    { label: '发货时效', value: '48 小时内发货' },
    { label: '店铺', value: g.shop_name },
  ]
  const recommend = all('SELECT * FROM goods WHERE id <> ? ORDER BY sales DESC LIMIT 4', g.id).map(goodsVO)

  res.json({
    code: 0, msg: 'ok',
    data: {
      goods: Object.assign(goodsVO(g), {
        images: JSON.parse(g.images || '[]'),
        detail: g.detail,
        traceCode: g.trace_code,
        params,
        skus: skus.map((s) => ({ id: s.id, specName: s.spec_name, price: Number(s.price), stock: s.stock })),
      }),
      reviews: reviews.map((r) => ({
        id: r.id, user: r.user_name, avatar: r.avatar, rating: r.rating,
        content: r.content, date: r.created_at.slice(0, 10),
      })),
      recommend,
    },
  })
})

/** 溯源码查询 */
router.get('/trace/:code', (req, res) => {
  const t = get('SELECT * FROM trace WHERE trace_code = ?', req.params.code)
  if (!t) return res.json({ code: 3001, msg: '溯源码不存在', data: null })
  const records = all('SELECT * FROM trace_record WHERE trace_id = ? ORDER BY time', t.id)
  res.json({
    code: 0, msg: 'ok',
    data: {
      trace: {
        traceCode: t.trace_code, batchNo: t.batch_no, goodsName: t.goods_name,
        shopName: t.shop_name, origin: t.origin, farmer: t.farmer,
        productionDate: t.production_date, shelfLife: t.shelf_life,
        records: records.map((r) => ({ time: r.time, node: r.node, desc: r.desc })),
      },
    },
  })
})

module.exports = router
