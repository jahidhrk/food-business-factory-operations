import {roles,type Role} from '../lib/catalog';
import {type Actor} from '../lib/engine';
import {passwordDigest} from './passwords';
type Service=(path:string,init?:RequestInit)=>Promise<Response>;
type UserRow={username:string;display_name:string;department:Role;access_level:'admin'|'head'|'operator'|'viewer';active:boolean;account_version:number;created_at?:string};
export class UserManagementError extends Error{constructor(public status:number,message:string){super(message);}}
const userFields='username,display_name,department,access_level,active,account_version,created_at';
const safeUser=(user:UserRow)=>({username:user.username,display_name:user.display_name,department:user.department,access_level:user.access_level,active:user.active,account_version:user.account_version??0,created_at:user.created_at});
const userJson={'Content-Type':'application/json',Prefer:'return=representation'};
function fail(condition:unknown,message:string,status=400):asserts condition{if(!condition)throw new UserManagementError(status,message);}
function userKey(value:unknown){const username=typeof value==='string'?value.trim().toLowerCase():'';fail(/^[a-z0-9][a-z0-9._-]{1,59}$/.test(username),'User ID must contain 2–60 lowercase letters, numbers, dots, underscores or hyphens.');return username;}
function profile(input:any){
 const name=typeof input.display_name==='string'?input.display_name.trim():'';
 fail(name.length>0&&name.length<=120&&!/[\u0000-\u001f]/.test(name),'Enter a name of 1–120 characters.');
 fail(['admin','head','operator','viewer'].includes(input.access_level),'Choose Admin, Head, Operator or View only access.');
 const department=input.access_level==='admin'?'admin':input.department;
 fail(roles.some(role=>role.id===department&&!['admin','management'].includes(role.id))||department==='admin'&&input.access_level==='admin','Choose an active department.');
 fail(typeof input.active==='boolean','Choose whether the account is active.');
 return {display_name:name,department,access_level:input.access_level,active:input.active};
}
async function passwordFields(password:unknown){fail(typeof password==='string'&&password.length>=10&&password.length<=200,'Password must contain 10–200 characters.');const salt=[...crypto.getRandomValues(new Uint8Array(16))].map(byte=>byte.toString(16).padStart(2,'0')).join('');return {password_salt:salt,password_hash:await passwordDigest(password,salt,210000),password_iterations:210000};}
export async function headDirectory(service:Service){const rows:UserRow[]=await(await service('/rest/v1/factory_accounts?active=eq.true&access_level=eq.head&select=display_name,department,access_level,active')).json();const heads:Record<string,string[]>={};for(const user of rows.filter(user=>user.active&&user.access_level==='head'))(heads[user.department]??=[]).push(user.display_name);return {heads};}
export async function manageUsers(req:Request,actor:Actor,service:Service,readBody:(req:Request)=>Promise<any>){
 fail(actor.department==='admin'&&actor.accessLevel==='admin','Only Admin can manage users.',403);
 if(req.method==='GET'){const rows:UserRow[]=await(await service(`/rest/v1/factory_accounts?select=${userFields}&order=department.asc,access_level.asc,username.asc`)).json();return {users:rows.map(safeUser)};}
 fail(req.method==='POST','Method not allowed.',405);
 const input=await readBody(req),username=userKey(input.username),path=`/rest/v1/factory_accounts?username=eq.${encodeURIComponent(username)}`;
 if(input.action==='create'){
  const existing:UserRow[]=await(await service(path+'&select=username')).json();fail(!existing.length,'This user ID already exists.',409);
  const attributes=profile(input),password=await passwordFields(input.password);
  const rows:UserRow[]=await(await service('/rest/v1/factory_accounts',{method:'POST',headers:userJson,body:JSON.stringify({username,...attributes,...password,account_version:0})})).json();
  return {user:safeUser(rows[0]),message:'User created.'};
 }
 fail(['update','reset_password','delete'].includes(input.action),'Unknown user action.');
 const rows:UserRow[]=await(await service(path+`&select=${userFields}`)).json(),current=rows[0];fail(current,'User not found.',404);
 fail(Number.isInteger(input.account_version)&&input.account_version===(current.account_version??0),'This user was changed by another Admin. Refresh the user list and review the latest settings.',409);
 const self=username===actor.username,protectedAdmin=username==='admin';
 let changes:Record<string,any>={account_version:(current.account_version??0)+1};
 if(input.action==='update'){
  changes={...changes,...profile(input)};
  if(self||protectedAdmin)fail(changes.active&&changes.department==='admin'&&changes.access_level==='admin','The built-in Admin and your current Admin account must remain active with Admin access.');
 }
 if(input.action==='reset_password')changes={...changes,...await passwordFields(input.password)};
 if(input.action==='delete')fail(!self&&!protectedAdmin,'You cannot delete the built-in Admin or your current account.');
 // Revoke first: deletion is FK-safe and no old session survives a password/access reset.
 await service(`/rest/v1/factory_sessions?username=eq.${encodeURIComponent(username)}`,{method:'DELETE'});
 const selected=path+`&account_version=eq.${current.account_version??0}`;
 const changed:UserRow[]=await(await service(selected,{method:input.action==='delete'?'DELETE':'PATCH',headers:userJson,...(input.action!=='delete'?{body:JSON.stringify(changes)}:{})})).json();
 fail(changed.length===1,'This user was changed by another Admin. Refresh and review the latest settings.',409);
 return {user:safeUser(changed[0]),reauthenticate:self,message:input.action==='delete'?'User deleted. Existing operational records and history were retained.':input.action==='reset_password'?'Password reset. Previous sessions were signed out.':'User access updated. Previous sessions were signed out.'};
}
