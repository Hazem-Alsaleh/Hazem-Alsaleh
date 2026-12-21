// Summary page periods and the ☰ menu (focus, Escape, links, language), in Arabic and English.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const {chromium} = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const loc of ['ar', 'en-GB']) {
    const ctx = await b.newContext({locale: loc, viewport: {width: 390, height: 844}, deviceScaleFactor: 1});
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(BASE + 'index.html'); await p.waitForTimeout(200);
    // seed 75 days of records (deterministic)
    await p.evaluate(() => {
      const S = {v:1, days:{}, set:{loc:{name:'', c:'Oslo', lat:59.9139, lng:10.7522, tz:'Europe/Oslo'}}};
      const st = ['jamaah','ontime','ontime','ontime','late','missed','qada','ontime','jamaah','excused'];
      let r = 7; const rnd = n => Math.floor((r = (r * 16807) % 2147483647) / 2147483647 * n);
      const d0 = new Date(); d0.setHours(12);
      for (let i = 0; i < 75; i++) {
        const d = new Date(d0); d.setDate(d.getDate() - i);
        const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        if (rnd(10) === 0) continue;
        const x = {p:{}, s:{}};
        for (const pr of ['fajr','dhuhr','asr','maghrib','isha']) if (rnd(8)) x.p[pr] = st[rnd(st.length)];
        for (const s of ['fajr_b','dhuhr_b','dhuhr_a','maghrib_a','isha_a','duha','witr','qiyam']) if (rnd(3) === 0) x.s[s] = 1;
        if (d.getDay() === 1 || d.getDay() === 4) { if (rnd(2)) x.f = 'sunnah'; }
        if (i === 20) x.f = 'qada';
        S.days[k] = x;
      }
      localStorage.setItem('salati:v1', JSON.stringify(S));
    });
    await p.goto(BASE + 'index.html#stats'); await p.reload(); await p.waitForTimeout(400);
    await p.screenshot({path: `stats-${loc}.png`, fullPage: true});
    console.log(loc, await p.textContent('#srange'), '|', await p.textContent('#skpi'));
    for (const per of ['week', 'year', 'all']) { await p.click(`#speriod [data-per=${per}]`); await p.waitForTimeout(100); console.log(' ', per, await p.textContent('#srange'), '|', (await p.textContent('#skpi')).replace(/\s+/g, ' ')); }
    check(/(75|٧٥)/.test(await p.textContent('#srange')), loc + ' "all" covers the 75 seeded days');
    // menu
    await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(300);
    await p.screenshot({path: `hdr-${loc}.png`, clip: {x: 0, y: 0, width: 390, height: 140}});
    await p.click('#v-today .mbtn'); await p.waitForTimeout(400);
    await p.screenshot({path: `menu-${loc}.png`});
    const open = await p.isVisible('#menu'), inMenu = await p.evaluate(() => !!document.activeElement.closest('#menu'));
    console.log(' menu open', open, 'focus', await p.evaluate(() => document.activeElement.textContent));
    check(open && inMenu, loc + ' menu opens with focus inside it');
    // Tab and Shift+Tab never leave the open menu
    let inside = true;
    for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); inside = inside && await p.evaluate(() => !!document.activeElement.closest('#menu')); }
    for (let i = 0; i < 5; i++) { await p.keyboard.press('Shift+Tab'); inside = inside && await p.evaluate(() => !!document.activeElement.closest('#menu')); }
    check(inside, loc + ' Tab keeps focus inside the open menu');
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    const esc = [await p.isHidden('#menu'), await p.isHidden('#scrim'), await p.evaluate(() => document.activeElement.className)];
    console.log(' esc closes', ...esc);
    check(esc[0] && esc[1] && /mbtn/.test(esc[2]), loc + ' Escape closes the menu and returns focus to its button');
    await p.click('#v-today .mbtn'); await p.waitForTimeout(250);
    await p.click('#menu a[data-sec="s-tt"]'); await p.waitForTimeout(500);
    const tt = await p.evaluate(() => [location.hash, Math.round(document.getElementById('s-tt').getBoundingClientRect().top)]), ttClosed = await p.isHidden('#menu');
    console.log(' to timetable:', tt, ttClosed);
    check(tt[0] === '#prefs' && Math.abs(tt[1]) <= 2 && ttClosed, loc + ' menu link scrolls Settings to the timetable');
    await p.click('#v-prefs .mbtn'); await p.waitForTimeout(250);
    await p.click('#menu a[href="#qibla"]'); await p.waitForTimeout(300);
    const qh = await p.evaluate(() => location.hash), qClosed = await p.isHidden('#menu');
    console.log(' to qibla:', qh, qClosed);
    check(qh === '#qibla' && qClosed, loc + ' menu link opens the Qibla');
    // language switch from the menu
    await p.click('#v-qibla .mbtn'); await p.waitForTimeout(250);
    const other = loc === 'ar' ? 'en' : 'ar';
    await p.click(`#menu [data-lang=${other}]`); await p.waitForTimeout(250);
    const lg = await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir, document.querySelector('#menu .mlist a span').textContent]);
    console.log(' lang→', lg);
    check(lg[0] === other && lg[1] === (other === 'ar' ? 'rtl' : 'ltr'), loc + ' language switch from the menu');
    await p.click('#menuclose');
    console.log(' errors', errs);
    await ctx.close();
  }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
