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
}finally{if(child?.exitCode===null&&!child.killed)await stop();rmSync(temp,{recursive:true,force:true})}
