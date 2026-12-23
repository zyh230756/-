// pages/index/index.js —— 首页：轮播 / 分类金刚区 / 助农专区 / 热销榜 / 为你推荐
const app = getApp()
const { get, resolveUrl } = require('../../utils/request')
const { formatMoney, formatSales } = require('../../utils/util')

// 给商品补充展示字段（封面绝对地址、价格文案、销量文案）
function decorateGoods(goods) {
  const item = goods || {}
  return Object.assign({}, item, {
    coverUrl: resolveUrl(item.cover),
    priceText: formatMoney(item.minPrice),
    salesText: formatSales(item.sales)
  })
}

// 按奇偶拆成左右两列，形成半宽瀑布流
function splitColumns(list) {
  const left = []
  const right = []
  list.forEach((item, index) => {
    if (index % 2 === 0) left.push(item)
    else right.push(item)
  })
  return [left, right]
}

Page({
  data: {
    statusBarHeight: 20,
    location: '河南 · 洛阳',
    banners: [],
    categories: [],
    zhunong: [],
    hot: [],
    columns: [[], []],
    loading: true,
    error: '',
    loadingMore: false,
    hasMore: true,
    recommendPage: 1
  },

  onLoad() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    this.setData({ statusBarHeight: (info && info.statusBarHeight) || 20 })
    this.goodsIds = []
    this.loadHome()
  },

  onShow() {
    if (app.globalData.token) app.refreshCartBadge()
  },

  // 下拉刷新：重新拉取首页聚合接口
  onPullDownRefresh() {
    this.setData({ recommendPage: 1, hasMore: true })
    this.loadHome(true)
  },

  // 触底加载更多推荐商品
  onReachBottom() {
    this.loadMoreRecommend()
  },

  /** 加载首页聚合数据 */
  loadHome(isRefresh) {
    if (!isRefresh) this.setData({ loading: true, error: '' })
    return get('/home', {}, { silent: true })
      .then((data) => {
        const banners = (data.banners || []).map((banner) =>
          Object.assign({}, banner, { imageUrl: resolveUrl(banner.image) })
        )
        // 分类图标既可能是图片路径，也可能是 emoji 文本，这里统一判断
        const categories = (data.categories || []).slice(0, 4).map((cat) => {
          const icon = typeof cat.icon === 'string' ? cat.icon : ''
          const isUrl = icon.indexOf('/') > -1
          return Object.assign({}, cat, {
            id: Number(cat.id),
            childCount: Number(cat.childCount) || 0,
            iconUrl: isUrl ? resolveUrl(icon) : '',
            iconText: isUrl ? '' : icon,
            iconChar: String(cat.name || '').slice(0, 1)
          })
        })
        const zhunong = (data.zhunong || []).slice(0, 8).map(decorateGoods)
        const hot = (data.hot || []).slice(0, 3).map(decorateGoods)
        const recommend = (data.recommend || []).map(decorateGoods)
        this.goodsIds = recommend.map((g) => g.id)
        this.setData({
          banners: banners,
          categories: categories,
          zhunong: zhunong,
          hot: hot,
          columns: splitColumns(recommend),
          loading: false,
          error: ''
        })
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '加载失败，请下拉重试' })
      })
      .then(() => {
        if (isRefresh) wx.stopPullDownRefresh()
      })
  },

  /** 触底追加推荐流（/home 已给首屏，后续用 /goods 分页，按 id 去重） */
  loadMoreRecommend() {
    if (this.data.loading || this.data.loadingMore || !this.data.hasMore) return
    const page = this.data.recommendPage + 1
    this.setData({ loadingMore: true })
    get('/goods', { page: page, pageSize: 6, sort: 'sales' }, { silent: true })
      .then((data) => {
        const seen = this.goodsIds || []
        const fresh = (data.list || [])
          .map(decorateGoods)
          .filter((goods) => seen.indexOf(goods.id) === -1)
        fresh.forEach((goods) => seen.push(goods.id))
        this.goodsIds = seen
        const merged = this.data.columns[0].concat(this.data.columns[1]).concat(fresh)
        this.setData({
          columns: splitColumns(merged),
          recommendPage: page,
          hasMore: !!data.hasMore
        })
      })
      .catch(() => {
        wx.showToast({ title: '加载更多失败，请稍后重试', icon: 'none' })
      })
      .then(() => {
        this.setData({ loadingMore: false })
      })
  },

  /** 商品卡片点击（自定义组件 tap 事件） */
  onGoodsTap(e) {
    const item = (e && e.detail && e.detail.item) || null
    if (!item || !item.id) return
    wx.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
  },

  /** 热销榜行点击 */
  goDetail(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id })
  },

  goSearch() {
    wx.navigateTo({ url: '/pages/list/list?focus=1' })
  },

  /** 金刚区：切到分类 tab，并通过 globalData 传一级分类 id */
  goCategory(e) {
    const id = Number(e.currentTarget.dataset.id) || 0
    app.globalData.pendingCategoryId = id
    wx.switchTab({ url: '/pages/category/category' })
  },

  goZhunong() {
    wx.navigateTo({ url: '/pages/list/list?title=' + encodeURIComponent('助农专区') })
  },

  goListHot() {
    wx.navigateTo({ url: '/pages/list/list?sort=sales&title=' + encodeURIComponent('热销榜') })
  },

  goRecommend() {
    wx.navigateTo({ url: '/pages/list/list?title=' + encodeURIComponent('为你推荐') })
  },

  onBannerTap(e) {
    const title = e.currentTarget.dataset.title || ''
    wx.showToast({ title: title ? title + ' 活动敬请期待' : '活动敬请期待', icon: 'none' })
  },

  retry() {
    this.loadHome()
  }
})
