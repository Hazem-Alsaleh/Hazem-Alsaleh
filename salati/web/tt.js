/* ثبات · Thabat: reads a mosque's monthly prayer timetable from text, a PDF or a photo.
   Everything runs on the device. The parser only looks for rows of clock times (and a day number or
   date in each row); the person checks the result in a preview before it is saved. */
(() => {
const KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/* ---------- text normalisation ---------- */
function norm(s){
  return String(s)
    .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6F0))
    .replace(/[٫ː：]/g, ':')
    .replace(/[‎‏‪-‮⁦-⁩]/g, '')
    .replace(/[|\t;]/g, ' ')
    .replace(/ /g, ' ')
    // what photo readers get wrong next to clock times: O for 0, l/I for 1, times run together
    .replace(/(^|[^\p{L}])[Oo](\d[:.]\d{2})/gu, '$10$2').replace(/(\d[:.])[Oo](\d)/g, '$10$2').replace(/(\d[:.]\d)[Oo]/g, '$10')
    .replace(/(^|[^\p{L}])[lI](\d[:.]\d{2})/gu, '$11$2').replace(/(\d[:.])[lI](\d)/g, '$11$2')
    .replace(/(\d[:.]\d{2})(?=\d{1,2}[:.]\d{2})/g, '$1 ');
}

/* ---------- month names (for the start date) ---------- */
const MONTHS = [
  ['january','januar','januari','janvier','jan','يناير','كانون الثاني','جانفي'],
  ['february','februar','februari','fevrier','février','feb','فبراير','شباط','فيفري'],
  ['march','mars','märz','maerz','mar','مارس','آذار','اذار'],
  ['april','avril','apr','أبريل','ابريل','نيسان','أفريل'],
  ['may','mai','maj','مايو','أيار','ايار','ماي'],
  ['june','juni','juin','jun','يونيو','حزيران','جوان'],
  ['july','juli','juillet','jul','يوليو','تموز','جويلية'],
  ['august','augusti','aout','août','aug','أغسطس','اغسطس','آب'],
  ['september','septembre','sep','sept','سبتمبر','أيلول','ايلول'],
  ['october','oktober','octobre','oct','okt','أكتوبر','اكتوبر','تشرين الأول','تشرين الاول'],
  ['november','novembre','nov','نوفمبر','تشرين الثاني'],
  ['december','desember','dezember','decembre','décembre','dec','des','dez','ديسمبر','كانون الأول','كانون الاول']
];
const MONTH_RE = new RegExp('(^|[^\\p{L}])(' + MONTHS.flat().sort((a, b) => b.length - a.length).map(m => m.replace(/ /g, '\\s+')).join('|') + ')(?![\\p{L}])', 'iu');
function monthOf(word){
  const w = word.toLowerCase().replace(/\s+/g, ' ');
  return MONTHS.findIndex(list => list.includes(w));
}

/* ---------- one line -> tokens ---------- */
const TIME_RE = /(^|[^\d:])(\d{1,2})[:.](\d{2})(?!\d)(\s*(?:a\.?m\.?|p\.?m\.?|ص|م)(?![\p{L}]))?/giu;
const LOOSE_TIME_RE = /(^|[^\d])(\d{1,2})[,;:.'’](\d{2})(?!\d)/g;
const BARE_TIME_RE = /(^|[^\d])([01]?\d|2[0-3])([0-5]\d)(?!\d)/g;
const DATE_RE = /(^|[^\d])(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})([./-])(\d{1,2})\6(\d{4}|\d{2}))(?![\d:])/g;
// "1/12": a day and month with no year (the year is filled in by analyze)
const SHORT_DATE_RE = /(^|[^\d/:.])(\d{1,2})\/(\d{1,2})(?![\d/:.])/g;

