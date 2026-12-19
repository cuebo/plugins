import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";

const source = await readFile(new URL("./worker.js", import.meta.url), "utf8");
const {default: worker} = await import(`data:text/javascript,${encodeURIComponent(source)}`);
const home = await worker.fetch(new Request("https://oauth.myservers.plus/"));
assert.equal(home.status, 200);
assert.match(await home.text(), /Cuebo/);
const homeHTML = await (await worker.fetch(new Request("https://oauth.myservers.plus/"))).text();
assert.match(homeHTML, /href="\/privacy"/);
assert.match(homeHTML, /Google Analytics 4, Search Console, Docs, Sheets, Tasks, and Calendar/);
assert.match(homeHTML, /GA4 plugin/);
const privacy = await worker.fetch(new Request("https://oauth.myservers.plus/privacy"));
assert.equal(privacy.status, 200);
assert.match(await privacy.text(), /Limited Use requirements/);
assert.equal((await worker.fetch(new Request("https://oauth.myservers.plus/support"))).status, 200);
const callback = await worker.fetch(new Request("https://oauth.myservers.plus/cloudflare?code=a%2Bb&state=nonce&extra=secret"));
assert.equal(callback.status, 302);
assert.equal(callback.headers.get("cache-control"), "no-store");
assert.equal(callback.headers.get("referrer-policy"), "no-referrer");
assert.equal(callback.headers.get("location"), "cuebo://plugin-auth/cloudflare?code=a%2Bb&state=nonce");
const googleServicesEnv = {GOOGLE_SERVICES_CLIENT_ID:"services-client", GOOGLE_SERVICES_CLIENT_SECRET:"services-secret"};
const servicesVerifier = "v".repeat(64);
const servicesChallenge = createHash("sha256").update(servicesVerifier).digest("base64url");
for (const [provider, scope] of Object.entries({
  "search-console":"https://www.googleapis.com/auth/webmasters",
  "google-docs":"https://www.googleapis.com/auth/documents",
  "google-sheets":"https://www.googleapis.com/auth/spreadsheets",
  "google-tasks":"https://www.googleapis.com/auth/tasks",
  "google-calendar":"https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly https://www.googleapis.com/auth/calendar.freebusy",
})) {
  const auth = new URL(`https://oauth.myservers.plus/${provider}/authorize`);
  for (const [key, value] of Object.entries({client_id:"services-client", redirect_uri:`https://oauth.myservers.plus/${provider}`,
    response_type:"code", scope, access_type:"offline", prompt:"consent", state:"s".repeat(43),
    code_challenge:servicesChallenge, code_challenge_method:"S256"})) auth.searchParams.set(key, value);
  assert.equal((await worker.fetch(new Request(auth))).status, 503);
  const started = await worker.fetch(new Request(auth), googleServicesEnv);
  assert.equal(started.status, 302);
  const googleAuth = new URL(started.headers.get("location"));
  assert.equal(googleAuth.origin, "https://accounts.google.com");
  assert.equal(googleAuth.searchParams.get("scope"), scope);
  const callback = new URL(`https://oauth.myservers.plus/${provider}`);
  callback.searchParams.set("state", googleAuth.searchParams.get("state"));
  callback.searchParams.set("code", "one-time-code");
  const result = await worker.fetch(new Request(callback), googleServicesEnv);
  assert.equal(result.status, 302);
  const appCallback = new URL(result.headers.get("location"));
  assert.equal(appCallback.searchParams.get("state"), "s".repeat(43));
  assert.equal(appCallback.hostname, "plugin-auth");
  assert.equal(appCallback.pathname, `/${provider}`);
  const ticket = appCallback.searchParams.get("code");
  const wrongProvider = provider === "google-docs" ? "google-sheets" : "google-docs";
  const wrongCallback = new URL(`https://oauth.myservers.plus/${wrongProvider}`);
  wrongCallback.searchParams.set("state", googleAuth.searchParams.get("state"));
  wrongCallback.searchParams.set("code", "one-time-code");
  assert.equal((await worker.fetch(new Request(wrongCallback), googleServicesEnv)).status, 400);
  const originalServiceFetch = globalThis.fetch;
  let returnedScope = scope;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://oauth2.googleapis.com/token");
    assert.equal(new URLSearchParams(options.body).get("redirect_uri"), `https://oauth.myservers.plus/${provider}`);
    return new Response(JSON.stringify({access_token:"access", refresh_token:"refresh", expires_in:3600, scope:returnedScope}), {status:200});
  };
  try {
    const form = new URLSearchParams({client_id:"services-client", grant_type:"authorization_code", code:ticket,
      code_verifier:servicesVerifier, redirect_uri:`https://oauth.myservers.plus/${provider}`});
    const tokenRequest = () => new Request(`https://oauth.myservers.plus/${provider}/token`,
      {method:"POST", headers:{"content-type":"application/x-www-form-urlencoded"}, body:form});
    assert.equal((await worker.fetch(tokenRequest(), googleServicesEnv)).status, 200);
    returnedScope = "https://www.googleapis.com/auth/drive";
    assert.equal((await worker.fetch(tokenRequest(), googleServicesEnv)).status, 403);
    returnedScope = "https://www.googleapis.com/auth/drive.file";
    assert.equal((await worker.fetch(tokenRequest(), googleServicesEnv)).status, 403);
    returnedScope = scope;
    assert.equal((await worker.fetch(new Request(`https://oauth.myservers.plus/${wrongProvider}/token`,
      {method:"POST", headers:{"content-type":"application/x-www-form-urlencoded"}, body:form}), googleServicesEnv)).status, 400);
  } finally { globalThis.fetch = originalServiceFetch; }
}
for (const path of ["/../cloudflare", "/cloudflare?code=x", "/cloudflare?state=x"]) {
  assert.equal((await worker.fetch(new Request(`https://oauth.myservers.plus${path}`))).status, 400);
}
const env = {NOTION_CLIENT_ID:"client-id", NOTION_CLIENT_SECRET:"test-secret"};
const verifier = "v".repeat(64);
const challenge = createHash("sha256").update(verifier).digest("base64url");
const authorize = new URL("https://oauth.myservers.plus/notion/authorize");
authorize.searchParams.set("client_id", env.NOTION_CLIENT_ID);
authorize.searchParams.set("redirect_uri", "https://oauth.myservers.plus/notion");
authorize.searchParams.set("response_type", "code");
authorize.searchParams.set("state", "s".repeat(43));
authorize.searchParams.set("code_challenge", challenge);
authorize.searchParams.set("code_challenge_method", "S256");
assert.equal((await worker.fetch(new Request(authorize))).status, 503);
const start = await worker.fetch(new Request(authorize), env);
assert.equal(start.status, 302);
const notionURL = new URL(start.headers.get("location"));
assert.equal(notionURL.origin, "https://api.notion.com");
assert.equal(notionURL.searchParams.get("owner"), "user");
assert.notEqual(notionURL.searchParams.get("state"), "s".repeat(43));
const badCallback = await worker.fetch(new Request("https://oauth.myservers.plus/notion?code=abc&state=bad"), env);
assert.equal(badCallback.status, 400);
const callbackURL = new URL("https://oauth.myservers.plus/notion");
callbackURL.searchParams.set("code", "one-time-notion-code");
callbackURL.searchParams.set("state", notionURL.searchParams.get("state"));
const returned = await worker.fetch(new Request(callbackURL), env);
assert.equal(returned.status, 302);
const appCallback = new URL(returned.headers.get("location"));
assert.equal(appCallback.origin, "null");
assert.equal(appCallback.searchParams.get("state"), "s".repeat(43));
const ticket = appCallback.searchParams.get("code");
let tokenCalls = 0;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  tokenCalls++;
  assert.equal(url, "https://api.notion.com/v1/oauth/token");
  assert.equal(options.headers["Notion-Version"], "2026-03-11");
  assert.equal(options.headers.Authorization, "Basic " + Buffer.from("client-id:test-secret").toString("base64"));
  const body = JSON.parse(options.body);
  if (body.grant_type === "authorization_code") {
    assert.equal(body.code, "one-time-notion-code");
    assert.equal(body.redirect_uri, "https://oauth.myservers.plus/notion");
  } else assert.equal(body.refresh_token, "refresh-one");
  return new Response(JSON.stringify({access_token:"access-two", refresh_token:"refresh-two"}),
    {status:200, headers:{"content-type":"application/json"}});
};
try {
  const form = new URLSearchParams({client_id:"client-id", grant_type:"authorization_code", code:ticket,
    code_verifier:verifier, redirect_uri:"https://oauth.myservers.plus/notion"});
  const tokenRequest = () => new Request("https://oauth.myservers.plus/notion/token",
    {method:"POST", headers:{"content-type":"application/x-www-form-urlencoded"}, body:form.toString()});
  const exchanged = await worker.fetch(tokenRequest(), env);
  assert.equal(exchanged.status, 200);
  assert.deepEqual(await exchanged.json(), {access_token:"access-two", refresh_token:"refresh-two", expires_in:604800});
  form.set("code_verifier", "x".repeat(64));
  assert.equal((await worker.fetch(tokenRequest(), env)).status, 400);
  assert.equal(tokenCalls, 1);
  const refreshed = await worker.fetch(new Request("https://oauth.myservers.plus/notion/token",
    {method:"POST", headers:{"content-type":"application/x-www-form-urlencoded"},
      body:new URLSearchParams({client_id:"client-id", grant_type:"refresh_token", refresh_token:"refresh-one"})}), env);
  assert.equal(refreshed.status, 200);
  assert.equal(tokenCalls, 2);
} finally { globalThis.fetch = originalFetch; }
for (const retired of ["gmail", "google-drive"]) {
  for (const path of ["/authorize", "?state=nonce&code=unused", "/token"]) {
    const method = path === "/token" ? "POST" : "GET";
    const response = await worker.fetch(new Request(`https://oauth.myservers.plus/${retired}${path}`, {method}));
    assert.equal(response.status, 410);
    assert.equal(response.headers.has("location"), false);
  }
}
const ga4Env = {GA4_CLIENT_ID:"ga4-client", GA4_CLIENT_SECRET:"ga4-test-secret"};
const ga4Authorize = new URL("https://oauth.myservers.plus/ga4/authorize");
for (const [key, value] of Object.entries({client_id:"ga4-client", redirect_uri:"https://oauth.myservers.plus/ga4",
  response_type:"code", scope:"https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/analytics.edit https://www.googleapis.com/auth/analytics.manage.users",
  access_type:"offline", prompt:"consent", state:"s".repeat(43), code_challenge:challenge,
  code_challenge_method:"S256"})) ga4Authorize.searchParams.set(key, value);
