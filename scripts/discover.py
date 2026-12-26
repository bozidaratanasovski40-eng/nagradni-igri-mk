"""Collect candidate links from a small editorial watchlist for manual review."""
import json
import re
import socket
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urldefrag, urljoin, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

SOURCES = ["https://www.nestle.mk/nagradni-igri", "https://vitaminka.com.mk/novosti/"]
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
        if urlsplit(url).scheme == "https" and url != source and KEYWORDS.search(url + " " + label):
            candidates[url] = label
    return candidates


if __name__ == "__main__":
    report = {}
    failed = False
    for source in SOURCES:
        try:
            report[source] = {"candidates": discover(source)}
        except (OSError, URLError, ValueError, socket.timeout) as exc:
            failed = True
            report[source] = {"error": str(exc)}
    Path("review.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    raise SystemExit(int(failed))
