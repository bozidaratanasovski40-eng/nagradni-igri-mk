import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {rewards} from '../service/rewards.mjs';
const load=name=>JSON.parse(readFileSync('public/'+name+'.json'));
const assets=new Map(),links=new Set();
const link=(path,url)=>{if(path)assets.set(path,[...assets.get(path)||[],url])};
const rows=[];
for(const feed of ['campaigns','discoveries']){
 for(const g of load(feed)){
  const flags=[];
  if(!/^https:\/\//.test(g.url))flags.push('check protocol');
  if(links.has(g.url))flags.push('duplicate URL');
  links.add(g.url);
  if(g.kind!=='result'&&!g.end)flags.push('no end');
  for(const d of [g.start,g.end].filter(Boolean))
    if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)flags.push('invalid date');
  if(g.start>g.end)flags.push('reversed');
  if(g.reviewReason)flags.push('review');
  link(g.banner,g.bannerSource||g.url);
  rows.push([feed,g.title,g.url,g.start,g.end,g.kind,flags.join(', '),rewards(feed,[g]).length?'eligible':'hold']);
 }
}
for(const [domain,path] of Object.entries(load('logos')))link(path,domain);
const media=[];
for(const dir of ['banners','covers','thumbs','tickets','backs']){
 for(const file of readdirSync('public/'+dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())){
  const path=file.parentPath.slice(7)+'/'+file.name;
  const source=assets.get(path.replace(/^thumbs\//,''))?.join(' ')||(/^(tickets|backs)/.test(dir)?'loto.mk':'unmapped');
  media.push([path,createHash('sha256').update(readFileSync('public/'+path)).digest('hex'),source,'hold - permission undocumented']);
 }
}
function save(name,header,items){
 writeFileSync('release/'+name+'.tsv',[header,...items].map(r=>r.map(v=>String(v??'').replace(/[\t\r\n]/g,' ').replace(/^[=+@-]/,"'$&")).join('\t')).join('\n')+'\n');
 console.log(name,items.length);
}
save('content',['feed','title','source','start','end','kind','flags','Android filter'],rows);
save('media',['file','sha256','source hint','status'],media.sort());
