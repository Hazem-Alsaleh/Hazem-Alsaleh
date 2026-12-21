// Today tab: countdown, the current prayer, "not yet", and the bulk buttons only acting on prayers whose time has come.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
(async () => {
  const out = process.argv[2] || 'out';
  const b = await chromium.launch();
  const fails = [];
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails.push(m); };
  for (const loc of ['ar', 'en-GB']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: loc, timezoneId: 'Europe/Oslo' });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    // Oslo, 12 Dec 2026: Fajr 06:26, sunrise 09:10, Dhuhr 12:11, Asr 13:06, Maghrib 15:12, Isha 17:47
    await p.clock.install({ time: new Date('2026-12-12T13:40:00+01:00') });
    await p.goto(BASE + '#prefs', { waitUntil: 'networkidle' });
    await pickPlace(p, 'Oslo');
    await p.goto(BASE + '#today'); await p.waitForTimeout(300);
    const hdr = await p.textContent('#dnextp');
    console.log('  13:40 header:', hdr);
    ok(/(1 h 32 min|١ س ٣٢ د)/.test(hdr), `${loc}: countdown to Maghrib in the header`);
    const now = await p.$eval('.row.now', r => r.textContent.replace(/\s+/g, ' ').trim());
    console.log('  now row:', now);
    ok(/(Asr|العصر)/.test(now) && /(1 h 32 min left|يبقى ١ س ٣٢ د)/.test(now), `${loc}: Asr is current, with time left until Maghrib`);
    const later = await p.$$eval('.row.later .info b', bs => bs.map(x => x.textContent));
    ok(later.length === 2, `${loc}: Maghrib and Isha not yet (${later.join(', ')})`);
    const bulk = await p.textContent('#bulk');
    console.log('  bulk:', bulk);
    ok(/\(3\)|\(٣\)/.test(bulk), `${loc}: bulk counts the 3 due prayers`);
    await p.screenshot({ path: `${out}/today-now-${loc}.png` });
    // "all missed" leaves the running Asr and the later ones alone
    await p.click('[data-act=bulk][data-st=missed]'); await p.waitForTimeout(200);
    let P = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).days['2026-12-12'].p);
    ok(P.fajr === 'missed' && P.dhuhr === 'missed' && !P.asr && !P.maghrib && !P.isha, `${loc}: all missed → Fajr, Dhuhr only (${JSON.stringify(P)})`);
    // then only "all on time" is left, for Asr
    const bulk2 = await p.$$eval('#bulk button', bs => bs.map(x => x.dataset.st));
    ok(bulk2.join() === 'ontime', `${loc}: only "all on time" remains for the running Asr (${bulk2})`);
    await p.click('[data-act=bulk][data-st=ontime]'); await p.waitForTimeout(200);
    P = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).days['2026-12-12'].p);
    ok(P.asr === 'ontime' && !P.maghrib && !P.isha, `${loc}: all on time → Asr only`);
    ok(!(await p.$('.row.now')), `${loc}: no current highlight once Asr is logged`);
    ok(!(await p.textContent('#bulk')).trim(), `${loc}: bulk row gone when nothing due is open`);
    // after Isha: tomorrow's Fajr
    await p.clock.setFixedTime(new Date('2026-12-12T22:15:00+01:00'));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForTimeout(300);
    const hdr2 = await p.textContent('#dnextp');
    console.log('  22:15 header:', hdr2);
    ok(/(tomorrow|غداً)/.test(hdr2) && /(8 h|٨ س)/.test(hdr2), `${loc}: after Isha, tomorrow's Fajr with countdown`);
    const now2 = await p.$eval('.row.now', r => r.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
    ok(/(Isha|العشاء)/.test(now2) && /(Now|الآن)/.test(now2), `${loc}: Isha current without an end (${now2})`);
    // between sunrise and Dhuhr: nothing current
    await p.clock.setFixedTime(new Date('2026-12-13T10:00:00+01:00'));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p.waitForTimeout(300);
    ok(!(await p.$('.row.now')), `${loc}: no current prayer between sunrise and Dhuhr`);
    const bulk3 = await p.textContent('#bulk');
    ok(/\(1\)|\(١\)/.test(bulk3), `${loc}: only Fajr due at 10:00 (${bulk3})`);
    // a past day: all five, no countdown
    await p.click('#dprev'); await p.waitForTimeout(200);
    ok(!(await p.textContent('#dnextp')).trim() && !(await p.$('.row.now')) && !(await p.$('.row.later')), `${loc}: past day has no clock marks`);
    // no location: the note jumps to the search box
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('salati:v1')); s.set.loc = null; localStorage.setItem('salati:v1', JSON.stringify(s)); });
    await p.reload(); await p.waitForTimeout(400);
    await p.click('#locnote a'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => location.hash === '#prefs' && document.activeElement && document.activeElement.id === 'pq'), `${loc}: no-location note opens the place search`);
    const y = await p.evaluate(() => document.getElementById('s-loc').getBoundingClientRect().top);
    ok(Math.abs(y) < 80, `${loc}: scrolled to the location section (${Math.round(y)})`);
    ok(!errs.length, `${loc}: no errors ${errs.join(' ; ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASS');
})();
