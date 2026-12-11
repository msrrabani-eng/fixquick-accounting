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
def check_serials_and_recent_purchases(page):
    first, second = '490154203237518', '356789012345672'
    page.evaluate("""() => {
      const p=Core.addProduct(S,{name:'آیفون ۱۳ نمونه',serialReq:true,buyPrice:8000000,salePrice:10000000}).product;
      ids.phone=p.id;
    }""")
    main = page.locator('#main')
    product = page.locator('#pk-l').get_by_role('button', name='آیفون ۱۳ نمونه', exact=False)
    qty = page.locator('#nf [name=qty]')
    serials = page.locator('#nf [data-invoice-serial]:visible')
    save = page.locator('#nf-save')
    def start(kind, person):
        page.locator('.nav [data-nav=home]').click()
        page.locator('#main .home-primary[data-t='+kind+']').click()
        page.locator('#nf-p').click()
        page.locator('#pk-l').get_by_role('button',name=person,exact=False).click()
        page.locator('.it-row [data-act=pickProd]').click()
    start('purchase', 'تأمین‌کننده نمونه')
    page.locator('#pk-s').fill('آیفون ۱۳ نمونه')
    product.click()
    qty.fill('۲')
    expect(serials).to_have_count(2)
    serials.nth(0).fill(first)
    serials.nth(1).fill(first)
    serials.nth(1).blur()
    expect(main).not_to_have_class(re.compile(r'fq-form-editing'))
    save.click()
    expect(page.locator('#toast')).to_contain_text('تکراری')
    assert page.evaluate('S.invoices.length') == 2
    serials.nth(1).fill(second)
    qty.fill('۱')
    expect(serials).to_have_count(1)
    qty.fill('۲')
    expect(serials.nth(1)).to_have_value(second)
    qty.blur()
    expect(main).not_to_have_class(re.compile(r'fq-form-editing'))
    page.locator('.nav [data-nav=home]').click()
    page.locator('#main [data-act=resumeDraft]').click()
    expect(serials.nth(0)).to_have_value(first)
    expect(serials.nth(1)).to_have_value(second)
    save.click()
    expect(main).to_have_attribute('data-page','inv')
    assert page.evaluate("S.invoices.at(-1).items[0].qty === 2 && S.invoices.at(-1).items[0].price === 8000000")
    assert page.evaluate("Core.extractSerials(S.invoices.at(-1).items[0].note)") == [first, second]
    start('sale', 'علی رضایی')
    expect(page.locator('#pk-c [data-c=__recent]')).to_have_class(re.compile(r'on'))
    expect(page.locator('#pk-l button').first).to_contain_text('آیفون ۱۳ نمونه')
    expect(page.locator('#pk-l button').first).to_contain_text('خرید اخیر')
    expect(page.locator('#pk-l button')).to_have_count(1)
    page.locator('#pk-s').fill('کابل')
    expect(page.locator('#pk-l').get_by_text('کابل شارژ آیفون')).to_be_visible()
    page.locator('#pk-s').fill('آیفون ۱۳ نمونه')
    expect(product).to_be_visible()
    product.click()
    qty.fill('۲')
    qty.blur()
    expect(main).not_to_have_class(re.compile(r'fq-form-editing'))
    expect(serials).to_have_count(2)
    for index, value in enumerate([first, second]):
        page.locator('#nf [data-slot="'+str(index)+'"]').click()
        options = page.locator('.snlist input')
        expect(options).to_have_count(2-index)
        page.locator('.snlist input[value="'+value+'"]').check()
        page.locator('.sheet-wrap [data-ok]').last.click()
        expect(qty).to_have_value('۲')
        expect(serials.nth(index)).to_have_value(value)
    save.click()
    expect(main).to_have_attribute('data-page','inv')
    assert page.evaluate("S.invoices.at(-1).items[0].qty === 2 && S.invoices.at(-1).items[0].price === 10000000 && Core.replay(S).stock[ids.phone].stock === 0")
    assert page.evaluate("Core.extractSerials(S.invoices.at(-1).items[0].note)") == [first, second]
    page.evaluate("goHash('#/edit/'+S.invoices.at(-1).id)")
    expect(serials.nth(0)).to_have_value(first)
    expect(serials.nth(1)).to_have_value(second)
    print('PASS: two-device purchase and sale, duplicate rejection, slot resize, edit, recent-stock suggestions and global search.')

