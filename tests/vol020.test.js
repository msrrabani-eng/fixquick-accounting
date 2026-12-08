'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const pages=read('www/pages.js'),css=read('www/ui2.css');assert.ok(pages.includes('safety: pageSafety'));
const cacheVersion = read('www/sw.js').match(/fq-acc-vol(\d+)-/);
assert.ok(cacheVersion && Number(cacheVersion[1]) >= 20);
const appVersion = read('www/diag.js').match(/APP_VER = '(\d+)\.(\d+)'/);
assert.ok(appVersion && (Number(appVersion[1]) > 1 || (Number(appVersion[1]) === 1 && Number(appVersion[2]) >= 51)));
// Stock toolbar: expanding the disclosure must not squeeze the five actions into its closed width.
const stockUi=read('www/ui2.js');
assert.ok(stockUi.includes("bar.classList.add('ui2-stock-toolbar')"));
assert.ok(stockUi.includes("label.className='ui2-tool-label'"));
assert.ok(css.includes('.ui2-stock-toolbar>.ui2-stock-menu[open]{flex:1 0 100%;width:100%}'));
assert.ok(css.includes('.ui2-stock-menu>.ui2-menu-items{grid-template-columns:minmax(0,1fr)'));
console.log('v020 final: full-width stock disclosure and wrapping rules retained');
