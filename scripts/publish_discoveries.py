"""Keep every discovered HTTPS link accessible, including during source outages."""
import json
from datetime import date
from pathlib import Path
from catalog import enrich
from reliability import alerts, evidence, health
from periods import fill_title_period
from urllib.parse import unquote, urlsplit

path = Path("public/discoveries.json")
entries = {item["url"]: item for item in json.loads(path.read_text())} if path.exists() else {}
published = set(entries)
pending = Path("admin/pending.json")
if pending.exists():
    entries.update({r["url"]:r for r in json.loads(pending.read_text())})
before = set(entries)
decisions = {row["url"]:row["action"] for row in json.loads(Path("admin/decisions.json").read_text())}
blocked = {url for url,a in decisions.items() if a not in ("finished","winner")}
reports = json.loads(Path("review.json").read_text())
for source, report in reports.items():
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
        if previous and decisions.get(url) == 'finished':
            previous["lastSeen"]=date.today().isoformat()
            continue
        artwork = {field: previous[field] for field in ("banner", "bannerSource", "firstSeen") if field in previous}
        sources = sorted(set(previous.get("foundVia", [])) | {source})
        details = {key: meta[key] for key in ("prize","entry","start","end","rounds","endTime","dateSource","dateMethod","dateExcerpt","pageTitle") if meta.get(key)}
        if meta.get("check")=="unavailable":
            details.update({k:previous[k] for k in ("prize","entry","start","end","rounds","endTime","dateSource","dateMethod","dateExcerpt","pageTitle") if k in previous})
        if meta.get('kind')=='result' and meta.get('campaignLinks'):
            details['campaignLinks']=meta['campaignLinks']
        entries[url] = {**details, **artwork, "url": url, "title": title, "source": parts.hostname, "foundVia": sources,
                        "channel": meta.get("channel", "website"), "check": meta.get("check", "unconfirmed"),
                        "kind": meta.get("kind", "announcement"), "lastSeen": date.today().isoformat()}
for url in blocked:
    entries.pop(url, None)
today = date.today().isoformat()
for url, item in entries.items():
    if url not in before:
        item["firstSeen"] = today
stats = Path("admin/stats.json")
days = json.loads(stats.read_text()) if stats.exists() else []
summary = {"date": today, "sites": len(reports),
           "new": len(set(entries) - before) + sum(row["new"] for row in days if row["date"] == today),
           "seen": sum(item.get("lastSeen") == today for item in entries.values()),
           "failed": sorted({urlsplit(url).hostname for url, row in reports.items() if row.get("error") and urlsplit(url).hostname})}
days = [summary] + [row for row in days if row["date"] != today]
summary["errors"]={urlsplit(k).hostname:str(v["error"])[:100] for k,v in reports.items() if "error" in v and urlsplit(k).hostname}
summary["outages"]=health(reports)
summary["alerts"]=alerts(days)
summary["rendered"]=sum(bool(row.get("rendered")) for row in reports.values())
summary["fallbacks"]=sum(1 for row in reports.values() if row.get("candidates") and (
    row.get("fallback") in ("Bing RSS","publisher index") or any(isinstance(c,dict) and c.get("channel") in {"RSS fallback","sitemap"} for c in row["candidates"].values())))
publishers={urlsplit(b["website"]).hostname for b in json.loads(Path("public/brands.json").read_text()) if b.get("website")}
stats.write_text(json.dumps(days[:30], indent=2) + "\n")
for item in entries.values():
    fill_title_period(item, item.get("title"), item.get("pageTitle"))
    item["confidence"]=evidence(item,publishers)
enrich(list(entries.values()),json.loads(Path("public/campaigns.json").read_text()))
from winner_match import reconcile
from winner_codes import attach
output = sorted(entries.values(), key=lambda item: (item["source"], item["title"], item["url"]))
reconcile(output,json.loads(Path("public/campaigns.json").read_text()))
attach(output)
from quality import audit
audit(output,json.loads(Path("public/campaigns.json").read_text()),reports)
from moderation import split
output, waiting = split(output, published, decisions)
pending.write_text(json.dumps(waiting, ensure_ascii=False, indent=2)+"\n")
path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")
