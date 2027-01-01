import {ask,notify,calendar} from './ui.mjs';
import {tr} from './language.mjs';
import {config} from './connect.mjs';
import {snapshot,seal,unlock,limit,merge,restore} from './backup.mjs';

const options=document.querySelector('#options');
const dialog=document.createElement('dialog');
dialog.id='profile';dialog.setAttribute('aria-labelledby','profile-name');document.body.append(dialog);
function el(parent,tag,label='',cls=''){
 const x=document.createElement(tag);x.textContent=label;x.className=cls;parent.append(x);return x;
}
function input(parent,label,type){
 const x=el(el(parent,'label',label),'input');x.type=type;return x;
}
let busy=false;
function action(parent,label,fn,cls=''){
 const b=el(parent,'button',label,cls);b.type='button';
 b.onclick=async()=>{
  if(busy)return;
  busy=true;b.disabled=true;status.textContent='';
  try{await fn()}catch(e){
   status.textContent=e.message==='size'?tr('Копијата е преголема (32 MB).','Kopja është tepër e madhe (32 MB).'):
    e.message==='conflict'?tr('Копијата е изменета. Обидете се повторно.','Kopja ka ndryshuar. Provo sërish.'):
    e.message==='format'||e.name==='OperationError'||e.name==='SyntaxError'?tr('Проверете ги лозинката и копијата. Нема промени.','Kontrollo fjalëkalimin dhe kopjen. Asnjë ndryshim.'):
    tr('Неуспешно. Проверете ги врската и просторот на уредот.','Dështoi. Kontrollo lidhjen dhe hapësirën.');
  }finally{busy=false;b.disabled=false}
 };
 return b;
}
const heading=el(dialog,'header');
el(heading,'h2',tr('Мој профил','Profili im')).id='profile-name';
action(heading,'×',()=>dialog.close()).ariaLabel=tr('Затвори','Mbyll');
const status=el(dialog,'p','','feedback');status.role='status';
const info=el(dialog,'section');
const name=input(info,tr('Име на овој уред','Emri në këtë pajisje'),'text');name.maxLength=60;
action(info,tr('Зачувај име','Ruaj emrin'),()=>{
 localStorage.setItem('dobivka.nickname',name.value.trim());status.textContent=tr('Зачувано','U ruajt');
});
const badges=el(info,'div','','badges');
const cloud=el(dialog,'section');
el(cloud,'h3',tr('Гостин · Само на уредот','Vizitor · Vetëm në pajisje'));
el(cloud,'p',tr('Не е потребна најава. Направете копија пред промена на уредот.','Nuk nevojitet hyrje. Krijo kopje para ndërrimit të pajisjes.'));
const vault=el(dialog,'section');
el(vault,'h3',tr('Резервна копија','Kopje rezervë'));
el(vault,'p',tr('Вклучува сметки, кодови, учества, зачувани игри и поставки. Лозинката не се зачувува и не може да се обнови.','Përfshin fatura, kode, pjesëmarrje, lojëra të ruajtura dhe cilësime. Fjalëkalimi nuk ruhet dhe nuk mund të rikthehet.'));
const password=input(vault,tr('Лозинка за копијата · најмалку 12 знаци','Fjalëkalimi i kopjes · të paktën 12 shenja'),'password');
password.autocomplete='new-password';
password.oninput=()=>preview.replaceChildren();
function secret(){
 if(password.value.length<12){password.focus();throw Error('format')}
 return password.value;
}
const again=input(vault,tr('Повторете ја за нова копија','Përsërite për kopje të re'),'password');
again.autocomplete='new-password';
function confirmSecret(){
 if(again.value!==secret()){again.focus();throw Error('format')}
 return secret();
}
action(vault,tr('Преземи шифрирана копија','Shkarko kopjen e enkriptuar'),async()=>{
 const key=confirmSecret();
 const data=await seal(await snapshot(),key);
 const link=el(vault,'a',tr('Преземи повторно','Shkarko sërish'),'download');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/octet-stream'}));
 link.download='Dobivka-'+new Date().toISOString().slice(0,10)+'.dobivka';
 link.click();
 status.textContent=tr('Проверете дали датотеката е преземена.','Kontrollo nëse skedari u shkarkua.');
},'primary');
const file=input(vault,tr('Врати од датотека','Rikthe nga skedari'),'file');
file.accept='.dobivka,.json,application/octet-stream';
const sync=el(vault,'div');
const preview=el(vault,'div','','restore');
function review(data){
 preview.replaceChildren();
 el(preview,'h3',tr('Преглед на копијата','Pamja e kopjes'));
 el(preview,'p',data.saved.length+tr(' зачувани игри · ',' të ruajtura · ')+Object.keys(data.personal.entries).length+tr(' игри со учество · ',' lojëra · ')+data.wallet.flatMap(x=>x[1]).length+tr(' записи',' regjistrime'));
 el(preview,'p',tr('Спојувањето ги задржува локалните измени при судир. Замената ги брише тековните записи.','Bashkimi ruan ndryshimet lokale në konflikt. Zëvendësimi fshin të dhënat aktuale.'));
 action(preview,tr('Спој со моите податоци','Bashko me të dhënat e mia'),async()=>{await restore(merge(await snapshot(),data));location.reload()},'primary');
 action(preview,tr('Замени на уредот','Zëvendëso në pajisje'),async()=>{
  if(!await ask(tr('Да се заменат сите локални записи?','Të zëvendësohen të gjitha të dhënat lokale?')))return;
  await restore(data);location.reload();
 });
 preview.scrollIntoView({block:'nearest'});
}
file.onchange=()=>preview.replaceChildren();
const inspect=action(vault,tr('Провери копија','Kontrollo kopjen'),async()=>{
 preview.replaceChildren();
 const f=file.files[0];if(!f){file.click();return}
 if(f.size>limit)throw Error('size');
 review(await unlock(JSON.parse(await f.text()),secret()));
});
file.parentElement.after(inspect);
action(dialog,tr('Избриши локален профил и сметки','Fshi profilin lokal dhe faturat'),async()=>{
 if(!await ask(tr('Ќе се избришат сите локални учества, сметки, избори и зачувани игри. Продолжи?','Do të fshihen pjesëmarrjet, faturat dhe zgjedhjet lokale. Vazhdo?')))return;
 await restore({personal:{entries:{},following:[],read:[],muted:[]},nickname:'',wallet:[],saved:[],locale:'mk'});location.reload();
},'danger');
dialog.onclose=()=>{
 password.value=again.value=file.value='';preview.replaceChildren();status.textContent='';
 for(const a of dialog.querySelectorAll('.download')){URL.revokeObjectURL(a.href);a.remove()}
};
dialog.oncancel=e=>{if(busy)e.preventDefault()};
const launcher=action(options,tr('Мој профил и резервна копија →','Profili dhe kopja rezervë →'),async()=>{
 options.close();dialog.showModal();dialog.scrollTop=0;
 name.value=localStorage.getItem('dobivka.nickname')||'';
 badges.replaceChildren();
 const data=JSON.parse(localStorage.getItem('dobivka.personal.v1')||'{}');
 const n=Object.keys(data.entries||{}).length;
 for(const [ok,label] of [[n>=1,tr('Прво учество','Hyrja e parë')],[n>=5,tr('5 игри','5 lojëra')],[data.following?.length,tr('Прв бренд','Marka e parë')]]){
  const badge=el(badges,'span',(ok?'✓ ':'○ ')+label);if(ok)badge.className='earned';
 }
});
options.querySelector('form').after(launcher);launcher.id='open-profile';
async function account(auth){
 await new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='./auth-client.js';script.onload=resolve;script.onerror=reject;document.head.append(script);
 });
 const client=window.supabase.createClient(auth.url,auth.key,{auth:{flowType:'pkce'}});
 const redirectTo=new URL('./',location.href).href;
 const {data:{session}}=await client.auth.getSession();
 cloud.replaceChildren();
 if(!session){
  el(cloud,'h3',tr('Најава по избор','Hyrje opsionale'));
  el(cloud,'p',tr('Користете личен уред. Најавата не ги префрла записите автоматски.','Përdor pajisje personale. Hyrja nuk ngarkon të dhënat automatikisht.'));
  for(const provider of ['google','apple'])action(cloud,provider==='apple'?'Apple':'Google',async()=>{
   const {error}=await client.auth.signInWithOAuth({provider,options:{redirectTo}});if(error)throw error;
  });
  const email=input(cloud,'Email','email');email.required=true;
  action(cloud,tr('Испрати линк за најава','Dërgo lidhjen e hyrjes'),async()=>{
   if(!email.reportValidity())return;
   const {error}=await client.auth.signInWithOtp({email:email.value,options:{emailRedirectTo:redirectTo}});if(error)throw error;
   status.textContent=tr('Отворете ја пораката во овој прелистувач.','Hap mesazhin në këtë shfletues.');
  });
  return;
 }
 const user=session.user.id;
 async function api(method='GET',body){
  const {data:{session:s}}=await client.auth.getSession();
  if(!s||s.user.id!==user)throw Error('session');
  const r=await fetch('./api/vault',{method,headers:{Authorization:'Bearer '+s.access_token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  if(r.status===409)throw Error('conflict');
  if(!r.ok)throw Error('server');
  return r.json();
 }
 el(cloud,'h3',session.user.email||tr('Најавен профил','Profil i lidhur'));
 el(cloud,'p',tr('Синхронизацијата е рачна. Одјавата нема да ги избрише локалните записи.','Sinkronizimi është manual. Dalja nuk fshin të dhënat lokale.'));
 action(cloud,tr('Одјави се','Dil'),async()=>{const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;location.reload()});
 action(sync,tr('Преземи од облак','Merr nga reja'),async()=>{
  const {file}=await api();
  if(!file){status.textContent=tr('Нема копија.','Nuk ka kopje.');return}
  review(await unlock(file,secret()));
 });
 action(sync,tr('Синхронизирај','Sinkronizo'),async()=>{
  const pass=secret();
  const {revision,file}=await api();
  const local=await snapshot();
  const data=file?merge(local,await unlock(file,pass)):local;
  if(!file)confirmSecret();
  if(!await ask((session.user.email||user)+' · '+tr('Спој и испрати шифрирана копија со сметките? Локалните измени имаат предност. Избришани записи може да се вратат.','Bashko dhe ngarko kopjen e enkriptuar me faturat? Ndryshimet lokale kanë përparësi. Regjistrimet e fshira mund të rikthehen.')))return;
  await api('PUT',{revision,file:await seal(data,pass)});
  await restore(data);location.reload();
 },'primary');
 action(sync,tr('Замени ја копијата во облак','Zëvendëso kopjen në re'),async()=>{
  const pass=confirmSecret();
  const {revision,file}=await api();
  if(file)await unlock(file,pass);
  if(!await ask(tr('Само тековните локални записи ќе останат во облакот. Продолжи?','Vetëm të dhënat lokale aktuale do të mbeten në re. Vazhdo?')))return;
  await api('PUT',{revision,file:await seal(await snapshot(),pass)});
  status.textContent=tr('Копијата е заменета.','Kopja u zëvendësua.');
 });
 action(cloud,tr('Избриши сметка во облак','Fshi llogarinë në re'),async()=>{
  if(prompt(tr('Внесете DELETE за трајно бришење на сметката и копијата во облак. Локалните записи остануваат.','Shkruaj DELETE për të fshirë llogarinë dhe kopjen në re. Të dhënat lokale mbeten.'))!=='DELETE')return;
  await api('DELETE');await client.auth.signOut({scope:'local'});location.reload();
 },'danger');
}
config.then(c=>c?.auth&&account(c.auth)).catch(()=>{cloud.textContent=tr('Најавата е недостапна.','Hyrja nuk është e disponueshme.')});
