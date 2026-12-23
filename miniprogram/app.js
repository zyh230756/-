// app.js —— 应用入口：登录态、全局数据、购物车 tabBar 角标
const { get } = require('./utils/request')

App({
  globalData: {
    token: '',
    user: null,
    cartCount: 0,
    // 首页（或其他页）跳「分类」tab 时携带的一级分类 id，分类页 onShow 消费后清零
    pendingCategoryId: 0
  },

  onLaunch() {
    this.globalData.token = wx.getStorageSync('token') || ''
    this.globalData.user = wx.getStorageSync('user') || null
    if (this.globalData.token) this.refreshCartBadge()
  },

  /** 是否已登录 */
  isLogin() {
    return !!this.globalData.token
  },

  /**
   * 登录校验：未登录时 toast 提示并跳转「我的」页完成登录
   * @returns {boolean} 是否已登录
   */
  checkLogin() {
    if (this.globalData.token) return true
    wx.showToast({ title: '请先登录后再操作', icon: 'none' })
    setTimeout(() => {
      wx.switchTab({ url: '/pages/mine/mine' })
    }, 700)
    return false
  },

  /** 保存登录态（token + 用户信息） */
  setLogin(token, user) {
    this.globalData.token = token || ''
    this.globalData.user = user || null
    wx.setStorageSync('token', this.globalData.token)
    wx.setStorageSync('user', this.globalData.user)
  },

  /** 退出登录，清空本地登录态与角标 */
  logout() {
    this.globalData.token = ''
    this.globalData.user = null
    this.globalData.cartCount = 0
    wx.removeStorageSync('token')
    wx.removeStorageSync('user')
    this.setCartBadge(0)
  },

  /** 设置购物车 tabBar 角标（index 2 = 购物车） */
  setCartBadge(count) {
    const total = Number(count) || 0
    this.globalData.cartCount = total
    if (total > 0) {
      wx.setTabBarBadge({
        index: 2,
        text: total > 99 ? '99+' : String(total),
        fail() {}
      })
    } else {
      wx.removeTabBarBadge({ index: 2, fail() {} })
    }
  },

  /** 拉取购物车数量并刷新角标 */
  refreshCartBadge() {
    if (!this.globalData.token) {
      this.setCartBadge(0)
      return Promise.resolve(0)
    }
    return get('/cart', {}, { silent: true })
      .then((data) => {
        const total = (data && (data.totalQty || data.checkedCount)) || 0
        this.setCartBadge(total)
        return total
      })
      .catch(() => 0)
  }
})