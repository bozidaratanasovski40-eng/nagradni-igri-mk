import {category} from '../public/search.mjs';
import {randomUUID} from 'node:crypto';

export function publications(next,old,now=new Date()){
  const timeZone='Europe/Skopje';
  const today=now.toLocaleDateString('en-CA',{timeZone});
  const clock=now.toLocaleTimeString('en-GB',{timeZone});
  const known=new Set(old.games.map(g=>g.id));
  const results=new Set(old.leads.filter(g=>g.kind==='result').map(g=>g.url));
  const active=next.games.filter(g=>!known.has(g.id)&&category(g,today,clock)==='active');
  const winners=next.leads.filter(g=>g.kind==='result'&&!results.has(g.url)).map(g=>{
    const parent=next.games.find(x=>x.id===g.relatedTo);
    return {id:g.url,brand:parent?.brand||g.source,kind:'result',title:'Добитници · '+(parent?.title||g.pageTitle||g.title)};
  });
  return [...active,...winners];
}

export async function nativeAlerts(batch,env){
  if(!batch.length||!env.ONESIGNAL_APP_ID||!env.ONESIGNAL_KEY)return;
  const response=await fetch('https://api.onesignal.com/notifications?c=push',{
    method:'POST',headers:{Authorization:'Key '+env.ONESIGNAL_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({app_id:env.ONESIGNAL_APP_ID,included_segments:['Subscribed Users'],
      target_channel:'push',headings:{en:'Добивка'},contents:{en:batch.length===1?batch[0].title:'Нови објави · '+batch.length},
      idempotency_key:randomUUID()}),signal:AbortSignal.timeout(12000)
  });
  if(!response.ok||!(await response.json()).id)throw Error('Native notification unavailable');
}

export async function ownerAlerts(query,push,hosts){
  await query('CREATE TABLE IF NOT EXISTS owner_alerts(endpoint TEXT PRIMARY KEY, body TEXT, seen TEXT)');
  const urls=queue=>queue.map(r=>r.url);
  async function register(data,queue){
    if(!push)return {enabled:false};
    const url=new URL(data.endpoint);
    if(url.protocol!=='https:'||!hosts.includes(url.host)||url.username||url.password)throw new TypeError();
    if(data.remove)await query('DELETE FROM owner_alerts WHERE endpoint=$1',url.href);
    else if(!data.check){
      if(!data.keys?.auth||!data.keys.p256dh)throw new TypeError();
      await query('INSERT INTO owner_alerts VALUES($1,$2,$3) ON CONFLICT(endpoint) DO UPDATE SET body=excluded.body,seen=excluded.seen',
        url.href,JSON.stringify({endpoint:url.href,keys:data.keys}),JSON.stringify(urls(queue)));
    }
    return {enabled:!!(await query('SELECT 1 FROM owner_alerts WHERE endpoint=$1',url.href)).length};
  }
  async function refresh(queue){
    if(!push)return;
    for(const {endpoint,body,seen} of await query('SELECT * FROM owner_alerts')){
      const known=new Set(JSON.parse(seen));
      const count=queue.filter(r=>!known.has(r.url)).length;
      try{
        if(count)await push.sendNotification(JSON.parse(body),JSON.stringify({count}),{TTL:86400,timeout:8000});
        await query('UPDATE owner_alerts SET seen=$1 WHERE endpoint=$2',JSON.stringify(urls(queue)),endpoint);
      }catch(e){
        if([404,410].includes(e.statusCode))await query('DELETE FROM owner_alerts WHERE endpoint=$1',endpoint);
        else console.warn('Owner alert failed',e.statusCode);
      }
    }
  }
  return {register,refresh};
}
