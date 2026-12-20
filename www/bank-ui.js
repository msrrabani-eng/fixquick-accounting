const BankUI=(()=>{
'use strict';
const B=BankEngine,C=Core,N=window.Capacitor?.isNativePlatform?.()?window.Capacitor.Plugins.BankInbox:null;
const title='دستیار هوشمند تراکنش‌های بانکی',uid=()=>BankSync.random().slice(0,32);
let p,box,main,page,epoch=0,chain=Promise.resolve(),filter='pending';
const session=()=>JSON.stringify([S.settings.auth?.user,S.settings.auth?.asalt,CUR.id||0,CUR.user]);
const access=()=>!lockedNow&&!$('#auth')&&storageReady&&!storageFault&&!!S.settings.auth?.user&&(isAdmin()||PERMS.every(([k])=>can(k)));
const valid=x=>x&&x===p&&access()&&session()===x.owner;
const run=f=>chain=chain.then(f).catch(err=>{toast('عملیات بانکی کامل نشد. ذخیره‌سازی و اتصال را بررسی کنید.',true)});
const pending=()=>p.items.filter(e=>B.open(S,e));
const price=n=>n==null?'نامشخص':C.fmt(n)+' '+C.unitName();
const name=id=>S.people.find(x=>x.id===id)?.name||'';
const bank=id=>B.banks(S).find(x=>x.id===id)?.name||'';
const btn=(a,t,c='ghost')=>'<button type="button" class="btn '+c+'" data-b="'+esc(a)+'">'+esc(t)+'</button>';
const input=(id,label,v='',type='text')=>'<label>'+esc(label)+'<input autocomplete="off" class="inp" id="b_'+id+'" type="'+type+'" value="'+esc(String(v))+'"></label>';
const pick=(id,label,rows,v='')=>'<label>'+esc(label)+'<select class="inp" id="b_'+id+'">'+rows.map(([k,t])=>'<option value="'+esc(String(k))+'" '+(String(k)===String(v)?'selected':'')+'>'+esc(String(t))+'</option>').join('')+'</select></label>';
const tick=(id,t,on=false)=>'<label><input id="b_'+id+'" type="checkbox" '+(on?'checked':'')+'> '+esc(t)+'</label>';
const q=k=>box.q('#b_'+k),val=k=>q(k)?.value.trim()||'',yes=k=>!!q(k)?.checked;
const back=()=>btn('back','بازگشت');
function view(t,h,fn){
 const x=p;if(!valid(x))return;
 if(!box?.el.isConnected)box=sheet(t,'',{tall:true});
 box.q('.sheet-h b').textContent=t;
 const el=box.q('.sheet-b');
 el.innerHTML='<div class="bq">'+h+'</div>';el.scrollTop=0;
 el.onmousedown=ev=>{if(ev.target.closest("[data-b]"))ev.preventDefault()};
 el.onclick=ev=>{const b=ev.target.closest('[data-b]');if(!b)return;ev.preventDefault();
 run(async()=>{if(valid(x)&&b.isConnected)await fn(b.dataset.b)})};
}
const style=document.createElement('style');style.textContent='.bq{display:grid;gap:12px;direction:rtl;padding:4px;overflow-wrap:anywhere}.bq .btn{min-height:46px;height:auto;white-space:normal;width:100%}.bq label{display:block;font-size:.94em}.bq .inp{width:100%;margin-top:5px}.bq .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:7px}.bq strong{font-size:1.28em}.bq .pos{color:#109959}.bq .neg{color:#df4141}.bq .tile{padding:12px;border:1px solid #8997aa55;border-radius:16px;display:grid;gap:8px}.bq small{line-height:1.9}';document.head.append(style);
function badge(){
 document.getElementById('bPending')?.remove();
 if(!valid(p)||!p.on||page!=='home'||!pending().length||!main)return;
 const b=document.createElement('button');b.id='bPending';b.className='btn ghost';b.textContent=fa(pending().length)+' تراکنش در انتظار بررسی';b.onclick=inbox;main.prepend(b);
}
async function persist(x=p){
 if(!valid(x))throw Error();
 await kvSet(x.key,JSON.stringify(x));if(!valid(x))throw Error();badge();
}
async function select(x){
 if(!N||!valid(x))return;
 const r=await N.select({profile:x.on&&x.auto?x.id:'',senders:x.rules.filter(a=>a.active).map(a=>a.sender),mode:x.mode,minimum:String(x.min||0),hide:x.hide,pending:pending().length,reminder:x.mode==='mute'?'':x.reminder||''});
 if(x.auto&&!r.sms){x.auto=false;await persist(x);toast('دسترسی پیامک لغو شده است. ورود دستی فعال است.')}
}
async function add(x,e){
 if(!valid(x)||!x.on)throw Error();
 if(x.items.some(i=>i.id===e.id)){await persist(x);return}
 e.acct=e.account?x.map[B.key(e)]||0:0;x.items.unshift(e);await persist(x);
}
async function update(){
 const n=epoch;
 if(!access()){if(!lockedNow&&!$('#auth')&&N)await N.select({profile:''});return}
 const owner=session();
 if(p?.owner!==owner){
   const key='bank-v1:'+owner,raw=await kvGet(key);
   if(n!==epoch||!access()||owner!==session())return;
   p=raw?JSON.parse(raw):{owner,key,id:uid(),items:[],rules:[],map:{},learn:[],on:false,mode:'all',hide:true};
 }
 const x=p;badge();await select(x);
 if(!valid(x)||!x.on)return;
 if(N&&x.auto){
   const r=await N.read({profile:x.id});
   for(const a of r?.items||[]){
     const rules=x.rules.filter(f=>f.active&&f.sender===a.sender);
     if(!rules.length)continue;
     const e=B.parse(a.body,a.sender,a.at,rules);
     if(e)await add(x,{...e,id:a.id});
     else if(!x.rejected?.includes(a.id)){(x.rejected||=[]).push(a.id);await persist(x)}
   }
   if(!valid(x))return;
   if(r?.items?.length){await N.read({profile:x.id,ack:r.items.map(a=>a.id)});await select(x)}
   if(r?.open!=null){const e=pending().find(e=>e.id===r.open);e?review(e):list()}
 }
 if(valid(x)&&x.sync&&navigator.onLine){
   try{const c=await BankSync.setup(x.url,x.secret);
   if(valid(x))await c.pull(async a=>{
    if(!valid(x)||!x.sync)throw Error();
    const e={id:'web-'+a.id,sender:'paired',at:a.at};
    for(const k of ['bank','account','date','time','dir','ref','type','unit'])e[k]=String(a[k]||'').slice(0,80);
    for(const k of ['amount','rawAmount','balance'])e[k]=Number.isSafeInteger(a[k])?B.money(a[k],'rial'):null;
    await add(x,e);
   });x.error=false}catch{x.error=true}
 }
}
function refresh(){return run(update)}
function lock(){epoch++;p=null;box?.close(true);box=null;badge()}
function mount(m,k){main=m;page=k;setTimeout(refresh,0)}
window.addEventListener('online',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
N?.addListener('refresh',refresh);
setInterval(()=>{if(!document.hidden&&p?.sync&&p?.on)refresh()},60000);
function settings(){run(async()=>{await update();if(valid(p))config();else toast('ورود با دسترسی کامل مالی لازم است.',true)})}
function inbox(){run(async()=>{await update();if(valid(p)&&p.on)list()})}
function config(){
 const x=p;
 view('افزونه‌ها','<b>'+title+'</b>'+btn('toggle',x.on?'روشن • خاموش کردن':'خاموش • فعال‌سازی','blue')+
 '<small>پیامک مدرک قطعی پرداخت نیست. پیش از تحویل کالا، حساب بانک را بررسی کنید. هیچ سندی خودکار ثبت نمی‌شود.</small>'+
 (!x.on?'':'<div class="tile"><b>راه‌اندازی دستیار بانکی</b><small>۱. بانک و فرستنده را انتخاب کنید.<br>۲. '+(N?'برای پیامک‌های جدید مجوز بدهید.':'پیامک را دستی وارد کنید.')+'<br>۳. در اولین پیام، حساب را انتخاب و مبلغ را کنترل کنید.</small>'+
 btn('rules',x.rules.some(r=>r.active)?'مدیریت بانک‌های فعال':'۱. انتخاب اولین بانک','blue')+
 (N?btn('sms',x.auto?'دریافت روشن است • توقف':'۲. اجازه دریافت پیامک جدید'):'')+
 btn('demo','تمرین با پیام ساختگی، بدون ثبت')+'</div>'+btn('list','صندوق تراکنش‌ها · '+fa(pending().length))+
 btn('manual','ورود دستی پیامک')+(N?btn('alerts','اعلان‌ها و یادآوری'):'')+
 btn('sync','اتصال به مکمل اندروید'+(x.error?' • اتصال ناموفق':''))+btn('forget','پاک کردن الگوهای یادگرفته‌شده')+
 (x.rejected?.length?'<small>'+fa(x.rejected.length)+' پیام قابل تحلیل نبود. پیام‌های بانک را دستی بررسی کنید.</small>':'')),async a=>{
 if(a==='toggle'){
 if(!x.on){
 if(!await confirmBox('ابتدا از داده‌های محلی نسخه پشتیبان می‌گیریم. متن پیامک را وارد کنید یا در اندروید فرستنده بانک را انتخاب کنید و جداگانه مجوز بدهید. مبلغ و حساب را کنترل و سپس سند را تأیید کنید.','فعال‌سازی')||!valid(x))return;
 await saveChain;const snapshot=JSON.stringify(S),k='before:'+x.key;
 if(!await kvGet(k)){await kvSet(k,snapshot);if(await kvGet(k)!==snapshot)throw Error()}
 }else if(N)await N.select({profile:''});
 x.on=!x.on;if(!x.on){x.auto=false;x.sync=false}
 }else if(a==='demo')return demo();
 else if(a==='manual')return manual();
 else if(a==='rules')return rules();
 else if(a==='list')return list();
 else if(a==='alerts')return alerts();
 else if(a==='sync')return sync();
 else if(a==='sms'){
 if(!x.auto){if(!x.rules.some(r=>r.active))return rules();
 if(!await confirmBox('مجوز دریافت پیامک جدید در سطح اندروید است. فقط فرستنده‌های انتخابی بررسی می‌شوند. صف موقت روی گوشی رمزگذاری می‌شود. مجوز اعلان اختیاری است.','ادامه')||!valid(x))return;
 try{const r=await N.enable();if(!r.alerts)toast('اعلان مجاز نیست')}catch{return toast('مجوز پیامک داده نشد. ورود دستی فعال است.')}}
 x.auto=!x.auto;
 }else if(a==='forget'&&await confirmBox('الگوهای قبلی حذف شوند؟','حذف'))x.learn=[];
 await persist(x);await select(x);config();
 });
}
function alerts(){
 view('اعلان‌ها',pick('mode','نوع اعلان',[['all','همه'],['in','واریز'],['out','برداشت'],['min','بیشتر از حد'],['mute','بی‌صدا و بدون اعلان']],p.mode)+input('min','حد به '+C.unitName(),C.fmtInput(p.min||0))+tick('hide','مخفی کردن روی قفل',p.hide)+input('time','یادآوری روزانه، خالی برای لغو',p.reminder,'time')+btn('save','ذخیره','blue')+back(),async a=>{
 if(a==='save'){Object.assign(p,{mode:val('mode'),hide:yes('hide'),min:C.parseMoney(val('min')),reminder:val('time')});await persist();await select(p)}config()});
}
function demo(){
 const examples=['بلو\nواریز پول\n۱۲۰٬۰۰۰ ریال به حساب شما نشست\nموجودی: ۵۰۰٬۰۰۰ ریال','10.12345.1\n-250,000\n09/22 18:55\nمانده:750,000','بانک ملی\nشناسه تایید برداشت از حساب\nمبلغ: ۹۰۰٬۰۰۰ ریال','واریز انجام نشد\nمبلغ: ۱۲۰۰۰ ریال'];
 const cards=examples.map((body,i)=>{
 const e=B.parse(body);
 return '<div class="tile"><small style="white-space:pre-line">'+esc(body)+'</small>'+(e?'<b class="'+(e.dir==='in'?'pos':'neg')+'">'+(e.dir==='in'?'واریز':'برداشت')+' • '+(e.amount?price(e.amount):fa(C.group(e.rawAmount))+' • واحد لازم است')+'</b>':'<b>حذف از تحلیل • تراکنش قطعی نیست</b>')+'</div>';
 });
 view('تمرین بدون ثبت','نمونه‌های ساختگی وارد صندوق نمی‌شوند.'+cards.join('')+back(),config);
}
function rules(){
 view('بانک‌ها',p.rules.map((r,i)=>btn(String(i),r.bank+' · '+r.sender+(r.active?' ✓':' ×'))).join('')+
 pick('preset','بانک',[['','انتخاب کنید'],...B.bankList.map(n=>[n,n]),['custom','بانک دیگر']])+'<div hidden id="b_custom">'+input('bank','نام بانک')+'</div>'+
 input('sender','شماره یا نام دقیق فرستنده در پیامک')+'<small>مثلاً ResalatBank • انتخاب بانک به‌تنهایی فرستنده را تأیید نمی‌کند.</small>'+
 pick('unit','اگر در متن واحد نوشته نشده بود',[['','هر بار بپرس'],['rial','ریال'],['toman','تومان']])+
 pick('preferred','پیشنهاد حساب در اولین بررسی',accounts())+
 '<details><summary>تنظیمات پیشرفته و آزمایش قالب</summary><textarea class="inp" id="b_sample" placeholder="نمونه بدون اطلاعات حساس"></textarea>'+input('anchor','نشانه ثابت قالب')+input('label','واژه پیش از مبلغ')+pick('dir','جهت در صورت نامشخص بودن',[['','سؤال شود'],['in','واریز'],['out','برداشت']])+'</details>'+btn('save','ذخیره بانک','blue')+back(),async a=>{
 if(a==='back')return config();
 if(a==='save'){
 const r={active:true};for(const k of ['bank','sender','anchor','label','dir','unit'])r[k]=B.norm(val(k)).trim();
 if(val('preset')!=='custom')r.bank=val('preset');
 r.preferred=+val('preferred');
 if(r.dir&&!r.anchor)return toast('برای جهت ثابت، نشانه اختصاصی قالب لازم است.');
 if(!r.bank||!r.sender||/مانده|موجودی|پیگیری|حساب/.test(r.label))return toast('فرستنده، نام و برچسب را بررسی کنید.');
 if(val('sample')){
 const e=B.parse(val('sample'),r.sender,Date.now(),[r]);
 if(!e||!B.norm(val('sample')).includes(r.anchor))return toast('نمونه قابل تشخیص نیست.');
 if(!await confirmBox('نتیجه نمونه '+price(e.amount)+' • '+(e.dir==='in'?'واریز':e.dir?'برداشت':'جهت نامشخص'),'ذخیره قالب'))return;
 }
 if(p.rules.some(o=>o.active&&o.sender===r.sender&&o.bank!==r.bank))return toast('فرستنده برای بانک دیگری فعال است.');
 p.rules=p.rules.filter(o=>o.sender!==r.sender||o.anchor!==r.anchor);
 p.rules.unshift(r);
 }else p.rules[a].active=!p.rules[a].active;
 await persist();await select(p);if(a==='save')config();else rules()});
 q('preset').onchange=()=>{q('custom').hidden=val('preset')!=='custom';
 const hints={'رسالت':'ResalatBank','ملی':'Bank Melli'};
 q('sender').placeholder=hints[val('preset')]||'از مشخصات پیامک بانک بردارید'};
}
async function sync(){
 const x=p,secret=x.secret||BankSync.random(),url=x.url||'';
 view('اتصال خصوصی','<small>کد محرمانه را فقط روی مکمل خود وارد کنید. بانک، چهار رقم آخر، مبلغ، مانده، نوع، تاریخ و پیگیری با رمزگذاری منتقل می‌شوند. برای هر حساب کد جدا بسازید.</small>'+input('url','نشانی HTTPS سرویس',url)+input('secret','کد خصوصی',secret,'password')+btn('show','نمایش یا پنهان کردن کد')+btn('pair',x.sync?'قطع ارتباط و حذف کد':'تأیید اتصال','blue')+(x.channel?'<small>شناسه مجازسازی سرور '+esc(x.channel)+'</small>':'')+back(),async a=>{
 if(a==='back')return config();
 if(a==='show'){q('secret').type=q('secret').type==='text'?'password':'text';return}
 if(x.sync){x.sync=false;delete x.secret;delete x.channel}
 else{const c=await BankSync.setup(val('url'),secret);Object.assign(x,{sync:true,url:val('url'),secret,channel:c.channel})}
 await persist(x);sync()});
 q('secret').readOnly=true;
}
const summary=e=>'<strong class="'+(e.dir==='in'?'pos':'neg')+'">'+(e.dir==='in'?'واریز':e.dir?'برداشت':'بررسی')+' '+esc(price(e.amount))+'</strong><small>'+esc([e.bank,e.account,bank(e.acct),C.validIso(e.date)?C.fmtDate(e.date):'',fa(e.time),e.type,e.ref].filter(Boolean).join(' · '))+'</small>';
function list(){
 const diff=B.differences(S,p.items).filter(x=>x.delta);
 const rows=p.items.filter(e=>({all:true,in:e.dir==='in',out:e.dir==='out',pending:B.open(S,e),done:!!S.bankLinks?.[e.id],ignored:e.ignored,diff:diff.some(x=>x.e===e)})[filter]);
 view('صندوق بانکی · '+fa(pending().length),' <div class="grid">'+btn('manual','ورود پیامک','blue')+btn('config','تنظیمات')+'</div>'+
 pick('filter','نمایش',[['pending','بررسی‌نشده‌ها'],['all','همه'],['in','واریز'],['out','برداشت'],['done','ثبت‌شده'],['ignored','نادیده گرفته شده'],['diff','مغایرت‌ها · '+fa(diff.length)]],filter)+
 (filter==='diff'?'<small>آخرین مانده تأییدشده با مانده فعلی مقایسه شده است. تاریخ و گردش‌های بعدی را بررسی کنید. پیامک جایگزین صورت‌حساب رسمی نیست.</small>':'')+
 (pending().length?btn('batch','دسته‌بندی موارد انتخابی'):'')+rows.map((e,i)=>{
 const l=S.bankLinks?.[e.id],d=diff.find(x=>x.e===e);
 return '<div class="tile">'+summary(e)+(d?'<b>برنامه '+price(d.book)+' • بانک '+price(e.balance)+' • اختلاف '+price(d.delta)+'</b>'+btn('diff'+i,'بررسی گردش‌ها'):'')+
 (l?esc(B.kinds[l.kind]+' · '+l.move+' '+name(l.person)):e.ignored?'نادیده گرفته شد':tick('row'+i,B.kinds[e.kind]||'انتخاب'))+
 btn('item'+i,l?'بررسی سند':e.ignored?'بازگرداندن':'بررسی','blue')+'</div>'}).join('')+(rows.length?'':'موردی پیدا نشد.')+btn('undo','بازگردانی آخرین ثبت دستیار'),async a=>{
 if(a==='manual')return manual();if(a==='config')return config();if(a==='undo')return undo();
 if(a==='batch'){
 const selected=rows.filter((e,i)=>yes('row'+i)&&B.open(S,e));
 if(!selected.length||selected.some(e=>!e.dir||e.dir!==selected[0].dir))return toast('موارد هم‌جهت را انتخاب کنید.');
 return view('دسته مشترک',pick('kind','دسته',B.choices(selected[0].dir).map(k=>[k,B.kinds[k]]))+btn('ok','تأیید دسته برای '+fa(selected.length)+' مورد بدون ثبت سند','blue')+back(),async a=>{
 if(a==='ok'){selected.forEach(e=>e.kind=val('kind'));await persist()}list()});
 }
 const e=rows[+a.slice(4)];
 if(a.startsWith('diff'))return view('گردش حساب',summary(e)+C.moneyMoves(S).filter(m=>m.acct===e.acct&&m.date>=e.date).reverse().map(m=>'<div>'+esc([C.fmtDate(m.date),price(m.amt),m.desc,m.id].join(' • '))+'</div>').join('')+back(),list);
 if(e.ignored){e.ignored=false;await persist();return list()}
 if(S.bankLinks?.[e.id]){
 const m=C.moneyMoves(S).find(m=>m.id===S.bankLinks[e.id].move);
 return view('سند مرتبط',summary(e)+esc(m?[m.id,m.desc,C.fmtDate(m.date),price(m.amt)].join(' • '):'سند قبلی حذف یا تغییر کرده است. گردش‌ها را بررسی کنید.')+back(),list)}
 review(e);
 });
 q('filter').onchange=()=>{filter=val('filter');list()};
}
function manual(){
 view('تحلیل روی دستگاه','<textarea class="inp" rows="5" id="b_msg" placeholder="پیامک بانکی را اینجا بچسبانید"></textarea>'+pick('sender','قالب',[['','تشخیص خودکار'],...p.rules.filter(r=>r.active).map(r=>[r.sender,r.bank+' '+r.sender])])+btn('parse','تحلیل','blue')+back(),async a=>{
 if(a==='back')return list();
 const e=B.parse(val('msg'),val('sender'),Date.now(),p.rules.filter(r=>r.active));q('msg').value='';
 if(!e)return toast('پیام حساس، ناموفق یا فاقد تراکنش قابل تشخیص است. ذخیره نشد.',true);
 e.id=uid();await add(p,e);review(e);
 });
}
const accounts=()=>[['','انتخاب حساب'],...B.banks(S).map(a=>[a.id,a.name])];
function review(e,edit=false){
 if(!edit&&(e.checked||e.reviewRequired===false)&&e.amount&&e.dir&&bank(e.acct)&&C.validIso(e.date))return choose(e);
 const preferred=p.rules.find(r=>r.active&&r.sender===e.sender&&r.bank===e.bank)?.preferred;
 view('کنترل اطلاعات',summary(e)+'<small>نیازمند بررسی • '+(e.receivedTime?'تاریخ یا ساعت از زمان دریافت تکمیل شده است. ':'')+'حساب و مبلغ را با گردش واقعی تطبیق دهید.</small>'+(!B.banks(S).length?'<b>اول در حسابداری حساب بانکی اضافه کنید.</b>':'')+
 input('bank','بانک',e.bank)+pick('acct','اتصال به حساب',accounts(),e.acct||preferred)+
 (e.account&&!/[•*Xx]/.test(e.account)?tick('remember','برای همین شناسه به خاطر بسپار',!!p.map[B.key(e)]):'')+
 '<div class="grid">'+input('amount','مبلغ',e.amount?C.fmtInput(e.amount):e.rawAmount||'')+pick('unit','واحد',[['','تعیین کنید'],['rial','ریال'],['toman','تومان']],e.amount?C.unit:'')+
 pick('dir','نوع',[['','انتخاب'],['in','واریز'],['out','برداشت']],e.dir)+input('time','ساعت',e.time,'time')+'</div>'+input('date','تاریخ شمسی',C.validIso(e.date)?C.isoToJalali(e.date):'')+
 (e.balance!=null?tick('balance','تأیید مانده بانک '+price(e.balance),e.balanceVerified):'')+btn('ok','تأیید اطلاعات و ادامه','blue')+btn('ignore','نادیده گرفتن')+back(),async a=>{
 if(a==='back')return list();if(a==='ignore')return skip(e,true);
 const str=C.toEn(val('amount')).replace(/[٬،, ]/g,'');
 const amount=B.money(Number(str),val('unit')),date=C.jalaliToIso(val('date'));
 if(!val('unit')||!/^\d+(?:\.\d)?$/.test(str)||!amount||!val('dir')||!date||!val('time')||!bank(+val('acct')))return toast('مبلغ، واحد، جهت، تاریخ، ساعت و حساب لازم است.',true);
 Object.assign(e,{checked:true,bank:val('bank')||bank(+val('acct')),amount,dir:val('dir'),date,time:val('time'),acct:+val('acct'),balanceVerified:yes('balance')});
 if(e.account){if(yes('remember')){p.map[B.key(e)]=e.acct;for(const o of pending())if(!o.acct&&B.key(o)===B.key(e))o.acct=e.acct}else delete p.map[B.key(e)]}
 await persist();choose(e);
 });
}
async function skip(e,ignore){
 e.ignored=ignore;p.items.push(...p.items.splice(p.items.indexOf(e),1));await persist();await select(p);next(e);
}
function next(e){const n=pending().find(o=>o!==e);if(n)review(n);else list()}
function choose(e){
 const m=B.matches(S,e,p.items),opts=[];
 const suggest=(text,d)=>btn('s'+(opts.push(d)-1),text);
 const learned=p.learn.filter(l=>l.acct===e.acct&&l.dir===e.dir&&l.type===e.type);
 const score=k=>learned.filter(l=>l.kind===k).length+(e.kind===k?1000:0);
 const labels={person:e.dir==='in'?'دریافت از شخص':'پرداخت به شخص',invoice:e.dir==='in'?'تسویه فروش':'تسویه خرید',cheque:e.dir==='in'?'وصول چک':'پرداخت چک'};
 view('این مبلغ بابت چیست؟',summary(e)+'<small>'+(e.checked?'اطلاعات بررسی شد': 'قالب خوانده شد • وصول را در بانک بررسی کنید')+'</small>'+btn('edit','ویرایش اطلاعات و تأیید مانده')+
 (m.moves.length||m.duplicates.length?'<b>احتمال تکرار وجود دارد. سند قبلی را بررسی کنید.</b>':'')+
 m.moves.slice(0,3).map(x=>suggest('اتصال به '+x.id+' • '+C.fmtDate(x.date)+' '+name(x.personId),{kind:'link',move:x.id})).join('')+
 m.pairs.map(o=>suggest('انتقال احتمالی با '+bank(o.acct),{kind:'internal',pair:o.id,other:o.acct,fee:0})).join('')+
 m.people.map(o=>suggest('احتمال تسویه '+o.name+' • '+price(C.balanceOf(S,o.id))+' ← صفر',{kind:'person',person:o.id})).join('')+
 m.invoices.filter(x=>x.left===e.amount).slice(0,3).map(({i})=>suggest('احتمال تسویه فاکتور '+fa(i.no||i.id)+' '+name(i.personId),{kind:'invoice',invoice:i.id})).join('')+
 m.checks.slice(0,3).map(c=>suggest('سررسید '+C.fmtDate(c.dueDate)+' '+name(c.personId),{kind:c.kind==='installment'?'installment':'cheque',check:c.id})).join('')+
 '<div class="grid">'+B.choices(e.dir).sort((a,b)=>score(b)-score(a)).map(k=>btn(k,labels[k]||B.kinds[k],score(k)?'blue':'ghost')).join('')+'</div>'+
 (m.moves.length?btn('link','همه اسناد مشابه'):'')+btn('later','بعداً بررسی می‌کنم')+btn('ignore','نادیده گرفتن')+back(),a=>{
 if(a==='back')return list();if(a==='edit')return review(e,true);if(['later','ignore'].includes(a))return skip(e,a==='ignore');
 if(/^s\d/.test(a))return post(e,opts[+a.slice(1)]);
 form(e,a,m);
 });
}
function form(e,k,m){
 const who=['person','refund'].includes(k);
 const rank=id=>p.learn.filter(l=>l.person===id&&l.dir===e.dir).length+m.recent.filter(x=>x.personId===id).length;
 const people=term=>pick('person','شخص',[['','انتخاب'],...S.people.filter(o=>!o.archived&&B.norm(o.name+' '+o.phone).includes(B.norm(term))).sort((a,b)=>rank(b.id)-rank(a.id)).map(o=>[o.id,o.name+' • '+price(C.balanceOf(S,o.id))])]);
 let h=who?input('search','جستجوی نام یا تلفن')+'<div id="b_people">'+people('')+'</div>':'';
 if(k==='invoice')h=pick('invoice','مانده فاکتور',[['','انتخاب'],...m.invoices.map(({i,left})=>[i.id,name(i.personId)+' · '+fa(i.no||i.id)+' · '+price(left)])]);
 if(k==='link')h=pick('move','سند',[['','انتخاب'],...m.moves.map(x=>[x.id,x.id+' '+C.fmtDate(x.date)+' '+name(x.personId)])]);
 if(k==='cheque'||k==='installment')h=pick('check','سررسید',[['','انتخاب'],...m.checks.filter(c=>(c.kind==='installment')===(k==='installment')).map(c=>[c.id,name(c.personId)+' '+C.fmtDate(c.dueDate)])]);
 if(k==='internal')h=pick('other','حساب دیگر',accounts().filter(([i])=>i!==e.acct))+pick('pair','پیام متناظر',[['','بدون اتصال'],...m.pairs.map(o=>[o.id,bank(o.acct)+' '+fa(o.time)])])+input('fee','کارمزد '+C.unitName(),'0');
 if(k==='other')h=pick('code','حساب مقابل',[['','انتخاب'],['4201','درآمد متفرقه'],['3103','جاری مالک'],['6200','کارمزد']]);
 view(B.kinds[k],summary(e)+h+input('note','توضیح اختیاری')+tick('distinct','گردش مشابه را بررسی کردم و این تراکنش مستقل است')+btn('post','پیش‌نمایش ثبت','blue')+back(),a=>a==='back'?choose(e):post(e,{kind:k,person:+val('person'),invoice:+val('invoice'),move:val('move'),check:+val('check'),other:+val('other'),pair:val('pair'),fee:C.parseMoney(val('fee')),note:val('note'),code:val('code'),distinct:yes('distinct')}));
 if(who)q('search').oninput=()=>q('people').innerHTML=people(val('search'));
}
async function post(e,d){
 const x=p,pre=JSON.stringify(S);let r;
 if(d.kind!=='link'&&!gate())return;
 try{r=B.plan(S,e,d,x.items)}catch(err){return toast(err.message,true)}
 const msg=[B.kinds[d.kind],bank(e.acct),price(e.amount),C.fmtDate(e.date),fa(e.time),bank(d.other),d.fee?'کارمزد '+price(d.fee):'',d.move,d.invoice?'فاکتور '+fa(d.invoice):'',d.check?'چک یا قسط '+fa(d.check):'',d.code,d.note,r.person?name(r.person)+' • مانده قبلی '+price(r.before)+' • پس از ثبت '+price(r.after):''].filter(Boolean).join(' | ');
 if(!await confirmBox(msg,d.kind==='link'?'اتصال بدون ثبت جدید':'تأیید ثبت')||!valid(x))return;
 await saveChain;
 const undo={pre,id:e.id};await kvSet('undo:'+x.key,JSON.stringify(undo));
 if(!valid(x)||JSON.stringify(S)!==pre)return toast('اطلاعات تغییر کرد. دوباره بررسی کنید.');
 S=r.s;if(d.kind!=='link')bumpUsage();
 if(!await save()){S=JSON.parse(pre);return}
 if(!valid(x))return;
 undo.after=JSON.stringify(S);await kvSet('undo:'+x.key,JSON.stringify(undo));
 if(!valid(x))return;
 x.learn.unshift({kind:d.kind,person:r.person,acct:e.acct,dir:e.dir,type:e.type,id:e.id});x.learn.length=Math.min(300,x.learn.length);
 await persist(x);await select(x);render();next(e);
}
async function undo(){
 const x=p,k='undo:'+x.key,r=JSON.parse(await kvGet(k)||'null');
 if(!r?.after||!valid(x)||JSON.stringify(S)!==r.after)return toast('ثبت جدیدتری وجود دارد یا داده تغییر کرده است. سند اصلی را بررسی کنید.',true);
 if(!await confirmBox('آخرین عملیات دستیار با حفظ نسخه پیش از بازگردانی لغو شود؟','بازگردانی',true))return;
 await kvSet(k+':history:'+uid(),r.after);
 if(!valid(x)||JSON.stringify(S)!==r.after)return;
 S=JSON.parse(r.pre);if(!await save()){S=JSON.parse(r.after);return}
 x.learn=x.learn.filter(l=>l.id!==r.id);await persist(x);await kvSet(k,'');render();list();
}
return {mount,settings,inbox,lock,refresh};
})();
