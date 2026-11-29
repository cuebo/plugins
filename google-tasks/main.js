var g = GoogleAPI;
var BASE = "https://tasks.googleapis.com/tasks/v1";
function listID(value) { return g.id(value, "任务清单 ID"); }
function taskID(value) { return g.id(value, "任务 ID"); }
registerTool("list_tasklists", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/users/@me/lists", {maxResults:g.number(a.limit, 100, 1, 100), pageToken:g.page(a.page_token)});
  return r.ok ? {ok:true, tasklists:r.data.items || [], next_page_token:r.data.nextPageToken || null} : r;
}));
registerTool("list_tasks", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/lists/" + listID(a.tasklist_id) + "/tasks",
    {maxResults:g.number(a.limit, 100, 1, 100), pageToken:g.page(a.page_token), showCompleted:a.show_completed !== false,
      showHidden:a.show_hidden === true});
  return r.ok ? {ok:true, tasks:r.data.items || [], next_page_token:r.data.nextPageToken || null} : r;
}));
registerTool("get_task", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/lists/" + listID(a.tasklist_id) + "/tasks/" + taskID(a.task_id));
  return r.ok ? {ok:true, task:r.data} : r;
}));
registerTool("create_task", g.tool(function (a) {
  var body = {title:g.text(a.title, "标题", 1024)};
  if (a.notes !== undefined) {
    if (typeof a.notes !== "string" || a.notes.length > 8192) throw new Error(g.lang("备注无效", "Invalid notes"));
    body.notes = a.notes;
  }
  if (a.due) body.due = g.text(a.due, "截止时间", 80);
  var r = g.request(BASE, "POST", "/lists/" + listID(a.tasklist_id) + "/tasks", null, body);
  return r.ok ? {ok:true, task:r.data} : r;
}));
registerTool("update_task", g.tool(function (a) {
  var body = g.json(a.body_json, "任务更新", 20000);
  var allowed = ["title", "notes", "status", "due", "completed"];
  if (!Object.keys(body).length || Object.keys(body).some(function (key) { return allowed.indexOf(key) < 0; }))
    throw new Error(g.lang("任务更新字段无效", "Invalid task update fields"));
  var r = g.request(BASE, "PATCH", "/lists/" + listID(a.tasklist_id) + "/tasks/" + taskID(a.task_id), null, body);
  return r.ok ? {ok:true, task:r.data} : r;
}));
registerTool("move_task", g.tool(function (a) {
  var r = g.request(BASE, "POST", "/lists/" + listID(a.tasklist_id) + "/tasks/" + taskID(a.task_id) + "/move",
    {parent:a.parent_id ? taskID(a.parent_id) : undefined, previous:a.previous_id ? taskID(a.previous_id) : undefined});
  return r.ok ? {ok:true, task:r.data} : r;
}));
registerTool("delete_task", g.tool(function (a) {
  var r = g.request(BASE, "DELETE", "/lists/" + listID(a.tasklist_id) + "/tasks/" + taskID(a.task_id));
  return r.ok ? {ok:true, deleted:true} : r;
}));
