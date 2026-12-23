/**
 * utils/request.js —— wx.request 封装
 * 1) 统一拼接 baseURL（默认 http://127.0.0.1:3001/api）
 * 2) 自动注入 Authorization: Bearer <token>
 * 3) 统一处理业务码：code === 0 取 data 返回；否则 toast msg 并 reject
 * 4) 401 清理登录态并跳转「我的」页
 * 5) resolveUrl 把后端返回的相对图片路径补全为完整地址
 */
const BASE_URL = 'http://127.0.0.1:3001'
const API_BASE_URL = BASE_URL + '/api'
const TOKEN_KEY = 'token'
const USER_KEY = 'user'

// 防止并发 401 触发多次跳转
let redirecting = false

/** 读取本地 / 全局登录态中的 token */
function getToken() {
  try {
    const app = getApp()
    if (app && app.globalData && app.globalData.token) return app.globalData.token
  } catch (e) {
    // getApp() 在 app 未初始化时会抛错，忽略即可
  }
  return wx.getStorageSync(TOKEN_KEY) || ''
}

/** 登录失效：清空登录态并跳转「我的」 */
function handleUnauthorized() {
  try {
    wx.removeStorageSync(TOKEN_KEY)
    wx.removeStorageSync(USER_KEY)
  } catch (e) {}
  try {
    const app = getApp()
    if (app && app.globalData) {
      app.globalData.token = ''
      app.globalData.user = null
      app.globalData.cartCount = 0
    }
  } catch (e) {}
  if (redirecting) return
  redirecting = true
  wx.showToast({ title: '登录已过期，请重新登录', icon: 'none' })
  setTimeout(() => {
    redirecting = false
    wx.switchTab({ url: '/pages/mine/mine' })
  }, 800)
}

/**
 * 补全图片等静态资源地址
 * @param {string} path 形如 /static/goods/goods-1.jpg
 * @returns {string} 完整地址；已是 http(s)/data 时原样返回
 */
function resolveUrl(path) {
  if (!path) return ''
  const url = String(path)
  if (/^(https?:)?\/\//i.test(url) || url.indexOf('data:') === 0) return url
  if (url.charAt(0) !== '/') return BASE_URL + '/' + url
  return BASE_URL + url
}

/**
 * 发起请求
 * @param {object} options { url, method, data, header, loading, loadingText, silent }
 * @returns {Promise<any>} resolve 业务 data
 */
function request(options) {
  const opts = options || {}
  return new Promise((resolve, reject) => {
    const token = getToken()
    const header = Object.assign({ 'Content-Type': 'application/json' }, opts.header || {})
    if (token) header.Authorization = 'Bearer ' + token
    if (opts.loading) wx.showLoading({ title: opts.loadingText || '加载中', mask: true })

    wx.request({
      url: API_BASE_URL + opts.url,
      method: (opts.method || 'GET').toUpperCase(),
      data: opts.data || {},
      header,
      timeout: 15000,
      success(res) {
        const body = res.data || {}
        if (res.statusCode === 401 || body.code === 401) {
          handleUnauthorized()
          reject(new Error(body.msg || '登录已过期'))
          return
        }
        if (body.code === 0) {
          resolve(body.data)
          return
        }
        const msg = body.msg || ('请求失败（' + res.statusCode + '）')
        if (!opts.silent) wx.showToast({ title: msg, icon: 'none' })
        reject(new Error(msg))
      },
      fail(err) {
        const msg = '网络异常，请检查后端服务是否启动'
        if (!opts.silent) wx.showToast({ title: msg, icon: 'none' })
        reject(new Error((err && err.errMsg) || msg))
      },
      complete() {
        if (opts.loading) wx.hideLoading()
      }
    })
  })
}

/** GET 请求 */
function get(url, data, options) {
  return request(Object.assign({ url, method: 'GET', data }, options || {}))
}

/** POST 请求 */
function post(url, data, options) {
  return request(Object.assign({ url, method: 'POST', data }, options || {}))
}

/** DELETE 请求 */
function del(url, data, options) {
  return request(Object.assign({ url, method: 'DELETE', data }, options || {}))
}

module.exports = {
  request,
  get,
  post,
  del,
  resolveUrl,
  getToken
}