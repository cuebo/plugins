const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const hashA = "a".repeat(40);
const hashB = "b".repeat(40);
const key = "qbt_" + "K".repeat(28);
const manifest = JSON.parse(fs.readFileSync(__dirname + "/plugin.json", "utf8"));
const source = require("../scripts/test-plugin-source.cjs")(__dirname);

function fixture(overrides = {}, behavior = {}) {
  const config = {base_url:"http://192.168.1.10:8080", api_key:key, ...overrides};
  const calls = [];
  const cards = [];
  const tools = {};
  let failReadback = false;
  let torrents = [
    {hash:hashA, name:"Ubuntu ISO", state:"downloading", progress:0.5, size:1000,
      dlspeed:100, upspeed:10, eta:20, ratio:0.2, category:"linux", tags:"", added_on:20},
    {hash:hashB, name:"Fedora ISO", state:"stoppedDL", progress:0.8, size:2000,
      dlspeed:0, upspeed:0, eta:100, ratio:1.0, category:"", tags:"", added_on:10},
  ];
  const host = {
    language: () => "zh-Hans",
    config: () => JSON.stringify(config),
    ui: (action, raw) => {
      assert.equal(action, "show");
      cards.push(JSON.parse(raw));
      return JSON.stringify({ok:true});
    },
    request: raw => {
      const request = JSON.parse(raw);
      calls.push(request);
      assert.equal(request.headers.Authorization, "Bearer " + key);
      assert.equal(request.headers.Origin, "http://192.168.1.10:8080");
      assert.equal(request.headers.Referer, request.headers.Origin);
      const url = new URL(request.url);
      assert.equal(url.origin, request.headers.Origin);
      const path = url.pathname.replace("/api/v2/", "");
      let data;
      if (path === "transfer/info") data = {dl_info_speed:1024, up_info_speed:2048,
        dl_info_data:10000, up_info_data:20000, connection_status:"connected"};
      else if (path === "torrents/info") {
        if (failReadback) { failReadback = false; throw new Error("temporary read failure"); }
        data = torrents.slice();
        if (url.searchParams.has("hashes")) data = data.filter(t => t.hash === url.searchParams.get("hashes"));
        if (url.searchParams.has("category")) data = data.filter(t => t.category === url.searchParams.get("category"));
        if (url.searchParams.get("filter") === "active") data = data.filter(t => t.state === "downloading");
        data = data.slice(Number(url.searchParams.get("offset") || 0),
          Number(url.searchParams.get("offset") || 0) + Number(url.searchParams.get("limit") || 100));
      } else if (path === "torrents/properties") data = {save_path:"/downloads", share_ratio:0.2, peers:4};
      else if (path === "torrents/categories") data = {linux:{name:"linux", savePath:"/downloads/linux"}};
      else if (path === "torrents/add") {
        assert.equal(request.method, "POST");
        assert.match(request.headers["Content-Type"], /^multipart\/form-data; boundary=/);
        assert.match(request.body, /name="urls"\r\n\r\nmagnet:\?xt=urn:btih:/);
        return JSON.stringify({status:202, body:JSON.stringify({success_count:0, pending_count:1,
          failure_count:0, added_torrent_ids:[]})});
      } else if (path === "torrents/stop" || path === "torrents/start") {
        const hash = new URLSearchParams(request.body).get("hashes");
        torrents = torrents.map(t => t.hash === hash ? {...t, state:path === "torrents/stop" ? "stoppedDL" : "downloading"} : t);
        failReadback = !!behavior.failReadback;
        return JSON.stringify({status:200, body:""});
      } else if (path === "torrents/setCategory") {
        const form = new URLSearchParams(request.body);
        torrents = torrents.map(t => t.hash === form.get("hashes") ? {...t, category:form.get("category")} : t);
        return JSON.stringify({status:200, body:""});
      } else if (path === "torrents/delete") {
        const form = new URLSearchParams(request.body);
        torrents = torrents.filter(t => t.hash !== form.get("hashes"));
        return JSON.stringify({status:200, body:""});
      } else throw new Error("Unexpected API path: " + path);
      return JSON.stringify({status:200, body:JSON.stringify(data)});
    },
  };
  vm.runInNewContext(source, {host, registerTool:(name, fn) => { tools[name] = fn; }});
  return {config, calls, cards, tools,
    invoke:(name, args = {}) => JSON.parse(tools[name](JSON.stringify(args)))};
}

