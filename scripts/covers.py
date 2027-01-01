"""Cache small campaign images independently of the deadline and OCR checks."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import Request
from reliability import retry_open as urlopen

from PIL import Image, ImageOps
from discover import AGENT, TRUSTED, Page, canonical, policy

OUTPUT = Path("public/covers")
FEED = Path("public/discoveries.json")
IGNORE = re.compile(r"logo|icon|avatar|placeholder|sprite|flag-|favicon|tracking|default[-_](og|image)|oblaci-big|mazi-meni|/img/nav\d", re.I)


class Gallery(Page):
    def __init__(self, url):
        super().__init__(url)
        self.photos = []
        self.logos = []
        self.main = 0
        self.related = False

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        a = dict(attrs)
        if tag in ("article", "main"):
            self.main += 1
        if self.related or self.hidden:
            return
        if tag == "link" and "icon" in (a.get("rel") or "").lower():
            self.logos.append((2 if "apple" in a["rel"] else 1, a.get("href")))
        if tag == "meta" and (a.get("property") or a.get("name")) in ("og:image", "og:image:secure_url", "twitter:image"):
            self.photos.append((8, a.get("content")))
        if tag == "img":
            src = a.get("data-src") or a.get("data-lazy-src") or a.get("src")
            if re.search(r"logo", " ".join(a.get(k) or "" for k in ("src", "alt", "class", "id")), re.I):
                self.logos.append((3, src))
                return
            score = 5 if self.main else 1
            if "wp-post-image" in (a.get("class") or ""):
                score += 4
            if self.href and self.href != self.url:
                score -= 3
            self.photos.append((score, src))
        for src in re.findall(r"""background(?:-image)?\s*:[^;]*?url\(['"]?([^'")]+)""", a.get("style") or "", re.I):
            self.photos.append((4 if self.main else 2, src))

    def handle_endtag(self, tag):
        super().handle_endtag(tag)
        if tag in ("article", "main"):
            self.main = max(0, self.main - 1)

    def handle_data(self, data):
        super().handle_data(data)
        if not self.hidden and re.search("Други активни промоции|Druge aktivne promocije|Поврзани објави", data, re.I):
            self.related = True


def fetch(url):
    parts = urlsplit(url)
    if parts.hostname not in TRUSTED or not policy("https://" + parts.netloc).can_fetch(AGENT, url):
        raise ValueError("unapproved source")
    with urlopen(Request(quote(url, safe=":/%&=?+"), headers={"User-Agent": AGENT}), timeout=9) as response:
        data = response.read(8000001)
        if len(data) > 8000000:
            raise ValueError("large file")
        return response.headers.get_content_type(), data


def thumbnail(data):
    with Image.open(BytesIO(data)) as image:
        w, h = image.size
        if w*h > 24000000 or w < 240 or h < 125 or not 0.42 < w/h < 3.8:
            raise ValueError("unsuitable dimensions")
        image.thumbnail((800, 640))
        output = BytesIO()
        ImageOps.exif_transpose(image).save(output, "WEBP", quality=82)
        return output.getvalue()


def find(url):
    if urlsplit(url).path.lower().endswith(".pdf"):
        return []
    try:
        kind, data = fetch(url)
        if kind.startswith("image/"):
            return [(url, thumbnail(data))]
        page = Gallery(url)
        page.feed(data.decode(errors="replace"))
        candidates = {}
        for score, src in page.photos:
            if not src or score < 1 or IGNORE.search(src):
                continue
            link = canonical(urljoin(url, src))
            if link and urlsplit(link).hostname in TRUSTED:
                candidates[link] = max(score, candidates.get(link, 0))
        photos = []
        for link in sorted(candidates, key=candidates.get, reverse=True)[:5]:
            try:
                photos.append((link, thumbnail(fetch(link)[1])))
                if len(photos) == 2:
                    break
            except (OSError, ValueError, Image.DecompressionBombError):
                continue
        return photos
    except (OSError, ValueError, Image.DecompressionBombError):
        return []


def cache_image(data):
    name = sha256(data).hexdigest()[:24] + ".webp"
    path = OUTPUT / name
    path.write_bytes(data)
    return "covers/" + name


def company_logo(host):
    origin = "https://" + host + "/"
    gallery = Gallery(origin)
    try:
        gallery.feed(fetch(origin)[1].decode(errors="replace"))
    except (OSError, ValueError):
        pass
    links = {}
    for _, src in sorted(gallery.logos, key=lambda pair: -pair[0]):
        if src:
            link = canonical(urljoin(origin, src))
            if (urlsplit(link).hostname or "").removeprefix("www.") == host.removeprefix("www."):
                links[link] = None
    links[origin + "favicon.ico"] = None
    for link in list(links)[:6]:
        try:
            data = fetch(link)[1]
            with Image.open(BytesIO(data)) as image:
                if image.width * image.height > 8000000 or max(image.size) < 32:
                    continue
                image.thumbnail((420, 200))
                output = BytesIO()
                image.convert("RGBA").save(output, "WEBP", lossless=True)
                return cache_image(output.getvalue())
        except (OSError, ValueError, Image.DecompressionBombError):
            continue
    return None


def main():
    OUTPUT.mkdir(exist_ok=True)
    items = json.loads(FEED.read_text())
    games = json.loads(Path("public/campaigns.json").read_text())
    hosts = {urlsplit(item["url"]).hostname for item in items + games}
    hosts &= TRUSTED - {"nagradnaigra.net"}
    logos = json.loads(Path("public/logos.json").read_text())
    missing = sorted(host for host in hosts if not logos.get(host))
    with ThreadPoolExecutor(max_workers=6) as pool:
        for host, path in zip(missing, pool.map(company_logo, missing)):
            if path:
                logos[host] = path
    Path("public/logos.json").write_text(json.dumps(logos, indent=2, sort_keys=True) + "\n")
    for item in items:
        if IGNORE.search(item.get("bannerSource", "")):
            item.pop("banner", None)
            item.pop("bannerSource", None)
    urls = [item["url"] for item in items if not item.get("banner")]
    with ThreadPoolExecutor(max_workers=6) as pool:
        photos = dict(zip(urls, pool.map(find, urls)))
    # Site-wide social preview images often appear on unrelated posts.
    uses = defaultdict(set)
    for item in items:
        if item.get("banner"):
            uses[item["banner"]].add(item["url"].replace("/en/prize_game/", "/prize_game/"))
    for url, options in photos.items():
        for _, data in options:
            uses["covers/" + sha256(data).hexdigest()[:24] + ".webp"].add(url.replace("/en/prize_game/", "/prize_game/"))
    for item in items:
        for link, data in photos.get(item["url"], []):
            if len(uses["covers/" + sha256(data).hexdigest()[:24] + ".webp"]) > 2:
                continue
            item.update(banner=cache_image(data), bannerSource=link)
            break
    anniversary = next((i for i in items if "/21-godina-ramstor-" in i["url"] and i.get("banner")), None)
    for item in items:
        if anniversary and item["source"] == "ramstore.com.mk" and re.search(r"21 годин|21-vi-rodenden", item["title"] + item["url"], re.I):
            item.update(banner=anniversary["banner"], bannerSource=anniversary["bannerSource"])
    FEED.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n")
    print("Cached cover count:", sum("banner" in item for item in items))


if __name__ == "__main__":
    main()
