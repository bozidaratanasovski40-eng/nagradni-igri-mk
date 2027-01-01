"""Short-lived JS renderer. No session cookies, external hosts or form submissions."""
import json
import sys
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser
from playwright.sync_api import sync_playwright


def render(url, html, agent, lines, executable=None):
    robot=RobotFileParser()
    robot.parse(lines)
    origin=urlsplit(url)[:2]
    if not robot.can_fetch(agent,url):
        raise ValueError("robots")
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=executable, headless=True)
        page=browser.new_page(user_agent=agent, service_workers="block", accept_downloads=False)
        page.set_default_timeout(8000)
        remaining=32
        def route(req):
            nonlocal remaining
            request=req.request
            remaining-=1
            if remaining<0 or request.method!="GET" or urlsplit(request.url)[:2]!=origin or not robot.can_fetch(agent,request.url):
                return req.abort()
            if request.resource_type=="document" and remaining==31:
                return req.fulfill(body=html,content_type="text/html; charset=utf-8",
                    headers={"Content-Security-Policy":"default-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src 'none'; object-src 'none'"})
            if request.resource_type not in ("script","xhr","fetch"):
                return req.abort()
            try:
                response=req.fetch(max_redirects=0,timeout=4000)
                if response.ok and len(response.body())<=3000000:
                    return req.fulfill(response=response)
            except Exception:
                pass
            req.abort()
        page.route("**/*",route)
        page.goto(url,wait_until="domcontentloaded")
        page.wait_for_timeout(1500)
        content=page.content()
        browser.close()
        if len(content)>3000000:
            raise ValueError("DOM too large")
        return content


if __name__=="__main__":
    print(render(**json.load(sys.stdin)))
