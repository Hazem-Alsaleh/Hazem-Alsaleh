// Fasting choices on an ordinary day and in Ramadan, and the fasting summary, in Arabic and English.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const loc of ['ar', 'en-GB']) {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, locale: loc, timezoneId: 'Asia/Damascus', serviceWorkers: 'block' });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(loc + ' ' + e.message));
    await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(400);
    const vis = async () => p.$$eval('#fopts button', bs => bs.map(x => { const s = getComputedStyle(x); return x.textContent + ' [' + s.color + ' on ' + s.backgroundColor + ']'; }));
    console.log(loc, 'today:', await p.textContent('#fhint'), '|', (await vis()).join(' / '));
    await p.evaluate(() => document.querySelector('#fopts').scrollIntoView({ block: 'center' }));
    await p.screenshot({ path: 'fast-today-' + loc + '.png' });
    // a Ramadan day
    await p.evaluate(k => { const i = document.querySelector('#dpick'); i.value = k; i.dispatchEvent(new Event('change')); }, '2026-03-01');
    await p.waitForTimeout(300);
    const rh = await p.textContent('#fhint');
    console.log('  ramadan:', await p.textContent('#dhijri'), '|', rh, '|', (await vis()).join(' / '));
    check(/obligatory|فرض/.test(rh), loc + ' 2026-03-01 is an obligatory Ramadan fast');
    await p.click('#fopts button[data-f=fast]'); await p.waitForTimeout(200);
    const pressed = await p.getAttribute('#fopts button[data-f=fast]', 'aria-pressed');
    console.log('  after tap:', pressed, '| iftar:', await p.isVisible('#fiftar') ? await p.textContent('#fiftar') : '-');
    check(pressed === 'true', loc + ' tapping Fasting marks the day');
    await p.evaluate(() => document.querySelector('#fopts').scrollIntoView({ block: 'center' }));
    await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; document.querySelectorAll('.toast').forEach(x => x.remove()); });
    await p.screenshot({ path: 'fast-ramadan-' + loc + '.png' });
    await p.goto(BASE + 'index.html#stats'); await p.waitForTimeout(300);
    await p.click('#speriod button[data-per=year]'); await p.waitForTimeout(200);
    const sf = (await p.textContent('#sfast')).replace(/\s+/g, ' ');
    console.log('  stats year fasting:', sf);
    check(/(Ramadan fasts|صيام رمضان) ?(1|١)(?![0-9٠-٩])/.test(sf), loc + ' the summary counts the Ramadan fast');
    console.log('  period buttons:', await p.$eval('#speriod button[aria-pressed=true]', x => getComputedStyle(x).backgroundColor));
    await c.close();
  }
  console.log('errors', errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
