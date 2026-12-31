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
    config() { return JSON.stringify({property_id:"123456"}); },
    request(raw) {
      const input = JSON.parse(raw);
      requests.push(input);
      assert.equal(input.auth, "oauth");
      assert.ok(["analyticsdata.googleapis.com", "analyticsadmin.googleapis.com"].includes(new URL(input.url).hostname));
      return JSON.stringify({status:200, body:JSON.stringify({rows:[{metricValues:[{value:"3"}]}], accountSummaries:[{account:"accounts/1"}]})});
    }
  }
};
vm.runInNewContext(require("../scripts/test-plugin-source.cjs")(__dirname), context);
assert.equal(Object.keys(tools).length, manifest.tools.length);
for (const spec of manifest.tools) assert.equal(typeof tools[spec.name], "function", spec.name);
assert.equal(manifest.tools.find(spec => spec.name === "mutate_admin").requiresApproval, true);
assert.equal(manifest.tools.find(spec => spec.name === "mutate_data").requiresApproval, true);
const call = (name, args = {}) => JSON.parse(tools[name](JSON.stringify(args)));
assert.equal(call("list_properties").ok, true);
assert.match(requests.at(-1).url, /accountSummaries/);
assert.equal(call("run_report", {request_json:JSON.stringify({dateRanges:[{startDate:"7daysAgo",endDate:"today"}], metrics:[{name:"activeUsers"}]})}).ok, true);
assert.match(requests.at(-1).url, /v1beta\/properties\/123456:runReport/);
assert.equal(JSON.parse(requests.at(-1).body).limit, "100");
assert.equal(call("run_funnel", {request_json:"{}"}).ok, true);
assert.match(requests.at(-1).url, /v1alpha\/properties\/123456:runFunnelReport/);
assert.equal(call("search_change_history", {account_id:"987", request_json:"{}"}).ok, true);
assert.match(requests.at(-1).url, /v1alpha\/accounts\/987:searchChangeHistoryEvents/);
assert.equal(call("read_data", {resource:"propertyQuotasSnapshot"}).ok, true);
assert.ok(!requests.at(-1).url.includes("pageSize"));
assert.equal(call("query_data", {resource:"audienceLists/12:query", request_json:"{}"}).ok, true);
assert.match(requests.at(-1).url, /audienceLists\/12:query/);
assert.equal(call("mutate_data", {resource:"recurringAudienceLists", method:"POST", body_json:"{}"}).ok, true);
assert.equal(call("mutate_data", {resource:"otherResource", method:"POST", body_json:"{}"}).ok, false);
assert.equal(call("read_admin", {path:"properties/123456/dataStreams"}).ok, true);
for (const path of ["accounts/987/accessBindings/Ab_c-D=", "properties/123456/accessBindings/Ab_c-D=="]) {
  assert.equal(call("mutate_admin", {method:"PATCH", path, version:"v1alpha", body_json:'{"roles":["predefinedRoles/admin"]}'}).ok, true);
  assert.equal(new URL(requests.at(-1).url).pathname, "/v1alpha/" + path);
}
for (const path of ["accounts/987/accessBindings/Ab=c", "properties/123456/other/Ab=", "accounts/987/accessBindings/../x", "accounts/987/accessBindings/Ab=?x=1"]) {
  const count = requests.length;
  assert.equal(call("read_admin", {path}).ok, false);
  assert.equal(requests.length, count);
}
assert.equal(call("read_admin", {path:"properties/123456/measurementProtocolSecrets"}).ok, false);
assert.equal(call("mutate_admin", {method:"DELETE", path:"properties/123456"}).ok, false);
assert.equal(call("mutate_admin", {method:"PATCH", path:"properties/123456", body_json:"{}", query_json:'{"updateMask":"displayName"}'}).ok, true);
assert.match(requests.at(-1).url, /updateMask=displayName/);
assert.equal(call("mutate_admin", {method:"PATCH", path:"https://evil.example/", body_json:"{}"}).ok, false);
console.log("GA4 plugin tests passed");
