// The living sky behind the Today header, painted on two canvases. app.js says how high the sun is and where the
// sun and the moon stand on the arc; this file paints, behind the arc: the sky's colour from the zenith down to
// the horizon, the glow of sunrise and sunset, the sun with its glare, the moon with its seas and its phase,
// stars and the Milky Way at night, clouds lit from the sun's side, and low hills on the horizon. In front of the
// arc a second canvas, blended as light, holds only the sun's bloom, so the sun still shines when it stands
// behind a prayer's circle (at Maghrib it always does). Clouds and the moon's face are drawn once, from noise,
// and kept as pictures. It also holds the moon's phase, which needs no location.
window.SalatiSky = (() => {
  const SYN = 29.530588853, NEW = Date.UTC(2000, 0, 6, 18, 14);
  // phase 0 new, .25 first quarter, .5 full, .75 last quarter; lit is the lit share of the disc
  const moon = ms => { const ph = (((ms - NEW) / 864e5 / SYN) % 1 + 1) % 1; return {ph, lit:(1 - Math.cos(2*Math.PI*ph))/2}; };
  // the lit part of a moon of radius r centred on 0,0, lit side towards +x (for the small phase icon)
  const moonPath = (r, ph) => {
    const k = Math.cos(2*Math.PI*ph), rx = (Math.abs(k)*r).toFixed(2);
    return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} 0 ${-r}Z`;
  };

  /* ---------- small helpers ---------- */
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v)*f));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a)/(b - a), 0, 1); return t*t*(3 - 2*t); };
  const rng = s => { s = (s % 2147483646) + 1; return () => (s = (s*16807) % 2147483647) / 2147483647; };
  // 2D gradient noise, about -1..1, and a sum of octaves of it
  function noise2(seed){
    const r = rng(seed), p = new Uint8Array(512), q = [];
    for (let i = 0; i < 256; i++) q.push(i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(r()*(i + 1)), t = q[i]; q[i] = q[j]; q[j] = t; }
    for (let i = 0; i < 512; i++) p[i] = q[i & 255];
    const gx = [1, -1, 1, -1, 1, -1, 0, 0], gy = [1, 1, -1, -1, 0, 0, 1, -1];
    return (x, y) => {
      const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
      const u = xf*xf*xf*(xf*(xf*6 - 15) + 10), v = yf*yf*yf*(yf*(yf*6 - 15) + 10);
      const a = p[p[xi] + yi] & 7, b = p[p[xi + 1] + yi] & 7, c = p[p[xi] + yi + 1] & 7, d = p[p[xi + 1] + yi + 1] & 7;
      const n00 = gx[a]*xf + gy[a]*yf, n10 = gx[b]*(xf - 1) + gy[b]*yf, n01 = gx[c]*xf + gy[c]*(yf - 1), n11 = gx[d]*(xf - 1) + gy[d]*(yf - 1);
      const x0 = n00 + u*(n10 - n00), x1 = n01 + u*(n11 - n01);
      return (x0 + v*(x1 - x0))*.9;
    };
  }
  const fbm = (n, x, y, o) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a*n(x, y); t += a; x = x*2.03 + 17.1; y = y*2.03 + 5.3; a *= .5; } return s/t; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* ---------- colours by sun height e: -1 deep night, -.5 Fajr/Isha, 0 sunrise/sunset, 1 noon ---------- */
  // sky: zenith, middle, horizon
  const SKY = [[-1, '#03060f', '#060d1d', '#0b1629'], [-.5, '#061230', '#0d1d44', '#283765'], [-.22, '#122557', '#2f3f7a', '#8d6688'],
    [0, '#203f7a', '#4d6599', '#e99a76'], [.12, '#28528f', '#5683bb', '#efc39d'], [.35, '#2259a0', '#4680c2', '#9fc6ea'], [1, '#1c549c', '#3f7bc1', '#97c2e9']]
    .map(([e, ...c]) => [e, ...c.map(hex)]);
  // clouds: lit side, shaded side, how solid
  const CLOUD = [[-1, '#26324c', '#080e1d', .5], [-.5, '#46557f', '#141b36', .62], [-.22, '#e48892', '#2e2e55', .85],
    [0, '#ffb07c', '#5a4868', .92], [.12, '#ffe2c0', '#82809c', .94], [.35, '#ffffff', '#93a5bf', .94], [1, '#ffffff', '#9fb1c9', .94]]
    .map(([e, a, b, o]) => [e, hex(a), hex(b), o]);
  function at(table, e){
    let i = 0; while (i < table.length - 2 && e > table[i + 1][0]) i++;
    const A = table[i], B = table[i + 1], f = clamp((e - A[0])/(B[0] - A[0]), 0, 1);
    return A.slice(1).map((v, k) => Array.isArray(v) ? mix(v, B[k + 1], f) : v + (B[k + 1] - v)*f);
  }
  const DAWN = hex('#ff9a74'), DUSK = hex('#ff7442'), GOLD = hex('#ffc777'), DARK = [7, 12, 24];
  const SUN_HI = hex('#fffdf4'), SUN_LO = hex('#ff9b50'), GLOW_HI = hex('#fff4d6'), GLOW_LO = hex('#ff7d3c');

  /* ---------- state ---------- */
  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let band = null, cv = null, ctx = null, fx = null, fxc = null, arc = null;
  let W = 0, H = 0, dpr = 1, hz = 0, ax = 0, ay = 0, as = 1;
  let st = {e:.6, morning:true, sun:null, moon:null};
  let sky = SKY[5].slice(1), cl = CLOUD[5].slice(1), glowC = GOLD, glowA = 0, starA = 0, wt = 1, ws = 0, wb = 0;
  let stars = [], milky = null, hills = null, hillKey = '', sizeKey = '', shoot = null, nextShoot = 0;
  let sprites = [], tints = [], tintKey = '', puffs = [], building = false;
  let albedo = null, moonPic = null, moonKey = '';
  let raf = 0, last = 0, running = false, seen = true;
  // arc units (its viewBox is 400 x 178, horizon at 118) to pixels in the band
  const px = u => ax + u*as, py = v => ay + v*as;

  /* ---------- clouds: drawn once from noise, then tinted for the light ---------- */
  // Each cloud is kept as five grey masks: its shape, and how much light reaches each point from above, from
  // the right, from the left and from below (the sun under the horizon lights clouds from underneath). Tinting
  // the shape with the shade colour and the light masks with the light colour gives a cloud lit from the sun.
  const CW = 320, CH = 168;
  function makeCloud(seed){
    const r = rng(seed), N = noise2(seed), base = CH*.8, lumps = [];
    const n = 4 + Math.floor(r()*3);
    for (let i = 0; i < n; i++) {
      const t = (i + .5)/n, big = Math.sin(Math.PI*t), rad = CH*(.14 + .22*big*(.75 + .5*r()));
      lumps.push({x:CW*(.15 + .7*t) + (r() - .5)*CW*.08, y:base - rad*(.45 + .3*r()), r:rad});
    }
    // smaller heads on top of the big ones, as in a heaped cumulus
    for (let i = 0, m = lumps.length; i < m*2; i++) {
      const L = lumps[Math.floor(r()*m)], a = -Math.PI*(.15 + .7*r());
      lumps.push({x:L.x + Math.cos(a)*L.r*.72, y:L.y + Math.sin(a)*L.r*.72, r:L.r*(.38 + .25*r())});
    }
    const D = new Float32Array(CW*CH);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      let s = -1;
      for (const L of lumps) { const dx = (x - L.x)/L.r, dy = (y - L.y)/L.r, d = 1 - dx*dx - dy*dy; if (d > s) s = d; }
      const b = base + fbm(N, x/40 + 20, 3, 3)*CH*.08;                   // a flattish, ragged underside
      if (y > b - CH*.05) s -= Math.pow((y - b + CH*.05)/(CH*.16), 2);
      const f = fbm(N, x/24, y/24, 6), w = fbm(N, x/9 + 50, y/9, 3);
      const d = s*1.2 + f*(.62 - .25*clamp(s, 0, 1)) + w*.07 - .04;
      D[y*CW + x] = d > 0 ? Math.min(1, d*2) : 0;
    }
    const out = [0, 1, 2, 3, 4].map(() => canvas(CW, CH)), img = out.map(c => c.getContext('2d').createImageData(CW, CH));
    const ray = (x, y, dx, dy) => { let acc = 0; for (let k = 1; k <= 12; k++) { const X = Math.round(x + dx*k), Y = Math.round(y + dy*k); if (X < 0 || Y < 0 || X >= CW || Y >= CH) break; acc += D[Y*CW + X]; } return acc; };
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const i = y*CW + x, d = D[i];
      if (!d) continue;
      // thin edges let light through; the underside is in the cloud's own shadow
      const a = smooth(0, .3 + .55*smooth(base - CH*.3, base + CH*.05, y), d), edge = 1 - smooth(.15, .7, d), under = 1 - .35*smooth(base - CH*.32, base, y);
      const lit = acc => .18 + .82*Math.max(Math.exp(-acc*.5), edge*.55);
      const v = [a, a*lit(ray(x, y, 0, -3.6))*under, a*lit(ray(x, y, 3.6, -1.3))*(.8 + .2*under),
        a*lit(ray(x, y, -3.6, -1.3))*(.8 + .2*under), a*lit(ray(x, y, .6, 3.6))*(1.15 - .5*under)];
      for (let k = 0; k < 5; k++) { const o = i*4, D4 = img[k].data; D4[o] = D4[o + 1] = D4[o + 2] = 255; D4[o + 3] = Math.round(clamp(v[k], 0, 1)*255); }
    }
    out.forEach((c, k) => c.getContext('2d').putImageData(img[k], 0, 0));
    return out;
  }
  // a few clouds are made in turn after the page has settled, so they never hold up the start
  function build(){
    if (building || sprites.length >= 4) return;
    building = true;
    const step = () => {
      sprites.push(makeCloud(11 + 17*sprites.length));
      tintKey = '';
      if (sprites.length < 4) setTimeout(step, 30); else building = false;
      kick(true);
    };
    setTimeout(step, 120);
  }
  function tint(){
    const key = cl[0].join() + cl[1].join() + sprites.length;
    if (key === tintKey) return;
    tintKey = key;
    tints = sprites.map(sp => sp.map((m, k) => {
      const c = canvas(CW, CH), g = c.getContext('2d');
      g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-in';
      g.fillStyle = rgba(k ? cl[0] : cl[1], 1); g.fillRect(0, 0, CW, CH);
      return c;
    }));
  }
  // where the clouds sit: sprite, left edge and height as shares of the band and of the sky above the horizon,
  // width as a share of the band, drift in px a second, how solid, mirrored
  const LAYOUT = [[0, -.08, .13, .66, 2.2, .62, 0], [1, .6, .2, .58, 2.8, .7, 1], [2, .22, .5, .44, 3.6, .85, 0],
    [3, .78, .6, .34, 4.3, .9, 1], [1, -.04, .74, .27, 5, .9, 0], [0, .5, .83, .2, 5.6, .85, 1]];
  function layout(){
    puffs = LAYOUT.map(([s, x, y, w, v, a, m]) => {
      const cw = Math.min(W*w, 520*w/.66), ch = cw*CH/CW;
      return {s, x0:x*W, y:Math.min(hz*y, hz - ch*.45) - ch*.62, w:cw, h:ch, v, a, m};
    });
  }

  /* ---------- the moon's face: seas, bright craters, then lit for the phase ---------- */
  const MS = 112;
  // the large dark seas as seen from the north, in units of the moon's radius: x, y, half-width, half-height
  const MARIA = [[-.38, -.43, .3, .25], [.19, -.41, .17, .15], [.33, -.07, .21, .18], [.69, -.3, .12, .14], [.55, .17, .14, .17],
    [.4, .33, .1, .09], [-.63, .02, .23, .45], [-.18, .46, .17, .12], [-.5, .46, .1, .09], [.02, -.74, .42, .07], [-.03, .1, .12, .12]];
  const CRATERS = [[-.1, .78, .05, .32], [-.3, .1, .04, .22], [-.55, .07, .03, .16], [-.69, -.22, .03, .26], [.55, -.62, .03, .12], [.08, .52, .03, .1]];
  function makeAlbedo(){
    const N = noise2(5), a = new Float32Array(MS*MS);
    for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) {
      const u = (x + .5)/MS*2 - 1, v = (y + .5)/MS*2 - 1;
      if (u*u + v*v > 1) continue;
      let m = -1;
      for (const [mx, my, rx, ry] of MARIA) { const d = 1 - ((u - mx)/rx)**2 - ((v - my)/ry)**2; if (d > m) m = d; }
      m = smooth(-.25, .3, m + fbm(N, u*4, v*4, 3)*.55);
      let al = .9 - .36*m + fbm(N, u*13 + 9, v*13, 3)*.07;
      for (const [cx, cy, r, b] of CRATERS) { const d = Math.hypot(u - cx, v - cy); al += b*Math.exp(-((d/r)**2)); }
      // Tycho's rays
      const tu = u + .1, tv = v - .78, td = Math.hypot(tu, tv), ta = Math.atan2(tv, tu);
      al += .06*Math.pow(Math.abs(Math.sin(ta*7 + 1.3)), 16)*Math.exp(-td*1.6)*(td > .06 ? 1 : 0);
      a[y*MS + x] = clamp(al, .35, 1.1);
    }
    return a;
  }
  // the face, north up, lit from the direction ang (degrees, screen axes); lit is the lit share, as from moon()
  function makeMoonPic(lit, ang){
    albedo = albedo || makeAlbedo();
    const c = canvas(MS, MS), g = c.getContext('2d'), img = g.createImageData(MS, MS);
    const al = Math.acos(clamp(1 - 2*lit, -1, 1)), th = ang*Math.PI/180, earth = .05*(1 - lit) + .012;
    const Lx = Math.sin(al)*Math.cos(th), Ly = Math.sin(al)*Math.sin(th), Lz = -Math.cos(al);
    for (let y = 0; y < MS; y++) for (let x = 0; x < MS; x++) {
      const u = (x + .5)/MS*2 - 1, v = (y + .5)/MS*2 - 1, rr = u*u + v*v;
      if (rr > 1) continue;
      const nz = Math.sqrt(1 - rr), mu0 = u*Lx + v*Ly + nz*Lz, A = albedo[y*MS + x];
      // the moon's dust scatters light back the way it came, so the full moon looks flat, not like a ball
      const b = mu0 > 0 ? Math.min(1.25, 2*mu0/(mu0 + nz + .02)) * smooth(0, .07, mu0) : 0;
      const o = (y*MS + x)*4;
      img.data[o] = Math.min(255, A*(246*b + 120*earth*4));
      img.data[o + 1] = Math.min(255, A*(240*b + 134*earth*4));
      img.data[o + 2] = Math.min(255, A*(226*b + 160*earth*4));
      img.data[o + 3] = Math.round(255*(1 - smooth(.94, 1, Math.sqrt(rr))));
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  /* ---------- stars, Milky Way, hills ---------- */
  function makeStars(){
    const r = rng(7), n = clamp(Math.round(W*hz/700), 60, 260), out = [];
    for (let i = 0; i < n; i++) {
      const m = Math.pow(r(), 3.2), t = r();
      out.push({x:r()*W, y:Math.pow(r(), 1.25)*(hz - 6), r:.35 + m*1.35, b:.35 + .65*m, w:.5 + r()*2.2, p:r()*6.3,
        c:t < .18 ? [190, 210, 255] : t > .9 ? [255, 226, 190] : [255, 255, 255]});
    }
    return out;
  }
  function makeMilky(){
    const s = 2, w = Math.ceil(W/s), h = Math.ceil(hz/s);
    if (w < 2 || h < 2) return null;
    const c = canvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), N = noise2(23), r = rng(31);
    // a band from low on one side to high on the other
    const x0 = w*.08, y0 = h*1.05, x1 = w*.95, y1 = -h*.15, L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0)/L, ny = (x1 - x0)/L;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = ((x - x0)*nx + (y - y0)*ny)/(Math.min(w, 260)*.16);
      const band = Math.exp(-d*d), f = fbm(N, x/22, y/22, 4), dust = smooth(.05, .35, fbm(N, x/14 + 40, y/14, 3))*Math.exp(-d*d*4);
      const v = band*clamp(.45 + f*.9, 0, 1)*(1 - .65*dust);
      const o = (y*w + x)*4;
      img.data[o] = 205; img.data[o + 1] = 214; img.data[o + 2] = 255; img.data[o + 3] = Math.round(255*clamp(v, 0, 1)*.5);
    }
    g.putImageData(img, 0, 0);
    // fine stars crowding the band
    g.fillStyle = '#fff';
    for (let i = 0; i < w*h/90; i++) {
      const t = r(), off = (r() + r() + r() - 1.5)*Math.min(w, 260)*.12, x = x0 + (x1 - x0)*t + nx*off, y = y0 + (y1 - y0)*t + ny*off;
      if (x < 0 || y < 0 || x > w || y > h) continue;
      g.globalAlpha = .25 + r()*.5; g.fillRect(x, y, .6, .6);
    }
    return c;
  }
  // two low ridges on the horizon, hazy blue by day, dark at night, warm-lit at sunrise and sunset
  function makeHills(){
    const key = [W, H, hz, sky[2].join(), glowA.toFixed(2)].join();
    if (key === hillKey && hills) return hills;
    hillKey = key;
    const h = Math.ceil(H - hz + 18), c = canvas(Math.ceil(W*dpr), Math.ceil(h*dpr)), g = c.getContext('2d'), N = noise2(41);
    g.scale(dpr, dpr);
    const top = 18, far = mix(mix(sky[2], DARK, .42), glowC, glowA*.3), near = mix(sky[2], DARK, .78), ground = mix(sky[2], DARK, .9);
    const ridge = (amp, sc, off, col, bottomCol) => {
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= W + 4; x += 4) g.lineTo(x, top - amp*(.35 + .65*(fbm(N, x/sc + off, off, 4)*.5 + .5)));
      g.lineTo(W, h); g.closePath();
      const gr = g.createLinearGradient(0, top - amp, 0, h); gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(1, rgba(bottomCol, 1));
      g.fillStyle = gr; g.fill();
    };
    ridge(12, 80, 3.7, far, mix(far, ground, .55));
    ridge(5, 55, 9.1, near, ground);
    return (hills = c);
  }

  function geometry(){
    if (!band) return;
    const b = band.getBoundingClientRect();
    W = Math.max(1, b.width); H = Math.max(1, b.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [cv, fx]) if (c && (c.width !== Math.round(W*dpr) || c.height !== Math.round(H*dpr))) { c.width = Math.round(W*dpr); c.height = Math.round(H*dpr); }
    const a = arc.getBoundingClientRect();
    as = a.width ? a.width/400 : W/400; ax = a.width ? a.left - b.left : 0; ay = a.width ? a.top - b.top : H - 178*as;
    hz = py(118);
    const key = [W, H, hz, dpr].join();
    if (key !== sizeKey) { sizeKey = key; stars = makeStars(); milky = null; hillKey = ''; backKey = ''; layout(); }
    makeHills();
  }

  /* ---------- painting ---------- */
  function sunAt(){
    if (!st.sun) return null;
    const x = px(st.sun.x), y = py(st.sun.y);
    return {x, y, up:clamp(1 - (y - hz)/14, 0, 1)};   // up: 1 above the horizon, 0 once well below it
  }
  function paintSun(g, s){
    const low = st.e > 0 ? clamp(1 - st.e/.32, 0, 1) : 1, glow = mix(GLOW_HI, GLOW_LO, low), disc = mix(SUN_HI, SUN_LO, Math.pow(low, 1.6));
    g.save(); g.globalCompositeOperation = 'screen';
    // glare in the air all round the sun, wider and warmer when it is low
    const R = Math.min(W, 560)*(.42 + .3*low), A = (.55 + .2*low)*s.up;
    let rg = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
    rg.addColorStop(0, rgba(glow, .62*A)); rg.addColorStop(.07, rgba(glow, .4*A)); rg.addColorStop(.22, rgba(glow, .15*A)); rg.addColorStop(.55, rgba(glow, .04*A)); rg.addColorStop(1, rgba(glow, 0));
    g.fillStyle = rg; g.fillRect(s.x - R, s.y - R, 2*R, 2*R);
    // the faint 22° ring round a high sun
    if (st.e > .3) {
      const k = smooth(.3, .7, st.e)*s.up, Rr = 86;
      rg = g.createRadialGradient(s.x, s.y, Rr*.78, s.x, s.y, Rr);
      rg.addColorStop(0, 'rgba(255,255,255,0)'); rg.addColorStop(.55, `rgba(255,150,120,${.05*k})`); rg.addColorStop(.72, `rgba(255,236,190,${.06*k})`);
      rg.addColorStop(.88, `rgba(150,185,255,${.05*k})`); rg.addColorStop(1, 'rgba(150,185,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(s.x, s.y, Rr, 0, 7); g.fill();
    }
    g.restore();
    // the disc, white-hot by day, orange near the horizon
    const r = 8.5;
    rg = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r*1.3);
    rg.addColorStop(0, rgba([255, 255, 252], 1)); rg.addColorStop(.5, rgba(disc, 1)); rg.addColorStop(.77, rgba(disc, .95)); rg.addColorStop(1, rgba(disc, 0));
    g.fillStyle = rg; g.beginPath(); g.arc(s.x, s.y, r*1.3, 0, 7); g.fill();
  }
  function paintBloom(){
    if (!fxc) return;
    fxc.setTransform(1, 0, 0, 1, 0, 0); fxc.clearRect(0, 0, fx.width, fx.height);
    const s = sunAt();
    if (!s || s.up <= 0) return;
    fxc.setTransform(dpr, 0, 0, dpr, 0, 0);
    const low = st.e > 0 ? clamp(1 - st.e/.32, 0, 1) : 1, glow = mix(GLOW_HI, GLOW_LO, low), k = s.up, R = 44 + 14*low;
    const rg = fxc.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
    rg.addColorStop(0, rgba([255, 252, 240], .9*k)); rg.addColorStop(.18, rgba(glow, .6*k)); rg.addColorStop(.45, rgba(glow, .2*k)); rg.addColorStop(1, rgba(glow, 0));
    fxc.fillStyle = rg; fxc.fillRect(s.x - R, s.y - R, 2*R, 2*R);
    // a few soft streaks of glare
    fxc.save(); fxc.translate(s.x, s.y); fxc.globalAlpha = .22*k;
    for (let i = 0; i < 6; i++) {
      fxc.rotate(Math.PI/3);
      const lg = fxc.createLinearGradient(0, 0, R*1.5, 0); lg.addColorStop(0, rgba(glow, .9)); lg.addColorStop(1, rgba(glow, 0));
      fxc.fillStyle = lg; fxc.beginPath(); fxc.moveTo(0, -1.2); fxc.lineTo(R*1.5, 0); fxc.lineTo(0, 1.2); fxc.fill();
    }
    fxc.restore();
  }
  function paintMoon(g){
    const m = st.moon;
    if (!m || m.lit < .015) return;
    const x = px(m.x), y = py(m.y), r = 15*as/.9, vis = m.vis;
    if (y - r > hz) return;
    const key = m.lit.toFixed(3) + ':' + Math.round(m.ang/2);
    if (key !== moonKey) { moonPic = makeMoonPic(m.lit, m.ang); moonKey = key; }
    g.save(); g.globalCompositeOperation = 'screen';
    const R = r*6, a = (.1 + .45*m.lit)*vis*vis*(.35 + .65*starA);
    const rg = g.createRadialGradient(x, y, r*.8, x, y, R);
    rg.addColorStop(0, `rgba(215,225,255,${a})`); rg.addColorStop(.25, `rgba(190,205,245,${a*.35})`); rg.addColorStop(1, 'rgba(190,205,245,0)');
    g.fillStyle = rg; g.fillRect(x - R, y - R, 2*R, 2*R);
    g.restore();
    if (starA > .05) { g.fillStyle = rgba(sky[0], starA*.9); g.beginPath(); g.arc(x, y, r*.97, 0, 7); g.fill(); }
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = vis;
    g.drawImage(moonPic, x - r, y - r, 2*r, 2*r); g.restore();
  }
  function paintClouds(g, t, s){
    if (!sprites.length) return;
    tint();
    const op = cl[2];
    for (let i = 0; i < puffs.length; i++) {
      const c = puffs[i], tc = tints[c.s % tints.length];
      if (!tc) continue;
      const span = W + c.w*1.2, x = ((c.x0 + t*c.v) % span + span) % span - c.w*.6, cx = x + c.w/2;
      // light from above, or from the sun's side when it is low
      const right = s ? s.x > cx : st.morning, side = c.m ? (right ? 3 : 2) : (right ? 2 : 3);
      g.save(); g.translate(x + (c.m ? c.w : 0), c.y); g.scale(c.m ? -1 : 1, 1);
      g.globalAlpha = op*c.a; g.drawImage(tc[0], 0, 0, c.w, c.h);
      if (wt > .01) { g.globalAlpha = op*c.a*wt; g.drawImage(tc[1], 0, 0, c.w, c.h); }
      if (ws > .01) { g.globalAlpha = op*c.a*ws; g.drawImage(tc[side], 0, 0, c.w, c.h); }
      if (wb > .01) { g.globalAlpha = op*c.a*wb; g.drawImage(tc[4], 0, 0, c.w, c.h); }
      g.restore();
    }
  }
  // Everything behind the clouds changes only when the sun or moon moves (once a minute), so it is drawn once
  // into its own canvas and copied each frame; only the clouds, the twinkle and the shooting stars move.
  let back = null, backKey = '';
  function paintBack(s){
    const m = st.moon, sn = st.sun;
    const key = [cv.width, cv.height, hz, document.documentElement.dir, st.e, st.morning, sn && sn.x, sn && sn.y, m && [m.x, m.y, m.lit, m.ang, m.vis].join()].join('|');
    if (back && key === backKey) return back;
    backKey = key;
    if (!back || back.width !== cv.width || back.height !== cv.height) back = canvas(cv.width, cv.height);
    const g = back.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sky
    const gr = g.createLinearGradient(0, 0, 0, hz);
    gr.addColorStop(0, rgba(sky[0], 1)); gr.addColorStop(.55, rgba(sky[1], 1)); gr.addColorStop(1, rgba(sky[2], 1));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // night: Milky Way and stars
    if (starA > .01) {
      const moonLight = m ? m.lit*m.vis : 0;
      if (starA > .3) {
        milky = milky || makeMilky();
        if (milky) { g.globalAlpha = (starA - .3)/.7*(1 - .7*moonLight); g.drawImage(milky, 0, 0, W, hz); g.globalAlpha = 1; }
      }
      for (const p of stars) {
        const a = starA*p.b*.85*(1 - .5*moonLight*(1 - p.b));
        if (a <= .03) continue;
        g.fillStyle = rgba(p.c, a); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
      }
    }
    // sunrise / sunset glow along the horizon, centred under the sun
    if (glowA > .01) {
      const gx = s ? s.x : (st.morning === (document.documentElement.dir !== 'rtl') ? W*.1 : W*.9), R = W*.9;
      g.save(); g.globalCompositeOperation = 'screen'; g.translate(gx, hz); g.scale(1, .42);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, R);
      rg.addColorStop(0, rgba(glowC, glowA)); rg.addColorStop(.35, rgba(glowC, glowA*.45)); rg.addColorStop(.7, rgba(glowC, glowA*.12)); rg.addColorStop(1, rgba(glowC, 0));
      g.fillStyle = rg; g.fillRect(-R, -R, 2*R, 2*R); g.restore();
    }
    if (s) paintSun(g, s);
    paintMoon(g);
    return back;
  }
  // the brighter stars flicker a little on top of the still ones, but not through the moon
  function twinkle(g, t){
    const m = st.moon, mx = m ? px(m.x) : -1e3, my = m ? py(m.y) : -1e3, mr = 17*as/.9;
    for (const p of stars) {
      if (p.b < .45) continue;
      const a = starA*p.b*.3*Math.sin(t*p.w + p.p);
      if (Math.abs(a) <= .02 || Math.hypot(p.x - mx, p.y - my) < mr) continue;
      if (a > 0) { g.fillStyle = rgba(p.c, a); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
      else { g.fillStyle = rgba(sky[0], -a*.8); g.beginPath(); g.arc(p.x, p.y, p.r + .3, 0, 7); g.fill(); }
    }
  }
  function paint(ts){
    if (!ctx) return;
    const calm = still(), t = calm ? 0 : ts/1000, s = sunAt();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(paintBack(s), 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!calm && starA > .3) twinkle(ctx, t);
    paintClouds(ctx, t, s);
    // a shooting star now and then, deep in the night
    if (!calm && starA > .8) {
      if (!shoot && t > nextShoot) {
        if (nextShoot) { const r = Math.random(), dir = r < .5 ? 1 : -1; shoot = {x:W*(.15 + Math.random()*.7), y:hz*(.06 + Math.random()*.35), dx:dir*Math.cos(.5), dy:Math.sin(.5), t0:t, len:60 + Math.random()*40}; }
        nextShoot = t + 9 + Math.random()*16;
      }
      if (shoot) {
        const k = (t - shoot.t0)/.8;
        if (k >= 1) shoot = null;
        else {
          const d = k*300, hx = shoot.x + shoot.dx*d, hy = shoot.y + shoot.dy*d, a = Math.sin(Math.PI*k);
          const lg = ctx.createLinearGradient(hx, hy, hx - shoot.dx*shoot.len, hy - shoot.dy*shoot.len);
          lg.addColorStop(0, `rgba(255,255,255,${.85*a})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = lg; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - shoot.dx*shoot.len, hy - shoot.dy*shoot.len); ctx.stroke();
        }
      }
    } else shoot = null;
    // hills and ground in front of everything that has set
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(hills || makeHills(), 0, Math.round((hz - 18)*dpr));
    // a little shade at the very top keeps the white header text clear on a bright sky
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shade = .1 + .12*clamp(st.e, 0, 1);
    const sg = ctx.createLinearGradient(0, 0, 0, Math.min(H*.4, 170));
    sg.addColorStop(0, `rgba(0,10,30,${shade})`); sg.addColorStop(1, 'rgba(0,10,30,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, Math.min(H*.4, 170));
  }

  function loop(ts){
    raf = 0;
    if (!running || !seen || document.hidden) return;
    if (ts - last > 45) { last = ts; paint(ts); }   // about 20 frames a second: the sky moves slowly
    raf = requestAnimationFrame(loop);
  }
  function kick(force){
    if (!ctx) return;
    if (still() || force === true) paint(performance.now());
    if (!still() && running && seen && !raf && !document.hidden) raf = requestAnimationFrame(loop);
  }

  // From app.js: e = sun height, morning = before noon, sun = {x, y} on the arc (its units) or null,
  // moon = {x, y, lit, ang (degrees towards the sun), vis (0-1)} or null when it is down.
  function set(s){
    st = s;
    sky = at(SKY, s.e);
    cl = at(CLOUD, s.e);
    if (band) band.style.background = `linear-gradient(180deg,${rgba(sky[0], 1)},${rgba(sky[1], 1)} 55%,${rgba(sky[2], 1)})`;
    glowA = .62*Math.exp(-Math.pow((s.e + .04)/.2, 2)) + .18*Math.exp(-Math.pow((s.e + .3)/.15, 2));
    glowC = mix(s.morning ? DAWN : DUSK, GOLD, clamp((s.e + .05)/.25, 0, 1));
    starA = clamp((-s.e - .18)/.32, 0, 1);
    // clouds lit from above by day, from the side when the sun is low, from below just after it has set
    wb = s.e < .03 ? smooth(.03, -.1, s.e)*clamp((s.e + .45)/.2, 0, 1) : 0;
    ws = clamp(1 - (s.e - .03)/.3, 0, 1)*(1 - wb)*clamp((s.e + .3)/.2, 0, 1);
    wt = clamp(1 - ws - wb, 0, 1);
    geometry(); paintBloom(); kick(true);
  }
  function mount(b, c, a, f){
    band = b; cv = c; arc = a; fx = f || null;
    ctx = c.getContext && c.getContext('2d');
    fxc = fx && fx.getContext ? fx.getContext('2d') : null;
    if (!ctx) return;
    if (window.ResizeObserver) new ResizeObserver(() => { geometry(); paintBloom(); kick(true); }).observe(band);
    if (window.IntersectionObserver) new IntersectionObserver(es => { seen = es[0].isIntersecting; kick(); }).observe(band);
    document.addEventListener('visibilitychange', () => kick());
    geometry();
    build();
  }
  function run(on){ running = on; if (on) kick(true); }
  // for tests: where things are drawn, in pixels of the band, and whether the clouds are ready
  const info = () => { const s = sunAt(); return {sun:s && {x:s.x, y:s.y, up:s.up}, moon:st.moon && {x:px(st.moon.x), y:py(st.moon.y)}, hz, clouds:sprites.length, W, H}; };
  return {mount, set, run, moon, moonPath, info};
})();
