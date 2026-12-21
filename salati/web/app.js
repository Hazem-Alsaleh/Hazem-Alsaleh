/* ثبات · Thabat: prayer and fasting tracker. All data stays on the device. */
{
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const KEY = 'salati:v1';
/* Running inside the iOS/Android app (Capacitor)? Plugins are reached through the core bundle in capacitor.js. */
const CAPX = window.capacitorExports;
const NATIVE = !!(CAPX && window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
const PLATFORM = NATIVE ? window.Capacitor.getPlatform() : 'web';
const PLUGS = {};
const plug = n => PLUGS[n] || (PLUGS[n] = CAPX.registerPlugin(n));

/* ---------- language ---------- */
const I18N = window.SALATI_I18N;
let LANG = 'ar', D = I18N.ar;
function t(key, ...a){
  let v = D[key];
  if (v === undefined) v = I18N.en[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(num, ...a);
  if (typeof v !== 'string' || !a.length) return v;
  return v.replace(/\{(\d)\}/g, (m, i) => a[i] !== undefined ? a[i] : '');
}
function deviceLang(){
  const ls = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  for (const l of ls) { if (/^ar\b/i.test(l)) return 'ar'; if (/^en\b/i.test(l)) return 'en'; }
  return 'en';
}
const DEVICE_H23 = (() => { try { const hc = new Intl.DateTimeFormat(undefined, {hour:'numeric'}).resolvedOptions().hourCycle; return hc === 'h23' || hc === 'h24'; } catch (e) { return false; } })();

const NKEYS = ['fajr','sunrise','dhuhr','asr','maghrib','isha'];
const PR = [{id:'fajr'},{id:'dhuhr'},{id:'asr'},{id:'maghrib'},{id:'isha'}];
const PN = {fajr:'',dhuhr:'',asr:'',maghrib:'',isha:''};
const TN = {fajr:'',sunrise:'',dhuhr:'',asr:'',maghrib:'',isha:''};
const SUN = {
  fajr:[{id:'fajr_b',r:2}],
  dhuhr:[{id:'dhuhr_b',r:4},{id:'dhuhr_a',r:2}],
  asr:[{id:'asr_b',r:4}],
  maghrib:[{id:'maghrib_b',r:2},{id:'maghrib_a',r:2}],
  isha:[{id:'isha_b',r:2},{id:'isha_a',r:2}]
};
const XT = [{id:'duha'},{id:'witr'},{id:'qiyam'}];
const SNAMES = {fajr_b:'',dhuhr_b:'',dhuhr_a:'',asr_b:'',maghrib_b:'',maghrib_a:'',isha_b:'',isha_a:'',duha:'',witr:'',qiyam:''};
const SKEYS = Object.keys(SNAMES);
const ST = {jamaah:{c:'var(--jam)'}, ontime:{c:'var(--ok)'}, late:{c:'var(--late)'}, missed:{c:'var(--miss)'}, qada:{c:'var(--qada)'}, excused:{c:'var(--exc)'}};
const KEPT = new Set(['jamaah','ontime','late','excused']);
const FS = {fast:{c:'var(--ok)'}, missed:{c:'var(--miss)'}, sunnah:{c:'var(--ok)'}, qada:{c:'var(--qada)'}, other:{c:'var(--late)'}};
const FASTED = new Set(['fast','sunnah','qada','other']);
// f, i: the sun's depth below the horizon at Fajr and Isha (i in quotes: minutes after Maghrib); m: Maghrib's depth, where not sunset
const METHODS = {MWL:{f:18,i:17}, Makkah:{f:18.5,i:'90'}, Egypt:{f:19.5,i:17.5}, Karachi:{f:18,i:18}, ISNA:{f:15,i:15}, Turkey:{f:18,i:17},
  Gulf:{f:19.5,i:'90'}, Dubai:{f:18.2,i:18.2}, Kuwait:{f:18,i:17.5}, Qatar:{f:18,i:'90'}, Jordan:{f:18,i:18}, SEA:{f:20,i:18},
  Morocco:{f:19,i:17}, Algeria:{f:18,i:17}, Tunisia:{f:18,i:18}, France:{f:12,i:12}, Russia:{f:16,i:15}, Tehran:{f:17.7,i:14,m:4.5}, Jafari:{f:16,i:14,m:4}};
// the authority most used in each country, chosen with a place there; elsewhere the Muslim World League
const CC_METHOD = {SA:'Makkah', YE:'Makkah', AE:'Dubai', KW:'Kuwait', QA:'Qatar', BH:'Gulf', OM:'Gulf', EG:'Egypt', SD:'Egypt', LY:'Egypt', SY:'Egypt',
  LB:'Egypt', IQ:'Egypt', PS:'Egypt', IL:'Egypt', JO:'Jordan', TR:'Turkey', PK:'Karachi', IN:'Karachi', BD:'Karachi', AF:'Karachi', NP:'Karachi', LK:'Karachi',
  IR:'Tehran', MY:'SEA', SG:'SEA', ID:'SEA', BN:'SEA', MA:'Morocco', DZ:'Algeria', TN:'Tunisia', RU:'Russia', US:'ISNA', CA:'ISNA'};
const methodFor = cc => CC_METHOD[cc] || 'MWL';
const Places = window.SalatiPlaces || null;
const TZ_CC = {'Asia/Damascus':'SY', 'Asia/Beirut':'LB', 'Asia/Amman':'JO', 'Asia/Jerusalem':'PS', 'Asia/Baghdad':'IQ', 'Africa/Cairo':'EG', 'Asia/Riyadh':'SA',
  'Asia/Dubai':'AE', 'Asia/Qatar':'QA', 'Asia/Kuwait':'KW', 'Europe/Istanbul':'TR', 'Europe/Berlin':'DE', 'Europe/Vienna':'AT', 'Europe/Amsterdam':'NL',
  'Europe/Brussels':'BE', 'Europe/Paris':'FR', 'Europe/London':'GB', 'Europe/Copenhagen':'DK', 'Europe/Stockholm':'SE', 'Europe/Oslo':'NO',
  'Europe/Helsinki':'FI', 'America/Toronto':'CA'};
// a short built-in list, for when the world list (data/places.txt) can't be read
const CITIES = [
  ['دمشق','Damascus',33.5138,36.2765,'Asia/Damascus'],['حلب','Aleppo',36.2021,37.1343,'Asia/Damascus'],['حمص','Homs',34.7324,36.7137,'Asia/Damascus'],
  ['حماة','Hama',35.1318,36.7578,'Asia/Damascus'],['اللاذقية','Latakia',35.5317,35.7915,'Asia/Damascus'],['طرطوس','Tartus',34.889,35.8866,'Asia/Damascus'],
  ['إدلب','Idlib',35.9306,36.6339,'Asia/Damascus'],['دير الزور','Deir ez-Zor',35.3359,40.1408,'Asia/Damascus'],['الرقة','Raqqa',35.9594,39.0079,'Asia/Damascus'],
  ['درعا','Daraa',32.6189,36.1021,'Asia/Damascus'],['السويداء','As-Suwayda',32.709,36.5695,'Asia/Damascus'],['الحسكة','Al-Hasakah',36.5024,40.7477,'Asia/Damascus'],
  ['القامشلي','Qamishli',37.0522,41.232,'Asia/Damascus'],['بيروت','Beirut',33.8938,35.5018,'Asia/Beirut'],['عمّان','Amman',31.9539,35.9106,'Asia/Amman'],
  ['القدس','Jerusalem',31.7683,35.2137,'Asia/Jerusalem'],['بغداد','Baghdad',33.3152,44.3661,'Asia/Baghdad'],['القاهرة','Cairo',30.0444,31.2357,'Africa/Cairo'],
  ['مكة المكرمة','Makkah',21.4225,39.8262,'Asia/Riyadh'],['المدينة المنورة','Madinah',24.4672,39.6111,'Asia/Riyadh'],['الرياض','Riyadh',24.7136,46.6753,'Asia/Riyadh'],
  ['دبي','Dubai',25.2048,55.2708,'Asia/Dubai'],['الدوحة','Doha',25.2854,51.531,'Asia/Qatar'],['الكويت','Kuwait City',29.3759,47.9774,'Asia/Kuwait'],
  ['إسطنبول','Istanbul',41.0082,28.9784,'Europe/Istanbul'],['غازي عنتاب','Gaziantep',37.0662,37.3833,'Europe/Istanbul'],['أنقرة','Ankara',39.9334,32.8597,'Europe/Istanbul'],
  ['برلين','Berlin',52.52,13.405,'Europe/Berlin'],['هامبورغ','Hamburg',53.5511,9.9937,'Europe/Berlin'],['ميونخ','Munich',48.1351,11.582,'Europe/Berlin'],
  ['فيينا','Vienna',48.2082,16.3738,'Europe/Vienna'],['أمستردام','Amsterdam',52.3676,4.9041,'Europe/Amsterdam'],['بروكسل','Brussels',50.8503,4.3517,'Europe/Brussels'],
  ['باريس','Paris',48.8566,2.3522,'Europe/Paris'],['لندن','London',51.5074,-0.1278,'Europe/London'],['كوبنهاغن','Copenhagen',55.6761,12.5683,'Europe/Copenhagen'],
  ['ستوكهولم','Stockholm',59.3293,18.0686,'Europe/Stockholm'],['غوتنبرغ','Gothenburg',57.7089,11.9746,'Europe/Stockholm'],['مالمو','Malmö',55.605,13.0038,'Europe/Stockholm'],
  ['أوسلو','Oslo',59.9139,10.7522,'Europe/Oslo'],['برغن','Bergen',60.3913,5.3221,'Europe/Oslo'],['تروندهايم','Trondheim',63.4305,10.3951,'Europe/Oslo'],
  ['ستافانغر','Stavanger',58.97,5.7331,'Europe/Oslo'],['درامن','Drammen',59.7439,10.2045,'Europe/Oslo'],['كريستيانساند','Kristiansand',58.1599,8.0182,'Europe/Oslo'],
  ['فريدريكستاد','Fredrikstad',59.2181,10.9298,'Europe/Oslo'],['ترومسو','Tromsø',69.6492,18.9553,'Europe/Oslo'],['هلسنكي','Helsinki',60.1699,24.9384,'Europe/Helsinki'],
  ['تورونتو','Toronto',43.6532,-79.3832,'America/Toronto']
].map(([ar,en,lat,lng,tz]) => ({ar,en,lat,lng,tz,cc:TZ_CC[tz]}));
let GM = [], HM = [], HMS = [], WD = [], WDS = [];
function buildLang(){
  D = I18N[LANG];
  for (const p of PR) p.n = D.pn[p.id];
  for (const k in PN) PN[k] = D.pn[k];
  for (const k in TN) TN[k] = D.pn[k];
  for (const k in SUN) for (const x of SUN[k]) x.n = D.sun[x.id];
  for (const x of XT) x.n = D.sn[x.id];
  for (const k in SNAMES) SNAMES[k] = D.sn[k];
  for (const k in ST) { ST[k].n = D.st[k][0]; ST[k].d = D.st[k][1]; }
  for (const k in FS) FS[k].n = D.fs[k];
  for (const k in METHODS) METHODS[k].n = D.methods[k];
  GM = D.gm; HM = D.hm; HMS = D.hms; WD = D.wd; WDS = D.wds;
}
const DEF = {lang:'auto',loc:null,method:'MWL',asr:'std',hl:'NightMiddle',adj:{fajr:0,sunrise:0,dhuhr:0,asr:0,maghrib:0,isha:0},hijri:0,week:6,digits:'arab',clock:'auto',jumuah:true,tarawih:8,ttUse:true,autoMiss:true,
  sunan:{fajr_b:1,dhuhr_b:1,dhuhr_a:1,asr_b:0,maghrib_b:0,maghrib_a:1,isha_b:0,isha_a:1,duha:1,witr:1,qiyam:1},
  ntf:{on:false,off:0,p:{fajr:1,sunrise:0,dhuhr:1,asr:1,maghrib:1,isha:1},log:0,at:'22:00',suhoor:0,sm:45,sunf:0,iftar:0}};
const CK = '<path d="M5.5 12.5l4.2 4.2 8.8-9.4"/>';
const ICON = {jamaah:'<path d="M2.5 12.8l4 4 8.2-9"/><path d="M11.4 16.1l.7.7 8.4-9.2"/>',ontime:CK,late:'<circle cx="12" cy="12" r="7.5"/><path d="M12 8v4.3l2.8 1.7"/>',
  missed:'<path d="M7 7l10 10M17 7 7 17"/>',qada:'<path d="M9 7.5h5.5a4.5 4.5 0 0 1 0 9H8"/><path d="M11.5 4.5l-3 3 3 3"/>',excused:'<path d="M7 12h10"/>'};
const svgI = st => `<svg viewBox="0 0 24 24" class="si" aria-hidden="true">${ICON[st]||''}</svg>`;

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2,'0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const dateOf = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate()+n); return keyOf(d); };
const todayKey = () => keyOf(new Date());
const isKey = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);
const AR = '٠١٢٣٤٥٦٧٨٩';
const arabDigits = () => LANG === 'ar' && S.set.digits === 'arab';
const num = v => arabDigits() ? String(v).replace(/\d/g, c => AR[c]) : String(v);
const numG = n => { try { return new Intl.NumberFormat(arabDigits() ? 'ar-u-nu-arab' : 'en').format(n); } catch (e) { return num(n); } };
const use24 = () => S.set.clock === '24' || (S.set.clock === 'auto' && LANG === 'en' && DEVICE_H23);

const HF = (() => {
  for (const c of ['islamic-umalqura','islamic-civil','islamic']) {
    try { const f = new Intl.DateTimeFormat('en-u-ca-'+c+'-nu-latn', {day:'numeric',month:'numeric',year:'numeric'}); if (f.resolvedOptions().calendar === c) return f; } catch (e) {}
  }
  return null;
})();
const hcache = new Map();
function hijri(k){
  const ck = k + '|' + S.set.hijri;
  if (hcache.has(ck)) return hcache.get(ck);
  let r = null;
  if (HF) { try { const p = {}; for (const x of HF.formatToParts(dateOf(addDays(k, S.set.hijri)))) p[x.type] = x.value; r = {d:parseInt(p.day), m:parseInt(p.month), y:parseInt(p.year)}; if (!r.d || !r.m) r = null; } catch (e) { r = null; } }
  if (hcache.size > 5000) hcache.clear();
  hcache.set(ck, r);
  return r;
}
const hijriLabel = h => h ? t('ah', `${num(h.d)} ${HM[h.m-1]} ${num(h.y)}`) : '';
function shortDate(k){ const d = dateOf(k); return d.getFullYear() !== new Date().getFullYear() ? longDate(k) : t('shortDate', WD[d.getDay()], num(d.getDate()), GM[d.getMonth()]); }
function longDate(k){ const d = dateOf(k); return t('longDate', WD[d.getDay()], num(d.getDate()), GM[d.getMonth()], num(d.getFullYear())); }
const rakat = n => t('rakat', n);
const pname = (p, k) => p === 'dhuhr' && S.set.jumuah && dateOf(k).getDay() === 5 ? D.pn.jumuah : (PN[p] || TN[p]);

function dayInfo(k){
  const h = hijri(k), wd = dateOf(k).getDay(), tags = [];
  const ramadan = !!h && h.m === 9;
  let forbid = '';
  if (h) {
    if (h.m === 10 && h.d === 1) forbid = t('eidFitr');
    else if (h.m === 12 && h.d === 10) forbid = t('eidAdha');
    else if (h.m === 12 && h.d >= 11 && h.d <= 13) forbid = t('tashreeq');
    if (ramadan) tags.push(h.d >= 21 ? t('ram10') : t('ramFard'));
    if (!forbid && !ramadan) {
      if (h.m === 12 && h.d === 9) tags.push(t('arafah'));
      else if (h.m === 12 && h.d < 9) tags.push(t('dhul10'));
      if (h.m === 1 && h.d === 9) tags.push(t('tasua'));
      if (h.m === 1 && h.d === 10) tags.push(t('ashura'));
      if (h.d >= 13 && h.d <= 15) tags.push(t('white'));
      if (h.m === 10 && h.d >= 2) tags.push(t('shawwal6'));
    }
  }
  if (!forbid && !ramadan && (wd === 1 || wd === 4)) tags.push(t('wdSunnah', WD[wd]));
  const nh = hijri(addDays(k, 1));
  return {h, ramadan, forbid, tags, tarawih: !!nh && nh.m === 9, tnight: nh && nh.m === 9 ? nh.d : 0};
}
// A sunnah fasting day, named for a suhoor reminder ('' if not one).
function sunnahFast(k, i){
  if (i.forbid || i.ramadan) return '';
  const h = i.h, wd = dateOf(k).getDay();
  if (h && h.m === 12 && h.d === 9) return t('arafahS');
  if (h && h.m === 1 && h.d === 10) return t('ashura');
  if (h && h.m === 1 && h.d === 9) return t('tasua');
  if (h && h.d >= 13 && h.d <= 15) return t('whiteS');
  if (wd === 1 || wd === 4) return WD[wd];
  return '';
}

/* ---------- prayer times (astronomical) ---------- */
const RD = Math.PI / 180;
const dsin = d => Math.sin(d*RD), dcos = d => Math.cos(d*RD), dtan = d => Math.tan(d*RD);
const dasin = x => Math.asin(x)/RD, dacos = x => Math.acos(x)/RD, datan2 = (y, x) => Math.atan2(y, x)/RD, dacot = x => Math.atan(1/x)/RD;
const fix = (a, b) => a - b*Math.floor(a/b);
const fixH = a => fix(a, 24);
function julian(y, m, d){ if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y/100), B = 2 - A + Math.floor(A/4); return Math.floor(365.25*(y+4716)) + Math.floor(30.6001*(m+1)) + d + B - 1524.5; }
function tzOffset(tz, y, m, d){
  const local = -new Date(y, m-1, d, 12).getTimezoneOffset()/60;
  if (!tz) return local;
  try {
    const ts = Date.UTC(y, m-1, d, 12), p = {};
    for (const x of new Intl.DateTimeFormat('en-US', {timeZone:tz, hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'}).formatToParts(ts)) p[x.type] = x.value;
    return (Date.UTC(+p.year, +p.month-1, +p.day, (+p.hour) % 24, +p.minute) - ts) / 3600000;
  } catch (e) { return local; }
}
const curTz = () => (S.set.loc && S.set.loc.tz) || '';
function nowHours(tz){
  const d = new Date();
  if (tz) { try { const p = {}; for (const x of new Intl.DateTimeFormat('en-US', {timeZone:tz, hourCycle:'h23', hour:'numeric', minute:'numeric'}).formatToParts(d)) p[x.type] = x.value; return ((+p.hour) % 24) + (+p.minute)/60; } catch (e) {} }
  return d.getHours() + d.getMinutes()/60;
}
function calcTimes(k){
  const L = S.set.loc;
  if (!L) return null;
  const [y, m, d] = k.split('-').map(Number);
  const lat = L.lat, lng = L.lng, M = METHODS[S.set.method] || METHODS.MWL;
  const jd = julian(y, m, d) - lng/(15*24);
  const sun = t => {
    const D = jd + t - 2451545;
    const g = fix(357.529 + 0.98560028*D, 360), q = fix(280.459 + 0.98564736*D, 360);
    const Ls = fix(q + 1.915*dsin(g) + 0.020*dsin(2*g), 360), e = 23.439 - 0.00000036*D;
    const RA = datan2(dcos(e)*dsin(Ls), dcos(Ls)) / 15;
    return {decl: dasin(dsin(e)*dsin(Ls)), eqt: q/15 - fixH(RA)};
  };
  const mid = t => fixH(12 - sun(t).eqt);
  const angleT = (a, t, ccw) => { const s = sun(t), v = dacos((-dsin(a) - dsin(s.decl)*dsin(lat)) / (dcos(s.decl)*dcos(lat))) / 15; return mid(t) + (ccw ? -v : v); };
  const asrT = (f, t) => { const dec = sun(t).decl; return angleT(-dacot(f + dtan(Math.abs(lat - dec))), t); };
  const ishaAngle = typeof M.i === 'number';
  let T = {fajr:5, sunrise:6, dhuhr:12, asr:13, sunset:18, maghrib:18, isha:18};
  for (let it = 0; it < 2; it++) {
    const p = x => (isFinite(x) ? x : 12) / 24;
    T = {fajr:angleT(M.f, p(T.fajr), true), sunrise:angleT(0.833, p(T.sunrise), true), dhuhr:mid(p(T.dhuhr)),
      asr:asrT(S.set.asr === 'hanafi' ? 2 : 1, p(T.asr)), sunset:angleT(0.833, p(T.sunset)), maghrib:M.m ? angleT(M.m, p(T.maghrib)) : 18,
      isha:ishaAngle ? angleT(M.i, p(T.isha)) : 18};
  }
  const off = tzOffset(L.tz, y, m, d) - lng/15;
  for (const x in T) T[x] += off;
  if (!M.m || !isFinite(T.maghrib)) T.maghrib = T.sunset;
  if (!ishaAngle) T.isha = T.maghrib + (+M.i)/60;
  if (S.set.hl !== 'None' && isFinite(T.sunrise) && isFinite(T.sunset)) {
    const night = fixH(T.sunrise - T.sunset);
    const part = a => (S.set.hl === 'AngleBased' ? a/60 : S.set.hl === 'OneSeventh' ? 1/7 : 1/2) * night;
    const fp = part(M.f);
    if (!isFinite(T.fajr) || fixH(T.sunrise - T.fajr) > fp) T.fajr = T.sunrise - fp;
    if (ishaAngle) { const ip = part(M.i); if (!isFinite(T.isha) || fixH(T.isha - T.sunset) > ip) T.isha = T.sunset + ip; }
  }
  for (const x of NKEYS) T[x] += (S.set.adj[x] || 0)/60;
  return T;
}
// The mosque's timetable, where imported, wins over the calculation; a missing cell falls back to it.
function prayerTimes(k){
  const A = calcTimes(k), R = S.set.ttUse ? S.tt.days[k] : null;
  if (!R) return A;
  const T = Object.assign({}, A || {}, {tt:true});
  NKEYS.forEach((x, i) => { if (R[i] != null) T[x] = R[i] / 60; else if (!A) T[x] = NaN; });
  return T;
}
function fmtT(h){
  if (h == null || !isFinite(h)) return '—';
  h = fixH(h + 0.5/60);
  let H = Math.floor(h); const Mi = Math.floor((h - H)*60);
  if (use24()) return `${num(pad(H))}:${num(pad(Mi))}`;
  const sfx = H < 12 ? D.am : D.pm;
  H = H % 12 || 12;
  return `${num(H)}:${num(pad(Mi))} ${sfx}`;
}
const hhmm = v => v == null ? '' : `${pad(Math.floor(v / 60) % 24)}:${pad(v % 60)}`;
const cityOf = c => CITIES.find(x => x.en === c);
function locName(L){
  if (!L) return '';
  if (L.c) { const c = cityOf(L.c); if (c) return LANG === 'ar' ? c.ar : c.en; }
  const nm = LANG === 'ar' && L.ar ? L.ar : L.name;
  if (L.k === 'gps' || L.k === 'manual') return nm ? t('locNear', nm) : t(L.k === 'gps' ? 'locGps' : 'locManual');
  return nm || t('place');
}
// ["Vestland", "Norway"]: the region and the country, to tell places of one name apart. Places GeoNames files under
// Israel or Palestine are shown by their region alone.
function placeWhere(p){
  const a = [];
  if (p.r && p.r !== p.name) a.push(p.r);
  if (p.cc && p.cc !== 'IL' && p.cc !== 'PS') a.push(Places ? Places.countryName(p.cc, LANG) : p.cc);
  return a;
}
const listSep = () => LANG === 'ar' ? '، ' : ', ';
const placeName = T => T && T.tt && S.tt.name ? S.tt.name : locName(S.set.loc);

/* ---------- storage ---------- */
let storeOK = true;
function blank(){ return {v:1, days:{}, debt:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0,fast:0}, paid:{fajr:0,dhuhr:0,asr:0,maghrib:0,isha:0}, tt:{days:{}, name:''}, am:{from:Date.now(), done:''}, set:JSON.parse(JSON.stringify(DEF))}; }
function tidy(x){
  if (x.p && !Object.keys(x.p).length) delete x.p;
  if (x.qd) { for (const p in x.qd) if (x.p?.[p] !== 'qada') delete x.qd[p]; if (!Object.keys(x.qd).length) delete x.qd; }
  if (x.s && !Object.keys(x.s).length) delete x.s;
  if (!x.t) delete x.t;
  if (!x.f) delete x.f;
}
function clean(d){
  const o = blank();
  if (!d || typeof d !== 'object') return o;
  amFresh = true;
  if (d.days && typeof d.days === 'object') for (const [k, v] of Object.entries(d.days)) {
    if (!isKey(k) || !v || typeof v !== 'object') continue;
    const x = {};
    if (v.p && typeof v.p === 'object') { x.p = {}; for (const p of PR) if (ST[v.p[p.id]]) x.p[p.id] = v.p[p.id]; }
    if (v.qd && typeof v.qd === 'object') { x.qd = {}; for (const p of PR) if (isKey(v.qd[p.id])) x.qd[p.id] = v.qd[p.id]; }
    if (v.s && typeof v.s === 'object') { x.s = {}; for (const s of SKEYS) if (v.s[s]) x.s[s] = 1; }
    if (v.t) x.t = clamp(parseInt(v.t) || 0, 0, 40);
    if (FS[v.f]) x.f = v.f;
    tidy(x);
    if (Object.keys(x).length) o.days[k] = x;
  }
  for (const k in o.debt) o.debt[k] = Math.max(0, parseInt(d.debt?.[k]) || 0);
  for (const k in o.paid) o.paid[k] = clamp(parseInt(d.paid?.[k]) || 0, 0, o.debt[k]);
  if (d.tt && typeof d.tt === 'object') {
    if (d.tt.days && typeof d.tt.days === 'object') for (const [k, v] of Object.entries(d.tt.days)) {
      if (!isKey(k) || !Array.isArray(v) || v.length !== 6) continue;
      const r = v.map(x => x == null || x === '' || !isFinite(x) ? null : clamp(Math.round(+x), 0, 1440 + 360));
      if (r.some(x => x != null)) o.tt.days[k] = r;
    }
    if (typeof d.tt.name === 'string') o.tt.name = d.tt.name.slice(0, 60);
  }
  const s = d.set && typeof d.set === 'object' ? d.set : {}, t = o.set;
  if (['auto','ar','en'].includes(s.lang)) t.lang = s.lang;
  if (s.loc && isFinite(s.loc.lat) && isFinite(s.loc.lng) && Math.abs(s.loc.lat) <= 90 && Math.abs(s.loc.lng) <= 180) {
    const str = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 60) : '';
    const name = str(s.loc.name);
    t.loc = {name, lat:+s.loc.lat, lng:+s.loc.lng, tz:str(s.loc.tz)};
    if (str(s.loc.ar)) t.loc.ar = str(s.loc.ar);
    if (str(s.loc.r)) t.loc.r = str(s.loc.r);
    if (/^[A-Z]{2}$/.test(s.loc.cc)) t.loc.cc = s.loc.cc;
    if (['gps', 'manual', 'place'].includes(s.loc.k)) t.loc.k = s.loc.k;
    else {
      const c = cityOf(s.loc.c) || CITIES.find(x => x.ar === name || x.en === name);
      if (c) { t.loc.c = c.en; if (c.cc) t.loc.cc = c.cc; }
      else if (name === 'موقعي الحالي' || name === 'My current location') { t.loc.k = 'gps'; t.loc.name = ''; }
      else if (name === 'إحداثيات يدوية' || name === 'Manual coordinates') { t.loc.k = 'manual'; t.loc.name = ''; }
    }
  }
  if (METHODS[s.method]) t.method = s.method;
  if (['std','hanafi'].includes(s.asr)) t.asr = s.asr;
  if (['NightMiddle','OneSeventh','AngleBased','None'].includes(s.hl)) t.hl = s.hl;
  for (const k in t.adj) t.adj[k] = clamp(parseInt(s.adj?.[k]) || 0, -60, 60);
  t.hijri = clamp(parseInt(s.hijri) || 0, -2, 2);
  if ([6,0,1].includes(s.week)) t.week = s.week;
  if (['arab','latn'].includes(s.digits)) t.digits = s.digits;
  if (['auto','12','24'].includes(s.clock)) t.clock = s.clock;
  if (typeof s.jumuah === 'boolean') t.jumuah = s.jumuah;
  if (typeof s.ttUse === 'boolean') t.ttUse = s.ttUse;
  if (typeof s.autoMiss === 'boolean') t.autoMiss = s.autoMiss;
  if ([8,20].includes(s.tarawih)) t.tarawih = s.tarawih;
  if (s.sunan && typeof s.sunan === 'object') for (const k in t.sunan) if (k in s.sunan) t.sunan[k] = s.sunan[k] ? 1 : 0;
  const n = s.ntf && typeof s.ntf === 'object' ? s.ntf : {};
  t.ntf.on = n.on === true;
  if ([0,5,10,15,20,30].includes(n.off)) t.ntf.off = n.off;
  if (n.p && typeof n.p === 'object') for (const k in t.ntf.p) if (k in n.p) t.ntf.p[k] = n.p[k] ? 1 : 0;
  t.ntf.log = n.log ? 1 : 0;
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(n.at || '')) t.ntf.at = n.at;
  t.ntf.suhoor = n.suhoor ? 1 : 0;
  if ([15,20,30,45,60,90].includes(n.sm)) t.ntf.sm = n.sm;
  t.ntf.sunf = n.sunf ? 1 : 0;
  t.ntf.iftar = n.iftar ? 1 : 0;
  if (d.am && isFinite(d.am.from) && d.am.from > 0 && d.am.from <= Date.now() + 86400000) { o.am = {from:+d.am.from, done:isKey(d.am.done) ? d.am.done : ''}; amFresh = false; }
  o.ts = Math.max(0, +d.ts || 0);
  return o;
}
function load(){
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { storeOK = false; }
  let d = null;
  try { d = raw ? JSON.parse(raw) : null; } catch (e) {}
  return clean(d);
}
function save(){
  S.ts = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(S)); storeOK = true; } catch (e) { storeOK = false; }
  queueFile();
  $('#nostore').hidden = storeOK || NATIVE;
}

