# GitHub 插件

在 Agent 中添加 GitHub 插件后，打开插件设置里的「账号连接」，点「连接 GitHub」完成网页授权。也可以填写手动访问令牌作为备用方式。询问“看下我的 GitHub 主页”会调用 `profile_card`，返回个人概览数据。已有仓库、Issue 和 Pull Request 工具继续可用。

网页授权由 App 打开 GitHub 页面并接收回调；App 将用户令牌保存在本机钥匙串，插件脚本只声明 `auth: "oauth"`，不会读取该令牌。已连接时优先使用网页授权；没有网页连接时才使用手动访问令牌。首次调用 GitHub API 时仍需允许插件访问 `api.github.com`。GitHub App 还须安装到目标账号或组织，并授予对应仓库访问范围，才可使用仓库、Issue 和 Pull Request 权限。移除此设备的连接只清除本机凭据；撤销 GitHub 端授权需在 GitHub 设置中操作。

为兼容已有配置，个人和仓库概览保留工具名 `profile_card` 和 `repo_card`。两者只返回结构化数据，不自动展示卡片。

`repo_card` 返回仓库简介、Stars、主语言、许可证、分支和标签数量、推送时间、贡献者及 Issue 和 PR 统计。技术栈根据主语言和根目录 `package.json` 推断。默认返回最近六周的提交数和近一年提交总数。GitHub 仍在生成统计时，相应的可用性字段为 `false`。

`profile_card` 返回账号资料、粉丝和关注数、公开仓库数、Stars、主要语言、今年贡献数和连续贡献天数。仓库数和 Stars 仅统计当前账号拥有的公开仓库。Stars 与主要语言最多遍历前 1000 个仓库，超出时 `repository_stats_complete` 为 `false`。私有贡献是否计入取决于令牌权限。

需要逐日数据时传入 `include_daily: true`，个人概览会附带今年的 `daily_contributions`，仓库概览会附带近一年的 `daily_commits`。

本地模拟检查

```sh
node github/profile_card.test.js
node github/repo_card.test.js
python3 scripts/generate-index.py --check
```
