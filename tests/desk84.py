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
        def js(s):return page.evaluate(s)
        def click(s):page.locator(s).first.click()
        def opened(s):expect(page.locator(s).first).to_be_visible()
        js("""async()=>{const r=Core.addInvoice(S,{type:'purchase',personId:ids.vendor,date:today(),items:[{productId:ids.product,qty:2,price:8000000}]});if(!r.ok)throw Error(r.error);ids.buy=r.invoice.id;await save();goHash('#/inv/'+ids.buy)}""")
        opened('[data-sell]')
        click('[data-sell]')
        opened('#nf')
        assert js("!nf.pid.value&&nf.type.value==='sale'&&Core.parseQty(nf.qty.value)===2&&Core.parseMoney(nf.price.value)===10000000&&!nf.paid.value")
        page.locator('[name=price]').fill('125')
        page.locator('.g3 .desk-keys button').first.click()
        assert js("Core.parseMoney(nf.price.value)===1250000")
        page.locator('[name=price]').fill('125')
        page.locator('.g3 .desk-keys button').nth(1).click()
        assert js("Core.parseMoney(nf.price.value)===1250000000")
        page.locator('.g3 .desk-keys button').last.click()
        opened('.desk-pad')
        for k in ['+','1','0','٪','=']:click(f'[data-key="{k}"]')
        click('[data-use]')
        assert js("Core.parseMoney(nf.price.value)===1375000000")
        origin=js('location.hash')
        click('#hsearch')
        opened('#gs-q')
        click('#back')
        opened('#nf')
        assert js('location.hash')==origin and js("Core.parseMoney(nf.price.value)===1375000000")
        click('.desk-switch')
        click('[data-fresh=sale]')
        expect(page.locator('.it-row [name=price]')).to_have_value('')
        page.locator('[name=price]').fill('333')
        click('.desk-switch')
        expect(page.locator('[data-open]')).to_have_count(2)
        page.locator('[data-open]').last.click()
        page.wait_for_function('Core.parseMoney(nf.price.value)===1375000000')
        js("goHash('#/inv/'+ids.buy)")
        click('[data-copy]')
        opened('#nf')
        assert js("nf.type.value==='purchase'&&+nf.pid.value===ids.vendor&&Core.parseMoney(nf.price.value)===8000000&&nf.no.value==='۲'")
        js("goHash('#/home')")
        click('[data-layout]')
        click('input[value="transfer:"]')
        click('[data-apply]')
        assert js("document.querySelector('.hsmall button').dataset.act==='transfer'")
        js("""async()=>{const r=Core.addInvoice(S,{type:'sale',date:today(),personId:ids.customer,items:[{productId:ids.product,qty:1,price:12000000}]});if(!r.ok)throw Error(r.error);await save();render()}""")
        click('[data-undo]')
        click('[data-reverse]')
        page.get_by_role('button',name='بازگردانی',exact=True).last.click()
        page.wait_for_function("S.invoices.length===1&&S.correctionHistory.length===1")
        assert js("Core.replay(S).stock[ids.product].stock===2&&Core.balanceOf(S,ids.customer)===0")
        assert js("async()=>JSON.parse(await kvGet('state')).correctionHistory.length===1")
        print('PASS copy, convert, calculator, multiple sale drafts, customization, history and reversal',errors)
        assert not errors
