"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { createApp } = require("../app");
const { hashPassword } = require("../lib/auth");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aqar-test-"));
const sent = [];
const fakeMailer = {
  configured: true, server: "test", from: "site@test", fail: false,
  send(msg) { if (this.fail) return Promise.reject(new Error("SMTP down")); sent.push(msg); return Promise.resolve({}); }
};
const app = createApp({ dataDir: path.join(tmp, "data"), uploadsDir: path.join(tmp, "uploads"), mailer: fakeMailer, siteUrl: "https://aqar.example/" });
const tick = () => new Promise((r) => setTimeout(r, 30));
app.locals.store.insert("users", { username: "admin", password: hashPassword("correct-horse-battery"), createdAt: new Date().toISOString() });
// egne testdata (nettstedet starter uten boliger og meglere)
const NOW = new Date().toISOString();
app.locals.store.write("agents", [{ id: 1, name: "وسيط الاختبار", role: "وسيط عقاري", govs: ["damascus"], languages: "العربية", phone: "", whatsapp: "", email: "" }]);
app.locals.store.write("listings", [{
  id: 101, deal: "sale", type: "apartment", title: "شقة للاختبار", gov: "damascus", place: "المزة", price: 14000000,
  size: 120, rooms: 3, baths: 1, images: ["site-villa"], features: [], description: "", agent: 1,
  status: "published", date: "2026-11-01", createdAt: NOW, updatedAt: NOW
}]);

let server, base, cookie = "";
const H = { "Content-Type": "application/json", "X-Requested-With": "aqar-admin" };
async function call(method, url, body, headers) {
  const res = await fetch(base + url, {
    method, body: body === undefined ? undefined : (Buffer.isBuffer(body) ? body : JSON.stringify(body)),
    headers: Object.assign({}, H, cookie ? { Cookie: cookie } : {}, headers || {})
  });
  const sc = res.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  let data = null;
  try { data = await res.json(); } catch (e) { /* ikke json */ }
  return { status: res.status, data };
}

