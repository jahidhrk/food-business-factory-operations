import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
const out=resolve('.sites-runtime/test-engine');mkdirSync(out,{recursive:true});
for(const file of ['catalog','engine']){const source=readFileSync(`lib/${file}.ts`,'utf8').replace("from './catalog'","from './catalog.mjs'");writeFileSync(`${out}/${file}.mjs`,ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);}
const {seed,execute,validateRecord,missingChecks,batchBlocked}=await import(`${out}/engine.mjs`);
const {forms,formById,blankData}=await import(`${out}/catalog.mjs`);
const fresh=()=>{const s=seed();s.profile='admin';return s;};
const act=(s,command)=>execute(s,command);
const save=(s,form,data,batch='')=>{const next=act(s,{type:'save',form,data,batch});return [next,next.records[0].id];};
const submitApprove=(s,id)=>act(act(s,{type:'submit',id}),{type:'approve',id,note:'Verified for automated demo test'});
test('catalog maps every source form page exactly once and adds three digital extensions',()=>{assert.equal(forms.length,21);assert.deepEqual(forms.filter(f=>f.page).map(f=>f.page).sort((a,b)=>a-b),Array.from({length:18},(_,i)=>i+2));for(const f of forms){assert.equal(new Set(f.sections.map(s=>s.id)).size,f.sections.length);for(const s of f.sections)assert.equal(new Set(s.fields.map(x=>x.key)).size,s.fields.length);}});
test('management cannot edit or approve operational records',()=>{const s=fresh();s.profile='management';assert.throws(()=>act(s,{type:'save',form:'receiving',data:blankData(formById.receiving)}),/cannot create/);assert.throws(()=>act(s,{type:'approve',id:'DEMO-RECEIVING',note:'x'}),/cannot review/);});
test('warehouse cannot approve a QC receiving record',()=>{const s=fresh();s.profile='warehouse';assert.throws(()=>act(s,{type:'approve',id:'DEMO-RECEIVING',note:'x'}),/cannot review/);});
test('receiving approval creates the exact lot quantity only once',()=>{let s=fresh();const count=s.lots.length;s=act(s,{type:'approve',id:'DEMO-RECEIVING',note:'Four samples verified'});assert.equal(s.lots.length,count+1);assert.equal(s.lots.at(-1).quantity,120);assert.equal(s.lots.at(-1).status,'Released');assert.throws(()=>act(s,{type:'approve',id:'DEMO-RECEIVING',note:'again'}),/Only submitted/);});
test('failed QC result cannot release stock',()=>{const s=fresh();s.records.find(r=>r.id==='DEMO-RECEIVING').data.decision.quality_result='Not pass';assert.throws(()=>act(s,{type:'approve',id:'DEMO-RECEIVING',note:'test'}),/passing quality/);});
test('required fields are checked at submission, not draft save',()=>{let [s,id]=save(fresh(),'receiving',blankData(formById.receiving));assert.equal(s.records[0].status,'Draft');assert.throws(()=>act(s,{type:'submit',id}),/required/);});
test('production order creates unique batch',()=>{let s=fresh();s=submitApprove(s,'DEMO-PLANNING');assert(s.batches.some(b=>b.id==='DEMO-HSS-1005-02'));const d=structuredClone(s.records.find(r=>r.id==='DEMO-PLANNING').data);let id;[s,id]=save(s,'planning',d);assert.throws(()=>submitApprove(s,id),/already exists/);});
function issueData(lot,quantity,unit='kg'){return{header:{issue_date:'2026-10-05'},rows:[{inventory_lot_id:lot,issue_quantity:String(quantity),unit}],sign:{}};}
test('material issue deducts stock and records batch genealogy',()=>{let s=submitApprove(fresh(),'DEMO-PLANNING');let id;[s,id]=save(s,'issue',issueData('RM-DEMO-001',20),'DEMO-HSS-1005-02');s=submitApprove(s,id);assert.equal(s.lots.find(l=>l.id==='RM-DEMO-001').quantity,400);assert(s.batches[1].inputs.some(i=>i.record===id&&i.quantity===20));});
test('duplicate allocations cannot overdraw a single lot',()=>{let s=submitApprove(fresh(),'DEMO-PLANNING');const data=issueData('RM-DEMO-001',300);data.rows.push({...data.rows[0]});let id;[s,id]=save(s,'issue',data,'DEMO-HSS-1005-02');assert.throws(()=>submitApprove(s,id),/Insufficient stock/);assert.equal(s.lots.find(l=>l.id==='RM-DEMO-001').quantity,420);});
test('negative or mismatched-unit allocations are rejected',()=>{for(const [quantity,unit,pattern]of [[-1,'kg',/greater than zero/],[2,'g',/unit must match/]]){let s=submitApprove(fresh(),'DEMO-PLANNING'),id;[s,id]=save(s,'issue',issueData('RM-DEMO-001',quantity,unit),'DEMO-HSS-1005-02');assert.throws(()=>submitApprove(s,id),pattern);}});
test('expired materials cannot be issued',()=>{let s=submitApprove(fresh(),'DEMO-PLANNING');s.lots[0].expiry='2020-01-01';let id;[s,id]=save(s,'issue',issueData('RM-DEMO-001',2),'DEMO-HSS-1005-02');assert.throws(()=>submitApprove(s,id),/expired/);});
test('submitting a nonconformance holds the batch and blocks delivery',()=>{let s=fresh();s=act(s,{type:'submit',id:'DEMO-NC'});assert.equal(s.batches[0].status,'Hold');assert.equal(s.lots.find(l=>l.id==='FG-DEMO-001').status,'Hold');assert(batchBlocked(s,s.batches[0].id));const d=structuredClone(s.records.find(r=>r.form==='dispatch').data);d.rows[0].quantity_packs='1';let id;[s,id]=save(s,'dispatch',d);assert.throws(()=>submitApprove(s,id),/not released/);});
test('dispatch deducts released FG stock and preserves customer link',()=>{let s=fresh();const d=structuredClone(s.records.find(r=>r.form==='dispatch').data);d.rows[0].quantity_packs='4';d.rows[0].customer_name='Test customer';let id;[s,id]=save(s,'dispatch',d);s=submitApprove(s,id);assert.equal(s.lots.find(l=>l.id==='FG-DEMO-001').quantity,47);assert(s.movements.some(m=>m.record===id&&m.customer==='Test customer'&&m.delta===-4));});
test('FG receipt requires every configured batch check',()=>{let s=fresh();s.records.find(r=>r.form==='packing_transfer').data.rows[0].actual_produced_packs='126';s.records.find(r=>r.form==='metal').status='Draft';const d=structuredClone(s.records.find(r=>r.form==='fg_receipt').data);d.rows[0].lot_number='NEW-FG';let id;[s,id]=save(s,'fg_receipt',d,'DEMO-HSS-1005-01');assert.throws(()=>submitApprove(s,id),/Metal detection/);});
test('already-received packing transfer cannot create duplicate FG stock',()=>{let s=fresh();const d=structuredClone(s.records.find(r=>r.form==='fg_receipt').data);d.rows[0].lot_number='NEW-FG';let id;[s,id]=save(s,'fg_receipt',d,'DEMO-HSS-1005-01');assert.throws(()=>submitApprove(s,id),/remaining approved/);});
test('rework requires authorized source and cannot exceed its balance',()=>{let s=fresh();const nc=s.records.find(r=>r.form==='nc');nc.data.rows[0].disposition='Approved rework';s=submitApprove(s,nc.id);s=submitApprove(s,'DEMO-PLANNING');const d={header:{date:'2026-10-05'},rows:[{approved_nc_record_id:nc.id,source_batch:'DEMO-HSS-1005-01',nc_product_name:'Sausage',quantity_used_kg:'3',destination_product:'Sausage',destination_batch:'DEMO-HSS-1005-02'}],sign:{}};let id;[s,id]=save(s,'nc_balance',d,'DEMO-HSS-1005-02');assert.throws(()=>submitApprove(s,id),/exceeds/);d.rows[0].quantity_used_kg='1';[s,id]=save(s,'nc_balance',d,'DEMO-HSS-1005-02');s=submitApprove(s,id);assert(s.batches[1].parents.includes('DEMO-HSS-1005-01'));assert.equal(batchBlocked(s,'DEMO-HSS-1005-02'),false);assert.equal(s.records.find(r=>r.id===id).data.rows[0].balance_kg,'1');});
test('finalized record editing is blocked and history is preserved',()=>{const s=fresh();const r=s.records.find(x=>x.form==='steam');assert.throws(()=>act(s,{type:'save',id:r.id,form:r.form,data:r.data,batch:r.batch}),/Only drafts/);const next=act(s,{type:'revise',id:r.id,note:'Correct an observation'});assert.equal(next.records[0].status,'Draft');assert.equal(next.records.find(x=>x.id===r.id).status,'Approved');assert(next.records[0].history[0].note.includes(r.id));});
test('original state is unchanged when an approval fails mid-transaction',()=>{let s=fresh();const d=issueData('RM-DEMO-001',2);d.rows.push({inventory_lot_id:'MISSING',issue_quantity:'1',unit:'kg'});let id;[s,id]=save(s,'issue',d,'DEMO-HSS-1005-01');s=act(s,{type:'submit',id});const before=JSON.stringify(s);assert.throws(()=>act(s,{type:'approve',id,note:'test'}));assert.equal(JSON.stringify(s),before);});

