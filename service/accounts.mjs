export async function accounts(query,env,request=fetch){
 const url=env.AUTH_URL,secret=env.AUTH_SECRET;
 if(!url||!secret||!env.AUTH_PUBLIC||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))return null;
 await query('CREATE TABLE IF NOT EXISTS vaults(owner TEXT PRIMARY KEY, revision INTEGER NOT NULL, body TEXT NOT NULL)');
 async function handle(req,send){
  const authorization=req.headers.authorization||'';
  if(!/^Bearer [a-zA-Z0-9_.-]+$/.test(authorization))return send(401,{});
  const auth=await request(url+'/auth/v1/user',{headers:{authorization,apikey:env.AUTH_PUBLIC},signal:AbortSignal.timeout(8000)});
  if(!auth.ok)return send(401,{});
  const {id}=await auth.json();
  if(!id)return send(401,{});
  if(req.method==='GET'){
   const [row]=await query('SELECT revision,body FROM vaults WHERE owner=$1',id);
   return send(200,row?{revision:row.revision,file:JSON.parse(row.body)}:{revision:0});
  }
  if(req.headers['content-type']!=='application/json')return send(415,{});
  if(req.method==='DELETE'){
   const admin=await request(url+'/auth/v1/admin/users/'+encodeURIComponent(id),{
    method:'DELETE',headers:{apikey:secret,Authorization:'Bearer '+secret},signal:AbortSignal.timeout(8000)});
   if(!admin.ok)return send(502,{});
   await query('DELETE FROM vaults WHERE owner=$1',id);
   return send(200,{ok:true});
  }
  if(req.method!=='PUT')return send(405,{});
  let raw='';
  req.setEncoding('utf8');
  for await(const chunk of req){raw+=chunk;if(raw.length>34*1024*1024)return send(413,{})}
  const {revision,file}=JSON.parse(raw);
  if(!Number.isSafeInteger(revision)||revision<0||file?.format!=='dobivka-1'||
    typeof file.cipher!=='string'||file.cipher.length<24||file.cipher.length>32*1024*1024||
    !/^[a-zA-Z0-9+/=]{24}$/.test(file.salt)||!/^[a-zA-Z0-9+/]{16}$/.test(file.iv))return send(400,{});
  const body=JSON.stringify({format:file.format,salt:file.salt,iv:file.iv,cipher:file.cipher});
  const result=revision===0?
    await query('INSERT INTO vaults VALUES($1,1,$2) ON CONFLICT(owner) DO NOTHING RETURNING revision',id,body):
    await query('UPDATE vaults SET revision=revision+1,body=$1 WHERE owner=$2 AND revision=$3 RETURNING revision',body,id,revision);
  return result.length?send(200,result[0]):send(409,{});
 }
 return {config:{url,key:env.AUTH_PUBLIC},handle};
}
export function interested(game,selected,brands){
 const norm=s=>' '+s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
 const text=norm(game.brand+' '+game.title);
 return brands.some(b=>selected.includes(b.name)&&[b.name,...b.aliases].some(a=>a.trim()&&text.includes(norm(a))));
}
