// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var response = qbtRequest("GET", "app/version");
  if (!cueboQbtVersion(response.body)) return {ok: false};
  return {ok: true, account: cueboQbtAccount(qbtConfig())};
}
function cueboQbtVersion(value) { return typeof value === "string" && /^v?\d+\.\d+(?:\.\d+)?(?:[a-zA-Z0-9.+_-]*)$/.test(value.trim()); }
function cueboQbtAccount(config) {
  return cueboAccountInfo.publish({workspace: config.origin, fields: [{id: "identity_type", label: cueboAccountInfo.lang("绑定类型", "Binding type"), value: "qBittorrent service instance"}]});
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
