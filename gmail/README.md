# Gmail 插件

连接 Gmail 后，Agent 可发送纯文本邮件。每次发送需在 App 中确认。OAuth 仅申请 `gmail.send`（Google 敏感权限），需要完成普通 OAuth 验证。

从旧版升级时，请在 Google 账号第三方连接中撤销旧授权，然后重新连接插件。OAuth Web 客户端回调仍为 `https://oauth.myservers.plus/gmail`，App 回调为 `cuebo://plugin-auth/gmail-send`。

校验：`node gmail/main.test.js`、`node infra/oauth-relay/worker.test.mjs`、`python3 scripts/generate-index.py --check`。部署 Worker 后还需完成真实授权及刷新联调。
