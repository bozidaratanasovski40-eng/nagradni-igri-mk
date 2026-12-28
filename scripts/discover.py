"""Discover Macedonian promotion announcements and keep evidence for review."""
import json
from media import pdf_blocks, recognize
import os
import subprocess
from periods import Article, period, WINNER
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qsl, quote, unquote, urlencode, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree as ET

BRANDS = json.loads(Path("public/brands.json").read_text())
DIRECTORY = "https://nagradnaigra.net/mk/severna-makedonija"
SITES = sorted({b["website"] for b in BRANDS} | {DIRECTORY, "https://dinevsnacks.com/", "https://verna.mk/"})
TRUSTED = {urlsplit(url).hostname for url in SITES} | {"vitaminka.company"}
PROMO = re.compile(r"наградн|наградува|nagradn|giveaway|shpërblyese|prize.game|освој|osvoj", re.I)
WINNERS = re.compile(r"добитни|dobitni|winners|извлечени|ја додели|dodeli", re.I)
LOCAL = re.compile(r"македони|скопје|makedoni|macedoni|maqedoni|skopje|\.mk\b",re.I)
AGENT = "DobivkaMonitor/1.0"
ERRORS = (OSError, ValueError, ET.ParseError)


def canonical(url):
    p = urlsplit(url)
    if p.scheme != "https" or not p.hostname or p.username or p.password:
        return ""
    query = [(k,v) for k,v in parse_qsl(p.query,keep_blank_values=True)
             if not k.startswith("utm_") and k not in {"fbclid","gclid"}]
    return urlunsplit(("https",p.netloc.lower(),p.path or "/",urlencode(query),""))


def read(url):
    with urlopen(Request(quote(url,safe=":/%&=?+"),headers={"User-Agent":AGENT}),timeout=8) as response:
        data = response.read(3_000_001)
        if len(data)>3_000_000: raise ValueError("response too large")
        return data.decode(response.headers.get_content_charset() or "utf-8",errors="replace")


@lru_cache(maxsize=128)
def policy(origin):
    robot = RobotFileParser()
    try: robot.parse(read(origin+"/robots.txt").splitlines())
    except HTTPError as exc:
        if exc.code != 404: raise
        robot.parse([])
    return robot


def allowed(url):
    p=urlsplit(url)
    if not policy(p.scheme+"://"+p.netloc).can_fetch(AGENT,url):
        raise ValueError("disallowed by robots.txt")
    return read(url)


class Page(HTMLParser):
    def __init__(self,url):
        super().__init__()
        self.url,self.href,self.label=url,"",[]
        self.links,self.feeds,self.words={},[],[]
        self.hidden=0
        self.images=[]

    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag in ("style","script"): self.hidden+=1
        if tag == "img" and not self.hidden:
            alt = a.get("alt") or ""
            if self.href and alt:
                self.label.append(alt)
            src = a.get("data-src") or a.get("data-lazy-src") or a.get("src")
            if src and not re.search("logo|icon|avatar", src + alt, re.I):
                self.images.append((src, alt))
        if tag == "meta" and a.get("property") == "og:image" and a.get("content"):
            self.images.insert(0, (a["content"], ""))
        if tag=="a":
            self.href=canonical(urljoin(self.url,a.get("href") or ""))
            self.label=[]
        if tag=="link" and a.get("type") in {"application/rss+xml","application/atom+xml"}:
            self.feeds.append(urljoin(self.url,a.get("href") or ""))

    def handle_data(self,data):
        if self.hidden: return
        self.words.append(data)
        if self.href: self.label.append(data)

    def handle_endtag(self,tag):
        if tag in ("style","script"): self.hidden=max(0,self.hidden-1)
        if tag=="a" and self.href:
            self.links[self.href]=" ".join(" ".join(self.label).split()) or self.links.get(self.href, "")
            self.href=""


def xml_links(xml):
    root=ET.fromstring(xml)
    for item in root.findall(".//item")+root.findall("{*}entry"):
        link=item.find("{*}link")
        if link is not None:
            yield link.get("href") or link.text or "",item.findtext("{*}title","")


