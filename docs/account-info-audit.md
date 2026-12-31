# 账号摘要与授权范围复核

检查范围为目录中的全部 17 个插件。检查实际账号接口、现有 scope/凭据类型、缺少
个人资料权限时的行为，以及凭据泄漏、错误归属、分页与响应有效性。下表是代码审查
和自动化回归结果，不代表已使用每个服务的真实用户账户完成实测。

| 插件 | 账号来源与边界 | 本轮处理 |
|---|---|---|
| Cloudflare 1.1.2 | 个人资料/指定账户详情；拒绝时读取已有域名账户资料或验证指定 Pages 账户 | 已发布权限受限时的读取路径；资源账户不冒充登录邮箱 |
| GA4 1.0.4 | 当前授权可访问的分析账号与属性 | 已发布；不是 Google 登录身份；多账户和分页明确标注 |
| GitHub 1.4.8 | `/user`；安装令牌改读 `/installation/repositories` 的授权范围 | 增加安装令牌读取；不把仓库所有者当成当前登录用户；不索取私有邮箱权限 |
| Google 日历 1.0.3 | `calendarList/primary` | 直接查询当前主日历，避免首页分页遗漏；共享日历不冒充当前账户 |
| Notion 1.0.1 | `/users/me` 的集成机器人 | 邮箱不可读时仍展示机器人 ID；所有者邮箱保留为单独字段 |
| Telegram 群消息 1.5.3 | `getMe` | 没有 username 时仍可展示 Bot ID；不会读取管理员的个人账户 |
| X 1.0.2 | 用户上下文令牌的 `/users/me` | App-only 或公开模式不包含登录用户，不借其他公开用户资料填充 |
| V2EX 1.0.2 | PAT 的 `/member` | 公开模式没有当前用户身份；不调用令牌详情接口作为账号摘要 |
| qBittorrent 1.0.4 | 验证 `/api/v2/app/version` 后的连接实例 | 拒绝 HTTP 200 登录页、错误 JSON 等；不发布 API Key |
| Surge 1.0.2 | 验证 `/v1/outbound` 的有效模式后的本机实例 | 拒绝错误对象和未知响应；不发布 HTTP API Key |
| Google 文档 1.0.2 | 可选账号备注 | 当前只提供未验证备注，没有个人资料接口适配 |
| Google 表格 1.0.2 | 可选账号备注 | 当前只提供未验证备注，没有个人资料接口适配 |
| Google Tasks 1.0.2 | 可选账号备注 | 当前只提供未验证备注，没有个人资料接口适配 |
| Search Console 1.0.2 | 可选账号备注 | 当前只提供未验证备注，没有个人资料接口适配 |
| 基础卡片 1.18.5 | 无插件自有账户 | 不创建或推断账户 |
| RSS 1.0.0 | 无插件自有账户 | 不创建或推断账户 |
| 服务器状态 1.2.2 | 使用已有运行环境 | 不创建插件账户，环境授权单独处理 |

## 验证与兼容

- 原工具参数、写入确认、必填配置、网络域名、OAuth scope 与最低 App 版本保持兼容。
- 新增权限边界回归位于 `scripts/test-account-permissions.mjs`；其他账号回归沿用
  `scripts/test-account-info.mjs`、Cloudflare 和 GA4 的独立回归。
- 普通业务工具只观察已有的有效响应，不为展示账号增加身份 HTTP 请求。
- 服务实例验证失败时不写入摘要；有效业务结果保持原样。
- 缺少邮箱本身不是授权失败，不能因此猜测邮箱、扩大权限或改绑其他账户。

## 后续统一账户管理的设计约束

本轮是插件读取适配；账户库迁移属于单独的宿主结构调整。

- 插件和 MCP 共用“服务 → 账户 → Agent 绑定”模型，账户和凭据统一管理。
- 每个 Agent 可绑定其中一部分账户；权限与工具选择仍在 Agent 的绑定范围内。
- 单账户沿用旧调用；多账户由宿主增加账户路由参数并在调用前移除，避免改变业务参数。
- 账户路由标识与 Cloudflare 等服务的业务 `account_id` 区分；写入确认标明实际账户。
- 会话、缓存、进行中的任务和恢复快照都隔离到所选账户，不因默认账户改变而切换身份。
- 账户能力区分无需账户、可选账户、必须账户；无需账户时隐藏账户入口与空信息区域。
- 无需账户的分类由通用声明控制，避免按插件 ID 写原生特殊逻辑。
- 迁移保持原 Agent 的账户归属、工具权限和旧版 App 的凭据读取兼容。

## 官方接口依据

- [GitHub 当前用户及无私有资料权限时的公开响应](https://docs.github.com/en/rest/users/users#get-the-authenticated-user)
- [GitHub 安装令牌可访问仓库](https://docs.github.com/en/rest/apps/installations#list-repositories-accessible-to-the-app-installation)
- [Google Calendar 主日历别名与读取权限](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList/get)
- [Notion token 对应机器人与用户资料能力](https://developers.notion.com/reference/get-self)
- [Telegram getMe](https://core.telegram.org/bots/api#getme)
- [X App-only 不涉及用户身份](https://docs.x.com/fundamentals/authentication/oauth-2-0/overview)
- [V2EX 当前 PAT 用户](https://www.v2ex.com/help/api)
- [qBittorrent 版本接口](https://github.com/qbittorrent/qBittorrent/wiki/WebUI-API-%28qBittorrent-5.0%29#get-application-version)
- [Surge HTTP API 出站模式](https://manual.nssurge.com/tools/http-api.html#outbound-mode)
