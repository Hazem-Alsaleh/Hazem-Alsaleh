/*
 * الأجزاء المشتركة بين كل الصفحات: الترويسة، التذييل، بطاقات العقارات، النماذج.
 */
(function () {
  "use strict";

  var C = window.SITE_CONFIG;
  var GOVS = window.GOVERNORATES;
  var TYPES = window.PROPERTY_TYPES;
  var readyQueue = [];
  var isReady = false;
  window.onSiteReady = function (fn) { if (isReady) fn(); else readyQueue.push(fn); };

  document.documentElement.lang = "ar";
  document.documentElement.dir = "rtl";

  /* ---------- أيقونات ---------- */
  var ICONS = {
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    bed: '<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 18h18M3 14h18M6 10V7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"/>',
    bath: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3zM6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2"/>',
    area: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    chat: '<path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    arrow: '<path d="M15 6l-6 6 6 6"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
    home: '<path d="M4 11 12 4l8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5zM3 13l9 5 9-5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 8"/>',
    plan: '<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M3 12h7v9M14 3v7h7M14 14h3"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    school: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5M22 9v6"/>',
    health: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
    pharmacy: '<rect x="3" y="8" width="18" height="8" rx="4"/><path d="M12 8v8"/>',
    worship: '<path d="M5 21V11a7 7 0 0 1 14 0v10M3 21h18M12 4V2M9 21v-4a3 3 0 0 1 6 0v4"/>',
    shop: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    park: '<path d="M12 21v-6M7 15h10l-5-11z"/><path d="M4 21h16"/>',
    bus: '<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16M8 17v3M16 17v3"/><circle cx="8" cy="14" r=".5"/><circle cx="16" cy="14" r=".5"/>',
    university: '<path d="m3 9 9-5 9 5H3zM5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18"/>'
  };
  /* WhatsApp-logoen (den offisielle figuren, fra Simple Icons, CC0) */
  var WA_LOGO =
    '<svg class="wa-logo" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>' +
    "</svg>";
  /* rund knapp med bare WhatsApp-logoen */
  function waButton(href, label, cls) {
    return '<a class="wa-btn ' + (cls || "") + '" href="' + href + '" target="_blank" rel="noopener" aria-label="' + esc(label) + '" title="' + esc(label) + '">' + WA_LOGO + "</a>";
  }
  function icon(name, cls) {
    if (name === "whatsapp") return WA_LOGO.replace('class="wa-logo"', 'class="wa-logo icon ' + (cls || "") + '"');
    return '<svg class="icon ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || "") + "</svg>";
  }

  /* ---------- أدوات عامة ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtNum(n) { return Number(n).toLocaleString("en-US"); }
  function govById(id) { for (var i = 0; i < GOVS.length; i++) if (GOVS[i].id === id) return GOVS[i]; return null; }
  function govName(id) { var g = govById(id); return g ? g.name : ""; }
  function placeShort(p) { return (window.PLACE_ALIASES && window.PLACE_ALIASES[p]) || p; }

  function locationLabel(l) {
    var gName = govName(l.gov);
    var p = placeShort(l.place);
    if (l.district) return l.district + "، " + p;
    if (p === gName) return "مدينة " + gName;
    return p + "، " + gName;
  }
  /* alle beløp på siden er i syriske lira (ل.س) */
  function fmtSyp(n) { return fmtNum(n) + " ل.س"; }
  function priceHTML(l) {
    var amount = fmtSyp(l.price);
    var per = "";
    if (l.deal === "rent") per = '<span class="per">/ ' + (l.rentPeriod === "year" ? "سنوياً" : "شهرياً") + "</span>";
    return '<bdi class="amount">' + amount + "</bdi>" + per;
  }
  function priceText(l) {
    var amount = fmtSyp(l.price);
    if (l.deal === "rent") amount += " " + (l.rentPeriod === "year" ? "سنوياً" : "شهرياً");
    return amount;
  }
  function dealLabel(d) { return d === "rent" ? "للإيجار" : "للبيع"; }
  function roomsLabel(n) {
    if (n === 1) return "غرفة";
    if (n === 2) return "غرفتان";
    if (n >= 3 && n <= 10) return n + " غرف";
    return n + " غرفة";
  }
  function img(name) {
    if (!name) return "";
    if (window.DEMO_IMG && window.DEMO_IMG(name)) return window.DEMO_IMG(name); // bare i demoen (tools/build-preview.js)
    return name.indexOf("/") !== -1 ? name : "assets/img/" + name + ".jpg";
  }
  /* liten versjon (640 px) til kort og miniatyrer; faller tilbake til fullt bilde hvis den mangler */
  function thumb(name) {
    if (!name) return "";
    if (window.DEMO_IMG && window.DEMO_IMG(name)) return window.DEMO_IMG(name);
    if (name.indexOf("/") === -1) return img(name); // medfølgende bilder har ingen egen liten versjon
    var m = name.match(/^uploads\/([a-f0-9]{24})\.(jpg|png|webp)$/);
    return m ? "uploads/" + m[1] + "-t.jpg" : name;
  }
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && t.getAttribute("data-full") && t.getAttribute("src") !== t.getAttribute("data-full")) {
      t.setAttribute("src", t.getAttribute("data-full"));
    }
  }, true);
  function findListing(id) {
    id = Number(id);
    for (var i = 0; i < window.LISTINGS.length; i++) if (window.LISTINGS[i].id === id) return window.LISTINGS[i];
    return null;
  }
  function agentById(id) {
    for (var i = 0; i < window.AGENTS.length; i++) if (String(window.AGENTS[i].id) === String(id)) return window.AGENTS[i];
    return null;
  }
  function initials(name) {
    var parts = name.trim().split(/\s+/);
    var last = parts.length > 1 ? parts[parts.length - 1].replace(/^ال/, "") : "";
    return parts[0].charAt(0) + (last ? " " + last.charAt(0) : "");
  }
  /* bilde av megleren hvis det finnes, ellers initialer */
  function avatarHTML(a, cls) {
    if (a && a.photo) return '<img class="avatar avatar-photo ' + (cls || "") + '" src="' + esc(a.photo) + '" alt="" loading="lazy">';
    return '<span class="avatar ' + (cls || "") + '" aria-hidden="true">' + esc(initials(a ? a.name : "")) + "</span>";
  }
  function waLink(text, number) {
    return "https://wa.me/" + (number || C.whatsapp) + (text ? "?text=" + encodeURIComponent(text) : "");
  }
  function telLink(phone) { return "tel:" + String(phone || C.phone).replace(/\s+/g, ""); }

  /* ---------- إشعار صغير ---------- */
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  /* ---------- بطاقة عقار ---------- */
  /* «شقة في المزة» */
  function cardTitle(l) {
    var p = placeShort(l.place) || govName(l.gov);
    return (TYPES[l.type] || "عقار") + " في " + p;
  }
  /* «165 م² · 3 غرف · مفروش» */
  function metaLine(l) {
    var parts = ['<bdi>' + fmtNum(l.size) + "</bdi> م²"];
    if (l.rooms) parts.push(roomsLabel(l.rooms));
    if (l.furnished) parts.push("مفروش");
    if (l.district) parts.push(esc(l.district));
    return parts.join(" · ");
  }
  function isNew(l) {
    if (!l.date) return false;
    var d = new Date(l.date + "T00:00:00");
    return (Date.now() - d.getTime()) / 864e5 < 8;
  }
  var CARD_MAX_IMAGES = 6;
  function cardHTML(l, showDeal, eager) {
    var href = "property.html?id=" + encodeURIComponent(l.id);
    var ims = (l.images || []).slice(0, CARD_MAX_IMAGES);
    var badge = showDeal ? dealLabel(l.deal) : isNew(l) ? "جديد" : "";
    var slides = ims.map(function (im, k) {
      return '<a class="card-slide" href="' + href + '" tabindex="-1" aria-hidden="true">' +
        '<img src="' + thumb(im) + '" data-full="' + img(im) + '" alt="" width="600" height="570"' + (eager && !k ? "" : ' loading="lazy"') + "></a>";
    }).join("");
    var multi = ims.length > 1;
    return (
      '<article class="card">' +
        '<div class="card-media' + (multi ? " is-multi at-start" : "") + '" data-count="' + ims.length + '">' +
          '<div class="card-slides">' + slides + "</div>" +
          (badge ? '<span class="badge">' + badge + "</span>" : "") +
          (multi
            ? '<button type="button" class="card-nav card-prev" data-card-step="-1" aria-label="الصورة السابقة">' + icon("arrow") + "</button>" +
              '<button type="button" class="card-nav card-next" data-card-step="1" aria-label="الصورة التالية">' + icon("arrow") + "</button>" +
              '<span class="card-dots" aria-hidden="true">' + ims.map(function (x, k) { return "<i" + (k ? "" : ' class="on"') + "></i>"; }).join("") + "</span>"
            : "") +
        "</div>" +
        '<div class="card-body">' +
          '<h3 class="card-title"><a href="' + href + '" title="' + esc(l.title) + '">' + esc(cardTitle(l)) + "</a></h3>" +
          '<p class="card-meta">' + metaLine(l) + "</p>" +
          '<p class="card-price">' + priceHTML(l) + "</p>" +
        "</div>" +
      "</article>"
    );
  }
  /* bla i bildene på kortet: pilene og prikkene */
  function cardStep(media, dir) {
    var box = media.querySelector(".card-slides");
    var rtl = getComputedStyle(box).direction === "rtl";
    box.scrollBy({ left: (rtl ? -1 : 1) * dir * box.clientWidth, behavior: "smooth" });
  }
  function cardSync(box) {
    var media = box.parentNode, w = box.clientWidth || 1;
    var i = Math.round(Math.abs(box.scrollLeft) / w), n = +media.getAttribute("data-count");
    media.querySelectorAll(".card-dots i").forEach(function (d, k) { d.className = k === i ? "on" : ""; });
    media.classList.toggle("at-start", i <= 0);
    media.classList.toggle("at-end", i >= n - 1);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-card-step]");
    if (!b) return;
    e.preventDefault();
    cardStep(b.parentNode, +b.getAttribute("data-card-step"));
  });
  document.addEventListener("scroll", function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains("card-slides")) cardSync(t);
  }, true);

  /* rad med kort som blas sidelengs, med piler (som en karusell) */
  /* opts.nav: elementet pilene legges i (f.eks. overskriftslinjen); ellers rett over raden */
  function renderRow(container, list, opts) {
    opts = opts || {};
    container.classList.add("cards-row");
    container.innerHTML = list.map(function (l) { return cardHTML(l, !!opts.showDeal); }).join("");
    var nav = container._rowNav;
    if (!nav) {
      nav = document.createElement("div");
      nav.className = "row-nav";
      container._rowNav = nav;
      nav.innerHTML = '<button type="button" class="row-btn" data-row="-1" aria-label="السابق">' + icon("arrow") + "</button>" +
        '<button type="button" class="row-btn" data-row="1" aria-label="التالي">' + icon("arrow") + "</button>";
      if (opts.nav) opts.nav.appendChild(nav); else container.parentNode.insertBefore(nav, container);
      nav.addEventListener("click", function (e) {
        var b = e.target.closest("[data-row]"); if (!b) return;
        var rtl = getComputedStyle(container).direction === "rtl";
        container.scrollBy({ left: (rtl ? -1 : 1) * +b.getAttribute("data-row") * container.clientWidth * 0.9, behavior: "smooth" });
      });
      container.addEventListener("scroll", function () { syncRow(container, nav); }, { passive: true });
      window.addEventListener("resize", function () { syncRow(container, nav); });
    }
    syncRow(container, nav);
  }
  function syncRow(container, nav) {
    var max = container.scrollWidth - container.clientWidth, x = Math.abs(container.scrollLeft);
    nav.hidden = max < 4;
    nav.querySelector('[data-row="-1"]').disabled = x < 4;
    nav.querySelector('[data-row="1"]').disabled = x > max - 4;
  }
  /* showDeal: vis «للبيع/للإيجار» på bildet bare når listen blander salg og leie */
  function renderCards(container, list, showDeal) {
    container.innerHTML = list.map(function (l, i) { return cardHTML(l, !!showDeal, i < 2); }).join("");
  }
  /* når det ikke finnes boliger ennå */
  function emptyListings(container, deal) {
    var what = deal === "rent" ? "للإيجار" : deal === "sale" ? "للبيع" : "";
    var msg = "مرحباً، أبحث عن عقار" + (what ? " " + what : "");
    container.innerHTML =
      '<div class="empty-state" style="grid-column: 1 / -1">' +
        "<h3>لا توجد عقارات " + (what || "معروضة") + " حالياً</h3>" +
        "<p>نضيف عقارات جديدة باستمرار. أخبرنا بما تبحث عنه وسيتواصل معك وسيط من منطقتك عند توفّر عقار مناسب.</p>" +
        '<div class="cta-actions"><a class="btn btn-primary" href="contact.html">أخبرنا بما تبحث عنه</a>' +
        waButton(waLink(msg), "راسلنا على واتساب") + "</div>" +
      "</div>";
  }

  /* ---------- قوائم المحافظات والمدن ---------- */
  function fillGovSelect(sel, allLabel) {
    sel.innerHTML = '<option value="">' + (allLabel || "كل المحافظات") + "</option>" +
      GOVS.map(function (g) { return '<option value="' + g.id + '">' + g.name + "</option>"; }).join("");
  }
  function fillPlaceSelect(sel, govId, labelEl, allLabel) {
    var g = govById(govId);
    if (labelEl) labelEl.textContent = g ? g.placeLabel : "المدينة / الحي";
    if (!g) {
      sel.innerHTML = '<option value="">اختر المحافظة أولاً</option>';
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    sel.innerHTML = '<option value="">' + (allLabel || (g.id === "damascus" ? "كل أحياء دمشق" : "كل مدن " + g.name)) + "</option>" +
      g.places.map(function (p) { return '<option value="' + esc(p) + '">' + esc(p) + "</option>"; }).join("");
  }
  function fillTypeSelect(sel, allLabel) {
    sel.innerHTML = '<option value="">' + (allLabel || "كل الأنواع") + "</option>" +
      Object.keys(TYPES).map(function (k) { return '<option value="' + k + '">' + TYPES[k] + "</option>"; }).join("");
  }

  /* ---------- النماذج ----------
   * مع الخادم: يُحفظ الطلب ويظهر في لوحة التحكم.
   * بدون خادم (استضافة ثابتة): يُرسل الطلب عبر واتساب برسالة جاهزة.
   */
  function wireForm(form, opts) {
    var hp = document.createElement("input");
    hp.type = "text"; hp.name = "website"; hp.tabIndex = -1; hp.autocomplete = "off";
    hp.className = "hp"; hp.setAttribute("aria-hidden", "true");
    form.appendChild(hp);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = String(v).trim(); });
      var pairs = [];
      (opts.fields || []).forEach(function (f) {
        var el = form.elements[f[0]];
        var v = data[f[0]];
        if (el && el.tagName === "SELECT" && el.selectedIndex > -1 && v) v = el.options[el.selectedIndex].text;
        if (v) pairs.push([f[1], v]);
      });
      var title = typeof opts.title === "function" ? opts.title() : opts.title;
      var msg = [title].concat(pairs.map(function (p) { return p[0] + ": " + p[1]; })).join("\n");
      var extra = pairs.filter(function (p) { return p[0] !== "الاسم" && p[0] !== "الهاتف"; });

      if (window.DATA_SOURCE !== "server") { done(false); return; }
      var btn = form.querySelector('[type="submit"]');
      var label = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "جارٍ الإرسال…"; }
      fetch("api/public/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: opts.kind || "contact", listingId: opts.listingId || null, name: data.name, phone: data.phone, fields: extra, website: data.website })
      }).then(function (r) { return r.ok ? done(true) : done(false); }, function () { done(false); })
        .then(function () { if (btn) { btn.disabled = false; btn.textContent = label; } });

      function done(saved) {
        var box = document.createElement("div");
        box.className = "form-success";
        box.setAttribute("role", "status");
        box.innerHTML = saved
          ? '<div class="form-success-icon">' + icon("check") + "</div>" +
            "<h3>" + esc(opts.successTitle || "شكراً لك، وصلنا طلبك") + "</h3>" +
            "<p>" + esc(opts.successText || "سيتواصل معك أحد وسطائنا خلال يوم عمل واحد.") + "</p>" +
            '<a class="btn btn-ghost" href="' + waLink(msg, opts.whatsapp) + '" target="_blank" rel="noopener">' + icon("whatsapp") + "تواصل معنا عبر واتساب</a>" +
            '<button type="button" class="btn btn-ghost form-reset">إرسال طلب آخر</button>'
          : '<div class="form-success-icon">' + icon("whatsapp") + "</div>" +
            "<h3>خطوة أخيرة: أرسل طلبك عبر واتساب</h3>" +
            "<p>اضغط الزر لفتح واتساب برسالة جاهزة فيها تفاصيل طلبك، ثم اضغط إرسال.</p>" +
            '<a class="btn btn-ghost" href="' + waLink(msg, opts.whatsapp) + '" target="_blank" rel="noopener">' + icon("whatsapp") + "إرسال الطلب عبر واتساب</a>" +
            '<button type="button" class="btn btn-ghost form-reset">تعديل الطلب</button>';
        form.hidden = true;
        form.parentNode.insertBefore(box, form.nextSibling);
        box.querySelector(".form-reset").addEventListener("click", function () {
          if (saved) { form.reset(); if (opts.onReset) opts.onReset(); }
          box.remove(); form.hidden = false;
        });
      }
    });
  }

  /* ---------- الترويسة والتذييل ---------- */
  /* SRE-merket: to flettede bånd (grønt kvadrat, terrakotta rombe) rundt en rombe. Fargene styres i CSS (.brand-mark). */
  var BRAND_MARK =
    '<svg class="brand-mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M77 32L77 68A9 9 0 0 1 68 77L32 77A9 9 0 0 1 23 68L23 32A9 9 0 0 1 32 23L68 23A9 9 0 0 1 77 32Z" fill="none" stroke="currentColor" stroke-width="15"/><path d="M81.8 56.4L56.4 81.8A9 9 0 0 1 43.6 81.8L18.2 56.4A9 9 0 0 1 18.2 43.6L43.6 18.2A9 9 0 0 1 56.4 18.2L81.8 43.6A9 9 0 0 1 81.8 56.4Z" fill="none" stroke="var(--mark-gap)" stroke-width="19"/><path d="M81.8 56.4L56.4 81.8A9 9 0 0 1 43.6 81.8L18.2 56.4A9 9 0 0 1 18.2 43.6L43.6 18.2A9 9 0 0 1 56.4 18.2L81.8 43.6A9 9 0 0 1 81.8 56.4Z" fill="none" stroke="var(--mark-b)" stroke-width="15"/><path d="M67 61.2a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M28.8 77a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M13 38.8a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M51.2 23a10 10 0 1 0 20 0a10 10 0 1 0 -20 0" fill="var(--mark-gap)"/><path d="M69.5 54.6A10 10 0 0 1 84.5 54.6V67.8A10 10 0 0 1 69.5 67.8ZM32.2 69.5H45.4A10 10 0 0 1 45.4 84.5H32.2A10 10 0 0 1 32.2 69.5ZM15.5 32.2A10 10 0 0 1 30.5 32.2V45.4A10 10 0 0 1 15.5 45.4ZM54.6 15.5H67.8A10 10 0 0 1 67.8 30.5H54.6A10 10 0 0 1 54.6 15.5Z" fill="currentColor"/><rect x="43" y="43" width="14" height="14" rx="2.3" fill="var(--mark-b)" transform="rotate(45 50 50)"/></svg>';

  var NAV = [
    { href: "sale.html", label: "البيع والشراء", key: "sale" },
    { href: "rent.html", label: "الإيجار", key: "rent" },
    { href: "agents.html", label: "الوسطاء", key: "agents" },
    { href: "map.html", label: "خريطة سوريا", key: "map" },
    { href: "contact.html", label: "اتصل بنا", key: "contact" }
  ];

  function currentNavKey() {
    var page = document.body.getAttribute("data-page");
    if (page === "properties") {
      return new URLSearchParams(location.search).get("deal") === "rent" ? "rent" : "sale";
    }
    return page;
  }

  function renderHeader() {
    var host = document.getElementById("site-header");
    if (!host) return;
    var active = currentNavKey();
    host.innerHTML =
      '<a class="skip-link" href="#main" id="skip-link">تخطَّ إلى المحتوى</a>' +
      '<div class="topbar" role="region" aria-label="معلومات التواصل"><div class="container topbar-inner">' +
        '<p class="topbar-note">' + esc(C.slogan) + "</p>" +
        '<div class="topbar-links">' +
          '<a href="' + telLink() + '">' + icon("phone") + '<bdi dir="ltr">' + esc(C.phone) + "</bdi></a>" +
          '<a href="' + waLink() + '" target="_blank" rel="noopener">' + icon("whatsapp") + "واتساب</a>" +
          (C.workingHours ? '<span class="topbar-hours">' + icon("clock") + esc(C.workingHours) + "</span>" : "") +
        "</div>" +
      "</div></div>" +
      '<header class="site-header"><div class="container header-inner">' +
        '<a class="brand" href="index.html" aria-label="' + esc(C.companyName) + (C.tagline ? " " + esc(C.tagline) : "") + ' — الصفحة الرئيسية">' + BRAND_MARK +
          '<span class="brand-text"><span class="brand-name">' + esc(C.companyName) + '</span><span class="brand-tag">' + esc(C.tagline) + "</span></span>" +
        "</a>" +
        '<nav class="main-nav" id="main-nav" aria-label="القائمة الرئيسية"><ul>' +
          NAV.map(function (n) {
            return '<li><a href="' + n.href + '"' + (n.key === active ? ' aria-current="page"' : "") + ">" + n.label + "</a></li>";
          }).join("") +
          '<li class="nav-cta-mobile"><a class="btn btn-primary" href="sale.html#valuation">تقييم مجاني لعقارك</a></li>' +
        "</ul></nav>" +
        '<div class="header-actions">' +
          '<a class="btn btn-primary header-cta" href="sale.html#valuation">تقييم مجاني لعقارك</a>' +
          '<button type="button" class="icon-btn menu-toggle" aria-expanded="false" aria-controls="main-nav" aria-label="فتح القائمة">' + icon("menu") + "</button>" +
        "</div>" +
      "</div></header>";

    var mainEl = document.querySelector("main");
    if (mainEl) { if (!mainEl.id) mainEl.id = "main"; host.querySelector("#skip-link").setAttribute("href", "#" + mainEl.id); }
    host.querySelector("#skip-link").addEventListener("click", function (e) {
      e.preventDefault();
      var main = document.querySelector("main");
      if (!main) return;
      main.setAttribute("tabindex", "-1");
      main.focus();
    });
    var toggle = host.querySelector(".menu-toggle");
    var nav = host.querySelector("#main-nav");
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.innerHTML = icon(open ? "close" : "menu");
      document.body.classList.toggle("nav-open", open);
    });
  }

  function renderFooter() {
    var host = document.getElementById("site-footer");
    if (!host) return;
    var year = new Date().getFullYear();
    var govLinks = GOVS.map(function (g) {
      return '<li><a href="properties.html?gov=' + g.id + '">' + g.name + "</a></li>";
    }).join("");
    var govLinks2 = "";
    var social = [];
    if (C.social.facebook) social.push('<a href="' + esc(C.social.facebook) + '" target="_blank" rel="noopener">فيسبوك</a>');
    if (C.social.instagram) social.push('<a href="' + esc(C.social.instagram) + '" target="_blank" rel="noopener">إنستغرام</a>');
    if (C.social.telegram) social.push('<a href="' + esc(C.social.telegram) + '" target="_blank" rel="noopener">تلغرام</a>');

    host.innerHTML =
      '<footer class="site-footer">' +
        '<div class="container footer-grid">' +
          '<div class="footer-about">' +
            '<a class="brand brand-light" href="index.html">' + BRAND_MARK +
              '<span class="brand-text"><span class="brand-name">' + esc(C.companyName) + '</span><span class="brand-tag">' + esc(C.tagline) + "</span></span></a>" +
            "<p>نساعدك على شراء عقار أو استئجاره، وعلى بيع عقارك أو تأجيره، في كل المحافظات السورية. وسطاؤنا محليون يعرفون الأحياء والأسعار وإجراءات نقل الملكية.</p>" +
            (social.length ? '<p class="footer-social">' + social.join(" · ") + "</p>" : "") +
          "</div>" +
          '<div><h2>العقارات</h2><ul>' +
            '<li><a href="sale.html">البيع والشراء</a></li>' +
            '<li><a href="rent.html">الإيجار</a></li>' +
            '<li><a href="properties.html?deal=sale&amp;type=villa">فيلات للبيع</a></li>' +
            '<li><a href="properties.html?deal=sale&amp;type=land,farm">أراضٍ ومزارع</a></li>' +
            '<li><a href="properties.html?deal=rent&amp;type=office,shop">مكاتب ومحلات للإيجار</a></li>' +
          "</ul></div>" +
          '<div><h2>المحافظات</h2><ul class="footer-govs">' + govLinks + govLinks2 + "</ul></div>" +
          '<div><h2>تواصل معنا</h2><ul class="footer-contact">' +
            '<li>' + icon("phone") + '<a href="' + telLink() + '"><bdi dir="ltr">' + esc(C.phone) + "</bdi></a></li>" +
            '<li>' + icon("whatsapp") + '<a href="' + waLink() + '" target="_blank" rel="noopener">واتساب</a></li>' +
            (C.email ? '<li>' + icon("mail") + '<a href="mailto:' + esc(C.email) + '">' + esc(C.email) + "</a></li>" : "") +
            (C.address ? '<li>' + icon("pin") + "<span>" + esc(C.address) + "</span></li>" : "") +
            (C.workingHours ? '<li>' + icon("clock") + "<span>" + esc(C.workingHours) + "</span></li>" : "") +
          "</ul>" +
          '<a class="btn btn-accent" href="sale.html#valuation">اطلب تقييماً مجانياً</a>' +
          "</div>" +
        "</div>" +
        '<div class="container footer-bottom">' +
          "<p>© " + year + " " + esc(C.companyName) + ". جميع الحقوق محفوظة.</p>" +
          (C.showSampleNotice === true ? '<p class="footer-note">العقارات والأسماء المعروضة حالياً أمثلة توضيحية.</p>' : "") +
        "</div>" +
      "</footer>";
  }

  function applyCompanyName() {
    document.title = document.title.replace(/اسم الشركة/g, C.companyName);
    document.querySelectorAll("[data-company]").forEach(function (el) { el.textContent = C.companyName; });
    document.querySelectorAll("[data-phone]").forEach(function (el) { el.textContent = C.phone; });
    document.querySelectorAll("[data-tel]").forEach(function (el) { el.setAttribute("href", telLink()); });
    document.querySelectorAll("[data-whatsapp]").forEach(function (el) { el.setAttribute("href", waLink(el.getAttribute("data-whatsapp") || "")); });
    document.querySelectorAll("[data-wa-logo]").forEach(function (el) { if (!el.querySelector(".wa-logo")) el.insertAdjacentHTML("afterbegin", WA_LOGO); });
  }

  /* priser og provisjon fra innstillingene (panelet), med standardverdier; null = skjult */
  var FEE_DEFAULTS = { saleCommission: 2.5, saleMinimum: 150000, rentSetup: 150, rentMarketing: 3000, rentViewing: 1500, rentPhoto: 3500, rentManagement: 10 };
  var FEE_PCT = { saleCommission: 1, rentSetup: 1, rentManagement: 1 };
  function fees() { return Object.assign({}, FEE_DEFAULTS, (window.SITE_CONFIG && window.SITE_CONFIG.fees) || {}); }
  function fmtFee(key, v) {
    if (v === undefined) v = fees()[key];
    if (v == null) return "";
    var n = String(Math.round(Number(v) * 100) / 100);
    return FEE_PCT[key] ? n + "%" : fmtSyp(Number(n));
  }
  /* fyller inn [data-fee] i sidene; skjuler [data-fee-wrap] når prisen ikke er satt */
  function fillFees(root) {
    (root || document).querySelectorAll("[data-fee]").forEach(function (el) {
      var t = fmtFee(el.getAttribute("data-fee"));
      var wrap = el.closest("[data-fee-wrap]") || el;
      wrap.hidden = !t;
      if (t) el.textContent = t;
    });
  }

  /* Innhold og bilder glir mykt inn når de kommer til syne ved rulling. Det som alt er synlig når siden åpnes,
     vises uten animasjon, og ingenting skjules ved «reduser bevegelse» eller uten IntersectionObserver. */
  var REVEAL = ".section-head, .split > div, .split > img, .valuation-card, .cards .card, .process > li, .steps > li, " +
    ".guide > article, .guide-links > a, .rights-note, .service, .fee-calc, .benefit, .doors > *";
  var revealIO = null;
  function reveal(root) {
    if (!("IntersectionObserver" in window) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    if (!revealIO) {
      revealIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var el = e.target;
          revealIO.unobserve(el);
          el.classList.add("is-in");
          /* rydder bort etterpå, så komponentenes egne overganger virker som før */
          setTimeout(function () { el.classList.remove("rv", "rv-img", "is-in"); el.style.transitionDelay = ""; }, 1600 + (parseInt(el.style.transitionDelay, 10) || 0));
        });
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    }
    var count = new Map();
    (root || document).querySelectorAll(REVEAL).forEach(function (el) {
      if (el.classList.contains("rv") || el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
      var n = count.get(el.parentNode) || 0;
      count.set(el.parentNode, n + 1);
      el.classList.add("rv");
      if (el.matches("img, .valuation-media")) el.classList.add("rv-img");
      if (n) el.style.transitionDelay = Math.min(n, 5) * 80 + "ms";
      revealIO.observe(el);
    });
  }

  function init() {
    C = window.SITE_CONFIG;
    C.social = C.social || {};
    renderHeader();
    renderFooter();
    applyCompanyName();
    fillFees();
    isReady = true;
    readyQueue.forEach(function (fn) { fn(); });
    readyQueue = [];
    reveal();
  }
  (window.DATA_READY || Promise.resolve()).then(init, init);

  window.SITE = {
    icon: icon, esc: esc, fmtNum: fmtNum, govById: govById, govName: govName, placeShort: placeShort,
    locationLabel: locationLabel, fmtSyp: fmtSyp, priceHTML: priceHTML, priceText: priceText, dealLabel: dealLabel,
    roomsLabel: roomsLabel, img: img, thumb: thumb, findListing: findListing, agentById: agentById, initials: initials, avatarHTML: avatarHTML,
    brandMark: function () { return BRAND_MARK; },
    waLink: waLink, telLink: telLink,
    toast: toast, cardHTML: cardHTML, renderCards: renderCards, renderRow: renderRow, emptyListings: emptyListings, waButton: waButton, fillGovSelect: fillGovSelect,
    fillPlaceSelect: fillPlaceSelect, fillTypeSelect: fillTypeSelect, wireForm: wireForm,
    fees: fees, fmtFee: fmtFee, fillFees: fillFees, reveal: reveal
  };
})();
