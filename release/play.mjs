import {rewards} from '../service/rewards.mjs';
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
for(const name of ['brands','campaigns','discoveries']){
 const file=name+'.json',rows=JSON.parse(read(file));
 write(file,JSON.stringify(rewards(name,rows)));
}
for(const file of ['lottery.js','lottery.css','draws.json','tickets','backs'])rmSync(root+file,{recursive:true,force:true});
console.log(base?'Hosted content configured':'Snapshot build for offline testing only');

write('app.js',read('app.js').replaceAll("dobivka.discoveries","dobivka.play.discoveries.v1").replaceAll("dobivka.reviewed-feed","dobivka.play.feed.v1")
 .replace("remotePublic + 'discoveries.json'",base?"remotePublic + 'play/discoveries.json'":"'discoveries.json'")
 .replace("remotePublic+'campaigns.json'",base?"remotePublic+'play/campaigns.json'":"'campaigns.json'"));
if(base)assert(read('app.js').includes('play/discoveries.json')&&read('app.js').includes('play/campaigns.json'));

// No third-party artwork is cleared for store distribution yet.
for(const dir of ['banners','covers','thumbs'])rmSync(root+dir,{recursive:true,force:true});
for(const file of ['logos.json','thumbs.json'])write(file,'{}');
write('sw.js',read('sw.js').replace(/'banners\/[^']+',/g,''));
write('app.js',read('app.js').replace('const choice = choices.shift();','const choice = null;')
 .replace("remotePublic+'logos.json'","'logos.json'"));
assert(read('app.js').includes('const choice = null;'));
write('terms-sq.html',read('terms-sq.html').replace(/<h2>Loto.*?<\/p>/,''));
