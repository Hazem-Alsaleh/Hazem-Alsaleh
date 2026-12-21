// The Claude preview: no world list (data/places.txt is not published), so the built-in cities plus a Claude lookup;
// timetable photos read by Claude. window.claude is mocked; what the page sends is recorded.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const FIX = process.env.SALATI_FIXTURES || require('path').join(__dirname, '..', 'fixtures') + '/';
const { chromium } = require('playwright');
const pad = n => String(n).padStart(2, '0');
const hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
let rows = ['Islamic Cultural Centre — Oslo', 'December 2026', 'Date\tDay\tFajr\tSunrise\tDhuhr\tAsr\tMaghrib\tIsha'];
for (let d = 1; d <= 31; d++) {
  const k = Math.min(d, 21) - 1;   // days shorten to the 21st
  rows.push([`${d}.12`, DAYS[new Date(2026, 11, d).getDay()], hm(6*60 + 4 + Math.round(k*0.8)), hm(8*60 + 52 + Math.round(k*0.9)), hm(12*60 + 9 + Math.round(d*0.5)),
    hm(13*60 + 21 - Math.round(k*0.3)), hm(15*60 + 26 - Math.round(k*0.6)), d === 17 ? '--' : hm(17*60 + 39 - Math.round(k*0.5))].join('\t'));
}
const TABLE = rows.join('\n');

