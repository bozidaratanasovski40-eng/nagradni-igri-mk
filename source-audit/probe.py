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
        return bool(p.links)
    except Exception as exc:
        print('SOURCE',url,str(exc)[:90],flush=True)
        return False

if __name__=='__main__':
    urls={u for b in BRANDS if b.get("scope") for u in [None if b.get("indexOnly") else b.get("website"),*b.get("alternates",[])] if u}
    def host_check(host):
        ok=[]
        for url in sorted(urls):
            if urlsplit(url).hostname==host:
                if inspect(url): ok.append(url)
        return ok
    with ThreadPoolExecutor(max_workers=10) as pool:
        reached={url for group in pool.map(host_check, sorted({urlsplit(u).hostname for u in urls})) for url in group}
    for brand in BRANDS:
        if brand.get('scope') and not reached.intersection([brand.get('website'),*brand.get('alternates',[])]):
            print('::warning title=Needs rendered or indexed search::',brand['name'])
