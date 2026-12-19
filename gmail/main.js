var GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";

function language(zh, en) { return /^en(?:-|$)/i.test(host.language ? host.language() : "zh-Hans") ? en : zh; }
function fail(message, status) { return {ok:false, status:status || 0, error:String(message).slice(0, 300)}; }
function text(value, label, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(label + language("无效", " is invalid"));
  return value.trim();
}
function id(value) { return text(value, language("ID", "ID"), 200).replace(/[^A-Za-z0-9_-]/g, function() { throw new Error(language("ID 无效", "Invalid ID")); }); }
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
registerTool("send_message", tool(function(a) { var r = request("POST", "/messages/send", {raw:rawMail(a), threadId:a.thread_id ? id(a.thread_id) : undefined}); return r.ok ? {ok:true, id:r.data.id, thread_id:r.data.threadId} : r; }));
