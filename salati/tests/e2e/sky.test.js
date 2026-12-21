const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
const cases = [
  ['night', '2026-12-12T03:00:00+02:00', 'ar'], ['dawn', '2026-12-12T06:10:00+02:00', 'ar'], ['day', '2026-12-12T11:00:00+02:00', 'en-GB'],
  ['sunset', '2026-12-12T16:35:00+02:00', 'ar'], ['dusk', '2026-12-12T17:20:00+02:00', 'en-GB'], ['fullmoon', '2026-12-24T21:00:00+02:00', 'ar'],
  ['lastq', '2027-01-01T07:30:00+02:00', 'en-GB'],
];
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let ran = 0, fails = 0;
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  for (const [name, iso, loc] of cases.filter(c => !process.env.SKY_CASE || c[0] === process.env.SKY_CASE)) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: loc, timezoneId: 'Asia/Damascus', serviceWorkers: 'block', reducedMotion: process.env.RM ? 'reduce' : 'no-preference' });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(name + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(name + ' console ' + m.text()); });
    await p.clock.setFixedTime(new Date(iso));
    await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(300);
    await pickPlace(p, loc === 'ar' ? 'دمشق' : 'Damascus'); await p.waitForTimeout(200);
    await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(400);
    await p.waitForFunction(() => window.SalatiSky.info().clouds === 4, null, {timeout: 10000}).catch(() => {});
    await p.waitForTimeout(300);
    const info = await p.evaluate(() => ({
      bg: document.querySelector('#v-today .band').style.background.slice(0, 90),
      sun: !!document.querySelector('#arc .sun'), moon: document.querySelector('#arc .moon')?.getAttribute('aria-label') || '-',
      icon: document.querySelector('#dhijri .mph')?.getAttribute('aria-label'), hijri: document.querySelector('#dhijri').textContent,
      canvas: (() => { const c = document.getElementById('sky'); return c.width + 'x' + c.height; })(),
    }));
    console.log(name, iso, JSON.stringify(info));
    ran++;
    ok(info.bg.length > 0 && !/^0x|x0$/.test(info.canvas), `${name}: the sky is painted (${info.canvas})`);
    if (name === 'day' || name === 'sunset') ok(info.sun, `${name}: the sun is on the arc`);
    if (name === 'night') ok(!info.sun, 'night: no sun on the arc');
    // the sun is drawn in front of the prayer circles, so it is seen at sunrise and sunset
    const fx = await p.evaluate(() => {
      const s = window.SalatiSky.info(), c = document.getElementById('skyfx'), r = c.getBoundingClientRect();
      const mg = [...document.querySelectorAll('#arc .mk > circle')].map(e => e.getBoundingClientRect()), out = {s, ready:s.clouds};
      if (s.sun) {
        const k = c.width/r.width, d = c.getContext('2d').getImageData(Math.round(s.sun.x*k), Math.round(s.sun.y*k), 1, 1).data;
        out.bloom = d[3];
        const near = mg.map(b => Math.hypot(b.x + b.width/2 - r.x - s.sun.x, b.y + b.height/2 - r.y - s.sun.y));
        out.nearest = Math.round(Math.min(...near));
      }
      return out;
    });
    ok(fx.ready === 4, `${name}: all four clouds are made`);
    if (name === 'sunset') ok(fx.bloom > 150 && fx.nearest < 10, `sunset: the sun shines in front of the Maghrib circle (bloom ${fx.bloom}, ${fx.nearest}px off)`);
    if (name === 'day') ok(fx.bloom > 150, `day: the sun's bloom is drawn (${fx.bloom})`);
    if (name === 'fullmoon') ok(!!fx.s.moon && fx.s.moon.y < fx.s.hz, 'fullmoon: the moon is drawn above the horizon');
    ok(!!info.icon && /[0-9٠-٩]/.test(info.hijri), `${name}: moon phase icon and Hijri date shown`);
    const box = await p.locator('#v-today .band').boundingBox();
    await p.screenshot({ path: `sky-${name}.png`, clip: box });
    if (name === 'fullmoon' || name === 'day') { const m = p.locator('#arc .moon'); if (await m.count()) { await m.click({ force: true }); await p.waitForTimeout(200); console.log('  toast:', await p.textContent('#tmsg')); } }
    await c.close();
  }
  console.log('errors', errs);
  ok(process.env.SKY_CASE || ran === cases.length, `${ran} of ${cases.length} cases ran`);
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
