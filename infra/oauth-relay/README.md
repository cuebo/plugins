# Cuebo OAuth HTTPS 回调

`worker.js` 部署为 Cloudflare Worker `cuebo-oauth-relay`，自定义域名 `oauth.myservers.plus`。一般授权服务只能登记 HTTPS 回调时，可使用 `https://oauth.myservers.plus/<provider>`；Worker 将 `code`、`state` 或授权错误转交给 `cuebo://plugin-auth/<provider>`。

Notion 使用专用的 `/notion/authorize`、`/notion` 和 `/notion/token`：Worker 将 Cuebo 的 PKCE 挑战绑定到签名的短期授权票据，把 Notion 所需的 Client Secret 留在 Worker 中，向 Notion 换取或刷新令牌，再通过 HTTPS 返回给 App。设置 `NOTION_CLIENT_ID` 和 **Secret 类型**的 `NOTION_CLIENT_SECRET` 后才会启用这些路由。Worker 不持久化 Token，不接受其他跳转目标，也不向页面回显授权码。

Gmail 使用独立的 `/gmail/authorize`、`/gmail` 和 `/gmail/token`，按相同方式绑定 PKCE 和回调 state。Google Cloud 的 Web OAuth 客户端回调为 `https://oauth.myservers.plus/gmail`。Worker 需要 `GMAIL_CLIENT_ID` 和 Secret 类型的 `GMAIL_CLIENT_SECRET`；授权请求固定为 `gmail.send`，要求离线访问。Worker 不保存 Gmail 邮件或令牌，令牌交换结果只返回 App；客户端密钥不得进入 App、插件包或 Git 仓库。

GA4 使用独立的 `/ga4/authorize`、`/ga4` 和 `/ga4/token`。Google Cloud 的 Web OAuth 客户端回调为 `https://oauth.myservers.plus/ga4`，启用 Analytics Data API 与 Analytics Admin API。Worker 需要 `GA4_CLIENT_ID` 和 Secret 类型的 `GA4_CLIENT_SECRET`；授权范围固定为 `analytics.readonly`、`analytics.edit`、`analytics.manage.users`。客户端密钥只保存在 Worker Secret，插件包只包含公开的客户端 ID。建议使用独立 Google Cloud 项目，以免 GA4 新权限影响 Gmail 已在进行的 OAuth 验证。

Search Console、Drive、Docs、Sheets、Tasks 和 Calendar 共享独立的 Cuebo Google Services OAuth Web 客户端，但每个插件分别申请自身的固定范围。Worker 使用 `GOOGLE_SERVICES_CLIENT_ID` 和 Secret 类型的 `GOOGLE_SERVICES_CLIENT_SECRET`；六条 `/provider/authorize`、`/provider`、`/provider/token` 路由均绑定 PKCE、原始 state 和对应 provider，授权票据不能跨插件复用。客户端须登记六个 `https://oauth.myservers.plus/<provider>` 回调，并在 Google Cloud 启用对应 API。Drive 只申请非敏感的 `drive.file`。升级后 Gmail 和 Drive 使用新 App 回调标识，旧授权用户需先撤销原 Google 授权，再重新连接。中转会拒绝包含旧广泛权限的令牌。客户端密钥不得放入插件仓库。

旧版 Gmail 和 Drive 插件仍可发起连接。Worker 识别旧版请求后仅向 Google 发送新版最小权限，并使用与安装版本匹配的 App 回调地址。请更新插件以同步工具列表及权限说明。

公开的 `/`、`/privacy`、`/support` 页面用于 Google OAuth 品牌验证。首页说明 Cuebo 和 Gmail 功能，并链接同域名的隐私政策；更新 Gmail 的实际数据流时同步检查这些页面。

修改代码后需将同一版本部署到 Cloudflare，并运行 `node infra/oauth-relay/worker.test.mjs`。部署后用无效示例授权码检查 HTTP 302 的 `Location`，不要让 HTTP 客户端跟随跳转；空参数应返回 400。Notion 的真实授权与刷新需用已注册的开发者连接联调。

部署使用 `wrangler deploy --config infra/oauth-relay/wrangler.toml`。配置文件只保存公开的 OAuth Client ID；Client Secret 保持为 Worker Secret。部署时必须带上这个配置文件，否则 Wrangler 会覆盖 Worker 上的公开变量，导致所有授权入口返回 503。
