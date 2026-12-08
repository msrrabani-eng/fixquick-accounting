'use strict';
const assert=require('node:assert/strict'), C=require('../www/core.js');
const day='2026-11-18', next='2026-11-19';
const yes=r=>{assert.ok(r.ok,r.error);return r;};
function world(multi=false){const s=C.emptyState(); C.migrate(s);const seller=yes(C.addPerson(s,{name:'تامین کننده'})).person.id,buyer=yes(C.addPerson(s,{name:'مشتری'})).person.id,a=yes(C.addProduct(s,{name:'کابل',serialReq:false})).product.id,b=yes(C.addProduct(s,{name:'شارژر',serialReq:false})).product.id;const other=multi?yes(C.addWarehouse(s,{name:'انبار دوم'})).warehouse.id:null;return {s,seller,buyer,a,b,other,wh:multi?C.mainWh(s):undefined};}
const line=(productId,qty,price=100)=>({productId,qty,price});
function buy(w,items,date=day,wh=w.wh){return yes(C.addInvoice(w.s,{type:'purchase',personId:w.seller,date,items,wh})).invoice;}
function sell(w,items,date=day){return yes(C.addInvoice(w.s,{type:'sale',personId:w.buyer,date,items,wh:w.wh,paid:50,method:'cash'})).invoice;}
function edit(w,i,items,extra={}){return C.editInvoice(w.s,i.id,{...i,items,paid:50,...extra});}
for(const multi of [false,true]){
  const w=world(multi);buy(w,[line(w.a,1)]);const i=sell(w,[line(w.a,1,200)]);buy(w,[line(w.b,2)]);
  const before=JSON.stringify(w.s), view=C.invoiceStockView(w.s,i.id,w.wh);
  assert.deepEqual(view(w.a),{current:0,prior:1,available:1});assert.deepEqual(view(w.b),{current:2,prior:0,available:2});
  const items=[...i.items,line(w.b,1,300)],fail=edit(w,i,items);assert.equal(fail.ok,false);assert.equal(fail.stockIssue,true);assert.equal(fail.canReorder,true);assert.equal(JSON.stringify(w.s),before);
  const fixed=yes(edit(w,i,items,{reorderStock:true})).invoice;assert.equal(fixed.id,i.id);assert.equal(fixed.no,i.no);assert.equal(fixed.date,i.date);assert.equal(C.replay(w.s).stock[w.a].stock,0);assert.equal(C.replay(w.s).stock[w.b].stock,1);assert.equal(C.balanceOf(w.s,w.buyer),450);assert.equal(C.invoiceInfo(w.s,fixed).remaining,450);assert.equal(C.replay(w.s).cogs[i.id],200);
  assert.deepEqual(C.audit(w.s),[]);assert.ok(C.trialBalance(w.s).balanced);const restored=yes(C.parseBackup(C.exportJSON(w.s))).state;assert.equal(C.replay(restored).stock[w.b].stock,1);assert.equal(restored.invoices.find(x=>x.id===i.id).stockOrder,fixed.stockOrder);
  yes(edit(w,fixed,items));const again=JSON.stringify(w.s);const shortage=edit(w,fixed,[...i.items,line(w.b,3,300)]);assert.equal(shortage.ok,false);assert.equal(shortage.canReorder,false);assert.equal(JSON.stringify(w.s),again);
  sell(w,[line(w.b,1,300)]);assert.equal(C.replay(w.s).stock[w.b].stock,0);assert.deepEqual(C.audit(w.s),[]);
}
{
 const w=world();buy(w,[line(w.a,1)]);const i=sell(w,[line(w.a,1,200)]);buy(w,[line(w.b,1)],next);const before=JSON.stringify(w.s), r=edit(w,i,[...i.items,line(w.b,1,300)]);assert.equal(r.ok,false);assert.equal(r.canReorder,false);assert.equal(JSON.stringify(w.s),before);assert.equal(edit(w,i,[...i.items,line(w.b,1,300)],{reorderStock:true}).ok,false);assert.equal(JSON.stringify(w.s),before);
}
{
 const w=world(true);buy(w,[line(w.a,1)]);const i=sell(w,[line(w.a,1,200)]);buy(w,[line(w.b,1)],day,w.other);const before=JSON.stringify(w.s),r=edit(w,i,[...i.items,line(w.b,1,300)]);assert.equal(r.ok,false);assert.equal(r.canReorder,false);assert.equal(JSON.stringify(w.s),before);assert.equal(C.invoiceStockView(w.s,i.id,w.wh)(w.b).current,0);assert.equal(C.invoiceStockView(w.s,i.id,w.other)(w.a).prior,0);
}
{
 const w=world();buy(w,[line(w.a,2),line(w.b,2)]);const i=sell(w,[line(w.a,2,200)]);yes(edit(w,i,[...i.items,line(w.b,1,300)]));assert.equal(C.replay(w.s).stock[w.a].stock,0);assert.equal(C.replay(w.s).stock[w.b].stock,1);assert.deepEqual(C.audit(w.s),[]);
}
{
 const w=world();buy(w,[line(w.a,1)]);const i=sell(w,[line(w.a,1,200)]);buy(w,[{...line(w.b,1),note:'123456789012345'}]);const items=[...i.items,{...line(w.b,1,300),note:'123456789012345'}],r=edit(w,i,items);assert.equal(r.ok,false);assert.equal(r.canReorder,false);assert.equal(edit(w,i,items,{reorderStock:true}).ok,false);
}
console.log('PASS stock edit: same-day recovery, original units, true shortage, historical dates, wrong warehouse, serial restriction, financial totals, replay and backup');
