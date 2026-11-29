var g = GoogleAPI;
var BASE = "https://www.googleapis.com/drive/v3";
function fileID(value) { return g.id(value, "文件 ID"); }
function parentID(value) { return g.id(value, "目录 ID"); }
function fileFields() { return "id,name,mimeType,description,parents,webViewLink,size,modifiedTime,trashed,shortcutDetails"; }
registerTool("list_files", g.tool(function (a) {
  var q = a.query ? g.text(a.query, "搜索条件", 1000) : "trashed = false";
  var r = g.request(BASE, "GET", "/files", {q:q, pageSize:g.number(a.limit, 50, 1, 100),
    pageToken:g.page(a.page_token), fields:"nextPageToken,files(" + fileFields() + ")", orderBy:"modifiedTime desc",
    supportsAllDrives:true, includeItemsFromAllDrives:true});
  return r.ok ? {ok:true, files:r.data.files || [], next_page_token:r.data.nextPageToken || null} : r;
}));
registerTool("get_file", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/files/" + fileID(a.file_id), {fields:fileFields(), supportsAllDrives:true});
  return r.ok ? {ok:true, file:r.data} : r;
}));
registerTool("create_folder", g.tool(function (a) {
  var body = {name:g.text(a.name, "目录名称", 255), mimeType:"application/vnd.google-apps.folder"};
  if (a.parent_id) body.parents = [parentID(a.parent_id)];
  var r = g.request(BASE, "POST", "/files", {fields:fileFields(), supportsAllDrives:true}, body);
  return r.ok ? {ok:true, folder:r.data} : r;
}));
registerTool("update_file", g.tool(function (a) {
  var body = {};
  if (a.name !== undefined) body.name = g.text(a.name, "文件名", 255);
  if (a.description !== undefined) {
    if (typeof a.description !== "string" || a.description.length > 10000) throw new Error(g.lang("描述无效", "Invalid description"));
    body.description = a.description;
  }
  if (!Object.keys(body).length) throw new Error(g.lang("未提供修改内容", "No changes provided"));
  var r = g.request(BASE, "PATCH", "/files/" + fileID(a.file_id), {fields:fileFields(), supportsAllDrives:true}, body);
  return r.ok ? {ok:true, file:r.data} : r;
}));
registerTool("move_file", g.tool(function (a) {
  var r = g.request(BASE, "PATCH", "/files/" + fileID(a.file_id),
    {addParents:parentID(a.target_folder_id), removeParents:parentID(a.current_folder_id), fields:fileFields(), supportsAllDrives:true}, {});
  return r.ok ? {ok:true, file:r.data} : r;
}));
registerTool("copy_file", g.tool(function (a) {
  var body = {};
  if (a.name) body.name = g.text(a.name, "副本名称", 255);
  if (a.parent_id) body.parents = [parentID(a.parent_id)];
  var r = g.request(BASE, "POST", "/files/" + fileID(a.file_id) + "/copy", {fields:fileFields(), supportsAllDrives:true}, body);
  return r.ok ? {ok:true, file:r.data} : r;
}));
registerTool("set_trash", g.tool(function (a) {
  if (typeof a.trashed !== "boolean") throw new Error(g.lang("须指定是否移入回收站", "Specify whether to move to trash"));
  var r = g.request(BASE, "PATCH", "/files/" + fileID(a.file_id), {fields:fileFields(), supportsAllDrives:true}, {trashed:a.trashed});
  return r.ok ? {ok:true, file:r.data} : r;
}));
registerTool("list_permissions", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/files/" + fileID(a.file_id) + "/permissions",
    {fields:"nextPageToken,permissions(id,type,role,emailAddress,displayName,domain,allowFileDiscovery)", pageSize:100,
      pageToken:g.page(a.page_token), supportsAllDrives:true});
  return r.ok ? {ok:true, permissions:r.data.permissions || [], next_page_token:r.data.nextPageToken || null} : r;
}));
