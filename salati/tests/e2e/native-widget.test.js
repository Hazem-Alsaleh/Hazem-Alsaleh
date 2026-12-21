// Prayers tapped in the home-screen widget: queued natively, collected by the app at start and on resume.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
const fs = require('fs');
const mock = fs.readFileSync(__dirname + '/mock-capacitor.js', 'utf8');
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
(async () => {
  const b = await chromium.launch();
  const fails = [];
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails.push(m); };
  for (const loc of ['ar', 'en-GB']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Oslo', locale: loc });
    await ctx.route('**/capacitor.js', r => r.fulfill({ contentType: 'text/javascript', body: mock }));
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.clock.install({ time: new Date('2026-12-12T13:40:00+01:00') });
    await p.goto(BASE + '#prefs'); await p.waitForTimeout(400);
    await pickPlace(p, 'Oslo');
    await p.goto(BASE + '#today'); await p.waitForTimeout(800);
    const W = async () => JSON.parse(await p.evaluate(() => window.__mockState.widget));
    const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).days);
    const item = (w, k, pr) => w.days.find(d => d.k === k).items.find(x => x.p === pr);
    let w = await W();
    ok(w.v === 2 && w.days[0].k === '2026-12-11' && typeof w.done === 'string' && typeof w.tap === 'string', `${loc}: widget data v2 with yesterday and screen-reader texts`);
    ok(item(w, '2026-12-12', 'dhuhr').s === '' && !('s' in item(w, '2026-12-12', 'sunrise') && item(w, '2026-12-12', 'sunrise').s), `${loc}: unlogged prayers have an empty status`);
    // a log in the app reaches the widget (no notifications on, so only the widget push)
    await p.click('.chk[data-p=dhuhr]'); await p.waitForTimeout(700);
    w = await W();
    ok(item(w, '2026-12-12', 'dhuhr').s === 'ontime', `${loc}: logging in the app updates the widget`);
    await p.click('.info[data-p=fajr]'); await p.waitForTimeout(150);
    await p.click('#sheet [data-pick=jamaah]'); await p.waitForTimeout(700);
    // taps in the widget while the app was away
    await p.evaluate(() => { window.__mockState.widgetLog = JSON.stringify([
      { k: '2026-12-12', p: 'asr', s: 'ontime' },          // log
      { k: '2026-12-11', p: 'isha', s: 'ontime' },         // yesterday's Isha
      { k: '2026-12-12', p: 'dhuhr', s: '' },              // clear (was on time)
      { k: '2026-12-12', p: 'fajr', s: 'ontime' },         // ignored: logged as jamaah in the app
      { k: '2026-12-20', p: 'fajr', s: 'ontime' },         // ignored: future
      { k: '2026-12-12', p: 'constructor', s: 'ontime' },  // ignored: not a prayer
      { k: '2026-12-12', p: 'maghrib', s: 'late' },        // ignored: the widget only logs on time
    ]); });
    const days0 = await S();
    ok(days0['2026-12-12'].p.fajr === 'jamaah', `${loc}: setup: fajr is jamaah in the app (${days0['2026-12-12'].p.fajr})`);
    await p.evaluate(() => window.__fire('resume')); await p.waitForTimeout(900);
    let D = await S();
    ok(D['2026-12-12'].p.asr === 'ontime' && D['2026-12-11']?.p?.isha === 'ontime' && !D['2026-12-12'].p.dhuhr && D['2026-12-12'].p.fajr === 'jamaah' && !D['2026-12-12'].p.maghrib && !D['2026-12-20'], `${loc}: resume applies the widget's taps: ` + JSON.stringify({ t: D['2026-12-12'].p, y: D['2026-12-11']?.p }));
    const msg = await p.textContent('#tmsg');
    console.log('  toast:', msg);
    ok(/(Changed from the widget|عُدّلت من الأداة)/.test(msg) && /(Asr|العصر)/.test(msg) && /(Isha|العشاء)/.test(msg) && /(Dhuhr|الظهر)/.test(msg) && !/(Fajr|الفجر)/.test(msg), `${loc}: toast names what changed`);
    ok((await p.getAttribute('.chk[data-p=asr]', 'class')).includes('on'), `${loc}: Today shows Asr logged`);
    w = await W();
    ok(item(w, '2026-12-12', 'asr').s === 'ontime' && item(w, '2026-12-12', 'dhuhr').s === '' && item(w, '2026-12-11', 'isha').s === 'ontime', `${loc}: widget data pushed back with the merged statuses`);
    ok(await p.evaluate(() => window.__mockState.widgetLog) === '[]', `${loc}: queue emptied`);
    // undo puts it all back, and the widget follows
    await p.click('#tundo'); await p.waitForTimeout(900);
    D = await S();
    ok(!D['2026-12-12'].p.asr && D['2026-12-12'].p.dhuhr === 'ontime' && !D['2026-12-11']?.p?.isha, `${loc}: Undo reverts the widget's taps`);
    w = await W();
    ok(item(w, '2026-12-12', 'asr').s === '' && item(w, '2026-12-12', 'dhuhr').s === 'ontime', `${loc}: widget follows the undo`);
    // only logs: "logged from the widget"
    await p.evaluate(() => { window.__mockState.widgetLog = JSON.stringify([{ k: '2026-12-12', p: 'asr', s: 'ontime' }]); });
    await p.evaluate(() => window.__fire('resume')); await p.waitForTimeout(700);
    ok(/(Logged from the widget|سُجّلت من الأداة)/.test(await p.textContent('#tmsg')), `${loc}: only logs say "logged": ` + await p.textContent('#tmsg'));
    // a tap that changes nothing: no toast change, nothing logged
    const before = JSON.stringify(await S());
    await p.evaluate(() => { window.__mockState.widgetLog = JSON.stringify([{ k: '2026-12-12', p: 'fajr', s: 'ontime' }]); });
    await p.evaluate(() => window.__fire('resume')); await p.waitForTimeout(700);
    ok(JSON.stringify(await S()) === before, `${loc}: a stale tap changes nothing`);
    // taps made while the app was closed are collected at start
    await p.evaluate(() => { const st = JSON.parse(sessionStorage.getItem('mockState')); st.widgetLog = JSON.stringify([{ k: '2026-12-12', p: 'dhuhr', s: '' }, { k: '2026-12-12', p: 'asr', s: '' }]); sessionStorage.setItem('mockState', JSON.stringify(st)); });
    await p.reload(); await p.waitForTimeout(1000);
    D = await S();
    ok(!D['2026-12-12'].p.dhuhr && !D['2026-12-12'].p.asr && D['2026-12-12'].p.fajr === 'jamaah', `${loc}: queue collected at start: ` + JSON.stringify(D['2026-12-12'].p));
    ok(errs.length === 0, `${loc}: no errors ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  console.log(fails.length ? 'FAILED: ' + fails.length : 'ALL PASS');
  await b.close();
})();
