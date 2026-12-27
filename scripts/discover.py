"""Collect candidate links from a small editorial watchlist for manual review."""
import json
import re
import socket
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, unquote, urldefrag, urljoin, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

DIRECTORY = "https://nagradnaigra.net/mk/severna-makedonija"
SOURCES = [
    "https://www.nestle.mk/nagradni-igri", "https://vitaminka.com.mk/novosti/",
    "https://dobravoda.com.mk/", "https://dinevsnacks.com/",
    "https://www.kolidfoods.com/", DIRECTORY,
]
NEWS_QUERIES = [
    '"наградна игра" Македонија when:90d',
    '"наградува" Македонија when:90d',
    '"nagradna igra" Makedonija when:90d',
    '"lojë shpërblyese" Maqedoni when:90d',
]
AGENT = "DobivkaMonitor/0.1"
KEYWORDS = re.compile(r"наград|nagrad|giveaway|shpërbl", re.I)


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = {}
        self.href = None
        self.words = []

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href = dict(attrs).get("href")
            self.words = []

    def handle_data(self, data):
        if self.href:
            self.words.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.links[self.href] = " ".join(" ".join(self.words).split())
            self.href = None


def read(url):
    request = Request(url, headers={"User-Agent": AGENT})
    with urlopen(request, timeout=20) as response:
        data = response.read(4_000_001)
        if len(data) > 4_000_000:
            raise ValueError("Source exceeded size limit")
        return data.decode(response.headers.get_content_charset() or "utf-8", errors="replace")


def discover(source):
    robots = RobotFileParser()
    try:
        robots.parse(read(urljoin(source, "/robots.txt")).splitlines())
    except HTTPError as error:
        if error.code != 404:
            raise
        robots.parse([])
    if not robots.can_fetch(AGENT, source):
        raise ValueError("Disallowed by robots.txt")
    parser = Links()
    parser.feed(read(source))
    candidates = {}
    for href, label in parser.links.items():
        url = urldefrag(urljoin(source, href)).url
        parts = urlsplit(url)
        if parts.scheme != "https" or url == source:
            continue
        if source == DIRECTORY:
            relevant = parts.hostname == urlsplit(source).hostname and parts.path.startswith("/promocija/")
        else:
            text = unquote(parts.path) + " " + label
            relevant = bool(KEYWORDS.search(text))
            if parts.hostname == "vitaminka.company":
                relevant = bool(re.search(r"наградн|nagradn|giveaway", text, re.I))
        if relevant:
            candidates[url] = label
    return candidates


def news_url(query):
    return "https://news.google.com/rss/search?" + urlencode({
        "q": query, "hl": "mk", "gl": "MK", "ceid": "MK:mk",
    })


def news_candidates(url):
    channel = ET.fromstring(read(url)).find("channel")
    if channel is None:
        raise ValueError("Expected RSS channel")
    links = {}
    for item in channel.findall("item"):
        link = item.findtext("link", "").strip()
        if link.startswith("https://"):
            links[link] = item.findtext("title", "").strip()
    return links


def inspect(source):
    try:
        get_links = discover if source in SOURCES else news_candidates
        return {"candidates": get_links(source)}
    except (OSError, URLError, ValueError, socket.timeout, ET.ParseError) as exc:
        return {"error": str(exc)}


if __name__ == "__main__":
    sources = SOURCES + [news_url(query) for query in NEWS_QUERIES]
    with ThreadPoolExecutor(max_workers=3) as pool:
        report = dict(zip(sources, pool.map(inspect, sources)))
    # Keep all source references for a reviewer, including cross-posted links.
    Path("review.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    for source, result in report.items():
        print(source, result.get("error", f"{len(result.get('candidates', {}))} candidates"))
    raise SystemExit(int(all("error" in result for result in report.values())))
