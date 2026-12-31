var GA4_DATA = "https://analyticsdata.googleapis.com";
var GA4_ADMIN = "https://analyticsadmin.googleapis.com";

function lang(zh, en) { return /^en(?:-|$)/i.test(host.language ? host.language() : "zh-Hans") ? en : zh; }
function fail(message, status) { return {ok:false, status:status || 0, error:String(message).slice(0, 300)}; }
function property(value) {
  if (value == null || value === "") {
    var config = JSON.parse(host.config() || "{}");
    value = config.property_id;
  }
  var id = String(value || "").replace(/^properties\//, "");
  if (!/^[0-9]{1,20}$/.test(id)) throw new Error(lang("请先选择有效的 GA4 属性 ID", "Select a valid GA4 property ID"));
  return id;
}
function pageToken(value) {
  if (value == null || value === "") return "";
  if (typeof value !== "string" || value.length > 2000 || !/^[A-Za-z0-9_+\/=.-]+$/.test(value)) throw new Error(lang("分页令牌无效", "Invalid page token"));
  return value;
}
function bodyJSON(value) {
  if (typeof value !== "string" || value.length > 50000) throw new Error(lang("请求 JSON 无效或过长", "Invalid or oversized request JSON"));
  var body = JSON.parse(value);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error(lang("请求 JSON 必须是对象", "Request JSON must be an object"));
  return body;
}
function query(values) {
  var parts = [];
  for (var key in values) if (Object.prototype.hasOwnProperty.call(values, key) && values[key] != null && values[key] !== "") {
    parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(values[key])));
  }
  return parts.length ? "?" + parts.join("&") : "";
}
function request(base, method, path, body) {
  var input = {method:method, url:base + path, auth:"oauth", headers:{Accept:"application/json"}};
  if (body !== undefined) { input.headers["Content-Type"] = "application/json"; input.body = JSON.stringify(body); }
  var response;
  try { response = JSON.parse(host.request(JSON.stringify(input))); }
  catch (error) { return fail(lang("GA4 请求失败；请检查授权与网络权限", "GA4 request failed; check authorization and network access")); }
  var data;
  try { data = JSON.parse(response.body || "{}"); }
  catch (_) { return fail(lang("GA4 返回了无效数据", "GA4 returned invalid data"), response.status); }
  if (response.status < 200 || response.status >= 300) {
    var detail = data.error && (data.error.message || data.error.status);
    return fail(response.status === 401 ? lang("GA4 授权已失效，请重新连接", "GA4 authorization expired; reconnect") :
      response.status === 403 ? lang("GA4 权限不足或已达到限额", "GA4 permission denied or quota exceeded") :
      detail || lang("GA4 请求失败", "GA4 request failed"), response.status);
  }
  return {ok:true, data:data};
}
function tool(fn) { return function(raw) { try { return JSON.stringify(fn(JSON.parse(raw || "{}"))); } catch (error) { return JSON.stringify(fail(error.message)); } }; }
function compact(data, maxRows) {
  if (Array.isArray(data.rows) && data.rows.length > maxRows) {
    var copy = {};
    for (var key in data) copy[key] = data[key];
    copy.rows = data.rows.slice(0, maxRows);
    copy.returned_rows = copy.rows.length;
    copy.truncated = true;
    return copy;
  }
  return data;
}
function report(a, kind) {
  var id = property(a.property_id), body = bodyJSON(a.request_json);
  var methods = {
    report:[GA4_DATA, "v1beta", "runReport"],
    realtime:[GA4_DATA, "v1beta", "runRealtimeReport"],
    pivot:[GA4_DATA, "v1beta", "runPivotReport"],
    batch_reports:[GA4_DATA, "v1beta", "batchRunReports"],
    batch_pivots:[GA4_DATA, "v1beta", "batchRunPivotReports"],
    compatibility:[GA4_DATA, "v1beta", "checkCompatibility"],
    funnel:[GA4_DATA, "v1alpha", "runFunnelReport"],
    access:[GA4_ADMIN, "v1beta", "runAccessReport"]
  };
  var spec = methods[kind];
  if (!spec) throw new Error(lang("不支持的报表类型", "Unsupported report kind"));
  // Keep tool results and quota use bounded. Larger reports can be paged with offset.
  if (kind === "batch_reports" || kind === "batch_pivots") {
    if (!Array.isArray(body.requests) || body.requests.length < 1 || body.requests.length > 5) throw new Error(lang("批量报表须包含 1–5 个请求", "Batch must contain 1–5 requests"));
    body.requests.forEach(function(item) { if (item.limit == null || Number(item.limit) > 100) item.limit = "100"; });
  } else if (kind !== "compatibility") {
    if (body.limit == null || Number(body.limit) > 100) body.limit = "100";
    if (!Number.isInteger(Number(body.limit)) || Number(body.limit) < 1) throw new Error(lang("报表行数无效", "Invalid report limit"));
  }
  var result = request(spec[0], "POST", "/" + spec[1] + "/properties/" + id + ":" + spec[2], body);
  if (!result.ok) return result;
  if (kind === "batch_reports" || kind === "batch_pivots") {
    return {ok:true, reports:(result.data.reports || []).slice(0, 5).map(function(item) { return compact(item, 100); })};
  }
  return {ok:true, report:compact(result.data, 100)};
}
function safeAdminPath(value) {
  var resourcePath = /^(?:accountSummaries|accounts|properties)(?:\/[A-Za-z0-9_.:-]+)*$/;
  var accessBindingPath = /^(?:accounts|properties)\/[0-9]+\/accessBindings\/[A-Za-z0-9_-]+={0,2}$/;
  if (typeof value !== "string" || value.length > 300 || !(resourcePath.test(value) || accessBindingPath.test(value)) || value.indexOf("..") >= 0 || /measurementProtocolSecrets/i.test(value)) {
    throw new Error(lang("管理资源路径无效", "Invalid Admin resource path"));
  }
  return value;
}
function adminQuery(raw) {
  if (!raw) return {};
  var values = bodyJSON(raw);
  if (Object.keys(values).length > 20) throw new Error(lang("查询参数过多", "Too many query parameters"));
  for (var key in values) if (!/^[A-Za-z][A-Za-z0-9.]{0,79}$/.test(key) ||
      !["string", "number", "boolean"].includes(typeof values[key]) || String(values[key]).length > 2000) {
    throw new Error(lang("管理查询参数无效", "Invalid Admin query parameter"));
  }
  return values;
}

