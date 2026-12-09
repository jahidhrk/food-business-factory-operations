import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
const out=resolve('.sites-runtime/test-supabase');mkdirSync(out,{recursive:true});
for(const file of ['catalog','engine','demo-accounts','staff-directory'])writeFileSync(`${out}/${file}.mjs`,ts.transpileModule(readFileSync(`lib/${file}.ts`,'utf8').replace("from './catalog'","from './catalog.mjs'"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);
writeFileSync(`${out}/passwords.mjs`,ts.transpileModule(readFileSync('supabase/passwords.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);
const {staffDirectory}=await import(`${out}/staff-directory.mjs`);
const {passwordDigest}=await import(`${out}/passwords.mjs`);
const testSalt='01'.repeat(16),testHash=await passwordDigest('TestOnly!123',testSalt,210000);
const accounts=new Map(staffDirectory.map(account=>[account.username,{username:account.username,display_name:account.name,department:account.department,access_level:account.accessLevel,active:true,password_salt:testSalt,password_hash:testHash,password_iterations:210000}]));
const source=readFileSync('supabase/handler.ts','utf8').replace("from './passwords'","from './passwords.mjs'").replace(/from '\.\.\/lib\/(.*?)'/g,"from './$1.mjs'");
writeFileSync(`${out}/handler.mjs`,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);
globalThis.Deno={env:{get(name){return {SUPABASE_URL:'https://supabase.test',SUPABASE_SECRET_KEYS:'{"default":"test-server-key"}'}[name]}},serve(){}};
const {handle}=await import(`${out}/handler.mjs`);
let workspace=null;const sessions=new Map(),objects=new Map();
globalThis.fetch=async(url,init={})=>{
 const u=new URL(url),headers=new Headers(init.headers);
 assert.equal(headers.get('apikey'),'test-server-key');
 const method=init.method||'GET';const payload=typeof init.body==='string'?JSON.parse(init.body):init.body;
 if(u.pathname==='/rest/v1/factory_accounts'){const account=accounts.get(u.searchParams.get('username')?.slice(3));return Response.json(account?[account]:[]);}
 if(u.pathname==='/rest/v1/factory_workspace'){
  if(method==='GET')return Response.json(workspace?[workspace]:[]);
  if(method==='POST'){workspace??=structuredClone(payload);return new Response(null,{status:201});}
  if(method==='PATCH'){if(Number(u.searchParams.get('version')?.slice(3))!==workspace.version)return Response.json([]);workspace={...workspace,...structuredClone(payload)};return Response.json([workspace]);}
 }
 if(u.pathname==='/rest/v1/factory_sessions'){
  const token=u.searchParams.get('token_hash')?.slice(3);
  if(method==='GET')return Response.json(sessions.has(token)?[sessions.get(token)]:[]);
  if(method==='POST'){sessions.set(payload.token_hash,payload);return new Response(null,{status:201});}
  if(method==='DELETE'){if(token)sessions.delete(token);return new Response(null,{status:204});}
 }
 if(u.pathname.startsWith('/storage/v1/object/')){
  const id=u.pathname.split('/').at(-1);
  if(method==='POST'){objects.set(id,{body:init.body,type:headers.get('Content-Type')});return Response.json({});}
  if(method==='DELETE'){for(const p of payload.prefixes)objects.delete(p);return Response.json({});}
  if(method==='GET'){const obj=objects.get(id);return obj?new Response(obj.body,{headers:{'Content-Type':obj.type}}):new Response(null,{status:404});}
 }
 throw Error('Unexpected mock request '+url);
};
const req=(endpoint,token,body,origin='https://jahidhrk.github.io')=>new Request(`https://supabase.test/functions/v1/factory-api/${endpoint}`,{method:body?'POST':'GET',headers:{Origin:origin,...(token?{'X-Demo-Session':token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
async function login(role){const username=accounts.has(role)?role:role==='management'?'qc.op1':staffDirectory.find(a=>a.department===role&&a.accessLevel!=='operator')?.username;const response=await handle(req('login',null,{command:{type:'profile',username,password:'TestOnly!123'}}));assert.equal(response.status,200);return response.json();}
test('backend refuses unauthenticated operational reads and unknown origins',async()=>{assert.equal((await handle(req('operations'))).status,401);assert.equal((await handle(req('login',null,{username:'admin',password:'TestOnly!123'},'https://evil.test'))).status,403);});
test('incorrect demo credentials create no session',async()=>{const before=sessions.size;assert.equal((await handle(req('login',null,{username:'admin.demo',password:'wrong'}))).status,401);assert.equal(sessions.size,before);});
test('all 25 staff accounts get independent role-bound tokens with no password leakage',async()=>{const tokens=new Set();for(const account of staffDirectory){const data=await login(account.username);assert.equal(data.state.profile,account.department);assert.equal(data.state.actor.accessLevel,account.accessLevel);assert.equal(data.state.actor.username,account.username);assert.equal(data.user.name,account.name);assert.match(data.token,/^[a-f0-9]{64}$/);assert.ok(!sessions.has(data.token));assert.ok(!JSON.stringify(data).includes('password_hash'));tokens.add(data.token);}assert.equal(tokens.size,25);});
test('operator cannot change master data or forge admin role',async()=>{const account=await login('management');const cmd={type:'master',entry:{category:'Product',name:'Forged'}};assert.equal((await handle(req('operations',account.token,{version:account.version,command:cmd}))).status,400);assert.equal((await handle(req('operations',account.token,{version:account.version,command:{type:'profile',role:'admin'}}))).status,400);assert.equal(workspace.version,0);});
test('shared saves appear under the reader role and stale saves are rejected',async()=>{const admin=await login('admin'),qc=await login('qc');const response=await handle(req('operations',admin.token,{version:0,command:{type:'master',entry:{category:'Product',name:'Shared demo product'}}}));assert.equal(response.status,200);assert.equal(workspace.payload.profile,null);const read=await(await handle(req('operations',qc.token))).json();assert.equal(read.state.profile,'qc');assert.ok(read.state.masters.some(m=>m.name==='Shared demo product'));assert.equal((await handle(req('operations',admin.token,{version:0,command:{type:'master',entry:{category:'Product',name:'Stale'}}}))).status,409);});
test('parallel writes use optimistic CAS and keep exactly one update',async()=>{const a=await login('admin');const v=workspace.version;const requests=[1,2].map(i=>handle(req('operations',a.token,{version:v,command:{type:'master',entry:{category:'Product',name:`Concurrent ${i}`}}})));const results=await Promise.all(requests);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(workspace.version,v+1);});
test('attachments are persisted and downloaded only through a valid session',async()=>{const a=await login('admin');const fd=new FormData();fd.append('record','DEMO-PLANNING');fd.append('file',new File(['%PDF-1.7 demo'],'note.pdf',{type:'application/pdf'}));const res=await handle(new Request('https://supabase.test/functions/v1/factory-api/attachments',{method:'POST',headers:{Origin:'https://jahidhrk.github.io','X-Demo-Session':a.token},body:fd}));assert.equal(res.status,200);const saved=await res.json();const id=saved.state.records.find(r=>r.id==='DEMO-PLANNING').attachments.at(-1).id;assert.equal((await handle(req(`attachments?id=${id}`,a.token))).status,200);assert.equal((await handle(req(`attachments?id=${id}`))).status,401);});
test('logout revokes the session on the backend',async()=>{const a=await login('admin');assert.equal((await handle(req('logout',a.token,{}))).status,200);assert.equal((await handle(req('operations',a.token))).status,401);});
test('expired sessions cannot access saved records',async()=>{const a=await login('qc');for(const value of sessions.values())if(value.department==='qc')value.expires_at='2020-01-01T00:00:00Z';assert.equal((await handle(req('operations',a.token))).status,401);});

test('old browser can save a new draft despite an outdated workspace version',async()=>{
 const {blankData,formById}=await import(`${out}/catalog.mjs`);
 const account=await login('admin');const beforeCount=workspace.payload.records.length;
 workspace.version+=1;const currentVersion=workspace.version;
 const data=blankData(formById.chiller);data.sign.remarks='Keep my last-stage input';
 const response=await handle(req('operations',account.token,{version:account.version,command:{type:'save',form:'chiller',data,batch:''}}));assert.equal(response.status,200);
 const saved=await response.json();assert.equal(saved.version,currentVersion+1);assert.equal(saved.state.records.length,beforeCount+1);assert.equal(saved.state.records[0].data.sign.remarks,'Keep my last-stage input');
 // Stale edits of existing records still need conflict handling; never silently overwrite.
 const stale=await handle(req('operations',account.token,{version:account.version,command:{type:'save',id:saved.state.records[0].id,form:'chiller',data,batch:''}}));assert.equal(stale.status,409);
});

test('old shared demo accounts are disabled',async()=>{for(const username of ['admin.demo','qc.demo','warehouse.demo'])assert.equal((await handle(req('login',null,{username,password:'Demo123!'}))).status,401);});
test('operator cannot approve, and another department head cannot approve the QC record',async()=>{for(const username of ['qc.op1','qc.op2','rashel.ahmed']){const a=await login(username);assert.equal((await handle(req('operations',a.token,{version:workspace.version,command:{type:'approve',id:'DEMO-RECEIVING',note:'Trying to approve',actor:{accessLevel:'admin'},role:'admin'}}))).status,400);}const head=await login('helal.qc');const res=await handle(req('operations',head.token,{version:workspace.version,command:{type:'approve',id:'DEMO-RECEIVING',note:'Inspection verified'}}));assert.equal(res.status,200);const result=await res.json();assert.equal(result.state.records.find(r=>r.id==='DEMO-RECEIVING').data.sign.approved_by,'Mr. Helal');assert.equal(workspace.payload.actor,undefined);});
test('deactivated account loses access with its existing session',async()=>{const a=await login('rd.op1');accounts.get('rd.op1').active=false;assert.equal((await handle(req('operations',a.token))).status,401);accounts.get('rd.op1').active=true;});
