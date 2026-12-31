# 通用账号摘要与旧版 App 兼容

账号展示使用可选的公开摘要协议。App 不按插件 ID 适配账号 API。
辅助脚本统一维护在 `scripts/account-info/helper.js`，通过
`python3 scripts/sync-account-info.py` 打包到各插件，`--check` 检查一致性。

```javascript
host.storage("put", "cuebo_account_info", JSON.stringify({
  username: "example", email: "user@example.com", accountID: "123",
  workspace: "Product",
  fields: [{id: "team", label: "Team", value: "Mobile"}]
}));
```

通用字段：`displayName`、`username`、`email`、`accountID`、`organization`、
`workspace`，均可省略；`fields` 可添加公开属性，不需要修改 App。
每个字符串最多 256 字符，最多 12 个扩展字段，完整摘要最多 16 KiB。
禁止发布令牌、密钥、Cookie、密码、请求头或完整配置。

## 这次的适配范围

| 方式 | 插件 | 数据来源 |
|---|---|---|
| 当前身份查询 | GitHub、Notion、Cloudflare、Telegram 群消息、V2EX、X、Google 日历 | 当前授权主体的只读 API；不把其他用户的资料当作绑定账号 |
| 服务实例信息 | qBittorrent、Surge | 已验证请求所使用的连接目标；明确标为服务实例，不虚构个人账号 |
| 分析资源范围 | GA4 | `accountSummaries.list` 返回的可访问分析账号与属性；不是 Google 登录邮箱 |
| 可选公开备注 | Search Console、Google Docs、Google Sheets、Google Tasks | 新增可选 `account_label`；新 App 标注“来自配置，尚未验证”，不扩大现有 OAuth scope |
| 无需账号适配 | 基础卡片、RSS、服务器状态 | 不新增账号、权限或虚构身份 |

前三类增加只读 `account_info` 工具，并在下次工具调用收到配置保存通知时尝试刷新。
账号 API 不可用或摘要存储失败不会改变原工具结果，不会导致配置保存失败。
原有“当前用户”资料查询也会同步摘要；查询任意其他用户不会覆盖它。
普通工具不会为展示账号额外调用身份 API。已有配置升级后，可调用
`account_info` 或重新保存配置生成摘要；qBittorrent、Surge 只在有效版本/出站模式响应后同步实例信息。

Notion 展示的可能是集成机器人及其工作区；Telegram 展示的是 Bot 身份，
不是机器人的管理员个人账号。Cloudflare 配置了 Account ID 时查询该账号，
未配置时才尝试读取当前用户，不擅自选择可访问账号列表的第一项。

## Cloudflare 权限受限时的摘要（1.1.2）

1.1.1 没填 Account ID 时只查询 `/user`；已有的域名/DNS/Pages 授权可能没有
用户资料读取权限，因此连接有效但摘要读取失败。

1.1.2 保留个人资料和指定账户详情查询，在这些接口因权限或令牌类型被拒绝时，
继续用已有 `zone.read` 权限读取域名返回的账户 ID 与名称；配置了 Account ID 时
按该 ID 过滤，绝不改选其他账户。未指定目标且可访问多个账户时展示列表，
分页结果标明范围，不把第一页的唯一账户认定为全部授权范围。

已配置 Account ID 且只有 Pages 可读时，可展示通过 Pages API 访问确认的账户 ID，
不会编造账户名称或登录邮箱。完全读不到公开资料时仍明确返回不可用。
账户资料、域名账户、Pages 账户分别标明来源；域名/Pages 信息不等同登录身份。

授权 scope、网络域名、必填配置、原工具接口与最低 App 版本均不改变。
App 1.7（723）已有通用展示和刷新能力，更新插件后进入授权页点击刷新即可。

## GA4 自动摘要（1.0.4）

