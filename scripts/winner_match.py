"""Associate result posts without treating draw dates as participation periods."""
import json,re,unicodedata
from pathlib import Path
from urllib.parse import unquote,urlsplit
from periods import period
from catalog import role

REVIEW=json.loads(Path(__file__).with_name('winner_review.json').read_text())
STOP=set('наградна наградната наградни награда награди игра играта правила официјални добитници добитниците извлекување коло листа објава прво првото второ второто трето третото големата добитник добитниците објавени соопштение winners winner draw results prize game giveaway година'.split())

def words(text):
    text=unicodedata.normalize('NFKC',text).casefold()
    text=re.sub('мастеркард','mastercard',text)
    return {x for x in re.findall(r'[^\W_]+',text) if len(x)>=3 and not x.isdigit()}-STOP

def host(g):
    return urlsplit(g['url']).hostname.removeprefix('www.')

def key(url):
    u=urlsplit(url)
    path=unquote(u.path).replace('/en/prize_game/','/prize_game/').replace('/index.php/mk/','/mk/')
    return u.hostname.removeprefix('www.'),path.rstrip('/'),u.query

def pick(row,targets):
    name=row.get('title','')+' '+row.get('pageTitle','')
    terms=words(name)
    dates=period(['Наградна игра: '+name]) or {}
    start,end=row.get('start') or dates.get('start'),row.get('end') or dates.get('end')
    direct=set()
    refs={key(u) for u in row.get('campaignLinks',[]) if u.startswith('https://')}
    options=set()
    for g in targets:
        if (end and g.get('end') and end!=g['end']) or (start and g.get('start') and start!=g['start']):continue
        if refs and host(row)==host(g) and any(key(g[k]) in refs for k in ('url','rulesUrl','rulesPage') if g.get(k)):
            direct.add(g.get('id') or g['url'])
        full=bool(start and end and start==g.get('start') and end==g.get('end'))
        same=host(g)==host(row)
        if not same and not full:continue
        title=words(g.get('title','')+' '+g.get('pageTitle',''))
        overlap=terms&title
        if not overlap:continue
        if full and same and any(len(t)>=4 for t in overlap):
            pass
        elif len(overlap)<2 or len(overlap)/len(title)<.7:
            continue
        elif not full and (not same or not title.issubset(terms)):
            continue
        options.add(g.get('id') or g['url'])
    if direct:return direct.pop() if len(direct)==1 else None
    return options.pop() if len(options)==1 else None

def reconcile(rows,games):
    review=REVIEW['review']
    archive=REVIEW['archive']
    existing={g['url'] for g in rows}|{g['id'] for g in games}
    targets=games+[g for g in rows if role(g)=='campaign' and not g.get('duplicateOf') and g['url'] not in review]
    primary={}
    for row in sorted(rows,key=lambda r:'/en/prize_game/' in r['url']):
        for field in ['archiveGame','matchReason','drawNumber','excluded']:
            row.pop(field,None)
        url=row['url']
        decision=review.get(url,{})
        name=row['title']
        if decision.get('exclude') or (row.get('kind')=='result' and re.search(r'добитници(?:те)? на грантови|winners? (?:await|will be|to be)|giveaway alert',name,re.I)):
            row['excluded']=True
            continue
        if not decision and row.get('kind')!='result':continue
        row.update(kind='result',documentType='winner')
        row.pop('relatedTo',None)
        row.pop('duplicateOf',None)
        target=decision.get('campaign')
        if target and (name!=decision['title'] and words(decision['title'])!=words(name)):
            target=None
        if target in archive or target in existing:
            row['matchReason']='reviewed'
            if target in archive:row['archiveGame']=archive[target]
            if 'round' in decision:row['drawNumber']=decision['round']
        else:
            target=pick(row,targets)
            if target:row['matchReason']='unique-source-or-title'
        row.pop('campaignLinks',None)
        if target:row['relatedTo']=target
        else:row.pop('winnerHashes',None)
        canonical=primary.setdefault(key(url),url)
        if canonical!=url:row['duplicateOf']=canonical
    rows[:]=[r for r in rows if not r.get('excluded')]
