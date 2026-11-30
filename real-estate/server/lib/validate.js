"use strict";
/* Kontroll av data som sendes fra administrasjonspanelet og skjemaene på nettsiden. */
const { reference } = require("./seed");

const STATUSES = ["published", "draft", "sold", "rented"];
const IMAGE_RE = /^(uploads\/[a-f0-9]{24}\.(jpg|png|webp)|[a-z0-9-]{1,40})$/;
const UPLOAD_RE = /^uploads\/[a-f0-9]{24}\.(jpg|png|webp)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
function validDate(s) {
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function str(v, max) {
  if (v == null) return "";
  return String(v).replace(/\u0000/g, "").trim().slice(0, max);
}
function num(v) {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}
function bool(v) { return v === true || v === "true" || v === 1 || v === "1" || v === "on"; }

const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

/*
 * Nabolaget: steder fra OpenStreetMap nær boligen (skoler, helse, butikker …), hentet én gang i panelet
 * og lagret med boligen. c = kategori, k = type, n = navn (kan være tomt), lat/lng = stedets posisjon.
 */
const NEARBY_KINDS = {
  school: ["kindergarten", "school"],
  university: ["university", "college"],
  health: ["hospital", "clinic", "doctors"],
  pharmacy: ["pharmacy"],
  worship: ["mosque", "church", "worship"],
  shop: ["supermarket", "convenience", "bakery", "marketplace", "mall"],
  park: ["park", "playground"],
  transport: ["bus_station"]
};
const NEARBY_MAX = 40, NEARBY_KM = 3;
function kmBetween(a, b) {
  const dy = (a[0] - b[0]) * 111.2, dx = (a[1] - b[1]) * 111.2 * Math.cos(a[0] * Math.PI / 180);
  return Math.sqrt(dx * dx + dy * dy);
}
function cleanNearby(input, lat, lng) {
  if (!Array.isArray(input) || typeof lat !== "number" || typeof lng !== "number") return [];
  const out = [], seen = new Set();
  input.slice(0, 200).forEach((x) => {
    if (!x || typeof x !== "object" || out.length >= NEARBY_MAX) return;
    const c = String(x.c || ""), k = String(x.k || "");
    if (!Object.prototype.hasOwnProperty.call(NEARBY_KINDS, c) || !NEARBY_KINDS[c].includes(k)) return;
    const pl = Number(x.lat), pg = Number(x.lng);
    if (!Number.isFinite(pl) || !Number.isFinite(pg) || kmBetween([lat, lng], [pl, pg]) > NEARBY_KM) return;
    const n = str(x.n, 80).replace(/[\u0000-\u001f\u007f<>]/g, "").trim();
    const p = [Math.round(pl * 1e5) / 1e5, Math.round(pg * 1e5) / 1e5];
    const key = c + "|" + n + "|" + p.join(",");
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ c, k, n, lat: p[0], lng: p[1] });
  });
  return out;
}
/*
 * Det besøkende ser: avstand fra punktet som vises på kartet (det avrundede området når det nøyaktige
 * stedet er skjult, så avstandene ikke avslører adressen), de tre nærmeste i hver kategori, uten koordinater.
 */
function publicNearby(list, lat, lng, exact) {
  if (!Array.isArray(list) || typeof lat !== "number" || typeof lng !== "number") return [];
  const step = exact ? 10 : 50, per = {};
  return list
    .filter((x) => x && typeof x.lat === "number" && typeof x.lng === "number")
    .map((x) => ({ c: x.c, k: x.k, n: x.n || "", d: Math.max(step, Math.round(kmBetween([lat, lng], [x.lat, x.lng]) * 1000 / step) * step) }))
    .sort((a, b) => a.d - b.d)
    .filter((x) => (per[x.c] = (per[x.c] || 0) + 1) <= 3);
}

/*
 * القيد العقاري (utskrift fra grunnboken / الطابو): bare for panelet, aldri på nettsiden.
 * Uten eierens navn og eierandel. Utskriften gjelder i fem dager fra den er tatt ut.
 */
