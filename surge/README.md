# Surge 控制插件

通过 Surge iOS 的官方 HTTP API，在 Cuebo 对话中查看和调整同一部 iPhone 上的 Surge。

1. 在 Surge 配置文件的 `[General]` 中添加 `http-api = 你的密钥@127.0.0.1:6171`，保存并使配置生效。密钥请自行生成，不要放进插件脚本。
2. 在 Cuebo 插件商店安装 **Surge 控制**，添加到 Agent，在插件配置中填入相同的 HTTP API Key。若使用其他端口，再填写端口。
3. 首次连接 `127.0.0.1` 时，同意 Cuebo 的插件网络授权。

可以查看出站模式、策略组、模块和 MITM／脚本／重写状态；切换规则／直连／全局代理模式、策略组节点，以及启停模块与上述功能。所有修改都需在 Cuebo 中确认。插件不会停止 Surge 引擎，也不能在 Surge 引擎未运行时启动它。

只监听 `127.0.0.1` 可把 HTTP API 限定在本机。如果需要跨设备控制，应另行配置 Surge 的访问地址和 TLS，不适用此插件。HTTP API 密钥保存在 Cuebo 的插件私有配置中。

官方文档：[HTTP API](https://manual.nssurge.com/tools/http-api.html)、[General 配置](https://manual.nssurge.com/profile/general.html)。
