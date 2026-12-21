// A crafted backup file (someone could send one) must not run code: names from the
// file are shown as text, and a bad time zone does not break the app.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const loc of ['ar', 'en-GB']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: loc, serviceWorkers: 'block' });
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(loc + ' ' + e.message));
    p.on('dialog', d => { errs.push(loc + ' dialog ' + d.message()); d.dismiss(); });
    await p.goto(BASE + 'index.html#prefs');
    const X = n => `<img src=x onerror="window.__xss=(window.__xss||'')+'${n}'"><script>window.__xss='s'</script>`;
    const now = new Date(), k = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const evil = {
      v: 1, days: { [k]: { p: { fajr: 'ontime' } }, ['<b>' + k]: { p: { fajr: 'missed' } } },
      tt: { name: X('tt'), days: { [k]: [300, 420, 750, 930, 1080, 1170] } },
      set: { lang: 'auto', loc: { name: X('name'), ar: X('ar'), r: X('r'), tz: '"><img src=x onerror=1>', lat: 59.9, lng: 10.7, k: 'place' } },
    };
    await p.setInputFiles('#impf', { name: 'thabat-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(evil)) });
    await p.waitForSelector('#sheet:not([hidden]) [data-pick="1"]', { timeout: 5000 });
    await p.click('#sheet [data-pick="1"]');
    await p.waitForTimeout(300);
    for (const v of ['today', 'month', 'stats', 'qada', 'prefs', 'qibla']) {
      await p.goto(BASE + 'index.html#' + v); await p.waitForTimeout(250);
    }
    await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(250);
    await p.click('#v-prefs .mbtn'); await p.waitForTimeout(200);
    await p.keyboard.press('Escape');
    const r = await p.evaluate(() => ({
      xss: window.__xss || '',
      imgs: document.querySelectorAll('img[src="x"]').length,
      shown: (document.body.innerText.match(/<img src=x/g) || []).length,
      bogusDay: Object.keys(JSON.parse(localStorage.getItem('salati:v1')).days).some(k => k.includes('<')),
    }));
    console.log(loc, JSON.stringify(r));
    check(!r.xss && r.imgs === 0, loc + ' no markup from the backup file was run or inserted');
    check(r.shown >= 1, loc + ' the names from the file are shown as plain text');
    check(!r.bogusDay, loc + ' an invalid day key from the file is dropped');
    await c.close();
  }
  console.log('errors', errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
