"""Discover Macedonian promotion announcements and keep evidence for review."""
import json
from catalog import profile, publisher_fields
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
from urllib.request import Request
from reliability import retry_open as urlopen
from augment import dynamic, sitemap
from http.client import HTTPException
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree as ET

BRANDS = json.loads(Path("public/brands.json").read_text())
BRANDS = [b for b in BRANDS if not b.get("paused")]
DIRECTORY = "https://nagradnaigra.net/mk/severna-makedonija"
ALTERNATE={url for b in BRANDS for url in b.get("alternates",[])}
DIRECT={b["website"] for b in BRANDS if b.get("website") and not b.get("indexOnly")} | ALTERNATE
SECONDARY={url for b in BRANDS if b.get("alternateType")=="news" for url in b.get("alternates",[])}
INTERNATIONAL={b["website"] for b in BRANDS if b.get("scope")=="international"}
INDEX_ONLY={b["website"] for b in BRANDS if b.get("indexOnly")}
INTERNATIONAL_HOSTS={urlsplit(s).hostname for s in INTERNATIONAL}
INTERNATIONAL_HOSTS.update(urlsplit(s).hostname for s in ALTERNATE
                           if not urlsplit(s).hostname.endswith(".mk"))
SITES = sorted(DIRECT | {DIRECTORY, "https://dinevsnacks.com/", "https://verna.mk/"})
TRUSTED = {urlsplit(url).hostname for url in SITES} | {"vitaminka.company"}
PHRASES = [
    ("наградна игра", "nagradna igra", "giveaway", "lojë shpërblyese"),
    ("наградуваме", "подаруваме", "купи и освои", "собирај и добиј"),
    ("скенирај и освои", "освој патување", "освој автомобил", "пријави сметка"),
    ("kupi i osvoi", "nagraduvame", "skeniraj i osvoi", "podaruvame"),
    ("fito dhurata", "blej dhe fito", "skano dhe fito", "lojë shpërblyese"),
]
PROMO = re.compile(
    r"наградн|наградува|nagradn|nagraduva|giveaway|shp[eë]rblyese|prize.game|"
    r"осво[иј]|osvo[ij]|подаруваме|podaruvame|собирај и добиј|пријави сметка|"
    r"fito dhurata|(?:blej|skano) dhe fito", re.I)
WARNING = re.compile(r"лажн[аио]|la[zž]n[aio]|izmama|измама|fake giveaway|измамничк|mashtrim", re.I)
WINNERS = re.compile(r"добитни|dobitni|winners|извлечени|ја додели|dodeli", re.I)
LOCAL = re.compile(r"македони|скопје|makedoni|macedoni|maqedoni|skopje|\.mk\b",re.I)
AGENT = "DobivkaMonitor/1.0"
ERRORS = (HTTPException, LookupError, OSError, ValueError, ET.ParseError)


def canonical(url):
    p = urlsplit(url)
    if p.scheme != "https" or not p.hostname or p.username or p.password:
        return ""
    query = [(k,v) for k,v in parse_qsl(p.query,keep_blank_values=True)
             if not k.startswith("utm_") and k not in {"fbclid","gclid"}]
    return urlunsplit(("https",p.netloc.lower(),p.path or "/",urlencode(query),""))


def read(url):
    with urlopen(Request(quote(url,safe=":/%&=?+"),headers={"User-Agent":AGENT}),timeout=18 if urlsplit(url).hostname=="crosig.mk" else 8) as response:
        cap=6_000_000 if urlsplit(url).hostname=="smoki.rs" else 3_000_000
        data=response.read(cap+1)
        if len(data)>cap: raise ValueError("response too large")
        return data.decode(response.headers.get_content_charset() or "utf-8",errors="replace")


@lru_cache(maxsize=384)
def policy(origin):
    robot = RobotFileParser()
    robot.lines=[]
    try:
        robot.lines=read(origin+"/robots.txt").splitlines()
        robot.parse(robot.lines)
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
            variants=(a.get("data-srcset") or a.get("srcset") or "").split(",")
            largest=variants[-1].split()[0] if variants[-1].strip() else ""
            src = a.get("data-src") or a.get("data-lazy-src") or largest or a.get("src")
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


