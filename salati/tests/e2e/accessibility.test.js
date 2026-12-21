// Accessibility (WCAG 2.1 A and AA, plus axe best practices) on every page, the menu and the prayer sheet,
// in Arabic and English, light and dark. Checked with axe-core; any violation fails, except the rules listed
// in ALLOW with the reason they don't apply.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
const fs = require('fs');
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const ALLOW = {
  // experimental in axe: calendar days are named "Tuesday 1 December 2026 · 11 Jumada II 1448 AH, …"; the small
  // Hijri day printed under the number is not in the name word for word. The name gives the full Hijri date instead.
  'label-content-name-mismatch': 'month calendar day buttons'
};
const seed = lang => JSON.stringify({v:1, days:{}, set:{lang, autoMiss:false, loc:{k:'place', name:'Oslo', ar:'أوسلو', cc:'NO', lat:59.9139, lng:10.7522, tz:'Europe/Oslo'}, method:'MWL'}});
(async () => {
  const b = await chromium.launch();
  let fails = 0, checks = 0;
  for (const lang of ['ar', 'en']) for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, locale: lang === 'ar' ? 'ar' : 'en-GB' });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(s => { try { if (!localStorage.getItem('salati:v1')) localStorage.setItem('salati:v1', s); } catch (e) {} }, seed(lang));
    for (const v of ['today', 'month', 'stats', 'qada', 'prefs', 'qibla', 'menu', 'sheet']) {
      await p.goto('about:blank');
      await p.goto(BASE + 'index.html#' + (v === 'menu' || v === 'sheet' ? 'today' : v)); await p.waitForTimeout(350);
      if (v === 'menu') { await p.click('.view:not([hidden]) .mbtn'); await p.waitForTimeout(250); }
      if (v === 'sheet') { await p.click('#plist .info'); await p.waitForTimeout(250); }
      await p.addScriptTag({ content: AXE });
      const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } }))
        .violations.map(x => ({ id: x.id, impact: x.impact, help: x.help, nodes: x.nodes.slice(0, 3).map(n => n.target.join(' ') + ': ' + (n.failureSummary || '').split('\n').slice(1, 2).join('').trim()) })));
      checks++;
      for (const x of r) {
        if (ALLOW[x.id]) continue;
        fails++;
        console.log(`FAIL ${lang}/${scheme}/${v}: ${x.id} [${x.impact}] ${x.help}\n   ${x.nodes.join('\n   ')}`);
      }
    }
    console.log(`${lang}/${scheme} errors`, errs);
    await ctx.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : `ALL PASS (${checks} pages checked)`);
  process.exitCode = fails ? 1 : 0;
})();
