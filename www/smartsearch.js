/* Fix Quick — unified, read-only, offline search across accounting records.
 * Only computes suggestions. Never writes to the state, IndexedDB, or journals.
 */
(function (root) {
  'use strict';
  const C = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Core;
  const FILLER = new Set(['چک','چکها','چکهای','چکهای','چکی','سریال','شماره','شمارهچک','فاکتور','فاکتورها','فاکتورهای','رسید','رسیدها','تراکنش','تراکنشها','هزینه','هزینهها','هزینههای','بانک','بانکی','حساب','حسابها','مشتری','مشتریان','شخص','اشخاص','پرداخت','پرداختها','دریافت','دریافتها','واریز','واریزی','حواله','فروش','خرید','کالا','کالاها','محصول','محصولات','در','از','به','برای','مربوط','ها','های','رو','را','اون','این','یک','یه','لطفا','نشون','بده','پیدا','کن','بگرد','تمام','همه','مبلغ','مبالغ','چقدر','چه','تا','حدود','نزدیک','نزدیکترین','بیشتر','کمتر','بالای','زیر','تومان','تومن','ریال','میلیون','ملیون','میلیارد','ملیارد','هزار','امروز','دیروز','سررسید','تاریخ','موعد','صندوق','موجود','خرج','شده','شدهها','اخیر','ماه','اینماه','ماهقبل','قبلی','قبلا','اصلی']);
  const MILLION = { 'هزار':1000, 'میلیون':1000000, 'ملیون':1000000, 'میلیارد':1000000000, 'ملیارد':1000000000 };
  const STATUS = { box:['صندوق','موجود','دریافتی'], bank:['وصول','بانک'], spent:['خرج','واگذار'], issued:['صادر','پرداختی'], cleared:['وصول','پاس'], bounced:['برگشتی'], returned:['عودتی'], paid:['پاس'], cancelled:['باطل'] };
  const stateWords = q => {
    const s = C.norm(q);
    if (/داخل صندوق|در صندوق|صندوق/.test(s)) return 'box';
    if (/خرج شده|خرجشده/.test(s)) return 'spent';
    if (/برگشت|برگشتی/.test(s)) return 'bounced';
    if (/پاس نشده|وصول نشده/.test(s)) return 'open';
    if (/واگذار به بانک|در بانک/.test(s)) return 'bank';
    if (/عودت|عودتی/.test(s)) return 'returned';
    if (/باطل/.test(s)) return 'cancelled';
    if (/پاس شده|پاسشده|وصول شده|وصولشده/.test(s)) return 'cleared';
    if (/صادر شده|صادره/.test(s)) return 'issued';
    return '';
  };
  const exactDate = q => {
    const m = C.toEn(q).match(/(?:^|\D)(1[34]\d{2}|20\d{2})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:\D|$)/);
    if (!m) return '';
    if (Number(m[1]) < 1600) return C.jalaliToIso([m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('/')) || '';
    return [m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-');
  };
  const amountFrom = q => {
    const raw = C.toEn(q).replace(/(\d)[,٬،](?=\d{3}(?!\d))/g, '$1');
    const m = raw.match(/(\d+(?:[.٫]\d+)?)\s*(هزار|میلیون|ملیون|میلیارد|ملیارد)\s*(تومان|تومن|ریال)?/);
    if (m) return {rial:Math.round(Number(m[1].replace('٫','.'))*MILLION[m[2]]*(m[3]==='ریال'?1: m[3]?10: C.unit==='toman'?10:1)), term:m[0]};
    const big = raw.match(/(?:^|\D)(\d{5,13})\s*(تومان|تومن|ریال)?(?:\D|$)/);
    if (big) return {rial:Number(big[1])*(big[2]==='ریال'?1:big[2]?10:C.unit==='toman'?10:1), term:big[0]};
    return null;
  };
  function parse(q, o) {
    const s = String(q||'').trim(), en = C.toEn(s), n = C.norm(s);
    const mode = /(?:^|\s)چک(?:\s|$)|چکها|چکهای|سریال چک|سررسید|چکای/.test(n) ? 'cheques' : /هزینه|اجاره|قبض/.test(n)?'expenses':/فاکتور/.test(n)?'invoices':/تراکنش|رسید|پرداخت|دریافت|واریز/.test(n)?'tx':'';
    const ident = /(?:شماره(?:\s+(?:چک|فاکتور|کارت|حساب|موبایل|تلفن))?|سریال|imei|ایمی|بارکد|کد|کارت|شبا)\s*[:：]?\s*([0-9]{3,26})(?![0-9])/i.exec(en);
    const rawQuery=ident?en.replace(ident[0],' '):en;
    const moneyRange=/بین\s+(\d+(?:[.٫]\d+)?)\s*(هزار|میلیون|ملیون|میلیارد|ملیارد)?\s*(?:تا|و)\s*(\d+(?:[.٫]\d+)?)\s*(هزار|میلیون|ملیون|میلیارد|ملیارد)?\s*(تومان|تومن|ریال)?/.exec(rawQuery);
    let band=null;
    if(moneyRange&&(moneyRange[2]||moneyRange[4]||moneyRange[5])){const scale=moneyRange[5]==='ریال'?1:moneyRange[5]||C.unit==='toman'?10:1;const a=Number(moneyRange[1].replace('٫','.'))*(MILLION[moneyRange[2]||moneyRange[4]]||1)*scale,b=Number(moneyRange[3].replace('٫','.'))*(MILLION[moneyRange[4]||moneyRange[2]]||1)*scale;if(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a<=b)band={min:a,max:b};}
    const U = C.understand(band?rawQuery.replace(moneyRange[0],' '):rawQuery,o), date = exactDate(s);
    const upcoming = /(?:^|\s)(\d{1,3})\s*روز\s*(?:اینده|بعدی)(?:\s|$)/.exec(n);
    if(upcoming && +upcoming[1]>0){const today=(o&&o.today)||C.todayISO();U.range={from:today,to:C.addDays(today,+upcoming[1]),label:upcoming[1]+' روز آینده'};}
    const dateSpan = (en.match(/(?:1[34]\d{2}|20\d{2})[\/.-]\d{1,2}[\/.-]\d{1,2}/g)||[]);
    if(dateSpan.length===2 && /تا/.test(n)){const from=exactDate(dateSpan[0]),to=exactDate(dateSpan[1]);if(from&&to&&from<=to)U.range={from,to,label:dateSpan.join(' تا ')};}
    const explicitMoney = /(?:هزار|میلیون|ملیون|میلیارد|ملیارد|تومان|تومن|ریال)/.test(n);
    const amount = !band && (explicitMoney || /بالای|بیشتر از|کمتر از|زیر|حداقل|حداکثر/.test(n)) ? (U.cond && U.cond.money ? U.cond.v : U.amount != null ? U.amount : (amountFrom(ident?en.replace(ident[0],' '):s)||{}).rial) : null;
    let clean = U.clean;
    if(upcoming)clean=clean.replace(/\b\d{1,3}\b/,' ').replace(/اینده|بعدی/g,' ');
    if(date) clean=clean.replace(/(?:1[34]\d{2}|20\d{2})[ /\-.]\d{1,2}[ /\-.]\d{1,2}/g,' ');
    const extra = new Set(['و','از','به','تا','با','که','کدوم','کدام','بده','نمایش','لیست','فهرست','چکای','ایمی','imei','بارکد','کد','کارت','شبا','شماره','پاس','وصول','برگشت','برگشتی','صادر','صادره','خرجشده','پاسشده','وصولشده','دریافتی','پرداختی','عودتی','باطل','نشده','واگذار','عودت','گذشته','پیش','روز','هفته','اخیر','بعدی','اینده','ثبت','نشون','شده']);
    const words = C.sTokens(clean).filter(t=>!FILLER.has(t)&&!extra.has(t));
    const id = ident ? ident[1] : (!explicitMoney && !date && !U.range ? (en.match(/\b\d{4,26}\b/)||[])[0]||'' : '');
    const status = mode==='cheques' ? stateWords(s) || (upcoming?'open':'') : '';
    const threshold = /حداقل|بیشتر یا مساوی/.test(n)?'ge':/حداکثر|کمتر یا مساوی/.test(n)?'le':/بالای|بیشتر از|بالاتر از/.test(n)?'gt':/کمتر از|زیر|پایینتر از/.test(n)?'lt':/حدود|نزدیک/.test(n)?'near':'eq';
    const direction = mode==='cheques' ? (/دریافتی/.test(n)?'receive':/پرداختی/.test(n)?'pay':'') : '';
    const type = mode==='invoices' ? (/فروش/.test(n)?'sale':/خرید/.test(n)?'purchase':'') : mode==='tx' ? (/دریافت|واریز/.test(n)?'receipt':/پرداخت/.test(n)?'payment':'') : '';
    return {words, amount:amount===false||amount==null?null:amount, band, date:dateSpan.length===2&&U.range?'':date, range:dateSpan.length===2&&U.range?U.range:date?null:U.range, mode,status,threshold,id,identifier:!!ident,idLabel:ident?ident[0].replace(/[0-9]+$/,'').trim():'',serialOnly:!!ident&&/سریال|imei|ایمی/i.test(ident[0])&&mode!=='cheques',direction,type,raw:en};
  }
  const dateOK = (p,...dates) => !p.date&&!p.range || dates.some(d=>d && (p.date?d===p.date:(!p.range.from||d>=p.range.from)&&(!p.range.to||d<=p.range.to)));
  const checkOK = (c,p) => (!p.status || (p.status==='cleared'?['cleared','paid'].includes(c.state):p.status==='open'?['box','bank','spent','issued'].includes(c.state):c.state===p.status)) && (!p.direction||c.direction===p.direction) && dateOK(p,...(/سررسید|روز آینده|روز بعدی/.test(p.raw)?[c.dueDate]:/تاریخ ثبت/.test(p.raw)?[c.date]:[c.date,c.dueDate])) && matchAmount(c.amount,p);
  const idOK=(p,...fields)=>!p.identifier||fields.some(v=>C.toEn(String(v||'')).replace(/\D/g,'').includes(p.id));
  const personIdOK=(p,x)=>idOK(p,x.code,x.phone)||(p.identifier&&C.entityGuard&&C.entityGuard.personScore(x,p.id)>=900);
  const matchAmount = (a, p) => {
    if(p.band)return Number.isFinite(+a)&&Math.abs(+a)>=p.band.min&&Math.abs(+a)<=p.band.max;
    if (p.amount == null) return true;
    if (!Number.isFinite(+a)) return false;
    const v=Math.abs(+a), q=p.amount;
    if (p.threshold==='ge') return v>=q;
    if (p.threshold==='le') return v<=q;
    if (p.threshold==='gt') return v>q;
    if (p.threshold==='lt') return v<q;
    if (p.threshold==='near') return Math.abs(v-q) <= Math.max(1,q*.1);
    return v===q;
  };
  const matchText = (txt,p) => {
    if (!p.words.length) return 1;
    const t = String(txt||'');
    // Core.matchScore normalizes Persian/Arabic digits, names, common aliases and tolerates short typos.
    const score = C.matchScore(t,p.words.join(' '));
    return score > 0 ? score : 0;
  };
  const numTail = (txt,id) => id.length>=4 && C.toEn(String(txt||'')).replace(/\D/g,'').endsWith(id);
  function find(st, query, o) {
    o=o||{}; const p=parse(query,o), max=Math.min(100,Math.max(1,o.limit||12)), active=!!String(query||'').trim();
    const out={people:[],products:[],invoices:[],cheques:[],expenses:[],tx:[],accounts:[],parsed:p,counts:{},sums:{}};
    if (!active || (!p.mode&&!p.words.length&&!p.identifier&&!p.range&&!p.date&&p.amount==null&&!p.band)) return out;
    const pe=new Map((st.people||[]).map(x=>[x.id,x])); const pr=new Map((st.products||[]).map(x=>[x.id,x]));
    const person=id=>{ const x=pe.get(id); return x?[x.name,x.code||'',x.phone||''].join(' '):''; };
    const rank=(arr,kind,fn)=>{
      const a=[];
      for(const x of arr||[]) {
        const r=fn(x); if(!r)continue;
        a.push({item:x,score:r});
      }
      a.sort((a,b)=>b.score-a.score || (String(b.item.date||'').localeCompare(String(a.item.date||''))) || (b.item.id||0)-(a.item.id||0));
      out.counts[kind]=a.length;
      if(kind==='invoices')out.sums[kind]=a.reduce((n,x)=>n+C.invoiceTotals(x.item).total,0);
      else if(['cheques','expenses','tx'].includes(kind))out.sums[kind]=a.reduce((n,x)=>n+(Number(x.item.amount)||0),0);
      out[kind]=a.slice(0,max).map(x=>x.item);
    };
    // Domain-specific words don't accidentally exclude records: querying "چک ملت" focuses on cheques.
    const only=kind=>p.serialOnly?kind==='invoices':!p.mode || p.mode===kind;
    if (only('cheques') && (!p.identifier || p.mode==='cheques' || /چک/.test(p.raw))) rank(st.cheques,'cheques',c=>{
      if (!checkOK(c,p)||!idOK(p,c.serial)) return 0;
      const txt=[c.serial,c.bank,c.branch,c.drawer,c.title,c.note,person(c.personId),c.dueDate,C.isoToJalali(c.dueDate||''),c.date].join(' ');
      const sc=matchText(txt,p);
      return sc || (p.id && numTail(c.serial,p.id)?2: p.words.length?0:1);
    });
    if (only('expenses')) rank(st.expenses,'expenses',e=>{
      if (p.identifier || !dateOK(p,e.date)||!matchAmount(e.amount,p))return 0;
      return matchText([e.title,e.category,e.note,e.date].join(' '),p);
    });
    if (only('tx')) rank(st.tx,'tx',t=>{
      if(p.identifier || !dateOK(p,t.date)||!matchAmount(t.amount,p)||(p.type&&t.type!==p.type))return 0;
      return matchText([person(t.personId),t.desc,t.note,t.method,t.type,t.date].join(' '),p);
    });
    if (only('invoices')) rank(st.invoices,'invoices',i=>{
      if (!dateOK(p,i.date)||(p.type&&i.type!==p.type)||!matchAmount(C.invoiceTotals(i).total,p)) return 0;
      const serialTerm = p.amount==null&&!p.band&&(!p.identifier||p.serialOnly) ? C.serialQuery(query) : '';
      // Serial numbers are stored in invoice line notes; partial IMEI is not an amount.
      if (serialTerm && (i.items||[]).some(l => C.extractSerials(l.note).some(sn => C.serialMatches(sn, serialTerm)))) return 10;
      if(p.serialOnly || (p.identifier && p.mode!=='invoices') || !idOK(p,i.no)) return 0;
      const txt=[i.no,i.note,i.date,person(i.personId),(i.items||[]).map(l=>[(pr.get(l.productId)||{}).name,l.note].join(' ')).join(' ')].join(' ');
      const s=matchText(txt,p); return s || (p.id && numTail(i.no,p.id)?2:0);
    });
    if (!p.serialOnly && !p.mode && (p.amount==null&&!p.band&&!p.date&&!p.range)) {
      if(!p.identifier || !/بارکد|کارت|شبا|حساب/.test(p.idLabel)) rank(st.people,'people',x=>!personIdOK(p,x)?0:C.entityGuard && !p.amount&&!p.range&&!p.date ? C.entityGuard.personScore(x,query) || matchText([x.name,x.code,x.phone,x.note].join(' '),p) : matchText([x.name,x.code,x.phone,x.note].join(' '),p));
      if(!p.identifier || !/موبایل|تلفن|کارت|شبا|حساب/.test(p.idLabel)) rank(st.products,'products',x=>!idOK(p,x.sku,x.barcode)?0:matchText([x.name,x.sku,x.barcode,C.catOf(x)].join(' '),p));
      if(!p.identifier || !/موبایل|تلفن|بارکد/.test(p.idLabel)) rank(st.accounts,'accounts',x=>!idOK(p,x.card,x.accNo,x.sheba)?0:matchText([x.name,x.bank,x.owner,x.card,x.accNo,x.sheba,x.branch].join(' '),p) || (p.id && [x.card,x.accNo,x.sheba].some(v=>numTail(v,p.id)) ? 2:0));
    }
    return out;
  }
  C.smartFind=find; C.smartParseSearch=parse;
  C.smartChequeMatch = (c,query,personName) => {
    const p=parse(query); if(!p.raw.trim())return true;
    if(!checkOK(c,p)||!idOK(p,c.serial))return false;
    const txt=[c.serial,c.bank,c.branch,c.drawer,c.title,c.note,personName||'',c.date,c.dueDate,c.dueDate?C.isoToJalali(c.dueDate):''].join(' ');
    return !!matchText(txt,p) || !!(p.id && numTail(c.serial,p.id));
  };
  C.smartInvoiceMatch = (st,i,query) => {
    const p=parse(query); if(!p.raw.trim()) return true;
    const n=C.norm(query);
    if (/\b(?:sale|sell)\b|فروش/.test(n) && !String(i.type).startsWith('sale')) return false;
    if (/\b(?:buy|purchase)\b|خرید/.test(n) && !String(i.type).startsWith('purchase')) return false;
    if(!dateOK(p,i.date)||!matchAmount(C.invoiceTotals(i).total,p))return false;
    const serialTerm = p.amount==null&&!p.band&&(!p.identifier||p.serialOnly) ? C.serialQuery(query) : '';
    if (serialTerm && (i.items||[]).some(l => C.extractSerials(l.note).some(sn => C.serialMatches(sn,serialTerm)))) return true;
    if(p.serialOnly || !idOK(p,i.no)) return false;
    const person=(st.people||[]).find(x=>x.id===i.personId)||{};
    const txt=[i.no,i.note,i.date,person.name,person.code,person.phone,(i.items||[]).map(l=>{
      const prod=(st.products||[]).find(x=>x.id===l.productId)||{};
      return [prod.name,prod.sku,l.note].join(' ');
    }).join(' ')].join(' ');
    return !!matchText(txt,p);
  };
  C.smartExpenseMatch = (e,query) => {
    const p=parse(query); if(!p.raw.trim())return true;
    if(!dateOK(p,e.date) || !matchAmount(e.amount,p))return false;
    return !!matchText([e.title,e.category,e.note,e.date].join(' '),p);
  };
  C.smartMatchRecord = (txt,q) => { const p=parse(q); return (!p.identifier || idOK(p,txt)) && matchText(txt,p)>0 || !!(p.id && numTail(txt,p.id)); };
  if(typeof module!=='undefined'&&module.exports)module.exports=C;
})(typeof window!=='undefined'?window:globalThis);