def alternatives(words):
    return "(" + " OR ".join(f'"{word}"' for word in words) + ")"


def publisher_news(xml,host):
    # Google News redirects point to Google. Check the actual publisher in <source>.
    for item in ET.fromstring(xml).findall(".//item"):
        origin=item.find("source")
        if origin is None: continue
        site=urlsplit(origin.get("url","")).hostname or ""
        if site.removeprefix("www.")!=host.removeprefix("www."): continue
        link=item.findtext("link") or ""
        if urlsplit(link).hostname in {site,host,"news.google.com"}:
            yield link,item.findtext("title") or ""


def tasks():
    jobs=[("website",url,"") for url in SITES]
    jobs.extend(("index",url,"") for url in sorted(INDEX_ONLY))
    queries = [alternatives(group) + " Македонија" for group in PHRASES[:-1]]
    queries.append(alternatives(PHRASES[-1]) + " Maqedoni")
    paid=set(queries)
    for brand in BRANDS:
        names = alternatives([brand["name"], *brand["aliases"]])
        terms = f'{names} {alternatives((*PHRASES[0], "освои", "подаруваме", "fito dhurata"))} Македонија'
        queries.append(terms)
        if brand.get("website") and brand.get("paidSearch",True): paid.add(terms)
        for host in ("facebook.com", "instagram.com"):
            social_query = f"site:{host} {terms}"
            params = urlencode({"format": "rss", "q": social_query})
            jobs.append(("Bing RSS", "https://www.bing.com/search?" + params, social_query))
    for host in ("instagram.com","facebook.com"):
        q=f'site:{host} ("наградна игра" OR giveaway) Македонија'
        queries.append(q)
        paid.add(q)
        jobs.append(("Bing RSS","https://www.bing.com/search?"+urlencode({"format":"rss","q":q}),q))
    for q in queries:
        params={"q":q+" when:90d","hl":"mk","gl":"MK","ceid":"MK:mk"}
        jobs.append(("Google News","https://news.google.com/rss/search?"+urlencode(params),q))
        if os.getenv("SERPER_API_KEY") and q in paid:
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
        if (source in INTERNATIONAL or urlsplit(url).hostname in INTERNATIONAL_HOSTS) and not LOCAL.search(title+" "+unquote(url)):
            return
        if source in SECONDARY:
            names=[term for b in BRANDS if source in b.get("alternates",[]) for term in [b["name"],*b["aliases"]]]
            if not any(name.casefold() in (title+" "+path).casefold() for name in names): return
        if source==DIRECTORY:
            if urlsplit(url).hostname!="nagradnaigra.net" or not path.startswith("/promocija/"): return
        elif not (PROMO.search(title+" "+path) or profile(urlsplit(source).hostname,url)): return
        if channel=="website" and profile(urlsplit(source).hostname,url):
            channel="publisher profile"
            if not title: title=path.rstrip("/").split("/")[-1].replace("-"," ")
        if WARNING.search(title+" "+path): return
        if kind=="Bing RSS" and query.startswith("site:") and not social(url): return
        if query and re.search(r"macedonia new life church|north minneapolis|toys for tots|turkey giveaway",title,re.I):return
        if query and not LOCAL.search(title+" "+url) and not any(
                re.search(r"(?<!\w)"+re.escape(name)+r"(?!\w)", title, re.I)
                for b in BRANDS for name in [b["name"], *b["aliases"]]): return
        result["candidates"][url]={"title":title,"channel":social(url) or channel,
            "kind":"result" if WINNERS.search(title+" "+path) else "announcement"}
    try:
        if kind=="index":
            result["indexOnly"]=True
        elif kind=="website":
            html=allowed(source)
            page=Page(source); page.feed(html)
            page.listing=True
            rendered=dynamic(source,html,AGENT,policy("https://"+urlsplit(source).netloc),page)
            if rendered!=html:
                extra=Page(source); extra.feed(rendered)
                page.links.update(extra.links)
                page.feeds.extend(extra.feeds)
                result["rendered"]=True
            result["linkCount"]=len(page.links)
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
    except ERRORS as exc:
        result["error"]=str(exc)
    if kind=="website" and not result["candidates"] and source!=DIRECTORY and not any(
            x in result.get("error","") for x in ("403","429","robots","TLS","SSL","timed out")):
        origin="https://"+urlsplit(source).netloc
        try:
            policy(origin)
            for path in ["/feed/", "/sitemap.xml"]:
                try:
                    if path=="/feed/":
                        for url,title in xml_links(allowed(origin+path)):
                            if urlsplit(url).hostname==urlsplit(source).hostname:
                                add(url,title,"RSS fallback")
                    else:
                        links=sitemap(allowed(origin+path),urlsplit(source).hostname)
                        for link in links:
                            if len(result["candidates"])>=6: break
                            add(link,unquote(urlsplit(link).path).strip("/").split("/")[-1].replace("-"," "),"sitemap")
                    if result["candidates"]: break
                except ERRORS as exc:
                    result["warnings"].append(str(exc))
        except ERRORS:
            pass
    if kind=="index" or (kind=="website" and ("error" in result or result.get("linkCount")==0) and not result["candidates"]):
        host=urlsplit(source).hostname
        q=f'site:{host} ("наградна игра" OR "добитници" OR "nagradna igra") Македонија'
        try:
            feed=read("https://www.bing.com/search?"+urlencode({"format":"rss","q":q}))
            for link,title in xml_links(feed):
                if urlsplit(link).hostname==host: add(link,title,"publisher index")
            result["fallback"]="publisher index"
            result["indexMatches"]=len(result["candidates"])
        except ERRORS as exc:
            result["warnings"].append(str(exc))
            result["indexError"]=str(exc)
        if not result["candidates"]:
            try:
                news=read("https://news.google.com/rss/search?"+urlencode({"q":q,"hl":"mk","gl":"MK","ceid":"MK:mk"}))
                for link,title in publisher_news(news,host):
                    add(link,title,"publisher news")
                result["newsChecked"]=True
            except ERRORS as exc:
                result["warnings"].append(str(exc))
    if kind=="Google News" and "error" in result:
        fallback="https://www.bing.com/search?"+urlencode({"format":"rss","q":query})
        backup=inspect(("Bing RSS",fallback,query))
        result["candidates"].update(backup["candidates"])
        result["fallback"]="failed" if "error" in backup else "Bing RSS"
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
    parser=Page(url); parser.feed(text)
    text=dynamic(url,text,AGENT,policy("https://"+p.netloc),parser)
    article=Article()
    article.feed(text); article.flush()
    parser=Page(url); parser.feed(text)
    rules=[link for link,label in parser.links.items() if urlsplit(link).hostname==p.hostname and link!=url and
           re.search(r"правила|pravila|terms|официјални услови",label+" "+unquote(urlsplit(link).path),re.I)]
    article.campaign_links = [link for link,label in parser.links.items()
        if link!=url and urlsplit(link).hostname==p.hostname and
        re.search(r'правила|услови за учество|види ја играта|детали за играта|campaign rules|pravil[a]', label,re.I)][:8]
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
        if not article and re.search(r"\.(png|jpe?g|webp)$",urlsplit(url).path,re.I): result["dateMethod"]="image"
        if getattr(article,'campaign_links',None):result['campaignLinks']=article.campaign_links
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
        if result.get("kind")!="result":
            for field,value in publisher_fields(url,blocks).items():
                result.setdefault(field,value)
        if not result.get("prize"):
            prizes=[b for b in blocks if 10<len(b)<240 and re.search(
                r"(?:главна|парична|прва) награда.{0,60}\d[\d. ]+\s*(?:денари|ден\.|МКД)",b,re.I)]
            if prizes: result["prize"]="; ".join(prizes[:5])
        dates=period([heading]+blocks)
        if not dates and article:
            from reviewed_dates import explicit_dates
            parsed=explicit_dates(getattr(article,"content",None) or blocks)
            if parsed.get("end"): dates=parsed
        if not dates and result.get("kind")!="result" and PROMO.search(heading+" "+unquote(urlsplit(url).path)):
            result["reviewText"]="\n".join(b for b in blocks if re.search(
                r"правила|трае|период|учеств|награда|пријав|извлек|рок|денари",b,re.I))[:6000]
        if dates:
            result.update(dates,dateSource=url)
            # A rules attachment may give a more precise closing time.
            if not rules or dates.get("endTime"): return result
        if not article: return result
        if not (PROMO.search(heading+" "+unquote(urlsplit(url).path)) or "/prize_game/" in url): return result
        attachments = sorted(rules, key=lambda u: not urlsplit(u).path.lower().endswith(".pdf"))
        for rule in attachments[:2]:
            try:
                _, _, rule_blocks = read_detail(rule)
                rule_dates = period(rule_blocks)
                if not dates and not rule_dates and result.get("kind")!="result":
                    result["reviewText"]=" ".join(rule_blocks)[:6000]
                if rule_dates and not dates:
                    for field,value in publisher_fields(url,rule_blocks).items():
                        result.setdefault(field,value)
                if not rule_dates: continue
                if dates:
                    if rule_dates.get("end") != dates.get("end"): continue
                    if dates.get("start") and rule_dates.get("start") not in (None,dates["start"]): continue
                    if not rule_dates.get("endTime"): continue
                return {**result, **rule_dates, "dateSource": rule}
            except (*ERRORS, subprocess.SubprocessError):
                continue
        if dates: return result
        for image, alt in list(article.images.items())[:2]:
            try:
                dates = period([alt])
                if not dates:
                    _, _, captions = read_detail(image)
                    dates = period(captions)
                if dates:
                    return {**result, **dates, "dateSource": image,"dateMethod":"image"}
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


