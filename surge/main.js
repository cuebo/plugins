function surgeArgs(raw) {
  var value = JSON.parse(raw || "{}");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("参数无效");
  return value;
}

function surgeConfig() {
  var config = JSON.parse(host.config() || "{}");
  var key = String(config.api_key || "").trim();
  if (!key) throw new Error("请先在 Surge 插件设置中填写 HTTP API Key");
  var port = String(config.port || "6171").trim();
  if (!/^[0-9]{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
    throw new Error("Surge HTTP API 端口无效");
  }
  return {key: key, port: port};
}

function surgeCall(method, path, body) {
  var config = surgeConfig();
  var request = {method: method, url: "http://127.0.0.1:" + config.port + path,
    headers: {"X-Key": config.key, "Accept": "application/json"}};
  if (method === "POST") {
    request.headers["Content-Type"] = "application/json";
    request.body = JSON.stringify(body || {});
  }
  var response = JSON.parse(host.request(JSON.stringify(request)));
  var data;
  try { data = JSON.parse(response.body || "{}"); }
  catch (_) { throw new Error("Surge 返回的数据不是 JSON"); }
  if (response.status < 200 || response.status >= 300) {
    var message = data && (data.error || data.message);
    throw new Error("Surge 请求失败（HTTP " + response.status + "）" + (message ? "：" + String(message).slice(0, 160) : ""));
  }
  try { if (method === "GET" && path === "/v1/outbound" && typeof cueboSurgeOutbound === "function" && cueboSurgeOutbound(data)) cueboSurgeAccount(config); } catch (_) {}
  return data;
}

function surgeText(value, label) {
  if (typeof value !== "string" || !value.trim() || value.length > 120) throw new Error(label + "无效");
  return value.trim();
}

function surgeFeature(value) {
  if (value !== "mitm" && value !== "scripting" && value !== "rewrite") throw new Error("功能名称无效");
  return value;
}

registerTool("status", function () {
  return JSON.stringify({outbound: surgeCall("GET", "/v1/outbound"),
    global: surgeCall("GET", "/v1/outbound/global"),
    policy_groups: surgeCall("GET", "/v1/policy_groups")});
});

registerTool("list_policy_groups", function () {
  return JSON.stringify(surgeCall("GET", "/v1/policy_groups"));
});

registerTool("list_modules", function () {
  return JSON.stringify(surgeCall("GET", "/v1/modules"));
});

registerTool("get_feature", function (raw) {
  var feature = surgeFeature(surgeArgs(raw).feature);
  return JSON.stringify({feature: feature, state: surgeCall("GET", "/v1/features/" + feature)});
});

registerTool("set_mode", function (raw) {
  var mode = surgeArgs(raw).mode;
  if (mode !== "rule" && mode !== "direct" && mode !== "proxy") throw new Error("出站模式无效");
  var before = surgeCall("GET", "/v1/outbound");
  if (before.mode === mode) return JSON.stringify({mode: mode, changed: false});
  surgeCall("POST", "/v1/outbound", {mode: mode});
  var after = surgeCall("GET", "/v1/outbound");
  if (after.mode !== mode) throw new Error("Surge 未确认模式切换成功");
  return JSON.stringify({mode: after.mode, changed: true});
});

registerTool("select_policy", function (raw) {
  var args = surgeArgs(raw);
  var group = surgeText(args.group_name, "策略组名称");
  var policy = surgeText(args.policy, "策略名称");
  var path = "/v1/policy_groups/select?group_name=" + encodeURIComponent(group);
  var before = surgeCall("GET", path);
  if (before.policy === policy) return JSON.stringify({group_name: group, policy: policy, changed: false});
  surgeCall("POST", "/v1/policy_groups/select", {group_name: group, policy: policy});
  var after = surgeCall("GET", path);
  if (after.policy !== policy) throw new Error("Surge 未确认策略切换成功");
  return JSON.stringify({group_name: group, policy: after.policy, changed: true});
});

registerTool("set_module", function (raw) {
  var args = surgeArgs(raw);
  var name = surgeText(args.name, "模块名称");
  if (typeof args.enabled !== "boolean") throw new Error("启用状态无效");
  var before = surgeCall("GET", "/v1/modules");
  if (!Array.isArray(before.available) || before.available.indexOf(name) < 0) throw new Error("Surge 中未找到该模块");
  if (Array.isArray(before.enabled) && (before.enabled.indexOf(name) >= 0) === args.enabled) {
    return JSON.stringify({name: name, enabled: args.enabled, changed: false});
  }
  var body = {}; body[name] = args.enabled;
  surgeCall("POST", "/v1/modules", body);
  var after = surgeCall("GET", "/v1/modules");
  if (!Array.isArray(after.enabled) || (after.enabled.indexOf(name) >= 0) !== args.enabled) {
    throw new Error("Surge 未确认模块状态已更新");
  }
  return JSON.stringify({name: name, enabled: args.enabled, changed: true});
});

registerTool("set_feature", function (raw) {
  var args = surgeArgs(raw);
  var feature = surgeFeature(args.feature);
  if (typeof args.enabled !== "boolean") throw new Error("启用状态无效");
  var path = "/v1/features/" + feature;
  var before = surgeCall("GET", path);
  if (before.enabled === args.enabled) return JSON.stringify({feature: feature, enabled: args.enabled, changed: false});
  surgeCall("POST", path, {enabled: args.enabled});
  var after = surgeCall("GET", path);
  if (after.enabled !== args.enabled) throw new Error("Surge 未确认功能状态已更新");
  return JSON.stringify({feature: feature, enabled: args.enabled, changed: true});
});
