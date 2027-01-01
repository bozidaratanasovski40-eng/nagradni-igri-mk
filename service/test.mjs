import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const temp=mkdtempSync(tmpdir()+'/dobivka-');
const token=randomUUID();
let child;
async function start(){
 child=spawn(process.execPath,['service/server.mjs'],{env:{DB_FILE:temp+'/test.db',ADMIN_TOKEN:token},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('API exited')})]);
}
async function stop(){child.kill();await once(child,'exit')}
function request(path,data,admin=false){
 return fetch('http://127.0.0.1:8090/api/'+path,{method:data?'POST':'GET',
 headers:{'Content-Type':'application/json',Authorization:admin?'Bearer '+token:''},body:data?JSON.stringify(data):undefined});
}
const dashboard=async()=> (await request('admin',null,true)).json();
try{
 await start();
 assert.equal((await request('admin')).status,401);
 assert.equal((await request('admin/resolve',{id:'x'})).status,401);
 const [game]=await (await request('campaigns')).json();
 assert.equal((await request('report',{id:'invalid',reason:'dates'})).status,400);
 assert.equal((await request('report',{id:game.id,reason:'dates'})).status,200);
 assert.equal((await request('event',{name:'user text'})).status,400);
 for(let i=0;i<2;i++)assert.equal((await request('event',{name:'detail'})).status,200);
 const data=await dashboard();
 assert.equal(data.events[0].total,2);
 assert.equal(data.reports[0].resolved,0);
 await request('admin/resolve',{id:data.reports[0].id},true);
 await stop();await start();
 assert.equal((await dashboard()).reports[0].resolved,1);
 console.log('Access, validation, aggregation, resolution and restart passed');
 const editor=async(path,data,key='',cookie='')=>fetch('http://127.0.0.1:8090/api/editor/'+path,{
   method:data?'POST':'GET',headers:{'X-Editor':'phone','X-Editor-Key':key,Cookie:cookie},body:data?JSON.stringify(data):undefined});
 async function login(){
   const r=await editor('login',{},token);
   assert.equal(r.status,200);
   const header=r.headers.get('set-cookie');
   assert.match(header,/HttpOnly; Secure; SameSite=Strict/);
   return header.split(';')[0];
 }
 assert.equal((await editor('state')).status,401);
 assert.equal((await editor('publish',{})).status,401);
 assert.equal((await editor('login',{},'bad')).status,401);
 const adminPage=async cookie=>(await fetch('http://127.0.0.1:8090/admin.html',{headers:{cookie}})).text();
 assert(!(await adminPage('')).includes('id="rows"'));
 let session=await login();
 assert((await adminPage(session)).includes('id="rows"'));
 const state=async()=> (await editor('state',null,'',session)).json();
 const before=await state();
 const item={...game,id:randomUUID(),url:'https://example.mk/dobivka-test',title:'Мобилна проверка'};
 const patch={version:before.version,games:[item],decisions:before.pending.slice(0,3).map(({url},i)=>({url,action:['approved','finished','rejected'][i],target:item.id}))};
 const publish=data=>editor('publish',data,'',session);
 assert.equal((await publish({...patch,games:[{...item,end:'2026-02-30'}]})).status,400);
 assert.equal((await publish({...patch,games:[{...item,url:'javascript:void(0)'}]})).status,400);
 assert.deepEqual((await Promise.all([publish(patch),publish(patch)])).map(r=>r.status).sort(),[200,409]);
 const after=await state();
 assert.equal(after.pending.length,before.pending.length-patch.decisions.length);
 if(before.pending[1])assert(after.leads.some(g=>g.url===before.pending[1].url&&g.archived));
 assert.equal((await publish({version:after.version,games:[{...item,title:'Edited'}],decisions:[]})).status,200);
 await editor('logout',{},'',session);
 assert.equal((await editor('state',null,'',session)).status,401);
 await stop();await start();
 session=await login();
 assert.equal((await state()).pending.length,after.pending.length);
 assert.equal((await (await request('campaigns')).json()).find(g=>g.id===item.id).title,'Edited');
 const latest=await state();
 assert.equal(latest.history.length,2);
 const restored=await publish({version:latest.version,restore:latest.history[0].id});
 assert.equal(restored.status,200);
 assert.equal((await state()).games.find(g=>g.id===item.id).title,item.title);
 assert.equal((await publish({version:latest.version,restore:latest.history[0].id})).status,409);
 console.log('Admin authentication, moderation, edit, concurrent publish and persistence passed');
}finally{if(child?.exitCode===null&&!child.killed)await stop();rmSync(temp,{recursive:true,force:true})}

const {ownerAlerts,publications}=await import('./alerts.mjs');
const {DatabaseSync}=await import('node:sqlite');
const memory=new DatabaseSync(':memory:');
const messages=[];
const alerts=await ownerAlerts(async(sql,...params)=>memory.prepare(sql.replace(/\$\d+/g,'?')).all(...params),
 {sendNotification:async(_,body)=>messages.push(JSON.parse(body))},['fcm.googleapis.com']);
const sub={endpoint:'https://fcm.googleapis.com/send/test',keys:{auth:'a',p256dh:'b'}};
await alerts.register(sub,[{url:'a'}]);
for(const urls of [['a'],['a','b','c'],['c','b'],['b']])await alerts.refresh(urls.map(url=>({url})));
assert.deepEqual(messages,[{count:2}]);
await alerts.register({...sub,remove:true},[]);
await alerts.refresh([{url:'d'}]);
assert.equal(messages.length,1);
const old={games:[],leads:[]};
const updated={games:[{id:'active',start:'2026-11-01',end:'2027-02-01'},{id:'ended',end:'2025-01-01'}],
 leads:[{url:'result',kind:'result',title:'Results'}],pending:[{url:'private'}]};
const now=new Date('2027-01-01T10:00Z');
assert.deepEqual(publications(updated,old,now).map(x=>x.id),['active','result']);
assert.deepEqual(publications(updated,updated,now),[]);
console.log('Private alerts, opt-out and public notification selection passed');

const {rewards}=await import('./rewards.mjs');
const good={url:'https://example.mk/game',start:'2027-01-01',end:'2027-01-30',checked:'2027-01-01'};
assert.deepEqual(rewards('campaigns',[good,{...good,url:'https://www.loto.mk'},{...good,rulesUrl:'https://maxbet.mk/test'},{...good,title:'Лото 7'}]),[good]);
assert.deepEqual(rewards('discoveries',[{...good,kind:'result'}]),[]);
const {hints}=await import('./review.mjs');
const [repeat,other]=hints([{url:'https://example.mk/a?utm_source=mail'},{url:'https://example.mk/b'}],[{url:'https://example.mk/a',action:'rejected'}]);
assert(repeat.similarRejection&&!other.similarRejection);
