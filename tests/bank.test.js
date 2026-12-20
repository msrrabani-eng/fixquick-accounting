const A=require('node:assert/strict'),C=require('../www/core'),B=require('../www/bank-engine');
const e=B.parse('بانک ملت\nحساب:1234\nواریز ۲۵۰٬۰۰۰ تومان\nمانده ٣٠٠,٠٠٠ ریال\nپیگیری:5312\n1405/07/13 14:35');
A.equal(e.amount,2500000);A.equal(e.balance,300000);A.equal(e.ref,'5312');A.equal(e.date,'2026-10-05');A.equal(e.time,'14:35');
A.equal(B.parse('برداشت ۱،۰۰۰ ریال').dir,'out');
A.equal(B.parse('برداشت 2500 مانده 3000 ریال').amount,null);
A.equal(B.parse('برداشت مانده 3000 ریال').amount,null);
A.equal(B.parse('واریز 123 ریال رمز پویا 4321'),null);
A.equal(B.parse('اعتبار:1234','A',Date.now(),[{sender:'A',bank:'ملت',label:'اعتبار',dir:'in',unit:'toman'}]).amount,12340);
const s=C.emptyState();C.migrate(s);
const a=C.addAccount(s,{kind:'bank',name:'ملت اول'}).account.id,b=C.addAccount(s,{kind:'bank',name:'ملت دوم'}).account.id;
const p=C.addPerson(s,{name:'رضا'}).person.id;
Object.assign(e,{id:'a',acct:a});
const f={...e,id:'b',dir:'out',acct:b,account:'حساب 2345'};
A.notEqual(B.key(e),B.key(f));A.equal(B.matches(s,e,[f]).pairs.length,1);
const result=B.plan(s,e,{kind:'internal',other:b,pair:f.id,fee:10},[f]).s;
A.equal(C.accountBalances(result)[a],e.amount);A.equal(C.accountBalances(result)[b],-e.amount-10);
A.equal(C.moneyMoves(s).length,0);A.throws(()=>B.plan(result,f,{kind:'fee'},[]));
const d={kind:'person',person:p},r=B.plan(s,e,d,[]).s;
A.throws(()=>B.plan(r,e,d,[]));const copy={...e,id:'c',ref:'8888'};
A.throws(()=>B.plan(r,copy,d,[]));
A.equal(C.moneyMoves(B.plan(r,copy,{kind:'link',move:C.moneyMoves(r)[0].id},[]).s).length,1);
A.equal(C.moneyMoves(B.plan(r,copy,{...d,distinct:true},[]).s).length,2);
A.equal(B.differences(r,[{...e,balanceVerified:true}])[0].delta,e.amount-e.balance);
const productId=C.addProduct(s,{name:'کابل'}).product.id;
A.ok(C.addInvoice(s,{type:'purchase',personId:p,date:e.date,items:[{productId,qty:2,price:e.amount}]}).ok);
const inv=s.invoices[0],pay={kind:'invoice',invoice:inv.id};
const part=B.plan(s,f,pay,[]).s;
A.equal(C.invoiceInfo(part,part.invoices[0]).remaining,e.amount);
const paid=B.plan(part,{...f,id:'second',ref:'23456'},{...pay,distinct:true},[]).s;
A.equal(C.invoiceInfo(paid,paid.invoices[0]).remaining,0);
console.log('Bank engine verified');
const received=Date.parse('2026-12-20T14:00:00Z');
for(const msg of ['واریز انجام نشد','پرداخت ناموفق','درخواست برداشت','شناسه تایید برداشت از حساب','تأیید پرداخت','ورود به همراه بانک','برداشت در انتظار','واریز انجام نگردید','خرید لغو شد','برداشت رمز یکبار مصرف','کد 12345 جهت پرداخت','موجودی','درخواست پایا','واریز در حال پردازش','خرید ناموفق با کارت'])A.equal(B.parse(msg+'\nمبلغ: 12,000 ریال'),null,msg);
for(const [sign,dir] of [['+','in'],['-','out'],['−','out']]){
 const msg='10.12345.1\n'+sign+'۱٬۰۰۰٬۰۰۰\n09/22 18:55\nمانده:2,500,000';
 const x=B.parse(msg,'R',received);
 A.equal(x.amount,null);A.equal(x.dir,dir);A.equal(x.rawAmount,1000000);A.equal(x.date,'2026-12-13');A.equal(x.account,'حساب 10.12345.1');
 const y=B.parse(msg,'R',received,[{sender:'R',unit:'rial',bank:'رسالت'}]);
 A.equal(y.amount,1000000);A.equal(y.balance,2500000);A.ok(y.reviewRequired);
}
for(const bank of ['سپه','گردشگری']){
 const y=B.parse('*بانك '+bank+'*\nکارت\nواريز به: 123.456.789.1\nمبلغ: 8,400,000 ريال\n05/05/09_21:36\nموجودي: 12,000,000 ريال','',received);
 A.equal(y.bank,bank);A.equal(y.time,'21:36');A.equal(y.date,C.jalaliToIso('1405/05/09'));A.equal(y.amount,8400000);A.equal(y.balance,12000000);A.equal(y.account,'حساب 123.456.789.1');
}
const compact=B.parse('بانک ملت\nواریز 1000 ریال\n0922-1835','',received);
A.equal(compact.time,'18:35');A.equal(compact.date,'2026-12-13');
for(const [word,dir] of [['به حساب شما نشست','in'],['از حساب شما پرید','out']]){
 const z=B.parse('بلو\n120,000 ریال '+word+'\nموجودی: 400,000 ریال');
 A.equal(z.dir,dir);A.equal(z.amount,120000);A.equal(z.balance,400000);
}
console.log('Bank format and rejection checks passed');
