window.onSiteReady(function () {
  "use strict";
  var S = window.SITE;
  var L = window.LISTINGS;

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