1.0.3 只映射可选账号备注与默认属性；两者为空时不会产生账号信息。
1.0.4 增加只读 `account_info`，通过现有 Analytics 权限读取可访问的分析账号和属性，
不增加 OAuth scope、网络域名或必填配置。配置保存通知在下次工具调用时尝试读取；正常调用
`list_properties` 第一页也会同步摘要，不额外发起网络请求。

如果默认属性匹配返回资源，展示对应的分析账号与属性；没有明确目标且返回多个账号时，
展示可访问账号列表，不擅自把第一个账号当成唯一绑定账号。分页结果会明确标注范围；
后续页不会覆盖第一阶段的摘要。没有可访问资源时展示该结果，区别于未提供元数据。

这些是 GA4 分析资源，不是 Google 登录身份，绝不从资源名称或访问列表猜测登录邮箱。
新增工具与摘要存储兼容旧宿主；读取失败不影响报表和其他原有工具。

从 App 1.7（723）起，进入 Agent 的插件授权/配置页或对话中的插件详情页，
若配置完整且没有有效摘要，会通过统一的只读工具主动读取；也可手动刷新。
旧版 App 仍可使用原工具，或让 Agent 调用 `account_info` 生成摘要。

## 声明公开配置映射

```json
{"accountInfo":{"storageKey":"cuebo_account_info","configFields":{
  "displayName":"account_label","workspace":"property_id"
}}}
```

映射目标必须是包中声明的非 secret 字段。不能把 API Key 映射成账号。
账号备注不是验证后的服务身份，因此只用配置映射展示，不写入服务身份摘要。

## 旧版 App 的行为

- `accountInfo` 是可选的新字段，旧版包解析器忽略它；不提高已有最低 App 版本。
- 脚本只使用既有 `host.config/request/storage` 与工具、回调注册接口，不要求新宿主方法。
- 没有存储接口、存储被拒绝或身份查询失败时，摘要更新单独失败，原工具仍返回原结果。
- 旧版 App 没有账号半弹层，仍可使用原工具和新增只读 `account_info` 工具。
- 所有原工具名、参数、写入确认要求、必填配置、网络域名、OAuth 端点与 scope 保持兼容。
- 新增账号备注均为可选，不影响已有配置完成状态，也不会要求用户重新授权更多权限。
- 不回传未过滤的 API 响应。未知顶层字段会被丢弃，凭据类扩展字段会被过滤。

每次发布前运行：

```sh
python3 scripts/sync-account-info.py --check
node --test scripts/test-account-info.mjs
node scripts/test-google-plugins.mjs
python3 scripts/generate-index.py --check
```

`legacy-contracts.json` 保存本次适配前的公开接口，用于检查后续修改是否破坏旧版调用。
这套自动化检查覆盖旧宿主接口行为，不能替代所有历史 App 版本的实机回归。

## 身份 API 依据

- [GitHub 当前用户](https://docs.github.com/en/rest/users/users#get-the-authenticated-user)
- [Notion 当前 token 的 Bot 用户](https://developers.notion.com/reference/get-self)
- [Cloudflare 当前用户](https://developers.cloudflare.com/api/user/methods/get/)、[指定 Account](https://developers.cloudflare.com/api/accounts/methods/get/)
- [Google Calendar 主日历标识](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList)
- [Telegram getMe](https://core.telegram.org/bots/api#getme)

- [GA4 可访问账号摘要与现有授权范围](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/accountSummaries/list)

- [Cloudflare 域名返回的账户资料](https://developers.cloudflare.com/api/zones/methods/list/)

## 全量授权边界复核

完整审查见 [account-info-audit.md](account-info-audit.md)。GitHub 1.4.8 支持安装令牌的
仓库授权范围摘要，Google 日历 1.0.3 直接读取主日历别名，qBittorrent 1.0.4 与
Surge 1.0.2 校验服务响应后才记录实例。原工具参数、确认要求、scope 和最低版本不变。

额外回归：`node --test scripts/test-account-permissions.mjs`。
