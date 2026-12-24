/* Crash / error reporting — loaded before everything else, no dependencies. */
const APP_VER = '1.89';
const SUPPORT_WA = '989999917199';
const DIAG = { crumbs: [], max: 30 };
function diagLoad() { try { return JSON.parse(localStorage.getItem('fq_errlog') || '[]'); } catch (e) { return []; } }
function diagSave(l) { try { localStorage.setItem('fq_errlog', JSON.stringify(l.slice(-DIAG.max))); } catch (e) { /* ignore */ } }
// Never collect account names, button captions, exception contents or URLs.
function diagCrumb() {}
function diagLog(kind) {
  const events=diagLoad().map(e=>({kind:e?.kind==='promise'?'promise':'error'}));
  events.push({kind:kind==='promise'?'promise':'error'});
  diagSave(events);
}
window.addEventListener('error',()=>diagLog('error'));
window.addEventListener('unhandledrejection',()=>diagLog('promise'));
async function diagReport(){
  return 'فیکس کوییک • نسخه '+APP_VER+' • تعداد خطاهای اخیر '+diagLoad().length;
}
function diagWhatsApp(text) {
  if(!window.confirm('این خلاصه در واتساپ باز شود؟\n'+text))return;
  const t=text;
  const u = 'https://wa.me/' + SUPPORT_WA + '?text=' + encodeURIComponent(t);
  const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
}
function diagClear() { diagSave([]); }

// if the app never finished starting, replace the splash with a recovery screen
setTimeout(() => {
  const sp = document.getElementById('splash'); if (!sp) return;
  diagLog('startup', 'برنامه بعد از ۱۲ ثانیه بالا نیامد');
  sp.innerHTML = '<div style="max-width:360px;padding:20px;text-align:center;font-family:Tahoma,sans-serif;color:#111"><img src="logo.png" style="width:180px"><h3>برنامه درست باز نشد</h3><p style="color:#64748b;font-size:14px">لطفاً گزارش خطا را برای پشتیبانی بفرستید تا مشکل برطرف شود. اطلاعات شما پاک نشده است.</p><button id="cr-wa" style="width:100%;height:46px;border:0;border-radius:12px;background:#16a34a;color:#fff;font-weight:700;font-size:15px;margin:6px 0">ارسال گزارش در واتساپ</button><button id="cr-cp" style="width:100%;height:46px;border:1px solid #e5e7eb;border-radius:12px;background:#f1f5f9;font-weight:700;font-size:15px;margin:6px 0">کپی گزارش</button><button id="cr-re" style="width:100%;height:46px;border:0;border-radius:12px;background:#2563eb;color:#fff;font-weight:700;font-size:15px;margin:6px 0">تلاش دوباره</button></div>';
  document.getElementById('cr-wa').onclick = async () => diagWhatsApp(await diagReport());
  document.getElementById('cr-cp').onclick = async () => { try { await navigator.clipboard.writeText(await diagReport()); alert('گزارش کپی شد.'); } catch (e) { alert('کپی نشد.'); } };
  document.getElementById('cr-re').onclick = () => location.reload();
}, 12000);