// Finds clock times; blanks them out in the returned text (same length, so positions keep).
function grab(str, re){
  const got = [];
  const left = str.replace(re, function(all, pre, h, m){
    const ap = typeof arguments[4] === 'string' ? arguments[4] : '';
    const off = [...arguments].find((x, i) => i > 0 && typeof x === 'number');
    h = +h; m = +m;
    // 24–31 can only be a day of a "dd.mm" date column; kept for now, dropped after the date check
    if (m > 59 || h > 31 || (h > 23 && (m > 12 || re === BARE_TIME_RE))) return all;
    let half = '';
    if (ap) { const x = ap.trim().toLowerCase(); half = /^(p|م)/.test(x) ? 'pm' : 'am'; }
    got.push(h > 23 ? {h, m, half, wide:true, at:off + pre.length} : {h, m, half, at:off + pre.length});
    return pre + ' '.repeat(all.length - pre.length);
  });
  return {got, left};
}
function parseLine(raw){
  let s = norm(raw);
  const dates = [];
  s = s.replace(DATE_RE, (all, pre, y1, m1, d1, a, sep, b, y2) => {
    if (y1) dates.push({y:+y1, a:+d1, b:+m1, iso:true});
    else dates.push({y:y2.length === 2 ? 2000 + +y2 : +y2, a:+a, b:+b});
    return pre + ' ';
  });
  // Only one such date per row: two (a Gregorian and a Hijri column) cannot be told apart.
  // The digits stay in the text, so the day still counts as a day number of the row.
  const sd = [...s.matchAll(SHORT_DATE_RE)].map(x => ({y:0, a:+x[2], b:+x[3], short:true})).filter(d => d.a >= 1 && d.b >= 1 && d.a <= 31 && d.b <= 31 && Math.min(d.a, d.b) <= 12);
  if (sd.length === 1 && !dates.length) dates.push(sd[0]);
  let month = -1, monthDay = 0;
  const mm = s.match(MONTH_RE);
  if (mm) {
    month = monthOf(mm[2]);
    const at = mm.index + mm[1].length, before = s.slice(0, at), after = s.slice(at + mm[2].length);
    const b = before.match(/(\d{1,2})\D{0,3}$/), a = after.match(/^\D{0,3}(\d{1,2})(?!\d|[:.]\d)/);
    const v = b ? +b[1] : a ? +a[1] : 0;
    if (v >= 1 && v <= 31) monthDay = v;
  }
  const times = [];
  const A = grab(s, TIME_RE);
  let rest = A.left;
  times.push(...A.got);
  if (A.got.length >= 2) {
    const B = grab(rest, BARE_TIME_RE);
    if (B.got.length) { times.push(...B.got); rest = B.left; }
  } else {
    const Lo = grab(s, LOOSE_TIME_RE), B = grab(s, BARE_TIME_RE);
    if (Lo.got.length >= 3) { times.length = 0; times.push(...Lo.got); rest = Lo.left; }
    else if (B.got.length >= 3) { times.length = 0; times.push(...B.got); rest = B.left; }
  }
  times.sort((a, b) => a.at - b.at);
  const ints = [];
  rest.replace(/(^|[^\d])(\d{1,2})(?!\d)/g, (all, pre, n) => { n = +n; if (n >= 1 && n <= 31) ints.push(n); return all; });
  return {raw, times, ints, dates, month, monthDay};
}

/* ---------- 12h/24h and right-to-left tables ---------- */
// Clock readings in reading order -> minutes after the day's midnight, rising through the day.
// "2:30" after "12:10" becomes 14:30; "0:40" after "22:50" becomes 24:40 (the next night).
function chrono(ts){
  const out = [];
  let prev = -1, bumps = 0;
  for (const t of ts) {
    let v = t.h * 60 + t.m;
    if (t.half === 'pm' && t.h < 12) v += 720;
    if (t.half === 'am' && t.h === 12) v -= 720;
    for (let g = 0; prev >= 0 && v < prev - 15 && g < 3; g++) { v += t.half ? 1440 : 720; bumps++; }
    out.push(v); prev = v;
  }
  return {v:out, bumps, span:out.length ? out[out.length - 1] - out[0] : 0};
}
function orientScore(rows, reverse){
  let score = 0;
  for (const r of rows) {
    const c = chrono(reverse ? r.times.slice().reverse() : r.times);
    score += c.bumps + (c.span > 1440 ? 10 : 0) + (c.span > 1100 ? 2 : 0);
  }
  return score;
}

