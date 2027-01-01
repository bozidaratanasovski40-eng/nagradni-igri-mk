import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root=fileURLToPath(new URL('../',import.meta.url));
const live=process.argv.includes('--publish');
const remote='https://github.com/bozidaratanasovski40-eng/nagradni-igri-mk.git';
const dir=live?mkdtempSync(join(tmpdir(),'dobivka-')):root;
const git=(...args)=>execFileSync('git',args,{cwd:dir,timeout:90000,encoding:'utf8'}).trim();
if(live){
  process.on('exit',()=>rmSync(dir,{recursive:true,force:true}));
  process.on('SIGINT',()=>process.exit());
  git('clone','--depth','1','--branch','main',remote,'.');
}
const token=randomUUID();
const read=(path,fallback)=>existsSync(join(dir,path))?JSON.parse(readFileSync(join(dir,path))):fallback;
const paths={games:'public/campaigns.json',brands:'public/brands.json',decisions:'admin/decisions.json',pending:'admin/pending.json',leads:'public/discoveries.json'};
const push=Boolean(process.env.ONESIGNAL_APP_ID && process.env.ONESIGNAL_KEY);
let version=randomUUID();
function suggestions(){
  const path=join(root,'review-suggestions.json');
  return existsSync(path)?JSON.parse(readFileSync(path)):{};
}
const state=()=>({live,push,version,suggestions:suggestions(),stats:read('admin/stats.json',[]),coverage:read('admin/coverage.json',{}),
  ...Object.fromEntries(Object.entries(paths).map(([k,p])=>[k,read(p,[])]))});
function https(url){
  const u=new URL(url);
  assert(u.protocol==='https:' && !u.username && !u.password && u.hostname.includes('.'));
}
function validate({games,brands,decisions}){
  assert(games.length && brands.length);
  for(const [rows,key] of [[games,'id'],[games,'url'],[brands,'name'],[decisions,'url']])
    assert.equal(new Set(rows.map(r=>r[key])).size,rows.length);
  for(const g of games){
    https(g.url);
    for(const key of ['id','title','brand','entry','prize','linkLabel','checked']) assert(typeof g[key]==='string' && g[key].trim());
    for(const date of [g.start,g.end]) assert.equal(new Date(date).toISOString().slice(0,10),date);
    assert(g.start<=g.end);
    if(g.banner && !/^(covers|banners)\/[\w-]+\.webp$/.test(g.banner)) https(g.banner);
  }
  for(const b of brands){
    if(b.website)https(b.website);
    for(const url of b.alternates||[])https(url);
    assert(b.name.trim() && b.aliases.every(a=>typeof a==='string'));
  }
  for(const d of decisions){
    https(d.url);
    assert(['approved','rejected','merged','finished','winner'].includes(d.action));
    if(['approved','merged'].includes(d.action)) assert(games.some(g=>g.id===d.target));
  }
}
function publish(data){
  assert.equal(data.version,version);
  validate(data);
  const blocked=new Set(data.decisions.map(d=>d.url));
  const current=state();
  data.pending=current.pending.filter(g=>!blocked.has(g.url));
  const actions=new Map(data.decisions.map(d=>[d.url,d.action]));
  data.leads=[...current.leads,...current.pending.filter(g=>blocked.has(g.url))].filter(g=>{
    const a=actions.get(g.url);
    if(!a)return true;
    if(!['finished','winner'].includes(a))return false;
    delete g.reviewReason;
    g.archived=a==='finished';
    g.kind=g.archived?'announcement':'result';
    return true;
  });
  if(!live)return {preview:true};
  try {
    for(const [key,path] of Object.entries(paths)){
      if(JSON.stringify(read(path,[]))!==JSON.stringify(data[key]))
        writeFileSync(join(dir,path),JSON.stringify(data[key],null,2)+'\n');
    }
    git('add','admin/pending.json','public/brands.json','public/campaigns.json','public/discoveries.json','admin/decisions.json');
    if(git('diff','--cached','--name-only')){
      git('commit','-m','Review Dobivka catalogue and monitored sources');
      git('push','origin','HEAD:main');
    }
    version=randomUUID();
    return {commit:git('rev-parse','--short','HEAD')};
  }catch(error){
    git('reset','--hard',base);
    throw error;
  }
}
let base=live?git('rev-parse','HEAD'):'';
const host='127.0.0.1:'+(Number(process.env.PORT)||4317);
const sent=new Set();
http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Type','application/json');
  try{
    assert.equal(req.headers.host,host);
    if(req.method==='GET' && req.url==='/'){
      res.setHeader('Content-Type','text/html;charset=utf-8');
      return res.end(readFileSync(join(root,'admin/index.html'),'utf8'));
    }
    if(req.headers['x-admin']!==token)return res.writeHead(403).end('{}');
    if(req.method==='GET' && req.url==='/state')return res.end(JSON.stringify(state()));
    assert.equal(req.headers.origin,'http://'+host);
    assert.equal(req.method,'POST');
    const chunks=[];let n=0;
    for await(const chunk of req){n+=chunk.length;assert(n<2000000);chunks.push(chunk)}
    const data=JSON.parse(Buffer.concat(chunks));
    if(req.url==='/publish'){
      const result=publish(data);
      if(live)base=git('rev-parse','HEAD');
      return res.end(JSON.stringify(result));
    }
    assert(req.url==='/notify' && live && push && data.confirm===true && !sent.has(data.id));
    const g=state().games.find(x=>x.id===data.id);
    const today=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Skopje'});
    assert(g && g.start<=today && today<=g.end);
    sent.add(g.id);
    const response=await fetch('https://api.onesignal.com/notifications?c=push',{
      method:'POST',headers:{Authorization:'Key '+process.env.ONESIGNAL_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({app_id:process.env.ONESIGNAL_APP_ID,included_segments:['Subscribed Users'],target_channel:'push',headings:{en:'Добивка'},contents:{en:g.title},idempotency_key:randomUUID()})});
    assert(response.ok && (await response.json()).id);
    res.end('{"accepted":true}');
  }catch(e){
    console.error(e.message);
    res.writeHead(400).end('{"error":"Check dates, duplicate entries, permissions and Git status. Restart if main changed."}');
  }
}).listen(Number(host.split(':')[1]),'127.0.0.1',()=>console.log('Dobivka '+(live?'editor':'preview')+' http://'+host+'/#'+token));
