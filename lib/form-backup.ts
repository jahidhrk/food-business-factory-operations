export type FormDraft={form:string;id?:string;baseline?:string;batch:string;data:Record<string,any>};
export type FormBackup={editor:FormDraft;section:string;savedAt:string};
type StoragePort=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const key=(role:string)=>`food-business-factory-operations:unsaved:v1:${role}`;
export function writeFormBackup(storage:StoragePort,role:string,editor:FormDraft,section:string):FormBackup{const backup={editor,section,savedAt:new Date().toISOString()};storage.setItem(key(role),JSON.stringify(backup));return backup;}
export function readFormBackup(storage:StoragePort,role:string):FormBackup|null{const raw=storage.getItem(key(role));if(!raw)return null;try{const backup=JSON.parse(raw);return typeof backup.editor?.form==='string'&&typeof backup.editor.batch==='string'&&backup.editor.data&&typeof backup.editor.data==='object'&&!Array.isArray(backup.editor.data)&&typeof backup.section==='string'?backup:null;}catch{return null;}}
export function clearFormBackup(storage:StoragePort,role:string){storage.removeItem(key(role));}
