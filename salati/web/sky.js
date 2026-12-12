// The living sky behind the Today header. app.js says how high the sun is and where the horizon and the sun
// sit on screen; this file paints the sky colour, the glow on the horizon at sunrise and sunset, twinkling stars
// and the odd shooting star at night, and slow clouds. It also holds the moon's phase, which needs no location.
window.SalatiSky = (() => {
  const SYN = 29.530588853, NEW = Date.UTC(2000, 0, 6, 18, 14);
  // phase 0 new, .25 first quarter, .5 full, .75 last quarter; lit is the lit share of the disc
  const moon = ms => { const ph = (((ms - NEW) / 864e5 / SYN) % 1 + 1) % 1; return {ph, lit:(1 - Math.cos(2*Math.PI*ph))/2}; };
  // the lit part of a moon of radius r centred on 0,0, lit side towards +x
  const moonPath = (r, ph) => {
    const k = Math.cos(2*Math.PI*ph), rx = (Math.abs(k)*r).toFixed(2);
    return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} 0 ${-r}Z`;
  };

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, f) => a.map((v, i) => Math.round(v + (b[i] - v)*f));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // sky colour, top and bottom, by sun height e: -1 deep night, -.5 Fajr/Isha, 0 sunrise/sunset, 1 noon
  const KEYS = [[-1, '#040a18', '#0b1a30'], [-.5, '#0b1633', '#1d2a55'], [-.2, '#182850', '#4a3868'],
    [0, '#1f4266', '#5b4a66'], [.15, '#1a5470', '#3f6470'], [.4, '#0c5262', '#18707b'], [1, '#0b566a', '#1a7884']]
    .map(([e, a, b]) => [e, hex(a), hex(b)]);
  function cols(e){
    let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++;
    const [e0, t0, b0] = KEYS[i], [e1, t1, b1] = KEYS[i + 1], f = clamp((e - e0)/(e1 - e0), 0, 1);
    return [mix(t0, t1, f), mix(b0, b1, f)];
  }
  const GOLD = hex('#ffc46b'), DAWN = hex('#ff9d7a'), DUSK = hex('#ff7d4d'), NIGHTC = hex('#8ea2c8'), WHITE = [255, 255, 255];

  const still = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let band = null, cv = null, arc = null, ctx = null, W = 0, H = 0, dpr = 1, hz = 0, sx = null;
  let st = {e:.6, morning:true, sx:null}, glowC = GOLD, glowA = 0, starA = 0, cloudC = WHITE, cloudA = .1;
  let stars = [], clouds = [], sprite = null, tinted = null, tintKey = '', shoot = null, nextShoot = 0;
  let raf = 0, last = 0, running = false, seen = true;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function geometry(){
    if (!band) return;
    const b = band.getBoundingClientRect();
    W = Math.max(1, b.width); H = Math.max(1, b.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W*dpr) || cv.height !== Math.round(H*dpr)) { cv.width = Math.round(W*dpr); cv.height = Math.round(H*dpr); }
    const a = arc.getBoundingClientRect();
    hz = a.height ? a.top - b.top + 118/178*a.height : H*.72;
    sx = st.sx == null ? null : a.left - b.left + st.sx/400*a.width;
    seed = 7; stars = [];
    const n = Math.min(120, Math.round(W*hz/1900));
    for (let i = 0; i < n; i++) stars.push({x:rnd()*W, y:Math.pow(rnd(), 1.35)*(hz - 10), r:.45 + rnd()*.9 + (rnd() < .08 ? .6 : 0), w:.6 + rnd()*1.8, p:rnd()*6.3});
    clouds = [];
    for (let i = 0; i < 5; i++) clouds.push({x:rnd()*(W + 220) - 110, y:H*.06 + rnd()*Math.max(10, hz*.62), s:.55 + rnd()*.6, v:3 + rnd()*5});
  }
  // one soft cloud, drawn once and tinted when the light changes
  function makeSprite(){
    const c = document.createElement('canvas'); c.width = 320; c.height = 120;
    const g = c.getContext('2d');
    for (const [x, y, r] of [[95, 72, 44], [150, 54, 52], [210, 70, 42], [250, 82, 30], [60, 86, 28], [175, 88, 40]]) {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,.9)'); rg.addColorStop(.6, 'rgba(255,255,255,.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    return c;
  }
  function tint(){
    const key = cloudC.join();
    if (key === tintKey && tinted) return tinted;
    sprite = sprite || makeSprite();
    const c = document.createElement('canvas'); c.width = sprite.width; c.height = sprite.height;
    const g = c.getContext('2d');
    g.drawImage(sprite, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rgba(cloudC, 1); g.fillRect(0, 0, c.width, c.height);
    tintKey = key; return (tinted = c);
  }

  function paint(ts){
    if (!ctx) return;
    const t = ts / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // the ground below the horizon is a little darker, which also keeps the prayer names easy to read
    const gr = ctx.createLinearGradient(0, hz, 0, H);
    gr.addColorStop(0, 'rgba(0,0,0,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.2)');
    ctx.fillStyle = gr; ctx.fillRect(0, hz, W, H - hz);
    // sunrise / sunset glow, centred where the sun meets the horizon
    if (glowA > .01) {
      const gx = sx == null ? (st.morning ? W*.85 : W*.15) : sx, R = W*.75;
      ctx.save(); ctx.translate(gx, hz - 4); ctx.scale(1, .55);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      rg.addColorStop(0, rgba(glowC, glowA)); rg.addColorStop(.45, rgba(glowC, glowA*.35)); rg.addColorStop(1, rgba(glowC, 0));
      ctx.fillStyle = rg; ctx.fillRect(-R, -R, 2*R, 2*R); ctx.restore();
    }
    // stars, above the horizon only
    if (starA > .01) {
      ctx.fillStyle = '#fff';
      for (const s of stars) {
        const a = starA * (still() ? .8 : .55 + .45*Math.sin(t*s.w + s.p));
        if (a <= .02) continue;
        ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // clouds drift slowly across and come round again
    if (cloudA > .01) {
      const sp = tint();
      ctx.globalAlpha = cloudA;
      for (const c of clouds) {
        const w = 160*c.s, h = 60*c.s, span = W + w + 40;
        const x = ((c.x + (still() ? 0 : t*c.v)) % span + span) % span - w - 20;
        ctx.drawImage(sp, x, c.y - h/2, w, h);
      }
      ctx.globalAlpha = 1;
    }
    // now and then a shooting star at night
    if (!still() && starA > .7) {
      if (!shoot && t > nextShoot) {
        if (nextShoot) {
          const dir = rnd() < .5 ? 1 : -1;
          shoot = {x:W*(.15 + rnd()*.7), y:hz*(.06 + rnd()*.35), dx:dir*Math.cos(.5), dy:Math.sin(.5), t0:t, len:60 + rnd()*40};
        }
        nextShoot = t + 7 + rnd()*14;
      }
      if (shoot) {
        const k = (t - shoot.t0)/.9;
        if (k >= 1) shoot = null;
        else {
          const d = k*300, hx = shoot.x + shoot.dx*d, hy = shoot.y + shoot.dy*d;
          const tx = hx - shoot.dx*shoot.len, ty = hy - shoot.dy*shoot.len, a = Math.sin(Math.PI*k);
          const lg = ctx.createLinearGradient(hx, hy, tx, ty);
          lg.addColorStop(0, `rgba(255,255,255,${.9*a})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
        }
      }
    } else shoot = null;
  }

  function loop(ts){
    raf = 0;
    if (!running || !seen || document.hidden) return;
    if (ts - last > 40) { last = ts; paint(ts); }   // about 25 frames a second is plenty for this
    raf = requestAnimationFrame(loop);
  }
  function kick(){
    if (still()) { paint(performance.now()); return; }
    if (running && seen && !raf && !document.hidden) raf = requestAnimationFrame(loop);
  }

  // state from app.js: e = sun height, morning = before noon, sx = the sun's x on the arc (0-400) or null
  function set(s){
    st = s;
    const [top, bot] = cols(s.e);
    if (band) band.style.background = `linear-gradient(180deg,${rgba(top, 1)},${rgba(bot, 1)})`;
    glowA = .55*Math.exp(-Math.pow((s.e + .05)/.22, 2));
    glowC = mix(s.morning ? DAWN : DUSK, GOLD, clamp((s.e + .15)/.3, 0, 1));
    starA = clamp((-s.e - .2)/.35, 0, 1);
    if (s.e > .05) { cloudC = mix(WHITE, glowC, clamp(1 - (s.e - .05)/.25, 0, 1)*.7); cloudA = .1 + .06*clamp(1 - (s.e - .05)/.25, 0, 1); }
    else if (s.e > -.45) { cloudC = mix(glowC, NIGHTC, clamp(-s.e/.45, 0, 1)); cloudA = .14 - .09*clamp(-s.e/.45, 0, 1); }
    else { cloudC = NIGHTC; cloudA = .05; }
    geometry(); kick();
  }
  function mount(b, c, a){
    band = b; cv = c; arc = a; ctx = c.getContext && c.getContext('2d');
    if (!ctx) return;
    if (window.ResizeObserver) new ResizeObserver(() => { geometry(); kick(); }).observe(band);
    if (window.IntersectionObserver) new IntersectionObserver(es => { seen = es[0].isIntersecting; kick(); }).observe(band);
    document.addEventListener('visibilitychange', kick);
    geometry();
  }
  function run(on){ running = on; if (on) kick(); }
  return {mount, set, run, moon, moonPath};
})();
