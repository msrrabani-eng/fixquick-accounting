const C=require('../www/core'),a=require('assert/strict'),date='2026-12-10';
function fixture(){
 const s=C.emptyState();C.migrate(s);s.settings.serialCoreStrict=true;
 const [v,p,q]=['فروشنده','علی','سارا'].map(name=>C.addPerson(s,{name}).person.id);
 const [productId,buy,sell]=['کابل','آیفون ۱۳','آیفون ۱۴'].map((name,i)=>C.addProduct(s,{name,serialReq:i>0}).product.id);
 const doc=(type,price,qty=1,paid=0)=>({date,type,personId:type==='purchase'?v:p,paid,items:[{productId,price,qty}]});
 const add=(...args)=>{const r=C.addInvoice(s,doc(...args));a.ok(r.ok,r.error);return r.invoice};
 return {s,v,p,q,productId,buy,sell,doc,add};
}
{
 const {s,p,q,doc,add,productId}=fixture();
 add('purchase',100);const i=add('sale',140);add('purchase',200);
 const r=add('sale_return',140);
 a.equal(C.report(s).net,0);a.equal(C.replay(s).stock[productId].avg,150);
 a.equal(C.invoiceInfo(s,i).remaining,0);a.equal(C.invoiceInfo(s,r).remaining,0);
 a.equal(C.invoiceInfo(s,i).returnStatus,'برگشت کامل');
 a.equal(C.balanceOf(s,p),0);
 a.ok(!C.deleteInvoice(s,i.id).ok);
 a.ok(!C.editInvoice(s,i.id,{...doc('sale',140),personId:q}).ok);
 a.ok(C.parseBackup(C.exportJSON(s)).ok);
}
{
 const {s,p,q,doc,add}=fixture();add('purchase',100,2);const i=add('sale',140,2,70);
 const row={type:'receipt',personId:p,amount:210,ref:i.id,date};
 for(const x of [{personId:q},{amount:211},{type:'payment'}])a.ok(!C.addTx(s,{...row,...x}).ok);
 a.ok(!C.editInvoice(s,i.id,{...doc('sale',140,2,70),personId:q}).ok);
 const r=add('sale_return',140);
 a.equal(C.invoiceInfo(s,i).remaining,70);a.equal(C.invoiceInfo(s,r).remaining,0);
 a.ok(C.addTx(s,{...row,amount:70}).ok);
 a.equal(C.balanceOf(s,p),0);
}
{
 const {s,p,add}=fixture();add('purchase',100);const i=add('sale',140,1,140);
 const r=add('sale_return',140);
 a.equal(C.invoiceInfo(s,r).remaining,140);a.equal(C.invoiceInfo(s,i).remaining,0);
 a.equal(C.balanceOf(s,p),-140);
}
for(let n=1;n<19;n++)for(let d=0;d<=100*n;d+=2){
 const r=C.invoiceTotals({items:Array(n).fill({qty:1,price:100}),discount:d});
 a.ok(r.lines.every(l=>l.discount>=0&&l.net>=0));a.equal(r.lines.reduce((t,l)=>t+l.net,0),r.total);
}
for(const method of ['cash','credit','cheque']){
 const {s,v,p,buy,sell}=fixture();
 const outgoing='490154203237518',incoming='356938035643809';
 a.ok(C.addInvoice(s,{type:'purchase',personId:v,date,items:[{productId:sell,price:100,qty:1,note:outgoing}]}).ok);
 const before=JSON.stringify(s),d={date,personId:p,buy,sell,outgoing,incoming,cost:80,price:150,acct:1,method,dueDate:date,serial:'12345'};
 const res=C.trade87(s,d);a.ok(res.ok,res.error);a.equal(JSON.stringify(s),before);
 const st=res.state;a.equal(C.balanceOf(st,p),method==='credit'?70:0);
 a.equal(C.accountBalances(st)[1],method==='cash'?70:0);a.equal(C.report(st).net,50);
 a.equal(C.invoiceInfo(st,res.invoice).remaining,method==='credit'?70:0);
 a.ok(!C.deleteInvoice(st,res.invoice.id).ok);a.ok(C.parseBackup(C.exportJSON(st)).ok);
 a.ok(!C.trade87(st,d).ok);
}
console.log('unified 87 OK');
