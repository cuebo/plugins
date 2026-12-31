// Optional public account metadata. Uses only the existing plugin host APIs.
var cueboAccountInfo = (function () {
  var key = "cuebo_account_info", lastPublished = null;
  function text(value) {
    if (typeof value === "number" && isFinite(value)) value = String(value);
    if (typeof value !== "string") return "";
    return value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 256);
  }
  function allowed(value) {
    return !/(token|password|secret|credential|authorization|cookie|private.?key|api.?key|密码|密钥|令牌|凭据)/i.test(String(value));
  }
  function clean(value) {
    var result = {}, names = ["displayName", "username", "email", "accountID", "organization", "workspace"];
    if (!value || typeof value !== "object") return null;
    names.forEach(function (name) { var v = text(value[name]); if (v) result[name] = v; });
    var seen = {}, fields = [];
    (Array.isArray(value.fields) ? value.fields : []).forEach(function (field) {
      if (!field || fields.length >= 12) return;
      var id = text(field.id), label = text(field.label), v = text(field.value);
      if (!id || !label || !v || seen[id] || !allowed(id) || !allowed(label)) return;
      seen[id] = true; fields.push({id: id, label: label, value: v});
    });
    if (fields.length) result.fields = fields;
    while (fields.length && encodeURIComponent(JSON.stringify(result)).replace(/%[0-9A-F]{2}/gi, "x").length > 16000) {
      fields.pop(); if (!fields.length) delete result.fields;
    }
    return Object.keys(result).length ? result : null;
  }
  function publish(value) {
    var info = clean(value);
    if (!info) return null;
    try {
      var encoded = JSON.stringify(info);
      if (encoded !== lastPublished && typeof host !== "undefined" && typeof host.storage === "function") {
        host.storage("put", key, encoded); lastPublished = encoded;
      }
    } catch (_) { /* Account display must not change the business operation's result. */ }
    return info;
  }
  function clear() {
    lastPublished = null;
    try { if (typeof host !== "undefined" && typeof host.storage === "function") host.storage("delete", key, ""); } catch (_) {}
  }
  function lang(zh, en) {
    try { return typeof host.language === "function" && /^en(?:-|$)/i.test(host.language()) ? en : zh; } catch (_) { return zh; }
  }
  function unavailable() { return {ok: false, error: lang("暂时无法读取当前账号，请检查授权；其他插件功能不受影响", "Current account unavailable; check authorization. Other plugin features remain available.")}; }
  function read() {
    try {
      var answer = typeof cueboRefreshAccountInfo === "function" ? cueboRefreshAccountInfo() : null;
      return answer && answer.ok === true && answer.account ? {ok: true, account: clean(answer.account)} : unavailable();
    } catch (_) { return unavailable(); }
  }
  function configured() {
    clear();
    var result = read();
    return JSON.stringify({ok: true, account_info_available: result.ok === true});
  }
  return {publish: publish, clear: clear, clean: clean, lang: lang, read: read, configured: configured};
}());