/* ---------- headers that name the prayers ---------- */
// Column titles in reading order; 'x' marks a time column that is not one of the six (imsak, iqama…).
const HEAD = [
  ['x', 'imsak|imsaak|الإمساك|الامساك|إمساك|امساك|jama[a\']?t|jama[a\']?h|jamat|iqamah?|iqama|إقامة|اقامة|الإقامة|الاقامة|jum[u\']?[\']?ah|jumma|jum[u\']?a|الجمعة|midnight|tahajjud|ishraq|zawal|منتصف الليل|الضحى|kerahat'],
  ['fajr', 'fajr|fajer|fadjr|fadschr|sobh|subh|sabah|الفجر|الصبح|فجر|صبح'],
  ['sunrise', 'sunrise|shuruq|shurooq|shurouq|sh[uo]r[uo]+k|soloppgang|soluppg[aå]ng|solopgang|sonnenaufgang|g[uü]ne[sş]|الشروق|شروق'],
  ['dhuhr', 'dhuhr|duhr|zuhr|zohr|zuhur|dhuhur|duhur|thuhr|zhuhr|[oö][gğ]le|الظهر|ظهر'],
  ['asr', '\'?asr|ikindi|العصر|عصر'],
  ['maghrib', 'maghrib|magrib|maghreb|akşam|aksam|المغرب|مغرب'],
  ['isha', 'isha|ishaa|isha\'a|esha|eshaa|yats[iı]|العشاء|عشاء']
];
const HEAD_RE = new RegExp('(^|[^\\p{L}])(' + HEAD.map(h => '(' + h[1] + ')').join('|') + ')(?![\\p{L}])', 'giu');
function headerOrder(line){
  const s = norm(line), out = [];
  let m;
  HEAD_RE.lastIndex = 0;
  while ((m = HEAD_RE.exec(s))) {
    const g = HEAD.findIndex((h, i) => m[3 + i] !== undefined);
    const k = HEAD[g][0];
    if (k === 'x' || !out.includes(k)) out.push(k);
    if (HEAD_RE.lastIndex === m.index) HEAD_RE.lastIndex++;
  }
  return out.filter(k => k !== 'x').length >= 4 ? out : null;
}

/* ---------- order-preserving alignment ---------- */
// Place n items into m slots in order (n <= m), minimising total cost(i, j).
function align(n, m, cost){
  const INF = 1e15, dp = Array.from({length:n + 1}, () => new Float64Array(m + 1).fill(INF)), ch = Array.from({length:n + 1}, () => new Int8Array(m + 1));
  for (let j = 0; j <= m; j++) dp[0][j] = 0;
  for (let i = 1; i <= n; i++) for (let j = i; j <= m; j++) {
    const skip = dp[i][j - 1], take = dp[i - 1][j - 1] + cost(i - 1, j - 1);
    if (take <= skip) { dp[i][j] = take; ch[i][j] = 1; } else { dp[i][j] = skip; ch[i][j] = 0; }
  }
  const at = new Array(n).fill(-1);
  for (let i = n, j = m; i > 0 && j > 0; ) { if (ch[i][j]) { at[i - 1] = j - 1; i--; j--; } else j--; }
  return at;
}
const median = a => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
const circ = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