let amFresh = false;   // the start of auto-marking is new and not stored yet: store it, or every launch would move it on
let S = load();
let hist = [], view = 'today', cur = todayKey(), lastToday = cur, mon = {y:new Date().getFullYear(), m:new Date().getMonth()}, qlimit = 30;

function change(msg, fn){
  const snap = JSON.stringify(S);
  fn();
  if (JSON.stringify(S) === snap) { render(); return; }
  hist.push(snap);
  if (hist.length > 20) hist.shift();
  save(); render(); widgetSoon();
  if (msg) toast(msg, true);
  const N = S.set.ntf;
  if (N.on && (N.log || N.iftar || N.suhoor)) reschedule();
}
function undo(){
  const s = hist.pop();
  if (!s) return;
  const am = S.am;
  S = JSON.parse(s); S.am = am; hcache.clear(); save(); applyLang(); render(); reschedule();
  if (view === 'prefs') fillPrefs();
  toast(t('undone'), false);
}
const dayObj = k => S.days[k] || (S.days[k] = {});
function tidyDay(k){ const x = S.days[k]; if (!x) return; tidy(x); if (!Object.keys(x).length) delete S.days[k]; }
function setPrayer(k, p, st){
  const d = dayObj(k);
  d.p = d.p || {};
  if (st) d.p[p] = st; else delete d.p[p];
  if (st === 'qada') { d.qd = d.qd || {}; if (!d.qd[p]) d.qd[p] = todayKey(); }
  else if (d.qd) delete d.qd[p];
  tidyDay(k);
}

/* ---------- toast & sheet ---------- */
let tTimer = 0;
function toast(msg, canUndo){
  $('#tmsg').textContent = msg;
  $('#tundo').hidden = !canUndo;
  $('#toast').hidden = false;
  clearTimeout(tTimer);
  tTimer = setTimeout(() => { $('#toast').hidden = true; }, canUndo ? 6000 : 2600);
}
let sheetPick = null, sheetBack = null;
function sheet(o){
  sheetBack = document.activeElement;
  $('#shtitle').textContent = o.title;
  $('#shsub').textContent = o.sub || '';
  $('#shbody').innerHTML = o.html;
  sheetPick = o.pick;
  $('#scrim').hidden = false; $('#sheet').hidden = false;
  ($('#shbody [data-pick].on') || $('#shbody [data-pick]') || $('#shclose')).focus();
}
function closeSheet(){
  if ($('#sheet').hidden) return;
  $('#scrim').hidden = true; $('#sheet').hidden = true; sheetPick = null;
  if (sheetBack && document.contains(sheetBack)) { try { sheetBack.focus({preventScroll:true}); } catch (e) {} }
}
function ask(title, sub, ok, danger){
  return new Promise(res => sheet({title, sub,
    html:`<div class="acts"><button class="btn ${danger ? 'danger' : ''}" type="button" data-pick="1">${esc(ok)}</button><button class="btn ghost" type="button" data-pick="0">${esc(t('cancel'))}</button></div>`,
    pick:v => res(v === '1')}));
}

