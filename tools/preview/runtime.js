/**
 * 轻量小程序渲染器（仅供开发期在浏览器中预览页面、生成文档截图使用）
 * 功能：加载真实 WXML/WXSS/JS，模拟 wx.* 与 Page/Component 生命周期，
 *      把 WXML 渲染为 DOM，并按 rpx→px（1rpx = 0.5px，视口 375）换算样式。
 */
(function (global) {
  const MP_ROOT = '/mp'
  const STORAGE_PREFIX = 'mp:'

  /* ---------------------------------------------------------------- 存储 */
  const storage = {
    get(k) {
      const v = localStorage.getItem(STORAGE_PREFIX + k)
      if (v === null) return ''
      try { return JSON.parse(v) } catch (e) { return v }
    },
    set(k, v) { localStorage.setItem(STORAGE_PREFIX + k, JSON.stringify(v)) },
    remove(k) { localStorage.removeItem(STORAGE_PREFIX + k) },
  }

  /* ---------------------------------------------------------------- wx 模拟 */
  const toastEl = () => document.getElementById('mp-toast')
  const wx = {
    request(opt) {
      const method = (opt.method || 'GET').toUpperCase()
      let url = opt.url
      const header = Object.assign({}, opt.header || {})
      const init = { method, headers: header }
      if (method === 'GET') {
        const q = new URLSearchParams()
        Object.entries(opt.data || {}).forEach(([k, v]) => v !== undefined && q.append(k, v))
        if ([...q].length) url += (url.includes('?') ? '&' : '?') + q.toString()
      } else {
        init.body = JSON.stringify(opt.data || {})
      }
      fetch(url, init)
        .then(async (r) => {
          const data = await r.json().catch(() => ({}))
          opt.success && opt.success({ data, statusCode: r.status, header: {} })
        })
        .catch((e) => opt.fail && opt.fail(e))
        .finally(() => opt.complete && opt.complete())
    },
    getStorageSync: (k) => storage.get(k),
    setStorageSync: (k, v) => storage.set(k, v),
    removeStorageSync: (k) => storage.remove(k),
    showToast(o) {
      const el = toastEl()
      if (!el) return
      el.textContent = typeof o === 'string' ? o : (o.title || '')
      el.classList.add('show')
      clearTimeout(el._t)
      el._t = setTimeout(() => el.classList.remove('show'), 1600)
    },
    hideToast() { const el = toastEl(); el && el.classList.remove('show') },
    showLoading() { const el = toastEl(); el && (el.textContent = '加载中…', el.classList.add('show')) },
    hideLoading() { const el = toastEl(); el && el.classList.remove('show') },
    showModal(o) { o && o.success && o.success({ confirm: false, cancel: true }) },
    navigateTo(o) { console.log('[navigateTo]', o.url) },
    redirectTo(o) { console.log('[redirectTo]', o.url) },
    switchTab(o) { console.log('[switchTab]', o.url) },
    navigateBack() {},
    setNavigationBarTitle(o) {
      const t = document.getElementById('mp-nav-title')
      if (t && o && o.title) t.textContent = o.title
    },
    stopPullDownRefresh() {},
    setTabBarBadge() {},
    removeTabBarBadge() {},
    setTabBarItem() {},
    showTabBar() {},
    hideTabBar() {},
    getSystemInfo(o) { o && o.success && o.success(wx.getSystemInfoSync()) },
    hideHomeButton() {},
    setNavigationBarColor() {},
    pageScrollTo() {},
    previewImage() {},
    makePhoneCall() {},
    getSystemInfoSync: () => ({ windowWidth: 375, windowHeight: 667, pixelRatio: 2, platform: 'devtools' }),
    createSelectorQuery: () => ({
      select: () => ({ boundingClientRect: () => ({ exec: (cb) => cb && cb([{ width: 375, height: 100 }]) }) }),
      selectAll: () => ({ boundingClientRect: () => ({ exec: (cb) => cb && cb([]) }) }),
      in: () => ({ select: () => ({ boundingClientRect: () => ({ exec: (cb) => cb && cb([{}]) }) }) }),
      exec: (cb) => cb && cb([]),
    }),
    setClipboardData(o) { navigator.clipboard && navigator.clipboard.writeText(o.data); o.success && o.success() },
    saveImageToPhotosAlbum(o) { o.success && o.success() },
    getFileSystemManager: () => ({ writeFile: (o) => o.success && o.success() }),
    canvasToTempFilePath(o) { o.success && o.success({ tempFilePath: '' }) },
    createCanvasContext: () => ({ draw() {}, setFontSize() {}, fillText() {}, fillRect() {} }),
  }

  /* ---------------------------------------------------------------- 模块加载 */
  const moduleCache = {}
  let appInstance = null
  let pendingPage = null
  let pendingComponent = null

  function resolvePath(from, spec) {
    if (spec.startsWith('/')) return spec
    const base = from.split('/').slice(0, -1)
    const parts = spec.split('/')
    for (const p of parts) {
      if (p === '.') continue
      if (p === '..') base.pop()
      else base.push(p)
    }
    return base.join('/')
  }

  /**
   * 按依赖顺序加载并执行模块（CommonJS 语义）：
   * 先把 require 到的依赖全部加载完，再执行当前模块，保证 require 同步可用。
   */
  async function loadModule(file) {
    if (moduleCache[file]) return moduleCache[file].exports
    const res = await fetch(MP_ROOT + file)
    if (!res.ok) throw new Error('模块不存在：' + file)
    const code = await res.text()
    const deps = [...code.matchAll(/require\(\s*['"](.+?)['"]\s*\)/g)].map((m) => m[1])
    for (const d of deps) {
      let target = resolvePath(file, d)
      if (!target.endsWith('.js')) target += '.js'
      await loadModule(target)
    }
    const module = { exports: {} }
    moduleCache[file] = module
    const fn = new Function(
      'require', 'module', 'exports', 'wx', 'Page', 'Component', 'App', 'getApp', 'console',
      code + '\n//# sourceURL=mp' + file
    )
    fn(
      (spec) => {
        let target = resolvePath(file, spec)
        if (!moduleCache[target] && !target.endsWith('.js')) target += '.js'
        if (!moduleCache[target]) throw new Error('模块未加载：' + target)
        return moduleCache[target].exports
      },
      module, module.exports, wx,
      (cfg) => { pendingPage = cfg },
      (cfg) => { pendingComponent = cfg },
      (cfg) => { appInstance = cfg; cfg.onLaunch && cfg.onLaunch.call(cfg) },
      () => appInstance,
      console
    )
    return module.exports
  }

  /* ---------------------------------------------------------------- 表达式求值 */
  const exprCache = new Map()
  function evalExpr(expr, scope) {
    let fn = exprCache.get(expr)
    if (!fn) {
      fn = new Function('__s', 'with(__s){ return (' + expr + ') }')
      exprCache.set(expr, fn)
    }
    try { return fn(scope) } catch (e) { return '' }
  }

  function interpolate(str, scope) {
    if (str == null) return ''
    if (!str.includes('{{')) return str
    return str.replace(/\{\{([\s\S]+?)\}\}/g, (_, e) => {
      const v = evalExpr(e.trim(), scope)
      return v === undefined || v === null ? '' : String(v)
    })
  }

  /* ---------------------------------------------------------------- WXML → DOM */
  const TAG_MAP = { image: 'img' }
  const LIMIT_TAGS = { 'swiper-item': true }

  function preprocessWxml(text) {
    const VOID = ['img', 'input', 'br', 'hr', 'textarea', 'canvas']
    return text
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<image\b/g, '<img')
      .replace(/<\/image>/g, '</img>')
      // 自定义组件/普通标签的自闭合写法，HTML 解析器不认，展开成成对标签
      .replace(/<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)\/>/g, (m, tag, attrs) =>
        VOID.includes(tag.toLowerCase()) ? m : `<${tag}${attrs}></${tag}>`)
  }

  function createScope(parent, extra) {
    const s = Object.create(parent || null)
    if (extra) Object.assign(s, extra)
    return s
  }

  function attrValue(el, name) {
    return el.getAttribute(name)
  }

  function renderElement(el, scope, ctx) {
    const tag = el.tagName.toLowerCase()

    // wx:if / wx:elif / wx:else 由父级统一处理，这里只处理自身 wx:if 与 wx:for
    if (el.hasAttribute('wx:for')) {
      const listExpr = attrValue(el, 'wx:for').replace(/^\{\{|\}\}$/g, '')
      const list = evalExpr(listExpr.trim(), scope) || []
      const itemName = attrValue(el, 'wx:for-item') || 'item'
      const indexName = attrValue(el, 'wx:for-index') || 'index'
      const frag = document.createDocumentFragment()
      const clone = el.cloneNode(true)
      clone.removeAttribute('wx:for')
      clone.removeAttribute('wx:for-item')
      clone.removeAttribute('wx:for-index')
      clone.removeAttribute('wx:key')
      ;(Array.isArray(list) ? list : []).forEach((item, idx) => {
        const s = createScope(scope, { [itemName]: item, [indexName]: idx })
        const node = renderElement(clone, s, ctx)
        if (node) frag.appendChild(node)
      })
      return frag
    }

    if (el.hasAttribute('wx:if')) {
      const cond = attrValue(el, 'wx:if').replace(/^\{\{|\}\}$/g, '')
      if (!evalExpr(cond.trim(), scope)) return null
    }

    // 自定义组件
    if (ctx.components[tag]) {
      return renderComponent(tag, el, scope, ctx)
    }

    // block 仅渲染子节点
    if (tag === 'block') {
      const frag = document.createDocumentFragment()
      renderChildren(el, scope, ctx, frag)
      return frag
    }

    const out = document.createElement(TAG_MAP[tag] || tag)
    // 属性
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name
      if (name.startsWith('wx:') || name.startsWith('bind') || name.startsWith('catch') ||
          name === 'hover-class' || name === 'hover-stay-time' || name === 'data-index') continue
      let val = interpolate(attr.value, scope)

      if (tag === 'img') {
        if (name === 'src') { out.setAttribute('src', val); continue }
        if (name === 'mode') {
          const m = val
          if (m === 'aspectFill') out.style.objectFit = 'cover'
          if (m === 'aspectFit') out.style.objectFit = 'contain'
          if (m === 'widthFix') out.style.height = 'auto'
          continue
        }
        if (name === 'lazy-load') continue
      }
      if (tag === 'input' && name === 'value') { out.setAttribute('value', val); out.value = val; continue }
      if (name === 'class' || name === 'style') { out.setAttribute(name, val); continue }
      if (name === 'scroll-x') { out.style.overflowX = 'auto'; continue }
      if (name === 'disabled' || name === 'checked') { if (val === 'true' || val === '') out.setAttribute(name, ''); continue }
      out.setAttribute(name, val)
    }

    // swiper：只显示第一帧
    if (tag === 'swiper') { out.style.position = 'relative'; out.style.overflow = 'hidden' }

    renderChildren(el, scope, ctx, out)
    return out
  }

  function renderChildren(el, scope, ctx, container) {
    let lastIfShown = null
    const children = Array.from(el.childNodes)
    for (const child of children) {
      if (child.nodeType === 3) {
        const text = interpolate(child.nodeValue, scope)
        if (text) container.appendChild(document.createTextNode(text))
        continue
      }
      if (child.nodeType !== 1) continue

      if (child.hasAttribute('wx:elif')) {
        if (lastIfShown) continue
        const cond = child.getAttribute('wx:elif').replace(/^\{\{|\}\}$/g, '')
        if (evalExpr(cond.trim(), scope)) { lastIfShown = true; const n = renderNode(child, scope, ctx); n && container.appendChild(n) }
        continue
      }
      if (child.hasAttribute('wx:else')) {
        if (!lastIfShown) { const n = renderNode(child, scope, ctx); n && container.appendChild(n) }
        lastIfShown = true
        continue
      }
      if (child.hasAttribute('wx:if')) {
        const cond = child.getAttribute('wx:if').replace(/^\{\{|\}\}$/g, '')
        const ok = !!evalExpr(cond.trim(), scope)
        lastIfShown = ok
        if (ok) {
          const node = child.cloneNode(true)
          node.removeAttribute('wx:if')
          // 支持 wx:if + wx:for 同时存在
          const n = renderElement(node, scope, ctx)
          n && container.appendChild(n)
        }
        continue
      }
      lastIfShown = null
      const node = renderElement(child, scope, ctx)
      node && container.appendChild(node)
    }
  }

  function renderNode(el, scope, ctx) {
    const clone = el.cloneNode(true)
    clone.removeAttribute('wx:elif')
    clone.removeAttribute('wx:else')
    return renderElement(clone, scope, ctx)
  }

  /* ---------------------------------------------------------------- 自定义组件 */
  async function loadComponent(tag, ctx) {
    if (ctx.componentCache[tag]) return ctx.componentCache[tag]
    const map = ctx.pageJson.usingComponents || {}
    let path = map[tag]
    if (!path) return null
    if (!path.startsWith('/')) path = '/' + path
    pendingComponent = null
    await loadModule(path + '.js')
    const cfg = pendingComponent || {}
    const [wxml, wxss] = await Promise.all([
      fetch(MP_ROOT + path + '.wxml').then((r) => r.text()),
      fetch(MP_ROOT + path + '.wxss').then((r) => (r.ok ? r.text() : '')),
    ])
    const comp = { cfg, wxml, wxss }
    ctx.componentCache[tag] = comp
    ctx.components[tag] = true
    if (wxss) injectStyle(wxss, 'comp-' + tag)
    return comp
  }

  function renderComponent(tag, el, scope, ctx) {
    const comp = ctx.componentCache[tag]
    if (!comp) {
      const ph = document.createElement('div')
      ph.setAttribute('data-pending', tag)
      return ph
    }
    const props = {}
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('wx:') || attr.name.startsWith('bind') || attr.name.startsWith('catch')) continue
      props[attr.name] = interpolate(attr.value, scope)
    }
    // 简单还原对象类型（属性表达式求值）
    const rawProps = {}
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('wx:') || attr.name.startsWith('bind') || attr.name.startsWith('catch')) continue
      const v = attr.value
      rawProps[attr.name] = /^\{\{[\s\S]*\}\}$/.test(v) ? evalExpr(v.slice(2, -2).trim(), scope) : v
    }

    const data = Object.assign({}, comp.cfg.data || {})
    const inst = {
      data,
      properties: rawProps,
      setData(patch) { Object.assign(data, patch) },
    }
    // 执行 observers
    const obs = comp.cfg.observers || {}
    for (const key of Object.keys(obs)) {
      if (key in rawProps || key in data) {
        try { obs[key].call(inst, rawProps[key] !== undefined ? rawProps[key] : data[key]) } catch (e) {}
      }
    }

    const compScope = createScope(null, Object.assign({}, rawProps, data))
    const html = preprocessWxml(comp.wxml)
    const doc = new DOMParser().parseFromString('<div id="root">' + html + '</div>', 'text/html')
    const root = doc.getElementById('root')
    const frag = document.createDocumentFragment()
    for (const child of Array.from(root.childNodes)) {
      if (child.nodeType === 1) {
        const n = renderElement(child, compScope, ctx)
        n && frag.appendChild(n)
      }
    }
    const wrapper = document.createElement('div')
    wrapper.className = 'mp-comp mp-comp-' + tag
    wrapper.appendChild(frag)
    return wrapper
  }

  /* ---------------------------------------------------------------- 样式 */
  function rpx2px(css) {
    return css
      .replace(/(-?\d*\.?\d+)rpx/g, (_, n) => (parseFloat(n) / 2) + 'px')
      .replace(/(^|\})\s*page\s*\{/g, '$1 .wx-page{')
  }

  function injectStyle(css, id) {
    const old = document.getElementById('style-' + id)
    if (old) old.remove()
    const el = document.createElement('style')
    el.id = 'style-' + id
    el.textContent = rpx2px(css).replace(/\bimage\b(?=\s*[{,])/g, 'img')
    document.head.appendChild(el)
  }

  /* ---------------------------------------------------------------- 渲染主流程 */
  const BASE_CSS = `
    .wx-page { position: relative; min-height: 100%; }
    view, scroll-view, swiper, swiper-item, block { display: block; }
    text { display: inline; }
    img { display: block; max-width: 100%; }
    swiper { position: relative; overflow: hidden; }
    swiper-item { position: relative; width: 100%; height: 100%; }
    swiper-item:not(:first-child) { display: none; }
    scroll-view[scroll-x] { overflow-x: auto; overflow-y: hidden; white-space: nowrap; }
    input { border: 0; outline: none; font: inherit; color: inherit; background: transparent; }
    button { display: block; border-radius: 0; }
  `

  async function renderPage(pagePath, query, options) {
    const ctx = {
      components: {},
      componentCache: {},
      pageJson: {},
      page: null,
    }

    // 1) 页面配置
    let pageJson = {}
    try {
      pageJson = await fetch(MP_ROOT + '/' + pagePath + '.json').then((r) => r.json())
    } catch (e) {}
    ctx.pageJson = pageJson
    for (const tag of Object.keys(pageJson.usingComponents || {})) {
      await loadComponent(tag, ctx)
    }

    // 1.5) 应用入口（提供 getApp()/globalData）
    if (!appInstance) await loadModule('/app.js')

    // 2) 样式
    const [appWxss, pageWxss] = await Promise.all([
      fetch(MP_ROOT + '/app.wxss').then((r) => r.text()),
      fetch(MP_ROOT + '/' + pagePath + '.wxss').then((r) => r.text()),
    ])
    injectStyle(BASE_CSS, 'base')
    injectStyle(appWxss, 'app')
    injectStyle(pageWxss, 'page')

    // 3) 页面 JS
    pendingPage = null
    await loadModule('/' + pagePath + '.js')
    const cfg = pendingPage || {}

    // 导航栏默认标题（页面可调用 wx.setNavigationBarTitle 覆盖）
    const navTitleEl = document.getElementById('mp-nav-title')
    if (navTitleEl && pageJson.navigationBarTitleText) navTitleEl.textContent = pageJson.navigationBarTitleText

    // 4) 页面实例
    const inst = { data: JSON.parse(JSON.stringify(cfg.data || {})) }
    for (const key of Object.keys(cfg)) {
      if (typeof cfg[key] === 'function') inst[key] = cfg[key].bind(inst)
    }
    let scheduled = false
    inst.setData = function (patch, cb) {
      Object.assign(inst.data, patch)
      if (cb) cb()
      if (!scheduled) {
        scheduled = true
        requestAnimationFrame(() => { scheduled = false; draw() })
      }
    }
    ctx.page = inst

    // 渲染函数
    const host = document.getElementById('mp-page')
    async function draw() {
      const wxml = await (draw.wxml || (draw.wxml = fetch(MP_ROOT + '/' + pagePath + '.wxml').then((r) => r.text())))
      const html = preprocessWxml(wxml)
      const doc = new DOMParser().parseFromString('<div id="root">' + html + '</div>', 'text/html')
      const root = doc.getElementById('root')
      const scope = createScope(null, inst.data)
      const frag = document.createDocumentFragment()
      for (const child of Array.from(root.childNodes)) {
        if (child.nodeType === 1) {
          const n = renderElement(child, scope, ctx)
          n && frag.appendChild(n)
        }
      }
      host.innerHTML = ''
      const wrap = document.createElement('div')
      wrap.className = 'wx-page'
      wrap.appendChild(frag)
      host.appendChild(wrap)
    }

    // 5) 生命周期
    if (inst.onLoad) await inst.onLoad(query || {})
    if (inst.onShow) await inst.onShow()
    await draw()
    // 数据异步返回后再绘一次
    await new Promise((r) => setTimeout(r, 300))
    await draw()

    // 6) 可选的场景操作（用于截图时构造指定状态）
    if (options && options.after) await options.after(inst, draw)


    // 7) 等待图片加载完成
    const imgs = Array.from(document.images)
    await Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((r) => (i.onload = i.onerror = r)))))
    await new Promise((r) => setTimeout(r, 200))
    global.__ready = true
    return inst
  }

  global.MPPreview = { renderPage, wx }
})(window)