const REGISTRY_USES = ["residential", "commercial", "agricultural"];
const REGISTRY_MARKS = ["mortgage", "seizure", "lawsuit", "usufruct", "easement"];
function cleanRegistry(input, e) {
  const r = input && typeof input === "object" ? input : {};
  const out = {
    number: str(r.number, 40), plot: str(r.plot, 40), zone: str(r.zone, 80), legalType: str(r.legalType, 40),
    use: REGISTRY_USES.includes(r.use) ? r.use : "",
    date: "",
    marks: r.marks === "none" || r.marks === "some" ? r.marks : "",
    markTypes: [], markNote: ""
  };
  const date = str(r.date, 10);
  const tomorrow = new Date(Date.now() + 27 * 3600e3).toISOString().slice(0, 10);
  if (date) {
    if (!validDate(date) || date > tomorrow) e.registry = "تحقق من تاريخ استخراج القيد";
    else out.date = date;
  }
  if (out.marks === "some") {
    const types = Array.isArray(r.markTypes) ? r.markTypes : [];
    out.markTypes = REGISTRY_MARKS.filter((m) => types.includes(m));
    out.markNote = str(r.markNote, 300);
  }
  const filled = Object.keys(out).some((k) => (Array.isArray(out[k]) ? out[k].length : out[k]));
  return filled ? out : null;
}

function govById(id) { return reference.governorates.find((g) => g.id === id) || null; }

function validateListing(input, ctx) {
  const e = {};
  const out = {};
  input = input || {};

  out.deal = input.deal === "rent" ? "rent" : input.deal === "sale" ? "sale" : "";
  if (!out.deal) e.deal = "اختر نوع العرض";

  out.type = str(input.type, 30);
  if (!reference.propertyTypes[out.type]) e.type = "اختر نوع العقار";

  out.title = str(input.title, 120);
  if (out.title.length < 3) e.title = "اكتب عنواناً من 3 أحرف على الأقل";

  out.status = STATUSES.includes(input.status) ? input.status : "draft";
  out.featured = bool(input.featured);

  out.gov = str(input.gov, 30);
  const g = govById(out.gov);
  if (!g) e.gov = "اختر المحافظة";
  out.place = str(input.place, 80);
  if (g && !g.places.includes(out.place)) e.place = g.id === "damascus" ? "اختر الحي" : "اختر المدينة أو البلدة";
  out.district = str(input.district, 60);

  // posisjon på kartet (valgfri): innenfor Syria; vises nøyaktig bare når exactLocation er på
  const lat = num(input.lat), lng = num(input.lng);
  if (lat !== null || lng !== null) {
    if (lat === null || lng === null || isNaN(lat) || isNaN(lng) || lat < 32.2 || lat > 37.4 || lng < 35.5 || lng > 42.5) e.lat = "اختر موقعاً داخل سوريا على الخريطة";
    else { out.lat = Math.round(lat * 1e6) / 1e6; out.lng = Math.round(lng * 1e6) / 1e6; }
  }
  out.exactLocation = bool(input.exactLocation);
  out.nearby = cleanNearby(input.nearby, out.lat, out.lng);
  const nearbyAt = str(input.nearbyAt, 10);
  out.nearbyAt = typeof out.lat === "number" && validDate(nearbyAt) ? nearbyAt : "";

  out.price = num(input.price);
  if (!(out.price > 0) || out.price > 1e13) e.price = "أدخل سعراً صحيحاً";
  out.currency = input.currency === "SYP" ? "SYP" : "USD";
  if (out.deal === "rent") out.rentPeriod = input.rentPeriod === "year" ? "year" : "month";
  out.negotiable = bool(input.negotiable);
  if (out.deal === "rent") {
    const dep = num(input.deposit);
    if (dep !== null && (isNaN(dep) || dep < 0 || dep > 1e13)) e.deposit = "مبلغ التأمين غير صحيح";
    else if (dep) out.deposit = dep;
    const adv = num(input.advanceMonths);
    if (adv !== null && (isNaN(adv) || adv < 0 || adv > 24 || !Number.isInteger(adv))) e.advanceMonths = "عدد الأشهر غير صحيح";
    else if (adv) out.advanceMonths = adv;
  }

  out.size = num(input.size);
  if (!(out.size > 0) || out.size > 1e7) e.size = "أدخل المساحة بالمتر المربع";
  const land = num(input.land);
  if (land !== null && (isNaN(land) || land < 0 || land > 1e8)) e.land = "مساحة الأرض غير صحيحة";
  else if (land) out.land = land;

  [["rooms", 0, 50], ["baths", 0, 50]].forEach(([k, min, max]) => {
    const n = num(input[k]);
    if (n === null) { out[k] = 0; return; }
    if (isNaN(n) || n < min || n > max || !Number.isInteger(n)) e[k] = "رقم غير صحيح";
    else out[k] = n;
  });
  [["floor", -5, 200], ["totalFloors", 0, 200], ["year", 1000, new Date().getFullYear() + 5]].forEach(([k, min, max]) => {
    const n = num(input[k]);
    if (n === null) return;
    if (isNaN(n) || n < min || n > max || !Number.isInteger(n)) e[k] = "رقم غير صحيح";
    else out[k] = n;
  });

  out.finish = reference.finishLevels.includes(input.finish) ? input.finish : "";
  out.direction = reference.directions.includes(input.direction) ? input.direction : "";
  out.ownership = reference.ownershipTypes.includes(input.ownership) ? input.ownership : "";
  out.furnished = bool(input.furnished);

  const feats = Array.isArray(input.features) ? input.features : [];
  out.features = [...new Set(feats.map((f) => str(f, 60)).filter(Boolean))].slice(0, 40);

  out.description = str(input.description, 5000);

  // مواعيد المعاينة: حتى 6 مواعيد، لكل منها تاريخ ووقت بداية ونهاية
  const views = Array.isArray(input.viewings) ? input.viewings.slice(0, 6) : [];
  out.viewings = [];
  views.forEach((v) => {
    v = v || {};
    const date = str(v.date, 10), from = str(v.from, 5), to = str(v.to, 5);
    if (!date && !from && !to) return;
    if (!validDate(date) || !TIME_RE.test(from) || !TIME_RE.test(to) || to <= from) { e.viewings = "تحقق من تاريخ المعاينة ووقتها (وقت النهاية بعد وقت البداية)"; return; }
    out.viewings.push({ date, from, to });
  });
  out.viewings.sort((a, b) => (a.date + a.from).localeCompare(b.date + b.from));
  out.viewingNote = str(input.viewingNote, 300);

  out.registry = cleanRegistry(input.registry, e);

  const plan = str(input.floorplan, 80);
  out.floorplan = IMAGE_RE.test(plan) ? plan : "";

  const imgs = Array.isArray(input.images) ? input.images : [];
  out.images = [...new Set(imgs.map((x) => String(x)).filter((x) => IMAGE_RE.test(x)))].slice(0, 30);
  if (out.status === "published" && !out.images.length) e.images = "أضف صورة واحدة على الأقل قبل النشر";

  const agentId = num(input.agent);
  if (agentId && ctx && ctx.agentExists(agentId)) out.agent = agentId;
  else out.agent = null;

  return { value: out, errors: e, ok: Object.keys(e).length === 0 };
}

