const $ = selector => document.querySelector(selector);
const localDay = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Skopje',year:'numeric',month:'2-digit',day:'2-digit'});
const dateLabel = day => day.split('-').reverse().join('.');
const letters = Object.fromEntries([...('абвгдѓежзијклљмнњопрстќуфхцчџш')].map((ch,index) =>
  [ch,'a b v g d gj e zh z i j k l lj m n nj o p r s t kj u f h c ch dz sh'.split(' ')[index]]));
function normalized(text) {
  return [...String(text).toLowerCase()].map(ch => letters[ch] ?? ch).join('')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
let brands = [];
function matches(text,query) {
  const value = normalized(text);
  const aliases = brands.filter(b => [b.name,...b.aliases].some(n =>
    (' '+value+' ').includes(' '+normalized(n)+' '))).flatMap(b=>[b.name,...b.aliases]);
  const searchable = value + ' ' + normalized(aliases.join(' '));
  return normalized(query).split(' ').every(word => searchable.includes(word));
}
function state(game,today) {
  if (game.end < today) return ['Истечена','ended'];
  if (game.start > today) return ['Претстојна',''];
  const left = Math.round((Date.parse(game.end)-Date.parse(today))/86400000);
  if (left === 0) return ['Завршува денес','soon'];
  if (left <= 7) return ['Уште '+left+(left===1?' ден':' дена'),'soon'];
  return ['Активна',''];
}
function drawFeature(today) {
  const game = games.find(g=>g.id==='dinev-4u-2026' && g.start<=today && today<=g.end) ||
    games.find(g=>g.banner && g.start<=today && today<=g.end);
  const area = $('#feature');
  area.hidden = !game || tab !== 'active' || Boolean($('#search').value.trim());
  if (area.hidden) return;
  $('#feature-brand').textContent = game.brand+' · До '+dateLabel(game.end);
  $('#feature-title').textContent = game.title;
  $('#feature-prize').textContent = game.prize;
  $('#feature-img').src = game.banner;
  $('#feature-open').onclick = () => {
    const card = document.getElementById('game-'+game.id);
    if (card) { card.querySelector('details').open=true; card.scrollIntoView({block:'center'}); card.querySelector('summary').focus({preventScroll:true}); }
  };
}
async function initBrands() {
  const response = await fetch('brands.json');
  if (!response.ok) return;
  brands = await response.json();
  const select = $('#brand-select');
  for (const brand of brands) select.add(new Option(brand.name,brand.name));
  function links() {
    const brand = brands[select.selectedIndex];
    const area = $('#search-links'); area.replaceChildren();
    for (const [name,scope] of [['Google',''],['Facebook','site:facebook.com '],['Instagram','site:instagram.com '],['Веб-страница',null]]) {
      const a=document.createElement('a');
      a.href=scope===null?brand.website:'https://www.google.com/search?q='+encodeURIComponent(scope+'("'+brand.name+'" OR "'+brand.aliases[0]+'") ("наградна игра" OR giveaway) Македонија');
      a.textContent=name; a.target='_blank'; a.rel='noopener noreferrer'; area.append(a);
    }
  }
  select.onchange=links; links(); render();
}
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem('dobivka.saved') || '[]')); } catch {}
let tab = location.hash === '#discoveries' ? 'discoveries' : 'active';
let games = [];
let discoveries = [];
let discoveriesLoaded = false;
function showDiscoveries(query) {
  const today=localDay.format(new Date());
  const links = discoveries.filter(item => matches(item.title+' '+item.source,query));
  $('#cards').replaceChildren();
  $('#status').textContent = discoveriesLoaded ? 'Пронајдени објави · ' + links.length + ' · Проверете го рокот на изворот.' : 'Објавите сè уште не се достапни.';
  for (const item of links) {
    const card = document.createElement('article');
    const body = document.createElement('div');
    body.className = 'body';
    const source = document.createElement('small');
    source.textContent = item.source;
    const heading = document.createElement('h2');
    const link = document.createElement('a');
    link.textContent = item.title.replace(/^(Активна|Завршена|Наскоро завршува) Северна Македонија Наградна игра /i,'').replace(/Уште \d+ дена?$/i,'').trim();
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    heading.append(link);
    const badge=document.createElement('span'); badge.className='lead-type';
    const game=games.find(g => g.url===item.url || g.alsoListedAt===item.url);
    badge.textContent=game ? state(game,today)[0] : item.kind==='result'?'Објава за добитници':'Непотврден рок';
    if (game?.banner && /^banners\/[a-z0-9-]+\.webp$/.test(game.banner)) {
      const cover=document.createElement('div'); cover.className='cover';
      const img=document.createElement('img'); img.loading='lazy'; img.alt=''; img.src=game.banner; cover.append(img);card.append(cover);
      link.textContent=game.title;
    }
    const info=document.createElement('p'); info.className='date';
    info.textContent=[game ? 'Рок · '+dateLabel(game.end) : '',item.channel, item.lastSeen ? 'Последно најдена · '+dateLabel(item.lastSeen) : '',
      item.check==='page mentions promotion'?'Страницата споменува наградна игра':''].filter(Boolean).join(' · ');
    card.className='lead'; body.append(badge, source, heading, info);
    card.append(body);
    $('#cards').append(card);
  }
}
async function loadDiscoveries(url) {
  const response = await fetch(url, {cache:'no-cache', signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error();
  const items = await response.json();
  if (!Array.isArray(items) || !items.every(i => typeof i?.title === 'string' && typeof i.source === 'string' && /^https:\/\//.test(i.url))) throw Error();
  discoveries = items;
  discoveriesLoaded = true;
  if (tab === 'discoveries') render();
}
const remotePublic = 'https://raw.githubusercontent.com/bozidaratanasovski40-eng/nagradni-igri-mk/main/public/';
async function refreshDiscoveries() {
  try {
    await loadDiscoveries(remotePublic + 'discoveries.json');
    localStorage.setItem('dobivka.discoveries', JSON.stringify(discoveries));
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
  if (!native || refreshing || Date.now() - refreshedAt < 300000) return;
  refreshing = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const url = 'https://raw.githubusercontent.com/bozidaratanasovski40-eng/nagradni-igri-mk/main/public/campaigns.json';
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
function render() {
  const today = localDay.format(new Date());
  const query = $('#search').value.trim().toLocaleLowerCase('mk');
  drawFeature(today);
  if (tab === 'discoveries') return showDiscoveries(query);
  const filtered = games.filter(game => {
    const matchesTab = tab === 'saved' ? saved.has(game.id) : tab === 'archive' ? game.end < today : game.start <= today && today <= game.end;
    return matchesTab && matches([game.title,game.brand,game.prize,game.entry].join(' '),query);
  }).sort((a,b) => tab === 'archive' ? b.end.localeCompare(a.end) : a.end.localeCompare(b.end));
  $('#cards').replaceChildren();
  $('#status').textContent = filtered.length ? 'Прикажани игри · ' + filtered.length : query ? 'Нема резултати за пребарувањето.' : tab === 'saved' ? 'Зачувајте игра за да ја најдете тука.' : 'Нема потврдени игри во оваа категорија.';
  for (const game of filtered) {
    const card = $('#ticket').content.cloneNode(true);
    for (const [selector,value] of Object.entries({'.brand':game.brand,'h3':game.title,'.prize':game.prize,'.entry':game.entry,'.date':'Од '+dateLabel(game.start)+' до '+dateLabel(game.end),'.checked':'Проверено · '+dateLabel(game.checked)})) card.querySelector(selector).textContent = value;
    card.querySelector('article').id='game-'+game.id;
    const img=card.querySelector('img');
    const fallback=()=>{img.hidden=true;card.querySelector('.fallback').hidden=false;};
    if (game.banner && /^banners\/[a-z0-9-]+\.webp$/.test(game.banner)) {
      img.onerror=fallback; img.src=game.banner; img.alt='Банер · '+game.title;
    } else fallback();
    const [label,cls]=state(game,today);
    const badge=card.querySelector('.badge');badge.textContent=label;if(cls)badge.classList.add(cls);
    const link = card.querySelector('a');
    link.href = game.url;
    link.textContent = game.linkLabel + ' ↗';
    if (game.alsoListedAt && /^https:\/\/nagradnaigra\.net\/promocija\//.test(game.alsoListedAt)) {
      const secondary=document.createElement('a');secondary.href=game.alsoListedAt;secondary.textContent='Поврзана објава ↗';
      secondary.target='_blank';secondary.rel='noopener noreferrer';secondary.className='secondary';link.after(secondary);
    }
    const button = card.querySelector('button');
    function syncButton() {
      button.textContent = saved.has(game.id) ? '✓ Зачувана' : '＋ Зачувај';
      button.setAttribute('aria-pressed', String(saved.has(game.id)));
    }
    syncButton();
    button.onclick = () => {
      if (saved.has(game.id)) saved.delete(game.id); else saved.add(game.id);
      try { localStorage.setItem('dobivka.saved',JSON.stringify([...saved])); } catch {}
      if (tab === 'saved') render(); else syncButton();
    };
    $('#cards').append(card);
  }
}
try {
  const response = await fetch('campaigns.json');
  if (!response.ok) throw Error();
  games = await response.json();
  if (native) {
    try {
      const cached = JSON.parse(localStorage.getItem(feedKey));
      if (validFeed(cached)) games = cached;
    } catch {}
  }
  document.querySelectorAll('nav button').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.tab === tab)));
  void initBrands().catch(()=>{ $('#sources').hidden=true; });
  $('#search').oninput = render;
  for (const button of document.querySelectorAll('nav button')) button.onclick = () => {
    tab = button.dataset.tab;
    document.querySelectorAll('nav button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    render();
  };
  render();
  try { await loadDiscoveries('discoveries.json'); } catch {}
  try {
    const cached = JSON.parse(localStorage.getItem('dobivka.discoveries'));
    if (Array.isArray(cached) && cached.length > discoveries.length && cached.every(i => typeof i?.title === 'string' && typeof i.source === 'string' && /^https:\/\//.test(i.url))) {
      discoveries = cached;
      discoveriesLoaded = true;
      render();
    }
  } catch {}
  void refreshDiscoveries();
  void refreshFeed();
  window.addEventListener('pageshow',render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); void refreshFeed(); } });
} catch { $('#status').textContent = 'Вчитувањето не успеа. Освежете ја страницата.'; }
if (!native && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);
