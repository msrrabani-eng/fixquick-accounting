from pathlib import Path
from playwright.sync_api import sync_playwright
import re
ROOT=Path(__file__).resolve().parent.parent/'www'
html=(ROOT/'index.html').read_text();js=re.findall(r'<script src="([^"]+)"></script>',html)
css='\n'.join((ROOT/n).read_text() for n in ['app.css','ui2.css'])
html=re.sub(r'<script src="[^"]+"></script>','',html);html=re.sub(r'<link[^>]+>','',html).replace('</head>','<style>'+css+'</style></head>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':390,'height':740},is_mobile=True,has_touch=True);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_default_timeout(3000)
 pg.set_content(html);pg.evaluate('''() => { const m=new Map();Object.defineProperty(window,'localStorage',{value:{get length(){return m.size},getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>Array.from(m.keys())[i]},configurable:true}); }''')
 for name in js:pg.add_script_tag(content=(ROOT/name).read_text())
 pg.evaluate("""() => { document.querySelector('#splash').remove(); S=Core.emptyState(); Core.migrate(S); S.settings.unit='toman'; S.settings.theme='light'; applySettings(S.settings); const buyer=Core.addPerson(S,{name:'مشتری'}).person.id,seller=Core.addPerson(S,{name:'فروشنده'}).person.id; const a=Core.addProduct(S,{name:'کابل',serialReq:false}).product.id,b=Core.addProduct(S,{name:'شارژر',serialReq:false}).product.id; const date='2026-11-18'; Core.addInvoice(S,{type:'purchase',personId:seller,date,items:[{productId:a,qty:1,price:100}]}); const inv=Core.addInvoice(S,{type:'sale',personId:buyer,date,items:[{productId:a,qty:1,price:200}]}).invoice; Core.addInvoice(S,{type:'purchase',personId:seller,date,items:[{productId:b,qty:2,price:100}]}); window.test={id:inv.id,a,b};save=async()=>true;smartGuardConfirm=async()=>true; location.hash='#/edit/'+inv.id;render(); }""")
 pg.wait_for_timeout(200)
 assert 'با احتساب اقلام قبلی' in pg.locator('.it-row .stk').first.inner_text()
 pg.locator('[data-act=addRow]').click();pg.evaluate("fillRowProduct($$('.it-row')[1],Core.byId(S.products,test.b))")
 pg.locator('.it-row').nth(1).locator('[name=price]').fill('300')
 pg.evaluate("() => { document.querySelector('#nf').requestSubmit(); }");pg.wait_for_timeout(200)
 assert 'اصلاح ترتیب و ذخیره' in pg.locator('.sheet-wrap').last.inner_text()
 pg.locator('.sheet-wrap [data-close]').last.click();pg.wait_for_timeout(200)
 assert pg.evaluate('Core.byId(S.invoices,test.id).items.length')==1
 assert pg.locator('.it-row').count()==2
 pg.evaluate("() => { document.querySelector('#nf').requestSubmit(); }");pg.wait_for_timeout(200);pg.locator('.sheet-wrap [data-yes]').last.click();pg.wait_for_timeout(350)
 assert pg.evaluate('Core.byId(S.invoices,test.id).items.length')==2
 assert pg.evaluate('Core.replay(S).stock[test.b].stock')==1
 assert pg.evaluate('Core.audit(S).length')==0
 assert not errors,errors
 print('PASS mobile editor: stock display, prompt, cancel preserves draft, confirm saves exactly once (mock storage)')
 b.close()