assert.equal((await worker.fetch(new Request(ga4Authorize))).status, 503);
const ga4Start = await worker.fetch(new Request(ga4Authorize), ga4Env);
assert.equal(ga4Start.status, 302);
const ga4GoogleURL = new URL(ga4Start.headers.get("location"));
assert.equal(ga4GoogleURL.origin, "https://accounts.google.com");
assert.equal(ga4GoogleURL.searchParams.get("scope"), ga4Authorize.searchParams.get("scope"));
const ga4Callback = new URL("https://oauth.myservers.plus/ga4");
ga4Callback.searchParams.set("state", ga4GoogleURL.searchParams.get("state"));
ga4Callback.searchParams.set("code", "ga4-one-time-code");
const ga4Return = await worker.fetch(new Request(ga4Callback), ga4Env);
assert.equal(ga4Return.status, 302);
const ga4AppURL = new URL(ga4Return.headers.get("location"));
assert.equal(ga4AppURL.hostname, "plugin-auth");
assert.equal(ga4AppURL.pathname, "/ga4");
assert.equal(ga4AppURL.searchParams.get("state"), "s".repeat(43));
let ga4TokenCalls = 0;
globalThis.fetch = async (url, options) => {
  ga4TokenCalls++;
  assert.equal(url, "https://oauth2.googleapis.com/token");
  const body = new URLSearchParams(options.body);
  assert.equal(body.get("client_secret"), "ga4-test-secret");
  assert.equal(body.get("code"), "ga4-one-time-code");
  return new Response(JSON.stringify({access_token:"ga4-access", refresh_token:"ga4-refresh", expires_in:3600}), {status:200});
};
try {
  const form = new URLSearchParams({client_id:"ga4-client", grant_type:"authorization_code", code:ga4AppURL.searchParams.get("code"),
    code_verifier:verifier, redirect_uri:"https://oauth.myservers.plus/ga4"});
  const makeRequest = () => new Request("https://oauth.myservers.plus/ga4/token", {method:"POST", headers:{"content-type":"application/x-www-form-urlencoded"}, body:form});
  assert.equal((await worker.fetch(makeRequest(), ga4Env)).status, 200);
  form.set("code_verifier", "x".repeat(64));
  assert.equal((await worker.fetch(makeRequest(), ga4Env)).status, 400);
  assert.equal(ga4TokenCalls, 1);
} finally { globalThis.fetch = originalFetch; }
console.log("OAuth relay tests passed");
