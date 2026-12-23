// pages/category/category.js —— 分类页：左侧一级分类，右侧二级分类 + 商品列表
const app = getApp()
const { get } = require('../../utils/request')

Page({
  data: {
    loading: true,
    error: '',
    categories: [],
    activeId: 0,
    activeName: '',
    children: [],
    childId: 0,
    goods: [],
    goodsLoading: false,
    goodsError: '',
    page: 1,
    hasMore: true,
    total: 0
  },

  onLoad() {
    this.loadCategories()
  },

  onShow() {
    // 首页金刚区通过 globalData 传进来的一级分类 id
    const pending = Number(app.globalData.pendingCategoryId) || 0
    if (!pending) return
    // 首次进入时分类还没加载完，交给 loadCategories 消费，避免 id 被提前清掉
    if (!this.data.categories.length) return
    app.globalData.pendingCategoryId = 0
    if (pending !== this.data.activeId) this.selectById(pending)
  },

  /** 加载分类树 */
  loadCategories() {
    this.setData({ loading: true, error: '' })
    get('/categories', {}, { silent: true })
      .then((data) => {
        // 统一把分类 id 转成数字，保证与 dataset / globalData 的比较可靠
        const list = (data.list || []).map((cat) =>
          Object.assign({}, cat, {
            id: Number(cat.id),
            children: (cat.children || []).map((child) =>
              Object.assign({}, child, { id: Number(child.id) })
            )
          })
        )
        this.setData({ categories: list, loading: false })
        if (!list.length) return
        const pending = Number(app.globalData.pendingCategoryId) || 0
        app.globalData.pendingCategoryId = 0
        let active = list[0]
        const hit = list.filter((cat) => cat.id === pending)[0]
        if (hit) active = hit
        this.applyCategory(active)
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '分类加载失败' })
      })
  },

  /** 切换到某个一级分类：重置二级选择并加载商品 */
  applyCategory(cat) {
    if (!cat) return
    this.setData({
      activeId: cat.id,
      activeName: cat.name,
      children: cat.children || [],
      childId: 0,
      goods: [],
      page: 1,
      hasMore: true,
      goodsError: ''
    })
    this.loadGoods(true)
  },

  selectById(id) {
    const cat = this.data.categories.filter((item) => item.id === id)[0]
    if (!cat) return
    this.applyCategory(cat)
  },

  onCategoryTap(e) {
    const id = Number(e.currentTarget.dataset.id) || 0
    if (!id || id === this.data.activeId) return
    this.selectById(id)
  },

  /** 点击二级分类（0 表示全部） */
  onChildTap(e) {
    const id = Number(e.currentTarget.dataset.id) || 0
    if (id === this.data.childId) return
    this.setData({ childId: id, goods: [], page: 1, hasMore: true, goodsError: '' })
    this.loadGoods(true)
  },

  onGoodsTap(e) {
    const item = (e && e.detail && e.detail.item) || null
    if (!item || !item.id) return
    wx.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
  },

  /** 加载右侧商品列表（reset=true 时从第 1 页重新加载） */
  loadGoods(reset) {
    const categoryId = this.data.childId || this.data.activeId
    if (!categoryId) return
    const page = reset ? 1 : this.data.page + 1
    this.setData({ goodsLoading: true, goodsError: '' })
    get('/goods', { categoryId: categoryId, page: page, pageSize: 8 }, { silent: true })
      .then((data) => {
        const list = data.list || []
        const goods = reset ? list : this.data.goods.concat(list)
        this.setData({
          goods: goods,
          page: page,
          hasMore: !!data.hasMore,
          total: data.total || goods.length,
          goodsLoading: false
        })
      })
      .catch((err) => {
        this.setData({ goodsLoading: false, goodsError: (err && err.message) || '商品加载失败' })
      })
  },

  reloadGoods() {
    this.loadGoods(true)
  },

  onReachBottomInner() {
    if (!this.data.hasMore || this.data.goodsLoading) return
    this.loadGoods(false)
  }
})
