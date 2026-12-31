// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var result = v2exRequest("GET", "/member", null, true);
  if (!result.ok || !result.data || !result.data.username) return {ok: false};
  return {ok: true, account: cueboAccountInfo.publish({username: result.data.username, accountID: result.data.id})};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
