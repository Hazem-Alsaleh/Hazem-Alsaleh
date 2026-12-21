// The app's own prayer-time calculation, checked against an independent library (adhan, by Batoul Apps):
// 15 places, 6 dates (equinoxes, solstices, the European clock changes) and 11 calculation methods.
// The app's times are read where the user sees them (Settings, today's times) with the clock set to each date.
// Both round to the minute; the two use slightly different astronomy, so up to 2 minutes apart is accepted.
const { chromium } = require('playwright');
const adhan = require('adhan');
const BASE = process.env.SALATI_BASE || 'http://localhost:8765/';
const CITIES = [
  ['Makkah', 21.4225, 39.8262, 'Asia/Riyadh', 'Makkah'], ['Cairo', 30.0444, 31.2357, 'Africa/Cairo', 'Egypt'],
  ['Istanbul', 41.0082, 28.9784, 'Europe/Istanbul', 'Turkey'], ['Karachi', 24.8607, 67.0011, 'Asia/Karachi', 'Karachi'],
  ['Toronto', 43.6532, -79.3832, 'America/Toronto', 'ISNA'], ['Jakarta', -6.2088, 106.8456, 'Asia/Jakarta', 'SEA'],
  ['Dubai', 25.2048, 55.2708, 'Asia/Dubai', 'Dubai'], ['Doha', 25.2854, 51.531, 'Asia/Qatar', 'Qatar'], ['Kuwait', 29.3759, 47.9774, 'Asia/Kuwait', 'Kuwait'],
  ['Tehran', 35.6892, 51.389, 'Asia/Tehran', 'Tehran'], ['London', 51.5074, -0.1278, 'Europe/London', 'MWL'], ['Sydney', -33.8688, 151.2093, 'Australia/Sydney', 'MWL'],
  ['Oslo', 59.9139, 10.7522, 'Europe/Oslo', 'MWL'], ['Oslo-hanafi', 59.9139, 10.7522, 'Europe/Oslo', 'MWL', 'hanafi'], ['Berlin', 52.52, 13.405, 'Europe/Berlin', 'MWL'],
];
const DATES = ['2026-03-20', '2026-03-29', '2026-06-21', '2026-09-23', '2026-10-25', '2026-12-21'];
const AD = {MWL:'MuslimWorldLeague', Egypt:'Egyptian', Karachi:'Karachi', ISNA:'NorthAmerica', Makkah:'UmmAlQura', Dubai:'Dubai', Kuwait:'Kuwait', Qatar:'Qatar', SEA:'Singapore', Turkey:'Turkey', Tehran:'Tehran'};
function ref(lat, lng, tz, method, asr, k){
  const p = adhan.CalculationMethod[AD[method]]();
  p.methodAdjustments = {fajr:0, sunrise:0, dhuhr:0, asr:0, maghrib:0, isha:0};
  p.adjustments = {fajr:0, sunrise:0, dhuhr:0, asr:0, maghrib:0, isha:0};
  p.rounding = adhan.Rounding.Nearest;
  p.madhab = asr === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  p.highLatitudeRule = adhan.HighLatitudeRule.MiddleOfTheNight;
  const [y, m, d] = k.split('-').map(Number);
  const T = new adhan.PrayerTimes(new adhan.Coordinates(lat, lng), new Date(y, m - 1, d), p);
  const f = new Intl.DateTimeFormat('en-GB', {timeZone:tz, hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  return ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(x => f.format(T[x]));
}
const TOL = 2;
const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
(async () => {
  const b = await chromium.launch(); let worst = 0, n = 0; const bad = [];
  for (const [name, lat, lng, tz, method, asr] of CITIES) {
    const ctx = await b.newContext({ timezoneId: tz, locale: 'en-GB' }); const p = await ctx.newPage();
    for (const k of DATES) {
      await p.clock.setFixedTime(new Date(k + 'T12:00:00Z'));
      const S = {v:1, days:{}, set:{lang:'en', clock:'24', digits:'latn', autoMiss:false, method, asr:asr || 'std', hl:'NightMiddle', loc:{k:'place', name, lat, lng, tz}}};
      await p.goto('about:blank'); await p.goto(BASE + 'index.html#prefs');
      await p.evaluate(s => localStorage.setItem('salati:v1', s), JSON.stringify(S)); await p.reload(); await p.waitForTimeout(150);
      const app = await p.$$eval('#tprev b', els => els.map(e => e.textContent.trim()));
      const r = ref(lat, lng, tz, method, asr, k);
      if (app.length !== 6) bad.push(`${name} ${k}: ${app.length} times shown`);
      app.forEach((a, i) => { if (!/^\d\d:\d\d$/.test(a)) return bad.push(`${name} ${k}: time ${i} shown as ${a}`); n++; let dd = Math.abs(mins(a) - mins(r[i])); dd = Math.min(dd, 1440 - dd); worst = Math.max(worst, dd); if (dd > TOL) bad.push(`${name} ${k} ${['fajr','sunrise','dhuhr','asr','maghrib','isha'][i]} app ${a} adhan ${r[i]} (${dd} min)`); });
    }
    await ctx.close();
  }
  console.log(`${n} times compared, largest difference ${worst} min`);
  for (const x of bad) console.log('FAIL ' + x);
  console.log(bad.length ? `${bad.length} FAILED` : `ALL PASS (all within ${TOL} min)`);
  if (n < 500) { console.log('FAIL too few times compared'); process.exitCode = 1; }
  await b.close();
})();
