// pages/list/list.js —— 商品列表：搜索、排序、分页加载
const { get } = require('../../utils/request')
const { debounce } = require('../../utils/util')

Page({
  data: {
    keyword: '',
    inputValue: '',
    searchFocus: false,
    title: '全部商品',
    categoryId: 0,
    sort: '', // '' 综合 | 'sales' 销量 | 'price_asc' 价格升序 | 'price_desc' 价格降序
    list: [],
    page: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
    loading: true,
    loadingMore: false,
    error: ''
  },

  onLoad(options) {
    const opts = options || {}
    const keyword = opts.keyword ? decodeURIComponent(opts.keyword) : ''
    let title = opts.title ? decodeURIComponent(opts.title) : ''
    if (!title) title = keyword ? '搜索：' + keyword : '全部商品'
    const sort = opts.sort === 'sales' || opts.sort === 'price_asc' || opts.sort === 'price_desc' ? opts.sort : ''
    this.setData({
      keyword: keyword,
      inputValue: keyword,
      categoryId: Number(opts.categoryId) || 0,
      sort: sort,
      title: title,
      searchFocus: opts.focus === '1'
    })
    wx.setNavigationBarTitle({ title: title })

    // 输入框防抖，避免每敲一个字都请求
    this.searchLater = debounce((value) => {
      this.setData({ keyword: value })
      this.loadGoods(true)
    }, 400)

    this.loadGoods(true)
  },

  onPullDownRefresh() {
    this.loadGoods(true, () => wx.stopPullDownRefresh())
  },

  onReachBottom() {
    this.loadMore()
  },

  onInput(e) {
    const value = e.detail.value
    this.setData({ inputValue: value })
    if (this.searchLater) this.searchLater(value)
  },

  onSearchConfirm() {
    this.setData({ keyword: this.data.inputValue })
    this.loadGoods(true)
  },

  clearKeyword() {
    this.setData({ inputValue: '', keyword: '' })
    this.loadGoods(true)
  },

  /** 排序切换：综合 / 销量 / 价格（升降序切换） */
  onSortTap(e) {
    const key = e.currentTarget.dataset.key
    let sort = ''
    if (key === 'sales') sort = 'sales'
    if (key === 'price') sort = this.data.sort === 'price_asc' ? 'price_desc' : 'price_asc'
    if (sort === this.data.sort) return
    this.setData({ sort: sort })
    this.loadGoods(true)
  },

  /** 加载商品；reset=true 时重置为第 1 页 */
  loadGoods(reset, done) {
    const page = reset ? 1 : this.data.page + 1
    this.setData({ loading: !!reset, loadingMore: !reset, error: '' })
    const params = { page: page, pageSize: this.data.pageSize }
    if (this.data.keyword) params.keyword = this.data.keyword
    if (this.data.categoryId) params.categoryId = this.data.categoryId
    if (this.data.sort) params.sort = this.data.sort

    get('/goods', params, { silent: true })
      .then((data) => {
        const list = data.list || []
        this.setData({
          list: reset ? list : this.data.list.concat(list),
          page: page,
          total: data.total || list.length,
          hasMore: !!data.hasMore,
          loading: false,
          loadingMore: false
        })
      })
      .catch((err) => {
        this.setData({
          loading: false,
          loadingMore: false,
          error: (err && err.message) || '商品加载失败'
        })
      })
      .then(() => {
        if (typeof done === 'function') done()
      })
  },

  loadMore() {
    if (!this.data.hasMore || this.data.loading || this.data.loadingMore) return
    this.loadGoods(false)
  },

  onGoodsTap(e) {
    const item = (e && e.detail && e.detail.item) || null
    if (!item || !item.id) return
    wx.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
  },

  retry() {
    this.loadGoods(true)
  }
})