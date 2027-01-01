import {rewards} from './rewards.mjs';
import {publications,ownerAlerts,nativeAlerts} from './alerts.mjs';
import {editor} from './editor.mjs';
import {interested} from './accounts.mjs';
import {accounts} from './accounts.mjs';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {category} from '../public/search.mjs';
const env=process.env;
const token=env.ADMIN_TOKEN;
if(!token||token.length<32) throw Error('Set ADMIN_TOKEN with at least 32 random characters');
let query;
if(env.DATABASE_URL){
  const {Client}=await import('pg');
  const db=new Client({connectionString:env.DATABASE_URL});
  await db.connect();
  query=async(sql,...args)=>(await db.query(sql,args)).rows;
}else{
  const {DatabaseSync}=await import('node:sqlite');
  const db=new DatabaseSync(env.DB_FILE||'./local.db');
  query=async(sql,...args)=>db.prepare(sql.replace(/\$\d+/g,'?')).all(...args);
}
await query('CREATE TABLE IF NOT EXISTS feeds(name TEXT PRIMARY KEY, body TEXT NOT NULL)');
await query('CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, created TEXT, campaign TEXT, reason TEXT, resolved INTEGER DEFAULT 0)');
await query('CREATE TABLE IF NOT EXISTS events(day TEXT, name TEXT, total INTEGER, PRIMARY KEY(day,name))');
await query('CREATE TABLE IF NOT EXISTS subscriptions(endpoint TEXT PRIMARY KEY, body TEXT)');
await query('CREATE TABLE IF NOT EXISTS deliveries(endpoint TEXT, campaign TEXT, PRIMARY KEY(endpoint,campaign))');
const vault=await accounts(query,env);
await query('CREATE TABLE IF NOT EXISTS interests(endpoint TEXT PRIMARY KEY, brands TEXT)');
const names=['campaigns','discoveries','brands','logos','draws'];
const bundled=name=>JSON.parse(readFileSync('public/'+name+'.json'));
const desk=await editor(query,token,bundled);
const read=name=>name==='campaigns'?desk.state.games:name==='discoveries'?desk.state.leads:bundled(name);
const games=read('campaigns');
const index=new Map([...games,...read('discoveries'),...read('discoveries').flatMap(g=>g.archiveGame?[g.archiveGame]:[])].map(g=>[g.id||g.url,g.title]));
const previous=await query("SELECT body FROM feeds WHERE name='campaigns'");
await query('BEGIN');
for(const name of names)await query('INSERT INTO feeds VALUES($1,$2) ON CONFLICT(name) DO UPDATE SET body=excluded.body',name,JSON.stringify(read(name)));
await query('COMMIT');
const push=(env.DATABASE_URL||env.VAPID_PUBLIC&&env.VAPID_PRIVATE&&env.VAPID_CONTACT)?(await import('web-push')).default:null;
if(push){
  if(!env.VAPID_PUBLIC&&!env.VAPID_PRIVATE){
    await query('CREATE TABLE IF NOT EXISTS push_config(id INTEGER PRIMARY KEY, keys_json TEXT)');
    await query('INSERT INTO push_config VALUES(1,$1) ON CONFLICT DO NOTHING',JSON.stringify(push.generateVAPIDKeys()));
    const keys=JSON.parse((await query('SELECT keys_json FROM push_config WHERE id=1'))[0].keys_json);
    env.VAPID_PUBLIC=keys.publicKey;
    env.VAPID_PRIVATE=keys.privateKey;
  }
  push.setVapidDetails(env.VAPID_CONTACT||'mailto:bozidar.atanasovski@hotmail.com',env.VAPID_PUBLIC,env.VAPID_PRIVATE);
}
const pending=previous.length?games.filter(g=>g.checked&&!JSON.parse(previous[0].body).some(p=>p.id===g.id)):[];
async function notify(batch=pending){
  if(!push||!batch.length)return;
  const now=new Date(),timeZone='Europe/Skopje';
  for(const g of batch){
    if(g.kind!=='result'&&category(g,now.toLocaleDateString('en-CA',{timeZone}),now.toLocaleTimeString('en-GB',{timeZone}))!=='active')continue;
    for(const {endpoint,body,brands} of await query('SELECT subscriptions.endpoint,body,brands FROM subscriptions LEFT JOIN interests ON subscriptions.endpoint=interests.endpoint')){
      if(brands&&!interested(g,JSON.parse(brands),read('brands')))continue;
      if((await query('SELECT 1 FROM deliveries WHERE endpoint=$1 AND campaign=$2',endpoint,g.id)).length)continue;
      try{
        await push.sendNotification(JSON.parse(body),JSON.stringify({title:g.title,id:g.id}),{TTL:86400,timeout:8000});
        await query('INSERT INTO deliveries VALUES($1,$2) ON CONFLICT DO NOTHING',endpoint,g.id);
      }catch(e){
        if([404,410].includes(e.statusCode))await unsubscribe(endpoint);
        else console.warn('Push failed',e.statusCode);
      }
    }
  }
}
async function unsubscribe(endpoint){
  await query('DELETE FROM interests WHERE endpoint=$1',endpoint);
  await query('DELETE FROM subscriptions WHERE endpoint=$1',endpoint);
  await query('DELETE FROM deliveries WHERE endpoint=$1',endpoint);
}
const day=()=>new Date().toISOString().slice(0,10);
const reasons=['dates','prize','link','other'];
const metrics=['visit','detail','outbound','share','error','rejection'];
const hosts=['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'];
const owner=await ownerAlerts(query,push,hosts);
owner.refresh(desk.state.pending).catch(()=>console.warn('Owner alert check failed'));
createServer(async(req,res)=>{
 const path=req.url.split('?')[0];
 const send=(status,obj)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj))};
 try{
  if(path==='/admin.html'||path.startsWith('/api/editor/'))return await desk.handle(req,res,path,send,owner,(next,old,restore)=>{
    index.clear();
    for(const row of [...next.games,...next.leads,...next.leads.flatMap(r=>r.archiveGame?[r.archiveGame]:[])])index.set(row.id||row.url,row.title);
    if(restore)return;
    const batch=publications(next,old);
    const allowed=new Set([...rewards('campaigns',next.games),...rewards('discoveries',next.leads)].map(r=>r.id||r.url));
    nativeAlerts(batch.filter(g=>allowed.has(g.id)),env).catch(()=>console.warn('Native notification failed'));
    notify(batch).catch(()=>console.warn('Notification batch failed'));
  });
  if(path==='/healthz'){
    await query('SELECT 1');
    return send(desk.state.games.length?200:503,{ready:Boolean(desk.state.games.length)});
  }
  const mobile=path.match(/^\/play\/(campaigns|discoveries|brands)\.json$/);
  if(mobile&&req.method==='GET')return send(200,rewards(mobile[1],read(mobile[1])));
  if(path==='/api/vault')return vault?await vault.handle(req,send):send(404,{});
  const name=path.split('/').pop().replace(/\.json$/,'');
  if(req.method==='GET'&&names.includes(name)&&[('/api/'+name),('/'+name+'.json')].includes(path)){
   if(name==='campaigns'||name==='discoveries')return send(200,read(name));
   const [feed]=await query('SELECT body FROM feeds WHERE name=$1',name);
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'public,max-age=120'});return res.end(feed.body);
  }
  if(path==='/api/config')return send(200,{version:1,auth:vault?.config,key:push?env.VAPID_PUBLIC:null});
  if(path.startsWith('/api/admin')){
   if(req.headers.authorization!=='Bearer '+token)return send(401,{});
   if(req.method==='GET')return send(200,{
    reports:(await query('SELECT * FROM reports ORDER BY resolved,created DESC LIMIT 300')).map(r=>({...r,title:index.get(r.campaign)||r.campaign})),
    events:await query('SELECT * FROM events ORDER BY day DESC LIMIT 180'),checks:read('checks')
   });
  }
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return send(404,{});
  let raw='';
  req.setEncoding('utf8');
  for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(413,{})}
  const data=JSON.parse(raw);
  if(path==='/api/report'&&index.has(data.id)&&reasons.includes(data.reason)){
   await query('INSERT INTO reports(id,created,campaign,reason) VALUES($1,$2,$3,$4)',randomUUID(),new Date().toISOString(),data.id,data.reason);
  }else if(path==='/api/admin/resolve'&&typeof data.id==='string'){
   await query('UPDATE reports SET resolved=1 WHERE id=$1',data.id);
  }else if(path==='/api/event'&&typeof data.name==='string'&&(metrics.includes(data.name)||/^error:(app|lottery|personal|connect|planner|language|preferences|search):[0-9]{1,5}$/.test(data.name))){
   await query('INSERT INTO events VALUES($1,$2,1) ON CONFLICT(day,name) DO UPDATE SET total=events.total+1',day(),data.name);
  }else if(path==='/api/push'&&push){
   const url=new URL(data.endpoint);
   if(url.protocol!=='https:'||!hosts.includes(url.host)||url.username||url.password)return send(400,{});
   if(data.remove)await unsubscribe(url.href);
   else{
    if(data.brands!==undefined&&(!Array.isArray(data.brands)||data.brands.length>300||!data.brands.every(x=>typeof x==='string')))return send(400,{});
    if(!data.keys?.auth||!data.keys.p256dh)return send(400,{});
    await query('INSERT INTO subscriptions VALUES($1,$2) ON CONFLICT(endpoint) DO UPDATE SET body=excluded.body',url.href,JSON.stringify({endpoint:url.href,keys:data.keys}));
    if(data.brands?.length)await query('INSERT INTO interests VALUES($1,$2) ON CONFLICT(endpoint) DO UPDATE SET brands=excluded.brands',url.href,JSON.stringify(data.brands));
    else await query('DELETE FROM interests WHERE endpoint=$1',url.href);
   }
  }else return send(400,{});
  send(200,{ok:true});
 }catch(e){send(e instanceof SyntaxError||e instanceof TypeError?400:500,{})}
}).listen(8090,env.HOST||'127.0.0.1',()=>console.log('API ready'));
notify().catch(()=>console.warn('Notification batch failed'));
