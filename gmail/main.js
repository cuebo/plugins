var GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

function language(zh, en) { return /^en(?:-|$)/i.test(host.language ? host.language() : "zh-Hans") ? en : zh; }
function fail(message, status) { return {ok:false, status:status || 0, error:String(message).slice(0, 300)}; }
function text(value, label, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(label + language("无效", " is invalid"));
  return value.trim();
}
function id(value) { return text(value, language("ID", "ID"), 200).replace(/[^A-Za-z0-9_-]/g, function() { throw new Error(language("ID 无效", "Invalid ID")); }); }
function optional(value, max) { if (value == null || value === "") return ""; return text(value, language("参数", "Parameter"), max); }
function query(params) { var out = []; for (var key in params) if (params[key] != null && params[key] !== "") out.push(encodeURIComponent(key) + "=" + encodeURIComponent(String(params[key]))); return out.length ? "?" + out.join("&") : ""; }
function request(method, path, payload) {
  var input = {method:method, url:GMAIL_API + path, auth:"oauth", headers:{Accept:"application/json"}};
  if (payload !== undefined) { input.headers["Content-Type"] = "application/json"; input.body = JSON.stringify(payload); }
  var response;
  try { response = JSON.parse(host.request(JSON.stringify(input))); }
  catch (_) { return fail(language("Gmail 连接失败；请检查授权和网络权限", "Gmail request failed; check authorization and network access")); }
  var data = {};
  try { data = JSON.parse(response.body || "{}"); } catch (_) { return fail(language("Gmail 返回了无效数据", "Gmail returned invalid data"), response.status); }
  if (response.status < 200 || response.status >= 300) {
    var error = data.error && (data.error.message || data.error.status);
    return fail(response.status === 401 ? language("Gmail 授权已过期，请重新连接", "Gmail authorization expired; reconnect") :
      response.status === 403 ? language("Gmail 权限不足或已达到限额", "Gmail permission denied or quota exceeded") :
      error || language("Gmail 请求失败", "Gmail request failed"), response.status);
  }
  return {ok:true, data:data};
}
function tool(fn) { return function(raw) { try { return JSON.stringify(fn(JSON.parse(raw || "{}"))); } catch (error) { return JSON.stringify(fail(error.message)); } }; }
function headers(items) {
  var result = {};
  (items || []).forEach(function(item) { var key = String(item.name || "").toLowerCase(); if (["from","to","cc","bcc","subject","date","reply-to","message-id"].indexOf(key) >= 0) result[key] = item.value; });
  return result;
}
function decode64(value) {
  if (!value) return "";
  var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  var bits = 0, acc = 0, output = "";
  for (var i = 0; i < value.length; i++) {
    var n = alphabet.indexOf(value.charAt(i)); if (n < 0) continue;
    acc = (acc << 6) | n; bits += 6;
    if (bits >= 8) { bits -= 8; output += "%" + ("0" + ((acc >> bits) & 255).toString(16)).slice(-2); }
  }
  try { return decodeURIComponent(output); } catch (_) { return language("内容不是 UTF-8 文本", "Content is not UTF-8 text"); }
}
function encode64(value) {
  var bytes = unescape(encodeURIComponent(value)), alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  var output = "", i;
  for (i = 0; i < bytes.length; i += 3) {
    var a = bytes.charCodeAt(i), b = i + 1 < bytes.length ? bytes.charCodeAt(i + 1) : 0, c = i + 2 < bytes.length ? bytes.charCodeAt(i + 2) : 0;
    var n = (a << 16) | (b << 8) | c;
    output += alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63];
    if (i + 1 < bytes.length) output += alphabet[(n >>> 6) & 63];
    if (i + 2 < bytes.length) output += alphabet[n & 63];
  }
  return output;
}
function parts(payload, collected) {
  collected = collected || {plain:[], html:[], attachments:[]};
  if (!payload) return collected;
  var body = payload.body || {};
  if (payload.filename && body.attachmentId) collected.attachments.push({id:body.attachmentId, filename:payload.filename, mime_type:payload.mimeType, size:body.size});
  else if (body.data && (payload.mimeType === "text/plain" || payload.mimeType === "text/html")) {
    var target = payload.mimeType === "text/plain" ? collected.plain : collected.html;
    target.push(decode64(body.data).slice(0, 20000));
  }
  (payload.parts || []).forEach(function(part) { parts(part, collected); });
  return collected;
}
function compact(message, full) {
  var result = {id:message.id, thread_id:message.threadId, labels:message.labelIds || [], snippet:message.snippet || "", date:message.internalDate || null};
  if (message.payload) {
    result.headers = headers(message.payload.headers);
    if (full) { var body = parts(message.payload), limit = typeof full === "number" ? full : 30000; result.text = body.plain.join("\n").slice(0, limit); result.html = body.html.join("\n").slice(0, limit); result.attachments = body.attachments; }
  }
  return result;
}
function list(path, key, a) {
  var page = optional(a.page_token, 500);
  var max = Number(a.limit || 20); if (!Number.isInteger(max) || max < 1 || max > 50) throw new Error(language("数量须在 1–50 之间", "Limit must be 1–50"));
  var response = request("GET", path + query({q:optional(a.query, 500), labelIds:optional(a.label_id, 200), maxResults:max, pageToken:page, includeSpamTrash:a.include_spam_trash === true ? "true" : ""}));
  if (!response.ok) return response;
  return {ok:true, items:response.data[key] || [], next_page_token:response.data.nextPageToken || null, result_size_estimate:response.data.resultSizeEstimate || 0};
}
function addresses(value) {
  var lines = Array.isArray(value) ? value : [value];
  if (!lines.length || lines.length > 20) throw new Error(language("收件人数量无效", "Invalid recipient count"));
  return lines.map(function(item) {
    var mail = text(item, language("邮件地址", "Email address"), 254);
    if (!/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(mail)) throw new Error(language("邮件地址无效", "Invalid email address"));
    return mail;
  }).join(", ");
}
function rawMail(a) {
  var to = addresses(a.to), subject = text(a.subject, language("主题", "Subject"), 998);
  var body = typeof a.body === "string" && a.body.length <= 100000 ? a.body : null;
  if (body === null) throw new Error(language("正文无效或过长", "Invalid or oversized body"));
  if (/[\r\n]/.test(subject)) throw new Error(language("主题不能包含换行", "Subject cannot contain line breaks"));
  var lines = ["To: " + to, "Subject: " + subject, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit"];
  if (a.cc) lines.push("Cc: " + addresses(a.cc));
  if (a.bcc) lines.push("Bcc: " + addresses(a.bcc));
  if (a.reply_to_message_id) {
    var messageID = text(a.reply_to_message_id, "Message-ID", 500);
    if (!/^<[^<>\r\n]+>$/.test(messageID)) throw new Error("Invalid Message-ID");
    lines.push("In-Reply-To: " + messageID, "References: " + messageID);
  }
  return encode64(lines.join("\r\n") + "\r\n\r\n" + body);
}
function mailPayload(a) { var message = {raw:rawMail(a)}; if (a.thread_id) message.threadId = id(a.thread_id); return message; }
function labelChanges(a) {
  var allowed = ["INBOX","UNREAD","STARRED","IMPORTANT","TRASH","SPAM"];
  function ids(values) { if (!Array.isArray(values) || values.length > 20) throw new Error(language("标签列表无效", "Invalid label list")); return values.map(function(x) { var value = id(x); if (allowed.indexOf(value) < 0 && !/^Label_[A-Za-z0-9]+$/.test(value)) throw new Error(language("标签 ID 无效", "Invalid label ID")); return value; }); }
  return {addLabelIds:ids(a.add || []), removeLabelIds:ids(a.remove || [])};
}

registerTool("profile", tool(function() { var r = request("GET", "/profile"); return r.ok ? {ok:true, email:r.data.emailAddress, messages_total:r.data.messagesTotal, threads_total:r.data.threadsTotal} : r; }));
registerTool("search_messages", tool(function(a) { return list("/messages", "messages", a); }));
registerTool("search_threads", tool(function(a) { return list("/threads", "threads", a); }));
registerTool("read_message", tool(function(a) { var r = request("GET", "/messages/" + id(a.message_id) + "?format=full"); return r.ok ? {ok:true, message:compact(r.data, true)} : r; }));
registerTool("read_thread", tool(function(a) { var r = request("GET", "/threads/" + id(a.thread_id) + "?format=full"); return r.ok ? {ok:true, id:r.data.id, messages:(r.data.messages || []).slice(0, 40).map(function(x) { return compact(x, 6000); }), truncated:(r.data.messages || []).length > 40} : r; }));
registerTool("read_attachment_text", tool(function(a) {
  var r = request("GET", "/messages/" + id(a.message_id) + "/attachments/" + id(a.attachment_id));
  if (!r.ok) return r;
  if (r.data.size > 150000) return fail(language("附件过大，无法作为文本读取", "Attachment too large to read as text"));
  return {ok:true, text:decode64(r.data.data).slice(0, 100000), size:r.data.size};
}));
registerTool("send_message", tool(function(a) { var r = request("POST", "/messages/send", {raw:rawMail(a), threadId:a.thread_id ? id(a.thread_id) : undefined}); return r.ok ? {ok:true, id:r.data.id, thread_id:r.data.threadId} : r; }));
registerTool("list_drafts", tool(function(a) { var max = Number(a.limit || 20); if (!Number.isInteger(max) || max < 1 || max > 50) throw new Error(language("数量须在 1–50 之间", "Limit must be 1–50")); var r = request("GET", "/drafts" + query({maxResults:max, pageToken:optional(a.page_token, 500)})); return r.ok ? {ok:true, drafts:r.data.drafts || [], next_page_token:r.data.nextPageToken || null} : r; }));
registerTool("create_draft", tool(function(a) { var r = request("POST", "/drafts", {message:mailPayload(a)}); return r.ok ? {ok:true, draft_id:r.data.id} : r; }));
registerTool("update_draft", tool(function(a) { var r = request("PUT", "/drafts/" + id(a.draft_id), {id:id(a.draft_id), message:mailPayload(a)}); return r.ok ? {ok:true, draft_id:r.data.id} : r; }));
registerTool("send_draft", tool(function(a) { var r = request("POST", "/drafts/send", {id:id(a.draft_id)}); return r.ok ? {ok:true, id:r.data.id, thread_id:r.data.threadId} : r; }));
registerTool("delete_draft", tool(function(a) { var r = request("DELETE", "/drafts/" + id(a.draft_id)); return r.ok ? {ok:true, deleted:true} : r; }));
registerTool("list_labels", tool(function() { var r = request("GET", "/labels"); return r.ok ? {ok:true, labels:(r.data.labels || []).map(function(x) { return {id:x.id, name:x.name, type:x.type}; })} : r; }));
registerTool("create_label", tool(function(a) { var r = request("POST", "/labels", {name:text(a.name, language("标签名称", "Label name"), 225), labelListVisibility:"labelShow", messageListVisibility:"show"}); return r.ok ? {ok:true, label:r.data} : r; }));
registerTool("rename_label", tool(function(a) { var label = id(a.label_id); if (!/^Label_[A-Za-z0-9]+$/.test(label)) throw new Error(language("只能修改自定义标签", "Only custom labels can be renamed")); var r = request("PATCH", "/labels/" + label, {name:text(a.name, language("标签名称", "Label name"), 225)}); return r.ok ? {ok:true, label:r.data} : r; }));
registerTool("delete_label", tool(function(a) { var label = id(a.label_id); if (!/^Label_[A-Za-z0-9]+$/.test(label)) throw new Error(language("只能删除自定义标签", "Only custom labels can be deleted")); var r = request("DELETE", "/labels/" + label); return r.ok ? {ok:true, deleted:true} : r; }));
registerTool("modify_message", tool(function(a) { var r = request("POST", "/messages/" + id(a.message_id) + "/modify", labelChanges(a)); return r.ok ? {ok:true, message:compact(r.data, false)} : r; }));
registerTool("modify_thread", tool(function(a) { var r = request("POST", "/threads/" + id(a.thread_id) + "/modify", labelChanges(a)); return r.ok ? {ok:true, thread_id:r.data.id} : r; }));
registerTool("trash_message", tool(function(a) { var r = request("POST", "/messages/" + id(a.message_id) + "/trash"); return r.ok ? {ok:true, message:compact(r.data, false)} : r; }));
registerTool("untrash_message", tool(function(a) { var r = request("POST", "/messages/" + id(a.message_id) + "/untrash"); return r.ok ? {ok:true, message:compact(r.data, false)} : r; }));
