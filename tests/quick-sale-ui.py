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
    for width,height,theme,scale in [(360,740,'light',1),(320,640,'light',1.3),(412,890,'dark',1),(1024,768,'light',1)]:
        context=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block',color_scheme=theme)
        context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
        page=context.new_page()
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(url)
        page.wait_for_function('storageReady')
        page.evaluate("""([theme,scale]) => {
          authClose();
          document.querySelectorAll('.sheet-wrap').forEach(el=>el.remove());
          S=Core.emptyState(); Core.migrate(S);
          S.settings.theme=theme; S.settings.unit='toman'; S.settings.fontScale=scale;
          S.settings.lastBackup=today(); S.settings.vatOn=false;
          applySettings(S.settings);
          const vendor=Core.addPerson(S,{name:'تأمین‌کننده نمونه'}).person;
          const customer=Core.addPerson(S,{name:'علی رضایی'}).person;
          const product=Core.addProduct(S,{name:'کابل شارژ آیفون',serialReq:false,buyPrice:8000000,salePrice:10000000}).product;
          window.ids={vendor:vendor.id,customer:customer.id,product:product.id};
          smartGuardConfirm=async()=>true;
          render();
        }""",[theme,scale])
        page.evaluate("""() => {
          const phone = Core.addProduct(S,{name:'آیفون ۱۳ ۱۲۸ گیگ',serialReq:true,buyPrice:1250000000,salePrice:1350000000}).product;
          ids.phone = phone.id;
          const items=[{productId:phone.id,qty:1,price:1250000000,note:'490154203237518'}];
          const buy=Core.addInvoice(S,{type:'purchase',personId:ids.vendor,date:'2026-12-13',items});
          if(!buy.ok) throw Error(buy.error);
          window.buyID=S.invoices.at(-1).id;goHash('#/new/sale');
        }""")
        page.wait_for_timeout(300)
        page.locator('.it-row [data-act=pickProd]').click()
        print(page.locator('#pk-l button').first.inner_text())
        assert 'آیفون' in page.locator('#pk-l button').first.inner_text()
        page.locator('#pk-l button').first.click()
        page.wait_for_timeout(450)
        page.evaluate("""()=>{document.querySelectorAll('.sheet-wrap [data-close]').forEach(x=>x.click());}""")
        page.wait_for_timeout(350)
        page.evaluate("""()=>{let f=document.querySelector('#nf');f.pid.value=ids.customer;Drafts.touch(f)}""")
        page.wait_for_timeout(350)
        page.evaluate("""()=>{window.saved=JSON.stringify({...Drafts.get('invoice:sale'),at:0});goHash('#/inv/'+buyID)}""")
        page.locator('[data-w=sell]').click()
        page.wait_for_timeout(400)
        print(page.evaluate("()=>[location.hash,Drafts.list(),document.querySelector('#nf').pid.value,document.querySelector('[data-invoice-serial]')?.value]"),errors)
        assert page.evaluate("""()=>!!Drafts.get('invoice:sale')&&JSON.stringify({...Drafts.get('invoice:sale'),at:0})===saved&&!!Drafts.get('invoice:quick:'+buyID)&&!document.querySelector('#nf').pid.value&&document.querySelector('[data-invoice-serial]').value==='490154203237518'""")
        page.evaluate("goHash('#/home')")
        page.locator('[data-k="invoice:sale"]').first.click()
        page.wait_for_timeout(300)
        assert page.evaluate("()=>+document.querySelector('#nf').pid.value===ids.customer")
        assert not errors
