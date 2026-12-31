// Analytics resources are not the Google user's login identity.
function cueboGa4Account(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      (data.accountSummaries !== undefined && !Array.isArray(data.accountSummaries))) return null;
  var seen = {}, accounts = (data.accountSummaries || []).filter(function (account) {
    if (!account || !/^accounts\/[0-9]{1,20}$/.test(account.account) || seen[account.account]) return false;
    seen[account.account] = true; return true;
  });
  var config = {}, selected = null, defaultProperty = "";
  try { config = JSON.parse(host.config() || "{}"); } catch (_) {}
  defaultProperty = String(config.property_id || "").replace(/^properties\//, "");
  if (/^[0-9]{1,20}$/.test(defaultProperty)) {
    accounts.forEach(function (account) {
      (Array.isArray(account.propertySummaries) ? account.propertySummaries : []).forEach(function (item) {
        if (item && item.property === "properties/" + defaultProperty) selected = {account: account, property: item};
      });
    });
  }
  var more = !!data.nextPageToken, count = accounts.length, fields = [
    {id: "identity_type", label: lang("信息类型", "Information type"), value: lang("可访问的 GA4 分析资源，不代表 Google 登录身份", "Accessible GA4 resources, not the Google sign-in identity")},
    {id: "resource_count", label: lang("分析账号数量", "Analytics account count"), value: String(count) + (more ? lang("（本页）", " (this page)") : "")}
  ];
  var info = {fields: fields};
  if (selected || (count === 1 && !more)) {
    var account = selected ? selected.account : accounts[0];
    info.accountID = account.account;
    info.displayName = account.displayName || account.account;
    if (selected) {
      info.workspace = selected.property.displayName || selected.property.property;
      fields.push({id: "property_resource", label: lang("属性标识", "Property resource"), value: selected.property.property});
    }
  } else {
    info.displayName = count ? ("GA4 · " + count + (more ? lang(" 个分析账号（本页）", " Analytics accounts (this page)") : lang(" 个可访问分析账号", " accessible Analytics accounts"))) :
      lang(more ? "GA4 · 本页无可访问分析账号" : "GA4 · 无可访问分析账号", more ? "GA4 · no accessible Analytics accounts on this page" : "GA4 · no accessible Analytics accounts");
  }
  if (!selected) {
    accounts.slice(0, 8).forEach(function (account, index) {
      fields.push({id: "analytics_account_" + index, label: lang("分析账号 ", "Analytics account ") + (index + 1), value: (account.displayName ? account.displayName + " · " : "") + account.account});
    });
  }
  if (more || (!selected && count > 8)) fields.push({id: "resource_listing", label: lang("展示范围", "Listing scope"), value: lang("仅显示部分可访问账号；用 list_properties 分页查看完整列表", "Only part of the accessible accounts is shown; paginate list_properties for the full list")});
  return cueboAccountInfo.publish(info);
}
function cueboRefreshAccountInfo() {
  var result = request(GA4_ADMIN, "GET", "/v1beta/accountSummaries?pageSize=200");
  if (!result.ok) return {ok: false};
  var account = cueboGa4Account(result.data);
  return {ok: !!account, account: account};
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
