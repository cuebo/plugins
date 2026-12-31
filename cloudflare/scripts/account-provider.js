// Optional account metadata. Resource access does not imply permission to read a login profile.
function cueboCfID(value) { return typeof value === "string" && /^[a-f0-9]{32}$/i.test(value) ? value.toLowerCase() : ""; }
function cueboCfResourceInfo(accounts, more, source) {
  if (!accounts.length) return null;
  var info = {fields: [
    {id: "identity_type", label: cfText("信息类型", "Information type"), value: cfText("可访问的 Cloudflare 账户，不代表登录邮箱", "Accessible Cloudflare accounts, not the sign-in email")},
    {id: "account_source", label: cfText("读取来源", "Source"), value: source}
  ]};
  if (accounts.length === 1 && !more) {
    info.accountID = accounts[0].id;
    info.workspace = accounts[0].name;
    info.displayName = accounts[0].name || "Cloudflare";
  } else {
    info.displayName = "Cloudflare · " + accounts.length + (more ? cfText(" 个账户（本页）", " accounts (this page)") : cfText(" 个可访问账户", " accessible accounts"));
    accounts.slice(0, 8).forEach(function (account, index) {
      info.fields.push({id: "cloudflare_account_" + index, label: cfText("账户 ", "Account ") + (index + 1), value: (account.name ? account.name + " · " : "") + account.id});
    });
    if (more || accounts.length > 8) info.fields.push({id: "listing_scope", label: cfText("展示范围", "Listing scope"), value: cfText("仅展示部分可访问账户，可通过 zones 分页查看", "Only part of the accessible accounts is shown; paginate zones for more")});
  }
  return cueboAccountInfo.publish(info);
}
function cueboCfZonesInfo(result, configuredID) {
  if (!result.ok || !Array.isArray(result.data)) return null;
  var seen = {}, accounts = [];
  result.data.forEach(function (zone) {
    var account = zone && zone.account, id = cueboCfID(account && account.id);
    if (!id || seen[id] || (configuredID && id !== configuredID)) return;
    seen[id] = true; accounts.push({id: id, name: account.name});
  });
  // A matched configured ID identifies the requested account even if zones span more pages.
  return cueboCfResourceInfo(accounts, !configuredID && cfHasMore(result), cfText("已授权域名返回的账户资料", "Account metadata from authorized zones"));
}
function cueboRefreshAccountInfo() {
  var config = cfConfig(), account = cueboCfID(config.account_id), profile;
  if (config.account_id && !account) return {ok: false};
  if (account) {
    profile = cfRequest("GET", "/accounts/" + account);
    if (profile.ok) {
      if (!profile.data || cueboCfID(profile.data.id) !== account) return {ok: false};
      return {ok: true, account: cueboCfResourceInfo([{id: account, name: profile.data.name}], false, cfText("账户详情接口", "Account details API"))};
    }
  } else {
    profile = cfRequest("GET", "/user");
    if (profile.ok) {
      if (!profile.data || !cueboCfID(profile.data.id)) return {ok: false};
      return {ok: true, account: cueboAccountInfo.publish({accountID: cueboCfID(profile.data.id), email: profile.data.email,
        displayName: [profile.data.first_name || "", profile.data.last_name || ""].join(" ").trim(),
        fields: [{id: "identity_type", label: cfText("信息类型", "Information type"), value: cfText("Cloudflare 当前授权用户", "Current authorized Cloudflare user")}]})};
    }
  }
  // Scoped tokens can use resource APIs while /user or /accounts/:id is forbidden.
  if ([401, 403, 404].indexOf(profile.status) < 0) return {ok: false};
  var zones = cfRequest("GET", "/zones?per_page=50&page=1" + (account ? "&account.id=" + encodeURIComponent(account) : ""));
  var info = cueboCfZonesInfo(zones, account);
  if (info) return {ok: true, account: info};
  if (account && (zones.ok && Array.isArray(zones.data) || zones.status === 403)) {
    var pages = cfListProjects(account, 1);
    if (pages.ok && Array.isArray(pages.data) && pages.data.every(function (project) { return project && typeof project.name === "string" && project.name.trim(); })) return {ok: true, account: cueboCfResourceInfo([{id: account}], false,
      cfText("已验证 Pages 访问权限的账户 ID", "Account ID verified through Pages access"))};
  }
  return {ok: false};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