/* ---------- actions ---------- */
function openPrayer(p){
  const Dd = S.days[cur], st = Dd?.p?.[p], qd = Dd?.qd?.[p], nm = pname(p, cur);
  sheet({
    title:t('sheetTitle', nm, shortDate(cur)),
    sub: st === 'qada' && qd ? t('qadaOn', shortDate(qd)) : st ? t('loggedAs', ST[st].n) : t('notLoggedYet'),
    html:`<div class="opts">${Object.entries(ST).map(([id, s]) => `<button type="button" class="opt ${st === id ? 'on' : ''}" data-pick="${id}" style="--c:${s.c}" aria-pressed="${st === id}"><span class="dot">${svgI(id)}</span><b>${s.n}</b><small>${s.d}</small></button>`).join('')}</div>${st ? `<button type="button" class="btn ghost wide" data-pick="">${t('clearRec')}</button>` : ''}`,
    pick:v => change(t('prayerSet', nm, v ? ST[v].n : t('recCleared')), () => setPrayer(cur, p, v || null))
  });
}
function quick(p){
  const st = S.days[cur]?.p?.[p], nm = pname(p, cur);
  if (!st) change(t('prayerSet', nm, ST.ontime.n), () => setPrayer(cur, p, 'ontime'));
  else if (st === 'ontime') change(t('prayerSet', nm, t('recCleared')), () => setPrayer(cur, p, null));
  else openPrayer(p);
}
function toggleS(id){
  change('', () => { const d = dayObj(cur); d.s = d.s || {}; if (d.s[id]) delete d.s[id]; else d.s[id] = 1; tidyDay(cur); });
}
function setFast(f){
  const was = S.days[cur]?.f;
  change(f === was ? t('fastCleared') : t('fastSet', FS[f].n), () => { const d = dayObj(cur); if (f === was) delete d.f; else d.f = f; tidyDay(cur); });
}
function bulk(st){
  const ids = openIds(cur, st === 'missed');
  if (!ids.length) return;
  change(st === 'missed' ? t('bulkMissed') : t('bulkOnTime'), () => { for (const id of ids) setPrayer(cur, id, st); });
}
function payOne(p){
  const k = Object.keys(S.days).filter(x => S.days[x].p?.[p] === 'missed').sort()[0];
  if (k) change(t('paidOn', PN[p], shortDate(k)), () => setPrayer(k, p, 'qada'));
  else if (S.debt[p] > S.paid[p]) change(t('paidEst', PN[p]), () => { S.paid[p]++; });
}
function fastToday(){
  const k = todayKey(), i = dayInfo(k), f = S.days[k]?.f;
  if (i.forbid) return toast(t('noFastToday'), false);
  if (i.ramadan) return toast(t('ramToday'), false);
  if (f) return toast(t('fastAlready', FS[f].n), false);
  change(t('fastQadaSet'), () => { dayObj(k).f = 'qada'; });
}
function rangeMark(from, to, ps, ram, dry){
  let n = 0, nf = 0;
  const tk = todayKey();
  if (!isKey(from) || !isKey(to)) return {n, nf};
  if (to > tk) to = tk;
  if (from < '1900-01-01' || from > to) return {n, nf};
  for (let k = from, g = 0; k <= to && g < 50000; k = addDays(k, 1), g++) {
    const Dd = S.days[k];
    for (const p of ps) if (!Dd?.p?.[p]) { n++; if (!dry) setPrayer(k, p, 'missed'); }
    if (ram && !Dd?.f && dayInfo(k).ramadan) { nf++; if (!dry) dayObj(k).f = 'missed'; }
  }
  return {n, nf};
}

// When a day is over (the next day's Fajr has come in), every obligatory prayer of it still unlogged counts as missed.
// Only days since the option was turned on: on that first day, only prayers whose time began after it. S.am.done is the
// last day looked at, so a prayer cleared or changed afterwards is never marked again.
function dayEnd(k){
  const n = addDays(k, 1), T = prayerTimes(n), tz = curTz();
  return T && isFinite(T.fajr) ? atMinute(n, T.fajr, tz) : epochAt(n, 0, tz);
}
function autoMiss(){
  if (amFresh) { amFresh = false; save(); }
  if (!S.set.autoMiss || !S.am) return;
  const A = S.am, now = Date.now(), tk = todayKey(), fromK = keyOf(new Date(A.from)), tz = curTz(), marks = [];
  let k = A.done && A.done >= fromK ? addDays(A.done, 1) : fromK, last = '';
  for (let g = 0; g < 4000 && k < tk && dayEnd(k) <= now; g++, k = addDays(k, 1)) {
    const T = prayerTimes(k);
    for (const p of PR) {
      if (S.days[k]?.p?.[p.id]) continue;
      if (k === fromK && !(T && isFinite(T[p.id]) && atMinute(k, T[p.id], tz) >= A.from)) continue;
      marks.push([k, p.id]);
    }
    last = k;
  }
  if (!last) return;
  if (!marks.length) { A.done = last; save(); return; }
  change(t('autoMissed', marks.length), () => { for (const [x, p] of marks) setPrayer(x, p, 'missed'); S.am.done = last; });
}

/* ---------- tallies ---------- */
const kept = k => { const P = S.days[k]?.p; return !!P && PR.every(p => KEPT.has(P[p.id])); };
function streaks(){
  const tk = todayKey();
  let c = 0, k = kept(tk) ? tk : addDays(tk, -1);
  while (kept(k)) { c++; k = addDays(k, -1); }
  let best = 0, run = 0;
  const first = Object.keys(S.days).sort()[0];
  if (first) for (let x = first, g = 0; x <= tk && g < 50000; x = addDays(x, 1), g++) { if (kept(x)) { run++; if (run > best) best = run; } else run = 0; }
  return {c, best};
}
function tally(){
  const m = {}, q = {};
  for (const p of PR) { m[p.id] = 0; q[p.id] = 0; }
  let fm = 0, fq = 0;
  for (const Dd of Object.values(S.days)) {
    if (Dd.p) for (const p in Dd.p) { if (Dd.p[p] === 'missed') m[p]++; else if (Dd.p[p] === 'qada') q[p]++; }
    if (Dd.f === 'missed') fm++; else if (Dd.f === 'qada') fq++;
  }
  const rows = PR.map(p => { const u = Math.max(0, S.debt[p.id] - S.paid[p.id]); return {id:p.id, left:m[p.id] + u, und:u, made:q[p.id] + S.paid[p.id]}; });
  return {rows, total:rows.reduce((a, r) => a + r.left, 0), fast:{left:Math.max(0, fm + S.debt.fast - fq), made:fq, miss:fm}};
}

