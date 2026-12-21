const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const { chromium } = require('playwright');
async function pickPlace(p, q){ await p.fill('#pq', q); await p.waitForSelector('#pres button[data-pi]', {timeout:15000}); await p.click('#pres button[data-pi="0"]'); await p.waitForTimeout(150); }
const fs = require('fs');
const mock = fs.readFileSync(__dirname + '/mock-capacitor.js', 'utf8');
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Damascus', locale: 'ar-SY' });
  await ctx.route('**/capacitor.js', r => r.fulfill({ contentType: 'text/javascript', body: mock }));
  const p = await ctx.newPage();
  // 07:00 in Damascus: today's suhoor has passed, iftar is still ahead
  await p.clock.setFixedTime(new Date('2026-12-12T07:00:00+03:00'));
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const U = BASE + '';
  await p.goto(U + '#today'); await p.waitForTimeout(300);
  const log = () => p.evaluate(() => window.__log);
  ok((await log()).some(l => l[0] === 'systemBars' && l[1] === 'DARK' && l[2] === 'StatusBar'), 'status bar style set to light text');
  ok(await p.isHidden('#nostore'), 'no storage warning in native');
  // storage
  await p.click('.chk[data-p=fajr]'); await p.waitForTimeout(500);
  let files = await p.evaluate(() => Object.keys(window.__mockState.files));
  ok(files.includes('DATA/salati-b.json'), 'first save written to slot b: ' + files);
  await p.click('.chk[data-p=dhuhr]'); await p.waitForTimeout(500);
  files = await p.evaluate(() => Object.keys(window.__mockState.files));
  ok(files.includes('DATA/salati-a.json'), 'second save written to slot a');
  // wipe localStorage and reload: data must come back from file
  await p.evaluate(() => localStorage.clear());
  await p.reload(); await p.waitForTimeout(500);
  ok((await p.getAttribute('.chk[data-p=dhuhr]', 'class')).includes('on'), 'data restored from file after localStorage was cleared');
  // corrupt newest file -> older one still loads
  await p.evaluate(() => { const st = JSON.parse(sessionStorage.getItem('mockState')); st.files['DATA/salati-a.json'] = '{"days":{'; sessionStorage.setItem('mockState', JSON.stringify(st)); localStorage.clear(); });
  await p.reload(); await p.waitForTimeout(500);
  ok((await p.getAttribute('.chk[data-p=fajr]', 'class')).includes('on'), 'half-written newest file ignored, older copy loaded');
  // location via native geolocation
  await p.goto(U + '#prefs'); await p.waitForTimeout(200);
  ok(await p.isVisible('#ntfsec'), 'notification settings visible in native');
  ok(await p.isHidden('#instsec'), 'install section hidden in native');
  await p.click('#geo'); await p.waitForTimeout(300);
  ok((await p.textContent('#locnow')).includes('موقعي الحالي'), 'native geolocation sets location: ' + await p.textContent('#locnow'));
  ok((await log()).some(l => l[0] === 'geoRequest' && l[1].includes('coarseLocation')) && (await log()).some(l => l[0] === 'geoGet' && l[1] === false), 'asks coarse location only');
  await pickPlace(p, 'دمشق');
  // notifications on
  await p.check('#ntf-on'); await p.waitForTimeout(900);
  let pend = await p.evaluate(() => window.__mockState.pending);
  ok(pend.length > 0 && pend.length <= 60, 'scheduled ' + pend.length + ' notifications (iOS max 64)');
  ok(new Set(pend.map(n => n.id)).size === pend.length, 'ids unique');
  const times = pend.map(n => Date.parse(n.schedule.at));
  ok(times.every((t, i) => !i || t >= times[i - 1]) && times[0] > Date.parse('2026-12-12T07:00:00+03:00'), 'times ascending and in the future');
  ok(pend.every(n => n.isExactNotification === false), 'exact denied -> scheduled inexact (no settings screen pop-up)');
  ok(await p.isVisible('#ntf-exact'), 'button to allow exact alarms shown');
  const first = pend.find(n => n.extra && n.extra.p === 'asr' && n.extra.k === '2026-12-13');
  console.log('  sample:', first && first.title, '|', first && first.body, '|', first && new Date(first.schedule.at).toLocaleString('en-GB', { timeZone: 'Asia/Damascus' }));
  ok(pend[pend.length - 1].id === 9, 'last one is the "open the app to renew" reminder');
  ok(pend.every(n => n.extra.p !== 'sunrise'), 'sunrise off by default');
  console.log('  status:', await p.textContent('#ntfstat'));
  await p.click('#ntf-exact'); await p.waitForTimeout(900);
  pend = await p.evaluate(() => window.__mockState.pending);
  ok((await log()).some(l => l[0] === 'changeExact') && pend.every(n => n.isExactNotification === true), 'after granting exact -> rescheduled as exact');
  ok(await p.isHidden('#ntf-exact'), 'exact button hidden once granted');
  // offset + daily reminder
  await p.selectOption('#ntf-off', '10'); await p.check('#ntf-log'); await p.waitForTimeout(900);
  pend = await p.evaluate(() => window.__mockState.pending);
  const pre = pend.find(n => n.extra.p === 'maghrib');
  ok(pre && pre.title.includes('بعد ١٠ دقائق'), 'offset title: ' + (pre && pre.title));
  ok(pend.some(n => n.extra.p === 'log'), 'daily log reminder scheduled');
  ok(pend.length <= 60, 'still within limit: ' + pend.length);
  // notification action marks prayer
  await p.evaluate(() => window.__fire('localNotificationActionPerformed', { actionId: 'jamaah', notification: { extra: { k: '2026-12-11', p: 'maghrib' } } }));
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => location.hash) === '#today' && (await p.textContent('#dtitle')).includes('١١'), 'action opened that day');
  ok((await p.getAttribute('.chk[data-p=maghrib]', 'class')).includes('on') && (await p.textContent('#tmsg')).includes('جماعة'), 'action recorded maghrib as jamaah');
  await p.evaluate(() => window.__fire('localNotificationActionPerformed', { actionId: 'tap', notification: { extra: { k: '2026-12-12', p: 'isha' } } }));
  await p.waitForTimeout(200);
  ok(await p.isVisible('#sheet') && (await p.textContent('#shtitle')).includes('العشاء'), 'tap opens the prayer sheet');
  // back button
  await p.evaluate(() => window.__fire('backButton', {})); await p.waitForTimeout(100);
  ok(await p.isHidden('#sheet'), 'back closes sheet');
  await p.click('#v-today .mbtn'); await p.waitForTimeout(150);
  ok(await p.isVisible('#menu') && await p.isVisible('#mntf'), 'menu opens, with the notifications link on native');
  await p.evaluate(() => window.__fire('backButton', {})); await p.waitForTimeout(150);
  ok(await p.isHidden('#menu') && await p.evaluate(() => location.hash) === '#today', 'back closes the menu first');
  await p.click('#nav a[data-v=month]'); await p.waitForTimeout(100);
  await p.evaluate(() => window.__fire('backButton', {})); await p.waitForTimeout(200);
  ok(await p.evaluate(() => location.hash) === '#today', 'back from month goes to today');
  await p.evaluate(() => window.__fire('backButton', {})); await p.waitForTimeout(100);
  ok((await log()).some(l => l[0] === 'minimize'), 'back on today minimizes app');
  // backup via share sheet
  await p.goto(U + '#prefs'); await p.waitForTimeout(200);
  await p.click('#exp'); await p.waitForTimeout(200);
  ok((await log()).some(l => l[0] === 'writeFile' && l[2] === 'CACHE') && (await log()).some(l => l[0] === 'share' && /thabat-.*\.json/.test(l[1])), 'backup written to cache and shared');
  // suhoor & iftar
  await p.goto(U + '#prefs'); await p.waitForTimeout(200);
  await p.selectOption('#ntf-off', '0'); await p.uncheck('#ntf-log');
  await p.check('#ntf-suhoor'); await p.check('#ntf-iftar'); await p.waitForTimeout(900);
  ok(await p.isVisible('#ntf-sm') && await p.isVisible('#ntf-sunf'), 'suhoor options shown once suhoor is on');
  pend = await p.evaluate(() => window.__mockState.pending);
  ok(!pend.some(n => n.extra.p === 'suhoor' || n.extra.p === 'iftar') && !pend.some(n => n.channelId === 'fasting'), 'no fasting days ahead -> no suhoor/iftar reminders');
  await p.check('#ntf-sunf'); await p.waitForTimeout(900);
  pend = await p.evaluate(() => window.__mockState.pending);
  const suh = pend.filter(n => n.extra.p === 'suhoor');
  const days = suh.map(n => n.extra.k + ':' + new Date(n.extra.k + 'T12:00').getDay());
  ok(suh.length >= 3 && suh.every(n => n.id % 10 === 6 && n.channelId === 'fasting'), 'sunnah suhoor reminders: ' + days.join(' '));
  ok(suh.some(n => n.extra.k === '2026-12-14') && suh.some(n => n.extra.k === '2026-12-17') && !suh.some(n => n.extra.k === '2026-12-13'), 'on Monday/Thursday, not Sunday');
  const s14 = suh.find(n => n.extra.k === '2026-12-14'), fajr14 = pend.find(n => n.extra.k === '2026-12-14' && n.extra.p === 'fajr');
  ok(s14 && fajr14 && Date.parse(fajr14.schedule.at) - Date.parse(s14.schedule.at) === 45 * 60000, 'suhoor 45 min before fajr: ' + (s14 && s14.title) + ' | ' + (s14 && s14.body));
  await p.selectOption('#ntf-sm', '30'); await p.waitForTimeout(900);
  pend = await p.evaluate(() => window.__mockState.pending);
  const s14b = pend.find(n => n.extra.k === '2026-12-14' && n.extra.p === 'suhoor');
  ok(Date.parse(fajr14.schedule.at) - Date.parse(s14b.schedule.at) === 30 * 60000, '30 min setting respected');
  // mark today as a (sunnah) fast: maghrib notification becomes the iftar one
  await p.goto(U + '#today'); await p.waitForTimeout(200);
  await p.click('#fopts [data-f="sunnah"]'); await p.waitForTimeout(900);
  ok(await p.isVisible('#fiftar'), 'suhoor/iftar line shown on a fasting day: ' + await p.textContent('#fiftar'));
  pend = await p.evaluate(() => window.__mockState.pending);
  const if12 = pend.filter(n => n.extra.k === '2026-12-12' && (n.extra.p === 'maghrib' || n.extra.p === 'iftar'));
  ok(if12.length === 1 && if12[0].title === 'حان وقت الإفطار' && if12[0].channelId === 'fasting' && if12[0].id % 10 === 4, 'iftar replaces the maghrib notification: ' + JSON.stringify(if12.map(n => [n.id, n.title, n.body])));
  await p.goto(U + '#prefs'); await p.waitForTimeout(200);
  await p.selectOption('#ntf-off', '10'); await p.waitForTimeout(900);
  pend = await p.evaluate(() => window.__mockState.pending);
  const both = pend.filter(n => n.extra.k === '2026-12-12' && (n.extra.p === 'maghrib' || n.extra.p === 'iftar')).map(n => n.id % 10).sort();
  ok(both.join() === '4,8', 'with an offset: maghrib reminder plus a separate iftar at maghrib: ' + both);
  ok(pend.length <= 60, 'still within the limit: ' + pend.length);
  // widget data
  let w = JSON.parse(await p.evaluate(() => window.__mockState.widget));
  ok(w && w.rtl === true && w.days.length === 31 && w.days[0].k === '2026-12-11' && w.days[1].items.length === 6, 'widget gets yesterday and 30 days of 6 times, RTL');
  const wi = w.days[1].items[0];
  ok(wi.p === 'fajr' && wi.n === 'الفجر' && /[٠-٩]/.test(wi.l) && Math.abs(wi.t - (Date.parse(pend.find(n => n.extra.k === w.days[2].k && n.extra.p === 'fajr').schedule.at) + 10 * 60000 - 86400000)) < 3 * 60000, 'widget item: ' + JSON.stringify(wi));
  ok(w.days[1].items.find(x => x.p === 'dhuhr').n === 'الظهر', 'Saturday dhuhr named dhuhr');
  const fri = w.days.find(d => new Date(d.k + 'T12:00').getDay() === 5);
  ok(fri.items.find(x => x.p === 'dhuhr').n === 'الجمعة', 'Friday dhuhr shown as Jumu\'ah in widget');
  // switching language re-registers channel names and action titles, and the widget turns LTR
  await p.selectOption('#lang', 'en'); await p.waitForTimeout(900);
  ok((await log()).some(l => l[0] === 'createChannel' && l[1] === 'prayer' && l[2] === 'Prayer times') && (await log()).some(l => l[0] === 'createChannel' && l[1] === 'fasting' && l[2] === 'Suhoor and iftar'), 'channels renamed in English');
  ok((await log()).some(l => l[0] === 'registerActionTypes' && /Prayed/.test(l[2])), 'action buttons in English: ' + (await log()).filter(l => l[0] === 'registerActionTypes').map(l => l[2]).pop());
  w = JSON.parse(await p.evaluate(() => window.__mockState.widget));
  ok(w.rtl === false && w.days[0].items[0].n === 'Fajr' && w.next === 'Next prayer', 'widget data in English');
  pend = await p.evaluate(() => window.__mockState.pending);
  ok(pend.some(n => n.title === 'Maghrib in 10 minutes'), 'notification text in English: ' + pend.find(n => n.extra.p === 'maghrib').title);
  await p.selectOption('#lang', 'ar'); await p.waitForTimeout(600);
  // turning off cancels all
  await p.uncheck('#ntf-on'); await p.waitForTimeout(900);
  ok((await p.evaluate(() => window.__mockState.pending)).length === 0, 'turning off cancels pending notifications');
  console.log('ERRORS', errs);
  await b.close();
})();
