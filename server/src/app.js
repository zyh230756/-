/**
 * 助农优选 · 农产品商城小程序服务端入口
 * 技术栈：Node.js 18+ / Express 4 / node:sqlite
 * 端口：3001（避免与其它实训项目冲突）
 */
const path = require('path')
const express = require('express')
const cors = require('cors')

const { authMiddleware } = require('./auth')

const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

const PROJECT_ROOT = path.join(__dirname, '..', '..')
app.use('/static', express.static(path.join(__dirname, '..', 'public', 'static'), { maxAge: '1h' }))
app.use('/mp', express.static(path.join(PROJECT_ROOT, 'miniprogram')))
app.use('/preview', express.static(path.join(PROJECT_ROOT, 'tools', 'preview')))

app.use('/api', authMiddleware)
app.use('/api', require('./routes/catalog'))
app.use('/api', require('./routes/shop'))

app.get('/api/health', (req, res) => res.json({ code: 0, msg: 'ok', data: { time: new Date().toISOString() } }))
app.use((req, res) => res.status(404).json({ code: 404, msg: '接口不存在', data: null }))
app.use((err, req, res, next) => {
  console.error('[error]', err)
  res.status(500).json({ code: 500, msg: '服务器内部错误', data: null })
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => {
  console.log(`助农优选服务已启动：http://127.0.0.1:${PORT}`)
  console.log(`小程序预览：http://127.0.0.1:${PORT}/preview/render.html?page=pages/index/index`)
})

module.exports = app