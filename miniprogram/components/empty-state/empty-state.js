// components/empty-state/empty-state.js —— 空状态占位（插画 + 文案 + 可选按钮）
Component({
  properties: {
    // 主文案
    text: { type: String, value: '暂无数据' },
    // 辅助说明
    tip: { type: String, value: '' },
    // 按钮文案，为空时不展示按钮
    btnText: { type: String, value: '' }
  },

  methods: {
    // 按钮点击：抛出 action 事件，由页面决定跳转
    onAction() {
      this.triggerEvent('action')
    }
  }
})