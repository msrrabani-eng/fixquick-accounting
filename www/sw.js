// Bank inbox
const V = 'fq-acc-vol054-bank';
const FILES = ["bank-engine.js","bank-sync.js","bank-ui.js",'./', 'index.html', 'app.css', 'ui2.css', 'ui2.js', 'desk.js', 'desk.css', 'diag.js', 'core.js', 'smartsearch.js', 'smartguard.js', 'entity-guard.js', 'safety-ui.js', 'base.js', 'drafts.js', 'pages.js', 'ras.js', 'updates.js', 'mixed-ui.js', 'search-viewport.js', 'print.js', 'license.js', 'qrcode.js', 'jsqr.js', 'scan.js', 'icons.js', 'access.js', 'search.js', 'help.js', 'accounts.js', 'reports.js', 'ledger.js', 'logo.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
