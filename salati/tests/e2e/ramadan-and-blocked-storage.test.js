// Ramadan and special days (Hijri label, fasting options, taraweeh), calendar
// navigation, no horizontal overflow on a 360 px phone, and the app still
// working (with a warning) when localStorage throws.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1, timezoneId: 'Asia/Damascus' });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '#today');
  const jump = async k => { await p.evaluate(k => { const i = document.querySelector('#dpick'); i.value = k; i.dispatchEvent(new Event('change')); }, k); };
  const day = async () => ({ h: await p.textContent('#dhijri'), hint: await p.textContent('#fhint'), opts: await p.textContent('#fopts'), xtra: await p.textContent('#xtra') });
  await jump('2026-03-01');
  let d = await day();
  console.log('03-01', d.h, '|', d.hint, '| opts:', d.opts, '| xtra:', d.xtra);
  check(/Ramadan 1447/.test(d.h) && /obligatory/.test(d.hint) && /Didn't fast/.test(d.opts) && /Taraweeh/.test(d.xtra), '2026-03-01 is a Ramadan day with obligatory fast and taraweeh');
  await p.click('[data-act=tar]'); await p.click('[data-act=tarn][data-n="1"]');
  const tar = await p.textContent('.step span');
  check(/10/.test(tar), 'taraweeh set to ' + tar);
  await p.click('#fopts button[data-f=missed]');
  await p.screenshot({ path: process.argv[2] + '/08-ramadan.png', fullPage: true });
  const expect = {
    // The evening before 1 Ramadan is the first taraweeh night.
    '2026-02-17': { h: /Sha'ban 1447/, opts: /Voluntary/, tar: true },
    '2026-03-19': { h: /Ramadan 1447/, opts: /Didn't fast/, tar: false },
    '2026-03-20': { h: /Shawwal 1447/, hint: /forbidden/, opts: /^\s*$/, tar: false },
    '2026-05-26': { h: /Dhul-Hijjah 1447/, hint: /Arafah/, opts: /Voluntary/, tar: false },
    '2026-05-27': { h: /Dhul-Hijjah 1447/, hint: /forbidden/, opts: /^\s*$/, tar: false },
    '2026-06-25': { h: /Muharram 1448/, hint: /Ashura/, opts: /Voluntary/, tar: false },
    '2026-12-14': { h: /Rajab 1448/, hint: /Monday/, opts: /Voluntary/, tar: false },
  };
  for (const [k, e] of Object.entries(expect)) {
    await jump(k);
    d = await day();
    const tr = d.xtra.includes('Taraweeh') || d.xtra.includes('التراويح');
    console.log(k, d.h, '|', d.hint, '| opts:', d.opts, '| tar:', tr);
    check(e.h.test(d.h) && (!e.hint || e.hint.test(d.hint)) && e.opts.test(d.opts) && tr === e.tar, k + ' label, hint, fasting options and taraweeh');
  }
  await p.click('#btoday');
  await p.goto(BASE + '#month');
  await p.click('#mprev');
  await p.click('[data-k="2026-11-15"]');
  await p.waitForFunction(() => location.hash === '#today' && !document.querySelector('#v-today').hidden);
  check(/15 November 2026/.test(await p.textContent('#dtitle')), 'tapping 15 November in the month opens that day');
  for (const v of ['today', 'month', 'stats', 'qada', 'prefs', 'qibla']) {
    await p.goto(BASE + '#' + v);
    const w = await p.evaluate(() => document.documentElement.scrollWidth);
    check(w <= 360, v + ' fits 360 px (scrollWidth ' + w + ')');
  }
  await p.goto(BASE + '#qada');
  const fd = (await p.textContent('#qfast')).trim();
  check(fd === '1' || fd === '١', 'missed Ramadan fast counted as 1 day of fasting debt (' + fd + ')');
  // localStorage blocked
  const p2 = await b.newPage();
  await p2.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  p2.on('pageerror', e => errs.push('p2 ' + e.message));
  await p2.goto(BASE + '#today');
  await p2.click('.chk[data-p=fajr]');
  check(await p2.isVisible('#nostore'), 'blocked storage shows the no-storage warning');
  check(/\bon\b/.test(await p2.getAttribute('.chk[data-p=fajr]', 'class')), 'prayers can still be marked without storage');
  console.log('errors', errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
