# 基础卡片

`show_cards` 每次并排展示两张半屏宽圆角正方形卡片，可按需要混排趋势图、信息和方形图片。只使用已核实内容，不为凑两张编造数据；只有一张有价值时使用正文。

`show_image` 保留原有图片样式：传两张方形图片时并排展示；传一张 `layout: "wide"` 的图片时整行左图右文。图片高度由参数指定，横向卡的左侧图片宽度也由参数指定，范围均为 24–200 点。方形卡的表面预览高度最多 84 点，为下方标题留出空间；点开仍可看完整图片。

```json
{"cards":[
  {"type":"chart","title":"本周数据","icon":"chart.bar","content":"26,480","subtitle":"较上周 +12.6%","chart_type":"area","accent":"green","points":[{"label":"周一","value":12},{"label":"周二","value":18}]},
  {"type":"info","title":"环境概览","icon":"cloud.sun","content":"12°C","subtitle":"北京市","detail":"多云 · 体感 10°C","footer":[{"icon":"wind","text":"东北风 3 级"},{"icon":"humidity","text":"湿度 45%"}]}
]}
```

```json
{"images":[
  {"image_url":"https://example.com/photo-1.jpg","height":118,"title":"风景一"},
  {"image_url":"https://example.com/photo-2.jpg","height":118,"title":"风景二"}
]}
```

```json
{"image_url":"https://example.com/photo.jpg","layout":"wide","width":136,"height":156,"title":"森林瀑布","content":"树林里的瀑布与溪流"}
```

趋势图支持 `line`、`bar`、`area`，数据点为 2–24 个按顺序排列的 `{label,value}`。两种方卡保持 1:1 比例；图标使用紧凑尺寸，标题和主数值缩小。图片的方形和横向布局仍使用原有 `cuebo-v1` 组件。
