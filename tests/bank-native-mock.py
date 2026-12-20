import os
import re
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect
assets = Path('www').resolve()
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
        page.add_init_script("""window.permission=true;window.Capacitor={isNativePlatform:()=>true, Plugins:{BankInbox:{addListener:()=>{},select:async x=>{window.selected=x;return {sms:permission}},enable:async()=>({alerts:true}),read:async()=>({items:window.queue||[]})}}}""")
        page.reload()
        page.wait_for_function('storageReady')
        page.evaluate("""()=>{authClose();S.settings.auth={user:'local',asalt:'1'};setAdminSession();Core.migrate(S);Core.addAccount(S,{name:'ملت',kind:'bank'});BankUI.settings()}""")
        def click(k):page.wait_for_timeout(160);page.locator('[data-b="'+k+'"]').click()
        click('toggle')
        page.click('[data-yes]')
        click('demo')
        page.wait_for_selector('text=تمرین بدون ثبت')
        click('back')
        click('rules')
        page.select_option('#b_preset','ملت')
        page.fill('#b_sender','BankSender')
        click('save')
        click('sms')
        page.click('[data-yes]')
        page.wait_for_function("window.selected?.profile?.length===32")
        page.evaluate("""async()=>{window.queue=[{id:'one',sender:'BankSender',body:'واریز 1200 ریال',at:Date.now()}]; await BankUI.refresh();await BankUI.refresh()}""")
        assert page.evaluate('selected.pending===1')
        page.evaluate('async()=>{window.permission=false;await BankUI.refresh();await BankUI.refresh()}')
        assert page.evaluate("selected.profile===''")
        assert page.evaluate('Core.moneyMoves(S).length===0')
        assert not errors,errors
        print('simulated permission revocation and duplicate ok')
