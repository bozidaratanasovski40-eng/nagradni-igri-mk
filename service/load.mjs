import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
const dir=mkdtempSync(tmpdir()+'/dobivka-');
const api=spawn(process.execPath,['service/server.mjs'],{env:{ADMIN_TOKEN:randomUUID(),DB_FILE:dir+'/test.db',HOST:'127.0.0.1'},stdio:['ignore','pipe','inherit']});
const paths=['/campaigns.json','/discoveries.json','/play/campaigns.json','/play/brands.json','/healthz'];
try{
 await Promise.race([once(api.stdout,'data'),once(api,'exit').then(()=>{throw Error('Server failed')})]);
 console.log('# Local API benchmark\n\nDisposable SQLite, loopback HTTP, '+process.version+'. Equal mix of '+paths.join(', ')+'. Latency includes reading and parsing JSON. No TLS, proxy or production database.\n\nWorkers | Requests | Errors | Requests/s | p50 ms | p95 ms | p99 ms\n---|---|---|---|---|---|---');
 for(const workers of [10,50]){
  const start=performance.now(),times=[];
  let errors=0;
  await Promise.all(Array.from({length:workers},async(_,i)=>{
   for(let j=0;j<1000/workers;j++){
    const then=performance.now(),path=paths[(i+j)%paths.length];
    try{
     const res=await fetch('http://127.0.0.1:8090'+path,{signal:AbortSignal.timeout(10000)});
     const data=await res.json();
     if(!res.ok||!(path==='/healthz'?data.ready:Array.isArray(data)&&data.length))errors++;
    }catch{errors++}
    times.push(performance.now()-then);
   }
  }));
  times.sort((a,b)=>a-b);
  console.log([workers,times.length,errors,Math.round(1e6/(performance.now()-start)),...[499,949,989].map(k=>times[k].toFixed(1))].join(' | '));
  if(errors)process.exitCode=1;
 }
}finally{api.kill();if(api.exitCode===null&&!api.signalCode)await once(api,'exit');rmSync(dir,{recursive:true,force:true})}
