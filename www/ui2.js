/* UI 2.0: presentation only. All accounting writes continue through existing handlers. */
'use strict';
const UI2_DEFAULT={compact:true,sticky:true,optional:true,shortWarnings:true,showWords:true,showInvoiceNo:true,foldRows:true};
function ui2Prefs(){return Object.assign({},UI2_DEFAULT,S.settings.invoiceUI||{});}
function ui2SettingsCard(){const p=ui2Prefs();const opts=[['compact','اقلام و فرم فشرده'],['foldRows','امکان جمع‌کردن اقلام تکمیل‌شده'],['sticky','نوار ثابت مبلغ نهایی و ثبت'],['optional','جمع‌کردن بخش تخفیف، مالیات و توضیحات'],['shortWarnings','هشدار کوتاه با جزئیات بازشدنی'],['showWords','نمایش مبلغ نهایی به حروف'],['showInvoiceNo','نمایش خلاصه شماره و تاریخ فاکتور']];return '<form id="ui2-settings" class="card"><div class="ch">'+ico('settings')+'مدیریت نمایش فاکتورها</div><p class="hint">این تنظیمات فقط نمایش و فرم ثبت را تغییر می‌دهند؛ محاسبات، مبالغ و اطلاعات فاکتورها ثابت می‌مانند.</p>'+opts.map(([k,label])=>'<label class="ui2-setting"><span>'+label+'</span><input type="checkbox" role="switch" name="'+k+'"'+(p[k]?' checked':'')+'></label>').join('')+'<button type="submit" class="btn blue">ذخیره تنظیمات فاکتور</button><button type="button" class="btn ghost" id="ui2-reset">بازگرداندن پیش‌فرض‌ها</button></form>';}
function ui2UpdateTotal(f){const b=f.querySelector('#ui2-total');if(b)b.textContent=fmt(+f.dataset.total||0)+' '+UNIT();}
function ui2RowWarnings(el,w){const p=ui2Prefs(), html=w.map(x=>'<span class="'+x[0]+'">'+esc(x[1])+'</span>').join('');if(!p.shortWarnings||!w.some(x=>x[0]!=='ok')){if(el.innerHTML!==html)el.innerHTML=html;return;}const warnings=w.filter(x=>x[0]!=='ok'),open=!!el.querySelector('details[open]');const markup='<details class="ui2-warning"'+(open?' open':'')+'><summary>'+ico('alert')+fa(warnings.length)+' هشدار · جزئیات</summary>'+html+'</details>';if(el.innerHTML!==markup)el.innerHTML=markup;}
function ui2Invoice(main) {
  const f = main.querySelector('#nf');
  if (!f || f.dataset.ui2Mounted) return;
  f.dataset.ui2Mounted = '1';
  const p = ui2Prefs();
  f.classList.toggle('ui2-compact', p.compact);
  f.classList.toggle('ui2-sticky', p.sticky);
  f.classList.toggle('ui2-no-words', !p.showWords);
  f.classList.toggle('invoice-meta-mask', !p.showInvoiceNo);
  f.querySelector('.invoice-options').open = !p.optional || !!f.discount.value.trim() || !!f.note.value.trim();
  f.querySelector('.invoice-payment').open = !!f.paid.value.trim() || mixedRowsOf(f).length > 0;
  ui2UpdateTotal(f);
}
function ui2StockMenu(main){const bar=main.querySelector('.ptools');if(!bar||bar.querySelector('.ui2-stock-menu'))return;const buttons=[...bar.querySelectorAll('button')],extras=buttons.filter(b=>b.dataset.act!=='scanProd');if(!extras.length)return;const d=document.createElement('details');d.className='ui2-stock-menu';const sum=document.createElement('summary');sum.setAttribute('aria-label','ابزارهای بیشتر انبار');sum.innerHTML='<span aria-hidden="true">⋯</span> ابزارهای انبار';d.append(sum);const menu=document.createElement('div');menu.className='ui2-menu-items';extras.forEach(b=>{const label=document.createElement('span');label.className='ui2-tool-label';for(const n of [...b.childNodes])if(n.nodeType===3)label.append(n);b.append(label);menu.append(b);});d.append(menu);bar.classList.add('ui2-stock-toolbar');bar.append(d);menu.addEventListener('click',()=>{d.open=false;});}
function ui43SearchClear(input){const b=input?.closest('.sbox')?.querySelector('.pclr');if(b)b.hidden=!input.value;}
function ui2SearchLink(main){const sb=main.querySelector('.sbox');if(!sb)return;ui43SearchClear(sb.querySelector('input'));if(sb.parentElement.classList.contains('ui2-search-row'))return;const row=document.createElement('div');row.className='ui2-search-row';sb.before(row);row.append(sb);const b=document.createElement('button');b.type='button';b.className='ui2-search-all';b.title='جستجو در کل حسابداری';b.setAttribute('aria-label',b.title);b.innerHTML=ico('search');b.onclick=()=>{if(!routeAllowed('search'))return;const input=sb.querySelector('input');UI.searchQ=input?input.value:'';goHash('#/search');};row.append(b);}
function ui2Mount(main,page){if(main.dataset.page==='restricted')return;if(page==='new'||page==='edit')ui2Invoice(main);if(page==='products')ui2StockMenu(main);if(page!=='search'&&page!=='new'&&page!=='edit')ui2SearchLink(main);if(page==='settings'&&isAdmin()){const f=main.querySelector('#ui2-settings');if(f){const persist=async p=>{if(!isAdmin())return;const prev=S.settings.invoiceUI;S.settings.invoiceUI=p;if(!(await save())){S.settings.invoiceUI=prev;return;}toast('تنظیمات نمایش فاکتور ذخیره شد.');render();};f.onsubmit=e=>{e.preventDefault();persist(Object.fromEntries(Object.keys(UI2_DEFAULT).map(k=>[k,f.elements.namedItem(k).checked])));};f.querySelector('#ui2-reset').onclick=()=>persist({...UI2_DEFAULT});}}}

