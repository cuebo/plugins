const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const pkg = require("./plugin.json");
let saved = "null", response, calls = 0;
const tools = {};
function boot() {
  const ctx = vm.createContext({
    registerTool(name, fn) { tools[name] = args => JSON.parse(fn(JSON.stringify(args))); },
    host: {
      language: () => "zh-Hans",
      storage(op,key,value) {
        assert.equal(key,"feeds");
        if (op === "get") return saved;
        assert.equal(op,"put");
        assert.ok(Buffer.byteLength(value) <= 256000);
        saved = value;
        return '{"saved":true}';
      },
      request(raw) {
        calls++;
        assert.equal(JSON.parse(raw).method,"GET");
        if (!response) throw Error("permission denied");
        return JSON.stringify(response);
      }
    }
  });
  for (const file of ["scripts/sax.js","main.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname,file),"utf8"),ctx);
  return ctx;
}
let app = boot();
assert.equal(pkg.ui,true);
assert.deepEqual(Object.keys(tools).sort(),pkg.tools.map(t=>t.name).sort());
assert.match(JSON.stringify(app.dashboard({})),/Agent/);
assert.deepEqual(Object.keys(app.actions),["refresh"]);
app.dashboard({preview:true});
assert.equal(tools.subscribe({url:"http://example.org/feed"}).ok,false);
assert.equal(calls,0);
const url = "https://example.org/feed";
for (const body of ["<html/>","<rss><channel>","<!DOCTYPE rss><rss><channel/></rss>"]) {
  response = {status:200,body};
  assert.equal(tools.subscribe({url}).ok,false);
  assert.equal(saved,"null");
}
response = {status:200,body:`<rss><channel><title>Example &amp; Co</title>
<item><title>First</title><pubDate>Fri, 18 Dec 2026 12:00:00 +0800</pubDate>
<link>/1</link><description><![CDATA[<p>Hello &amp; world</p>]]></description></item>
<item><title>Repeated</title><link>/1</link></item>
<item><title>Unsafe</title><link>javascript:alert(1)</link></item>
</channel></rss>`};
const added = tools.subscribe({url});
assert.equal(added.count,2);
assert.equal(tools.subscribe({url:"https://EXAMPLE.org:443/feed"}).ok,false);
app = boot();
const items = tools.articles({}).articles;
assert.equal(items[0].summary,"Hello & world");
assert.equal(items[0].published,"2026-12-18T04:00:00.000Z");
assert.equal(items[1].link,"");
const home = app.dashboard({});
const route = home.components[1].tabs.tabs[0].children[0].card.onTap.navigate.route;
assert.equal(app.detail({route}).components.at(-1).button.onTap.openURL,"https://example.org/1");
assert.equal(app.detail({route:added.id}).components.length,3);
for (response of [null,{status:503},{status:302}]) {
  const stale = tools.articles({refresh:true});
  assert.ok(stale.feeds[0].error);
  assert.deepEqual(stale.articles,items);
}
response = {status:200,body:`<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom</title><entry>
<title>Next</title><link rel="self" href="https://example.org/api"/><link href="next?a=1&amp;b=2"/>
<updated>2026-12-19T04:00:00Z</updated><content type="html">&lt;b&gt;News&lt;/b&gt;</content></entry></feed>`};
assert.equal(tools.subscribe({url:"https://example.org/atom"}).count,1);
assert.doesNotMatch(JSON.stringify(app.dashboard({})),/"form"|"confirm"|"subscribe"|"remove"/);
assert.equal(tools.articles({limit:1}).articles[0].link,"https://example.org/next?a=1&b=2");
assert.equal(tools.articles({limit:1}).articles[0].summary,"News");
tools.unsubscribe({id:added.id});
assert.equal(tools.subscriptions({}).length,1);
assert.equal(tools.unsubscribe({id:added.id}).ok,false);
console.log("RSS, Atom, drawer, detail, storage, refresh and removal passed");
