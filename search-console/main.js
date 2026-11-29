var g = GoogleAPI;
var SEARCH = "https://www.googleapis.com/webmasters/v3";
var INSPECT = "https://searchconsole.googleapis.com/v1";
function site(value) {
  var result = g.text(value, "站点", 500);
  if (!/^sc-domain:[A-Za-z0-9.-]+$/.test(result) && !/^https?:\/\/[^\s?#]+\/$/.test(result))
    throw new Error(g.lang("站点须为 Search Console 属性地址", "Site must be a Search Console property URL"));
  return encodeURIComponent(result);
}
function targetURL(value) {
  var result = g.text(value, "网址", 2000);
  if (!/^https?:\/\/[^\s]+$/.test(result)) throw new Error(g.lang("网址无效", "Invalid URL"));
  return result;
}
function sitemap(value) { return encodeURIComponent(targetURL(value)); }
registerTool("list_sites", g.tool(function () {
  var r = g.request(SEARCH, "GET", "/sites");
  return r.ok ? {ok:true, sites:(r.data.siteEntry || []).slice(0, 200)} : r;
}));
registerTool("search_analytics", g.tool(function (a) {
  var body = g.json(a.request_json, "Search Analytics");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.startDate || "") || !/^\d{4}-\d{2}-\d{2}$/.test(body.endDate || ""))
    throw new Error(g.lang("起止日期须为 YYYY-MM-DD", "Dates must use YYYY-MM-DD"));
  body.rowLimit = g.number(body.rowLimit, 100, 1, 1000);
  var r = g.request(SEARCH, "POST", "/sites/" + site(a.site_url) + "/searchAnalytics/query", null, body);
  return r.ok ? {ok:true, rows:r.data.rows || [], response_aggregation_type:r.data.responseAggregationType || null,
    metadata:r.data.metadata || null} : r;
}));
registerTool("inspect_url", g.tool(function (a) {
  var r = g.request(INSPECT, "POST", "/urlInspection/index:inspect", null,
    {inspectionUrl:targetURL(a.inspection_url), siteUrl:decodeURIComponent(site(a.site_url)), languageCode:a.language || "en-US"});
  return r.ok ? {ok:true, result:r.data.inspectionResult || r.data} : r;
}));
registerTool("list_sitemaps", g.tool(function (a) {
  var r = g.request(SEARCH, "GET", "/sites/" + site(a.site_url) + "/sitemaps");
  return r.ok ? {ok:true, sitemaps:(r.data.sitemap || []).slice(0, 200)} : r;
}));
registerTool("submit_sitemap", g.tool(function (a) {
  var r = g.request(SEARCH, "PUT", "/sites/" + site(a.site_url) + "/sitemaps/" + sitemap(a.sitemap_url));
  return r.ok ? {ok:true, submitted:true} : r;
}));
registerTool("delete_sitemap", g.tool(function (a) {
  var r = g.request(SEARCH, "DELETE", "/sites/" + site(a.site_url) + "/sitemaps/" + sitemap(a.sitemap_url));
  return r.ok ? {ok:true, deleted:true} : r;
}));