/* ---------- views ---------- */
const FR = {fajr:.05, sunrise:.15, dhuhr:.47, asr:.655, maghrib:.80, isha:.95};
const arcX = f => D.dir === 'rtl' ? 376 - f*352 : 24 + f*352;
function arcY(f){
  const sr = FR.sunrise, ss = FR.maghrib, base = 118;
  if (f >= sr && f <= ss) return base - 88*Math.sin(Math.PI*(f - sr)/(ss - sr));
  const dd = f < sr ? (sr - f)/sr : (f - ss)/(1 - ss);
  return base + 22*Math.sin(Math.PI/2*Math.min(1, dd));
}
function sunFrac(T, now){
  const v = [];
  let prev = -Infinity;
  for (const x of NKEYS) { let tt = T[x]; if (!isFinite(tt)) return null; tt = fixH(tt); while (tt < prev) tt += 24; v.push(tt); prev = tt; }
  let n = now;
  if (n < v[0]) n += 24;
  if (n > v[5]) return null;
  for (let i = 0; i < 5; i++) if (n <= v[i+1]) { const a = FR[NKEYS[i]], b = FR[NKEYS[i+1]]; return a + (b - a)*(n - v[i])/((v[i+1] - v[i]) || 1); }
  return null;
}
/* ---------- the living sky ---------- */
const Sky = window.SalatiSky || null;
// Today's times for the sky. With no place chosen yet, borrow a listed city in the phone's own time zone,
// or failing that a plain six-to-six day, so the sky still follows day and night.
function skyTimes(k){
  const ok = T => T && NKEYS.every(x => isFinite(T[x]));
  let T = prayerTimes(k);
  if (ok(T) || (S.set.loc && T && isFinite(T.dhuhr))) return T;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  const c = !S.set.loc && CITIES.find(x => x.tz === tz);
  if (c) { const keep = S.set.loc; S.set.loc = {lat:c.lat, lng:c.lng, tz:c.tz}; try { T = calcTimes(k); } finally { S.set.loc = keep; } if (ok(T)) return T; }
  return {fajr:4.9, sunrise:6.2, dhuhr:12.2, asr:15.4, maghrib:18.1, isha:19.4};
}
// How high the sun is, roughly: 1 at noon, 0 at sunrise and sunset, -.5 at Fajr and Isha, -1 deep in the night.
function sunHeight(T, now){
  const noon = isFinite(T.dhuhr) ? fixH(T.dhuhr) : 12;
  if (!isFinite(T.sunrise) || !isFinite(T.maghrib)) {   // polar night or midnight sun
    const L = S.set.loc, m = new Date().getMonth(), winter = (m >= 9 || m <= 2) === !(L && L.lat < 0), c = Math.cos(2*Math.PI*(now - noon)/24);
    return {e:winter ? -.45 + .3*c : .35 + .25*c, morning:fixH(now - noon) > 12};
  }
  const sr = fixH(T.sunrise), ss = fixH(T.maghrib), day = fixH(ss - sr) || 12;
  const tw1 = (isFinite(T.fajr) && fixH(sr - fixH(T.fajr))) || 1.3, tw2 = (isFinite(T.isha) && fixH(fixH(T.isha) - ss)) || 1.3;
  const a = fixH(now - sr);
  if (a <= day) return {e:Math.sin(Math.PI*a/day), morning:a < day/2};
  const after = fixH(now - ss), before = fixH(sr - now);
  const dip = (x, tw) => -.5*Math.min(x/tw, 1) - .5*clamp((x - tw)/2, 0, 1);
  return after <= before ? {e:dip(after, tw2), morning:false} : {e:dip(before, tw1), morning:true};
}
// The moon and, for turning its lit side, the sun on a simple dome over the arc (rising on the Fajr side).
function domeSpot(hours, period){
  const d = ((hours % period) + period*1.5) % period - period/2;
  const h = 2*Math.PI*d/period, c = Math.cos(h), dir = D.dir === 'rtl' ? -1 : 1;
  return {x:200 + dir*172*Math.sin(h), y:118 - 84*c, up:c > -.08};
}
const MOONS = [[.03, 'mNew'], [.22, 'mWaxC'], [.28, 'mFirstQ'], [.47, 'mWaxG'], [.53, 'mFull'], [.72, 'mWanG'], [.78, 'mLastQ'], [.97, 'mWanC'], [1.01, 'mNew']];
const moonName = ph => t(MOONS.find(m => ph < m[0])[1]);
const moonText = m => t('moonNow', moonName(m.ph), num(Math.round(m.lit*100)));
function moonIcon(ph){
  if (!Sky) return '';
  const flip = (ph > .5) !== !!(S.set.loc && S.set.loc.lat < 0);   // waxing lit on the right in the north
  return `<svg class="mph" viewBox="-11 -11 22 22" role="img" aria-label="${moonName(ph)}"><circle r="10"/><path d="${Sky.moonPath(10, ph)}"${flip ? ' transform="scale(-1 1)"' : ''}/></svg>`;
}
let skyNow = null;
function updateSky(){
  if (!Sky) return null;
  const T = skyTimes(todayKey()), now = nowHours(curTz()), sh = sunHeight(T, now), f = sunFrac(T, now);
  skyNow = {T, now, e:sh.e, moon:Sky.moon(Date.now())};
  Sky.set({e:sh.e, morning:sh.morning, sx:f == null ? null : arcX(f)});
  return skyNow;
}
const SUNC = [[0, [255, 213, 106]], [.45, [255, 190, 88]], [1, [255, 140, 72]]];
function sunColour(low){
  let i = 0; while (i < SUNC.length - 2 && low > SUNC[i + 1][0]) i++;
  const [a, ca] = SUNC[i], [b, cb] = SUNC[i + 1], f = clamp((low - a)/(b - a), 0, 1);
  return `rgb(${ca.map((v, j) => Math.round(v + (cb[j] - v)*f)).join(',')})`;
}
function skyMarks(sk){
  let out = '';
  const f = sunFrac(sk.T, sk.now);
  if (f != null) {
    const x = arcX(f), y = arcY(f), low = clamp((y - 50)/68, 0, 1), o = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    const rays = Array.from({length:8}, (_, i) => { const a = i*Math.PI/4, c = Math.cos(a), s = Math.sin(a); return `<line x1="${(x + 12.5*c).toFixed(1)}" y1="${(y + 12.5*s).toFixed(1)}" x2="${(x + 17*c).toFixed(1)}" y2="${(y + 17*s).toFixed(1)}"/>`; }).join('');
    out += `<g class="sun"><circle class="sglow" cx="${x}" cy="${y}" r="26" style="transform-origin:${o}"/>`
      + `<g clip-path="url(#up)">${low < .8 ? `<g class="rays" style="transform-origin:${o};opacity:${(1 - low/.8).toFixed(2)}">${rays}</g>` : ''}<circle class="sunc" cx="${x}" cy="${y}" r="8.5" style="fill:${sunColour(low)}"/></g></g>`;
  }
  const m = sk.moon, noon = isFinite(sk.T.dhuhr) ? sk.T.dhuhr : 12, ms = domeSpot(sk.now - (noon + m.ph*24), 24.84);
  if (ms.up && m.lit > .015) {
    // the lit side faces the sun: where it is on the arc, or below the horizon on the dome at night
    const sp = f != null ? {x:arcX(f), y:arcY(f)} : domeSpot(sk.now - noon, 24), ang = Math.atan2(sp.y - ms.y, sp.x - ms.x)*180/Math.PI;
    const night = clamp(-sk.e/.4 + .35, .45, 1), x = ms.x.toFixed(1), y = ms.y.toFixed(1);
    out += `<g class="moon" data-act="moon" role="button" tabindex="0" aria-label="${moonText(m)}">`
      + `<circle class="mglow" cx="${x}" cy="${y}" r="24" style="transform-origin:${x}px ${y}px;fill-opacity:${((.25 + .75*m.lit)*night*night).toFixed(2)}"/>`
      + `<circle cx="${x}" cy="${y}" r="20" fill="transparent"/>`
      + `<g clip-path="url(#up)" style="opacity:${night.toFixed(2)}"><g transform="translate(${x} ${y}) rotate(${ang.toFixed(1)})"><circle class="mdk" r="10"/><path class="mlit" d="${Sky.moonPath(10, m.ph)}"/></g></g></g>`;
  }
  return out;
}
function drawArc(T, P, isToday){
  let path = '';
  for (let i = 0; i <= 64; i++) { const f = i/64; path += (i ? 'L' : 'M') + arcX(f).toFixed(1) + ' ' + arcY(f).toFixed(1); }
  const sk = updateSky();
  let sunM = '';
  if (isToday && sk) sunM = skyMarks(sk);
  else if (isToday && T) {
    const f = sunFrac(T, nowHours(curTz()));
    if (f != null) { const x = arcX(f), y = arcY(f); sunM = `<circle class="sglow" cx="${x}" cy="${y}" r="17"/><circle class="sunc" cx="${x}" cy="${y}" r="8"/>`; }
  }
  const marks = PR.map(p => {
    const f = FR[p.id], x = arcX(f), y = arcY(f), st = P[p.id];
    return `<g class="mk" data-act="sheet" data-p="${p.id}" role="button" tabindex="0" aria-label="${pname(p.id, cur)}: ${st ? ST[st].n : t('notLogged')}">
      <circle cx="${x}" cy="${y}" r="16" style="fill:${st ? ST[st].c : 'var(--band)'};stroke:${st ? 'var(--bg)' : 'rgba(255,255,255,.8)'}"/>
      ${st ? `<g transform="translate(${x - 10} ${y - 10}) scale(.84)">${svgI(st).replace('class="si"', 'class="si" width="24" height="24"')}</g>` : ''}
      <text x="${x}" y="${y + 36}">${pname(p.id, cur)}</text></g>`;
  }).join('');
  $('#arc').innerHTML = `<defs><radialGradient id="sg"><stop offset="0" stop-color="#ffd76a" stop-opacity=".6"/><stop offset=".45" stop-color="#ffc25a" stop-opacity=".22"/><stop offset="1" stop-color="#ffc25a" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="mg"><stop offset="0" stop-color="#fff6dc" stop-opacity=".5"/><stop offset=".5" stop-color="#fff6dc" stop-opacity=".12"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/></radialGradient>`
    + `<clipPath id="up"><rect x="-40" y="-80" width="480" height="198"/></clipPath></defs>`
    + `<path class="hz" d="M8 118H392"/><path class="ap" d="${path}"/>${sunM}${marks}`;
}
// Today, by the clock: which prayers' times have come, the one whose time is running now and how long it has
// left (Fajr until sunrise, Dhuhr until Asr, Asr until Maghrib, Maghrib until Isha; Isha has no end shown),
// and the next one, with tomorrow's Fajr after Isha.
const ENDS = {fajr:'sunrise', dhuhr:'asr', asr:'maghrib', maghrib:'isha'};
function dayClock(k, T){
  const c = {due:new Set(), cur:'', left:NaN, next:'', inH:NaN, at:NaN, tmr:false};
  if (!T) return c;
  const tz = curTz(), now = nowHours(tz), ms = Date.now(), until = (kk, h) => (epochAt(kk, h, tz) - ms) / 36e5;
  for (const p of PR) if (isFinite(T[p.id]) && T[p.id] <= now) { c.due.add(p.id); c.cur = p.id; }
  if (c.cur && ENDS[c.cur]) {
    const e = T[ENDS[c.cur]];
    if (isFinite(e) && e > now) c.left = until(k, e); else c.cur = '';
  }
  const n = PR.find(p => isFinite(T[p.id]) && T[p.id] > now);
  if (n) { c.next = n.id; c.at = T[n.id]; c.inH = until(k, c.at); }
  else {
    const k2 = addDays(k, 1), T2 = prayerTimes(k2);
    if (T2 && isFinite(T2.fajr)) { c.next = 'fajr'; c.at = T2.fajr; c.inH = until(k2, c.at); c.tmr = true; }
  }
  return c;
}
// 1 h 32 min, rounded up to the minute
function dur(h){
  const m = Math.max(1, Math.ceil(h * 60 - 0.01)), H = Math.floor(m / 60), M = m % 60;
  return H ? (M ? t('durHM', num(H), num(M)) : t('durH', num(H))) : t('durM', num(M));
}
// The prayers "all on time" / "all missed" act on: every unlogged one on a past day; today, only those whose time has
// come, and for "missed" not the one whose time is still running.
function openIds(k, missed){
  const P = S.days[k]?.p || {}, ids = PR.map(p => p.id).filter(id => !P[id]);
  const T = k === todayKey() ? prayerTimes(k) : null;
  if (!T) return ids;
  const c = dayClock(k, T);
  return ids.filter(id => (c.due.has(id) || !isFinite(T[id])) && !(missed && id === c.cur));
}
function renderDay(){
  const k = cur, tk = todayKey(), isToday = k === tk, i = dayInfo(k), Dd = S.days[k] || {}, P = Dd.p || {}, T = prayerTimes(k), d = dateOf(k);
  $('#dwd').textContent = isToday ? t('todayTag', WD[d.getDay()]) : WD[d.getDay()];
  $('#dtitle').textContent = t('dayTitle', num(d.getDate()), GM[d.getMonth()], num(d.getFullYear()));
  $('#dhijri').innerHTML = (Sky ? moonIcon(Sky.moon(d.getTime() + 8*36e5).ph) : '') + `<span>${hijriLabel(i.h)}</span>`;
  $('#btoday').hidden = isToday;
  $('#dnext').disabled = k >= tk;
  const rec = PR.filter(p => P[p.id]).length;
  $('#dsum').textContent = t('recOf', num(rec), num(5));
  const c = isToday && T ? dayClock(k, T) : null, nextP = c && !c.tmr ? c.next : '';
  if (c && c.next) $('#dnextp').innerHTML = esc(t(c.tmr ? 'nextPT' : 'nextP', pname(c.next, c.tmr ? addDays(k, 1) : k), fmtT(c.at)))
    + (isFinite(c.inH) && c.inH > 0 ? ` <span class="cd">· ${esc(t('inDur', dur(c.inH)))}</span>` : '');
  else $('#dnextp').textContent = '';
  $('#locnote').hidden = !!T;
  $('#tsrc').hidden = !(T && T.tt);
  drawArc(T, P, isToday);

  let html = '';
  for (const p of PR) {
    const st = P[p.id], s = ST[st], nm = pname(p.id, k);
    const sun = SUN[p.id].filter(x => S.set.sunan[x.id]);
    const isNow = c && c.cur === p.id && !st, later = c && !st && isFinite(T[p.id]) && !c.due.has(p.id);
    const tag = isNow ? `<span class="nw">${isFinite(c.left) ? t('nowLeft', dur(c.left)) : t('nowTag')}</span>` : nextP === p.id ? `<span class="nx">${t('nextTag')}</span>` : '';
    html += `<li class="row${isNow ? ' now' : later ? ' later' : ''}">
      <button type="button" class="chk ${st ? 'on' : ''}" data-act="quick" data-p="${p.id}" style="--c:${s ? s.c : 'transparent'}" aria-label="${s ? t('tapEdit', nm, s.n) : t('tapOnTime', nm)}">${st ? svgI(st) : ''}</button>
      <button type="button" class="info" data-act="sheet" data-p="${p.id}"><b>${nm}</b>${T ? `<span class="tm">${fmtT(T[p.id])}</span>` : ''}${tag}${isNow ? '' : `<span class="st${later ? ' ys' : ''}" style="--sc:${s ? s.c : 'var(--mute)'}">${s ? s.n : later ? t('notYet') : t('notLogged')}</span>`}</button>
      ${sun.length ? `<div class="pills">${sun.map(x => `<button type="button" class="pill ${Dd.s?.[x.id] ? 'on' : ''}" data-act="sun" data-s="${x.id}" aria-pressed="${!!Dd.s?.[x.id]}">${x.n} <small>${num(x.r)}</small></button>`).join('')}</div>` : ''}
    </li>`;
    if (p.id === 'fajr' && T && isFinite(T.sunrise)) html += `<li class="sunrow">${t('sunriseRow', fmtT(T.sunrise))}</li>`;
  }
  $('#plist').innerHTML = html;
  const open = openIds(k), openM = openIds(k, true);
  $('#bulk').innerHTML = open.length ? `<span>${t(c ? 'remainingNow' : 'remaining', num(open.length))}</span><button type="button" class="btn ghost sm" data-act="bulk" data-st="ontime">${t('allOnTime')}</button>`
    + (openM.length ? `<button type="button" class="btn ghost sm" data-act="bulk" data-st="missed">${t('allMissed')}</button>` : '') : '';

  const xs = XT.filter(x => S.set.sunan[x.id]);
  let xh = xs.map(x => `<button type="button" class="pill ${Dd.s?.[x.id] ? 'on' : ''}" data-act="sun" data-s="${x.id}" aria-pressed="${!!Dd.s?.[x.id]}">${x.n}</button>`).join('');
  if (i.tarawih || Dd.t) {
    xh += `<button type="button" class="pill ${Dd.t ? 'on' : ''}" data-act="tar" aria-pressed="${!!Dd.t}">${t('tarawih')}${i.tnight ? ` <small>${t('tnight', num(i.tnight))}</small>` : ''}</button>`;
    if (Dd.t) xh += `<span class="step"><button type="button" data-act="tarn" data-n="-1" aria-label="${t('fewerRak')}">−</button><span>${rakat(Dd.t)}</span><button type="button" data-act="tarn" data-n="1" aria-label="${t('moreRak')}">+</button></span>`;
  }
  $('#xtra').innerHTML = xh;
  $('#xsec').hidden = !xh;

  $('#fhint').textContent = i.forbid || i.tags.join(' · ') || t('normalDay');
  $('#fhint').classList.toggle('warn', !!i.forbid);
  const opts = i.forbid ? [] : i.ramadan ? ['fast','missed'] : ['sunnah','qada','other'];
  if (Dd.f && !opts.includes(Dd.f)) opts.push(Dd.f);
  $('#fopts').innerHTML = opts.map(f => `<button type="button" data-act="fast" data-f="${f}" class="${Dd.f === f ? 'on' : ''}" style="--c:${FS[f].c}" aria-pressed="${Dd.f === f}">${FS[f].n}</button>`).join('');
  const fastDay = !i.forbid && ((i.ramadan && Dd.f !== 'missed') || FASTED.has(Dd.f));
  $('#fiftar').hidden = !(fastDay && T && isFinite(T.fajr) && isFinite(T.maghrib));
  if (!$('#fiftar').hidden) $('#fiftar').textContent = t('suhoorIftar', fmtT(T.fajr), fmtT(T.maghrib));
}
function renderMonth(){
  const {y, m} = mon, tk = todayKey(), n = new Date(y, m+1, 0).getDate(), now = new Date();
  $('#mtitle').textContent = t('monthTitle', GM[m], num(y));
  const h1 = hijri(keyOf(new Date(y, m, 1, 12))), h2 = hijri(keyOf(new Date(y, m, n, 12)));
  $('#mhijri').textContent = h1 && h2 ? t('ah', h1.m === h2.m ? `${HM[h1.m-1]} ${num(h1.y)}` : `${HM[h1.m-1]}${h1.y !== h2.y ? ' ' + num(h1.y) : ''} – ${HM[h2.m-1]} ${num(h2.y)}`) : '';
  $('#mnext').disabled = y > now.getFullYear() || (y === now.getFullYear() && m >= now.getMonth());
  const lead = (new Date(y, m, 1, 12).getDay() - S.set.week + 7) % 7;
  let html = Array.from({length:7}, (_, i) => `<span class="wd">${WDS[(S.set.week + i) % 7]}</span>`).join('') + '<span></span>'.repeat(lead);
  const c = {jamaah:0, ontime:0, late:0, qada:0, excused:0, missed:0, none:0};
  let sun = 0, fasts = 0, fmiss = 0, days = 0;
  for (let d = 1; d <= n; d++) {
    const k = keyOf(new Date(y, m, d, 12)), Dd = S.days[k] || {}, h = hijri(k), fut = k > tk;
    if (!fut) { days++; for (const p of PR) c[Dd.p?.[p.id] || 'none']++; sun += Object.keys(Dd.s || {}).length + (Dd.t ? 1 : 0); if (FASTED.has(Dd.f)) fasts++; if (Dd.f === 'missed') fmiss++; }
    const cls = ['cell', k === tk && 'today', !fut && kept(k) && 'full', FASTED.has(Dd.f) && 'fast', Dd.f === 'missed' && 'fmiss'].filter(Boolean).join(' ');
    const rec = PR.filter(p => Dd.p?.[p.id]).length;
    html += `<button type="button" class="${cls}" data-act="go" data-k="${k}" ${fut ? 'disabled' : ''} aria-label="${t('dayAria', longDate(k) + (h ? ' · ' + hijriLabel(h) : ''), num(rec), num(5))}"><b>${num(d)}</b>${h ? (h.d === 1 ? `<small class="hm" aria-hidden="true">${HMS[h.m-1]}</small>` : `<small aria-hidden="true">${num(h.d)}</small>`) : ''}<span class="dots">${PR.map(p => { const st = Dd.p?.[p.id]; return st ? `<i style="--c:${ST[st].c}"></i>` : '<i class="e"></i>'; }).join('')}</span></button>`;
  }
  $('#cal').innerHTML = html;
  $('#ckey').innerHTML = Object.values(ST).map(s => `<span><i style="--c:${s.c}"></i>${s.n}</span>`).join('') + `<span><i style="--c:var(--fastb);border-radius:2px"></i>${t('fastKey')}</span>`;
  const tot = days * 5, st = streaks(), prayed = c.jamaah + c.ontime + c.late, base = tot - c.excused;
  $('#mfigs').innerHTML = `<div><b>${num(st.c)}</b><small>${t('streakNow')}</small></div><div><b>${num(st.best)}</b><small>${t('streakBest')}</small></div><div><b>${base > 0 ? t('pct', num(Math.round(100*prayed/base))) : '—'}</b><small>${t('monthPerf')}</small></div>`;
  $('#mdays').textContent = days ? t('daysOf', num(days), num(n)) : '';
  const order = ['jamaah','ontime','late','qada','excused','missed','none'];
  $('#mbar').innerHTML = tot ? order.filter(x => c[x]).map(x => `<i style="width:${(100*c[x]/tot).toFixed(2)}%;background:${x === 'none' ? 'transparent' : ST[x].c}" title="${x === 'none' ? t('notLogged') : ST[x].n}"></i>`).join('') : '';
  $('#mstats').innerHTML = order.map(x => `<li><span class="d" style="--c:${x === 'none' ? 'var(--line)' : ST[x].c}"></span>${x === 'none' ? t('notLogged') : ST[x].n}<b>${num(c[x])}</b></li>`).join('')
    + `<li><span class="d" style="--c:var(--ok)"></span>${t('sunanStat')}<b>${num(sun)}</b></li><li><span class="d" style="--c:var(--fastb)"></span>${t('fastDays')}<b>${num(fasts)}</b></li>`
    + (fmiss ? `<li><span class="d" style="--c:var(--miss)"></span>${t('fastOwed')}<b>${num(fmiss)}</b></li>` : '');
}
function renderQada(){
  const tl = tally();
  $('#qtotal').textContent = num(tl.total);
  $('#qfast').textContent = num(tl.fast.left);
  const fTot = tl.fast.left + tl.fast.made;
  $('#qlist').innerHTML = tl.rows.map(r => {
    const tot = r.left + r.made, pct = tot ? Math.round(100*r.made/tot) : 0;
    return `<li class="qrow"><div class="qn"><b>${PN[r.id]}</b><small>${t('madeUp', num(r.made))}${r.und ? t('undated', num(r.und)) : ''}</small></div><b class="qc ${r.left ? 'due' : ''}">${num(r.left)}</b><button type="button" class="btn sm" data-act="pay" data-p="${r.id}" ${r.left ? '' : 'disabled'}>${t('payOne')}</button><div class="bar"><i style="width:${pct}%"></i></div></li>`;
  }).join('') + `<li class="qrow"><div class="qn"><b>${t('fasting')}</b><small>${t('madeUp', num(tl.fast.made))}${S.debt.fast ? t('estimated', num(S.debt.fast)) : ''}</small></div><b class="qc ${tl.fast.left ? 'due' : ''}">${num(tl.fast.left)}</b><button type="button" class="btn sm" data-act="fastq" ${tl.fast.left ? '' : 'disabled'}>${t('fastToday')}</button><div class="bar"><i style="width:${fTot ? Math.round(100*tl.fast.made/fTot) : 0}%"></i></div></li>`;
  const md = Object.keys(S.days).filter(k => { const Dd = S.days[k]; return Dd.f === 'missed' || (Dd.p && Object.values(Dd.p).includes('missed')); }).sort();
  $('#qdays').innerHTML = md.length ? md.slice(0, qlimit).map(k => {
    const Dd = S.days[k], tags = PR.filter(p => Dd.p?.[p.id] === 'missed').map(p => pname(p.id, k));
    if (Dd.f === 'missed') tags.push(t('fasting'));
    return `<li><button type="button" class="drow" data-act="go" data-k="${k}"><span><b>${shortDate(k)}</b><small>${hijriLabel(hijri(k))}</small></span><span class="tags">${tags.map(x => `<i>${x}</i>`).join('')}</span></button></li>`;
  }).join('') + (md.length > qlimit ? `<li><button type="button" class="btn ghost wide" data-act="more">${t('showMore', num(md.length - qlimit))}</button></li>` : '')
    : `<li class="empty">${t('noMissedDays')}</li>`;
  const und = Math.max(...PR.map(p => S.debt[p.id] - S.paid[p.id]));
  $('#dnow').textContent = und > 0 || S.debt.fast ? t('debtNow', Math.max(0, und), S.debt.fast) : '';
  $('#dreset').hidden = !(und > 0 || S.debt.fast || PR.some(p => S.paid[p.id]));
  rangePreview();
}
function rangeVals(){ return {from:$('#rfrom').value, to:$('#rto').value, ps:PR.filter(p => $('#rp-' + p.id).checked).map(p => p.id), ram:$('#rram').checked}; }
function rangePreview(){
  const v = rangeVals();
  if (!v.from || !v.to) { $('#rprev').textContent = t('rangePick'); $('#rgo').disabled = true; return; }
  if (v.from > v.to) { $('#rprev').textContent = t('rangeOrder'); $('#rgo').disabled = true; return; }
  const r = rangeMark(v.from, v.to, v.ps, v.ram, true);
  $('#rprev').textContent = t('rangePrev', r.n, r.nf, v.ram);
  $('#rgo').disabled = !(r.n || r.nf);
}
function renderPrefsInfo(){
  const L = S.set.loc, tk = todayKey();
  if (L) {
    const kind = L.k === 'gps' || L.k === 'manual' ? (L.name ? t(L.k === 'gps' ? 'locGps' : 'locManual') + ' · ' : '') : '', where = placeWhere(L).join(listSep());
    $('#locnow').textContent = `${kind}${locName(L)}${where ? ' · ' + where : ''} · ${num(L.lat.toFixed(3))}${LANG === 'ar' ? '، ' : ', '}${num(L.lng.toFixed(3))}`;
  } else $('#locnow').textContent = t('noLoc');
  const T = prayerTimes(tk);
  $('#tprev').innerHTML = T ? NKEYS.map(x => `<span><small>${TN[x]}</small><b>${fmtT(T[x])}</b></span>`).join('') : '';
  $('#tprev').hidden = !T;
  $('#hprev').textContent = t('todayHijri', hijriLabel(hijri(tk)));
  const M = METHODS[S.set.method] || METHODS.MWL, deg = v => num(String(v));
  $('#mhint').textContent = t('mhNote') + ': ' + [t('mhF', deg(M.f)), M.m ? t('mhM', deg(M.m)) : '', typeof M.i === 'number' ? t('mhI', deg(M.i)) : t('mhIm', num(+M.i))].filter(Boolean).join(' · ');
}
function fillPrefs(){
  const s = S.set;
  $('#lang').value = s.lang;
  $('#pq').value = ''; showPlaces(null);
  $('#lldet').open = !!(s.loc && s.loc.k === 'manual');
  $('#lat').value = s.loc ? s.loc.lat : '';
  $('#lng').value = s.loc ? s.loc.lng : '';
  $('#method').innerHTML = Object.entries(METHODS).map(([id, m]) => `<option value="${id}">${m.n}</option>`).join('');
  $('#method').value = s.method; $('#asr').value = s.asr; $('#hl').value = s.hl;
  $('#adjs').innerHTML = NKEYS.map(x => `<label class="f"><span>${TN[x]}</span><input id="adj-${x}" type="number" inputmode="numeric" min="-60" max="60" step="1" value="${s.adj[x]}"></label>`).join('');
  $('#hijri').value = String(s.hijri); $('#week').value = String(s.week); $('#digits').value = s.digits; $('#clock').value = s.clock;
  $('#jumuah').checked = s.jumuah; $('#tdef').value = String(s.tarawih); $('#automiss').checked = s.autoMiss;
  $('#sns').innerHTML = SKEYS.map(k => `<label><input id="sn-${k}" type="checkbox" ${s.sunan[k] ? 'checked' : ''}>${SNAMES[k]}</label>`).join('');
  fillTT();
  fillNtf();
  renderPrefsInfo();
}
function render(){
  const tk = todayKey();
  if (tk !== lastToday) { if (cur === lastToday) cur = tk; lastToday = tk; }
  if (view === 'today') renderDay();
  else if (view === 'month') renderMonth();
  else if (view === 'qada') renderQada();
  else if (view === 'qibla') renderQibla();
  else if (view === 'stats') renderStats();
  else renderPrefsInfo();
}
const VIEWS = ['today','month','stats','qada','prefs','qibla'];
let pendingSec = '', pendingFocus = '';
function jumpTo(sec, focus){
  pendingSec = sec; pendingFocus = focus || '';
  closeMenu(false);
  if (view === 'prefs') route(); else go('prefs');
}
function route(){
  const h = location.hash.slice(1);
  view = VIEWS.includes(h) ? h : 'today';
  for (const s of $$('.view')) s.hidden = s.id !== 'v-' + view;
  if (Sky) Sky.run(view === 'today');
  for (const a of $$('#nav a')) a.setAttribute('aria-current', a.dataset.v === view ? 'page' : 'false');
  if (view === 'month') { const d = dateOf(cur); mon = {y:d.getFullYear(), m:d.getMonth()}; }
  if (view === 'prefs') fillPrefs();
  if (view !== 'qibla') stopCompass();
  closeSheet(); closeMenu(false);
  render();
  const sec = view === 'prefs' && pendingSec ? document.getElementById(pendingSec) : null, fo = sec && pendingFocus ? document.getElementById(pendingFocus) : null;
  pendingSec = ''; pendingFocus = '';
  if (sec) requestAnimationFrame(() => { sec.scrollIntoView({block:'start'}); if (fo) fo.focus({preventScroll:true}); });
  else window.scrollTo(0, 0);
}
function go(v){ if (location.hash !== '#' + v) location.hash = v; else route(); }
function moveDay(n){ const k = addDays(cur, n); if (k > todayKey()) return; cur = k; render(); }
function setLoc(loc){
  const was = S.set.loc, m = loc.cc && (!was || was.cc !== loc.cc) ? methodFor(loc.cc) : '';
  S.set.loc = loc;
  if (m) S.set.method = m;
  save(); fillPrefs(); reschedule();
  toast(m ? t('locSetM', locName(loc), METHODS[m].n) : t('locSet', locName(loc)), false);
}

