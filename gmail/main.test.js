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
      if (input.url.endsWith("/profile")) return JSON.stringify({status:200, body:JSON.stringify({emailAddress:"test@example.com", messagesTotal:3})});
      if (input.url.includes("/messages/example?format=full")) return JSON.stringify({status:200, body:JSON.stringify({
        id:"example", threadId:"thread", labelIds:["INBOX"], payload:{mimeType:"text/plain", body:{data:"5L2g5aW9"},
          headers:[{name:"Subject", value:"测试"},{name:"From", value:"sender@example.com"}]}})});
      return JSON.stringify({status:200, body:JSON.stringify({id:"sent", threadId:"thread", messages:[], labels:[]})});
    }
  }
};
vm.runInNewContext(fs.readFileSync(__dirname + "/main.js", "utf8"), context);
assert.equal(Object.keys(tools).length, manifest.tools.length);
for (const item of manifest.tools) assert.equal(typeof tools[item.name], "function", item.name);
const call = (name, value) => JSON.parse(tools[name](JSON.stringify(value || {})));
assert.equal(call("profile").email, "test@example.com");
assert.equal(call("read_message", {message_id:"example"}).message.text, "你好");
assert.equal(call("read_message", {message_id:"../other"}).ok, false);
assert.equal(call("send_message", {to:"to@example.com", subject:"你好", body:"正文"}).ok, true);
const raw = JSON.parse(requests.at(-1).body).raw;
assert.match(Buffer.from(raw.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"), /Subject: 你好\r\n/);
assert.equal(call("send_message", {to:"to@example.com\r\nBcc:evil@example.com", subject:"a", body:"b"}).ok, false);
assert.equal(call("modify_message", {message_id:"example", add:["UNREAD"], remove:["INBOX"]}).ok, true);
assert.equal(call("modify_message", {message_id:"example", add:["UNKNOWN"]}).ok, false);
assert.equal(call("trash_message", {message_id:"example"}).ok, true);
console.log("Gmail plugin tests passed");
