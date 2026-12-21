const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const {chromium} = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
// "٦:٥٢ ص" / "1:30 PM" / "13:30" -> minutes after midnight
const mins = s => {
  const x = s.replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).match(/(\d{1,2}):(\d{2})\s*(ص|م|AM|PM|am|pm)?/);
  if (!x) return null;
  let h = +x[1] % (x[3] ? 12 : 24);
  if (x[3] && /م|PM|pm/.test(x[3])) h += 12;
  return h * 60 + +x[2];
};
(async () => {
  const b = await chromium.launch();
  for (const loc of ['ar', 'en-GB']) {
  const ctx = await b.newContext({locale: loc, viewport: {width: 390, height: 844}});
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(200);
  // no location at all, only a pasted timetable (Arabic-Indic digits, RTL column order)
  const k = new Date(); const y = k.getFullYear(), m = k.getMonth() + 1;
  const lines = ['جدول مواقيت الصلاة', 'العشاء المغرب العصر الظهر الشروق الفجر اليوم'];
  const n = new Date(y, m, 0).getDate();
  const AR = '٠١٢٣٤٥٦٧٨٩', ar = s => s.replace(/\d/g, c => AR[c]);
  const hm = v => String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0');
  for (let d = 1; d <= n; d++) lines.push(ar([hm(1040 + d), hm(915 + d), hm(810), hm(745), hm(546 + d), hm(391 + d), d + '/' + m].join(' ')));
  await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('ttpaste').open = true; }); await p.fill('#tttext', lines.join('\n'));
  await p.click('#ttread');
  await p.waitForFunction(() => !document.querySelector('#ttprev').hidden || document.querySelector('#ttstat').textContent.length > 5, null, {timeout: 20000});
  const stat = await p.textContent('#ttstat'), start = await p.inputValue('#ttstart'), bad = await p.locator('#tttab td.bad').count();
  console.log(loc, stat, start, await p.evaluate(() => [...document.querySelectorAll('#tttab tr:nth-child(2) input')].map(i => i.value).join(' ')), 'bad', bad);
  check(/31|٣١/.test(stat) && bad === 0, loc + ' all 31 rows read, none flagged');
  check(start === `${y}-${String(m).padStart(2, '0')}-01`, loc + ' "d/m" dates give the start ' + start);
  await p.fill('#ttname', 'Masjid Test');
  await p.click('#ttsave'); await p.waitForTimeout(300);
  if (!(await p.isHidden('#sheet'))) { console.log(' ask', await p.textContent('#shtitle')); await p.click('#shbody [data-pick="1"]'); await p.waitForTimeout(300); }
  await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(300);
  console.log(' tsrc hidden', await p.isHidden('#tsrc'), await p.textContent('#tsrc'), '| locnote hidden', await p.isHidden('#locnote'), '|', await p.textContent('#dnextp'));
  check(await p.isVisible('#tsrc') && await p.isHidden('#locnote'), loc + ' Today says the times are from the mosque timetable');
  const shown = await p.evaluate(() => [...document.querySelectorAll('#plist .tm')].map(e => e.textContent));
  console.log(' times', shown.join(' '));
  const d = k.getDate(), want = [391 + d, 745, 810, 915 + d, 1040 + d];   // fajr, dhuhr, asr, maghrib, isha
  check(shown.length === 5 && shown.every((x, i) => mins(x) === want[i]), loc + " today's five times come from the table");
  // mark today as a fast, see suhoor/iftar line
  const opts = await p.evaluate(() => [...document.querySelectorAll('#fopts button')].map(b => b.dataset.f));
  if (opts.includes('sunnah')) await p.click('#fopts [data-f="sunnah"]'); else if (opts.includes('fast')) { /* a Ramadan day: already a fast */ }
  await p.waitForTimeout(200);
  console.log(' fiftar', await p.isHidden('#fiftar'), await p.textContent('#fiftar'));
  check(await p.isVisible('#fiftar'), loc + ' a fast shows the suhoor and iftar line');
  await p.screenshot({path: `ttday-${loc}.png`});
  console.log(' errors', errs);
  await ctx.close();
  }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