test('department allocation grants creation only to the assigned department and admin',()=>{
 const expected={production_low:['issue','planning'],production_high:['packing_transfer'],rd:['premix_check','sieving','premix_prep'],warehouse:['fg_receipt'],engineering:['device_verification'],laboratory:['water_lab'],logistics:['dispatch']};
 for(const [role,ids] of Object.entries(expected))assert.deepEqual(forms.filter(f=>f.department===role).map(f=>f.id).sort(),ids.sort());
 for(const role of ['production_low','production_high','rd','warehouse','engineering','laboratory','logistics','qc','management'])for(const def of forms){
  const s=fresh();s.profile=role;const action=()=>act(s,{type:'save',form:def.id,data:blankData(def)});
  if(role===def.department&&def.active!==false)assert.doesNotThrow(action);else assert.throws(action,/cannot create/);
 }
});
function deviceData(){return {header:{verification_date:'2026-12-06',device_id:'SCALE-TEST',device_name:'Test scale',device_type:'Balance / scale',location:'Lab',reference_device_id:'REF-TEST',reference_valid_until:'2027-12-06',approved_procedure_reference:'TEST-PROC',verified_by:'Test analyst',next_verification_due:'2027-01-06'},readings:[{test_point:'100',reference_reading:'100',device_reading:'100.1',unit:'g',permitted_absolute_error:'0.2',result:'Pass'}],decision:{overall_result:'Pass',action:'Fit for use'},sign:{}};}
test('engineering operator submits device verification and Engineering head approves',()=>{let s=fresh();s.profile='engineering';s.actor={username:'eng.op1',name:'Operator 1',department:'engineering',accessLevel:'operator'};let id;[s,id]=save(s,'device_verification',deviceData());s=act(s,{type:'submit',id});assert.throws(()=>act(s,{type:'approve',id,note:'test'}),/cannot review/);s.actor={username:'kalam',name:'Mr. Kalam',department:'engineering',accessLevel:'head'};s=act(s,{type:'approve',id,note:'Reference and tolerance verified'});assert.equal(s.records.find(r=>r.id===id).status,'Approved');});
test('device approval rejects out-of-tolerance readings and expired references',()=>{for(const failure of ['reading','reference']){const data=deviceData();if(failure==='reading')data.readings[0].device_reading='102';else data.header.reference_valid_until='2025-01-01';let [s,id]=save(fresh(),'device_verification',data);assert.throws(()=>submitApprove(s,id),failure==='reading'?/permitted absolute error/:/reference must be valid/);}});

