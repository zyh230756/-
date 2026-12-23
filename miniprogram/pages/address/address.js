// pages/address/address.js —— 收货地址：列表、新增、删除、选择模式
const app = getApp()
const { get, post, del } = require('../../utils/request')
const { isPhone } = require('../../utils/util')

const EMPTY_FORM = { name: '', phone: '', region: '', detail: '', isDefault: false }

Page({
  data: {
    needLogin: false,
    loading: true,
    error: '',
    list: [],
    selectMode: false,
    showForm: false,
    form: Object.assign({}, EMPTY_FORM),
    regionArray: [],
    submitting: false
  },

  onLoad(options) {
    this.setData({ selectMode: !!(options && options.mode === 'select') })
  },

  onShow() {
    if (!app.globalData.token) {
      this.setData({ needLogin: true, loading: false, list: [] })
      return
    }
    this.setData({ needLogin: false })
    this.loadAddresses()
  },

  onPullDownRefresh() {
    if (!app.globalData.token) {
      wx.stopPullDownRefresh()
      return
    }
    this.loadAddresses().then(() => wx.stopPullDownRefresh())
  },

  /** 加载地址列表 */
  loadAddresses() {
    this.setData({ loading: true, error: '' })
    return get('/address', {}, { silent: true })
      .then((data) => {
        this.setData({ list: data.list || [], loading: false })
      })
      .catch((err) => {
        this.setData({ loading: false, error: (err && err.message) || '地址加载失败' })
      })
  },

  /** 展开 / 收起新增表单 */
  toggleForm() {
    this.setData({
      showForm: !this.data.showForm,
      form: Object.assign({}, EMPTY_FORM),
      regionArray: []
    })
  },

  // 阻止弹层内部点击冒泡关闭
  noop() {},

  onFormInput(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    const form = Object.assign({}, this.data.form)
    form[field] = value
    this.setData({ form: form })
  },

  onRegionChange(e) {
    const regionArray = e.detail.value || []
    const form = Object.assign({}, this.data.form)
    form.region = regionArray.join(' ')
    this.setData({ form: form, regionArray: regionArray })
  },

  onDefaultChange(e) {
    const form = Object.assign({}, this.data.form)
    form.isDefault = !!e.detail.value
    this.setData({ form: form })
  },

  /** 保存地址 */
  submit() {
    if (this.data.submitting) return
    const form = this.data.form
    const name = String(form.name || '').trim()
    const phone = String(form.phone || '').trim()
    const region = String(form.region || '').trim()
    const detail = String(form.detail || '').trim()

    if (name.length < 2) {
      wx.showToast({ title: '请填写收货人姓名', icon: 'none' })
      return
    }
    if (!isPhone(phone)) {
      wx.showToast({ title: '请填写正确的手机号', icon: 'none' })
      return
    }
    if (!region) {
      wx.showToast({ title: '请选择所在地区', icon: 'none' })
      return
    }
    if (detail.length < 5) {
      wx.showToast({ title: '详细地址不少于 5 个字', icon: 'none' })
      return
    }

    this.setData({ submitting: true })
    post('/address', {
      name: name,
      phone: phone,
      region: region,
      detail: detail,
      isDefault: !!form.isDefault
    })
      .then(() => {
        wx.showToast({ title: '地址已保存', icon: 'success' })
        this.setData({ showForm: false, form: Object.assign({}, EMPTY_FORM), regionArray: [] })
        this.loadAddresses()
      })
      .catch(() => {})
      .then(() => {
        this.setData({ submitting: false })
      })
  },

  /** 删除地址 */
  deleteAddress(e) {
    const id = e.currentTarget.dataset.id
    if (!id) return
    wx.showModal({
      title: '删除地址',
      content: '确定要删除这条收货地址吗？',
      confirmColor: '#ea580c',
      success: (res) => {
        if (!res.confirm) return
        del('/address/' + id)
          .then(() => {
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadAddresses()
          })
          .catch(() => {})
      }
    })
  },

  /** 选择模式：点击地址回填并返回上一页 */
  selectAddress(e) {
    if (!this.data.selectMode) return
    const id = Number(e.currentTarget.dataset.id)
    const address = this.data.list.filter((item) => item.id === id)[0]
    if (!address) return
    wx.setStorageSync('selectedAddress', address)
    wx.navigateBack()
  },

  goLogin() {
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  retry() {
    this.loadAddresses()
  }
})