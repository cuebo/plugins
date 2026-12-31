const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const source = require('../scripts/test-plugin-source.cjs')(__dirname);
const first = 'a'.repeat(32), second = 'b'.repeat(32), secret = 'PRIVATE_TEST_TOKEN';
const ok = (result, info = {}) => ({status:200, body:JSON.stringify({success:true, result, result_info:info})});
const denied = status => ({status:status || 403, body:JSON.stringify({success:false, errors:[{message:'Denied '+secret}]})});
const zone = (id, name) => ({id:'c'.repeat(32), name:'example.com', account:{id, name, access_token:secret}});
function setup(route, config = {}, options = {}) {
  const tools = {}, callbacks = {}, kv = new Map(), requests = [];
  vm.runInNewContext(source, {registerTool:(name, fn) => {tools[name] = fn;}, registerCallback:(name, fn) => {callbacks[name] = fn;}, host:{
    language:() => 'en', config:() => JSON.stringify({token:secret, ...config}),
    storage(action, key, value) {
      if (options.storageFails) throw Error('Storage unavailable');
      if (action === 'put') kv.set(key,value); if (action === 'delete') kv.delete(key);
      return action === 'get' ? kv.get(key) || 'null' : '{"saved":true}';
    },
    request(raw) {
      const request = JSON.parse(raw);
      if (options.manual && request.auth === 'oauth') throw Error('请先连接插件账号，或重新授权');
      if (options.manual) assert.equal(request.headers.Authorization, 'Bearer '+secret);
      else assert.equal(request.auth, 'oauth');
      assert.equal(request.method, 'GET');
      assert.equal(new URL(request.url).hostname, 'api.cloudflare.com');
      requests.push(request); if (options.offline) throw Error('Network '+secret);
      return JSON.stringify(route(new URL(request.url), request));
    }
  }});
  return {tools, callbacks, kv, requests, read:() => JSON.parse(tools.account_info('{}')), info:() => JSON.parse(kv.get('cuebo_account_info'))};
}
test('Cloudflare reproduces profile permission denial and reads the authorized zone account', () => {
  const f = setup(url => url.pathname.endsWith('/user') ? denied() : ok([zone(first, 'Product')]));
  assert.equal(f.requests.length, 0); assert.equal(f.read().ok, true);
  assert.equal(f.info().accountID, first); assert.equal(f.info().workspace, 'Product');
  assert.equal(f.info().email, undefined); assert.match(f.info().fields[0].value, /not the sign-in email/);
  assert.equal(f.requests.length, 2); assert.ok(!JSON.stringify(f.info()).includes(secret));
});
test('Cloudflare preserves current-user identity when profile permission is available', () => {
  const f = setup(() => ok({id:first,email:'current@example.com',first_name:'Current',last_name:'User',access_token:secret}));
  assert.equal(f.read().ok, true); assert.equal(f.info().email,'current@example.com');
  assert.equal(f.requests.length,1); assert.ok(!JSON.stringify(f.info()).includes(secret));
});
test('Cloudflare does not select the first of multiple accessible accounts', () => {
  const f = setup(url => url.pathname.endsWith('/user') ? denied() : ok([zone(first,'First'),zone(second,'Second'),zone(first,'First')]));
  assert.equal(f.read().ok,true); assert.equal(f.info().accountID,undefined);
  assert.match(f.info().displayName,/2 accessible accounts/);
  assert.ok(f.info().fields.some(field => field.value.includes(second)));
});
test('Cloudflare configured account uses exact details without reading another user profile', () => {
  const f = setup(url => {assert.equal(url.pathname, '/client/v4/accounts/'+second);return ok({id:second,name:'Selected',settings:{abuse_contact_email:'not-login@example.com'}});}, {account_id:second.toUpperCase()});
  assert.equal(f.read().ok,true); assert.equal(f.info().accountID,second);assert.equal(f.info().email,undefined);assert.equal(f.requests.length,1);
});
test('Cloudflare filters zone fallback to the configured account', () => {
  const f = setup(url => {
    if (url.pathname.endsWith('/accounts/'+second)) return denied();
    assert.equal(url.searchParams.get('account.id'),second);
    return ok([zone(first,'Foreign'),zone(second,'Selected')],{page:1,total_pages:5});
  }, {account_id:second});
  assert.equal(f.read().ok,true);assert.equal(f.info().accountID,second);assert.equal(f.info().workspace,'Selected');
  assert.ok(!JSON.stringify(f.info()).includes('Foreign'));
});
test('Cloudflare partial zone pages are not presented as a single bound account', () => {
  const f = setup(url => url.pathname.endsWith('/user') ? denied() : ok([zone(first,'First')],{page:1,total_pages:2}));
  assert.equal(f.read().ok,true);assert.equal(f.info().accountID,undefined);assert.match(f.info().displayName,/this page/);
});
test('Cloudflare Pages-only access verifies only the explicitly configured account ID', () => {
  const f = setup(url => url.pathname.endsWith('/pages/projects') ? ok([]) : denied(), {account_id:second});
  assert.equal(f.read().ok,true);assert.equal(f.info().accountID,second);assert.equal(f.info().workspace,undefined);
  assert.ok(f.info().fields.some(field => field.value.includes('Pages')));assert.equal(f.requests.length,3);
});
test('Cloudflare empty zones without a target do not invent a bound account or logged-in email', () => {
  const f = setup(url => url.pathname.endsWith('/user') ? denied() : ok([]));
  assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);assert.equal(f.requests.length,2);
});
test('Cloudflare invalid configuration and mismatched account responses do not guess another account', () => {
  const invalid = setup(() => {throw Error('must not request');},{account_id:'../other'});
  assert.equal(invalid.read().ok,false);assert.equal(invalid.requests.length,0);
  const mismatched = setup(() => ok({id:first,name:'Foreign'}),{account_id:second});
  assert.equal(mismatched.read().ok,false);assert.equal(mismatched.kv.size,0);assert.equal(mismatched.requests.length,1);
});
test('Cloudflare manual tokens share the same permission fallback', () => {
  const f = setup(url => url.pathname.endsWith('/user') ? denied() : ok([zone(first,'Manual account')]), {}, {manual:true});
  assert.equal(f.read().ok,true);assert.equal(f.info().workspace,'Manual account');assert.ok(!JSON.stringify(f.info()).includes(secret));
});
test('Cloudflare network errors, rate limits and server failures do not fan out identity requests', () => {
  for (const status of [0,429,500]) {
    const f = setup(() => denied(status),{},status===0?{offline:true}:{});
    assert.equal(f.read().ok,false);assert.equal(f.requests.length,1);assert.equal(f.kv.size,0);
  }
});
test('Cloudflare authentication failures and malformed zones never publish a false identity', () => {
  for (const response of [denied(401),ok({invalid:true}),ok([{account:{id:'invalid',name:'Bad'}}])]) {
    const f = setup(url => url.pathname.endsWith('/accounts/'+second) ? denied() : response,{account_id:second});
    assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);assert.ok(!JSON.stringify(f.read()).includes(secret));
  }
});
test('Cloudflare metadata remains best effort on legacy hosts with unavailable storage', () => {
  const f = setup(url => url.pathname.endsWith('/user') ? denied() : ok([zone(first,'Product')]),{}, {storageFails:true});
  assert.equal(f.read().ok,true);assert.equal(JSON.parse(f.callbacks.cuebo_account_info_saved('{}')).ok,true);
});