async function run(b, loc, mode){
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: loc, serviceWorkers: 'block', timezoneId: 'Europe/Oslo' });
  await ctx.route('**/data/places.txt', r => r.fulfill({ status: 404, body: '' }));
  await ctx.addInitScript(([TABLE, mode]) => {
    window.__calls = []; window.__json = [];
    const S = async (input, opts = {}) => {
      window.__calls.push({ input, n: opts.images ? opts.images.length : 0, types: opts.images ? [...opts.images].map(x => x.type + ':' + x.size) : [] });
      if (mode === 'busy') throw { code: 'rate_limited', message: 'slow down' };
      await new Promise(r => setTimeout(r, 300));
      return { text: TABLE, truncated: false };
    };
    S.json = async (input, opts = {}) => {
      window.__json.push({ input, tier: opts.modelTier });
      if (mode === 'deny') throw { code: 'not_granted', message: 'no' };
      await new Promise(r => setTimeout(r, 200));
      return [
        { name: 'Tromsø', ar: 'ترومسو', cc: 'NO', region: 'Troms', lat: 69.6492, lng: 18.9553, tz: 'Europe/Oslo' },
        { name: '<img src=x onerror="window.__xss=1">', cc: 'NO', region: 'Nowhere', lat: 60, lng: 10, tz: 'Europe/Oslo' },
        { name: 'Bad zone', cc: 'NO', lat: 60, lng: 10, tz: 'Mars/Base' },
        { name: 'No position', cc: 'NO', lat: null, lng: null, tz: 'Europe/Oslo' },
        { name: 'Far off', cc: 'NO', lat: 200, lng: 10, tz: 'Europe/Oslo' }
      ];
    };
    S.limits = async () => ({ maxPromptBytes: 262144, images: { maxCount: 5, maxInputBytes: 20e6, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } });
    window.claude = { use: async n => { await new Promise(r => setTimeout(r, 50)); return n === 'sample' ? S : null; } };
  }, [TABLE, mode]);
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));
  await p.goto(BASE + 'index.html#prefs', { waitUntil: 'networkidle' });
  await p.waitForTimeout(300);
  return { ctx, p, errs };
}
(async () => {
  const b = await chromium.launch();
  const fails = [];
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails.push(m); };
  const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('salati:v1')).set);
  for (const loc of ['ar', 'en-GB']) {
    // 1) Claude allowed
    let { ctx, p, errs } = await run(b, loc, 'ok');
    ok(await p.isVisible('label[for=ttcam]'), `${loc}: camera button back in the preview`);
    ok((await p.getAttribute('#ttfile', 'accept')).startsWith('image/*'), `${loc}: photos accepted`);
    console.log('  tip:', await p.textContent('[data-t=ttClaudeTip]'));
    // built-in city first, with the Claude button and a note that says what is sent
    await p.fill('#pq', 'Oslo'); await p.waitForTimeout(500);
    let items = await p.$$eval('#pres button', bs => bs.map(x => x.textContent));
    ok(items.length === 2 && /Oslo|أوسلو/.test(items[0]) && /Claude/.test(items[1]), `${loc}: built-in Oslo + ask Claude (${items.join(' | ')})`);
    console.log('  note:', await p.textContent('#pnote'));
    ok(!(await p.evaluate(() => window.__json.length)), `${loc}: Claude not asked while typing`);
    await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(200);
    let st = await state(p);
    ok(st.loc.name === 'Oslo' && st.loc.cc === 'NO' && st.loc.tz === 'Europe/Oslo', `${loc}: built-in Oslo chosen (${JSON.stringify(st.loc)})`);
    // a place not in the built-in list: Search asks Claude
    await p.fill('#pq', 'Lillestrøm'); await p.waitForTimeout(400);
    await p.click('#pgo'); await p.waitForTimeout(80);
    console.log('  while asking:', await p.textContent('#pnote'));
    await p.waitForTimeout(500);
    items = await p.$$eval('#pres button[data-pi]', bs => bs.map(x => x.textContent));
    ok(items.length === 2 && /Tromsø|ترومسو/.test(items[0]) && items[1].includes('<img'), `${loc}: Claude's places checked, bad ones dropped, markup shown as text (${items.join(' | ')})`);
    ok(!(await p.evaluate(() => window.__xss)) && !(await p.$('#pres img')), `${loc}: no markup from Claude runs`);
    const j = await p.evaluate(() => window.__json[0]);
    ok(j && j.tier === 'quick' && j.input.includes('"Lillestrøm"'), `${loc}: one quick JSON call with the typed name`);
    await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(200);
    st = await state(p);
    ok(st.loc.name === 'Tromsø' && st.loc.tz === 'Europe/Oslo' && st.loc.lat === 69.6492, `${loc}: Claude's Tromsø saved (${JSON.stringify(st.loc)})`);
    // back to Oslo for a sensible timetable check
    await p.fill('#pq', 'أوسلو'); await p.waitForTimeout(400); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(200);
    // a timetable photo: read by Claude, the whole page plus its halves for a big upright photo
    await p.evaluate(() => document.getElementById('s-tt').scrollIntoView());
    await p.setInputFiles('#ttfile', process.env.BIG ? 'out/big.jpg' : FIX + 'photo.png');
    await p.waitForTimeout(100);
    console.log('  reading:', await p.textContent('#ttstat'));
    await p.waitForSelector('#ttprev:not([hidden])', { timeout: 10000 });
    const call = await p.evaluate(() => window.__calls[0]);
    ok(call && call.n >= 1 && call.types.every(t => t.startsWith('image/jpeg')), `${loc}: photo sent as ${call && call.n} JPEG image(s) ${call && call.types.join(',')}`);
    const nrows = await p.$$eval('#ttprev tbody td.d', r => r.length);
    ok(nrows === 31, `${loc}: 31 days read from Claude's text (${nrows})`);
    console.log('  status:', await p.textContent('#ttstat'));
    await p.screenshot({ path: `out/viewer-claude-${loc}.png` });
    ok(!errs.length, `${loc}: no errors ${errs.join(' ; ')}`);
    await ctx.close();

    // 2) the viewer says no: back to built-in cities and PDFs only
    ({ ctx, p, errs } = await run(b, loc, 'deny'));
    await p.fill('#pq', 'Bergen'); await p.waitForTimeout(400); await p.press('#pq', 'Enter'); await p.waitForTimeout(400);
    items = await p.$$eval('#pres button', bs => bs.map(x => x.textContent));
    ok(/Bergen|برغن/.test(items[0] || ''), `${loc}: Bergen from the built-in list (${items.join(' | ')})`);
    ok(!(await p.evaluate(() => window.__json.length)), `${loc}: a built-in match needs no Claude`);
    await p.fill('#pq', 'Lillestrøm'); await p.waitForTimeout(400); await p.press('#pq', 'Enter'); await p.waitForTimeout(400);
    console.log('  denied note:', await p.textContent('#pnote'));
    ok(!(await p.$$eval('#pres button', bs => bs.filter(x => /Claude/.test(x.textContent)).length)), `${loc}: Claude button gone after a no`);
    ok(!(await p.isVisible('label[for=ttcam]')) && !(await p.getAttribute('#ttfile', 'accept')).includes('image'), `${loc}: photos off after a no`);
    ok(!errs.length, `${loc}: no errors ${errs.join(' ; ')}`);
    await ctx.close();

    // 3) Claude busy while reading a photo: says so, keeps the buttons
    ({ ctx, p, errs } = await run(b, loc, 'busy'));
    await p.setInputFiles('#ttfile', FIX + 'photo.png'); await p.waitForTimeout(800);
    const msg = await p.textContent('#ttstat');
    ok(/Claude/.test(msg) && await p.isVisible('label[for=ttcam]'), `${loc}: busy message, photo buttons kept (${msg})`);
    ok(!errs.length, `${loc}: no errors ${errs.join(' ; ')}`);
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? `${fails.length} FAILED` : 'ALL PASS');
})();
