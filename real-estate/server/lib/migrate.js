"use strict";
/*
 * Flytting til bare syriske lira (ل.س). Nettsiden og panelet viser aldri dollar.
 * Gjør om det en eldre versjon lagret i dollar, første gang serveren starter med denne versjonen:
 *  - boliger med currency "USD": prisen og depositumet ganges med kursen; feltet currency fjernes
 *  - markedsindeksen: registreringer i dollar ganges med kursen; registreringer tastet i gamle lira
 *    (kurs over 1000) deles på 100; feltene currency, rate og priceUsd fjernes
 *  - de faste prisene i innstillingene ganges med kursen og rundes til nærmeste 500 ل.س;
 *    defaultCurrency og usdRate fjernes
 * Kursen er den som var lagt inn i panelet («سعر صرف الدولار»), ellers FALLBACK_RATE.
 * Syria fjernet to nuller 1.1.2026 (100 gamle lira = 1 ny), så en kurs over 1000 er i gamle lira og deles på 100.
 * Trygt å kjøre flere ganger: det som alt er i lira, røres ikke.
 */
const { FEE_FLAT } = require("./validate");

const FALLBACK_RATE = 140; // nye lira for 1 dollar, desember 2026 (avrundet)

const newLira = (rate) => (rate > 1000 ? rate / 100 : rate);

function migrateToLira(store) {
  const done = [];
  const s = store.exists("settings") ? store.read("settings", {}) : {};
  const rate = Number(s.usdRate) > 0 ? newLira(Number(s.usdRate)) : FALLBACK_RATE;

  const listings = store.exists("listings") ? store.list("listings") : [];
  if (listings.some((l) => "currency" in l)) {
    let n = 0;
    store.write("listings", listings.map((l) => {
      if (!("currency" in l)) return l;
      const { currency, ...row } = l;
      if (currency === "USD") {
        n++;
        row.price = Math.round(l.price * rate);
        if (l.deposit) row.deposit = Math.round(l.deposit * rate);
      }
      return row;
    }));
    if (n) done.push(n + " boliger");
  }

  const market = store.exists("market") ? store.list("market") : [];
  if (market.some((r) => "currency" in r || "rate" in r || "priceUsd" in r)) {
    let n = 0;
    store.write("market", market.map((r) => {
      if (!("currency" in r || "rate" in r || "priceUsd" in r)) return r;
      const { currency, rate: used, priceUsd, ...row } = r;
      if (currency === "SYP" && used > 1000) row.price = Math.round(r.price) / 100;
      else if (currency !== "SYP") row.price = Math.round(r.price * rate);
      if (row.price !== r.price) n++;
      return row;
    }));
    if (n) done.push(n + " prisregistreringer");
  }

  if ("defaultCurrency" in s || "usdRate" in s) {
    const { defaultCurrency, usdRate, ...row } = s;
    if (s.fees && typeof s.fees === "object") {
      row.fees = Object.assign({}, s.fees);
      FEE_FLAT.forEach((k) => {
        if (typeof row.fees[k] === "number" && row.fees[k] > 0) row.fees[k] = Math.max(500, Math.round(row.fees[k] * rate / 500) * 500);
      });
      done.push("de faste prisene");
    }
    store.write("settings", row);
  }
  return { rate, done };
}

module.exports = { migrateToLira, FALLBACK_RATE };
