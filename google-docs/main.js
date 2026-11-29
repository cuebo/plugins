var g = GoogleAPI;
var BASE = "https://docs.googleapis.com/v1";
function docID(value) { return g.id(value, "文档 ID"); }
function collect(nodes, result) {
  (nodes || []).forEach(function (node) {
    if (node.paragraph) (node.paragraph.elements || []).forEach(function (item) {
      if (item.textRun && item.textRun.content) result.push(item.textRun.content);
    });
    if (node.table) (node.table.tableRows || []).forEach(function (row) {
      (row.tableCells || []).forEach(function (cell) { collect(cell.content, result); });
    });
    if (node.tableOfContents) collect(node.tableOfContents.content, result);
  });
}
registerTool("read_document", g.tool(function (a) {
  var r = g.request(BASE, "GET", "/documents/" + docID(a.document_id),
    {includeTabsContent:true});
  if (!r.ok) return r;
  var parts = [];
  collect(r.data.body && r.data.body.content, parts);
  function tabs(items) { (items || []).forEach(function (tab) {
    collect(tab.documentTab && tab.documentTab.body && tab.documentTab.body.content, parts); tabs(tab.childTabs);
  }); }
  if (!parts.length) tabs(r.data.tabs);
  var content = parts.join("");
  return {ok:true, document_id:r.data.documentId, title:r.data.title, revision_id:r.data.revisionId,
    text:content.slice(0, 30000), truncated:content.length > 30000};
}));
registerTool("create_document", g.tool(function (a) {
  var r = g.request(BASE, "POST", "/documents", null, {title:g.text(a.title, "文档标题", 255)});
  return r.ok ? {ok:true, document_id:r.data.documentId, title:r.data.title} : r;
}));
registerTool("append_text", g.tool(function (a) {
  if (typeof a.text !== "string" || !a.text || a.text.length > 30000) throw new Error(g.lang("文本无效或过长", "Invalid or oversized text"));
  var r = g.request(BASE, "POST", "/documents/" + docID(a.document_id) + ":batchUpdate", null,
    {requests:[{insertText:{endOfSegmentLocation:{}, text:a.text}}]});
  return r.ok ? {ok:true, document_id:r.data.documentId} : r;
}));
registerTool("replace_text", g.tool(function (a) {
  var find = g.text(a.find, "查找文本", 1000);
  if (typeof a.replace !== "string" || a.replace.length > 30000) throw new Error(g.lang("替换文本无效", "Invalid replacement text"));
  var r = g.request(BASE, "POST", "/documents/" + docID(a.document_id) + ":batchUpdate", null,
    {requests:[{replaceAllText:{containsText:{text:find, matchCase:a.match_case !== false}, replaceText:a.replace}}]});
  return r.ok ? {ok:true, document_id:r.data.documentId, occurrences_changed:r.data.replies && r.data.replies[0] && r.data.replies[0].replaceAllText && r.data.replies[0].replaceAllText.occurrencesChanged} : r;
}));
registerTool("batch_update", g.tool(function (a) {
  var body = g.json(a.request_json, "文档更新", 60000);
  if (!Array.isArray(body.requests) || body.requests.length < 1 || body.requests.length > 20)
    throw new Error(g.lang("更新须包含 1–20 个操作", "Update must contain 1–20 requests"));
  var r = g.request(BASE, "POST", "/documents/" + docID(a.document_id) + ":batchUpdate", null, body);
  return r.ok ? {ok:true, document_id:r.data.documentId, replies:r.data.replies || []} : r;
}));
