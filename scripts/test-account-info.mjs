import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {test} from 'node:test';
const require = createRequire(import.meta.url), loadSource = require('./test-plugin-source.cjs');
const root = new URL('../', import.meta.url);
const upgrades = JSON.parse(readFileSync(new URL('account-info/upgrades.json', import.meta.url)));
const baseline = JSON.parse(readFileSync(new URL('account-info/legacy-contracts.json', import.meta.url)));
const read = id => JSON.parse(readFileSync(new URL(id + '/plugin.json', root)));
const secret = 'PRIVATE_TEST_CREDENTIAL';
const fixtures = {
  ga4: {response:{accountSummaries:[{account:"accounts/123",displayName:"Product analytics",access_token:secret}]},field:"accountID",expected:"accounts/123"},
  github: {response:{id:123,login:'current-user',name:'Current User',email:'current@example.com',access_token:secret}, field:'username', expected:'current-user'},
  notion: {response:{id:'bot-id',type:'bot',name:'Workspace integration',bot:{workspace_name:'Product',owner:{type:'user',user:{person:{email:'owner@example.com'}}}},access_token:secret}, field:'workspace', expected:'Product'},
  cloudflare: {response:{success:true,result:{id:'a'.repeat(32),name:'Cloud account',access_token:secret}}, field:'workspace', expected:'Cloud account'},
  v2ex: {response:{success:true,result:{id:123,username:'current-v2ex',token:secret}}, field:'username', expected:'current-v2ex'},
  twitter: {response:{data:{id:'123',username:'current-x',name:'Current X',access_token:secret}}, field:'username', expected:'current-x'},
  'google-calendar': {response:{items:[{id:'foreign@example.com',primary:false,accessRole:'owner'},{id:'current@example.com',primary:true,accessRole:'owner',summary:'Primary'}]},field:'email',expected:'current@example.com'},
  'telegram-groups': {response:{ok:true,result:{id:123,is_bot:true,username:'current_bot',first_name:'Current Bot',token:secret}},field:'username',expected:'current_bot'},
  qbittorrent: {response:'v5.2.0',field:'workspace',expected:'https://nas.example.com:8443'},
  surge: {response:{mode:'rule'},field:'workspace',expected:'http://127.0.0.1:6171'},
};
function fixture(id, options = {}) {
  const tools = {}, callbacks = {}, kv = new Map(), requests = [];
  const config = {token:secret,bot_token:'123:PRIVATE_TEST_CREDENTIAL',user_token:secret,app_bearer_token:secret,
    account_id:'a'.repeat(32),api_key:id==='qbittorrent'?'qbt_'+'K'.repeat(28):secret,base_url:'https://nas.example.com:8443',port:'6171'};
  const context = createContext({host:{
    config:() => JSON.stringify(config), language:()=>'en',
    storage(action,key,value) {
      if (options.storageFails) throw new Error('legacy host storage unavailable');
      if (action==='put') kv.set(key,value);
      if (action==='delete') kv.delete(key);
      return action==='get'?(kv.get(key)||'null'):JSON.stringify({saved:true});
    },
    request(raw) {
      const request=JSON.parse(raw); requests.push(request);
      if (options.offline) throw new Error('private network error: '+secret);
      if (options.denied) return JSON.stringify({status:401,body:JSON.stringify({error:secret,message:secret,success:false})});
      const data=options.response === undefined?fixtures[id].response:options.response;
      return JSON.stringify({status:200,body:typeof data==='string'?data:JSON.stringify(data)});
    }
  },registerTool:(name,fn)=>{tools[name]=fn},registerCallback:(name,fn)=>{callbacks[name]=fn},
  registerUI:()=>{},registerMiddleware:()=>{}});
  runInContext(loadSource(fileURLToPath(new URL(id+'/',root))),context,{filename:id+'/package.js'});
  return {context,tools,callbacks,kv,requests,invoke:()=>JSON.parse(tools.account_info('{}'))};
}
for (const {id} of upgrades) {
  test(id+': preserves legacy tools, required config, permissions and minimum App version',()=>{
    const current=read(id), previous=baseline[id];
    for (const key of ['minAppVersion','minAppBuild','networkHosts','oauth']) assert.deepEqual(current[key]??null,previous[key]??null,key);
    for (const old of previous.config||[]) assert.deepEqual(current.config.find(f=>f.id===old.id),old);
    for (const added of current.config||[]) if (!(previous.config||[]).some(f=>f.id===added.id)) assert.notEqual(added.required,true);
    for (const old of previous.tools) {
      const actual=current.tools.find(t=>t.name===old.name);assert.ok(actual,old.name);
      for(const key of ['parameters','requiresApproval','onSelect']) assert.deepEqual(actual[key],old[key],old.name+'/'+key);
    }
    assert.notEqual(current.version,previous.version);
  });
}
for (const id of Object.keys(fixtures)) {
  test(id+': publishes only public identity using legacy APIs and existing hosts',()=>{
    const f=fixture(id),manifest=read(id);
    assert.equal(f.requests.length,0,'loading a package must not make requests');
    const result=f.invoke();assert.equal(result.ok,true,JSON.stringify(result));
    const info=JSON.parse(f.kv.get('cuebo_account_info'));assert.equal(info[fixtures[id].field],fixtures[id].expected);
    assert.ok(!JSON.stringify(info).includes(secret));
    assert.ok(!JSON.stringify(info).includes('qbt_'+'K'.repeat(28)));
    assert.ok(!JSON.stringify(info).includes('foreign@example.com'));
    assert.ok(f.requests.every(r=>r.method==='GET'),'account lookups must never write');
    for(const r of f.requests) assert.ok((manifest.networkHosts||[]).length===0||(manifest.networkHosts||[]).includes(new URL(r.url).hostname));
    assert.equal(manifest.tools.find(t=>t.name==='account_info').requiresApproval,undefined);
  });
  test(id+': metadata storage failures do not break the account tool on old hosts',()=>{
    assert.equal(fixture(id,{storageFails:true}).invoke().ok,true);
  });
  test(id+': failed authorization does not expose credentials or fail configuration callbacks',()=>{
    const f=fixture(id,{denied:true});f.kv.set('cuebo_account_info','{"username":"old"}');
    assert.equal(f.invoke().ok,false);
    const result=JSON.parse(f.callbacks.cuebo_account_info_saved('{}'));
    assert.equal(result.ok,true);assert.equal(result.account_info_available,false);
    assert.equal(f.kv.has('cuebo_account_info'),false);
    assert.ok(!JSON.stringify(result).includes(secret));
    assert.ok(!JSON.stringify(f.invoke()).includes(secret));
  });
  test(id+': unavailable networks do not break configuration save',()=>{
    const f=fixture(id,{offline:true});assert.equal(JSON.parse(f.callbacks.cuebo_account_info_saved('{}')).ok,true);
  });
}
test('public profile lookup of a different user does not replace the bound account',()=>{
  const x=fixture('twitter',{response:{code:200,user:{id:'456',screen_name:'other-user'}}});
  x.tools.get_profile('{"username":"other-user"}');assert.equal(x.kv.size,0);
  const v=fixture('v2ex',{response:{id:456,username:'other-user'}});
  v.context.v2exRequest('GET','/api/members/show.json?username=other-user',null,false);assert.equal(v.kv.size,0);
});
test('Calendar never treats a shared or another user’s calendar as current identity',()=>{
  const f=fixture('google-calendar',{response:{items:[{id:'other@example.com',primary:false,accessRole:'owner'}]}});
  assert.equal(f.invoke().ok,false);assert.equal(f.kv.size,0);
});
test('shared metadata helper bounds payloads and rejects credential fields',()=>{
  const f=fixture('github');
  const fields=Array.from({length:12},(_,i)=>({id:'field'+i,label:'名称'.repeat(128),value:'内容'.repeat(128)}));
  fields.push({id:'password',label:'Password',value:secret});
  const info=f.context.cueboAccountInfo.publish({username:'current',token:secret,fields});
  const raw=f.kv.get('cuebo_account_info');assert.ok(Buffer.byteLength(raw,'utf8')<=16384);assert.ok(!raw.includes(secret));assert.equal(info.username,'current');
});
test('Google optional notes preserve existing authorization scopes',()=>{
  for(const id of ['google-docs','google-sheets','google-tasks','ga4','search-console']) {
    const manifest=read(id);assert.equal(manifest.accountInfo.configFields.displayName,'account_label');
    assert.equal(manifest.config.find(f=>f.id==='account_label').type,'text');assert.ok(!manifest.config.find(f=>f.id==='account_label').required);
    assert.deepEqual(manifest.oauth,baseline[id].oauth);
  }
});
