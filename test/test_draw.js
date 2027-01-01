// Browser test of draw.html (decisions 143, 147, 148) with simulated pointer drags (Playwright, headless Chromium).
// Run: node test/test_draw.js [screenshot directory]. Needs rdkit/ (npm run setup). Last line "N/N passed".
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const rootDir = path.join(__dirname, '..');
const shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
const Scene = require('../src/scene.js');
const Export = require('../src/export.js');
const { run } = require('../tools/measure_draw.js');
const UNIT = 34;

const crypto = require('crypto');
const CODE = 'local-draw-code';
const LABEL = crypto.createHash('sha256').update(CODE).digest('hex').slice(0, 8);
// a code that is a first name (decision 160): listed in `names`, the page shows it as the name of the person
const NAME = 'testname';
const NAME_LABEL = crypto.createHash('sha256').update(NAME).digest('hex').slice(0, 8);
// a first name given as an alias of the code CODE, which is not a name (decision 165): same label as CODE
const ALIAS = 'aliasname';
const posts = []; // bodies received by the stand-in for the Worker
let failPosts = false, withWorker = true, expect500 = false;

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/data/config.json') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ worker: withWorker ? 'http://localhost:' + server.address().port : null, site: 'mechpilot' }));
  }
  if (url === '/data/testers.json') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ sha256: [CODE, NAME].map((c) => crypto.createHash('sha256').update(c).digest('hex')), short: [], names: [NAME_LABEL], aliases: { [crypto.createHash('sha256').update(ALIAS).digest('hex')]: LABEL } }));
  }
  if (url === '/mech_entries' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (failPosts) { res.writeHead(500); return res.end(); }
      posts.push(JSON.parse(body));
      res.writeHead(201, { 'content-type': 'application/json' });
      res.end('{}');
    });
    return;
  }
  const file = path.join(rootDir, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(rootDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

let passed = 0, total = 0;
async function test(name, fn) {
  total += 1;
  try { await fn(); passed += 1; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.message)); }
}
const eq = (a, b, what) => { if (a !== b) throw new Error(what + ': ' + JSON.stringify(a) + ' instead of ' + JSON.stringify(b)); };

// strokes [[[x, y], ...], ...] in scene units drawn in a canvas, moved so that they sit at (left, top) px of it
async function drawIn(page, id, strokes, left, top) {
  const box = await page.locator('#' + id).boundingBox();
  const xs = [].concat(...strokes.map((st) => st.map((p) => p[0]))), ys = [].concat(...strokes.map((st) => st.map((p) => p[1])));
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  for (const st of strokes) {
    const at = (p) => [box.x + left + (p[0] - x0) * UNIT, box.y + top + (p[1] - y0) * UNIT];
    await page.mouse.move(...at(st[0]));
    await page.mouse.down();
    for (const p of st.slice(1)) await page.mouse.move(...at(p));
    await page.mouse.up();
  }
}

