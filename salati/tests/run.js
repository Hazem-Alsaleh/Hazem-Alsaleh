// Runs the whole test suite: the unit tests (Node only) and the browser tests (Playwright + Chromium),
// against web/ served by tests/server.js on a free port. Exit code 0 only if every test passed.
//   npm test                  all tests
//   npm test -- automiss tt   only the tests whose file name contains one of these words
// Screenshots and other output go to tests/out/ (not kept in git).
const {spawn} = require('child_process'), fs = require('fs'), path = require('path');
const {start} = require('./server');

const DIR = __dirname, OUT = path.join(DIR, 'out');
const pick = process.argv.slice(2);
const list = d => fs.readdirSync(path.join(DIR, d)).filter(f => f.endsWith('.test.js')).sort().map(f => path.join(d, f));
const tests = [...list('unit'), ...list('e2e')].filter(f => !pick.length || pick.some(w => f.includes(w)));

// A test fails if it exits with an error, prints FAIL, or prints a non-empty list of page errors ("errors [ 'x' ]").
const failed = (code, out) => code !== 0 || /\bFAIL(ED)?\b/.test(out) || /\berrors:?\s*\[\s*[^\]\s]/i.test(out);

function run(file, env){
  return new Promise(done => {
    const t0 = Date.now();
    const ch = spawn(process.execPath, [path.join(DIR, file), OUT], {cwd: OUT, env, stdio: ['ignore', 'pipe', 'pipe']});
    let out = '';
    ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { out += d; });
    const timer = setTimeout(() => { out += '\nFAIL: timed out after 7 minutes'; ch.kill('SIGKILL'); }, 7 * 60000);
    ch.on('close', code => { clearTimeout(timer); done({file, code, out, s: ((Date.now() - t0) / 1000).toFixed(1)}); });
  });
}

(async () => {
  if (!tests.length) { console.log('no tests match', pick.join(' ')); process.exit(1); }
  fs.mkdirSync(path.join(OUT, 'out'), {recursive: true});
  const server = await start(0);
  const env = Object.assign({}, process.env, {SALATI_BASE: `http://localhost:${server.address().port}/`, SALATI_FIXTURES: path.join(DIR, 'fixtures') + path.sep});
  const bad = [];
  for (const f of tests) {
    const r = await run(f, env);
    const ko = failed(r.code, r.out);
    console.log(`${ko ? 'FAIL' : 'ok  '} ${f} (${r.s} s)`);
    if (ko) { bad.push(f); console.log(r.out.split('\n').filter(l => /FAIL|rror|✗|expected/i.test(l)).slice(0, 15).map(l => '     ' + l).join('\n') || r.out.slice(-1500)); }
    if (process.env.VERBOSE) console.log(r.out);
  }
  server.close();
  console.log(`\n${tests.length - bad.length} of ${tests.length} test files passed` + (bad.length ? `; failed: ${bad.join(', ')}` : ''));
  process.exit(bad.length ? 1 : 0);
})();
