// pages/orders/orders.js —— 订单列表：状态 tab、订单卡、去支付、查看详情
const app = getApp()
const { get, post, resolveUrl } = require('../../utils/request')
const { formatMoney, formatTime, ORDER_TABS } = require('../../utils/util')

Page({
  data: {
    tabs: ORDER_TABS,
    active: 'all',
    needLogin: false,
    loading: true,
    error: '',
    list: []
  },

  onLoad(options) {
    const status = (options && options.status) || 'all'
    const valid = ORDER_TABS.filter((tab) => tab.key === status)[0]
    if (valid) this.setData({ active: status })
  },

  onShow() {
    if (!app.globalData.token) {
      this.setData({ needLogin: true, loading: false, list: [] })
      return
    }
    this.setData({ needLogin: false })
    this.loadOrders()
  },

  onPullDownRefresh() {
    if (!app.globalData.token) {
      wx.stopPullDownRefresh()
      return
    }
    this.loadOrders().then(() => wx.stopPullDownRefresh())
  },

  /** 按当前状态加载订单 */
  loadOrders() {
    this.setData({ loading: true, error: '' })
    return get('/orders', { status: this.data.active }, { silent: true })
      .then((data) => {
        const list = (data.list || []).map((order) => {
          const items = (order.items || []).map((item, index) =>
            Object.assign({}, item, {
              _key: index,
              coverUrl: resolveUrl(item.cover),
              priceText: formatMoney(item.price)
            })
          )
          return Object.assign({}, order, {
            items: items,
            totalText: formatMoney(order.totalAmount),
            createTimeText: formatTime(order.createTime)
          })
        })
        this.setData({ list: list, loading: false })
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '订单加载失败' })
      })
  },

  switchTab(e) {
    const key = e.currentTarget.dataset.key
    if (!key || key === this.data.active) return
    this.setData({ active: key, list: [] })
    this.loadOrders()
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.navigateTo({ url: '/pages/order-detail/order-detail?id=' + id })
  },

  /** 去支付（演示环境直接标记为已支付） */
  pay(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.showModal({
      title: '确认支付',
      content: '当前为演示环境，确认后将直接标记订单为已支付。',
      confirmText: '确认支付',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '支付中', mask: true })
        post('/orders/' + id + '/pay')
          .then(() => {
            wx.showToast({ title: '支付成功', icon: 'success' })
            this.loadOrders()
          })
          .catch(() => {})
          .then(() => wx.hideLoading())
      }
    })
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  goIndex() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  retry() {
    this.loadOrders()
  }
})