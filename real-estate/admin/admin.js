/*
 * لوحة التحكم — تطبيق صفحة واحدة بدون مكتبات.
 * يتصل بالخادم عبر ../api/admin/* ويستخدم ترويسة X-Requested-With للحماية من طلبات المواقع الأخرى.
 */
(function () {
  "use strict";

  var app = document.getElementById("app");
  var modalRoot = document.getElementById("modal-root");
  var state = { user: null, ref: null, settings: {}, agents: [], listings: [], inquiries: [], users: [], notify: { configured: false } };
  var dirty = false;

  var STATUS = { published: "منشور", draft: "مسودة", sold: "مباع", rented: "مؤجّر" };
  var FEE_DEFAULTS = { saleCommission: 2.5, saleMinimum: 1000, rentSetup: 150, rentMarketing: 20, rentViewing: 10, rentPhoto: 25, rentManagement: 10 };
  var KIND = { valuation: "طلب تقييم", viewing: "طلب معاينة", contact: "رسالة", sell: "عرض عقار" };
  var INQ_STATUS = { "new": "جديد", "in-progress": "قيد المتابعة", done: "منتهٍ" };
  var MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];

  /* ---------- أدوات ---------- */
  var ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 5v4h4M4 13a8 8 0 0 0 14.6 4.5M20 19v-4h-4"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    home: '<path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chat: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    left: '<path d="M15 6l-6 6 6 6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    alert: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
  };
  function icon(n) {
    return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[n] || "") + "</svg>";
  }
  var BRAND_MARK = '<svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M77 32L77 68A9 9 0 0 1 68 77L32 77A9 9 0 0 1 23 68L23 32A9 9 0 0 1 32 23L68 23A9 9 0 0 1 77 32Z" fill="none" stroke="currentColor" stroke-width="15"/><path d="M81.8 56.4L56.4 81.8A9 9 0 0 1 43.6 81.8L18.2 56.4A9 9 0 0 1 18.2 43.6L43.6 18.2A9 9 0 0 1 56.4 18.2L81.8 43.6A9 9 0 0 1 81.8 56.4Z" fill="none" stroke="var(--mark-gap)" stroke-width="19"/><path d="M81.8 56.4L56.4 81.8A9 9 0 0 1 43.6 81.8L18.2 56.4A9 9 0 0 1 18.2 43.6L43.6 18.2A9 9 0 0 1 56.4 18.2L81.8 43.6A9 9 0 0 1 81.8 56.4Z" fill="none" stroke="var(--mark-b)" stroke-width="15"/><path d="M67 61.2a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M28.8 77a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M13 38.8a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M51.2 23a10 10 0 1 0 20 0a10 10 0 1 0 -20 0" fill="var(--mark-gap)"/><path d="M69.5 54.6A10 10 0 0 1 84.5 54.6V67.8A10 10 0 0 1 69.5 67.8ZM32.2 69.5H45.4A10 10 0 0 1 45.4 84.5H32.2A10 10 0 0 1 32.2 69.5ZM15.5 32.2A10 10 0 0 1 30.5 32.2V45.4A10 10 0 0 1 15.5 45.4ZM54.6 15.5H67.8A10 10 0 0 1 67.8 30.5H54.6A10 10 0 0 1 54.6 15.5Z" fill="currentColor"/><rect x="43" y="43" width="14" height="14" rx="2.3" fill="var(--mark-b)" transform="rotate(45 50 50)"/></svg>';

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function fmtNum(n) { return Number(n).toLocaleString("en-US"); }
  function fmtDate(iso, withTime) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    var s = d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
    if (withTime) s += "، " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    return s;
  }
  function gov(id) { return (state.ref.governorates || []).find(function (g) { return g.id === id; }) || null; }
  function govName(id) { var g = gov(id); return g ? g.name : ""; }
  function placeShort(p) { return p === "مركز جبل سمعان (حلب)" ? "حلب" : p; }
  function locationLabel(l) {
    var parts = [l.district, placeShort(l.place), govName(l.gov)].filter(Boolean);
    return parts.filter(function (p, i) { return parts.indexOf(p) === i; }).join("، ");
  }
  function priceText(l) {
    var a = l.currency === "SYP" ? fmtNum(l.price) + " ل.س" : "$" + fmtNum(l.price);
    if (l.deal === "rent") a += l.rentPeriod === "year" ? " سنوياً" : " شهرياً";
    return a;
  }
  function imgSrc(p) {
    if (window.DEMO_IMG && window.DEMO_IMG(p)) return window.DEMO_IMG(p); // bare i demoen (tools/build-preview.js)
    return p.indexOf("/") !== -1 ? "../" + p : "../assets/img/" + p + ".jpg";
  }
  function initials(name) {
    var parts = String(name || "").trim().split(/\s+/);
    var last = parts.length > 1 ? parts[parts.length - 1].replace(/^ال/, "") : "";
    return parts[0].charAt(0) + (last ? " " + last.charAt(0) : "");
  }
  function waNumber(p) {
    var d = String(p || "").replace(/\D/g, "");
    if (d.indexOf("00") === 0) d = d.slice(2);
    else if (d.charAt(0) === "0") d = "963" + d.slice(1);
    else if (d.length === 9 && d.charAt(0) === "9") d = "963" + d;
    return d;
  }
  function options(list, selected, emptyLabel) {
    return (emptyLabel != null ? '<option value="">' + esc(emptyLabel) + "</option>" : "") +
      list.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
        return '<option value="' + esc(v) + '"' + (String(v) === String(selected == null ? "" : selected) ? " selected" : "") + ">" + esc(t) + "</option>";
      }).join("");
  }

  var toastTimer;
  function toast(msg, isError) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    t.style.background = isError ? "var(--heart)" : "";
    t.style.color = isError ? "#fff" : "";
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, isError ? 4500 : 2600);
  }

  function api(method, url, body) {
    var headers = { "X-Requested-With": "aqar-admin", Accept: "application/json" };
    var payload;
    if (typeof Blob !== "undefined" && body instanceof Blob) { payload = body; headers["Content-Type"] = body.type; }
    else if (body !== undefined) { payload = JSON.stringify(body); headers["Content-Type"] = "application/json"; }
    return fetch("../api" + url, { method: method, headers: headers, body: payload, credentials: "same-origin" })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) {
            var e = new Error(d.error || (r.status === 404 ? "الخادم غير متاح. شغّل الموقع بالأمر npm start" : "حدث خطأ"));
            e.status = r.status; e.errors = d.errors || {};
            throw e;
          }
          return d;
        });
      }, function () {
        var e = new Error("تعذّر الاتصال بالخادم");
        e.status = 0; e.errors = {};
        throw e;
      });
  }
  function fail(e) {
    if (e && e.status === 401) { state.user = null; dirty = false; renderLogin("انتهت الجلسة. سجّل الدخول مرة أخرى."); return; }
    toast((e && e.message) || "حدث خطأ", true);
  }

  function confirmBox(text, okLabel, danger) {
    return new Promise(function (resolve) {
      modalRoot.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true"><div class="modal-card">' +
          "<p>" + esc(text) + "</p>" +
          '<div class="modal-actions">' +
            '<button type="button" class="btn ' + (danger ? "btn-danger solid" : "btn-primary") + '" data-ok>' + esc(okLabel || "تأكيد") + "</button>" +
            '<button type="button" class="btn btn-ghost" data-cancel>إلغاء</button>' +
          "</div>" +
        "</div></div>";
      function close(v) { modalRoot.innerHTML = ""; document.removeEventListener("keydown", onKey); resolve(v); }
      function onKey(ev) { if (ev.key === "Escape") close(false); }
      $("[data-ok]", modalRoot).onclick = function () { close(true); };
      $("[data-cancel]", modalRoot).onclick = function () { close(false); };
      $(".modal", modalRoot).addEventListener("click", function (ev) { if (ev.target.classList.contains("modal")) close(false); });
      document.addEventListener("keydown", onKey);
      $("[data-ok]", modalRoot).focus();
    });
  }

  function showErrors(form, errors) {
    $$(".field-error", form).forEach(function (el) { el.remove(); });
    $$(".has-error", form).forEach(function (el) { el.classList.remove("has-error"); });
    var first = null;
    Object.keys(errors || {}).forEach(function (k) {
      var box = $('[data-field="' + k + '"]', form);
      if (!box) return;
      box.classList.add("has-error");
      var p = document.createElement("p");
      p.className = "field-error";
      p.textContent = errors[k];
      box.appendChild(p);
      if (!first) first = box;
    });
    if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function field(name, label, control, cls, forId) {
    return '<div class="field ' + (cls || "") + '" data-field="' + name + '"><label for="' + (forId || "f-" + name) + '">' + label + "</label>" + control + "</div>";
  }

  /* ---------- تسجيل الدخول ---------- */
  function renderLogin(message) {
    api("GET", "/admin/setup-status").then(function (s) { draw(s.hasUsers); }, function () { draw(true, true); });
    function draw(hasUsers, offline) {
      app.innerHTML =
        '<div class="login-wrap"><div class="footer-pattern" aria-hidden="true"></div>' +
        '<form class="login-card" id="login-form" novalidate>' +
          '<div class="brand">' + BRAND_MARK + '<span class="brand-text"><span class="brand-name">لوحة التحكم</span><span class="brand-tag">إدارة العقارات والطلبات</span></span></div>' +
          "<h1>تسجيل الدخول</h1>" +
          (offline ? '<p class="notice">لوحة التحكم تحتاج إلى الخادم. شغّل الموقع بالأمر <code>npm start</code> ثم افتح <code>/admin/</code>.</p>' : "") +
          (!hasUsers && !offline ? '<p class="notice">لا يوجد حساب مدير بعد. نفّذ الأمر <code>npm run create-admin</code> على الخادم، ثم سجّل الدخول هنا.</p>' : "") +
          (message ? '<p class="error-box">' + esc(message) + "</p>" : "") +
          '<p class="error-box" id="login-error" hidden></p>' +
          '<div class="field"><label for="l-user">اسم المستخدم</label><input id="l-user" name="username" autocomplete="username" dir="ltr" required></div>' +
          '<div class="field"><label for="l-pass">كلمة المرور</label><input id="l-pass" name="password" type="password" autocomplete="current-password" dir="ltr" required></div>' +
          '<button class="btn btn-primary btn-block" type="submit">دخول</button>' +
          '<a class="small" href="../">العودة إلى الموقع</a>' +
        "</form></div>";
      var form = $("#login-form");
      $("#l-user").focus();
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var btn = $('[type="submit"]', form);
        btn.disabled = true;
        api("POST", "/admin/login", { username: form.elements.username.value, password: form.elements.password.value })
          .then(function (d) { state.user = d.user; return start(); })
          .catch(function (e) {
            var box = $("#login-error");
            box.textContent = e.message; box.hidden = false;
            btn.disabled = false;
          });
      });
    }
  }

  /* ---------- التحميل والإطار ---------- */
  function loadAll() {
    return Promise.all([
      api("GET", "/admin/reference"), api("GET", "/admin/settings"), api("GET", "/admin/agents"),
      api("GET", "/admin/listings"), api("GET", "/admin/inquiries"), api("GET", "/admin/users"), api("GET", "/admin/notify/status")
    ]).then(function (r) {
      state.ref = r[0];
      state.settings = r[1].settings;
      state.agents = r[2].agents;
      state.listings = r[3].listings;
      state.inquiries = r[4].inquiries;
      state.users = r[5].users;
      state.notify = r[6];
    });
  }

  function start() {
    return loadAll().then(renderShell);
  }

  function newInquiries() { return state.inquiries.filter(function (q) { return q.status === "new"; }).length; }

  function renderShell() {
    var n = newInquiries();
    var brand = '<a class="brand" href="#/">' + BRAND_MARK + '<span class="brand-text"><span class="brand-name">' + esc(state.settings.companyName || "لوحة التحكم") + '</span><span class="brand-tag">لوحة التحكم</span></span></a>';
    app.innerHTML =
      '<div class="admin-shell">' +
        '<div class="admin-topbar">' + brand + '<button type="button" class="icon-btn" id="nav-toggle" aria-expanded="false" aria-controls="sidebar" aria-label="القائمة">' + icon("menu") + "</button></div>" +
        '<aside class="sidebar" id="sidebar">' + brand +
          '<nav class="side-nav" aria-label="أقسام لوحة التحكم">' +
            '<a href="#/" data-nav="/">' + icon("home") + "نظرة عامة</a>" +
            '<a href="#/listings" data-nav="/listings">' + icon("layers") + "العقارات</a>" +
            '<a href="#/listings/new" data-nav="/listings/new">' + icon("plus") + "إضافة عقار</a>" +
            '<a href="#/inquiries" data-nav="/inquiries">' + icon("chat") + 'الطلبات <span class="count-badge" id="inq-badge"' + (n ? "" : " hidden") + ">" + n + "</span></a>" +
            '<a href="#/stats" data-nav="/stats">' + icon("chart") + "الإحصاءات</a>" +
            '<a href="#/market" data-nav="/market">' + icon("trend") + "مؤشر السوق</a>" +
            '<a href="#/agents" data-nav="/agents">' + icon("users") + "الوسطاء</a>" +
            '<a href="#/settings" data-nav="/settings">' + icon("gear") + "الإعدادات</a>" +
            '<span class="sep"></span>' +
            '<a href="../" target="_blank" rel="noopener">' + icon("external") + "عرض الموقع</a>" +
          "</nav>" +
          '<div class="side-user"><span>مسجّل باسم <strong style="color:#fff">' + esc(state.user.name || state.user.username) + "</strong></span>" +
            '<button type="button" id="logout">' + icon("logout") + "تسجيل الخروج</button></div>" +
        "</aside>" +
        '<main class="admin-main" id="view"></main>' +
      "</div>";
    $("#logout").addEventListener("click", function () {
      api("POST", "/admin/logout").then(function () { state.user = null; dirty = false; renderLogin(); }, fail);
    });
    $("#nav-toggle").addEventListener("click", function () {
      var open = $("#sidebar").classList.toggle("open");
      this.setAttribute("aria-expanded", open ? "true" : "false");
      this.innerHTML = icon(open ? "close" : "menu");
    });
    route();
  }

  function updateBadge() {
    var b = $("#inq-badge");
    if (!b) return;
    var n = newInquiries();
    b.textContent = n; b.hidden = !n;
  }

  /* ---------- التنقل ---------- */
  var currentHash = location.hash, ignoreNext = false;
  window.addEventListener("hashchange", function () {
    if (ignoreNext) { ignoreNext = false; return; }
    if (dirty) {
      var target = location.hash;
      ignoreNext = true;
      location.hash = currentHash;
      confirmBox("لديك تغييرات غير محفوظة. هل تريد المغادرة دون حفظ؟", "المغادرة دون حفظ", true).then(function (ok) {
        if (ok) { dirty = false; location.hash = target; }
      });
      return;
    }
    currentHash = location.hash;
    if (state.user) route();
  });
  window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  function route() {
    var h = location.hash.replace(/^#/, "") || "/";
    var view = $("#view");
    if (!view) return;
    var sb = $("#sidebar");
    if (sb && sb.classList.contains("open")) $("#nav-toggle").click();
    $$(".side-nav a[data-nav]").forEach(function (a) {
      var on = a.getAttribute("data-nav") === h || (a.getAttribute("data-nav") === "/listings" && /^\/listings\/(\d+|copy\/\d+|map)$/.test(h));
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    var m;
    if (h === "/listings") { listFilter.view = "list"; return viewListings(view); }
    if (h === "/listings/map") { listFilter.view = "map"; return viewListings(view); }
    if (h === "/listings/new") return viewEditor(view, null);
    if ((m = h.match(/^\/listings\/(\d+)$/))) return viewEditor(view, Number(m[1]));
    if ((m = h.match(/^\/listings\/copy\/(\d+)$/))) return viewEditor(view, null, Number(m[1]));
    if (h === "/inquiries") { viewInquiries(view); return refreshInquiries(true); }
    if (h === "/agents") return viewAgents(view);
    if (h === "/stats") return viewStats(view);
    if (h === "/market") return viewMarket(view);
    if (h === "/settings") return viewSettings(view);
    viewDashboard(view);
    return refreshInquiries(true);
  }

  /* الطلبات الجديدة تصل من الموقع في أي وقت: نحدّثها عند فتح الصفحة وكل دقيقة */
  function refreshInquiries(rerender) {
    return api("GET", "/admin/inquiries").then(function (d) {
      var before = JSON.stringify(state.inquiries);
      state.inquiries = d.inquiries;
      updateBadge();
      if (!rerender || before === JSON.stringify(d.inquiries)) return;
      var h = location.hash.replace(/^#/, "") || "/";
      if (h === "/inquiries") viewInquiries($("#view"));
      else if (h === "/") viewDashboard($("#view"));
    }).catch(function (e) { if (e.status === 401) fail(e); });
  }
  setInterval(function () {
    if (state.user && document.visibilityState === "visible" && !dirty) refreshInquiries(true);
  }, 60000);

  /* ---------- نظرة عامة ---------- */
  function viewDashboard(view) {
    var L = state.listings;
    var pub = L.filter(function (l) { return l.status === "published"; });
    var sale = pub.filter(function (l) { return l.deal === "sale"; }).length;
    var rent = pub.length - sale;
    var drafts = L.filter(function (l) { return l.status === "draft"; }).length;
    var n = newInquiries();
    var s = state.settings;

    var todo = [];
    if (!s.companyName || s.companyName === "اسم الشركة") todo.push(["اكتب الاسم النهائي للشركة", "#/settings"]);
    if (s.phone === "+963 11 000 0000" || s.whatsapp === "963900000000") todo.push(["أدخل رقم الهاتف ورقم واتساب الحقيقيين", "#/settings"]);
    if (s.email === "info@example.com") todo.push(["أدخل البريد الإلكتروني للشركة", "#/settings"]);
    if (s.address === "دمشق — المزة، أوتوستراد المزة") todo.push(["اكتب العنوان الحقيقي للشركة", "#/settings"]);
    if (!s.notifyEnabled) todo.push(["فعّل إشعارات البريد لتصلك الطلبات الجديدة فور وصولها", "#/settings"]);
    else if (!state.notify.configured) todo.push(["إشعارات البريد مفعّلة لكن خادم البريد (SMTP) غير مضبوط على الخادم", "#/settings"]);
    if (!state.agents.length) todo.push(["أضف الوسطاء ليظهروا في الموقع وفي صفحات العقارات", "#/agents"]);
    if (!pub.length) todo.push(["أضف أول عقار وانشره ليظهر في الموقع", "#/listings/new"]);
    if (s.showSampleNotice) todo.push(["ألغِ ملاحظة «أمثلة توضيحية» من الإعدادات", "#/settings"]);
    var noLoc = pub.filter(function (l) { return typeof l.lat !== "number"; }).length;
    if (noLoc) todo.push([(noLoc === 1 ? "عقار منشور واحد" : noLoc === 2 ? "عقاران منشوران" : noLoc + " عقارات منشورة") + " بلا موقع محدد على الخريطة", "#/listings/map"]);

    var recentInq = state.inquiries.slice(0, 5);
    var recentL = L.slice(0, 5);
    view.innerHTML =
      '<div class="admin-head"><div><h1>مرحباً، ' + esc(state.user.name || state.user.username) + "</h1><p>ملخص العقارات والطلبات.</p></div>" +
        '<div class="head-actions"><a class="btn btn-primary" href="#/listings/new">' + icon("plus") + "إضافة عقار</a></div></div>" +
      '<div class="stats">' +
        '<a class="stat" href="#/listings"><strong>' + pub.length + "</strong><span>عقار منشور</span></a>" +
        '<a class="stat" href="#/listings"><strong>' + sale + "</strong><span>للبيع</span></a>" +
        '<a class="stat" href="#/listings"><strong>' + rent + "</strong><span>للإيجار</span></a>" +
        '<a class="stat" href="#/listings"><strong>' + drafts + "</strong><span>مسودة غير منشورة</span></a>" +
        '<a class="stat' + (n ? " attention" : "") + '" href="#/inquiries"><strong>' + n + "</strong><span>طلب جديد</span></a>" +
        '<a class="stat" href="#/stats"><strong id="dash-views">…</strong><span>مشاهدة للإعلانات في آخر 7 أيام</span></a>' +
      "</div>" +
      (todo.length ? '<section class="panel"><h2>قبل إطلاق الموقع</h2><ul class="checklist">' +
        todo.map(function (t) { return "<li>" + icon("alert") + '<a href="' + t[1] + '">' + esc(t[0]) + "</a></li>"; }).join("") + "</ul></section>" : "") +
      '<div class="cols-2">' +
        '<section class="panel"><div class="panel-head"><h2>أحدث الطلبات</h2><a href="#/inquiries">عرض الكل</a></div>' +
          (recentInq.length ? '<ul class="mini-list">' + recentInq.map(function (q) {
            return '<li><div><a href="#/inquiries">' + esc(q.name) + " — " + KIND[q.kind] + "</a><small>" + fmtDate(q.createdAt, true) + "</small></div>" + '<span class="status st-' + q.status + '">' + INQ_STATUS[q.status] + "</span></li>";
          }).join("") + "</ul>" : '<p class="muted">لا توجد طلبات بعد. تظهر هنا طلبات التقييم والمعاينة والرسائل المرسلة من الموقع.</p>') +
        "</section>" +
        '<section class="panel"><div class="panel-head"><h2>آخر العقارات المعدّلة</h2><a href="#/listings">عرض الكل</a></div>' +
          (recentL.length ? '<ul class="mini-list">' + recentL.map(function (l) {
            return '<li><div><a href="#/listings/' + l.id + '">' + esc(l.title) + "</a><small>" + esc(locationLabel(l)) + " · " + esc(priceText(l)) + "</small></div>" + '<span class="status st-' + l.status + '">' + STATUS[l.status] + "</span></li>";
          }).join("") + "</ul>" : '<p class="muted">لا توجد عقارات بعد.</p>') +
        "</section>" +
      "</div>";
    api("GET", "/admin/stats?days=7").then(function (d) {
      var el = $("#dash-views"); if (el) el.textContent = Number(d.totals.views).toLocaleString("en-US");
    }).catch(function () { var el = $("#dash-views"); if (el) el.textContent = "–"; });
  }

  /* ---------- القيد العقاري ---------- */
  var REG_MARKS = [["mortgage", "رهن"], ["seizure", "حجز"], ["lawsuit", "دعوى"], ["usufruct", "حق انتفاع"], ["easement", "حق ارتفاق"]];
  function registryPanel(r) {
    var marks = r.marks || "", types = r.markTypes || [];
    var radio = function (v, t) {
      return '<label class="choice"><input type="radio" name="regMarks" value="' + v + '"' + (marks === v ? " checked" : "") + "><span>" + t + "</span></label>";
    };
    return '<section class="panel" data-field="registry"><div class="panel-head"><h2>القيد العقاري</h2>' +
        '<span class="muted small">من بيان القيد الصادر عن السجل العقاري (الطابو). للاستخدام الداخلي فقط، ولا يظهر في الموقع.</span></div>' +
      '<p class="reg-note">' + icon("alert") + "لا تُدخل اسم المالك أو بياناته الشخصية أو حصته هنا.</p>" +
      '<div class="form-grid">' +
        field("regNumber", "رقم العقار", '<input id="f-regNumber" name="regNumber" maxlength="40" dir="auto" value="' + esc(r.number || "") + '" placeholder="مثال: 1234">') +
        field("regPlot", "رقم المقسم أو الطابق", '<input id="f-regPlot" name="regPlot" maxlength="40" dir="auto" value="' + esc(r.plot || "") + '" placeholder="مثال: المقسم 5، الطابق الثالث">') +
        field("regZone", "المنطقة العقارية", '<input id="f-regZone" name="regZone" maxlength="80" value="' + esc(r.zone || "") + '" placeholder="مثال: المزة">') +
        field("regLegal", "النوع الشرعي", '<input id="f-regLegal" name="regLegal" maxlength="40" list="reg-legal-list" value="' + esc(r.legalType || "") + '" placeholder="مثال: ملك">' +
          '<datalist id="reg-legal-list"><option value="ملك"><option value="أميري"><option value="وقف"></datalist>') +
        field("regUse", "صفة العقار في القيد", '<select id="f-regUse" name="regUse">' + options([["residential", "سكني"], ["commercial", "تجاري"], ["agricultural", "زراعي"]], r.use, "غير محدد") + "</select>") +
        field("regDate", "تاريخ استخراج القيد", '<input id="f-regDate" name="regDate" type="date" value="' + esc(r.date || "") + '">' +
          '<p class="reg-valid" id="reg-valid" hidden></p>') +
        '<fieldset class="fieldset span-2"><legend>الحالة القانونية (الإشارات على القيد)</legend>' +
          '<div class="choice-row">' + radio("", "لم يُتحقق بعد") + radio("none", "لا توجد إشارات") + radio("some", "توجد إشارات") + "</div>" +
          '<div class="reg-marks" id="reg-marks"' + (marks === "some" ? "" : " hidden") + ">" +
            '<div class="choice-row">' + REG_MARKS.map(function (m) {
              return '<label class="choice"><input type="checkbox" name="regMark" value="' + m[0] + '"' + (types.indexOf(m[0]) !== -1 ? " checked" : "") + "><span>" + m[1] + "</span></label>";
            }).join("") + "</div>" +
            field("regMarkNote", "تفاصيل الإشارات (اختياري)", '<textarea id="f-regMarkNote" name="regMarkNote" rows="2" maxlength="300" placeholder="مثال: رهن لصالح مصرف، يُفك عند البيع">' + esc(r.markNote || "") + "</textarea>") +
          "</div>" +
        "</fieldset>" +
      "</div>" +
      '<p class="muted small reg-how">يُستخرج القيد من مديرية المصالح العقارية (السجل العقاري)، أو إلكترونياً عبر بوابة أنجز (تطبيق معاملاتي)، برقم العقار والمنطقة العقارية. صلاحيته خمسة أيام من تاريخ استخراجه.</p>' +
    "</section>";
  }

  /* ---------- مؤشر السوق (prisindeks, bare for panelet foreløpig) ---------- */
  var mkt = { records: [], rate: null, editing: null, limit: 25 };
  /* standard: leiligheter, så prisen per m² sammenlignes mellom like boliger */
  var mktF = { deal: "sale", gov: "", place: "", type: "apartment", finish: "", kind: "", period: "12", cur: "USD", site: true };
  var MKT_KIND = { actual: "صفقة فعلية", asking: "سعر مطلوب" };

  function viewMarket(view) {
    view.innerHTML = '<div class="admin-head"><div><h1>مؤشر السوق العقاري</h1><p>جارٍ التحميل…</p></div></div>';
    api("GET", "/admin/market").then(function (d) {
      mkt.records = d.records || [];
      mkt.rate = d.usdRate || null;
      if (!mkt.rate) mktF.cur = "USD";
      drawMarket(view);
    }).catch(fail);
  }

  /* boliger fra nettsiden som prisantydninger (beregnes, lagres ikke) */
  function siteRecords() {
    return state.listings.filter(function (l) {
      return l.status !== "draft" && Number(l.size) > 0 && Number(l.price) > 0 && (l.currency !== "SYP" || mkt.rate);
    }).map(function (l) {
      var p = Number(l.price);
      if (l.deal === "rent" && l.rentPeriod === "year") p = p / 12;
      return {
        id: "l" + l.id, listingId: l.id, site: true, kind: "asking", deal: l.deal, gov: l.gov, place: l.place, district: l.district || "",
        type: l.type, finish: l.finish || "", ownership: l.ownership || "", size: Number(l.size),
        priceUsd: l.currency === "SYP" ? p / mkt.rate : p, price: p, currency: l.currency || "USD",
        date: String(l.date || l.createdAt || "").slice(0, 10), source: "عقارات الموقع"
      };
    });
  }
  function median(a) {
    if (!a.length) return 0;
    var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function sqm(r) { return r.priceUsd / r.size; }
  function mktMoney(usd, compact) {
    if (mktF.cur === "SYP" && mkt.rate) {
      var v = usd * mkt.rate;
      if (compact && v >= 1e9) return (Math.round(v / 1e7) / 100) + " مليار ل.س";
      if (compact && v >= 1e6) return (Math.round(v / 1e5) / 10) + " مليون ل.س";
      return fmtN(Math.round(v)) + " ل.س";
    }
    return "$" + fmtN(Math.round(usd));
  }
  function mktPeriodStart() {
    if (mktF.period === "all") return "";
    var d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - Number(mktF.period) + 1);
    return d.toISOString().slice(0, 7) + "-01";
  }
  function mktFiltered() {
    var from = mktPeriodStart();
    return mkt.records.concat(mktF.site ? siteRecords() : []).filter(function (r) {
      if (r.deal !== mktF.deal) return false;
      if (mktF.gov && r.gov !== mktF.gov) return false;
      if (mktF.place && r.place !== mktF.place) return false;
      if (mktF.type && r.type !== mktF.type) return false;
      if (mktF.finish && r.finish !== mktF.finish) return false;
      if (mktF.kind && r.kind !== mktF.kind) return false;
      if (from && r.date < from) return false;
      return r.priceUsd > 0 && r.size > 0;
    });
  }
  function monthLabel(ym, short) {
    var p = ym.split("-");
    return MONTHS_AR[Number(p[1]) - 1] + (short ? "" : " " + p[0]);
  }

  function drawMarket(view) {
    var ref = state.ref, gg = gov(mktF.gov);
    view.innerHTML =
      '<div class="admin-head"><div><h1>مؤشر السوق العقاري</h1><p>سعر المتر المربع وتطوّره من صفقات فعلية وأسعار مطلوبة. هذه الصفحة للإدارة فقط حالياً.</p></div>' +
        '<div class="head-actions"><button type="button" class="btn btn-primary" id="mkt-add">' + icon("plus") + "إضافة سجل سعري</button></div></div>" +
      '<section class="panel mkt-form-panel" id="mkt-form-panel" hidden></section>' +
      '<section class="panel"><div class="filters-row mkt-filters">' +
        '<div class="field mkt-tog"><span class="label">العرض</span><div class="view-toggle" role="radiogroup" aria-label="العرض">' +
          '<button type="button" role="radio" data-mf-deal="sale" aria-checked="' + (mktF.deal === "sale") + '">بيع</button>' +
          '<button type="button" role="radio" data-mf-deal="rent" aria-checked="' + (mktF.deal === "rent") + '">إيجار</button></div></div>' +
        '<div class="field"><label for="mf-gov">المحافظة</label><select id="mf-gov">' + options(ref.governorates.map(function (g) { return [g.id, g.name]; }), mktF.gov, "كل المحافظات") + "</select></div>" +
        '<div class="field"><label for="mf-place">' + (gg ? gg.placeLabel : "المدينة / الحي") + '</label><select id="mf-place"' + (gg ? "" : " disabled") + ">" + (gg ? options(gg.places, mktF.place, "الكل") : '<option value="">اختر المحافظة أولاً</option>') + "</select></div>" +
        '<div class="field"><label for="mf-type">نوع العقار</label><select id="mf-type">' + options(Object.keys(ref.propertyTypes).map(function (k) { return [k, ref.propertyTypes[k]]; }), mktF.type, "كل الأنواع") + "</select></div>" +
        '<div class="field"><label for="mf-finish">الإكساء</label><select id="mf-finish">' + options(ref.finishLevels, mktF.finish, "كل المستويات") + "</select></div>" +
        '<div class="field"><label for="mf-kind">مصدر السعر</label><select id="mf-kind">' + options([["actual", "صفقات فعلية فقط"], ["asking", "أسعار مطلوبة فقط"]], mktF.kind, "الكل") + "</select></div>" +
        '<div class="field"><label for="mf-period">الفترة</label><select id="mf-period">' + options([["12", "آخر 12 شهراً"], ["24", "آخر 24 شهراً"], ["all", "كل الفترات"]], mktF.period) + "</select></div>" +
        '<div class="field mkt-tog"><span class="label">العملة</span><div class="view-toggle" role="radiogroup" aria-label="العملة">' +
          '<button type="button" role="radio" data-mf-cur="USD" aria-checked="' + (mktF.cur === "USD") + '">$</button>' +
          '<button type="button" role="radio" data-mf-cur="SYP" aria-checked="' + (mktF.cur === "SYP") + '"' + (mkt.rate ? "" : ' disabled title="أدخل سعر الصرف في الإعدادات"') + ">ل.س</button></div></div>" +
      "</div>" +
      '<div class="mkt-sub"><label class="check"><input type="checkbox" id="mf-site"' + (mktF.site ? " checked" : "") + "> أضف عقارات الموقع (أسعارها المطلوبة)</label>" +
        '<span class="muted small">' + (mkt.rate ? "سعر الصرف: 1$ = " + fmtN(mkt.rate) + " ل.س" : "لم يُحدَّد سعر الصرف بعد") + ' · <a href="#/settings">تغيير</a></span></div>' +
      "</section>" +
      '<div id="mkt-body"></div>';

    $("#mkt-add").addEventListener("click", function () { openMarketForm(null); });
    $$("[data-mf-deal]", view).forEach(function (b) { b.addEventListener("click", function () { mktF.deal = b.getAttribute("data-mf-deal"); drawMarket(view); }); });
    $$("[data-mf-cur]", view).forEach(function (b) { b.addEventListener("click", function () { if (b.disabled) return; mktF.cur = b.getAttribute("data-mf-cur"); drawMarket(view); }); });
    $("#mf-gov").addEventListener("change", function () { mktF.gov = this.value; mktF.place = ""; drawMarket(view); });
    [["place", "mf-place"], ["type", "mf-type"], ["finish", "mf-finish"], ["kind", "mf-kind"], ["period", "mf-period"]].forEach(function (x) {
      $("#" + x[1]).addEventListener("change", function () { mktF[x[0]] = this.value; mkt.limit = 25; renderMarketBody(); });
    });
    $("#mf-site").addEventListener("change", function () { mktF.site = this.checked; renderMarketBody(); });
    renderMarketBody();
    if (mkt.editing) openMarketForm(mkt.editing);
  }

  function renderMarketBody() {
    var box = $("#mkt-body"); if (!box) return;
    var rows = mktFiltered(), unit = mktF.deal === "rent" ? "/م² شهرياً" : "/م²";
    var act = rows.filter(function (r) { return r.kind === "actual"; }), ask = rows.filter(function (r) { return r.kind === "asking"; });
    var all = median(rows.map(sqm)), ma = median(act.map(sqm)), mk = median(ask.map(sqm));
    var gap = ma && mk ? Math.round((mk - ma) / ma * 1000) / 10 : null;
    var area = rows.length ? Math.round(rows.reduce(function (s, r) { return s + r.size; }, 0) / rows.length) : 0;
    var count = function (n) { return n === 0 ? "لا توجد سجلات" : n === 1 ? "سجل واحد" : n === 2 ? "سجلان" : n <= 10 ? n + " سجلات" : n + " سجلاً"; };
    var fromCount = function (n) { return n === 0 ? "لا توجد سجلات" : "من " + (n === 1 ? "سجل واحد" : n === 2 ? "سجلين" : n <= 10 ? n + " سجلات" : n + " سجلاً"); };
    box.innerHTML =
      '<div class="stats mkt-kpis">' +
        '<div class="stat"><strong>' + (all ? mktMoney(all, true) : "–") + '</strong><span>سعر المتر (الوسيط' + (mktF.deal === "rent" ? "، شهرياً" : "") + ")</span><small>" + fromCount(rows.length) + "</small></div>" +
        '<div class="stat"><strong>' + (ma ? mktMoney(ma, true) : "–") + "</strong><span>سعر المتر في الصفقات الفعلية</span><small>" + count(act.length) + "</small></div>" +
        '<div class="stat"><strong>' + (mk ? mktMoney(mk, true) : "–") + "</strong><span>سعر المتر في الأسعار المطلوبة</span><small>" +
          (gap === null ? count(ask.length) : (gap >= 0 ? "أعلى من الفعلي بـ " : "أقل من الفعلي بـ ") + '<bdi dir="ltr">' + Math.abs(gap) + "%</bdi>") + "</small></div>" +
        '<div class="stat"><strong>' + (area ? fmtN(area) + " م²" : "–") + "</strong><span>متوسط المساحة</span><small>للسجلات المعروضة</small></div>" +
      "</div>" +
      '<p class="muted small mkt-note">«الوسيط» سعر يقع نصف السجلات فوقه ونصفها تحته، فلا يتأثر كثيراً بعقار واحد غالٍ جداً أو رخيص جداً.</p>' +
      '<div class="cols-2 mkt-charts">' +
        '<section class="panel"><div class="panel-head"><h2>تطوّر سعر المتر شهرياً</h2></div><div id="mkt-trend"></div></section>' +
        '<section class="panel"><div class="panel-head"><h2>' + (mktF.gov ? "سعر المتر حسب " + esc(gov(mktF.gov).placeLabel === "الحي" ? "الحي" : "المدينة") : "سعر المتر حسب المحافظة") + '</h2></div><div id="mkt-areas"></div></section>' +
      "</div>" +
      '<section class="panel"><div class="panel-head"><h2>السجلات</h2><span class="muted small">' + count(rows.length) + " حسب التصفية</span></div><div id=\"mkt-table\"></div></section>";
    drawTrend(rows, unit);
    drawAreas(rows, unit);
    drawMarketTable(rows);
  }

  /* linjediagram: median per måned, faktiske (heltrukken, sirkler) og prisantydning (stiplet, firkanter); tid fra høyre mot venstre som resten av panelet */
  function drawTrend(rows, unit) {
    var box = $("#mkt-trend");
    var months = [], from = mktPeriodStart();
    var first = from ? from.slice(0, 7) : rows.reduce(function (m, r) { return !m || r.date < m ? r.date.slice(0, 7) : m; }, "");
    if (!rows.length || !first) { box.innerHTML = '<p class="muted">لا توجد بيانات لهذه التصفية. أضف سجلات سعرية أو غيّر التصفية.</p>'; return; }
    var cur = new Date(first + "-01T00:00:00Z"), end = new Date().toISOString().slice(0, 7);
    while (cur.toISOString().slice(0, 7) <= end && months.length < 120) { months.push(cur.toISOString().slice(0, 7)); cur.setUTCMonth(cur.getUTCMonth() + 1); }
    var series = [["actual", "صفقات فعلية"], ["asking", "أسعار مطلوبة"]].map(function (s) {
      return { key: s[0], name: s[1], pts: months.map(function (m) {
        var v = rows.filter(function (r) { return r.kind === s[0] && r.date.slice(0, 7) === m; }).map(sqm);
        return v.length ? { v: median(v), n: v.length } : null;
      }) };
    });
    var vals = [];
    series.forEach(function (s) { s.pts.forEach(function (p) { if (p) vals.push(p.v); }); });
    var W = Math.max(300, box.clientWidth || 600), H = 240, padT = 16, padB = 30, padStart = mktF.cur === "SYP" ? 104 : 62, padEnd = 18;
    var max = Math.max.apply(null, vals), step = Math.pow(10, Math.floor(Math.log10(max / 3)));
    [1, 2, 2.5, 5, 10].some(function (k) { if (max / (k * step) <= 4) { step = k * step; return true; } return false; });
    var top = Math.ceil(max / step) * step, ticks = [];
    for (var t = 0; t <= top + 1e-9; t += step) ticks.push(t);
    var plotW = W - padStart - padEnd, plotH = H - padT - padB;
    /* RTL: eldste måned til høyre */
    var x = function (i) { return months.length === 1 ? padEnd + plotW / 2 : W - padStart - i * plotW / (months.length - 1); };
    var y = function (v) { return padT + plotH - v / top * plotH; };
    var svg = '<svg class="mkt-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="تطوّر سعر المتر شهرياً">';
    ticks.forEach(function (t) {
      svg += '<line class="mkt-grid' + (t === 0 ? " base" : "") + '" x1="' + padEnd + '" x2="' + (W - padStart + 6) + '" y1="' + y(t) + '" y2="' + y(t) + '"/>' +
        '<text class="mkt-ylab" x="' + (W - 4) + '" y="' + (y(t) + 4) + '">' + esc(mktMoney(t, true)) + "</text>";
    });
    var every = Math.ceil(months.length / Math.max(2, Math.min(6, Math.floor(plotW / 90))));
    months.forEach(function (m, i) {
      if ((months.length - 1 - i) % every === 0) svg += '<text class="mkt-xlab" x="' + x(i) + '" y="' + (H - 8) + '"' + (i === months.length - 1 && i > 0 ? ' style="text-anchor:end"' : "") + ">" + esc(monthLabel(m, months.length > 1 && i !== 0 && i !== months.length - 1 && m.slice(5) !== "01")) + "</text>";
    });
    series.forEach(function (s) {
      var d = "";
      s.pts.forEach(function (p, i) { if (p) d += (d ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1); });
      if (d) svg += '<path class="mkt-line ' + s.key + '" d="' + d + '"/>';
      s.pts.forEach(function (p, i) {
        if (!p) return;
        svg += s.key === "actual" ? '<circle class="mkt-dot actual" cx="' + x(i) + '" cy="' + y(p.v) + '" r="4.5"/>'
          : '<rect class="mkt-dot asking" x="' + (x(i) - 4.5) + '" y="' + (y(p.v) - 4.5) + '" width="9" height="9" rx="1.5"/>';
      });
    });
    svg += '<line class="mkt-cross" id="mkt-cross" y1="' + padT + '" y2="' + (padT + plotH) + '" x1="0" x2="0" visibility="hidden"/>';
    var colW = months.length > 1 ? plotW / (months.length - 1) : plotW;
    months.forEach(function (m, i) {
      svg += '<rect class="mkt-hit" data-i="' + i + '" x="' + (x(i) - colW / 2) + '" y="' + padT + '" width="' + colW + '" height="' + plotH + '" tabindex="0"><title>' + esc(monthLabel(m)) + "</title></rect>";
    });
    svg += "</svg>";
    box.innerHTML =
      '<div class="mkt-legend"><span><i class="lg-actual"></i>صفقات فعلية</span><span><i class="lg-asking"></i>أسعار مطلوبة</span><span class="muted small">' + esc(mktF.cur === "SYP" ? "ل.س" : "$") + esc(unit) + "</span></div>" +
      '<div class="mkt-chart">' + svg + '<div class="chart-tip" id="mkt-tip" hidden></div></div>' +
      '<details class="chart-table"><summary>عرض الأرقام شهراً بشهر</summary><div class="table-wrap"><table class="data"><thead><tr><th>الشهر</th><th>صفقات فعلية</th><th>أسعار مطلوبة</th></tr></thead><tbody>' +
        months.slice().reverse().map(function (m) {
          var i = months.indexOf(m), a = series[0].pts[i], b = series[1].pts[i];
          return "<tr><td>" + esc(monthLabel(m)) + "</td><td>" + (a ? mktMoney(a.v) + ' <small class="muted">(' + a.n + ")</small>" : "–") + "</td><td>" + (b ? mktMoney(b.v) + ' <small class="muted">(' + b.n + ")</small>" : "–") + "</td></tr>";
        }).join("") +
      "</tbody></table></div></details>";
    var tip = $("#mkt-tip"), cross = $("#mkt-cross"), chart = $(".mkt-chart", box);
    function show(el) {
      var i = Number(el.getAttribute("data-i"));
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      tip.innerHTML = "<strong>" + esc(monthLabel(months[i])) + "</strong>" + series.map(function (s) {
        var p = s.pts[i];
        return '<span><i class="lg-' + s.key + '"></i>' + esc(s.name) + ": <b>" + (p ? mktMoney(p.v) : "–") + "</b>" + (p ? ' <small class="muted">(' + p.n + ")</small>" : "") + "</span>";
      }).join("");
      tip.hidden = false;
      var left = x(i) - tip.offsetWidth / 2;
      tip.style.left = Math.max(0, Math.min(chart.clientWidth - tip.offsetWidth, left)) + "px";
    }
    function hide() { tip.hidden = true; cross.setAttribute("visibility", "hidden"); }
    $$(".mkt-hit", box).forEach(function (el) {
      el.addEventListener("mouseenter", function () { show(el); });
      el.addEventListener("focus", function () { show(el); });
      el.addEventListener("mouseleave", hide);
      el.addEventListener("blur", hide);
    });
  }

  /* søylediagram: median per m² per provins (eller by/bydel når en provins er valgt) */
  function drawAreas(rows, unit) {
    var box = $("#mkt-areas"), groups = {};
    rows.forEach(function (r) {
      var k = mktF.gov ? (r.place || "غير محدد") : r.gov;
      (groups[k] = groups[k] || []).push(sqm(r));
    });
    var list = Object.keys(groups).map(function (k) {
      return { name: mktF.gov ? placeShort(k) : govName(k), v: median(groups[k]), n: groups[k].length };
    }).sort(function (a, b) { return b.v - a.v; }).slice(0, 14);
    if (!list.length) { box.innerHTML = '<p class="muted">لا توجد بيانات لهذه التصفية.</p>'; return; }
    var max = list[0].v;
    box.innerHTML = '<ul class="mkt-bars">' + list.map(function (g) {
      return '<li title="' + esc(g.name + ": " + mktMoney(g.v) + " " + unit + " من " + g.n) + '"><span class="mkt-bar-name">' + esc(g.name) + "</span>" +
        '<span class="mkt-bar-track"><span class="mkt-bar" style="width:' + Math.max(2, g.v / max * 100) + '%"></span></span>' +
        '<span class="mkt-bar-val">' + mktMoney(g.v, true) + ' <small class="muted">(' + g.n + ")</small></span></li>";
    }).join("") + "</ul>" +
      '<p class="muted small">الرقم بين قوسين عدد السجلات. الوسيط في كل منطقة' + (mktF.deal === "rent" ? "، شهرياً" : "") + ".</p>";
  }

  function drawMarketTable(rows) {
    var box = $("#mkt-table"), ref = state.ref, LIMIT = mkt.limit;
    if (!rows.length) {
      box.innerHTML = '<div class="empty"><h2>لا توجد سجلات</h2><p>أضف أسعار صفقات فعلية أو أسعاراً مطلوبة من السوق لتظهر هنا وفي المؤشرات.</p></div>';
      return;
    }
    var sorted = rows.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    box.innerHTML = '<div class="table-wrap"><table class="data mkt-table"><thead><tr><th>التاريخ</th><th>المصدر</th><th>المكان</th><th>العقار</th><th>المساحة</th><th>السعر' + (mktF.deal === "rent" ? " الشهري" : "") + "</th><th>سعر المتر</th><th><span class=\"sr-only\">إجراءات</span></th></tr></thead><tbody>" +
      sorted.slice(0, LIMIT).map(function (r) {
        return "<tr><td class=\"c-date\">" + esc(r.date) + "</td>" +
          '<td><span class="mkt-badge ' + r.kind + '">' + MKT_KIND[r.kind] + "</span><small>" + esc(r.source || "") + "</small></td>" +
          '<td class="c-title"><span>' + esc([r.district, placeShort(r.place || "")].filter(Boolean).join("، ") || "—") + "</span><small>" + esc(govName(r.gov)) + "</small></td>" +
          "<td>" + esc(ref.propertyTypes[r.type] || "") + (r.finish ? "<small>" + esc(r.finish) + "</small>" : "") + (r.ownership ? "<small>" + esc(r.ownership) + "</small>" : "") + "</td>" +
          '<td><bdi dir="ltr">' + fmtN(r.size) + "</bdi> م²</td>" +
          "<td>" + mktMoney(r.priceUsd, true) + (r.currency === "SYP" && mktF.cur === "USD" && r.price ? "<small>" + fmtN(r.price) + " ل.س</small>" : "") + "</td>" +
          "<td><b>" + mktMoney(sqm(r), true) + "</b></td>" +
          '<td class="c-actions">' + (r.site
            ? '<a class="btn btn-ghost btn-sm" href="#/listings/' + r.listingId + '">' + icon("edit") + "العقار</a>"
            : '<button type="button" class="btn btn-ghost btn-sm" data-mkt-edit="' + r.id + '">' + icon("edit") + "تعديل</button>" +
              '<button type="button" class="btn btn-danger btn-sm" data-mkt-del="' + r.id + '" aria-label="حذف السجل">' + icon("trash") + "</button>") + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      (sorted.length > LIMIT ? '<p class="mkt-more"><button type="button" class="btn btn-ghost" data-mkt-more>عرض ' + Math.min(25, sorted.length - LIMIT) + " سجلات أخرى</button> <span class=\"muted small\">من أصل " + sorted.length + "</span></p>" : "");
    box.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-mkt-more]")) { mkt.limit += 25; drawMarketTable(rows); return; }
      var b = ev.target.closest("[data-mkt-edit],[data-mkt-del]"); if (!b) return;
      if (b.hasAttribute("data-mkt-edit")) { openMarketForm(Number(b.getAttribute("data-mkt-edit"))); return; }
      var id = Number(b.getAttribute("data-mkt-del"));
      confirmBox("حذف هذا السجل السعري نهائياً؟", "حذف", true).then(function (ok) {
        if (!ok) return;
        api("DELETE", "/admin/market/" + id).then(function () {
          mkt.records = mkt.records.filter(function (x) { return x.id !== id; });
          toast("تم حذف السجل"); renderMarketBody();
        }).catch(fail);
      });
    });
  }

  /* skjema for nytt eller endret prisregistrering, med pris per m² mens man skriver */
  function openMarketForm(id) {
    var panel = $("#mkt-form-panel"), ref = state.ref;
    var r = id ? mkt.records.filter(function (x) { return x.id === id; })[0] : null;
    mkt.editing = r ? id : null;
    r = r || { kind: "actual", deal: mktF.deal, gov: mktF.gov, place: mktF.place, type: mktF.type || "apartment", currency: "USD", date: new Date().toISOString().slice(0, 10) };
    var g = gov(r.gov);
    panel.hidden = false;
    panel.innerHTML =
      '<div class="panel-head"><h2>' + (id ? "تعديل السجل السعري" : "إضافة سجل سعري") + '</h2><button type="button" class="icon-btn" id="mkt-close" aria-label="إغلاق">' + icon("close") + "</button></div>" +
      '<form id="mkt-form" class="form-grid" novalidate>' +
        '<fieldset class="fieldset span-2" data-field="kind"><legend>تصنيف السجل</legend><div class="choice-row">' +
          '<label class="choice"><input type="radio" name="kind" value="actual"' + (r.kind === "actual" ? " checked" : "") + "><span>صفقة فعلية (سعر حقيقي)</span></label>" +
          '<label class="choice"><input type="radio" name="kind" value="asking"' + (r.kind === "asking" ? " checked" : "") + "><span>سعر مطلوب (عرض في السوق)</span></label></div></fieldset>" +
        '<fieldset class="fieldset span-2"><legend>العرض</legend><div class="choice-row">' +
          '<label class="choice"><input type="radio" name="deal" value="sale"' + (r.deal !== "rent" ? " checked" : "") + "><span>بيع</span></label>" +
          '<label class="choice"><input type="radio" name="deal" value="rent"' + (r.deal === "rent" ? " checked" : "") + "><span>إيجار</span></label></div></fieldset>" +
        field("gov", "المحافظة", '<select id="f-gov" name="gov">' + options(ref.governorates.map(function (x) { return [x.id, x.name]; }), r.gov, "اختر المحافظة") + "</select>") +
        '<div class="field" data-field="place"><label for="f-place" id="mkt-place-label">' + (g ? g.placeLabel : "المدينة / الحي") + ' (اختياري)</label><select id="f-place" name="place"></select></div>' +
        field("district", "المنطقة أو الشارع (اختياري)", '<input id="f-district" name="district" maxlength="60" value="' + esc(r.district || "") + '" placeholder="مثال: فيلات غربية">') +
        field("type", "نوع العقار", '<select id="f-type" name="type">' + options(Object.keys(ref.propertyTypes).map(function (k) { return [k, ref.propertyTypes[k]]; }), r.type) + "</select>") +
        field("finish", "الإكساء", '<select id="f-finish" name="finish">' + options(ref.finishLevels, r.finish, "غير محدد") + "</select>") +
        field("ownership", "نوع الملكية", '<select id="f-ownership" name="ownership">' + options(ref.ownershipTypes, r.ownership, "غير محدد") + "</select>") +
        field("size", "المساحة (م²)", '<input id="f-size" name="size" type="number" min="1" step="any" inputmode="decimal" dir="ltr" value="' + (r.size == null ? "" : esc(r.size)) + '">') +
        '<div class="field" data-field="price"><label for="f-price" id="mkt-price-label">' + (r.deal === "rent" ? "الأجرة الشهرية" : "السعر الإجمالي") + "</label>" +
          '<div class="fc-amount"><input id="f-price" name="price" type="number" min="0" step="any" inputmode="decimal" dir="ltr" value="' + (r.price == null ? "" : esc(r.price)) + '">' +
          '<select name="currency" aria-label="العملة">' + options([["USD", "$"], ["SYP", "ل.س"]], r.currency) + "</select></div></div>" +
        field("date", "تاريخ الصفقة أو العرض", '<input id="f-date" name="date" type="date" value="' + esc(r.date || "") + '">') +
        field("source", "المصدر (اختياري)", '<input id="f-source" name="source" maxlength="80" value="' + esc(r.source || "") + '" placeholder="مثال: مكتب عقاري، معاينة، منصة إعلانات">') +
        '<div class="field span-2"><div class="choice-row"><label class="check"><input type="checkbox" name="solar"' + (r.solar ? " checked" : "") + "> طاقة شمسية</label>" +
          '<label class="check"><input type="checkbox" name="water"' + (r.water ? " checked" : "") + "> بئر ماء أو خزان مستقل</label></div></div>" +
        field("notes", "ملاحظات (اختياري)", '<input id="f-notes" name="notes" maxlength="300" value="' + esc(r.notes || "") + '" placeholder="مثال: طابق ثالث، إطلالة مفتوحة">', "span-2") +
        '<div class="mkt-preview span-2" id="mkt-preview" aria-live="polite"></div>' +
        '<div class="span-2 mkt-form-actions"><button type="submit" class="btn btn-primary">' + icon("check") + (id ? "حفظ التعديل" : "حفظ السجل") + '</button><button type="button" class="btn btn-ghost" id="mkt-cancel">إلغاء</button></div>' +
      "</form>";
    var form = $("#mkt-form"), f = form.elements;
    function fillPlace(sel) {
      var gg = gov(f.gov.value);
      $("#mkt-place-label").textContent = (gg ? gg.placeLabel : "المدينة / الحي") + " (اختياري)";
      f.place.innerHTML = gg ? options(gg.places, sel, "غير محدد") : '<option value="">اختر المحافظة أولاً</option>';
      f.place.disabled = !gg;
    }
    fillPlace(r.place);
    function preview() {
      var size = Number(f.size.value), price = Number(f.price.value), syp = f.currency.value === "SYP", rent = f.deal.value === "rent";
      $("#mkt-price-label").textContent = rent ? "الأجرة الشهرية" : "السعر الإجمالي";
      var usd = syp ? (mkt.rate ? price / mkt.rate : 0) : price;
      $("#mkt-preview").innerHTML = syp && !mkt.rate ? icon("alert") + ' أدخل سعر صرف الدولار في <a href="#/settings">الإعدادات</a> لتسجيل أسعار بالليرة.'
        : size > 0 && price > 0 ? "<span>سعر المتر: <b>$" + fmtN(Math.round(usd / size)) + "</b>" + (rent ? " شهرياً" : "") + "</span>" +
          (mkt.rate ? "<span>بالليرة: <b>" + fmtN(Math.round(usd / size * mkt.rate)) + " ل.س</b></span><span>السعر بالدولار: <b>$" + fmtN(Math.round(usd)) + "</b></span>" : "")
        : '<span class="muted">اكتب المساحة والسعر لترى سعر المتر.</span>';
    }
    preview();
    form.addEventListener("input", preview);
    form.addEventListener("change", function (ev) { if (ev.target === f.gov) fillPlace(""); preview(); });
    function close() { panel.hidden = true; panel.innerHTML = ""; mkt.editing = null; }
    $("#mkt-close").addEventListener("click", close);
    $("#mkt-cancel").addEventListener("click", close);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var body = {
        kind: (form.querySelector('input[name="kind"]:checked') || {}).value, deal: f.deal.value, gov: f.gov.value, place: f.place.value, district: f.district.value,
        type: f.type.value, finish: f.finish.value, ownership: f.ownership.value, size: f.size.value, price: f.price.value, currency: f.currency.value,
        rate: f.currency.value === "SYP" ? mkt.rate : "", date: f.date.value, solar: f.solar.checked, water: f.water.checked, source: f.source.value, notes: f.notes.value
      };
      api(id ? "PUT" : "POST", "/admin/market" + (id ? "/" + id : ""), body).then(function (d) {
        if (id) mkt.records = mkt.records.map(function (x) { return x.id === id ? d.record : x; });
        else mkt.records.unshift(d.record);
        toast(id ? "تم حفظ التعديل" : "تم حفظ السجل، وتحدّثت المؤشرات");
        if (id) close();
        else { f.size.value = ""; f.price.value = ""; f.district.value = ""; f.notes.value = ""; preview(); f.size.focus(); }
        renderMarketBody();
      }).catch(function (e) {
        if (e.status === 400) { showErrors(form, e.errors); toast(e.message, true); } else fail(e);
      });
    });
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
    (id ? f.size : f.gov.value ? f.size : f.gov).focus({ preventScroll: true });
  }

  var mktResize = null;
  window.addEventListener("resize", function () {
    clearTimeout(mktResize);
    mktResize = setTimeout(function () { if ($("#mkt-body") && location.hash === "#/market") renderMarketBody(); }, 200);
  });

  /* ---------- الخرائط: لصق رابط أو إحداثيات، والمعالم القريبة ---------- */
  /*
   * Leser posisjonen fra det administratoren limer inn:
   * Google Maps (…/@33.51,36.27,17z, …!3d33.51!4d36.27, ?q=33.51,36.27), Apple Maps (?ll=, ?coordinate=),
   * OpenStreetMap (#map=17/33.51/36.27, ?mlat=&mlon=), geo:-lenker, grader/minutter/sekunder og «33.51, 36.27».
   */
  function parseCoords(text) {
    var t = String(text || "").trim();
    if (!t) return null;
    t = t.replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[\u06F0-\u06F9]/g, function (d) { return d.charCodeAt(0) - 0x6F0; })
      .replace(/\u060C/g, ",").replace(/\u066B/g, ".");
    try { t = decodeURIComponent(t); } catch (err) { /* behold teksten */ }
    var N = "(-?\\d{1,3}(?:\\.\\d+)?)", m;
    var isLink = /^(https?:|geo:|www\.|maps\.|[a-z0-9.-]+\.[a-z]{2,}\/)/i.test(t);
    function out(a, b, src) {
      var la = Number(a), lo = Number(b);
      if (!isFinite(la) || !isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
      // noen lim inn lengde først: bytt hvis det bare da havner i Syria
      var inSy = function (x, y) { return x > 32 && x < 37.5 && y > 35.4 && y < 42.6; };
      if (!inSy(la, lo) && inSy(lo, la)) { var s = la; la = lo; lo = s; }
      return { lat: la, lng: lo, src: src };
    }
    if ((m = t.match(new RegExp("!3d" + N + "!4d" + N)))) return out(m[1], m[2], "الرابط");
    if ((m = t.match(new RegExp("[?&](?:q|query|ll|sll|daddr|destination|coordinate|center)=" + N + ",\\s*" + N)))) return out(m[1], m[2], "الرابط");
    if ((m = t.match(new RegExp("[?&]mlat=" + N + "&mlon=" + N)))) return out(m[1], m[2], "الرابط");
    if ((m = t.match(new RegExp("#map=\\d+(?:\\.\\d+)?/" + N + "/" + N)))) return out(m[1], m[2], "الرابط");
    if ((m = t.match(new RegExp("@" + N + "," + N)))) return out(m[1], m[2], "الرابط");
    if ((m = t.match(new RegExp("^geo:" + N + "," + N, "i")))) return out(m[1], m[2], "الرابط");
    if (isLink) return null;
    var D = "(\\d{1,3})\\s*°\\s*(\\d{1,2})\\s*['′’]\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*(?:\"|″|”|'')?\\s*";
    if ((m = t.match(new RegExp("^" + D + "([NSشج])[\\s,]+" + D + "([EWشغ])$", "i")))) {
      var dms = function (d, mi, se) { return Number(d) + Number(mi) / 60 + Number(se) / 3600; };
      var la = dms(m[1], m[2], m[3]), lo = dms(m[5], m[6], m[7]);
      if (/[Sج]/i.test(m[4])) la = -la;
      if (/[Wغ]/i.test(m[8])) lo = -lo;
      return out(la, lo, "الإحداثيات");
    }
    if ((m = t.match(new RegExp("^\\(?" + N + "\\s*[,\\s]\\s*" + N + "\\)?$"))) && m[1].indexOf(".") !== -1 && m[2].indexOf(".") !== -1) return out(m[1], m[2], "الإحداثيات");
    return null;
  }

  var NEARBY_CATS = [["school", "التعليم"], ["health", "الصحة"], ["pharmacy", "الصيدليات"], ["shop", "التسوّق"], ["worship", "دور العبادة"], ["park", "الحدائق والملاعب"], ["university", "الجامعات والمعاهد"], ["transport", "المواصلات"]];
  var NEARBY_KIND = {
    kindergarten: "روضة أطفال", school: "مدرسة", university: "جامعة", college: "معهد", hospital: "مستشفى", clinic: "مركز صحي", doctors: "عيادة",
    pharmacy: "صيدلية", mosque: "جامع", church: "كنيسة", worship: "دار عبادة", supermarket: "سوبرماركت", convenience: "بقالية", bakery: "فرن",
    marketplace: "سوق", mall: "مركز تسوق", park: "حديقة", playground: "ملعب أطفال", bus_station: "كراج"
  };
  function nearbyKind(t) {
    var a = t.amenity, sh = t.shop, le = t.leisure;
    if (a === "kindergarten" || a === "school") return ["school", a];
    if (a === "university" || a === "college") return ["university", a];
    if (a === "hospital" || a === "clinic" || a === "doctors") return ["health", a];
    if (a === "pharmacy") return ["pharmacy", "pharmacy"];
    if (a === "place_of_worship") return ["worship", t.religion === "muslim" ? "mosque" : t.religion === "christian" ? "church" : "worship"];
    if (a === "marketplace") return ["shop", "marketplace"];
    if (sh === "supermarket" || sh === "convenience" || sh === "bakery" || sh === "mall") return ["shop", sh];
    if (le === "park" || le === "playground") return ["park", le];
    if (a === "bus_station") return ["transport", "bus_station"];
    return null;
  }
  /* henter steder innen 1,5 km fra OpenStreetMap (Overpass) og beholder de fem nærmeste av hver kategori */
  function fetchNearby(at) {
    var A = "(around:1500," + at.lat + "," + at.lng + ")";
    var q = "[out:json][timeout:25];(" +
      "nwr" + A + '["amenity"~"^(kindergarten|school|university|college|hospital|clinic|doctors|pharmacy|place_of_worship|marketplace|bus_station)$"];' +
      "nwr" + A + '["shop"~"^(supermarket|convenience|bakery|mall)$"];' +
      "nwr" + A + '["leisure"~"^(park|playground)$"];' +
      ");out center tags 400;";
    return fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        var all = [];
        (d.elements || []).forEach(function (el) {
          var t = el.tags || {}, ck = nearbyKind(t);
          var la = el.lat != null ? el.lat : el.center && el.center.lat, lo = el.lon != null ? el.lon : el.center && el.center.lon;
          if (!ck || la == null || lo == null) return;
          var name = String(t["name:ar"] || t.name || "").trim().slice(0, 80);
          all.push({ c: ck[0], k: ck[1], n: name, lat: Math.round(la * 1e5) / 1e5, lng: Math.round(lo * 1e5) / 1e5, d: MAPKIT.km([at.lat, at.lng], [la, lo]) });
        });
        all.sort(function (a, b) { return a.d - b.d; });
        var per = {}, seen = {};
        return all.filter(function (x) {
          var key = x.c + "|" + (x.n || x.lat + "," + x.lng);
          if (seen[key]) return false; // samme sted registrert flere ganger
          seen[key] = 1;
          return (per[x.c] = (per[x.c] || 0) + 1) <= 5;
        }).map(function (x) { return { c: x.c, k: x.k, n: x.n, lat: x.lat, lng: x.lng }; });
      });
  }

  /* ---------- قائمة العقارات ---------- */
  var listFilter = { q: "", deal: "", status: "", gov: "", view: "list" };
  function viewListings(view) {
    var counts = {};
    state.listings.forEach(function (l) { counts[l.status] = (counts[l.status] || 0) + 1; });
    view.innerHTML =
      '<div class="admin-head"><div><h1>العقارات</h1><p>' + state.listings.length + " عقار مسجّل</p></div>" +
        '<div class="head-actions">' +
          '<div class="view-toggle" role="radiogroup" aria-label="طريقة العرض">' +
            '<button type="button" role="radio" data-view="list" aria-checked="' + (listFilter.view !== "map") + '">' + icon("list") + "قائمة</button>" +
            '<button type="button" role="radio" data-view="map" aria-checked="' + (listFilter.view === "map") + '">' + icon("map") + "خريطة</button></div>" +
          '<a class="btn btn-primary" href="#/listings/new">' + icon("plus") + "إضافة عقار</a></div></div>" +
      '<section class="panel">' +
        '<div class="filters-row">' +
          '<div class="field grow"><label for="lf-q">بحث</label><input id="lf-q" type="search" placeholder="العنوان، الحي، رقم العقار" value="' + esc(listFilter.q) + '"></div>' +
          '<div class="field"><label for="lf-deal">العرض</label><select id="lf-deal">' + options([["sale", "للبيع"], ["rent", "للإيجار"]], listFilter.deal, "الكل") + "</select></div>" +
          '<div class="field"><label for="lf-status">الحالة</label><select id="lf-status">' + options(Object.keys(STATUS).map(function (k) { return [k, STATUS[k] + " (" + (counts[k] || 0) + ")"]; }), listFilter.status, "كل الحالات") + "</select></div>" +
          '<div class="field"><label for="lf-gov">المحافظة</label><select id="lf-gov">' + options(state.ref.governorates.map(function (g) { return [g.id, g.name]; }), listFilter.gov, "كل المحافظات") + "</select></div>" +
        "</div>" +
      "</section>" +
      '<section class="panel" id="list-body"></section>';
    ["q", "deal", "status", "gov"].forEach(function (k) {
      $("#lf-" + k).addEventListener(k === "q" ? "input" : "change", function () { listFilter[k] = this.value.trim(); renderListTable(); });
    });
    $$(".view-toggle [data-view]", view).forEach(function (b) {
      b.addEventListener("click", function () { location.hash = b.getAttribute("data-view") === "map" ? "#/listings/map" : "#/listings"; });
    });
    renderListTable();
  }

  /* خريطة كل العقارات في لوحة التحكم، مع قائمة العقارات التي لم يُحدَّد موقعها */
  function renderListMap(box, rows) {
    var placed = rows.filter(function (l) { return typeof l.lat === "number" && typeof l.lng === "number"; });
    var missing = rows.filter(function (l) { return typeof l.lat !== "number"; });
    box.innerHTML =
      '<div class="admin-map" id="admin-map"><p class="muted small">جارٍ تحميل الخريطة…</p></div>' +
      '<div class="admin-map-legend"><span><i class="lg-sale"></i>منشور للبيع</span><span><i class="lg-rent"></i>منشور للإيجار</span><span><i class="lg-draft"></i>مسودة</span><span><i class="lg-done"></i>مباع أو مؤجّر</span></div>' +
      (missing.length
        ? '<div class="no-loc"><h3>' + icon("alert") + "عقارات بلا موقع على الخريطة (" + missing.length + ")</h3>" +
          '<p class="muted small">تظهر هذه العقارات في الموقع في وسط المدينة أو الحي فقط. افتح العقار وحدّد مكانه على الخريطة.</p><ul class="mini-list">' +
          missing.map(function (l) {
            return '<li><div><a href="#/listings/' + l.id + '">' + esc(l.title) + "</a><small>#" + l.id + " · " + esc(locationLabel(l)) + "</small></div>" +
              '<span class="status st-' + l.status + '">' + STATUS[l.status] + "</span></li>";
          }).join("") + "</ul></div>"
        : '<p class="muted small no-loc-ok">' + icon("check") + "كل العقارات المعروضة هنا لها موقع على الخريطة.</p>");
    function pinIcon(list, spot) {
      var l = list[0].l;
      if (list.length > 1 && !spot) return MAPKIT.pinIcon(list, spot);
      var st = l.status === "published" ? (l.deal === "rent" ? "is-rent" : "is-sale") : l.status === "draft" ? "st-draft" : "st-done";
      var text = list.length > 1 ? list.length + " عقارات" : MAPKIT.pinPrice(l);
      return L.divIcon({ className: "atlas-pin " + st, html: "<span>" + esc(text) + "</span>", iconSize: [0, 0] });
    }
    function popup(list) {
      return '<div class="admin-pop">' + list.map(function (x) {
        var l = x.l;
        return '<a class="admin-pop-item" href="#/listings/' + l.id + '">' +
          (l.images && l.images[0] ? '<img src="' + esc(imgSrc(l.images[0])) + '" alt="">' : '<span class="admin-pop-noimg">' + icon("image") + "</span>") +
          "<span><strong>" + esc(l.title) + "</strong><small>#" + l.id + " · " + esc(priceText(l)) + '</small><span class="status st-' + l.status + '">' + STATUS[l.status] + "</span></span></a>";
      }).join("") + "</div>";
    }
    Promise.all([MAPKIT.loadLeaflet("../"), MAPKIT.json("../assets/map/syria.json")]).then(function (res) {
      var el = $("#admin-map");
      if (!el || !document.body.contains(el)) return;
      var data = res[1];
      el.innerHTML = "";
      var m = L.map(el, { zoomSnap: 0.5, minZoom: 6, maxZoom: 18, scrollWheelZoom: false });
      m.attributionControl.setPrefix(false);
      m.attributionControl.addAttribution("OCHA · Leaflet");
      m.setView([34.8, 38.5], 6.5);
      MAPKIT.baseMap(m, data);
      MAPKIT.baseDetail(m, data, "../");
      MAPKIT.streets(m);
      var cl = MAPKIT.cluster(m, {
        icon: pinIcon, popup: popup,
        title: function (list, spot) { return list.length === 1 ? list[0].l.title : list.length + " عقارات" + (spot ? "" : "، اضغط للتكبير"); }
      });
      cl.set(placed.map(function (l) { return { at: [l.lat, l.lng], l: l }; }));
      if (placed.length) m.fitBounds(L.latLngBounds(placed.map(function (l) { return [l.lat, l.lng]; })), { padding: [48, 48], maxZoom: 15 });
      m.once("click focus", function () { m.scrollWheelZoom.enable(); });
    }).catch(function () {
      var el = $("#admin-map"); if (el) el.innerHTML = '<p class="muted small">تعذّر تحميل الخريطة.</p>';
    });
  }

  function renderListTable() {
    var box = $("#list-body");
    var q = listFilter.q;
    var rows = state.listings.filter(function (l) {
      if (listFilter.deal && l.deal !== listFilter.deal) return false;
      if (listFilter.status && l.status !== listFilter.status) return false;
      if (listFilter.gov && l.gov !== listFilter.gov) return false;
      if (q) {
        var hay = [l.title, l.place, l.district, govName(l.gov), "#" + l.id, String(l.id)].join(" ");
        if (hay.indexOf(q.replace(/^#/, "")) === -1 && hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    if (!rows.length) {
      box.innerHTML = '<div class="empty"><h2>لا توجد عقارات مطابقة</h2><p>غيّر التصفية أو أضف عقاراً جديداً.</p><a class="btn btn-primary" href="#/listings/new">إضافة عقار</a></div>';
      return;
    }
    if (listFilter.view === "map") { renderListMap(box, rows); return; }
    box.innerHTML =
      '<div class="table-wrap"><table class="data"><thead><tr><th><span class="sr-only">الصورة</span></th><th>العقار</th><th>السعر</th><th>الحالة</th><th>مميز</th><th>آخر تعديل</th><th><span class="sr-only">إجراءات</span></th></tr></thead><tbody>' +
      rows.map(function (l) {
        var types = state.ref.propertyTypes;
        return "<tr>" +
          '<td class="c-thumb">' + (l.images && l.images[0] ? '<img src="' + esc(imgSrc(l.images[0])) + '" alt="" loading="lazy">' : '<span class="muted">' + icon("image") + "</span>") + "</td>" +
          '<td class="c-title"><a href="#/listings/' + l.id + '">' + esc(l.title) + "</a><small>#" + l.id + " · " + esc(types[l.type] || "") + " " + (l.deal === "rent" ? "للإيجار" : "للبيع") + " · " + esc(locationLabel(l)) + "</small>" +
            (l.registry && l.registry.marks === "some" ? '<span class="reg-flag">' + icon("alert") + "على القيد إشارات</span>" : "") + "</td>" +
          '<td class="c-price"><bdi>' + esc(priceText(l)) + "</bdi></td>" +
          '<td><select data-status="' + l.id + '" aria-label="حالة العقار">' + options(Object.keys(STATUS).map(function (k) { return [k, STATUS[k]]; }), l.status) + "</select></td>" +
          '<td><button type="button" class="star" data-featured="' + l.id + '" aria-pressed="' + (l.featured ? "true" : "false") + '" aria-label="عقار مميز" title="يظهر في الصفحة الرئيسية">★</button></td>' +
          '<td class="c-date">' + fmtDate(l.updatedAt) + "</td>" +
          '<td class="c-actions">' +
            '<a class="btn btn-ghost btn-sm" href="#/listings/' + l.id + '">' + icon("edit") + "تعديل</a>" +
            (l.status === "published" ? '<a class="btn btn-ghost btn-sm" href="../property.html?id=' + l.id + '" target="_blank" rel="noopener">' + icon("eye") + "عرض</a>" : "") +
            '<button type="button" class="btn btn-danger btn-sm" data-delete="' + l.id + '" aria-label="حذف">' + icon("trash") + "</button>" +
          "</td></tr>";
      }).join("") + "</tbody></table></div>";

    $$("[data-status]", box).forEach(function (sel) {
      sel.addEventListener("change", function () {
        var id = Number(sel.getAttribute("data-status"));
        var old = findListing(id).status;
        api("PATCH", "/admin/listings/" + id, { status: sel.value }).then(function (d) {
          replaceListing(d.listing); toast("تم تغيير الحالة إلى «" + STATUS[d.listing.status] + "»");
        }).catch(function (e) {
          sel.value = old;
          if (e.errors && e.errors.images) toast(e.errors.images, true); else fail(e);
        });
      });
    });
    $$("[data-featured]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var id = Number(b.getAttribute("data-featured"));
        var next = b.getAttribute("aria-pressed") !== "true";
        api("PATCH", "/admin/listings/" + id, { featured: next }).then(function (d) {
          replaceListing(d.listing);
          b.setAttribute("aria-pressed", next ? "true" : "false");
          toast(next ? "سيظهر العقار في الصفحة الرئيسية" : "لم يعد العقار مميزاً");
        }, fail);
      });
    });
    $$("[data-delete]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var l = findListing(Number(b.getAttribute("data-delete")));
        deleteListing(l, renderListTable);
      });
    });
  }

  function findListing(id) { return state.listings.find(function (l) { return l.id === id; }) || null; }
  function replaceListing(row) {
    var i = state.listings.findIndex(function (l) { return l.id === row.id; });
    if (i === -1) state.listings.unshift(row); else state.listings[i] = row;
  }
  function deleteListing(l, after) {
    confirmBox("حذف العقار «" + l.title + "» نهائياً مع صوره؟ لا يمكن التراجع عن ذلك.", "حذف العقار", true).then(function (ok) {
      if (!ok) return;
      api("DELETE", "/admin/listings/" + l.id).then(function () {
        state.listings = state.listings.filter(function (x) { return x.id !== l.id; });
        toast("تم حذف العقار");
        after();
      }, fail);
    });
  }

  /* ---------- تحرير عقار ---------- */
  /* forminsker et bilde i nettleseren før opplasting (fjerner også GPS og annen informasjon i filen) */
  function resizeImage(file, maxSize) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () {
        var max = maxSize || 1600, w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        var ctx = c.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (b) resolve(b); else reject(new Error("تعذّرت معالجة الصورة " + file.name)); }, "image/jpeg", 0.82);
      };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error("تعذّرت قراءة الصورة " + file.name + ". استخدم JPG أو PNG.")); };
      im.src = url;
    });
  }
  /* laster opp ett bilde med liten versjon; gir stien, f.eks. uploads/abc.jpg */
  function uploadOne(file, maxSize) {
    return resizeImage(file, maxSize).then(function (blob) { return api("POST", "/admin/uploads", blob); }).then(function (d) {
      var id = d.path.replace(/^uploads\//, "").replace(/\.\w+$/, "");
      return resizeImage(file, 640).then(function (small) { return api("POST", "/admin/uploads?thumb=" + id, small); }).catch(function () {}).then(function () { return d.path; });
    });
  }

  function viewEditor(view, id, copyFrom) {
    var ref = state.ref;
    var l;
    if (id) {
      l = findListing(id);
      if (!l) { view.innerHTML = '<div class="panel empty"><h1>العقار غير موجود</h1><a class="btn btn-primary" href="#/listings">العودة إلى العقارات</a></div>'; return; }
    } else if (copyFrom && findListing(copyFrom)) {
      l = JSON.parse(JSON.stringify(findListing(copyFrom)));
      delete l.id; delete l.createdAt; delete l.updatedAt; delete l.date;
      l.title = l.title + " (نسخة)";
      l.status = "draft";
      if (l.registry) l.registry = { zone: l.registry.zone, legalType: l.registry.legalType, use: l.registry.use };
    } else {
      l = { deal: "sale", type: "apartment", status: "draft", currency: state.settings.defaultCurrency || "USD", rentPeriod: "month", images: [], features: [], gov: "", place: "" };
    }
    var images = (l.images || []).slice();
    var features = (l.features || []).slice();
    var uploading = 0;
    dirty = false;

    var g = gov(l.gov);
    var types = Object.keys(ref.propertyTypes).map(function (k) { return [k, ref.propertyTypes[k]]; });
    var num = function (name, label, val, attrs) {
      return field(name, label, '<input id="f-' + name + '" name="' + name + '" type="number" inputmode="decimal" dir="ltr" ' + (attrs || "") + ' value="' + (val == null ? "" : esc(val)) + '">');
    };

    view.innerHTML =
      '<div class="admin-head"><div><h1>' + (id ? "تعديل العقار #" + id : "إضافة عقار جديد") + "</h1>" +
        "<p>" + (id ? esc(l.title) : "املأ المعلومات وأضف الصور، ثم اختر «منشور» ليظهر العقار في الموقع.") + "</p></div>" +
        '<div class="head-actions"><a class="btn btn-ghost" href="#/listings">العودة إلى القائمة</a></div></div>' +
      '<form class="editor" id="editor" novalidate>' +
        '<div class="editor-main">' +
          '<section class="panel"><h2>المعلومات الأساسية</h2><div class="form-grid">' +
            '<fieldset class="fieldset span-2" data-field="deal"><legend>نوع العرض</legend><div class="choice-row">' +
              '<label class="choice"><input type="radio" name="deal" value="sale"' + (l.deal === "sale" ? " checked" : "") + "><span>للبيع</span></label>" +
              '<label class="choice"><input type="radio" name="deal" value="rent"' + (l.deal === "rent" ? " checked" : "") + "><span>للإيجار</span></label>" +
            "</div></fieldset>" +
            field("type", "نوع العقار", '<select id="f-type" name="type">' + options(types, l.type) + "</select>") +
            field("title", "عنوان الإعلان", '<input id="f-title" name="title" maxlength="120" value="' + esc(l.title || "") + '" placeholder="مثال: شقة سوبر ديلوكس بإطلالة مفتوحة">', "span-2") +
            field("description", "الوصف", '<textarea id="f-description" name="description" rows="6" maxlength="5000" placeholder="صف العقار: الغرف، الإطلالة، القرب من الخدمات، حالة البناء…">' + esc(l.description || "") + "</textarea>", "span-2") +
          "</div></section>" +

          '<section class="panel"><h2>الموقع</h2><div class="form-grid">' +
            field("gov", "المحافظة", '<select id="f-gov" name="gov">' + options(ref.governorates.map(function (x) { return [x.id, x.name]; }), l.gov, "اختر المحافظة") + "</select>") +
            '<div class="field" data-field="place"><label for="f-place" id="f-place-label">' + (g ? g.placeLabel : "المدينة / الحي") + '</label><select id="f-place" name="place"></select></div>' +
            field("district", "المنطقة أو الشارع (اختياري)", '<input id="f-district" name="district" maxlength="60" value="' + esc(l.district || "") + '" placeholder="مثال: فيلات غربية">', "span-2") +
            '<div class="field span-2" data-field="lat"><span class="label">الموقع على الخريطة</span>' +
              '<p class="muted small" style="margin:0">ابحث عن الحي أو البلدة، أو الصق رابط الموقع من خرائط Google أو Apple أو الإحداثيات. ثم اضغط على الخريطة في مكان العقار بالضبط، أو اسحب العلامة.</p>' +
              '<div class="loc-search"><label class="sr-only" for="loc-q">ابحث عن مكان أو الصق رابط الموقع</label>' + icon("search") +
                '<input id="loc-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search" placeholder="ابحث عن حي أو بلدة، أو الصق رابط خرائط Google أو الإحداثيات" role="combobox" aria-expanded="false" aria-controls="loc-results" aria-autocomplete="list">' +
                '<ul class="loc-results" id="loc-results" role="listbox" hidden></ul></div>' +
              '<p class="loc-msg" id="loc-msg" role="status" hidden></p>' +
              '<div class="loc-map" id="loc-map"><p class="muted small">جارٍ تحميل الخريطة…</p></div>' +
              '<div class="loc-tools"><span class="loc-read" id="loc-read"></span>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="loc-me">' + icon("pin") + "استخدم موقعي الحالي</button>" +
                '<button type="button" class="btn btn-ghost btn-sm" id="loc-clear">' + icon("trash") + "إزالة الموقع</button></div>" +
              '<p class="loc-warn" id="loc-warn" hidden></p>' +
              '<p class="loc-suggest" id="loc-suggest" hidden></p>' +
              '<p class="muted small loc-note" id="loc-note" hidden>خريطة الشوارع غير متاحة هنا، فتظهر خريطة مبسطة بالمحافظات والمدن والقرى. كبّر الخريطة لرؤية أسماء القرى والأحياء.</p>' +
              '<label class="check"><input type="checkbox" name="exactLocation"' + (l.exactLocation ? " checked" : "") + "> أظهر الموقع الدقيق للزوار</label>" +
              '<p class="muted small" style="margin:0">إذا لم تختر ذلك يرى الزوار منطقة تقريبية بقطر نصف كيلومتر تقريباً، ولا يُرسَل الموقع الدقيق إلى المتصفح.</p>' +
              '<div class="nearby-box" id="nearby-box"><div class="nearby-head"><h3>معالم قريبة تظهر في الإعلان</h3>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="nearby-refresh">' + icon("refresh") + "جلب من جديد</button></div>" +
                '<p class="muted small" id="nearby-status"></p><div class="nearby-list" id="nearby-list"></div></div>' +
            "</div>" +
          "</div></section>" +

          '<section class="panel"><h2>السعر</h2><div class="form-grid">' +
            field("price", '<span id="price-label">' + (l.deal === "rent" ? "قيمة الإيجار" : "السعر") + "</span>", '<input id="f-price" name="price" type="number" min="0" inputmode="decimal" dir="ltr" value="' + (l.price == null ? "" : esc(l.price)) + '">') +
            field("currency", "العملة", '<select id="f-currency" name="currency">' + options([["USD", "دولار أمريكي ($)"], ["SYP", "ليرة سورية (ل.س)"]], l.currency) + "</select>") +
            '<div class="field" data-field="rentPeriod" id="rent-period-box"' + (l.deal === "rent" ? "" : " hidden") + '><label for="f-rentPeriod">نوع الإيجار</label><select id="f-rentPeriod" name="rentPeriod">' + options([["month", "شهري"], ["year", "سنوي"]], l.rentPeriod || "month") + "</select></div>" +
            '<div class="field" style="justify-content:end"><label class="check"><input type="checkbox" name="negotiable"' + (l.negotiable ? " checked" : "") + "> السعر قابل للتفاوض</label></div>" +
            '<div class="rent-extra span-2 form-grid" id="rent-extra"' + (l.deal === "rent" ? "" : " hidden") + ">" +
              num("advanceMonths", "الدفعة المقدمة (عدد الأشهر، اختياري)", l.advanceMonths, 'min="0" max="24" step="1"') +
              num("deposit", "التأمين (بنفس العملة، اختياري)", l.deposit, 'min="0"') +
            "</div>" +
          "</div></section>" +

          '<section class="panel"><h2>المواصفات</h2><div class="form-grid">' +
            num("size", "المساحة (م²)", l.size, 'min="0"') +
            num("land", "مساحة الأرض (م²، اختياري)", l.land, 'min="0"') +
            num("rooms", "غرف النوم", l.rooms, 'min="0" max="50" step="1"') +
            num("baths", "الحمامات", l.baths, 'min="0" max="50" step="1"') +
            num("floor", "الطابق (0 = أرضي)", l.floor, 'min="-5" max="200" step="1"') +
            num("totalFloors", "عدد طوابق البناء", l.totalFloors, 'min="0" max="200" step="1"') +
            num("year", "سنة البناء", l.year, 'min="1000" step="1"') +
            field("finish", "الإكساء", '<select id="f-finish" name="finish">' + options(ref.finishLevels, l.finish, "غير محدد") + "</select>") +
            field("direction", "الاتجاه", '<select id="f-direction" name="direction">' + options(ref.directions, l.direction, "غير محدد") + "</select>") +
            field("ownership", "نوع الملكية", '<select id="f-ownership" name="ownership">' + options(ref.ownershipTypes, l.ownership, "غير محدد") + "</select>") +
            '<div class="field span-2"><label class="check"><input type="checkbox" name="furnished"' + (l.furnished ? " checked" : "") + "> العقار مفروش</label></div>" +
          "</div></section>" +

          registryPanel(l.registry || {}) +

          '<section class="panel"><h2>المزايا والخدمات</h2><div class="feature-chips" id="feature-chips"></div>' +
            '<div class="add-row"><input id="feature-new" maxlength="60" placeholder="ميزة أخرى، مثال: إطلالة على قاسيون" aria-label="ميزة جديدة"><button type="button" class="btn btn-ghost" id="feature-add">' + icon("plus") + "إضافة</button></div>" +
          "</section>" +

          '<section class="panel" data-field="images"><div class="panel-head"><h2>الصور</h2><span class="muted small">الصورة الأولى هي الصورة الرئيسية. تُصغَّر الصور تلقائياً قبل الرفع.</span></div><div class="thumbs" id="thumbs"></div></section>' +
          '<section class="panel" data-field="floorplan"><div class="panel-head"><h2>مخطط العقار (اختياري)</h2><span class="muted small">صورة لمخطط الشقة أو البيت تظهر تحت زر «المخطط» في الإعلان.</span></div><div class="thumbs" id="plan-box"></div></section>' +
          '<section class="panel" data-field="viewings"><div class="panel-head"><h2>مواعيد المعاينة (اختياري)</h2><span class="muted small">حتى 6 مواعيد. تختفي المواعيد الماضية من الموقع تلقائياً.</span></div>' +
            '<div class="viewing-rows" id="viewing-rows"></div>' +
            '<button type="button" class="btn btn-ghost" id="viewing-add">' + icon("plus") + "إضافة موعد</button>" +
            field("viewingNote", "ملاحظة تظهر مع المواعيد", '<textarea id="f-viewingNote" name="viewingNote" rows="2" maxlength="300" placeholder="مثال: أهلاً بك في المعاينة! احجز موعدك مسبقاً، وتواصل مع الوسيط إن كانت لديك أسئلة.">' + esc(l.viewingNote || "") + "</textarea>") +
          "</section>" +
        "</div>" +

        '<aside class="editor-side">' +
          '<section class="panel"><h2>النشر</h2><div style="display:grid; gap:1rem">' +
            field("status", "الحالة", '<select id="f-status" name="status">' + options(Object.keys(STATUS).map(function (k) { return [k, STATUS[k]]; }), l.status) + "</select>") +
            '<label class="check"><input type="checkbox" name="featured"' + (l.featured ? " checked" : "") + "> عقار مميز (يظهر في الصفحة الرئيسية)</label>" +
            field("agent", "الوسيط المسؤول", '<select id="f-agent" name="agent">' + options(state.agents.map(function (a) { return [a.id, a.name]; }), l.agent, "بدون وسيط") + "</select>") +
            '<div class="side-actions">' +
              '<button type="submit" class="btn btn-primary btn-block" id="save-btn">' + icon("check") + "حفظ</button>" +
              (id && l.status === "published" ? '<a class="btn btn-ghost btn-block" href="../property.html?id=' + id + '" target="_blank" rel="noopener">' + icon("eye") + "عرض في الموقع</a>" : "") +
              (id ? '<a class="btn btn-ghost btn-block" href="#/listings/copy/' + id + '">' + icon("copy") + "نسخ كعقار جديد</a>" : "") +
              (id ? '<button type="button" class="btn btn-danger btn-block" id="delete-btn">' + icon("trash") + "حذف العقار</button>" : "") +
            "</div>" +
            (id ? '<div class="meta-list"><span>أُضيف: ' + fmtDate(l.createdAt) + "</span><span>آخر تعديل: " + fmtDate(l.updatedAt, true) + "</span></div>" : "") +
            (id ? '<a class="listing-stats" href="#/stats" id="listing-stats"><strong>…</strong><span>مشاهدة في آخر 30 يوماً</span></a>' : "") +
          "</div></section>" +
        "</aside>" +
      "</form>";

    var form = $("#editor");
    if (id) api("GET", "/admin/stats?days=30").then(function (d) {
      var box = $("#listing-stats"); if (!box) return;
      var x = null;
      d.listings.forEach(function (r) { if (r.id === id) x = r; });
      x = x || { views: 0, visitors: 0, contacts: 0 };
      box.innerHTML = "<strong>" + Number(x.views).toLocaleString("en-US") + "</strong><span>مشاهدة في آخر 30 يوماً · " +
        Number(x.visitors).toLocaleString("en-US") + " زائر مختلف · " + Number(x.contacts).toLocaleString("en-US") + " تواصل</span>";
    }).catch(function () { var box = $("#listing-stats"); if (box) box.hidden = true; });

    /* الموقع: المدينة حسب المحافظة */
    function fillPlaces(selected) {
      var gg = gov(form.elements.gov.value);
      $("#f-place-label").textContent = gg ? gg.placeLabel : "المدينة / الحي";
      form.elements.place.innerHTML = gg ? options(gg.places, selected, gg.id === "damascus" ? "اختر الحي" : "اختر المدينة أو البلدة") : '<option value="">اختر المحافظة أولاً</option>';
      form.elements.place.disabled = !gg;
    }
    fillPlaces(l.place);
    form.elements.gov.addEventListener("change", function () { fillPlaces(""); });

    /* نوع العرض */
    $$('input[name="deal"]', form).forEach(function (r) {
      r.addEventListener("change", function () {
        var rent = form.elements.deal.value === "rent";
        $("#rent-period-box").hidden = !rent;
        $("#rent-extra").hidden = !rent;
        $("#price-label").textContent = rent ? "قيمة الإيجار" : "السعر";
      });
    });

    /* القيد العقاري */
    $$('input[name="regMarks"]', form).forEach(function (r) {
      r.addEventListener("change", function () { $("#reg-marks").hidden = r.value !== "some" || !r.checked; });
    });
    function regValidity() {
      var v = form.elements.regDate.value, box = $("#reg-valid");
      if (!v) { box.hidden = true; return; }
      var until = new Date(v + "T00:00:00Z"); until.setUTCDate(until.getUTCDate() + 5);
      var u = until.toISOString().slice(0, 10), today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
      box.hidden = false;
      box.classList.toggle("is-old", today > u);
      box.textContent = today > u ? "مضت أكثر من خمسة أيام على استخراج القيد، فيحتاج إلى مطابقة جديدة قبل إتمام البيع."
        : "القيد صالح حتى " + fmtDate(u + "T12:00:00") + " (خمسة أيام من تاريخ استخراجه).";
    }
    form.elements.regDate.addEventListener("change", regValidity);
    form.elements.regDate.addEventListener("input", regValidity);
    regValidity();

    /* المزايا */
    function renderFeatures() {
      var all = ref.commonFeatures.slice();
      features.forEach(function (f) { if (all.indexOf(f) === -1) all.push(f); });
      $("#feature-chips").innerHTML = all.map(function (f, i) {
        return '<label class="choice"><input type="checkbox" data-feature-i="' + i + '" value="' + esc(f) + '"' + (features.indexOf(f) !== -1 ? " checked" : "") + "><span>" + esc(f) + "</span></label>";
      }).join("");
    }
    renderFeatures();
    $("#feature-chips").addEventListener("change", function (ev) {
      var v = ev.target.value;
      if (ev.target.checked) { if (features.indexOf(v) === -1) features.push(v); }
      else features = features.filter(function (f) { return f !== v; });
    });
    function addFeature() {
      var inp = $("#feature-new");
      var v = inp.value.trim();
      if (!v) return;
      if (features.indexOf(v) === -1) features.push(v);
      inp.value = "";
      renderFeatures();
      dirty = true;
    }
    $("#feature-add").addEventListener("click", addFeature);
    $("#feature-new").addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); addFeature(); } });

    /* الصور */
    function renderImages() {
      var html = images.map(function (p, i) {
        return '<figure class="thumb"><img src="' + esc(imgSrc(p)) + '" alt="صورة ' + (i + 1) + '">' +
          "<figcaption>" + (i === 0 ? '<span class="cover">الصورة الرئيسية</span>' : '<button type="button" data-cover="' + i + '">اجعلها رئيسية</button>') +
          '<span class="tools">' +
            (i > 0 ? '<button type="button" data-move="' + i + '" data-dir="-1" aria-label="تقديم الصورة">' + icon("right") + "</button>" : "") +
            (i < images.length - 1 ? '<button type="button" data-move="' + i + '" data-dir="1" aria-label="تأخير الصورة">' + icon("left") + "</button>" : "") +
            '<button type="button" class="del" data-remove="' + i + '" aria-label="حذف الصورة">' + icon("trash") + "</button>" +
          "</span></figcaption></figure>";
      }).join("");
      for (var k = 0; k < uploading; k++) html += '<div class="thumb pending">جارٍ الرفع…</div>';
      html += '<label class="upload-tile" id="upload-tile">' + icon("image") + "<span>أضف صوراً</span><small class=\"muted\">JPG أو PNG أو WebP</small>" +
        '<input type="file" id="img-input" accept="image/jpeg,image/png,image/webp,image/*" multiple></label>';
      $("#thumbs").innerHTML = html;
      $("#img-input").addEventListener("change", function () { uploadFiles(this.files); this.value = ""; });
      var tile = $("#upload-tile");
      ["dragenter", "dragover"].forEach(function (t) { tile.addEventListener(t, function (ev) { ev.preventDefault(); tile.classList.add("drag"); }); });
      ["dragleave", "drop"].forEach(function (t) { tile.addEventListener(t, function () { tile.classList.remove("drag"); }); });
      tile.addEventListener("drop", function (ev) { ev.preventDefault(); uploadFiles(ev.dataTransfer.files); });
    }
    $("#thumbs").addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-cover")) { var i = Number(b.getAttribute("data-cover")); images.unshift(images.splice(i, 1)[0]); }
      else if (b.hasAttribute("data-move")) {
        var a = Number(b.getAttribute("data-move")), d = Number(b.getAttribute("data-dir"));
        var tmp = images[a]; images[a] = images[a + d]; images[a + d] = tmp;
      } else if (b.hasAttribute("data-remove")) images.splice(Number(b.getAttribute("data-remove")), 1);
      else return;
      dirty = true;
      renderImages();
    });

    function uploadFiles(fileList) {
      var files = Array.prototype.slice.call(fileList || []).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name); });
      if (!files.length) return;
      if (images.length + files.length > 30) { toast("الحد الأقصى 30 صورة للعقار الواحد", true); files = files.slice(0, Math.max(0, 30 - images.length)); }
      uploading += files.length;
      renderImages();
      files.reduce(function (p, f) {
        return p.then(function () {
          // med liten versjon til boligkortene (raskere på trege nett); feiler den, brukes hele bildet
          return uploadOne(f)
            .then(function (path) { images.push(path); dirty = true; })
            .catch(fail)
            .then(function () { uploading--; renderImages(); });
        });
      }, Promise.resolve()).then(function () { showErrors(form, {}); });
    }
    renderImages();

    /* الموقع على الخريطة */
    var pos = typeof l.lat === "number" ? { lat: l.lat, lng: l.lng } : null;
    var locMap = null, locMarker = null, mapData = null, govCache = {};
    function inRing(la, lo, ring) {
      var c = false;
      for (var a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        var p = ring[a], q = ring[b];
        if ((p[0] > la) !== (q[0] > la) && lo < (q[1] - p[1]) * (la - p[0]) / (q[0] - p[0]) + p[1]) c = !c;
      }
      return c;
    }
    function govAt(la, lo) {
      if (!mapData) return null;
      for (var k = 0; k < mapData.govs.length; k++) {
        var gg = mapData.govs[k];
        if (gg.geom.some(function (poly) { return inRing(la, lo, poly[0]) && !poly.slice(1).some(function (h) { return inRing(la, lo, h); }); })) return gg;
      }
      return null;
    }
    function locRead() {
      $("#loc-read").innerHTML = pos ? icon("pin") + '<bdi dir="ltr">' + pos.lat.toFixed(5) + ", " + pos.lng.toFixed(5) + '</bdi><span id="loc-near"></span>' : "لم يُحدَّد الموقع بعد";
      $("#loc-clear").hidden = !pos;
      var warn = $("#loc-warn"), sel = form.elements.gov.value, at = pos && govAt(pos.lat, pos.lng);
      if (pos && sel && at && at.id !== sel) {
        warn.hidden = false;
        warn.innerHTML = "تنبيه: الموقع المحدد يقع في محافظة " + esc(at.name) + "، لا في المحافظة المختارة. " +
          '<button type="button" class="btn btn-ghost btn-sm" data-use-gov="' + esc(at.id) + '">غيّر المحافظة إلى ' + esc(at.name) + "</button>";
      }
      else if (pos && mapData && !at) { warn.hidden = false; warn.textContent = "تنبيه: الموقع المحدد خارج حدود سوريا."; }
      else warn.hidden = true;
      /* اقتراح المدينة أو الحي الأقرب إلى العلامة */
      var sug = $("#loc-suggest"), np = pos && at && sel === at.id ? nearestSite(at.id, [pos.lat, pos.lng]) : null;
      if (np && np.name !== form.elements.place.value) {
        sug.hidden = false;
        sug.innerHTML = "الأقرب إلى العلامة في قائمة «" + esc(gov(at.id) ? gov(at.id).placeLabel : "المدينة") + "»: <strong>" + esc(placeShort(np.name)) + "</strong> " +
          '<button type="button" class="btn btn-ghost btn-sm" data-use-place="' + esc(np.name) + '">اختر ' + esc(placeShort(np.name)) + "</button>";
      } else sug.hidden = true;
      /* أقرب تجمّع سكاني (مدينة أو بلدة أو قرية أو حي) للتأكد من المكان */
      if (pos && at) {
        var here = pos;
        govDetail(at.id).then(function (d) {
          if (pos !== here || !$("#loc-near")) return;
          var best = null, bd = 1e9;
          d.subs.forEach(function (sb) { sb.places.forEach(function (pl) { var dd = MAPKIT.km([here.lat, here.lng], [pl[1], pl[2]]); if (dd < bd) { bd = dd; best = pl; } }); });
          if (best && bd < 8) $("#loc-near").textContent = " · قرب " + best[0] + (bd >= 0.5 ? " (" + (Math.round(bd * 10) / 10) + " كم)" : "");
        }).catch(function () {});
      }
    }
    function govDetail(id) {
      if (!govCache[id]) govCache[id] = MAPKIT.json("../assets/map/gov/" + id + ".json");
      return govCache[id];
    }
    function hasPlace(name) { return Array.prototype.some.call(form.elements.place.options, function (o) { return o.value === name; }); }
    function nearestSite(gid, at) {
      var sp = (mapData && mapData.sitePlaces[gid]) || {}, best = null, bd = 1e9;
      Object.keys(sp).forEach(function (name) { var d = MAPKIT.km(at, sp[name]); if (d < bd && hasPlace(name)) { bd = d; best = name; } });
      return best && bd <= (gid === "damascus" ? 3 : 12) ? { name: best, d: bd } : null;
    }
    /* تعبئة المحافظة والمدينة من مكان العلامة إذا كانتا فارغتين */
    function autoFill() {
      var at = pos && govAt(pos.lat, pos.lng);
      if (!at) return;
      var f = form.elements, filled = [];
      if (!f.gov.value) { f.gov.value = at.id; fillPlaces(""); filled.push("محافظة " + at.name); }
      if (f.gov.value === at.id && !f.place.value) {
        var np = nearestSite(at.id, [pos.lat, pos.lng]);
        if (np) { f.place.value = np.name; filled.push(placeShort(np.name)); }
      }
      if (filled.length) toast("اخترنا من مكان العلامة: " + filled.join("، "));
    }
    var PIN = function () { return L.divIcon({ className: "loc-pin", html: "<span>" + icon("home") + "</span>", iconSize: [0, 0] }); };
    /* user = valgt av administratoren nå (klikk, dra, lenke, egen posisjon): fyll inn provins og sted og hent nabolaget */
    function setPos(latlng, pan, user) {
      pos = { lat: Math.round(latlng.lat * 1e6) / 1e6, lng: Math.round(latlng.lng * 1e6) / 1e6 };
      dirty = true;
      if (!locMarker) {
        locMarker = L.marker([pos.lat, pos.lng], { draggable: true, icon: PIN(), keyboard: true, title: "موقع العقار" }).addTo(locMap);
        locMarker.on("dragend", function () { setPos(locMarker.getLatLng(), false, true); });
      } else locMarker.setLatLng([pos.lat, pos.lng]);
      if (pan) locMap.setView([pos.lat, pos.lng], Math.max(locMap.getZoom(), streetsOK ? 16 : 13), { animate: false });
      if (user) { autoFill(); scheduleNearby(); }
      locRead();
    }
    function placeCenter() {
      if (!mapData) return null;
      var gid = form.elements.gov.value, pl = form.elements.place.value;
      var sp = (mapData.sitePlaces[gid] || {})[pl];
      if (sp) return { at: sp, z: streetsOK ? 15 : 13 };
      for (var k = 0; k < mapData.govs.length; k++) if (mapData.govs[k].id === gid) return { at: mapData.govs[k].center, z: 10 };
      return null;
    }
    /* eget grunnkart under gatekartet: vises alltid, og er det eneste som vises hvis gatekartet ikke kan hentes */
    var baseDrawn = {}, villageLayer = null, streetsOK = true;
    function drawBase() {
      ["base", "baseDots", "baseLabels"].forEach(function (n, k) {
        var pane = locMap.createPane(n); pane.style.zIndex = 150 + k * 5; pane.style.pointerEvents = "none";
      });
      locMap.getContainer().classList.add("loc-z6");
      if (!mapData) return;
      mapData.context.forEach(function (c) { L.polygon(c.geom, { pane: "base", color: "#d6d8cb", weight: 1, fillColor: "#efefe7", fillOpacity: 1, interactive: false }).addTo(locMap); });
      mapData.govs.forEach(function (gg) {
        L.polygon(gg.geom, { pane: "base", color: "#ffffff", weight: 1.5, fillColor: "#fafaf4", fillOpacity: 1, interactive: false }).addTo(locMap);
        L.marker(gg.center, { pane: "baseLabels", interactive: false, keyboard: false, icon: L.divIcon({ className: "loc-lbl loc-lbl-gov", html: "<span>" + esc(gg.name) + "</span>", iconSize: [0, 0] }) }).addTo(locMap);
      });
      L.polygon(mapData.outline, { pane: "base", color: "#34564a", weight: 1.6, fill: false, interactive: false }).addTo(locMap);
      locMap.on("zoomend moveend", baseDetail);
    }
    function baseDetail() {
      var z = locMap.getZoom(), el = locMap.getContainer();
      el.classList.toggle("loc-z9", z >= 9); el.classList.toggle("loc-z11", z >= 11); el.classList.toggle("loc-z13", z >= 12);
      if (z < 9 || !mapData) return;
      var c = locMap.getCenter(), gg = govAt(c.lat, c.lng);
      if (!gg) return;
      govDetail(gg.id).then(function (d) {
        if (!baseDrawn[gg.id]) {
          baseDrawn[gg.id] = true;
          var dots = L.canvas({ pane: "baseDots" });
          d.subs.forEach(function (sub) {
            L.polygon(sub.geom, { pane: "base", color: "#34564a", weight: 1, opacity: 0.45, dashArray: "3 4", fill: false, interactive: false }).addTo(locMap);
            sub.places.forEach(function (pl) {
              L.circleMarker([pl[1], pl[2]], { renderer: dots, radius: pl[3] === 0 ? 4 : pl[3] === 2 ? 2.2 : 3, color: "#fff", weight: 1, fillColor: pl[3] === 2 ? "#7d9488" : "#24382f", fillOpacity: 1, interactive: false }).addTo(locMap);
              if (pl[3] !== 2) L.marker([pl[1], pl[2]], { pane: "baseLabels", interactive: false, keyboard: false, icon: L.divIcon({ className: "loc-lbl loc-lbl-k" + pl[3], html: "<span>" + esc(pl[0]) + "</span>", iconSize: [0, 0] }) }).addTo(locMap);
            });
          });
        }
        /* navn på landsbyer bare når man har zoomet inn, og bare de som er i bildet */
        if (villageLayer) { locMap.removeLayer(villageLayer); villageLayer = null; }
        if (locMap.getZoom() < 12) return;
        var b = locMap.getBounds(), list = [];
        d.subs.forEach(function (sub) { sub.places.forEach(function (pl) { if (pl[3] === 2 && b.contains([pl[1], pl[2]])) list.push(pl); }); });
        villageLayer = L.layerGroup(list.slice(0, 150).map(function (pl) {
          return L.marker([pl[1], pl[2]], { pane: "baseLabels", interactive: false, keyboard: false, icon: L.divIcon({ className: "loc-lbl loc-lbl-k2", html: "<span>" + esc(pl[0]) + "</span>", iconSize: [0, 0] }) });
        })).addTo(locMap);
      }).catch(function () {});
    }
    function initLocMap() {
      if (!$("#loc-map")) return;
      $("#loc-map").innerHTML = "";
      locMap = L.map($("#loc-map"), { scrollWheelZoom: false, zoomSnap: 0.5, minZoom: 6, maxZoom: 19 });
      drawBase();
      var tiles = L.tileLayer(MAPKIT.TILE_URL, { maxZoom: 19, attribution: MAPKIT.TILE_ATTRIBUTION });
      var loaded = 0, failed = 0;
      tiles.on("tileload", function () { loaded++; $("#loc-note").hidden = true; locMap.getContainer().classList.add("has-streets"); });
      tiles.on("tileerror", function () {
        failed++;
        if (!loaded && failed >= 3 && locMap.hasLayer(tiles)) {
          locMap.removeLayer(tiles); streetsOK = false;
          $("#loc-note").hidden = false; locMap.getContainer().classList.remove("has-streets");
          if (locMap.getZoom() > 13) locMap.setZoom(13);
        }
      });
      tiles.addTo(locMap);
      locMap.attributionControl.setPrefix(false);
      locMap.attributionControl.addAttribution("OCHA");
      var c = placeCenter();
      if (pos) locMap.setView([pos.lat, pos.lng], 16);
      else if (c) locMap.setView(c.at, c.z);
      else locMap.setView([34.8, 38.5], 6.5);
      if (pos) { var p0 = pos; locMarker = null; setPos(L.latLng(p0.lat, p0.lng)); dirty = false; }
      locMap.on("click", function (ev) { setPos(ev.latlng, false, true); });
      baseDetail();
      locRead();
    }
    function loadLeaflet() {
      if (window.L) return Promise.resolve();
      if (!document.querySelector('link[href="../assets/vendor/leaflet/leaflet.css"]')) {
        var k = document.createElement("link"); k.rel = "stylesheet"; k.href = "../assets/vendor/leaflet/leaflet.css"; document.head.appendChild(k);
      }
      return new Promise(function (res, rej) { var sc = document.createElement("script"); sc.src = "../assets/vendor/leaflet/leaflet.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    }
    var mapReady = Promise.all([loadLeaflet(), MAPKIT.json("../assets/map/syria.json").catch(function () { return null; })])
      .then(function (res) { mapData = res[1]; initLocMap(); });
    mapReady.catch(function () { $("#loc-map").innerHTML = '<p class="muted small">تعذّر تحميل الخريطة.</p>'; });
    form.elements.place.addEventListener("change", function () {
      if (!locMap || pos) { locRead(); return; }
      var c = placeCenter(); if (c) locMap.setView(c.at, c.z, { animate: false });
    });
    form.elements.gov.addEventListener("change", function () {
      if (!locMap) return;
      if (!pos) { var c = placeCenter(); if (c) locMap.setView(c.at, c.z, { animate: false }); }
      locRead();
    });
    $("#loc-clear").addEventListener("click", function () {
      pos = null; dirty = true;
      if (locMarker) { locMap.removeLayer(locMarker); locMarker = null; }
      nearby = []; nearbyAt = ""; nearbyReq++; clearTimeout(nearbyTimer);
      locRead(); renderNearby();
    });
    form.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-use-gov],[data-use-place]");
      if (!b) return;
      if (b.hasAttribute("data-use-gov")) { form.elements.gov.value = b.getAttribute("data-use-gov"); fillPlaces(""); autoFill(); }
      else form.elements.place.value = b.getAttribute("data-use-place");
      dirty = true; locRead();
    });

    /* البحث عن مكان، أو لصق رابط أو إحداثيات */
    var qEl = $("#loc-q"), resEl = $("#loc-results"), msgEl = $("#loc-msg");
    var PLACES = null, placesLoading = null, results = [], active = -1, nomiTimer = null, lastNomi = 0;
    var KIND_AR = ["مدينة", "بلدة", "قرية", "حي"];
    function norm(t) {
      return String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
    }
    function locMsg(t, warn) { msgEl.hidden = !t; msgEl.textContent = t || ""; msgEl.classList.toggle("is-warn", !!warn); }
    function loadPlaces() {
      if (!placesLoading) placesLoading = mapReady.then(function () { return MAPKIT.json("../assets/map/places.json"); }).then(function (d) {
        PLACES = d.map(function (r) {
          var gg = mapData && mapData.govs[r[1]];
          return { name: r[0], n: norm(r[0]), gov: gg ? gg.id : "", govName: gg ? gg.name : "", lat: r[3], lng: r[4], k: r[5] };
        });
        return PLACES;
      });
      placesLoading.catch(function () { placesLoading = null; });
      return placesLoading;
    }
    function searchPlaces(q) {
      var n = norm(q); if (n.length < 2 || !PLACES) return [];
      var starts = [], has = [];
      PLACES.forEach(function (pl) {
        var i = pl.n.indexOf(n); if (i === -1) return;
        (i === 0 || pl.n.indexOf(" " + n) !== -1 ? starts : has).push({ type: "place", p: pl });
      });
      var rank = function (a, b) { return (a.p.k === 3 ? 0.5 : a.p.k) - (b.p.k === 3 ? 0.5 : b.p.k); };
      return starts.sort(rank).concat(has.sort(rank)).slice(0, 7);
    }
    function showResults(list, withOSM) {
      results = list.slice();
      var q = qEl.value.trim();
      if (withOSM && q.length >= 3) results.push({ type: "osm" });
      active = -1; qEl.removeAttribute("aria-activedescendant");
      if (!results.length) { resEl.hidden = true; resEl.innerHTML = ""; qEl.setAttribute("aria-expanded", "false"); return; }
      resEl.innerHTML = results.map(function (r, i) {
        var a = '<li role="option" id="loc-r' + i + '" data-i="' + i + '"';
        if (r.type === "osm") return a + ' class="loc-r-osm">' + icon("search") + "<span><strong>ابحث عن «" + esc(q) + "» في OpenStreetMap</strong><small>الشوارع والمباني والمعالم</small></span></li>";
        if (r.type === "addr") return a + "><strong>" + esc(r.title) + "</strong><small>" + esc(r.sub) + "</small></li>";
        return a + "><strong>" + esc(r.p.name) + "</strong><small>" + KIND_AR[r.p.k] + " · محافظة " + esc(r.p.govName) + "</small></li>";
      }).join("");
      resEl.hidden = false; qEl.setAttribute("aria-expanded", "true");
    }
    function resNote(t) { results = []; resEl.innerHTML = '<li class="loc-r-note">' + t + "</li>"; resEl.hidden = false; qEl.setAttribute("aria-expanded", "true"); }
    /* Nominatim (OpenStreetMap): høyst ett søk i sekundet, og bare når man ber om det */
    function searchOSM(q) {
      resNote("جارٍ البحث في OpenStreetMap…");
      clearTimeout(nomiTimer);
      nomiTimer = setTimeout(function () {
        lastNomi = Date.now();
        fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=sy&accept-language=ar&limit=6&q=" + encodeURIComponent(q), { headers: { Accept: "application/json" } })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then(function (d) {
            var list = (d || []).map(function (x) {
              var parts = String(x.display_name || "").split(/\s*[,،]\s*/);
              return { type: "addr", title: x.name || parts[0], sub: parts.slice(x.name ? 0 : 1).filter(function (t) { return t && t !== x.name && t !== "سوريا"; }).slice(0, 3).join("، "), lat: Number(x.lat), lng: Number(x.lon) };
            }).filter(function (x) { return isFinite(x.lat) && isFinite(x.lng); });
            if (list.length) showResults(list, false);
            else resNote("لم نجد «" + esc(q) + "» في OpenStreetMap. جرّب اسم الحي أو الشارع فقط.");
          })
          .catch(function () { resNote("تعذّر البحث في OpenStreetMap الآن. ابحث في القائمة أو حدّد المكان على الخريطة."); });
      }, Math.max(0, 1100 - (Date.now() - lastNomi)));
    }
    function choose(i) {
      var r = results[i]; if (!r) return;
      if (r.type === "osm") { searchOSM(qEl.value.trim()); return; }
      resEl.hidden = true; qEl.setAttribute("aria-expanded", "false");
      if (!locMap) return;
      if (r.type === "addr") {
        qEl.value = r.title;
        locMap.setView([r.lat, r.lng], streetsOK ? 17 : 13);
        locMsg("انقر على الخريطة على مبنى العقار بالضبط.");
        return;
      }
      var pl = r.p, f = form.elements;
      qEl.value = pl.name;
      locMap.setView([pl.lat, pl.lng], streetsOK ? (pl.k === 0 ? 14 : 16) : 13);
      if (!f.gov.value && pl.gov) { f.gov.value = pl.gov; fillPlaces(""); dirty = true; }
      if (f.gov.value === pl.gov && !f.place.value && hasPlace(pl.name)) { f.place.value = pl.name; dirty = true; }
      locRead();
      locMsg("انقر على الخريطة في مكان العقار بالضبط.");
    }
    var SHORT_RE = /(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)/i;
    qEl.addEventListener("input", function () {
      var v = qEl.value, c = parseCoords(v);
      if (c) {
        showResults([], false);
        if (!locMap) return;
        if (c.lat < 32.2 || c.lat > 37.4 || c.lng < 35.5 || c.lng > 42.5) { locMsg("هذه الإحداثيات خارج سوريا. تأكد من الرابط أو الأرقام.", true); return; }
        setPos(L.latLng(c.lat, c.lng), true, true);
        locMsg("وُضعت العلامة على الموقع من " + c.src + ". تأكد منها على الخريطة، واسحبها إن لزم.");
        return;
      }
      if (SHORT_RE.test(v)) {
        showResults([], false);
        locMsg("الروابط المختصرة (maps.app.goo.gl) لا تحتوي على الإحداثيات. افتح الرابط في المتصفح ثم انسخ الرابط الكامل من شريط العنوان، أو انسخ الإحداثيات من خرائط Google (اضغط مطولاً على المكان).", true);
        return;
      }
      locMsg("");
      if (v.trim().length < 2) { showResults([], false); return; }
      loadPlaces().then(function () { if (qEl.value === v) showResults(searchPlaces(v), true); });
    });
    qEl.addEventListener("focus", function () { loadPlaces(); });
    qEl.addEventListener("keydown", function (ev) {
      var items = resEl.querySelectorAll("[role=option]");
      if (ev.key === "Enter") {
        ev.preventDefault(); // ellers lagres skjemaet
        if (resEl.hidden || !items.length) return;
        choose(active === -1 ? 0 : active);
      } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        if (!items.length) return;
        ev.preventDefault();
        active = (active + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items.forEach(function (el, j) { el.setAttribute("aria-selected", j === active ? "true" : "false"); });
        qEl.setAttribute("aria-activedescendant", "loc-r" + active);
        items[active].scrollIntoView({ block: "nearest" });
      } else if (ev.key === "Escape") { resEl.hidden = true; qEl.setAttribute("aria-expanded", "false"); }
    });
    resEl.addEventListener("mousedown", function (ev) { var li = ev.target.closest("[data-i]"); if (li) { ev.preventDefault(); choose(Number(li.getAttribute("data-i"))); } });
    document.addEventListener("click", function onDocClick(ev) {
      if (!resEl.isConnected) { document.removeEventListener("click", onDocClick); return; } // redigeringen er lukket
      if (!ev.target.closest(".loc-search")) { resEl.hidden = true; qEl.setAttribute("aria-expanded", "false"); }
    });

    /* المعالم القريبة من OpenStreetMap (Overpass): تُجلب عند وضع العلامة وتُحفظ مع العقار */
    var nearby = (l.nearby || []).slice(), nearbyAt = l.nearbyAt || "", nearbyTimer = null, nearbyReq = 0, nearbyState = "";
    function scheduleNearby() {
      clearTimeout(nearbyTimer);
      nearbyState = "loading"; renderNearby();
      nearbyTimer = setTimeout(loadNearby, 900);
    }
    function loadNearby() {
      if (!pos) return;
      var my = ++nearbyReq;
      nearbyState = "loading"; renderNearby();
      fetchNearby(pos).then(function (items) {
        if (my !== nearbyReq) return;
        nearby = items; nearbyAt = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); nearbyState = ""; dirty = true;
        renderNearby();
      }).catch(function () {
        if (my !== nearbyReq) return;
        nearbyState = "error"; renderNearby();
      });
    }
    function renderNearby() {
      var st = $("#nearby-status"), list = $("#nearby-list"), btn = $("#nearby-refresh");
      if (!st) return;
      btn.hidden = !pos || nearbyState === "loading";
      if (!pos) { st.textContent = "حدّد موقع العقار على الخريطة لنجلب المدارس والصيدليات والأسواق والمساجد القريبة من OpenStreetMap."; list.innerHTML = ""; return; }
      if (nearbyState === "loading") { st.textContent = "جارٍ جلب المعالم القريبة من OpenStreetMap…"; return; }
      if (nearbyState === "error") { st.textContent = "تعذّر جلب المعالم القريبة الآن. يمكنك الحفظ بدونها والمحاولة لاحقاً بزر «جلب من جديد»."; return; }
      if (!nearbyAt) { st.textContent = "لم تُجلب المعالم القريبة لهذا العقار بعد."; list.innerHTML = ""; return; }
      if (!nearby.length) { st.textContent = "لم نجد معالم مسجّلة في OpenStreetMap على بعد 1.5 كم من العقار."; list.innerHTML = ""; return; }
      st.textContent = "من OpenStreetMap، جُلبت في " + fmtDate(nearbyAt + "T12:00:00") + ". يظهر في الإعلان أقرب ثلاثة من كل نوع. احذف ما ليس صحيحاً.";
      list.innerHTML = NEARBY_CATS.map(function (c) {
        var items = nearby.map(function (x, k) { return { x: x, k: k, d: MAPKIT.km([pos.lat, pos.lng], [x.lat, x.lng]) }; })
          .filter(function (o) { return o.x.c === c[0]; }).sort(function (a, b) { return a.d - b.d; });
        if (!items.length) return "";
        return '<div class="nearby-cat"><strong>' + c[1] + "</strong><ul>" + items.map(function (o) {
          var kind = NEARBY_KIND[o.x.k] || "";
          return "<li><span>" + (o.x.n ? esc(o.x.n) + (o.x.n.indexOf(kind) === -1 ? ' <small class="muted">' + kind + "</small>" : "") : kind) + "</span>" +
            '<span class="muted small">' + (o.d < 1 ? Math.round(o.d * 1000 / 10) * 10 + " م" : (Math.round(o.d * 10) / 10) + " كم") + "</span>" +
            '<button type="button" class="icon-btn" data-near-del="' + o.k + '" aria-label="احذف ' + esc(o.x.n || kind) + '">' + icon("close") + "</button></li>";
        }).join("") + "</ul></div>";
      }).join("");
    }
    $("#nearby-refresh").addEventListener("click", loadNearby);
    $("#nearby-list").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-near-del]"); if (!b) return;
      nearby.splice(Number(b.getAttribute("data-near-del")), 1); dirty = true; renderNearby();
    });
    renderNearby();
    $("#loc-me").addEventListener("click", function () {
      if (!navigator.geolocation) { toast("المتصفح لا يدعم تحديد الموقع", true); return; }
      var btn = this; btn.disabled = true;
      navigator.geolocation.getCurrentPosition(function (p) {
        btn.disabled = false;
        if (locMap) setPos(L.latLng(p.coords.latitude, p.coords.longitude), true, true);
        if (p.coords.accuracy > 60) toast("دقة الموقع حوالي " + Math.round(p.coords.accuracy) + " م. اسحب العلامة إلى المكان الصحيح إن لزم.");
      }, function () { btn.disabled = false; toast("تعذّر تحديد موقعك. اسمح للمتصفح باستخدام الموقع أو اختر المكان يدوياً.", true); },
      { enableHighAccuracy: true, timeout: 15000 });
    });

    /* المخطط */
    var floorplan = l.floorplan || "";
    var planBusy = false;
    function renderPlan() {
      $("#plan-box").innerHTML = (floorplan
        ? '<figure class="thumb"><img src="' + esc(imgSrc(floorplan)) + '" alt="مخطط العقار"><figcaption><span>المخطط</span><span class="tools"><button type="button" class="del" id="plan-del" aria-label="حذف المخطط">' + icon("trash") + "</button></span></figcaption></figure>"
        : (planBusy ? '<div class="thumb pending">جارٍ الرفع…</div>' : '<label class="upload-tile">' + icon("image") + '<span>أضف المخطط</span><input type="file" id="plan-input" accept="image/jpeg,image/png,image/webp,image/*"></label>'));
      var del = $("#plan-del");
      if (del) del.addEventListener("click", function () { floorplan = ""; dirty = true; renderPlan(); });
      var inp = $("#plan-input");
      if (inp) inp.addEventListener("change", function () {
        var f = this.files && this.files[0]; if (!f) return;
        planBusy = true; uploading++; renderPlan();
        uploadOne(f, 2000).then(function (p) { floorplan = p; dirty = true; }).catch(fail)
          .then(function () { planBusy = false; uploading--; renderPlan(); });
      });
    }
    renderPlan();

    /* مواعيد المعاينة */
    var viewings = (l.viewings || []).map(function (v) { return { date: v.date, from: v.from, to: v.to }; });
    function renderViewings() {
      $("#viewing-rows").innerHTML = viewings.map(function (v, i) {
        return '<div class="viewing-row" data-vi="' + i + '">' +
          '<div class="field"><label for="vd' + i + '">التاريخ</label><input id="vd' + i + '" type="date" data-k="date" value="' + esc(v.date || "") + '"></div>' +
          '<div class="field"><label for="vf' + i + '">من</label><input id="vf' + i + '" type="time" data-k="from" value="' + esc(v.from || "") + '"></div>' +
          '<div class="field"><label for="vt' + i + '">إلى</label><input id="vt' + i + '" type="time" data-k="to" value="' + esc(v.to || "") + '"></div>' +
          '<button type="button" class="icon-btn" data-vdel="' + i + '" aria-label="حذف الموعد">' + icon("trash") + "</button></div>";
      }).join("") || '<p class="muted small">لا توجد مواعيد. سيظهر في الإعلان زر لطلب موعد معاينة.</p>';
      $("#viewing-add").hidden = viewings.length >= 6;
    }
    renderViewings();
    $("#viewing-rows").addEventListener("input", function (ev) {
      var row = ev.target.closest("[data-vi]"); if (!row) return;
      viewings[Number(row.getAttribute("data-vi"))][ev.target.getAttribute("data-k")] = ev.target.value;
    });
    $("#viewing-rows").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-vdel]"); if (!b) return;
      viewings.splice(Number(b.getAttribute("data-vdel")), 1); dirty = true; renderViewings();
    });
    $("#viewing-add").addEventListener("click", function () {
      var last = viewings[viewings.length - 1];
      viewings.push({ date: "", from: last ? last.from : "13:00", to: last ? last.to : "14:00" });
      dirty = true; renderViewings();
      var inputs = $$("#viewing-rows input[type=date]"); if (inputs.length) inputs[inputs.length - 1].focus();
    });

    /* حفظ */
    form.addEventListener("input", function () { dirty = true; });
    form.addEventListener("change", function () { dirty = true; });
    function collect() {
      var f = form.elements;
      return {
        deal: f.deal.value, type: f.type.value, title: f.title.value, description: f.description.value,
        gov: f.gov.value, place: f.place.value, district: f.district.value,
        price: f.price.value, currency: f.currency.value, rentPeriod: f.rentPeriod.value, negotiable: f.negotiable.checked,
        size: f.size.value, land: f.land.value, rooms: f.rooms.value, baths: f.baths.value, floor: f.floor.value,
        totalFloors: f.totalFloors.value, year: f.year.value, finish: f.finish.value, direction: f.direction.value,
        ownership: f.ownership.value, furnished: f.furnished.checked, features: features.slice(), images: images.slice(),
        agent: f.agent.value, status: f.status.value, featured: f.featured.checked,
        deposit: f.deposit.value, advanceMonths: f.advanceMonths.value,
        viewings: viewings.filter(function (v) { return v.date || v.from || v.to; }), viewingNote: f.viewingNote.value, floorplan: floorplan,
        registry: {
          number: f.regNumber.value, plot: f.regPlot.value, zone: f.regZone.value, legalType: f.regLegal.value, use: f.regUse.value, date: f.regDate.value,
          marks: (form.querySelector('input[name="regMarks"]:checked') || {}).value || "",
          markTypes: $$('input[name="regMark"]:checked', form).map(function (x) { return x.value; }), markNote: f.regMarkNote.value
        },
        lat: pos ? pos.lat : "", lng: pos ? pos.lng : "", exactLocation: f.exactLocation.checked,
        nearby: pos ? nearby : [], nearbyAt: pos ? nearbyAt : ""
      };
    }
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (uploading) { toast("انتظر حتى ينتهي رفع الصور", true); return; }
      var btn = $("#save-btn");
      btn.disabled = true;
      api(id ? "PUT" : "POST", "/admin/listings" + (id ? "/" + id : ""), collect()).then(function (d) {
        replaceListing(d.listing);
        dirty = false;
        toast(d.listing.status === "published" ? "تم الحفظ، والعقار منشور في الموقع" : "تم الحفظ (" + STATUS[d.listing.status] + ")");
        if (!id) location.hash = "#/listings/" + d.listing.id;
        else viewEditor(view, id);
      }).catch(function (e) {
        btn.disabled = false;
        if (e.status === 400) { showErrors(form, e.errors); toast(e.message, true); } else fail(e);
      });
    });
    if (id) $("#delete-btn").addEventListener("click", function () {
      deleteListing(l, function () { dirty = false; location.hash = "#/listings"; });
    });
  }

  /* ---------- الإحصاءات ---------- */
  var statsDays = 30;
  var DAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var MONTHS_AR = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
  function dayLabel(iso, withWeekday) {
    var p = iso.split("-"), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return (withWeekday ? DAYS_AR[d.getUTCDay()] + " " : "") + Number(p[2]) + " " + MONTHS_AR[+p[1] - 1];
  }
  function fmtN(n) { return Number(n || 0).toLocaleString("en-US"); }
  function niceMax(v) {
    if (v <= 4) return 4;
    var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    var steps = [1, 2, 3, 4, 5, 6, 8, 10];
    for (var i = 0; i < steps.length; i++) if (m <= steps[i] && (steps[i] * p) % 2 === 0) return steps[i] * p;
    return 10 * p;
  }
  function viewStats(view) {
    view.innerHTML =
      '<div class="admin-head"><div><h1>الإحصاءات</h1><p>كم مرة فُتحت إعلانات العقارات، وكم شخصاً مختلفاً فتحها، وكم مرة ضغط الزوار على الاتصال أو واتساب.</p></div>' +
        '<div class="tabs" role="group" aria-label="الفترة">' + [[7, "7 أيام"], [30, "30 يوماً"], [90, "90 يوماً"]].map(function (t) {
          return '<button type="button" data-days="' + t[0] + '" aria-pressed="' + (statsDays === t[0] ? "true" : "false") + '">' + t[1] + "</button>";
        }).join("") + "</div></div>" +
      '<div id="stats-body"><div class="panel"><p class="muted">جارٍ تحميل الإحصاءات…</p></div></div>';
    $$("[data-days]", view).forEach(function (b) {
      b.addEventListener("click", function () { statsDays = Number(b.getAttribute("data-days")); viewStats(view); });
    });
    api("GET", "/admin/stats?days=" + statsDays).then(function (d) { renderStats(d); }).catch(function (e) {
      if (e.status === 401) return fail(e);
      $("#stats-body").innerHTML = '<div class="panel empty"><h2>تعذّر تحميل الإحصاءات</h2><p>' + esc(e.message) + "</p></div>";
    });
  }
  function renderStats(d) {
    var box = $("#stats-body");
    var t = d.totals;
    var avg = Math.round(t.views / d.days * 10) / 10;
    var html =
      '<div class="stats">' +
        '<div class="stat"><strong>' + fmtN(t.views) + "</strong><span>مشاهدة للإعلانات</span></div>" +
        '<div class="stat"><strong>' + fmtN(t.visitors) + "</strong><span>زائر مختلف (مجموع الأيام)</span></div>" +
        '<div class="stat"><strong>' + fmtN(t.contacts) + "</strong><span>ضغطة على اتصال أو واتساب</span></div>" +
        '<div class="stat"><strong>' + fmtN(avg) + "</strong><span>متوسط المشاهدات يومياً</span></div>" +
      "</div>";
    var peak = Math.max.apply(null, d.daily.map(function (x) { return x.views; }).concat([1]));
    var top = niceMax(peak);
    var every = d.days <= 7 ? 1 : d.days <= 30 ? 7 : 15;
    var ticks = [top, top / 2, 0];
    html +=
      '<section class="panel stats-chart-panel"><div class="panel-head"><h2>المشاهدات اليومية</h2><span class="muted small">' + dayLabel(d.from) + " – " + dayLabel(d.to) + "</span></div>" +
        '<div class="chart" id="stats-chart">' +
          '<div class="chart-grid" aria-hidden="true">' + ticks.map(function (v) { return "<span><i>" + fmtN(v) + "</i></span>"; }).join("") + "</div>" +
          '<div class="chart-bars">' + d.daily.map(function (x, i) {
            var h = x.views ? Math.max(2, x.views / top * 100) : 0;
            var label = dayLabel(x.date, true) + ": " + x.views + " مشاهدة، " + x.visitors + " زائر مختلف، " + x.contacts + " تواصل";
            return '<button type="button" class="chart-col" data-i="' + i + '" aria-label="' + esc(label) + '"><span class="chart-bar" style="height:' + h + '%"></span>' +
              ((d.days - 1 - i) % every === 0 ? '<span class="chart-x">' + dayLabel(x.date) + "</span>" : "") + "</button>";
          }).join("") + "</div>" +
          '<div class="chart-tip" id="chart-tip" hidden></div>' +
        "</div>" +
        '<details class="chart-table"><summary>عرض الأرقام يوماً بيوم</summary><div class="table-wrap"><table class="data"><thead><tr><th>اليوم</th><th>المشاهدات</th><th>زوار مختلفون</th><th>اتصال / واتساب</th></tr></thead><tbody>' +
          d.daily.slice().reverse().map(function (x) { return "<tr><td>" + dayLabel(x.date, true) + "</td><td>" + fmtN(x.views) + "</td><td>" + fmtN(x.visitors) + "</td><td>" + fmtN(x.contacts) + "</td></tr>"; }).join("") +
        "</tbody></table></div></details>" +
      "</section>";
    var byId = {};
    d.listings.forEach(function (x) { byId[x.id] = x; });
    var rows = state.listings.filter(function (l) { return l.status === "published" || byId[l.id]; }).map(function (l) {
      return { l: l, s: byId[l.id] || { views: 0, visitors: 0, contacts: 0, daily: [] } };
    }).sort(function (a, b) { return b.s.views - a.s.views || b.s.visitors - a.s.visitors; });
    html +=
      '<section class="panel"><div class="panel-head"><h2>حسب العقار</h2><span class="muted small">اضغط على عقار لرؤية أيامه</span></div>' +
      (rows.length
        ? '<div class="table-wrap"><table class="data stats-table"><thead><tr><th>العقار</th><th>المشاهدات</th><th>زوار مختلفون</th><th>اتصال / واتساب</th></tr></thead><tbody>' +
          rows.map(function (r) {
            var days = (r.s.daily || []).filter(function (x) { return x.views || x.contacts; }).reverse();
            return '<tr class="stats-row" data-id="' + r.l.id + '"><td class="c-title"><button type="button" class="stats-toggle" aria-expanded="false" aria-controls="sd-' + r.l.id + '">' + esc(r.l.title) + "</button><small>#" + r.l.id + " · " + esc(govName(r.l.gov)) + (r.l.status !== "published" ? " · " + esc(STATUS[r.l.status] || r.l.status) : "") + "</small></td>" +
              "<td><b>" + fmtN(r.s.views) + "</b></td><td>" + fmtN(r.s.visitors) + "</td><td>" + fmtN(r.s.contacts) + "</td></tr>" +
              '<tr class="stats-days" id="sd-' + r.l.id + '" data-for="' + r.l.id + '" hidden><td colspan="4">' + (days.length
                ? '<table class="data mini"><tbody>' + days.map(function (x) { return "<tr><td>" + dayLabel(x.date, true) + "</td><td>" + fmtN(x.views) + " مشاهدة</td><td>" + fmtN(x.visitors) + " زائر مختلف</td><td>" + fmtN(x.contacts) + " تواصل</td></tr>"; }).join("") + "</tbody></table>"
                : '<p class="muted small">لم يُفتح هذا الإعلان في هذه الفترة.</p>') + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : '<p class="muted">لا توجد عقارات منشورة بعد.</p>') +
      "</section>" +
      '<p class="muted small stats-note">«زائر مختلف» يعني شخصاً مختلفاً في اليوم نفسه، بحسب الجهاز والاتصال، دون ملفات تعريف الارتباط ودون حفظ عناوين IP. الشخص الذي يزور الإعلان في يومين يُحسب مرة في كل يوم. لا تُحسب زياراتك أنت وأنت مسجّل الدخول، ولا زيارات محركات البحث.</p>';
    box.innerHTML = html;

    var tip = $("#chart-tip"), chart = $("#stats-chart");
    function show(btn) {
      var x = d.daily[+btn.getAttribute("data-i")];
      tip.textContent = "";
      var h = document.createElement("strong"); h.textContent = dayLabel(x.date, true); tip.appendChild(h);
      [[x.views, "مشاهدة"], [x.visitors, "زائر مختلف"], [x.contacts, "اتصال / واتساب"]].forEach(function (r) {
        var row = document.createElement("span"); var b = document.createElement("b"); b.textContent = fmtN(r[0]);
        row.appendChild(b); row.appendChild(document.createTextNode(" " + r[1])); tip.appendChild(row);
      });
      tip.hidden = false;
      var cr = chart.getBoundingClientRect(), br = btn.getBoundingClientRect();
      var left = br.left - cr.left + br.width / 2 - tip.offsetWidth / 2;
      tip.style.left = Math.max(0, Math.min(cr.width - tip.offsetWidth, left)) + "px";
    }
    $$(".chart-col", box).forEach(function (b) {
      b.addEventListener("mouseenter", function () { show(b); });
      b.addEventListener("focus", function () { show(b); });
      b.addEventListener("mouseleave", function () { tip.hidden = true; });
      b.addEventListener("blur", function () { tip.hidden = true; });
    });
    $$(".stats-row", box).forEach(function (r) {
      function toggle() {
        var sub = $('.stats-days[data-for="' + r.getAttribute("data-id") + '"]', box);
        sub.hidden = !sub.hidden; $(".stats-toggle", r).setAttribute("aria-expanded", sub.hidden ? "false" : "true");
      }
      r.addEventListener("click", toggle); // knappen inne i raden sender klikket hit (også fra tastaturet)
    });
  }

  /* ---------- الطلبات ---------- */
  var inqFilter = { status: "", kind: "" };
  function viewInquiries(view) {
    var c = { "": state.inquiries.length };
    state.inquiries.forEach(function (q) { c[q.status] = (c[q.status] || 0) + 1; });
    view.innerHTML =
      '<div class="admin-head"><div><h1>الطلبات</h1><p>طلبات التقييم والمعاينة والرسائل المرسلة من نماذج الموقع.</p></div></div>' +
      '<section class="panel"><div class="filters-row" style="align-items:center; justify-content:space-between">' +
        '<div class="tabs" role="group" aria-label="حالة الطلب">' +
          [["", "الكل"], ["new", "جديد"], ["in-progress", "قيد المتابعة"], ["done", "منتهٍ"]].map(function (t) {
            return '<button type="button" data-tab="' + t[0] + '" aria-pressed="' + (inqFilter.status === t[0] ? "true" : "false") + '">' + t[1] + " (" + (c[t[0]] || 0) + ")</button>";
          }).join("") +
        "</div>" +
        '<div class="field" style="flex:0 1 220px"><label for="iq-kind" class="sr-only">نوع الطلب</label><select id="iq-kind">' + options(Object.keys(KIND).map(function (k) { return [k, KIND[k]]; }), inqFilter.kind, "كل الأنواع") + "</select></div>" +
      "</div></section>" +
      '<div class="inq-list" id="inq-list"></div>';
    $$("[data-tab]", view).forEach(function (b) {
      b.addEventListener("click", function () { inqFilter.status = b.getAttribute("data-tab"); viewInquiries(view); });
    });
    $("#iq-kind").addEventListener("change", function () { inqFilter.kind = this.value; renderInqList(); });
    renderInqList();
  }

  function renderInqList() {
    var box = $("#inq-list");
    var rows = state.inquiries.filter(function (q) {
      return (!inqFilter.status || q.status === inqFilter.status) && (!inqFilter.kind || q.kind === inqFilter.kind);
    });
    if (!rows.length) {
      box.innerHTML = '<div class="panel empty"><h2>لا توجد طلبات هنا</h2><p>عندما يرسل زائر نموذجاً من الموقع يظهر طلبه في هذه الصفحة.</p></div>';
      return;
    }
    box.innerHTML = rows.map(function (q) {
      var l = q.listingId ? findListing(q.listingId) : null;
      var wa = waNumber(q.phone);
      return '<article class="inq' + (q.status === "new" ? " is-new" : "") + '">' +
        '<div class="inq-head"><span class="status st-' + q.status + '">' + INQ_STATUS[q.status] + "</span><strong>" + KIND[q.kind] + "</strong>" +
          '<time datetime="' + esc(q.createdAt) + '">' + fmtDate(q.createdAt, true) + "</time>" +
          '<span class="grow"><select data-inq="' + q.id + '" aria-label="تغيير حالة الطلب">' + options(Object.keys(INQ_STATUS).map(function (k) { return [k, INQ_STATUS[k]]; }), q.status) + "</select>" +
          '<button type="button" class="btn btn-danger btn-sm" data-inq-del="' + q.id + '" aria-label="حذف الطلب">' + icon("trash") + "</button></span></div>" +
        '<div class="inq-who"><strong>' + esc(q.name) + "</strong>" +
          '<a href="tel:' + esc(q.phone.replace(/\s+/g, "")) + '">' + icon("phone") + '<bdi dir="ltr">' + esc(q.phone) + "</bdi></a>" +
          (wa ? '<a href="https://wa.me/' + wa + '" target="_blank" rel="noopener">' + icon("chat") + "واتساب</a>" : "") +
        "</div>" +
        (q.listingId ? '<p class="small">العقار: ' + (l ? '<a href="#/listings/' + l.id + '">#' + l.id + " — " + esc(l.title) + "</a>" : "#" + q.listingId + " (محذوف)") + "</p>" : "") +
        (q.fields && q.fields.length ? "<dl>" + q.fields.map(function (p) { return "<dt>" + esc(p[0]) + "</dt><dd>" + esc(p[1]) + "</dd>"; }).join("") + "</dl>" : "") +
        (q.email === "sent" ? '<p class="small muted mail-note">' + icon("check") + "أُرسل إشعار بالبريد</p>" : "") +
        (q.email === "failed" ? '<p class="small mail-note mail-failed">' + icon("alert") + "تعذّر إرسال إشعار البريد. تحقق من إعدادات خادم البريد.</p>" : "") +
      "</article>";
    }).join("");
    $$("[data-inq]", box).forEach(function (sel) {
      sel.addEventListener("change", function () {
        var id = Number(sel.getAttribute("data-inq"));
        api("PATCH", "/admin/inquiries/" + id, { status: sel.value }).then(function (d) {
          var i = state.inquiries.findIndex(function (x) { return x.id === id; });
          state.inquiries[i] = d.inquiry;
          updateBadge();
          toast("تم تحديث حالة الطلب");
          viewInquiries($("#view"));
        }, fail);
      });
    });
    $$("[data-inq-del]", box).forEach(function (b) {
      b.addEventListener("click", function () {
        var id = Number(b.getAttribute("data-inq-del"));
        confirmBox("حذف هذا الطلب نهائياً؟", "حذف", true).then(function (ok) {
          if (!ok) return;
          api("DELETE", "/admin/inquiries/" + id).then(function () {
            state.inquiries = state.inquiries.filter(function (x) { return x.id !== id; });
            updateBadge();
            toast("تم حذف الطلب");
            viewInquiries($("#view"));
          }, fail);
        });
      });
    });
  }

  /* ---------- الوسطاء ---------- */
  function viewAgents(view) {
    view.innerHTML =
      '<div class="admin-head"><div><h1>الوسطاء</h1><p>يظهر الوسطاء في صفحة «الوسطاء» وفي صفحة كل عقار مسؤولين عنه.</p></div>' +
        '<div class="head-actions"><button type="button" class="btn btn-primary" id="agent-add">' + icon("plus") + "إضافة وسيط</button></div></div>" +
      (state.agents.length ? '<div class="agent-grid">' + state.agents.map(function (a) {
        var n = state.listings.filter(function (l) { return l.agent === a.id; }).length;
        return '<article class="agent-card">' +
          '<div class="agent">' + (a.photo ? '<img class="avatar avatar-photo" src="' + esc(imgSrc(a.photo)) + '" alt="">' : '<span class="avatar" aria-hidden="true">' + esc(initials(a.name)) + "</span>") + "<div><strong>" + esc(a.name) + "</strong><span>" + esc(a.role || "") + "</span></div></div>" +
          '<ul class="agent-meta">' +
            "<li>" + icon("pin") + "<span>" + esc((a.govs || []).map(govName).join("، ") || "كل المحافظات") + "</span></li>" +
            (a.phone ? "<li>" + icon("phone") + '<bdi dir="ltr">' + esc(a.phone) + "</bdi></li>" : "") +
            "<li>" + icon("layers") + "<span>" + (n === 0 ? "لا عقارات" : n === 1 ? "عقار واحد" : n === 2 ? "عقاران" : n <= 10 ? n + " عقارات" : n + " عقاراً") + "</span></li>" +
          "</ul>" +
          '<div class="agent-actions"><button type="button" class="btn btn-ghost btn-sm" data-agent-edit="' + a.id + '">' + icon("edit") + "تعديل</button>" +
          '<button type="button" class="btn btn-danger btn-sm" data-agent-del="' + a.id + '">' + icon("trash") + "حذف</button></div>" +
        "</article>";
      }).join("") + "</div>" : '<div class="panel empty"><h2>لا يوجد وسطاء بعد</h2></div>');
    $("#agent-add").addEventListener("click", function () { agentDialog(null); });
    $$("[data-agent-edit]", view).forEach(function (b) {
      b.addEventListener("click", function () { agentDialog(state.agents.find(function (a) { return a.id === Number(b.getAttribute("data-agent-edit")); })); });
    });
    $$("[data-agent-del]", view).forEach(function (b) {
      b.addEventListener("click", function () {
        var a = state.agents.find(function (x) { return x.id === Number(b.getAttribute("data-agent-del")); });
        confirmBox("حذف الوسيط «" + a.name + "»؟", "حذف", true).then(function (ok) {
          if (!ok) return;
          api("DELETE", "/admin/agents/" + a.id).then(function () {
            state.agents = state.agents.filter(function (x) { return x.id !== a.id; });
            toast("تم حذف الوسيط");
            viewAgents(view);
          }, fail);
        });
      });
    });
  }

  function agentDialog(a) {
    a = a || { name: "", role: "", languages: "العربية", phone: "", whatsapp: "", email: "", govs: [], photo: "" };
    var photo = a.photo || "", photoBusy = false;
    modalRoot.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="ag-title"><form class="modal-card wide" id="agent-form" novalidate>' +
        '<h2 id="ag-title">' + (a.id ? "تعديل الوسيط" : "إضافة وسيط") + "</h2>" +
        '<div class="form-grid">' +
          '<div class="field span-2"><span class="label">الصورة (اختياري)</span><div class="agent-photo-row" id="agent-photo"></div></div>' +
          field("name", "الاسم", '<input id="f-name" name="name" maxlength="80" value="' + esc(a.name) + '">') +
          field("role", "المسمى الوظيفي", '<input id="f-role" name="role" maxlength="80" value="' + esc(a.role) + '" placeholder="وسيط عقاري">') +
          field("phone", "الهاتف (اختياري)", '<input id="f-phone" name="phone" dir="ltr" maxlength="30" value="' + esc(a.phone) + '" placeholder="+963 9xx xxx xxx">') +
          field("whatsapp", "واتساب (اختياري)", '<input id="f-whatsapp" name="whatsapp" dir="ltr" maxlength="20" value="' + esc(a.whatsapp) + '" placeholder="9639xxxxxxxx">') +
          field("email", "البريد الإلكتروني (اختياري)", '<input id="f-aemail" name="email" type="email" dir="ltr" maxlength="120" value="' + esc(a.email || "") + '">', "", "f-aemail") +
          field("languages", "اللغات", '<input id="f-languages" name="languages" maxlength="120" value="' + esc(a.languages) + '">') +
          '<fieldset class="fieldset span-2"><legend>المحافظات التي يغطيها</legend><div class="gov-checks">' +
            state.ref.governorates.map(function (g) {
              return '<label class="check"><input type="checkbox" name="govs" value="' + g.id + '"' + ((a.govs || []).indexOf(g.id) !== -1 ? " checked" : "") + "> " + g.name + "</label>";
            }).join("") +
          "</div></fieldset>" +
          '<p class="form-note span-2">إذا تركت الهاتف وواتساب فارغين، يُستخدم رقم الشركة. البريد لا يظهر في الموقع، ويُستخدم لإرسال طلبات المعاينة للوسيط إذا فعّلت ذلك في الإعدادات.</p>' +
        "</div>" +
        '<div class="modal-actions"><button type="submit" class="btn btn-primary">حفظ</button><button type="button" class="btn btn-ghost" data-cancel>إلغاء</button></div>' +
      "</form></div>";
    var form = $("#agent-form");
    function renderPhoto() {
      $("#agent-photo").innerHTML =
        (photo ? '<img class="avatar avatar-photo" src="' + esc(imgSrc(photo)) + '" alt="">' : '<span class="avatar" aria-hidden="true">' + esc(initials(form.elements.name.value || a.name || "؟")) + "</span>") +
        (photoBusy ? '<span class="muted small">جارٍ الرفع…</span>' :
          '<label class="btn btn-ghost btn-sm">' + icon("image") + (photo ? "تغيير الصورة" : "رفع صورة") + '<input type="file" id="agent-photo-input" accept="image/jpeg,image/png,image/webp,image/*" hidden></label>' +
          (photo ? '<button type="button" class="btn btn-ghost btn-sm" id="agent-photo-del">' + icon("trash") + "إزالة</button>" : ""));
      var inp = $("#agent-photo-input");
      if (inp) inp.addEventListener("change", function () {
        var f = this.files && this.files[0]; if (!f) return;
        photoBusy = true; renderPhoto();
        uploadOne(f, 600).then(function (p) { photo = p; }).catch(fail).then(function () { photoBusy = false; renderPhoto(); });
      });
      var del = $("#agent-photo-del");
      if (del) del.addEventListener("click", function () { photo = ""; renderPhoto(); });
    }
    renderPhoto();
    $("#f-name").focus();
    function close() { modalRoot.innerHTML = ""; }
    $("[data-cancel]", form).addEventListener("click", close);
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (photoBusy) { toast("انتظر حتى ينتهي رفع الصورة", true); return; }
      var body = {
        name: form.elements.name.value, role: form.elements.role.value, phone: form.elements.phone.value, whatsapp: form.elements.whatsapp.value,
        email: form.elements.email.value, languages: form.elements.languages.value, photo: photo,
        govs: $$('input[name="govs"]:checked', form).map(function (c) { return c.value; })
      };
      api(a.id ? "PUT" : "POST", "/admin/agents" + (a.id ? "/" + a.id : ""), body).then(function (d) {
        var i = state.agents.findIndex(function (x) { return x.id === d.agent.id; });
        if (i === -1) state.agents.push(d.agent); else state.agents[i] = d.agent;
        close();
        toast("تم حفظ الوسيط");
        viewAgents($("#view"));
      }).catch(function (e) { if (e.status === 400) showErrors(form, e.errors); else fail(e); });
    });
  }

  /* ---------- الإعدادات ---------- */
  function viewSettings(view) {
    var s = state.settings;
    var offices = (s.offices || []).slice();
    var govOpts = state.ref.governorates.map(function (g) { return [g.id, g.name]; });
    var text = function (name, label, val, attrs, cls) {
      return field(name, label, '<input id="f-' + name + '" name="' + name + '" value="' + esc(val || "") + '" ' + (attrs || "") + ">", cls);
    };
    view.innerHTML =
      '<div class="admin-head"><div><h1>الإعدادات</h1><p>تظهر هذه البيانات في كل صفحات الموقع.</p></div></div>' +
      '<form id="settings-form" novalidate style="display:grid; gap:1.25rem">' +
        '<section class="panel"><h2>بيانات الشركة</h2><div class="form-grid">' +
          text("companyName", "اسم الشركة", s.companyName, 'maxlength="80"') +
          text("tagline", "الوصف المختصر تحت الاسم", s.tagline, 'maxlength="80"') +
          text("slogan", "العبارة في أعلى الصفحة", s.slogan, 'maxlength="160"', "span-2") +
          text("phone", "الهاتف", s.phone, 'dir="ltr" maxlength="30"') +
          text("whatsapp", "رقم واتساب (بالصيغة الدولية بدون +)", s.whatsapp, 'dir="ltr" maxlength="20" placeholder="9639xxxxxxxx"') +
          text("email", "البريد الإلكتروني", s.email, 'type="email" dir="ltr" maxlength="120"') +
          text("workingHours", "ساعات العمل", s.workingHours, 'maxlength="120"') +
          text("address", "العنوان الرئيسي", s.address, 'maxlength="160"', "span-2") +
        "</div></section>" +
        '<section class="panel"><div class="panel-head"><h2>المكاتب</h2><button type="button" class="btn btn-ghost btn-sm" id="office-add">' + icon("plus") + "إضافة مكتب</button></div><div id=\"offices\"></div></section>" +
        '<section class="panel"><h2>روابط التواصل الاجتماعي</h2><div class="form-grid">' +
          ["facebook", "instagram", "telegram"].map(function (k) {
            return field("social." + k, { facebook: "فيسبوك", instagram: "إنستغرام", telegram: "تلغرام" }[k], '<input id="f-social.' + k + '" name="social.' + k + '" dir="ltr" maxlength="300" placeholder="https://" value="' + esc((s.social || {})[k] || "") + '">');
          }).join("") +
        "</div></section>" +
        '<section class="panel" id="notify"><h2>إشعارات البريد الإلكتروني</h2><div style="display:grid; gap:1rem">' +
          '<p class="notice" id="notify-status"></p>' +
          '<label class="check"><input type="checkbox" name="notifyEnabled"' + (s.notifyEnabled ? " checked" : "") + "> أرسل بريداً عند وصول طلب جديد من الموقع</label>" +
          field("notifyEmails", "العناوين التي تستلم الإشعارات (عنوان في كل سطر، حتى 10)", '<textarea id="f-notifyEmails" name="notifyEmails" rows="3" dir="ltr" placeholder="office@example.com">' + esc((s.notifyEmails || []).join("\n")) + "</textarea>") +
          '<label class="check"><input type="checkbox" name="notifyAgent"' + (s.notifyAgent !== false ? " checked" : "") + "> أرسل طلبات المعاينة أيضاً إلى الوسيط المسؤول عن العقار (إذا كان له بريد)</label>" +
          '<div><button type="button" class="btn btn-ghost" id="notify-test">' + icon("chat") + "إرسال بريد تجريبي إلى هذه العناوين</button></div>" +
        "</div></section>" +
        '<section class="panel" id="fees"><div class="panel-head"><h2>الأسعار والعمولات</h2>' +
          '<span class="muted small">تظهر في صفحتي البيع والإيجار وفي حاسبة التكلفة. اترك الحقل فارغاً لإخفاء السعر.</span></div><div class="form-grid">' +
          [["saleCommission", "عمولة البيع (% من ثمن البيع)"], ["saleMinimum", "الحد الأدنى لعمولة البيع (بالدولار)"], ["rentSetup", "تأسيس عقد الإيجار (% من أجرة شهر واحد)"],
            ["rentMarketing", "باقة التسويق العقاري (بالدولار)"], ["rentViewing", "تنظيم المعاينات (بالدولار لكل معاينة)"],
            ["rentPhoto", "التصوير العقاري (بالدولار)"], ["rentManagement", "إدارة العقار (% من الأجرة الشهرية، كل شهر)"]].map(function (x) {
            var v = Object.assign({}, FEE_DEFAULTS, s.fees || {})[x[0]];
            return field("fees." + x[0], x[1], '<input id="f-fees.' + x[0] + '" name="fees.' + x[0] + '" type="number" min="0" step="any" inputmode="decimal" dir="ltr" value="' + (v == null ? "" : esc(v)) + '">');
          }).join("") +
        "</div></section>" +
        '<section class="panel"><h2>العرض</h2><div style="display:grid; gap:1rem">' +
          field("usdRate", "سعر صرف الدولار (ل.س لكل 1$) لمؤشر السوق", '<input id="f-usdRate" name="usdRate" type="number" min="0" step="any" inputmode="decimal" dir="ltr" value="' + (s.usdRate == null ? "" : esc(s.usdRate)) + '" placeholder="مثال: 11000">') +
          field("defaultCurrency", "العملة الافتراضية للعقارات الجديدة", '<select id="f-defaultCurrency" name="defaultCurrency">' + options([["USD", "دولار أمريكي ($)"], ["SYP", "ليرة سورية (ل.س)"]], s.defaultCurrency) + "</select>") +
          '<label class="check"><input type="checkbox" name="showSampleNotice"' + (s.showSampleNotice ? " checked" : "") + "> إظهار ملاحظة «العقارات المعروضة أمثلة توضيحية» في أسفل الموقع</label>" +
        "</div></section>" +
        '<div><button type="submit" class="btn btn-primary">' + icon("check") + "حفظ الإعدادات</button></div>" +
      "</form>" +
      '<section class="panel"><div class="panel-head"><h2>المستخدمون</h2></div><div id="users"></div>' +
        '<form id="user-form" class="form-grid" novalidate style="margin-top:1rem">' +
          field("username", "اسم المستخدم الجديد (بالإنكليزية)", '<input id="f-username" name="username" dir="ltr" autocomplete="off" maxlength="40">') +
          field("name", "الاسم الظاهر", '<input id="f-uname" name="name" maxlength="80">', "", "f-uname") +
          field("password", "كلمة المرور (10 أحرف على الأقل)", '<input id="f-upass" name="password" type="password" dir="ltr" autocomplete="new-password">', "span-2", "f-upass") +
          '<div class="span-2"><button type="submit" class="btn btn-ghost">' + icon("plus") + "إضافة مستخدم</button></div>" +
        "</form></section>" +
      '<section class="panel"><h2>تغيير كلمة المرور</h2><form id="pw-form" class="form-grid" novalidate>' +
        field("current", "كلمة المرور الحالية", '<input id="f-current" name="current" type="password" dir="ltr" autocomplete="current-password">') +
        field("password", "كلمة المرور الجديدة (10 أحرف على الأقل)", '<input id="f-newpw" name="password" type="password" dir="ltr" autocomplete="new-password">', "", "f-newpw") +
        '<div class="span-2"><button type="submit" class="btn btn-ghost">تغيير كلمة المرور</button></div>' +
      "</form></section>";

    function renderOffices() {
      $("#offices").innerHTML = offices.length ? offices.map(function (o, i) {
        return '<div class="office-row">' +
          '<div class="field"><label for="of-name-' + i + '">اسم المكتب</label><input id="of-name-' + i + '" data-of="' + i + '" data-k="name" maxlength="80" value="' + esc(o.name) + '"></div>' +
          '<div class="field"><label for="of-address-' + i + '">العنوان</label><input id="of-address-' + i + '" data-of="' + i + '" data-k="address" maxlength="160" value="' + esc(o.address) + '"></div>' +
          '<div class="field"><label for="of-gov-' + i + '">المحافظة</label><select id="of-gov-' + i + '" data-of="' + i + '" data-k="gov">' + options(govOpts, o.gov, "—") + "</select></div>" +
          '<button type="button" class="btn btn-danger btn-sm" data-of-del="' + i + '" aria-label="حذف المكتب">' + icon("trash") + "</button>" +
        "</div>";
      }).join("") : '<p class="muted">لا توجد مكاتب. أضف مكتباً ليظهر في صفحة «اتصل بنا».</p>';
    }
    renderOffices();
    $("#offices").addEventListener("input", function (ev) {
      var t = ev.target;
      if (t.hasAttribute("data-of")) offices[Number(t.getAttribute("data-of"))][t.getAttribute("data-k")] = t.value;
    });
    $("#offices").addEventListener("change", function (ev) {
      var t = ev.target;
      if (t.hasAttribute("data-of")) offices[Number(t.getAttribute("data-of"))][t.getAttribute("data-k")] = t.value;
    });
    $("#offices").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-of-del]");
      if (!b) return;
      offices.splice(Number(b.getAttribute("data-of-del")), 1);
      renderOffices();
    });
    $("#office-add").addEventListener("click", function () { offices.push({ name: "", address: "", gov: "" }); renderOffices(); });

    var n = state.notify;
    $("#notify-status").classList.toggle("ok", !!n.configured);
    $("#notify-status").innerHTML = n.configured
      ? icon("check") + " خادم البريد مضبوط" + (n.server && n.server !== "console" ? " (" + esc(n.server) + ")" : n.server === "console" ? " (وضع التجربة: تُطبع الرسائل في طرفية الخادم)" : "") + "." +
        (n.siteUrl ? "" : " أضف SITE_URL في ملف ‎.env لتظهر روابط العقار ولوحة التحكم داخل الرسائل.")
      : icon("alert") + " خادم البريد (SMTP) غير مضبوط بعد. أضف إعداداته في ملف <code>.env</code> على الخادم (انظر <code>.env.example</code>) ثم أعد تشغيل الموقع.";

    var sf = $("#settings-form");
    $("#notify-test").addEventListener("click", function () {
      var btn = this;
      btn.disabled = true;
      api("POST", "/admin/notify/test", { to: sf.elements.notifyEmails.value }).then(function (d) {
        showErrors(sf, {});
        toast("أُرسلت رسالة تجريبية إلى " + d.to.join("، "));
      }).catch(function (e) {
        if (e.status === 400) showErrors(sf, e.errors); else fail(e);
      }).then(function () { btn.disabled = false; });
    });
    sf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var f = sf.elements;
      var body = {
        companyName: f.companyName.value, tagline: f.tagline.value, slogan: f.slogan.value, phone: f.phone.value,
        whatsapp: f.whatsapp.value, email: f.email.value, workingHours: f.workingHours.value, address: f.address.value,
        defaultCurrency: f.defaultCurrency.value, showSampleNotice: f.showSampleNotice.checked, offices: offices,
        notifyEnabled: f.notifyEnabled.checked, notifyAgent: f.notifyAgent.checked, notifyEmails: f.notifyEmails.value,
        social: { facebook: f["social.facebook"].value, instagram: f["social.instagram"].value, telegram: f["social.telegram"].value },
        fees: Object.keys(FEE_DEFAULTS).reduce(function (o, k) { o[k] = f["fees." + k].value; return o; }, {}),
        usdRate: f.usdRate.value
      };
      api("PUT", "/admin/settings", body).then(function (d) {
        state.settings = d.settings;
        showErrors(sf, {});
        $$(".brand-name").forEach(function (el) { el.textContent = d.settings.companyName; });
        toast("تم حفظ الإعدادات");
      }).catch(function (e) { if (e.status === 400) showErrors(sf, e.errors); else fail(e); });
    });

    function renderUsers() {
      $("#users").innerHTML = '<div class="table-wrap"><table class="data"><thead><tr><th>المستخدم</th><th>الاسم</th><th>آخر دخول</th><th><span class="sr-only">إجراءات</span></th></tr></thead><tbody>' +
        state.users.map(function (u) {
          return '<tr><td dir="ltr" style="text-align:start">' + esc(u.username) + "</td><td>" + esc(u.name) + "</td><td>" + (u.lastLogin ? fmtDate(u.lastLogin, true) : "—") + "</td>" +
            '<td class="c-actions">' + (u.id === state.user.id ? '<span class="muted small">أنت</span>' : '<button type="button" class="btn btn-danger btn-sm" data-user-del="' + u.id + '">' + icon("trash") + "حذف</button>") + "</td></tr>";
        }).join("") + "</tbody></table></div>";
      $$("[data-user-del]").forEach(function (b) {
        b.addEventListener("click", function () {
          var u = state.users.find(function (x) { return x.id === Number(b.getAttribute("data-user-del")); });
          confirmBox("حذف المستخدم «" + u.username + "»؟ لن يتمكن من الدخول بعد الآن.", "حذف", true).then(function (ok) {
            if (!ok) return;
            api("DELETE", "/admin/users/" + u.id).then(function () {
              state.users = state.users.filter(function (x) { return x.id !== u.id; });
              renderUsers(); toast("تم حذف المستخدم");
            }, fail);
          });
        });
      });
    }
    renderUsers();
    var uf = $("#user-form");
    uf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var e = uf.elements;
      api("POST", "/admin/users", { username: e.username.value, name: e.name.value, password: e.password.value }).then(function (d) {
        state.users.push(d.user); uf.reset(); showErrors(uf, {}); renderUsers(); toast("تمت إضافة المستخدم");
      }).catch(function (e) { if (e.status === 400) showErrors(uf, e.errors); else fail(e); });
    });
    var pf = $("#pw-form");
    pf.addEventListener("submit", function (ev) {
      ev.preventDefault();
      api("POST", "/admin/password", { current: pf.elements.current.value, password: pf.elements.password.value }).then(function () {
        pf.reset(); showErrors(pf, {}); toast("تم تغيير كلمة المرور. سُجّل الخروج من الأجهزة الأخرى.");
      }).catch(function (e) {
        if (e.status === 400) {
            showErrors(pf, e.errors);
        } else fail(e);
      });
    });
  }

  /* ---------- البدء ---------- */
  api("GET", "/admin/me").then(function (d) { state.user = d.user; return start(); }).catch(function (e) {
    if (e.status === 401 || e.status === 404 || e.status === 0) renderLogin();
    else renderLogin(e.message);
  });
})();
