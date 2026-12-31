const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = require("../scripts/test-plugin-source.cjs")(__dirname);
const manifest = JSON.parse(fs.readFileSync(__dirname + "/plugin.json", "utf8"));
const now = Math.floor(Date.now() / 1000);

function plugin(responses) {
  const tools = {};
  const cards = [];
  const storage = {};
  const requests = [];
  const host = {
    config: () => JSON.stringify({bot_token: "12345:TEST", chat_id: ""}),
    storage: (action, key, value) => {
      if (action === "get") return JSON.stringify(storage[key] ?? null);
      storage[key] = JSON.parse(value);
      return "null";
    },
    request: raw => {
      const request = JSON.parse(raw);
      const method = request.url.split("/").pop();
      requests.push(method);
      const result = responses[method];
      if (!result) throw new Error("Unexpected Telegram method: " + method);
      return JSON.stringify({status: 200, body: JSON.stringify({ok: true,
        result: typeof result === "function" ? result(JSON.parse(request.body)) : result})});
    },
    ui: (action) => { cards.push(action); return JSON.stringify({ok: true}); }
  };
  vm.runInNewContext(source, {
    host, registerTool: (name, fn) => { tools[name] = fn; },
    registerCallback: () => {}, Date, Math, JSON, String, Number,
    Array, Object, Boolean, isFinite
  }, {filename: "main.js"});
  return {tools, cards, storage, requests};
}

function assertDataOnly(app, result) {
  assert.equal(app.cards.length, 0);
  assert.ok(!("card_shown" in result));
}

{
  const update = (id, text) => ({update_id: id, message: {
    message_id: id, date: now, chat: {id: -100123, type: "supergroup", title: "产品讨论群"},
    from: {id: 42, username: "alice"}, text
  }});
  const app = plugin({getUpdates: [update(380, "第一条"), update(381, "第二条")]});
  const result = JSON.parse(app.tools.read_new_messages());
  assert.equal(result.count, 2);
  assertDataOnly(app, result);
  assert.equal(app.storage["next-update-id"], 382);
  assert.deepEqual(result.messages.map(message => message.text), ["第一条", "第二条"]);
}

{
  const app = plugin({getChat: {title: "产品讨论群", type: "supergroup", description: "产品讨论"},
    getChatMemberCount: 1284,
    getChatAdministrators: [{user: {id: 1, username: "owner"}, status: "creator"},
      {user: {id: 2, username: "mod"}, status: "administrator"}]});
  const result = JSON.parse(app.tools.get_group_info(JSON.stringify({chat_id: "-100123"})));
  assert.equal(result.member_count, 1284);
  assertDataOnly(app, result);
  assert.equal(result.title, "产品讨论群");
  assert.equal(result.administrators.length, 2);
}

{
  const app = plugin({getChatMember: {user: {id: 10, username: "newdesigner"},
    status: "restricted", can_send_messages: false, until_date: now + 3600}});
  const result = JSON.parse(app.tools.get_member_status(JSON.stringify({chat_id: "-100123",
    user_id: "10"})));
  assert.equal(result.status, "restricted");
  assertDataOnly(app, result);
  assert.equal(result.can_send_messages, false);
  assert.equal(result.username, "newdesigner");
}

{
  const app = plugin({});
  app.storage["pending-join-requests"] = [{chat_id: "-100123", chat_title: "产品讨论群",
    user_id: "10", username: "newdesigner", date: now}];
  const result = JSON.parse(app.tools.list_join_requests());
  assert.equal(result.requests.length, 1);
  assert.equal(result.current_status_unknown, true);
  assertDataOnly(app, result);
  assert.equal(result.requests[0].username, "newdesigner");
}

{
  const app = plugin({getChatMember: {user: {id: 10}, status: "member"}});
  const result = JSON.parse(app.tools.get_member_status(JSON.stringify({chat_id: "-100123",
    user_id: "10"})));
  assert.equal(result.ok, true);
  assertDataOnly(app, result);
  assert.deepEqual(app.requests, ["getChatMember"]);
}

{
  const app = plugin({sendMessage: {chat: {id: -100123}, message_id: 382, date: now}});
  const sent = JSON.parse(app.tools.send_message(JSON.stringify({chat_id: "-100123",
    text: "今晚 8 点开始测试新版"})));
  const replied = JSON.parse(app.tools.reply_message(JSON.stringify({chat_id: "-100123",
    message_id: 381, text: "收到"})));
  assert.equal(sent.ok, true);
  assert.equal(replied.ok, true);
  assert.equal(app.cards.length, 0, "write tools must not generate cards");
  assert.deepEqual(app.requests, ["sendMessage", "sendMessage"]);
}

{
  const app = plugin({});
  const names = Object.keys(app.tools).sort();
  assert.equal(names.length, 18);
  assert.deepEqual(names, manifest.tools.map(item => item.name).sort());
  assert.equal(manifest.tools.filter(item => item.requiresApproval).length, 12);
}

console.log("Telegram data and management tools tests passed");
