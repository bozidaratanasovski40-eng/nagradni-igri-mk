"""Publish only fingerprints of explicitly identified winning entry codes."""
import hashlib
import re
import unicodedata

LABEL = re.compile(r'(?<!\w)(?:добитен код|код на добитникот|добитнички код|код за учество|winning code|kodi fitues)\s*[:#–-]?\s*([a-z0-9][a-z0-9-]{3,39})(?![\w./-])', re.I)
HEADER = re.compile(r'(?:добитни кодови|добитнички кодови|winning codes|kodet fituese)\s*:?', re.I)

def fingerprints(blocks):
    values = set()
    column = False
    for line in blocks:
        text = unicodedata.normalize('NFKC', line).strip()
        if HEADER.fullmatch(text):
            column = True
            continue
        if column and re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]{3,39}', text):
            values.add(text.upper())
        else:
            column = False
            values.update(m.group(1).upper() for m in LABEL.finditer(text))
    return sorted(hashlib.sha256(v.encode()).hexdigest() for v in values
                  if re.search('[0-9]',v) and not v.endswith('-'))[:5000]

def attach(rows):
    from discover import TRUSTED, read_detail
    from urllib.parse import urlsplit
    for row in rows:
        row.pop('winnerHashes', None)
        if row.get('kind')!='result' or row.get('duplicateOf') or not row.get('relatedTo'):
            continue
        url=row['url']
        if urlsplit(url).hostname not in TRUSTED:
            continue
        try:
            _, _, blocks = read_detail(url)
            codes = fingerprints(blocks)
            if codes:
                row['winnerHashes']=codes
        except Exception as error:
            print('Winner list unavailable', row['source'], type(error).__name__)