test("manifest registers eleven tools and approves every mutation", () => {
  const f = fixture();
  assert.equal(manifest.tools.length, 11);
  assert.deepEqual(manifest.tools.map(t => t.name).sort(), Object.keys(f.tools).sort());
  for (const tool of manifest.tools.slice(4).filter(tool => tool.name !== "account_info")) assert.equal(tool.requiresApproval, true);
  assert.equal(manifest.config.find(field => field.id === "api_key").type, "secret");
});

test("reads a real overview, filtered list, details and categories", () => {
  const f = fixture();
  const overview = f.invoke("overview");
  assert.equal(overview.download_bps, 1024);
  assert.equal(overview.active_sample.length, 1);
  assert.ok(!("shown" in overview));
  const list = f.invoke("list_torrents", {category:"linux", limit:10});
  assert.equal(list.torrents.length, 1);
  assert.equal(list.torrents[0].hash, hashA);
  assert.equal(f.invoke("list_torrents", {keyword:"fedora"}).torrents[0].hash, hashB);
  assert.equal(f.invoke("torrent_details", {hash:hashA}).properties.save_path, "/downloads");
  assert.equal(f.invoke("categories").categories[0].name, "linux");
  assert.equal(f.cards.length, 0);
});

test("adds a magnet and reports pending processing without claiming completion", () => {
  const f = fixture();
  const result = f.invoke("add_torrent", {url:"magnet:?xt=urn:btih:" + hashA, category:"linux"});
  assert.equal(result.accepted, true);
  assert.equal(result.pending_count, 1);
  assert.equal(result.success_count, 0);
  assert(!JSON.stringify(result).includes(key));
  assert.equal(f.invoke("add_torrent", {url:"magnet:?xt=urn:btih:" + hashA, category:"missing"}).ok, false);
});

test("changes only one verified hash and keeps deletion modes separate", () => {
  const f = fixture();
  assert.equal(f.invoke("stop_torrent", {hash:hashA}).verified, true);
  assert.equal(f.invoke("start_torrent", {hash:hashA}).verified, true);
  assert.equal(f.invoke("set_category", {hash:hashB, category:"linux"}).verified, true);
  assert.equal(f.invoke("remove_torrent", {hash:hashA}).task_removed_verified, true);
  let deletion = f.calls.filter(c => c.url.endsWith("/torrents/delete"));
  assert.equal(new URLSearchParams(deletion[0].body).get("deleteFiles"), "false");
  const withFiles = f.invoke("remove_with_files", {hash:hashB});
  assert.equal(withFiles.task_removed_verified, true);
  assert.equal(withFiles.files_deleted_verified, false);
  deletion = f.calls.filter(c => c.url.endsWith("/torrents/delete"));
  assert.equal(new URLSearchParams(deletion[1].body).get("deleteFiles"), "true");
});

test("a failed post-write readback reports accepted but unverified", () => {
  const f = fixture({}, {failReadback:true});
  const result = f.invoke("stop_torrent", {hash:hashA});
  assert.equal(result.accepted, true);
  assert.equal(result.verified, false);
  assert.match(result.verification_error, /temporary read failure/);
  assert.equal(f.invoke("torrent_details", {hash:hashA}).torrent.state, "stoppedDL");
});

test("rejects mass action, invalid key and public HTTP before sending requests", () => {
  const f = fixture();
  assert.equal(f.invoke("remove_with_files", {hash:"all"}).ok, false);
  assert.equal(f.calls.length, 0);
  const badKey = fixture({api_key:"wrong"});
  assert.equal(badKey.invoke("overview").ok, false);
  assert.equal(badKey.calls.length, 0);
  const badURL = fixture({base_url:"http://public.example.com:8080"});
  assert.equal(badURL.invoke("overview").ok, false);
  assert.equal(badURL.calls.length, 0);
});
