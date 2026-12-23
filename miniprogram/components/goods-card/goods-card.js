// components/goods-card/goods-card.js —— 商品卡片
const { resolveUrl } = require('../../utils/request')
const { formatMoney, formatSales } = require('../../utils/util')

Component({
  properties: {
    // 商品对象（列表接口返回的 goods 结构）
    item: { type: Object, value: null },
    // 排名徽章：1/2/3 时显示，0 不显示
    rank: { type: Number, value: 0 }
  },

  data: {
    coverUrl: '',
    priceText: '0.00',
    salesText: '0',
    hasRange: false,
    tagText: ''
  },

  observers: {
    // 商品数据变化时统一补充展示字段
    item(item) {
      const goods = item || {}
      this.setData({
        coverUrl: resolveUrl(goods.cover),
        priceText: formatMoney(goods.minPrice),
        salesText: formatSales(goods.sales),
        hasRange: Number(goods.maxPrice) > Number(goods.minPrice),
        tagText: goods.isZhunong ? '助农' : ''
      })
    }
  },

  methods: {
    // 点击整卡：抛出 tap 事件，由页面跳转详情
    onTap() {
      this.triggerEvent('tap', { item: this.data.item })
    }
  }
})