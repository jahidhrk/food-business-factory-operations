import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
const out=resolve('.sites-runtime/test-backup');mkdirSync(out,{recursive:true});writeFileSync(`${out}/form-backup.mjs`,ts.transpileModule(readFileSync('lib/form-backup.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);
const {writeFormBackup,readFormBackup,clearFormBackup,restoreAccountBackup}=await import(`${out}/form-backup.mjs`);
const memory=()=>{const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};};
test('all form entries and current section survive reload into fresh state',()=>{const storage=memory();const editor={form:'chiller',batch:'',baseline:'original snapshot',data:{header:{date:'2026-12-08'},rows:[{temperature:'4.2'}],sign:{recorded_by:'Jibon',remarks:'My last-stage input'}}};writeFormBackup(storage,'qc',editor,'sign');const restored=readFormBackup(storage,'qc');assert.deepEqual(restored.editor,editor);assert.equal(restored.section,'sign');});
test('department draft backups are isolated and only cleared explicitly',()=>{const storage=memory(),editor={form:'chiller',batch:'',data:{}};writeFormBackup(storage,'qc',editor,'header');assert.equal(readFormBackup(storage,'warehouse'),null);assert.ok(readFormBackup(storage,'qc'));clearFormBackup(storage,'warehouse');assert.ok(readFormBackup(storage,'qc'));clearFormBackup(storage,'qc');assert.equal(readFormBackup(storage,'qc'),null);});
test('storage failures are surfaced rather than claiming a backup exists',()=>{assert.throws(()=>writeFormBackup({setItem(){throw Error('Quota exceeded');}},'qc',{form:'chiller',batch:'',data:{}},'header'),/Quota exceeded/);});
test('invalid saved browser content is ignored',()=>{assert.equal(readFormBackup({getItem:()=>'{invalid'},'qc'),null);assert.equal(readFormBackup({getItem:()=>JSON.stringify({editor:{form:'x',batch:'',data:[]},section:'x'})},'qc'),null);});

test('named account safely restores an authorized legacy department draft',()=>{const storage=memory(),editor={form:'chiller',batch:'',data:{sign:{remarks:'Keep old work'}}};writeFormBackup(storage,'qc',editor,'sign');const backup=restoreAccountBackup(storage,'helal.qc',['qc'],draft=>draft.form==='chiller');assert.equal(backup.editor.data.sign.remarks,'Keep old work');assert.ok(readFormBackup(storage,'helal.qc'));assert.equal(readFormBackup(storage,'qc'),null);});
test('legacy draft is not moved to an account outside its form responsibility',()=>{const storage=memory();writeFormBackup(storage,'qc',{form:'chiller',batch:'',data:{}},'header');assert.equal(restoreAccountBackup(storage,'wali.logistics',['qc'],draft=>draft.form==='dispatch'),null);assert.ok(readFormBackup(storage,'qc'));assert.equal(readFormBackup(storage,'wali.logistics'),null);});
