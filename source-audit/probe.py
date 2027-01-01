"""Check public publisher pages under the same access rules as daily discovery."""
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit
import sys
sys.path.insert(0,'scripts')
from discover import allowed, BRANDS, Page

def inspect(url):
    try:
        html=allowed(url)
        p=Page(url)
        p.feed(html)
        print('SOURCE',url,'links',len(p.links),'bytes',len(html),flush=True)
    except Exception as exc:
        print('SOURCE',url,str(exc)[:90],flush=True)

if __name__=='__main__':
    urls={u for b in BRANDS if b.get("scope") for u in [None if b.get("indexOnly") else b.get("website"),*b.get("alternates",[])] if u}
    def host_check(host):
        for url in sorted(urls):
            if urlsplit(url).hostname==host:
                inspect(url)
    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(host_check, sorted({urlsplit(u).hostname for u in urls})))
