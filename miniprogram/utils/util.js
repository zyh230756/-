/**
 * utils/util.js —— 通用工具
 * 金额格式化、时间格式化、防抖、手机号校验、订单状态文案、销量文案
 */

/** 个位数补零 */
function pad(n) {
  return n < 10 ? '0' + n : String(n)
}

/**
 * 金额格式化：19.9 -> '19.90'
 * @param {number|string} value
 * @param {number} [digits=2]
 */
function formatMoney(value, digits) {
  const num = Number(value)
  const d = typeof digits === 'number' ? digits : 2
  if (!isFinite(num)) return (0).toFixed(d)
  return num.toFixed(d)
}

/** 销量文案：12800 -> '1.3万' */
function formatSales(value) {
  const num = Number(value) || 0
  if (num >= 10000) return (num / 10000).toFixed(1).replace(/\.0$/, '') + '万'
  return String(num)
}

/** 把时间戳 / 日期字符串解析成 Date，失败返回 null */
function parseDate(input) {
  if (input instanceof Date) return input
  if (typeof input === 'number') return new Date(input)
  const str = String(input === undefined || input === null ? '' : input).trim()
  if (!str) return null
  if (/^\d{10}$/.test(str)) return new Date(Number(str) * 1000)
  if (/^\d{13}$/.test(str)) return new Date(Number(str))
  if (str.indexOf('T') > -1 || str.indexOf('Z') > -1) {
    const d = new Date(str)
    if (!isNaN(d.getTime())) return d
  }
  const d2 = new Date(str.replace(/-/g, '/'))
  return isNaN(d2.getTime()) ? null : d2
}

/**
 * 时间格式化：'2026-12-05 07:20:00' -> '2026-12-05 07:20'
 * @param {string|number|Date} input
 * @param {boolean} [withTime=true] false 时只输出日期
 */
function formatTime(input, withTime) {
  const date = parseDate(input)
  if (!date) return typeof input === 'string' ? input : ''
  const y = date.getFullYear()
  const m = pad(date.getMonth() + 1)
  const d = pad(date.getDate())
  if (withTime === false) return y + '-' + m + '-' + d
  return y + '-' + m + '-' + d + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

/** 防抖：wait 毫秒内只执行最后一次 */
function debounce(fn, wait) {
  const delay = typeof wait === 'number' ? wait : 300
  let timer = null
  return function () {
    const ctx = this
    const args = arguments
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      fn.apply(ctx, args)
    }, delay)
  }
}

/** 手机号校验（中国大陆 11 位） */
function isPhone(value) {
  return /^1[3-9]\d{9}$/.test(String(value || '').trim())
}

/** 订单状态英文 -> 中文 */
const ORDER_STATUS_TEXT = {
  unpaid: '待付款',
  paid: '待发货',
  shipped: '待收货',
  finished: '已完成',
  canceled: '已取消',
  closed: '已关闭'
}

/** 订单状态文案 */
function orderStatusText(status) {
  return ORDER_STATUS_TEXT[status] || '未知状态'
}

/** 订单状态 tab（全部/待付款/待发货/待收货/已完成） */
const ORDER_TABS = [
  { key: 'all', label: '全部' },
  { key: 'unpaid', label: '待付款' },
  { key: 'paid', label: '待发货' },
  { key: 'shipped', label: '待收货' },
  { key: 'finished', label: '已完成' }
]

/** 根据状态判断订单可执行的操作 */
function orderActions(status) {
  const actions = []
  if (status === 'unpaid') actions.push({ key: 'pay', label: '去支付', primary: true })
  actions.push({ key: 'detail', label: '查看详情', primary: false })
  return actions
}

module.exports = {
  formatMoney,
  formatSales,
  formatTime,
  parseDate,
  debounce,
  isPhone,
  orderStatusText,
  orderActions,
  ORDER_STATUS_TEXT,
  ORDER_TABS
}