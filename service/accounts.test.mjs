import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {accounts,interested} from './accounts.mjs';
import {seal,unlock,merge} from '../public/backup.mjs';
const db=new DatabaseSync(':memory:');
const query=async(sql,...args)=>db.prepare(sql.replace(/\$\d+/g,'?')).all(...args);
const auth=await accounts(query,{AUTH_URL:'https://test.supabase.co',AUTH_PUBLIC:'public',AUTH_SECRET:'private'},async(_,opts)=>{
 const token=opts.headers.authorization?.split(' ')[1];
 return {ok:token==='a'||token==='b'||opts.method==='DELETE',json:async()=>({id:token})};
});
function run(token,method='GET',body={}){
 const req={setEncoding(){},headers:{authorization:'Bearer '+token,'content-type':'application/json'},method,async *[Symbol.asyncIterator](){yield JSON.stringify(body)}};
 return auth.handle(req,(status,data)=>({status,data}));
}
const personal={entries:{},read:[],muted:[],following:[]};
const data={personal,saved:['stobi'],wallet:[],locale:'mk',nickname:'Test'};
const password='sample test string';
const file=await seal(data,password);
assert.deepEqual(await unlock(file,password),data);
await assert.rejects(()=>unlock(file,'incorrect passphrase'));
assert.deepEqual(merge(data,{...data,saved:['second']}).saved,['stobi','second']);
assert.equal((await run('invalid')).status,401);
assert.equal((await run('a','PUT',{revision:0,file})).status,200);
assert.equal((await run('b')).data.revision,0);
assert.deepEqual((await run('a')).data.file,file);
const writes=await Promise.all([1,2].map(()=>run('a','PUT',{revision:1,file})));
assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
assert.equal((await run('a','DELETE')).status,200);
assert.equal((await run('a')).data.revision,0);
const game={brand:'Тиквеш',title:'Летна игра'};
const brands=[{name:'Tikves',aliases:['Тиквеш']}];
assert.ok(interested(game,['Tikves'],brands));
assert.ok(!interested(game,['Vero'],brands));
console.log('Local crypto, merge, mock authorization, separation, concurrent writes, deletion and brand filters passed');
