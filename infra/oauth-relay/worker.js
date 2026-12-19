const NOTION_REDIRECT = "https://oauth.myservers.plus/notion";
const NOTION_AUTHORIZE = "https://api.notion.com/v1/oauth/authorize";
const NOTION_TOKEN = "https://api.notion.com/v1/oauth/token";
const NOTION_VERSION = "2026-03-11";
const GMAIL_REDIRECT = "https://oauth.myservers.plus/gmail";
const GMAIL_AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
const GMAIL_TOKEN = "https://oauth2.googleapis.com/token";
const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const LEGACY_GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.labels";
const LEGACY_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
const GA4_REDIRECT = "https://oauth.myservers.plus/ga4";
const GA4_SCOPE = "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/analytics.edit https://www.googleapis.com/auth/analytics.manage.users";
const GOOGLE_SERVICES = Object.freeze({
  "search-console":"https://www.googleapis.com/auth/webmasters",
  "google-drive":"https://www.googleapis.com/auth/drive.file",
  "google-docs":"https://www.googleapis.com/auth/documents",
  "google-sheets":"https://www.googleapis.com/auth/spreadsheets",
  "google-tasks":"https://www.googleapis.com/auth/tasks",
  "google-calendar":"https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.freebusy",
});
// Account sign-in and two-step verification can take longer than ten minutes.
const MAX_AUTH_AGE_MS = 30 * 60 * 1000;
const LOCAL_REFRESH_SECONDS = 7 * 24 * 60 * 60;

