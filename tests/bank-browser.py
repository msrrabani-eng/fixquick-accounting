import os
import re
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
assets = Path(__file__).resolve().parents[1] / 'www'
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=assets)) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    browser=pw.chromium.launch(executable_path=os.environ.get('FQ_CHROMIUM'),args=['--no-sandbox'])
    for width,height,theme,scale in [(360,740,"light",1.3)]:
        context=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block',color_scheme=theme)
        context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
        page=context.new_page()
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.on('console',lambda m: print(m.text[:250]) if m.type=='warning' else None)
        page.goto(url)
        page.wait_for_function('storageReady')
        page.evaluate("""()=>{authClose();S.settings.auth={user:'local',asalt:'1'};setAdminSession();Core.migrate(S);Core.addAccount(S,{name:'ملت',kind:'bank'});Core.addPerson(S,{name:'محمد'});BankUI.settings()}""")
        def click(k):page.wait_for_timeout(150);page.locator('[data-b="'+k+'"]').click()
        try:
            click('toggle')
            page.click('[data-yes]')
            click('list')
            context.set_offline(True)
            click('manual')
            page.fill('#b_msg','بانک ملت واریز ۱۲٬۰۰۰ ریال مانده ۴۰۰۰۰ ریال')
            click('parse')
            page.wait_for_timeout(500)
            page.select_option('#b_acct',index=1)
            click('ok')
            click('person')
            page.select_option('#b_person',index=1)
            click('post')
            page.wait_for_selector('[data-yes]')
            assert page.evaluate('Core.moneyMoves(S).length===0')
            page.click('[data-yes]')
            page.wait_for_selector('[data-b=undo]')
            assert page.evaluate('Core.moneyMoves(S)[0].amt===12000')
            click('undo')
            page.click('[data-yes]')
            page.wait_for_function('Core.moneyMoves(S).length===0')
            click('config')
            click('toggle')
            page.wait_for_selector('[data-b=list]',state='detached')
            click('toggle')
            page.click('[data-yes]')
            click('list')
            page.wait_for_selector('[data-b=item0]')
            page.evaluate("()=>{BankUI.lock();S.settings.auth.user='another';setAdminSession();BankUI.settings()}")
            page.wait_for_selector('[data-b=toggle]')
            assert not page.locator('[data-b=list]').count()
            assert not errors,errors
            print('browser ok')
        except:
            print(errors,page.locator('body').inner_text()[-400:]);raise