/* ---------- analyse a whole table ---------- */
// lines: array of strings. Returns rows of clock times arranged in columns, a guess of each column's
// prayer and a guess of the first row's date.
function dateColumn(rows, end){
  const pick = r => end ? r.times[r.times.length - 1] : r.times[0];
  const ts = rows.map(pick).filter(Boolean);
  if (ts.length < 5) return false;
  // most rows share one or two "minutes" (the month, 1–12) and the "hours" (the day) count up
  const cnt = {};
  for (const t of ts) cnt[t.m] = (cnt[t.m] || 0) + 1;
  const top = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a]).slice(0, 2).filter(m => cnt[m] >= ts.length * 0.15);
  if (top.some(m => m < 1 || m > 12) || top.reduce((a, m) => a + cnt[m], 0) < ts.length * 0.7) return false;
  if (ts.filter(t => t.h >= 1 && t.h <= 31 && !t.half).length < ts.length * 0.8) return false;
  let up = 0;
  for (let i = 1; i < ts.length; i++) if (ts[i].h === ts[i - 1].h + 1 || ts[i].h === ts[i - 1].h + 2 || (ts[i].h === 1 && ts[i].m !== ts[i - 1].m)) up++;
  return up >= (ts.length - 1) * 0.6;
}
function analyze(lines, opt){
  opt = opt || {};
  const parsed = lines.map(parseLine);
  let rows = parsed.filter(p => p.times.length >= 3);
  if (!rows.length) return {rows:[], ncols:0};
  for (const end of [false, true]) if (dateColumn(rows, end)) {
    for (const r of rows) {
      const t = end ? r.times.pop() : r.times.shift();
      if (t) { r.dmDay = t.h; r.dmMonth = t.m; }
    }
  }
  for (const r of rows) r.times = r.times.filter(t => !t.wide);
  rows = rows.filter(p => p.times.length >= 3);
  if (!rows.length) return {rows:[], ncols:0};
  // header: the last line before the first data row that names at least four prayers
  let header = null;
  const firstAt = parsed.indexOf(rows[0]);
  for (let i = firstAt - 1; i >= 0 && i >= firstAt - 8; i--) { header = headerOrder(parsed[i].raw); if (header) break; }
  // a table read right-to-left lists the evening first
  let reverse = orientScore(rows, true) < orientScore(rows, false);
  if (header && header.length >= 4) {
    const fi = header.indexOf('fajr'), ii = header.indexOf('isha');
    if (fi >= 0 && ii >= 0 && fi > ii && !reverse) reverse = orientScore(rows, true) <= orientScore(rows, false) + rows.length;
  }
  if (reverse && header) header = header.slice().reverse();
  let yearHint = 0;
  for (const p of parsed.slice(0, firstAt + 1)) { const y = norm(p.raw).match(/(^|\D)(20\d{2})(?!\d)/); if (y) { yearHint = +y[2]; break; } }
  const vals = rows.map(r => chrono(reverse ? r.times.slice().reverse() : r.times).v);
  // most common number of times per row = number of columns
  const counts = {};
  for (const v of vals) counts[v.length] = (counts[v.length] || 0) + 1;
  const ncols = +Object.keys(counts).sort((a, b) => counts[b] - counts[a] || b - a)[0];
  const full = vals.filter(v => v.length === ncols);
  const med = Array.from({length:ncols}, (_, j) => median(full.map(v => v[j])));
  const grid = vals.map(v => {
    if (v.length === ncols) return v.slice();
    const out = new Array(ncols).fill(null);
    if (v.length < ncols) align(v.length, ncols, (i, j) => circ(v[i], med[j])).forEach((j, i) => { if (j >= 0) out[j] = v[i]; });
    else align(ncols, v.length, (j, i) => circ(v[i], med[j])).forEach((i, j) => { if (i >= 0) out[j] = v[i]; });
    return out;
  });
  // which column is which prayer
  let map = null;
  if (header && header.length === ncols) {
    map = {};
    for (const k of KEYS) map[k] = header.indexOf(k);
  } else {
    const ref = opt.ref || [300, 420, 750, 930, 1080, 1170];   // minutes; a rough day if no location
    const cost = (p, j) => med[j] == null ? 1e6 : circ(med[j], ref[p]);
    map = {};
    if (ncols >= 6) { const at = align(6, ncols, cost); KEYS.forEach((k, p) => { map[k] = at[p]; }); }
    else {
      // fewer columns than prayers: leave out the prayer(s) that fit worst, sunrise first
      const at = align(ncols, 6, (j, p) => cost(p, j) + (p === 1 ? 30 : 0));
      KEYS.forEach(k => { map[k] = -1; });
      at.forEach((p, j) => { if (p >= 0) map[KEYS[p]] = j; });
    }
  }
  // first row's date
  let start = null;
  const r0 = rows[0];
  const year = yearHint || opt.year || new Date().getFullYear();
  // A table that names no year: with opt.today, take the year that puts the date nearest today
  // (a December table read on 2 January, or a January table read in late December).
  const yearOf = (m, d) => {
    const t = !yearHint && /^\d{4}-\d{2}-\d{2}$/.test(opt.today || '') ? Date.parse(opt.today) : NaN;
    if (!isFinite(t)) return year;
    return [year - 1, year, year + 1].reduce((b, y) => Math.abs(Date.UTC(y, m - 1, d) - t) < Math.abs(Date.UTC(b, m - 1, d) - t) ? y : b, year);
  };
  const dmOrder = guessDM(rows);
  // fill in the year of "d/m" dates, moving to the next year when the months wrap round
  let sy = 0, pm = 0;
  for (const r of rows) for (const d of r.dates) if (d.short) {
    const m = dmOrder === 'dm' ? d.b : d.a;
    if (!sy) sy = yearOf(m, dmOrder === 'dm' ? d.a : d.b); else if (m < pm - 6) sy++;
    pm = m; d.y = sy;
  }
  if (r0.dates.length) start = dateFrom(r0.dates[0], dmOrder);
  else if (r0.dmDay) start = {y:yearOf(r0.dmMonth, r0.dmDay), m:r0.dmMonth, d:r0.dmDay};
  else if (r0.month >= 0 && r0.monthDay) start = {y:yearOf(r0.month + 1, r0.monthDay), m:r0.month + 1, d:r0.monthDay};
  if (!start) {
    let mon = -1;
    for (const p of parsed.slice(0, Math.max(firstAt + 1, 1))) if (mon < 0 && p.month >= 0) mon = p.month;
    const d = r0.ints.length ? Math.min(...r0.ints) : 1;
    if (mon >= 0) start = {y:yearOf(mon + 1, d), m:mon + 1, d};
  }
  return {
    rows: rows.map((r, i) => ({raw:r.raw, ints:r.dmDay ? [r.dmDay] : r.ints, dates:r.dates.map(d => dateFrom(d, dmOrder)).filter(Boolean), month:r.month, monthDay:r.monthDay || r.dmDay || 0, cols:grid[i]})),
    ncols, med, map, header, reverse,
    start: start && validYMD(start) ? ymd(start) : null
  };
}
function guessDM(rows){
  // d/m or m/d: the part that changes from row to row is the day
  const a = new Set(), b = new Set();
  for (const r of rows) for (const d of r.dates) if (!d.iso) { a.add(d.a); b.add(d.b); }
  if (!a.size) return 'dm';
  if ([...a].some(x => x > 12)) return 'dm';
  if ([...b].some(x => x > 12)) return 'md';
  return a.size >= b.size ? 'dm' : 'md';
}
function dateFrom(d, order){
  const o = d.iso || order === 'dm' ? {y:d.y, m:d.b, d:d.a} : {y:d.y, m:d.a, d:d.b};
  return validYMD(o) ? o : null;
}
const pad = n => String(n).padStart(2, '0');
const ymd = o => `${o.y}-${pad(o.m)}-${pad(o.d)}`;
function validYMD(o){ const t = new Date(o.y, o.m - 1, o.d); return o.y > 1990 && o.y < 2100 && t.getMonth() === o.m - 1 && t.getDate() === o.d; }
function addDays(k, n){ const [y, m, d] = k.split('-').map(Number); const t = new Date(y, m - 1, d + n, 12); return ymd({y:t.getFullYear(), m:t.getMonth() + 1, d:t.getDate()}); }
const dom = k => +k.slice(8);