const PAGE_STYLE = "body{font:16px -apple-system,BlinkMacSystemFont,sans-serif;max-width:46rem;margin:5rem auto;padding:0 24px;line-height:1.7;color:#202124}h1,h2{line-height:1.25}a{color:#1769d2}small{color:#62666a}nav a{margin-right:1rem}section{margin-top:2rem}";
const HOME_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cuebo — personal AI agents on iPhone</title><style>${PAGE_STYLE}</style><nav><a href="/">Cuebo</a><a href="/privacy">Privacy Policy / 隐私政策</a><a href="/support">Support / 支持</a></nav><main><h1>Cuebo</h1><p>Cuebo is an iPhone app for creating AI agents, choosing a model provider, and giving agents tools, Skills and plugins. Agents can work alone or collaborate in a group. Optional plugins connect Gmail, Google Analytics 4, Search Console, Drive, Docs, Sheets, Tasks, and Calendar. The GA4 plugin can query reports and configuration, and change settings or user access after your approval.</p><p>Connecting any Google plugin is optional. Cuebo requests access only when you choose to connect the corresponding plugin. The Gmail plugin sends email at your request after your approval. Drive access is limited to files created by Cuebo or individually authorized to it. Please review the <a href="/privacy">privacy policy</a> before connecting.</p><section lang="zh-CN"><h2>中文简介</h2><p>Cuebo 是 iPhone 上的 AI Agent 应用，可配置模型、能力、Skill 和插件，也支持多 Agent 群聊。可选插件支持 Gmail、Google Analytics 4、Search Console、云端硬盘、文档、表格、任务和日历；GA4 插件可查询报表与配置，修改配置或成员权限前需你确认。Gmail 插件按你的指令发送邮件，发送前需确认；云端硬盘仅访问 Cuebo 创建或你单独授权的文件。连接前请阅读<a href="/privacy">隐私政策</a>。</p></section><p><a href="https://apps.apple.com/app/id6826773106">View on the App Store</a> · <a href="/support">Contact support</a></p></main></html>`;
const PRIVACY_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cuebo Privacy Policy / 隐私政策</title><style>${PAGE_STYLE}</style><nav><a href="/">Cuebo</a><a href="/privacy">Privacy Policy / 隐私政策</a><a href="/support">Support / 支持</a></nav><main><h1>Cuebo Privacy Policy</h1><small>Updated December 20, 2026</small><p>Cuebo stores conversations, agent settings, memory, Skills and plugins on your device. Service credentials and OAuth tokens are stored in the iOS Keychain. If you enable iCloud sync, selected workspace data is stored in your private iCloud database under Apple's policies.</p><h2>How we protect sensitive data</h2><p>Cuebo keeps OAuth access and refresh tokens in the iOS Keychain with device-only accessibility after the first unlock; the app does not put these tokens in conversation text or iCloud sync. iOS app sandboxing limits other apps' access to Cuebo's local data. Connections between Cuebo, Google and the OAuth relay use HTTPS (TLS). The relay exchanges authorization codes and refreshes tokens without persisting tokens or Google service content. Cuebo requests Google data only for the user-invoked plugin operation and returns it to the app; when an agent needs a result, only the relevant result is passed to the user-selected model provider. Local conversations and tool results remain on the device until removed by the user or the app is deleted. If iCloud sync is enabled, selected workspace data is stored in the user's private iCloud database. You can disconnect a plugin to remove its local tokens and revoke access in your Google Account.</p><h2>Gmail access</h2><p>If you choose to connect the optional Gmail plugin, Cuebo requests permission to send email on your behalf. Each send requires your approval in the app.</p><p>Gmail API calls go from your device to Google. The OAuth relay at oauth.myservers.plus receives the authorization code and exchanges or refreshes tokens with Google; it does not persist your mail or tokens. Tokens are returned to Cuebo and kept in the iOS Keychain until you disconnect the plugin.</p><p>When you ask an agent to send email, information you provide and the send result may be sent to the model provider you configured to carry out your request. Your provider receives this data under its own policies. Review your provider's data practices before connecting Gmail. Cuebo does not use Gmail data for advertising, sell it, or use it to train or improve a general AI model. Cuebo's use of information received from Google Workspace APIs adheres to the <a href="https://developers.google.com/workspace/workspace-api-user-data-developer-policy">Google Workspace User Data and Developer Policy</a>, including its Limited Use requirements.</p><p>Disconnect Gmail in the plugin settings to delete its tokens from this device. You can also revoke Cuebo's access in your Google Account settings. Removing the connection stops future access; data already sent to your selected model provider is handled under that provider's policy. For help or data questions, contact <a href="mailto:codeloverql@gmail.com">codeloverql@gmail.com</a>.</p><h2>Google Analytics 4 access</h2><p>If you connect the optional GA4 plugin, Cuebo requests permission to view Analytics properties and reports, edit configuration, and manage user access. It queries data only for tasks you request; each configuration or access change requires your approval in the app. The device calls Google Analytics APIs directly. The OAuth relay exchanges and refreshes tokens without storing Analytics data or tokens. Relevant report results may be sent to your selected model provider to answer your request. Disconnect the plugin or revoke access in your Google Account to stop future access.</p><h2>Other Google service plugins</h2><p>Optional Search Console, Drive, Docs, Sheets, Tasks, and Calendar plugins request their own service-specific permissions only when connected. Drive uses per-file access for files created by Cuebo or individually authorized by you. Each write or delete action requires in-app approval. Your device calls Google APIs directly. The OAuth relay exchanges and refreshes tokens without storing files, documents, spreadsheets, tasks, events, or search data. Relevant tool results may be sent to the model provider you configured. Disconnect a plugin in Cuebo or revoke access in your Google Account to stop future access.</p><h2>Other data and services</h2><p>Conversation text, attachments, enabled instructions, memory and tool results are sent to your selected model provider when needed for a request. Other plugins and external services you enable receive data needed for their actions. With Help Improve enabled, Firebase Analytics receives usage events and Crashlytics receives crash diagnostics, excluding conversation content and credentials. You can turn Help Improve off in Cuebo settings. Device permissions are requested only when a feature needs them.</p><section lang="zh-CN"><h2>中文说明</h2><h2>敏感数据保护措施</h2><p>Cuebo 将 OAuth 访问令牌和刷新令牌保存在 iOS 钥匙串中，设置为设备首次解锁后可访问且不随设备备份迁移；不会将令牌写入对话或 iCloud 同步。iOS App 沙盒限制其他应用读取 Cuebo 本地数据。Cuebo、Google 和授权中转之间使用 HTTPS（TLS）传输；中转只交换授权码和刷新令牌，不持久保存令牌或 Google 服务内容。仅在用户请求插件操作时访问相应数据；Agent 需要处理结果时，只把相关结果传给用户选定的模型服务商。本地对话与工具结果保留在设备上，直到用户删除或卸载 App。启用 iCloud 同步后，所选工作区数据保存在用户的 iCloud 私有数据库。断开插件可删除本机令牌，也可在 Google 账号中撤销授权。</p><p>Cuebo 将对话、Agent 配置、记忆、Skill 和插件保存在设备上；服务凭据和 OAuth 令牌保存在 iOS 钥匙串。启用 iCloud 同步后，所选工作区数据进入你的 iCloud 私有数据库。</p><p>仅在你连接可选的 Gmail 插件后，Cuebo 才请求代表你发送邮件的权限。每次发送均需在 App 内批准。设备直接请求 Google Gmail API；oauth.myservers.plus 中转授权码、换取和刷新令牌，不持久保存邮件或令牌。</p><p>当你让 Agent 发送邮件时，你提供的信息及发送结果可发送给你配置的模型服务商以完成请求。请在连接前了解该服务商的数据政策。Cuebo 不将 Gmail 数据用于广告、销售或训练通用 AI 模型，并遵守 Google Workspace 用户数据政策的 Limited Use 要求。在插件设置断开连接可删除本机令牌，也可在 Google 账号中撤销访问。已发送给模型服务商的数据由其政策管理。隐私问题请联系 <a href="mailto:codeloverql@gmail.com">codeloverql@gmail.com</a>。</p><p>可选的 Search Console、云端硬盘、文档、表格、任务和日历插件仅在你连接对应服务后申请相应权限。云端硬盘插件仅访问由 Cuebo 创建或你单独授权的文件。每次写入或删除均须在 App 中批准。设备直接请求 Google API，授权中转仅交换和刷新令牌，不保存服务数据；相关工具结果可能发送给你选择的模型服务商。你可以随时断开插件或在 Google 账号中撤销授权。</p><p>可选 GA4 插件仅在连接后申请查看分析属性、报表，编辑配置及管理成员的权限。Agent 按你的要求查询数据，每次配置或成员写入都须在 App 中确认。设备直接请求 Google Analytics API；授权中转只交换和刷新令牌，不保存分析数据或令牌。相关报表结果可能发送给你选择的模型服务商。你可在插件设置中断开连接，或在 Google 账号中撤销授权。</p></section></main></html>`;
const SUPPORT_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Cuebo Support / 支持</title><style>${PAGE_STYLE}</style><nav><a href="/">Cuebo</a><a href="/privacy">Privacy Policy / 隐私政策</a><a href="/support">Support / 支持</a></nav><main><h1>Cuebo Support / 支持</h1><p>For help with Cuebo or Google plugin connections, email <a href="mailto:codeloverql@gmail.com">codeloverql@gmail.com</a>.</p><p>如需 Cuebo 或 Google 插件连接帮助，请发送邮件至 <a href="mailto:codeloverql@gmail.com">codeloverql@gmail.com</a>。</p><p>To remove Gmail access, disconnect it in Cuebo's plugin settings and revoke Cuebo in your Google Account's third-party connections.</p></main></html>`;

function publicPage(html) {
  return new Response(html, {headers:{"Content-Type":"text/html; charset=utf-8", "Cache-Control":"public, max-age=300", "X-Content-Type-Options":"nosniff", "Referrer-Policy":"no-referrer", "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
}

function noStore(extra = {}) {
  return {"Cache-Control":"no-store", "Referrer-Policy":"no-referrer", ...extra};
}

function failure(status, message) {
  return new Response(message, {status, headers:noStore()});
}

function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length > 4096) throw new Error("Invalid signed value");
  const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function signingKey(secret) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
    {name:"HMAC", hash:"SHA-256"}, false, ["sign", "verify"]);
}

async function signObject(value, secret) {
  const payload = encode(new TextEncoder().encode(JSON.stringify(value)));
  const signature = await crypto.subtle.sign("HMAC", await signingKey(secret), new TextEncoder().encode(payload));
  return payload + "." + encode(new Uint8Array(signature));
}

async function readSigned(value, secret) {
  if (typeof value !== "string" || value.length > 4096) throw new Error("Invalid signed value");
  const parts = value.split(".");
  if (parts.length !== 2) throw new Error("Invalid signed value");
  const valid = await crypto.subtle.verify("HMAC", await signingKey(secret), decode(parts[1]),
    new TextEncoder().encode(parts[0]));
  if (!valid) throw new Error("Invalid signature");
  const result = JSON.parse(new TextDecoder().decode(decode(parts[0])));
  if (!result || result.v !== 1 || !Number.isFinite(result.t) ||
      result.t > Date.now() + 30_000 || Date.now() - result.t > MAX_AUTH_AGE_MS) {
    throw new Error("Expired signed value");
  }
  return result;
}

async function sha256Challenge(verifier) {
  return encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

function notionConfigured(env) {
  return typeof env?.NOTION_CLIENT_ID === "string" && !!env.NOTION_CLIENT_ID &&
    typeof env?.NOTION_CLIENT_SECRET === "string" && !!env.NOTION_CLIENT_SECRET;
}

async function notionAuthorize(url, env) {
  const query = url.searchParams;
  const state = query.get("state");
  const challenge = query.get("code_challenge");
  if (query.get("client_id") !== env.NOTION_CLIENT_ID ||
      query.get("redirect_uri") !== NOTION_REDIRECT || query.get("response_type") !== "code" ||
      query.get("code_challenge_method") !== "S256" ||
      !state || !/^[A-Za-z0-9_-]{20,150}$/.test(state) ||
      !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return failure(400, "Invalid Notion authorization request");
  const signedState = await signObject({v:1, t:Date.now(), s:state, h:challenge}, env.NOTION_CLIENT_SECRET);
  const target = new URL(NOTION_AUTHORIZE);
  target.searchParams.set("owner", "user");
  target.searchParams.set("client_id", env.NOTION_CLIENT_ID);
  target.searchParams.set("redirect_uri", NOTION_REDIRECT);
  target.searchParams.set("response_type", "code");
  target.searchParams.set("state", signedState);
  return new Response(null, {status:302, headers:noStore({Location:target.toString()})});
}

async function notionCallback(url, env) {
  let state;
  try { state = await readSigned(url.searchParams.get("state"), env.NOTION_CLIENT_SECRET); }
  catch (_) { return failure(400, "Invalid Notion authorization state"); }
  if (!state.s || !state.h) return failure(400, "Invalid Notion authorization state");
  const callback = new URL("cuebo://plugin-auth/notion");
  callback.searchParams.set("state", state.s);
  const error = url.searchParams.get("error");
  if (error) {
    callback.searchParams.set("error", /^[a-z_]{1,50}$/.test(error) ? error : "authorization_failed");
  } else {
    const code = url.searchParams.get("code");
    if (!code || code.length > 1000) return failure(400, "Missing Notion authorization code");
    callback.searchParams.set("code", await signObject({v:1, t:Date.now(), c:code, h:state.h}, env.NOTION_CLIENT_SECRET));
  }
  return new Response(null, {status:302, headers:noStore({Location:callback.toString()})});
}

async function notionToken(request, env) {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) {
    return failure(415, "Unsupported content type");
  }
  const raw = await request.text();
  if (raw.length > 8192) return failure(413, "Request too large");
  const input = new URLSearchParams(raw);
  if (input.get("client_id") !== env.NOTION_CLIENT_ID) return failure(400, "Invalid client");
  const grant = input.get("grant_type");
  let body;
  if (grant === "authorization_code") {
    if (input.get("redirect_uri") !== NOTION_REDIRECT) return failure(400, "Invalid redirect");
    const verifier = input.get("code_verifier");
    if (!verifier || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return failure(400, "Invalid verifier");
    let ticket;
    try { ticket = await readSigned(input.get("code"), env.NOTION_CLIENT_SECRET); }
    catch (_) { return failure(400, "Invalid authorization code"); }
    if (!ticket.c || ticket.h !== await sha256Challenge(verifier)) return failure(400, "Invalid verifier");
    body = {grant_type:"authorization_code", code:ticket.c, redirect_uri:NOTION_REDIRECT};
  } else if (grant === "refresh_token") {
    const refreshToken = input.get("refresh_token");
    if (!refreshToken || refreshToken.length > 2000) return failure(400, "Invalid refresh token");
    body = {grant_type:"refresh_token", refresh_token:refreshToken};
  } else return failure(400, "Unsupported grant");
  let upstream;
  try {
    upstream = await fetch(NOTION_TOKEN, {method:"POST", headers:{
      "Authorization":"Basic " + btoa(env.NOTION_CLIENT_ID + ":" + env.NOTION_CLIENT_SECRET),
      "Content-Type":"application/json", "Accept":"application/json", "Notion-Version":NOTION_VERSION
    }, body:JSON.stringify(body)});
  } catch (_) { return failure(502, "Notion token service unavailable"); }
  if (!upstream.ok) return failure(502, "Notion token exchange failed");
  let data;
  try { data = await upstream.json(); }
  catch (_) { return failure(502, "Invalid Notion token response"); }
  if (!data || typeof data.access_token !== "string" || !data.access_token ||
      typeof data.refresh_token !== "string" || !data.refresh_token) {
    return failure(502, "Invalid Notion token response");
  }
  // Notion does not document expires_in. This tells Cuebo when to proactively refresh.
  return new Response(JSON.stringify({access_token:data.access_token,
    refresh_token:data.refresh_token, expires_in:LOCAL_REFRESH_SECONDS}),
    {status:200, headers:noStore({"Content-Type":"application/json; charset=utf-8"})});
}

function gmailConfigured(env) {
  return typeof env?.GMAIL_CLIENT_ID === "string" && !!env.GMAIL_CLIENT_ID &&
    typeof env?.GMAIL_CLIENT_SECRET === "string" && !!env.GMAIL_CLIENT_SECRET;
}

async function gmailAuthorize(url, env) {
  const query = url.searchParams;
  const state = query.get("state");
  const challenge = query.get("code_challenge");
  const legacy = query.get("scope") === LEGACY_GMAIL_SCOPE;
  if (query.get("client_id") !== env.GMAIL_CLIENT_ID || query.get("redirect_uri") !== GMAIL_REDIRECT ||
      query.get("response_type") !== "code" || (!legacy && query.get("scope") !== GMAIL_SCOPE) ||
      query.get("access_type") !== "offline" || query.get("prompt") !== "consent" ||
      query.get("code_challenge_method") !== "S256" ||
      !state || !/^[A-Za-z0-9_-]{20,150}$/.test(state) ||
      !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return failure(400, "Invalid Gmail authorization request");
  const signedState = await signObject({v:1, t:Date.now(), s:state, h:challenge, legacy}, env.GMAIL_CLIENT_SECRET);
  const target = new URL(GMAIL_AUTHORIZE);
  for (const key of ["client_id", "redirect_uri", "response_type", "scope", "access_type", "prompt", "code_challenge", "code_challenge_method"]) {
    target.searchParams.set(key, query.get(key));
  }
  // Older installed plugins still request the previous scope. Only send the reduced scope to Google.
  target.searchParams.set("scope", GMAIL_SCOPE);
  target.searchParams.set("state", signedState);
  return new Response(null, {status:302, headers:noStore({Location:target.toString()})});
}

async function gmailCallback(url, env) {
  let state;
  try { state = await readSigned(url.searchParams.get("state"), env.GMAIL_CLIENT_SECRET); }
  catch (_) { return failure(400, "Invalid Gmail authorization state"); }
  if (!state.s || !state.h) return failure(400, "Invalid Gmail authorization state");
  const callback = new URL(state.legacy === true ? "cuebo://plugin-auth/gmail" : "cuebo://plugin-auth/gmail-send");
  callback.searchParams.set("state", state.s);
  const error = url.searchParams.get("error");
  if (error) callback.searchParams.set("error", /^[a-z_]{1,50}$/.test(error) ? error : "authorization_failed");
  else {
    const code = url.searchParams.get("code");
    if (!code || code.length > 2000) return failure(400, "Missing Gmail authorization code");
    callback.searchParams.set("code", await signObject({v:1, t:Date.now(), c:code, h:state.h}, env.GMAIL_CLIENT_SECRET));
  }
  return new Response(null, {status:302, headers:noStore({Location:callback.toString()})});
}

async function gmailToken(request, env) {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return failure(415, "Unsupported content type");
  const raw = await request.text();
  if (raw.length > 8192) return failure(413, "Request too large");
  const input = new URLSearchParams(raw);
  if (input.get("client_id") !== env.GMAIL_CLIENT_ID) return failure(400, "Invalid client");
  const grant = input.get("grant_type");
  const body = new URLSearchParams({client_id:env.GMAIL_CLIENT_ID, client_secret:env.GMAIL_CLIENT_SECRET});
  if (grant === "authorization_code") {
    if (input.get("redirect_uri") !== GMAIL_REDIRECT) return failure(400, "Invalid redirect");
    const verifier = input.get("code_verifier");
    if (!verifier || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return failure(400, "Invalid verifier");
    let ticket;
    try { ticket = await readSigned(input.get("code"), env.GMAIL_CLIENT_SECRET); }
    catch (_) { return failure(400, "Invalid authorization code"); }
    if (!ticket.c || ticket.h !== await sha256Challenge(verifier)) return failure(400, "Invalid verifier");
    body.set("grant_type", "authorization_code");
    body.set("code", ticket.c);
    body.set("redirect_uri", GMAIL_REDIRECT);
    body.set("code_verifier", verifier);
  } else if (grant === "refresh_token") {
    const refresh = input.get("refresh_token");
    if (!refresh || refresh.length > 2000) return failure(400, "Invalid refresh token");
    body.set("grant_type", "refresh_token");
    body.set("refresh_token", refresh);
  } else return failure(400, "Unsupported grant");
  let upstream;
  try { upstream = await fetch(GMAIL_TOKEN, {method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded", "Accept":"application/json"}, body}); }
  catch (_) { return failure(502, "Gmail token service unavailable"); }
  if (!upstream.ok) return failure(502, "Gmail token exchange failed");
  let data;
  try { data = await upstream.json(); } catch (_) { return failure(502, "Invalid Gmail token response"); }
  if (!data || typeof data.access_token !== "string" || !data.access_token ||
      !Number.isFinite(data.expires_in) || (grant === "authorization_code" && !data.refresh_token)) {
    return failure(502, "Invalid Gmail token response");
  }
  if (data.scope !== GMAIL_SCOPE) return failure(403, "Revoke the previous Gmail grant and reconnect");
  const result = {access_token:data.access_token, expires_in:data.expires_in};
  if (data.refresh_token) result.refresh_token = data.refresh_token;
  return new Response(JSON.stringify(result), {status:200, headers:noStore({"Content-Type":"application/json; charset=utf-8"})});
}

function ga4Configured(env) {
  return typeof env?.GA4_CLIENT_ID === "string" && !!env.GA4_CLIENT_ID &&
    typeof env?.GA4_CLIENT_SECRET === "string" && !!env.GA4_CLIENT_SECRET;
}

function googleServicesConfigured(env) {
  return typeof env?.GOOGLE_SERVICES_CLIENT_ID === "string" && !!env.GOOGLE_SERVICES_CLIENT_ID &&
    typeof env?.GOOGLE_SERVICES_CLIENT_SECRET === "string" && !!env.GOOGLE_SERVICES_CLIENT_SECRET;
}

async function googleServicesAuthorize(provider, url, env) {
  const query = url.searchParams;
  const state = query.get("state");
  const challenge = query.get("code_challenge");
  const legacy = provider === "google-drive" && query.get("scope") === LEGACY_DRIVE_SCOPE;
  const redirect = `https://oauth.myservers.plus/${provider}`;
  if (query.get("client_id") !== env.GOOGLE_SERVICES_CLIENT_ID || query.get("redirect_uri") !== redirect ||
      query.get("response_type") !== "code" || (!legacy && query.get("scope") !== GOOGLE_SERVICES[provider]) ||
      query.get("access_type") !== "offline" || query.get("prompt") !== "consent" ||
      query.get("code_challenge_method") !== "S256" ||
      !state || !/^[A-Za-z0-9_-]{20,150}$/.test(state) ||
      !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return failure(400, "Invalid authorization request");
  const signedState = await signObject({v:1, t:Date.now(), p:provider, s:state, h:challenge, legacy}, env.GOOGLE_SERVICES_CLIENT_SECRET);
  const target = new URL(GMAIL_AUTHORIZE);
  for (const key of ["client_id", "redirect_uri", "response_type", "scope", "access_type", "prompt", "code_challenge", "code_challenge_method"]) {
    target.searchParams.set(key, query.get(key));
  }
  target.searchParams.set("scope", GOOGLE_SERVICES[provider]);
  target.searchParams.set("state", signedState);
  return new Response(null, {status:302, headers:noStore({Location:target.toString()})});
}

