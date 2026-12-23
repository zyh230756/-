# static 目录说明

本项目为**纯原生小程序前端**，不包含任何图片素材文件：

- 商品图、轮播图、头像等图片**全部来自后端接口返回的字段**（`cover` / `image` / `avatar`），
  形如 `/static/goods/goods-1.jpg`，由 `utils/request.js` 的 `resolveUrl()` 拼上
  `http://127.0.0.1:3001` 后用于 `image` 组件。
- tabBar 不使用图标，仅用文字 + 选中色（`#16a34a`），因此 `app.json` 的 `tabBar.list`
  中没有 `iconPath` / `selectedIconPath`。
- 空状态插画、分类占位、加载动画等全部用 WXSS 绘制（圆角块 + 伪元素 + 动画），
  不引用任何本地图片文件，避免出现「图片不存在」的报错。

请勿在本目录放入同名占位图并期望被自动引用；如需本地兜底图，请在页面里显式引用后再补充本文件说明。