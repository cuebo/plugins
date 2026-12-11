# 基础卡片

1.15.1 将原来的信息卡片替换为三级提醒卡片。`show_reminder` 展示单张提醒；`show_cards` 支持 1 至 6 张摘要、图片和提醒混排。原 `show_information` 工具和 `type:information` 已移除，Agent 使用新工具生成提醒。仍使用通用 cuebo-v1 组件，最低 App 版本和构建要求保持 1.3（463）。

一张卡片可以包含：抬头与图标、主要信息、事实行、资源、趋势数据、步骤进度、底部信息和最多两个真实网页操作。这些部分自由组合，因此日程、文件、经营数据、物流、天气、设备状态等场景共用一种视觉样式。没有数据的部分省略，不补造内容。

图片使用真实可公开访问的 HTTPS 地址。只填 `image_url` 会得到双列方形图片卡；同时填 `layout: "wide"` 会得到占满对话内容宽度的左图右文卡。两种卡片都可点击查看完整说明，竖图在详情中按原始比例显示。`layout: "wide"` 必须提供图片。

```json
{
  "cards": [
    {"title": "湖边步道", "subtitle": "周末去处", "image_url": "https://example.com/lake.jpg", "detail": "路线和交通信息"},
    {"title": "光影肖像展", "subtitle": "展览", "headline": "人物与光线的视觉记录", "image_url": "https://example.com/exhibition.jpg", "layout": "wide"}
  ]
}
```

```json
{
  "cards": [
    {
      "title": "订单进度",
      "subtitle": "订单号 DP784392",
      "icon": "shippingbox",
      "accent": "orange",
      "headline": "运输中",
      "detail": "预计周五送达",
      "steps": [{"title":"已发货"},{"title":"运输中"},{"title":"派送中"}],
      "current_step": 1
    }
  ]
}
```

## 三级提醒

提醒卡片整行展示，左侧为标题与说明，右侧为等级图标；随文字自然增高，不使用方形裁切。只用来突出真实、关键的信息，不创建定时任务或系统通知。定时提醒应使用 App 的定时任务能力。

| level | 等级 | 样式 | 适用情形 |
| --- | --- | --- | --- |
| normal | 普通 | 蓝色铃铛 | 一般提示，可稍后关注 |
| important | 重要 | 橙色感叹号 | 需及时确认、会影响后续安排的信息 |
| urgent | 紧急 | 红色警告 | 确需立即处理的真实紧急事项，不夸大风险 |

`show_reminder` 必填 title（最多 60 字）、content（最多 500 字）和 level；图标与颜色由等级决定。返回 shown:true 表示已展示，scheduled:false 表示未创建定时任务。尊重用户的纯文字要求，展示后不重复整张卡片内容。

```json
{"title":"确认明日安排","content":"建议今天完成确认，预留准备时间。","level":"important"}
```

混排使用 `show_cards`：

```json
{"cards":[
  {"title":"会议安排","headline":"明天 10:00"},
  {"type":"reminder","title":"确认参会人员","content":"请在今天下班前确认名单。","level":"important"}
]}
```

插件预览页在摘要、图片示例后直接铺出普通、重要、紧急三张提醒卡片，明确标注不会创建真实提醒，无需再点击单独入口。

插件首页保留六张紧凑预览卡和图片卡示例；组件目录只列基础组件。`show_cards` 的网页链接仅接受 HTTP(S)。布局与内容组合由 `main.js` 定义，输出通用的 `cuebo-v1` 节点，无需新增 App 原生组件。紧凑卡片的长底部信息自动改为竖排；折线图和面积图使用平滑曲线。紧凑卡片只展示短摘要：过长文字加省略号，事实和底部信息各最多显示两项；返回值的 `shortenedCards` 给出被缩短的卡片序号。Agent 默认只补一句结论或必要异常，用户要明细时再展开。紧凑卡片按列宽固定 1:1 尺寸，`bottomChildren` 将横条固定在底边。卡片表面不放按钮或单独可点的资源；整卡点击打开半弹层，`detailChildren` 展示未截断的原始字段，资源链接与操作也只在弹层里。App 随附的初始版本可通过插件商店更新。
