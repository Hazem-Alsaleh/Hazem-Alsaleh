"use strict";
/* Sikkerhetskopien: lager arkiv, tar ikke med innlogginger, kontrollerer kopien og beholder bare de nyeste. */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "backup.js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "backup-test-"));
const dirs = { DATA_DIR: path.join(tmp, "data"), UPLOADS_DIR: path.join(tmp, "uploads"), BACKUP_DIR: path.join(tmp, "backups") };
const run = (args, extra) => spawnSync(process.execPath, [SCRIPT].concat(args || []), {
  env: Object.assign({}, process.env, dirs, { BACKUP_KEEP: "2" }, extra || {}), encoding: "utf8"
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test("backup archives data and uploads, without sessions", () => {
  fs.mkdirSync(dirs.DATA_DIR); fs.mkdirSync(dirs.UPLOADS_DIR);
  const img = "uploads/" + "a".repeat(24) + ".jpg";
  fs.writeFileSync(path.join(dirs.DATA_DIR, "listings.json"), JSON.stringify([{ id: 1, images: [img, "uploads/" + "b".repeat(24) + ".jpg"] }]));
  fs.writeFileSync(path.join(dirs.DATA_DIR, "users.json"), JSON.stringify([{ id: 1, username: "admin" }]));
  fs.writeFileSync(path.join(dirs.DATA_DIR, "sessions.json"), JSON.stringify([{ token: "secret-session" }]));
  fs.writeFileSync(path.join(tmp, img), "jpeg");
  const r = run();
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /boliger 1/);
  const files = fs.readdirSync(dirs.BACKUP_DIR);
  assert.strictEqual(files.length, 1, "no temporary files left behind");
  const archive = path.join(dirs.BACKUP_DIR, files[0]);
  assert.strictEqual(fs.statSync(archive).mode & 0o077, 0, "only the owner can read the backup");
  const entries = execFileSync("tar", ["-tzf", archive], { encoding: "utf8" });
  assert.match(entries, /data\/listings\.json/);
  assert.match(entries, /uploads\/a{24}\.jpg/);
  assert.ok(!/sessions\.json/.test(entries), "logins are not backed up");

  const c = run(["--check", archive]);
  assert.strictEqual(c.status, 0, c.stderr);
  assert.match(c.stdout, /Kopien er hel/);
  assert.match(c.stdout, /1 bilder som boligene viser til, finnes ikke/);
});

test("old backups are removed and a damaged backup is reported", async () => {
  await sleep(1100); assert.strictEqual(run().status, 0);
  await sleep(1100); assert.strictEqual(run().status, 0);
  const files = fs.readdirSync(dirs.BACKUP_DIR).filter((f) => f.endsWith(".tar.gz"));
  assert.strictEqual(files.length, 2, "keeps BACKUP_KEEP copies");
  const broken = path.join(tmp, "broken.tar.gz");
  fs.writeFileSync(broken, "not a tar file");
  const c = run(["--check", broken]);
  assert.notStrictEqual(c.status, 0);
  const bad = run([], { DATA_DIR: path.join(tmp, "missing") });
  assert.notStrictEqual(bad.status, 0);
  assert.match(bad.stderr, /Fant ikke datamappen/);
});
