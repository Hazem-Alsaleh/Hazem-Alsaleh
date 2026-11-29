"use strict";
/*
 * Besøksstatistikk for boligannonsene: visninger, forskjellige besøkende og klikk på
 * «ring» / WhatsApp, per bolig og per dag (syrisk tid, UTC+3).
 *
 * Personvern:
 *  - ingen informasjonskapsler og ingen IP-adresser lagres
 *  - «forskjellige besøkende» telles med en kort hash av IP + nettleser, laget med et
 *    tilfeldig salt som byttes hver dag. Gårsdagens salt kastes, så hashene kan ikke
 *    kobles på tvers av dager eller føres tilbake til en person.
 *  - innloggede administratorer og kjente roboter telles ikke
 */
const crypto = require("crypto");

const KEEP_DAYS = 400;
const MAX_VIEWS_PER_PERSON = 20;   // per bolig per dag
const MAX_CONTACTS_PER_PERSON = 10;
// tellingen skjer fra nettleseren (JavaScript), så forhåndsvisninger i WhatsApp o.l. telles uansett ikke
const BOT_RE = /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|curl|wget|python|java\//i;

function syriaDay(t) { return new Date((t == null ? Date.now() : t) + 3 * 3600e3).toISOString().slice(0, 10); }
function addDays(day, n) { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

function createStats(store, options) {
  options = options || {};
  const now = options.now || (() => Date.now());
  let data = store.read("stats", null) || { days: {}, seen: null };
  if (!data.days) data.days = {};
  let timer = null;

  function save() {
    if (timer) return;
    timer = setTimeout(flush, options.flushMs == null ? 3000 : options.flushMs);
    if (timer.unref) timer.unref();
  }
  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    store.write("stats", data);
  }

  /* dagens salt og hasher; byttes når dagen skifter */
  function today() {
    const day = syriaDay(now());
    if (!data.seen || data.seen.day !== day) {
      data.seen = { day, salt: crypto.randomBytes(16).toString("hex"), keys: {} };
      const oldest = addDays(day, -KEEP_DAYS);
      Object.keys(data.days).forEach((d) => { if (d < oldest) delete data.days[d]; });
    }
    return day;
  }
  function person(req) {
    const ua = String(req.get("User-Agent") || "");
    return crypto.createHash("sha256").update(data.seen.salt + "|" + req.ip + "|" + ua).digest("hex").slice(0, 20);
  }
  function bucket(day, key) {
    const d = data.days[day] || (data.days[day] = {});
    return d[key] || (d[key] = { v: 0, u: 0, c: 0 });
  }

  function isBot(req) {
    const ua = String(req.get("User-Agent") || "");
    return !ua || BOT_RE.test(ua);
  }

  /* type: "view" eller "contact" */
  function record(req, listingId, type) {
    if (isBot(req)) return false;
    const day = today();
    const h = person(req);
    const keys = data.seen.keys;
    const id = String(listingId);
    if (type === "view") {
      const k = id + ":" + h;
      const n = keys[k] || 0;
      if (n >= MAX_VIEWS_PER_PERSON) return false;
      keys[k] = n + 1;
      const b = bucket(day, id);
      b.v++;
      if (!n) b.u++;
      const all = bucket(day, "_all");
      all.v++;
      if (!keys["_all:" + h]) { keys["_all:" + h] = 1; all.u++; }
    } else if (type === "contact") {
      const k = "c:" + id + ":" + h;
      const n = keys[k] || 0;
      if (n >= MAX_CONTACTS_PER_PERSON) return false;
      keys[k] = n + 1;
      bucket(day, id).c++;
      bucket(day, "_all").c++;
    } else return false;
    save();
    return true;
  }

  /* oppsummering for de siste «days» dagene (til og med i dag) */
  function report(days) {
    days = Math.max(1, Math.min(365, Number(days) || 30));
    const end = syriaDay(now());
    const dates = [];
    for (let i = days - 1; i >= 0; i--) dates.push(addDays(end, -i));
    const daily = dates.map((d) => {
      const b = (data.days[d] || {})._all || { v: 0, u: 0, c: 0 };
      return { date: d, views: b.v, visitors: b.u, contacts: b.c };
    });
    const per = {};
    dates.forEach((d, i) => {
      const day = data.days[d] || {};
      Object.keys(day).forEach((k) => {
        if (k === "_all") return;
        const p = per[k] || (per[k] = { id: Number(k), views: 0, visitors: 0, contacts: 0, daily: dates.map((dd) => ({ date: dd, views: 0, visitors: 0, contacts: 0 })) });
        const b = day[k];
        p.views += b.v; p.visitors += b.u; p.contacts += b.c;
        p.daily[i] = { date: d, views: b.v, visitors: b.u, contacts: b.c };
      });
    });
    const totals = daily.reduce((t, d) => ({ views: t.views + d.views, visitors: t.visitors + d.visitors, contacts: t.contacts + d.contacts }), { views: 0, visitors: 0, contacts: 0 });
    return { from: dates[0], to: end, days, daily, totals, listings: Object.values(per).sort((a, b) => b.views - a.views) };
  }

  return { record, report, flush, syriaDay };
}

module.exports = { createStats, syriaDay };
