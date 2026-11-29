# Gmail 插件

连接 Gmail 后，Agent 可搜索邮件与会话、读取正文和小型文本附件、创建和发送草稿或邮件、管理标签、标记已读和星标、归档、移入废纸篓及恢复。写操作均需 App 用户确认。不提供永久删除，因此无需 `https://mail.google.com/` 权限。

连接使用 Google OAuth Web 客户端，回调为 `https://oauth.myservers.plus/gmail`。OAuth 中转 Worker 保存客户端密钥，App 在本机钥匙串保存用户令牌。测试阶段只能由 Google Auth Platform 的测试用户授权；对外发布 Gmail 受限权限需通过 Google 验证。大附件与二进制附件需要另建文件传输能力，当前 `read_attachment_text` 仅处理小型 UTF-8 文本。

校验：`node gmail/main.test.js`、`node infra/oauth-relay/worker.test.mjs`、`python3 scripts/generate-index.py --check`。修改 OAuth 中转后，还需部署 Worker 并完成真实邮箱授权与刷新联调。
