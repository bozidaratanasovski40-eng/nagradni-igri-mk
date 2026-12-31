"""Keep every discovered HTTPS link accessible, including during source outages."""
import json
from datetime import date
from pathlib import Path
from periods import fill_title_period
from urllib.parse import unquote, urlsplit

path = Path("public/discoveries.json")
entries = {item["url"]: item for item in json.loads(path.read_text())} if path.exists() else {}
for source, report in json.loads(Path("review.json").read_text()).items():
    for url, candidate in report.get("candidates", {}).items():
        meta = candidate if isinstance(candidate, dict) else {}
        label = meta.get("title", "") if meta else candidate
        parts = urlsplit(url)
        if parts.scheme != "https" or not parts.hostname or parts.username or parts.password:
            continue
        slug = unquote(parts.path.rstrip("/").split("/")[-1]).replace("-", " ")
        title = " ".join(label.split()) or slug or parts.hostname
        if title.casefold() in {"детали", "прочитај повеќе", "види повеќе", "повеќе", "read more", "дознај повеќе"}:
            title = slug or title
        title = title.removesuffix(" Детали")
        title = title.replace("arrow icon", "").strip() or slug or parts.hostname
        previous = entries.get(url, {})
        artwork = {field: previous[field] for field in ("banner", "bannerSource") if field in previous}
        sources = sorted(set(previous.get("foundVia", [])) | {source})
        details = {key: meta[key] for key in ("prize","entry","start","end","rounds","endTime","dateSource","dateExcerpt","pageTitle") if meta.get(key)}
        if meta.get("check")=="unavailable":
            details.update({k:previous[k] for k in ("prize","entry","start","end","rounds","endTime","dateSource","dateExcerpt","pageTitle") if k in previous})
        entries[url] = {**details, **artwork, "url": url, "title": title, "source": parts.hostname, "foundVia": sources,
                        "channel": meta.get("channel", "website"), "check": meta.get("check", "unconfirmed"),
                        "kind": meta.get("kind", "announcement"), "lastSeen": date.today().isoformat()}
for item in entries.values():
    fill_title_period(item, item.get("title"), item.get("pageTitle"))
output = sorted(entries.values(), key=lambda item: (item["source"], item["title"], item["url"]))
path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")
