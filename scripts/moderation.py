"""Only refresh published URLs. Hold new links and uncertain dates for review."""
import re

CLOSED = re.compile(r'^(?:заврши(?:ла)? (?:наградн|играта)|наградната игра (?:е завршена|заврши)|последно извлекување)',re.I)

def split(rows, published, decisions):
    visible, queue = [], []
    for row in rows:
        url = row['url']
        action = decisions.get(url)
        if action == 'finished':
            row.update(archived=True,kind='announcement')
            row.pop('reviewReason',None)
        elif action == 'winner':
            row.update(kind='result')
        elif action:
            continue
        elif url not in published or (not row.get('end') and row.get('kind')!='result'
                and not row.get('relatedTo') and not row.get('archiveGame')):
            if any(CLOSED.search(row.get(k,'').strip()) for k in ('title','pageTitle')):
                row['suggestedStatus']='finished'
            queue.append(row)
            continue
        visible.append(row)
    return visible,queue
