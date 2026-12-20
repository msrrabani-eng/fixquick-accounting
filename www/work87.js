/* Local tools for the unified APK. No network or SMS integration. */
const Work87=(()=>{
'use strict';
const C=Core, money=v=>fmt(v)+' '+UNIT();
const labels={invoices:'فاکتور',tx:'گردش شخص',acctTx:'انتقال بانکی',expenses:'هزینه',cheques:'چک و قسط',adjusts:'تعدیل',vouchers:'سند',whTx:'حواله انبار',combined:'تسویه ترکیبی',accounts:'حساب',people:'شخص',products:'کالا',devices87:'پرونده دستگاه'};
const books=Object.keys(labels);
const admin=()=>isAdmin()&&!lockedNow&&!$('#auth');
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const btn=(a,t,c='ghost')=>'<button type="button" class="btn '+c+'" data-w="'+esc(a)+'">'+esc(t)+'</button>';
const input=(id,t,v='',attr='')=>'<label>'+esc(t)+'<input id="w-'+id+'" class="inp" autocomplete="off" value="'+esc(v)+'" '+attr+'></label>';
const pick=(id,t,options)=>'<label>'+esc(t)+'<select class="inp" id="w-'+id+'">'+options.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select></label>';
const card=(t,v)=>'<div class="wline"><span>'+esc(t)+'</span><b>'+esc(v)+'</b></div>';
function panel(title,h,fn){
 const sh=sheet(title,'<div class="work87">'+h+'</div>',{tall:true});
 const val=k=>sh.q('#w-'+k)?.value.trim()||'';
 sh.el.addEventListener('click',async e=>{
 const b=e.target.closest('[data-w]');if(!b||lockedNow||$('#auth')||b.disabled)return;
 b.disabled=true;
 try{await fn?.(b.dataset.w,val,sh)}catch(err){toast('عملیات انجام نشد. اطلاعات و فضای آزاد را بررسی کنید.',true)}
 finally{b.disabled=false}
 });
 return sh;
}
const fingerprint=st=>JSON.stringify([st.settings?.auth?.asalt,st.settings?.auth?.user]);
const sameBooks=(a,b)=>books.every(k=>JSON.stringify(a[k]||[])===JSON.stringify(b[k]||[]));
function describe(k,o){
 if(!o)return '—';
 const amount=k==='invoices'?C.invoiceTotals(o).total:o.amount??o.opening??o.price;
 return [o.type&&C.TYPE_FA[o.type],o.no?'شماره '+o.no:'',o.name,o.title,o.date?fmtDate(o.date):'',o.personId?'شخص '+o.personId:'',amount!=null?money(amount):''].filter(Boolean).join(' · ');
}
let replacing=false;
async function prepare(previous,json,who){
 const now=JSON.parse(json),old=previous&&JSON.parse(previous);
 now.settings.legacyCostThrough??=C.closedTo(now)||'';
 if(!old||replacing||fingerprint(now)!==fingerprint(old)){
   replacing=false;delete now.lastUndo87;
   return JSON.stringify(now);
 }
 const changes=[];
 for(const k of books){
   const before=old[k]||[],after=now[k]||[];
   if(JSON.stringify(before)===JSON.stringify(after))continue;
   const prev=new Map(before.map(r=>[r.id,r]));
   for(const r of after){
     const first=prev.get(r.id);prev.delete(r.id);
     if(JSON.stringify(first)!==JSON.stringify(r))changes.push({k,id:r.id,op:first?'ویرایش':'ثبت',from:describe(k,first),to:describe(k,r)});
   }
   for(const r of prev.values())changes.push({k,id:r.id,op:'حذف',from:describe(k,r),to:'—'});
 }
 now.log87=old.log87||[];
 now.lastUndo87=old.lastUndo87;
 if(changes.length){
   const key=uid(),entry={key,who:who||'مدیر',at:Date.now(),changes};
   now.log87=now.log87.concat(entry).slice(-300);
   now.lastUndo87=key;
   await kvSet('undo87',JSON.stringify({key,before:previous,after:json}));
 }
 return JSON.stringify(now);
}
function committed(json){const state=JSON.parse(json);S.log87=state.log87;S.lastUndo87=state.lastUndo87;S.settings.legacyCostThrough=state.settings.legacyCostThrough}
async function checkpoint(key){
 try{
   await saveChain;if(storageFault)throw Error();
   const raw=JSON.stringify(S);await kvSet(key,raw);if(await kvGet(key)!==raw)throw Error();
   replacing=true;return true;
 }catch{toast('تهیه نسخهٔ امن ناموفق بود. عملیات متوقف شد.',true);return false}
}
function historyView(){
 if(!admin())return;
 const rows=(S.log87||[]).slice().reverse();
 const h=rows.map(r=>'<details><summary>'+esc(new Date(r.at).toLocaleString('fa-IR')+' • '+r.who+' • '+fa(r.changes.length)+' تغییر')+'</summary>'+r.changes.map(c=>card(c.op+' '+labels[c.k]+' '+fa(c.id),c.from+' ← '+c.to)).join('')+'</details>').join('');
 panel('سابقه تغییرات',btn('undo','بازگردانی آخرین عملیات','blue')+'<small>۳۰۰ نوبت آخر از این نسخه. بازگردانی فقط برای آخرین تغییر روی همین دستگاه است.</small>'+(h||'هنوز تغییری ثبت نشده است.'),async(a,v,sh)=>{
   await saveChain;
   const record=JSON.parse(await kvGet('undo87')||'null');
   if(!record||!S.lastUndo87||record.key!==S.lastUndo87||!admin())return toast('بازگردانی امن در دسترس نیست.',true);
   const before=JSON.parse(record.before),after=JSON.parse(record.after),version=dataVer;
   if(!sameBooks(S,after)||fingerprint(S)!==fingerprint(before)||lockDate()||C.closedTo(S)||JSON.stringify(before.fyClosed)!==JSON.stringify(S.fyClosed))return toast('دفتر تغییر کرده یا دوره قفل است.',true);
   if(!await confirmBox('همه ردیف‌های آخرین نوبت به وضعیت قبل برگردند؟ سابقه باقی می‌ماند.','بازگردانی',true)||version!==dataVer||!admin())return;
   const next=JSON.parse(JSON.stringify(S));
   for(const k of books)next[k]=before[k]||[];
   if(C.audit(next).length||C.replay(next).errors.length)return toast('بازگردانی باعث ناسازگاری می‌شود.',true);
   S=next;if(!await save())return;sh.close();render();toast('بازگردانی ثبت شد.');
 });
}
const to64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(s)};
const from64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
async function keyFor(pass,salt){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,hash:'SHA-256',iterations:600000},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encrypt(text,pass){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(pass,salt),new TextEncoder().encode(text));
 return JSON.stringify({format:'FQ87-AES256-GCM',salt:to64(salt),iv:to64(iv),data:to64(new Uint8Array(data))});
}
async function decode(text){
 const obj=JSON.parse(text);
 if(obj?.format!=='FQ87-AES256-GCM')return text;
 const pass=await new Promise(resolve=>{
   const sh=sheet('باز کردن پشتیبان',input('pass','رمز فایل','','type="password"')+'<button class="btn blue" data-unlock>باز کردن</button>',{onClose:()=>resolve('')});
   sh.q('[data-unlock]').onclick=()=>{resolve(sh.q('#w-pass').value);sh.close(true)};
 });
 if(!pass)throw Error();
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(obj.iv)},await keyFor(pass,from64(obj.salt)),from64(obj.data));
 return new TextDecoder().decode(plain);
}
function preview(st,details=true){
 const items=Object.values(C.replay(st).stock).reduce((a,b)=>a+b.stock,0);
 return fa(st.products.length)+' کالا • تعداد موجود '+C.fmtQty(items)+(details?' • صندوق و بانک به ریال '+fa(C.group(C.cashBalance(st))):'');
}
function backup(){
 if(!admin())return;
 panel('پشتیبان رمزدار','<small>فقط این خروجی رمزگذاری می‌شود. بازیابی از مسیر معمول فایل پشتیبان انجام می‌شود. بدون رمز امکان بازیابی وجود ندارد.</small>'+input('pass','رمز مستقل، حداقل ۱۲ کاراکتر','','type="password"')+input('again','تکرار رمز','','type="password"')+btn('export','ساخت فایل رمزدار','blue'),async(a,val,sh)=>{
 const pass=sh.q('#w-pass').value;
 if(pass.length<12||pass!==sh.q('#w-again').value)return toast('طول یا تکرار رمز درست نیست.',true);
 await saveChain;if(storageFault||!admin())return;
 const raw=C.exportJSON(S);if(!C.parseBackup(raw).ok)return toast('ابتدا سلامت دفتر را بررسی کنید.',true);
 const sealed=await encrypt(raw,pass);
 if(admin()&&sh.el.isConnected&&await exportFile('fixquick-locked-'+stamp()+'.json',sealed,'application/json')){sh.close();toast('فایل رمزدار آماده شد.')}
 });
}
function capital(){
 if(!can('reports')||!can('cost')||!can('balances'))return;
 const date=today(),bs=C.balanceSheet(S,date),stock=C.replay({...S,invoices:S.invoices.filter(i=>i.date<=date),adjusts:S.adjusts.filter(i=>i.date<=date)}).stock;
 let phones=0,other=0;
 for(const product of S.products){
  const lot=stock[product.id],value=lot.stock*lot.avg;
  if(C.isPhoneCat(product.cat||'')||/آیفون|گوشی|iphone/i.test(product.name))phones+=value;else other+=value;
 }
 const start=C.jalaliToIso(C.isoToJalali(date).slice(0,-2)+'01');
 const rows=[['ارزش دفتری گوشی‌ها',phones],['سایر کالاها',other],['صندوق',bs.cash],['بانک',bs.bank],['مطالبات',bs.recv],['بدهی به اشخاص',bs.pay],['چک دریافتنی',bs.chqIn],['چک پرداختنی',bs.chqOut],['جمع دارایی',bs.assets],['کل بدهی',bs.liab],['خالص دارایی',bs.assets-bs.liab],['سود ماه جاری',C.report(S,start,date).net]];
 panel('سرمایه تا '+fmtDate(date),'<small>براساس بهای دفتری، به '+UNIT()+' • تفکیک گوشی با نام و دسته کالا</small>'+rows.map(([t,n])=>card(t,fmt(Math.round(n)))).join('')+(!bs.balanced?'<b>تراز نیاز به بررسی دارد.</b>':''));
}
function health(){
 if(!admin())return;
 const messages=[...C.audit(S)],stock=C.replay(S),index=C.returnLinks(S);
 const invoices=new Map(S.invoices.map(i=>[i.id,i]));
 for(const id of new Set(index.invalid))messages.push('برگشت بدون فروش متناظر • '+invoices.get(id)?.no);
 const serials=new Map(),counts=new Map(),byPerson=new Map();
 for(const inv of [...S.invoices].sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id)){
   const info=C.invoiceInfo(S,inv);
   if(info.remaining<0)messages.push('مازاد تسویه در '+C.TYPE_FA[inv.type]+' '+inv.no);
   const sign=['sale','purchase_return'].includes(inv.type)?1:-1;
   byPerson.set(inv.personId,(byPerson.get(inv.personId)||0)+sign*info.remaining);
   if(inv.trade87&&invoices.get(inv.trade87.peer)?.trade87?.peer!==inv.id)messages.push('طرف معاوضه یافت نشد • '+inv.no);
   for(const l of inv.items){
    const product=C.byId(S.products,l.productId);
    if(!product||!C.serialRequired(S,product))continue;
    const sns=C.extractSerials(l.note);
    if(sns.length!==l.qty)messages.push('اختلاف تعداد و سریال • '+product.name+' • '+inv.no);
    for(const sn of sns){
      const incoming=inv.type==='purchase'||inv.type==='sale_return';
      if(incoming&&serials.has(sn))messages.push('سریال تکراری '+sn);
      if(!incoming&&serials.get(sn)!==l.productId)messages.push('خروج بدون ورود متناظر '+sn);
      if(incoming)serials.set(sn,l.productId);else serials.delete(sn);
    }
   }
 }
 for(const id of serials.values())counts.set(id,(counts.get(id)||0)+1);
 for(const p of S.products){
   const qty=stock.stock[p.id].stock;
   if(qty<0)messages.push('موجودی منفی '+p.name);
   if(C.serialRequired(S,p)&&qty!==(counts.get(p.id)||0))messages.push('مغایرت سریال‌های انبار '+p.name);
 }
 for(const t of S.tx){
   if(t.ref&&['receipt','payment','invoice','chq'].includes(t.type)){
     if(invoices.get(t.ref)?.personId!==t.personId)messages.push('طرف حساب یا مرجع نامعتبر • '+t.id);
   }else if(!t.ref)byPerson.set(t.personId,(byPerson.get(t.personId)||0)+(t.kind==='debit'?t.amount:-t.amount));
 }
 const balances=C.balances(S);
 for(const p of S.people)if((balances[p.id]||0)!==(byPerson.get(p.id)||0))messages.push('مانده نیازمند تطبیق • '+p.name);
 for(const c of S.cheques)if(c.dueDate<today()&&(c.cyc?!['cleared','paid','cancelled','returned','spent'].includes(c.state):!c.done))messages.push('سررسید گذشته • '+c.title+' • '+fmtDate(c.dueDate));
 if(!C.balanceSheet(S,today()).balanced)messages.push('ترازنامه نامتوازن است.');
 panel('بررسی دفتر • '+fa(messages.length),'<small>این بررسی تغییری در حساب‌ها نمی‌دهد. موارد را با سند اصلی تطبیق دهید.</small>'+messages.map(x=>'<div class="wline">'+esc(x)+'</div>').join('')+btn('all','کنترل‌های تکمیلی'),(a,v,sh)=>{sh.close();goHash('#/safety')});
}
function profiles(){
 if(!can('warehouse')&&!isAdmin())return;
 const sh=panel('پرونده دستگاه',input('query','IMEI یا چهار رقم آخر','','dir="ltr"')+'<div id="w-results"></div>',(a,v,s)=>{s.close();device(a)});
 const update=()=>{
   const q=C.toEn(sh.q('#w-query').value.trim());
   const hits=q?C.serialHistory(S,q,40):C.serialsInStockAll(S).slice(-30);
   sh.q('#w-results').innerHTML=hits.map(x=>btn(x.serial,((x.p||C.byId(S.products,x.productId))?.name||'')+' • '+x.serial)).join('')||'دستگاهی پیدا نشد.';
 };
 sh.q('#w-query').oninput=update;update();
}
function device(sn){
 if(!can('warehouse')&&!isAdmin())return;
 const h=C.serialHistory(S,sn,100).find(x=>x.serial===sn);if(!h)return toast('سریال پیدا نشد.');
 const info=(S.devices87||[]).find(x=>x.id===sn)||{};
 const prod=C.byId(S.products,h.productId),events=h.events;
 const buy=events.filter(x=>x.type==='purchase').pop(),last=events.at(-1),sold=last.type==='sale'?last:null;
 function net(x){
   const inv=C.byId(S.invoices,x.invoiceId);
   const line=C.invoiceTotals(inv).lines.find(l=>C.extractSerials(l.note).includes(sn));
   return line?Math.round(line.net/line.qty):x.price;
 }
 const cols={model:'مدل',capacity:'ظرفیت',color:'رنگ',part:'پارت نامبر',battery:'سلامت باتری ٪',cycles:'تعداد سیکل',registry:'رجیستری',warranty:'گارانتی',condition:'آکبند یا کارکرده'};
 let head=card(sn,h.state);
 if(buy){
   head+=card('فروشنده',personName(buy.personId))+card('روز از خرید تا فروش یا امروز',fa(Math.abs(C.diffDays(buy.date,sold?.date||today()))));
   if(can('cost'))head+=card('بهای خرید پس از تخفیف',money(net(buy)));
 }
 if(sold&&can('cost'))head+=card('فروش خالص',money(net(sold)))+(buy?card('سود ناخالص دستگاه',money(net(sold)-net(buy))):'');
 head+=events.map(x=>card(C.TYPE_FA[x.type]+' '+fa(x.no),fmtDate(x.date))).join('');
 panel('شناسنامه دستگاه',head+'<div class="wgrid">'+Object.entries(cols).map(([k,t])=>input(k,t,info[k]??(k==='model'?prod?.name||'':''),'maxlength="90"')).join('')+'</div>'+btn('save','ذخیره مشخصات','blue'),async(a,val,sh)=>{
   if(!admin()&&!can('warehouse'))return;
   const obj={id:sn};for(const k of Object.keys(cols))obj[k]=val(k);
   if(['battery','cycles'].some(k=>obj[k]&&!/^\d+$/.test(C.toEn(obj[k])))||+C.toEn(obj.battery)>100)return toast('درصد باتری یا سیکل معتبر نیست.',true);
   S.devices87=(S.devices87||[]).filter(x=>x.id!==sn).concat(obj);
   if(await save()){sh.close();toast('مشخصات ذخیره شد.')}
 });
}
function trade(){
 if(!admin())return;
 const products=S.products.filter(p=>C.serialRequired(S,p)&&!p.archived);
 const options=products.map(x=>[x.id,x.name]),stock=C.serialsInStockAll(S);
 const sh=panel('معاوضه دو دستگاه',pick('person','مشتری',[['','انتخاب شخص'],...S.people.filter(p=>!p.archived).map(p=>[p.id,p.name])])+
 pick('buy','گوشی دریافتی',[['','انتخاب کالای سریالی'],...options])+input('incoming','IMEI ورودی','','inputmode="numeric" dir="ltr"')+
 input('cost','ارزش خرید • '+UNIT(),'','inputmode="numeric" data-money')+
 pick('out','تحویل از انبار',[['','انتخاب دستگاه'],...stock.map((x,i)=>[i,(x.p||C.byId(S.products,x.productId))?.name+' • '+x.serial])])+
 input('price','قیمت فروش • '+UNIT(),'','inputmode="numeric" data-money')+'<b id="w-diff"></b>'+
 pick('method','تسویه اختلاف',[['credit','روی حساب شخص'],['cash','صندوق یا بانک'],['cheque','چک']])+
 pick('acct','حساب تسویه',S.accounts.map(x=>[x.id,x.name]))+
 '<div id="w-chq" hidden>'+input('serial','شماره چک')+input('bank','بانک')+input('date','سررسید شمسی',fmtDate(today()))+'</div>'+
 btn('ok','بررسی و ثبت معاوضه','blue'),async(a,val,box)=>{
   if(!admin()||!gate())return;
   const unit=stock[val('out')];if(!unit)return toast('گوشی خروجی را انتخاب کنید.');
   const d={personId:+val('person'),buy:+val('buy'),sell:unit.p.id,incoming:val('incoming'),outgoing:unit.serial,price:C.parseMoney(val('price')),cost:C.parseMoney(val('cost')),date:today(),method:val('method'),acct:+val('acct'),dueDate:C.jalaliToIso(val('date')),bank:val('bank'),serial:val('serial')};
   if(isLocked(d.date))return toast('دوره قفل است.',true);
   const ver=dataVer,old=S,result=C.trade87(S,d);
   if(!result.ok)return toast(result.error,true);
   if(!licOk&&License.countDocs(result.state)-License.countDocs(S)>freeLeft())return paywall(true);
   const margin=d.price-C.unitCost(S,d.sell,d.outgoing,1);
   if(d.cost>d.price&&d.method==='cash'&&!await cashGuard(d.acct,d.cost-d.price,d.date))return;
   if(!await confirmBox(personName(d.personId)+' • خرید '+d.incoming+' به '+money(d.cost)+' • فروش '+d.outgoing+' به '+money(d.price)+' • '+box.q('#w-diff').textContent+(margin<0?' • زیان '+money(Math.round(-margin)):'')+' • تغییر یک‌طرفه مجاز نیست.','ثبت هر دو فاکتور',margin<0))return;
   if(!admin()||old!==S||ver!==dataVer||!box.el.isConnected)return toast('داده تغییر کرده است. دوباره بررسی کنید.',true);
   S=result.state;if(!await save())return;bumpUsage();box.close();goHash('#/inv/'+result.invoice.id);
 });
 function update(){
   const diff=C.parseMoney(sh.q('#w-price').value)-C.parseMoney(sh.q('#w-cost').value);
   sh.q('#w-diff').textContent=(diff<0?'پرداخت ':diff>0?'دریافت ':'بدون اختلاف ')+money(Math.abs(diff));
   sh.q('#w-chq').hidden=sh.q('#w-method').value!=='cheque';
 }
 sh.el.addEventListener('input',update);sh.el.addEventListener('change',update);update();
}
let nextPurchase=null;
function fastSale(i){
 if(Drafts.list().some(x=>x.kind==='invoice:sale'))return toast('اول پیش‌نویس فروش را تکمیل یا لغو کنید.',true);
 if(i.date>today())return toast('تاریخ خرید در آینده است.',true);
 nextPurchase=i.id;goHash('#/new/sale');
}
function populate(i,f){
 const rows=[];
 if(f.wh)f.wh.value=String(C.whOf(S,i));
 const view=stockViewForInvoice(f),remaining=new Map();
 for(const item of i.items){
   const p=C.byId(S.products,item.productId);if(!p)continue;
   const available=remaining.get(p.id)??view(p.id).available;
   const live=new Set(C.serialsInStock(S,p.id,0,+f.wh?.value||undefined).filter(x=>x.invoiceId===i.id).map(x=>x.serial));
   const sns=C.extractSerials(item.note).filter(sn=>live.has(sn));
   const qty=Math.min(available,C.serialRequired(S,p)?sns.length:item.qty);
   if(qty<=0)continue;
   remaining.set(p.id,available-qty);rows.push({p,qty,sns:sns.slice(0,qty)});
 }
 if(!rows.length)return toast('از این خرید کالای قابل فروش پیدا نشد.',true);
 $('#rows').innerHTML='';
 for(const {p,qty,sns} of rows){
   addRow();const row=$$('.it-row',f).at(-1);row.dataset.pid=p.id;$('.pick',row).textContent=p.name;
   $('[name=qty]',row).value=fa(qty);$('[name=price]',row).value=p.salePrice?C.fmtInput(p.salePrice):'';
   row._serialDraft=sns;
 }
 calcInvoice();Drafts.touch(f);toast('فقط اقلام موجود اضافه شدند. مشتری و قیمت‌ها را بررسی کنید.');
}
function remove(row){
 const f=$('#nf'),next=row.nextElementSibling;
 const old=f.querySelector('.w-undo');if(old)old.remove();
 row.remove();let blank;
 if(!$('.it-row',f)){addRow();blank=$('.it-row',f)}
 const undo=document.createElement('button');undo.type='button';undo.className='btn ghost w-undo';undo.textContent='برگرداندن قلم حذف‌شده';
 $('#rows').before(undo);
 undo.onclick=()=>{if(blank&&!blank.dataset.pid)blank.remove();$('#rows').insertBefore(row,next?.isConnected?next:null);undo.remove();calcInvoice();Drafts.touch(f)};
 setTimeout(()=>undo.remove(),8000);
}
function reorder(group){
 const buttons=Array.from(group.children),key=b=>b.dataset.act+'|'+(b.dataset.t||'');
 const order=JSON.parse(localStorage.getItem('fq-home-order87')||'[]');
 const rank=b=>order.includes(key(b))?order.indexOf(key(b)):100;
 buttons.sort((a,b)=>rank(a)-rank(b)).forEach(b=>group.append(b));
 const show=()=>{
  panel('چیدمان میان‌برهای خانه','برای آوردن هر گزینه به ابتدای فهرست، روی آن بزنید.'+Array.from(group.children).map((b,i)=>btn(i,b.innerText)).join(''),(a,v,sh)=>{
    group.prepend(group.children[+a]);localStorage.setItem('fq-home-order87',JSON.stringify(Array.from(group.children).map(key)));sh.close();show();
  });
 };
 return show;
}
function mount(main,page){
 if(main.dataset.page==='restricted')return;
 const add=(parent,h,fn,atEnd=false)=>{
   const div=document.createElement('div');div.className='wgrid work-tools';div.innerHTML=h;
   if(!h)return;
   div.onclick=e=>{const b=e.target.closest('[data-w]');if(b&&!lockedNow&&!$('#auth'))fn(b.dataset.w)};
   if(atEnd)parent.append(div);else parent.prepend(div);
 };
 if(page==='home'){
   const quick=$('.hsmall',main);
   if(quick){
    const show=reorder(quick);
    const tools=$('.home-tools',main);
    if(tools){const b=document.createElement('button');b.className='btn ghost';b.textContent='چیدمان';b.onclick=show;tools.append(b)}
   }
   const drafts=$$('[data-act]',main).find(b=>b.dataset.act?.toLowerCase().includes('draft'))?.closest('.card');
   if(drafts){const hint=$('p.hint',drafts);if(hint)hint.remove()}
 }
 if(page==='more'||page==='products'||page==='settings'){
   const actions={profiles,capital,health,history:historyView,trade,backup};
   const h=(page!=='settings'&&can('warehouse')?btn('profiles','شناسنامه دستگاه'):'')+
    (page!=='settings'&&isAdmin()?btn('trade','معاوضه گوشی','blue'):'')+
    (page==='more'&&can('cost')&&can('balances')&&can('reports')?btn('capital','سرمایه فروشگاه'):'')+
    (page==='more'&&isAdmin()?btn('health','بررسی دفتر'):'')+
    (page!=='products'&&isAdmin()?btn('history','تاریخچه و بازگردانی')+btn('backup','پشتیبان رمزدار'):'');
   add(main,h,k=>actions[k]());
 }
 if(page==='inv'){
   const i=C.byId(S.invoices,+location.hash.split('/')[2]?.split('?')[0]);if(!i)return;
   const info=C.invoiceInfo(S,i);
   if(i.type==='purchase'&&can('purchase'))add(main,btn('sell','فروش همین کالاها','blue'),()=>fastSale(i));
   const links=C.returnLinks(S).byReturn.get(i.id)||C.returnLinks(S).bySale.get(i.id)||[];
   if(info.offset||links.length||i.trade87){
     const n=document.createElement('div');n.className='card work87';
     const ids=i.trade87?[i.trade87.peer]:[...new Set(links.map(l=>i.type==='sale'?l.ret:l.sale))];
     n.innerHTML=card(info.returnStatus||(i.trade87?'معاوضه':'تهاتر برگشت'),money(info.offset))+card('مانده پس از تهاتر',money(info.remaining))+ids.map(id=>btn(id,'سند مرتبط شماره '+fa(C.byId(S.invoices,id)?.no||''))).join('');
     n.onclick=e=>{if(e.target.dataset.w)goHash('#/inv/'+e.target.dataset.w)};main.prepend(n);
   }
 }
 const f=$('#nf',main);
 if(f){
   const i=nextPurchase&&C.byId(S.invoices,nextPurchase);nextPurchase=null;
   if(i&&f.type.value==='sale'&&!f.dataset.edit&&can('purchase'))populate(i,f);
   f.addEventListener('focusin',e=>{
    if(!e.target.matches('input,textarea'))return;
    const current=e.target;setTimeout(()=>{if(current.isConnected&&document.activeElement===current&&current.getBoundingClientRect().bottom>$('#nf-save').getBoundingClientRect().top-10)current.scrollIntoView({block:'center'})},220);
   });
 }
}
return {mount,remove,decode,encrypt,preview,checkpoint,prepare,committed,profiles,health,capital,trade,historyView};
})();
