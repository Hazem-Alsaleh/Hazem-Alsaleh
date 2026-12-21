// The timetable reader (web/tt.js): tables in many layouts become the right dates and times.
global.window = {}; global.document = {};
require(require('path').join(__dirname, '..', '..', 'web', 'tt.js'));
const T = window.SalatiTT;
const hm = v => v == null ? '--' : `${String(Math.floor(v / 60) % 24).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
const h12 = v => { let h = Math.floor(v / 60) % 24; const m = v % 60; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')}`; };
const AR = s => s.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
// a plausible December day in Oslo, minutes
const day = d => [390 + d, 545 + Math.round(d / 2), 745 + Math.round(d / 4), 810 + Math.round(d / 5), 915 + Math.round(d / 3), 1040 + Math.round(d / 3)];
let fails = 0;
function check(name, lines, opt, startOverride, expect){
  const a = T.analyze(lines, opt);
  const start = startOverride || a.start;
  const out = T.build(a, start, a.map);
  let ok = false;
  try { ok = !!expect(out, a); } catch (e) { console.log('  error:', e.message); }
  if (!ok) fails++;
  console.log(ok ? 'PASS' : 'FAIL', name, '| cols', a.ncols, 'map', JSON.stringify(a.map), 'start', a.start, 'rev', a.reverse, '| rows', out.length, out[0] && out[0].k, out[0] && out[0].v.map(hm).join(' '), '…', out.at(-1) && out.at(-1).k);
  return out;
}
const eq = (o, d, v) => o && o.v.every((x, i) => x === v[i]);

// 1. Norwegian 24h with header, dd.mm.yyyy dates
const no = ['Islamsk Kultursenter – Bønnetider desember 2026', 'Dato  Dag  Fajr  Soloppgang  Duhr  Asr  Maghrib  Isha'];
for (let d = 1; d <= 31; d++) no.push(`${String(d).padStart(2, '0')}.12.2026  ${['Tir','Ons','Tor','Fre','Lør','Søn','Man'][d % 7]}  ${day(d).map(hm).join('  ')}`);
check('Norwegian 24h', no, {}, null, o => o.length === 31 && o[0].k === '2026-12-01' && eq(o[0], 1, day(1)) && o[30].k === '2026-12-31' && eq(o[30], 31, day(31)));

// 2. UK 12h with begins + jamaat columns, no dates but day numbers; month in title
const uk = ['East London Mosque  DECEMBER 2026 prayer timetable', 'Date Day Fajr Begins Jamaat Sunrise Zuhr Begins Jamaat Asr Begins Jamaat Maghrib Isha Begins Jamaat'];
for (let d = 1; d <= 31; d++) { const t = day(d); uk.push(`${d} Tue ${h12(t[0])} ${h12(t[0] + 30)} ${h12(t[1])} ${h12(t[2])} ${h12(t[2] + 20)} ${h12(t[3])} ${h12(t[3] + 15)} ${h12(t[4])} ${h12(t[5])} ${h12(t[5] + 20)}`); }
check('UK 12h + jamaat', uk, {ref: day(15)}, null, o => o.length === 31 && o[0].k === '2026-12-01' && eq(o[0], 1, day(1)) && eq(o[30], 31, day(31)));

// 3. Arabic table read visually left-to-right (isha first), Arabic-Indic digits, header reversed
const ar = ['مواقيت الصلاة لشهر كانون الأول ٢٠٢٦', 'العشاء  المغرب  العصر  الظهر  الشروق  الفجر  اليوم'];
for (let d = 1; d <= 31; d++) ar.push(AR(`${day(d).map(hm).reverse().join('  ')}  ${d}`));
check('Arabic RTL digits', ar, {}, null, o => o.length === 31 && o[0].k === '2026-12-01' && eq(o[0], 1, day(1)) && eq(o[30], 31, day(31)));

// 4. Ramadan imsakiyya across two months: Ramadan day, d/m without year, imsak column; user picks start
const rm = ['إمساكية رمضان ١٤٤٨', 'رمضان التاريخ الإمساك الفجر الشروق الظهر العصر المغرب العشاء'];
for (let i = 0; i < 30; i++) { const dt = new Date(2027, 1, 8 + i), t = day(i); rm.push(`${i + 1}  ${dt.getDate()}/${dt.getMonth() + 1}  ${hm(t[0] - 10)}  ${t.map(hm).join('  ')}`); }
check('Ramadan across months', rm, {}, '2027-02-08', o => o.length === 30 && o[0].k === '2027-02-08' && o[20].k === '2027-02-28' && o[21].k === '2027-03-01' && o[29].k === '2027-03-09' && eq(o[0], 0, day(0)) && eq(o[29], 29, day(29)));

