# Google Analytics 4 插件

连接 Google 账号后，Agent 可以列出可访问的 GA4 属性，查询标准、实时、透视、漏斗和批量报表，检查指标兼容性，读取元数据、数据访问记录、配置变更历史、属性配置和高级资源。`read_admin` 覆盖 Analytics Admin API 的账号、属性、数据流、自定义定义、关联、受众和访问绑定等 GET 资源；`mutate_admin` 覆盖相关 POST、PATCH、PUT、DELETE 配置操作。`read_data`、`query_data` 和 `mutate_data` 覆盖受众列表、受众导出、定期受众列表及异步报表任务。所有写入工具**每次调用前由 App 要求用户确认**。删除整个账号或属性、用户数据删除请求和账号开通票据不在该工具范围内。Google 没有公开的 API 的 Analytics 界面操作（例如探索报表的完整编辑体验）无法由插件提供。

1. 在插件商店安装 `ga4/`，将其挂到 Agent。
2. 在插件设置中连接 Google 账号，可选填常用的 GA4 属性 ID。
3. 先调用 `list_properties`，然后用 `metadata` 查看指标和维度，再运行报表。

报表类工具的 `request_json` 使用 Google Analytics Data API 对应请求体的 JSON 字符串。配置写入的 `path` 是不带主机名和版本号的 Admin API 相对资源路径；`body_json` 与 `query_json` 对应 Google API 请求体和查询参数。更新字段时在 `query_json` 中传 `updateMask`。Agent 应在提交写入前说明具体资源、字段和后果，用户仍可在 App 中拒绝。

插件通过 Cuebo 的通用 OAuth 和 HTTPS 网络桥访问 `analyticsdata.googleapis.com` 与 `analyticsadmin.googleapis.com`；不需要 App 新版本。公开插件文件不得放入 OAuth Client Secret。授权中转的配置见 [infra/oauth-relay](../infra/oauth-relay/README.md)。

运行 `node ga4/main.test.js` 检查插件行为。
