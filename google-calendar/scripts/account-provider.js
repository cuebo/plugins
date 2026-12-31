// Optional account metadata adapter; business tool interfaces remain unchanged.
function cueboRefreshAccountInfo() {
  var result = g.request(BASE, "GET", "/users/me/calendarList/primary");
  if (!result.ok || !result.data) return {ok: false};
  var account = cueboCalendarEntry(result.data, true);
  return {ok: !!account, account: account};
}
function cueboCalendarAccount(data) {
  var primary = (data && Array.isArray(data.items) ? data.items : []).filter(function (item) { return item && item.primary === true && item.accessRole === "owner"; })[0];
  return cueboCalendarEntry(primary, false);
}
function cueboCalendarEntry(primary, exactPrimaryRequest) {
  if (!primary || !primary.id || primary.accessRole !== "owner" ||
      (exactPrimaryRequest ? primary.primary === false : primary.primary !== true)) return null;
  var email = primary.id;
  return cueboAccountInfo.publish({accountID: primary.id, email: /^[^@\s]+@[^@\s]+$/.test(email) ? email : "",
    fields: primary.summary ? [{id: "primary_calendar", label: cueboAccountInfo.lang("主日历", "Primary calendar"), value: primary.summary}] : []});
}
registerTool("account_info", function () { return JSON.stringify(cueboAccountInfo.read()); });
if (typeof registerCallback === "function") registerCallback("cuebo_account_info_saved", function () { return cueboAccountInfo.configured(); });
