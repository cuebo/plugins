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
| 可选公开备注 | GA4、Search Console、Google Docs、Google Sheets、Google Tasks | 新增可选 `account_label`；新 App 标注“来自配置，尚未验证”，不扩大现有 OAuth scope |
| 无需账号适配 | 基础卡片、RSS、服务器状态 | 不新增账号、权限或虚构身份 |

前两类增加只读 `account_info` 工具，并在配置保存回调中尝试刷新。
账号 API 不可用或摘要存储失败不会改变原工具结果，不会导致配置保存失败。
原有“当前用户”资料查询也会同步摘要；查询任意其他用户不会覆盖它。
普通工具不会为展示账号额外调用身份 API。已有配置升级后，可调用
`account_info` 或重新保存配置生成摘要；qBittorrent、Surge 在成功请求后同步实例信息。

Notion 展示的可能是集成机器人及其工作区；Telegram 展示的是 Bot 身份，
不是机器人的管理员个人账号。Cloudflare 配置了 Account ID 时查询该账号，
未配置时才尝试读取当前用户，不擅自选择可访问账号列表的第一项。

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
