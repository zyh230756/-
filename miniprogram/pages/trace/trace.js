// pages/trace/trace.js —— 溯源详情：批次、农户、产地、生产日期、保质期、溯源记录
const { get } = require('../../utils/request')
const { formatTime } = require('../../utils/util')

Page({
  data: {
    code: '',
    loading: true,
    error: '',
    trace: {},
    records: []
  },

  onLoad(options) {
    const code = options && options.code ? decodeURIComponent(options.code) : ''
    this.setData({ code: code })
    this.loadTrace()
  },

  onPullDownRefresh() {
    this.loadTrace().then(() => wx.stopPullDownRefresh())
  },

  /** 加载溯源信息 */
  loadTrace() {
    const code = this.data.code
    if (!code) {
      this.setData({ loading: false, error: '缺少溯源码' })
      return Promise.resolve()
    }
    this.setData({ loading: true, error: '' })
    return get('/trace/' + encodeURIComponent(code), {}, { silent: true })
      .then((data) => {
        const trace = data.trace || {}
        const rawRecords = trace.records || []
        const records = rawRecords.map((record, index) =>
          Object.assign({}, record, {
            _key: index,
            timeText: formatTime(record.time),
            isLast: index === rawRecords.length - 1
          })
        )
        this.setData({ trace: trace, records: records, loading: false })
        wx.setNavigationBarTitle({ title: trace.goodsName || '产品溯源' })
      })
      .catch((err) => {
        const msg = (err && err.message) || ''
        this.setData({
          loading: false,
          error: msg && msg.indexOf('404') === -1 ? msg : '未找到该溯源码对应的溯源信息'
        })
      })
  },

  copyCode() {
    const code = this.data.trace.traceCode || this.data.code
    if (!code) return
    wx.setClipboardData({
      data: String(code),
      success: () => wx.showToast({ title: '溯源码已复制', icon: 'none' })
    })
  },

  goHome() {
    wx.switchTab({ url: '/pages/index/index' })
  },

  retry() {
    this.loadTrace()
  }
})
