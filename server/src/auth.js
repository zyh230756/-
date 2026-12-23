/** 令牌签发与校验（HMAC-SHA256，无状态） */
const crypto = require('crypto')
const { get } = require('./db')

const SECRET = process.env.ZN_SECRET || 'zhunong-mall-secret-2026'
const EXPIRE = 7 * 24 * 3600

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')

function createToken(user) {
  const data = b64({ uid: user.id, exp: Date.now() + EXPIRE * 1000 })
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
  return `${data}.${sig}`
}

function verify(token) {
  if (!token) return null
  const [data, sig] = String(token).split('.')
  if (!data || !sig) return null
  const expect = crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
  if (expect !== sig) return null
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString())
    return payload.exp > Date.now() ? payload : null
  } catch (e) {
    return null
  }
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  const payload = verify(token)
  if (payload) {
    const user = get('SELECT id, openid, nickname, avatar, phone FROM user WHERE id = ?', payload.uid)
    if (user) req.user = user
  }
  next()
}

function requireLogin(req, res, next) {
  if (!req.user) return res.json({ code: 401, msg: '请先登录', data: null })
  next()
}

module.exports = { createToken, verify, authMiddleware, requireLogin }