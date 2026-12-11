# 基础卡片

插件提供两种半屏宽圆角方形卡片和一个独立图片工具。图片工具保留原有方形图卡、横向左图右文卡两种样式。所有实际内容由调用参数提供；预览页里的示例数据不会用于工具输出。

| 工具 | 用途 | 必填参数 |
| --- | --- | --- |
| `show_chart_card` | 趋势图卡；支持折线、柱状、面积图 | `title`、`icon`、`content`、`chart_type`、`points` |
| `show_info_card` | 状态或摘要信息卡 | `title`、`icon`、`content` |
| `show_image` | 展示原有方形或横向图片卡 | `image_url`、`title`、`height`；横向布局还需 `width` |

两种卡片还可传 `subtitle`、`accent`。信息卡可传 `detail` 和最多两项 `footer`，每项可指定 SF Symbols 图标。趋势图接受 2–24 个按顺序排列的 `{label,value}` 数据点，`chart_type` 为 `line`、`bar` 或 `area`。图片高度为 24–200 点的整数；横向卡的左侧图片宽度也在此范围内。方形图卡宽度随半屏卡片自动适配。

```json
{"title":"本周数据","icon":"chart.bar","content":"26,480","subtitle":"较上周 +12.6%","chart_type":"area","accent":"green","points":[{"label":"周一","value":12},{"label":"周二","value":18}]}
```

```json
{"title":"环境概览","icon":"cloud.sun","content":"12°C","subtitle":"北京市","detail":"多云 · 体感 10°C","footer":[{"icon":"wind","text":"东北风 3 级"},{"icon":"humidity","text":"湿度 45%"}]}
```

```json
{"image_url":"https://example.com/photo.jpg","layout":"square","height":118,"title":"风景"}
```

```json
{"image_url":"https://example.com/photo.jpg","layout":"wide","width":136,"height":156,"title":"森林瀑布","content":"树林里的瀑布与溪流"}
```

图标、标题、文字、图表类型、数据点和图片尺寸都由工具参数决定。插件仍使用通用 `cuebo-v1` 组件，最低 App 构建为 463。
