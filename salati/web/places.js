// The world's places for the location search: data/places.txt, built from GeoNames (CC BY 4.0) by
// scripts/build_places.py. About 70,000 cities and towns of 5,000 people or more, most populous first,
// with Arabic names where GeoNames has them, the region and the IANA time zone. Read on the phone only.
window.SalatiPlaces = (() => {
  let data = null, loading = null;
  const LAT = {'ø':'o', 'æ':'ae', 'œ':'oe', 'ß':'ss', 'ł':'l', 'đ':'d', 'ı':'i', 'þ':'th', 'ð':'d', '’':"'", '‘':"'", 'ʼ':"'"};
  // Latin: lower case, accents off (Tromsø, Tromso and tromso are the same); Arabic: no diacritics or tatweel,
  // one alef, ة as ه, ى as ي, Eastern digits as 0-9
  const latin = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[øæœßłđıþð’‘ʼ]/g, c => LAT[c]).replace(/[-'.]/g, ' ').replace(/\s+/g, ' ').trim();
  const arabic = s => s.replace(/[ً-ْـٰ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  const isAr = s => /[؀-ۿ]/.test(s);
  // a few English names people type that GeoNames spells otherwise
  // and in Arabic, the short names of the two holy cities (after the folding above)
  const AR_ALIAS = {'مكه':'مكه المكرمه', 'المدينه':'المدينه المنوره'};
  const ALIAS = {mecca:'makkah', medina:'madinah', munchen:'munich', koln:'cologne', goteborg:'gothenburg', kobenhavn:'copenhagen', wien:'vienna', moskva:'moscow', roma:'rome', praha:'prague', warszawa:'warsaw', lisboa:'lisbon', bruxelles:'brussels'};

  function parse(text){
    const lines = text.split('\n');
    if (!/^#salati-places /.test(lines[0] || '')) throw new Error('places');
    const tz = lines[1].split('|'), rg = lines[2].split('|').map(x => x.slice(x.indexOf('=') + 1));
    const n = lines.length - 3, d = {tz, rg, name:[], ar:[], cc:[], r:[], lat:new Float32Array(n), lng:new Float32Array(n), z:new Uint16Array(n), kl:[], ka:[]};
    let i = 0;
    for (let j = 3; j < lines.length; j++) {
      const p = lines[j].split('\t');
      if (p.length < 7) continue;
      d.name.push(p[0]); d.ar.push(p[1]); d.cc.push(p[2]); d.r.push(p[3] === '' ? -1 : +p[3]);
      d.lat[i] = +p[4]; d.lng[i] = +p[5]; d.z[i] = +p[6];
      d.kl.push(' ' + latin(p[0])); d.ka.push(p[1] ? ' ' + arabic(p[1]) : '');
      i++;
    }
    d.n = i;
    return d;
  }
  function load(url){
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch(url || 'data/places.txt').then(r => { if (!r.ok) throw new Error('places ' + r.status); return r.text(); })
      .then(t => (data = parse(t))).catch(e => { loading = null; throw e; });
    return loading;
  }
  const item = i => ({i, name:data.name[i], ar:data.ar[i], cc:data.cc[i], region:data.r[i] < 0 ? '' : data.rg[data.r[i]],
    lat:Math.round(data.lat[i]*1000)/1000, lng:Math.round(data.lng[i]*1000)/1000, tz:data.tz[data.z[i]]});

  // best first: whole name, then the start of the name, then the start of a later word; bigger places first
  function search(q, limit = 8){
    if (!data) return [];
    let [place, where] = String(q).split(/[,،]/);
    const ar = isAr(place);
    let k = ar ? arabic(place) : latin(place);
    if (!ar && ALIAS[k]) k = ALIAS[k];
    if (ar && AR_ALIAS[k]) k = AR_ALIAS[k];
    if (!k) return [];
    const w = where ? (isAr(where) ? arabic(where) : latin(where)) : '';
    const keys = ar ? data.ka : data.kl, hits = [[], [], []];
    for (let i = 0; i < data.n && hits[0].length < limit; i++) {
      const s = keys[i];
      if (!s) continue;
      const at = s.indexOf(' ' + k);
      if (at < 0) continue;
      if (w && !matchesWhere(i, w)) continue;
      const tier = at === 0 && s.length === k.length + 1 ? 0 : at === 0 ? 1 : 2;
      if (hits[tier].length < limit) hits[tier].push(i);
    }
    return hits.flat().slice(0, limit).map(item);
  }
  let regionNames = null;
  function matchesWhere(i, w){
    const r = data.r[i] < 0 ? '' : data.rg[data.r[i]];
    if (latin(r).includes(w) || data.cc[i].toLowerCase() === w) return true;
    const cn = countryName(data.cc[i], isAr(w) ? 'ar' : 'en');
    return (isAr(w) ? arabic(cn) : latin(cn)).includes(w);
  }
  function countryName(cc, lang){
    try { regionNames = regionNames || {}; regionNames[lang] = regionNames[lang] || new Intl.DisplayNames([lang], {type:'region'}); return regionNames[lang].of(cc) || cc; }
    catch (e) { return cc; }
  }
  // the nearest listed place to a point, for the time zone and name of a GPS or typed position
  function nearest(lat, lng){
    if (!data) return null;
    const c = Math.cos(lat*Math.PI/180);
    let best = -1, bd = Infinity;
    for (let i = 0; i < data.n; i++) {
      let dl = Math.abs(data.lng[i] - lng); if (dl > 180) dl = 360 - dl;
      const dx = dl*c, dy = data.lat[i] - lat, d = dx*dx + dy*dy;
      if (d < bd) { bd = d; best = i; }
    }
    return best < 0 ? null : Object.assign(item(best), {km:Math.round(Math.sqrt(bd)*111.2)});
  }
  return {load, search, nearest, countryName, loaded:() => !!data, _norm:{latin, arabic}};
})();
