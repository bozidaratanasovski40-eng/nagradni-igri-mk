import {ask,notify} from './ui.mjs';
import {scanner} from './scan.mjs';
import {tr} from './language.mjs';
import {instant,receiptFields,containsCode,aggregate,checkCodes} from './planner.mjs';

function transaction(id,change){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('dobivka.wallet',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('receipts');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result;
   const tx=db.transaction('receipts',change?'readwrite':'readonly');
   const store=tx.objectStore('receipts');
   const get=store.get(id);
   let rows;
   get.onsuccess=()=>{
    rows=get.result||[];
    if(change){
     rows=change(rows);
     if(rows.length)store.put(rows,id);else store.delete(id);
    }
   };
   tx.oncomplete=()=>{db.close();resolve(rows)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
export const removeReceipts=id=>transaction(id,()=>[]);
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Skopje'}).format(new Date());
const fail=()=>notify(tr('Неуспешно зачувување. Проверете го просторот на уредот.','Ruajtja dështoi. Kontrollo hapësirën në pajisje.'));
function add(parent,tag,text='',cls=''){
 const el=document.createElement(tag);
 el.textContent=text;el.className=cls;parent.append(el);return el;
}
function button(parent,text,action,cls=''){
 const b=add(parent,'button',text,cls);
 b.type='button';b.onclick=async()=>{
  b.disabled=true;
  try{await action()}catch{fail()}finally{b.disabled=false}
 };
 return b;
}
function field(parent,label,type,value=''){
 const wrap=add(parent,'label',label);
 const input=add(wrap,type==='textarea'?'textarea':'input');
 if(type!=='textarea')input.type=type;
 input.value=value;input.autocomplete='off';input.spellcheck=false;
 return input;
}
function picture(parent,blob){
 const img=add(parent,'img');img.alt=tr('Сметка','Faturë');
 const url=URL.createObjectURL(blob);
 img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
}
function winnerCheck(parent,winners,rows){
 const status=add(parent,'p','','match');status.role='status';
 status.textContent=tr('Нема листа со препознатливи кодови за автоматска проверка.','Nuk ka listë me kode për kontroll automatik.');
 if(!rows.some(x=>x.code))status.textContent=tr('Зачувајте код за автоматска проверка.','Ruaj një kod për kontroll automatik.');
 checkCodes(rows,winners).then(matches=>{
  if(!matches)return;
  status.textContent=matches.length?tr('Можно совпаѓање! Потврдете кај организаторот.','Përputhje e mundshme! Konfirmo me organizatorin.'):tr('Нема совпаѓање меѓу прочитаните кодови. Проверете ја целата листа.','Nuk ka përputhje në kodet e lexuara. Kontrollo listën e plotë.');
  for(const g of matches){
   const a=add(status,'a',g.title);a.href=g.url;a.target='_blank';a.rel='noopener noreferrer';
  }
 }).catch(()=>{});
 const box=add(parent,'details');add(box,'summary',tr('Провери код на учество','Kontrollo kodin'));
 for(const g of winners){
  const a=add(box,'a',g.title);a.href=g.url;a.target='_blank';a.rel='noopener noreferrer';
 }
 add(box,'p',tr('Вметнете го текстот од официјалната листа. Проверката се врши само на овој уред.','Ngjit tekstin e listës zyrtare. Kontrolli bëhet vetëm në pajisje.'));
 const code=field(box,tr('Код','Kodi'),'text',rows.find(r=>r.code)?.code);
 const list=field(box,tr('Листа на добитници','Lista e fituesve'),'textarea');
 const result=add(box,'p');result.role='status';
 button(box,tr('Провери','Kontrollo'),()=>{
  result.textContent=!code.value.trim()||!list.value.trim()?tr('Внесете код и листа.','Vendos kodin dhe listën.'):
   containsCode(list.value,code.value)?tr('Пронајден код. Потврдете кај организаторот.','Kodi u gjet. Konfirmo me organizatorin.'):
   tr('Кодот не е пронајден во внесениот текст.','Kodi nuk u gjet në tekstin e futur.');
 },'primary');
}
export async function overview(parent,ids){
 const totals=add(parent,'div','','totals');
 try{
  const records=await Promise.all(ids.map(id=>transaction(id)));
  const all=records.flat();
  const count=records.reduce((n,rows)=>n+(rows.reduce((a,r)=>a+r.count,0)||1),0);
  const cost=all.reduce((n,r)=>n+Math.round(r.cost*100),0)/100;
  for(const [v,label] of [[count,tr('учества','hyrje')],[cost,'MKD'],[all.filter(r=>r.won).length,tr('добивки','fitore')]]){
   const cell=add(totals,'div');add(cell,'strong',v);cell.append(label);
  }
 }catch{totals.remove()}
}
export async function wallet(parent,id,entry,game,winners,back,remove){
 parent.replaceChildren();
 const panel=add(parent,'div','','wallet');
 parent.closest('dialog').scrollTop=0;
 button(panel,tr('← Учества','← Pjesëmarrjet'),back);
 add(panel,'h3',entry.title);
 let rows;
 try{rows=await transaction(id)}catch{add(panel,'p',tr('Складирањето на уредот не е достапно.','Ruajtja nuk është e disponueshme.'));return}
 const redraw=()=>wallet(parent,id,entry,game,winners,back,remove);
 const totals=add(panel,'div','','totals');
 const count=rows.reduce((n,r)=>n+r.count,0)||1;
 const spent=rows.reduce((n,r)=>n+Math.round(r.cost*100),0)/100;
 for(const [value,label] of [[count,tr('учества','hyrje')],[spent,tr('денари','denarë')],[rows.filter(r=>r.won).length,tr('добивки','fitore')]]){
  const cell=add(totals,'div');add(cell,'strong',value);cell.append(label);
 }
 if(game?.drawDate&&instant(game.drawDate,game.drawTime)>Date.now())add(panel,'p',tr('Следно извлекување · ','Shorti tjetër · ')+game.drawDate.split('-').reverse().join('.'));
 add(panel,'p',tr('Првиот запис го опишува означеното учество. Сметките остануваат само на уредот.','Regjistrimi i parë përshkruan pjesëmarrjen e shënuar. Faturat ruhen vetëm në pajisje.'));
 const editor=add(panel,'div','','record-editor');
 function edit(r={}){
  editor.replaceChildren();
  const form=add(editor,'form');
  form.autocomplete='off';
  const photo=field(form,tr('Фотографирај или избери сметка','Fotografo ose zgjidh faturën'),'file');
  photo.accept='image/*';
  const preview=add(form,'div');
  let blob=r.blob;
  if(blob)picture(preview,blob);
  const message=add(form,'small');message.role='status';
  const number=field(form,tr('Број на сметка','Numri i faturës'),'text',r.number);
  const date=field(form,tr('Датум','Data'),'date',r.date||(rows.length?day():entry.date));date.required=true;date.max=day();
  const cost=field(form,tr('Потрошено (ден.)','Shpenzime (den.)'),'number',r.cost??0);cost.step='0.01';cost.min=0;cost.max=99999999;
  const count=field(form,tr('Број на учества','Numri i pjesëmarrjeve'),'number',r.count||1);count.min=1;count.max=9999;count.required=true;
  const code=field(form,tr('Код на учество','Kodi i pjesëmarrjes'),'text',r.code);
  const won=field(form,tr('Освоена награда (ако има)','Çmimi i fituar (nëse ka)'),'text',r.won);
  for(const el of [number,code,won])el.maxLength=120;
  if(blob)button(form,tr('Отстрани фотографија','Hiq foton'),()=>{
   blob=null;preview.replaceChildren();photo.value='';
  });
  const actions=add(form,'div','','record-actions');
  const submit=add(actions,'button',tr('Зачувај запис','Ruaj regjistrimin'),'primary');submit.type='submit';
  button(actions,tr('Откажи','Anulo'),()=>editor.replaceChildren());
  photo.onchange=async()=>{
   const file=photo.files[0];if(!file)return;
   submit.disabled=photo.disabled=true;
   try{
    const image=await createImageBitmap(file);
    const scale=Math.min(1,2000/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=image.width*scale;canvas.height=image.height*scale;
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
    const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
    if(!result)throw Error();
    blob=result;preview.replaceChildren();picture(preview,blob);scanner(preview,canvas,[number,cost,date]);
    message.textContent=tr('Внесете ги податоците рачно.','Vendos të dhënat manualisht.');
    if(window.TextDetector){
     const lines=await Promise.resolve().then(()=>new TextDetector().detect(canvas)).catch(()=>[]);
     const fields=receiptFields(lines.map(x=>x.rawValue).join(' '));
     if(fields.date)date.value=fields.date;
     if(fields.number)number.value=fields.number;
     if(fields.cost)cost.value=fields.cost;
     if(lines.length)message.textContent=tr('Проверете ги прочитаните податоци.','Verifiko të dhënat e lexuara.');
    }
   }catch{message.textContent=tr('Не може да се прочита фотографијата.','Fotoja nuk u lexua.')}
   finally{submit.disabled=photo.disabled=false}
  };
  form.onsubmit=async e=>{
   e.preventDefault();if(submit.disabled)return;
   const record={key:r.key||crypto.randomUUID(),number:number.value.trim(),date:date.value,cost:Number(cost.value),count:Number(count.value),code:code.value.trim(),won:won.value.trim(),blob};
   if(rows.some(x=>x.key!==r.key&&((record.number&&record.number===x.number&&record.date===x.date)||(record.code&&record.code===x.code)))){
    if(!await ask(tr('Веќе постои запис со оваа сметка или код. Сепак да се зачува?','Kjo faturë ose ky kod ekziston. Të ruhet përsëri?')))return;
   }
   submit.disabled=true;
   try{await transaction(id,old=>[record,...old.filter(x=>x.key!==record.key)]);await redraw();notify(tr('Записот е зачуван','Regjistrimi u ruajt'))}
   catch{fail();submit.disabled=false}
  };
  form.scrollIntoView({block:'nearest'});
 }
 button(panel,tr('+ Додај сметка или учество','+ Shto faturë ose pjesëmarrje'),()=>edit(),'primary');
 winnerCheck(panel,winners,rows);
 const search=rows.length>1?field(panel,tr('Пребарај сметка, код или награда','Kërko faturë, kod ose çmim'),'search'):null;
 const cards=[];
 if(search)search.oninput=()=>{
  const query=search.value.trim().toLowerCase();
  for(const [card,text] of cards)card.hidden=!text.includes(query);
 };
 for(const r of rows.sort((a,b)=>b.date.localeCompare(a.date))){
  const card=add(panel,'section');
  cards.push([card,[r.date,r.number,r.code,r.won].join(' ').toLowerCase()]);
  add(card,'strong',r.date.split('-').reverse().join('.')+' · '+r.cost+' MKD · ×'+r.count);
  if(r.number)add(card,'p','#'+r.number);
  if(r.code)add(card,'p',tr('Код · ','Kodi · ')+r.code);
  if(r.won)add(card,'p','🏆 '+r.won);
  if(r.blob){
   const details=add(card,'details');add(details,'summary',tr('Прикажи сметка','Shfaq faturën'));
   details.ontoggle=()=>{if(details.open&&!details.querySelector('img'))picture(details,r.blob)};
  }
  button(card,tr('Измени','Ndrysho'),()=>edit(r));
  button(card,tr('Избриши','Fshi'),async()=>{
   if(!await ask(tr('Избриши го записот?','Fshi regjistrimin?')))return;
   await transaction(id,old=>old.filter(x=>x.key!==r.key));redraw();
  });
 }
 button(panel,tr('Отстрани учество и сметки','Hiq pjesëmarrjen dhe faturat'),remove,'danger');
}

export async function stats(parent,entries,items,back){
 parent.replaceChildren();
 const view=add(parent,'div','','wallet insights');
 parent.closest('dialog').scrollTop=0;
 button(view,tr('← Учества','← Pjesëmarrjet'),back);
 add(view,'h3',tr('Моја статистика','Statistikat e mia'));
 const ids=Object.keys(entries);
 let records;
 try{
  records=await Promise.all(ids.map(async id=>{
   const rows=await transaction(id);
   return rows.length?rows:[{date:entries[id].date,cost:0,count:1}];
  }));
 }catch{add(view,'p',tr('Недостапни записи','Regjistrimet nuk janë të disponueshme'));return}
 const periods=add(view,'div','','periods');
 const output=add(view,'div');
 const now=day();
 const choices=[['',tr('Вкупно','Gjithsej')],[now.slice(0,4),tr('Година','Viti')],[now.slice(0,7),tr('Месец','Muaji')]];
 function draw(period){
  output.replaceChildren();
  [...periods.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(choices[i][0]===period)));
  const a=aggregate(records,period);
  const totals=add(output,'div','','totals');
  for(const [value,label] of [[a.count,tr('Учества','Hyrje')],[a.spent,'MKD'],[a.wins,tr('Добивки','Fitore')],[a.games,tr('Игри','Lojëra')],[a.receipts,tr('Слики','Foto')],[a.count?(a.spent/a.count).toFixed(2):'–',tr('ден./учество','MKD/hyrje')]]){
   const cell=add(totals,'div');add(cell,'strong',value);cell.append(label);
  }
  if(!a.count){add(output,'p',tr('Нема учества во овој период.','Nuk ka pjesëmarrje në këtë periudhë.'));return}
  const chart=add(output,'section');
  add(chart,'strong',tr('Учества по месец','Pjesëmarrje sipas muajit'));
  for(const m of Object.keys(a.byMonth).sort().reverse()){
   const row=add(chart,'div','','trend');add(row,'span',m);
   const bar=add(row,'progress');bar.max=Math.max(...Object.values(a.byMonth));bar.value=a.byMonth[m];bar.ariaLabel=m;
   add(row,'b',a.byMonth[m]);
  }
  const campaigns=add(output,'section');
  add(campaigns,'strong',tr('По игра','Sipas lojës'));
  ids.map((id,i)=>({id,...aggregate([records[i]],period)})).filter(g=>g.count).sort((a,b)=>b.count-a.count).forEach(g=>{
   const line=add(campaigns,'div','','breakdown');
   add(line,'div',entries[g.id].title);
   add(line,'small',g.count+' × · '+g.spent+' MKD · '+g.wins+' 🏆');
   const game=items.find(x=>x.id===g.id);
   if(game?.drawDate&&instant(game.drawDate,game.drawTime)>Date.now())add(line,'div',tr('Извлекување · ','Shorti · ')+game.drawDate.split('-').reverse().join('.'));
  });
  add(output,'p',tr('Прикажани се само вашите записи. Секоја означена игра без запис се брои како едно учество.','Vetëm të dhënat tuaja. Çdo lojë e shënuar pa regjistrim llogaritet si një pjesëmarrje.'));
 }
 for(const [value,label] of choices)button(periods,label,()=>draw(value));
 draw('');
}
export async function matchBadge(line,id,winners){
 if(!winners.some(w=>w.winnerHashes?.length))return;
 try{
  const matches=await checkCodes(await transaction(id),winners);
  if(matches?.length)add(line,'small',tr('Можно совпаѓање · Провери','Përputhje e mundshme · Kontrollo'),'match');
 }catch{}
}