function ui2LineNote(row, item) {
  const details = row.querySelector('.invoice-line-note');
  const product = Core.byId(S.products, item.productId);
  const required = !!product && Core.serialRequired(S, product);
  if (details.dataset.product !== String(item.productId)) {
    details.dataset.product = item.productId;
    details.open = !!row.querySelector('[name=sn]').value.trim();
    details.querySelector('summary').textContent = required ? 'توضیحات قلم' : 'توضیحات یا سریال قلم';
  }
}

// Explicitly fold a completed item without removing or disabling any financial fields.
function ui2SyncRow(row,item){
  if(!row||!item)return;const p=ui2Prefs();let bar=row.querySelector('.ui2-line-fold');
  if(!p.foldRows){if(bar)bar.remove();row.classList.remove('ui2-folded');return;}
  if(!bar){bar=document.createElement('div');bar.className='ui2-line-fold';bar.innerHTML='<span class="ui2-line-summary"></span><button type="button" class="mini ui2-fold-btn" aria-expanded="true"></button>';row.querySelector('.pick').after(bar);const btn=bar.querySelector('button');btn.onclick=()=>{if(btn.disabled)return;row.classList.toggle('ui2-folded');ui2SyncRow(row,readInvoice().items[$$('.it-row',$('#nf')).indexOf(row)]);};}
  const valid=!!item.productId&&item.qty>0&&Number.isFinite(item.price)&&item.price>=0&&!Core.serialProblems(S,[item]).length;
  if(!valid)row.classList.remove('ui2-folded');const folded=row.classList.contains('ui2-folded'),btn=bar.querySelector('button');
  const canFold = valid && (folded || row.parentElement.childElementCount > 1);
  bar.hidden=!canFold;btn.disabled=!canFold;btn.setAttribute('aria-expanded',String(!folded));btn.textContent=folded?'ویرایش قلم':'جمع‌کردن قلم';
  bar.querySelector('.ui2-line-summary').textContent=folded?Core.fmtQty(item.qty)+' × '+fmt(item.price)+' = '+fmt(Math.round(item.qty*item.price))+' '+UNIT():'';
}
