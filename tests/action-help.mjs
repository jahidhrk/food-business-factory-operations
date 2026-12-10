import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
const out=resolve('.sites-runtime/test-action-help');mkdirSync(out,{recursive:true});
for(const file of ['catalog','engine','trace','action-help']){const source=readFileSync(`lib/${file}.ts`,'utf8').replace(/from '\.\/(catalog|engine|trace)'/g,"from './$1.mjs'");writeFileSync(`${out}/${file}.mjs`,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);}
const {seed,execute}=await import(`${out}/engine.mjs`);
const {formById,blankData}=await import(`${out}/catalog.mjs`);
const {actionBlockers}=await import(`${out}/action-help.mjs`);
const fresh=()=>({...seed(),profile:'admin'});
test('empty-batch help identifies planning owner and all missing sections without writing data',()=>{
 const s=fresh();s.batches=[];const r=s.records.find(r=>r.form==='vegetable');r.batch='';r.data=blankData(formById.vegetable);const before=JSON.stringify(s);
 const items=actionBlockers(s,r,'submit');assert.equal(items.find(x=>x.key==='batch').department,'production_low');assert.match(items.find(x=>x.key==='batch').next,/approve/);assert.ok(items.filter(x=>x.key.startsWith('fields:')).length>1);assert.equal(JSON.stringify(s),before);
});
test('approval help identifies exact QC hold, check owner and transfer imbalance together',()=>{
 const s=fresh(),nc=s.records.find(r=>r.form==='nc'),transfer=s.records.find(r=>r.form==='packing_transfer'),r=s.records.find(r=>r.form==='fg_receipt');nc.status='Approved';s.batches[0].status='Hold';transfer.status='Draft';r.status='Submitted';r.data.header.packing_transfer_record_id='missing';
 const before=JSON.stringify(s),items=actionBlockers(s,r,'approve','Verified');assert.ok(items.some(x=>x.record===nc.id&&x.department==='qc'));assert.ok(items.some(x=>x.record===transfer.id&&x.department==='production_high'));assert.ok(items.some(x=>x.key==='transfer'));assert.equal(JSON.stringify(s),before);
});
test('operators see who can approve, and blank note has an explicit next step',()=>{
 const s=fresh(),r=s.records.find(r=>r.form==='vegetable');r.status='Submitted';s.profile='qc';s.actor={username:'qc.op1',name:'Operator',department:'qc',accessLevel:'operator'};
 const items=actionBlockers(s,r,'approve');assert.match(items.find(x=>x.key==='permission').next,/head or Admin/);assert.equal(items.find(x=>x.key==='permission').department,'qc');assert.ok(items.some(x=>x.key==='note'));
});
test('preview catches real engine quality failure and never posts a stock movement',()=>{
 const s=fresh(),r=s.records.find(r=>r.form==='receiving');r.status='Submitted';r.data.decision.quality_result='Not pass';const before=JSON.stringify(s);
 assert.ok(actionBlockers(s,r,'approve','Verified').some(x=>/passing quality/.test(x.reason)));assert.equal(JSON.stringify(s),before);
});
test('ready approval has no blockers, and successful preview also leaves data untouched',()=>{
 const s=fresh(),r=s.records.find(r=>r.form==='receiving');r.status='Submitted';const before=JSON.stringify(s);assert.deepEqual(actionBlockers(s,r,'approve','Verified'),[]);assert.equal(JSON.stringify(s),before);assert.ok(execute(s,{type:'approve',id:r.id,note:'Verified'}).lots.length>s.lots.length);
});
test('cleared batch selection and completed fields remove their blockers',()=>{
 const s=fresh(),r=s.records.find(r=>r.form==='vegetable');assert.ok(!actionBlockers(s,r,'submit').some(x=>x.key==='batch'||x.key.startsWith('fields:')));
});
