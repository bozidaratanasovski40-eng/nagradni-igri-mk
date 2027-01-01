"""Exercise both language routes with no dependency on a particular active promotion."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import os


class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='public')) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--no-proxy-server'])
    for lang,width in [('mk',320),('sq',390)]:
        errors=[]
        page=browser.new_page(viewport=dict(width=width,height=800),service_workers='block',color_scheme='dark' if lang=='sq' else 'light')
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://**/*',lambda r:r.abort())
        page.add_init_script(f"localStorage.setItem('dobivka.locale','{lang}')")
        page.goto(f'http://127.0.0.1:{server.server_port}/#archive')
        page.wait_for_selector('.dock')
        page.wait_for_selector('#cards article')
        assert page.locator('[data-tab]').evaluate_all('(els)=>els.map(e=>e.dataset.tab)')==['active','archive','saved']
        assert page.locator('.logo span').evaluate('e=>{const a=e.getBoundingClientRect(),b=e.firstElementChild.getBoundingClientRect();return Math.abs(a.left+a.width/2-b.left-b.width/2)<1&&Math.abs(a.top+a.height/2-b.top-b.height/2)<1}')
        page.check('#results-only input')
        assert page.locator('#cards article').count()==page.locator('#cards article .winner').count()
        page.uncheck('#results-only input')
        assert page.evaluate('document.documentElement.lang')==lang
        assert page.evaluate('document.body.scrollWidth')<=width
        page.locator('#cards .save').first.click()
        page.click('[data-dest=saved]')
        page.wait_for_function("location.hash==='#saved'")
        page.locator('#cards h3 a').first.click()
        page.wait_for_selector('.full-page article')
        page.click('[data-dest=calendar]')
        page.wait_for_selector('.month')
        page.click('.month button:nth-child(3)')
        page.keyboard.press('Escape')
        page.click('[data-dest=active]')
        page.fill('#search','zzzzzz-no-results')
        page.click('#status button')
        assert page.input_value('#search')==''
        assert not errors,errors
        page.close()
    page=browser.new_page(viewport=dict(width=360,height=780))
    page.goto(f'http://127.0.0.1:{server.server_port}/#archive')
    page.wait_for_selector('.dock')
    page.evaluate('navigator.serviceWorker.ready.then(r=>r.active.state)')
    page.locator('#cards .save').first.click()
    page.reload(wait_until='domcontentloaded')
    page.wait_for_selector('.dock')
    page.context.set_offline(True)
    page.reload(wait_until='domcontentloaded')
    page.click('[data-dest=saved]')
    page.wait_for_selector('#cards article')
    assert page.locator('#cards article').count()==1
    browser.close()
    server.shutdown()