function validateAgent(input) {
  const e = {};
  input = input || {};
  const out = {
    name: str(input.name, 80),
    role: str(input.role, 80),
    languages: str(input.languages, 120),
    phone: str(input.phone, 30),
    whatsapp: str(input.whatsapp, 20).replace(/\D/g, ""),
    email: str(input.email, 120),
    govs: (Array.isArray(input.govs) ? input.govs : []).filter((id) => govById(id)),
    photo: UPLOAD_RE.test(str(input.photo, 80)) ? str(input.photo, 80) : ""
  };
  if (out.name.length < 2) e.name = "اكتب اسم الوسيط";
  if (out.email && !EMAIL_RE.test(out.email)) e.email = "البريد الإلكتروني غير صحيح";
  if (out.phone && !/^[+\d\s()-]{6,30}$/.test(out.phone)) e.phone = "رقم الهاتف غير صحيح";
  const rawWa = str(input.whatsapp, 30);
  if ((rawWa && !/^[+\d\s()-]+$/.test(rawWa)) || (out.whatsapp && (out.whatsapp.length < 8 || out.whatsapp.length > 15))) e.whatsapp = "اكتب رقم واتساب بالصيغة الدولية، مثل 9639xxxxxxxx";
  return { value: out, errors: e, ok: Object.keys(e).length === 0 };
}

