import {readFileSync} from 'node:fs';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import assert from 'node:assert/strict';

const cookie='__Host-dobivka';
const sessions=new Map();
const read=name=>JSON.parse(readFileSync('admin/'+name+'.json'));
const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
const keyed=(rows,key)=>new Map(rows.map(row=>[row[key],row]));
function https(value){
  const u=new URL(value);
  assert(value.startsWith('https://') && !u.username && !u.password && u.hostname.includes('.'));
}
function apply(current,patch){
  const games=keyed(current.games,'id'), decisions=keyed(current.decisions,'url');
  const sources=keyed([...current.leads,...current.pending],'url');
  const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Skopje'});
  for(const row of patch.games){
    const old=games.get(row.id);
    assert(old || /^[a-f0-9-]{36}$/i.test(row.id));
    const game={...old,id:row.id,checked:day,linkLabel:old?.linkLabel||'Официјална објава'};
    if(!old)game.firstSeen=day;
    for(const key of ['title','url','brand','entry','prize','start','end','banner']){
      const value=row[key]??'';
      assert(typeof value==='string' && value.length<12000 && (key==='banner'||value.trim()));
      game[key]=value.trim();
    }
    https(game.url);
    if(game.banner&&!/^(covers|banners)\/[\w-]+\.webp$/.test(game.banner))https(game.banner);
    for(const date of [game.start,game.end])assert.equal(new Date(date).toISOString().slice(0,10),date);
    assert(game.start<=game.end);
    if(old && (game.start!==old.start||game.end!==old.end)){
      for(const k of ['periodReview','endTime','rounds','dateExcerpt','archived'])delete game[k];
    }
    games.set(game.id,game);
  }
  assert.equal(new Set([...games.values()].map(g=>g.url)).size,games.size);
  for(const {url,action,target,fields} of patch.decisions){
    assert(sources.has(url));
    assert(['approved','merged','rejected','finished','winner'].includes(action));
    if(['approved','merged'].includes(action))assert(games.has(target));
    const decision={url,action,target};
    if(fields){
      assert(['winner','finished'].includes(action));
      const {title,start,end,prize,entry}=fields;
      assert([title,start,end,prize,entry].every(x=>typeof x==='string'&&x.length<12000)&&title.trim());
      for(const d of [start,end])if(d)assert.equal(new Date(d).toISOString().slice(0,10),d);
      assert(!start||!end||start<=end);
      decision.fields={title,pageTitle:title,start,end,prize,entry};
    }
    decisions.set(url,decision);
  }
  const leads=[],pending=[];
  const waiting=keyed(current.pending,'url');
  for(const [url,row] of sources){
    const action=decisions.get(url)?.action;
    if(!action)(waiting.has(url)?pending:leads).push(row);
    else if(['finished','winner'].includes(action)){
      const fields=decisions.get(url).fields;
      const post={...row,...fields,archived:action==='finished',kind:action==='winner'?'result':'announcement'};
      for(const k of ['reviewReason','duplicateOf','suggestedStatus'])delete post[k];
      if(fields&&fields.end!==row.end){
        for(const k of ['endTime','rounds','dateExcerpt','dateSource'])delete post[k];
      }
      leads.push(post);
    }
  }
  return {games:[...games.values()],decisions:[...decisions.values()],leads,pending,version:randomUUID()};
}

export async function editor(query,token,readPublic){
  await query('CREATE TABLE IF NOT EXISTS editorial (id INTEGER PRIMARY KEY, version TEXT, body TEXT)');
  const seed={games:readPublic('campaigns'),leads:readPublic('discoveries'),pending:read('pending'),decisions:read('decisions')};
  const saved=await query('SELECT body FROM editorial WHERE id=1');
  const overrides=saved.length?JSON.parse(saved[0].body):{games:[],decisions:[],posts:[]};
  function merge(base,extra,key){return [...keyed([...base,...extra],key).values()]}
  const restored=merge(seed.leads,overrides.posts,'url');
  const known=keyed(restored,'url');
  let state=apply({...seed,games:merge(seed.games,overrides.games,'id'),leads:restored,
    pending:seed.pending.filter(r=>!known.has(r.url)),decisions:merge(seed.decisions,overrides.decisions,'url')},{games:[],decisions:[]});
  await query('INSERT INTO editorial VALUES(1,$1,$2) ON CONFLICT(id) DO UPDATE SET version=excluded.version',state.version,JSON.stringify(overrides));
  const meta={live:true,push:false,suggestions:{},stats:read('stats'),coverage:read('coverage'),brands:readPublic('brands')};
  async function handle(req,res,path,send,owner,onChange){
    if(req.headers['x-editor']!=='phone')return send(403,{});
    const sid=req.headers.cookie?.split(/; */).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1);
    const post=req.method==='POST';
    const setCookie=(id,age)=>res.setHeader('Set-Cookie',cookie+'='+id+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age);
    if(path==='/api/editor/login'&&post){
      const key=Buffer.from(req.headers['x-editor-key']||'');
      if(key.length!==Buffer.byteLength(token)||!timingSafeEqual(key,Buffer.from(token)))return send(401,{error:'Invalid admin key'});
      const id=randomUUID();
      for(const [k,expiry] of sessions)if(expiry<Date.now())sessions.delete(k);
      if(sessions.size>=20)sessions.delete(sessions.keys().next().value);
      sessions.set(id,Date.now()+8*3600000);setCookie(id,28800);
      return send(200,{ok:true});
    }
    if(!(sessions.get(sid)>Date.now()))return send(401,{error:'Sign in again'});
    if(path==='/api/editor/logout'&&post){sessions.delete(sid);setCookie('',0);return send(200,{ok:true})}
    if(path==='/api/editor/state'&&req.method==='GET')return send(200,{...meta,...state});
    if(!['/api/editor/publish','/api/editor/alerts'].includes(path)||!post)return send(404,{});
    let raw='';
    req.setEncoding('utf8');
    for await(const chunk of req){raw+=chunk;if(raw.length>1000000)return send(413,{error:'Publish fewer changes at once'})}
    if(path==='/api/editor/alerts')return send(200,await owner.register(JSON.parse(raw),state.pending));
    const conflict=()=>send(409,{error:'Catalogue changed. Reload before editing again.'});
    let next;
    const current=state;
    try{
      const patch=JSON.parse(raw);
      if(patch.version!==current.version)return conflict();
      next=apply(current,patch);
    }catch{return send(400,{error:'Check campaign dates, URLs and duplicate records.'})}
    const differences=(key,id)=>{
      const original=keyed(seed[key],id);
      return next[key].filter(row=>changed(row,original.get(row[id])));
    };
    const changes={games:differences('games','id'),decisions:differences('decisions','url')};
    const pinned=keyed(changes.decisions,'url');
    changes.posts=next.leads.filter(r=>pinned.has(r.url));
    const updated=await query('UPDATE editorial SET version=$1,body=$2 WHERE id=1 AND version=$3 RETURNING version',next.version,JSON.stringify(changes),current.version);
    if(!updated.length)return conflict();
    state=next;
    onChange(next,current);
    return send(200,{commit:next.version.slice(0,8),state:{...meta,...next}});
  }
  return {handle,get state(){return state}};
}
