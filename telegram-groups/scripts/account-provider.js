// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var config = JSON.parse(host.config() || "{}"), token = String(config.bot_token || "").trim();
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) return {ok: false};
  var response = JSON.parse(host.request(JSON.stringify({method: "GET", url: "https://api.telegram.org/bot" + token + "/getMe", headers: {Accept: "application/json"}})));
  var payload = JSON.parse(response.body || "{}");
  if (response.status !== 200 || payload.ok !== true || !payload.result || !payload.result.id || payload.result.is_bot !== true) return {ok: false};
  return {ok: true, account: cueboAccountInfo.publish({accountID: payload.result.id, username: payload.result.username, displayName: [payload.result.first_name || "", payload.result.last_name || ""].join(" ").trim(),
    fields: [{id: "identity_type", label: cueboAccountInfo.lang("账号类型", "Identity type"), value: "Telegram bot"}]})};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