(async () => {
  const initRDKit = require('@rdkit/rdkit');
  const R = await initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
  // drawings of the fixtures that the recognizer reads as the structure asked. The strokes are drawn with the mouse,
  // whose points fall on whole pixels, so a drawing at the limit can be read otherwise on the page: the test takes the
  // first of these drawings that the page reads as asked.
  const rows = run(R, { n: 5, max: 0.19, learn: false });
  const picks = rows.filter((r) => r.builtin && !r.h).slice(0, 8);
  const fixture = (r) => JSON.parse(fs.readFileSync(path.join(rootDir, 'test', 'fixtures', r.file), 'utf8')).letters.find((e) => e.n === r.n);
  let drawing = fixture(picks[0]), want = Scene.canonicalSmiles(R, drawing.target);

  await new Promise((r) => server.listen(0, r));
  const url = 'http://localhost:' + server.address().port + '/draw.html';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !(expect500 && /status of 500/.test(m.text()))) errors.push(m.text()); });
  const state = () => page.evaluate(() => window.__draw.state());
  const ready = () => page.waitForFunction(() => window.__draw && document.querySelector('#target svg, #target:not(:empty)'));

  await test('the page loads and shows a structure of a past problem to draw', async () => {
    await page.goto(url);
    await ready();
    const s = await state();
    if (!s.target || !s.target.smiles) throw new Error('no structure');
    eq(s.tester, null, 'no tester without a code');
    eq(await page.locator('#gate').isVisible(), true, 'field for the tester code');
    eq((await page.locator('#rec-note').textContent()).includes('Nothing is recorded'), true, 'nothing recorded without a code');
    eq((await page.locator('#who').textContent()).includes('No tester signed in'), true, 'bar: no tester signed in');
    eq(await page.locator('#switch').isVisible(), false, 'no switch without a tester');
    eq(await page.locator('#target svg').count(), 1, 'picture of the structure');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('guide (page 0.15.0, decision 164): linked in a new tab, built from the current page, its pictures present', async () => {
    const link = page.locator('#guide a');
    eq(await link.getAttribute('href'), 'draw_guide/index.html', 'link to the guide');
    eq(await link.getAttribute('target'), '_blank', 'guide opened in a new tab, so that a drawing in progress is kept');
    const PAGE = fs.readFileSync(path.join(rootDir, 'draw.html'), 'utf8').match(/const PAGE = '([^']+)'/)[1];
    const guide = fs.readFileSync(path.join(rootDir, 'draw_guide', 'index.html'), 'utf8');
    if (!guide.includes('built by tools/draw_guide.js from draw.html ' + PAGE + ';')) throw new Error('the guide is not of page ' + PAGE + ': run node tools/draw_guide.js');
    for (const img of guide.match(/src="[^"]+\.png"/g) || []) {
      const file = img.slice(5, -1);
      if (!fs.existsSync(path.join(rootDir, 'draw_guide', file))) throw new Error('picture missing: draw_guide/' + file);
    }
    eq((guide.match(/src="[^"]+\.png"/g) || []).length, 3, 'three pictures');
    const r = await page.request.get(url.replace('draw.html', 'draw_guide/index.html'));
    eq(r.status(), 200, 'guide served beside the page');
  });

  await test('choice of the structure (page 0.14.0): one menu, 4 to 15 atoms; elements balanced (S included, oxygen less), few repeats, about three in ten with two different elements', async () => {
    eq(await page.locator('#size option').count(), 2, 'one menu: a structure shown, or free drawing');
    const r = await page.evaluate(() => {
      const { pick, all } = window.__draw;
      let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
      const pool = all.filter((s) => s.atoms >= 4 && s.atoms <= 15), letters = {}; let two = 0, most = 0, distinct = 0;
      const R = 40, N = 150;
      for (let k = 0; k < R; k++) {
        const seen = {};
        for (let i = 0; i < N; i++) {
          const t = pick(pool, rnd, seen); seen[t.smiles] = (seen[t.smiles] || 0) + 1; if (t.els.length === 2) two += 1;
          for (const x of t.smiles.match(/Cl|Br|Si|[BNOSPFI]|[nos]/g) || []) { const e = x.length === 1 ? x.toUpperCase() : x; letters[e] = (letters[e] || 0) + 1 / R; }
        }
        most = Math.max(most, ...Object.values(seen)); distinct += Object.keys(seen).length / R;
      }
      return { two: two / R / N, letters, most, distinct };
    });
    if (r.two < 0.25 || r.two > 0.36) throw new Error('share with two different elements ' + r.two);
    for (const e of ['N', 'O', 'S', 'P', 'Si', 'B', 'F', 'Cl', 'Br', 'I']) if (!(r.letters[e] >= 11)) throw new Error(e + ' written ' + Math.round(r.letters[e] || 0) + ' times in 150 structures');
    if (r.letters.O > 205) throw new Error('oxygen written ' + Math.round(r.letters.O) + ' times in 150 structures (230 before)');
    if (r.most > 7) throw new Error('a structure offered ' + r.most + ' times in 150');
    if (r.distinct < 105) throw new Error('different structures in 150: ' + r.distinct);
    for (let i = 0; i < 12; i++) { const atoms = await page.evaluate(() => { document.getElementById('next').click(); return window.__draw.state().target.atoms; }); if (atoms > 15) throw new Error('structure of ' + atoms + ' atoms offered'); }
  });

  await test('the writing rules are opened and accepted before the first drawing; the acceptance is kept in the browser', async () => {
    eq(await page.locator('#draw').isVisible(), false, 'drawing section before the rules are accepted');
    eq(await page.locator('#rules-ok').isDisabled(), true, 'the rules cannot be accepted before they are opened');
    await page.click('#rules-box summary');
    eq(await page.locator('#rules li').count(), 4, 'rules shown');
    eq(await page.locator('#rules li').first().isVisible(), true, 'rules open');
    await page.click('#rules-ok');
    eq(await page.locator('#draw').isVisible(), true, 'drawing section once accepted');
    eq(await page.locator('#rules-ask').isVisible(), false, 'no question once accepted');
    await page.reload();
    await ready();
    eq((await state()).accepted, true, 'acceptance kept after a reload');
    eq(await page.locator('#pad').isVisible(), true, 'drawing area after a reload');
    await page.evaluate(() => localStorage.setItem('curlydraw:rules:-', '0'));
    await page.reload();
    await ready();
    eq(await page.locator('#draw').isVisible(), false, 'asked again when the version of the rules changed');
    await page.click('#rules-box summary');
    await page.click('#rules-ok');
  });

  await test('no letters step; a free drawing is read as the structure of the fixture; files for ChemDraw, molfile, SMILES; without a code nothing is sent', async () => {
    eq(await page.locator('#enrol, #write, #symbols').count(), 0, 'letters step');
    await page.selectOption('#size', 'free');
    let s = null;
    for (const r of picks) {
      drawing = fixture(r); want = Scene.canonicalSmiles(R, drawing.target);
      await page.click('#clear');
      await drawIn(page, 'pad', drawing.strokes, 60, 60);
      await page.click('#go');
      s = await state();
      if (s.result && s.result.smiles === want) break;
    }
    eq(s.result && s.result.smiles, want, 'SMILES read');
    if (!/V2000/.test(s.result.molfile)) throw new Error('no molfile');
    if (!/<CDXML[\s\S]*<\/CDXML>/.test(s.result.cdxml)) throw new Error('no CDXML');
    eq(Export.parseMolfile(s.result.molfile).atoms.length, (s.result.cdxml.match(/<n /g) || []).length, 'atoms of the CDXML');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dl-cdxml')]);
    eq(dl.suggestedFilename(), 'structure.cdxml', 'file name');
    eq(await page.locator('#mistake').isVisible(), false, 'no button when nothing is recorded');
    await page.waitForTimeout(200);
    eq(posts.length, 0, 'entries sent without a tester code');
  });

  await test('with a tester code each reading is recorded: structure asked, strokes, reading; the button marks the drawing as a mistake of the person', async () => {
    await page.fill('#code', 'wrong-code');
    await page.click('#code-go');
    eq((await state()).tester, null, 'a wrong code is refused');
    await page.fill('#code', CODE);
    await page.click('#code-go');
    eq((await state()).tester, LABEL, 'tester label');
    eq(await page.locator('#gate').isVisible(), false, 'code field hidden');
    eq((await page.locator('#who').textContent()).replace(/\s+/g, ' ').includes('Drawing as tester ' + LABEL), true, 'bar: the label of a code that is not a name');
    // the writing rules are accepted per tester (page 0.12.0): accepted without a code, asked again for this tester
    eq(await page.locator('#draw').isVisible(), false, 'rules asked again for the tester');
    eq(await page.locator('#rules-ok').isDisabled(), true, 'the rules are opened again first');
    await page.click('#rules-box summary');
    await page.click('#rules-ok');
    eq(await page.locator('#draw').isVisible(), true, 'drawing section once this tester accepted the rules');
    eq(await page.locator('#mistake').isVisible(), false, 'no button before a reading');
    await page.click('#clear');
    await drawIn(page, 'pad', drawing.strokes, 60, 60);
    failPosts = true; expect500 = true;
    await page.click('#go');
    await page.waitForFunction(() => /Not recorded yet/.test(document.getElementById('rec-state').textContent));
    failPosts = false;
    await page.click('#go');
    await page.waitForFunction((label) => document.getElementById('rec-state').textContent === 'Recorded for tester ' + label + '.', LABEL);
    eq(posts.length, 2, 'entries stored (the one that failed is sent again)');
    const b = posts[1];
    eq([b.site, b.visitor, b.kind, b.task].join(' '), 'mechpilot ' + LABEL + ' drawing draw', 'row');
    if (!/^[0-9a-f-]{36}$/.test(b.session)) throw new Error('session ' + b.session);
    eq(posts[0].seq + ' ' + posts[1].seq, '0 1', 'entry numbers');
    eq(b.payload.page, 'draw', 'page of the entry');
    eq(b.payload.asked, null, 'free drawing: nothing asked');
    eq(b.payload.strokes.length, drawing.strokes.length, 'strokes');
    eq(Object.keys(b.payload.strokes[0]).sort().join(','), 'pointerType,points', 'stroke fields (no timing, no pressure)');
    eq(typeof b.payload.read.smiles, 'string', 'reading');
    eq(b.payload.read.match, null, 'free drawing: no comparison');
    eq(b.payload.target, undefined, 'no field of the test page');
    eq(b.payload.shouldRead, true, 'a drawing counts as one to be read unless marked (page 0.17.0)');
    eq(b.payload.flagged, undefined, 'no mark "reading incorrect" any more');
    eq((await page.locator('#mistake').textContent()).trim(), "I've made a mistake", 'label of the button');
    eq(await page.locator('#mistake').isVisible(), true, 'button after a reading');
    // a stroke added after the reading is not part of the entry marked: the mark concerns the drawing that was read
    await drawIn(page, 'pad', [[[0, 0], [1, 0.2]]], 500, 300);
    await page.click('#mistake');
    await page.waitForFunction(() => document.getElementById('mistake').getAttribute('aria-pressed') === 'true');
    await page.waitForTimeout(200);
    eq(posts.length, 3, 'the entry is stored again');
    eq(posts[2].seq + ' ' + posts[2].payload.shouldRead, '1 false', 'same entry, marked as a mistake');
    eq(JSON.stringify(posts[2].payload.strokes), JSON.stringify(posts[1].payload.strokes), 'the entry marked holds the drawing that was read');
    eq(JSON.stringify(posts[2].payload.read), JSON.stringify(posts[1].payload.read), 'and its reading');
    await page.click('#mistake');
    await page.waitForTimeout(200);
    eq(posts[3].seq + ' ' + posts[3].payload.shouldRead, '1 true', 'the mark is taken back');
    eq(await page.locator('#again').isVisible(), true, 'button to draw again after a reading');
    await page.click('#again');
    const after = await page.evaluate(() => ({ n: window.__draw.pad.strokes.length, out: document.getElementById('out').hidden, read: document.getElementById('read').textContent }));
    eq(after.n + ' ' + after.out + ' ' + JSON.stringify(after.read), '0 true ""', 'blank drawing area, reading removed');
    eq(await page.locator('#mistake').isVisible(), false, 'no button once the drawing is started again');
    eq(await page.locator('#again').isVisible(), false, 'no button to draw again on a blank area');
    await page.waitForTimeout(200);
    eq(posts.length, 4, 'drawing again sends nothing and leaves the entries as stored');
  });

  await test('a structure asked that is drawn: the structure asked, the reading and the comparison are recorded; the code stays after a reload; no letter is kept', async () => {
    // the structure asked is set to the one of the fixture drawing through the list the page loads
    await page.route('**/data/draw_structures.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ structures: [{ smiles: want, atoms: 5 }, { smiles: want, atoms: 5 }] }) }));
    await page.reload();
    await ready();
    eq((await state()).tester, LABEL, 'the code is kept after a reload');
    await drawIn(page, 'pad', drawing.strokes, 60, 60);
    await page.click('#go');
    eq((await page.locator('#verdict').textContent()).trim(), 'Read as the structure asked.', 'verdict');
    eq(await page.evaluate(() => { const v = document.getElementById('verdict').getBoundingClientRect(), r = document.getElementById('read').getBoundingClientRect(); return v.top >= r.bottom - 1 && v.left >= r.left - 1 && v.right <= r.right + 1; }), true, 'the verdict is below the structure read');
    await page.waitForFunction((label) => document.getElementById('rec-state').textContent === 'Recorded for tester ' + label + '.', LABEL);
    const lastPost = posts[posts.length - 1];
    eq(lastPost.payload.asked.smiles + ' ' + lastPost.payload.read.smiles + ' ' + lastPost.payload.read.match, want + ' ' + want + ' true', 'structure asked, reading, comparison');
    eq(Object.keys(lastPost.payload.versions).sort().join(','), 'draw,letters,recognize,rules,templates', 'versions of the entry');
    if (!(lastPost.payload.versions.templates > 500)) throw new Error('letter templates not loaded: ' + lastPost.payload.versions.templates);
    eq(await page.evaluate(() => localStorage.getItem('curlydraw:letters')), null, 'letters kept in the browser');
    if (shots) await page.screenshot({ path: path.join(shots, 'draw.png'), fullPage: true });
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('a drawing of 2026-12-11 marked as read incorrectly (N in three strokes, read as B) is read as asked with the letter templates', async () => {
    const e = JSON.parse(fs.readFileSync(path.join(rootDir, 'test', 'fixtures', 'draw_2026-12-11.json'), 'utf8')).entries.find((x) => x.asked === 'CC(C)=N' && x.read === 'B=C(C)C');
    await page.selectOption('#size', 'free');
    await drawIn(page, 'pad', e.strokes, 60, 60);
    await page.click('#go');
    const s = await state();
    eq(s.result && s.result.smiles, Scene.canonicalSmiles(R, e.asked), 'SMILES read');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('writing rules: their version is recorded; a plus in a circle beside the N gives the charged atom', async () => {
    const e = JSON.parse(fs.readFileSync(path.join(rootDir, 'test', 'fixtures', 'draw_2026-12-11.json'), 'utf8')).entries.find((x) => x.n === 14);
    await page.click('#clear');
    await drawIn(page, 'pad', e.strokes, 60, 120);
    await page.click('#go');
    eq((await state()).result.smiles, 'CC(C)=N', 'reading without a sign');
    // a free place beside the N, found from the strokes on the page
    const spot = await page.evaluate(() => {
      const st = window.__draw.pad.strokes, lab = window.__draw.state().last.read.labels.find((l) => l.el === 'N');
      const pts = [].concat(...lab.ink.map((i) => st[i]));
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
      for (let k = 0; k < 16; k++) { const x = cx + 1.25 * Math.cos(k * Math.PI / 8), y = cy + 1.25 * Math.sin(k * Math.PI / 8); if (!st.some((t) => t.some((p) => Math.hypot(p.x - x, p.y - y) < 0.65))) return { x, y }; }
      return null;
    });
    if (!spot) throw new Error('no free place beside the N');
    const box = await page.locator('#pad').boundingBox();
    const px = (x, y) => [box.x + x * UNIT, box.y + y * UNIT];
    const drag = async (pts) => { await page.mouse.move(...px(...pts[0])); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(...px(...p)); await page.mouse.up(); };
    const ring = []; for (let k = 0; k <= 30; k++) ring.push([spot.x + 0.35 * Math.cos(k * Math.PI / 15), spot.y + 0.35 * Math.sin(k * Math.PI / 15)]);
    await drag(ring);
    await drag([[spot.x - 0.22, spot.y], [spot.x, spot.y], [spot.x + 0.22, spot.y]]);
    await drag([[spot.x, spot.y - 0.22], [spot.x, spot.y], [spot.x, spot.y + 0.22]]);
    await page.click('#go');
    const s = await state();
    eq(s.result && s.result.smiles, 'CC(C)=[NH2+]', 'reading with the circled plus');
    eq(s.last.read.circled.length + ' ' + s.last.read.circled[0].q, '1 1', 'circled sign recorded');
    eq(s.last.versions.rules, 1, 'version of the rules recorded');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('a shared device (page 0.12.0): the name of the person signed in is shown; "Switch tester" hands over; each entry stays under the person who drew it', async () => {
    // the drawing of the fixture as a free drawing, so that every reading gives an entry
    await page.selectOption('#size', 'free');
    const readOne = async () => { await page.click('#clear'); await drawIn(page, 'pad', drawing.strokes, 60, 60); await page.click('#go'); };
    const n0 = posts.length;
    // switch: the code kept in the browser is removed and the bar says that nobody is signed in
    await page.click('#switch');
    eq((await state()).tester, null, 'no tester after the switch');
    eq(await page.evaluate(() => localStorage.getItem('curly:code')), null, 'code removed from the browser');
    eq((await page.locator('#who').textContent()).includes('No tester signed in'), true, 'bar after the switch');
    eq(await page.locator('#gate').isVisible(), true, 'code field after the switch');
    eq(await page.locator('#switch').isVisible(), false, 'no switch without a tester');
    // a code that is a first name, typed with a capital: its name is shown and its rules are asked
    await page.fill('#code', 'Testname');
    await page.click('#code-go');
    eq((await state()).tester, NAME_LABEL, 'label of the name code');
    eq((await page.locator('#who-name').textContent()), 'Testname', 'name shown in the bar');
    eq(await page.locator('#who').evaluate((e) => getComputedStyle(e).position), 'sticky', 'the bar stays in view');
    eq(await page.locator('#draw').isVisible(), false, 'rules asked for the new person');
    await page.click('#rules-box summary');
    await page.click('#rules-ok');
    await readOne();
    await page.waitForFunction(() => document.getElementById('rec-state').textContent === 'Recorded for Testname.');
    const mine = posts[posts.length - 1];
    eq(mine.visitor + ' ' + mine.payload.tester + ' ' + mine.seq, NAME_LABEL + ' ' + NAME_LABEL + ' 0', 'entry under the name code, numbers from 0');
    eq(posts.slice(n0).every((b) => b.visitor === NAME_LABEL), true, 'nothing sent under another label');
    if (shots) await page.screenshot({ path: path.join(shots, 'draw-tester.png') });
    // an entry that cannot be sent before the switch is sent later under the person who drew it
    failPosts = true; expect500 = true;
    await readOne();
    await page.waitForFunction(() => /Not recorded yet/.test(document.getElementById('rec-state').textContent));
    const heldSeq = (await page.evaluate(() => window.__draw.state().last)).seq;
    await page.click('#switch');
    await page.waitForFunction(() => /Not recorded yet \(1\)/.test(document.getElementById('rec-state').textContent));
    failPosts = false;
    await page.fill('#code', CODE);
    await page.click('#code-go');
    eq((await state()).accepted, true, 'rules accepted earlier by this tester on this device');
    await readOne();
    await page.waitForFunction((label) => document.getElementById('rec-state').textContent === 'Recorded for tester ' + label + '.', LABEL);
    const late = posts.find((b) => b.visitor === NAME_LABEL && b.seq === heldSeq);
    if (!late) throw new Error('the entry held back was not sent under the name code');
    const now = posts[posts.length - 1];
    eq(now.visitor + ' ' + now.seq, LABEL + ' 0', 'next entry under the next tester, numbers from 0');
    if (now.session === late.session) throw new Error('same session for two testers');
    eq(late.session, mine.session, 'the entry held back keeps its session');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('a tester whose code is a number may sign in with the first name given as an alias (page 0.16.0, decision 165): the name is shown, the entries keep the label of the code', async () => {
    await page.click('#switch');
    await page.fill('#code', 'Aliasname');
    await page.click('#code-go');
    eq((await state()).tester, LABEL, 'label of the code');
    eq(await page.locator('#who-name').textContent(), 'Aliasname', 'name shown in the bar');
    eq((await state()).accepted, true, 'rules accepted under the same label');
    await page.click('#clear');
    await drawIn(page, 'pad', drawing.strokes, 60, 60);
    await page.click('#go');
    await page.waitForFunction(() => document.getElementById('rec-state').textContent === 'Recorded for Aliasname.');
    const b = posts[posts.length - 1];
    eq(b.visitor + ' ' + b.payload.tester, LABEL + ' ' + LABEL, 'entry under the label of the code');
    eq(await page.evaluate(() => localStorage.getItem('curly:code')), ALIAS, 'the name is kept as the code of this browser');
    await page.reload();
    await ready();
    eq(await page.locator('#who-name').textContent(), 'Aliasname', 'name shown after a reload');
    await page.selectOption('#size', 'free');   // the list served by an earlier test holds one structure only
    // the code itself still works and shows the label
    await page.click('#switch');
    await page.fill('#code', CODE);
    await page.click('#code-go');
    eq((await page.locator('#who-name').textContent()) + ' ' + (await state()).tester, 'tester ' + LABEL + ' ' + LABEL, 'the code shows the label');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('pen drawings (page 0.18.0, decision 168): a touch draws nothing once a pen has drawn, touch strokes made before are removed, a second pointer does not take over a stroke', async () => {
    await page.click('#clear');
    // a stroke of one pointer: down, moves, up (synthetic pointer events with their type and id)
    const stroke = (type, id, pts, opts = {}) => page.evaluate(([type, id, pts, opts]) => {
      const c = document.getElementById('pad'), r = c.getBoundingClientRect();
      const ev = (name, p) => c.dispatchEvent(new PointerEvent(name, { pointerId: id, pointerType: type, isPrimary: true, button: 0, buttons: name === 'pointerup' ? 0 : 1, clientX: r.left + p[0], clientY: r.top + p[1], bubbles: true, cancelable: true }));
      if (!opts.noDown) ev('pointerdown', pts[0]);
      for (const p of pts.slice(1)) ev('pointermove', p);
      if (!opts.noUp) ev('pointerup', pts[pts.length - 1]);
    }, [type, id, pts, opts]);
    const types = () => page.evaluate(() => window.__draw.pad.strokes.map((s) => s.pointerType + ':' + s.length));
    await stroke('touch', 21, [[100, 100], [101, 100]]);
    eq((await types()).join(' '), 'touch:1', 'before any pen, a touch draws (a drawing made with a finger)');
    // the pen comes down: the touch stroke made before is removed; a touch during the pen stroke is ignored
    await stroke('pen', 22, [[200, 100], [260, 100]], { noUp: true });
    await stroke('touch', 23, [[300, 300], [320, 330]]);
    await stroke('pen', 22, [[260, 100], [300, 120]], { noDown: true });
    eq((await types()).join(' '), 'pen:3', 'one pen stroke with its own points only');
    await stroke('touch', 24, [[100, 300], [140, 300]]);
    eq((await types()).join(' '), 'pen:3', 'after the pen, a touch draws nothing');
    await stroke('mouse', 25, [[100, 200], [160, 200]]);
    eq((await types()).join(' '), 'pen:3 mouse:2', 'a mouse still draws');
    await page.click('#clear');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('pen fix test (page 0.19.0, decision 170): with #pen=fix, points handed over again are left out and counted in the entry; without the option nothing changes', async () => {
    // a pen stroke whose moves hand over the points of the move before again (groups of 4), as on the iPad of decision 169;
    // points made one by one so that their time stamps increase; returns the stroke as the page keeps it
    const overlapStroke = (pg) => pg.evaluate(async () => {
      const c = document.getElementById('pad'), box = c.getBoundingClientRect();
      const wait = () => new Promise((res) => setTimeout(res, 2));
      const mk = (name, x, y, co) => new PointerEvent(name, { pointerId: 41, pointerType: 'pen', isPrimary: true, button: 0, buttons: name === 'pointerup' ? 0 : 1, clientX: box.left + x, clientY: box.top + y, bubbles: true, cancelable: true, coalescedEvents: co || [] });
      c.dispatchEvent(mk('pointerdown', 60, 80));
      let prev = [];
      for (let g = 0; g < 6; g++) {
        const fresh = [];
        for (let k = 1; k <= 4; k++) { await wait(); fresh.push(mk('pointermove', 60 + (g * 4 + k) * 8, 80)); }
        c.dispatchEvent(mk('pointermove', fresh[3].clientX - box.left, 80, prev.concat(fresh)));
        prev = fresh;
      }
      c.dispatchEvent(mk('pointerup', 60 + 24 * 8, 80));
      const st = window.__draw.pad.strokes[window.__draw.pad.strokes.length - 1];
      return { n: st.length, back: st.filter((p, j) => j && p.x < st[j - 1].x).length, received: st.received, older: st.older, cleaned: st.cleaned };
    });
    await page.click('#clear');
    const off = await overlapStroke(page);
    eq(off.back > 0 && off.received === undefined, true, 'without the option the points handed over again are kept: ' + JSON.stringify(off));
    await page.click('#clear');
    const fix = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
    const fErrors = [];
    fix.on('pageerror', (e) => fErrors.push(String(e)));
    await fix.goto(url + '#t=' + CODE + '&pen=fix');
    await fix.waitForFunction(() => window.__draw && document.querySelector('#target svg, #target:not(:empty)'));
    eq((await fix.locator('#v').textContent()).includes('pen fix test'), true, 'the page line says the fix is on');
    eq(await fix.evaluate(() => location.hash), '#pen=fix', 'the code leaves the address, the option stays');
    await fix.click('#rules-box summary');
    await fix.click('#rules-ok');
    const on = await overlapStroke(fix);
    eq([on.n, on.back, on.received, on.older, on.cleaned].join(' '), '25 0 44 15 0', 'points, jumps back, received, older left out (the repeat of the last point has its time stamp and is left out by the 1 px rule), cleaned');
    await fix.click('#go');
    await fix.waitForFunction(() => window.__draw.state().last);
    eq(JSON.stringify(await fix.evaluate(() => window.__draw.state().last.penFix)), '{"received":44,"older":15,"cleaned":0}', 'counts recorded with the entry');
    eq(fErrors.length, 0, 'page errors ' + fErrors.join('; '));
    await fix.close();
  });

  await test('pen check page (draw_diag.html, decision 169): finds pen points handed over twice, compares the ways of taking them, sends nothing', async () => {
    const diag = await browser.newPage({ viewport: { width: 900, height: 1200 } });
    const dErrors = [], requests = [];
    diag.on('pageerror', (e) => dErrors.push(String(e)));
    diag.on('request', (r) => { if (r.method() !== 'GET') requests.push(r.url()); });
    await diag.goto('http://localhost:' + server.address().port + '/draw_diag.html');
    await diag.waitForFunction(() => window.__diag);
    // a pen stroke as on the iPad of decision 169: each move hands over the points of the move before again (groups of
    // 4), a pen stroke handed over once, a touch stroke; points made one by one so that their time stamps increase
    const r = await diag.evaluate(async () => {
      const c = document.getElementById('pad'), box = c.getBoundingClientRect();
      const wait = () => new Promise((res) => setTimeout(res, 2));
      const mk = (name, id, type, x, y, co) => new PointerEvent(name, { pointerId: id, pointerType: type, button: 0, buttons: 1, clientX: box.left + x, clientY: box.top + y, bubbles: true, cancelable: true, coalescedEvents: co || [] });
      async function stroke(id, type, y, overlap) {
        c.dispatchEvent(mk('pointerdown', id, type, 40, y));
        let prev = [];
        for (let g = 0; g < 8; g++) {
          const fresh = [];
          for (let k = 1; k <= 4; k++) { await wait(); const x = 40 + (g * 4 + k) * 8; fresh.push(mk('pointermove', id, type, x, y)); }
          const list = overlap ? prev.concat(fresh) : fresh;
          const last = fresh[fresh.length - 1];
          c.dispatchEvent(mk('pointermove', id, type, last.clientX - box.left, y, list));
          prev = fresh;
        }
        c.dispatchEvent(mk('pointerup', id, type, 40 + 32 * 8, y));
      }
      await stroke(31, 'pen', 60, true);
      await stroke(32, 'pen', 140, false);
      await stroke(33, 'touch', 220, false);
      const rep = window.__diag.report();
      return { pens: rep.pens, bad: rep.bad, old: rep.old, fixedTime: rep.fixedTime, fixedPos: rep.fixedPos, text: rep.text, verdict: document.getElementById('verdict').textContent };
    });
    eq([r.pens, r.bad, r.old, r.fixedTime, r.fixedPos].join(' '), '2 1 1 1 1', 'pen strokes, with points twice, as pages 0.16.0 and 0.17.0, corrected by time stamp and by position');
    eq(/Pen points arrive twice on this device: 1 of 2 pen strokes/.test(r.verdict), true, 'verdict shown: ' + r.verdict);
    eq(/Stroke 1 \(pen\).*received again: by time stamp 21 \(35 %\), by position 28 \(47 %\)/.test(r.text), true, 'points received again counted by time stamp: ' + r.text.split('\n')[4]);
    eq(/Stroke 3 \(touch\)/.test(r.text), true, 'touch stroke listed');
    eq(/Browser: /.test(r.text), true, 'browser named in the result');
    eq(requests.length, 0, 'nothing sent');
    eq(dErrors.length, 0, 'page errors ' + dErrors.join('; '));
    await diag.close();
  });

  await browser.close();
  server.close();
  console.log(passed + '/' + total + ' passed');
  process.exit(passed === total ? 0 : 1);
})();