function url(v) {
  const s = str(v, 300);
  if (!s) return "";
  return /^https:\/\/[^\s<>"']+$/.test(s) ? s : null;
}

/*
 * مؤشر السوق: prisregistreringer for prisindeksen i panelet. kind = "actual" (gjennomført salg/utleie)
 * eller "asking" (prisantydning). Prisen lagres som tastet inn, og i dollar (priceUsd) med kursen som ble brukt.
 */
const MARKET_KINDS = ["actual", "asking"];
function validateMarket(input) {
  const e = {};
  input = input || {};
  const out = {};
  out.kind = MARKET_KINDS.includes(input.kind) ? input.kind : "";
  if (!out.kind) e.kind = "اختر تصنيف السجل";
  out.deal = input.deal === "rent" ? "rent" : "sale";
  out.gov = str(input.gov, 30);
  const g = govById(out.gov);
  if (!g) e.gov = "اختر المحافظة";
  out.place = str(input.place, 80);
  if (out.place && g && !g.places.includes(out.place)) e.place = "اختر من القائمة";
  out.district = str(input.district, 60);
  out.type = str(input.type, 30);
  if (!reference.propertyTypes[out.type]) e.type = "اختر نوع العقار";
  out.finish = reference.finishLevels.includes(input.finish) ? input.finish : "";
  out.ownership = reference.ownershipTypes.includes(input.ownership) ? input.ownership : "";
  const size = num(input.size);
  if (size === null || isNaN(size) || size <= 0 || size > 1e7) e.size = "اكتب المساحة بالمتر المربع";
  else out.size = Math.round(size * 10) / 10;
  out.currency = input.currency === "SYP" ? "SYP" : "USD";
  const price = num(input.price);
  if (price === null || isNaN(price) || price <= 0 || price > 1e13) e.price = "اكتب السعر";
  else out.price = Math.round(price * 100) / 100;
  if (out.currency === "SYP") {
    const rate = num(input.rate);
    if (rate === null || isNaN(rate) || rate <= 0 || rate > 1e7) e.price = "أدخل سعر صرف الدولار في الإعدادات أولاً";
    else out.rate = rate;
  }
  if (out.price && (out.currency === "USD" || out.rate)) out.priceUsd = Math.round((out.currency === "SYP" ? out.price / out.rate : out.price) * 100) / 100;
  const date = str(input.date, 10);
  const tomorrow = new Date(Date.now() + 27 * 3600e3).toISOString().slice(0, 10);
  if (!validDate(date) || date > tomorrow || date < "1990-01-01") e.date = "اختر تاريخاً صحيحاً";
  else out.date = date;
  out.solar = bool(input.solar);
  out.water = bool(input.water);
  out.source = str(input.source, 80);
  out.notes = str(input.notes, 300);
  return { value: out, errors: e, ok: Object.keys(e).length === 0 };
}

/* priser og provisjon (vises i salg- og leiesidene og i kostnadskalkulatoren); null = skjult */
const FEE_DEFAULTS = { saleCommission: 2.5, saleMinimum: 1000, rentSetup: 150, rentMarketing: 20, rentViewing: 10, rentPhoto: 25, rentManagement: 10 };
const FEE_MAX = { saleCommission: 100, saleMinimum: 1e7, rentSetup: 1000, rentMarketing: 1e6, rentViewing: 1e6, rentPhoto: 1e6, rentManagement: 100 };
function cleanFees(input, e) {
  if (!input || typeof input !== "object") return Object.assign({}, FEE_DEFAULTS);
  const out = {};
  Object.keys(FEE_DEFAULTS).forEach((k) => {
    const n = num(input[k]);
    if (n === null) out[k] = null;
    else if (isNaN(n) || n < 0 || n > FEE_MAX[k]) e["fees." + k] = "اكتب رقماً صحيحاً، أو اترك الحقل فارغاً لإخفاء السعر";
    else out[k] = Math.round(n * 100) / 100;
  });
  return out;
}

function validateSettings(input) {
  const e = {};
  input = input || {};
  const out = {
    companyName: str(input.companyName, 80),
    tagline: str(input.tagline, 80),
    slogan: str(input.slogan, 160),
    phone: str(input.phone, 30),
    whatsapp: str(input.whatsapp, 20).replace(/\D/g, ""),
    email: str(input.email, 120),
    address: str(input.address, 160),
    workingHours: str(input.workingHours, 120),
    defaultCurrency: input.defaultCurrency === "SYP" ? "SYP" : "USD",
    showSampleNotice: bool(input.showSampleNotice),
    notifyEnabled: bool(input.notifyEnabled),
    notifyAgent: bool(input.notifyAgent),
    notifyEmails: [],
    offices: (Array.isArray(input.offices) ? input.offices : []).slice(0, 20).map((o) => ({
      name: str(o && o.name, 80), address: str(o && o.address, 160), gov: govById(o && o.gov) ? o.gov : ""
    })).filter((o) => o.name),
    social: {}
  };
  out.fees = cleanFees(input.fees, e);
  // dollarkurs (ل.س for $1) for prisindeksen i panelet; tom = ikke satt
  const rate = num(input.usdRate);
  if (rate === null) out.usdRate = null;
  else if (isNaN(rate) || rate <= 0 || rate > 1e7) e.usdRate = "اكتب سعر الصرف رقماً، أو اتركه فارغاً";
  else out.usdRate = rate;
  if (!out.companyName) e.companyName = "اكتب اسم الشركة";
  if (out.phone && !/^[+\d\s()-]{6,30}$/.test(out.phone)) e.phone = "رقم الهاتف غير صحيح";
  const rawWa = str(input.whatsapp, 30);
  if ((rawWa && !/^[+\d\s()-]+$/.test(rawWa)) || (out.whatsapp && (out.whatsapp.length < 8 || out.whatsapp.length > 15))) e.whatsapp = "اكتب رقم واتساب بالصيغة الدولية، مثل 9639xxxxxxxx";
  if (out.email && !EMAIL_RE.test(out.email)) e.email = "البريد الإلكتروني غير صحيح";
  const notifyEmails = parseEmails(input.notifyEmails);
  if (notifyEmails.bad.length) e.notifyEmails = "عناوين غير صحيحة: " + notifyEmails.bad.join("، ");
  else if (notifyEmails.ok.length > 10) e.notifyEmails = "الحد الأقصى 10 عناوين";
  else out.notifyEmails = notifyEmails.ok;
  if (out.notifyEnabled && !out.notifyEmails.length && !e.notifyEmails) e.notifyEmails = "أضف بريداً واحداً على الأقل، أو أوقف الإشعارات";
  ["facebook", "instagram", "telegram"].forEach((k) => {
    const u = url(input.social && input.social[k]);
    if (u === null) e["social." + k] = "يجب أن يبدأ الرابط بـ https://";
    else out.social[k] = u;
  });
  return { value: out, errors: e, ok: Object.keys(e).length === 0 };
}

/* tar imot liste eller tekst skilt med komma, semikolon, mellomrom eller linjeskift */
function parseEmails(v) {
  const raw = Array.isArray(v) ? v : String(v == null ? "" : v).split(/[\s,;،]+/);
  const ok = [], bad = [];
  raw.map((x) => str(x, 120)).filter(Boolean).forEach((x) => {
    if (!EMAIL_RE.test(x)) bad.push(x);
    else if (!ok.some((y) => y.toLowerCase() === x.toLowerCase())) ok.push(x);
  });
  return { ok, bad };
}

const INQUIRY_KINDS = ["valuation", "viewing", "contact", "sell"];

function validateInquiry(input) {
  const e = {};
  input = input || {};
  const out = {
    kind: INQUIRY_KINDS.includes(input.kind) ? input.kind : "contact",
    name: str(input.name, 100),
    phone: str(input.phone, 30),
    fields: (Array.isArray(input.fields) ? input.fields : []).slice(0, 20)
      .filter((p) => Array.isArray(p) && p.length === 2)
      .map((p) => [str(p[0], 60), str(p[1], 2000)])
      .filter((p) => p[0] && p[1])
  };
  const lid = num(input.listingId);
  if (lid && Number.isInteger(lid)) out.listingId = lid;
  if (!out.name) e.name = "الاسم مطلوب";
  if (!/^[+\d\s()-]{6,30}$/.test(out.phone)) e.phone = "رقم الهاتف غير صحيح";
  return { value: out, errors: e, ok: Object.keys(e).length === 0 };
}

module.exports = { validateListing, validateAgent, validateSettings, validateInquiry, validateMarket, parseEmails, publicNearby, NEARBY_KINDS, FEE_DEFAULTS, STATUSES, INQUIRY_KINDS };
