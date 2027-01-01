"""Render store drafts from the isolated Android snapshot. Run from repo root."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory
import os,shutil,subprocess

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

out=Path('release/store')
out.mkdir(exist_ok=True)
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    root=Path(tmp)/'android/app/src/main/assets/public'
    shutil.copytree('public',root)
    subprocess.run(['node',Path('release/play.mjs').resolve()],cwd=tmp,check=True,env={**os.environ,'FEED_URL':''})
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--no-proxy-server'])
    page=browser.new_page(viewport=dict(width=360,height=640),device_scale_factor=3,timezone_id='Europe/Skopje',service_workers='block')
    page.set_default_timeout(4000)
    page.clock.set_fixed_time('2027-01-01T10:00:00Z')
    page.route('https://**/*',lambda r:r.abort())
    page.on('pageerror',lambda e:print(e))
    page.goto(url)
    def snap(name):
        page.wait_for_timeout(350)
        assert page.evaluate('document.body.scrollWidth')<=360
        page.screenshot(path=out/(name+'.jpg'),quality=93,animations='disabled')
    page.wait_for_selector('#guide[open]')
    snap('04-guide')
    page.click('#guide .next')
    page.click('#guide .back')
    for _ in range(3): page.click('#guide .next')
    page.reload()
    page.wait_for_selector('#cards article')
    assert not page.is_visible('#guide')
    snap('01-search')
    page.locator('#cards .save').first.click()
    page.click('[data-dest=saved]')
    page.locator('#cards h3 a').first.click()
    page.wait_for_selector('.full-page article')
    page.wait_for_selector('.dob-toast',state='detached')
    snap('02-game')
    page.emulate_media(color_scheme='dark')
    page.click('[data-dest=calendar]')
    page.wait_for_selector('.month')
    snap('03-calendar')
    page.close()
    page=browser.new_page(viewport=dict(width=1024,height=500))
    page.set_content(f"""<style>
    body{{margin:0;background:radial-gradient(ellipse at 100% 0,#376cff,transparent 65%),linear-gradient(115deg,#081644,#112997);color:white;font:600 34px system-ui;overflow:hidden}}
    main{{margin:98px 66px;position:relative}}h1{{font-size:92px;letter-spacing:-5px;margin:20px 0}}p{{color:#d8eaff;margin:0;line-height:1.3}}
    img{{position:absolute;right:75px;top:115px;width:270px;border-radius:64px;transform:rotate(12deg);box-shadow:0 26px 55px #02105280}}
    aside{{position:absolute;top:44px;right:4px;width:410px;height:410px;border-radius:50%;border:2px solid #ffffff33;box-shadow:0 0 0 65px #ffffff09,0 0 0 130px #ffffff08}}
    </style><aside></aside><img src="{url}icon-512.png"><main><h1>Добивка</h1><p>Откриј наградни игри.<br>Следи ги роковите.</p></main>""")
    page.screenshot(path=out/'feature.jpg',quality=96)
    browser.close()
    server.shutdown()
