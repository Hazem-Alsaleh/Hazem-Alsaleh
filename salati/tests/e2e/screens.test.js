// First start in Arabic and English, picking a place, the main screens, logging a prayer.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
const {chromium} = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const loc of ['ar', 'en-GB']) {
    const ctx = await b.newContext({locale: loc, viewport: {width: 390, height: 844}});
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push('pageerror ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text()); });
    await p.goto(BASE + 'index.html');
    await p.waitForTimeout(600);
    const info = await p.evaluate(() => ({lang: document.documentElement.lang, dir: document.documentElement.dir, title: document.title, wd: document.querySelector('#dwd').textContent, sum: document.querySelector('#dsum').textContent, rows: document.querySelectorAll('#plist .row').length}));
    console.log(loc, JSON.stringify(info));
    const ar = loc === 'ar';
    check(info.lang === (ar ? 'ar' : 'en') && info.dir === (ar ? 'rtl' : 'ltr') && info.rows === 5 && /ثبات|Thabat/.test(info.title), loc + ' first start: language, direction, title and five prayers');
    await p.screenshot({path: `today-${loc}.png`});
    // pick a city
    await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(300);
    await pickPlace(p, 'Oslo');
    await p.waitForTimeout(300);
    const locnow = await p.textContent('#locnow'), tprev = await p.textContent('#tprev');
    console.log(' loc', locnow, '|', tprev.slice(0, 120));
    check(/Oslo|أوسلو/.test(locnow) && (tprev.match(/\d{1,2}:\d{2}|[٠-٩]{1,2}:[٠-٩]{2}/g) || []).length === 6, loc + ' Oslo chosen and six times previewed');
    await p.screenshot({path: `prefs-${loc}.png`, fullPage: true});
    for (const v of ['today', 'month', 'qada', 'qibla']) {
      await p.goto(BASE + 'index.html#' + v); await p.waitForTimeout(300);
      await p.screenshot({path: `${v}-${loc}.png`});
    }
    const qdeg = await p.textContent('#qdeg');
    console.log(' qibla', qdeg, await p.textContent('#qsub'), await p.textContent('#qdecl'));
    check(/139|١٣٩/.test(qdeg), loc + ' Qibla from Oslo is 139°');
    await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(300);
    await p.click('#plist .row .chk');
    const toast = await p.textContent('#tmsg');
    console.log(' toast', toast);
    check(/Fajr|الفجر/.test(toast), loc + ' tapping Fajr logs it');
    console.log(' errors', errs);
    await ctx.close();
  }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
