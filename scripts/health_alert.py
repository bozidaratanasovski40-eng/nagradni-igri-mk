"""Emit actionable GitHub Actions failures after the feed is saved."""
import json
import os
from pathlib import Path
from reliability import alerts

if __name__ == "__main__":
    days=json.loads(Path("admin/stats.json").read_text())
    hosts=alerts(days)
    if hosts:
        message="Three consecutive days of source failures: "+", ".join(hosts)
        print("::error title=Discovery source outage::"+message)
        if os.getenv("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"],"a") as output:
                print("### Discovery health\n"+message+"\n\nSee review-candidates for individual errors.",file=output)
        raise SystemExit(1)
