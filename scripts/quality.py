"""Keep questionable candidates available for review without promoting them."""
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import re


def key(url):
    u = urlsplit(url)
    path = unquote(u.path).rstrip('/')
    if u.hostname == 'pivaraskopje.com.mk':
        path = path.replace('/en/prize_game/', '/prize_game/')
    return ((u.hostname or '').removeprefix('www.'), path, u.query)


def reason(row):
    url = urlsplit(row['url'])
    host = url.hostname
    text = (row['title']+' '+(row.get('pageTitle') or '')).casefold()
    if host == 'news.google.com' and not re.search(
            r'македонија|скопје|north macedonia|skopje|maqedoni|\.mk\b|наградна игра', text):
        return 'missing-local-evidence'
    if re.search('ја освои шампионската|osvojuvachot na srebren medal|освој бонус за препорака|правила на пополнување на стари', text):
        return 'unrelated'
    if 'novosti archive - jana' in text or 'Новости_и_настани.aspx' in unquote(url.path):
        return 'archive-index'
    if host in ('www.argeta.com','www.jana-water.com') and not re.search(
            r'/mk/|македони|makedoni|macedonia|maqedoni',url.path+' '+text):
        if re.search(r'^/(ba|rs|hr|si)/',url.path) or re.search('natecaj|natečaj|nagradnog natjecaja|sodelovanja|nagradne igre',text):
            return 'other-market'
    if not row.get('end') and row.get('documentType')=='rules':
        return 'undated-rules'


def audit(rows, games, reports=None):
    known = {key(g[f]) for g in games for f in ('url','alsoListedAt','rulesUrl','rulesPage') if g.get(f)}
    seen = set()
    for row in sorted(rows,key=lambda x:'/en/' in x['url']):
        row.pop('reviewReason',None)
        row.pop('artworkWarning',None)
        years = set(re.findall(r'(?<!\d)20\d\d(?!\d)',urlsplit(row.get('bannerSource') or '').path.split('/')[-1]))
        if years and row.get('start') and row.get('end') and not any(row['start'][:4]<=y<=row['end'][:4] for y in years):
            row['artworkWarning']='year-mismatch'
        k = key(row['url'])
        if k in known or row.get('relatedTo') or row.get('duplicateOf') or row.get('kind')=='result':
            continue
        flag = 'translated-copy' if k in seen else reason(row)
        if flag:
            row['reviewReason']=flag
        else:
            seen.add(k)
    brands=json.loads(Path('public/brands.json').read_text())
    days=json.loads(Path('admin/stats.json').read_text())
    coverage=[]
    for b in brands:
        url=b.get('website')
        host=urlsplit(url).hostname if url else None
        job=(reports or {}).get(url)
        routes=[url,*b.get('alternates',[])] if url else []
        tried=[r for r in routes if r in (reports or {})]
        direct=[r for r in tried if not reports[r].get('error') and not reports[r].get('indexOnly') and reports[r].get('linkCount',1)>0]
        indexed=[r for r in tried if reports[r].get('fallback')=='publisher index' or reports[r].get('newsChecked')]
        if b.get('paused'): status='paused'
        elif not url: status='search-only'
        elif not tried: status='unchecked'
        elif url in direct: status='checked'
        elif direct: status=b.get('alternateType','alternate')
        elif indexed: status='index-only'
        else: status='failed'
        record=dict(name=b['name'],website=url,status=status,
                    scope=b.get('scope','existing'),sourceType=b.get('sourceType','brand'),
                    errorDays=sum(host in d['failed'] for d in days))
        if direct: record['reachable']=direct[0]
        if indexed: record['indexCandidates']=sum(len(reports[r]['candidates']) for r in indexed)
        if job and job.get('linkCount')==0: record['primaryError']='No readable links'
        if job and job.get('error'): record['primaryError']=job['error'][:120]
        if job and job.get('indexError'): record['indexError']=job['indexError'][:120]
        coverage.append(record)
    found={key(r['url']) for r in rows}
    missing=[g['id'] for g in games if not any(key(g[f]) in found for f in ('url','alsoListedAt','rulesUrl','rulesPage') if g.get(f))]
    result=dict(date=days[0]['date'],coverage=Counter(b['status'] for b in coverage),
                held=Counter(r['reviewReason'] for r in rows if r.get('reviewReason')),
                reviewedWithoutExactSource=missing,historyDays=len(days),brands=coverage)
    Path('admin/coverage.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    p=Path('public/discoveries.json')
    rows=json.loads(p.read_text())
    audit(rows,json.loads(Path('public/campaigns.json').read_text()))
    p.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')
