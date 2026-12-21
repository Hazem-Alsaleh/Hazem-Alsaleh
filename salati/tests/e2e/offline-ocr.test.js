// Works offline: the service worker keeps the app's files, the privacy page and, once used, the text-recognition
// files, so the app, the privacy policy and reading a timetable photo all work without a connection.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const FIX = process.env.SALATI_FIXTURES || require('path').join(__dirname, '..', 'fixtures') + '/';
const { chromium } = require('playwright');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// the cache the service worker filled (its name carries the version, e.g. salati-v8)
const cacheKeys = p => p.evaluate(async () => { const n = (await caches.keys()).find(k => k.startsWith('salati-')); return n ? (await (await caches.open(n)).keys()).map(r => new URL(r.url).pathname) : []; });
(async () => {
  const b = await chromium.launch();
  const errs = [];
  {
    const ctx = await b.newContext({ viewport: { width: 360, height: 760 } }); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '#prefs'); await p.waitForTimeout(800);
    await p.evaluate(async () => { await navigator.serviceWorker.ready; await new Promise(r => setTimeout(r, 800)); });
    const keys = await cacheKeys(p);
    ok(keys.length >= 15 && keys.some(k => k.endsWith('/app.js')) && keys.some(k => k.endsWith('/privacy.html')), `app files cached at install (${keys.length})`);
    await p.reload(); await p.waitForTimeout(500); // now controlled by the service worker
    await p.click('a[href="privacy.html"]'); await p.waitForLoadState(); await p.waitForTimeout(300);
    ok(/Thabat/.test(await p.title()), 'privacy page opens from the menu');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'privacy page fits the screen');
    await p.screenshot({ path: 'privacy.png', fullPage: false });
    await p.click('a[href="index.html#prefs"]'); await p.waitForTimeout(800);
    ok(await p.isVisible('#v-prefs'), 'back from the privacy page to Settings');
    await ctx.setOffline(true);
    await p.goto(BASE + ''); await p.waitForTimeout(500);
    ok(/Thabat/.test(await p.title()) && await p.isVisible('#v-today'), 'offline: the app opens');
    await p.goto(BASE + 'privacy.html');
    ok(/Thabat/.test(await p.title()), 'offline: the privacy page opens');
    await p.goto(BASE + 'index.html#month'); await p.waitForTimeout(500);
    ok(await p.isVisible('#v-month'), 'offline: the calendar opens');
    await ctx.close();
  }
  {
    // text-recognition files: cached the first time a photo is read, then reading works offline
    const ctx = await b.newContext(); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + '#prefs'); await p.waitForTimeout(800);
    await p.evaluate(async () => { await navigator.serviceWorker.ready; });
    await p.reload(); await p.waitForTimeout(500);
    await p.setInputFiles('#ttfile', FIX + 'clean.png');
    await p.waitForFunction(() => !document.querySelector('#ttprev').hidden, null, { timeout: 120000 });
    const vendor = (await cacheKeys(p)).filter(x => x.includes('/vendor/'));
    ok(vendor.length >= 3, `text-recognition files cached after the first photo (${vendor.length})`);
    await ctx.setOffline(true);
    await p.reload(); await p.waitForTimeout(500);
    await p.setInputFiles('#ttfile', FIX + 'clean.png');
    await p.waitForFunction(() => !document.querySelector('#ttprev').hidden || /could/i.test(document.querySelector('#ttstat').textContent), null, { timeout: 120000 });
    const st = await p.textContent('#ttstat');
    ok(!await p.isHidden('#ttprev') && /31/.test(st), `offline: the timetable photo is read (${st})`);
    await ctx.close();
  }
  await b.close();
  console.log('errors', errs);
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
})();