async function googleServicesCallback(provider, url, env) {
  let state;
  try { state = await readSigned(url.searchParams.get("state"), env.GOOGLE_SERVICES_CLIENT_SECRET); }
  catch (_) { return failure(400, "Invalid authorization state"); }
  if (state.p !== provider || !state.s || !state.h) return failure(400, "Invalid authorization state");
  const callback = new URL(`cuebo://plugin-auth/${provider === "google-drive" && state.legacy !== true ? "google-drive-file" : provider}`);
  callback.searchParams.set("state", state.s);
  const error = url.searchParams.get("error");
  if (error) callback.searchParams.set("error", /^[a-z_]{1,50}$/.test(error) ? error : "authorization_failed");
  else {
    const code = url.searchParams.get("code");
    if (!code || code.length > 2000) return failure(400, "Missing authorization code");
    callback.searchParams.set("code", await signObject({v:1, t:Date.now(), p:provider, c:code, h:state.h}, env.GOOGLE_SERVICES_CLIENT_SECRET));
  }
  return new Response(null, {status:302, headers:noStore({Location:callback.toString()})});
}

async function googleServicesToken(provider, request, env) {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return failure(415, "Unsupported content type");
  const raw = await request.text();
  if (raw.length > 8192) return failure(413, "Request too large");
  const input = new URLSearchParams(raw);
  if (input.get("client_id") !== env.GOOGLE_SERVICES_CLIENT_ID) return failure(400, "Invalid client");
  const grant = input.get("grant_type");
  const body = new URLSearchParams({client_id:env.GOOGLE_SERVICES_CLIENT_ID, client_secret:env.GOOGLE_SERVICES_CLIENT_SECRET});
  if (grant === "authorization_code") {
    if (input.get("redirect_uri") !== `https://oauth.myservers.plus/${provider}`) return failure(400, "Invalid redirect");
    const verifier = input.get("code_verifier");
    if (!verifier || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return failure(400, "Invalid verifier");
    let ticket;
    try { ticket = await readSigned(input.get("code"), env.GOOGLE_SERVICES_CLIENT_SECRET); }
    catch (_) { return failure(400, "Invalid authorization code"); }
    if (ticket.p !== provider || !ticket.c || ticket.h !== await sha256Challenge(verifier)) return failure(400, "Invalid verifier");
    body.set("grant_type", "authorization_code");
    body.set("code", ticket.c);
    body.set("redirect_uri", `https://oauth.myservers.plus/${provider}`);
    body.set("code_verifier", verifier);
  } else if (grant === "refresh_token") {
    const refresh = input.get("refresh_token");
    if (!refresh || refresh.length > 2000) return failure(400, "Invalid refresh token");
    body.set("grant_type", "refresh_token");
    body.set("refresh_token", refresh);
  } else return failure(400, "Unsupported grant");
  let upstream;
  try { upstream = await fetch(GMAIL_TOKEN, {method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded", "Accept":"application/json"}, body}); }
  catch (_) { return failure(502, "Google token service unavailable"); }
  if (!upstream.ok) return failure(502, "Google token exchange failed");
  let data;
  try { data = await upstream.json(); } catch (_) { return failure(502, "Invalid Google token response"); }
  if (!data || typeof data.access_token !== "string" || !data.access_token ||
      !Number.isFinite(data.expires_in) || (grant === "authorization_code" && !data.refresh_token)) {
    return failure(502, "Invalid Google token response");
  }
  if (provider === "google-drive" && data.scope !== GOOGLE_SERVICES[provider]) {
    return failure(403, "Revoke the previous Drive grant and reconnect");
  }
  if (typeof data.scope === "string" && data.scope.split(/\s+/).includes("https://www.googleapis.com/auth/drive")) {
    return failure(403, "Revoke the previous Drive grant and reconnect");
  }
  const result = {access_token:data.access_token, expires_in:data.expires_in};
  if (data.refresh_token) result.refresh_token = data.refresh_token;
  return new Response(JSON.stringify(result), {status:200, headers:noStore({"Content-Type":"application/json; charset=utf-8"})});
}

async function ga4Authorize(url, env) {
  const query = url.searchParams;
  const state = query.get("state");
  const challenge = query.get("code_challenge");
  if (query.get("client_id") !== env.GA4_CLIENT_ID || query.get("redirect_uri") !== GA4_REDIRECT ||
      query.get("response_type") !== "code" || query.get("scope") !== GA4_SCOPE ||
      query.get("access_type") !== "offline" || query.get("prompt") !== "consent" ||
      query.get("code_challenge_method") !== "S256" ||
      !state || !/^[A-Za-z0-9_-]{20,150}$/.test(state) ||
      !challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) return failure(400, "Invalid GA4 authorization request");
  const signedState = await signObject({v:1, t:Date.now(), s:state, h:challenge}, env.GA4_CLIENT_SECRET);
  const target = new URL(GMAIL_AUTHORIZE);
  for (const key of ["client_id", "redirect_uri", "response_type", "scope", "access_type", "prompt", "code_challenge", "code_challenge_method"]) {
    target.searchParams.set(key, query.get(key));
  }
  target.searchParams.set("state", signedState);
  return new Response(null, {status:302, headers:noStore({Location:target.toString()})});
}

async function ga4Callback(url, env) {
  let state;
  try { state = await readSigned(url.searchParams.get("state"), env.GA4_CLIENT_SECRET); }
  catch (_) { return failure(400, "Invalid GA4 authorization state"); }
  if (!state.s || !state.h) return failure(400, "Invalid GA4 authorization state");
  const callback = new URL("cuebo://plugin-auth/ga4");
  callback.searchParams.set("state", state.s);
  const error = url.searchParams.get("error");
  if (error) callback.searchParams.set("error", /^[a-z_]{1,50}$/.test(error) ? error : "authorization_failed");
  else {
    const code = url.searchParams.get("code");
    if (!code || code.length > 2000) return failure(400, "Missing GA4 authorization code");
    callback.searchParams.set("code", await signObject({v:1, t:Date.now(), c:code, h:state.h}, env.GA4_CLIENT_SECRET));
  }
  return new Response(null, {status:302, headers:noStore({Location:callback.toString()})});
}

async function ga4Token(request, env) {
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return failure(415, "Unsupported content type");
  const raw = await request.text();
  if (raw.length > 8192) return failure(413, "Request too large");
  const input = new URLSearchParams(raw);
  if (input.get("client_id") !== env.GA4_CLIENT_ID) return failure(400, "Invalid client");
  const grant = input.get("grant_type");
  const body = new URLSearchParams({client_id:env.GA4_CLIENT_ID, client_secret:env.GA4_CLIENT_SECRET});
  if (grant === "authorization_code") {
    if (input.get("redirect_uri") !== GA4_REDIRECT) return failure(400, "Invalid redirect");
    const verifier = input.get("code_verifier");
    if (!verifier || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return failure(400, "Invalid verifier");
    let ticket;
    try { ticket = await readSigned(input.get("code"), env.GA4_CLIENT_SECRET); }
    catch (_) { return failure(400, "Invalid authorization code"); }
    if (!ticket.c || ticket.h !== await sha256Challenge(verifier)) return failure(400, "Invalid verifier");
    body.set("grant_type", "authorization_code");
    body.set("code", ticket.c);
    body.set("redirect_uri", GA4_REDIRECT);
    body.set("code_verifier", verifier);
  } else if (grant === "refresh_token") {
    const refresh = input.get("refresh_token");
    if (!refresh || refresh.length > 2000) return failure(400, "Invalid refresh token");
    body.set("grant_type", "refresh_token");
    body.set("refresh_token", refresh);
  } else return failure(400, "Unsupported grant");
  let upstream;
  try { upstream = await fetch(GMAIL_TOKEN, {method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded", "Accept":"application/json"}, body}); }
  catch (_) { return failure(502, "GA4 token service unavailable"); }
  if (!upstream.ok) return failure(502, "GA4 token exchange failed");
  let data;
  try { data = await upstream.json(); } catch (_) { return failure(502, "Invalid GA4 token response"); }
  if (!data || typeof data.access_token !== "string" || !data.access_token ||
      !Number.isFinite(data.expires_in) || (grant === "authorization_code" && !data.refresh_token)) {
    return failure(502, "Invalid GA4 token response");
  }
  const result = {access_token:data.access_token, expires_in:data.expires_in};
  if (data.refresh_token) result.refresh_token = data.refresh_token;
  return new Response(JSON.stringify(result), {status:200, headers:noStore({"Content-Type":"application/json; charset=utf-8"})});
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    if (request.method === "GET" && !url.search) {
      if (url.pathname === "/") return publicPage(HOME_PAGE);
      if (url.pathname === "/privacy") return publicPage(PRIVACY_PAGE);
      if (url.pathname === "/support") return publicPage(SUPPORT_PAGE);
    }
    if (url.pathname === "/notion/authorize" || url.pathname === "/notion" || url.pathname === "/notion/token") {
      if (!notionConfigured(env)) return failure(503, "Notion authorization is not configured");
      if (request.method === "GET" && url.pathname === "/notion/authorize") return notionAuthorize(url, env);
      if (request.method === "GET" && url.pathname === "/notion") return notionCallback(url, env);
      if (request.method === "POST" && url.pathname === "/notion/token") return notionToken(request, env);
      return failure(405, "Method not allowed");
    }
    if (url.pathname === "/gmail/authorize" || url.pathname === "/gmail" || url.pathname === "/gmail/token") {
      if (!gmailConfigured(env)) return failure(503, "Gmail authorization is not configured");
      if (request.method === "GET" && url.pathname === "/gmail/authorize") return gmailAuthorize(url, env);
      if (request.method === "GET" && url.pathname === "/gmail") return gmailCallback(url, env);
      if (request.method === "POST" && url.pathname === "/gmail/token") return gmailToken(request, env);
      return failure(405, "Method not allowed");
    }
    if (url.pathname === "/ga4/authorize" || url.pathname === "/ga4" || url.pathname === "/ga4/token") {
      if (!ga4Configured(env)) return failure(503, "GA4 authorization is not configured");
      if (request.method === "GET" && url.pathname === "/ga4/authorize") return ga4Authorize(url, env);
      if (request.method === "GET" && url.pathname === "/ga4") return ga4Callback(url, env);
      if (request.method === "POST" && url.pathname === "/ga4/token") return ga4Token(request, env);
      return failure(405, "Method not allowed");
    }
    const googleMatch = /^\/(search-console|google-drive|google-docs|google-sheets|google-tasks|google-calendar)(\/authorize|\/token)?$/.exec(url.pathname);
    if (googleMatch) {
      if (!googleServicesConfigured(env)) return failure(503, "Google services authorization is not configured");
      const provider = googleMatch[1];
      if (request.method === "GET" && googleMatch[2] === "/authorize") return googleServicesAuthorize(provider, url, env);
      if (request.method === "GET" && !googleMatch[2]) return googleServicesCallback(provider, url, env);
      if (request.method === "POST" && googleMatch[2] === "/token") return googleServicesToken(provider, request, env);
      return failure(405, "Method not allowed");
    }
    const provider = url.pathname.slice(1);
    if (request.method !== "GET" || !/^[a-z][a-z0-9_-]{0,49}$/.test(provider) ||
        !url.searchParams.get("state") ||
        (!url.searchParams.get("code") && !url.searchParams.get("error"))) {
      return new Response("Invalid OAuth callback", {status: 400, headers: {"Cache-Control": "no-store"}});
    }
    const callback = new URL("cuebo://plugin-auth/" + provider);
    for (const key of ["code", "state", "error", "error_description"]) {
      const value = url.searchParams.get(key);
      if (value) callback.searchParams.set(key, value);
    }
    return new Response(null, {status: 302, headers: {
      "Location": callback.toString(),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    }});
  },
};
