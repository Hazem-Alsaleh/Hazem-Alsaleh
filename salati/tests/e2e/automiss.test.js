// Unlogged prayers become "missed" once their day is over (next Fajr), only since the option started.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
const U = BASE + 'index.html#today';
const LOC = { name: 'London', lat: 51.5074, lng: -0.1278, tz: 'Europe/London', k: 'place', cc: 'GB' };
const D0 = '2026-12-14', D1 = '2026-12-15', D2 = '2026-12-16';
const base = (extra) => Object.assign({ v: 1, ts: 1, days: { [D0]: { p: { dhuhr: 'ontime' } }, [D1]: { p: { fajr: 'jamaah' } } },
  debt: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, fast: 0 }, paid: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  tt: { days: {}, name: '' }, am: { from: Date.parse('2026-12-14T10:00:00Z'), done: '' }, set: { lang: 'en', loc: LOC } }, extra || {});
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
async function run(b, state, when, fn) {
  const c = await b.newContext({ locale: 'en-GB', timezoneId: 'Europe/London' }); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.clock.install({ time: new Date(when) });
  await p.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('salati:v1', s); sessionStorage.setItem('seeded', '1'); } }, JSON.stringify(state));
  await p.goto(U); await p.waitForTimeout(500);
  const get = () => p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')));
  await fn(p, get);
  ok(!errs.length, 'no page errors ' + JSON.stringify(errs));
  await c.close();
}
(async () => {
  const b = await chromium.launch();
  // A: after Fajr on D2: D0 (from 10:00, Fajr before it) and D1 are over
  await run(b, base(), '2026-12-16T07:30:00Z', async (p, get) => {
    let s = await get();
    ok(JSON.stringify(s.days[D0].p) === JSON.stringify({ dhuhr: 'ontime', asr: 'missed', maghrib: 'missed', isha: 'missed' }), 'D0: fajr before start left alone, dhuhr kept, rest missed ' + JSON.stringify(s.days[D0].p));
    ok(JSON.stringify(s.days[D1].p) === JSON.stringify({ fajr: 'jamaah', dhuhr: 'missed', asr: 'missed', maghrib: 'missed', isha: 'missed' }), 'D1: logged fajr kept, 4 missed ' + JSON.stringify(s.days[D1].p));
    ok(!s.days[D2], 'D2 (today) untouched');
    ok(s.am.done === D1, 'watermark at D1: ' + s.am.done);
    const msg = await p.textContent('#tmsg'); ok(/^7 unlogged prayers marked as missed/.test(msg), 'toast: ' + msg);
    ok(!(await p.isHidden('#tundo')), 'toast offers undo');
    await p.click('#tundo'); await p.waitForTimeout(200);
    s = await get();
    ok(JSON.stringify(s.days[D0].p) === JSON.stringify({ dhuhr: 'ontime' }) && s.am.done === D1, 'undo restores logs, keeps watermark ' + JSON.stringify(s.days[D0].p) + ' ' + s.am.done);
    await p.reload(); await p.waitForTimeout(500);
    s = await get(); ok(JSON.stringify(s.days[D0].p) === JSON.stringify({ dhuhr: 'ontime' }), 'reload after undo does not mark again');
    // qada page counts what is marked
  });
  // B: 03:00 on D2, before Fajr: D1's Isha can still be logged, only D0 is over
  await run(b, base(), '2026-12-16T03:00:00Z', async (p, get) => {
    const s = await get();
    ok(s.days[D0].p.isha === 'missed' && !s.days[D1].p.dhuhr && s.am.done === D0, 'before Fajr only the day before yesterday ' + JSON.stringify(s.days[D1].p) + ' ' + s.am.done);
    // the clock runs on past Fajr while the page stays open: the minute tick marks D1
    await p.clock.fastForward('04:00:00'); await p.waitForTimeout(300);
    const s2 = await get(); ok(s2.days[D1].p.isha === 'missed' && s2.am.done === D1, 'open page marks D1 once Fajr comes in ' + s2.am.done);
  });
  // C: option off
  await run(b, base({ set: { lang: 'en', loc: LOC, autoMiss: false } }), '2026-12-16T07:30:00Z', async (p, get) => {
    const s = await get(); ok(JSON.stringify(s.days[D0].p) === JSON.stringify({ dhuhr: 'ontime' }) && !s.am.done, 'off: nothing marked');
    await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(300);
    ok(!(await p.isChecked('#automiss')), 'switch shows off');
    await p.check('#automiss'); await p.waitForTimeout(200);
    const s2 = await get(); ok(s2.set.autoMiss === true && s2.am.from >= Date.parse('2026-12-16T07:30:00Z') && !s2.days[D0].p.asr, 'turning on starts now, old days left alone');
  });
  // D: data from before this feature (no am): nothing in the past is marked
  await run(b, (() => { const s = base(); delete s.am; return s; })(), '2026-12-16T07:30:00Z', async (p, get) => {
    const s = await get(); ok(JSON.stringify(s.days[D0].p) === JSON.stringify({ dhuhr: 'ontime' }) && s.am && s.am.from > 0, 'old data: past days left alone, start set');
    await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(300);
    ok(await p.isChecked('#automiss'), 'on by default');
  });
  // E: Arabic toast
  const st = base(); st.set.lang = 'ar';
  await run(b, st, '2026-12-16T07:30:00Z', async (p) => { console.log('ar toast: ' + await p.textContent('#tmsg')); });
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
