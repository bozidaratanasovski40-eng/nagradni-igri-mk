const tickets = [
  [39, 'Доме сладок доме'], [37, 'Мега милионер'], [25, 'Титаниум'],
  [38, 'Урбан стил'], [9, 'Хороскоп'], [24, 'Дијамант'],
  [31, 'Златна рипка'], [33, 'Фрути'], [30, 'Калинка'], [22, 'Златна треска']
];
const preview = document.querySelector('#preview');
const sections = document.querySelectorAll('#sections a');
const list = document.querySelector('#tickets');
for (const [id, name] of tickets) {
  const button = document.createElement('button');
  const image = new Image();
  image.loading = 'lazy';
  image.alt = '';
  image.src = 'tickets/' + id + '.webp';
  button.append(image, name);
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    preview.querySelector('strong').textContent = name;
    const detail = preview.querySelector('img');
    detail.src = image.src;
    detail.alt = 'Инстант лоз · ' + name;
    preview.showModal();
  };
  list.append(button);
}

function selectSection() {
  const lottery = location.hash === '#loto';
  if (preview.open) preview.close();
  document.querySelector('#rewards').hidden = lottery;
  document.querySelector('#lottery').hidden = !lottery;
  document.title = 'Добивка · ' + (lottery ? 'Лото' : 'Наградни игри');
  sections.forEach((link, index) => {
    const selected = index === Number(lottery);
    link.classList.toggle('active', selected);
    if (selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
sections[1].addEventListener('click', () => {
  if (location.hash !== '#loto') sections[0].hash = location.hash || '#active';
});
window.addEventListener('hashchange', selectSection);
selectSection();
