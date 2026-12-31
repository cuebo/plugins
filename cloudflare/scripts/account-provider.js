// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var config = cfConfig(), account = config.account_id;
  if (account && /^[a-f0-9]{32}$/i.test(account)) {
    var workspace = cfRequest("GET", "/accounts/" + account);
    if (workspace.ok && workspace.data && workspace.data.id === account) return {ok: true, account: cueboAccountInfo.publish({accountID: workspace.data.id, workspace: workspace.data.name,
      fields: [{id: "identity_type", label: cueboAccountInfo.lang("账号类型", "Identity type"), value: "Cloudflare account"}]})};
    return {ok: false};
  }
  var result = cfRequest("GET", "/user");
  if (!result.ok || !result.data || !result.data.id) return {ok: false};
  return {ok: true, account: cueboAccountInfo.publish({accountID: result.data.id, email: result.data.email, displayName: [result.data.first_name || "", result.data.last_name || ""].join(" ").trim()})};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
