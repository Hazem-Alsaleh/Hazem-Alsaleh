#!/usr/bin/env node
"use strict";
/*
 * Sikkerhetskopi av nettsidens data (data/) og bilder (uploads/).
 *
 *   npm run backup                          lag en kopi nå (brukes også av den nattlige tidsplanen)
 *   npm run backup -- --check <fil.tar.gz>  kontroller en kopi: pakker den ut i en midlertidig mappe og leser alt
 *   npm run backup -- --list                vis kopiene som finnes
 *
 * Miljøvariabler (også fra .env):
 *   BACKUP_DIR=./backups   hvor kopiene legges
 *   BACKUP_KEEP=30         hvor mange kopier som beholdes; de eldste slettes
 *   DATA_DIR, UPLOADS_DIR  som for serveren
 *
 * Kopien er en vanlig .tar.gz med mappene data/ og uploads/. Innlogginger (sessions.json) tas ikke med,
 * så etter en gjenoppretting må alle logge inn på nytt. Filen kan bare leses av brukeren som lager den.
 * Krever kommandoen «tar», som finnes på Linux og macOS.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const env = require("../lib/env");

env.loadEnv();
const { dataDir, uploadsDir, backupDir } = env.dirs();
const KEEP = Math.max(1, Number(process.env.BACKUP_KEEP) || 30);
const NAME_RE = /^nettside-backup-\d{4}-\d{2}-\d{2}-\d{6}\.tar\.gz$/;
const SKIP = new Set(["sessions.json"]);

function size(n) {
  if (n >= 1024 * 1024 * 1024) return (n / 1024 / 1024 / 1024).toFixed(1) + " GB";
  if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + " MB";
  return Math.max(1, Math.round(n / 1024)) + " kB";
}
function stamp(d) {
  const p = (x) => String(x).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}
function countFiles(dir) {
  let n = 0;
  if (!fs.existsSync(dir)) return 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) n += countFiles(path.join(dir, e.name));
    else if (e.isFile() && e.name !== ".gitkeep") n++;
  }
  return n;
}
/* leser alle JSON-filene og teller det viktigste; kaster feil hvis en fil er ødelagt */
function summarize(dir) {
  const out = {};
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const v = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    out[f.replace(/\.json$/, "")] = Array.isArray(v) ? v.length : "ok";
  }
  return out;
}
function describe(sum, uploads) {
  const n = (k) => (typeof sum[k] === "number" ? sum[k] : 0);
  return "boliger " + n("listings") + ", meglere " + n("agents") + ", henvendelser " + n("inquiries") +
    ", prisregistreringer " + n("market") + ", brukere " + n("users") + ", bilder " + uploads;
}
function backups() {
  if (!fs.existsSync(backupDir)) return [];
  return fs.readdirSync(backupDir).filter((f) => NAME_RE.test(f)).sort();
}

function create() {
  if (!fs.existsSync(dataDir)) throw new Error("Fant ikke datamappen: " + dataDir);
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const name = "nettside-backup-" + stamp(new Date()) + ".tar.gz";
  const out = path.join(backupDir, name);
  const tmp = fs.mkdtempSync(path.join(backupDir, ".tmp-"));
  try {
    /* kopierer datafilene først (serveren skriver dem atomisk, så hver fil er hel) og sjekker at de kan leses */
    fs.mkdirSync(path.join(tmp, "data"), { mode: 0o700 });
    for (const f of fs.readdirSync(dataDir)) {
      if (!f.endsWith(".json") || SKIP.has(f)) continue;
      const text = fs.readFileSync(path.join(dataDir, f), "utf8");
      JSON.parse(text);
      fs.writeFileSync(path.join(tmp, "data", f), text, { mode: 0o600 });
    }
    const sum = summarize(path.join(tmp, "data"));
    /* bildene pakkes rett fra mappen sin, under navnet uploads/ */
    if (fs.existsSync(uploadsDir)) fs.symlinkSync(uploadsDir, path.join(tmp, "uploads"), "dir");
    else fs.mkdirSync(path.join(tmp, "uploads"));
    const partial = out + ".partial";
    execFileSync("tar", ["-czhf", partial, "-C", tmp, "data", "uploads"], { stdio: ["ignore", "ignore", "inherit"] });
    fs.chmodSync(partial, 0o600);
    fs.renameSync(partial, out);
    console.log("Sikkerhetskopi laget: " + out + " (" + size(fs.statSync(out).size) + ")");
    console.log("Innhold: " + describe(sum, countFiles(uploadsDir)));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  /* beholder de nyeste kopiene */
  const all = backups();
  all.slice(0, Math.max(0, all.length - KEEP)).forEach((f) => {
    fs.unlinkSync(path.join(backupDir, f));
    console.log("Slettet gammel kopi: " + f);
  });
}

function check(file) {
  if (!file) throw new Error("Skriv hvilken fil som skal kontrolleres: npm run backup -- --check backups/<fil>.tar.gz");
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) throw new Error("Fant ikke filen: " + abs);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nettside-check-"));
  try {
    execFileSync("tar", ["-xzf", abs, "-C", tmp], { stdio: ["ignore", "ignore", "inherit"] });
    const d = path.join(tmp, "data"), u = path.join(tmp, "uploads");
    if (!fs.existsSync(d)) throw new Error("Kopien mangler mappen data/");
    const sum = summarize(d);
    const listings = fs.existsSync(path.join(d, "listings.json")) ? JSON.parse(fs.readFileSync(path.join(d, "listings.json"), "utf8")) : [];
    /* bilder som boligene viser til, men som mangler i kopien */
    let missing = 0;
    listings.forEach((l) => (l.images || []).concat(l.floorplan || []).forEach((img) => {
      if (/^uploads\//.test(img) && !fs.existsSync(path.join(tmp, img))) missing++;
    }));
    console.log("Kopien er hel: " + abs);
    console.log("Innhold: " + describe(sum, countFiles(u)));
    if (missing) console.log("Advarsel: " + missing + " bilder som boligene viser til, finnes ikke i kopien.");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function list() {
  const all = backups();
  if (!all.length) { console.log("Ingen sikkerhetskopier i " + backupDir); return; }
  console.log("Sikkerhetskopier i " + backupDir + " (de " + KEEP + " nyeste beholdes):");
  all.forEach((f) => console.log("  " + f + "  " + size(fs.statSync(path.join(backupDir, f)).size)));
}

try {
  const args = process.argv.slice(2);
  if (args[0] === "--check") check(args[1]);
  else if (args[0] === "--list") list();
  else if (args.length) throw new Error("Ukjent valg: " + args.join(" ") + ". Bruk ingen valg, --check <fil> eller --list.");
  else create();
} catch (e) {
  console.error("Feil: " + e.message);
  process.exit(1);
}
