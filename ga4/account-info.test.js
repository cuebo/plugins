const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const source = require('../scripts/test-plugin-source.cjs')(__dirname);
function setup(data, config = {}, storageFails = false) {
  const tools = {}, callbacks = {}, saved = new Map(), requests = [];
  const context = vm.createContext({registerTool: (id, fn) => {tools[id] = fn;}, registerCallback: (id, fn) => {callbacks[id] = fn;}, host: {
    language: () => 'en', config: () => JSON.stringify(config),
    storage(action, key, value) {if (storageFails) throw Error('storage unavailable'); if (action === 'put') saved.set(key, value); if (action === 'delete') saved.delete(key);},
    request(raw) {requests.push(JSON.parse(raw)); return JSON.stringify({status:200, body: JSON.stringify(data)});}
  }});
  vm.runInContext(source, context);
  return {saved, requests, tools, callbacks, context, read: () => JSON.parse(tools.account_info('{}')), info: () => JSON.parse(saved.get('cuebo_account_info'))};
}
const account = (id, name, properties = []) => ({account:'accounts/' + id, displayName:name, propertySummaries:properties});
test('GA4 publishes accessible resources with no manual account note or default property', () => {
  const f = setup({accountSummaries:[account(1, 'Product')]});
  assert.equal(f.requests.length, 0);
  assert.equal(f.read().ok, true);
  assert.equal(f.info().displayName, 'Product');
  assert.equal(f.info().accountID, 'accounts/1');
  assert.equal(f.info().email, undefined);
  assert.match(f.info().fields[0].value, /not the Google sign-in identity/);
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].url, 'https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200');
  assert.equal(f.requests[0].auth, 'oauth');
  assert.equal(f.requests[0].method, 'GET');
});
test('GA4 matches the default property rather than choosing the first accessible account', () => {
  const f = setup({accountSummaries:[account(1, 'Other'), account(2, 'Selected', [{property:'properties/99', displayName:'Mobile'}])]}, {property_id:'properties/99'});
  assert.equal(f.read().ok, true);
  assert.equal(f.info().accountID, 'accounts/2');
  assert.equal(f.info().workspace, 'Mobile');
  assert.ok(f.info().fields.some(x => x.value === 'properties/99'));
});
test('GA4 does not pick one account when several are accessible', () => {
  const f = setup({accountSummaries:[account(1, 'First'), account(2, 'Second')]}); f.read();
  assert.equal(f.info().accountID, undefined);
  assert.match(f.info().displayName, /2 accessible Analytics accounts/);
  assert.ok(f.info().fields.some(x => x.value.includes('accounts/2')));
});
test('GA4 explicitly labels a partial page and does not infer a single bound account', () => {
  const f = setup({accountSummaries:[account(1, 'First')], nextPageToken:'private-page-token'}); f.read();
  assert.equal(f.info().accountID, undefined);
  assert.match(f.info().displayName, /this page/);
  assert.ok(!JSON.stringify(f.info()).includes('private-page-token'));
});
test('GA4 does not present an unverified default property from configuration as verified', () => {
  const f = setup({accountSummaries:[account(1, 'First')]}, {property_id:'999', account_label:'Personal account'}); f.read();
  assert.equal(f.info().workspace, undefined);
  assert.ok(!JSON.stringify(f.info()).includes('Personal account'));
});
test('GA4 valid empty resources are distinct from missing account metadata', () => {
  const f = setup({}); assert.equal(f.read().ok, true);
  assert.match(f.info().displayName, /no accessible Analytics accounts/);
  assert.equal(f.info().fields.find(x => x.id === 'resource_count').value, '0');
});
test('GA4 copies only allowed public resource fields and bounds a large account list', () => {
  const f = setup({accountSummaries:Array.from({length:20}, (_, i) => ({...account(i + 1, 'Product'), access_token:'PRIVATE_SECRET', email:'not-a-login@example.com'}))}); f.read();
  assert.ok(!JSON.stringify(f.info()).includes('PRIVATE_SECRET'));
  assert.ok(!JSON.stringify(f.info()).includes('not-a-login@example.com'));
  assert.ok(f.info().fields.length <= 12);
  assert.ok(f.info().fields.some(x => x.id === 'resource_listing'));
});
test('GA4 list_properties updates the public summary without adding HTTP requests or changing its result', () => {
  const data = {accountSummaries:[account(1, 'Product')]}, f = setup(data);
  const result = JSON.parse(f.tools.list_properties('{}'));
  assert.deepEqual(result, {ok:true, accounts:data.accountSummaries, next_page_token:null});
  assert.equal(f.requests.length, 1); assert.equal(f.info().displayName, 'Product');
});
test('GA4 later list pages do not replace the first-page snapshot with an arbitrary account', () => {
  const f = setup({accountSummaries:[account(2, 'Later')]});
  f.saved.set('cuebo_account_info', '{"displayName":"Original"}');
  assert.equal(JSON.parse(f.tools.list_properties('{"page_token":"page2"}')).ok, true);
  assert.equal(f.info().displayName, 'Original');
});
test('GA4 storage failure never changes an existing business tool result', () => {
  const f = setup({accountSummaries:[account(1, 'Product')]}, {}, true);
  assert.equal(JSON.parse(f.tools.list_properties('{}')).ok, true);
  assert.equal(f.read().ok, true);
});
test('GA4 malformed public resource data cannot block list_properties', () => {
  const f = setup({accountSummaries:'invalid'});
  assert.equal(JSON.parse(f.tools.list_properties('{}')).ok, true);
  assert.equal(f.saved.size, 0);
  assert.equal(f.read().ok, false);
});
