// The place search in the app: typing, results, choosing, the country's method, time zones, GPS/typed coordinates.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || '.';
  const b = await chromium.launch();
  const fails = [];
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails.push(m); };
  for (const loc of ['ar', 'en-GB']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: loc, timezoneId: 'Europe/Oslo',
      geolocation: { latitude: 60.39, longitude: 5.33 }, permissions: ['geolocation'] });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
    await p.goto(BASE + '#prefs', { waitUntil: 'networkidle' });
    const ar = loc === 'ar';
    // type a Norwegian town without its letter ø
    await p.fill('#pq', 'tromso');
    await p.waitForSelector('#pres button[data-pi]', { timeout: 15000 });
    const first = await p.textContent('#pres button[data-pi="0"]');
    ok(/Tromsø|ترومسو/.test(first), `${loc}: tromso finds Tromsø (${first})`);
    await p.screenshot({ path: `${out}/places-${loc}.png`, fullPage: false, clip: { x: 0, y: 0, width: 390, height: 844 } });
    await p.click('#pres button[data-pi="0"]');
    await p.waitForTimeout(200);
    let st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.loc && st.loc.tz === 'Europe/Oslo' && st.loc.cc === 'NO' && st.loc.k === 'place', `${loc}: Tromsø saved with tz/cc (${JSON.stringify(st.loc)})`);
    ok(st.method === 'MWL', `${loc}: Norway → MWL (${st.method})`);
    ok(await p.isHidden('#pres'), `${loc}: results close after choosing`);
    console.log('  locnow:', await p.textContent('#locnow'), '| toast:', await p.textContent('#tmsg'));
    // a country with its own method, and its time zone
    await p.fill('#pq', ar ? 'مكة' : 'Mecca');
    await p.waitForSelector('#pres button[data-pi]');
    console.log('  results:', (await p.$$eval('#pres button', bs => bs.map(x => x.textContent))).join(' | '));
    await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(200);
    st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.loc.tz === 'Asia/Riyadh' && st.method === 'Makkah', `${loc}: Makkah → Asia/Riyadh, Umm al-Qura (${st.loc.tz}, ${st.method})`);
    console.log('  toast:', await p.textContent('#tmsg'), '| times:', await p.textContent('#tprev'));
    // same country again keeps a method the user chose
    await p.selectOption('#method', 'Egypt'); await p.waitForTimeout(100);
    await p.fill('#pq', 'Jeddah'); await p.waitForSelector('#pres button[data-pi]');
    await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(200);
    st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.method === 'Egypt' && st.loc.name === 'Jeddah', `${loc}: another Saudi city keeps the chosen method (${st.method})`);
    // place, country
    await p.fill('#pq', 'London, Ontario'); await p.waitForSelector('#pres button[data-pi]');
    const lo = await p.$$eval('#pres button[data-pi]', bs => bs.map(x => x.textContent));
    ok(lo.length === 1 && /Ontario/.test(lo[0]), `${loc}: "London, Ontario" (${lo.join(' | ')})`);
    await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(200);
    st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.loc.tz === 'America/Toronto' && st.method === 'ISNA', `${loc}: London ON → America/Toronto, ISNA (${st.loc.tz}, ${st.method})`);
    // the Today view shows Toronto's clock: Dhuhr near 12:xx local, not Oslo's
    const dh = await p.evaluate(() => document.querySelector('#tprev').textContent);
    console.log('  London ON times:', dh);
    // nothing found
    await p.fill('#pq', 'qqqzzzxx'); await p.waitForTimeout(400);
    ok((await p.textContent('#pnote')).length > 10 && await p.isHidden('#pres'), `${loc}: no match says so`);
    // keyboard: Enter steps into the results, arrows move, Enter chooses
    await p.fill('#pq', 'Bergen'); await p.waitForTimeout(300); await p.press('#pq', 'Enter');
    ok(await p.evaluate(() => document.activeElement.matches('#pres button[data-pi="0"]')), `${loc}: Enter focuses the first result`);
    await p.keyboard.press('ArrowDown');
    ok(await p.evaluate(() => document.activeElement.matches('#pres button[data-pi="1"]')), `${loc}: ArrowDown moves on`);
    await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.loc.name === 'Bergen' && st.loc.cc === 'NO' && st.method === 'MWL', `${loc}: Bergen by keyboard, back to MWL in Norway (${st.loc.name} ${st.loc.cc} ${st.method})`);
    // typed coordinates far away take that place's time zone and name
    await p.evaluate(() => { document.getElementById('lldet').open = true; }); await p.fill('#lat', '21.4225'); await p.fill('#lng', '39.8262'); await p.click('#setll'); await p.waitForTimeout(400);
    st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.loc.k === 'manual' && st.loc.tz === 'Asia/Riyadh' && st.loc.name === 'Makkah' && st.method === 'Makkah', `${loc}: typed Makkah coordinates → Asia/Riyadh (${JSON.stringify(st.loc)} ${st.method})`);
    console.log('  locnow:', await p.textContent('#locnow'));
    // GPS keeps the phone's time zone and names the nearest town
    await p.click('#geo'); await p.waitForTimeout(800);
    st = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(st.loc.k === 'gps' && st.loc.tz === 'Europe/Oslo' && st.loc.name === 'Bergen' && st.method === 'MWL', `${loc}: GPS near Bergen (${JSON.stringify(st.loc)} ${st.method})`);
    console.log('  locnow:', await p.textContent('#locnow'), '| header:', await p.evaluate(() => (document.querySelector('#v-today .band') || {}).textContent?.slice(0, 0)));
    // the method list has the new authorities
    const ms = await p.$$eval('#method option', os => os.map(o => o.value));
    ok(ms.length === 19 && ms.includes('Tehran') && ms.includes('SEA'), `${loc}: 19 methods`);
    // reload keeps it (clean() keeps the new fields)
    await p.reload({ waitUntil: 'networkidle' });
    const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
    ok(JSON.stringify(st2.loc) === JSON.stringify(st.loc), `${loc}: location survives a reload`);
    await p.goto(BASE + '#today'); await p.waitForTimeout(300);
    console.log('  today place:', await p.evaluate(() => document.querySelector('#v-today').innerText.split('\n').slice(0, 4).join(' / ')));
    ok(!errs.length, `${loc}: no console errors ${errs.join(' ; ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASS');
})();
