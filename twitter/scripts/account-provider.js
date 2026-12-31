// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var result = xGet("/users/me?user.fields=username,name", "user");
  if (!result.ok || !result.data || !result.data.data || !result.data.data.username) return {ok: false};
  return {ok: true, account: cueboTwitterAccount(result.data.data)};
}
function cueboTwitterAccount(user) {
  if (!user || !user.id || !user.username) return null;
  return cueboAccountInfo.publish({accountID: user.id, username: user.username, displayName: user.name});
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
