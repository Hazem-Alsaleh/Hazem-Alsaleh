const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
// Arabic digits to a number
const N = s => +String(s).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'ar', timezoneId: 'Asia/Damascus' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await p.goto(BASE + '', { waitUntil: 'networkidle' });
  const out = process.argv[2];
  await p.screenshot({ path: out + '/01-empty.png', fullPage: true });
  // settings: pick Damascus
  await p.click('#v-today .mbtn'); await p.click('#menu a[data-sec=""]'); await p.waitForTimeout(150);
  await pickPlace(p, 'دمشق');
  const times = await p.textContent('#tprev');
  console.log('times:', times);
  ok((times.match(/[٠-٩]+:[٠-٩]{2}/g) || []).length === 6, 'six prayer times shown for Damascus');
  console.log('hijri:', await p.textContent('#hprev'));
  // back to today, mark prayers
  await p.click('#nav a[data-v=today]');
  await p.click('.chk[data-p=fajr]');
  await p.click('.pill[data-s=fajr_b]');
  await p.click('.info[data-p=dhuhr]');
  await p.click('#sheet [data-pick=jamaah]');
  await p.click('.chk[data-p=asr]');
  await p.click('#fopts button >> nth=0');
  await p.screenshot({ path: out + '/02-today.png', fullPage: true });
  console.log('toast:', await p.textContent('#tmsg'));
  ok(await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('salati:v1')).days, k = Object.keys(d).sort().pop(), x = d[k]; return x.p.fajr === 'ontime' && x.p.dhuhr === 'jamaah' && x.p.asr === 'ontime' && x.s.fajr_b === 1 && !!x.f; }), 'today: Fajr on time with its sunnah, Dhuhr in congregation, Asr on time, a fast logged');
  // go back 3 days, mark all missed, then go back 1 more and mark ontime
  await p.click('#dprev'); await p.click('#dprev'); await p.click('#dprev');
  console.log('date:', await p.textContent('#dtitle'), '|', await p.textContent('#dhijri'));
  await p.click('[data-act=bulk][data-st=missed]');
  await p.click('#dprev');
  await p.click('[data-act=bulk][data-st=ontime]');
  // open sheet screenshot
  await p.click('.info[data-p=maghrib]');
  await p.screenshot({ path: out + '/03-sheet.png' });
  await p.click('#sheet [data-pick=late]');
  // range mark
  await p.click('#nav a[data-v=qada]');
  await p.fill('#rfrom', '2026-11-20');
  await p.fill('#rto', '2026-11-22');
  await p.dispatchEvent('#rto', 'change');
  const rp = await p.textContent('#rprev');
  console.log('range preview:', rp);
  ok(/١٥/.test(rp), 'range preview: 15 prayers over 3 days');
  await p.click('#rgo');
  const q1 = N(await p.textContent('#qtotal'));
  console.log('qada total:', q1);
  ok(q1 === 20, 'make-up total 20 (15 from the range, 5 from the day marked missed)');
  await p.click('[data-act=pay][data-p=fajr]');
  const q2 = N(await p.textContent('#qtotal'));
  console.log('after pay toast:', await p.textContent('#tmsg'), 'total', q2);
  ok(q2 === 19, 'making up one Fajr leaves 19');
  await p.click('#tundo');
  const q3 = N(await p.textContent('#qtotal'));
  console.log('after undo total', q3);
  ok(q3 === 20, 'undo brings it back to 20');
  await p.fill('#ddays', '10'); await p.fill('#dfast', '4'); await p.click('#dadd');
  const q4 = N(await p.textContent('#qtotal')), f4 = N(await p.textContent('#qfast'));
  console.log('after debt total', q4, 'fast', f4);
  ok(q4 === 70 && f4 === 4, 'an estimate of 10 days and 4 fasts: 70 prayers, 4 fasts');
  await p.screenshot({ path: out + '/04-qada.png', fullPage: true });
  await p.click('#nav a[data-v=month]');
  await p.screenshot({ path: out + '/05-month.png', fullPage: true });
  await p.click('#mprev');
  await p.screenshot({ path: out + '/06-month-prev.png', fullPage: true });
  // reload persists?
  await p.reload({ waitUntil: 'networkidle' });
  await p.goto(BASE + '#qada');
  const q5 = N(await p.textContent('#qtotal'));
  console.log('after reload total', q5);
  ok(q5 === 70, 'the records survive a reload');
  // dark mode
  await p.emulateMedia({ colorScheme: 'dark' });
  await p.goto(BASE + '#today');
  await p.screenshot({ path: out + '/07-dark.png', fullPage: false });
  // Ramadan day: 2026-03-01 approx Ramadan 1447 (Feb 18-Mar 19, 2026)
  await p.goto(BASE + '#month');
  console.log('storage bytes', await p.evaluate(() => localStorage.getItem('salati:v1').length));
  console.log('ERRORS:', errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
})();
