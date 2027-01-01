// Transform only the synced Android assets, never the website or iOS tree.
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import assert from 'node:assert/strict';
const root='android/app/src/main/assets/public/';
const read=f=>readFileSync(root+f,'utf8');
const write=(f,data)=>writeFileSync(root+f,data);
const base=process.env.FEED_URL || '';
if(base){
 const url=new URL(base);
 assert(url.protocol==='https:' && url.href===url.origin+'/' && !url.username&&!url.password,'Expected an HTTPS origin');
 write('runtime.mjs','export const remotePublic = '+JSON.stringify(url.href)+';\n');
}
const html=read('index.html')
 .replace(/<div class="nav nav-pills[^]*?<div id="rewards">/,'<div id="rewards">')
 .replace(/<section id="lottery"[^]*?<\/main>/,'</main>')
 .replace(/<script type="module" src="lottery.js"><\/script>/,'')
 .replace('<link rel="stylesheet" href="lottery.css">','');
assert(!/loto|lottery|Лото/i.test(html)&&html.includes('id="ticket"')&&html.includes('id="rewards"'));
write('index.html',html);
write('terms.html',read('terms.html').replace(/<h2>Лото.*?<\/p>/,''));
write('sw.js',read('sw.js').replace(/,'lottery.css'[^]*?;\n/,');\n'));
const excluded=url=>/(^|\.)(loto|maxbet)\.mk$/.test(new URL(url).hostname);
for(const name of ['brands','campaigns','discoveries']){
 const file=name+'.json',rows=JSON.parse(read(file));
 write(file,JSON.stringify(rows.filter(r=>!(r.url||r.website)||!excluded(r.url||r.website))));
}
for(const file of ['lottery.js','lottery.css','draws.json','tickets','backs'])rmSync(root+file,{recursive:true,force:true});
console.log(base?'Hosted content configured':'Snapshot build for offline testing only');
