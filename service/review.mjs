// Retain every candidate. Only deprioritize close matches on the same publisher.
function signature(row){
  const url=new URL(row.url);
  for(const k of [...url.searchParams.keys()])if(/^(utm_|fbclid$|gclid$)/i.test(k))url.searchParams.delete(k);
  url.hash='';
  url.searchParams.sort();
  const title=(row.pageTitle||row.title||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
  return {url:url.href.replace(/\/$/,''),title:title.length>=25?url.hostname+'|'+title+'|'+(row.end||''):null};
}
export function hints(pending,decisions){
  const urls=new Set(),titles=new Set();
  for(const d of decisions){
    if(d.action!=='rejected')continue;
    const item=signature(d);
    urls.add(item.url);
    if(item.title)titles.add(item.title);
  }
  return pending.map(row=>{
    const item=signature(row);
    return urls.has(item.url)||titles.has(item.title)?{...row,similarRejection:true}:row;
  });
}