/* ---------- finding a place ---------- */
// The world list (about 70,000 places, data/places.txt) is read on the first search and kept. Where it can't be read
// (the Claude preview ships without it), the built-in cities are searched, and Claude can look up any other place.
let pHits = [], pTimer = 0, pFailed = !Places, pCtl = null;
const asLoc = p => {
  const o = {k:'place', name:p.name, lat:p.lat, lng:p.lng, tz:p.tz};
  if (p.ar) o.ar = p.ar;
  if (p.cc) o.cc = p.cc;
  if (p.region || p.r) o.r = p.region || p.r;
  return o;
};
function cityHits(q){
  const N = Places ? Places._norm : {latin:x => x.toLowerCase().trim(), arabic:x => x.trim()};
  const ar = /[؀-ۿ]/.test(q), k = ar ? N.arabic(q) : N.latin(q);
  if (!k) return [];
  return CITIES.filter(c => (' ' + (ar ? N.arabic(c.ar) : N.latin(c.en))).includes(' ' + k)).slice(0, 8)
    .map(c => ({k:'place', name:c.en, ar:c.ar, cc:c.cc, lat:c.lat, lng:c.lng, tz:c.tz}));
}
function showPlaces(list, note = '', ask = false){
  pHits = list || [];
  let html = pHits.map((p, i) => {
    // in Arabic the name GeoNames gives in Latin letters goes under it, to check against
    const nm = LANG === 'ar' && p.ar ? p.ar : p.name, alt = LANG === 'ar' && p.ar && p.ar !== p.name ? p.name : '';
    const sub = [alt ? `<bdi>${esc(alt)}</bdi>` : '', placeWhere(p).map(x => `<bdi>${esc(x)}</bdi>`).join(listSep())].filter(Boolean).join(' · ');
    return `<li><button type="button" data-pi="${i}"><b>${esc(nm)}</b>${sub ? `<small>${sub}</small>` : ''}</button></li>`;
  }).join('');
  if (ask) html += `<li><button type="button" class="pask" data-ask="1">${esc(t('placesAsk'))}</button></li>`;
  $('#pres').innerHTML = html;
  $('#pres').hidden = !html;
  $('#pnote').textContent = note;
}
function findPlaces(raw){
  const q = String(raw || '').trim();
  if (pCtl) { pCtl.abort(); pCtl = null; }
  if (!q) return showPlaces(null);
  if (Places && Places.loaded()) { const r = Places.search(q, 8).map(asLoc); return showPlaces(r, r.length ? '' : t('placesNone')); }
  if (pFailed) {
    const r = cityHits(q.split(/[,،]/)[0]), ask = !!smp && q.length >= 2;
    return showPlaces(r, ask ? t('placesShortAsk') : r.length ? t('placesShort') : t('placesNone'), ask);
  }
  $('#pnote').textContent = t('placesLoading');
  Places.load().catch(() => { pFailed = true; }).then(() => { if ($('#pq').value.trim() === q) findPlaces(q); });
}
// the search key or button: search now and step into the results; in the preview, with no built-in match, ask Claude
function placeGo(){
  clearTimeout(pTimer);
  const q = $('#pq').value.trim();
  if (!q) return;
  findPlaces(q);
  if (pFailed && smp && !pHits.length) return askPlaces(q);
  const b = $('#pres button');
  if (b) b.focus();
}
const okTz = z => { try { new Intl.DateTimeFormat('en-US', {timeZone:z}).format(0); return true; } catch (e) { return false; } };
const placePrompt = q => `A prayer-times app needs the position of the place a user typed: ${JSON.stringify(q.slice(0, 80))}
Reply with only a JSON array of up to 5 real cities, towns or villages that match it, the most likely first, each as
{"name": English name, "ar": Arabic name or "", "cc": ISO 3166-1 alpha-2 country code, "region": state, province or county, "lat": number, "lng": number, "tz": IANA time zone}
for example [{"name":"Bergen","ar":"برغن","cc":"NO","region":"Vestland","lat":60.3913,"lng":5.3242,"tz":"Europe/Oslo"}].
lat and lng are the centre of the place in decimal degrees, to 4 decimals. If nothing matches, reply [].`;
// Claude's answer is data: every field is checked, and only text is shown
function fromClaude(a){
  if (!Array.isArray(a)) return [];
  const str = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60) : '';
  const deg = v => typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? +v : NaN;
  return a.slice(0, 5).map(x => x && typeof x === 'object' ? {k:'place', name:str(x.name), ar:/[؀-ۿ]/.test(str(x.ar)) ? str(x.ar) : '',
      cc:/^[A-Z]{2}$/.test(x.cc) ? x.cc : '', r:str(x.region), lat:Math.round(deg(x.lat)*1e4)/1e4, lng:Math.round(deg(x.lng)*1e4)/1e4, tz:str(x.tz)} : null)
    .filter(p => p && p.name && isFinite(p.lat) && isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180
      && /^[A-Za-z]+(\/[A-Za-z0-9_+-]+){1,2}$/.test(p.tz) && okTz(p.tz))
    .map(p => { if (!p.ar) delete p.ar; if (!p.cc) delete p.cc; if (!p.r) delete p.r; return p; });
}
const CLAUDE_GONE = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);
async function askPlaces(q){
  if (!smp || !q) return;
  if (pCtl) pCtl.abort();
  const ctl = pCtl = new AbortController();
  showPlaces([], t('placesAsking'));
  try {
    const r = fromClaude(await smp.json(placePrompt(q), {modelTier:'quick', signal:ctl.signal}));
    if (ctl === pCtl) showPlaces(r, r.length ? t('placesByClaude') : t('placesNone'));
  } catch (e) {
    if (ctl !== pCtl || (e && e.code) === 'cancelled') return;
    const c = e && e.code;
    if (CLAUDE_GONE.has(c)) claudeGone();
    showPlaces(cityHits(q.split(/[,،]/)[0]), c === 'rate_limited' ? t('claudeBusy') : CLAUDE_GONE.has(c) ? t('claudeOff') : t('claudeFail'), !!smp);
  } finally { if (ctl === pCtl) pCtl = null; }
}
$('#pq').addEventListener('focus', () => { if (Places && !pFailed) Places.load().catch(() => { pFailed = true; }); }, {once:true});
$('#pq').addEventListener('input', e => { clearTimeout(pTimer); pTimer = setTimeout(() => findPlaces(e.target.value), Places && Places.loaded() ? 80 : 250); });
$('#pq').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); placeGo(); }
  else if (e.key === 'ArrowDown') { const b = $('#pres button'); if (b) { e.preventDefault(); b.focus(); } }
  else if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.target.value = ''; findPlaces(''); }
});
$('#pgo').addEventListener('click', placeGo);
$('#pres').addEventListener('keydown', e => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const bs = [...$$('#pres button')], i = bs.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  const j = i + (e.key === 'ArrowDown' ? 1 : -1);
  (j < 0 ? $('#pq') : bs[Math.min(j, bs.length - 1)]).focus();
});
$('#pres').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ask) return askPlaces($('#pq').value.trim());
  const p = pHits[+b.dataset.pi];
  if (p) setLoc(asLoc(p));
});
// A GPS fix or typed coordinates: the nearest listed place names it ("near Oslo") and gives the country, for the method.
// Typed coordinates take that place's time zone too; a GPS fix keeps the phone's, which is where the phone is.
async function setPoint(k, lat, lng){
  lat = Math.round(lat * 1e4) / 1e4; lng = Math.round(lng * 1e4) / 1e4;
  let p = null;
  if (Places && !pFailed) { try { await Places.load(); p = Places.nearest(lat, lng); } catch (e) { pFailed = true; } }
  const near = p && p.km <= 300 ? p : null, named = near && near.km <= 60;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  const loc = {name:named ? near.name : '', k, lat, lng, tz:(k === 'manual' || !tz) && near ? near.tz : tz};
  if (named && near.ar) loc.ar = near.ar;
  if (named && near.region) loc.r = near.region;
  if (near) loc.cc = near.cc;
  setLoc(loc);
}

