export async function passwordDigest(password:string,salt:string,iterations:number){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const bytes=Uint8Array.from(salt.match(/.{2}/g)||[],part=>parseInt(part,16));
 const digest=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations},key,256);
 return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function verifyPassword(password:unknown,account:{password_hash:string;password_salt:string;password_iterations:number}){
 if(typeof password!=='string'||password.length>200||account.password_iterations<100000||account.password_iterations>1000000)return false;
 const digest=await passwordDigest(password,account.password_salt,account.password_iterations);
 if(digest.length!==account.password_hash.length)return false;
 let difference=0;for(let index=0;index<digest.length;index++)difference|=digest.charCodeAt(index)^account.password_hash.charCodeAt(index);
 return difference===0;
}
