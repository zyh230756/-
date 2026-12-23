// pages/cart/cart.js —— 购物车：勾选、步进器、删除、去结算
const app = getApp()
const { get, post, del, resolveUrl } = require('../../utils/request')
const { formatMoney } = require('../../utils/util')

Page({
  data: {
    needLogin: false,
    loading: true,
    error: '',
    list: [],
    allChecked: false,
    totalQty: 0,
    checkedCount: 0,
    checkedAmount: '0.00'
  },

  onShow() {
    if (!app.globalData.token) {
      this.setData({ needLogin: true, loading: false, list: [], error: '' })
      app.setCartBadge(0)
      return
    }
    this.setData({ needLogin: false })
    this.loadCart()
  },

  onPullDownRefresh() {
    if (!app.globalData.token) {
      wx.stopPullDownRefresh()
      return
    }
    this.loadCart(false).then(() => wx.stopPullDownRefresh())
  },

  /** 拉取购物车；showLoading 为 false 时用于静默刷新 */
  loadCart(showLoading) {
    if (showLoading !== false) this.setData({ loading: true, error: '' })
    return get('/cart', {}, { silent: true })
      .then((data) => {
        const list = (data.list || []).map((item) =>
          Object.assign({}, item, {
            coverUrl: resolveUrl(item.cover),
            priceText: formatMoney(item.price),
            checked: !!item.checked,
            lowStock: Number(item.stock) <= 5
          })
        )
        this.setData({
          list: list,
          totalQty: data.totalQty || 0,
          checkedCount: data.checkedCount || 0,
          checkedAmount: formatMoney(data.checkedAmount),
          allChecked: list.length > 0 && list.every((item) => item.checked),
          loading: false,
          error: ''
        })
        app.setCartBadge(data.totalQty || 0)
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '购物车加载失败' })
      })
  },

  /** 勾选 / 取消勾选单件商品 */
  toggleItem(e) {
    const dataset = e.currentTarget.dataset
    const item = this.data.list[dataset.index]
    if (!item) return
    post('/cart/' + item.id, { checked: !item.checked })
      .then(() => this.loadCart(false))
      .catch(() => {})
  },

  /** 全选 / 取消全选（只提交状态有变化的行） */
  toggleAll() {
    if (!this.data.list.length) return
    const target = !this.data.allChecked
    const pending = this.data.list.filter((item) => item.checked !== target)
    if (!pending.length) {
      this.setData({ allChecked: target })
      return
    }
    wx.showLoading({ title: '处理中', mask: true })
    Promise.all(pending.map((item) => post('/cart/' + item.id, { checked: target })))
      .then(() => this.loadCart(false))
      .catch(() => {})
      .then(() => wx.hideLoading())
  },

  /** 步进器加减 */
  changeQty(e) {
    const dataset = e.currentTarget.dataset
    const item = this.data.list[dataset.index]
    if (!item) return
    const nextQty = item.qty + (dataset.type === 'plus' ? 1 : -1)
    if (nextQty < 1) {
      wx.showToast({ title: '最少购买 1 件', icon: 'none' })
      return
    }
    if (item.stock && nextQty > item.stock) {
      wx.showToast({ title: '库存仅剩 ' + item.stock + ' 件', icon: 'none' })
      return
    }
    post('/cart/' + item.id, { qty: nextQty })
      .then(() => this.loadCart(false))
      .catch(() => {})
  },

  /** 删除商品 */
  deleteItem(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.showModal({
      title: '删除商品',
      content: '确定要把这件商品从购物车移除吗？',
      confirmColor: '#ea580c',
      success: (res) => {
        if (!res.confirm) return
        del('/cart/' + id)
          .then(() => {
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadCart(false)
          })
          .catch(() => {})
      }
    })
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id })
  },

  /** 去结算：必须至少勾选一件 */
  goCheckout() {
    if (!this.data.list.length) {
      this.goIndex()
      return
    }
    if (!this.data.checkedCount) {
      wx.showToast({ title: '请先选择要结算的商品', icon: 'none' })
      return
    }
    wx.navigateTo({ url: '/pages/checkout/checkout?fromCart=1' })
  },

  goIndex() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  retry() {
    this.loadCart()
  }
})