test('vegetable entries default to 12 observations and preserve added observations independently',async()=>{
 const {sectionFields}=await import(`${out}/catalog.mjs`);
 const def=formById.vegetable,section=def.sections.find(s=>s.id==='rows');
 assert.equal(sectionFields(def,section).filter(f=>f.key.startsWith('dipping_observation_')).length,12);
 const data=blankData(def);data.rows=[{dipping_observation_1:'Existing observation',dipping_observation_12:'Twelfth',dipping_observation_13:'Extra',dipping_observation_14:''},{dipping_observation_1:'Second vegetable'}];
 let [s,id]=save(fresh(),'vegetable',data);const saved=s.records.find(r=>r.id===id);
 assert.equal(saved.data.rows[0].dipping_observation_13,'Extra');
 assert.equal(saved.data.rows[0].dipping_observation_14,'');
 assert.equal(saved.data.rows[1].dipping_observation_13,undefined);
 assert.equal(sectionFields(def,section,[saved.data.rows[0]]).filter(f=>f.key.startsWith('dipping_observation_')).length,14);
 assert.equal(sectionFields(def,section,[saved.data.rows[1]]).filter(f=>f.key.startsWith('dipping_observation_')).length,12);
 assert.ok(sectionFields(def,section,saved.data.rows).some(f=>f.key==='dipping_observation_14'));
 const reopened=structuredClone(saved.data);reopened.rows[0].dipping_observation_14='Later value';
 s=act(s,{type:'save',id,form:'vegetable',data:reopened});assert.equal(s.records.find(r=>r.id===id).data.rows[0].dipping_observation_14,'Later value');
 const unrelated=blankData(formById.sieving);unrelated.rows=[{dipping_observation_13:'Not allowed here'}];
 const [other]=save(fresh(),'sieving',unrelated);assert.equal(other.records[0].data.rows[0].dipping_observation_13,undefined);
 const invalid=structuredClone(data);invalid.rows[0].dipping_observation_13='x'.repeat(3001);assert.throws(()=>save(fresh(),'vegetable',invalid),/too long/);
});

