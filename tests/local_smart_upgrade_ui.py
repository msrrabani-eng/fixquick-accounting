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
 pg.evaluate("""() => { document.querySelector('#splash').remove(); S=Core.emptyState(); Core.migrate(S); S.settings.unit='toman'; S.settings.theme='light'; applySettings(S.settings); const p=Core.addPerson(S,{name:'علی رضایی',phone:'09121234567'}).person; Core.setArchived(S,p.id,true); S.cheques.push({id:900,cyc:1,kind:'cheque',title:'چک تست دریافتی',state:'box',direction:'receive',serial:'123456789012',personId:p.id,amount:600000000,date:'2026-12-01',dueDate:'2026-12-12',hist:[]},{id:901,cyc:1,kind:'cheque',title:'چک تست پرداختی',state:'issued',direction:'pay',serial:'999999999999',amount:500000000,date:'2026-12-02',dueDate:'2026-12-13',hist:[]}); save=async()=>true; location.hash='#/search'; UI.searchQ='';render(); }""")
 pg.wait_for_timeout(200)
 def search(q):
  pg.locator('#gs-q').fill(q);pg.wait_for_timeout(550)
 search('شماره چک ۱۲۳۴۵۶۷۸۹۰۱۲')
 assert pg.locator('#main [data-act="chqView"][data-id="900"]').count()==1,pg.locator('#main').inner_text()
 assert pg.locator('#main [data-act="chqView"][data-id="901"]').count()==0
 search('چک پرداختی پاس نشده')
 assert pg.locator('#main [data-act="chqView"][data-id="901"]').count()==1
 assert pg.locator('#main [data-act="chqView"][data-id="900"]').count()==0
 search('رضایی علی')
 assert 'بایگانی‌شده' in pg.locator('#main .gsr').inner_text()
 assert pg.locator('#main .gsr [data-act="newInv"]').count()==0
 search('بایگانی اشخاص')
 assert pg.locator('#main [data-h="#/archive"]').count()==1
 pg.locator('#main [data-h="#/archive"]').click();pg.wait_for_timeout(200)
 assert pg.evaluate('location.hash')=='#/archive'
 pg.evaluate("CUR={admin:false,user:'staff',perms:{}};UI.searchQ='چک پرداختی پاس نشده';UI.searchCtx=null;location.hash='#/search';render()")
 pg.wait_for_timeout(200)
 assert pg.locator('#main [data-act="chqView"]').count()==0
 assert not errors,errors
 print('PASS smart search mobile UI: exact cheque ID, combined filters, archived person, menu navigation, money permission')
 b.close()
