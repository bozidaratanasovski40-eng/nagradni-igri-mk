"""Refresh the rolling 30-day draw history from State Lottery reports."""
import json
import re
from datetime import datetime, timedelta
from pathlib import Path
from urllib.request import urlopen
from zoneinfo import ZoneInfo

FEED = Path("public/draws.json")


def report(query):
    with urlopen("https://loto.mk/Results?" + query, timeout=18) as response:
        html = response.read().decode()
    heading = re.search(r"Извештај за\s+(\d+)\. коло.*?(\d\d\.\d\d\.\d{4})", html)
    if not heading:
        raise ValueError("Missing lottery report")
    numbers = re.findall(r'Rez_Brojevi_Txt_Gray">\s*(\d+)\s*<', html[heading.end():])
    balls = list(map(int, numbers[:7]))
    joker = "".join(numbers[7:])
    if len(numbers) != 13 or len(set(balls)) != 7 or not all(1 <= n <= 37 for n in balls) or len(joker) != 6:
        raise ValueError("Incomplete draw")
    day = datetime.strptime(heading[2], "%d.%m.%Y").date()
    return dict(date=day.isoformat(), round=int(heading[1]), balls=balls, joker=joker)


def refresh():
    today = datetime.now(ZoneInfo("Europe/Skopje")).date()
    cutoff = (today - timedelta(days=29)).isoformat()
    history = json.loads(FEED.read_text()) if FEED.exists() else []
    rows = {(int(row["date"][:4]), row["round"]): row for row in history}
    current = report("gameNo=6")
    if current["date"] > today.isoformat() or (history and current["date"] < history[0]["date"]):
        raise ValueError("Unexpected latest draw date")
    year = int(current["date"][:4])
    rows[year, current["round"]] = current
    for _ in range(14):
        if current["date"] <= cutoff:
            break
        previous = current["round"] - 1
        if previous == 0:
            year -= 1
            candidates = (105, 104, 103)
        else:
            candidates = (previous,)
        for number in candidates:
            row = rows.get((year, number))
            if row is None:
                try:
                    row = report(f"gameNo=105&drawNo={number}&drawYear={year}")
                except (ValueError, OSError):
                    continue
            if row["round"] == number and row["date"].startswith(str(year)) and row["date"] < current["date"]:
                rows[year, number] = current = row
                break
        else:
            break
    recent = sorted((r for r in rows.values() if r["date"] >= cutoff), key=lambda r: r["date"], reverse=True)
    if not recent:
        raise ValueError("No recent results")
    FEED.write_text(json.dumps(recent, ensure_ascii=False, indent=2) + "\n")
    print(len(recent), "draws", recent[0], recent[-1])


if __name__ == "__main__":
    refresh()
