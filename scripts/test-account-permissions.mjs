import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createContext, runInContext} from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require = createRequire(import.meta.url), source = require('./test-plugin-source.cjs');
const root = new URL('../',import.meta.url), secret = 'PRIVATE_ACCOUNT_TEST_TOKEN';
const ok = body => ({status:200,body:typeof body === 'string' ? body : JSON.stringify(body)});
const denied = status => ({status,body:JSON.stringify({message:secret,error:{message:secret}})});
function fixture(id, route, overrides = {}, manualOAuth = false) {
  const tools = {}, kv = new Map(), requests = [];
  const config = {token:secret,user_token:secret,app_bearer_token:secret,bot_token:'123:PRIVATE_BOT_TEST_TOKEN',base_url:'https://nas.example.com',api_key:id === 'qbittorrent'?'qbt_'+'K'.repeat(28):secret,port:'6171',...overrides};
  const context=createContext({registerTool:(name,fn)=>{tools[name]=fn},registerCallback:()=>{},registerUI:()=>{},host:{
    language:()=> 'en',config:()=>JSON.stringify(config),
    storage(action,key,value){if(action==='put')kv.set(key,value);if(action==='delete')kv.delete(key);return action==='get'?kv.get(key)||'null':'{"saved":true}'},
    request(raw){const request=JSON.parse(raw);if(manualOAuth && request.auth==='oauth')throw Error('请先连接插件账号，或重新授权');assert.equal(request.method,'GET');requests.push(request);return JSON.stringify(route(new URL(request.url),request));}
  }});
  runInContext(source(fileURLToPath(new URL(id+'/',root))),context);
  return {tools,kv,requests,context,read:()=>JSON.parse(tools.account_info('{}')),info:()=>JSON.parse(kv.get('cuebo_account_info'))};
}
test('GitHub public-profile response remains useful when private email is unavailable',()=>{
  const f=fixture('github',()=>ok({id:1,login:'current',name:null,email:null}));
  assert.equal(f.read().ok,true);assert.equal(f.info().username,'current');assert.equal(f.info().email,undefined);assert.equal(f.requests.length,1);
});
test('GitHub installation-token fallback exposes resource scope rather than inventing a signed-in user',()=>{
  const f=fixture('github',url=>url.pathname==='/user'?denied(403):ok({total_count:2,repositories:[{name:'private-repo',owner:{login:'team-a'}},{owner:{login:'team-b'}}]}));
  assert.equal(f.read().ok,true);assert.equal(f.info().username,undefined);assert.equal(f.info().accountID,undefined);assert.equal(f.info().email,undefined);
  assert.match(f.info().fields[0].value,/not a signed-in user/);assert.ok(f.info().fields.some(x=>x.value==='team-b'));
  assert.ok(!JSON.stringify(f.info()).includes('private-repo'));assert.equal(f.requests[1].url,'https://api.github.com/installation/repositories?per_page=100&page=1');
});
test('GitHub installation scope supports manual tokens and bounds owner lists and pagination',()=>{
  const f=fixture('github',url=>url.pathname==='/user'?denied(403):ok({total_count:200,repositories:Array.from({length:12},(_,i)=>({owner:{login:'owner-'+i}}))}),{},true);
  assert.equal(f.read().ok,true);assert.equal(f.info().fields.find(x=>x.id==='repository_count').value,'200');assert.ok(f.info().fields.length<=12);assert.ok(f.info().fields.some(x=>x.id==='listing_scope'));
  assert.ok(f.requests.every(x=>x.headers.Authorization==='Bearer '+secret));assert.ok(!JSON.stringify(f.info()).includes(secret));
});
test('GitHub forbidden or malformed installation metadata does not become a verified identity',()=>{
  for(const response of [denied(403),ok({repositories:[]}),ok({total_count:-1,repositories:[]})]){
    const f=fixture('github',url=>url.pathname==='/user'?denied(403):response);assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);
  }
});
test('GitHub installation resources preserve enterprise-managed account names',()=>{
  const f=fixture('github',url=>url.pathname==='/user'?denied(403):ok({total_count:1,repositories:[{owner:{login:'user_enterprise'}}]}));
  assert.equal(f.read().ok,true);assert.ok(f.info().fields.some(x=>x.value==='user_enterprise'));assert.equal(f.info().username,undefined);
});
test('GitHub rate limits and server errors do not trigger additional profile probes',()=>{
  for(const status of [429,500]){const f=fixture('github',()=>denied(status));assert.equal(f.read().ok,false);assert.equal(f.requests.length,1);}
});
test('Calendar resolves the primary alias directly and is independent of list pagination',()=>{
  const f=fixture('google-calendar',url=>{assert.equal(url.pathname,'/calendar/v3/users/me/calendarList/primary');assert.equal(url.search,'');return ok({id:'current@example.com',accessRole:'owner',summary:'Primary'});});
  assert.equal(f.read().ok,true);assert.equal(f.info().email,'current@example.com');assert.equal(f.requests.length,1);
});
test('Calendar rejects a shared calendar or a contradictory non-primary response',()=>{
  for(const data of [{id:'shared@example.com',accessRole:'reader',primary:true},{id:'other@example.com',accessRole:'owner',primary:false}]){
    const f=fixture('google-calendar',()=>ok(data));assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);
  }
});
test('Calendar still refuses to treat an arbitrary list entry as the current user',()=>{
  const f=fixture('google-calendar',()=>ok({}));assert.equal(f.context.cueboCalendarAccount({items:[{id:'foreign@example.com',accessRole:'owner'}]}),null);assert.equal(f.kv.size,0);
});
test('Notion bot identity works without owner email or user-information capabilities',()=>{
  const f=fixture('notion',()=>ok({id:'bot-id',object:'user',type:'bot',name:null,bot:{owner:{type:'workspace',workspace:true}}}));
  assert.equal(f.read().ok,true);assert.equal(f.info().accountID,'bot-id');assert.equal(f.info().email,undefined);assert.equal(f.requests.length,1);
});
test('Notion does not confuse integration owner email with the current token bot identity',()=>{
  const f=fixture('notion',()=>ok({id:'bot-id',type:'bot',bot:{workspace_name:'Team',owner:{type:'user',user:{person:{email:'owner@example.com'}}}}}));
  assert.equal(f.read().ok,true);assert.equal(f.info().email,undefined);assert.ok(f.info().fields.some(x=>x.id==='owner_email'&&x.value==='owner@example.com'));
});
test('Telegram current bot remains identifiable when it has no username',()=>{
  const f=fixture('telegram-groups',()=>ok({ok:true,result:{id:123,is_bot:true,first_name:'Current bot'}}));
  assert.equal(f.read().ok,true);assert.equal(f.info().accountID,'123');assert.equal(f.info().username,undefined);
});
test('Telegram cannot publish a non-bot response as the bound bot',()=>{
  const f=fixture('telegram-groups',()=>ok({ok:true,result:{id:123,is_bot:false,username:'person'}}));assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);
});
test('X app-only or public-only mode does not infer a logged-in user',()=>{
  const f=fixture('twitter',()=>{throw Error('No user-context request is authorized')},{user_token:''});assert.equal(f.read().ok,false);assert.equal(f.requests.length,0);assert.equal(f.kv.size,0);
});
test('X user-context permission denial never falls back to a public profile as an identity',()=>{
  const f=fixture('twitter',()=>denied(403));assert.equal(f.read().ok,false);assert.equal(f.requests.length,1);assert.equal(new URL(f.requests[0].url).hostname,'api.x.com');assert.equal(f.kv.size,0);
});
test('V2EX public-only mode does not infer an identity without a Personal Access Token',()=>{
  const f=fixture('v2ex',()=>{throw Error('No account request should be issued')},{token:''});assert.equal(f.read().ok,false);assert.equal(f.requests.length,0);assert.equal(f.kv.size,0);
});
test('V2EX account reads use only the authenticated member route',()=>{
  const f=fixture('v2ex',(url,request)=>{assert.equal(url.pathname,'/api/v2/member');assert.equal(request.headers.Authorization,'Bearer '+secret);return ok({success:true,result:{id:1,username:'current'}});});
  assert.equal(f.read().ok,true);assert.equal(f.info().username,'current');assert.equal(f.requests.length,1);
});
test('qBittorrent requires a valid application version before recording a service instance',()=>{
  for(const body of ['<!doctype html><title>Login</title>','{"error":"Unauthorized"}','Ok.','']){
    const f=fixture('qbittorrent',()=>ok(body));assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);
  }
  for(const version of ['v5.2.0','v5.2.1alpha1','v5.2.0+build.1']){const f=fixture('qbittorrent',()=>ok(version));assert.equal(f.read().ok,true);assert.equal(f.info().workspace,'https://nas.example.com');}
});
test('Surge records a service only after recognizing a documented outbound mode',()=>{
  for(const mode of ['direct','proxy','rule']){const f=fixture('surge',()=>ok({mode}));assert.equal(f.read().ok,true);}
  for(const data of [{error:'Invalid key'},{mode:'rule',error:'Invalid key'},{},null,{mode:'unknown'}]){const f=fixture('surge',()=>ok(data));assert.equal(f.read().ok,false);assert.equal(f.kv.size,0);}
});
