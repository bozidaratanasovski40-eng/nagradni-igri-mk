"""Check explicit entry clauses separately from draws, collection and appeal windows."""
import re
from periods import FULL, parse_date

CLAUSES = [
    re.compile(rf'наградната игра (?:ќе )?(?:започне|започнува|почнува) (?:од|на) ({FULL})\s*\.?\s*(?:година )?и (?:ќе )?трае до ({FULL})(?!\d)', re.I),
    re.compile(rf'период на траење на наградната игра\s*[:–-]?\s*({FULL})\s*[. ]*(?:до|[-–—])\s*({FULL})(?!\d)', re.I),
]


def explicit_dates(blocks):
    text=' '.join(' '.join(blocks).replace('\u200b','').split())
    matches=set()
    for clause in CLAUSES:
        for pair in clause.findall(text):
            try:
                start,end=map(parse_date,pair)
                if start<=end:
                    matches.add((start.isoformat(),end.isoformat()))
            except ValueError:
                continue
    if len(matches)==1:
        start,end=matches.pop()
        return dict(start=start,end=end,dateMethod='entry-clause')
    return {'ambiguousPeriod':True} if matches else {}


def reviewed_state(game,live,today):
    # Never convert a failed network request or a conflicting period to a live match.
    proof=game.get('periodReview',{})
    if live=='unconfirmed' and game.get('end','')<today and proof.get('reviewed') and all(
            game.get(k) and proof.get(k)==game[k] for k in ('start','end','url')):
        return 'reviewed-archive'
    return live