test('water/swab belongs to Laboratory and product laboratory is inactive without blocking batch release',async()=>{
 const {canCreate,canReview,activeRequiredChecks}=await import(`${out}/engine.mjs`);
 assert.equal(formById.water_lab.department,'laboratory');assert.ok(canCreate('laboratory',formById.water_lab));assert.ok(!canCreate('qc',formById.water_lab));
 for(const role of ['admin','qc','laboratory']){assert.ok(!canCreate(role,formById.product_lab));assert.ok(!canReview(role,formById.product_lab));}
 const s=fresh();s.settings.requiredChecks.push('product_lab');s.records=s.records.filter(r=>r.form!=='product_lab');
 assert.ok(!activeRequiredChecks(s).includes('product_lab'));assert.ok(!missingChecks(s,'DEMO-HSS-1005-01').includes('product_lab'));
});
test('document control changes are admin-only, audited and snapshotted on new records',async()=>{
 const {currentDocumentControl,recordDocumentControl,documentControlLabel}=await import(`${out}/engine.mjs`);
 let s=fresh();const legacy=s.records.find(r=>r.form==='receiving');
 assert.equal(recordDocumentControl(legacy).revision,null);
 assert.equal(documentControlLabel(currentDocumentControl(s,'receiving')),'REC/QC-004 (REV 4: 5-12-26)');
 let id;[s,id]=save(s,'receiving',blankData(formById.receiving));assert.equal(s.records.find(r=>r.id===id).documentControl.revision,4);
 const update={type:'document_control',form:'receiving',control:{code:'REC/QC-004',revision:5,effectiveDate:'2027-01-02'}};
 const qc=structuredClone(s);qc.profile='qc';assert.throws(()=>act(qc,update),/Only the administrator/);
 s=act(s,update);assert.equal(s.records.find(r=>r.id===id).documentControl.revision,4);assert.equal(currentDocumentControl(s,'receiving').revision,5);
 const newer=act(s,{type:'save',form:'receiving',data:blankData(formById.receiving)}).records[0];assert.equal(newer.documentControl.revision,5);
 s=act(s,{type:'save',id,form:'receiving',data:s.records.find(r=>r.id===id).data});assert.equal(s.records.find(r=>r.id===id).documentControl.revision,4);
 assert.ok(s.audit.some(a=>a.action==='Document control updated'&&a.note.includes('REV 4')&&a.note.includes('REV 5')));
 for(const control of [{...update.control,revision:-1},{...update.control,effectiveDate:'2027-02-30'},{...update.control,code:''}])assert.throws(()=>act(s,{...update,control}));
});

