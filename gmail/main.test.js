const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const manifest = JSON.parse(fs.readFileSync(__dirname + "/plugin.json", "utf8"));
const tools = {};
const requests = [];
const context = {
  registerTool(name, fn) { tools[name] = fn; },
  host: {
    language() { return "en"; },
    request(raw) {
      const input = JSON.parse(raw);
      requests.push(input);
      assert.equal(new URL(input.url).hostname, "gmail.googleapis.com");
      assert.equal(input.auth, "oauth");
      assert.equal(input.method, "POST");
      assert.equal(new URL(input.url).pathname, "/gmail/v1/users/me/messages/send");
      return JSON.stringify({status:200, body:JSON.stringify({id:"sent", threadId:"thread", messages:[], labels:[]})});
    }
  }
};
vm.runInNewContext(fs.readFileSync(__dirname + "/main.js", "utf8"), context);
assert.equal(Object.keys(tools).length, manifest.tools.length);
for (const item of manifest.tools) assert.equal(typeof tools[item.name], "function", item.name);
const call = (name, value) => JSON.parse(tools[name](JSON.stringify(value || {})));
assert.equal(call("send_message", {to:"to@example.com", subject:"你好", body:"正文"}).ok, true);
const raw = JSON.parse(requests.at(-1).body).raw;
assert.match(Buffer.from(raw.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"), /Subject: 你好\r\n/);
assert.equal(call("send_message", {to:"to@example.com\r\nBcc:evil@example.com", subject:"a", body:"b"}).ok, false);
assert.deepEqual(manifest.tools.map(tool => tool.name), ["send_message"]);
assert.equal(manifest.tools[0].requiresApproval, true);
assert.equal(manifest.oauth.scope, "https://www.googleapis.com/auth/gmail.send");
assert.equal(requests.length, 1);
console.log("Gmail plugin tests passed");