registerTool("list_properties", tool(function(a) {
  var size = Number(a.page_size || 50);
  if (!Number.isInteger(size) || size < 1 || size > 200) throw new Error(lang("每页数量须在 1–200 之间", "Page size must be 1–200"));
  var r = request(GA4_ADMIN, "GET", "/v1beta/accountSummaries" + query({pageSize:size, pageToken:pageToken(a.page_token)}));
  if (r.ok && !a.page_token) { try { cueboGa4Account(r.data); } catch (_) {} }
  return r.ok ? {ok:true, accounts:r.data.accountSummaries || [], next_page_token:r.data.nextPageToken || null} : r;
}));
registerTool("get_property", tool(function(a) { var r = request(GA4_ADMIN, "GET", "/v1beta/properties/" + property(a.property_id)); return r.ok ? {ok:true, property:r.data} : r; }));
registerTool("list_streams", tool(function(a) {
  var r = request(GA4_ADMIN, "GET", "/v1beta/properties/" + property(a.property_id) + "/dataStreams" + query({pageSize:50, pageToken:pageToken(a.page_token)}));
  return r.ok ? {ok:true, streams:r.data.dataStreams || [], next_page_token:r.data.nextPageToken || null} : r;
}));
registerTool("metadata", tool(function(a) {
  var r = request(GA4_DATA, "GET", "/v1beta/properties/" + property(a.property_id) + "/metadata");
  if (!r.ok) return r;
  var filter = String(a.search || "").toLowerCase().slice(0, 100);
  function selected(items) { return (items || []).filter(function(x) { return !filter || JSON.stringify(x).toLowerCase().indexOf(filter) >= 0; }).slice(0, 100); }
  return {ok:true, dimensions:selected(r.data.dimensions), metrics:selected(r.data.metrics), comparisons:selected(r.data.comparisons), filtered:!!filter};
}));
registerTool("run_report", tool(function(a) { return report(a, "report"); }));
registerTool("run_realtime", tool(function(a) { return report(a, "realtime"); }));
registerTool("run_pivot", tool(function(a) { return report(a, "pivot"); }));
registerTool("run_funnel", tool(function(a) { return report(a, "funnel"); }));
registerTool("batch_reports", tool(function(a) { return report(a, "batch_reports"); }));
registerTool("batch_pivots", tool(function(a) { return report(a, "batch_pivots"); }));
registerTool("check_compatibility", tool(function(a) { return report(a, "compatibility"); }));
registerTool("run_access_report", tool(function(a) { return report(a, "access"); }));
registerTool("run_account_access_report", tool(function(a) {
  var id = String(a.account_id || "");
  if (!/^[0-9]{1,20}$/.test(id)) throw new Error(lang("账号 ID 无效", "Invalid account ID"));
  var body = bodyJSON(a.request_json);
  if (body.limit == null || Number(body.limit) > 100) body.limit = "100";
  var r = request(GA4_ADMIN, "POST", "/v1alpha/accounts/" + id + ":runAccessReport", body);
  return r.ok ? {ok:true, report:compact(r.data, 100)} : r;
}));
registerTool("search_change_history", tool(function(a) {
  var id = String(a.account_id || "");
  if (!/^[0-9]{1,20}$/.test(id)) throw new Error(lang("账号 ID 无效", "Invalid account ID"));
  var r = request(GA4_ADMIN, "POST", "/v1alpha/accounts/" + id + ":searchChangeHistoryEvents", bodyJSON(a.request_json));
  return r.ok ? {ok:true, data:r.data} : r;
}));
registerTool("read_admin", tool(function(a) {
  var version = a.version === "v1alpha" ? "v1alpha" : "v1beta";
  var r = request(GA4_ADMIN, "GET", "/" + version + "/" + safeAdminPath(a.path) + query(adminQuery(a.query_json)));
  return r.ok ? {ok:true, data:r.data} : r;
}));
registerTool("read_data", tool(function(a) {
  var id = property(a.property_id), resource = String(a.resource || "");
  if (resource !== "propertyQuotasSnapshot" && !/^(?:audienceLists|audienceExports|recurringAudienceLists|reportTasks)(?:\/[A-Za-z0-9_-]+)?$/.test(resource)) throw new Error(lang("数据资源路径无效", "Invalid Data resource path"));
  var paging = resource !== "propertyQuotasSnapshot" && resource.indexOf("/") < 0 ? query({pageSize:50, pageToken:pageToken(a.page_token)}) : "";
  var version = a.version === "v1beta" ? "v1beta" : "v1alpha";
  var r = request(GA4_DATA, "GET", "/" + version + "/properties/" + id + "/" + resource + paging);
  return r.ok ? {ok:true, data:r.data} : r;
}));
registerTool("query_data", tool(function(a) {
  var id = property(a.property_id), resource = String(a.resource || "");
  if (!/^(?:audienceLists|audienceExports|reportTasks)\/[A-Za-z0-9_-]+:query$/.test(resource)) throw new Error(lang("查询资源路径无效", "Invalid query resource path"));
  var version = a.version === "v1beta" ? "v1beta" : "v1alpha";
  var r = request(GA4_DATA, "POST", "/" + version + "/properties/" + id + "/" + resource, bodyJSON(a.request_json));
  return r.ok ? {ok:true, data:compact(r.data, 100)} : r;
}));
registerTool("mutate_data", tool(function(a) {
  var id = property(a.property_id), resource = String(a.resource || ""), method = String(a.method || "").toUpperCase();
  if (!/^(?:audienceLists|audienceExports|recurringAudienceLists|reportTasks)(?:\/[A-Za-z0-9_-]+)?$/.test(resource) ||
      ["POST", "PATCH", "DELETE"].indexOf(method) < 0) throw new Error(lang("数据资源写入无效", "Invalid Data resource mutation"));
  var version = a.version === "v1beta" ? "v1beta" : "v1alpha";
  var body = method === "DELETE" ? undefined : bodyJSON(a.body_json);
  var r = request(GA4_DATA, method, "/" + version + "/properties/" + id + "/" + resource, body);
  return r.ok ? {ok:true, data:r.data} : r;
}));
registerTool("mutate_admin", tool(function(a) {
  var method = String(a.method || "").toUpperCase();
  if (["POST", "PATCH", "PUT", "DELETE"].indexOf(method) < 0) throw new Error(lang("写入方法无效", "Invalid write method"));
  var path = safeAdminPath(a.path), version = a.version === "v1alpha" ? "v1alpha" : "v1beta";
  if (/^(?:accounts|properties)\/[0-9]+:runAccessReport$/.test(path) || /:searchChangeHistoryEvents$/.test(path) ||
      /:provisionAccountTicket$/.test(path) || /:submitUserDeletion$/.test(path)) {
    throw new Error(lang("此操作不属于可配置资源写入", "This operation is not a supported configuration mutation"));
  }
  if (method === "DELETE" && /^(?:accounts|properties)\/[0-9]+$/.test(path)) {
    throw new Error(lang("不支持删除整个 GA4 账号或属性", "Deleting an entire account or property is unsupported"));
  }
  var body = a.body_json ? bodyJSON(a.body_json) : undefined;
  if (method !== "DELETE" && body === undefined) throw new Error(lang("写入操作缺少 body_json", "Write operation requires body_json"));
  var r = request(GA4_ADMIN, method, "/" + version + "/" + path + query(adminQuery(a.query_json)), body);
  return r.ok ? {ok:true, data:r.data} : r;
}));
