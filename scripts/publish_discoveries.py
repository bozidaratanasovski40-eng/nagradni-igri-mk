"""Keep every discovered HTTPS link accessible, including during source outages."""
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

path = Path("public/discoveries.json")
entries = {item["url"]: item for item in json.loads(path.read_text())} if path.exists() else {}
for source, report in json.loads(Path("review.json").read_text()).items():
    for url, label in report.get("candidates", {}).items():
        parts = urlsplit(url)
        if parts.scheme != "https" or not parts.hostname or parts.username or parts.password:
            continue
        slug = unquote(parts.path.rstrip("/").split("/")[-1]).replace("-", " ")
        title = " ".join(label.split()) or slug or parts.hostname
        if title.casefold() in {"детали", "прочитај повеќе", "види повеќе", "повеќе"}:
            title = slug or title
        title = title.removesuffix(" Детали")
        entries[url] = {"url": url, "title": title, "source": parts.hostname}
output = sorted(entries.values(), key=lambda item: (item["source"], item["title"], item["url"]))
path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")
