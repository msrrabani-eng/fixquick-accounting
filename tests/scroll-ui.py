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

          for(let i=0;i<120;i++)Core.addPerson(S,{name:'شخص '+(1000+i)});
          UI.peopleF='all'; goHash('#/people');
        }""",[theme,scale])
        page.wait_for_timeout(240)
        page.evaluate("()=>{UI.peopleF='all';render();document.querySelector('#people-q').focus()}")
        page.set_viewport_size(dict(width=width,height=int(height*.62)))
        page.wait_for_timeout(240)
        result=page.evaluate("""()=>{let m=document.querySelector('#main'),q=document.querySelector('#people-q'),row=q.closest('.ui2-search-row')||q.closest('.sbox');
          m.scrollTop=850;let y=m.scrollTop;refreshSearchViewport();return [getComputedStyle(row).position,y,m.scrollTop,row.getBoundingClientRect().top]}""")
        assert result[1]==result[2]==850 and not errors,(result,errors)
        page.evaluate("()=>{visualViewport.dispatchEvent(new Event('scroll'))}")
        page.wait_for_timeout(120)
        assert page.evaluate("document.querySelector('#main').scrollTop") ==850
        print(width,result)
        context.close()
