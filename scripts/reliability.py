"""Bounded transport retries, evidence scoring and source health."""
import random
import ssl
import time
from datetime import date, timedelta
from email.utils import parsedate_to_datetime
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.request import urlopen
from urllib.parse import urlsplit
from threading import Lock

cooldowns={}
gate=Lock()


def retry_open(request, timeout):
    # Only retry idempotent reads, never metered API POSTs.
    host=urlsplit(request.full_url).hostname
    for attempt in range(3):
        with gate:
            if cooldowns.get(host,0)>time.monotonic():
                raise OSError("Host requested a pause")
        try:
            return urlopen(request, timeout=timeout)
        except (OSError, HTTPException) as exc:
            if request.get_method() != "GET":
                raise
            if isinstance(getattr(exc, "reason", exc), ssl.SSLCertVerificationError):
                raise
            delay = 2**attempt + random.random()
            if isinstance(exc, HTTPError):
                if exc.code not in {408, 429, 500, 502, 503, 504}:
                    raise
                hint = (exc.headers or {}).get("Retry-After")
                if hint:
                    try:
                        wait = int(hint) if hint.isdigit() else parsedate_to_datetime(hint).timestamp()-time.time()
                    except (TypeError, ValueError, OverflowError):
                        wait = 0
                    if wait > 0:
                        with gate:
                            cooldowns[host]=max(cooldowns.get(host,0),time.monotonic()+wait)
                    if wait > 12:
                        raise
                    delay = max(wait, delay)
                exc.close()
            if attempt == 2:
                raise
            time.sleep(delay)


def evidence(item, publishers):
    signals = {}
    if urlsplit(item["url"]).hostname in publishers:
        signals["publisher"] = 25
    if item.get("check") == "page mentions promotion":
        signals["promotion"] = 20
    if item.get("start") and item.get("end") and item["start"] <= item["end"]:
        signals["period"] = 20
    elif item.get("end"):
        signals["deadline"] = 10
    if item.get("dateSource") and item.get("end"):
        signals["source"] = 10
    if item.get("prize"):
        signals["prize"] = 10
    if item.get("entry"):
        signals["instructions"] = 10
    if len({urlsplit(s).hostname for s in item.get("foundVia",[]) if s.startswith("https://")}) > 1:
        signals["multiple hosts"] = 5
    if item.get("check") == "unavailable":
        signals["unavailable"] = -30
    if item.get("dateMethod") == "image":
        signals["image date"] = -10
    if item.get("kind") == "result":
        return None
    return {"score":max(0,sum(signals.values())), "signals":signals}


def alerts(days):
    """Three consecutive calendar days. Older reports only stored failed hosts."""
    if len(days)<3:
        return []
    start=date.fromisoformat(days[0]["date"])
    failed=None
    for i,day in enumerate(days[:3]):
        if day["date"] != (start-timedelta(days=i)).isoformat():
            return []
        hosts=set(day.get("outages",day["failed"]))
        failed=hosts if failed is None else failed & hosts
    return sorted(failed)


def health(reports):
    counts={}
    for url,row in reports.items():
        host=urlsplit(url).hostname or "google.serper.dev"
        count=counts.setdefault(host,[0,0])
        count[0]+=1
        count[1]+=int("error" in row)
    return sorted(host for host,(total,errors) in counts.items() if total==errors)
