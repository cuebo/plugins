// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var response = surgeCall("GET", "/v1/outbound");
  if (!cueboSurgeOutbound(response)) return {ok: false};
  return {ok: true, account: cueboSurgeAccount(surgeConfig())};
}
function cueboSurgeOutbound(value) { return value && !value.error && ["direct", "proxy", "rule"].indexOf(value.mode) >= 0; }
function cueboSurgeAccount(config) {
  return cueboAccountInfo.publish({workspace: "http://127.0.0.1:" + config.port, fields: [{id: "identity_type", label: cueboAccountInfo.lang("绑定类型", "Binding type"), value: "Local Surge service instance"}]});
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
