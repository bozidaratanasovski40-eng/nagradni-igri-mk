import {metric,reportAction,config} from './connect.mjs';

const route=g=>'#game/'+encodeURIComponent(g.id);
const pageURL=g=>native?g.url:new URL(route(g),location.href).href;
let lastPage='';
const pageTitle=document.title;
const page=document.createElement('section');
page.className='full-page';
document.querySelector('#rewards').append(page);
let checks=[];
fetch('checks.json').then(r=>r.json()).then(rows=>{if(Array.isArray(rows)){checks=rows;render()}}).catch(()=>{});
import {t,tr,sq,translate} from './language.mjs';
import {recommend,prepare,participation,accepts,filtered as hasFilters,clearFilters} from './personal.mjs';
import {matches,category,rulesDocument,publisherCards} from './search.mjs';
const thumbs=new Map();
fetch('thumbs.json').then(r=>r.json()).then(data=>{for(const [path,width] of Object.entries(data))thumbs.set(path,width);render()}).catch(()=>{});
let brands=[];
const $ = selector => document.querySelector(selector);
const localDay = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Skopje',year:'numeric',month:'2-digit',day:'2-digit'});
const dateLabel = day => day.split('-').reverse().join('.');
function state(game,today) {
  if (game.end < today) return ['Истечена','ended'];
  if (game.start > today) return ['Претстојна','upcoming'];
  const left = Math.round((Date.parse(game.end)-Date.parse(today))/86400000);
  if (left === 0) return ['Завршува денес','today'];
  if (left <= 7) return ['Уште '+left+(left===1?' ден':' дена'),left<=3?'urgent':'soon'];
  return ['Активна','active'];
}
function drawFeature(today) {
  const active=games.filter(g=>g.banner&&category(g,today,skopjeClock())==='active');
  const game=recommend(active)||active.find(g=>g.id==='dinev-4u-2026')||active[0];
  const area = $('#feature');
  area.hidden = hasFilters() || !game || tab !== 'active' || Boolean($('#search').value.trim());
  if (area.hidden) return;
  const deadline=document.createElement('span');
  deadline.textContent=tr('До ','Deri më ')+dateLabel(game.end);
  $('#feature-brand').replaceChildren(game.brand,deadline);
  $('#feature-title').textContent = game.title;
  $('#feature-prize').textContent = game.prize;
  const hero=$('#feature-img');
  hero.onerror=()=>{hero.onerror=null;if(native&&remotePublic!=='./'&&/^banners\/[a-z0-9-]+\.webp$/.test(game.banner))hero.src=remotePublic+game.banner};
  hero.src = game.banner;
  $('#feature-open').onclick=()=>location.hash=route(game);
  area.onclick=e=>{if(!e.target.closest('button')&&!window.getSelection()?.toString())$('#feature-open').click()};
}
async function initBrands() {
  const response = await fetch('brands.json');
  if (!response.ok) return;
  brands = await response.json();
  render();
}
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem('dobivka.saved') || '[]')); } catch {}
const labels={active:'Активни',archive:'Завршени',saved:'Зачувани'};
const resultsOnly=$('#results-only input');
resultsOnly.checked=location.hash==='#winners';
resultsOnly.onchange=()=>{history.replaceState(null,'',resultsOnly.checked?'#winners':'#archive');render()};
function section(game,today,clock){
 const group=category(game,today,clock);
 return group==='winners'?'archive':group;
}
for(const key in labels)labels[key]=t(labels[key]);
function currentTab() {
  const hash=location.hash.slice(1);
  if(hash==='winners')return 'archive';
  return Object.hasOwn(labels,hash) ? hash : 'active';
}
let tab = currentTab();
let games = [];
let logos = {};
// Local variants for CSS backgrounds, externally hosted and light-on-dark logos.
const publisherLogos = {
  'www.jana-water.com': 'covers/jana.svg',
  'www.riocaffe.com.mk': 'covers/rio.png',
  'pivaraskopje.com.mk': 'covers/pivara.png'
};
let discoveries = [];
function key(url) {
  try {
    const parsed=new URL(url);
    for(const name of [...parsed.searchParams.keys()]) if(/^(utm_|fbclid$|gclid$)/i.test(name)) parsed.searchParams.delete(name);
    if(parsed.hostname==='stb.com.mk') parsed.pathname=parsed.pathname.replace('/naselenie/karticki/','/karticki/');
    if(parsed.hostname==='dinevsnacks.com') parsed.pathname=parsed.pathname.replace('/vkusi-ja-srekjata/registracija/','/vkusi-ja-srekjata/pravila/');
    return decodeURI(parsed.href).replace(/\/$/,''); } catch { return url; }
}
function discoveryTitle(item) {
  const title = (item.pageTitle || item.title).replace(/\s+/g,' ').trim()
    .replace(/^(Активна|Завршена|Наскоро завршува|Завршува денес) Северна Македонија Наградна игра /i,'')
    .replace(/(Уште \d+ дена?|Завршува денес)$/i,'').trim();
  return title.replace(/^(.{10,}) \1$/i, '$1') || item.source;
}

