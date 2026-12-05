/*
 * Demo uten server: svarer på /api/… i nettleseren, slik at nettsiden og administrasjonspanelet
 * kan prøves i en ren statisk forhåndsvisning (se tools/build-preview.js).
 * Alt lagres bare i denne nettleseren (localStorage). Valideringen er den samme som på serveren
 * (server/lib/validate.js, pakket inn i demo-validate.js).
 * Brukes ALDRI på den ekte nettsiden.
 */
(function () {
  "use strict";
  var KEY = "aqar-demo-v2", IMG_KEY = "aqar-demo-img-v2";
  var V = window.DemoValidate;
  var realFetch = window.fetch.bind(window);

  function read(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  var nowISO = function () { return new Date().toISOString(); };

  function seed() {
    var now = nowISO(), ids = {};
    var agents = (window.AGENTS || []).map(function (a, i) {
      ids[a.id] = i + 1;
      return Object.assign(clone(a), { id: i + 1, phone: "", whatsapp: "", email: "", photo: "" });
    });
    var listings = (window.LISTINGS || []).map(function (l) {
      return Object.assign(clone(l), { agent: ids[l.agent] || null, status: "published", createdAt: l.date + "T09:00:00.000Z", updatedAt: now });
    });
    var maxId = listings.reduce(function (m, l) { return Math.max(m, Number(l.id) || 0); }, 100);
    return {
      v: 2,
      settings: Object.assign({ showSampleNotice: false, notifyEnabled: false, notifyAgent: true, notifyEmails: [] }, clone(window.SITE_CONFIG || {})),
      agents: agents,
      listings: listings,
      inquiries: [],
      users: [{ id: 1, username: "demo", name: "مدير تجريبي", createdAt: now, lastLogin: now }],
      next: { listings: maxId + 1, agents: agents.length + 1, inquiries: 1, users: 2 },
      session: false
    };
  }
  var db = read(KEY);
  if (!db || db.v !== 2) { db = seed(); write(KEY, db); }
  try { localStorage.removeItem("aqar-demo-v1"); localStorage.removeItem("aqar-demo-img-v1"); } catch (e) { /* ignorer */ }
  var imgs = read(IMG_KEY) || {};
  function save() { if (!write(KEY, db)) console.warn("demo: lagring feilet"); }

  /* bilder lastet opp i demoen (data-URL i nettleseren) */
  window.DEMO_IMG = function (p) {
    if (typeof p !== "string" || p.indexOf("uploads/") !== 0) return null;
    return imgs[p] || imgs[p.replace(/-t\.jpg$/, ".jpg")] || null;
  };

  var reference = {
    governorates: window.GOVERNORATES, propertyTypes: window.PROPERTY_TYPES, finishLevels: window.FINISH_LEVELS,
    ownershipTypes: window.OWNERSHIP_TYPES, directions: window.DIRECTIONS || [], commonFeatures: window.COMMON_FEATURES || []
  };
  var PUBLIC_SETTINGS = ["companyName", "tagline", "slogan", "phone", "whatsapp", "email", "address", "workingHours", "offices", "social", "defaultCurrency", "showSampleNotice", "fees"];

  function reply(status, data) {
    if (status === 204) return Promise.resolve(new Response(null, { status: 204 }));
    return Promise.resolve(new Response(JSON.stringify(data), { status: status, headers: { "Content-Type": "application/json" } }));
  }

  /* besøksstatistikk i demoen: alle besøk herfra er samme «person» (samme nettleser) */
  function syriaDay(t) { return new Date((t == null ? Date.now() : t) + 3 * 3600e3).toISOString().slice(0, 10); }
  function addDays(day, n) { var d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function trackEvent(id, type) {
    var st = db.stats || (db.stats = { days: {}, seen: {} });
    var day = syriaDay();
    if (st.seenDay !== day) { st.seenDay = day; st.seen = {}; }
    var d = st.days[day] || (st.days[day] = {});
    var b = d[id] || (d[id] = { v: 0, u: 0, c: 0 }), all = d._all || (d._all = { v: 0, u: 0, c: 0 });
    if (type === "view") {
      b.v++; all.v++;
      if (!st.seen["v" + id]) { st.seen["v" + id] = 1; b.u++; }
      if (!st.seen.all) { st.seen.all = 1; all.u++; }
    } else { b.c++; all.c++; }
    save();
  }
  function statsReport(days) {
    days = Math.max(1, Math.min(365, Number(days) || 30));
    var st = db.stats || { days: {} }, end = syriaDay(), dates = [];
    for (var i = days - 1; i >= 0; i--) dates.push(addDays(end, -i));
    var daily = dates.map(function (dd) { var b = (st.days[dd] || {})._all || { v: 0, u: 0, c: 0 }; return { date: dd, views: b.v, visitors: b.u, contacts: b.c }; });
    var per = {};
    dates.forEach(function (dd, k) {
      var day = st.days[dd] || {};
      Object.keys(day).forEach(function (key) {
        if (key === "_all") return;
        var pp = per[key] || (per[key] = { id: Number(key), views: 0, visitors: 0, contacts: 0, daily: dates.map(function (x) { return { date: x, views: 0, visitors: 0, contacts: 0 }; }) });
        var b = day[key];
        pp.views += b.v; pp.visitors += b.u; pp.contacts += b.c;
        pp.daily[k] = { date: dd, views: b.v, visitors: b.u, contacts: b.c };
      });
    });
    var totals = daily.reduce(function (t, x) { return { views: t.views + x.views, visitors: t.visitors + x.visitors, contacts: t.contacts + x.contacts }; }, { views: 0, visitors: 0, contacts: 0 });
    return { from: dates[0], to: end, days: days, daily: daily, totals: totals, listings: Object.keys(per).map(function (k) { return per[k]; }).sort(function (a, b) { return b.views - a.views; }) };
  }
  function bad(errors) { return reply(400, { error: "تحقق من الحقول المحددة", errors: errors }); }
  function find(list, id) { id = Number(id); for (var i = 0; i < list.length; i++) if (Number(list[i].id) === id) return list[i]; return null; }
  function user() { return db.users[0]; }
  function publicListing(l) {
    var r = clone(l); delete r.status; delete r.createdAt; delete r.updatedAt; delete r.nearby; delete r.registry;
    if (typeof r.lat === "number" && !r.exactLocation) {
      r.lat = Math.round(Math.round(r.lat / 0.005) * 0.005 * 1e4) / 1e4;
      r.lng = Math.round(Math.round(r.lng / 0.005) * 0.005 * 1e4) / 1e4;
    }
    var near = V.publicNearby(l.nearby, r.lat, r.lng, !!r.exactLocation);
    if (near.length) r.nearby = near;
    return r;
  }
  function blobToDataURL(b) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(b); });
  }
  function hex24() { var s = ""; for (var i = 0; i < 24; i++) s += "0123456789abcdef"[Math.floor(Math.random() * 16)]; return s; }

  function route(method, path, query, body) {
    var m;
    /* offentlig */
    if (method === "GET" && path === "/public/data") {
      var s = {}; PUBLIC_SETTINGS.forEach(function (k) { if (k in db.settings) s[k] = db.settings[k]; });
      return reply(200, {
        settings: s,
        listings: db.listings.filter(function (l) { return l.status === "published"; }).map(publicListing),
        agents: db.agents.map(function (a) { return { id: a.id, name: a.name, role: a.role, govs: a.govs, languages: a.languages, phone: a.phone || "", whatsapp: a.whatsapp || "", photo: a.photo || "" }; })
      });
    }
    if (method === "POST" && path === "/public/inquiries") {
      var vi = V.validateInquiry(body || {});
      if (!vi.ok) return bad(vi.errors);
      var row = Object.assign(vi.value, { id: db.next.inquiries++, status: "new", createdAt: nowISO(), notify: "off" });
      db.inquiries.push(row); save();
      return reply(201, { ok: true });
    }

    if (method === "POST" && path === "/public/track") {
      var tl = find(db.listings, body && body.listingId);
      if (tl && tl.status === "published" && body && (body.type === "view" || body.type === "contact")) trackEvent(String(tl.id), body.type);
      return reply(204);
    }

    /* innlogging */
    if (path === "/admin/setup-status") return reply(200, { hasUsers: true });
    if (method === "POST" && path === "/admin/login") {
      if (!body || !String(body.username || "").trim() || !String(body.password || "")) return reply(401, { error: "اكتب أي اسم مستخدم وكلمة مرور للنسخة التجريبية" });
      db.session = true; user().lastLogin = nowISO(); save();
      return reply(200, { user: user() });
    }
    if (method === "POST" && path === "/admin/logout") { db.session = false; save(); return reply(200, { ok: true }); }
    if (path.indexOf("/admin/") === 0 && !db.session) return reply(401, { error: "يجب تسجيل الدخول" });

    if (path === "/admin/me") return reply(200, { user: user() });
    if (path === "/admin/reference") return reply(200, reference);

    /* boliger */
    var agentExists = function (id) { return !!find(db.agents, id); };
    if (path === "/admin/listings" && method === "GET") {
      return reply(200, { listings: db.listings.slice().sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); }) });
    }
    if (path === "/admin/listings" && method === "POST") {
      var vl = V.validateListing(body, { agentExists: agentExists });
      if (!vl.ok) return bad(vl.errors);
      var now = nowISO();
      var nl = Object.assign(vl.value, { id: db.next.listings++, date: now.slice(0, 10), createdAt: now, updatedAt: now });
      db.listings.push(nl); save();
      return reply(201, { listing: nl });
    }
    if ((m = path.match(/^\/admin\/listings\/(\d+)$/))) {
      var old = find(db.listings, m[1]);
      if (!old) return reply(404, { error: "العقار غير موجود" });
      if (method === "GET") return reply(200, { listing: old });
      if (method === "PUT") {
        var vu = V.validateListing(body, { agentExists: agentExists });
        if (!vu.ok) return bad(vu.errors);
        var row2 = Object.assign({ id: old.id, date: old.date, createdAt: old.createdAt }, vu.value, { updatedAt: nowISO() });
        db.listings = db.listings.map(function (x) { return Number(x.id) === Number(old.id) ? row2 : x; }); save();
        return reply(200, { listing: row2 });
      }
      if (method === "PATCH") {
        if (body && typeof body.featured === "boolean") old.featured = body.featured;
        if (body && ["published", "draft", "sold", "rented"].indexOf(body.status) !== -1) {
          if (body.status === "published" && !(old.images || []).length) return bad({ images: "أضف صورة واحدة على الأقل قبل النشر" });
          old.status = body.status;
        }
        old.updatedAt = nowISO(); save();
        return reply(200, { listing: old });
      }
      if (method === "DELETE") { db.listings = db.listings.filter(function (x) { return x !== old; }); save(); return reply(200, { ok: true }); }
    }

    /* bilder */
    if (method === "POST" && path === "/admin/uploads") {
      if (query.get("thumb")) return reply(201, { ok: true }); // demoen bruker samme bilde som liten versjon
      if (!(body instanceof Blob) || !/^image\/(jpeg|png|webp)$/.test(body.type)) return reply(400, { error: "نوع الصورة غير مدعوم" });
      return blobToDataURL(body).then(function (url) {
        var p = "uploads/" + hex24() + ".jpg";
        imgs[p] = url;
        if (!write(IMG_KEY, imgs)) { delete imgs[p]; return reply(507, { error: "مساحة التخزين في المتصفح ممتلئة. احذف بعض الصور التجريبية أو أعد البيانات الأصلية." }); }
        return reply(201, { path: p });
      });
    }

    /* meglere */
    if (path === "/admin/agents" && method === "GET") return reply(200, { agents: db.agents });
    if (path === "/admin/agents" && method === "POST") {
      var va = V.validateAgent(body);
      if (!va.ok) return bad(va.errors);
      var na = Object.assign(va.value, { id: db.next.agents++ }); db.agents.push(na); save();
      return reply(201, { agent: na });
    }
    if ((m = path.match(/^\/admin\/agents\/(\d+)$/))) {
      var ag = find(db.agents, m[1]);
      if (!ag) return reply(404, { error: "الوسيط غير موجود" });
      if (method === "PUT") {
        var vb = V.validateAgent(body);
        if (!vb.ok) return bad(vb.errors);
        Object.assign(ag, vb.value); save();
        return reply(200, { agent: ag });
      }
      if (method === "DELETE") {
        var n = db.listings.filter(function (l) { return Number(l.agent) === Number(ag.id); }).length;
        if (n) return reply(409, { error: "هذا الوسيط مسؤول عن " + n + " عقار. انقلها إلى وسيط آخر أولاً." });
        db.agents = db.agents.filter(function (x) { return x !== ag; }); save();
        return reply(200, { ok: true });
      }
    }

    /* henvendelser */
    if (path === "/admin/inquiries" && method === "GET") return reply(200, { inquiries: db.inquiries.slice().sort(function (a, b) { return b.id - a.id; }) });
    if ((m = path.match(/^\/admin\/inquiries\/(\d+)$/))) {
      var q = find(db.inquiries, m[1]);
      if (!q) return reply(404, { error: "الطلب غير موجود" });
      if (method === "PATCH") {
        if (["new", "in-progress", "done"].indexOf(body && body.status) === -1) return bad({ status: "حالة غير صحيحة" });
        q.status = body.status; save(); return reply(200, { inquiry: q });
      }
      if (method === "DELETE") { db.inquiries = db.inquiries.filter(function (x) { return x !== q; }); save(); return reply(200, { ok: true }); }
    }

    /* مؤشر السوق: prisregistreringer (bare i nettleseren i demoen) */
    if (path === "/admin/market" && method === "GET") {
      return reply(200, { records: (db.market || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || b.id - a.id; }), usdRate: db.settings.usdRate || null });
    }
    if (path === "/admin/market" && method === "POST") {
      var vm = V.validateMarket(body);
      if (!vm.ok) return bad(vm.errors);
      db.market = db.market || [];
      var mid = db.market.reduce(function (mx, x) { return Math.max(mx, x.id); }, 0) + 1;
      var rec = Object.assign(vm.value, { id: mid, createdAt: nowISO(), updatedAt: nowISO() });
      db.market.push(rec); save();
      return reply(201, { record: rec });
    }
    if ((m = path.match(/^\/admin\/market\/(\d+)$/))) {
      var oldm = find(db.market || [], m[1]);
      if (!oldm) return reply(404, { error: "السجل غير موجود" });
      if (method === "PUT") {
        var vm2 = V.validateMarket(body);
        if (!vm2.ok) return bad(vm2.errors);
        var rec2 = Object.assign({ id: oldm.id, createdAt: oldm.createdAt }, vm2.value, { updatedAt: nowISO() });
        db.market = db.market.map(function (x) { return x.id === oldm.id ? rec2 : x; }); save();
        return reply(200, { record: rec2 });
      }
      if (method === "DELETE") { db.market = db.market.filter(function (x) { return x.id !== oldm.id; }); save(); return reply(200, { ok: true }); }
    }

    /* innstillinger og e-post */
    if (path === "/admin/stats") return reply(200, statsReport(query.get("days")));
    if (path === "/admin/settings" && method === "GET") return reply(200, { settings: db.settings });
    if (path === "/admin/settings" && method === "PUT") {
      var vs = V.validateSettings(body);
      if (!vs.ok) return bad(vs.errors);
      db.settings = vs.value; save();
      return reply(200, { settings: db.settings });
    }
    if (path === "/admin/notify/status") return reply(200, { configured: false, server: "", from: "", siteUrl: "" });
    if (path === "/admin/notify/test") return reply(409, { error: "إرسال البريد غير متاح في النسخة التجريبية." });

    /* brukere */
    if (path === "/admin/users" && method === "GET") return reply(200, { users: db.users });
    if (path === "/admin/users" && method === "POST") {
      var un = String((body && body.username) || "").trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,40}$/.test(un)) return bad({ username: "استخدم 3–40 حرفاً إنكليزياً أو أرقاماً أو . _ -" });
      if (db.users.some(function (x) { return x.username === un; })) return bad({ username: "اسم المستخدم مستخدم من قبل" });
      if (String((body && body.password) || "").length < 10) return bad({ password: "كلمة المرور 10 أحرف على الأقل" });
      var nu = { id: db.next.users++, username: un, name: String(body.name || un).slice(0, 80), createdAt: nowISO() };
      db.users.push(nu); save();
      return reply(201, { user: nu });
    }
    if ((m = path.match(/^\/admin\/users\/(\d+)$/)) && method === "DELETE") {
      if (Number(m[1]) === user().id) return reply(400, { error: "لا يمكنك حذف حسابك الحالي" });
      db.users = db.users.filter(function (x) { return Number(x.id) !== Number(m[1]); }); save();
      return reply(200, { ok: true });
    }
    if (path === "/admin/password") {
      if (String((body && body.password) || "").length < 10) return bad({ password: "كلمة المرور 10 أحرف على الأقل" });
      return reply(200, { ok: true });
    }
    return reply(404, { error: "غير موجود" });
  }

  window.fetch = function (input, init) {
    var url = new URL(typeof input === "string" ? input : input.url, location.href);
    var i = url.pathname.indexOf("/api/");
    if (i === -1 || url.origin !== location.origin) return realFetch(input, init);
    init = init || {};
    var method = (init.method || "GET").toUpperCase();
    var body = init.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
    try { return route(method, url.pathname.slice(i + 4), url.searchParams, body); }
    catch (e) { return reply(500, { error: "خطأ في النسخة التجريبية: " + e.message }); }
  };

  /* merking: dette er en demo */
  function banner() {
    var inAdmin = !!document.querySelector("body.admin");
    var bar = document.createElement("div");
    bar.className = "demo-bar";
    bar.setAttribute("role", "note");
    bar.innerHTML = inAdmin
      ? "<span><b>نسخة تجريبية:</b> ادخل بأي اسم مستخدم وكلمة مرور. التغييرات تُحفظ في هذا المتصفح فقط ولا تصل إلى الموقع الحقيقي.</span>" +
        '<span class="demo-actions"><a href="../index.html">عرض الموقع</a><button type="button" id="demo-reset">إعادة البيانات الأصلية</button></span>'
      : '<span><b>نسخة تجريبية من الموقع.</b></span><span class="demo-actions"><a href="admin/index.html">جرّب لوحة التحكم</a></span>';
    bar.insertAdjacentHTML("beforeend", '<button type="button" class="demo-min" aria-label="تصغير">×</button>');
    var pill = document.createElement("button");
    pill.type = "button"; pill.className = "demo-pill"; pill.textContent = "نسخة تجريبية";
    function setMin(min) {
      bar.hidden = min; pill.hidden = !min;
      try { sessionStorage.setItem("aqar-demo-min", min ? "1" : ""); } catch (e) { /* ignorer */ }
    }
    bar.querySelector(".demo-min").addEventListener("click", function () { setMin(true); });
    pill.addEventListener("click", function () { setMin(false); });
    document.body.appendChild(bar);
    document.body.appendChild(pill);
    var startMin = false;
    try { startMin = sessionStorage.getItem("aqar-demo-min") === "1"; } catch (e) { /* ignorer */ }
    setMin(startMin);
    var r = bar.querySelector("#demo-reset");
    if (r) r.addEventListener("click", function () {
      if (!confirm("حذف كل التغييرات التجريبية والعودة إلى البيانات الأصلية؟")) return;
      try { localStorage.removeItem(KEY); localStorage.removeItem(IMG_KEY); } catch (e) { /* ignorer */ }
      location.reload();
    });
    var st = document.createElement("style");
    st.textContent =
      ".demo-bar{position:fixed;z-index:2000;inset-inline:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:.4rem 1rem;align-items:center;justify-content:space-between;" +
      "padding:.6rem .9rem;border-radius:12px;background:#24382f;color:#fff;font:500 .86rem/1.5 'IBM Plex Sans Arabic',sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);direction:rtl}" +
      ".demo-bar a,.demo-bar button{color:#24382f;background:#e9b99d;border:0;border-radius:999px;padding:.3rem .8rem;font:inherit;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap}" +
      ".demo-actions{display:flex;gap:.5rem;flex-wrap:wrap}" +
      "body.has-action-bar .demo-bar,body.has-action-bar .demo-pill{bottom:84px}" +
      ".demo-bar .demo-min{background:transparent;color:#fff;font-size:1.2rem;line-height:1;padding:.2rem .5rem}" +
      ".demo-pill{position:fixed;z-index:2000;left:12px;bottom:12px;border:0;border-radius:999px;padding:.45rem .9rem;background:#24382f;color:#e9b99d;" +
      "font:600 .8rem 'IBM Plex Sans Arabic',sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer}" +
      ".demo-bar[hidden],.demo-pill[hidden]{display:none}" +
      "@media (min-width:900px){.demo-bar{inset-inline:auto 16px;max-width:560px}}";
    document.head.appendChild(st);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", banner); else banner();
})();
