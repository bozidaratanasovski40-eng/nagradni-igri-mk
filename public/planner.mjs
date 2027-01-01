const wall=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Skopje',dateStyle:'short',timeStyle:'medium'});
export function instant(day,time='23:59:59'){
  if(!day)return NaN;
  const target=Date.parse(day+'T'+time+'Z');
  if(!Number.isFinite(target))return NaN;
  let utc=target;
  for(let i=0;i<2;i++)utc+=target-Date.parse(wall.format(utc).replace(' ','T')+'Z');
  return utc;
}
export function soon(game,now=Date.now()){
  const left=instant(game.end,game.endTime)-now;
  return game.kind!=='result'&&left>0&&left<=72*3600000&&(!game.start||instant(game.start,'00:00')<=now);
}
const patterns={
 car:/автомобил|возило|џип|jeep|toyota|volkswagen|veturë|makinë|автомобил/,
 money:/паричн|денари|ден\.|евра|€|мкд|mkd|cash|para në dorë/,
 trip:/патува|летува|одмор|ноќева|авионск|дизниленд|исланд|дубаи|udhëtim|pushime/,
 tech:/телефон|телевизор|лаптоп|слушалк|таблет|компјутер|iphone|samsung|garmin|smartwatch|playstation|macbook|laptop|телефони/,
 home:/мебел|кујн|домаќин|машина за|фрижидер|правосмукал|апарат за кафе|клима уред|air fryer|shtëpi|frigorifer/,
 voucher:/ваучер|подарочн|картичк|voucher|купон/
};
export function prizeMatch(g,key){
  if(!key)return true;
  const text=[g.prize,...(g.prizes||[]).map(p=>p.description),g.title].join(' ').toLowerCase();
  if(key==='money' && /ваучер|картичк|vauçer|voucher|во вредност/.test(text))
    return /парична награда|готовина|cash|para në dorë/.test(text);
  return patterns[key]?.test(text)||false;
}
export function free(g){
  if(typeof g.noPurchase==='boolean')return g.noPurchase;
  const s=(g.entry||'').toLowerCase();
  return /без (?:задолжително )?купување|не е потребно купување|no purchase necessary|pa blerje/.test(s)
    && !/фискална|купете|купи |купи[тм]|сметка|sms|смс|уплат|плаќање/.test(s);
}
export function agenda(items,now=Date.now()){
  const rows=[];
  for(const g of items){
    if(g.kind==='result')continue;
    for(const [kind,date,time] of [['end',g.end,g.endTime],['draw',g.drawDate,g.drawTime]]){
      const at=instant(date,time);
      if(at>now)rows.push({g,kind,date,time,at});
    }
  }
  return rows.sort((a,b)=>a.at-b.at);
}

export function receiptFields(text){
 const match=text.match(/(\d{1,2})[./-](\d{1,2})[./-](20\d\d)/);
 const date=match&&[match[3],match[2].padStart(2,'0'),match[1].padStart(2,'0')].join('-');
 const number=text.match(/(?:број|бр\.?|nr\.?|receipt|сметка|#)\s*[:#-]?\s*([0-9]{3,})/iu)?.[1];
 const cost=text.match(/(?:вкупно|total|gjithsej)\s*[:=-]?\s*(\d+(?:[.,]\d{1,2})?)(?![\d.,])/iu)?.[1].replace(',','.');
 return {date,number,cost};
}
export function containsCode(text,code){
 const norm=s=>s.trim().normalize('NFKC').toUpperCase();
 const term=norm(code);
 if(!term)return false;
 const escaped=term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 return new RegExp('(?:^|[^\\p{L}\\p{N}_-])'+escaped+'(?![\\p{L}\\p{N}_-])','u').test(norm(text));
}

export async function checkCodes(rows,winners){
 const available=winners.filter(w=>Array.isArray(w.winnerHashes)&&w.winnerHashes.length);
 const codes=[...new Set(rows.map(r=>r.code?.trim().normalize('NFKC').toUpperCase()).filter(Boolean))];
 if(!available.length||!codes.length||!globalThis.crypto?.subtle)return null;
 const hashes=new Set(await Promise.all(codes.map(async code=>{
  const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  return Array.from(new Uint8Array(raw),x=>x.toString(16).padStart(2,'0')).join('');
 })));
 return available.filter(w=>w.winnerHashes.some(h=>hashes.has(h)));
}
export function aggregate(records,period=''){
 const totals={count:0,spent:0,wins:0,receipts:0,games:0,byMonth:{}};
 for(const rows of records){
  const selected=rows.filter(x=>x.date.startsWith(period));
  if(selected.length)totals.games++;
  for(const row of selected){
   totals.count+=row.count;
   totals.spent+=Math.round(row.cost*100);
   if(row.won)totals.wins++;
   if(row.blob)totals.receipts++;
   const m=row.date.slice(0,7);
   totals.byMonth[m]=(totals.byMonth[m]||0)+row.count;
  }
 }
 totals.spent/=100;
 return totals;
}
