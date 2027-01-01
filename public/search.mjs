const letters = Object.fromEntries([...('абвгдѓежзијклљмнњопрстќуфхцчџш')].map((ch,index) =>
  [ch,'a b v g d gj e zh z i j k l lj m n nj o p r s t kj u f h c ch dz sh'.split(' ')[index]]));
function normalized(text) {
  return [...String(text).toLowerCase()].map(ch => letters[ch] ?? ch).join('')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}

function matches(text,query,brands) {
  if(!query) return true;
  const value = normalized(text);
  const aliases = brands.filter(b => [b.name,...b.aliases].some(n =>
    (' '+value+' ').includes(' '+normalized(n)+' '))).flatMap(b=>[b.name,...b.aliases]);
  const searchable = value + ' ' + normalized(aliases.join(' '));
  const compact = searchable.replaceAll(' ','');
  const words = searchable.split(' ');
  return normalized(query).split(' ').every(word =>
    word.length <= 2 ? words.includes(word) : searchable.includes(word) || compact.includes(word));
}
function category(item,today,clock) {
  if(item.kind==='result') return 'winners';
  if(item.archived)return 'archive';
  if(!item.end) return 'unknown';
  if(item.end<today || (item.end===today && item.endTime && clock>=item.endTime)) return 'archive';
  if(item.start>today || (item.rounds?.length && !item.rounds.some(r=>r.start<=today && today<=r.end))) return 'upcoming';
  return item.start ? 'active' : 'dated';
}

export {matches,category};

export function rulesDocument(item) {
  if(item.kind==='result')return false;
  const prefix=/^[\s„“"«]*(?:(?:официјални|oficijalni|official)\s+)?(?:правила(?:та)?|pravila|правилник|pravilnik|rules|terms and conditions)(?![\p{L}])/iu;
  let path='';
  try{path=decodeURIComponent(new URL(item.url).pathname).split('/').filter(Boolean).pop()||''}catch{}
  return [item.pageTitle,item.title,path.replace(/[-_]+/g,' ')].some(value=>value && prefix.test(value));
}

// AWT lists a permit and rules beside each campaign. Permit dates can differ
// from the entry window. Keep documents as evidence without adding cards.
const awtRules=new Map([
 ['nagradna-igra','1559/oficijalni-pravila-na-nagradna-igra.pdf'],
 ['nagradna-igra-2','1564/pravila-za-nagradna-igra-libresse.pdf'],
 ['nagradna-igra-aroma','1573/pravila-za-nagradna-igra-aroma.pdf'],
 ['nagradna-igra-listerin','1595/pravila-nagradna-igra-listerine.pdf'],
 ['nagradna-igra-colgate-palmolive-ajax-i-tinex','1738/pravila-nagradna-igra-colgate-palmolive-ajax-i-tinex.pdf']
]);
export function publisherCards(rows){
 const urls=new Set(rows.map(r=>r.url));
 return rows.flatMap(row=>{
  if(row.kind==='result'||!/^https:\/\/(?:www\.)?awt\.mk\//i.test(row.url))return [row];
  const {pathname}=new URL(row.url);
  if(/\/media\/\d+\/(?:dozvola|odobrenie|(?:oficijalni-)?pravila)-.*\.pdf$/i.test(pathname))return [];
  const slug=pathname.match(/^\/nagradni-igri\/([^/]+)\/?$/)?.[1];
  const rule=awtRules.get(slug);
  const rulesUrl=rule&&'https://awt.mk/media/'+rule;
  return rulesUrl&&urls.has(rulesUrl)&&!row.rulesUrl?[{...row,rulesUrl}]:[row];
 });
}
