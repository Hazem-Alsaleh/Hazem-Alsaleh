"use strict";
/*
 * Felles for serveren og skriptene: leser real-estate/.env og finner mappene for data, bilder og sikkerhetskopier.
 * Variabler som allerede er satt i miljøet, overstyres ikke.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");

function loadEnv() {
  const envFile = path.join(ROOT, ".env");
  if (!fs.existsSync(envFile)) return;
  fs.readFileSync(envFile, "utf8").split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith("#")) return;
    let v = m[2];
    if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  });
}

function dirs() {
  const pick = (name, fallback) => (process.env[name] ? path.resolve(process.env[name]) : path.join(ROOT, fallback));
  return { root: ROOT, dataDir: pick("DATA_DIR", "data"), uploadsDir: pick("UPLOADS_DIR", "uploads"), backupDir: pick("BACKUP_DIR", "backups") };
}

module.exports = { ROOT, loadEnv, dirs };
