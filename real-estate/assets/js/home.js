window.onSiteReady(function () {
  "use strict";
  var S = window.SITE;
  var L = window.LISTINGS;

  /* صور الواجهة: lysbildeshow med langsom zoom. Stopper når bildet ikke vises, når fanen er skjult,
     og helt når brukeren har bedt om mindre bevegelse. Knappen i hjørnet setter det på pause. */
  (function heroSlides() {
    var box = document.querySelector(".hero-media");
    var slides = box ? [].slice.call(box.querySelectorAll(".hero-slide")) : [];
    var btn = document.getElementById("hero-pause");
    if (slides.length < 2 || !btn) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cur = 0, timer = null, paused = false, inView = true;
    var PLAY = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
    var PAUSE = btn.innerHTML;
    function load(img) { if (!img.getAttribute("src") && img.getAttribute("data-src")) img.src = img.getAttribute("data-src"); }
    function zoom(img) { img.classList.remove("is-zoom"); void img.offsetWidth; img.classList.add("is-zoom"); }
    function show(n) {
      var next = slides[n], prev = slides[cur];
      load(next);
      var go = function () {
        next.classList.add("is-on"); zoom(next);
        prev.classList.remove("is-on");
        setTimeout(function () { if (!prev.classList.contains("is-on")) prev.classList.remove("is-zoom"); }, 1600);
        cur = n;
        load(slides[(n + 1) % slides.length]);
      };
      if (next.complete && next.naturalWidth) go(); else next.addEventListener("load", go, { once: true });
    }
    function stop() { clearInterval(timer); timer = null; }
    function play() {
      stop();
      box.classList.toggle("is-paused", paused || !inView || document.hidden);
      if (!paused && inView && !document.hidden) timer = setInterval(function () { show((cur + 1) % slides.length); }, 6500);
    }
    btn.hidden = false;
    btn.addEventListener("click", function () {
      paused = !paused;
      btn.setAttribute("aria-pressed", paused ? "true" : "false");
      btn.setAttribute("aria-label", paused ? "تشغيل تبديل الصور" : "إيقاف تبديل الصور");
      btn.innerHTML = paused ? PLAY : PAUSE;
      play();
    });
    document.addEventListener("visibilitychange", play);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { inView = e[0].isIntersecting; play(); }).observe(box);
    }
    zoom(slides[0]);
    if (document.readyState === "complete") load(slides[1]); else window.addEventListener("load", function () { load(slides[1]); });
    play();
  })();

  /* البحث في الواجهة */
  var form = document.getElementById("hero-search");
  var gov = document.getElementById("hs-gov");
  var place = document.getElementById("hs-place");
  var placeLabel = document.getElementById("hs-place-label");
  var type = document.getElementById("hs-type");
  var deal = document.getElementById("hs-deal");

  S.fillGovSelect(gov);
  S.fillPlaceSelect(place, "", placeLabel);
  S.fillTypeSelect(type);
  gov.addEventListener("change", function () { S.fillPlaceSelect(place, gov.value, placeLabel); });

  form.querySelectorAll("[data-deal]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      form.querySelectorAll("[data-deal]").forEach(function (t) { t.setAttribute("aria-selected", t === tab ? "true" : "false"); });
      deal.value = tab.getAttribute("data-deal");
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var p = new URLSearchParams();
    p.set("deal", deal.value);
    if (gov.value) p.set("gov", gov.value);
    if (place.value) p.set("place", place.value);
    if (type.value) p.set("type", type.value);
    location.href = "properties.html?" + p.toString();
  });

  /* عقارات جديدة: تبويب للبيع / للإيجار */
  function newest(a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.date.localeCompare(a.date); }
  var grid = document.getElementById("featured");
  var allLink = document.getElementById("featured-all");
  function showFeatured(deal) {
    var list = L.filter(function (l) { return l.deal === deal; }).sort(newest).slice(0, 12);
    if (list.length) S.renderRow(grid, list, { nav: document.querySelector("#featured-all").parentNode });
    else { grid.classList.remove("cards-row"); if (grid._rowNav) grid._rowNav.hidden = true; S.emptyListings(grid, deal); }
    allLink.setAttribute("href", "properties.html?deal=" + deal);
    allLink.textContent = deal === "rent" ? "كل العقارات للإيجار" : "كل العقارات للبيع";
    allLink.hidden = !list.length;
    document.querySelectorAll("[data-featured]").forEach(function (t) {
      t.setAttribute("aria-selected", t.getAttribute("data-featured") === deal ? "true" : "false");
    });
  }
  document.querySelectorAll("[data-featured]").forEach(function (t) {
    t.addEventListener("click", function () { showFeatured(t.getAttribute("data-featured")); });
  });
  showFeatured("sale");

  /* المحافظات مع عدد العقارات */
  function countWord(n) { return n === 1 ? "عقار واحد" : n === 2 ? "عقاران" : n <= 10 ? n + " عقارات" : n + " عقاراً"; }
  document.getElementById("gov-grid").innerHTML = window.GOVERNORATES.map(function (g) {
    var sale = L.filter(function (l) { return l.gov === g.id && l.deal === "sale"; }).length;
    var rent = L.filter(function (l) { return l.gov === g.id && l.deal === "rent"; }).length;
    var links = [];
    if (sale) links.push('<a href="properties.html?deal=sale&gov=' + g.id + '">للبيع: ' + countWord(sale) + "</a>");
    if (rent) links.push('<a href="properties.html?deal=rent&gov=' + g.id + '">للإيجار: ' + countWord(rent) + "</a>");
    return '<div class="gov-card"><strong>' + g.name + "</strong><span>" + (links.length ? links.join("<br>") : "قريباً") + "</span></div>";
  }).join("");

  /* نموذج التقييم السريع */
  S.fillGovSelect(document.getElementById("qv-gov"), "اختر المحافظة");
  S.fillTypeSelect(document.getElementById("qv-type"), "اختر النوع");
  S.wireForm(document.getElementById("quick-valuation"), {
    kind: "valuation",
    title: "طلب تقييم مجاني لعقار",
    fields: [["gov", "المحافظة"], ["type", "نوع العقار"], ["name", "الاسم"], ["phone", "الهاتف"]],
    successTitle: "شكراً لك، وصلنا طلب التقييم"
  });
});
