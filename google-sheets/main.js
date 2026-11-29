var g = GoogleAPI;
var BASE = "https://sheets.googleapis.com/v4";
function spreadsheetID(value) { return g.id(value, "表格 ID"); }
function range(value) { return encodeURIComponent(g.text(value, "单元格范围", 200)); }
function values(raw) {
  var body = g.json(raw, "单元格数据", 60000);
  if (!Array.isArray(body.values) || body.values.length < 1 || body.values.length > 200 ||
      body.values.some(function (row) { return !Array.isArray(row) || row.length > 50; }))
    throw new Error(g.lang("单元格数据须为最多 200 行、每行 50 列", "Values must have at most 200 rows and 50 columns"));
  return {values:body.values, majorDimension:"ROWS"};
}
registerTool("get_spreadsheet", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/spreadsheets/" + spreadsheetID(a.spreadsheet_id),
    {fields:"spreadsheetId,spreadsheetUrl,properties(title,locale,timeZone),sheets(properties(sheetId,title,gridProperties))"});
  return r.ok ? {ok:true, spreadsheet:r.data} : r;
}));
registerTool("read_values", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/spreadsheets/" + spreadsheetID(a.spreadsheet_id) + "/values/" + range(a.range),
    {valueRenderOption:a.formatted === false ? "UNFORMATTED_VALUE" : "FORMATTED_VALUE"});
  if (!r.ok) return r;
  var rows = r.data.values || [];
  return {ok:true, range:r.data.range, values:rows.slice(0, 200).map(function (row) { return row.slice(0, 50); }),
    truncated:rows.length > 200 || rows.some(function (row) { return row.length > 50; })};
}));
registerTool("create_spreadsheet", g.tool(function (a) {
  var r = g.request(BASE, "POST", "/spreadsheets", null, {properties:{title:g.text(a.title, "表格标题", 255)}});
  return r.ok ? {ok:true, spreadsheet_id:r.data.spreadsheetId, url:r.data.spreadsheetUrl} : r;
}));
registerTool("update_values", g.tool(function (a) {
  var body = values(a.values_json);
  var r = g.request(BASE, "PUT", "/spreadsheets/" + spreadsheetID(a.spreadsheet_id) + "/values/" + range(a.range),
    {valueInputOption:a.raw === true ? "RAW" : "USER_ENTERED"}, body);
  return r.ok ? {ok:true, updated_range:r.data.updatedRange, updated_cells:r.data.updatedCells} : r;
}));
registerTool("append_values", g.tool(function (a) {
  var r = g.request(BASE, "POST", "/spreadsheets/" + spreadsheetID(a.spreadsheet_id) + "/values/" + range(a.range) + ":append",
    {valueInputOption:a.raw === true ? "RAW" : "USER_ENTERED", insertDataOption:"INSERT_ROWS"}, values(a.values_json));
  return r.ok ? {ok:true, updates:r.data.updates || null} : r;
}));
registerTool("clear_values", g.tool(function (a) {
  var r = g.request(BASE, "POST", "/spreadsheets/" + spreadsheetID(a.spreadsheet_id) + "/values/" + range(a.range) + ":clear", null, {});
  return r.ok ? {ok:true, cleared_range:r.data.clearedRange} : r;
}));
registerTool("batch_update", g.tool(function (a) {
  var body = g.json(a.request_json, "表格更新", 60000);
  if (!Array.isArray(body.requests) || body.requests.length < 1 || body.requests.length > 20)
    throw new Error(g.lang("更新须包含 1–20 个操作", "Update must contain 1–20 requests"));
  var r = g.request(BASE, "POST", "/spreadsheets/" + spreadsheetID(a.spreadsheet_id) + ":batchUpdate", null, body);
  return r.ok ? {ok:true, spreadsheet_id:r.data.spreadsheetId, replies:r.data.replies || []} : r;
}));
