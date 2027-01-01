// Apply to every outbound Android path, including nested links and push.
const restricted=/(?:loto|lotto|lotarija|lottery|casino|kazino|sportsbook|betting|max[ -]?bet|лото|лотари|казино|обложувал|грeпк|грепк|коцкањ|џокер)/iu;
export function suitable(value){
  if(Array.isArray(value))return value.every(suitable);
  if(value&&typeof value==='object')return Object.values(value).every(suitable);
  if(typeof value!=='string')return true;
  try{return !restricted.test(decodeURIComponent(value.replace(/%(?![\da-f]{2})/ig,'%25')).normalize('NFKC'))}
  catch{return false}
}
export function rewards(name,rows){
  return rows.filter(row=>{
    if(!suitable(row))return false;
    if(name==='brands')return true;
    if(!row.url?.startsWith('https://')||row.reviewReason||row.playExcluded)return false;
    if(name==='campaigns')return Boolean(row.checked&&row.start&&row.end);
    return name==='discoveries'&&row.playReviewed===true&&(row.archived||row.kind==='result');
  }).map(({banner,bannerSource,...row})=>row);
}
