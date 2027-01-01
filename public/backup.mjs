// Portable v1 backups include only the personal data allowlist.
const names=['dobivka.personal.v1','dobivka.saved','dobivka.locale','dobivka.nickname'];
export const limit=32*1024*1024;
function check(ok){if(!ok)throw Error('format')}
function base64(bytes){
 let result='';
 for(let i=0;i<bytes.length;i+=24576)result+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
 return result;
}
function decode(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
async function derive(password,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(data,password){
 check(password.length>=12);
 const iv=crypto.getRandomValues(new Uint8Array(12)),salt=crypto.getRandomValues(new Uint8Array(16));
 const bytes=new TextEncoder().encode(JSON.stringify(data));
 if(bytes.length*4/3+256>limit)throw Error('size');
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(password,salt),bytes);
 return {format:'dobivka-1',salt:base64(salt),iv:base64(iv),cipher:base64(new Uint8Array(cipher))};
}
export async function unlock(file,password){
 check(file?.format==='dobivka-1'&&file.cipher.length<=limit);
 const iv=decode(file.iv),salt=decode(file.salt);
 check(iv.length===12&&salt.length===16);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},await derive(password,salt),decode(file.cipher));
 return validate(JSON.parse(new TextDecoder().decode(plain)));
}
function strings(v){return Array.isArray(v)&&v.every(x=>typeof x==='string')}
export function validate(data){
 const {personal:p,saved,locale,nickname,wallet}=data;
 check(strings(saved)&&strings(p.following)&&strings(p.muted)&&strings(p.read));
 check(['mk','sq'].includes(locale)&&typeof nickname==='string'&&nickname.length<=60);
 check(typeof p.entries==='object'&&!Array.isArray(p.entries)&&Array.isArray(wallet));
 check(!Object.hasOwn(p,'__proto__')&&(!p.preference||typeof p.preference==='string'));
 for(const [id,e] of Object.entries(p.entries)){
  check(id&&id!=='__proto__'&&typeof e.title==='string'&&/^\d{4}-\d\d-\d\d$/.test(e.date)&&/^https:\/\//.test(e.url));
 }
 check(new Set(wallet.map(x=>x[0])).size===wallet.length);
 for(const [id,rows] of wallet){
  check(typeof id==='string'&&Array.isArray(rows)&&new Set(rows.map(x=>x.key)).size===rows.length);
  for(const r of rows){
   check(strings([r.key,r.date,r.number,r.won,r.code])&&r.key&&/^\d{4}-\d\d-\d\d$/.test(r.date));
   check(Number.isInteger(r.count)&&r.count>0&&Number.isFinite(r.cost)&&r.cost>=0);
   check(!r.blob||(typeof r.blob==='string'&&r.blob.startsWith('/9j/')&&decode(r.blob).length>3));
  }
 }
 return data;
}
async function store(write){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('dobivka.wallet',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('receipts');
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result;
   const tx=db.transaction('receipts',write?'readwrite':'readonly'),obj=tx.objectStore('receipts');
   const rows=[];
   tx.oncomplete=()=>{db.close();resolve(rows)};
   tx.onabort=()=>{db.close();reject(tx.error)};
   if(write){
    obj.clear();
    for(const [id,list] of write)obj.put(list,id);
   }else{
    obj.openCursor().onsuccess=e=>{
     const c=e.target.result;
     if(c){rows.push([c.key,c.value]);c.continue()}
    };
   }
  };
 });
}
export async function snapshot(){
 const [personal,saved,locale,nickname]=names.map(k=>localStorage.getItem(k));
 const wallet=await store();
 let size=0;
 for(const [,rows] of wallet)for(const row of rows)if(row.blob){
  size+=row.blob.size;
  if(size*1.8>limit)throw Error('size');
  row.blob=base64(new Uint8Array(await row.blob.arrayBuffer()));
 }
 return validate({personal:JSON.parse(personal||'null')||{entries:{},following:[],read:[],muted:[]},saved:JSON.parse(saved||'[]'),locale:locale||'mk',nickname:nickname||'',wallet});
}
export function merge(local,incoming){
 const union=(a,b)=>[...new Set([...a,...b])];
 const personal={...incoming.personal,...local.personal,entries:{...incoming.personal.entries,...local.personal.entries}};
 for(const name of ['following','read'])personal[name]=union(local.personal[name],incoming.personal[name]);
 const wallet=new Map(incoming.wallet);
 for(const [id,rows] of local.wallet){
  const unique=new Map((wallet.get(id)||[]).map(r=>[r.key,r]));
  for(const row of rows)unique.set(row.key,row);
  wallet.set(id,[...unique.values()]);
 }
 return {...local,personal,wallet:[...wallet],saved:union(local.saved,incoming.saved),nickname:local.nickname||incoming.nickname};
}
export async function restore(data){
 validate(data);
 const wallet=data.wallet.map(([id,rows])=>[id,rows.map(row=>({...row,blob:row.blob?new Blob([decode(row.blob)],{type:'image/jpeg'}):null}))]);
 const prior=names.map(k=>localStorage.getItem(k));
 const values=[JSON.stringify(data.personal),JSON.stringify(data.saved),data.locale,data.nickname];
 try{
  names.forEach((k,i)=>localStorage.setItem(k,values[i]));
  await store(wallet);
 }catch(e){
  names.forEach((k,i)=>prior[i]===null?localStorage.removeItem(k):localStorage.setItem(k,prior[i]));
  throw e;
 }
}
