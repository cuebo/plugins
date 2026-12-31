// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var result = repositoryHTTP("/user");
  if (result.ok) {
    if (!result.data || !result.data.login) return {ok: false};
    return {ok: true, account: cueboAccountInfo.publish({displayName: result.data.name, username: result.data.login, email: result.data.email, accountID: result.data.id})};
  }
  if ([401, 403].indexOf(result.status) < 0) return {ok: false};
  // Installation tokens can read repositories without representing a signed-in user.
  var installation = repositoryHTTP("/installation/repositories?per_page=100&page=1");
  if (!installation.ok || !installation.data || !Array.isArray(installation.data.repositories) ||
      !Number.isSafeInteger(installation.data.total_count) || installation.data.total_count < 0) return {ok: false};
  var owners = [], seen = {}, more = installation.data.total_count > installation.data.repositories.length || /rel="next"/.test(installation.link || "");
  installation.data.repositories.forEach(function (repo) {
    var owner = repo && repo.owner;
    if (!owner || typeof owner.login !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(owner.login) || seen[owner.login.toLowerCase()]) return;
    seen[owner.login.toLowerCase()] = true; owners.push(owner.login);
  });
  var fields = [
    {id: "identity_type", label: cueboAccountInfo.lang("信息类型", "Information type"), value: cueboAccountInfo.lang("GitHub 安装令牌的仓库访问范围，不代表登录用户", "Repository access of a GitHub installation token, not a signed-in user")},
    {id: "repository_count", label: cueboAccountInfo.lang("可访问仓库数", "Accessible repository count"), value: String(installation.data.total_count)}
  ];
  owners.slice(0, 8).forEach(function (owner, index) { fields.push({id: "repository_owner_" + index, label: cueboAccountInfo.lang("仓库所属账户 ", "Repository owner ") + (index + 1), value: owner}); });
  if (more || owners.length > 8) fields.push({id: "listing_scope", label: cueboAccountInfo.lang("展示范围", "Listing scope"), value: cueboAccountInfo.lang("仅展示部分仓库所属账户", "Only part of the repository owners is shown")});
  return {ok: true, account: cueboAccountInfo.publish({displayName: cueboAccountInfo.lang("GitHub · 安装授权", "GitHub · installation access"), fields: fields})};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
