var QBT_FILTERS = ["all", "downloading", "seeding", "completed", "stopped", "active", "inactive", "running", "stalled", "stalled_uploading", "stalled_downloading", "errored"];

function qbtText(zh, en) {
  return typeof host.language === "function" && String(host.language()).indexOf("en") === 0 ? en : zh;
}

function qbtInput(raw) {
  var value = JSON.parse(raw || "{}");
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("参数必须是对象");
  return value;
}

function qbtConfig() {
  var value = JSON.parse(host.config() || "{}");
  var base = typeof value.base_url === "string" ? value.base_url.trim().replace(/\/+$/, "") : "";
  var key = typeof value.api_key === "string" ? value.api_key.trim() : "";
  var match = /^(https?):\/\/([a-z0-9.-]+|\[[0-9a-f:]+\])(?::([0-9]{1,5}))?(\/[-a-zA-Z0-9._~/]*)?$/i.exec(base);
  if (!match || base.indexOf("/../") >= 0 || /\/\.\.?$/.test(base)) {
    throw new Error("Web UI 地址无效，请填写完整的 HTTP/HTTPS 地址，不要包含账号、查询参数或片段");
  }
  var port = match[3] ? Number(match[3]) : 0;
  if (port > 65535 || (match[3] && port < 1)) throw new Error("Web UI 端口无效");
  var hostname = match[2].toLowerCase();
  if (match[1].toLowerCase() === "http" && !qbtLocalHost(hostname)) {
    throw new Error("公网 Web UI 请使用 HTTPS；HTTP 只允许局域网或 VPN 地址");
  }
  if (!/^qbt_[A-Za-z0-9]{28}$/.test(key)) throw new Error("请配置 qBittorrent 5.2+ 的 32 位 API Key");
  return {base:base, origin:match[1].toLowerCase() + "://" + match[2] + (match[3] ? ":" + match[3] : ""), key:key};
}

