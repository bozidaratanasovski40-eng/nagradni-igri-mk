import {tr} from './language.mjs';

// Segment a single selected line of dark digits. Normalize each glyph to compare
// it with local font samples, without downloading a model or sending the photo.
function glyphs(canvas){
 const {width:w,height:h}=canvas;
 const data=canvas.getContext('2d').getImageData(0,0,w,h).data;
 const gray=new Uint8Array(w*h),hist=new Uint32Array(256);
 let sum=0;
 for(let i=0;i<gray.length;i++){
  const v=gray[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])/4;
  hist[v]++;sum+=v;
 }
 let n=0,subtotal=0,peak=0,cut=127;
 for(let i=0;i<255;i++){
  n+=hist[i];subtotal+=hist[i]*i;
  if(!n||n===gray.length)continue;
  const variance=n*(gray.length-n)*(subtotal/n-(sum-subtotal)/(gray.length-n))**2;
  if(variance>peak){peak=variance;cut=i}
 }
 const spans=[];
 let start=-1;
 for(let x=0;x<=w;x++){
  let pixels=0;
  if(x<w)for(let y=0;y<h;y++)if(gray[y*w+x]<=cut)pixels++;
  if(pixels&&start<0)start=x;
  if(!pixels&&start>=0){spans.push([start,x]);start=-1}
 }
 return spans.map(([left,right])=>{
  let top=h,bottom=0;
  for(let x=left;x<right;x++)for(let y=0;y<h;y++)if(gray[y*w+x]<=cut){top=Math.min(top,y);bottom=Math.max(bottom,y+1)}
  const height=bottom-top,width=right-left;
  const bits=[];
  for(let y=0;y<24;y++)for(let x=0;x<16;x++){
   const px=left+Math.floor((x+.5)*width/16),py=top+Math.floor((y+.5)*height/24);
   bits.push(gray[py*w+px]<=cut);
  }
  return {height,ratio:width/height,bits};
 });
}
let templates;
function samples(){
 const out=[];
 const c=document.createElement('canvas');c.width=80;c.height=90;
 const ctx=c.getContext('2d');
 for(const font of ['monospace','sans-serif','serif','Arial','Courier New'])for(const weight of [400,700]){
  ctx.font=weight+' 68px '+font;
  for(const digit of '0123456789'){
   ctx.fillStyle='white';ctx.fillRect(0,0,80,90);ctx.fillStyle='black';ctx.fillText(digit,6,72);
   const chars=glyphs(c);
   if(chars.length===1)out.push({...chars[0],digit});
  }
 }
 return out;
}
export function digits(canvas){
 templates??=samples();
 const chars=glyphs(canvas);
 const max=Math.max(...chars.map(x=>x.height));
 if(max<9||chars.length>35)return '';
 let result='';
 for(const c of chars){
  if(c.height<max*.35){result+='.';continue}
  if(c.height<max*.62||c.ratio>1.15)return '';
  let best=.26,digit='';
  for(const t of templates){
   const error=c.bits.reduce((n,b,i)=>n+Number(b!==t.bits[i]),0)/c.bits.length+.14*Math.abs(c.ratio-t.ratio);
   if(error<best){best=error;digit=t.digit}
  }
  if(!digit)return '';
  result+=digit;
 }
 return result;
}
export function scanner(parent,canvas,fields){
 const box=document.createElement('details');parent.append(box);box.className='scan';
 function el(tag,text=''){const node=document.createElement(tag);node.textContent=text;box.append(node);return node}
 el('summary',tr('Скенирај број од сликата','Skano numrin nga fotoja'));
 el('p',tr('Повлечете рамка околу еден ред цифри. Проверете го предлогот.','Vizato një kornizë rreth një rreshti shifrash. Kontrollo sugjerimin.'));
 const select=el('select');select.ariaLabel=tr('Поле','Fusha');
 for(const label of [tr('Број на сметка','Numri i faturës'),tr('Износ','Shuma'),tr('Датум ДД.ММ.ГГГГ','Data DD.MM.VVVV')])select.add(new Option(label));
 const view=el('canvas');view.width=canvas.width;view.height=canvas.height;
 const ctx=view.getContext('2d');
 const result=el('input');result.placeholder=tr('Предлог','Sugjerimi');result.ariaLabel=result.placeholder;
 const hint=el('small');hint.role='status';
 const use=el('button',tr('Примени','Përdor'));use.type='button';
 let start;
 function pos(e){
  const b=view.getBoundingClientRect();
  return [Math.round((e.clientX-b.left)*view.width/b.width),Math.round((e.clientY-b.top)*view.height/b.height)];
 }
 function paint(){ctx.drawImage(canvas,0,0)}
 paint();
 view.onpointerdown=e=>{start=pos(e);view.setPointerCapture(e.pointerId);paint();result.value='';hint.textContent=''};
 view.onpointercancel=()=>{start=null;paint()};
 view.onpointermove=e=>{
  if(!start)return;
  const [x,y]=pos(e);paint();ctx.strokeStyle='#007aff';ctx.lineWidth=3*view.width/view.clientWidth;
  ctx.strokeRect(...start,x-start[0],y-start[1]);
 };
 view.onpointerup=e=>{
  if(!start)return;
  const [x,y]=pos(e),[a,b]=start;start=null;
  const crop=document.createElement('canvas');
  crop.width=Math.min(view.width,Math.abs(x-a));crop.height=Math.min(view.height,Math.abs(y-b));
  if(crop.width<4||crop.height<4)return;
  crop.getContext('2d').drawImage(canvas,-Math.min(a,x),-Math.min(b,y));
  const raw=digits(crop);
  result.value=raw;
  hint.textContent=raw?tr('Проверете ги цифрите.','Kontrollo shifrat.'):tr('Обидете се повторно или внесете рачно.','Provo sërish ose shkruaj manualisht.');
 };
 use.onclick=()=>{
  const value=result.value.trim().replace(',','.');
  const i=select.selectedIndex;
  let parsed='';
  if(i===0&&/^\d+$/.test(value))parsed=value;
  if(i===1&&/^\d+(\.\d{1,2})?$/.test(value))parsed=value;
  if(i===2){
   const m=value.match(/^(\d{2})[./-]?(\d{2})[./-]?(20\d\d)$/);
   if(m)parsed=m[3]+'-'+m[2]+'-'+m[1];
  }
  if(!parsed){hint.textContent=tr('Проверете го форматот.','Kontrollo formatin.');return}
  fields[i].value=parsed;fields[i].focus();
  if(fields[i].value)box.open=false;
 };
}
