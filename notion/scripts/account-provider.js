// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var result = notionRequest("GET", "/users/me");
  if (!result.ok || !result.data || !result.data.id) return {ok: false};
  return {ok: true, account: cueboNotionAccount(result.data)};
}
function cueboNotionAccount(user) {
  if (!user || !user.id) return null;
  var bot = user.bot || {}, owner = bot.owner && bot.owner.type === "user" ? bot.owner.user : null;
  var fields = [{id: "identity_type", label: cueboAccountInfo.lang("账号类型", "Identity type"), value: user.type === "bot" ? "Notion integration" : "Notion user"}];
  if (owner && owner.person && owner.person.email) fields.push({id: "owner_email", label: cueboAccountInfo.lang("账号所有者", "Account owner"), value: owner.person.email});
  return cueboAccountInfo.publish({displayName: user.name, accountID: user.id, email: user.type === "person" && user.person ? user.person.email : "", workspace: bot.workspace_name, fields: fields});
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
