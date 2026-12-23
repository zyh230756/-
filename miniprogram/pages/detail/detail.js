// pages/detail/detail.js —— 商品详情：图集、规格弹层、参数、溯源、评价
const app = getApp()
const { get, post, resolveUrl } = require('../../utils/request')
const { formatMoney, formatSales, formatTime } = require('../../utils/util')

Page({
  data: {
    id: 0,
    loading: true,
    error: '',
    goods: {},
    images: [],
    current: 0,
    params: [],
    skus: [],
    skuId: 0,
    skuName: '',
    skuPriceText: '0.00',
    skuStock: 0,
    qty: 1,
    originPriceText: '',
    salesText: '0',
    reviews: [],
    recommend: [],
    traceCode: '',
    showSku: false,
    skuAction: 'cart', // cart 加入购物车 | buy 立即购买
    favorite: false
  },

  onLoad(options) {
    const id = Number(options && options.id) || 0
    const favorites = wx.getStorageSync('favorites') || []
    this.setData({ id: id, favorite: favorites.indexOf(id) > -1 })
    this.loadDetail()
  },

  /** 加载商品详情 */
  loadDetail() {
    if (!this.data.id) {
      this.setData({ loading: false, error: '缺少商品参数' })
      return
    }
    this.setData({ loading: true, error: '' })
    get('/goods/' + this.data.id, {}, { silent: true })
      .then((data) => {
        const goods = data.goods || {}
        const skus = (goods.skus || []).map((sku) =>
          Object.assign({}, sku, { priceText: formatMoney(sku.price) })
        )
        const firstSku = skus[0] || null
        const rawImages = goods.images && goods.images.length ? goods.images : [goods.cover]
        const images = rawImages.filter((item) => !!item).map(resolveUrl)
        const reviews = (data.reviews || []).map((review) => {
          const rating = Math.max(0, Math.min(5, Number(review.rating) || 5))
          return Object.assign({}, review, {
            avatarUrl: resolveUrl(review.avatar),
            dateText: formatTime(review.date, false),
            stars: '★★★★★'.slice(0, rating)
          })
        })
        const recommend = (data.recommend || []).slice(0, 6).map((item) =>
          Object.assign({}, item, {
            coverUrl: resolveUrl(item.cover),
            priceText: formatMoney(item.minPrice),
            salesText: formatSales(item.sales)
          })
        )

        this.setData({
          goods: goods,
          images: images,
          current: 0,
          params: goods.params || [],
          skus: skus,
          skuId: firstSku ? firstSku.id : 0,
          skuName: firstSku ? firstSku.specName : '',
          skuPriceText: firstSku ? formatMoney(firstSku.price) : formatMoney(goods.minPrice),
          skuStock: firstSku ? firstSku.stock : 0,
          originPriceText:
            Number(goods.maxPrice) > Number(goods.minPrice) ? formatMoney(goods.maxPrice) : '',
          salesText: formatSales(goods.sales),
          reviews: reviews,
          recommend: recommend,
          traceCode: goods.traceCode || '',
          loading: false
        })
        wx.setNavigationBarTitle({
          title: goods.name ? String(goods.name).slice(0, 12) : '商品详情'
        })
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '商品加载失败' })
      })
  },

  onSwiperChange(e) {
    this.setData({ current: e.detail.current })
  },

  previewImage(e) {
    const index = Number(e.currentTarget.dataset.index) || 0
    if (!this.data.images.length) return
    wx.previewImage({ current: this.data.images[index], urls: this.data.images })
  },

  /** 打开规格弹层 */
  openSkuWithAction(action) {
    if (!this.data.skus.length) {
      wx.showToast({ title: '该商品暂无可售规格', icon: 'none' })
      return
    }
    this.setData({ showSku: true, skuAction: action, qty: 1 })
  },

  openSku(e) {
    const action = (e && e.currentTarget && e.currentTarget.dataset.action) || 'cart'
    this.openSkuWithAction(action)
  },

  closeSku() {
    this.setData({ showSku: false })
  },

  // 阻止弹层内容点击冒泡到遮罩
  noop() {},

  chooseSku(e) {
    const id = Number(e.currentTarget.dataset.id) || 0
    const sku = this.data.skus.filter((item) => item.id === id)[0]
    if (!sku) return
    const maxQty = Math.max(1, Number(sku.stock) || 1)
    this.setData({
      skuId: sku.id,
      skuName: sku.specName,
      skuPriceText: formatMoney(sku.price),
      skuStock: sku.stock,
      qty: Math.min(this.data.qty, maxQty)
    })
  },

  changeSkuQty(e) {
    const type = e.currentTarget.dataset.type
    let qty = this.data.qty + (type === 'plus' ? 1 : -1)
    if (qty < 1) qty = 1
    if (this.data.skuStock && qty > this.data.skuStock) {
      wx.showToast({ title: '库存仅剩 ' + this.data.skuStock + ' 件', icon: 'none' })
      qty = this.data.skuStock
    }
    this.setData({ qty: qty })
  },

  /** 确认规格：加入购物车或直接购买 */
  confirmSku() {
    const data = this.data
    if (!data.skuId) {
      wx.showToast({ title: '请选择商品规格', icon: 'none' })
      return
    }
    if (!data.skuStock) {
      wx.showToast({ title: '该规格暂时缺货', icon: 'none' })
      return
    }
    if (data.skuAction === 'buy') {
      this.setData({ showSku: false })
      wx.navigateTo({
        url:
          '/pages/checkout/checkout?goodsId=' +
          data.goods.id +
          '&skuId=' +
          data.skuId +
          '&qty=' +
          data.qty
      })
      return
    }
    post('/cart', { goodsId: data.goods.id, skuId: data.skuId, qty: data.qty })
      .then(() => {
        this.setData({ showSku: false })
        wx.showToast({ title: '已加入购物车', icon: 'success' })
        app.refreshCartBadge()
      })
      .catch(() => {})
  },

  /** 底部：加入购物车 */
  addToCart() {
    if (!app.checkLogin()) return
    this.openSkuWithAction('cart')
  },

  /** 底部：立即购买 */
  buyNow() {
    if (!app.checkLogin()) return
    this.openSkuWithAction('buy')
  },

  /** 收藏（本地存储记录商品 id） */
  toggleFavorite() {
    if (!app.checkLogin()) return
    const id = this.data.id
    const favorites = wx.getStorageSync('favorites') || []
    const index = favorites.indexOf(id)
    if (index > -1) {
      favorites.splice(index, 1)
      this.setData({ favorite: false })
      wx.showToast({ title: '已取消收藏', icon: 'none' })
    } else {
      favorites.push(id)
      this.setData({ favorite: true })
      wx.showToast({ title: '收藏成功', icon: 'success' })
    }
    wx.setStorageSync('favorites', favorites)
  },

  /** 跳转溯源详情 */
  goTrace() {
    if (!this.data.traceCode) {
      wx.showToast({ title: '该商品暂未提供溯源信息', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: '/pages/trace/trace?code=' + encodeURIComponent(this.data.traceCode)
    })
  },

  customerService() {
    wx.showModal({
      title: '联系客服',
      content: '客服电话：400-800-1668\n服务时间：9:00 - 21:00（演示环境）',
      confirmText: '拨打',
      cancelText: '关闭',
      success: (res) => {
        if (!res.confirm) return
        wx.makePhoneCall({ phoneNumber: '4008001668', fail() {} })
      }
    })
  },

  onRecommendTap(e) {
    const item = (e && e.detail && e.detail.item) || null
    if (!item || !item.id) return
    wx.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
  },

  retry() {
    this.loadDetail()
  }
})