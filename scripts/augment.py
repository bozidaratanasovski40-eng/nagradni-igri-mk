import json
import os
import re
import subprocess
import sys
from pathlib import Path
from threading import BoundedSemaphore, Lock
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

slots=BoundedSemaphore(2)
lock=Lock()
remaining=32


def dynamic(url,html,agent,robot,page):
    global remaining
    if os.getenv("RENDER_JS")!="1" or "<script" not in html.lower():
        return html
    if len(" ".join(page.words).strip())>350 and len(page.links)>4 and not re.search(
            r'id=["\x27](?:app|root|__next)["\x27]',html,re.I):
        return html
    with lock:
        if remaining<=0 or (remaining<=8 and getattr(page,"listing",False)):
            return html
        remaining-=1
    env={k:os.environ[k] for k in ("PATH","HOME","LANG","PLAYWRIGHT_BROWSERS_PATH") if k in os.environ}
    with slots:
        try:
            result=subprocess.run([sys.executable,str(Path(__file__).with_name("render_page.py"))],
                input=json.dumps(dict(url=url,html=html,agent=agent,lines=robot.lines)),
                text=True,env=env,capture_output=True,timeout=16,check=True)
            return result.stdout
        except (OSError,subprocess.SubprocessError):
            print("JS rendering failed:",urlsplit(url).hostname,flush=True)
            return html


def sitemap(xml,host):
    root=ET.fromstring(xml)
    for loc in root.findall("{*}url/{*}loc"):
        value=(loc.text or "").strip()
        if urlsplit(value).hostname==host:
            yield value
