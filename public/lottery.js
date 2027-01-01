import {t,tr} from './language.mjs';
const tickets = [
  [39, 'Доме сладок доме'], [37, 'Мега милионер'], [25, 'Титаниум'],
  [38, 'Урбан стил'], [9, 'Хороскоп'], [24, 'Дијамант'],
  [31, 'Макси Златна рипка'], [33, 'Фрути'], [30, 'Калинка'], [22, 'Златна треска']
];
const preview = document.querySelector('#preview');
const sections = document.querySelectorAll('#sections a');
const list = document.querySelector('#tickets');
let current = 0;
for (const [index, [id, name]] of tickets.entries()) {
  const button = document.createElement('button');
  const image = new Image();
  image.loading = 'lazy';
  image.alt = '';
  image.src = 'tickets/' + id + '.webp';
  const label = document.createElement('span');
  label.textContent = name;
  button.append(image, label);
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    current = index;
    preview.querySelector('#position').textContent = tr('ГРЕПКА  ','BILETA  ') + (index+1) + ' / ' + tickets.length;
    preview.querySelector('strong').textContent = name;
    const detail = preview.querySelector('img');
    const sides = preview.querySelectorAll('[data-side]');
    const zoom = preview.querySelector('#zoom');
    const magnify = preview.querySelector('#magnify');
    function setZoom(enabled) {
      zoom.setAttribute('aria-pressed', String(enabled));
      zoom.setAttribute('aria-label', t(enabled ? 'Намали' : 'Зголеми'));
      magnify.querySelector('span').textContent = zoom.getAttribute('aria-label');
      magnify.setAttribute('aria-pressed', String(enabled));
      zoom.parentElement.scrollTo(0, 0);
    }
    zoom.onclick = () => setZoom(zoom.getAttribute('aria-pressed') !== 'true');
    magnify.onclick = zoom.onclick;
    function selectSide(side) {
      for (const option of sides) option.setAttribute('aria-pressed', String(side === option));
      detail.src = side.dataset.side + '/' + id + '.webp';
      detail.alt = name + ' · ' + side.textContent;
      setZoom(false);
    }
    for (const side of sides) side.onclick = () => selectSide(side);
    selectSide(sides[0]);
    if (!preview.open) preview.showModal();
  };
  list.append(button);
}

function moveTicket(delta) {
  list.children[(current + delta + tickets.length) % tickets.length].click();
}
for (const arrow of preview.querySelectorAll('.step')) {
  arrow.onclick = () => moveTicket(Number(arrow.dataset.step));
}
preview.onkeydown = event => {
  if (preview.querySelector('#zoom').getAttribute('aria-pressed') === 'true') return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    moveTicket(event.key === 'ArrowLeft' ? -1 : 1);
  }
};
function selectSection() {
  const lottery = location.hash === '#loto';
  if (preview.open) preview.close();
  document.querySelector('#rewards').hidden = lottery;
  document.querySelector('#lottery').hidden = !lottery;
  document.title = 'Добивка · ' + t(lottery ? 'Лото' : 'Наградни игри');
  sections.forEach((link, index) => {
    const selected = index === Number(lottery);
    link.classList.toggle('active', selected);
    if (selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
sections[1].addEventListener('click', () => {
  if (location.hash !== '#loto') sections[0].hash = location.hash.startsWith('#game/')?'#active':location.hash || '#active';
});
window.addEventListener('hashchange', selectSection);
selectSection();

const historyList = document.querySelector('#history');
let results = [];
let days = 7;
function showDraws() {
  const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Skopje'}).format(new Date());
  const cutoff = Date.parse(today) - (days - 1) * 86400000;
  historyList.replaceChildren();
  for (const draw of results) {
    if (Date.parse(draw.date) < cutoff || draw.date > today) continue;
    const latest = !historyList.children.length;
    const card = document.createElement('section');
    card.className = 'round';
    const heading = document.createElement('h3');
    heading.textContent = draw.round + tr('. коло · ','. shorti · ') + draw.date.split('-').reverse().join('.');
    if (latest) {
      const badge = document.createElement('span');
      badge.textContent = t('Последно коло');
      heading.prepend(badge);
    }
    const pair = document.createElement('div');
    pair.className = 'draws';
    for (const [name, values] of [['Лото 7', draw.balls], ['Џокер', draw.joker]]) {
      const panel = document.createElement('article');
      const title = document.createElement('strong');
      title.textContent = t(name);
      const numbers = document.createElement('div');
      for (const value of values) {
        const ball = document.createElement('b');
        ball.textContent = value;
        numbers.append(ball);
      }
      panel.append(title, numbers);
      pair.append(panel);
    }
    card.append(heading,pair);
    historyList.append(card);
  }
  if (!historyList.children.length) historyList.textContent = t('Нема достапни резултати за овој период.');
}
const periods = document.querySelectorAll('[data-days]');
for (const option of periods) option.onclick = () => {
  days = Number(option.dataset.days);
  for (const other of periods) other.setAttribute('aria-pressed', String(option === other));
  showDraws();
};
async function loadDraws(url) {
  try {
    const response = await fetch(url, {cache:'no-cache'});
    if (!response.ok) return;
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length || rows[0].date < results[0]?.date) return;
    if (rows.every(row => Array.isArray(row.balls) && row.balls.length === 7 && /^\d{6}$/.test(row.joker))) {
      results = rows;
    }
  } catch { /* The bundled results remain available offline. */ }
  finally { showDraws(); }
}
const feed = 'https://raw.githubusercontent.com/bozidaratanasovski40-eng/nagradni-igri-mk/main/public/draws.json';
loadDraws('draws.json').then(() => loadDraws(feed));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && location.hash === '#loto') loadDraws(feed);
});
