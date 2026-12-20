/* Bank events are observations. Only plan() can prepare a new ledger, never mutate its input. */
(function(root){
'use strict';
const C=typeof module==='object'?require('./core'):Core;
const norm=s=>C.toEn(String(s||'')).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u200e]/g,' ').replace(/﷼/g,'ریال');
const safe=s=>!/(?:رمز|پویا|کد\s*(ورود|تایید|تأیید|فعال|امنیت|یکبار)|اعتبارسنجی|otp|pass(word|code)?|cvv|login|verification|https?:|ورود|ت[اأ]یید|تائید|خوش\s*آمد|درخواست|ناموفق|نا\s*موفق|انجام\s*نشد|نشد|نگردید|نشده|عدم\s*(پرداخت|واریز|برداشت|موفقیت)|لغو|ابطال|خطا|موفق\s*نبود|در\s*(انتظار|حال\s*پردازش)|وارد\s*کنید|وارد\s*نمایید|اعتبار\s*کد|کد\s*[:：]?\s*[0-9]{4,8}(?:\D|$)|فعال\s*سازی|یک\s*بار\s*مصرف|سررسید|مسدود|غیرمجاز|تبلیغ|کافی\s*نیست|واریز\s*کنید|پرداخت\s*کنید|خواهد\s*شد|انجام\s*نپذیرفت)/i.test(norm(s).replace(/[\u202a-\u202e\u2066-\u2069\u200b\u0640\u064b-\u065f]/g,''));
const bankList=[...new Set([...C.BANKS,'بلو','ویپاد','بانکینو','مشترک ایران و ونزوئلا'])].sort((a,b)=>a.localeCompare(b,'fa'));
function stamp(s,at){
 const today=C.todayISO(new Date(at)),jy=Number(C.toEn(C.isoToJalali(today)).split('/')[0]);
 const compact=s.match(/(?:^|\s)(0[1-9]|1[0-2])([0-3]\d)-([01]\d|2[0-3])([0-5]\d)(?=\s|$)/);
 const t=s.match(/(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
 const time=t?t[1].padStart(2,'0')+':'+t[2]:compact?compact[3]+':'+compact[4]:new Date(at).toTimeString().slice(0,5);
 const full=s.match(/(?:^|[^\d.])((?:1[34]|20)\d\d)[./-](\d{1,2})[./-](\d{1,2})(?![\d.])/);
 const short=s.match(/(?:^|\s)(?:(\d{2})\/)?(\d{1,2})\/(\d{1,2})(?=[_\s]|$)/);
 let date=today;
 if(full)date=full[1].startsWith('20')?full.slice(1).map(x=>x.padStart(2,'0')).join('-'):C.jalaliToIso(full.slice(1).join('/'));
 else if(short||compact){
  const md=short?short[2]+'/'+short[3]:compact[1]+'/'+compact[2];
  const years=short?.[1]?[1300+Number(short[1]),1400+Number(short[1])]:[jy-1,jy,jy+1];
  date=years.map(y=>C.jalaliToIso(y+'/'+md)).filter(Boolean).sort((a,b)=>Math.abs(Date.parse(a)-at)-Math.abs(Date.parse(b)-at))[0];
 }
 return {date:date&&C.validIso(date)?date:'',time,receivedTime:!full||!t};
}
const number='[0-9]+(?:[٬،,.٫ \u00a0][0-9]{3})*';
const integer=s=>Number(s.replace(/[^0-9]/g,''));
const money=(n,u)=>{const a=n*(u==='toman'?10:1);return Number.isSafeInteger(a)&&a>=0&&a<=9e12?a:null};
const unit=s=>/تومان|تومن/.test(s)?'toman':/ریال/.test(s)?'rial':'';
const incoming='واریز|بستانکار|افزایش|دریافت|برگشت وجه|وصول|به حساب شما نشست';
const outgoing='برداشت|بدهکار|کاهش|خرید|پرداخت|کارمزد|از حساب شما پرید';
const balance='مانده|موجودی|باقیمانده';
const literal=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function readAfter(s,label){
 if(!label)return null;
 const re=new RegExp('(?:'+label+')[ \\t:：=+−-]*(?:مبلغ[ :]*|به مبلغ[ :]*|حساب[ :]*مبلغ[ :]*)?('+number+')(?![0-9]|[.,٫][0-9])(?:[ \\t]*(ریال|تومان|تومن))?','g');
 const all=Array.from(s.matchAll(re));if(all.length!==1)return null;
 return {n:integer(all[0][1]),u:unit(all[0][2]||'')};
}
function parse(body,sender='',at=Date.now(),rules=[]){
 const s=norm(body).trim().replace(/−/g,"-");
 if(!s||s.length>4096||!safe(s))return null;
 const eligible=rules.filter(r=>r.sender===sender);
 const rule=eligible.find(r=>r.anchor&&s.includes(r.anchor))||eligible.find(r=>!r.anchor)||{};
 const bank=rule.bank||bankList.slice().sort((a,b)=>b.length-a.length).find(b=>s.startsWith('بانک '+b)||s.startsWith('*بانک '+b)||s.startsWith(b+'\n')||s.startsWith(b+' '))||'';
 const bi=readAfter(s,balance);
 const main=s.split(new RegExp(balance))[0];
 if(!main.trim())return null;
 const plus=new RegExp(incoming+'|(?:^|\\s)\\+\\s*\\d').test(main);
 const minus=new RegExp(outgoing+'|(?:^|\\s)-\\s*\\d').test(main);
 const dir=plus!==minus?(plus?'in':'out'):plus?'':rule.dir||'';
 const tagged=rule.label?readAfter(main,literal(rule.label)):null;
 const explicit=readAfter(main,'مبلغ');
 const byDir=readAfter(main,incoming+'|'+outgoing+'|(?:^|\\s)[+−-]');
 const vals=Array.from(main.matchAll(new RegExp('('+number+')\\s*(ریال|تومان|تومن)','g')));
 let v=tagged||explicit||byDir;
 if(!v&&vals.length===1)v={n:integer(vals[0][1]),u:unit(vals[0][2])};
 if(vals.length>1&&!tagged&&!explicit || v&&vals.length===1&&v.n!==integer(vals[0][1]) || /\d\s*(میلیون|هزار|میلیارد)/.test(main))v=null;
 if(!plus&&!minus&&!tagged&&!/(انتقال|پایا|ساتنا)/.test(main))return null;
 if(!v&&!vals.length&&!/مبلغ/.test(main)&&!bi)return null;
 if(vals.length>1||/[\d][,.٬،٫]\d{1,2}(?!\d)/.test(main.replace(/(?:^|\s)\d+(?:\.\d+){2,}(?=\s|$)/g,' '))&& !explicit && !vals.length)v=null;
 const u=v?.u||rule.unit||'';
 const acc=(s.match(/(?:شماره\s*)?(حساب|کارت|سپرده|شبا)\s*(?:شماره)?\s*[:：#]?\s*((?:IR)?[\d*Xx][\d*Xx.\-]{2,30})/i)||[]);
 const ref=(s.match(/(?:پیگیری|رهگیری|مرجع|شناسه تراکنش)\s*[:#-]?\s*([a-z0-9-]{3,32})/i)||[])[1]||'';
 const {date,time,receivedTime}=stamp(s,at);
 const type=(s.match(/کارت\s*به\s*کارت|پایا|ساتنا|پل\b|کارمزد|خرید|قسط|اجاره|چک|انتقال|برگشت وجه/)||[])[0]||'';
 const dotted=s.match(/(?:^|\n|(?:واریز به|برداشت از)\s*[:：]?)\s*(\d{1,8}(?:\.\d{1,18}){2,4})(?=\s|$)/);
 const account=acc[2]?acc[1]+' '+acc[2]:dotted?'حساب '+dotted[1]:'';
 const reviewRequired=receivedTime||!account||!bank||!dir||!u||!v?.u||!v?.n||!!rule.label||!!rule.dir||/[Xx*]/.test(account);
 return {sender,at,bank,dir,type,date:date||'',time,receivedTime,reviewRequired,ref,account,rawAmount:v?.n||null,unit:u,
 amount:v&&u?money(v.n,u):null,balance:bi&&(bi.u||rule.unit)?money(bi.n,bi.u||rule.unit):null};
}
const key=e=>JSON.stringify([e.sender,e.bank,e.account]);
const cash=(e)=>e.dir==='in'?e.amount:-e.amount;
const banks=s=>(s.accounts||[]).filter(a=>!a.archived&&a.kind==='bank');
const open=(s,e)=>!s.bankLinks?.[e.id]&&!e.ignored;
const dateGap=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/86400000;
function matches(s,e,items){
 const amount=e.amount,sign=e.dir==='in'?1:-1;
 if(!amount||!e.dir)return {people:[],invoices:[],checks:[],pairs:[],moves:[],recent:[],duplicates:[]};
 const bal=C.balances(s),moves=C.moneyMoves(s);
 const relevant=moves.filter(m=>m.amt===cash(e)&&(!e.acct||m.acct===e.acct)).reverse();
 const people=s.people.filter(p=>!p.archived&&bal[p.id]===cash(e));
 const invoices=s.invoices.filter(i=>i.type===(sign===1?'sale':'purchase')).map(i=>({i,left:C.invoiceInfo(s,i).remaining})).filter(x=>x.left>=amount).sort((a,b)=>(b.left===amount)-(a.left===amount));
 const checks=s.cheques.filter(c=>c.amount===amount&&c.direction===(sign===1?'receive':'pay')&&(c.cyc?C.chequeNext(c).includes(sign===1?'cleared':'paid'):!c.done)).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
 const pairs=items.filter(o=>open(s,o)&&o.id!==e.id&&o.dir&&o.dir!==e.dir&&o.amount===amount&&o.acct&&e.acct&&o.acct!==e.acct&&Math.abs(Date.parse(o.date+'T'+o.time+'Z')-Date.parse(e.date+'T'+e.time+'Z'))<=1800000);
 const duplicates=items.filter(o=>o.id!==e.id&&o.amount===amount&&o.dir===e.dir&&o.acct===e.acct&&o.date===e.date&&(e.ref&&o.ref===e.ref||o.time===e.time));
 const recent=moves.filter(m=>m.personId&&dateGap(m.date,e.date)<31&&m.amt===cash(e)).reverse().slice(0,5);
 return {people,invoices,checks,pairs,moves:relevant,recent,duplicates};
}
const kinds={person:'شخص',invoice:'فاکتور',internal:'انتقال بین حساب‌های خودم',income:'درآمد متفرقه',refund:'برگشت وجه',cheque:'چک',capital:'واریز سرمایه',expense:'هزینه فروشگاه',private:'هزینه شخصی',installment:'پرداخت اقساط',draw:'برداشت شخصی',fee:'کارمزد بانکی',other:'سایر موارد',link:'اتصال به سند موجود'};
const choices=d=>d==='in'?['person','invoice','internal','income','refund','cheque','capital','other']:['person','invoice','internal','expense','private','cheque','installment','draw','fee','other'];
function need(b,msg){if(!b)throw Error(msg)}
function plan(state,e,d,all){
 const s=JSON.parse(JSON.stringify(state)),k=d.kind,inward=e.dir==='in',a=e.amount;
 const b=id=>banks(s).some(x=>x.id===id);
 need(e.id&&open(s,e)&&b(e.acct)&&['in','out'].includes(e.dir)&&money(a,'rial')===a&&a>0&&C.validIso(e.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time),'مبلغ، زمان یا حساب معتبر نیست یا قبلاً ثبت شده است.');
 need(k==='link'||choices(e.dir).includes(k),'نوع نامعتبر است.');
 const links=s.bankLinks||(s.bankLinks={}),m=matches(s,e,all);
 const was=C.moneyMoves(s),ids=new Set(was.map(x=>x.id));
 let person=d.person, r, peer, move,ref;
 const data={date:e.date,amount:a,acct:e.acct,desc:[kinds[k],e.bank,e.time,e.ref,d.note].filter(Boolean).join(' · ').slice(0,240)};
 if(k==='link'){
   move=m.moves.find(x=>x.id===d.move);
   need(move,'سند با حساب، جهت یا مبلغ سازگار نیست.');
   person=move.personId;
 }else{
   need(!C.inClosed(s,e.date),'سال مالی بسته است.');
   const possible=m.moves.filter(x=>dateGap(e.date,x.date)<=3);
   need(!possible.some(x=>e.ref&&String(x.desc||'').split(' · ').includes(e.ref)),'این پیگیری قبلاً ثبت شده است. سند را متصل کنید.');
   need(d.distinct||(!possible.length&&!m.duplicates.length),'گردش مشابه پیدا شد. آن را متصل کنید یا مستقل بودن تراکنش را تأیید کنید.');
   if(k==='invoice'){
      const hit=m.invoices.find(x=>x.i.id===d.invoice);
      need(hit,'مبلغ بیشتر از مانده است یا فاکتور باز نیست.');person=hit.i.personId;ref=hit.i.id;
   }
   if(['person','invoice','refund'].includes(k)){
      need(s.people.some(x=>x.id===person&&!x.archived),'شخص فعال انتخاب کنید.');
      r=C.addTx(s,{...data,type:inward?'receipt':'payment',personId:person,ref});
   }else if(k==='internal'){
      need(b(d.other)&&e.acct!==d.other&&Number.isSafeInteger(d.fee)&&d.fee>=0&&d.fee<=9e12,'حساب دوم یا کارمزد معتبر نیست.');
      if(d.pair){peer=m.pairs.find(x=>x.id===d.pair&&x.acct===d.other);need(peer,'طرف دوم انتقال تغییر کرده است.');}
      need(d.distinct||!was.some(x=>x.acct===d.other&&x.amt===-cash(e)&&dateGap(e.date,x.date)<=3),'در حساب دوم گردش مشابهی وجود دارد.');
      r=C.addAcctTx(s,{...data,from:inward?d.other:e.acct,to:inward?e.acct:d.other,fee:d.fee});
   }else if(k==='expense'){
      r=C.addExpense(s,{...data,title:d.note||'هزینه فروشگاه',note:data.desc,category:'فروشگاه'});
   }else if(k==='cheque'||k==='installment'){
      const c=m.checks.find(x=>x.id===d.check&&(x.kind==='installment')===(k==='installment'));
      need(c,'چک یا قسط سازگار انتخاب کنید.');person=c.personId;
      if(c.cyc&&!inward)need(c.acct===e.acct,'حساب چک متفاوت است.');
      r=c.cyc?C.chequeAct(s,c.id,inward?'cleared':'paid',data):C.completeCheque(s,c.id,true,e.date,e.acct);
   }else{
      const code=({income:'4201',draw:'3103',private:'3103',capital:'3103',fee:'6200',other:d.code})[k];
      need(['4201','3103','6200','6900','6100'].includes(code),'حساب مقابل سند را انتخاب کنید.');
      r=C.addVoucher(s,{...data,lines:[{acc:C.acctKey(s,e.acct),dr:inward?a:0,cr:inward?0:a},{acc:code,dr:inward?0:a,cr:inward?a:0}]});
   }
   need(r?.ok,r?.error||'ثبت ناموفق بود.');
   const added=C.moneyMoves(s).filter(x=>!ids.has(x.id));
   move=added.find(x=>x.acct===e.acct&&x.amt===cash(e));need(move,'گردش بانکی مورد انتظار ایجاد نشد.');
   if(peer){
      const other=added.find(x=>x.acct===peer.acct&&x.amt===cash(peer)&&x.kind==='xfer');
      need(other,'طرف مقابل انتقال تأیید نشد.');links[peer.id]={move:other.id,kind:k,acct:peer.acct,amount:peer.amount,date:peer.date};
   }
 }
 links[e.id]={move:move.id,kind:k,acct:e.acct,amount:a,date:e.date,person,at:Date.now()};
 return {s,move,person,peer,before:person?C.balanceOf(state,person):null,after:person?C.balanceOf(s,person):null};
}
function differences(s,items){
 const amounts=C.accountBalances(s),latest=new Map();
 for(const x of items.filter(x=>!x.ignored&&x.acct&&x.balance!=null&&x.balanceVerified&&C.validIso(x.date)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)||a.at-b.at))latest.set(x.acct,x);
 return Array.from(latest.values(),e=>({e,book:amounts[e.acct],delta:amounts[e.acct]-e.balance})).filter(x=>Number.isFinite(x.delta));
}
const api={bankList,parse,norm,safe,integer,money,key,matches,plan,choices,kinds,banks,open,differences,cash};
if(typeof module==='object')module.exports=api;else root.BankEngine=api;
})(globalThis);