def organizer_queue(items):
    """Surface leads for manual verification. Never crawl an inferred domain."""
    known = {name.casefold() for b in BRANDS for name in [b["name"], *b["aliases"]]}
    known_hosts = {host.removeprefix("www.") for host in TRUSTED}
    leads = {}
    for item in items:
        url = item["url"]
        text = item.get("pageTitle") or item["title"]
        if WARNING.search(text) or item.get("kind") == "result":
            continue
        host = urlsplit(url).hostname.removeprefix("www.")
        match = re.search(
            r"(?:организатор(?:от)?(?: на (?:наградната )?игра(?:та)?)? (?:е|:)|"
            r"организатор:|во организација на|организирана од|organizuar nga)\s*"
            r"[„“\"]?([^,;:\n”\"]{3,55})(?=[,;:\n”\"]|$)",
            text + "\n" + item.get("entry", ""), re.I)
        name = match[1].strip() if match else ""
        if name and name.casefold() in known:
            continue
        if not name and (host in known_hosts or social(url) or host == "news.google.com"):
            continue
        key = name.casefold() or host
        lead = leads.setdefault(key, {"possibleOrganizer": name or None,
            "sourceHost": host, "evidence": {}, "status": "needs review"})
        lead["evidence"][url] = text[:220]
    return sorted(leads.values(), key=lambda lead: -len(lead["evidence"]))


