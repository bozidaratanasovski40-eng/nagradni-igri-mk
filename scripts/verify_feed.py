"""Audit reviewed URLs separately so discoveries cannot overwrite approved dates."""
from datetime import datetime
from zoneinfo import ZoneInfo
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
from discover import check, TRUSTED, urlsplit, read_detail
from reviewed_dates import explicit_dates, reviewed_state

def compare(game, evidence):
    fields = ('start','end','endTime')
    if evidence.get('check') == 'unavailable':
        return 'unavailable'
    if any(str(evidence[k])[:5 if k=='endTime' else 10] != str(game[k])[:5 if k=='endTime' else 10]
           for k in fields if game.get(k) and evidence.get(k)):
        return 'conflict'
    return 'deadline-match' if evidence.get('end') and evidence['end']==game.get('end') else 'unconfirmed'

def audit(game):
    url = game['url']
    try:
        evidence = check(url)
        state = compare(game, evidence)
        if state == 'unconfirmed' and not url.lower().endswith('.pdf'):
            article,_,blocks=read_detail(url)
            details=explicit_dates(getattr(article,'content',None) or blocks)
            if details.get('end'):
                evidence.update(details)
                state=compare(game,evidence)
            if details.get('ambiguousPeriod'):
                state='conflict'
    except Exception:
        state, evidence = 'unavailable', {}
    live=state
    state=reviewed_state(game,live,today)
    if state not in ('deadline-match','reviewed-archive'):
        print('::warning title=Campaign check::',game['id'],state)
    return dict(url=url, date=today, state=state, automated=live, observedEnd=evidence.get('end'), reviewedEnd=game.get('periodReview',{}).get('end'))

if __name__ == '__main__':
    today = datetime.now(ZoneInfo('Europe/Skopje')).date().isoformat()
    games = json.loads(Path('public/campaigns.json').read_text())
    # Only explicitly reviewed HTTPS publishers may augment the crawler allowlist.
    for g in games:
        if g['url'].startswith('https://'):
            TRUSTED.add(urlsplit(g['url']).hostname)
    with ThreadPoolExecutor(3) as pool:
        rows = list(pool.map(audit, games))
    Path('public/checks.json').write_text(json.dumps(rows, ensure_ascii=False, indent=2)+'\n')
