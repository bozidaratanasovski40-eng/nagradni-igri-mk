export const sq=(()=>{try{return localStorage.getItem('dobivka.locale')==='sq'}catch{return false}})();
export const tr=(mk,al)=>sq?al:mk;
const words=new Map(`Наградни игри|Lojëra shpërblyese
Лото|Loto
Види како да учествуваш|Si të marrësh pjesë
Сите|Të gjitha
Активни|Aktive
Завршени|Të përfunduara
Објави за добитници|Fituesit
Непотврден рок|Afat i pakonfirmuar
Претстојни|Së shpejti
Со објавен рок|Me afat të publikuar
Зачувани|Të ruajtura
Активна|Aktive
Завршена|E përfunduar
Објава за добитници|Shpallja e fituesve
Потврден краен рок|Afat i konfirmuar
Претстојна|Së shpejti
Завршува денес|Përfundon sot
Како се учествува?|Si të marr pjesë?
Детали и рок|Detajet dhe afati
Детали за објавата|Detajet
Официјална објава|Njoftimi zyrtar
Официјални правила|Rregullat zyrtare
Официјални правила (PDF)|Rregullat zyrtare (PDF)
Правила за учество|Rregullat e pjesëmarrjes
Отвори ја објавата|Hap njoftimin
Извор на рокот|Burimi i afatit
Сподели|Shpërndaj
Копирано|U kopjua
Пријави грешка|Raporto gabim
Зачувано|U ruajt
Зачувај|Ruaj
Додај во календар|Shto në kalendar
Ново|E re
Нема резултати за пребарувањето.|Nuk u gjetën rezultate.
Нема објави во оваа категорија.|Nuk ka njoftime në këtë kategori.
Поставки и информации|Cilësimet dhe informacioni
Поставки|Cilësimet
Поддршка ↗|Ndihmë ↗
Нови наградни игри|Lojëra të reja
Известувањата сè уште не се достапни на овој уред.|Njoftimet push ende nuk janë në dispozicion në këtë pajisje.
Политика за приватност ↗|Privatësia ↗
Услови за користење ↗|Kushtet e përdorimit ↗
Добивка · Северна Македонија|Добивка · Maqedonia e Veriut
Затвори|Mbyll
Извлекувања|Shortet
Државна лотарија · 18+|Lotaria shtetërore · 18+
7 дена|7 ditë
30 дена|30 ditë
Официјални резултати|Rezultatet zyrtare
Правила|Rregullat
Провери добивка|Kontrollo fitimin
Грепки|Bileta gërvishtëse
Инстант лозови од|Bileta nga
официјалниот каталог|katalogu zyrtar
Предна|Përpara
Задна|Prapa
Зголеми|Zmadho
Намали|Zvogëlo
Претходна грепка|Bileta e mëparshme
Следна грепка|Bileta tjetër
Страна на лозот|Ana e biletës
Последно коло|Shorti i fundit
Лото 7|Loto 7
Џокер|Xhoker
Нема достапни резултати за овој период.|Nuk ka rezultate për këtë periudhë.
Пребарај бренд или награда…|Kërko markë ose çmim…
Пребарај по бренд, награда или услов|Kërko markë, çmim ose kusht
Резултати|Rezultatet
Категории|Kategoritë
Приказ на игри|Lista e lojërave
Се вчитува…|Duke ngarkuar…
Се вчитуваат резултатите…|Duke ngarkuar rezultatet…`.split('\n').map(line=>line.split('|')));
export function t(s){
 if(!sq)return s;
 return words.get(s.trim())??s.replace(/^Уште (\d+) дена?$/,'Edhe $1 ditë')
   .replace('Прикажи ги сите резултати','Shiko të gjitha rezultatet')
   .replace('Од ','Nga ').replace('До ','Deri më ').replace(' ч.','')
   .replace('Последно најдена','Gjetur më').replace('Проверено ·','Kontrolluar ·')
   .replace('Рок според изворот','Afati sipas burimit');
}
export function translate(root){
 if(!sq)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
   const n=walker.currentNode;
   if(n.parentElement?.matches('script,style,h3.title,.prize,.entry,.brand'))continue;
   const text=n.data.trim();
   if(words.has(text))n.data=n.data.replace(text,words.get(text));
 }
 for(const attr of ['placeholder','aria-label'])for(const node of root.querySelectorAll('['+attr+']')){
   const value=node.getAttribute(attr);
   if(words.has(value))node.setAttribute(attr,words.get(value));
 }
}
document.documentElement.lang=sq?'sq':'mk';
translate(document.body);
const toggle=document.querySelector('#locale');
toggle.textContent=sq?'МК':'SQ';
toggle.onclick=()=>{localStorage.setItem('dobivka.locale',sq?'mk':'sq');location.reload()};
if(sq){
 document.title='Dobivka · Lojëra shpërblyese';
 for(const a of document.querySelectorAll('#options a[href]')){
  if(/^(privacy|support|terms)\.html$/.test(a.getAttribute('href')))a.href=a.href.replace('.html','-sq.html');
 }
}
