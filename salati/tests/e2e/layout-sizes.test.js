// Every page at a small phone (iPhone SE), a phone on its side, and an iPad upright and on its side, in Arabic
// and English: nothing may stick out sideways (no sideways scrolling) and no script errors.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
const seed = l => JSON.stringify({v:1, days:{}, set:{lang:l, autoMiss:false, loc:{k:'place', name:'Oslo', ar:'أوسلو', cc:'NO', lat:59.9139, lng:10.7522, tz:'Europe/Oslo'}, method:'MWL'}});
const SIZES = [['small phone', 320, 568], ['phone landscape', 844, 390], ['tablet', 820, 1180], ['tablet landscape', 1180, 820]];
(async () => {
  const b = await chromium.launch(); let fails = 0;
  for (const l of ['ar', 'en']) for (const [n, w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: l });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { try { if (!localStorage.getItem('salati:v1')) localStorage.setItem('salati:v1', s); } catch (e) {} }, seed(l));
    for (const v of ['today', 'month', 'stats', 'qada', 'prefs', 'qibla']) {
      await p.goto('about:blank'); await p.goto(BASE + 'index.html#' + v); await p.waitForTimeout(300);
      const o = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, bad = [];
        for (const el of document.querySelectorAll('.view:not([hidden]) *')) {
          const r = el.getBoundingClientRect();
          // the timetable preview table scrolls inside its own box; svg drawings may reach past their box on purpose
          if (r.width && (r.right > W + 1 || r.left < -1) && getComputedStyle(el).position !== 'fixed' && !el.closest('#tttab,svg')) bad.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${el.className} ${Math.round(r.left)}..${Math.round(r.right)}`);
        }
        return { sw: document.scrollingElement.scrollWidth, W, bad: bad.slice(0, 4) };
      });
      if (o.sw > o.W || o.bad.length) { fails++; console.log(`FAIL ${l} ${n} ${v}: page ${o.sw} wide in a ${o.W} px window; ${o.bad.join(' | ')}`); }
    }
    if (errs.length) { fails++; console.log(`FAIL ${l} ${n}: script errors ${errs.join(' ; ')}`); }
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
})();
