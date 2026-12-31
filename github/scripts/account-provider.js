// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var result = repositoryHTTP("/user");
  if (!result.ok || !result.data || !result.data.login) return {ok: false};
  return {ok: true, account: cueboAccountInfo.publish({displayName: result.data.name, username: result.data.login, email: result.data.email, accountID: result.data.id})};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
