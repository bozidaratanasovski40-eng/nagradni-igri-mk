import {ask,notify,calendar} from './ui.mjs';
import {stats,matchBadge,wallet,overview,removeReceipts} from './wallet.mjs';
import {sq,tr,t} from './language.mjs';
import {soon,prizeMatch,free,agenda} from './planner.mjs';
import {matches} from './search.mjs';
const $=selector=>document.querySelector(selector);
function node(parent,tag,text='',cls=''){
 const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n;
}
const key='dobivka.personal.v1';
let data={entries:{},following:[],read:[],muted:[]};
try{Object.assign(data,JSON.parse(localStorage.getItem(key)||'{}'))}catch{}
function save(){
 try{localStorage.setItem(key,JSON.stringify(data))}
 catch{notify(tr('Не може да се зачува на уредот.','Nuk mund të ruhet në pajisje.'))}
}
const date=d=>d.split('-').reverse().join('.');
const icon=(path)=>'<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="'+path+'"/></svg>';
const menu=[
 ['entries',tr('Мои учества','Pjesëmarrjet'),'M3 5h18v14H3zM8 12l3 3 5-6'],
 ['calendar',tr('Календар','Kalendari'),'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h2m4 0h2'],
 ['brands',tr('Брендови','Markat'),'M12 21 4 13C-3 5 7 0 12 7c5-7 15-2 8 6Z'],
 ['news',tr('Известувања','Njoftimet'),'M5 11a7 7 0 0 1 14 0v4l2 3H3l2-3zM10 21h4']
];
const types={new:tr('Нови игри','Lojëra të reja'),brand:tr('Следени брендови','Markat e ndjekura'),end:tr('Рок до 72 часа','Brenda 72 orëve'),winner:tr('Објавени добитници','Fitues të publikuar'),draw:tr('Извлекување','Shorti')};
const modal=$('#planner'),body=$('#plan-body'),filters=$('#filters');
let items=[],brands=[],saved=new Set(),notices=[],refresh,openCard;
const select=node(filters,'select');
select.ariaLabel=tr('Вид на награда','Lloji i çmimit');
for(const [value,label] of Object.entries({'':tr('Сите награди','Të gjitha çmimet'),car:tr('Автомобили','Makina'),money:tr('Пари','Para'),trip:tr('Патувања','Udhëtime'),tech:tr('Техника','Teknologji'),home:tr('Дом и техника','Shtëpi'),voucher:tr('Ваучери','Kuponë')}))node(select,'option',label).value=value;
const flags=[tr('Без купување','Pa blerje'),tr('До 72 ч.','72 orë'),tr('Следени','Të ndjekura')].map(label=>{
 const b=node(filters,'button',label);
 b.setAttribute('aria-pressed','false');
 b.onclick=()=>{b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));refresh()};
 return b;
});
const reset=node(filters,'button',tr('Исчисти','Pastro'),'reset');
reset.onclick=()=>{clearFilters();refresh()};
select.onchange=()=>refresh();
const on=i=>flags[i].getAttribute('aria-pressed')==='true';
export function filtered(){return select.value||flags.some((_,i)=>on(i))}
export function clearFilters(){select.value='';flags.forEach(b=>b.setAttribute('aria-pressed','false'))}
function follows(g){
 const text=' '+[g.brand,g.title,g.source?.replace(/^www\./,'').split('.')[0]].filter(Boolean).join(' ').toLowerCase().replace(/[^\p{L}\d]+/gu,' ')+' ';
 return brands.some(b=>data.following.includes(b.name)&&[b.name,...b.aliases].some(name=>{
   const term=name.toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
   return term&&(text.includes(' '+term+' ')||(term.length>3&&text.replaceAll(' ','').includes(term.replaceAll(' ',''))));
 }));
}
export function recommend(list){
 const history=Object.keys(data.entries);
 if(!data.preference&&!data.following.length&&!history.length&&!saved.size)return null;
 const previous=items.filter(g=>history.includes(g.id));
 const score=g=>(follows(g)?8:0)+(data.preference&&prizeMatch(g,data.preference)?6:0)
   +(previous.some(x=>x.brand===g.brand)?3:0)+(soon(g)?2:0)
   +(saved.has(g.id)?1:0)-(history.includes(g.id)?12:0);
 return list.slice().sort((a,b)=>score(b)-score(a))[0];
}
export function accepts(g){
 return prizeMatch(g,select.value)&&(!on(0)||free(g))&&(!on(1)||soon(g))&&(!on(2)||follows(g));
}
function update(){
 notices=[];
 const personal=id=>saved.has(id)||Object.hasOwn(data.entries,id);
 for(const g of items){
   const add=(type,stamp)=>{if(!data.muted.includes(type))notices.push({type,g,key:type+'|'+g.id+'|'+stamp})};
   if(g.kind==='result'){
     if(personal(g.relatedTo)||follows(g))add('winner',g.firstSeen||g.url);
     continue;
   }
   if(!follows(g)&&!g.archived&&g.start<=today()&&g.end>=today()&&g.firstSeen&&g.firstSeen<=today()&&Date.parse(today())-Date.parse(g.firstSeen)<7*86400000)add('new',g.firstSeen);
   if(!g.archived&&follows(g)&&(!g.end||g.end>=today())&&(!g.start||g.start<=today()))add('brand',g.firstSeen||g.start||'');
   if(personal(g.id)&&soon(g))add('end',g.end);
   if(personal(g.id)&&g.drawDate&&soon({end:g.drawDate,endTime:g.drawTime}))add('draw',g.drawDate);
 }
 const count=notices.filter(n=>!data.read.includes(n.key)).length;
 $('#personal').replaceChildren();
 for(const [id,label,path] of menu){
  const b=node($('#personal'),'button');b.dataset.panel=id;b.innerHTML=icon(path);b.setAttribute('aria-label',label);
  node(b,'span',({entries:tr('Учества','Të miat'),news:tr('Новости','Njoftimet')})[id]||label);
  if(id==='news'&&count)node(b,'b',count);
  b.onclick=()=>show(id);
 }
}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Skopje'}).format(new Date());
export function prepare(all,companies,bookmarks,render,goto){
 items=all;brands=companies;saved=bookmarks;refresh=render;openCard=goto;
 reset.hidden=!filtered();
 const count=flags.filter((_,i)=>on(i)).length+Number(Boolean(select.value));
 $('#refine summary span').textContent=tr('Филтри','Filtra')+(count?' · '+count:'');
 $('#refine').classList.toggle('applied',!!count);
 update();
}
export function participation(article,g,group){
 if(group==='winners'||group==='upcoming')return;
 const b=document.createElement('button');
 b.className='entered';
 article.querySelector('.sources').after(b);
 function sync(){
  const active=Object.hasOwn(data.entries,g.id);
  b.setAttribute('aria-pressed',String(active));
  b.textContent=active?tr('✓ Учествував · Мои сметки','✓ Mora pjesë · Faturat'):tr('+ Означи дека учествував','+ Shëno pjesëmarrjen');
 }
 sync();
 b.onclick=()=>{
  if(Object.hasOwn(data.entries,g.id)){show('entries');edit(g.id);return}
  else data.entries[g.id]={date:today(),title:g.title,url:g.url};
  save();sync();update();
 };
}
function row(g,caption){
 const line=node(body,'div','','plan-row');
 const b=node(line,'button','','plan-link');
 node(b,'small',caption);node(b,'strong',g.title);
 b.onclick=()=>{modal.close();openCard(g)};
 return line;
}
function edit(id){
 const entry=data.entries[id];
 const game=items.find(g=>g.id===id);
 const winners=items.filter(g=>g.kind==='result'&&g.relatedTo===id);
 wallet(body,id,entry,game,winners,()=>show('entries'),async()=>{
   if(!await ask(tr('Да се избришат учеството и сите сметки за оваа игра?','Të fshihet pjesëmarrja dhe të gjitha faturat?')))return;
   await removeReceipts(id);
   delete data.entries[id];save();refresh();show('entries');
 });
}
function show(id){
 body.replaceChildren();
 $('#plan-title').textContent=menu.find(v=>v[0]===id)[1];
 if(!modal.open)modal.showModal();
 if(id==='entries'){
  const dashboard=node(body,'button',tr('Моја статистика →','Statistikat e mia →'),'wallet-open');
  dashboard.onclick=()=>stats(body,data.entries,items,()=>show('entries'));
  node(body,'p',tr('Лична евиденција на овој уред. Пријавувањето се врши кај организаторот.','Shënime në këtë pajisje. Regjistrohu te organizatori.'));
  if(Object.keys(data.entries).length)overview(node(body,'div','','wallet'),Object.keys(data.entries));
  for(const [key,entry] of Object.entries(data.entries).reverse()){
   const g=items.find(g=>g.id===key);
   const line=g?row(g,tr('Означено на ','Shënuar më ')+date(entry.date)):node(body,'div','','plan-row');
   if(!g)node(line,'span',entry.title);
   if(g)matchBadge(line.querySelector('.plan-link'),key,items.filter(x=>x.relatedTo===key&&x.kind==='result'));
   const editButton=node(line,'button',tr('Сметки','Faturat'),'wallet-open');
   editButton.onclick=()=>edit(key);
   if(g?.drawDate)node(line.querySelector('.plan-link'),'small',types.draw+' · '+date(g.drawDate));
   if(g&&items.some(x=>x.relatedTo===key&&x.kind==='result'))node(line.querySelector('.plan-link'),'small',types.winner);
  }
  if(!Object.keys(data.entries).length)node(body,'p',tr('Означете „Учествував“ на картичката на играта.','Shëno pjesëmarrjen te karta e lojës.'));
 }
 if(id==='calendar'){
  const events=agenda(items);calendar(body,events);
  let month='';
  for(const event of events){
   const {g,kind,date:d,time}=event;
   if(d.slice(0,7)!==month){
    month=d.slice(0,7);
    node(body,'h3',tr('Јануари Февруари Март Април Мај Јуни Јули Август Септември Октомври Ноември Декември','Janar Shkurt Mars Prill Maj Qershor Korrik Gusht Shtator Tetor Nëntor Dhjetor').split(' ')[Number(d.slice(5,7))-1]+' '+d.slice(0,4));
   }
   row(g,date(d)+(time?' · '+time:'')+' · '+(kind==='end'?tr('Краен рок','Afati'):types.draw));
   body.lastElementChild.dataset.day=d;
  }
  if(!events.length)node(body,'p',tr('Нема потврдени датуми.','Nuk ka data të konfirmuara.'));
 }
 if(id==='brands'){
  const pref=node(body,'label',tr('Омилена награда · За тебе','Çmimi i preferuar · Për ty'));
  const choice=select.cloneNode(true);choice.value=data.preference||'';pref.append(choice);
  choice.onchange=()=>{data.preference=choice.value;save();refresh()};
  node(body,'p',tr('Почетната игра се избира според наградата, следените брендови, учествата и роковите.','Loja kryesore zgjidhet sipas çmimit, markave, pjesëmarrjeve dhe afateve.'));

  const q=node(body,'input');q.type='search';q.placeholder=tr('Најди бренд…','Gjej markën…');q.ariaLabel=q.placeholder;
  const list=node(body,'div');
  function draw(){
   list.replaceChildren();
   for(const b of [...brands].sort((a,b)=>Number(data.following.includes(b.name))-Number(data.following.includes(a.name))||a.name.localeCompare(b.name,'mk'))){
    if(!matches([b.name,...b.aliases].join(' '),q.value,[]))continue;
    const line=node(list,'div','','plan-row');
    node(line,'strong',b.name);
    const btn=node(line,'button');
    const sync=()=>{const active=data.following.includes(b.name);btn.textContent=active?tr('✓ Следам','✓ Ndjek'):tr('+ Следи','+ Ndiq');btn.setAttribute('aria-pressed',String(active))};
    sync();
    btn.onclick=()=>{data.following=data.following.includes(b.name)?data.following.filter(x=>x!==b.name):[...data.following,b.name];save();sync();refresh()};
   }
   if(!list.children.length)node(list,'p',t('Нема резултати за пребарувањето.'));
  }
  q.oninput=draw;draw();
 }
 if(id==='news'){
  node(body,'p',tr('Известувања во апликацијата за следените брендови, зачуваните игри и вашите учества.','Njoftime në aplikacion për markat e ndjekura, lojërat e ruajtura dhe pjesëmarrjet.'));
  for(const [type,label] of Object.entries(types)){
   const wrap=node(body,'label');
   const box=node(wrap,'input');box.type='checkbox';box.checked=!data.muted.includes(type);wrap.append(label);
   box.onchange=()=>{data.muted=box.checked?data.muted.filter(x=>x!==type):[...data.muted,type];save();update();show(id)};
  }
  if(!notices.length)node(body,'p',tr('Нема известувања.','Nuk ka njoftime.'));
  for(const n of notices)row(n.g,(data.read.includes(n.key)?'':'● ')+types[n.type]+(n.type==='end'?' · '+date(n.g.end):n.type==='draw'?' · '+date(n.g.drawDate):''));
  data.read=[...new Set([...data.read,...notices.map(n=>n.key)])].slice(-500);save();update();
 }
}
