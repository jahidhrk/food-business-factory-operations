import {currentDocumentControl,type State,type Command} from './engine';
export type WorkspaceSnapshot={state:State;version:number;user?:{name:string;email:string}};
type Api=(path:string,init?:RequestInit)=>Promise<Response>;
function stable(value:any):any{if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]));return value;}
export const fingerprint=(value:unknown)=>JSON.stringify(stable(value));
function target(state:State,command:Command){
 if(command.id)return state.records.find(record=>record.id===command.id);
 if(command.type==='master'&&command.entry?.id)return state.masters.find(entry=>entry.id===command.entry.id);
 if(command.type==='document_control')return currentDocumentControl(state,command.form);
 return undefined;
}
export class WorkspaceSyncError extends Error{constructor(message:string,public latest?:WorkspaceSnapshot){super(message);}}
// Retry only explicit version conflicts. Never retry a network failure or an operation
// whose target changed: its original write might have succeeded or require a new review.
export async function saveWithSync(api:Api,command:Command,initial:WorkspaceSnapshot|null,expectedFingerprint?:string):Promise<WorkspaceSnapshot>{
 let snapshot=initial;
 const hasTarget=!!command.id||!!(command.type==='master'&&command.entry?.id)||command.type==='document_control';
 const expected=expectedFingerprint??(snapshot&&hasTarget?fingerprint(target(snapshot.state,command)):undefined);
 const canRetry=command.type==='save'||['submit','approve','return','reject','revise','master','document_control'].includes(command.type);
 for(let attempt=0;attempt<4;attempt++){
  if(command.type!=='profile'&&(!snapshot||!snapshot.state.profile))throw new WorkspaceSyncError('Your session expired. Sign in again. Your form entries have been kept.',snapshot??undefined);
  if(hasTarget&&snapshot&&fingerprint(target(snapshot.state,command))!==expected)throw new WorkspaceSyncError('This same record was changed by another user. Your entries are still in the form. Review the latest saved record before applying your changes; it has not been overwritten.',snapshot);
  const response=await api('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:snapshot?.version??0,command})});
  const result=await response.json() as WorkspaceSnapshot & {error?:string};
  if(response.ok)return result;
  if(response.status!==409||!canRetry)throw new WorkspaceSyncError(result.error||'Unable to save.',snapshot??undefined);
  const read=await api('/api/operations',{cache:'no-store'}),latest=await read.json() as WorkspaceSnapshot & {error?:string};
  if(!read.ok)throw new WorkspaceSyncError(latest.error||'Unable to synchronize. Your entries have been kept.',snapshot??undefined);
  snapshot=latest;
 }
 throw new WorkspaceSyncError('Several users are saving at the same time. Your entries have been kept. Please press Save again.',snapshot??undefined);
}
