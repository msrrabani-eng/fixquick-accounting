from pathlib import Path
from playwright.sync_api import sync_playwright
import re
ROOT=Path(__file__).resolve().parent.parent/'www'
html=(ROOT/'index.html').read_text();js=re.findall(r'<script src="([^"]+)"></script>',html)
css='\n'.join((ROOT/n).read_text() for n in ['app.css','ui2.css'])
html=re.sub(r'<script src="[^"]+"></script>','',html);html=re.sub(r'<link[^>]+>','',html).replace('</head>','<style>'+css+'</style></head>')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':390,'height':740},is_mobile=True,has_touch=True);errors=[];pg.on('pageerror',lambda e:errors.append(str(e)))
 pg.set_content(html);pg.evaluate('''() => { const m=new Map();Object.defineProperty(window,'localStorage',{value:{get length(){return m.size},getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k),key:i=>Array.from(m.keys())[i]},configurable:true}); }''')
 for name in js:pg.add_script_tag(content=(ROOT/name).read_text())
 pg.evaluate('''() => { document.querySelector('#splash').remove(); S=Core.emptyState(); S.settings.unit='toman'; S.settings.theme='light'; applySettings(S.settings); const a=Core.addPerson(S,{name:'علی رضایی',phone:'09121234567'}).person; Core.addPerson(S,{name:'رضا کریمی'}); Core.setArchived(S,a.id,true); window.archId=a.id; save=async()=>true; location.hash='#/more';render(); }''')
 pg.locator('#main [data-h="#/archive"]').click();pg.wait_for_timeout(250)
 assert pg.locator('.archive-person').count()==1
 assert 'علی رضایی' in pg.locator('.archive-person').inner_text()
 pg.locator('#archive-q').fill('zzzzzz');pg.wait_for_timeout(350);assert pg.locator('.archive-person').count()==0
 pg.locator('#main [data-k="archiveQ"]').click();pg.wait_for_timeout(150);assert pg.locator('.archive-person').count()==1
 pg.locator('.archive-person [data-act="go"]').click();pg.wait_for_timeout(250);assert pg.locator('#main [data-act="archive"]').first.is_visible();assert pg.locator('#back').get_attribute('data-h')=='#/archive'
 pg.locator('#back').click();pg.wait_for_timeout(200)
 pg.locator('.archive-person [data-act="archive"]').click();pg.wait_for_timeout(200);assert pg.evaluate('Core.byId(S.people,archId).archived') is False
 assert pg.locator('.archive-person').count()==0
 pg.evaluate("location.hash='#/people';render()");pg.wait_for_timeout(150);assert 'علی رضایی' in pg.locator('#main').inner_text()
 pg.evaluate("location.hash='#/more';render()");pg.wait_for_timeout(150)
 pg.locator('#more-q').fill('بایگانی');pg.wait_for_timeout(350);assert pg.locator('#main [data-h="#/archive"]').is_visible();assert pg.locator('#main .menu019-group').count()==0
 pg.locator('#main [data-h="#/archive"]').click();pg.wait_for_timeout(200);assert pg.evaluate('location.hash')=='#/archive'
 pg.evaluate("location.hash='#/more';render()");pg.wait_for_timeout(150);pg.locator('#more-q').fill('zzzzzz');pg.wait_for_timeout(350);assert 'هیچ امکانی پیدا نشد' in pg.locator('#main').inner_text()
 pg.locator('#main [data-k="moreQ"]').click();pg.wait_for_timeout(150);assert pg.locator('#main .menu019-group').count()==6
 pg.evaluate("CUR={admin:false,user:'staff',perms:{}};UI.moreQ='پشتیبان';render()");assert pg.locator('#main [data-h="#/settings/backup"]').count()==0
 pg.evaluate("UI.moreQ='';location.hash='#/archive';Core.setArchived(S,archId,true);render()");pg.wait_for_timeout(150);assert pg.locator('.archive-person [data-act="archive"]').count()==0
 pg.evaluate("CUR={admin:true};Core.setArchived(S,archId,true);UI.peopleF='credit';UI.peopleFrom='2000-01-01';UI.peopleTo='2000-01-02';UI.peopleQ='';location.hash='#/people';render()")
 pg.wait_for_timeout(200)
 pg.locator('#people-q').fill('علي رضايي');pg.wait_for_timeout(400)
 assert pg.locator('.ui2-person-row').count()==1
 assert 'بایگانی' in pg.locator('.ui2-person-row').text_content(), pg.locator('.ui2-person-row').inner_text()
 pg.locator('#people-q').fill('+989121234567');pg.wait_for_timeout(400)
 assert pg.locator('.ui2-person-row').count()==1
 pg.locator('#people-q').fill('رضایی علی');pg.wait_for_timeout(400)
 assert pg.locator('.ui2-person-row').count()==1
 pg.locator('#people-q').fill('zzzzzz');pg.wait_for_timeout(400)
 assert pg.locator('.ui2-person-row').count()==0
 pg.locator('#people-q').fill('');pg.wait_for_timeout(400)
 assert pg.evaluate("UI.peopleF==='credit' && UI.peopleFrom==='2000-01-01'")
 assert not errors,errors
 print('PASS archive navigation, restore, search, empty state, permissions, More search and direct navigation (mock storage)')
 b.close()