/* ---------- table -> days ---------- */
// Gives each row a date: the start date, then the next day for each row; a day number in the row
// that skips ahead (a row lost by the photo reader) moves the date forward with it.
function build(a, start, map){
  const out = [];
  if (!a || !a.rows.length || !/^\d{4}-\d{2}-\d{2}$/.test(start || '')) return out;
  let k = null;
  a.rows.forEach((r, i) => {
    const expect = i === 0 ? start : addDays(k, 1);
    let next = expect;
    const full = r.dates.find(d => d && Math.abs(new Date(ymd(d)) - new Date(expect)) < 40 * 864e5);
    if (full) next = ymd(full);
    else if (i > 0) {
      const cands = r.monthDay ? [r.monthDay] : r.ints;
      if (!cands.includes(dom(expect))) for (let s = 1; s <= 3; s++) { const e = addDays(expect, s); if (cands.includes(dom(e))) { next = e; break; } }
    }
    if (k && next <= k) next = addDays(k, 1);
    k = next;
    out.push({k, v:KEYS.map(x => map[x] >= 0 && r.cols[map[x]] != null ? r.cols[map[x]] : null), raw:r.raw});
  });
  return out;
}

/* ---------- likely misreadings ---------- */
// Prayer times move a few minutes a day. A time far from both neighbouring days is probably misread.
function suspects(out){
  const bad = new Set();
  for (let c = 0; c < 6; c++) for (let i = 0; i < out.length; i++) {
    const v = out[i].v[c];
    if (v == null) continue;
    const nb = [out[i - 2], out[i - 1], out[i + 1], out[i + 2]].map(o => o && o.v[c]).filter(x => x != null);
    if (nb.length < 2) continue;
    const m = median(nb);
    if (Math.abs(v - m) > 7) bad.add(i + ':' + c);
  }
  return bad;
}