/* ---------- language switch: static text and generated options ---------- */
function applyLang(){
  LANG = S.set.lang === 'auto' ? deviceLang() : S.set.lang;
  buildLang();
  const de = document.documentElement;
  de.lang = LANG; de.dir = D.dir;
  document.title = D.docTitle;
  for (const el of $$('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of $$('[data-th]')) el.innerHTML = t(el.dataset.th);
  for (const el of $$('[data-ta]')) for (const pair of el.dataset.ta.split(';')) { const [a, k] = pair.split(':'); el.setAttribute(a, t(k)); }
  $('#digitsw').hidden = LANG !== 'ar';
  addMenuButtons();
  $('#week').innerHTML = [6, 0, 1].map(v => `<option value="${v}">${WD[v]}</option>`).join('');
  $('#tdef').innerHTML = [8, 20].map(v => `<option value="${v}">${rakat(v)}</option>`).join('');
  $('#ntf-off').innerHTML = [0, 5, 10, 15, 20, 30].map(v => `<option value="${v}">${v ? t('ntfBefore', t('mins', v)) : t('ntfAt0')}</option>`).join('');
  $('#ntf-sm').innerHTML = [15, 20, 30, 45, 60, 90].map(v => `<option value="${v}">${t('fajrBefore', t('mins', v))}</option>`).join('');
  const was = {}; for (const p of PR) { const el = $('#rp-' + p.id); was[p.id] = el ? el.checked : true; }
  $('#rps').innerHTML = PR.map(p => `<label><input id="rp-${p.id}" type="checkbox" ${was[p.id] ? 'checked' : ''}>${p.n}</label>`).join('');
}

/* ---------- summary page ---------- */
let statP = 'month';
const dayMon = k => { const d = dateOf(k); return t('dayMon', num(d.getDate()), GM[d.getMonth()]); };
function statRange(){
  const tk = todayKey(), d = dateOf(tk);
  if (statP === 'week') return [addDays(tk, -((d.getDay() - S.set.week + 7) % 7)), tk];
  if (statP === 'month') return [keyOf(new Date(d.getFullYear(), d.getMonth(), 1, 12)), tk];
  if (statP === 'year') return [keyOf(new Date(d.getFullYear(), 0, 1, 12)), tk];
  const first = Object.keys(S.days).sort()[0];
  return [first && first < tk ? first : tk, tk];
}
function meter(name, val, max, aria){
  const pct = max > 0 ? Math.min(100, 100 * val / max) : 0;
  return `<li class="mt"><span>${name}</span><b class="mv">${num(val)}</b><span class="mb" role="img" aria-label="${esc(aria)}"><i style="width:${pct.toFixed(1)}%"></i></span></li>`;
}
function renderStats(){
  for (const b of $$('#speriod button')) b.setAttribute('aria-pressed', String(b.dataset.per === statP));
  const [from, to] = statRange();
  let days = 0, any = false, tarN = 0, tarR = 0;
  const c = {jamaah:0, ontime:0, late:0, qada:0, excused:0, missed:0, none:0}, per = {}, sn = {}, f = {fast:0, sunnah:0, qada:0, other:0, missed:0};
  for (const p of PR) per[p.id] = 0;
  for (const k of SKEYS) sn[k] = 0;
  for (let k = from, g = 0; k <= to && g < 50000; k = addDays(k, 1), g++) {
    days++;
    const Dd = S.days[k];
    if (Dd) any = true;
    for (const p of PR) { const st = Dd?.p?.[p.id] || 'none'; c[st]++; if (st === 'jamaah' || st === 'ontime' || st === 'late') per[p.id]++; }
    if (Dd?.s) for (const k2 in Dd.s) if (k2 in sn) sn[k2]++;
    if (Dd?.t) { tarN++; tarR += Dd.t; }
    if (Dd?.f && Dd.f in f) f[Dd.f]++;
  }
  const y1 = from.slice(0, 4), y2 = to.slice(0, 4);
  $('#srange').textContent = (from === to ? `${dayMon(to)} ${num(y2)}` : t('rangeLbl', dayMon(from) + (y1 !== y2 ? ' ' + num(y1) : ''), `${dayMon(to)} ${num(y2)}`)) + ' · ' + t('ttDays', days);
  $('#sempty').hidden = any;
  const prayed = c.jamaah + c.ontime + c.late;
  const other = SKEYS.reduce((a, k) => a + sn[k], 0) + tarN;
  const fasted = f.fast + f.sunnah + f.qada + f.other;
  $('#skpi').innerHTML = `<div class="kpi"><small>${t('kFard')}</small><b>${numG(prayed)}</b><span>${t('ofN', numG(days * 5))}</span></div>`
    + `<div class="kpi"><small>${t('kOther')}</small><b>${numG(other)}</b><span>${t('sOtherSub')}</span></div>`
    + `<div class="kpi"><small>${t('kFast')}</small><b>${numG(fasted)}</b><span>${f.missed ? t('sOwed', numG(f.missed)) : '&nbsp;'}</span></div>`;
  // obligatory prayers: how every prayer in the period was logged
  const order = ['jamaah','ontime','late','qada','excused','missed','none'], tot = days * 5;
  $('#sbar').innerHTML = tot ? order.filter(x => c[x]).map(x => `<i style="width:${(100*c[x]/tot).toFixed(2)}%;background:${x === 'none' ? 'transparent' : ST[x].c}" title="${x === 'none' ? t('notLogged') : ST[x].n}: ${num(c[x])}"></i>`).join('') : '';
  $('#sfard').innerHTML = order.map(x => `<li><span class="d" style="--c:${x === 'none' ? 'var(--line)' : ST[x].c}"></span>${x === 'none' ? t('notLogged') : ST[x].n}<b>${numG(c[x])}</b></li>`).join('');
  $('#sbyph').textContent = t('sByPrayer', t('ttDays', days));
  $('#sbyp').innerHTML = PR.map(p => meter(p.n, per[p.id], days, `${p.n}: ${num(per[p.id])} / ${num(days)}`)).join('');
  // sunnah and other prayers: the ones shown on the Today page, plus any logged in the period
  const rows = SKEYS.filter(k => S.set.sunan[k] || sn[k]).map(k => meter(SNAMES[k], sn[k], days, `${SNAMES[k]}: ${num(sn[k])} / ${num(days)}`));
  if (tarN || dayInfo(to).ramadan || dayInfo(from).ramadan) rows.push(meter(t('tarawih'), tarN, days, `${t('tarawih')}: ${num(tarN)} / ${num(days)}`));
  $('#sother').innerHTML = rows.join('');
  let rak = 0;
  for (const p in SUN) for (const x of SUN[p]) rak += sn[x.id] * x.r;
  $('#srak').textContent = t('sRawatib', numG(rak)) + (tarR ? ' · ' + t('sTarRak', numG(tarR)) : '');
  // fasting
  const fr = [['fast','fRam'], ['sunnah','fSun'], ['qada','fQada'], ['other','fOther'], ['missed','fMiss']];
  $('#sfast').innerHTML = fr.map(([k, key]) => `<li><span class="d" style="--c:${k === 'fast' ? 'var(--fastb)' : FS[k].c}"></span>${t(key)}<b>${numG(f[k])}</b></li>`).join('');
}
$('#speriod').addEventListener('click', e => { const b = e.target.closest('[data-per]'); if (b) { statP = b.dataset.per; renderStats(); } });

/* ---------- side menu (the ☰ button in every header) ---------- */
let menuBack = null;
function openMenu(btn){
  menuBack = btn || document.activeElement;
  for (const b of $$('#menu [data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
  $('#mntf').hidden = !NATIVE;
  $('#scrim').hidden = false; $('#menu').hidden = false;
  for (const b of $$('.mbtn')) b.setAttribute('aria-expanded', 'true');
  ($('#menu [data-lang][aria-pressed=true]') || $('#menuclose')).focus();
}
function closeMenu(refocus){
  if ($('#menu').hidden) return;
  $('#menu').hidden = true;
  if ($('#sheet').hidden) $('#scrim').hidden = true;
  for (const b of $$('.mbtn')) b.setAttribute('aria-expanded', 'false');
  if (refocus !== false && menuBack && document.contains(menuBack)) { try { menuBack.focus({preventScroll:true}); } catch (e) {} }
}
function addMenuButtons(){
  for (const br of $$('.band .brand')) {
    if (br.querySelector('.mbtn')) continue;
    br.insertAdjacentHTML('afterbegin', '<button type="button" class="mbtn" data-act="menu" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>');
  }
  for (const b of $$('.mbtn')) b.setAttribute('aria-label', t('menu'));
}
$('#menuclose').addEventListener('click', () => closeMenu());
$('#locnote').addEventListener('click', e => {
  const a = e.target.closest('a[data-sec]');
  if (a) { e.preventDefault(); jumpTo(a.dataset.sec, a.dataset.focus); }
});
$('#menu').addEventListener('click', e => {
  const lb = e.target.closest('[data-lang]');
  if (lb) {
    if (S.set.lang !== lb.dataset.lang) { S.set.lang = lb.dataset.lang; save(); applyLang(); if (view === 'prefs') fillPrefs(); render(); reschedule(); notifSetup(); }
    for (const b of $$('#menu [data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
    return;
  }
  const a = e.target.closest('a');
  if (!a) return;
  if (a.dataset.sec !== undefined) { e.preventDefault(); jumpTo(a.dataset.sec, a.dataset.focus); }
  else if (a.getAttribute('href').startsWith('#')) closeMenu(false);
});

/* ---------- backup ---------- */
const backup = () => JSON.stringify(Object.assign({app:'salati', saved:todayKey()}, S));
async function restore(text){
  let d;
  try { d = JSON.parse(text); } catch (e) { return toast(t('badBackup'), false); }
  if (!d || typeof d !== 'object' || typeof d.days !== 'object') return toast(t('notSalati'), false);
  const o = clean(d), n = Object.keys(o.days).length;
  o.am = {from:Date.now(), done:''};
  if (!await ask(t('restoreAsk'), t('restoreSub', n), t('restoreOk'))) return;
  change(t('restored'), () => { S = o; hcache.clear(); });
  applyLang(); fillPrefs(); reschedule();
}

/* ---------- mosque timetable ---------- */
let ttA = null, ttRows = [], ttBusy = false;
const TT = window.SalatiTT;
function fillTT(){
  const months = {};
  for (const k of Object.keys(S.tt.days)) { const m = k.slice(0, 7); months[m] = (months[m] || 0) + 1; }
  const list = Object.keys(months).sort();
  $('#ttmonths').innerHTML = list.length
    ? `<p class="muted">${t('ttMonths')}${S.tt.name ? ' ' + esc(S.tt.name) : ''}</p>` + list.map(m => `<div class="ttm"><span>${t('monthTitle', GM[+m.slice(5) - 1], num(m.slice(0, 4)))} · ${t('ttDays', months[m])}</span><button type="button" class="btn ghost sm" data-act="ttdel" data-m="${m}">${t('ttDelete')}</button></div>`).join('')
    : `<p class="muted">${t('ttNone')}</p>`;
  $('#tt-use').checked = S.set.ttUse;
  $('#ttusew').hidden = !list.length;
}
const minsOf = T => T ? NKEYS.map(x => isFinite(T[x]) ? Math.round(T[x] * 60) : null) : null;
function ttParseCell(v){
  const s = TT.norm(String(v)).trim();
  if (!s) return null;
  const m = s.match(/^(\d{1,2})\s*[:.\s]\s*(\d{2})$/) || s.match(/^(\d{1,2})(\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return undefined;
  return +m[1] * 60 + +m[2];
}
function ttDefaultStart(){
  const d = new Date();
  return d.getDate() > 20 ? keyOf(new Date(d.getFullYear(), d.getMonth() + 1, 1, 12)) : keyOf(new Date(d.getFullYear(), d.getMonth(), 1, 12));
}
function ttAnalyze(lines){
  const opt = {year:new Date().getFullYear(), today:todayKey(), ref:minsOf(calcTimes(todayKey())) || undefined};
  let a = TT.analyze(lines, opt);
  if (a.rows.length && a.start && calcTimes(a.start)) {
    const mid = minsOf(calcTimes(addDays(a.start, 14)));
    if (mid && mid.every(x => x != null)) a = TT.analyze(lines, Object.assign(opt, {ref:mid}));
  }
  return a;
}
function ttShow(lines){
  const a = ttAnalyze(lines);
  if (!a.rows || a.rows.length < 3 || a.ncols < 3) { ttA = null; $('#ttprev').hidden = true; $('#ttstat').textContent = t('ttFailed'); return; }
  ttA = a;
  $('#ttstart').value = a.start || ttDefaultStart();
  $('#ttname').value = S.tt.name || '';
  $('#ttmap').innerHTML = NKEYS.map(k => `<label class="f"><span>${TN[k]}</span><select id="ttm-${k}"><option value="-1">${t('ttNoCol')}</option>${a.med.map((v, j) => `<option value="${j}">${t('ttCol', num(j + 1), hhmm(v))}</option>`).join('')}</select></label>`).join('');
  for (const k of NKEYS) $('#ttm-' + k).value = String(a.map[k] != null ? a.map[k] : -1);
  $('#ttstat').textContent = t('ttFound', num(a.rows.length));
  $('#ttprev').hidden = false;
  ttBuild();
  $('#ttprev').scrollIntoView({block:'start', behavior:'smooth'});
}
function ttMap(){ const m = {}; for (const k of NKEYS) m[k] = +$('#ttm-' + k).value; return m; }
function ttBuild(){
  if (!ttA) return;
  ttRows = TT.build(ttA, $('#ttstart').value, ttMap()).map(r => ({k:r.k, v:r.v.slice()}));
  const map = ttMap();
  let html = `<tr><th>${t('ttDay')}</th>${NKEYS.map(k => `<th>${TN[k]}</th>`).join('')}</tr>`;
  ttRows.forEach((r, i) => {
    const d = dateOf(r.k);
    html += `<tr class="${d.getDay() === 5 ? 'wk' : ''}"><td class="d">${t('dm', num(d.getDate()), num(d.getMonth() + 1))}</td>${r.v.map((v, c) => `<td data-c="${c}"><input inputmode="numeric" autocomplete="off" data-r="${i}" data-c="${c}" value="${hhmm(v)}" aria-label="${TN[NKEYS[c]]} ${shortDate(r.k)}"${map[NKEYS[c]] < 0 && v == null ? ' placeholder="—"' : ''}></td>`).join('')}</tr>`;
  });
  $('#tttab').innerHTML = html;
  ttFlag();
}
// red: a mapped cell left empty, text that isn't a time, a time far from the neighbouring days, or far from the calculation
function ttFlag(){
  const map = ttMap(), sus = TT.suspects(ttRows);
  let bad = 0, invalid = 0;
  for (const inp of $$('#tttab input')) {
    const i = +inp.dataset.r, c = +inp.dataset.c, r = ttRows[i], v = r.v[c];
    const calc = minsOf(calcTimes(r.k));
    let flag = false;
    if (v === undefined) { flag = true; invalid++; }
    else if (v == null) flag = map[NKEYS[c]] >= 0 && c !== 1;
    else {
      if (sus.has(i + ':' + c)) flag = true;
      if (calc && calc[c] != null && Math.abs(v - calc[c]) > (c === 0 || c === 5 ? 150 : 45)) flag = true;
    }
    inp.parentElement.classList.toggle('bad', flag);
    if (flag) bad++;
  }
  return {bad, invalid};
}
async function ttRead(getLines, label){
  if (ttBusy) return;
  ttBusy = true;
  $('#ttstat').textContent = t('ttReading', label);
  $('#ttprev').hidden = true;
  try {
    const lines = await getLines(p => {
      if (typeof p === 'number') $('#ttstat').textContent = t('ttReadingPct', num(Math.round(p * 100)));
      else if (p === 'claude') $('#ttstat').textContent = t('ttClaudeReading');
    });
    ttShow(lines);
  } catch (e) {
    const m = e && e.message;
    $('#ttstat').textContent = t({nosimd:'ttNoSimd', noocr:'ttNoOcr', 'claude-busy':'claudeBusy', 'claude-off':'claudeOff', 'claude-img':'ttImgBad', claude:'claudeFail'}[m] || 'ttFailed');
  } finally { ttBusy = false; }
}
// a photo taken now (#ttcam opens the camera on phones) or a chosen photo, PDF or CSV (#ttfile)
for (const id of ['#ttfile', '#ttcam']) $(id).addEventListener('change', e => {
  const f = e.target.files?.[0];
  if (!f) return;
  const photo = /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(f.name || '');
  if (inViewer && photo && smpImg) ttRead(prog => claudeLines(f, prog), f.name || '');
  else ttRead(prog => TT.readFile(f, (status, p) => { if (/recogniz/i.test(status || '')) prog(p); }).then(r => r.lines), f.name || '');
  e.target.value = '';
});
// In the Claude preview, which ships without the text-recognition engine, Claude reads the photo. A big upright photo
// goes as the whole page plus its two halves, larger, so the small print survives the platform's downsizing.
async function photoParts(file, max){
  let bmp;
  try { bmp = await createImageBitmap(file, {imageOrientation:'from-image'}); } catch (e) { return [file]; }
  const W = bmp.width, H = bmp.height;
  const jpeg = (y, h) => {
    const k = Math.min(1, 2400 / Math.max(W, h)), c = document.createElement('canvas');
    c.width = Math.round(W * k); c.height = Math.round(h * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, y, W, h, 0, 0, c.width, c.height);
    return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('claude-img')), 'image/jpeg', 0.9));
  };
  try {
    const out = [await jpeg(0, H)];
    if (max >= 3 && W * H > 2.4e6 && H >= W * 0.9) { const h = Math.round(H * 0.55); out.push(await jpeg(0, h), await jpeg(H - h, h)); }
    return out;
  } finally { if (bmp.close) bmp.close(); }
}
const ttPrompt = n => `${n > 1 ? 'Image 1 shows a whole page; images 2 and 3 show its top and bottom halves larger (they overlap a little), for reading the small print.' : 'The image shows a page.'}
The page should be a mosque's prayer timetable for one month: a row for each day with the times of Fajr, sunrise, Dhuhr, Asr, Maghrib and Isha, perhaps with dates, Hijri dates, iqama times or other columns.
Copy the table as plain text for a program to read:
- first any title lines above the table (mosque, month, year), as printed;
- then the header row, then each day's row, top to bottom, one row per line;
- separate the cells with a tab, and keep the columns in the left-to-right order they are printed in, in the header and in every row alike;
- copy each cell as printed, but write every digit as 0-9 (٠١٢٣٤٥٦٧٨٩ and ۰۱۲۳۴۵۶۷۸۹ become 0123456789); keep the times as printed, such as 5:12, 17:45 or 5.12;
- write -- for a cell you can't read; never guess, work out or add a time;
- give each day once, also where the images overlap.
If there is no prayer timetable in the image, reply with only NONE.
No other words, no Markdown, no code fence.`;
async function claudeLines(file, prog){
  prog('claude');
  const imgs = await photoParts(file, smpImg.maxCount || 1);
  let text;
  try { ({text} = await smp(ttPrompt(imgs.length), {images:imgs})); }
  catch (e) {
    const c = e && e.code;
    if (CLAUDE_GONE.has(c) || c === 'images_unavailable') { if (c === 'images_unavailable') { smpImg = null; photoMode(false); } else claudeGone(); throw new Error('claude-off'); }
    throw new Error(c === 'rate_limited' ? 'claude-busy' : c === 'image_rejected' ? 'claude-img' : 'claude');
  }
  if (/^\s*NONE\s*$/.test(text)) return [];
  return text.replace(/^```\w*$/gm, '').split(/\r?\n/);
}
$('#ttread').addEventListener('click', () => {
  const v = $('#tttext').value.trim();
  if (!v) return;
  ttRead(async () => v.split(/\r?\n/), '…');
});
$('#ttprev').addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'ttstart' || id.startsWith('ttm-')) ttBuild();
});
$('#ttprev').addEventListener('input', e => {
  const inp = e.target;
  if (!inp.dataset || inp.dataset.r == null) return;
  const r = ttRows[+inp.dataset.r];
  if (r) { r.v[+inp.dataset.c] = ttParseCell(inp.value); ttFlag(); }
});
$('#ttcancel').addEventListener('click', () => { ttA = null; ttRows = []; $('#ttprev').hidden = true; $('#ttstat').textContent = ''; });
$('#ttsave').addEventListener('click', async () => {
  if (!ttRows.length) return;
  const f = ttFlag();
  if (f.invalid) return toast(t('ttBadCells', num(f.invalid)), false);
  if (f.bad && !await ask(t('ttSuspAsk', num(f.bad)), t('ttSuspSub'), t('ttSaveAnyway'))) return;
  const name = $('#ttname').value.trim().slice(0, 60), rows = ttRows.filter(r => r.v.some(v => v != null));
  const ms = [...new Set(rows.map(r => r.k.slice(0, 7)))].map(m => t('monthTitle', GM[+m.slice(5) - 1], num(m.slice(0, 4)))).join('، ');
  change(t('ttSaved', ms), () => {
    for (const r of rows) S.tt.days[r.k] = r.v.map(v => v == null ? null : v);
    S.tt.name = name;
    S.set.ttUse = true;
  });
  ttA = null; ttRows = []; $('#ttprev').hidden = true; $('#ttstat').textContent = ''; $('#tttext').value = '';
  fillPrefs(); reschedule();
});
async function ttDelete(m){
  const label = t('monthTitle', GM[+m.slice(5) - 1], num(m.slice(0, 4)));
  if (!await ask(t('ttDelAsk', label), t('ttDelSub'), t('ttDelete'), true)) return;
  change(t('ttDeleted', label), () => { for (const k of Object.keys(S.tt.days)) if (k.startsWith(m)) delete S.tt.days[k]; });
  fillPrefs(); reschedule();
}

/* ---------- Qibla ---------- */
let qHead = null, qOn = false, qGot = false, qState = '', qTimer = 0, qVec = null, qEvt = '';
const angDiff = (a, b) => ((a - b + 540) % 360) - 180;
function compassSVG(b){
  let ticks = '';
  for (let a = 0; a < 360; a += 10) { const big = a % 30 === 0; ticks += `<line class="tick ${big ? 'b' : ''}" x1="0" y1="${big ? -133 : -133}" x2="0" y2="${big ? -118 : -124}" transform="rotate(${a})"/>`; }
  const letter = (a, s, cls) => { const r = 100, x = Math.sin(a * RD) * r, y = -Math.cos(a * RD) * r; return `<text class="${cls || ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${s}</text>`; };
  return `<svg viewBox="-160 -160 320 320" aria-hidden="true">
    <path class="lub" d="M0 -158 L-10 -140 L10 -140Z"/>
    <g id="qdial"><circle class="ring" r="136"/>${ticks}${letter(0, D.N, 'n')}${letter(90, D.E)}${letter(180, D.S)}${letter(270, D.W)}
      <g transform="rotate(${b.toFixed(2)})"><line class="needle" x1="0" y1="0" x2="0" y2="-88"/>
        <g transform="translate(0 -110)"><rect class="kaaba" x="-13" y="-13" width="26" height="26" rx="2"/><path d="M-13 -6H13" stroke="var(--sun)" stroke-width="3"/></g></g>
      <circle r="7" fill="var(--ink)"/></g></svg>`;
}
function renderQibla(){
  const L = S.set.loc, Q = window.SalatiQibla;
  if (!L) {
    $('#qdeg').textContent = '—'; $('#qsub').textContent = t('qNeedLoc'); $('#compass').innerHTML = '';
    $('#qhint').textContent = ''; $('#qdecl').textContent = ''; $('#qstart').hidden = true; return;
  }
  const b = Q.bearing(L.lat, L.lng), km = Q.distanceKm(L.lat, L.lng);
  $('#qdeg').textContent = t('qDeg', num(Math.round(b)));
  $('#qsub').textContent = `${D.dirs[Math.round(b / 45) % 8]} · ${t('qDist', numG(Math.round(km)))}`;
  $('#compass').innerHTML = compassSVG(b);
  const decl = Q.declination(L.lat, L.lng, Q.decimalYear(new Date()));
  $('#qdecl').textContent = Math.abs(decl) >= 0.5 ? t('qDecl', num((decl > 0 ? '+' : '−') + Math.abs(decl).toFixed(1))) : '';
  $('#qstart').hidden = qOn || qState === 'none' || qState === 'denied';
  drawHeading();
}
function drawHeading(){
  const L = S.set.loc, dial = $('#qdial');
  if (!L || !dial) return;
  const b = window.SalatiQibla.bearing(L.lat, L.lng);
  dial.setAttribute('transform', `rotate(${(-(qHead || 0)).toFixed(1)})`);
  const on = qHead != null && Math.abs(angDiff(qHead, b)) < 4;
  $('#compass').classList.toggle('on', on);
  $('#qhint').textContent = qHead != null ? (on ? t('qOn') : t('qTurn'))
    : qState === 'none' ? t('qNoSensor', num(Math.round(b))) : qState === 'denied' ? t('qDenied') : '';
}
function onOrient(e){
  let h = null, acc = null;
  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) { h = e.webkitCompassHeading; acc = e.webkitCompassAccuracy; }
  else if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) h = (360 - e.alpha) % 360;
  if (h == null) return;
  const so = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  const L = S.set.loc, Q = window.SalatiQibla;
  // the phone measures from magnetic north; add the declination for true north
  h = (h + so + (L ? Q.declination(L.lat, L.lng, Q.decimalYear(new Date())) : 0) + 720) % 360;
  const c = Math.cos(h * RD), s = Math.sin(h * RD);
  qVec = qVec ? {c:qVec.c * 0.75 + c * 0.25, s:qVec.s * 0.75 + s * 0.25} : {c, s};
  qHead = (Math.atan2(qVec.s, qVec.c) / RD + 360) % 360;
  qGot = true;
  drawHeading();
  if (acc != null && acc > 25 && $('#qhint').textContent === t('qTurn')) $('#qhint').textContent = t('qLow');
}
function listenCompass(){
  qOn = true; qGot = false; qVec = null;
  qEvt = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  window.addEventListener(qEvt, onOrient, true);
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { if (!qGot) { stopCompass(); qState = 'none'; renderQibla(); } }, 3500);
  renderQibla();
}
function stopCompass(){
  if (qEvt) window.removeEventListener(qEvt, onOrient, true);
  qEvt = ''; qOn = false; qHead = null; clearTimeout(qTimer);
}
$('#qstart').addEventListener('click', () => {
  const DOE = window.DeviceOrientationEvent;
  if (!DOE) { qState = 'none'; return renderQibla(); }
  if (typeof DOE.requestPermission === 'function') {
    // iOS answers granted/denied; newer Chromium (Android WebView) may answer 'prompt' and still deliver
    // readings, so only an explicit 'denied' stops here; no readings at all are caught by the timeout.
    DOE.requestPermission().then(r => { if (r === 'denied') { qState = 'denied'; renderQibla(); } else listenCompass(); }).catch(() => listenCompass());
  } else listenCompass();
});

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const a = el.dataset.act;
  if (a === 'quick') quick(el.dataset.p);
  else if (a === 'sheet') openPrayer(el.dataset.p);
  else if (a === 'sun') toggleS(el.dataset.s);
  else if (a === 'fast') setFast(el.dataset.f);
  else if (a === 'bulk') bulk(el.dataset.st);
  else if (a === 'tar') change('', () => { const d = dayObj(cur); if (d.t) delete d.t; else d.t = S.set.tarawih; tidyDay(cur); });
  else if (a === 'tarn') change('', () => { const d = dayObj(cur); d.t = clamp((d.t || 0) + 2*(+el.dataset.n), 2, 40); });
  else if (a === 'go') { cur = el.dataset.k; go('today'); }
  else if (a === 'pay') payOne(el.dataset.p);
  else if (a === 'fastq') fastToday();
  else if (a === 'more') { qlimit += 30; renderQada(); }
  else if (a === 'ttdel') ttDelete(el.dataset.m);
  else if (a === 'menu') openMenu(el);
  else if (a === 'moon' && skyNow) toast(moonText(skyNow.moon));
});
$('#arc').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const g = e.target.closest('.mk'), m = e.target.closest('.moon');
  if (g) { e.preventDefault(); openPrayer(g.dataset.p); }
  else if (m && skyNow) { e.preventDefault(); toast(moonText(skyNow.moon)); }
});
$('#dprev').addEventListener('click', () => moveDay(-1));
$('#dnext').addEventListener('click', () => moveDay(1));
$('#btoday').addEventListener('click', () => { cur = todayKey(); render(); });
$('#dt').addEventListener('click', () => {
  const p = $('#dpick');
  p.max = todayKey(); p.value = cur;
  try { p.showPicker(); } catch (e) { go('month'); }
});
$('#dpick').addEventListener('change', e => { const v = e.target.value; if (isKey(v) && v <= todayKey()) { cur = v; render(); } });
$('#mprev').addEventListener('click', () => { mon = mon.m ? {y:mon.y, m:mon.m - 1} : {y:mon.y - 1, m:11}; renderMonth(); });
$('#mnext').addEventListener('click', () => { mon = mon.m < 11 ? {y:mon.y, m:mon.m + 1} : {y:mon.y + 1, m:0}; renderMonth(); });
let tx = null;
$('#v-today').addEventListener('touchstart', e => { const tc = e.touches[0]; tx = e.touches.length === 1 ? {x:tc.clientX, y:tc.clientY} : null; }, {passive:true});
$('#v-today').addEventListener('touchend', e => {
  if (!tx) return;
  const tc = e.changedTouches[0], dx = tc.clientX - tx.x, dy = tc.clientY - tx.y;
  tx = null;
  if (Math.abs(dx) > 70 && Math.abs(dy) < 45) moveDay((dx < 0) === (D.dir === 'rtl') ? -1 : 1);
}, {passive:true});
// Tab stays inside an open dialog (the menu or a sheet), as aria-modal promises.
function trapTab(e, box){
  const f = [...box.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.getClientRects().length);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1], at = document.activeElement;
  if (!box.contains(at)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
}
document.addEventListener('keydown', e => {
  if (!$('#menu').hidden) { if (e.key === 'Escape') closeMenu(); else if (e.key === 'Tab') trapTab(e, $('#menu')); return; }
  if (!$('#sheet').hidden) { if (e.key === 'Escape') closeSheet(); else if (e.key === 'Tab') trapTab(e, $('#sheet')); return; }
  if (view !== 'today' || e.target.closest('input,select,textarea')) return;
  const back = D.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft', fwd = D.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  if (e.key === back) moveDay(-1); else if (e.key === fwd) moveDay(1);
});
$('#sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]');
  if (!b) return;
  const fn = sheetPick;
  closeSheet();
  if (fn) fn(b.dataset.pick);
});
$('#shclose').addEventListener('click', closeSheet);
$('#scrim').addEventListener('click', () => { closeSheet(); closeMenu(); });
$('#tundo').addEventListener('click', () => { $('#toast').hidden = true; undo(); });
window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!NATIVE) autoMiss(); render(); } else stopCompass(); });
(function tick(){ setTimeout(() => { if (!document.hidden) { autoMiss(); if (view === 'today') render(); } tick(); }, 60000 - Date.now() % 60000 + 200); })();

