var g = GoogleAPI;
var BASE = "https://www.googleapis.com/calendar/v3";
function calendarID(value) { return g.id(value || "primary", "日历 ID"); }
function eventID(value) { return g.id(value, "日程 ID"); }
function time(value) {
  var result = g.text(value, "时间", 80);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(result))
    throw new Error(g.lang("时间须包含时区", "Time must include a time zone"));
  return result;
}
function eventBody(raw) {
  var body = g.json(raw, "日程", 30000);
  if (!Object.keys(body).length) throw new Error(g.lang("日程内容为空", "Event body is empty"));
  return body;
}
registerTool("list_calendars", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/users/me/calendarList", {maxResults:g.number(a.limit, 100, 1, 250), pageToken:g.page(a.page_token)});
  try { if (r.ok && typeof cueboCalendarAccount === "function") cueboCalendarAccount(r.data); } catch (_) {}
  return r.ok ? {ok:true, calendars:r.data.items || [], next_page_token:r.data.nextPageToken || null} : r;
}));
registerTool("list_events", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/calendars/" + calendarID(a.calendar_id) + "/events",
    {timeMin:a.start ? time(a.start) : undefined, timeMax:a.end ? time(a.end) : undefined,
      q:a.query ? g.text(a.query, "搜索词", 500) : undefined,
      maxResults:g.number(a.limit, 50, 1, 100), pageToken:g.page(a.page_token), singleEvents:true, orderBy:"startTime"});
  return r.ok ? {ok:true, events:r.data.items || [], next_page_token:r.data.nextPageToken || null, time_zone:r.data.timeZone} : r;
}));
registerTool("get_event", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/calendars/" + calendarID(a.calendar_id) + "/events/" + eventID(a.event_id));
  return r.ok ? {ok:true, event:r.data} : r;
}));
registerTool("freebusy", g.tool(function (a) {
  var ids = Array.isArray(a.calendar_ids) && a.calendar_ids.length ? a.calendar_ids : [a.calendar_id || "primary"];
  if (ids.length > 10) throw new Error(g.lang("最多查询 10 个日历", "At most 10 calendars"));
  var r = g.request(BASE, "POST", "/freeBusy", null,
    {timeMin:time(a.start), timeMax:time(a.end), items:ids.map(function (id) { return {id:decodeURIComponent(calendarID(id))}; })});
  return r.ok ? {ok:true, calendars:r.data.calendars || {}, time_min:r.data.timeMin, time_max:r.data.timeMax} : r;
}));
registerTool("create_event", g.tool(function (a) {
  var body = eventBody(a.event_json);
  if (!body.start || !body.end) throw new Error(g.lang("日程须有开始和结束时间", "Event needs start and end times"));
  var r = g.request(BASE, "POST", "/calendars/" + calendarID(a.calendar_id) + "/events",
    {sendUpdates:a.notify_attendees === true ? "all" : "none"}, body);
  return r.ok ? {ok:true, event:r.data} : r;
}));
registerTool("update_event", g.tool(function (a) {
  var r = g.request(BASE, "PATCH", "/calendars/" + calendarID(a.calendar_id) + "/events/" + eventID(a.event_id),
    {sendUpdates:a.notify_attendees === true ? "all" : "none"}, eventBody(a.event_json));
  return r.ok ? {ok:true, event:r.data} : r;
}));
registerTool("delete_event", g.tool(function (a) {
  var r = g.request(BASE, "DELETE", "/calendars/" + calendarID(a.calendar_id) + "/events/" + eventID(a.event_id),
    {sendUpdates:a.notify_attendees === true ? "all" : "none"});
  return r.ok ? {ok:true, deleted:true} : r;
}));
