/**
 * 数据访问层：使用 Node.js 内置 node:sqlite，零依赖。
 * 表结构、字段命名与《助农产品销售系统》后台（MySQL: zhunong）保持一致。
 */
const fs = require('fs')
const path = require('path')
const { DatabaseSync } = require('node:sqlite')

const DATA_DIR = path.join(__dirname, '..', 'data')
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

const db = new DatabaseSync(path.join(DATA_DIR, 'zhunong.db'))
db.exec('PRAGMA journal_mode = WAL')

db.exec(`
CREATE TABLE IF NOT EXISTS user (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  openid     TEXT UNIQUE,
  nickname   TEXT,
  avatar     TEXT,
  phone      TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS category (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  name      TEXT NOT NULL,
  parent_id INTEGER DEFAULT 0,
  sort      INTEGER DEFAULT 0,
  icon      TEXT
);

CREATE TABLE IF NOT EXISTS goods (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id  INTEGER,
  name         TEXT NOT NULL,
  subtitle     TEXT,
  cover        TEXT,
  images       TEXT,
  origin       TEXT,
  is_zhunong   INTEGER DEFAULT 0,
  min_price    REAL DEFAULT 0,
  max_price    REAL DEFAULT 0,
  sales        INTEGER DEFAULT 0,
  rating       REAL DEFAULT 5,
  review_count INTEGER DEFAULT 0,
  shop_name    TEXT,
  detail       TEXT,
  trace_code   TEXT,
  created_at   TEXT
);

CREATE TABLE IF NOT EXISTS goods_sku (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  goods_id  INTEGER NOT NULL,
  spec_name TEXT,
  price     REAL NOT NULL,
  stock     INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS goods_review (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  goods_id   INTEGER NOT NULL,
  user_name  TEXT,
  avatar     TEXT,
  rating     INTEGER DEFAULT 5,
  content    TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS cart_item (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL,
  goods_id   INTEGER NOT NULL,
  sku_id     INTEGER NOT NULL,
  qty        INTEGER DEFAULT 1,
  checked    INTEGER DEFAULT 1,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS address (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL,
  name       TEXT,
  phone      TEXT,
  region     TEXT,
  detail     TEXT,
  is_default INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no     TEXT UNIQUE,
  user_id      INTEGER NOT NULL,
  address_id   INTEGER,
  goods_amount REAL,
  freight      REAL,
  total_amount REAL,
  status       TEXT DEFAULT 'unpaid',
  remark       TEXT,
  created_at   TEXT,
  pay_time     TEXT
);

CREATE TABLE IF NOT EXISTS order_item (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id  INTEGER NOT NULL,
  goods_id  INTEGER,
  sku_id    INTEGER,
  name      TEXT,
  spec_name TEXT,
  cover     TEXT,
  price     REAL,
  qty       INTEGER
);

CREATE TABLE IF NOT EXISTS trace (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  trace_code      TEXT UNIQUE,
  batch_no        TEXT,
  goods_id        INTEGER,
  goods_name      TEXT,
  shop_name       TEXT,
  origin          TEXT,
  farmer          TEXT,
  production_date TEXT,
  shelf_life      TEXT
);

CREATE TABLE IF NOT EXISTS trace_record (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  trace_id INTEGER NOT NULL,
  time     TEXT,
  node     TEXT,
  desc     TEXT
);

CREATE INDEX IF NOT EXISTS idx_goods_category ON goods (id);
CREATE INDEX IF NOT EXISTS idx_sku_goods ON goods_sku (goods_id);
CREATE INDEX IF NOT EXISTS idx_cart_user ON cart_item (user_id);
CREATE INDEX IF NOT EXISTS idx_order_user ON orders (user_id, status);
`)

const all = (sql, ...args) => db.prepare(sql).all(...args)
const get = (sql, ...args) => db.prepare(sql).get(...args)
const run = (sql, ...args) => db.prepare(sql).run(...args)

module.exports = { db, all, get, run }