$('#frange').addEventListener('change', rangePreview);
$('#frange').addEventListener('submit', e => {
  e.preventDefault();
  const v = rangeVals();
  change(t('rangeDone'), () => rangeMark(v.from, v.to, v.ps, v.ram, false));
});
$('#fdebt').addEventListener('submit', e => {
  e.preventDefault();
  const n = clamp(parseInt($('#ddays').value) || 0, 0, 36500), f = clamp(parseInt($('#dfast').value) || 0, 0, 3650);
  if (!n && !f) return toast(t('enterDays'), false);
  change(t('debtAdded'), () => { for (const p of PR) S.debt[p.id] += n; S.debt.fast += f; });
  $('#ddays').value = 0; $('#dfast').value = 0;
});
$('#dreset').addEventListener('click', async () => {
  if (!await ask(t('resetAsk'), t('resetSub'), t('resetOk'), true)) return;
  change(t('resetDone'), () => { for (const k in S.debt) S.debt[k] = 0; for (const k in S.paid) S.paid[k] = 0; });
});

$('#v-prefs').addEventListener('change', e => {
  const el = e.target, s = S.set, id = el.id;
  if (el.closest('#ttprev') || id === 'ttfile' || id === 'ttcam' || id === 'tttext' || id === 'impf' || id === 'impt' || id === 'pq') return;
  if (id === 'lang') { s.lang = el.value; save(); applyLang(); fillPrefs(); render(); reschedule(); notifSetup(); toast(t('saved'), false); return; }
  if (id === 'method') s.method = el.value;
  else if (id === 'asr') s.asr = el.value;
  else if (id === 'hl') s.hl = el.value;
  else if (id.startsWith('adj-')) { s.adj[id.slice(4)] = clamp(parseInt(el.value) || 0, -60, 60); el.value = s.adj[id.slice(4)]; }
  else if (id === 'hijri') s.hijri = clamp(+el.value, -2, 2);
  else if (id === 'week') s.week = +el.value;
  else if (id === 'digits') { s.digits = el.value; save(); fillPrefs(); }
  else if (id === 'clock') s.clock = el.value;
  else if (id === 'jumuah') s.jumuah = el.checked;
  else if (id === 'automiss') { s.autoMiss = el.checked; if (el.checked) S.am = {from:Date.now(), done:''}; }
  else if (id === 'tdef') s.tarawih = +el.value;
  else if (id === 'tt-use') s.ttUse = el.checked;
  else if (id.startsWith('sn-')) s.sunan[id.slice(3)] = el.checked ? 1 : 0;
  else if (id === 'ntf-on') { enableNtf(el.checked, el); return; }
  else if (id.startsWith('ntf-p-')) s.ntf.p[id.slice(6)] = el.checked ? 1 : 0;
  else if (id === 'ntf-off') s.ntf.off = +el.value;
  else if (id === 'ntf-log') { s.ntf.log = el.checked ? 1 : 0; fillNtf(); }
  else if (id === 'ntf-at') { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(el.value)) s.ntf.at = el.value; else return; }
  else if (id === 'ntf-suhoor') { s.ntf.suhoor = el.checked ? 1 : 0; fillNtf(); }
  else if (id === 'ntf-sm') s.ntf.sm = +el.value;
  else if (id === 'ntf-sunf') s.ntf.sunf = el.checked ? 1 : 0;
  else if (id === 'ntf-iftar') s.ntf.iftar = el.checked ? 1 : 0;
  else return;
  save(); renderPrefsInfo(); reschedule(); toast(t('saved'), false);
});
$('#geo').addEventListener('click', () => {
  if (NATIVE) return nativeGeo();
  if (!navigator.geolocation) return toast(t('geoNA'), false);
  toast(t('geoWait'), false);
  navigator.geolocation.getCurrentPosition(
    pos => { setPoint('gps', pos.coords.latitude, pos.coords.longitude).catch(() => toast(t('geoFail'), false)); },
    () => toast(t('geoFail'), false),
    {timeout:15000, maximumAge:600000});
});
$('#setll').addEventListener('click', () => {
  const lat = parseFloat($('#lat').value), lng = parseFloat($('#lng').value);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return toast(t('llBad'), false);
  setPoint('manual', lat, lng);
});
$('#exp').addEventListener('click', async () => {
  const name = `thabat-${todayKey()}.json`;
  if (NATIVE) {
    try {
      const w = await plug('Filesystem').writeFile({path:name, data:backup(), directory:'CACHE', encoding:'utf8'});
      await plug('Share').share({title:t('backupTitle'), files:[w.uri]});
    } catch (e) { if (!/cancel/i.test(String(e && e.message))) toast(t('shareFail'), false); }
    return;
  }
  if (inViewer) {
    if (!dl) return toast(t('dlNA'), false);
    try { await dl.save({filename:name, data:backup()}); toast(t('backupSaved'), false); }
    catch (e) {
      const c = e && e.code;
      if (c === 'declined') return;
      if (c !== 'rate_limited') { dl = null; $('#exp').hidden = true; }
      toast(t('dlFail'), false);
    }
    return;
  }
  const blob = new Blob([backup()], {type:'application/json'});
  try {
    const file = new File([blob], name, {type:'application/json'});
    if (navigator.canShare?.({files:[file]})) { await navigator.share({files:[file], title:t('backupTitle')}); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast(t('savedDl'), false);
  } catch (e) { toast(t('saveFail'), false); }
});
$('#copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(backup()); toast(t('copied'), false); }
  catch (e) { $('#impt').value = backup(); $('#impt').select(); toast(t('copyFail'), false); }
});
const MAX_BACKUP = 20 * 1048576;
$('#impf').addEventListener('change', async e => {
  const f = e.target.files?.[0];
  if (!f) return;
  e.target.value = '';
  if (f.size > MAX_BACKUP) return toast(t('badBackup'), false);
  await restore(await f.text());
});
$('#impb').addEventListener('click', () => { const v = $('#impt').value.trim(); if (v.length > MAX_BACKUP) toast(t('badBackup'), false); else if (v) restore(v); else toast(t('pasteFirst'), false); });
$('#wipe').addEventListener('click', async () => {
  if (!await ask(t('wipeAsk'), t('wipeSub'), t('wipeOk'), true)) return;
  change(t('wiped'), () => { const set = S.set, tt = S.tt; S = blank(); S.set = set; S.tt = tt; });
});
let installEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; $('#inst').hidden = false; });
$('#inst').addEventListener('click', async () => { if (!installEv) return; installEv.prompt(); try { await installEv.userChoice; } catch (e) {} installEv = null; $('#inst').hidden = true; });

