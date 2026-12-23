// pages/mine/mine.js —— 我的：登录、订单四宫格、功能列表、退出登录
const app = getApp()
const { get, post, resolveUrl } = require('../../utils/request')

const EMPTY_STATS = { unpaid: 0, paid: 0, shipped: 0, finished: 0 }

Page({
  data: {
    statusBarHeight: 20,
    logged: false,
    user: null,
    avatarUrl: '',
    avatarText: '农',
    stats: EMPTY_STATS,
    loadingProfile: false
  },

  onLoad() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    this.setData({ statusBarHeight: (info && info.statusBarHeight) || 20 })
  },

  onShow() {
    this.syncLoginState()
  },

  /** 同步本地登录态到页面 */
  syncLoginState() {
    const logged = !!app.globalData.token
    const user = app.globalData.user || null
    this.setData({
      logged: logged,
      user: user,
      avatarUrl: user && user.avatar ? resolveUrl(user.avatar) : '',
      avatarText: user && user.nickname ? String(user.nickname).slice(0, 1) : '农',
      stats: logged ? this.data.stats : EMPTY_STATS
    })
    if (logged) this.loadProfile()
  },

  /** 拉取个人资料与订单统计 */
  loadProfile() {
    this.setData({ loadingProfile: true })
    get('/user/profile', {}, { silent: true })
      .then((data) => {
        const user = data.user || app.globalData.user || null
        app.globalData.user = user
        wx.setStorageSync('user', user)
        this.setData({
          user: user,
          avatarUrl: user && user.avatar ? resolveUrl(user.avatar) : '',
          avatarText: user && user.nickname ? String(user.nickname).slice(0, 1) : '农',
          stats: Object.assign({}, EMPTY_STATS, data.stats || {}),
          loadingProfile: false
        })
      })
      .catch(() => {
        this.setData({ loadingProfile: false })
      })
  },

  /** 演示登录：弹窗输入昵称，调用 /auth/login */
  login() {
    if (this.data.logged) {
      wx.showToast({ title: '你已登录', icon: 'none' })
      return
    }
    wx.showModal({
      title: '演示登录',
      editable: true,
      placeholderText: '请输入昵称，如：助农小赵',
      confirmText: '登录',
      success: (res) => {
        if (!res.confirm) return
        const nickname = String(res.content || '').trim() || '助农用户'
        wx.showLoading({ title: '登录中', mask: true })
        post('/auth/login', { nickname: nickname }, { silent: true })
          .then((data) => {
            app.setLogin(data.token, data.user)
            this.setData({
              logged: true,
              user: data.user,
              avatarUrl: data.user && data.user.avatar ? resolveUrl(data.user.avatar) : '',
              avatarText: data.user && data.user.nickname ? String(data.user.nickname).slice(0, 1) : '农'
            })
            wx.showToast({ title: '登录成功', icon: 'success' })
            this.loadProfile()
            app.refreshCartBadge()
          })
          .catch((err) => {
            wx.showToast({ title: (err && err.message) || '登录失败，请重试', icon: 'none' })
          })
          .then(() => wx.hideLoading())
      }
    })
  },

  /** 需要登录的操作统一拦截 */
  requireLogin() {
    if (app.globalData.token) return true
    wx.showToast({ title: '请先登录后再操作', icon: 'none' })
    this.login()
    return false
  },

  /** 订单入口（四宫格 / 全部订单） */
  goOrders(e) {
    if (!this.requireLogin()) return
    const status = e.currentTarget.dataset.status || 'all'
    wx.navigateTo({ url: '/pages/orders/orders?status=' + status })
  },

  /** 功能列表 */
  goMenu(e) {
    const key = e.currentTarget.dataset.key
    if (key === 'address') {
      if (!this.requireLogin()) return
      wx.navigateTo({ url: '/pages/address/address' })
      return
    }
    if (key === 'trace') {
      if (!this.requireLogin()) return
      wx.showModal({
        title: '我的溯源',
        editable: true,
        placeholderText: '请输入溯源码，如 ZNBFFQF89K',
        confirmText: '查询',
        success: (res) => {
          if (!res.confirm) return
          const code = String(res.content || '').trim()
          if (!code) {
            wx.showToast({ title: '溯源码不能为空', icon: 'none' })
            return
          }
          wx.navigateTo({ url: '/pages/trace/trace?code=' + encodeURIComponent(code) })
        }
      })
      return
    }
    if (key === 'service') {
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
      return
    }
    wx.showModal({
      title: '关于助农优选',
      content: '助农优选 v1.0.0\n产地直发 · 助农增收 · 全程溯源\n课程实践作品 · 助农优选项目组',
      showCancel: false,
      confirmText: '知道了'
    })
  },

  /** 退出登录 */
  logout() {
    wx.showModal({
      title: '退出登录',
      content: '退出后需要重新登录才能查看购物车与订单',
      confirmColor: '#ea580c',
      success: (res) => {
        if (!res.confirm) return
        app.logout()
        this.setData({
          logged: false,
          user: null,
          avatarUrl: '',
          avatarText: '农',
          stats: EMPTY_STATS
        })
        wx.showToast({ title: '已退出登录', icon: 'none' })
      }
    })
  }
})