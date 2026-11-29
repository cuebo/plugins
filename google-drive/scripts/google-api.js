// Copied into each Google plugin as scripts/google-api.js by sync-google-api.py.
var GoogleAPI = (function () {
  function lang(zh, en) { return host.language && host.language().indexOf("zh") === 0 ? zh : en; }
  function fail(message, status) { return {ok:false, error:String(message), status:status || undefined}; }
  function text(value, label, max) {
    if (typeof value !== "string" || !value.trim() || value.length > max || /[\r\n]/.test(value))
      throw new Error(lang(label + "无效", "Invalid " + label));
    return value.trim();
  }
  function id(value, label) {
    var result = text(value, label, 256);
    return encodeURIComponent(result);
  }
  function number(value, fallback, min, max) {
    var result = value == null || value === "" ? fallback : Number(value);
    if (!Number.isInteger(result) || result < min || result > max)
      throw new Error(lang("数量超出范围", "Number is out of range"));
    return result;
  }
  function json(value, label, max) {
    if (typeof value !== "string" || value.length > (max || 60000))
      throw new Error(lang(label + "不是有效 JSON", "Invalid " + label + " JSON"));
    var parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error(lang(label + "须是 JSON 对象", label + " must be a JSON object"));
    return parsed;
  }
  function query(params) {
    var parts = [];
    Object.keys(params || {}).forEach(function (key) {
      var value = params[key];
      if (value === undefined || value === null || value === "") return;
      if (!/^[A-Za-z][A-Za-z0-9_.]*$/.test(key) || typeof value === "object")
        throw new Error(lang("查询参数无效", "Invalid query parameter"));
      parts.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(value)));
    });
    return parts.length ? "?" + parts.join("&") : "";
  }
  function request(base, method, path, params, body) {
    var input = {method:method, url:base + path + query(params), auth:"oauth", headers:{Accept:"application/json"}};
    if (body !== undefined) { input.headers["Content-Type"] = "application/json"; input.body = JSON.stringify(body); }
    var response;
    try { response = JSON.parse(host.request(JSON.stringify(input))); }
    catch (_) { return fail(lang("请求失败，请检查连接", "Request failed; check the connection")); }
    var data;
    try { data = response.body ? JSON.parse(response.body) : {}; }
    catch (_) { return fail(lang("服务返回了无效数据", "Service returned invalid data"), response.status); }
    if (response.status < 200 || response.status >= 300) {
      var detail = data.error && (data.error.message || data.error.status || data.error);
      return fail(response.status === 401 ? lang("授权已过期，请重新连接", "Authorization expired; reconnect") :
        response.status === 403 ? lang("权限不足或已达到限额", "Permission denied or quota exceeded") :
        detail || lang("Google 请求失败", "Google request failed"), response.status);
    }
    return {ok:true, data:data};
  }
  function tool(fn) {
    return function(raw) {
      try { return JSON.stringify(fn(JSON.parse(raw || "{}"))); }
      catch (error) { return JSON.stringify(fail(error.message)); }
    };
  }
  function page(value) {
    if (!value) return "";
    return text(value, "page token", 2000);
  }
  return {lang:lang, fail:fail, text:text, id:id, number:number, json:json, query:query, request:request, tool:tool, page:page};
})();