/* ---------- PDF text with positions -> lines ---------- */
function linesFromItems(items){
  const it = items.filter(x => x.str && x.str.trim());
  if (!it.length) return [];
  const hs = it.map(x => x.h || 8).sort((a, b) => a - b), tol = Math.max(2, hs[hs.length >> 1] * 0.5);
  it.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const x of it) {
    const r = rows.find(r => Math.abs(r.y - x.y) <= tol);
    if (r) { r.items.push(x); r.y = (r.y * (r.items.length - 1) + x.y) / r.items.length; } else rows.push({y:x.y, items:[x]});
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => r.items.sort((a, b) => a.x - b.x).map(x => x.str.trim()).join('  '));
}

/* ---------- loaders (lazy: only when someone imports a timetable) ---------- */
const here = p => new URL(p, document.baseURI).href;
function loadScript(src){
  return new Promise((res, rej) => {
    if (document.querySelector(`script[data-src="${src}"]`)) return res();
    const s = document.createElement('script');
    s.src = src; s.dataset.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('load ' + src));
    document.head.append(s);
  });
}
const SIMD = (() => { try { return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); } catch (e) { return false; } })();

function imageToCanvas(file){
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const max = 2600, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), up = Math.max(img.naturalWidth, img.naturalHeight) < 1400 ? 2 : 1;
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k * up); c.height = Math.round(img.naturalHeight * k * up);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
    img.src = url;
  });
}
// Photos are rarely straight: find the small rotation that makes the text rows sharpest.
function deskew(c){
  const W = c.width, H = c.height, k = Math.min(1, 900 / W), w = Math.round(W * k), h = Math.round(H * k);
  const sm = document.createElement('canvas'); sm.width = w; sm.height = h;
  const g = sm.getContext('2d'); g.drawImage(c, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, ink = new Uint8Array(w * h);
  let mean = 0; for (let i = 0; i < px.length; i += 4) mean += px[i];
  mean /= w * h;
  for (let i = 0, j = 0; i < px.length; i += 4, j++) ink[j] = px[i] < mean * 0.75 ? 1 : 0;
  let best = 0, bestV = -1;
  for (let a = -4; a <= 4.001; a += 0.25) {
    const t = Math.tan(a * Math.PI / 180), prof = new Float64Array(h + w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x]) { const yy = Math.round(y + (x - w / 2) * t + w / 2); if (yy >= 0 && yy < prof.length) prof[yy]++; }
    let v = 0; for (let i = 1; i < prof.length; i++) v += (prof[i] - prof[i - 1]) ** 2;
    if (v > bestV) { bestV = v; best = a; }
  }
  if (Math.abs(best) < 0.2) return c;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const o = out.getContext('2d');
  o.fillStyle = '#fff'; o.fillRect(0, 0, W, H);
  o.translate(W / 2, H / 2); o.rotate(-best * Math.PI / 180); o.drawImage(c, -W / 2, -H / 2);
  return out;
}
// Grey, stretch the contrast, and wipe out table rules: long dark runs that photo readers otherwise
// read as [ | 1 l and that swallow the colons. A rule may lean by a pixel now and then.
function clean(c){
  const g = c.getContext('2d'), W = c.width, H = c.height, d = g.getImageData(0, 0, W, H), p = d.data;
  const L = new Uint8ClampedArray(W * H);
  for (let i = 0, j = 0; i < p.length; i += 4, j++) L[j] = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000;
  const hist = new Uint32Array(256); for (const v of L) hist[v]++;
  let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc <= W * H * 0.01) lo = v; if (acc >= W * H * 0.99) { hi = v; break; } }
  const span = Math.max(1, hi - lo);
  for (let j = 0; j < L.length; j++) L[j] = Math.max(0, Math.min(255, (L[j] - lo) * 255 / span));
  const h2 = new Uint32Array(256); for (const v of L) h2[v]++;
  let sum = 0; for (let v = 0; v < 256; v++) sum += v * h2[v];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let v = 0; v < 256; v++) { wB += h2[v]; if (!wB) continue; const wF = L.length - wB; if (!wF) break; sB += v * h2[v]; const mB = sB / wB, mF = (sum - sB) / wF, b = wB * wF * (mB - mF) ** 2; if (b > best) { best = b; th = v; } }
  const ink = new Uint8Array(W * H); for (let j = 0; j < L.length; j++) ink[j] = L[j] < th ? 1 : 0;
  const wipe = new Uint8Array(W * H);
  const minH = Math.max(60, W * 0.06), minV = Math.max(60, H * 0.03);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!ink[y * W + x] || wipe[y * W + x]) continue;
    let yy = y, e = x; const path = [];
    while (e < W) {
      if (!ink[yy * W + e]) { if (yy > 0 && ink[(yy - 1) * W + e]) yy--; else if (yy < H - 1 && ink[(yy + 1) * W + e]) yy++; else break; }
      path.push(yy * W + e); e++;
    }
    if (e - x >= minH) for (const j of path) { wipe[j] = 1; if (j >= W && ink[j - W]) wipe[j - W] = 1; if (j + W < W * H && ink[j + W]) wipe[j + W] = 1; }
  }
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    if (!ink[y * W + x] || wipe[y * W + x]) continue;
    let xx = x, e = y; const path = [];
    while (e < H) {
      if (!ink[e * W + xx]) { if (xx > 0 && ink[e * W + xx - 1]) xx--; else if (xx < W - 1 && ink[e * W + xx + 1]) xx++; else break; }
      path.push(e * W + xx); e++;
    }
    if (e - y >= minV) for (const j of path) { wipe[j] = 1; if (j % W && ink[j - 1]) wipe[j - 1] = 1; if ((j + 1) % W && ink[j + 1]) wipe[j + 1] = 1; }
  }
  for (let j = 0, i = 0; j < L.length; j++, i += 4) { const v = wipe[j] ? 255 : L[j]; p[i] = p[i + 1] = p[i + 2] = v; }
  g.putImageData(d, 0, 0);
  return c;
}
let ocrWorker = null, ocrLang = '';
async function ocr(canvas, lang, progress, psm, white){
  if (!SIMD) throw new Error('nosimd');
  try { await loadScript(here('vendor/ocr/tesseract.min.js')); } catch (e) { throw new Error('noocr'); }
  if (!ocrWorker || ocrLang !== lang) {
    if (ocrWorker) { try { await ocrWorker.terminate(); } catch (e) {} }
    const base = here('vendor/ocr/');
    ocrWorker = await window.Tesseract.createWorker(lang, 1, {
      workerPath:base + 'ocr-worker.js', corePath:base + 'tesseract-core-simd-lstm.js', langPath:base + 'lang',
      gzip:true, cacheMethod:'none', workerBlobURL:false,
      logger:m => { if (progress && m && typeof m.progress === 'number') progress(m.status, m.progress); }
    });
    ocrLang = lang;
  }
  await ocrWorker.setParameters({tessedit_pageseg_mode:psm || '6', preserve_interword_spaces:'1', tessedit_char_whitelist:white || ''});
  const r = await ocrWorker.recognize(canvas);
  return String(r.data.text || '').split(/\r?\n/);
}
const timeCount = lines => lines.reduce((a, l) => a + parseLine(l).times.filter(t => !t.wide).length, 0);
// how much of a timetable a reading gives: rows that have the full number of columns
function tableScore(lines){ const a = analyze(lines); return a.ncols < 3 ? 0 : a.rows.filter(r => r.cols.every(v => v != null)).length * a.ncols; }
async function ocrBest(canvas, progress){
  canvas = clean(deskew(canvas));
  const tries = [
    ['eng', '6', ''],
    ['eng', '6', '0123456789:.-/ ']           // digits only: fewer letters mistaken for numbers
  ];
  let best = [], bestScore = -1;
  for (const [lang, psm, white] of tries) {
    const lines = await ocr(canvas, lang, progress, psm, white);
    const sc = tableScore(lines);
    if (sc > bestScore) { best = lines; bestScore = sc; }
    if (sc >= 28 * 5) break;                  // a month of rows already read well
  }
  return best;
}
async function pdfLines(file, progress){
  const pdfjs = await import(here('vendor/pdf/pdf.min.mjs'));
  pdfjs.GlobalWorkerOptions.workerSrc = here('vendor/pdf/pdf.worker.min.mjs');
  const doc = await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false, useSystemFonts:true}).promise;
  let lines = [];
  for (let n = 1; n <= Math.min(doc.numPages, 3); n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    const items = tc.items.map(x => ({str:x.str, x:x.transform[4], y:x.transform[5], h:Math.abs(x.transform[3]) || x.height}));
    let pl = linesFromItems(items);
    if (timeCount(pl) < 30) {
      // a scanned PDF: draw the page and read it like a photo
      const vp = page.getViewport({scale:Math.min(4, 2600 / page.getViewport({scale:1}).width)});
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({canvasContext:g, viewport:vp}).promise;
      pl = await ocrBest(c, progress);
    }
    lines = lines.concat(pl);
  }
  try { await doc.destroy(); } catch (e) {}
  return lines;
}
async function readFile(file, progress){
  const type = (file.type || '').toLowerCase(), name = (file.name || '').toLowerCase();
  if (type === 'application/pdf' || name.endsWith('.pdf')) return {lines:await pdfLines(file, progress), kind:'pdf'};
  if (type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/.test(name)) return {lines:await ocrBest(await imageToCanvas(file), progress), kind:'image'};
  return {lines:(await file.text()).split(/\r?\n/), kind:'text'};
}

window.SalatiTT = {KEYS, norm, parseLine, chrono, analyze, build, suspects, linesFromItems, readFile, SIMD,
  _test:{align, headerOrder, orientScore}};
})();