test('transfer balance explains a fully received transfer and counts approved receipts only',async()=>{
 const {packingTransferBalance,receiptTransferProblem}=await import(`${out}/engine.mjs`);
 const s=fresh(),balance=packingTransferBalance(s,'DEMO-PACKING_TRANSFER');assert.equal(balance.produced,63);assert.equal(balance.received,63);assert.equal(balance.remaining,0);
 const receipt=structuredClone(s.records.find(r=>r.form==='fg_receipt'));receipt.id='NEW';receipt.status='Draft';receipt.data.rows[0].quantity_packs='68';
 s.records.push(receipt);assert.equal(packingTransferBalance(s,'DEMO-PACKING_TRANSFER').received,63);
 const error=receiptTransferProblem(s,receipt);assert.match(error,/approved 63 packs/);assert.match(error,/already received 63/);assert.match(error,/remaining 0/);assert.match(error,/this receipt 68/);
 assert.throws(()=>act(s,{type:'submit',id:'NEW'}),/remaining 0/);
});
test('partial receipts consume transfer balance and block later over-receipts',async()=>{
 const {packingTransferBalance}=await import(`${out}/engine.mjs`);
 let s=fresh();s.records.find(r=>r.id==='DEMO-PACKING_TRANSFER').data.rows[0].actual_produced_packs='100';
 const data=structuredClone(s.records.find(r=>r.form==='fg_receipt').data);data.rows[0].lot_number='PARTIAL-1';data.rows[0].quantity_packs='20';
 let id;[s,id]=save(s,'fg_receipt',data,'DEMO-HSS-1005-01');s=submitApprove(s,id);assert.equal(packingTransferBalance(s,'DEMO-PACKING_TRANSFER').remaining,17);
 data.rows[0].lot_number='PARTIAL-2';data.rows[0].quantity_packs='18';[s,id]=save(s,'fg_receipt',data,'DEMO-HSS-1005-01');assert.throws(()=>act(s,{type:'submit',id}),/remaining 17/);
 data.rows[0].quantity_packs='17';s=act(s,{type:'save',id,form:'fg_receipt',batch:'DEMO-HSS-1005-01',data});s=submitApprove(s,id);assert.equal(packingTransferBalance(s,'DEMO-PACKING_TRANSFER').remaining,0);
});
test('approval rechecks transfer balance after another receipt is approved',()=>{
 let s=fresh();s.records.find(r=>r.id==='DEMO-PACKING_TRANSFER').data.rows[0].actual_produced_packs='100';
 const data=structuredClone(s.records.find(r=>r.form==='fg_receipt').data);data.rows[0].quantity_packs='30';data.rows[0].lot_number='CONCURRENT-1';let first,second;
 [s,first]=save(s,'fg_receipt',data,'DEMO-HSS-1005-01');s=act(s,{type:'submit',id:first});data.rows[0].lot_number='CONCURRENT-2';[s,second]=save(s,'fg_receipt',data,'DEMO-HSS-1005-01');s=act(s,{type:'submit',id:second});s=act(s,{type:'approve',id:first,note:'Verified'});assert.throws(()=>act(s,{type:'approve',id:second,note:'Verified'}),/remaining 7/);
});
test('empty workspace saves cleaning draft before planning creates a selectable batch',()=>{
 let s=fresh();const planning=structuredClone(s.records.find(r=>r.form==='planning').data);
 s.records=[];s.batches=[];s.lots=[];s.movements=[];s.audit=[];
 const def=formById.vegetable,data=blankData(def);
 for(const section of def.sections){const row={};for(const f of section.fields)if(f.required)row[f.key]=f.type==='select'?f.options[0]:f.type==='number'?'1':f.type==='date'?'2026-12-10':f.type==='time'?'09:00':'Test entry';data[section.id]=section.repeat?[row]:row;}
 let id;[s,id]=save(s,'vegetable',data);assert.equal(s.records[0].batch,'');assert.equal(s.records[0].status,'Draft');
 assert.throws(()=>act(s,{type:'submit',id}),/Select a production batch/);
 let planId;[s,planId]=save(s,'planning',planning);assert.equal(s.batches.length,0);s=submitApprove(s,planId);assert.equal(s.batches.length,1);
 s=act(s,{type:'save',id,form:'vegetable',data,batch:s.batches[0].id});s=act(s,{type:'submit',id});assert.equal(s.records.find(r=>r.id===id).status,'Submitted');
});
