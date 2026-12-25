'use strict';
const UI90=(()=>{
 const button=(label,fn,cls='q90')=>{
   const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=fn;return b;
 };
 function stats(){
   const date=today();
   const sales=S.invoices.reduce((n,i)=>i.type==='sale'&&i.date===date?n+Core.invoiceTotals(i).total:n,0);
   const received=S.tx.reduce((n,t)=>t.type==='receipt'&&t.date===date?n+t.amount:n,0);
   return '<div class="today90"><div>فروش امروز • '+UNIT()+'<b>'+fmt(sales)+'</b></div><div>دریافت امروز • '+UNIT()+'<b>'+fmt(received)+'</b></div></div>';
 }
 function step(row){
   const q=$('[name=qty]',row),wrap=document.createElement('div');wrap.className='step90';q.before(wrap);
   function change(delta){
     const n=Core.parseQty(q.value)||0,next=Math.round((n+delta)*1000)/1000;
     if(next<=0||q.disabled||q.readOnly)return;
     if(delta>0&&Core.serialRequired(S,Core.byId(S.products,+row.dataset.pid))&&next>MAX_INVOICE_SERIAL_SLOTS)return toast('برای تعداد بیشتر، قلم جدید اضافه کنید.',true);
     q.value=Core.fmtQty(next);q.dispatchEvent(new Event('input',{bubbles:true}));
   }
   for(const d of [1,-1]){
     const b=button(d===1?'＋':'−',()=>change(d));b.setAttribute('aria-label',d===1?'افزایش تعداد':'کاهش تعداد');
     wrap.append(b);if(d===1)wrap.append(q);
   }
 }
 function paint(f,paid,total){
   const modes=$('.modes90',f);if(!modes)return;
   modes.hidden=!!mixedRowsOf(f).length||f.paid.disabled;
   const state=paid===0?0:paid===total?1:2;
   [...modes.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===state)));
 }
 function payment(f){
   const panel=$('.invoice-payment',f);
   if(!panel||!can('money')||f.dataset.edit||!['sale','purchase'].includes(f.type.value))return;
   const modes=document.createElement('div');modes.className='modes90';
   ['نسیه','تسویه کامل','پرداخت بخشی'].forEach((s,i)=>modes.append(button(s,()=>{
     if(mixedRowsOf(f).length||f.paid.disabled)return;
     panel.open=i!==0;
     if(i===2){f.paid.focus();f.paid.select();return}
     if(i===1&&!Number(f.dataset.total))return toast('اول مبلغ کالا را وارد کنید.',true);
     f.paid.value=i?Core.fmtInput(+f.dataset.total):'';
     f.paid.dispatchEvent(new Event('input',{bubbles:true}));Drafts.touch(f);
   })));
   panel.before(modes);paint(f,Core.parseMoney(f.paid.value)||0,+f.dataset.total);
 }
 function transfer(f){
   const el=document.createElement('div');el.className='modes90';
   [1,5,10].forEach(n=>el.append(button('＋'+fa(n)+' میلیون',()=>{
     const now=f.amount.value?Core.parseMoney(f.amount.value):0;
     const val=now+Core.parseMoney(String(n*1000000));
     if(!Number.isSafeInteger(val)||Core.parseMoney(Core.fmtInput(val))!==val)return toast('مبلغ را بررسی کنید.',true);
     f.amount.value=Core.fmtInput(val);f.amount.dispatchEvent(new Event('input',{bubbles:true}));Drafts.touch(f);
   })));
   f.amount.closest('label').after(el);
   const hint=document.createElement('small');hint.className='hint';hint.textContent='افزایش مبلغ به '+UNIT();el.before(hint);
 }
 function productId(){return Number(/^#\/new\/sale\/stock-(\d+)$/.exec(location.hash)?.[1]||0)}
 function mount(main,page){
   if(main.dataset.page==='restricted')return;
   if(page==='home'&&$('.hact',main)){
     const bar=document.createElement('div');bar.className='head90';
     bar.innerHTML='<img src="logo.png" alt="Fix Quick">';
     const isDark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
     const sw=button(isDark?'حالت روشن':'حالت شب',async()=>{
       if(!isAdmin()||lockedNow)return;
       S.settings.theme=isDark?'light':'dark';applySettings(S.settings);
       if(await save())render();else applySettings(S.settings);
     });
     if(isAdmin())bar.append(sw);
     $('.home-search',main)?.before(bar);
     if(can('money')&&can('balances')&&can('reports'))$('.hact',main).insertAdjacentHTML('afterend',stats());
   }
   const f=$('#nf',main);
   if(!f)return;
   payment(f);
   const id=productId();
   if(id&&f.type.value==='sale'&&!f.dataset.edit&&can('warehouse')&&!Drafts.get('invoice:stock:'+id)){
     const pr=Core.byId(S.products,id);
     if(pr&&f.wh&&stockViewForInvoice(f)(id).available<=0){
       const old=f.wh.value;
       for(const opt of f.wh.options){
         if(opt.disabled)continue;
         f.wh.value=opt.value;
         if(stockViewForInvoice(f)(id).available>0)break;
         f.wh.value=old;
       }
     }
     if(pr&&stockViewForInvoice(f)(id).available>0)fillRowProduct($('.it-row',f),pr);
     else toast('موجودی این انبار و تاریخ فروش را بررسی کنید.',true);
   }
 }
 return {mount,step,paint,transfer,productId};
})();
