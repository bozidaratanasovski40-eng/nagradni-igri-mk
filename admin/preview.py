"""Build a private review snapshot outside public/ for a private preview only."""
import json
from pathlib import Path
import sys

root=Path(__file__).resolve().parents[1]
dest=Path(sys.argv[1]).resolve()
if dest.is_relative_to(root):
    raise ValueError('Keep the snapshot outside the project')
state={'live':False,'push':False,'suggestions':{}}
for key,name in dict(games='public/campaigns',brands='public/brands',leads='public/discoveries',pending='admin/pending',stats='admin/stats',decisions='admin/decisions',coverage='admin/coverage').items():
    state[key]=json.loads((root/(name+'.json')).read_text())
snapshot=json.dumps(state,ensure_ascii=False).replace('<',r'\u003c')
dest.write_text((root/'admin/index.html').read_text().replace('<script type="module">','<script id="snapshot" type="application/json">'+snapshot+'</script><script type="module">'))