def tasks():
    jobs=[("website",url,"") for url in SITES]
    queries=['"наградна игра" Македонија','"lojë shpërblyese" Maqedoni']
    for brand in BRANDS:
        names = " OR ".join(f'"{name}"' for name in [brand["name"], *brand["aliases"]])
        terms = f'({names}) ("наградна игра" OR "nagradna igra" OR giveaway) Македонија'
        queries.append(terms)
        for host in ("facebook.com", "instagram.com"):
            social_query = f"site:{host} {terms}"
            params = urlencode({"format": "rss", "q": social_query})
            jobs.append(("Bing RSS", "https://www.bing.com/search?" + params, social_query))
    for host in ("instagram.com","facebook.com"):
        q=f'site:{host} ("наградна игра" OR giveaway) Македонија'
        queries.append(q)
        jobs.append(("Bing RSS","https://www.bing.com/search?"+urlencode({"format":"rss","q":q}),q))
    for q in queries:
        params={"q":q+" when:90d","hl":"mk","gl":"MK","ceid":"MK:mk"}
        jobs.append(("Google News","https://news.google.com/rss/search?"+urlencode(params),q))
        if os.getenv("SERPER_API_KEY"):
            jobs.append(("Google","Google: "+q,q))
    return jobs


def social(url):
    host=urlsplit(url).hostname or ""
    return next((h for h in ("facebook.com","instagram.com") if host==h or host.endswith("."+h)),"")


def inspect(job):
    kind,source,query=job
    result={"candidates":{},"warnings":[]}
    def add(raw,title,channel):
        url=canonical(raw)
        if not url or url==source: return
        path=unquote(urlsplit(url).path)
        if re.search(r"/(?:nagradni-igri|prize-games)(?:/page/\d+)?/?$", path, re.I): return
        if source==DIRECTORY:
            if urlsplit(url).hostname!="nagradnaigra.net" or not path.startswith("/promocija/"): return
        elif not PROMO.search(title+" "+path): return
        if re.search(r"лажн[аио]|la[zž]n[aio]|izmama|измама|fake giveaway|измамничк", title+" "+path, re.I): return
        if kind=="Bing RSS" and not social(url): return
        if query and not LOCAL.search(title+" "+url) and not any(name.casefold() in title.casefold() for b in BRANDS for name in [b["name"], *b["aliases"]]): return
        result["candidates"][url]={"title":title,"channel":social(url) or channel,
            "kind":"result" if WINNERS.search(title+" "+path) else "announcement"}
    try:
        if kind=="website":
            page=Page(source); page.feed(allowed(source))
            for url,title in page.links.items(): add(url,title,kind)
            hubs = [link for link in page.links if urlsplit(link).hostname == urlsplit(source).hostname
                    and link != source and re.search(r"/(novosti|news|promocii|promotions|nagradni-igri|prize-games|новости|промоции|наградни-игри)/?$", unquote(urlsplit(link).path), re.I)]
            for hub in hubs[:2]:
                try:
                    listing = Page(hub)
                    listing.feed(allowed(hub))
                    for link, title in listing.links.items():
                        add(link, title, kind)
                except ERRORS as exc:
                    result["warnings"].append(str(exc))
            for rss in dict.fromkeys(page.feeds[:2] if source!=DIRECTORY else []):
                if urlsplit(rss).hostname!=urlsplit(source).hostname: continue
                try:
                    for url,title in xml_links(allowed(rss)): add(url,title,"RSS")
                except ERRORS as exc: result["warnings"].append(str(exc))
        elif kind=="Google":
            request=Request("https://google.serper.dev/search",data=json.dumps({"q":query,"gl":"mk","num":10}).encode(),
                headers={"X-API-KEY":os.environ["SERPER_API_KEY"],"Content-Type":"application/json"})
            with urlopen(request,timeout=12) as response:
                for hit in json.load(response).get("organic",[]):
                    add(hit.get("link",""), hit.get("title","")+" "+hit.get("snippet",""),kind)
        else:
            for url,title in xml_links(read(source)): add(url,title,kind)
    except ERRORS as exc: result["error"]=str(exc)
    return result


def read_detail(url):
    """Read approved HTML or a text PDF, using the publisher's robots policy."""
    p=urlsplit(url)
    if not policy(p.scheme+"://"+p.netloc).can_fetch(AGENT,url): raise ValueError("robots")
    with urlopen(Request(quote(url,safe=":/%&=?+"),headers={"User-Agent":AGENT}),timeout=9) as r:
        data=r.read(7_000_001)
        if len(data)>7_000_000: raise ValueError("oversized source")
        if data.startswith(b"%PDF-"):
            return None, [], pdf_blocks(data)
        if r.headers.get_content_type().startswith("image/"):
            return None, [], [recognize(data)]
        text=data.decode(r.headers.get_content_charset() or "utf-8",errors="replace")
    article=Article()
    article.feed(text); article.flush()
    parser=Page(url); parser.feed(text)
    rules=[link for link,label in parser.links.items() if urlsplit(link).hostname==p.hostname and link!=url and
           re.search(r"правила|pravila|terms|официјални услови",label+" "+unquote(urlsplit(link).path),re.I)]
    article.images = {}
    for src, alt in parser.images:
        image = canonical(urljoin(url, src))
        if image and urlsplit(image).hostname == p.hostname:
            article.images[image] = alt or article.images.get(image, "")
    return article,rules,article.main or article.content