function discoveryText(game, group) {
  if (game.entry) return game.entry;
  if(sq)return group==='winners'?'Hap njoftimin për të parë fituesit dhe udhëzimet.':'Kontrollo afatin dhe kushtet në njoftimin e organizatorit.';
  if (group === 'winners') return 'Отворете ја објавата за да ја проверите листата на добитници и начинот на подигнување на наградата.';
  if (group === 'unknown') return 'Не најдовме јасен краен рок. Пред да учествувате, проверете ги датумите и условите во изворната објава.';
  if (group === 'archive') return 'Рокот за учество истече. Во изворната објава можете да ги проверите правилата и информациите за извлекувањето.';
  return 'Во изворната објава проверете кој може да учествува, што е потребно и како да се пријавите.';
}

function catalogue() {
  const known=new Set();
  let migrated=false;
  for(const g of games){
    for(const url of [g.url,g.alsoListedAt,g.rulesPage,g.rulesUrl].filter(Boolean)){
      known.add(key(url));
      if(saved.delete(url)){saved.add(g.id);migrated=true;}
    }
  }
  if(migrated)try{localStorage.setItem('dobivka.saved',JSON.stringify([...saved]));}catch{}
  const today=localDay.format(new Date());
  const urls = new Set(discoveries.map(item => item.url));
  const archives=new Map();
  for(const row of discoveries){
    const g=row.archiveGame;
    if(g?.archived&&g.id===row.relatedTo&&/^https:\/\//.test(g.url)&&!games.some(x=>x.id===g.id)){
      archives.set(g.id,{...g,linkLabel:tr('Извор за играта','Burimi i lojës')});
    }
  }
  const targets=new Set([...games.map(g=>g.id),...archives.keys(),...urls]);
  const leads=publisherCards(discoveries).filter(item=>{
    if(item.reviewReason || (!item.archived && !item.end && item.kind!=='result'))return false;
    if(item.duplicateOf && targets.has(item.duplicateOf) && !saved.has(item.url))return false;
    if(item.documentType==='rules' && targets.has(item.relatedTo) && !saved.has(item.url))return false;
    if (/ја освои шампионската|освој бонус за препорака|доведи пријател и освој бонус/i.test(item.title)) return false;
    if (/^(Novosti Archive - jana|Известување за правила на пополнување на стари изданија)/i.test(item.pageTitle || item.title)) return false;
    if (item.source === 'vivaks.com.mk' && decodeURI(item.url).endsWith('/Новости_и_настани.aspx')) return false;
    if (item.source === 'news.google.com' && !/македонија|скопје|north macedonia|skopje|maqedoni|\.mk\b|наградна игра/i.test(item.title)) return false;
    const local = item.url.replace('pivaraskopje.com.mk/en/prize_game/', 'pivaraskopje.com.mk/prize_game/');
    if (item.url !== local && urls.has(local) && !saved.has(item.url)) return false;
    if(item.kind==='result') return true;
    if(known.has(key(item.url))) return false;
    if(rulesDocument(item) && item.end>=today) return false;
    return true;
  });
  return [...games,...archives.values(),...leads.map(item=>({
    ...item, id:item.url, brand:item.source,
    title:discoveryTitle(item),
    isLead:true, linkLabel:'Отвори ја објавата'
  }))];
}
function statusFor(item,group,today) {
  if(group==='winners') return ['Објава за добитници','winner'];
  if(group==='unknown') return ['Непотврден рок','unknown'];
  if(group==='archive') return ['Завршена','ended'];
  if(group==='dated') return ['Потврден краен рок','dated'];
  if(group==='upcoming') return ['Претстојна','upcoming'];
  return state(item,today);
}
function setupSave(button,game,reminder) {
  function sync() {
    const selected=saved.has(game.id);
    button.querySelector('span').textContent=selected?'Зачувано':'Зачувај';
    button.setAttribute('aria-label',(selected?tr('Отстрани од зачувани: ','Hiq nga të ruajturat: '):tr('Зачувај: ','Ruaj: '))+game.title);
    reminder.hidden=!selected;
    button.title = button.getAttribute('aria-label');
    button.setAttribute('aria-pressed',String(selected));
  }
  sync();
  button.onclick=()=>{
    if(saved.has(game.id))saved.delete(game.id);else saved.add(game.id);
    try {localStorage.setItem('dobivka.saved',JSON.stringify([...saved]));} catch {
      if(saved.has(game.id))saved.delete(game.id);else saved.add(game.id);
      return notify(tr('Не може да се зачува. Проверете го просторот.','Ruajtja dështoi. Kontrollo hapësirën.'));
    }
    notify(saved.has(game.id)?tr('Зачувано','U ruajt'):tr('Отстрането','U hoq'));
    render();
  };
}
function skopjeClock() {
  return new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Skopje',hour:'2-digit',minute:'2-digit'}).format(new Date());
}
function updateTabs(items,today,clock) {
  for(const button of document.querySelectorAll('nav button')) {
    const name=button.dataset.tab;
    const count=items.filter(item=>name==='saved'?saved.has(item.id):section(item,today,clock)===name).length;
    button.textContent=labels[name];
    const total=document.createElement('span');
    total.textContent=count;
    button.append(total);
    button.setAttribute('aria-pressed',String(tab===name));
  }
  const current=document.querySelector('nav button[aria-pressed=true]');
  if(current && current.parentElement.dataset.selected!==tab){
    const bar=current.parentElement;
    bar.dataset.selected=tab;
    bar.scrollLeft+=current.getBoundingClientRect().left-bar.getBoundingClientRect().left-(bar.clientWidth-current.offsetWidth)/2;
  }
}
async function loadDiscoveries(url) {
  const response = await fetch(url, {cache:'no-cache', signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error();
  const items = await response.json();
  if (!Array.isArray(items) || !items.every(i => typeof i?.title === 'string' && typeof i.source === 'string' && /^https:\/\//.test(i.url))) throw Error();
  discoveries = items;

  render();
}
import {remotePublic} from './runtime.mjs';
import {notify,expand,dock} from './ui.mjs';
async function refreshDiscoveries() {
  try {
    await loadDiscoveries(remotePublic + 'discoveries.json');
    try {
    localStorage.setItem('dobivka.discoveries', JSON.stringify(discoveries)); } catch {}
    return true;
  } catch { /* Keep the current list when offline. */ }
}

const native = window.Capacitor?.isNativePlatform?.() === true;
const feedKey = 'dobivka.reviewed-feed';
function validFeed(items) {
  const fields = ['id','title','brand','prize','start','end','entry','url','linkLabel','checked'];
  return Array.isArray(items) && items.every(item =>
    fields.every(field => typeof item?.[field] === 'string') && /^https:\/\//.test(item.url)
  );
}
let refreshing = false;
let refreshedAt = 0;
async function refreshFeed() {
  if (refreshing || Date.now() - refreshedAt < 300000) return;
  refreshing = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const url = remotePublic+'campaigns.json';
    const response = await fetch(url, {signal: controller.signal, cache:'no-store'});
    if (!response.ok) return;
    const items = await response.json();
    if (!validFeed(items)) return;
    refreshedAt = Date.now();
    if (JSON.stringify(games) === JSON.stringify(items)) return;
    games = items;
    try { localStorage.setItem(feedKey, JSON.stringify(items)); } catch {}
    render();
  } catch { /* Keep the last reviewed feed when offline. */ }
  finally { clearTimeout(timer); refreshing = false; }
}
function showCover(card, game) {
  const img = card.querySelector('.cover img');
  const fallback = card.querySelector('.fallback');
  const choices = [];
  function add(path, logo) {
    if (!game.isLead && /^https:\/\//.test(path)) choices.push({src:path,logo});
    else if (/^covers\/[a-f0-9]{24}\.webp$/.test(path)) {
      choices.push({src:path, logo}, {src:remotePublic+path, logo});
    } else if (/^banners\/[a-z0-9-]+\.webp$/.test(path)) {
      choices.push({src:path, logo},{src:remotePublic+path,logo});
    }
  }
  const alternate = game.url.replace('/en/prize_game/', '/prize_game/');
  const translation = game.banner ? null : discoveries.find(item =>
    item.banner && item.url.replace('/en/prize_game/', '/prize_game/') === alternate);
  if (!game.artworkWarning && !/\/MenuImages\/|\/oblaci[^/]*\.png/i.test(game.bannerSource || '')) {
    add(game.banner || translation?.banner, false);
  }
  let host = new URL(game.url).hostname;
  if (!logos[host] && game.foundVia?.length === 1 && /^https:\/\//.test(game.foundVia[0])) {
    const publisher = brands.find(brand => brand.website === game.foundVia[0]);
    if (publisher) host = new URL(publisher.website).hostname;
  }
  if (publisherLogos[host]) choices.push({src:publisherLogos[host], logo:true});
  add(logos[host], true);
  img.referrerPolicy = 'no-referrer';
  function next() {
    const choice = choices.shift();
    if (!choice) {
      img.hidden = true;
      fallback.hidden = false;
      return;
    }
    img.classList.toggle('company-logo', choice.logo);
    img.alt = choice.logo ? tr('Лого · ','Logo · ')+game.brand : tr('Банер · ','Banderolë · ')+game.title;
    img.decoding='async';
    img.removeAttribute('srcset');
    if(!choice.logo&&/^(covers|banners)\/[a-z0-9-]+\.webp$/.test(choice.src)&&thumbs.has(choice.src)){
      img.sizes=location.hash.startsWith('#game/')?'680px':'(max-width:640px) 96vw, 360px';
      img.srcset='thumbs/'+choice.src+' 400w, '+choice.src+' '+thumbs.get(choice.src)+'w';
    }
    img.src = choice.src;
  }
  img.onerror = next;
  next();
}

function render() {
  document.querySelectorAll('.dock button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.dest===tab&&!location.hash.startsWith('#game/'))));
  const today = localDay.format(new Date());
  const query = $('#search').value.trim().toLocaleLowerCase('mk');

  const all=catalogue(),clock=skopjeClock();
  prepare(all,brands,saved,render,game=>{
    clearFilters();
    $('#search').value='';
    tab=section(game,localDay.format(new Date()),skopjeClock());
    if(!labels[tab]){location.hash=route(game);return}
    resultsOnly.checked=false;
    history.replaceState(null,'','#'+tab);
    render();
    const target=document.getElementById('game-'+game.id);
    if(target){target.querySelector('details').open=true;target.scrollIntoView({block:'center'});}
  });
  drawFeature(today);
  const results=all.filter(game=>accepts(game)&&matches([game.title,game.brand,game.prize,game.entry,game.dateExcerpt,
    game.isLead && new URL(game.url).hostname.split('.')[0]].filter(Boolean).join(' '),query,brands));
  updateTabs(results,today,clock);
  const detail=location.hash.startsWith('#game/');
  const selected=detail?all.find(g=>route(g)===location.hash):null;
  for(const el of document.querySelectorAll('#personal,.directory'))el.hidden=detail;
  if(detail)$('#feature').hidden=true;
  page.replaceChildren();page.hidden=!detail;
  if(location.hash!=='#loto')document.title=selected?selected.title+' · Добивка':pageTitle;
  if(detail){
    const back=document.createElement('a');
    back.href='#active';back.textContent=tr('← Сите игри','← Të gjitha lojërat');
    back.onclick=e=>{if(history.state?.fromList){e.preventDefault();history.back()}};
    page.append(back);
    if(!selected)page.append(tr('Објавата не е достапна.','Njoftimi nuk është i disponueshëm.'));
    if(selected&&lastPage!==selected.id){metric('detail');window.scrollTo(0,0)}
  }
  lastPage=selected?.id||'';
  $('#results-only').hidden=detail||tab!=='archive';
  $('#results-only span').textContent=tr('Објави за добитници','Njoftime për fituesit')+' · '+results.filter(g=>g.kind==='result').length;
  const filtered=detail?(selected?[selected]:[]):results.filter(game=>tab==='saved'?saved.has(game.id):section(game,today,clock)===tab&&(tab!=='archive'||!resultsOnly.checked||game.kind==='result'))
    .sort((a,b)=>tab==='archive'?(b.end||b.firstSeen||'').localeCompare(a.end||a.firstSeen||''):(a.end||'9999').localeCompare(b.end||'9999'));
  $('#cards').replaceChildren();
  $('#status').classList.remove('loading');
  $('#status').textContent=filtered.length ? labels[tab]+' · '+filtered.length : query ? 'Нема резултати за пребарувањето.' : 'Нема објави во оваа категорија.';
  $('#status').textContent=t($('#status').textContent);
  if(!filtered.length&&!detail){
    const reset=document.createElement('button');
    if(!query&&!hasFilters()&&tab==='saved'){
      $('#status').textContent=tr('Допрете ја ознаката на играта за да ја зачувате тука.','Prek shenjën te loja për ta ruajtur këtu.');
    }
    reset.textContent=query||hasFilters()?tr('Исчисти филтри','Pastro filtrat'):tr('Сите игри','Të gjitha lojërat');
    reset.onclick=()=>{clearFilters();$('#search').value='';$('[data-tab=active]').click()};
    $('#status').append(document.createElement('br'),reset);
  }
  for(const game of filtered) {
    const card=$('#ticket').content.cloneNode(true);
    const group=category(game,today,clock);
    const article=card.querySelector('article');
    article.id='game-'+game.id;
    card.querySelector('.brand').textContent=game.brand;
    card.querySelector('h3').textContent=game.title;
    card.querySelector('.prize').textContent=game.prize || '';
    const dates=[game.start?'Од '+dateLabel(game.start):'',game.end?'До '+dateLabel(game.end)+(game.endTime?' · '+game.endTime+' ч.':''):''].filter(Boolean);
    card.querySelector('.date').textContent=dates.length?dates.join('  —  '):game.lastSeen?'Последно најдена · '+dateLabel(game.lastSeen):'';
    card.querySelector('.entry').textContent=discoveryText(game,group);
    card.querySelector('.checked').textContent=game.checked?'Проверено · '+dateLabel(game.checked):game.dateExcerpt?'Рок според изворот · '+game.dateExcerpt:'';
    if(game.isLead) {
      card.querySelector('summary span').textContent=game.dateExcerpt?'Детали и рок ':'Детали за објавата ';
      article.classList.add('source-card');
    }
    showCover(card,game);
    const [label,cls]=statusFor(game,group,today);
    const badge=card.querySelector('.badge');badge.textContent=t(label);if(cls)badge.classList.add(cls);
    const link = card.querySelector('a');
    link.href = game.url;
    link.textContent = game.linkLabel;
    if(game.rulesUrl && /^https:\/\//.test(game.rulesUrl)){
      const rules=link.cloneNode(false);
      rules.href=game.rulesUrl;
      rules.textContent='Официјални правила (PDF)';
      rules.className='secondary';
      link.after(rules);
    }else if(game.dateSource && /^https:\/\//.test(game.dateSource) && game.dateSource!==game.url) {
      const proof=link.cloneNode(false);proof.href=game.dateSource;proof.textContent='Извор на рокот';proof.className='secondary';link.after(proof);
    }
    const attachments=discoveries.filter(row=>!row.duplicateOf&&row.relatedTo===game.id && ['rules','winner'].includes(row.documentType))
      .sort((a,b)=>(a.drawNumber||0)-(b.drawNumber||0));
    const parent=group==='winners'&&all.find(x=>x.id===game.relatedTo);
    if(parent){
      const a=document.createElement('a');a.className='secondary campaign-link';a.href=route(parent);
      a.textContent=tr('Види ја играта · ','Shiko lojën · ')+parent.title;
      card.querySelector('.sources').append(a);
    }
    const linked=new Set([game.url,game.rulesUrl,game.rulesPage,game.dateSource]);
    for(const row of attachments){
      const url=row.documentType==='rules' && /\.pdf$/i.test(row.dateSource||'')?row.dateSource:row.url;
      if(linked.has(url)||!/^https:\/\//.test(url))continue;
      linked.add(url);
      const a=link.cloneNode(false);
      a.className='secondary';a.href=url;
      a.textContent=row.documentType==='winner'?(row.drawNumber?tr('Добитници · Коло ','Fituesit · Raundi ')+row.drawNumber:discoveryTitle(row)):'Правила за учество';
      card.querySelector('.sources').append(a);
    }
    const reminder=actions(article,game,today,group);
    participation(article,game,group);
    setupSave(card.querySelector('.save'),game,reminder);
    if(sq){
      for(const sel of ['.date','.checked']){const el=card.querySelector(sel);el.textContent=t(el.textContent)}
      translate(card);
    }
    const title=article.querySelector('h3');
    if(detail){
      expand(article,game.title);
      const h=document.createElement('h1');h.textContent=game.title;title.replaceWith(h);
      article.querySelector('details').open=true;
      const check=checks.find(x=>x.url===game.url);
      if(check&&['unavailable','conflict'].includes(check.state)){
        const warning=document.createElement('p');
        warning.textContent=tr('Изворот или рокот треба повторно да се провери.','Burimi ose afati duhet kontrolluar sërish.');
        h.after(warning);
      }
      page.append(card);
    }else{
      const open=document.createElement('a');open.textContent=game.title;open.href=route(game);
      open.onclick=e=>{
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        e.preventDefault();history.pushState({fromList:true},'',open.href);render();
      };
      article.addEventListener('click',e=>{
        if(e.defaultPrevented||e.target.closest('a,button,summary,input,select,textarea,label,[role=button]')||window.getSelection()?.toString())return;
        if(e.ctrlKey||e.metaKey||e.shiftKey)window.open(open.href,'_blank','noopener');
        else open.click();
      });
      title.replaceChildren(open);
      $('#cards').append(card);
    }
  }
}
try {
  const response = await fetch('campaigns.json');
  if (!response.ok) throw Error();
  games = await response.json();
  try {
    logos = await (await fetch('logos.json')).json();
  } catch { /* Older offline installations may lack the logo list. */ }
  void config.then(c=>{if(!c)fetch(remotePublic+'logos.json', {cache:'no-cache'})
    .then(response => response.ok ? response.json() : null)
    .then(data => {
      if (data && typeof data === 'object') {
        logos = {...logos, ...data};
        render();
      }
    }).catch(()=>{});});
  if (native) {
    try {
      const cached = JSON.parse(localStorage.getItem(feedKey));
      if (validFeed(cached)) games = cached;
    } catch {}
  }
  document.querySelectorAll('nav button').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.tab === tab)));
  void initBrands().catch(()=>{ /* Search still works without aliases. */ });
  $('#search').oninput = () => {
    if(tab!=='saved'&&$('#search').value.trim()){
      const q=$('#search').value.trim();
      const hits=catalogue().filter(g=>accepts(g)&&matches([g.title,g.brand,g.prize,g.entry].join(' '),q,brands));
      if(!hits.some(g=>section(g,localDay.format(new Date()),skopjeClock())===tab)&&hits.length){
        const next=hits.map(g=>section(g,localDay.format(new Date()),skopjeClock())).find(v=>v in labels);
        if(next){tab=next;resultsOnly.checked=false;history.replaceState(null,'','#'+tab)}
      }
    }
    render();
  };
  for (const button of document.querySelectorAll('nav button')) button.onclick = () => {
    resultsOnly.checked=false;tab = button.dataset.tab;
    history.replaceState(null,'','#'+tab);
    document.querySelectorAll('nav button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    render();
  };
  render();
  try { await loadDiscoveries('discoveries.json'); } catch {}
  try {
    const cached = JSON.parse(localStorage.getItem('dobivka.discoveries'));
    if (Array.isArray(cached) && cached.length && cached.reduce((m,x)=>x.lastSeen>m?x.lastSeen:m,'') > discoveries.reduce((m,x)=>x.lastSeen>m?x.lastSeen:m,'') && cached.every(i => typeof i?.title === 'string' && typeof i.source === 'string' && /^https:\/\//.test(i.url))) {
      discoveries = cached;
    
      render();
    }
  } catch {}
  dock(id=>{
    clearFilters();$('#search').value='';location.hash=id;tab=id;render();scrollTo(0,0);
  },async()=>{
    refreshedAt=0;
    const [ok]=await Promise.all([refreshDiscoveries(),refreshFeed()]);
    notify(ok&&refreshedAt&&navigator.onLine?tr('Освежено','U rifreskua'):tr('Прикажани се последните достапни податоци','Të dhënat e fundit të disponueshme'));
  });
  void config.then(refreshDiscoveries);
  void config.then(refreshFeed);
  window.addEventListener('hashchange',()=>{resultsOnly.checked=location.hash==='#winners';tab=currentTab();render();});
  window.addEventListener('pageshow',render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); void refreshFeed(); void refreshDiscoveries(); } });
} catch { $('#status').classList.remove('loading');$('#status').textContent=tr('Не може да се вчитаат игрите.','Lojërat nuk u ngarkuan.');
  const retry=document.createElement('button');retry.textContent=tr('Обиди се повторно','Provo sërish');
  retry.onclick=()=>location.reload();$('#status').append(document.createElement('br'),retry); }
if (!native && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);

function actions(article,game,today,group){
  const age=(Date.parse(today)-Date.parse(game.firstSeen))/86400000;
  if(age>=0 && age<3 && !['archive','winners'].includes(group)){
    const badge=document.createElement('span');
    badge.className='fresh';
    badge.textContent='Ново';
    article.querySelector('.brand').prepend(badge);
  }
  const tools=document.createElement('div');
  tools.className='game-tools';
  article.querySelector('.body').append(tools);
  function control(tag,label,path){
    const node=document.createElement(tag);
    node.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true"><path d="'+path+'"/></svg>';
    node.append(label);
    tools.append(node);
    return node;
  }
  const share=control('button','Сподели','M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2');
  share.onclick=async()=>{
    metric("share");
    try{
      if(navigator.share)return await navigator.share({text:game.title,url:pageURL(game)});
    }catch(e){if(e.name==='AbortError')return}
    try{
      await navigator.clipboard.writeText(pageURL(game));
      share.lastChild.textContent=t('Копирано');
      setTimeout(()=>share.lastChild.textContent=t('Сподели'),2200);
    }catch{prompt('Копирај ја врската',pageURL(game))}
  };
  const report=control('a','Пријави грешка','M5 21V4h8l2 3h6v10h-8l-2-3H5');
  report.href='mailto:bozidar.atanasovski@hotmail.com?subject='+encodeURIComponent('Добивка · Исправка')+'&body='+encodeURIComponent(game.title+'\n'+game.url+'\n\nОпис на грешката:\n');
  reportAction(report,game);
  if(!game.end||group==='archive'||group==='winners')return {};
  const remind=control('a','Додај во календар','M3 5h18v16H3zM7 3v4m10-4v4M3 10h18');
  const next=new Date(Date.parse(game.end)+86400000).toISOString().slice(0,10);
  remind.href='https://calendar.google.com/calendar/render?'+new URLSearchParams({
    action:'TEMPLATE',text:'Краен рок · '+game.title,
    dates:(game.end+'/'+next).replaceAll('-',''),
    details:[game.endTime,game.url].filter(Boolean).join('\n')
  });
  remind.target='_blank';
  remind.rel='noreferrer';
  return remind;
}
