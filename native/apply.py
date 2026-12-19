from pathlib import Path
import sys,shutil
root=Path(sys.argv[1])
for f in Path("www").glob("bank-*.js"):
 if root.resolve()!=f.parent.resolve():shutil.copy(f,root/f.name)
def patch(file,a,b):
 p=root/file
 s=p.read_text()
 if b in s:return
 assert a in s,a
 p.write_text(s.replace(a,b,1))
patch("index.html",'<script src="pages.js">',''.join('<script src="bank-'+x+'.js"></script>\n' for x in ['engine','sync','ui'])+'<script src="pages.js">')
patch("pages.js","row('book', 'راهنما و واژه‌نامه حسابداری'", "row('settings','افزونه‌ها','bankSettings') + row('book', 'راهنما و واژه‌نامه حسابداری'")
patch("pages.js","const actions = {","const actions = {\n  bankSettings:()=>BankUI.settings(),bankInbox:()=>BankUI.inbox(),")
patch("pages.js","Desk.mount(main,page);","Desk.mount(main,page); BankUI.mount(main,page);")
patch("pages.js","function authGate(relock) {","function authGate(relock) { BankUI.lock();")
patch("pages.js","function authClose() {","function authClose() { setTimeout(BankUI.refresh,0);")
patch("sw.js","const V","// Bank inbox\nconst V")
p=root/'sw.js'
s=p.read_text()
if 'bank-engine.js' not in s:
 p.write_text(s.replace('=[','=[',1).replace('[','["bank-engine.js","bank-sync.js","bank-ui.js",',1).replace("='fq-","='fq-bank-").replace("= 'fq-","= 'fq-"))
