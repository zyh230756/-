// pages/order-detail/order-detail.js —— 订单详情：状态、地址、商品、金额、订单信息、时间轴
const app = getApp()
const { get, post, resolveUrl } = require('../../utils/request')
const { formatMoney, formatTime, orderStatusText } = require('../../utils/util')

Page({
  data: {
    id: 0,
    loading: true,
    error: '',
    order: {},
    items: [],
    timeline: [],
    statusDesc: ''
  },

  onLoad(options) {
    this.setData({ id: Number(options && options.id) || 0 })
    this.loadDetail()
  },

  onPullDownRefresh() {
    this.loadDetail().then(() => wx.stopPullDownRefresh())
  },

  /** 加载订单详情 */
  loadDetail() {
    if (!this.data.id) {
      this.setData({ loading: false, error: '缺少订单参数' })
      return
    }
    this.setData({ loading: true, error: '' })
    return get('/orders/' + this.data.id, {}, { silent: true })
      .then((data) => {
        const order = data.order || {}
        const items = (order.items || []).map((item, index) =>
          Object.assign({}, item, {
            _key: index,
            coverUrl: resolveUrl(item.cover),
            priceText: formatMoney(item.price),
            subtotalText: formatMoney(Number(item.price) * Number(item.qty))
          })
        )
        const rawTimeline = order.timeline || []
        const timeline = rawTimeline.map((node, index) =>
          Object.assign({}, node, {
            _key: index,
            timeText: formatTime(node.time),
            isLast: index === rawTimeline.length - 1
          })
        )
        this.setData({
          order: Object.assign({}, order, {
            statusText: order.statusText || orderStatusText(order.status),
            createTimeText: formatTime(order.createTime),
            payTimeText: order.payTime ? formatTime(order.payTime) : '',
            totalText: formatMoney(order.totalAmount),
            goodsText: formatMoney(order.goodsAmount),
            freightText: formatMoney(order.freight)
          }),
          items: items,
          timeline: timeline,
          statusDesc: this.statusDesc(order.status),
          loading: false
        })
        wx.setNavigationBarTitle({ title: '订单详情' })
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '订单详情加载失败' })
      })
  },

  /** 状态说明文案 */
  statusDesc(status) {
    const map = {
      unpaid: '订单已提交，请尽快完成支付',
      paid: '已支付成功，农户正在打包发货',
      shipped: '包裹已发出，请注意查收',
      finished: '订单已完成，感谢你支持助农',
      canceled: '订单已取消',
      closed: '订单已关闭'
    }
    return map[status] || ''
  },

  copyOrderNo() {
    const orderNo = this.data.order && this.data.order.orderNo
    if (!orderNo) return
    wx.setClipboardData({
      data: String(orderNo),
      success: () => wx.showToast({ title: '订单号已复制', icon: 'none' })
    })
  },

  /** 去支付 */
  pay() {
    const order = this.data.order
    if (!order || !order.id) return
    wx.showModal({
      title: '确认支付',
      content: '当前为演示环境，确认后将直接标记订单为已支付。',
      confirmText: '确认支付',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '支付中', mask: true })
        post('/orders/' + order.id + '/pay')
          .then(() => {
            wx.showToast({ title: '支付成功', icon: 'success' })
            this.loadDetail()
          })
          .catch(() => {})
          .then(() => wx.hideLoading())
      }
    })
  },

  goOrders() {
    const pages = getCurrentPages()
    if (pages.length > 1) {
      wx.navigateBack()
    } else {
      wx.redirectTo({ url: '/pages/orders/orders?status=all' })
    }
  },

  retry() {
    this.loadDetail()
  }
})
