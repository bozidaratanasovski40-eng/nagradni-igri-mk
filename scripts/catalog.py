"""Join evidence conservatively. Keep source records for review."""
import re
from urllib.parse import unquote,urlsplit


PROFILES={
    'pivaraskopje.com.mk':r'/prize_game/[^/]+',
    'ramstore.com.mk':r'/(?:wp-content/uploads/.*(?:dobitni|добитни|правила|pravila)|nagradna-igra-)',
    'tikves.com.mk':r'/(?:правила-за-наградна|наградна-игра|добитници-)',
    'stb.com.mk':r'/(?:novosti/[^/]*dobitni|(?:naselenie/)?karticki/promocii/nagradna-igra)',
    'vero.com.mk':r'/[^/]*(?:nagradna-igra|наградна-игра)',
    'evropa.com.mk':r'/mk/(?:reshenie-za-)?nagradna-igra(?:-|/|$)',
}
RULE=re.compile(r'^(?:официјални |official )?(?:правила|pravila|правилник|rules)\b',re.I)
GENERIC=set('игра играта наградната наградна правила официјални добитници добитниците извлекување коло награди големата наградни pravila nagradna igra prize game добитник список листа објава организација'.split())


def profile(host,url):
    path=unquote(urlsplit(url).path).lower()
    return host in PROFILES and urlsplit(url).hostname==host and bool(re.search(PROFILES[host],path))


def prize_data(text):
    out=[]
    text=re.sub(r"^Вкупниот награден фонд[^:\n]*:\s*","",text or "",flags=re.I)
    for line in re.split(r'[;\n•]|(?<=денари),',text or '',flags=re.I):
        line=' '.join(line.split())
        if not line or len(line)>240 or re.search(r'купување|фискална|минимум|порака|вкупн|фонд|сметка|услов|купи ',line,re.I):
            continue
        amount=re.search(r'(?<!\d)(\d{1,3}(?:[. ]\d{3})+|\d+)\s*(?:денари|ден\.?|мкд|mkd)\b',line,re.I)
        qty=re.search(r'^(?:\d+[.)]\s+)?(\d{1,4})\s+(?=[а-яА-Яa-zA-ZџЏ×])|[x×]\s*(\d{1,4})$',line)
        if not amount and not qty: continue
        row={'description':line}
        if amount: row['amountMKD']=int(re.sub(r'\D','',amount[1]))
        if qty and qty.end() <= (amount.start() if amount else len(line)) and not re.match(r'^\d+\s+(?:ден|мкд)',line,re.I):
            row['quantity']=int(qty[1] or qty[2])
        elif qty and qty[2]: row['quantity']=int(qty[2])
        if row not in out: out.append(row)
    return out[:24]


def tokens(g):
    text=(g.get('pageTitle') or g.get('title','')).lower()
    return {t for t in re.findall(r'[^\W_]+',text) if len(t)>=3 and not t.isdigit()}-GENERIC


def role(g):
    if g.get('kind')=='result':return 'winner'
    name=(g.get('pageTitle') or g.get('title','')).strip()
    return 'rules' if RULE.search(name) else 'campaign'


def relates(a,b):
    if any(a.get(k) and b.get(k) and a[k]!=b[k] for k in ['start','end']):return False
    x,y=tokens(a),tokens(b)
    common=x&y
    dated=bool(a.get('start') and a.get('end') and a['start']==b.get('start') and a['end']==b.get('end'))
    if role(a)=='campaign':
        return dated and len(common)>=2 and len(common)/min(len(x),len(y))>=.75
    same=urlsplit(a['url']).hostname==urlsplit(b['url']).hostname
    if not (dated or same):return False
    if a.get('end') and b.get('end') and same and any(len(t)>=5 for t in common):return True
    return len(common)>=2 and len(common)/min(len(x),len(y))>=.65


def enrich(rows,games):
    canonical=[]
    known={unquote(g[k]).rstrip('/'):g for g in games for k in ('url','alsoListedAt','rulesPage','rulesUrl') if g.get(k)}
    for row in rows:
        for key in ('duplicateOf','relatedTo','prizes','documentType'):row.pop(key,None)
        row['documentType']=role(row)
        prizes=prize_data(row.get('prize'))
        if prizes:row['prizes']=prizes
    for row in sorted(rows,key=lambda g:(g['source']=='nagradnaigra.net','/en/prize_game/' in g['url'],g['url'])):
        if role(row)!='campaign':continue
        match=known.get(unquote(row['url']).rstrip('/'))
        options=[g for g in games+canonical if relates(row,g)]
        if match or len(options)==1:
            target=match or options[0]
            row['duplicateOf']=target.get('id') or target['url']
        else:canonical.append(row)
    for row in sorted(rows,key=lambda g:role(g)=='winner'):
        if role(row)=='campaign':continue
        match=known.get(unquote(row['url']).rstrip('/'))
        options=[g for g in games+canonical if relates(row,g)]
        if not match and not options and role(row)=='winner':
            linked={g['relatedTo'] for g in rows if g.get('relatedTo') and role(g)=='rules' and relates(row,g)}
            options=[g for g in games+canonical if (g.get('id') or g['url']) in linked]
        if match or len(options)==1:
            target=match or options[0]
            row['relatedTo']=target.get('id') or target['url']


def publisher_fields(url,blocks):
    """Extract short participation and prize passages on publisher detail pages."""
    host=urlsplit(url).hostname
    if host not in PROFILES:return {}
    patterns={
        'tikves.com.mk':r'148811|Tikves Winery|фискалната сметка',
        'ramstore.com.mk':r'рамстор клуб|рамстор картичка|фискална сметка|регистрирај',
        'pivaraskopje.com.mk':r'под капач|внеси го кодот|испрати го кодот',
        'stb.com.mk':r'трансакци|плаќањ|платежн[аи] картичк',
        'vero.com.mk':r'веро клуб|веро картичка|фискална сметка',
        'evropa.com.mk':r'производ[и]? на европа|испрати|регистрирај',
    }
    out={}
    for block in blocks:
        line=" ".join(block.split())
        if not 20<=len(line)<=450:continue
        if re.search(r'добитници|лични податоци|извлечен|@',line,re.I):continue
        if re.search(patterns[host],line,re.I) and re.search(
            r'купи|пријав|учеств|испрат|регистрира|трансакци|внеси|плати',line,re.I):
            out.setdefault('entry',line)
        if re.search(r'главна(та)? (?:парична )?награда|наградите се',line,re.I):
            out.setdefault('prize',line)
    return out