test.before(() => new Promise((r) => { server = app.listen(0, () => { base = "http://127.0.0.1:" + server.address().port; r(); }); }));
test.after(() => { server.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

test("a fresh install starts without sample listings, agents or sample notice", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aqar-fresh-"));
  const fresh = createApp({ dataDir: path.join(dir, "data"), uploadsDir: path.join(dir, "uploads"), mailer: fakeMailer });
  assert.deepStrictEqual(fresh.locals.store.list("listings"), []);
  assert.deepStrictEqual(fresh.locals.store.list("agents"), []);
  assert.strictEqual(fresh.locals.store.read("settings").showSampleNotice, false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("prices saved in dollars by an older version are converted to lira once", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aqar-lira-"));
  const data = path.join(dir, "data");
  fs.mkdirSync(data, { recursive: true });
  const put = (name, v) => fs.writeFileSync(path.join(data, name + ".json"), JSON.stringify(v));
  const base = { deal: "sale", type: "apartment", title: "x", gov: "damascus", place: "المزة", size: 100, status: "published" };
  put("listings", [
    Object.assign({ id: 1, price: 100000, currency: "USD" }, base),
    Object.assign({ id: 2, price: 9000000, currency: "SYP" }, base),
    Object.assign({ id: 3, price: 300, currency: "USD", deposit: 600 }, base, { deal: "rent", rentPeriod: "month" })
  ]);
  put("market", [
    { id: 1, kind: "actual", price: 154000, currency: "USD", priceUsd: 154000, size: 140 },
    { id: 2, kind: "actual", price: 1540000000, currency: "SYP", rate: 10000, priceUsd: 154000, size: 140 },
    { id: 3, kind: "asking", price: 21000000, currency: "SYP", rate: 140, priceUsd: 150000, size: 140 }
  ]);
  // kursen ble tastet i gamle lira (før de to nullene ble fjernet), altså 145 nye lira
  put("settings", { companyName: "x", defaultCurrency: "USD", usdRate: 14500,
    fees: { saleCommission: 2.5, saleMinimum: 1000, rentSetup: 150, rentMarketing: 20, rentViewing: 10, rentPhoto: null, rentManagement: 10 } });
  const log = console.log; console.log = () => {};
  const opts = { dataDir: data, uploadsDir: path.join(dir, "uploads"), mailer: fakeMailer };
  let a;
  try { a = createApp(opts); } finally { console.log = log; }
  const L = a.locals.store.list("listings");
  assert.deepStrictEqual(L.map((l) => l.price), [14500000, 9000000, 43500]);
  assert.strictEqual(L[2].deposit, 87000);
  assert.ok(L.every((l) => !("currency" in l)));
  const M = a.locals.store.list("market");
  assert.deepStrictEqual(M.map((r) => r.price), [22330000, 15400000, 21000000], "dollars × rate; old lira ÷ 100; new lira unchanged");
  assert.ok(M.every((r) => !("currency" in r) && !("rate" in r) && !("priceUsd" in r)));
  const S = a.locals.store.read("settings");
  assert.ok(!("defaultCurrency" in S) && !("usdRate" in S));
  assert.deepStrictEqual([S.fees.saleMinimum, S.fees.rentMarketing, S.fees.rentViewing, S.fees.rentPhoto, S.fees.saleCommission], [145000, 3000, 1500, null, 2.5]);
  // en ny start endrer ingenting
  createApp(opts);
  assert.deepStrictEqual(a.locals.store.list("listings").map((l) => l.price), [14500000, 9000000, 43500]);
  assert.strictEqual(a.locals.store.read("settings").fees.saleMinimum, 145000);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("public data contains published listings without internal fields", async () => {
  const r = await call("GET", "/api/public/data");
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.data.listings.length, 1);
  assert.ok(!("status" in r.data.listings[0]));
  assert.strictEqual(typeof r.data.listings[0].agent, "number");
  assert.strictEqual(r.data.settings.showSampleNotice, false);
});

test("admin endpoints require login", async () => {
  assert.strictEqual((await call("GET", "/api/admin/listings")).status, 401);
});

test("state-changing requests without the admin header are refused", async () => {
  const r = await fetch(base + "/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "admin", password: "correct-horse-battery" }) });
  assert.strictEqual(r.status, 403);
});

test("wrong password is rejected, right password logs in", async () => {
  assert.strictEqual((await call("POST", "/api/admin/login", { username: "admin", password: "nope" })).status, 401);
  const r = await call("POST", "/api/admin/login", { username: "admin", password: "correct-horse-battery" });
  assert.strictEqual(r.status, 200);
  assert.ok(cookie.startsWith("aqar_admin="));
  assert.strictEqual((await call("GET", "/api/admin/me")).data.user.username, "admin");
});

test("create, publish, update and delete a listing with an uploaded image", async () => {
  let r = await call("POST", "/api/admin/listings", { deal: "sale", type: "apartment", title: "x" , gov: "damascus", place: "نيويورك", price: 0, size: 0 });
  assert.strictEqual(r.status, 400);
  assert.ok(r.data.errors.title && r.data.errors.place && r.data.errors.price && r.data.errors.size);

  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  r = await call("POST", "/api/admin/uploads", jpg, { "Content-Type": "image/jpeg" });
  assert.strictEqual(r.status, 201);
  const img = r.data.path;
  assert.match(img, /^uploads\/[a-f0-9]{24}\.jpg$/);
  assert.ok(fs.existsSync(path.join(tmp, "uploads", path.basename(img))));

  const bad = await call("POST", "/api/admin/uploads", Buffer.from("<script>alert(1)</script>".repeat(10)), { "Content-Type": "image/jpeg" });
  assert.strictEqual(bad.status, 400);

  r = await call("POST", "/api/admin/listings", {
    deal: "rent", type: "apartment", title: "شقة تجريبية", gov: "damascus", place: "المزة",
    price: 500, rentPeriod: "month", size: 120, rooms: 3, baths: 2, status: "published", images: [img, "../../etc/passwd"], features: ["مصعد", "مصعد"]
  });
  assert.strictEqual(r.status, 201);
  const id = r.data.listing.id;
  assert.deepStrictEqual(r.data.listing.images, [img]);
  assert.deepStrictEqual(r.data.listing.features, ["مصعد"]);

  const pub = await call("GET", "/api/public/data");
  assert.ok(pub.data.listings.some((l) => l.id === id));

  r = await call("PATCH", "/api/admin/listings/" + id, { status: "draft" });
  assert.strictEqual(r.data.listing.status, "draft");
  assert.ok(!(await call("GET", "/api/public/data")).data.listings.some((l) => l.id === id));

  r = await call("PUT", "/api/admin/listings/" + id, Object.assign({}, r.data.listing, { images: [] , status: "draft" }));
  assert.strictEqual(r.status, 200);
  await new Promise((res) => setTimeout(res, 50));
  assert.ok(!fs.existsSync(path.join(tmp, "uploads", path.basename(img))), "unused upload is removed");

  assert.strictEqual((await call("DELETE", "/api/admin/listings/" + id)).status, 200);
  assert.strictEqual((await call("GET", "/api/admin/listings/" + id)).status, 404);
});

test("public inquiry is stored and visible to admin", async () => {
  const saved = cookie; cookie = "";
  const r = await call("POST", "/api/public/inquiries", { kind: "viewing", listingId: 101, name: "أحمد", phone: "0999 123 456", fields: [["اليوم", "السبت"]] });
  assert.strictEqual(r.status, 201);
  cookie = saved;
  const list = await call("GET", "/api/admin/inquiries");
  assert.strictEqual(list.data.inquiries[0].name, "أحمد");
  assert.strictEqual(list.data.inquiries[0].status, "new");
});

test("agent with listings cannot be deleted", async () => {
  assert.strictEqual((await call("DELETE", "/api/admin/agents/1")).status, 409);
});

test("data and server files are not served", async () => {
  for (const u of ["/data/users.json", "/server/app.js", "/package.json", "/../data/users.json"]) {
    const r = await fetch(base + u);
    assert.strictEqual(r.status, 404, u);
  }
  for (const page of ["/properties.html", "/sale.html", "/rent.html"]) assert.strictEqual((await fetch(base + page)).status, 200, page);
  assert.strictEqual((await fetch(base + "/admin/")).status, 200);
  assert.strictEqual((await fetch(base + "/admin/admin.js")).status, 200);
});

test("email notifications for new inquiries", async () => {
  // standard: av, og e-postadressene er aldri offentlige
  let r = await call("GET", "/api/admin/settings");
  const base = r.data.settings;
  assert.strictEqual(base.notifyEnabled, false);

  r = await call("PUT", "/api/admin/settings", Object.assign({}, base, { notifyEnabled: true, notifyEmails: "" }));
  assert.strictEqual(r.status, 400, "enabled without recipients is rejected");
  r = await call("PUT", "/api/admin/settings", Object.assign({}, base, { notifyEnabled: true, notifyEmails: "office@aqar.example\nikke-en-adresse" }));
  assert.ok(r.data.errors.notifyEmails.includes("ikke-en-adresse"));
  r = await call("PUT", "/api/admin/settings", Object.assign({}, base, { notifyEnabled: true, notifyAgent: true, notifyEmails: "office@aqar.example, Office@aqar.example; boss@aqar.example" }));
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(r.data.settings.notifyEmails, ["office@aqar.example", "boss@aqar.example"]);

  const pub = await call("GET", "/api/public/data");
  assert.ok(!("notifyEmails" in pub.data.settings) && !("notifyEnabled" in pub.data.settings));

  // megleren for bolig 101 får også e-post; e-posten vises ikke offentlig
  const listing = (await call("GET", "/api/admin/listings/101")).data.listing;
  const agent = (await call("GET", "/api/admin/agents")).data.agents.find((a) => a.id === listing.agent);
  r = await call("PUT", "/api/admin/agents/" + agent.id, Object.assign({}, agent, { email: "agent@aqar.example" }));
  assert.strictEqual(r.status, 200);
  assert.ok(!("email" in (await call("GET", "/api/public/data")).data.agents[0]));

  const saved = cookie; cookie = "";
  sent.length = 0;
  r = await call("POST", "/api/public/inquiries", { kind: "viewing", listingId: 101, name: "<b>سامي</b>", phone: "0944 555 666", fields: [["ملاحظات", "سطر 1\nسطر 2"]] });
  assert.strictEqual(r.status, 201);
  await tick();
  assert.strictEqual(sent.length, 1);
  const m = sent[0];
  assert.deepStrictEqual(m.to, ["office@aqar.example", "boss@aqar.example", "agent@aqar.example"]);
  assert.match(m.subject, /^طلب معاينة جديد: <b>سامي<\/b> — العقار #101$/);
  assert.ok(!m.html.includes("<b>سامي</b>") && m.html.includes("&lt;b&gt;سامي&lt;/b&gt;"), "user input is escaped in html");
  assert.ok(m.html.includes("https://aqar.example/property.html?id=101") && m.html.includes("https://aqar.example/admin/#/inquiries"));
  assert.ok(m.html.includes("https://wa.me/963944555666"));
  assert.ok(m.text.includes("سطر 1\nسطر 2"));

  // feil hos e-posttjenesten lagres på henvendelsen
  fakeMailer.fail = true;
  r = await call("POST", "/api/public/inquiries", { kind: "contact", name: "ليلى", phone: "0933 111 222", fields: [] });
  await tick();
  fakeMailer.fail = false;
  cookie = saved;
  const list = (await call("GET", "/api/admin/inquiries")).data.inquiries;
  assert.strictEqual(list.find((q) => q.name === "ليلى").email, "failed");
  assert.strictEqual(list.find((q) => q.name === "<b>سامي</b>").email, "sent");

  // testknappen
  r = await call("POST", "/api/admin/notify/test", { to: "x" });
  assert.strictEqual(r.status, 400);
  sent.length = 0;
  r = await call("POST", "/api/admin/notify/test", { to: "office@aqar.example" });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(sent.length, 1);
  assert.strictEqual((await call("GET", "/api/admin/notify/status")).data.siteUrl, "https://aqar.example");

  // slått av: ingen e-post
  await call("PUT", "/api/admin/settings", Object.assign({}, base, { notifyEnabled: false, notifyEmails: "office@aqar.example" }));
  cookie = "";
  sent.length = 0;
  await call("POST", "/api/public/inquiries", { kind: "contact", name: "عمر", phone: "0933 111 333", fields: [] });
  await tick();
  assert.strictEqual(sent.length, 0);
  cookie = saved;
});

test("security headers, redirects and robots", async () => {
  const r = await fetch(base + "/");
  const csp = r.headers.get("content-security-policy") || "";
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.strictEqual(r.headers.get("x-frame-options"), "DENY");
  assert.strictEqual(r.headers.get("x-content-type-options"), "nosniff");
  const sell = await fetch(base + "/sell.html", { redirect: "manual" });
  assert.strictEqual(sell.status, 301);
  assert.match(sell.headers.get("location"), /sale\.html/);
  const robots = await (await fetch(base + "/robots.txt")).text();
  assert.match(robots, /Disallow: \/admin\//);
  const sm = await (await fetch(base + "/sitemap.xml")).text();
  assert.match(sm, /https:\/\/aqar\.example\/property\.html\?id=101/);
  const adminApi = await fetch(base + "/api/admin/me");
  assert.strictEqual(adminApi.headers.get("cache-control"), "no-store");
});

test("viewings, rent terms, floor plan and agent photo", async () => {
  const base1 = { deal: "rent", type: "apartment", title: "شقة للمعاينة", gov: "damascus", place: "المزة", price: 400, size: 90, status: "draft" };
  let r = await call("POST", "/api/admin/listings", Object.assign({}, base1, { viewings: [{ date: "2026-02-30", from: "13:00", to: "14:00" }] }));
  assert.strictEqual(r.status, 400, "impossible date is refused");
  assert.ok(r.data.errors.viewings);
  r = await call("POST", "/api/admin/listings", Object.assign({}, base1, { viewings: [{ date: "2026-12-05", from: "15:00", to: "14:00" }] }));
  assert.strictEqual(r.status, 400, "end before start is refused");
  r = await call("POST", "/api/admin/listings", Object.assign({}, base1, {
    viewings: [{ date: "2026-12-12", from: "11:00", to: "12:00" }, { date: "2026-12-05", from: "13:00", to: "14:00" }, { date: "", from: "", to: "" }],
    viewingNote: "أهلاً بك", deposit: 400, advanceMonths: 3, floorplan: "../../etc/passwd"
  }));
  assert.strictEqual(r.status, 201);
  const l = r.data.listing;
  assert.deepStrictEqual(l.viewings.map((v) => v.date), ["2026-12-05", "2026-12-12"], "sorted, empty rows dropped");
  assert.strictEqual(l.deposit, 400);
  assert.strictEqual(l.advanceMonths, 3);
  assert.strictEqual(l.floorplan, "", "invalid floor plan path is dropped");
  r = await call("PUT", "/api/admin/listings/" + l.id, Object.assign({}, l, { deal: "sale" }));
  assert.ok(!("deposit" in r.data.listing) && !("advanceMonths" in r.data.listing), "rent terms only for rent");
  await call("DELETE", "/api/admin/listings/" + l.id);

  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  const photo = (await call("POST", "/api/admin/uploads", jpg, { "Content-Type": "image/jpeg" })).data.path;
  r = await call("POST", "/api/admin/agents", { name: "وسيط تجريبي", photo });
  assert.strictEqual(r.data.agent.photo, photo);
  const pubAgent = (await call("GET", "/api/public/data")).data.agents.find((a) => a.id === r.data.agent.id);
  assert.strictEqual(pubAgent.photo, photo);
  r = await call("PUT", "/api/admin/agents/" + r.data.agent.id, Object.assign({}, r.data.agent, { photo: "" }));
  await new Promise((res) => setTimeout(res, 50));
  assert.ok(!fs.existsSync(path.join(tmp, "uploads", path.basename(photo))), "replaced agent photo is removed");
  await call("DELETE", "/api/admin/agents/" + r.data.agent.id);
});

test("exact position is only public when the agent allows it", async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  const img = (await call("POST", "/api/admin/uploads", jpg, { "Content-Type": "image/jpeg" })).data.path;
  const base1 = { deal: "sale", type: "apartment", title: "شقة بموقع", gov: "damascus", place: "المزة", price: 1000, size: 90, status: "published", images: [img] };
  let r = await call("POST", "/api/admin/listings", Object.assign({}, base1, { lat: 48.85, lng: 2.35 }));
  assert.strictEqual(r.status, 400, "outside Syria is refused");
  r = await call("POST", "/api/admin/listings", Object.assign({}, base1, { lat: 33.503812, lng: 36.256123, exactLocation: false }));
  assert.strictEqual(r.status, 201);
  const hidden = r.data.listing;
  assert.strictEqual(hidden.lat, 33.503812, "admin keeps the exact position");
  let pub = (await call("GET", "/api/public/data")).data.listings.find((x) => x.id === hidden.id);
  assert.notStrictEqual(pub.lat, 33.503812);
  assert.ok(Math.abs(pub.lat - 33.503812) < 0.003 && Math.abs(pub.lng - 36.256123) < 0.003, "public position is near, not exact");
  r = await call("PUT", "/api/admin/listings/" + hidden.id, Object.assign({}, hidden, { exactLocation: true }));
  pub = (await call("GET", "/api/public/data")).data.listings.find((x) => x.id === hidden.id);
  assert.strictEqual(pub.lat, 33.503812);
  assert.strictEqual(pub.lng, 36.256123);
  const page = await fetch(base + "/admin/");
  assert.match(page.headers.get("permissions-policy"), /geolocation=\(self\)/);
  assert.match((await fetch(base + "/")).headers.get("permissions-policy"), /geolocation=\(\)/);
  await call("DELETE", "/api/admin/listings/" + hidden.id);
});

test("nearby places are cleaned, and public distances do not reveal a hidden address", async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  const img = (await call("POST", "/api/admin/uploads", jpg, { "Content-Type": "image/jpeg" })).data.path;
  const at = { lat: 33.503812, lng: 36.256123 };
  const nearby = [
    { c: "school", k: "school", n: "مدرسة <b>الأمل</b>", lat: 33.5051, lng: 36.2571 },
    { c: "school", k: "kindergarten", n: "", lat: 33.5061, lng: 36.2581 },
    { c: "school", k: "school", n: "مدرسة ٢", lat: 33.5071, lng: 36.2591 },
    { c: "school", k: "school", n: "مدرسة ٣", lat: 33.5081, lng: 36.2601 },
    { c: "pharmacy", k: "pharmacy", n: "صيدلية الشفاء", lat: 33.5039, lng: 36.2570 },
    { c: "pharmacy", k: "pharmacy", n: "صيدلية الشفاء", lat: 33.5039, lng: 36.2570 },
    { c: "health", k: "bakery", n: "خطأ", lat: 33.504, lng: 36.257 },
    { c: "evil", k: "school", n: "x", lat: 33.504, lng: 36.257 },
    { c: "park", k: "park", n: "بعيدة", lat: 33.6, lng: 36.4 },
    "not an object"
  ];
  const base1 = { deal: "sale", type: "apartment", title: "شقة قرب مدرسة", gov: "damascus", place: "المزة", price: 1000, size: 90, status: "published", images: [img],
    lat: at.lat, lng: at.lng, exactLocation: false, nearby, nearbyAt: "2026-11-29" };
  let r = await call("POST", "/api/admin/listings", base1);
  assert.strictEqual(r.status, 201);
  const saved = r.data.listing;
  assert.strictEqual(saved.nearbyAt, "2026-11-29");
  assert.deepStrictEqual(saved.nearby.map((x) => x.c + ":" + x.k), ["school:school", "school:kindergarten", "school:school", "school:school", "pharmacy:pharmacy"],
    "unknown kinds, duplicates, places far away and junk are dropped");
  assert.strictEqual(saved.nearby[0].n, "مدرسة bالأمل/b", "no markup is kept");

  let pub = (await call("GET", "/api/public/data")).data.listings.find((x) => x.id === saved.id);
  assert.strictEqual(pub.nearby.filter((x) => x.c === "school").length, 3, "three nearest per category");
  assert.ok(pub.nearby.every((x) => x.lat === undefined && x.lng === undefined), "no coordinates of places are public");
  assert.ok(pub.nearby.every((x) => x.d % 50 === 0), "hidden address: distances are rounded");
  const pharmacy = pub.nearby.find((x) => x.c === "pharmacy");
  // fra det avrundede punktet (33.505, 36.255), ikke fra den nøyaktige adressen
  const fromPublic = Math.round(Math.hypot((33.5039 - pub.lat) * 111.2, (36.2570 - pub.lng) * 111.2 * Math.cos(pub.lat * Math.PI / 180)) * 1000 / 50) * 50;
  assert.strictEqual(pharmacy.d, Math.max(50, fromPublic));

  r = await call("PUT", "/api/admin/listings/" + saved.id, Object.assign({}, saved, { exactLocation: true }));
  pub = (await call("GET", "/api/public/data")).data.listings.find((x) => x.id === saved.id);
  assert.strictEqual(pub.nearby.find((x) => x.c === "pharmacy").d, 80, "exact address: distance from the listing itself, to 10 m");

  r = await call("PUT", "/api/admin/listings/" + saved.id, Object.assign({}, saved, { lat: "", lng: "" }));
  assert.deepStrictEqual([r.data.listing.nearby, r.data.listing.nearbyAt], [[], ""], "no position, no nearby places");

  const csp = (await fetch(base + "/admin/")).headers.get("content-security-policy");
  assert.match(csp, /connect-src 'self' https:\/\/nominatim\.openstreetmap\.org https:\/\/overpass-api\.de/);
  assert.match((await fetch(base + "/")).headers.get("content-security-policy"), /connect-src 'self';/, "the public site connects only to itself");
  await call("DELETE", "/api/admin/listings/" + saved.id);
});

test("property registry (القيد العقاري) is kept for the admin only", async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  const img = (await call("POST", "/api/admin/uploads", jpg, { "Content-Type": "image/jpeg" })).data.path;
  const base1 = { deal: "sale", type: "apartment", title: "شقة مع قيد", gov: "damascus", place: "المزة", price: 1000, size: 90, status: "published", images: [img] };
  const registry = {
    number: "1234", plot: "المقسم 5", zone: "المزة", legalType: "ملك", use: "residential", date: "2026-11-27",
    marks: "some", markTypes: ["mortgage", "lawsuit", "owner-name"], markNote: "رهن لصالح مصرف", ownerName: "should not be kept"
  };
  let r = await call("POST", "/api/admin/listings", Object.assign({}, base1, { registry: Object.assign({}, registry, { date: "2099-01-01" }) }));
  assert.strictEqual(r.status, 400, "a future extraction date is refused");
  assert.ok(r.data.errors.registry);
  r = await call("POST", "/api/admin/listings", Object.assign({}, base1, { registry }));
  assert.strictEqual(r.status, 201);
  const saved = r.data.listing;
  assert.deepStrictEqual(saved.registry, {
    number: "1234", plot: "المقسم 5", zone: "المزة", legalType: "ملك", use: "residential", date: "2026-11-27",
    marks: "some", markTypes: ["mortgage", "lawsuit"], markNote: "رهن لصالح مصرف"
  }, "only known fields and marks are stored, no owner data");

  const pub = (await call("GET", "/api/public/data")).data.listings.find((x) => x.id === saved.id);
  assert.strictEqual(pub.registry, undefined, "the registry is never public");
  const page = await (await fetch(base + "/property.html?id=" + saved.id)).text();
  assert.ok(!page.includes("1234"), "not in the listing page either");

  r = await call("PUT", "/api/admin/listings/" + saved.id, Object.assign({}, saved, { registry: { marks: "none" } }));
  assert.deepStrictEqual(r.data.listing.registry, { number: "", plot: "", zone: "", legalType: "", use: "", date: "", marks: "none", markTypes: [], markNote: "" },
    "details of marks are dropped when there are none");
  r = await call("PUT", "/api/admin/listings/" + saved.id, Object.assign({}, saved, { registry: {} }));
  assert.strictEqual(r.data.listing.registry, null, "an empty registry is cleared");
  await call("DELETE", "/api/admin/listings/" + saved.id);
});

test("prices and commission are set in the admin and shown on the site", async () => {
  let pub = (await call("GET", "/api/public/data")).data.settings;
  assert.deepStrictEqual(pub.fees, { saleCommission: 2.5, saleMinimum: 150000, rentSetup: 150, rentMarketing: 3000, rentViewing: 1500, rentPhoto: 3500, rentManagement: 10 }, "defaults in lira");
  const current = (await call("GET", "/api/admin/settings")).data.settings;
  let r = await call("PUT", "/api/admin/settings", Object.assign({}, current, { fees: Object.assign({}, current.fees, { saleCommission: "-1" }) }));
  assert.strictEqual(r.status, 400);
  assert.ok(r.data.errors["fees.saleCommission"]);
  r = await call("PUT", "/api/admin/settings", Object.assign({}, current, { fees: { saleCommission: "1.25", saleMinimum: 120000, rentSetup: 150, rentMarketing: "", rentViewing: 1500, rentPhoto: 3500, rentManagement: 10 } }));
  assert.strictEqual(r.status, 200);
  pub = (await call("GET", "/api/public/data")).data.settings;
  assert.strictEqual(pub.fees.saleCommission, 1.25);
  assert.strictEqual(pub.fees.saleMinimum, 120000);
  assert.ok(!("defaultCurrency" in pub) && !("usdRate" in pub), "no currency settings");
  assert.strictEqual(pub.fees.rentMarketing, null, "an empty field hides the price");
  await call("PUT", "/api/admin/settings", current);
});

test("market price records (مؤشر السوق) are admin-only and validated", async () => {
  const saved = cookie; cookie = "";
  assert.strictEqual((await call("GET", "/api/admin/market")).status, 401, "needs login");
  cookie = saved;
  const rec = { kind: "actual", deal: "sale", gov: "damascus", place: "المزة", district: "فيلات غربية", type: "apartment", finish: "سوبر ديلوكس",
    ownership: "طابو أخضر", size: 140, price: 21000000, date: "2026-08-05", solar: true, source: "معاينة ميدانية" };
  let r = await call("POST", "/api/admin/market", Object.assign({}, rec, { size: 0, type: "castle", date: "2099-01-01", price: 0 }));
  assert.strictEqual(r.status, 400);
  assert.ok(r.data.errors.size && r.data.errors.type && r.data.errors.date && r.data.errors.price);
  r = await call("POST", "/api/admin/market", Object.assign({}, rec, { currency: "USD", rate: 140 }));
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.data.record.price, 21000000, "the price is stored in lira as typed");
  assert.ok(!("currency" in r.data.record) && !("rate" in r.data.record) && !("priceUsd" in r.data.record), "no currency or exchange rate is stored");
  const first = r.data.record;
  r = await call("POST", "/api/admin/market", rec);
  assert.strictEqual(r.status, 201);
  const id = r.data.record.id;
  r = await call("PUT", "/api/admin/market/" + id, Object.assign({}, rec, { kind: "asking", price: 22400000 }));
  assert.deepStrictEqual([r.data.record.kind, r.data.record.price], ["asking", 22400000]);
  r = await call("GET", "/api/admin/market");
  assert.strictEqual(r.data.records.length, 2);
  assert.ok(!("usdRate" in r.data), "no exchange rate");
  const pub = await call("GET", "/api/public/data");
  assert.ok(!JSON.stringify(pub.data).includes("معاينة ميدانية"), "records are not public");
  for (const x of [id, first.id]) assert.strictEqual((await call("DELETE", "/api/admin/market/" + x)).status, 200);
  assert.strictEqual((await call("GET", "/api/admin/market")).data.records.length, 0);
});

test("a listing never stores a currency, and prices are shown in lira", async () => {
  const r = await call("POST", "/api/admin/listings", { deal: "sale", type: "apartment", title: "شقة بالليرة", gov: "damascus", place: "المزة",
    price: 15000000, currency: "USD", size: 100, status: "published", images: ["site-villa"] });
  assert.strictEqual(r.status, 201);
  assert.ok(!("currency" in r.data.listing));
  const page = await fetch(base + "/property.html?id=" + r.data.listing.id).then((x) => x.text());
  assert.ok(page.includes("15,000,000 ل.س"), "the page description has the price in lira");
  assert.ok(!page.includes("$15"));
  await call("DELETE", "/api/admin/listings/" + r.data.listing.id);
});

test("listing views, different visitors and contact clicks are counted per day", async () => {
  const saved = cookie; cookie = "";
  const A = { "User-Agent": "Mozilla/5.0 (Test A)" }, B = { "User-Agent": "Mozilla/5.0 (Test B)" };
  assert.strictEqual((await call("GET", "/api/admin/stats")).status, 401, "stats need login");
  for (const h of [A, A, B]) assert.strictEqual((await call("POST", "/api/public/track", { listingId: 101, type: "view" }, h)).status, 204);
  await call("POST", "/api/public/track", { listingId: 101, type: "view" }, { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" });
  await call("POST", "/api/public/track", { listingId: 101, type: "contact" }, A);
  await call("POST", "/api/public/track", { listingId: 9999, type: "view" }, A);
  await call("POST", "/api/public/track", { listingId: 101, type: "hack" }, A);
  cookie = saved;
  await call("POST", "/api/public/track", { listingId: 101, type: "view" }, A); // innlogget administrator telles ikke

  const r = await call("GET", "/api/admin/stats?days=7");
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.data.daily.length, 7);
  const today = r.data.daily[6];
  assert.deepStrictEqual([today.views, today.visitors, today.contacts], [3, 2, 1]);
  const l = r.data.listings.find((x) => x.id === 101);
  assert.deepStrictEqual([l.views, l.visitors, l.contacts], [3, 2, 1]);
  assert.ok(!r.data.listings.some((x) => x.id === 9999));

  app.locals.stats.flush();
  const raw = fs.readFileSync(path.join(tmp, "data", "stats.json"), "utf8");
  assert.ok(!raw.includes("127.0.0.1") && !raw.includes("Test A"), "no IP addresses or browser strings are stored");
});

test("map page and its data are served", async () => {
  const page = await fetch(base + "/map.html");
  assert.strictEqual(page.status, 200);
  const html = await page.text();
  assert.match(html, /id="atlas-map"/);
  assert.match(html, /<title>خريطة سوريا \| /);
  const csp = page.headers.get("content-security-policy") || "";
  assert.match(csp, /img-src 'self' data: blob: https:\/\/wmts\.terrascope\.be https:\/\/tiles\.maps\.eox\.at/);
  const data = await (await fetch(base + "/assets/map/syria.json")).json();
  assert.strictEqual(data.govs.length, 14);
  const gov = await (await fetch(base + "/assets/map/gov/aleppo.json")).json();
  assert.ok(gov.subs.length > 30);
  const sm = await (await fetch(base + "/sitemap.xml")).text();
  assert.match(sm, /map\.html/);
});

test("pages: 404 for unknown listings, canonical address and versioned files", async () => {
  const ok = await fetch(base + "/property.html?id=101");
  assert.strictEqual(ok.status, 200);
  const okHtml = await ok.text();
  assert.match(okHtml, /<link rel="canonical" href="https:\/\/aqar\.example\/property\.html\?id=101">/);
  assert.match(okHtml, /src="assets\/js\/main\.js\?v=[a-z0-9]+"/);
  assert.match(okHtml, /href="assets\/css\/style\.css\?v=[a-z0-9]+"/);
  const missing = await fetch(base + "/property.html?id=99999");
  assert.strictEqual(missing.status, 404, "unknown listing gives 404 (the page still explains it)");
  assert.match(await missing.text(), /property\.js/);
  const rentList = await (await fetch(base + "/properties.html?deal=rent&gov=damascus")).text();
  assert.match(rentList, /<link rel="canonical" href="https:\/\/aqar\.example\/properties\.html\?deal=rent">/, "filtered lists point to the rent list in the sitemap");
  assert.match(rentList, /<title>عقارات للإيجار في سوريا \| /);
  const saleList = await (await fetch(base + "/properties.html")).text();
  assert.match(saleList, /<link rel="canonical" href="https:\/\/aqar\.example\/properties\.html\?deal=sale">/);
  const home = await (await fetch(base + "/")).text();
  assert.match(home, /<link rel="canonical" href="https:\/\/aqar\.example\/">/);
  const panel = await fetch(base + "/admin/");
  assert.strictEqual(panel.status, 200);
  assert.strictEqual(panel.headers.get("cache-control"), "no-store");
  const panelHtml = await panel.text();
  assert.match(panelHtml, /src="admin\.js\?v=[a-z0-9]+"/);
  assert.match(panelHtml, /href="\.\.\/assets\/css\/style\.css\?v=[a-z0-9]+"/);
  const asset = await fetch(base + "/assets/js/main.js?v=abc");
  assert.strictEqual(asset.status, 200);
  assert.match(asset.headers.get("cache-control"), /max-age=31536000.*immutable/, "versioned files are kept for a year");
  const plain = await fetch(base + "/assets/js/main.js");
  assert.strictEqual(plain.headers.get("cache-control"), "public, max-age=3600", "unversioned files only for an hour");
  const panelJs = await fetch(base + "/admin/admin.js?v=abc");
  assert.match(panelJs.headers.get("cache-control"), /immutable/);
});

test("contact page: «مكاتبنا» is shown at once when there are offices, hidden when there are none", async () => {
  const st = app.locals.store;
  const saved = st.read("settings", {});
  assert.match(await (await fetch(base + "/contact.html")).text(), /id="offices-section" hidden/);
  st.write("settings", Object.assign({}, saved, { offices: [{ name: "مكتب دمشق", gov: "damascus", address: "المزة" }] }));
  const html = await (await fetch(base + "/contact.html")).text();
  assert.match(html, /id="offices-section">/);
  st.write("settings", saved);
});

test("a malformed cookie does not crash requests", async () => {
  const bad = { Cookie: "aqar_admin=%E0%A4%A; other=%zz" };
  const me = await fetch(base + "/api/admin/me", { headers: bad });
  assert.strictEqual(me.status, 401);
  const track = await fetch(base + "/api/public/track", { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, bad), body: JSON.stringify({ listingId: 101, type: "view" }) });
  assert.strictEqual(track.status, 204);
});

test("link previews escape listing data", async () => {
  const r = await call("POST", "/api/admin/listings", {
    deal: "sale", type: "apartment", title: '"><script>alert(1)</script>', gov: "damascus", place: "المزة",
    price: 1000, size: 50, status: "published", images: ["site-villa"]
  });
  assert.strictEqual(r.status, 201);
  const html = await (await fetch(base + "/property.html?id=" + r.data.listing.id)).text();
  assert.ok(!html.includes("<script>alert(1)"), "no raw script tag");
  assert.match(html, /<meta property="og:title" content="&quot;&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<meta property="og:image" content="https:\/\/aqar\.example\/assets\/img\/site-villa\.jpg">/);
  await call("DELETE", "/api/admin/listings/" + r.data.listing.id);
});

test("thumbnails can only be stored next to an existing upload", async () => {
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  const full = await call("POST", "/api/admin/uploads", jpg, { "Content-Type": "image/jpeg" });
  const id = full.data.path.replace(/^uploads\//, "").replace(/\.jpg$/, "");
  assert.strictEqual((await call("POST", "/api/admin/uploads?thumb=" + id, jpg, { "Content-Type": "image/jpeg" })).status, 201);
  assert.ok(fs.existsSync(path.join(tmp, "uploads", id + "-t.jpg")));
  assert.strictEqual((await call("POST", "/api/admin/uploads?thumb=../../x", jpg, { "Content-Type": "image/jpeg" })).status, 400);
  assert.strictEqual((await call("POST", "/api/admin/uploads?thumb=" + "a".repeat(24), jpg, { "Content-Type": "image/jpeg" })).status, 400);
});

test("a password changed on disk (create-admin) is used without restart", async () => {
  const file = path.join(tmp, "data", "users.json");
  const users = JSON.parse(fs.readFileSync(file, "utf8"));
  users[0].password = hashPassword("another-strong-pass");
  await new Promise((r) => setTimeout(r, 20));
  fs.writeFileSync(file, JSON.stringify(users));
  const saved = cookie;
  assert.strictEqual((await call("POST", "/api/admin/login", { username: "admin", password: "correct-horse-battery" })).status, 401);
  assert.strictEqual((await call("POST", "/api/admin/login", { username: "admin", password: "another-strong-pass" })).status, 200);
  cookie = saved;
});

test("login lockout is per username, not for everyone on the same IP", async () => {
  const saved = cookie; cookie = "";
  for (let i = 0; i < 8; i++) await call("POST", "/api/admin/login", { username: "attacker-target", password: "x" });
  assert.strictEqual((await call("POST", "/api/admin/login", { username: "attacker-target", password: "x" })).status, 429);
  assert.strictEqual((await call("POST", "/api/admin/login", { username: "admin", password: "another-strong-pass" })).status, 200);
  cookie = saved;
});

test("logout ends the session", async () => {
  await call("POST", "/api/admin/logout");
  assert.strictEqual((await call("GET", "/api/admin/me")).status, 401);
});
