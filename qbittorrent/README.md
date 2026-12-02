# qBittorrent 插件

通过 qBittorrent Web API 的 API Key 管理下载任务。需要 qBittorrent **5.2.0+**（WebAPI 2.14.1+）；此插件不使用 OAuth 或 Web UI 登录 Cookie。

## 安装和连接

1. 在 qBittorrent「选项 → Web UI → API Key」中生成密钥。当前 qBittorrent 每个实例只支持一个 API Key，重新生成会使旧密钥失效。
2. 在 Cuebo 插件商店安装 `qbittorrent`，并添加到需要使用的 Agent。
3. 配置 Web UI 根地址（如 `https://nas.example.com:8080`、`http://192.168.1.10:8080`）及 API Key。若反向代理使用路径前缀，可填 `https://nas.example.com/qbittorrent`。
4. 调用 `overview` 测试连接。首次访问该主机会弹出插件网络授权。

公网地址必须使用 HTTPS。HTTP 仅接受本机、局域网或 VPN 地址；远程访问建议使用 VPN 或带 HTTPS 的反向代理，不要直接把 Web UI 暴露到公网。密钥由 Cuebo 的 `secret` 配置保存，不写入仓库、卡片或工具结果。

## 核心能力

| 类别 | 工具 | 说明 |
| --- | --- | --- |
| 查看 | `overview` | 全局上传/下载速率、连接状态及最多 10 个活跃任务的快照，尽量显示原生卡片 |
| 查看 | `list_torrents` | 状态和分类筛选、分页；按名称查找时每次最多扫描 500 个任务，并返回继续查找的偏移量 |
| 查看 | `torrent_details`、`categories` | 单任务详情与已有分类 |
| 修改 | `add_torrent` | 添加单个 magnet 或 HTTP/HTTPS 种子 URL，可选已有分类 |
| 修改 | `stop_torrent`、`start_torrent`、`set_category` | 操作一个已核对 hash 的任务 |
| 删除 | `remove_torrent`、`remove_with_files` | 分开处理保留文件和连文件删除 |

所有修改工具都要求 Cuebo 确认。插件不接受 `all` 作为操作目标。添加任务的 API 响应可能表示排队处理；应重新查询任务确认实际状态。卡片仅展示查询快照，操作仍由 Agent 调用工具执行。
删除后插件只能复查任务是否已从列表移除，不能独立核验磁盘上的文件是否已删除。

第一版不上传本地 `.torrent` 文件，不修改全局设置、下载路径或速率限制。

## 参考

- [官方 API Key 认证说明](https://github.com/qbittorrent/qBittorrent/wiki/API-Key-Authentication-(%E2%89%A5v5.2.0))
- [官方 Web UI API](https://github.com/qbittorrent/qBittorrent/wiki/WebUI-API-(qBittorrent-5.0))
