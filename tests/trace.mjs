import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
const out=resolve('.sites-runtime/test-trace');mkdirSync(out,{recursive:true});
for(const file of ['catalog','engine','trace']){const source=readFileSync(`lib/${file}.ts`,'utf8').replace(/from '\.\/(catalog|engine)'/g,"from './$1.mjs'");writeFileSync(`${out}/${file}.mjs`,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);}
const {seed,execute}=await import(`${out}/engine.mjs`);
const {traceTasks,recordResponsibility}=await import(`${out}/trace.mjs`);
test('submitted NC names QC, actual reason and mismatched product without changing data',()=>{
 let s=seed();s.profile='qc';const nc=s.records.find(r=>r.form==='nc');nc.data.header.product_name='CCS';nc.data.rows[0].nc_characteristic='Shape and size problem';s=execute(s,{type:'submit',id:nc.id});const before=JSON.stringify(s);
 const tasks=traceTasks(s,[nc.batch]);const hold=tasks.find(t=>t.record===nc.id);assert.equal(hold.department,'qc');assert.equal(hold.kind,'Hold');assert.match(hold.reason,/Shape and size problem/);assert.match(hold.reason,/Report product: CCS/);assert.match(hold.action,/QC head review/);assert.equal(JSON.stringify(s),before);
});
test('pending process checks follow current form owner and reviewer',()=>{
 const s=seed(),batch=s.batches[0].id;const transfer=s.records.find(r=>r.form==='packing_transfer');transfer.status='Draft';let task=traceTasks(s,[batch]).find(t=>t.form==='packing_transfer');assert.equal(task.department,'production_high');transfer.status='Submitted';task=traceTasks(s,[batch]).find(t=>t.form==='packing_transfer');assert.equal(task.department,'production_high');assert.equal(task.kind,'Review');assert.ok(!traceTasks(s,[batch]).some(t=>t.form==='product_lab'));
});
test('record responsibility uses current allocation instead of entered sign-off names',()=>{
 const s=seed();assert.equal(recordResponsibility({...s.records.find(r=>r.form==='water_lab'),status:'Draft'}).department,'laboratory');assert.equal(recordResponsibility({...s.records.find(r=>r.form==='sieving'),status:'Draft'}).department,'rd');assert.equal(recordResponsibility({...s.records.find(r=>r.form==='dispatch'),status:'Draft'}).department,'logistics');assert.equal(recordResponsibility({...s.records.find(r=>r.form==='fg_receipt'),status:'Submitted'}).department,'warehouse');
});
test('upstream material hold and unexplained stored hold route to QC',()=>{const s=seed(),batch=s.batches[0];s.lots.find(l=>l.id===batch.inputs[0].lot).status='Hold';batch.status='Hold';const tasks=traceTasks(s,[batch.id]);assert.ok(tasks.some(t=>t.key.startsWith('input:')&&t.department==='qc'));assert.ok(tasks.some(t=>t.key.startsWith('status:')&&t.department==='qc'));});
test('warehouse readiness links the retained NC hold and clears only after approved correction',async()=>{
 const {receiptApprovalTasks}=await import(`${out}/trace.mjs`);
 const {batchBlocked}=await import(`${out}/engine.mjs`);
 let s=seed();s.profile='qc';const nc=s.records.find(r=>r.form==='nc');
 s=execute(s,{type:'submit',id:nc.id});s=execute(s,{type:'approve',id:nc.id,note:'Hold pending correction'});
 const receipt=s.records.find(r=>r.form==='fg_receipt');receipt.status='Submitted';
 assert.ok(receiptApprovalTasks(s,receipt).some(t=>t.record===nc.id&&t.kind==='Hold'));
 s=execute(s,{type:'revise',id:nc.id,note:'Verify correction and release'});const copy=s.records[0];
 assert.equal(batchBlocked(s,nc.batch),true);
 copy.data.rows[0].disposition='Release after correction';copy.data.rows[0].correction_method='Verified corrected defect';
 s=execute(s,{type:'submit',id:copy.id});assert.equal(batchBlocked(s,nc.batch),true);
 s=execute(s,{type:'approve',id:copy.id,note:'Correction verified'});
 assert.equal(batchBlocked(s,nc.batch),false);
 assert.ok(!receiptApprovalTasks(s,receipt).some(t=>t.kind==='Hold'));
 assert.equal(s.records.find(r=>r.id===nc.id).data.rows[0].disposition,'Hold');
});