if __name__=="__main__":
    jobs=tasks()
    games=json.loads(Path("public/campaigns.json").read_text())
    with ThreadPoolExecutor(max_workers=8) as pool:
        report={job[1]:r for job,r in zip(jobs,pool.map(inspect,jobs))}
        for source in SITES:
            row=report[source]
            if row.get("error"):
                print("Access:",source,row["error"],"indexed leads:",len(row["candidates"]),flush=True)
        urls=sorted({url for row in report.values() for url in row["candidates"]})
        checks=dict(zip(urls,pool.map(check,urls)))
        audits={g["id"]:r for g,r in zip(games,pool.map(audit,games))}
    history = json.loads(Path("public/discoveries.json").read_text())
    for row in report.values():
        for url, item in list(row["candidates"].items()):
            item.update(checks[url])
            if WARNING.search(item.get("pageTitle", "")):
                del row["candidates"][url]
                continue
            history.append({**item, "url": url})
    queue = organizer_queue(history)
    Path("organizers.json").write_text(json.dumps(queue, ensure_ascii=False, indent=2))
    print(f"{len(queue)} organizer leads for review.")
    for path,data in [("review.json",report),("date-checks.json",audits)]:
        Path(path).write_text(json.dumps(data,ensure_ascii=False,indent=2))
    print(f"{len(BRANDS)} brands; {len(urls)} candidate URLs; {sum('error' in r for r in report.values())} source errors.")
    print("Google web search enabled:",bool(os.getenv("SERPER_API_KEY")))
    raise SystemExit(int(all("error" in row for row in report.values())))
