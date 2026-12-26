const $ = selector => document.querySelector(selector);
const localDay = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Skopje',year:'numeric',month:'2-digit',day:'2-digit'});
const dateLabel = day => day.split('-').reverse().join('.');
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem('dobivka.saved') || '[]')); } catch {}
let tab = 'active';
let games = [];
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
  const filtered = games.filter(game => {
    const matchesTab = tab === 'saved' ? saved.has(game.id) : tab === 'archive' ? game.end < today : game.start <= today && today <= game.end;
    return matchesTab && [game.title,game.brand,game.prize].join(' ').toLocaleLowerCase('mk').includes(query);
  }).sort((a,b) => tab === 'archive' ? b.end.localeCompare(a.end) : a.end.localeCompare(b.end));
  $('#cards').replaceChildren();
  $('#status').textContent = filtered.length ? 'Прикажани игри · ' + filtered.length : query ? 'Нема резултати за пребарувањето.' : tab === 'saved' ? 'Зачувајте игра за да ја најдете тука.' : 'Нема потврдени игри во оваа категорија.';
  for (const game of filtered) {
    const card = $('#ticket').content.cloneNode(true);
    for (const [selector,value] of Object.entries({'.brand':game.brand,'h2':game.title,'.prize':game.prize,'.entry':game.entry,'.date':'Краен рок · '+dateLabel(game.end),'.checked':'Проверено · '+dateLabel(game.checked)})) card.querySelector(selector).textContent = value;
    const link = card.querySelector('a');
    link.href = game.url;
    link.textContent = game.linkLabel + ' ↗';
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
  $('#search').oninput = render;
  for (const button of document.querySelectorAll('nav button')) button.onclick = () => {
    tab = button.dataset.tab;
    document.querySelectorAll('nav button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    render();
  };
  render();
  void refreshFeed();
  window.addEventListener('pageshow',render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); void refreshFeed(); } });
} catch { $('#status').textContent = 'Вчитувањето не успеа. Освежете ја страницата.'; }
if (!native && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);