def check(url):
    if urlsplit(url).hostname not in TRUSTED: return {"check":"unconfirmed"}
    try:
        article,rules,blocks=read_detail(url)
        heading=(article.heading.strip() or article.title.strip()) if article else ""
        result={"check":"page mentions promotion" if PROMO.search(" ".join(blocks)) else "unconfirmed"}
        if heading: result["pageTitle"]=heading[:220]
        if WINNER.search(heading): result["kind"]="result"
        # Directory lists and generic category pages can contain several unrelated periods.
        if urlsplit(url).path.rstrip("/").split("/")[-1].lower() in {"nagradni-igri","prize-games","novosti"}: return result
        if urlsplit(url).hostname=="nagradnaigra.net":
            split=next((i for i,b in enumerate(blocks) if re.search(r"Druge aktivne promocije|Други активни промоции",b,re.I)),len(blocks))
            blocks=blocks[:split]
            rules=[]
            article.images = {}
        for label,value in zip(blocks, blocks[1:]):
            field={"kako učestvovati":"entry","како се учествува":"entry",
                   "како да учествувате":"entry","nagrade":"prize","награди":"prize"}.get(label.strip(" ?:").lower())
            if field and 10<len(value)<1000: result[field]=value
        dates=period([heading]+blocks)
        if dates: return {**result,**dates,"dateSource":url}
        if not article: return result
        if not (PROMO.search(heading+" "+unquote(urlsplit(url).path)) or "/prize_game/" in url): return result
        attachments = sorted(rules, key=lambda u: not urlsplit(u).path.lower().endswith(".pdf"))
        for rule in attachments[:2]:
            try:
                _, _, rule_blocks = read_detail(rule)
                dates = period(rule_blocks)
                if dates:
                    return {**result, **dates, "dateSource": rule}
            except (*ERRORS, subprocess.SubprocessError):
                continue
        for image, alt in list(article.images.items())[:2]:
            try:
                dates = period([alt])
                if not dates:
                    _, _, captions = read_detail(image)
                    dates = period(captions)
                if dates:
                    return {**result, **dates, "dateSource": image}
            except (*ERRORS, subprocess.SubprocessError):
                continue
        return result
    except (*ERRORS,subprocess.SubprocessError):return {"check":"unavailable"}


def audit(game):
    url=game["url"]
    if url.lower().endswith(".pdf"): return {"source":url,"result":"manual PDF check"}
    try:
        page=Page(url); page.feed(allowed(url))
        text=" ".join(" ".join(page.words).split())
        y,m,d=map(int,game["end"].split("-"))
        month="јануари февруари март април мај јуни јули август септември октомври ноември декември".split()[m-1]
        match=re.search(rf"(?<!\d)0?{d}(?:[./-]0?{m}[./-]|\s+{month}\s+){y}(?!\d)",text,re.I)
        return {"source":url,"result":"deadline mentioned" if match else "review deadline",
                "excerpt":text[max(0,match.start()-60):match.end()+60] if match else None}
    except ERRORS as exc: return {"source":url,"result":"source unavailable","error":str(exc)}


if __name__=="__main__":
    jobs=tasks()
    games=json.loads(Path("public/campaigns.json").read_text())
    with ThreadPoolExecutor(max_workers=8) as pool:
        report={job[1]:r for job,r in zip(jobs,pool.map(inspect,jobs))}
        urls=sorted({url for row in report.values() for url in row["candidates"]})
        checks=dict(zip(urls,pool.map(check,urls)))
        audits={g["id"]:r for g,r in zip(games,pool.map(audit,games))}
    for row in report.values():
        for url,item in row["candidates"].items(): item.update(checks[url])
    for path,data in [("review.json",report),("date-checks.json",audits)]:
        Path(path).write_text(json.dumps(data,ensure_ascii=False,indent=2))
    print(f"{len(BRANDS)} brands; {len(urls)} candidate URLs; {sum('error' in r for r in report.values())} source errors.")
    print("Google web search enabled:",bool(os.getenv("SERPER_API_KEY")))
    raise SystemExit(int(all("error" in row for row in report.values())))