/* ---------- native app: storage file, back button, location, notifications, widget ---------- */
// Two files written in turn, each stamped with S.ts; the newest that reads cleanly wins.
// A save cut off half-way can only spoil the older copy.
const SLOTS = ['salati-a.json', 'salati-b.json'];
let slot = 0, fileTimer = 0, fileQ = Promise.resolve();
function queueFile(){ if (!NATIVE) return; clearTimeout(fileTimer); fileTimer = setTimeout(flushFile, 300); }
function flushFile(){
  clearTimeout(fileTimer); fileTimer = 0;
  const data = JSON.stringify(S), path = SLOTS[slot = 1 - slot];
  fileQ = fileQ.then(() => plug('Filesystem').writeFile({path, data, directory:'DATA', encoding:'utf8'}))
    .catch(() => toast(t('fileSaveFail'), false));
  return fileQ;
}
async function readFiles(){
  let best = null;
  for (let i = 0; i < SLOTS.length; i++) {
    try {
      const r = await plug('Filesystem').readFile({path:SLOTS[i], directory:'DATA', encoding:'utf8'});
      const d = JSON.parse(r.data);
      if (d && typeof d === 'object' && d.days && (!best || (+d.ts || 0) > (+best.d.ts || 0))) best = {d, i};
    } catch (e) {}
  }
  return best;
}
async function nativeBoot(){
  if (!NATIVE) return;
  $('#instsec').hidden = true;
  $('#ntfsec').hidden = false;
  try { CAPX.SystemBars.setStyle({style:'DARK', bar:'StatusBar'}).catch(() => {}); } catch (e) {}
  const best = await readFiles();
  if (best) {
    slot = best.i;
    if ((+best.d.ts || 0) > (+S.ts || 0)) {
      S = clean(best.d); hcache.clear();
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
      applyLang(); render(); if (view === 'prefs') fillPrefs();
    } else if ((+S.ts || 0) > (+best.d.ts || 0)) flushFile();
  } else if (S.ts) flushFile();
  await pullWidget();
  autoMiss();
  const App = plug('App');
  App.addListener('backButton', () => {
    if (!$('#menu').hidden) return closeMenu();
    if (!$('#sheet').hidden) return closeSheet();
    if (view !== 'today') return go('today');
    if (cur !== todayKey()) { cur = todayKey(); return render(); }
    App.minimizeApp().catch(() => {});
  });
  App.addListener('pause', () => { if (fileTimer) flushFile(); stopCompass(); });
  App.addListener('resume', async () => { await pullWidget(); autoMiss(); render(); reschedule(); });
  await notifBoot();
}
async function nativeGeo(){
  const G = plug('Geolocation'), ok = s => s && (s.coarseLocation === 'granted' || s.location === 'granted');
  try {
    let st = await G.checkPermissions();
    if (!ok(st)) st = await G.requestPermissions({permissions:['coarseLocation']});
    if (!ok(st)) return toast(t('geoDenied'), false);
    toast(t('geoWait'), false);
    const pos = await G.getCurrentPosition({enableHighAccuracy:false, timeout:20000, maximumAge:600000});
    await setPoint('gps', pos.coords.latitude, pos.coords.longitude);
  } catch (e) { toast(t('geoFail'), false); }
}

const TEST_ID = 99, RENEW_ID = 9, MAX_PENDING = 60;   // iOS keeps at most 64 pending notifications
let schedTimer = 0, exactOK = true;
const epochAt = (k, h, tz) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m-1, d) + (h - tzOffset(tz, y, m, d)) * 3600000; };
const atMinute = (k, h, tz) => Math.round(epochAt(k, h, tz) / 60000) * 60000;   // same minute the app shows
function reschedule(){ if (!NATIVE) return; clearTimeout(schedTimer); schedTimer = setTimeout(() => { schedule(); pushWidget(); }, 500); }
const ntfStatus = msg => { $('#ntfstat').textContent = msg; };
function fillNtf(){
  const N = S.set.ntf;
  $('#ntf-on').checked = N.on;
  $('#ntfopts').hidden = !N.on;
  $('#ntfps').innerHTML = NKEYS.map(x => `<label><input id="ntf-p-${x}" type="checkbox" ${N.p[x] ? 'checked' : ''}>${TN[x]}</label>`).join('');
  $('#ntf-off').value = String(N.off);
  $('#ntf-log').checked = !!N.log;
  $('#ntf-at').value = N.at;
  $('#ntf-atw').hidden = !N.log;
  $('#ntf-suhoor').checked = !!N.suhoor;
  $('#ntf-sm').value = String(N.sm);
  $('#ntf-smw').hidden = !N.suhoor;
  $('#ntf-sunf').checked = !!N.sunf;
  $('#ntf-sfw').hidden = !N.suhoor;
  $('#ntf-iftar').checked = !!N.iftar;
  $('#ntf-exact').hidden = !(NATIVE && PLATFORM === 'android' && N.on && !exactOK);
}
async function enableNtf(on, el){
  const LN = plug('LocalNotifications');
  if (on) {
    let p = {display:'denied'};
    try { p = await LN.checkPermissions(); if (p.display !== 'granted') p = await LN.requestPermissions(); } catch (e) {}
    if (p.display !== 'granted') {
      el.checked = false;
      return toast(t('ntfDenied'), false);
    }
  }
  S.set.ntf.on = on; save(); fillNtf(); reschedule();
  toast(on ? (S.set.loc || Object.keys(S.tt.days).length ? t('ntfOnOk') : t('ntfOnLoc')) : t('ntfOff'), false);
}
// Channel names and action buttons follow the app's language.
async function notifSetup(){
  if (!NATIVE) return;
  const LN = plug('LocalNotifications');
  if (PLATFORM === 'android') {
    try { await LN.createChannel({id:'prayer', name:t('chPrayer'), description:t('chPrayerD'), importance:4, visibility:1, vibration:true}); } catch (e) {}
    try { await LN.createChannel({id:'reminder', name:t('chRem'), description:t('chRemD'), importance:3, visibility:1}); } catch (e) {}
    try { await LN.createChannel({id:'fasting', name:t('chFast'), description:t('chFastD'), importance:4, visibility:1, vibration:true}); } catch (e) {}
  }
  try { await LN.registerActionTypes({types:[{id:'PRAYER', actions:[{id:'ontime', title:t('actPrayed'), foreground:true}, {id:'jamaah', title:t('actJamaah'), foreground:true}]}]}); } catch (e) {}
}
async function notifBoot(){
  await notifSetup();
  try { await plug('LocalNotifications').addListener('localNotificationActionPerformed', onNotif); } catch (e) {}
  reschedule();
}
function onNotif(a){
  const x = (a && a.notification && a.notification.extra) || {}, k = x.k;
  if (!isKey(k) || k > todayKey()) return;
  cur = k;
  if (view !== 'today') { history.replaceState(null, '', '#today'); route(); } else render();
  if (!PN[x.p]) return;
  if ((a.actionId === 'ontime' || a.actionId === 'jamaah') && !S.days[k]?.p?.[x.p]) change(t('prayerSet', pname(x.p, k), ST[a.actionId].n), () => setPrayer(k, x.p, a.actionId));
  else openPrayer(x.p);
}
async function schedule(){
  const LN = plug('LocalNotifications'), N = S.set.ntf;
  try {
    const pend = (await LN.getPending()).notifications.filter(n => +n.id !== TEST_ID);
    if (pend.length) await LN.cancel({notifications:pend.map(n => ({id:+n.id}))});
    if (!N.on) { ntfStatus(''); return fillNtf(); }
    if ((await LN.checkPermissions()).display !== 'granted') { ntfStatus(t('ntfNoPerm')); return fillNtf(); }
    if (PLATFORM === 'android') { try { exactOK = (await LN.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (e) { exactOK = true; } }
    const now = Date.now(), tk = todayKey(), list = [], [lh, lm] = N.at.split(':').map(Number), tz = curTz();
    const later = at => at >= now + 20000;
    let any = false;
    for (let i = 0; i < 15; i++) {
      const k = addDays(tk, i), base = +k.replace(/-/g, '').slice(2) * 10, T = prayerTimes(k);
      if (T) {
        any = true;
        const info = dayInfo(k), Dd = S.days[k] || {}, place = placeName(T);
        const fastDay = !info.forbid && ((info.ramadan && Dd.f !== 'missed') || FASTED.has(Dd.f));
        let iftarDone = false;
        NKEYS.forEach((x, j) => {
          if (!N.p[x] || !isFinite(T[x])) return;
          const at = atMinute(k, T[x], tz) - N.off * 60000;
          if (!later(at)) return;
          const nm = pname(x === 'sunrise' ? 'fajr' : x, k);
          if (x === 'maghrib' && N.iftar && fastDay && !N.off) {
            iftarDone = true;
            list.push({id:base + j, at, channelId:'fasting', extra:{k, p:x}, actionTypeId:'PRAYER', title:t('nIftar'), body:t('nIftarB', fmtT(T.maghrib), place)});
            return;
          }
          list.push({id:base + j, at, channelId:'prayer', extra:{k, p:x}, actionTypeId:x === 'sunrise' ? undefined : 'PRAYER',
            title:x === 'sunrise' ? (N.off ? t('nSunriseIn', t('mins', N.off)) : t('nSunrise')) : (N.off ? t('nPrayerIn', nm, t('mins', N.off)) : t('nPrayerNow', nm)),
            body:x === 'sunrise' ? t('nSunriseB', fmtT(T.sunrise)) : t('nBody', fmtT(T[x]), place)});
        });
        if (N.iftar && fastDay && !iftarDone && isFinite(T.maghrib)) {
          const at = atMinute(k, T.maghrib, tz);
          if (later(at)) list.push({id:base + 8, at, channelId:'fasting', extra:{k, p:'iftar'}, title:t('nIftar'), body:t('nIftarB', fmtT(T.maghrib), place)});
        }
        if (N.suhoor && isFinite(T.fajr) && !info.forbid) {
          const why = fastDay ? '' : N.sunf ? sunnahFast(k, info) : '';
          const at = atMinute(k, T.fajr, tz) - N.sm * 60000;
          if ((fastDay || why) && later(at)) list.push({id:base + 6, at, channelId:'fasting', extra:{k, p:'suhoor'},
            title:fastDay ? t('nSuhoor', t('mins', N.sm)) : t('nSuhoorS', why), body:t('nSuhoorB', fmtT(T.fajr))});
        }
      }
      if (N.log) {
        const at = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), lh, lm).getTime();
        const done = PR.every(p => S.days[k]?.p?.[p.id]);
        if (later(at) && !(i === 0 && done)) list.push({id:base + 7, at, channelId:'reminder', extra:{k, p:'log'}, title:t('nLog'), body:t('nLogB')});
      }
    }
    list.sort((a, b) => a.at - b.at);
    const out = list.slice(0, MAX_PENDING - 1);
    if (!out.length) { ntfStatus(any ? '' : t('ntfNeedLoc')); return fillNtf(); }
    const last = out[out.length - 1];
    out.push({id:RENEW_ID, at:last.at + 3600000, channelId:'reminder', extra:{k:'', p:'renew'}, title:t('nRenew'), body:t('nRenewB')});
    await LN.schedule({notifications:out.map(n => ({id:n.id, title:n.title, body:n.body, schedule:{at:new Date(n.at), allowWhileIdle:true},
      extra:n.extra, actionTypeId:n.actionTypeId, channelId:n.channelId, isExactNotification:exactOK}))});
    ntfStatus(t('ntfUntil', shortDate(keyOf(new Date(last.at)))) + (PLATFORM === 'android' && !exactOK ? t('ntfMayDelay') : '.'));
  } catch (e) { ntfStatus(t('ntfFail')); }
  fillNtf();
}
$('#ntf-exact').addEventListener('click', async () => { try { await plug('LocalNotifications').changeExactNotificationSetting(); } catch (e) {} reschedule(); });
$('#ntf-test').addEventListener('click', async () => {
  const LN = plug('LocalNotifications');
  try {
    let p = await LN.checkPermissions();
    if (p.display !== 'granted') p = await LN.requestPermissions();
    if (p.display !== 'granted') return toast(t('testDenied'), false);
    await LN.schedule({notifications:[{id:TEST_ID, title:t('nTest'), body:t('nTestB'), schedule:{at:new Date(Date.now() + 5000), allowWhileIdle:true}, channelId:'prayer', isExactNotification:false}]});
    toast(t('testSoon'), false);
  } catch (e) { toast(t('testFail'), false); }
});
// Home-screen widget: yesterday (its Isha can be logged until Fajr) and the next 30 days of times, already
// formatted in the app's language, with each prayer's status so the widget can show and toggle it.
function widgetData(){
  const tz = curTz(), tk = todayKey(), days = [];
  for (let i = -1; i < 30; i++) {
    const k = addDays(tk, i), T = prayerTimes(k);
    if (!T) continue;
    days.push({k, d:shortDate(k), items:NKEYS.filter(x => isFinite(T[x])).map(x => ({p:x, n:x === 'sunrise' ? TN.sunrise : pname(x, k), t:atMinute(k, T[x], tz), l:fmtT(T[x]), s:x === 'sunrise' ? '' : S.days[k]?.p?.[x] || ''}))});
  }
  return {v:2, lang:LANG, rtl:D.dir === 'rtl', app:t('app'), next:t('wNext'), in:t('wIn'), open:t('wOpen'), done:t('wDone'), tap:t('wTap'), place:placeName(prayerTimes(tk)), days};
}
async function pushWidget(){
  if (!NATIVE) return;
  try { await plug('SalatiWidget').update({data:JSON.stringify(widgetData())}); } catch (e) {}
}
let wTimer = 0;
function widgetSoon(){ if (!NATIVE) return; clearTimeout(wTimer); wTimer = setTimeout(pushWidget, 400); }
// Prayers logged by tapping them in the home-screen widget wait in a native queue until the app runs.
// As with the check circle: a tap logs an unlogged prayer on time, and clears one logged on time.
async function pullWidget(){
  if (!NATIVE) return;
  let log;
  try { log = JSON.parse((await plug('SalatiWidget').takeLog()).log || '[]'); } catch (e) { return; }
  if (!Array.isArray(log) || !log.length) return;
  const tk = todayKey(), was = {}, now = {};
  for (const e of log) {
    if (!e || !isKey(e.k) || e.k > tk || !PR.some(x => x.id === e.p) || (e.s !== 'ontime' && e.s !== '')) continue;
    const id = e.k + ' ' + e.p;
    if (!(id in was)) was[id] = now[id] = S.days[e.k]?.p?.[e.p] || '';
    if (e.s === 'ontime' && !now[id]) now[id] = 'ontime';
    else if (!e.s && now[id] === 'ontime') now[id] = '';
  }
  const ord = id => { const [k, p] = id.split(' '); return k + PR.findIndex(x => x.id === p); };
  const ids = Object.keys(now).filter(id => now[id] !== was[id]).sort((a, b) => ord(a) < ord(b) ? -1 : 1);
  if (!ids.length) return widgetSoon();
  const names = ids.map(id => { const [k, p] = id.split(' '); return pname(p, k); }).join(listSep());
  change(t(ids.every(id => now[id]) ? 'wLogged' : 'wUpdated', names), () => { for (const id of ids) { const [k, p] = id.split(' '); setPrayer(k, p, now[id] || null); } });
}

/* ---------- start ---------- */
// Inside the Claude artifact viewer: files go through its downloads capability; location and install don't apply.
const inViewer = !!(window.claude && typeof window.claude.use === 'function');
let dl = null, smp = null, smpImg = null;
// photo buttons: in the preview, only while Claude can read photos; otherwise PDFs and text only
const TTL = {file:$('[data-t="ttFile"]'), pick:$('[data-t="ttPick"]'), tip:$('[data-t="ttTip"]')};
function photoMode(on){
  $('label[for=ttcam]').hidden = !on;
  $('label[for=ttfile]').classList.toggle('ghost', on);
  $('#ttfile').accept = (on ? 'image/*,' : '') + 'application/pdf,.pdf,.csv,.tsv,.txt,text/plain,text/csv';
  for (const [el, a, b] of [[TTL.file, 'ttFile', 'ttFileDoc'], [TTL.pick, 'ttPick', 'ttPickDoc'], [TTL.tip, 'ttClaudeTip', 'ttViewerTip']]) { el.dataset.t = on ? a : b; el.textContent = t(el.dataset.t); }
}
// the viewer said no to Claude, or can't use it: back to the built-in cities and to PDFs
function claudeGone(){ smp = null; smpImg = null; photoMode(false); }
if (inViewer) {
  $('#exp').hidden = true; $('#geo').hidden = true; $('#instsec').hidden = true;
  photoMode(false);
  Promise.resolve(window.claude.use('downloads')).then(d => { dl = d; $('#exp').hidden = !d; }).catch(() => {});
  Promise.resolve(window.claude.use('sample')).then(async s => {
    if (!s) return;
    smp = s;
    const lim = await s.limits().catch(() => null);
    if (smp && lim && lim.images) { smpImg = lim.images; photoMode(true); }
  }).catch(() => {});
}
if (Sky) Sky.mount($('#v-today .band'), $('#sky'), $('#arc'));
applyLang();
{ const tk = todayKey(); $('#rto').value = tk; $('#rto').max = tk; $('#rfrom').max = tk; }
$('#nostore').hidden = storeOK;
route();
if (!NATIVE) autoMiss();
try { navigator.storage?.persist?.().catch(() => {}); } catch (e) {}
nativeBoot();
if (!NATIVE && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {} }
}
