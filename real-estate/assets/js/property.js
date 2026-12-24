/*
 * صفحة العقار: الصورة ← الأزرار ← العنوان ← الوسيط ← السعر ← المعلومات الأساسية ← المزايا ← الوصف
 * ← مواعيد المعاينة ← الموقع وعن المنطقة ← التواصل مع الوسيط ← عقارات مشابهة.
 */
window.onSiteReady(function () {
  "use strict";
  var S = window.SITE;
  var C = window.SITE_CONFIG;
  var TYPES = window.PROPERTY_TYPES;
  var root = document.getElementById("prop-root");
  var i = S.icon, e = S.esc;

  var MONTHS = ["كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران", "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];
  var DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  function parts(iso) { var p = String(iso).split("-"); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function fmtDate(iso) { var p = parts(iso); return p.d + " " + MONTHS[p.m - 1] + " " + p.y; }
  function weekday(iso) { var p = parts(iso); return DAYS[new Date(p.y, p.m - 1, p.d).getDay()]; }
  function localToday() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }

  function getId() {
    var q = new URLSearchParams(location.search).get("id");
    if (q) return q;
    var m = location.hash.match(/(\d+)/);
    return m ? m[1] : null;
  }

  var l = S.findListing(getId());
  if (!l) {
    root.innerHTML =
      '<div class="container section"><div class="empty-state">' +
        "<h1>لم نجد هذا العقار</h1>" +
        "<p>ربما بِيع أو أُجِّر، أو أن الرابط غير صحيح.</p>" +
        '<a class="btn btn-primary" href="properties.html">تصفّح كل العقارات</a>' +
      "</div></div>";
    return;
  }

  document.title = l.title + " | " + C.companyName;
  var g = S.govById(l.gov);
  var agent = S.agentById(l.agent);
  var contact = agent ? { name: agent.name, role: agent.role || "وسيط عقاري", phone: agent.phone || C.phone, whatsapp: agent.whatsapp, photo: agent.photo, govs: agent.govs }
    : { name: C.companyName, role: C.tagline || "", phone: C.phone, whatsapp: null, photo: "" };
  var rent = l.deal === "rent";
  var locText = S.locationLabel(l);
  var images = l.images || [];
  var today = localToday();
  var viewings = (l.viewings || []).filter(function (v) { return v.date >= today; });
  var waText = "مرحباً، أنا مهتم بالعقار رقم #" + l.id + " (" + l.title + " — " + locText + ")";
  function money(n) { return '<bdi class="amount">' + S.fmtSyp(n) + "</bdi>"; }
  function monthsLabel(n) { return n === 1 ? "شهر واحد" : n === 2 ? "شهران" : n <= 10 ? n + " أشهر" : n + " شهراً"; }
  function row(dt, dd) { return dd == null || dd === "" ? "" : "<div><dt>" + dt + "</dt><dd>" + dd + "</dd></div>"; }

  /* 1. الصورة الرئيسية */
  var backHref = "properties.html?deal=" + l.deal + (g ? "&gov=" + g.id : "");
  var hero =
    '<section class="pv-hero">' +
      (images[0] ? '<button type="button" class="pv-hero-img" data-gallery="0" aria-label="عرض صور العقار"><img src="' + e(S.img(images[0])) + '" alt="' + e(l.title) + '" width="1600" height="1000" fetchpriority="high"></button>' : "") +
      '<div class="pv-float">' +
        '<a class="pv-round" id="pv-back" href="' + backHref + '" aria-label="العودة إلى العقارات">' + i("back") + "</a>" +
        '<button type="button" class="pv-round" id="share-btn" aria-label="مشاركة العقار">' + i("share") + "</button>" +
      "</div>" +
    "</section>";

  /* 2. الأزرار */
  var chips = '<div class="pv-chips">' +
    (images.length ? '<button type="button" class="pv-chip" data-gallery="0">' + i("image") + "الصور (" + images.length + ")</button>" : "") +
    (l.floorplan ? '<button type="button" class="pv-chip" data-plan>' + i("plan") + "المخطط</button>" : "") +
    '<a class="pv-chip" href="#pv-location">' + i("map") + "الخريطة</a>" +
  "</div>";

  /* 3. العنوان */
  var head =
    '<h1 class="pv-title">' + e(locText) + "</h1>" +
    '<p class="pv-headline">' + e(l.title) + "</p>" +
    '<p class="pv-sub">' + e(TYPES[l.type] || "") + " " + S.dealLabel(l.deal) + ' · رقم العقار <bdi>#' + e(l.id) + "</bdi></p>";

  /* 4. شريط الوسيط */
  var agentBar =
    '<a class="pv-agentbar" href="#pv-contact">' + S.avatarHTML(contact) +
      '<span class="pv-agentbar-text"><strong>' + e(contact.name) + '</strong><bdi dir="ltr">' + e(contact.phone || "") + "</bdi></span>" +
      '<span class="pv-agentbar-brand">' + S.brandMark() + '<span class="brand-name">' + e(C.companyName) + "</span></span>" +
      '<span class="pv-agentbar-chev" aria-hidden="true">' + i("arrow") + "</span>" +
    "</a>";

  /* 5. السعر */
  var priceRows;
  if (rent) {
    var adv = l.advanceMonths ? monthsLabel(l.advanceMonths) + (l.rentPeriod !== "year" ? " (" + money(l.advanceMonths * l.price) + ")" : "") : "حسب الاتفاق";
    priceRows = row("الدفعة المقدمة", adv) + row("التأمين", l.deposit ? money(l.deposit) : "حسب الاتفاق") +
      row("عمولة المستأجر", "لا شيء") + row("مفروش", l.furnished ? "نعم" : "لا");
  } else {
    priceRows = row("سعر المتر المربع", l.size ? money(Math.round(l.price / l.size)) : "") + row("قابل للتفاوض", l.negotiable ? "نعم" : "لا") +
      row("عمولة المشتري", "لا شيء") + row("الإجمالي على المشتري", money(l.price) + '<small class="pv-dd-note">دون رسوم التسجيل</small>');
  }
  var priceBlock =
    '<section class="pv-block pv-price" aria-labelledby="pv-price-label">' +
      '<p class="pv-label" id="pv-price-label">' + (rent ? (l.rentPeriod === "year" ? "الإيجار السنوي" : "الإيجار الشهري") : "السعر المطلوب") + "</p>" +
      '<p class="pv-big">' + money(l.price) + (l.negotiable && rent ? '<span class="pv-tag">قابل للتفاوض</span>' : "") + "</p>" +
      '<dl class="pv-grid">' + priceRows + "</dl>" +
      '<p class="pv-fine">' + (rent
        ? "لا يدفع المستأجر أي عمولة، فتكاليف الوساطة على المؤجّر. " + '<a href="rent.html#rights">حقوقك وواجباتك عند الإيجار</a>'
        : "لا يدفع المشتري أي عمولة، فعمولة المكتب على البائع. " + '<a href="sale.html#rights">حقوقك وواجباتك عند الشراء</a>') + "</p>" +
    "</section>";

  /* 6. المعلومات الأساسية */
  var info = [
    ["نوع العقار", e(TYPES[l.type] || "")],
    ["نوع الملكية", e(l.ownership || "")],
    ["غرف النوم", l.rooms || ""],
    ["المساحة", l.size ? '<bdi>' + S.fmtNum(l.size) + "</bdi> م²" : ""],
    ["الحمامات", l.baths || ""],
    ["مساحة الأرض", l.land ? '<bdi>' + S.fmtNum(l.land) + "</bdi> م²" : ""],
    ["الطابق", typeof l.floor === "number" ? (l.floor === 0 ? "أرضي" : l.floor) + (l.totalFloors ? " من " + l.totalFloors : "") : ""],
    ["سنة البناء", l.year || ""],
    ["الإكساء", e(l.finish || "")],
    ["الاتجاه", e(l.direction || "")],
    ["مفروش", rent || l.furnished ? (l.furnished ? "نعم" : "لا") : ""],
    ["المحافظة", g ? e(g.name) : ""],
    [g && g.id === "damascus" ? "الحي" : "المدينة / البلدة", e(S.placeShort(l.place))],
    ["رقم العقار", '<bdi>#' + e(l.id) + "</bdi>"],
    ["تاريخ النشر", l.date ? fmtDate(l.date) : ""]
  ].filter(function (x) { return x[1] !== "" && x[1] != null; });
  var infoHTML = info.map(function (x, k) { return '<div' + (k >= 8 ? " hidden" : "") + "><dt>" + x[0] + "</dt><dd>" + x[1] + "</dd></div>"; }).join("");
  var keyInfo =
    '<section class="pv-block" aria-labelledby="pv-info-h"><h2 id="pv-info-h">معلومات أساسية</h2>' +
      '<dl class="pv-grid" id="pv-info">' + infoHTML + "</dl>" +
      (info.length > 8 ? '<button type="button" class="pv-more" data-more="pv-info" aria-expanded="false" aria-controls="pv-info">عرض المزيد ' + i("arrow") + "</button>" : "") +
    "</section>";

  /* 7. المزايا */
  var feats = (l.features || []).length
    ? '<section class="pv-block" aria-labelledby="pv-feat-h"><h2 id="pv-feat-h">المزايا</h2><ul class="pv-tags">' +
        l.features.map(function (f) { return "<li>" + e(f) + "</li>"; }).join("") + "</ul></section>"
    : "";

  /* 8. عن العقار */
  var desc = String(l.description || "");
  var about = desc
    ? '<section class="pv-block" aria-labelledby="pv-about-h"><h2 id="pv-about-h">عن العقار</h2>' +
        '<div class="pv-desc' + (desc.length > 420 ? " is-clamped" : "") + '" id="pv-desc">' +
          desc.split(/\n+/).map(function (p) { return "<p>" + e(p) + "</p>"; }).join("") + "</div>" +
        (desc.length > 420 ? '<button type="button" class="pv-more" data-more="pv-desc" aria-expanded="false" aria-controls="pv-desc">عرض المزيد ' + i("arrow") + "</button>" : "") +
      "</section>"
    : "";

  /* 9. مواعيد المعاينة */
  var slotOptions = viewings.map(function (v, k) {
    return '<option value="' + k + '">' + weekday(v.date) + " " + fmtDate(v.date) + "، " + v.from + "–" + v.to + "</option>";
  }).join("");
  var viewingHTML =
    '<section class="pv-block" id="pv-viewing" aria-labelledby="pv-view-h"><h2 id="pv-view-h">مواعيد المعاينة</h2>' +
      (viewings.length ? '<ul class="pv-views">' + viewings.map(function (v, k) {
        var p = parts(v.date);
        return '<li class="pv-view">' +
          '<span class="pv-date" aria-hidden="true"><span>' + MONTHS[p.m - 1] + "</span><b>" + p.d + "</b></span>" +
          '<span class="pv-when"><span>' + weekday(v.date) + '<span class="sr-only"> ' + fmtDate(v.date) + '</span></span><strong><bdi dir="ltr">' + e(v.from) + " – " + e(v.to) + "</bdi></strong></span>" +
          '<button type="button" class="pv-cal" data-ics="' + k + '">' + i("calendar") + "أضف إلى التقويم</button>" +
        "</li>";
      }).join("") + "</ul>" : "") +
      '<p class="pv-note">' + e(viewings.length
        ? (l.viewingNote || "أهلاً بك في المعاينة! احجز موعدك مسبقاً، ولا تتردد في التواصل مع الوسيط إن كانت لديك أسئلة قبل المعاينة.")
        : "لا توجد مواعيد معاينة محددة حالياً. اطلب موعداً يناسبك، وسيتصل بك الوسيط لتأكيده.") + "</p>" +
      '<button type="button" class="btn btn-primary btn-block pv-book" id="pv-book" aria-expanded="false" aria-controls="viewing-box">' + i("calendar") + (viewings.length ? "احجز موعد معاينة" : "اطلب موعد معاينة") + "</button>" +
      '<div class="pv-form" id="viewing-box" hidden>' +
        '<form id="viewing-form" class="form-grid" novalidate>' +
          '<div class="field span-2"><label for="v-name">الاسم</label><input id="v-name" name="name" autocomplete="name" required></div>' +
          '<div class="field span-2"><label for="v-phone">رقم الهاتف</label><input id="v-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="09xx xxx xxx" required></div>' +
          (viewings.length ? '<div class="field span-2"><label for="v-slot">الموعد</label><select id="v-slot" name="slot">' + slotOptions + '<option value="other">موعد آخر يناسبني</option></select></div>' : "") +
          '<div class="field" id="v-date-box"' + (viewings.length ? " hidden" : "") + '><label for="v-date">التاريخ المناسب</label><input id="v-date" name="date" type="date" min="' + today + '"></div>' +
          '<div class="field" id="v-time-box"' + (viewings.length ? " hidden" : "") + '><label for="v-time">الوقت</label><select id="v-time" name="time"><option value="">أي وقت</option><option>صباحاً</option><option>بعد الظهر</option><option>مساءً</option></select></div>' +
          '<div class="field span-2"><label for="v-msg">ملاحظات (اختياري)</label><textarea id="v-msg" name="msg" rows="3"></textarea></div>' +
          '<div class="span-2"><button class="btn btn-accent btn-block" type="submit">أرسل طلب المعاينة</button>' +
            '<p class="form-note mt-1">نستخدم بياناتك فقط لترتيب المعاينة معك.</p></div>' +
        "</form>" +
      "</div>" +
    "</section>";

  /* المعالم القريبة (من OpenStreetMap، تُجلب عند حفظ العقار في لوحة التحكم) */
  function nearbyHTML() {
    var list = Array.isArray(l.nearby) ? l.nearby.filter(function (x) { return x && typeof x.d === "number"; }) : [];
    if (!list.length) return "";
    var CATS = [
      ["school", "school", "التعليم"], ["health", "health", "الصحة"], ["pharmacy", "pharmacy", "الصيدليات"], ["shop", "shop", "التسوّق"],
      ["worship", "worship", "دور العبادة"], ["park", "park", "الحدائق والملاعب"], ["university", "university", "الجامعات والمعاهد"], ["transport", "bus", "المواصلات"]
    ];
    var KIND = {
      kindergarten: "روضة أطفال", school: "مدرسة", university: "جامعة", college: "معهد", hospital: "مستشفى", clinic: "مركز صحي", doctors: "عيادة",
      pharmacy: "صيدلية", mosque: "جامع", church: "كنيسة", worship: "دار عبادة", supermarket: "سوبرماركت", convenience: "بقالية", bakery: "فرن",
      marketplace: "سوق", mall: "مركز تسوق", park: "حديقة", playground: "ملعب أطفال", bus_station: "كراج"
    };
    function dist(m) { return m < 1000 ? "<bdi>" + m + "</bdi> م" : "<bdi>" + (Math.round(m / 100) / 10) + "</bdi> كم"; }
    var exact = typeof l.lat === "number" && !!l.exactLocation;
    var cards = CATS.map(function (c) {
      var items = list.filter(function (x) { return x.c === c[0]; }).slice(0, 3);
      if (!items.length) return "";
      return '<div class="pv-card"><h3>' + i(c[1]) + c[2] + "</h3><dl>" + items.map(function (x) {
        var kind = KIND[x.k] || "";
        var name = x.n ? e(x.n) + (kind && x.n.indexOf(kind) === -1 ? "<small>" + kind + "</small>" : "") : kind;
        return row(name, dist(x.d));
      }).join("") + "</dl></div>";
    }).join("");
    return '<h3 class="pv-sub-h">قريب من العقار</h3><div class="pv-area pv-nearby">' + cards + "</div>" +
      '<p class="pv-fine">' + (exact ? "المسافات في خط مستقيم من العقار." : "المسافات تقريبية في خط مستقيم من وسط المنطقة الظاهرة على الخريطة.") +
      ' المصدر: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>، وقد لا تكون البيانات كاملة.</p>';
  }

  /* 10. الموقع وعن المنطقة */
  var location_ =
    '<section class="pv-block" id="pv-location" aria-labelledby="pv-loc-h"><h2 id="pv-loc-h">الموقع</h2>' +
      '<a class="pv-place" id="pv-place" href="map.html' + (g ? "#" + g.id : "") + '">' + i("pin") + "<span>" + e(locText) + "</span></a>" +
      '<div class="pv-map" id="pv-map" role="region" aria-label="خريطة موقع العقار في ' + e(locText) + '"><p class="pv-map-wait">جارٍ تحميل الخريطة…</p></div>' +
      '<p class="pv-fine" id="pv-loc-note">الموقع على الخريطة تقريبي. نرسل لك العنوان الدقيق بعد تأكيد موعد المعاينة.</p>' +
      '<div class="pv-open" id="pv-open" hidden></div>' +
      '<div class="pv-row-head"><h2>عن المنطقة</h2><a class="pv-link" id="pv-explore" href="map.html' + (g ? "#" + g.id : "") + '">استكشف ' + i("arrow") + "</a></div>" +
      '<div class="pv-area" id="pv-area"></div>' +
      nearbyHTML() +
    "</section>";

  /* 11. التواصل */
  var contactBlock =
    '<section class="pv-block" id="pv-contact" aria-labelledby="pv-contact-h"><h2 id="pv-contact-h">لديك سؤال عن العقار؟</h2>' +
      '<div class="pv-contact">' +
        '<div class="pv-contact-top">' + S.avatarHTML(contact, "avatar-lg") + '<span class="pv-contact-brand">' + S.brandMark() + '<span class="brand-name">' + e(C.companyName) + "</span></span></div>" +
        '<strong class="pv-contact-name">' + e(contact.name) + "</strong>" +
        '<span class="pv-contact-role">' + e(contact.role) + "</span>" +
        (agent ? '<span class="pv-contact-role">' + e(C.companyName) + "</span>" : "") +
        '<div class="pv-contact-actions">' +
          '<a class="pv-pill" href="' + S.telLink(contact.phone) + '">' + i("phone") + "اتصال</a>" +
          '<a class="pv-pill" href="' + S.waLink(waText + (agent ? "\nالوسيط: " + agent.name : ""), contact.whatsapp) + '" target="_blank" rel="noopener">' + i("whatsapp") + "أرسل رسالة</a>" +
          '<a class="pv-pill" href="agents.html' + (g ? "?gov=" + g.id : "") + '">' + i("user") + "الملف</a>" +
        "</div>" +
      "</div>" +
    "</section>";

  root.innerHTML =
    hero +
    '<div class="pv-sheet"><div class="pv-wrap">' +
      chips + head + agentBar + priceBlock + keyInfo + feats + about + viewingHTML + location_ + contactBlock +
    "</div></div>" +
    '<section class="section section-alt"><div class="container">' +
      '<div class="section-head"><h2>عقارات مشابهة</h2><div class="head-links"><a class="text-link" href="properties.html?deal=' + l.deal + '">عرض المزيد</a></div></div>' +
      '<div class="cards cards-3" id="similar"></div>' +
    "</div></section>";

  var $ = function (id) { return document.getElementById(id); };

  /* tilbake: til forrige side hvis den var på dette nettstedet */
  $("pv-back").addEventListener("click", function (ev) {
    try {
      if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) { ev.preventDefault(); history.back(); }
    } catch (err) { /* vanlig lenke */ }
  });

  /* «عرض المزيد» */
  root.querySelectorAll("[data-more]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = $(b.getAttribute("data-more"));
      var open = b.getAttribute("aria-expanded") !== "true";
      if (t.id === "pv-info") t.querySelectorAll("div").forEach(function (d, k) { if (k >= 8) d.hidden = !open; });
      else t.classList.toggle("is-clamped", !open);
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.innerHTML = (open ? "عرض أقل " : "عرض المزيد ") + i("arrow");
    });
  });

  /* شريط الإجراءات السفلي على الجوال */
  var bar = document.createElement("div");
  bar.className = "action-bar";
  bar.innerHTML =
    '<div class="price-mini">' + S.priceHTML(l) + "</div>" +
    S.waButton(S.waLink(waText, contact.whatsapp), "واتساب") +
    '<button type="button" class="btn btn-primary" data-book>احجز معاينة</button>';
  document.body.appendChild(bar);
  document.body.classList.add("has-action-bar");

  /* عقارات مشابهة */
  var others = window.LISTINGS.filter(function (x) { return x.id !== l.id && x.deal === l.deal; });
  others.sort(function (a, b) {
    var sa = (a.gov === l.gov ? 2 : 0) + (a.type === l.type ? 1 : 0);
    var sb = (b.gov === l.gov ? 2 : 0) + (b.type === l.type ? 1 : 0);
    return sb - sa || String(b.date).localeCompare(String(a.date));
  });
  if (others.length) S.renderRow($("similar"), others.slice(0, 10), { nav: $("similar").previousElementSibling.querySelector(".head-links") });
  else $("similar").closest("section").hidden = true;

  /* besøksstatistikk (bare med serveren): én visning når siden åpnes, og klikk på «ring» eller WhatsApp */
  function track(type) {
    if (window.DATA_SOURCE !== "server" || !window.fetch) return;
    try {
      fetch("api/public/track", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ listingId: l.id, type: type }) }).catch(function () {});
    } catch (err) { /* ignorer */ }
  }
  track("view");
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/^tel:/.test(h) || /^https:\/\/wa\.me\//.test(h)) track("contact");
  });

  /* حجز المعاينة */
  function openBooking(slot) {
    var box = $("viewing-box"), btn = $("pv-book");
    box.hidden = false; btn.setAttribute("aria-expanded", "true");
    if (slot != null && $("v-slot")) { $("v-slot").value = String(slot); syncSlot(); }
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(function () { $("v-name").focus({ preventScroll: true }); }, 350);
  }
  function syncSlot() {
    var other = !$("v-slot") || $("v-slot").value === "other";
    $("v-date-box").hidden = !other; $("v-time-box").hidden = !other;
  }
  if ($("v-slot")) $("v-slot").addEventListener("change", syncSlot);
  $("pv-book").addEventListener("click", function () {
    var box = $("viewing-box");
    if (box.hidden) openBooking(); else { box.hidden = true; this.setAttribute("aria-expanded", "false"); }
  });
  bar.querySelector("[data-book]").addEventListener("click", function () { openBooking(); });
  S.wireForm($("viewing-form"), {
    kind: "viewing",
    listingId: l.id,
    whatsapp: contact.whatsapp,
    title: "طلب معاينة للعقار رقم #" + l.id + " — " + l.title + " (" + locText + ")",
    fields: [["name", "الاسم"], ["phone", "الهاتف"], ["slot", "الموعد"], ["date", "التاريخ المناسب"], ["time", "الوقت"], ["msg", "ملاحظات"]],
    successTitle: "تم استلام طلب المعاينة",
    successText: "سيتصل بك " + contact.name + " لتأكيد الموعد.",
    onReset: syncSlot
  });

  /* إضافة موعد إلى التقويم (.ics) — سوريا على توقيت UTC+3 */
  function icsTime(date, time) {
    var p = parts(date), t = time.split(":");
    var d = new Date(Date.UTC(p.y, p.m - 1, p.d, +t[0] - 3, +t[1]));
    return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  }
  function icsText(s) { return String(s).replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\n/g, "\\n"); }
  root.querySelectorAll("[data-ics]").forEach(function (b) {
    b.addEventListener("click", function () {
      var v = viewings[+b.getAttribute("data-ics")];
      var ics = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//aqar//viewing//AR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
        "UID:listing-" + l.id + "-" + v.date + "-" + v.from.replace(":", "") + "@" + location.hostname,
        "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
        "DTSTART:" + icsTime(v.date, v.from), "DTEND:" + icsTime(v.date, v.to),
        "SUMMARY:" + icsText("معاينة: " + l.title), "LOCATION:" + icsText(locText),
        "DESCRIPTION:" + icsText(contact.name + " " + (contact.phone || "") + "\n" + location.href.split("#")[0]),
        "END:VEVENT", "END:VCALENDAR"
      ].join("\r\n");
      var url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
      var a = document.createElement("a");
      a.href = url; a.download = "معاينة-" + l.id + "-" + v.date + ".ics";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    });
  });

  /* المشاركة */
  $("share-btn").addEventListener("click", function () {
    var url = location.href;
    if (navigator.share) {
      navigator.share({ title: l.title, url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { S.toast("تم نسخ رابط العقار"); }, function () { S.toast("انسخ الرابط من شريط العنوان"); });
    } else {
      S.toast("انسخ الرابط من شريط العنوان");
    }
  });

  /* نافذة الصور (الصور أو المخطط) */
  var lb = $("lightbox"), lbImg = $("lb-img"), lbCount = $("lb-count");
  var list = images, label = "الصورة", cur = 0, lastFocus = null;
  function show(n) {
    cur = (n + list.length) % list.length;
    lbImg.src = S.img(list[cur]);
    lbImg.alt = l.title + " — " + label + " " + (cur + 1);
    lbCount.textContent = list.length > 1 ? label + " " + (cur + 1) + " من " + list.length : label;
    $("lb-prev").hidden = $("lb-next").hidden = list.length < 2;
  }
  function openLB(arr, lab, n) {
    if (!arr.length) return;
    list = arr; label = lab; lastFocus = document.activeElement;
    show(n || 0); lb.hidden = false; document.body.style.overflow = "hidden";
    $("lb-close").focus();
  }
  function closeLB() {
    lb.hidden = true; document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  root.querySelectorAll("[data-gallery]").forEach(function (b) {
    b.addEventListener("click", function () { openLB(images, "الصورة", Number(b.getAttribute("data-gallery"))); });
  });
  root.querySelectorAll("[data-plan]").forEach(function (b) {
    b.addEventListener("click", function () { openLB([l.floorplan], "المخطط", 0); });
  });
  $("lb-close").addEventListener("click", closeLB);
  $("lb-prev").addEventListener("click", function () { show(cur - 1); });
  $("lb-next").addEventListener("click", function () { show(cur + 1); });
  lb.addEventListener("click", function (ev) { if (ev.target === lb || ev.target.classList.contains("lightbox-stage")) closeLB(); });
  document.addEventListener("keydown", function (ev) {
    if (lb.hidden) return;
    if (ev.key === "Escape") closeLB();
    if (ev.key === "ArrowLeft") show(cur + 1);
    if (ev.key === "ArrowRight") show(cur - 1);
  });

  /* ---------- الخريطة وعن المنطقة (تُحمَّل عند الوصول إليها) ---------- */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (window.L) return resolve();
      var s = document.createElement("script"); s.src = src; s.onload = resolve; s.onerror = reject; document.head.appendChild(s);
    });
  }
  function loadCSS(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var k = document.createElement("link"); k.rel = "stylesheet"; k.href = href;
    document.head.insertBefore(k, document.querySelector('link[href="assets/css/style.css"]'));
  }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function inRing(lat, lon, ring) {
    var c = false;
    for (var a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      var p = ring[a], q = ring[b];
      if ((p[0] > lat) !== (q[0] > lat) && lon < (q[1] - p[1]) * (lat - p[0]) / (q[0] - p[0]) + p[1]) c = !c;
    }
    return c;
  }
  function inGeom(lat, lon, geom) {
    return geom.some(function (poly) {
      return inRing(lat, lon, poly[0]) && !poly.slice(1).some(function (h) { return inRing(lat, lon, h); });
    });
  }
  function km(a, b) {
    var dy = (a[0] - b[0]) * 111.2, dx = (a[1] - b[1]) * 111.2 * Math.cos(a[0] * Math.PI / 180);
    return Math.sqrt(dx * dx + dy * dy);
  }
  function distLabel(d) { return d < 1 ? '<bdi>' + Math.round(d * 1000 / 50) * 50 + "</bdi> م" : '<bdi>' + (Math.round(d * 10) / 10) + "</bdi> كم"; }
  /* شروق الشمس وغروبها (معادلة الشروق القياسية)، بتوقيت سوريا UTC+3 */
  function sunTimes(lat, lon, y, m, d) {
    var rad = Math.PI / 180;
    var J = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
    var n = Math.round(J - 2451545.0 + 0.0008);
    var Js = n - lon / 360;
    var M = (357.5291 + 0.98560028 * Js) % 360;
    var Cc = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var lam = (M + Cc + 180 + 102.9372) % 360;
    var Jt = 2451545.0 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lam * rad);
    var dec = Math.asin(Math.sin(lam * rad) * Math.sin(23.4397 * rad));
    var cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    var H = Math.acos(Math.max(-1, Math.min(1, cosH))) / rad;
    function clock(Jd) {
      var t = new Date((Jd - 2440587.5) * 86400000 + 3 * 3600000);
      return ("0" + t.getUTCHours()).slice(-2) + ":" + ("0" + t.getUTCMinutes()).slice(-2);
    }
    var mins = Math.round(H / 360 * 2 * 1440);
    return { rise: clock(Jt - H / 360), set: clock(Jt + H / 360), len: Math.floor(mins / 60) + " ساعة و" + (mins % 60) + " دقيقة" };
  }

  function initMap() {
    var mapEl = $("pv-map");
    loadCSS("assets/vendor/leaflet/leaflet.css");
    Promise.all([loadScript("assets/vendor/leaflet/leaflet.js"), json("assets/map/syria.json"), json("assets/map/gov/" + l.gov + ".json")]).then(function (res) {
      var data = res[1], gd = res[2];
      var govGeo = null;
      data.govs.forEach(function (x) { if (x.id === l.gov) govGeo = x; });
      if (!govGeo) throw new Error("gov");
      var precise = typeof l.lat === "number" && typeof l.lng === "number";
      var showExact = precise && !!l.exactLocation;
      var exact = precise ? [l.lat, l.lng] : (data.sitePlaces[l.gov] || {})[l.place];
      var at = exact || govGeo.center;

      /* الناحية والمكان لرابط «استكشف» */
      var sub = null, subIdx = -1, placeIdx = -1;
      gd.subs.forEach(function (s, k) { if (!sub && inGeom(at[0], at[1], s.geom)) { sub = s; subIdx = k; } });
      if (sub && exact) sub.places.forEach(function (p, k) { if (placeIdx === -1 && p[1] === at[0] && p[2] === at[1]) placeIdx = k; });
      var hash = "#" + l.gov + (sub ? "/" + sub.id + (placeIdx > -1 ? "/" + placeIdx : "") : "");
      $("pv-place").setAttribute("href", "map.html" + hash);
      $("pv-explore").setAttribute("href", "map.html" + hash);

      mapEl.innerHTML = "";
      var map = L.map(mapEl, { scrollWheelZoom: false, zoomSnap: 0.5, attributionControl: true, minZoom: 6, maxZoom: precise ? 19 : 16 });
      map.attributionControl.setPrefix('<a href="map.html' + hash + '">خريطة سوريا</a>');
      map.attributionControl.addAttribution("OCHA · Leaflet");

      /* knapper for å åpne stedet i kartappen på mobilen */
      var q = encodeURIComponent(l.title + " — " + locText);
      var ll = at[0].toFixed(5) + "," + at[1].toFixed(5);
      $("pv-open").innerHTML =
        '<a class="pv-chip" href="https://maps.apple.com/?ll=' + ll + "&q=" + q + '" target="_blank" rel="noopener">' + i("map") + "افتح في خرائط Apple</a>" +
        '<a class="pv-chip" href="https://www.google.com/maps/search/?api=1&query=' + ll + '" target="_blank" rel="noopener">' + i("map") + "افتح في خرائط Google</a>";
      $("pv-open").hidden = false;
      $("pv-loc-note").textContent = showExact ? "الموقع كما حدّده الوسيط على الخريطة."
        : precise ? "يظهر الموقع ضمن دائرة تقريبية. نرسل لك العنوان الدقيق بعد تأكيد موعد المعاينة."
        : "الموقع على الخريطة تقريبي. نرسل لك العنوان الدقيق بعد تأكيد موعد المعاينة.";

      /* eget grunnkart under gatekartet: vises alltid, og alene hvis gatekartet ikke kan hentes */
      ["base", "baseLabels"].forEach(function (n, k) { var pane = map.createPane(n); pane.style.zIndex = 150 + k * 10; pane.style.pointerEvents = "none"; });
      data.context.forEach(function (c) { L.polygon(c.geom, { pane: "base", color: "#d6d8cb", weight: 1, fillColor: "#efefe7", fillOpacity: 1, interactive: false }).addTo(map); });
      data.govs.forEach(function (x) {
        L.polygon(x.geom, { pane: "base", color: "#ffffff", weight: 1.5, fillColor: x.id === l.gov ? "#fafaf4" : "#e8e8de", fillOpacity: 1, interactive: false }).addTo(map);
      });
      gd.subs.forEach(function (s) { L.polygon(s.geom, { pane: "base", color: "#34564a", weight: 1, opacity: 0.45, dashArray: "3 4", fill: false, interactive: false }).addTo(map); });
      L.polygon(govGeo.geom, { pane: "base", color: "#34564a", weight: 2, fill: false, interactive: false }).addTo(map);
      var dots = L.canvas({ pane: "baseLabels" });
      gd.subs.forEach(function (s) {
        s.places.forEach(function (p) {
          var village = p[3] === 2;
          if (village && !(precise && km(at, [p[1], p[2]]) < 4)) return;
          L.circleMarker([p[1], p[2]], { renderer: dots, radius: p[3] === 0 ? 4 : village ? 2.4 : 3, color: "#ffffff", weight: 1, fillColor: village ? "#7d9488" : "#24382f", fillOpacity: 1, interactive: false }).addTo(map);
          L.marker([p[1], p[2]], { pane: "baseLabels", interactive: false, keyboard: false, icon: L.divIcon({ className: "pv-map-label", html: "<span>" + e(p[0]) + "</span>", iconSize: [0, 0] }) }).addTo(map);
        });
      });
      if (precise) {
        /* gatekart rundt boligen (dekker grunnkartet når det lastes) */
        var tiles = L.tileLayer(window.MAPKIT.TILE_URL, { maxZoom: 19, attribution: window.MAPKIT.TILE_ATTRIBUTION });
        var tLoaded = 0, tFailed = 0;
        tiles.on("tileload", function () { tLoaded++; });
        tiles.on("tileerror", function () {
          tFailed++;
          if (!tLoaded && tFailed >= 3 && map.hasLayer(tiles)) { map.removeLayer(tiles); if (map.getZoom() > 13) map.setView(at, 13); }
        });
        tiles.addTo(map);
        if (showExact) L.marker(at, { keyboard: false, title: locText, icon: L.divIcon({ className: "pv-map-pin", html: "<span>" + i("home") + "</span>", iconSize: [0, 0] }) }).addTo(map);
        else L.circle(at, { radius: 380, color: "#b07052", weight: 2, fillColor: "#b07052", fillOpacity: 0.16, interactive: false }).addTo(map);
        map.setView(at, showExact ? 15 : 14.5);
      } else {
        L.marker(at, { keyboard: false, title: locText, icon: L.divIcon({ className: "pv-map-pin", html: "<span>" + i("home") + "</span>", iconSize: [0, 0] }) }).addTo(map);
        if (exact) map.setView(at, l.gov === "damascus" ? 13 : 12);
        else map.fitBounds(L.polygon(govGeo.geom).getBounds(), { padding: [10, 10] });
      }

      /* عن المنطقة */
      var y = new Date().getFullYear();
      var sum = sunTimes(at[0], at[1], y, 6, 21), win = sunTimes(at[0], at[1], y, 12, 21);
      var near = [];
      gd.subs.forEach(function (s) {
        s.places.forEach(function (p) {
          if (p[3] === 2) return;
          var d = km(at, [p[1], p[2]]);
          if (d > 0.35) near.push([p[0], d]);
        });
      });
      near.sort(function (a, b) { return a[1] - b[1]; });
      var areaHTML =
        '<div class="pv-card"><h3>' + i("sun") + "الشمس (صيفاً)</h3><dl>" +
          row("الشروق", '<bdi dir="ltr">' + sum.rise + "</bdi>") + row("الغروب", '<bdi dir="ltr">' + sum.set + "</bdi>") + row("ساعات النهار", sum.len) + "</dl>" +
          '<p class="pv-card-note">شتاءً: الشروق <bdi dir="ltr">' + win.rise + '</bdi> والغروب <bdi dir="ltr">' + win.set + "</bdi></p></div>" +
        (near.length ? '<div class="pv-card"><h3>' + i("pin") + "أقرب المدن والأحياء</h3><dl>" +
          near.slice(0, 4).map(function (n) { return row(e(n[0]), distLabel(n[1])); }).join("") + "</dl>" +
          '<p class="pv-card-note">المسافة في خط مستقيم.</p></div>' : "");
      $("pv-area").innerHTML = areaHTML;
    }).catch(function () {
      mapEl.innerHTML = '<p class="pv-map-wait">تعذّر تحميل الخريطة. <a href="map.html' + (g ? "#" + g.id : "") + '">افتح خريطة سوريا</a></p>';
      $("pv-area").innerHTML = "";
    });
  }
  var mapStarted = false;
  function startMap() { if (!mapStarted) { mapStarted = true; initMap(); } }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (x) { return x.isIntersecting; })) { io.disconnect(); startMap(); }
    }, { rootMargin: "400px 0px" });
    io.observe($("pv-location"));
  } else startMap();
  if (location.hash === "#pv-location") startMap();
});
