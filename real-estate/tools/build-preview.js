#!/usr/bin/env node
/*
 * Lager en statisk forhåndsvisning av hele nettstedet MED en demo av administrasjonspanelet,
 * som kjører uten server (alt lagres i nettleseren til den som prøver).
 *
 *   node tools/build-preview.js <utmappe>
 *
 * Utmappen får nettsiden, panelet (admin/) og to ekstra skript:
 *   assets/js/demo-validate.js  – serverens valideringsregler (server/lib/validate.js) pakket for nettleseren
 *   assets/js/demo-api.js       – svarer på /api/… i nettleseren (tools/preview/demo-api.js)
 * I tillegg lages _page.html: forsiden uten <html>/<head>/<body>, til publisering som Artifact.
 * Demoen skal aldri legges ut som den ekte nettsiden.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = process.argv[2];
if (!OUT) { console.error("Bruk: node tools/build-preview.js <utmappe>"); process.exit(1); }
const out = path.resolve(OUT);
if (out === ROOT || out.startsWith(ROOT + path.sep)) { console.error("Velg en utmappe utenfor prosjektet."); process.exit(1); }

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name), d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
fs.mkdirSync(out, { recursive: true });
copyDir(path.join(ROOT, "assets"), path.join(out, "assets"));
copyDir(path.join(ROOT, "admin"), path.join(out, "admin"));

/* valideringen fra serveren, pakket for nettleseren */
const validate = fs.readFileSync(path.join(ROOT, "server/lib/validate.js"), "utf8");
fs.writeFileSync(path.join(out, "assets/js/demo-validate.js"),
  "/* Generert av tools/build-preview.js fra server/lib/validate.js. Bare for demoen. */\n" +
  "(function () {\nvar module = { exports: {} };\nvar require = function (n) {\n  if (n !== \"./seed\") throw new Error(n);\n" +
  "  return { reference: { governorates: window.GOVERNORATES, propertyTypes: window.PROPERTY_TYPES, finishLevels: window.FINISH_LEVELS,\n" +
  "    ownershipTypes: window.OWNERSHIP_TYPES, directions: window.DIRECTIONS || [], commonFeatures: window.COMMON_FEATURES || [] } };\n};\n" +
  validate + "\nwindow.DemoValidate = module.exports;\n})();\n");
fs.copyFileSync(path.join(ROOT, "tools/preview/demo-api.js"), path.join(out, "assets/js/demo-api.js"));

/* nettsidene: demo-skriptene rett etter startdataene */
const DEMO_TAGS = '<script src="assets/js/demo-validate.js"></script>\n<script src="assets/js/demo-api.js"></script>\n';
const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));
for (const f of pages) {
  let html = fs.readFileSync(path.join(ROOT, f), "utf8");
  const anchor = '<script src="assets/js/listings.js"></script>\n';
  if (html.includes(anchor)) html = html.replace(anchor, anchor + DEMO_TAGS);
  fs.writeFileSync(path.join(out, f), html);
}

/* panelet: startdata og demo før admin.js */
let admin = fs.readFileSync(path.join(ROOT, "admin/index.html"), "utf8");
admin = admin.replace('<script src="admin.js"></script>',
  ["config.js", "locations.js", "listings.js", "demo-validate.js", "demo-api.js"].map((f) => '<script src="../assets/js/' + f + '"></script>').join("\n") +
  '\n<script src="admin.js"></script>');
fs.writeFileSync(path.join(out, "admin/index.html"), admin);

/* forsiden som Artifact-side (uten <html>, <head> og <body>) */
const drop = new Set(["<!doctype html>", '<html lang="ar" dir="rtl">', "<head>", '<meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">', "</head>", '<body data-page="home">', "</body>", "</html>"]);
const page = fs.readFileSync(path.join(out, "index.html"), "utf8").split("\n").filter((l) => !drop.has(l.trim())).join("\n");
fs.writeFileSync(path.join(out, "_page.html"), page);

console.log("Forhåndsvisning laget i " + out);