with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=assets)) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    browser=pw.chromium.launch(executable_path=os.environ.get('FQ_CHROMIUM'),args=['--no-sandbox'])
    for width,height,theme,scale in [(320,640,'light',1.3),(390,740,'light',1),(412,790,'dark',1)]:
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
        main=page.locator('#main')
        save=page.locator('#nf-save')
        for action,person,total in [('purchase','تأمین‌کننده نمونه',8000000),('sale','علی رضایی',10000000)]:
            page.locator('#main .home-primary[data-t='+action+']').click()
            expect(page.locator('#nf')).to_be_visible()
            assert main.evaluate('el=>el.scrollTop')==0
            bounds=main.bounding_box()
            bar=save.bounding_box()
            assert bar['y']+bar['height']<=bounds['y']+bounds['height']+1,(width,bar,bounds)
            assert not page.locator('.invoice-payment').evaluate('el=>el.open')
            assert not page.locator('.invoice-options').evaluate('el=>el.open')
            save.click()
            expect(page.locator('#nf-p')).to_be_focused()
            page.locator('#nf-p').click()
            page.locator('.sheet-wrap').last.get_by_role('button',name=person,exact=False).click()
            page.locator('.it-row [data-act=pickProd]').click()
            page.locator('.sheet-wrap').last.get_by_role('button',name='کابل شارژ آیفون',exact=False).click()
            assert main.evaluate('el=>el.scrollWidth <= el.clientWidth')
            assert page.evaluate("Number($('#nf').dataset.total)")==total
            assert not page.locator('.invoice-line-note').evaluate('el=>el.open')
            if action=='sale':
                page.locator('.invoice-payment summary').click()
                page.locator('[data-act=payFull]').click()
                expect(page.locator('#invoice-pay-value')).to_have_text('تسویه کامل')
                page.locator('.invoice-options summary').click()
                note = page.locator('#nf [name=note]')
                note.fill('یادداشت پیش‌نویس')
                note.blur()
                expect(page.locator('#main')).not_to_have_class(re.compile(r'fq-form-editing'))
                page.locator('#nf .draft-cancel').click()
                page.locator('#draft-exit-keep').click()
                page.locator('.nav [data-nav=home]').click()
                page.locator('#main [data-act=resumeDraft]').click()
                expect(page.locator('#nf-p')).to_have_text(person)
                expect(page.locator('#nf [name=note]')).to_have_value('یادداشت پیش‌نویس')
                expect(page.locator('#invoice-pay-value')).to_have_text('تسویه کامل')
            save.click()
            expect(main).to_have_attribute('data-page','inv')
            assert page.evaluate('Core.audit(S).length')==0
            page.locator('.nav [data-nav=home]').click()
        assert page.evaluate('S.invoices.length === 2 && Core.replay(S).stock[ids.product].stock === 0 && Core.invoiceInfo(S,S.invoices[1]).remaining === 0')
        page.locator('.nav [data-nav=more]').click()
        expect(page.locator('.menu019-quick')).to_be_visible()
        page.locator('#more-q').fill('بایگانی')
        expect(page.locator('#main .more-results [data-h="#/archive"]')).to_be_visible()
        if width == 390:
            page.locator('#more-q').blur()
            check_serials_and_recent_purchases(page)
        assert not errors,errors
        print(f'PASS {width}×{height} {theme} ×{scale}: visible sticky save, validation focus, pickers, purchase and sale, settlement, stock, More search.')
        context.close()
    browser.close()
    server.shutdown()
