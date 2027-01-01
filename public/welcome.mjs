import {tr,sq} from './language.mjs';
const key='dobivka.guide.v1';
const modal=document.createElement('dialog');
modal.id='guide';
modal.setAttribute('aria-labelledby','guide-title');
modal.innerHTML=`<div><button class="lang">${sq?'МК':'SQ'}</button><button class="skip">${tr('Прескокни','Kalo')}</button></div>
<img src="icon-192.png" width="80" height="80" alt="">
<section aria-live="polite"><small></small><h2 id="guide-title"></h2><p></p></section>
<div><button class="back">${tr('Назад','Prapa')}</button><button class="next"></button></div>`;
document.body.append(modal);
const slides=[
 [tr('Добре дојде во Добивка','Mirë se erdhe në Dobivka'),tr('Пребарај по бренд или награда. Отвори игра за да ги видиш условите и рокот.','Kërko sipas markës ose çmimit. Hap një lojë për të parë kushtet dhe afatin.')],
 [tr('Зачувај за подоцна','Ruaj për më vonë'),tr('Притисни ја ознаката на картичката. Играта ќе ја најдеш во „Зачувани“ на овој уред.','Prek ikonën e faqeshënuesit në kartë. Lojën do ta gjesh te “Të ruajtura” në këtë pajisje.')],
 [tr('Следи ги учествата','Ndiq pjesëmarrjet'),tr('Пријави се кај организаторот. Потоа означи дека учествуваше и провери ги добитниците во „Завршени“.','Regjistrohu te organizatori. Pastaj shëno pjesëmarrjen dhe kontrollo fituesit te “Të përfunduara”.')]
];
const get=s=>modal.querySelector(s);
let step;
function show(i){
 step=i;
 get('small').textContent=(i+1)+' / '+slides.length;
 get('h2').textContent=slides[i][0];
 get('p').textContent=slides[i][1];
 get('.back').hidden=!i;
 get('.next').textContent=i===slides.length-1?tr('Започни','Fillo'):tr('Напред','Vazhdo');
 if(!modal.open)modal.showModal();
 get('.next').focus();
}
get('.lang').onclick=()=>{try{localStorage.removeItem(key);localStorage.setItem('dobivka.locale',sq?'mk':'sq');location.reload()}catch{}};
get('.next').onclick=()=>step===slides.length-1?modal.close():show(step+1);
get('.back').onclick=()=>show(step-1);
get('.skip').onclick=()=>modal.close();
modal.onclose=()=>{try{localStorage.setItem(key,'1')}catch{}};
const replay=document.querySelector('#replay');
replay.textContent=tr('Краток водич','Udhëzues i shkurtër');
replay.onclick=()=>{document.querySelector('#options').close();show(0)};
try{if(!location.hash&&!location.search&&!localStorage.getItem(key)&&!localStorage.getItem('dobivka.saved'))show(0)}catch{}
