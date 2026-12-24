/*
 * حاسبة التكلفة: Kostnadskalkulator for den som vil selge (sale.html) eller leie ut (rent.html).
 * Satsene kommer fra innstillingene i panelet (SITE.fees()). En tjeneste uten pris vises ikke.
 * Alt regnes i syriske lira (ل.س), både prosentsatser og faste priser.
 */
window.onSiteReady(function () {
  "use strict";
  var box = document.getElementById("fee-calc");
  if (!box) return;
  var S = window.SITE, F = S.fees(), esc = S.esc;
  var mode = box.getAttribute("data-mode") === "rent" ? "rent" : "sale";

  var SERVICES = [
    { key: "rentSetup", name: "تأسيس عقد الإيجار", unit: "من أجرة شهر واحد", pct: true, on: true },
    { key: "rentMarketing", name: "باقة التسويق العقاري", unit: "", on: true },
    { key: "rentViewing", name: "تنظيم المعاينات", unit: "للمعاينة", on: true, count: 3 },
    { key: "rentPhoto", name: "التصوير العقاري", unit: "", on: false },
    { key: "rentManagement", name: "إدارة العقار", unit: "من الأجرة كل شهر · اختياري", pct: true, on: false, monthly: true }
  ].filter(function (s) { return F[s.key] != null; });

  if (mode === "sale" ? F.saleCommission == null : !SERVICES.length) return;

  /* tall: godtar komma, mellomrom og arabiske sifre */
  function parse(v) {
    v = String(v || "").replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; })
      .replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 0x6F0; })
      .replace(/[٫]/g, ".").replace(/[,٬\s]/g, "");
    var n = parseFloat(v);
    return isFinite(n) && n > 0 ? n : 0;
  }
  /* beløp i lira får vanlig arabisk retning (tallet, så ل.س); prosentsatser vises venstre-til-høyre */
  function money(n) { return "<bdi>" + S.fmtSyp(Math.round(n)) + "</bdi>"; }
  function feeTag(k, pct) { return "<bdi" + (pct ? ' dir="ltr"' : "") + ">" + S.fmtFee(k) + "</bdi>"; }
  var calcIcon = S.icon("tag");
  var unit = '<span class="fc-unit" aria-hidden="true">ل.س</span>';

  if (mode === "sale") {
    box.innerHTML =
      '<div class="fee-calc-head">' + calcIcon + "<h3>احسب تكلفة بيع عقارك</h3></div>" +
      '<div class="fee-calc-grid">' +
        '<div class="fee-calc-inputs"><div class="field"><label for="fc-amount">سعر البيع المتوقع بالليرة السورية</label>' +
          '<div class="fc-amount"><input id="fc-amount" type="text" inputmode="decimal" dir="ltr" autocomplete="off" placeholder="مثال: 12,000,000">' + unit + "</div></div></div>" +
        '<div class="fee-calc-result" id="fc-result" aria-live="polite"></div>' +
      "</div>" +
      '<p class="fee-calc-note">' + (F.saleMinimum != null ? 'العمولة <bdi dir="ltr">' + S.fmtFee("saleCommission") + '</bdi> من ثمن البيع، بحدّ أدنى ' + feeTag("saleMinimum") + ". " : "") +
        "يدفع البائع العمولة بعد إتمام البيع فقط، ولا يدفع المشتري أي عمولة. لا يشمل الحساب رسوم نقل الملكية والضرائب في الدوائر الرسمية.</p>";
  } else {
    box.innerHTML =
      '<div class="fee-calc-head">' + calcIcon + "<h3>احسب تكلفة تأجير عقارك</h3></div>" +
      '<div class="fee-calc-grid">' +
        '<div class="fee-calc-inputs">' +
          '<div class="field"><label for="fc-amount">الأجرة الشهرية المتوقعة بالليرة السورية</label>' +
            '<div class="fc-amount"><input id="fc-amount" type="text" inputmode="decimal" dir="ltr" autocomplete="off" placeholder="مثال: 50,000">' + unit + "</div></div>" +
          '<fieldset class="fc-services"><legend>الخدمات التي تريدها</legend>' +
            SERVICES.map(function (s) {
              return '<div class="fc-svc"><label><input type="checkbox" data-svc="' + s.key + '"' + (s.on ? " checked" : "") + ">" +
                '<span class="fc-svc-name"><span>' + esc(s.name) + "</span><small>" + feeTag(s.key, s.pct) + (s.unit ? " " + esc(s.unit) : "") + "</small></span></label>" +
                (s.count ? '<span class="fc-count"><label for="fc-views">عدد المعاينات</label><input id="fc-views" type="number" min="1" max="30" step="1" value="' + s.count + '" dir="ltr"></span>' : "") +
                "</div>";
            }).join("") +
          "</fieldset>" +
        "</div>" +
        '<div class="fee-calc-result" id="fc-result" aria-live="polite"></div>' +
      "</div>" +
      '<p class="fee-calc-note">يدفع صاحب العقار تكلفة الخدمات التي يختارها، ولا يدفع المستأجر أي عمولة. الحساب تقديري، ونكتب الاتفاق النهائي في عقد الوساطة.</p>';
  }

  var amountEl = document.getElementById("fc-amount"), out = document.getElementById("fc-result");

  function row(dt, dd, cls) { return '<div' + (cls ? ' class="' + cls + '"' : "") + "><dt>" + dt + "</dt><dd>" + dd + "</dd></div>"; }

  function calcSale(a) {
    var fee = a * F.saleCommission / 100, min = F.saleMinimum, label = '<bdi dir="ltr">' + S.fmtFee("saleCommission") + "</bdi> من ثمن البيع";
    var rows = row("سعر البيع", money(a));
    if (min != null && fee < min) {
      /* minstebeløpet gjelder når prosenten gir mindre */
      fee = Math.min(min, a);
      rows += row("عمولة المكتب (الحد الأدنى " + feeTag("saleMinimum") + ")", money(fee));
    } else rows += row("عمولة المكتب (" + label + ")", money(fee));
    rows += row("يتبقّى لك من البيع", money(a - fee), "fc-total");
    return "<dl>" + rows + "</dl>";
  }
  function calcRent(a) {
    var total = 0, monthly = 0, rows = "";
    SERVICES.forEach(function (s) {
      var cb = box.querySelector('[data-svc="' + s.key + '"]');
      if (!cb || !cb.checked) return;
      var v = F[s.key];
      if (s.monthly) { monthly = a * v / 100; return; }
      if (s.pct) { var x = a * v / 100; total += x; rows += row(esc(s.name), money(x)); return; }
      var n = s.count ? Math.max(1, Math.min(30, Math.round(Number(document.getElementById("fc-views").value) || 1))) : 1;
      total += v * n;
      rows += row(esc(s.name) + (s.count ? " (<bdi>" + n + " × " + S.fmtFee(s.key) + "</bdi>)" : ""), money(v * n));
    });
    if (!rows && !monthly) return '<p class="fc-empty">اختر خدمة واحدة على الأقل.</p>';
    return "<dl>" + rows +
      (rows ? row("المجموع، مرة واحدة", money(total), "fc-total") : "") +
      (monthly ? row('إدارة العقار (<bdi dir="ltr">' + S.fmtFee("rentManagement") + "</bdi> من الأجرة)", money(monthly) + " شهرياً", "fc-monthly" + (rows ? "" : " fc-total")) : "") +
      "</dl>";
  }
  function update() {
    var a = parse(amountEl.value);
    if (!a) {
      out.innerHTML = '<p class="fc-empty">' + (mode === "sale" ? "اكتب سعر البيع المتوقع لترى العمولة وما يتبقّى لك." : "اكتب الأجرة الشهرية المتوقعة واختر الخدمات لترى التكلفة.") + "</p>";
      return;
    }
    out.innerHTML = mode === "sale" ? calcSale(a) : calcRent(a);
  }
  box.addEventListener("input", update);
  box.addEventListener("change", update);
  update();
});
