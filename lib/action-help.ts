import {formById,type Role} from './catalog';
import {canCreate,canReview,execute,validateRecord,receiptTransferProblem,batchBlocked,type State,type RecordItem} from './engine';
import {receiptApprovalTasks,traceTasks} from './trace';
export type ActionBlocker={key:string;reason:string;department:Role;where:string;next:string;record?:string;section?:string};
export function actionBlockers(s:State,r:RecordItem,action:'submit'|'approve',note=''):ActionBlocker[]{
 const def=formById[r.form],items:ActionBlocker[]=[];
 const add=(item:ActionBlocker)=>{if(!items.some(x=>x.key===item.key))items.push(item);};
 const owner=def.department;
 const permitted=action==='approve'?canReview(s.profile,def,s.actor):canCreate(s.profile,def,s.actor);
 if(!permitted)add({key:'permission',reason:action==='approve'?'Your account cannot approve this department’s record.':'Your account cannot submit this department’s record.',department:owner,where:def.name,next:action==='approve'?'The assigned department head or Admin must review this record.':'An operator or head in this department, or Admin, must complete and submit it.',record:r.id});
 if(def.batch&&(!r.batch||!s.batches.some(b=>b.id===r.batch))){
  const plan=s.records.find(x=>x.form==='planning'&&['Submitted','Draft','Returned'].includes(x.status));
  add({key:'batch',reason:s.batches.length?'No existing production batch is selected.':'No production batch exists yet.',department:'production_low',where:'Production (Low-care) → Production Planning',next:s.batches.length?'Edit this draft and select the correct batch.':'Create Production Planning → Submit → head/Admin approves → edit this draft and select the new batch.',record:plan?.id});
 }
 for(const section of def.sections){const rows=section.repeat?r.data[section.id]||[]:[r.data[section.id]||{}];
  const missing:string[]=[];
  if(section.repeat&&!rows.length&&section.fields.some(f=>f.required))missing.push('add at least one entry');
  rows.forEach((row:any,i:number)=>{for(const field of section.fields)if(field.required&&(row[field.key]===undefined||String(row[field.key]).trim()===''))missing.push(`${section.repeat?`Entry ${i+1}: `:''}${field.label}`);});
  if(missing.length)add({key:'fields:'+section.id,reason:`Missing required information: ${missing.join('; ')}.`,department:owner,where:`${def.name} → ${section.title}`,next:'Complete these fields in the draft, save, then submit.',record:r.id,section:section.id});
 }
 let valid=true;try{validateRecord(r);}catch(error){valid=false;if(!items.some(i=>i.key==='batch'||i.key.startsWith('fields:')))add({key:'validation',reason:(error as Error).message,department:owner,where:def.name,next:'Edit the draft and correct the indicated value.',record:r.id});}
 if(r.form==='fg_receipt'&&r.batch){const problem=receiptTransferProblem(s,r);if(problem)add({key:'transfer',reason:problem,department:problem.startsWith('Select')?'production_high':'warehouse',where:'Production (High-care) → Product Packing & Transfer / Warehouse → Receiving',next:'Verify an approved packing transfer and its available quantity. Correct the receipt; if additional goods are needed, High-care must approve a new transfer.',record:s.records.find(x=>x.id===r.data.header?.packing_transfer_record_id)?.id});
 if(action==='approve')for(const t of receiptApprovalTasks(s,r))add({key:t.key,reason:t.reason,department:t.department,where:formById[t.form].name,next:t.action,record:t.record});}
 if(action==='approve'&&['issue','dispatch'].includes(r.form)){
 const ids=r.form==='issue'?[r.batch]:[...new Set<string>((r.data.rows||[]).map((x:any)=>s.lots.find(l=>l.id===x.inventory_lot_id)?.batch).filter(Boolean))];
 for(const id of ids)if(batchBlocked(s,id))for(const t of traceTasks(s,[id]).filter(t=>t.kind==='Hold'))add({key:t.key,reason:t.reason,department:t.department,where:formById[t.form].name,next:t.action,record:t.record});
 }
 if(action==='approve'&&!note.trim())add({key:'note',reason:'A review note is required.',department:owner,where:'Review note beside Approve',next:'Enter what you checked before approving.'});
 // The engine previews on a cloned state; no stock, history or server data is written.
 if(valid&&permitted&&((action==='submit'&&['Draft','Returned'].includes(r.status))||(action==='approve'&&r.status==='Submitted'))){
 try{execute({...s,records:s.records.some(x=>x.id===r.id)?s.records.map(x=>x.id===r.id?r:x):[r,...s.records]},{type:action,id:r.id,note:note||'Approval readiness preview'});}
 catch(error){const reason=(error as Error).message;if(!items.some(x=>x.reason===reason)&&!items.some(x=>['transfer','batch'].includes(x.key))&&!(items.some(x=>x.key.startsWith('nc:')||x.key.startsWith('check:')||x.key.startsWith('input:')||x.key.startsWith('status:'))&&/hold|held|checks|released|blocked/i.test(reason)))add({key:'gate',reason,department:owner,where:def.name,next:action==='approve'?'Return the record with a correction note if its values need changes. The owning department must resolve this condition before approval.':'Edit and save the indicated information, then submit again.',record:r.id});}
 }
 return items;
}
