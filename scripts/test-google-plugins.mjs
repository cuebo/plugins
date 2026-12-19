import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createContext, runInContext} from "node:vm";

const root = new URL("../", import.meta.url);
const services = ["search-console", "google-drive", "google-docs", "google-sheets", "google-tasks", "google-calendar"];
const expected = {
  "search-console": {read:["list_sites", {}], write:["submit_sitemap", {site_url:"sc-domain:example.com", sitemap_url:"https://example.com/sitemap.xml"}], host:"www.googleapis.com"},
  "google-drive": {read:["list_files", {}], write:["create_folder", {name:"Test folder"}], host:"www.googleapis.com"},
  "google-docs": {read:["read_document", {document_id:"doc1"}], write:["create_document", {title:"Test document"}], host:"docs.googleapis.com"},
  "google-sheets": {read:["read_values", {spreadsheet_id:"sheet1", range:"Sheet1!A1:B2"}], write:["create_spreadsheet", {title:"Test spreadsheet"}], host:"sheets.googleapis.com"},
  "google-tasks": {read:["list_tasklists", {}], write:["create_task", {tasklist_id:"list1", title:"Test task"}], host:"tasks.googleapis.com"},
  "google-calendar": {read:["list_calendars", {}], write:["create_event", {event_json:JSON.stringify({summary:"Test", start:{date:"2026-12-01"}, end:{date:"2026-12-02"}})}], host:"www.googleapis.com"},
};
const writes = {
  "search-console":["submit_sitemap", "delete_sitemap"],
  "google-drive":["create_folder", "update_file", "move_file", "copy_file", "set_trash"],
  "google-docs":["create_document", "append_text", "replace_text", "batch_update"],
  "google-sheets":["create_spreadsheet", "update_values", "append_values", "clear_values", "batch_update"],
  "google-tasks":["create_task", "update_task", "move_task", "delete_task"],
  "google-calendar":["create_event", "update_event", "delete_event"],
};

for (const service of services) {
  const directory = new URL(`${service}/`, root);
  const manifest = JSON.parse(await readFile(new URL("plugin.json", directory), "utf8"));
  const tools = new Map();
  const requests = [];
  const context = createContext({
    host: {language:() => "en", request:raw => {
      const request = JSON.parse(raw);
      requests.push(request);
      return JSON.stringify({status:200, body:"{}"});
    }},
    registerTool:(name, callback) => tools.set(name, callback),
  });
  runInContext(await readFile(new URL("scripts/google-api.js", directory), "utf8"), context);
  runInContext(await readFile(new URL("main.js", directory), "utf8"), context);
  assert.deepEqual([...tools.keys()].sort(), manifest.tools.map(tool => tool.name).sort(), `${service} manifest and runtime disagree`);
  assert.deepEqual(manifest.tools.filter(tool => tool.requiresApproval).map(tool => tool.name).sort(), writes[service].sort());
  assert.equal(manifest.minAppVersion, "1.1");
  assert.ok(manifest.oauth.scope);
  if (service === "google-drive") {
    assert.equal(manifest.oauth.scope, "https://www.googleapis.com/auth/drive.file");
    assert.equal(manifest.oauth.provider, "google-drive-file");
  }
  for (const [kind, [name, input]] of Object.entries({read:expected[service].read, write:expected[service].write})) {
    const declared = manifest.tools.find(tool => tool.name === name);
    assert.equal(declared.requiresApproval === true, kind === "write", `${service}/${name} approval mismatch`);
    const output = JSON.parse(tools.get(name)(JSON.stringify(input)));
    assert.equal(output.ok, true, `${service}/${name}: ${output.error}`);
    const sent = requests.at(-1);
    assert.equal(sent.auth, "oauth");
    assert.equal(new URL(sent.url).hostname, expected[service].host);
    assert.ok(manifest.networkHosts.includes(new URL(sent.url).hostname));
  }
  assert.ok(manifest.tools.every(tool => tool.parameters === undefined ||
    Object.values(tool.parameters).every(parameter => ["string", "number", "boolean", "array"].includes(parameter.type))));
}
console.log("Google plugin manifests and smoke tests passed");
