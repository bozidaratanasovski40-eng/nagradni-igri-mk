import {ask} from './ui.mjs';
import {tr} from './language.mjs';
const native=window.Capacitor?.isNativePlatform?.();
const settings=document.querySelector('#options');
const opt='dobivka.metrics';
let enabled=false;
export const config=native?Promise.resolve(null):fetch('./api/config',{signal:AbortSignal.timeout(4000)})
 .then(r=>r.ok?r.json():null).then(x=>x?.version===1?x:null).catch(()=>null);
async function post(path,data){
 const res=await fetch('./api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive:true,signal:AbortSignal.timeout(7000)});
 if(!res.ok)throw Error('API');
}
export function metric(name){
 if(enabled)post('event',{name}).catch(()=>{});
}
addEventListener('error',e=>{
 const source=/\/(app|lottery|personal|connect|planner|language|preferences|search)\.m?js$/.exec(e.filename||'');
 metric(source?'error:'+source[1]+':'+Number(e.lineno||0):'error');
});
addEventListener('unhandledrejection',()=>metric('rejection'));
document.addEventListener('click',e=>{if(e.target.closest('.sources a'))metric('outbound')});
config.then(async c=>{
 if(!c)return;
 const label=document.createElement('label'),box=document.createElement('input');
 box.type='checkbox';
 try{enabled=box.checked=localStorage.getItem(opt)==='yes'}catch{}
 label.append(box,tr(' Сподели броеви на посети, кликови и грешки',' Ndaj numrin e vizitave, klikimeve dhe gabimeve'));
 settings.append(label);
 box.onchange=()=>{enabled=box.checked;localStorage.setItem(opt,enabled?'yes':'no')};
 metric('visit');
 if(!c.key||!('PushManager' in window)||!navigator.serviceWorker)return;
 const reg=await navigator.serviceWorker.ready;
 let sub=await reg.pushManager.getSubscription();
 const btn=document.querySelector('#alerts'),msg=document.querySelector('#notice');
 const scope=document.createElement('button');
 scope.id='brand-alerts';
 btn.after(scope);
 scope.textContent=tr('Избери брендови за известувања','Zgjidh markat për njoftime');
 scope.onclick=async()=>{
  const names=JSON.parse(localStorage.getItem('dobivka.personal.v1')||'{}').following||[];
  const selected=names.length&&await ask(tr('Испрати ги следените брендови за да примаш само нивни известувања? Откажи за повеќе опции.','Dërgo markat e ndjekura për të marrë njoftime vetëm për to? Anulo për opsione të tjera.')+' '+names.join(', '));
  if(!selected&&!await ask(tr('Примај за сите брендови и отстрани го филтерот од серверот?','Merr për të gjitha markat dhe hiq filtrin nga serveri?')))return;
  try{
   await post('push',{...sub.toJSON(),brands:selected?names:[]});
   msg.textContent=selected?tr('Избрани брендови · ','Markat e zgjedhura · ')+names.length:tr('Сите брендови','Të gjitha markat');
  }catch{msg.textContent=tr('Промената не успеа.','Ndryshimi dështoi.')}
 };
 function display(){
  scope.hidden=!sub;
  btn.hidden=false;
  btn.textContent=sub?tr('Исклучи известувања','Çaktivizo njoftimet'):tr('Вклучи известувања','Aktivizo njoftimet');
  msg.textContent=sub?tr('Вклучени за нови игри и објави за добитници','Aktive për lojëra dhe fitues'):tr('Добиј известувања за нови игри и објави за добитници.','Merr njoftime për lojëra dhe fitues.');
 }
 display();
 btn.onclick=async()=>{
  btn.disabled=true;
  try{
   if(sub){
    await post('push',{endpoint:sub.endpoint,remove:true});
    await sub.unsubscribe();sub=null;
   }else{
    const next=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:c.key});
    try{await post('push',next.toJSON());sub=next}catch(e){await next.unsubscribe();throw e}
   }
   display();
  }catch{msg.textContent=tr('Неуспешно. Проверете ги дозволите и врската.','Kontrollo lejet dhe lidhjen.')}
  finally{btn.disabled=false}
 };
}).catch(()=>{});
export function reportAction(link,g){
 config.then(c=>{
  if(!c)return;
  link.onclick=e=>{
   e.preventDefault();
   const panel=document.createElement('dialog');
   panel.className='correction';
   const heading=document.createElement('h2');heading.textContent=g.title;
   const msg=document.createElement('p');msg.textContent=tr('Што е погрешно? Изберете за да испратите пријава.','Çfarë nuk është saktë? Zgjidh për të dërguar.');
   panel.append(heading,msg);
   for(const [reason,label] of Object.entries({dates:tr('Датуми','Datat'),prize:tr('Награда','Çmimi'),link:tr('Врска','Lidhja'),other:tr('Друго','Tjetër')})){
    const b=document.createElement('button');b.textContent=label;
    b.onclick=async()=>{
     const buttons=panel.querySelectorAll('button.reason');
     buttons.forEach(x=>x.disabled=true);
     try{await post('report',{id:g.id,reason});msg.textContent=tr('Ви благодариме за пријавата.','Faleminderit!');buttons.forEach(x=>x.remove())}
     catch{msg.textContent=tr('Обидете се повторно.','Provo sërish.');buttons.forEach(x=>x.disabled=false)}
    };
    b.className='reason';panel.append(b);
   }
   const close=document.createElement('button');close.textContent=tr('Затвори','Mbyll');close.onclick=()=>panel.close();
   panel.append(close);panel.onclose=()=>panel.remove();document.body.append(panel);panel.showModal();
  };
 });
}
