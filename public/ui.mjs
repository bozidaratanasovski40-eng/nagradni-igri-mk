import {tr} from './language.mjs';
function el(parent,tag,label='',cls=''){
 const n=document.createElement(tag);n.className=cls;n.textContent=label;parent.append(n);return n;
}
export function notify(message){
 document.querySelector('.dob-toast')?.remove();
 const box=el([...document.querySelectorAll('dialog[open]')].at(-1)||document.body,'div','','dob-toast');
 box.setAttribute('role','status');box.textContent=message;setTimeout(()=>box.remove(),3200);
}
export function ask(message){
 return new Promise(resolve=>{
  const d=el(document.body,'dialog','','decision');d.ariaLabel=message;
  el(d,'p',message);
  el(d,'button',tr('Откажи','Anulo')).onclick=()=>d.close();
  el(d,'button',tr('Продолжи','Vazhdo')).onclick=()=>d.close('yes');
  d.onclose=()=>{resolve(d.returnValue==='yes');d.remove()};d.showModal();
 });
}
export function expand(article,title){
 const cover=article.querySelector('.cover'),image=cover.querySelector('img');
 const button=el(cover,'button','⤢','enlarge');
 button.ariaLabel=tr('Зголеми слика','Zmadho foton');
 button.onclick=()=>{
  if(!image.naturalWidth)return notify(tr('Нема слика','Nuk ka foto'));
  const d=el(document.body,'dialog','','art');d.ariaLabel=title;
  el(d,'button','×').onclick=()=>d.close();d.firstChild.ariaLabel=tr('Затвори','Mbyll');
  const zoom=el(d,'button');zoom.ariaLabel=button.ariaLabel;
  const img=el(zoom,'img');img.src=image.currentSrc;img.alt=title;
  zoom.onclick=()=>d.classList.toggle('wide');
  d.onclose=()=>d.remove();d.showModal();
 };
}
export function calendar(body,events){
 const grid=el(body,'div','','month');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Skopje'}).format(new Date());
 let cursor=new Date((events[0]?.date||today).slice(0,7)+'-01T12:00Z');
 function paint(){
  grid.replaceChildren();
  const move=step=>{cursor.setUTCMonth(cursor.getUTCMonth()+step);paint()};
  const name=tr('Јануари Февруари Март Април Мај Јуни Јули Август Септември Октомври Ноември Декември','Janar Shkurt Mars Prill Maj Qershor Korrik Gusht Shtator Tetor Nëntor Dhjetor').split(' ')[cursor.getUTCMonth()]+' '+cursor.getUTCFullYear();
  const back=el(grid,'button','‹');back.ariaLabel=tr('Претходен месец','Muaji i kaluar');back.onclick=()=>move(-1);
  el(grid,'strong',name).ariaLive='polite';
  const next=el(grid,'button','›');next.ariaLabel=tr('Следен месец','Muaji tjetër');next.onclick=()=>move(1);
  for(const day of tr('П В С Ч П С Н','H M M E P S D').split(' '))el(grid,'small',day);
  for(let i=0;i<(cursor.getUTCDay()+6)%7;i++)el(grid,'span');
  for(let dt=new Date(cursor);dt.getUTCMonth()===cursor.getUTCMonth();dt.setUTCDate(dt.getUTCDate()+1)){
   const key=dt.toISOString().slice(0,10),rows=events.filter(e=>e.date===key);
   const b=el(grid,rows.length?'button':'span',dt.getUTCDate());b.ariaLabel=dt.getUTCDate()+' '+name+' · '+rows.length;
   if(key===today)b.setAttribute('aria-current','date');
   if(rows.length)b.onclick=()=>body.querySelector('[data-day="'+key+'"]')?.scrollIntoView({block:'center',behavior:'smooth'});
  }
 }
 paint();
}
export function dock(go,reload){
 const bar=el(document.body,'div','','dock');bar.setAttribute('role','navigation');
 const items=[
 ['active',tr('Игри','Lojëra'),'M3 10 12 3 21 10V21H15V14H9V21H3Z'],
 ['saved',tr('Зачувани','Ruajtur'),'M5 3H19V21L12 16 5 21Z'],
 ['calendar',tr('Календар','Kalendari'),'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21'],
 ['settings',tr('Поставки','Cilësime'),'M2 7H7M11 7H22M2 17H13M17 17H22M7 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0']];
 for(const [id,label,path] of items){
  const b=el(bar,'button');b.dataset.dest=id;
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';el(b,'span',label);
  b.onclick=()=>id==='calendar'?document.querySelector('[data-panel="calendar"]')?.click():id==='settings'?document.querySelector('#settings').click():go(id);
 }
 const sync=()=>bar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.dest===(location.hash.slice(1)||'active'))));
 window.addEventListener('hashchange',sync);sync();
 const refresh=el(document.querySelector('header'),'button','↻','reload');refresh.ariaLabel=tr('Освежи','Rifresko');
 refresh.onclick=async()=>{refresh.disabled=true;try{await reload()}finally{refresh.disabled=false}};
 let start;
 document.addEventListener('touchstart',e=>{start=scrollY<=0&&e.touches.length===1&&!document.querySelector('dialog[open]')?e.touches[0].clientY:null},{passive:true});
 document.addEventListener('touchend',e=>{if(start!=null&&e.changedTouches[0].clientY-start>105)refresh.click();start=null},{passive:true});
}