function qbtLocalHost(host) {
  if (host === "localhost" || host.slice(-6) === ".local" || host.indexOf(".") < 0) return true;
  if (host.charAt(0) === "[") return /^\[(?:fc|fd|fe80|::1)/i.test(host);
  var octets = host.split(".").map(Number);
  if (octets.length !== 4 || octets.some(function(n) { return !isFinite(n) || n < 0 || n > 255 || Math.floor(n) !== n; })) return false;
  return octets[0] === 10 || octets[0] === 127 || octets[0] === 192 && octets[1] === 168 ||
    octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31 ||
    octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127;
}

function qbtError(error) {
  return String(error && error.message || error).replace(/qbt_[A-Za-z0-9]{28}/g, "[redacted]").slice(0, 240);
}

function qbtTool(fn) {
  return function(raw) {
    try { return JSON.stringify(fn(qbtInput(raw))); }
    catch (error) { return JSON.stringify({ok:false, error:qbtError(error)}); }
  };
}

function qbtForm(fields) {
  return Object.keys(fields).map(function(key) {
    return encodeURIComponent(key) + "=" + encodeURIComponent(String(fields[key]));
  }).join("&");
}

function qbtRequest(method, path, body, contentType) {
  var config = qbtConfig();
  var request = {
    method:method,
    url:config.base + "/api/v2/" + path,
    headers:{Accept:"application/json", Authorization:"Bearer " + config.key,
      Origin:config.origin, Referer:config.origin}
  };
  if (body != null) {
    request.body = body;
    request.headers["Content-Type"] = contentType || "application/x-www-form-urlencoded";
  }
  var response = JSON.parse(host.request(JSON.stringify(request)));
  var raw = typeof response.body === "string" ? response.body.trim() : "";
  var payload = null;
  if (raw && (raw.charAt(0) === "{" || raw.charAt(0) === "[")) {
    try { payload = JSON.parse(raw); } catch (_) { throw new Error("qBittorrent 返回了无法解析的数据"); }
  }
  if (response.status < 200 || response.status >= 300 || /^fails\.?$/i.test(raw)) {
    var detail = payload && (payload.error || payload.message) || raw;
    if (response.status === 401 || response.status === 403) detail = "API Key 无效、权限不足或 Web UI 拒绝访问";
    throw new Error("qBittorrent 请求失败 (" + response.status + ")" + (detail ? ": " + String(detail).slice(0, 140) : ""));
  }
  return {status:response.status, data:payload, body:raw};
}

function qbtNumber(value, fallback, min, max, name) {
  if (value == null) return fallback;
  if (typeof value !== "number" || !isFinite(value) || Math.floor(value) !== value || value < min || value > max) {
    throw new Error(name + "无效");
  }
  return value;
}

function qbtHash(value) {
  if (typeof value !== "string" || !/^(?:[a-fA-F0-9]{40}|[a-fA-F0-9]{64})$/.test(value)) throw new Error("任务 hash 无效");
  return value.toLowerCase();
}

function qbtCategory(value, optional) {
  if (value == null && optional) return null;
  if (typeof value !== "string" || value.length > 100 || /[\r\n\x00-\x1f]/.test(value)) throw new Error("分类名称无效");
  return value.trim();
}

function qbtTorrent(item) {
  return {hash:item.hash, name:item.name, state:item.state, progress:item.progress,
    size:item.size, dlspeed:item.dlspeed, upspeed:item.upspeed, eta:item.eta,
    ratio:item.ratio, category:item.category, tags:item.tags, added_on:item.added_on,
    save_path:item.save_path};
}

function qbtList(params) {
  var data = qbtRequest("GET", "torrents/info?" + qbtForm(params)).data;
  if (!Array.isArray(data)) throw new Error("任务列表响应格式不正确");
  return data;
}

function qbtSingle(hash) {
  var matches = qbtList({hashes:hash});
  for (var i = 0; i < matches.length; i++) {
    if (String(matches[i].hash).toLowerCase() === hash) return matches[i];
  }
  return null;
}

function qbtCategories() {
  var data = qbtRequest("GET", "torrents/categories").data;
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("分类响应格式不正确");
  return data;
}

function qbtRequireCategory(name) {
  if (name && !Object.prototype.hasOwnProperty.call(qbtCategories(), name)) throw new Error("分类不存在，请先查询 categories");
}

function qbtRate(value) {
  var n = Number(value) || 0;
  if (n >= 1048576) return (Math.round(n / 104857.6) / 10) + " MiB/s";
  if (n >= 1024) return (Math.round(n / 102.4) / 10) + " KiB/s";
  return Math.round(n) + " B/s";
}

function qbtCard(title, children) {
  if (!host.ui) return false;
  var card = {id:"qbt" + Date.now().toString(36) + Math.floor(Math.random() * 100000).toString(36),
    title:title, components:[{id:"qbt-card",card:{children:children}}]};
  try { return JSON.parse(host.ui("show", JSON.stringify(card))).ok === true; }
  catch (_) { return false; }
}

function qbtSummaryCard(transfer, torrents) {
  var children = [
    {id:"heading",text:{text:qbtText("传输概览", "Transfer overview"),style:"PLUGIN_TEXT_STYLE_TITLE"}},
    {id:"download",text:{text:"↓ " + qbtRate(transfer.dl_info_speed),style:"PLUGIN_TEXT_STYLE_BODY"}},
    {id:"upload",text:{text:"↑ " + qbtRate(transfer.up_info_speed),style:"PLUGIN_TEXT_STYLE_BODY"}},
    {id:"connection",text:{text:qbtText("连接：", "Connection: ") + String(transfer.connection_status || "—"),style:"PLUGIN_TEXT_STYLE_CAPTION"}}
  ];
  torrents.slice(0, 5).forEach(function(item, index) {
    children.push({id:"task" + index,text:{text:String(item.name || "—").slice(0, 70) + " · " + Math.round((Number(item.progress) || 0) * 100) + "%",style:"PLUGIN_TEXT_STYLE_CAPTION"}});
  });
  return qbtCard(qbtText("qBittorrent 状态", "qBittorrent status"), children);
}

function qbtListCard(torrents) {
  var children = [{id:"heading",text:{text:qbtText("任务列表", "Torrents"),style:"PLUGIN_TEXT_STYLE_TITLE"}}];
  torrents.slice(0, 8).forEach(function(item, index) {
    children.push({id:"task" + index,text:{text:String(item.name || "—").slice(0, 65) + " · " + Math.round((Number(item.progress) || 0) * 100) + "% · " + String(item.state || "—"),style:"PLUGIN_TEXT_STYLE_BODY"}});
  });
  if (!torrents.length) children.push({id:"empty",text:{text:qbtText("没有符合条件的任务", "No matching torrents"),style:"PLUGIN_TEXT_STYLE_CAPTION"}});
  return qbtCard(qbtText("qBittorrent 任务", "qBittorrent torrents"), children);
}

registerTool("overview", qbtTool(function() {
  var transfer = qbtRequest("GET", "transfer/info").data;
  if (!transfer || typeof transfer !== "object") throw new Error("传输概览响应格式不正确");
  var active = qbtList({filter:"active", sort:"dlspeed", reverse:"true", limit:10});
  return {ok:true, connection_status:transfer.connection_status || null,
    download_bps:transfer.dl_info_speed, upload_bps:transfer.up_info_speed,
    downloaded_bytes:transfer.dl_info_data, uploaded_bytes:transfer.up_info_data,
    active_sample:active.map(qbtTorrent), active_sample_limit:10,
    shown:qbtSummaryCard(transfer, active)};
}));

registerTool("list_torrents", qbtTool(function(a) {
  var filter = a.filter == null ? "all" : String(a.filter);
  if (QBT_FILTERS.indexOf(filter) < 0) throw new Error("任务状态筛选无效");
  var category = qbtCategory(a.category, true);
  var keyword = a.keyword == null ? "" : String(a.keyword).trim();
  if (keyword.length > 100) throw new Error("查找文字过长");
  var limit = qbtNumber(a.limit, 20, 1, 50, "返回条数");
  var offset = qbtNumber(a.offset, 0, 0, 1000000, "起始位置");
  var params = {filter:filter, sort:keyword ? "name" : "added_on", reverse:keyword ? "false" : "true"};
  if (category !== null) params.category = category;
  if (!keyword) {
    params.limit = limit;
    params.offset = offset;
    var page = qbtList(params).map(qbtTorrent);
    return {ok:true, torrents:page, offset:offset, next_offset:page.length === limit ? offset + page.length : null,
      shown:qbtListCard(page)};
  }
  var found = [];
  var scanned = 0;
  var next = null;
  var needle = keyword.toLowerCase();
  while (scanned < 500 && found.length < limit) {
    params.limit = 100;
    params.offset = offset + scanned;
    var batch = qbtList(params);
    for (var i = 0; i < batch.length; i++) {
      scanned++;
      if (String(batch[i].name || "").toLowerCase().indexOf(needle) >= 0) found.push(qbtTorrent(batch[i]));
      if (found.length === limit) { next = offset + scanned; break; }
    }
    if (found.length === limit || batch.length < 100) break;
  }
  if (next === null && scanned === 500) next = offset + scanned;
  return {ok:true, torrents:found, keyword:keyword, scanned:scanned, offset:offset, next_offset:next,
    scan_limit:500, shown:qbtListCard(found)};
}));

registerTool("torrent_details", qbtTool(function(a) {
  var hash = qbtHash(a.hash);
  var item = qbtSingle(hash);
  if (!item) throw new Error("任务不存在或已被删除");
  var details = qbtRequest("GET", "torrents/properties?" + qbtForm({hash:hash})).data;
  if (!details || typeof details !== "object") throw new Error("任务详情响应格式不正确");
  return {ok:true, torrent:qbtTorrent(item), properties:{save_path:details.save_path,
    creation_date:details.creation_date, seeding_time:details.seeding_time,
    peers:details.peers, peers_total:details.peers_total,
    seeds:details.seeds, seeds_total:details.seeds_total,
    share_ratio:details.share_ratio, time_elapsed:details.time_elapsed,
    total_downloaded:details.total_downloaded, total_uploaded:details.total_uploaded}};
}));

registerTool("categories", qbtTool(function() {
  var data = qbtCategories();
  return {ok:true, categories:Object.keys(data).sort().map(function(name) {
    return {name:name, save_path:data[name] && data[name].savePath || ""};
  })};
}));

function qbtAddURL(value) {
  if (typeof value !== "string" || value.length > 4096 || /[\s\x00-\x1f]/.test(value)) throw new Error("磁力链接或种子 URL 无效");
  if (/^magnet:\?/.test(value)) {
    if (!/[?&]xt=urn:(?:btih|btmh):/i.test(value)) throw new Error("磁力链接缺少 BT 信息哈希");
    return value;
  }
  if (!/^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?\//i.test(value) || /@/.test(value.split("/")[2])) {
    throw new Error("请填写单个 magnet 链接或 HTTP/HTTPS 种子 URL");
  }
  return value;
}

function qbtMultipart(fields) {
  var boundary = "cueboqbt" + Date.now().toString(36) + Math.floor(Math.random() * 1000000).toString(36);
  var body = "";
  Object.keys(fields).forEach(function(name) {
    body += "--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"\r\n\r\n" + fields[name] + "\r\n";
  });
  return {body:body + "--" + boundary + "--\r\n", contentType:"multipart/form-data; boundary=" + boundary};
}

registerTool("add_torrent", qbtTool(function(a) {
  var url = qbtAddURL(a.url);
  var category = qbtCategory(a.category, true);
  if (category) qbtRequireCategory(category);
  var fields = {urls:url};
  if (category) fields.category = category;
  var multipart = qbtMultipart(fields);
  var response = qbtRequest("POST", "torrents/add", multipart.body, multipart.contentType);
  var result = response.data || {};
  var hasCounts = typeof result.success_count === "number" || typeof result.pending_count === "number";
  var success = Number(result.success_count) || 0;
  var pending = Number(result.pending_count) || 0;
  return {ok:true, accepted:hasCounts ? success + pending > 0 : true, status:response.status,
    success_count:hasCounts ? success : null, pending_count:hasCounts ? pending : null,
    failure_count:typeof result.failure_count === "number" ? result.failure_count : null,
    added_torrent_ids:Array.isArray(result.added_torrent_ids) ? result.added_torrent_ids.slice(0, 10) : [],
    note:qbtText("API 已处理添加请求；请重新查询任务确认下载状态。", "The API processed the add request; query torrents to confirm download state.")};
}));

function qbtChangeState(a, operation) {
  var hash = qbtHash(a.hash);
  var before = qbtSingle(hash);
  if (!before) throw new Error("任务不存在或已被删除");
  qbtRequest("POST", "torrents/" + operation, qbtForm({hashes:hash}));
  var after = null;
  var verificationError = null;
  try { after = qbtSingle(hash); } catch (error) { verificationError = qbtError(error); }
  var state = after && String(after.state || "") || null;
  var stopped = state && (/^stopped/i.test(state) || /^paused/i.test(state));
  return {ok:true, accepted:true, hash:hash, name:before.name,
    verified:state ? operation === "stop" ? !!stopped : !stopped : false,
    observed_state:state, verification_error:verificationError};
}

registerTool("stop_torrent", qbtTool(function(a) { return qbtChangeState(a, "stop"); }));
registerTool("start_torrent", qbtTool(function(a) { return qbtChangeState(a, "start"); }));

registerTool("set_category", qbtTool(function(a) {
  var hash = qbtHash(a.hash);
  var category = qbtCategory(a.category, false);
  var before = qbtSingle(hash);
  if (!before) throw new Error("任务不存在或已被删除");
  qbtRequireCategory(category);
  qbtRequest("POST", "torrents/setCategory", qbtForm({hashes:hash, category:category}));
  var after = null;
  var verificationError = null;
  try { after = qbtSingle(hash); } catch (error) { verificationError = qbtError(error); }
  return {ok:true, accepted:true, hash:hash, name:before.name, category:category,
    verified:!!after && after.category === category, observed_category:after && after.category,
    verification_error:verificationError};
}));

function qbtRemove(a, deleteFiles) {
  var hash = qbtHash(a.hash);
  var before = qbtSingle(hash);
  if (!before) throw new Error("任务不存在或已被删除");
  qbtRequest("POST", "torrents/delete", qbtForm({hashes:hash, deleteFiles:deleteFiles ? "true" : "false"}));
  var after = null;
  var verificationError = null;
  try { after = qbtSingle(hash); } catch (error) { verificationError = qbtError(error); }
  return {ok:true, accepted:true, hash:hash, name:before.name, delete_files_requested:deleteFiles,
    task_removed_verified:!verificationError && after === null,
    files_deleted_verified:false, verification_error:verificationError};
}

registerTool("remove_torrent", qbtTool(function(a) { return qbtRemove(a, false); }));
registerTool("remove_with_files", qbtTool(function(a) { return qbtRemove(a, true); }));
