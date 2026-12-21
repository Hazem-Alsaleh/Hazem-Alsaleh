// Timetable import in the Claude preview (no photos) and on a host without the OCR files.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const FIX = process.env.SALATI_FIXTURES || require('path').join(__dirname, '..', 'fixtures') + '/';
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const loc of ['ar', 'en-GB']) {
    // 1) claude.ai preview: photos are left to the app
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, locale: loc, serviceWorkers: 'block' });
    await c.addInitScript(() => { window.claude = { use: async () => null }; });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(loc + ' ' + e.message));
    await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(400);
    const cam = await p.isVisible('label[for=ttcam]'), acc = await p.getAttribute('#ttfile', 'accept');
    console.log(loc, 'viewer | cam visible', cam, '| accept', acc);
    check(!cam && /pdf/.test(acc) && !/image/.test(acc), loc + ' the Claude preview offers PDF and text only');
    console.log('  ', await p.textContent('[data-t=ttFileDoc]'), '|', await p.textContent('label[for=ttfile]'), '|', await p.textContent('[data-t=ttViewerTip]'));
    await p.evaluate(() => document.getElementById('s-tt').scrollIntoView()); await p.screenshot({ path: 'viewer-tt-' + loc + '.png' });
    await c.close();
    // 2) a host without the OCR files: a clear message instead of a generic failure
    const c2 = await b.newContext({ viewport: { width: 360, height: 780 }, locale: loc, serviceWorkers: 'block' });
    await c2.route('**/vendor/ocr/**', r => r.fulfill({ status: 404, body: '' }));
    const q = await c2.newPage(); q.on('pageerror', e => errs.push(loc + ' q ' + e.message));
    await q.goto(BASE + 'index.html#prefs'); await q.waitForTimeout(400);
    const cam2 = await q.isVisible('label[for=ttcam]');
    console.log('   normal | cam visible', cam2);
    check(cam2, loc + ' a normal browser offers the camera');
    await q.setInputFiles('#ttfile', FIX + 'clean.png'); await q.waitForTimeout(2500);
    const msg = await q.textContent('#ttstat');
    console.log('   no-ocr msg:', msg);
    check(/isn't available|غير متوفر/.test(msg), loc + ' missing photo reader gives a clear message');
    await c2.close();
  }
  console.log('errors', errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
