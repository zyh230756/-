// pages/checkout/checkout.js —— 确认订单：地址、商品清单、备注、金额明细、提交订单
const app = getApp()
const { get, post, resolveUrl } = require('../../utils/request')
const { formatMoney } = require('../../utils/util')

// 运费规则与后端保持一致：满 39 元免运费，否则 6 元
const FREE_FREIGHT_LIMIT = 39
const FREIGHT_FEE = 6

Page({
  data: {
    fromCart: false,
    needLogin: false,
    loading: true,
    error: '',
    items: [],
    address: null,
    goodsAmount: '0.00',
    freight: '0.00',
    totalAmount: '0.00',
    remark: '',
    submitting: false
  },

  onLoad(options) {
    const opts = options || {}
    const fromCart = opts.fromCart === '1'
    this.buyNow = {
      goodsId: Number(opts.goodsId) || 0,
      skuId: Number(opts.skuId) || 0,
      qty: Number(opts.qty) || 1
    }
    this.setData({ fromCart: fromCart })

    if (!app.globalData.token) {
      this.setData({ needLogin: true, loading: false })
      return
    }
    this.loadItems(fromCart)
  },

  onShow() {
    if (!app.globalData.token) return
    // 从地址页选择模式返回时回填
    const picked = wx.getStorageSync('selectedAddress')
    if (picked && picked.id) {
      wx.removeStorageSync('selectedAddress')
      this.setData({ address: picked })
      return
    }
    if (!this.data.address) this.loadAddress()
  },

  onPullDownRefresh() {
    this.loadItems(this.data.fromCart)
    this.loadAddress()
    wx.stopPullDownRefresh()
  },

  /** 读取收货地址，默认选中默认地址 */
  loadAddress() {
    return get('/address', {}, { silent: true })
      .then((data) => {
        const list = data.list || []
        const def = list.filter((item) => item.isDefault)[0] || list[0] || null
        this.setData({ address: def })
      })
      .catch(() => {})
  },

  /** 组装结算商品：购物车勾选项 或 立即购买的单件商品 */
  loadItems(fromCart) {
    const useCart = typeof fromCart === 'boolean' ? fromCart : this.data.fromCart
    this.setData({ loading: true, error: '' })

    if (useCart) {
      get('/cart', {}, { silent: true })
        .then((data) => {
          const items = (data.list || [])
            .filter((item) => !!item.checked)
            .map((item, index) => ({
              _key: index,
              goodsId: item.goodsId,
              skuId: item.skuId,
              name: item.name,
              specName: item.specName,
              coverUrl: resolveUrl(item.cover),
              price: Number(item.price),
              priceText: formatMoney(item.price),
              qty: item.qty
            }))
          this.setData({ items: items, loading: false })
          this.calcAmount(items)
        })
        .catch((err) => {
          this.setData({ loading: false, error: (err && err.message) || '结算信息加载失败' })
        })
      return
    }

    const buy = this.buyNow
    if (!buy.goodsId) {
      this.setData({ loading: false, error: '缺少商品参数' })
      return
    }
    get('/goods/' + buy.goodsId, {}, { silent: true })
      .then((data) => {
        const goods = data.goods || {}
        const skus = goods.skus || []
        const sku = skus.filter((item) => item.id === buy.skuId)[0] || skus[0]
        if (!sku) throw new Error('该商品规格已下架')
        const items = [
          {
            _key: 0,
            goodsId: goods.id,
            skuId: sku.id,
            name: goods.name,
            specName: sku.specName,
            coverUrl: resolveUrl(goods.cover),
            price: Number(sku.price),
            priceText: formatMoney(sku.price),
            qty: buy.qty
          }
        ]
        this.setData({ items: items, loading: false })
        this.calcAmount(items)
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '商品信息加载失败' })
      })
  },

  /** 计算商品金额 / 运费 / 合计 */
  calcAmount(items) {
    const list = items || this.data.items
    if (!list.length) {
      this.setData({ goodsAmount: '0.00', freight: '0.00', totalAmount: '0.00' })
      return
    }
    const goodsAmount = list.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0)
    const freight = goodsAmount >= FREE_FREIGHT_LIMIT ? 0 : FREIGHT_FEE
    this.setData({
      goodsAmount: formatMoney(goodsAmount),
      freight: formatMoney(freight),
      totalAmount: formatMoney(goodsAmount + freight)
    })
  },

  onRemarkInput(e) {
    this.setData({ remark: e.detail.value })
  },

  /** 去选择收货地址（选择模式） */
  goAddress() {
    wx.navigateTo({ url: '/pages/address/address?mode=select' })
  },

  goCart() {
    wx.switchTab({ url: '/pages/cart/cart' })
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  /** 提交订单 */
  submitOrder() {
    if (this.data.submitting) return
    if (!this.data.items.length) {
      wx.showToast({ title: '没有可结算的商品', icon: 'none' })
      return
    }
    if (!this.data.address) {
      wx.showToast({ title: '请先选择收货地址', icon: 'none' })
      return
    }

    const payload = {
      addressId: this.data.address.id,
      remark: String(this.data.remark || '').trim()
    }
    if (this.data.fromCart) {
      payload.fromCart = true
    } else {
      payload.items = this.data.items.map((item) => ({
        goodsId: item.goodsId,
        skuId: item.skuId,
        qty: item.qty
      }))
    }

    this.setData({ submitting: true })
    post('/orders', payload)
      .then((data) => {
        app.refreshCartBadge()
        wx.removeStorageSync('selectedAddress')
        wx.showModal({
          title: '下单成功',
          content: '订单号 ' + data.orderNo + '\n应付金额 ¥' + formatMoney(data.payAmount),
          confirmText: '去支付',
          cancelText: '稍后支付',
          success: (res) => {
            if (res.confirm) {
              wx.redirectTo({ url: '/pages/order-detail/order-detail?id=' + data.orderId })
            } else {
              wx.redirectTo({ url: '/pages/orders/orders?status=unpaid' })
            }
          }
        })
      })
      .catch(() => {})
      .then(() => {
        this.setData({ submitting: false })
      })
  },

  retry() {
    this.loadItems(this.data.fromCart)
    this.loadAddress()
  }
})
