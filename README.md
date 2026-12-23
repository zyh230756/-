# 助农优选 · 农产品电子商城小程序

> 微信小程序（原生 WXML/WXSS/JS）+ Node.js 服务端 —— 课程实践作品

一个覆盖 **浏览 → 加购 → 下单 → 支付 → 订单跟踪 → 产地溯源** 全链路的农产品电子商城小程序。
商品目录、规格、评价与溯源批次取自配套的《助农产品销售系统》后台数据库，小程序端与其共用同一套业务数据。

| 首页 | 商品详情 | 购物车 | 订单列表 |
|:---:|:---:|:---:|:---:|
| ![首页](docs/screenshots/index.png) | ![详情](docs/screenshots/detail.png) | ![购物车](docs/screenshots/cart.png) | ![订单](docs/screenshots/orders.png) |

## 功能一览

- **商品浏览**：首页轮播 / 分类金刚区 / 助农专区 / 热销榜 / 推荐瀑布流（触底分页、下拉刷新）、两级分类导航、关键词搜索、销量与价格排序
- **商品详情**：图集、现价/原价、销量评分、助农与产地标签、SKU 规格联动价格与库存、参数表、买家评价、溯源卡片
- **购物交易**：加入购物车、购物车全选/单选/数量步进/删除、金额实时合计（满 39 元免运费，否则 6 元）、确认订单、模拟支付
- **订单管理**：五状态筛选（全部/待付款/待发货/待收货/已完成）、订单详情、订单号复制、状态时间轴、再次购买
- **个人中心**：演示登录、订单四宫格角标、收货地址增删与选择、产地溯源查询
- **产地溯源**：溯源批次、种植农户、产区、生产日期，以及“采摘下树 → 分拣打包 → 冷链发运 → 到达分拨 → 签收”时间轴

## 技术栈

| 层 | 技术 |
|---|---|
| 小程序端 | 原生微信小程序（WXML / WXSS / JS），11 个页面、2 个自定义组件，无第三方依赖 |
| 服务端 | Node.js 18+（推荐 22.5+）/ Express 4 / `node:sqlite` |
| 数据 | 11 个分类、16 个商品、32 条规格、31 条评价、6 个示例订单、1 条完整溯源批次 |

## 目录结构

```
zhunong-miniprogram/
├── miniprogram/              小程序源码
│   ├── app.js / app.json / app.wxss
│   ├── components/           goods-card（商品卡片）、empty-state（空状态）
│   ├── pages/                11 个页面，每页 js/json/wxml/wxss
│   └── utils/                request.js（请求封装）、util.js（工具函数）
├── server/                   服务端
│   ├── src/                  app.js / db.js / seed.js / auth.js / utils.js / routes
│   ├── public/static/        商品图、轮播图、头像
│   └── data/seed.json        演示数据（首次运行 npm run seed 生成数据库）
├── tools/preview/            浏览器预览器（报告截图所用）
└── docs/screenshots/         页面截图与结构图
```

## 快速开始

### 1. 启动服务端（端口 3001）

```bash
cd server
npm install
npm run seed      # 首次运行：导入演示数据，生成 server/data/zhunong.db
npm start         # 或 node src/app.js
```

> `node:sqlite` 是 Node.js 内置模块，需要 **Node 22.5 及以上**（本项目在 Node 24 下开发）。

### 2. 运行小程序

1. 用**微信开发者工具**导入 `miniprogram` 目录，AppID 选「测试号」；
2. 详情 → 本地设置 → 勾选「不校验合法域名、web-view（业务域名）、TLS 版本以及 HTTPS 证书」（项目已设 `urlCheck: false`）；
3. 点击「编译」。

接口地址默认 `http://127.0.0.1:3001`，可在 `miniprogram/utils/request.js` 的 `BASE_URL` 修改。

### 3. 浏览器快速预览

服务启动后访问：

```
http://127.0.0.1:3001/preview/render.html?page=pages/index/index
```

### 4. 演示账号

「我的」页 → 登录 → 昵称输入 **助农用户** 即可（演示登录，无密码）；输入其他昵称会注册一个新的演示账号（无历史订单）。
购物车与历史订单已预置演示数据，可直接体验：选规格 → 加购 → 结算 → 提交订单 → 模拟支付。

## 主要接口

| 接口 | 说明 |
|---|---|
| `POST /api/auth/login` | 演示登录，返回 token |
| `GET /api/home` | 首页聚合（轮播、分类、助农、热销、推荐） |
| `GET /api/categories` | 两级分类树 |
| `GET /api/goods` | 商品列表（分类、关键词、排序、分页） |
| `GET /api/goods/:id` | 商品详情（SKU、参数、评价、推荐） |
| `GET/POST/DELETE /api/cart` | 购物车增删改查 |
| `GET/POST/DELETE /api/address` | 收货地址管理 |
| `POST /api/orders`、`GET /api/orders`、`GET /api/orders/:id` | 下单、订单列表、订单详情 |
| `POST /api/orders/:id/pay` | 模拟支付 |
| `GET /api/trace/:code` | 溯源查询（演示码 `ZNBFFQF89K`） |
| `GET /api/user/profile` | 个人中心与订单角标统计 |

统一响应结构：`{ "code": 0, "msg": "ok", "data": {...} }`。

## 截图

`docs/screenshots/` 收录了 11 个页面截图与功能结构图、购物流程图（报告与 README 所用，均为脱敏后的演示数据）。

## 说明

- 登录为**演示登录**（输入昵称换取 token），支付为**模拟支付**（点击即成功），仅用于课程演示；
- 如需重置演示数据：先停止服务端，再执行 `npm run seed`。

## License

MIT
