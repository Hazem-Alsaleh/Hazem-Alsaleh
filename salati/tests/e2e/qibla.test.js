// Qibla compass with simulated sensor readings, language, digits and clock settings, day navigation.
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
const {chromium} = require('playwright');
let fails = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({locale: 'en-US', viewport: {width: 390, height: 844}});
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(300);
  await pickPlace(p, 'Oslo');
  await p.goto(BASE + 'index.html#qibla'); await p.waitForTimeout(300);
  console.log('abs supported', await p.evaluate(() => 'ondeviceorientationabsolute' in window));
  await p.click('#qstart'); await p.waitForTimeout(200);
  // alpha is counter-clockwise: heading = 360 - alpha. Kaaba 139.03 true; decl +5.1 → magnetic heading needed ≈ 133.9
  const send = h => p.evaluate(h => { const e = new Event('deviceorientationabsolute'); Object.assign(e, {alpha: (360 - h) % 360, beta: 0, gamma: 0, absolute: true}); window.dispatchEvent(e); }, h);
  for (let i = 0; i < 25; i++) await send(40);
  const off = await p.evaluate(() => document.querySelector('#compass').classList.contains('on'));
  console.log('h=40:', await p.textContent('#qhint'), await p.getAttribute('#qdial', 'transform'), off);
  check(!off, 'facing 40° is not the Qibla');
  for (let i = 0; i < 25; i++) await send(134);
  const on = await p.evaluate(() => document.querySelector('#compass').classList.contains('on')), hint = await p.textContent('#qhint');
  console.log('h=134:', hint, await p.getAttribute('#qdial', 'transform'), on);
  check(on && /facing/i.test(hint), 'facing 134° magnetic (139° true) is the Qibla');
  await p.screenshot({path: 'qibla-on.png'});
  // leaving the view removes the listener
  await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(200);
  // language switch to Arabic from settings
  await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(200);
  await p.selectOption('#lang', 'ar'); await p.waitForTimeout(300);
  const lg = await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir, document.querySelector('#locnow').textContent, document.querySelector('#week').innerHTML.slice(0, 60)]);
  console.log('lang→', lg);
  check(lg[0] === 'ar' && lg[1] === 'rtl' && /أوسلو/.test(lg[2]), 'switching to Arabic in Settings');
  await p.selectOption('#digits', 'latn'); await p.waitForTimeout(200);
  await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(300);
  const lt = [await p.textContent('#dtitle'), await p.evaluate(() => [...document.querySelectorAll('#plist .tm')].map(e => e.textContent).join(' '))];
  console.log('latn digits', ...lt);
  check(!/[٠-٩]/.test(lt.join(' ')) && /\d{4}/.test(lt[0]), 'Western digits in Arabic');
  await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(200);
  await p.selectOption('#clock', '24'); await p.selectOption('#lang', 'en'); await p.waitForTimeout(200);
  await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(300);
  const t24 = await p.evaluate(() => [...document.querySelectorAll('#plist .tm')].map(e => e.textContent));
  console.log('en 24h', await p.textContent('#dtitle'), t24.join(' '));
  check(t24.length === 5 && t24.every(x => /^\d{2}:\d{2}$/.test(x)), '24-hour clock');
  await p.goto(BASE + 'index.html#prefs'); await p.waitForTimeout(200);
  await p.selectOption('#clock', '12'); await p.waitForTimeout(200);
  await p.goto(BASE + 'index.html#today'); await p.waitForTimeout(300);
  const t12 = await p.evaluate(() => [...document.querySelectorAll('#plist .tm')].map(e => e.textContent));
  console.log('en 12h', t12.join(' '));
  check(t12.length === 5 && t12.every(x => /^\d{1,2}:\d{2}\s?(AM|PM)$/.test(x)), '12-hour clock');
  // swipe direction: in LTR, swipe right (dx>0) = previous day
  const before = await p.textContent('#dtitle');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(100);
  const after = await p.textContent('#dtitle');
  console.log('ArrowLeft in LTR:', before, '→', after);
  check(Math.round((Date.parse(before) - Date.parse(after)) / 864e5) === 1, 'ArrowLeft in English goes to the previous day');
  console.log('errors', errs);
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exitCode = fails ? 1 : 0;
  await b.close();
})();
