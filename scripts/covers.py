"""Cache small campaign images independently of the deadline and OCR checks."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import Request, urlopen

from PIL import Image, ImageOps
from discover import AGENT, TRUSTED, Page, canonical, policy

OUTPUT = Path("public/covers")
FEED = Path("public/discoveries.json")
IGNORE = re.compile(r"logo|icon|avatar|placeholder|sprite|flag-|favicon|tracking|default[-_](og|image)", re.I)


class Gallery(Page):
    def __init__(self, url):
        super().__init__(url)
        self.photos = []
        self.main = 0
        self.related = False

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        a = dict(attrs)
        if tag in ("article", "main"):
            self.main += 1
        if self.related or self.hidden:
            return
        if tag == "meta" and (a.get("property") or a.get("name")) in ("og:image", "og:image:secure_url", "twitter:image"):
            self.photos.append((8, a.get("content")))
        if tag == "img":
            src = a.get("data-src") or a.get("data-lazy-src") or a.get("src")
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


def main():
    OUTPUT.mkdir(exist_ok=True)
    items = json.loads(FEED.read_text())
    urls = [item["url"] for item in items]
    with ThreadPoolExecutor(max_workers=6) as pool:
        photos = dict(zip(urls, pool.map(find, urls)))
    # Site-wide social preview images often appear on unrelated posts.
    uses = defaultdict(set)
    for url, options in photos.items():
        for _, data in options:
            uses[data].add(url.replace("/en/prize_game/", "/prize_game/"))
    for item in items:
        for link, data in photos[item["url"]]:
            if len(uses[data]) > 2:
                continue
            name = sha256(data).hexdigest()[:24] + ".webp"
            (OUTPUT / name).write_bytes(data)
            item.update(banner="covers/" + name, bannerSource=link)
            break
    FEED.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n")
    print("Cached cover count:", sum("banner" in item for item in items))


if __name__ == "__main__":
    main()
