// Backup export: a normal browser downloads thabat-YYYY-MM-DD.json holding the
// app's data; inside the Claude viewer the file goes through window.claude
// downloads instead, and the location/install sections are hidden.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const fs = require('fs');
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
const NAME = /^thabat-\d{4}-\d{2}-\d{2}\.json$/;
(async () => {
  const b = await chromium.launch();
  const errs = [];
  // normal browser
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '#prefs');
  check(await p.isVisible('#exp') && await p.isVisible('#geo') && await p.isVisible('#instsec'), 'normal browser shows export, location and install');
  const [dlEv] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.click('#exp')]);
  const name = dlEv ? dlEv.suggestedFilename() : 'none';
  check(NAME.test(name), 'download is named ' + name);
  let data = null;
  try { data = JSON.parse(fs.readFileSync(await dlEv.path(), 'utf8')); } catch (e) { console.log('could not read download:', e.message); }
  check(!!data && typeof data.days === 'object' && typeof data.set === 'object' && data.v >= 1, 'downloaded file is the app data as JSON');
  // simulated viewer
  const q = await b.newPage({ viewport: { width: 390, height: 844 } });
  q.on('pageerror', e => errs.push('viewer ' + e.message));
  await q.addInitScript(() => { window.__saved = null; window.claude = { use: async n => n === 'downloads' ? { save: async r => { window.__saved = r.filename + ':' + r.data.length; return { status: 'saved' }; } } : null }; });
  await q.goto(BASE + '#prefs');
  await q.waitForTimeout(200);
  check(await q.isVisible('#exp') && !await q.isVisible('#geo') && !await q.isVisible('#instsec'), 'viewer shows export but hides location and install');
  await q.click('#exp');
  await q.waitForFunction(() => window.__saved, null, { timeout: 3000 }).catch(() => {});
  const saved = await q.evaluate(() => window.__saved) || '';
  const [sname, slen] = saved.split(':');
  check(NAME.test(sname) && +slen > 50, 'viewer saved ' + saved);
  check(/saved/i.test(await q.textContent('#tmsg')), 'viewer says the backup was saved');
  console.log('errors', errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
