/* Operator shortcuts. Drafts are local. Only the normal invoice submitter posts documents. */
'use strict';
const Desk = (() => {
  const localKey = () => 'fq.shortcuts.1:'+encodeURIComponent(curName()||'owner');
  const pref = () => { try { return JSON.parse(localStorage.getItem(localKey())) || {}; } catch {return {};} };
  const write = p => { try {localStorage.setItem(localKey(),JSON.stringify(p));return true;} catch {return false;} };
  const code = (a,t) => a+':'+(t||'');
  const labels = {'quickTx:receipt':'دریافت','quickTx:payment':'پرداخت','addCheque:':'ثبت چک','addExpense:':'هزینه','transfer:':'حواله','spendChequeHome:':'خرج چک'};
  function count(d) {
    const k=code(d.act,d.t);
    if(!labels[k])return;
    const p=pref();
    p.recent=[k,...(p.recent||[])].slice(0,40);
    write(p);
  }
  function order(items) {
    const p=pref(), score=x=>{
      const k=code(x[1],x[2]), n=(p.pins||[]).indexOf(k);
      return n>=0 ? 100-n : p.fixed ? 0 : (p.recent||[]).filter(y=>y===k).length;
    };
    items.sort((a,b)=>score(b)-score(a));
  }
  function customize() {
    const p=pref(), buttons=$$('.hsmall [data-act]'), pins=p.pins||[];
    const sh=sheet('چیدمان خانه','<p class="hint">گزینه‌های انتخابی همیشه اول می‌آیند. برای مرتب‌سازی خودکار، ۴۰ انتخاب اخیر همین کاربر روی این گوشی بررسی می‌شود.</p>'+
      buttons.map(b=>code(b.dataset.act,b.dataset.t)).filter(k=>labels[k]).map(k=>'<label class="chk rs"><input type="checkbox" value="'+k+'" '+(pins.includes(k)?'checked':'')+'>'+labels[k]+'</label>').join('')+
      '<label class="chk rs"><input id="auto-sort" type="checkbox" '+(p.fixed?'':'checked')+'>مرتب‌سازی خودکار بقیه گزینه‌ها</label><button class="btn blue" data-apply>ذخیره چیدمان</button><button class="btn ghost" data-reset>بازنشانی چیدمان و سابقه انتخاب</button>');
    const done=v=>{if(!write(v))return toast('ذخیره چیدمان ناموفق بود.',true);sh.close();render();};
    sh.q('[data-apply]').onclick=()=>done({...p,pins:sh.qa('input[value]:checked').map(i=>i.value),fixed:!sh.q('#auto-sort').checked});
    sh.q('[data-reset]').onclick=()=>done({});
  }
  const homeTools=()=>'<div class="desk-links"><button data-layout>'+ico('edit')+'چیدمان خانه</button><button data-drafts>'+ico('file')+'پیش‌نویس‌ها</button>'+(isAdmin()?'<button data-undo>'+ico('restore')+'بازگردانی</button>':'')+'</div>';
  const slotId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  function key(base,ed) {
    const slot=new URLSearchParams(location.hash.split('?')[1]).get('slot');
    return !ed && /^[a-z0-9]{8,24}$/.test(slot||'') ? base+':'+slot : base;
  }
  const drafts=()=>Drafts.list().filter(({kind:k})=>/^invoice:(sale|purchase)(_return)?(:[a-z0-9]+)?$/.test(k)&&(!k.startsWith('invoice:purchase')||can('purchase')));
  function title(k){
    const d=Drafts.get(k),id=+d?.fields?.pid?.[0]?.value;
    return Core.TYPE_FA[k.split(':')[1]]+' · '+(id?personName(id):'بدون شخص')+' · '+fa(d?.extra?.rows?.filter(r=>r.pid).length||0)+' قلم';
  }
  function draftNames(names){for(const {kind} of drafts())names[kind]=title(kind);}
  function switcher(){
    const f=$('#nf');
    if(f && !Drafts.saved(f))return;
    const entries=drafts();
    const sh=sheet('فاکتورهای باز','<div class="desk-pair">'+['sale','purchase'].filter(t=>t==='sale'||can('purchase')).map(t=>'<button class="btn ghost" data-fresh="'+t+'">＋ '+Core.TYPE_FA[t]+' جدید</button>').join('')+'</div>'+
      (entries.length?entries.map(({kind:k,at})=>'<button class="row" data-open="'+esc(k)+'"><span><b>'+esc(title(k))+'</b><small>'+new Date(at).toLocaleString('fa-IR')+'</small></span><em>'+(k===f?.dataset.dk?'فعلی':'ادامه')+'</em></button>').join(''):'<p class="hint">فاکتور نیمه‌تمامی ندارید.</p>'));
    sh.qa('[data-fresh]').forEach(b=>b.onclick=()=>{if(!gate())return;sh.close();goHash('#/new/'+b.dataset.fresh+'?slot='+slotId());});
    sh.qa('[data-open]').forEach(b=>b.onclick=()=>{sh.close();if(b.dataset.open!==f?.dataset.dk) actions.resumeDraft({k:b.dataset.open});});
  }
  let seed=null,searchOrigin='';
  function copyButtons(i){
    if(!['sale','purchase'].includes(i.type)||i.type==='purchase'&&!can('purchase'))return '';
    return '<div class="desk-pair"><button class="btn ghost" data-copy="'+i.id+'">فاکتور مشابه</button>'+(i.type==='purchase'?'<button class="btn desk-gold" data-sell="'+i.id+'">فروش این خرید</button>':'')+'</div>';
  }
  function copy(id,sell){
    const i=Core.byId(S.invoices,+id);
    if(!i||!copyButtons(i)||!gate())return;
    const slot=slotId(),t=sell?'sale':i.type;
    seed={id:i.id,sell,slot,owner:curName()};
    goHash('#/new/'+t+'?slot='+slot);
  }
  function invoice(f,ed){
    const h=$('.invoice-items-head',f),btn=document.createElement('button');
    btn.type='button';btn.className='btn ghost sm desk-switch';btn.textContent='فاکتورهای باز';
    btn.onclick=switcher;h.append(btn);
    if(ed||!seed||!f.dataset.dk.endsWith(':'+seed.slot)||seed.owner!==curName())return;
    const {id,sell}=seed;seed=null;
    const i=Core.byId(S.invoices,id);
    if(!i||!copyButtons(i))return;
    if(f.wh && [...f.wh.options].some(o=>+o.value===Core.whOf(S,i)))f.wh.value=Core.whOf(S,i);
    if(!sell && Core.byId(S.people,i.personId) && !Core.byId(S.people,i.personId).archived)setInvoicePerson(i.personId);
    $('#rows').replaceChildren();
    for(const l of i.items){
      const p=Core.byId(S.products,l.productId);
      addRow();
      const r=$('#rows').lastElementChild;
      if(!p)continue;
      r.dataset.pid=p.id;$('.pick',r).textContent=p.name;
      $('[name=qty]',r).value=fa(l.qty);
      $('[name=price]',r).value=sell?(p.salePrice?Core.fmtInput(p.salePrice):''):Core.fmtInput(l.price);
    }
    calcInvoice();Drafts.saved(f);
    f.insertAdjacentHTML('afterbegin','<div class="desk-note">'+(sell?'فروش از خرید '+fa(i.no)+' · مشتری، قیمت فروش و سریال‌ها را بررسی کنید.':'پیش‌نویس مشابه · بدون تسویه، تخفیف و سریال قبلی')+'</div>');
  }
  function mount(main,page){
    const bind=(sel,fn)=>{const b=$(sel,main);if(b)b.onclick=()=>fn(b);};
    bind('[data-layout]',customize);bind('[data-drafts]',switcher);bind('[data-undo]',history);
    bind('[data-copy]',b=>copy(b.dataset.copy,false));bind('[data-sell]',b=>copy(b.dataset.sell,true));
    if(page==='inv'&&isAdmin()){
      const b=document.createElement('button');b.className='btn ghost';b.textContent='بازگردانی و سابقه اصلاحات';b.onclick=history;main.append(b);
    }
    const search=$('#hsearch');
    if(search){
      search.title='جستجوی سراسری';
      search.onclick=event=>{
        event.preventDefault();event.stopPropagation();
        if(page==='search'){ $('#gs-q')?.focus();return; }
        if($('#nf')&&!Drafts.saved($('#nf')))return;
        searchOrigin=location.hash||'#/home';
        UI.searchQ='';goHash('#/search');
      };
      if(page==='search'&&searchOrigin)$('#back').dataset.h=searchOrigin;
      if(page!=='search')searchOrigin='';
    }
  }
  function money(i,w,b){
    const keys=document.createElement('span');keys.className='desk-keys';
    w.append(keys);
    for(const name of ['هزار','میلیون','حساب']){
      const k=name==='هزار'?b:document.createElement('button');
      k.type='button';k.textContent=name;k.setAttribute('aria-label',name==='حساب'?'ماشین حساب':name);
      k.onpointerdown=e=>e.preventDefault();
      k.onclick=e=>{
        e.preventDefault();
        if(i.disabled||i.readOnly)return;
        if(name==='حساب')return calculator(i);
        const n=Core.parseNum(i.value)*(name==='هزار'?1000:1000000);
        if(!(n>0)||!Number.isFinite(Core.parseMoney(String(n))))return toast('مبلغ را بررسی کنید.',true);
        apply(i,n);
      };
      keys.append(k);
    }
  }
  function apply(i,n){
    const amount=Core.parseMoney(String(n));
    if(!Number.isFinite(amount)||!i.isConnected||i.disabled||i.readOnly)return;
    i.value=Core.fmtInput(amount);
    i.dispatchEvent(new Event('input',{bubbles:true}));
    i.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function calculator(i){
    const sh=sheet('ماشین حساب · '+UNIT(),'<div class="desk-screen" dir="ltr"><small></small><b></b></div><div class="desk-pad">'+
      ['C','⌫','٪','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','هزار','میلیون','='].map(x=>'<button type="button" data-key="'+x+'">'+fa(x)+'</button>').join('')+'</div><button class="btn desk-gold" data-use>انتقال مبلغ به فرم</button>');
    let num=String(Core.parseNum(i.value)||0),last=0,op='',fresh=true;
    const show=()=>{sh.q('.desk-screen small').textContent=op?fa(Core.group(last)+' '+op):' ';sh.q('.desk-screen b').textContent=fa(num.replace(/^(-?\d+)/,digits=>Core.group(Number(digits))));};
    function result(){
      if(op&&fresh)return false;
      const n=Number(num);
      const v=op==='+'?last+n:op==='−'?last-n:op==='×'?last*n:op==='÷'?last/n:n;
      if(!Number.isFinite(v)||Math.abs(v)>9e12)return false;
      num=String(+v.toFixed(8));fresh=true;op='';return true;
    }
    const error=()=>toast('عملیات ناقص است یا مبلغ خارج از محدوده است.',true);
    sh.qa('[data-key]').forEach(b=>b.onclick=()=>{
      const k=b.dataset.key;
      if(k==='C'){num='0';op='';fresh=true;}
      else if(k==='⌫'){num=num.slice(0,-1)||'0';if(num==='-')num='0';fresh=false;}
      else if(/^[0-9.]$/.test(k)){
        if(fresh)num='0';fresh=false;
        if(k==='.'&&num.includes('.')||num.length>=15)return;
        num=num==='0'&&k!=='.'?k:num+k;
      }else if(['هزار','میلیون','٪'].includes(k)){
        if(fresh&&op)return error();
        const v=Number(num)*(k==='هزار'?1000:k==='میلیون'?1000000:op==='+'||op==='−'?last/100:.01);
        if(Math.abs(v)>9e12)return error();
        num=String(+v.toFixed(8));fresh=false;
      }else if(op&&fresh&&k!=='=')op=k;
      else {if(!result())return error();if(k!=='='){last=Number(num);op=k;}}
      show();
    });
    sh.q('[data-use]').onclick=()=>{
      if(!result()||!Number.isFinite(Core.parseMoney(num)))return error();
      const n=Core.parseMoney(num);
      if(Core.shown(n)!==Number(num)){num=String(Core.shown(n));show();return toast('مبلغ گرد شد. برای تأیید دوباره انتقال را بزنید.');}
      sh.close();apply(i,num);
    };
    show();
  }

  // One reversible financial operation. No passwords, settings or whole backup are restored.
  const kinds={Invoice:'فاکتور',Tx:'دریافت یا پرداخت',Expense:'هزینه',Transfer:'حواله',Adjust:'اصلاح موجودی',WhTx:'انتقال انبار',Voucher:'سند دستی',Cheque:'چک'};
  const tables=['invoices','tx','expenses','adjusts','acctTx','cheques','vouchers','whTx','recons','combined'];
  let pending=null,undo=null;
  function before(name,dates){
    if(!isAdmin()||! /^(add|edit|delete)(Invoice|Tx|Expense|Transfer|Adjust|WhTx|Voucher|Cheque)$/.test(name)||dates.some(d=>d&&isLocked(d)))return null;
    return {owner:curName(),dates,prior:Object.fromEntries(tables.map(k=>[k,JSON.stringify(S[k]||[])]))};
  }
  function changed(u,name,r,args){
    pending=null;undo=null;
    if(!u)return;
    const [,action,kind]=name.match(/^(add|edit|delete)(.+)$/);
    const keys=tables.filter(k=>u.prior[k]!==JSON.stringify(S[k]||[]));
    if(!keys.length)return;
    const inv=kind==='Invoice'?(r.invoice||JSON.parse(u.prior.invoices).find(x=>x.id===args[0])):null;
    const label=({add:'ثبت',edit:'ویرایش',delete:'حذف'})[action]+' '+kinds[kind]+(inv?' '+Core.TYPE_FA[inv.type]+' شماره '+inv.no+' · '+personName(inv.personId):'');
    const affected=keys.flatMap(k=>{
      const prior=JSON.parse(u.prior[k]),next=S[k]||[];
      const map=new Map(prior.map(x=>[x.id,x]));
      const diff=[];
      for(const row of next){
        const prev=map.get(row.id);
        if(!prev||JSON.stringify(prev)!==JSON.stringify(row))diff.push(...(prev?[prev,row]:[row]));
        map.delete(row.id);
      }
      return diff.concat([...map.values()]);
    });
    u.dates.push(...affected.map(x=>x.date).filter(Boolean));
    const detail=affected.find(x=>x.amount);
    const description=label+(detail?' · '+fmt(detail.amount)+' '+UNIT():'');
    pending={label:description,owner:u.owner,dates:u.dates,prior:Object.fromEntries(keys.map(k=>[k,u.prior[k]])),at:Date.now()};
  }
  function pendingSave(){const u=pending;pending=null;return u;}
  function saved(u,json){undo=u?{...u,json}:null;}
  function reset(){pending=null;undo=null;seed=null;searchOrigin='';}
  function ready(u){
    return u&&u===undo&&isAdmin()&&curName()===u.owner&&!storageFault&&
      !u.dates.some(d=>d&&(isLocked(d)||d<=Core.closedTo(S)))&&JSON.stringify(S)===u.json;
  }
  function history(){
    if(!isAdmin())return;
    const u=undo;
    const sh=sheet('بازگردانی عملیات', (ready(u)?'<p>'+esc(u.label)+'</p><button class="btn desk-gold" data-reverse>بازگردانی آخرین عملیات</button>':'<p class="hint">عملیات قابل بازگردانی وجود ندارد.</p>')+
      '<p class="hint">فقط آخرین ثبت، ویرایش یا حذف عادی همین نشست، تا پیش از ذخیره بعدی قابل بازگردانی است. اسناد ترکیبی و دوره‌های قفل‌شده مستثنا هستند.</p><div class="ch">سابقه بازگردانی</div>'+
      (S.correctionHistory||[]).slice().reverse().map(x=>'<p>'+esc(x.label)+'<br><small>'+esc(x.owner||'مدیر')+' · '+new Date(x.at).toLocaleString('fa-IR')+'</small></p>').join(''));
    if(!sh.q('[data-reverse]'))return;
    sh.q('[data-reverse]').onclick=async()=>{
      if(!await confirmBox('اثر «'+u.label+'» و اسناد وابسته آن برگردد؟ این اصلاح در سابقه می‌ماند.','بازگردانی',true))return;
      await saveChain;
      if(!ready(u)||!sh.el.isConnected)return toast('اطلاعات تغییر کرده است.',true);
      const old=S,work=JSON.parse(u.json);
      for(const [k,v] of Object.entries(u.prior))work[k]=JSON.parse(v);
      if(Core.audit(work).length)return toast('مغایرت حسابداری وجود دارد. بازگردانی متوقف شد.',true);
      (work.correctionHistory||=[]).push({at:Date.now(),owner:u.owner,label:u.label,originalAt:u.at});
      S=work;sh.q('[data-reverse]').disabled=true;
      if(!await save()){S=old;return;}
      sh.close();toast('عملیات برگردانده شد و سابقه اصلاح ثبت شد.');goHash('#/home');
    };
  }
  return {reset,order,count,homeTools,draftNames,key,copyButtons,invoice,mount,money,before,changed,pendingSave,saved};
})();
