/** 通用工具 */
const pad = (n) => String(n).padStart(2, '0')

function nowStr(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
         `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

/** 订单号：ZN + yyyyMMdd + 6 位随机 */
function genOrderNo() {
  const d = new Date()
  const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
  return `ZN${ymd}${Math.floor(Math.random() * 900000 + 100000)}`
}

const ORDER_STATUS_TEXT = {
  unpaid: '待付款',
  paid: '待发货',
  shipped: '待收货',
  finished: '已完成',
}

/** 商品行统一输出格式 */
function goodsVO(g) {
  return {
    id: g.id,
    name: g.name,
    subtitle: g.subtitle,
    cover: g.cover,
    origin: g.origin,
    isZhunong: !!g.is_zhunong,
    minPrice: Number(g.min_price),
    maxPrice: Number(g.max_price),
    sales: g.sales,
    rating: Number(g.rating),
    reviewCount: g.review_count,
    shopName: g.shop_name,
  }
}

module.exports = { nowStr, genOrderNo, ORDER_STATUS_TEXT, goodsVO }