// 5. a row lost by OCR: day 10 missing, numbers keep later rows on their date
const lost = no.filter(l => !l.startsWith('10.12'));
const lost2 = lost.map(l => l.replace(/^(\d\d)\.12\.2026/, (m, d) => String(+d)));   // only day numbers left
check('missing row', lost2, {}, '2026-12-01', o => o.length === 30 && o[8].k === '2026-12-09' && o[9].k === '2026-12-11' && eq(o[9], 11, day(11)));

// 6. no sunrise column, 5 times, CSV with semicolons
const csv = ['Dato;Fajr;Dhuhr;Asr;Maghrib;Isha'];
for (let d = 1; d <= 28; d++) { const t = day(d); csv.push(`2027-02-${String(d).padStart(2, '0')};${[t[0], t[2], t[3], t[4], t[5]].map(hm).join(';')}`); }
check('CSV 5 columns', csv, {}, null, o => o.length === 28 && o[0].k === '2027-02-01' && o[0].v[1] === null && o[0].v[2] === day(1)[2] && o[27].v[5] === day(28)[5]);

// 7. OCR noise: O for 0, times stuck together, an extra stray number
const noisy = no.slice(0, 2).concat(no.slice(2).map((l, i) => i === 4 ? l.replace(/(\d\d:\d\d) {2}(\d\d:\d\d)/, '$1$2') : l.replace(/0(\d:\d\d)/, 'O$1')));
check('OCR noise', noisy, {}, null, o => o.length === 31 && eq(o[0], 1, day(1)) && eq(o[4], 5, day(5)));

// 8. Nordic summer: isha after midnight
const su = ['Juni 2027', 'Fajr Soloppgang Dhuhr Asr Maghrib Isha'];
for (let d = 1; d <= 30; d++) su.push(`${d}. juni  02:10  03:55  13:20  17:45  22:40  00:${String(20 + (d % 30)).padStart(2, '0')}`);
check('isha after midnight', su, {}, null, o => o.length === 30 && o[0].k === '2027-06-01' && o[0].v[5] === 1440 + 21 && o[0].v[4] === 22 * 60 + 40);

// 9. "d/m" dates with no year anywhere: the year nearest the day the table is read
const dmTable = (m, days, first) => {
  const l = ['جدول مواقيت الصلاة', 'العشاء المغرب العصر الظهر الشروق الفجر اليوم'];
  for (let d = first || 1; d < (first || 1) + days; d++) { const dt = new Date(2026, m - 1, d); l.push(AR(`${day(d).map(hm).reverse().join(' ')} ${dt.getDate()}/${dt.getMonth() + 1}`)); }
  return l;
};
check('d/m, December read in December', dmTable(12, 31), {year: 2026, today: '2026-12-21'}, null, o => o.length === 31 && o[0].k === '2026-12-01' && o[30].k === '2026-12-31' && eq(o[0], 1, day(1)));
check('d/m, January read in late December', dmTable(1, 31), {year: 2026, today: '2026-12-21'}, null, o => o[0].k === '2027-01-01' && o[30].k === '2027-01-31');
check('d/m, December read on 2 January', dmTable(12, 31), {year: 2027, today: '2027-01-02'}, null, o => o[0].k === '2026-12-01' && o[30].k === '2026-12-31');
check('d/m across New Year', dmTable(12, 14, 25), {year: 2026, today: '2026-12-21'}, null, o => o.length === 14 && o[0].k === '2026-12-25' && o[7].k === '2027-01-01' && o[13].k === '2027-01-07');
// a year written in the title is kept, whenever the table is read
check('d/m with the year in the title', ['مواقيت ٢٠٢٦'].concat(dmTable(1, 31)), {year: 2026, today: '2026-12-21'}, null, o => o[0].k === '2026-01-01');
// a Gregorian and a Hijri d/m column on one row cannot be told apart: no date guessed
const two = dmTable(12, 31).map((l, i) => i < 2 ? l : l + AR(` ${i}/6`));
check('two d/m columns', two, {year: 2026, today: '2026-12-21'}, '2026-12-01', (o, a) => a.start === null && o[0].k === '2026-12-01' && o[30].k === '2026-12-31');

console.log(fails ? `${fails} FAILED` : 'all parser tests passed');
