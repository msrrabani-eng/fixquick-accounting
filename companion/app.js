'use strict';
const el=id=>document.getElementById(id),N=window.Capacitor?.Plugins.BankInbox;
const tell=s=>el('result').textContent=s;
let p=JSON.parse(localStorage.getItem('pair')||'null'),busy=false;
function show(){
 el('setup').hidden=!!p;el('active').hidden=!p;
 el('identity').textContent=p?'شناسه اتصال '+p.channel.slice(-8)+' • '+p.senders.join('، '):'';
 el('enable').hidden=!!p?.auto;
}
function save(){localStorage.setItem('pair',JSON.stringify(p));show()}
const queue=x=>'pending:'+x.channel;
async function sync(){
 if(!p||busy)return;
 busy=true;const x=p;
 try{
 const c=await BankSync.setup(x.url,x.secret);
 const k=queue(x),items=JSON.parse(localStorage.getItem(k)||'[]');
 while(items.length&&p===x){await c.push(items[0]);items.shift();localStorage.setItem(k,JSON.stringify(items))}
 let failed=0;
 if(p===x&&x.auto){
 const r=await N.read({profile:x.id});
 for(const a of r?.items||[]){
 if(x!==p)return;
 const e=BankEngine.parse(a.body,a.sender,a.at);
 if(e)await c.push({...e,id:a.id});else failed++;
 if(x===p)await N.read({profile:x.id,ack:[a.id]});
 }
 }
 if(p===x)tell(failed?'چند پیام خوانده نشد. دستی بررسی کنید.':'صف بررسی شد. دریافت را در حسابداری کنترل کنید.');
 }catch{tell('ارسال کامل نشد. اتصال و مجاز بودن کد را بررسی کنید. صف حفظ شد.')}
 finally{busy=false}
}
el('pair').onclick=async()=>{
 try{
 const url=el('url').value.trim(),secret=el('secret').value.trim(),senders=el('senders').value.split(/[,،]/).map(s=>s.trim()).filter(Boolean);
 const c=await BankSync.setup(url,secret);
 if(!url.startsWith('https://'))throw Error();
 p={secret,url,senders,id:c.channel.slice(0,32),channel:c.channel,auto:false};save();el('secret').value='';tell('برای همگام‌سازی، شناسه باید در سرور مجاز باشد.');
 }catch{tell('نشانی یا کد معتبر نیست.')}
};
el('enable').onclick=async()=>{
 const x=p;
 if(!x.senders.length)return tell('اتصال را قطع و نام دقیق فرستنده بانک را وارد کنید.');
 try{await N.enable();if(p!==x)return;
 const r=await N.select({profile:x.id,senders:x.senders,hide:true});x.auto=r.sms;save();sync()}
 catch{tell('مجوز دریافت داده نشد. ورود دستی فعال است.')}
};
el('send').onclick=()=>{
 if(busy)return tell('کمی صبر کنید.');
 const e=BankEngine.parse(el('msg').value);el('msg').value='';
 if(!e)return tell('پیام نامعتبر یا حساس است.');
 const k=queue(p),items=JSON.parse(localStorage.getItem(k)||'[]');
 items.push({...e,id:BankSync.random()});localStorage.setItem(k,JSON.stringify(items));sync()
};
el('stop').onclick=async()=>{p=null;save();el('msg').value='';el('senders').value='';await N.select({profile:''});tell('ارتباط قطع شد.')};
el('retry').onclick=sync;
window.addEventListener('online',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
N?.addListener('refresh',sync);show();sync();
