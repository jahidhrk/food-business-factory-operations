import {formById,roles,type Role} from './catalog';
import {batchBlocked,effectiveApproved,missingChecks,type State,type RecordItem} from './engine';
export type TraceTask={key:string;kind:'Hold'|'Review'|'Record';department:Role;batch:string;form:string;record?:string;reason:string;action:string};
export const departmentName=(role:Role)=>roles.find(item=>item.id===role)?.name||role;
export function recordResponsibility(record:RecordItem){const form=formById[record.form];return {department:record.status==='Submitted'?form.reviewers[0]:form.department,action:record.status==='Submitted'?'Review and decide':['Draft','Returned'].includes(record.status)?'Complete and submit':'Completed record'};}
export function traceTasks(state:State,batchIds:string[]):TraceTask[]{
 const tasks:TraceTask[]=[],seen=new Set<string>();
 function add(task:TraceTask){if(!tasks.some(item=>item.key===task.key))tasks.push(task);}
 function visit(id:string){if(seen.has(id))return;seen.add(id);const batch=state.batches.find(item=>item.id===id);if(!batch)return;
 const ncs=state.records.filter(record=>record.form==='nc'&&record.batch===id&&(record.status==='Submitted'||effectiveApproved(state,record)));
 let explicitHold=false;
 for(const record of ncs){const blocked=record.status==='Submitted'||record.data.rows.some((row:any)=>['Hold','Scrap / reject'].includes(row.disposition));if(!blocked)continue;explicitHold=true;
 const description=record.data.rows.map((row:any)=>row.nc_characteristic).filter(Boolean).join('; ')||'Nonconformance awaits an authorized disposition.';
 const namedProduct=record.data.header?.product_name;
 const productNote=namedProduct&&namedProduct.toLowerCase()!==batch.product.toLowerCase()?` Report product: ${namedProduct}; linked batch product: ${batch.product}. Verify the product and batch assignment.`:'';
 add({key:'nc:'+record.id,kind:'Hold',department:'qc',batch:id,form:'nc',record:record.id,reason:description+productNote,action:record.status==='Submitted'?'QC head review: verify the batch and authorize disposition.':'QC: record and approve a corrected disposition; verify release conditions.'});
 }
 for(const input of batch.inputs){const lot=state.lots.find(item=>item.id===input.lot);if(lot&&lot.status!=='Released')add({key:'input:'+lot.id,kind:'Hold',department:'qc',batch:id,form:'receiving',record:state.records.some(r=>r.id===lot.source)?lot.source:undefined,reason:`Input lot ${lot.id} is ${lot.status}.`,action:'QC: verify the material disposition before batch release.'});}
 if((batch.status==='Hold'||batch.status==='Rejected')&&!explicitHold)add({key:'status:'+id,kind:'Hold',department:'qc',batch:id,form:'nc',reason:`Batch status is ${batch.status}; no active NC disposition explains that status.`,action:'QC: investigate the recorded hold and confirm an authorized disposition.'});
 for(const formId of missingChecks(state,id)){const form=formById[formId];if(!form||form.active===false)continue;const candidates=state.records.filter(record=>record.batch===id&&record.form===formId);const record=candidates.find(item=>item.status==='Submitted')||candidates.find(item=>['Draft','Returned'].includes(item.status))||candidates[0];const submitted=record?.status==='Submitted';
 add({key:'check:'+id+':'+formId,kind:submitted?'Review':'Record',department:submitted?form.reviewers[0]:form.department,batch:id,form:formId,record:record?.id,reason:`${form.name}: ${record?.status||'Not recorded'}.`,action:submitted?'Review and approve, return or reject.':record?.status==='Rejected'?'Resolve rejection and prepare the appropriate corrected record.':'Complete and submit the required record.'});
 }
 for(const parent of batch.parents)if(batchBlocked(state,parent))visit(parent);
 }
 batchIds.forEach(visit);return tasks;
}

// Preview the same hold and required-check gates used by warehouse approval.
export function receiptApprovalTasks(state:State,receipt:Pick<RecordItem,'form'|'batch'>):TraceTask[]{
 if(receipt.form!=='fg_receipt'||!receipt.batch)return [];
 const blocked=batchBlocked(state,receipt.batch);
 return traceTasks(state,[receipt.batch]).filter(task=>task.kind!=='Hold'||blocked);
}
