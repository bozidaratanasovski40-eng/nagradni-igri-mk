const $ = selector => document.querySelector(selector);
const localDay = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Skopje',year:'numeric',month:'2-digit',day:'2-digit'});
const dateLabel = day => day.split('-').reverse().join('.');
let saved = new Set();
try { saved = new Set(JSON.parse(localStorage.getItem('dobivka.saved') || '[]')); } catch {}
let tab = 'active';
let games = [];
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
  $('#search').oninput = render;
  for (const button of document.querySelectorAll('nav button')) button.onclick = () => {
    tab = button.dataset.tab;
    document.querySelectorAll('nav button').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
    render();
  };
  render();
  window.addEventListener('pageshow',render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
} catch { $('#status').textContent = 'Вчитувањето не успеа. Освежете ја страницата.'; }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(console.warn);
