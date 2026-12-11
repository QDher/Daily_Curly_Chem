// Browser test of draw.html (decision 143) with simulated pointer drags (Playwright, headless Chromium).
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

const server = http.createServer((req, res) => {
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
  // a drawing of the fixtures that the built-in letter shapes do not read and the writer's five letters do
  const rows = run(R, { n: 5, max: 0.19, learn: false });
  const pick = rows.find((r) => r.w === 'w2' && r.el === 'Cl' && !r.h && !r.builtin && r.own);
  const letters = JSON.parse(fs.readFileSync(path.join(rootDir, 'test', 'fixtures', pick.file), 'utf8')).letters;
  const drawing = letters.find((e) => e.n === pick.n);
  const five = [];
  for (const f of ['letters_2026-12-08.json', 'letters_2026-12-10b.json']) for (const e of JSON.parse(fs.readFileSync(path.join(rootDir, 'test', 'fixtures', f), 'utf8')).letters) {
    if (e.element === 'Cl' && five.length < 5) five.push(e.strokes.slice(e.letter.start, e.letter.start + e.letter.length));
  }
  const want = Scene.canonicalSmiles(R, drawing.target);

  await new Promise((r) => server.listen(0, r));
  const url = 'http://localhost:' + server.address().port + '/draw.html';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const state = () => page.evaluate(() => window.__draw.state());
  const ready = () => page.waitForFunction(() => window.__draw && document.querySelector('#target svg, #target:not(:empty)'));

  await test('the page loads and shows a structure of a past problem to draw', async () => {
    await page.goto(url);
    await ready();
    const s = await state();
    if (!s.target || !s.target.smiles) throw new Error('no structure');
    eq(await page.locator('#target svg').count(), 1, 'picture of the structure');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await test('free drawing with the built-in letter shapes: the drawing of the fixture is read, not as the structure asked', async () => {
    await page.selectOption('#size', 'free');
    await drawIn(page, 'pad', drawing.strokes, 60, 60);
    await page.click('#go');
    const s = await state();
    if (s.result && s.result.smiles === want) throw new Error('read as asked without the writer\'s letters');
  });

  await test('a symbol read from its first letter by the built-in shapes is asked once; one that is not read is asked five times', async () => {
    // an O written as a ring is read: one letter, then the next symbol is asked
    const ring = [[]]; for (let k = 0; k <= 24; k++) ring[0].push([0.35 * Math.cos(k * Math.PI / 12), 0.4 * Math.sin(k * Math.PI / 12)]);
    await page.click('#symbols button:has-text("O")');
    await drawIn(page, 'write', ring, 90, 70);
    await page.waitForTimeout(1100);
    let s = await state();
    eq(s.letters.O, 1, 'letters of O');
    eq(s.difficult.O, false, 'O read with the built-in shapes');
    if (s.asked === 'O') throw new Error('O asked again');
    // a scribble written for Br is not read as Br: five letters are asked
    await page.click('#symbols button:has-text("Br")');
    await drawIn(page, 'write', [[[0, 0], [0.5, 0.1], [0, 0.2], [0.5, 0.3], [0, 0.4], [0.5, 0.5]]], 90, 70);
    await page.waitForTimeout(1100);
    s = await state();
    eq(s.difficult.Br, true, 'Br not read with the built-in shapes');
    eq(s.asked, 'Br', 'Br asked again');
    eq((await page.locator('#askn').textContent()).includes('1 of 5'), true, 'count of the letters asked');
  });

  await test('five letters written for Cl are kept in the browser and counted', async () => {
    for (const l of five) { await page.click('#symbols button:has-text("Cl")'); await drawIn(page, 'write', l, 90, 70); await page.waitForTimeout(1100); }
    eq((await state()).letters.Cl, 5, 'letters of Cl');
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('curlydraw:letters')).Cl.length);
    eq(kept, 5, 'letters kept');
  });

  await test('with the writer\'s letters the same drawing is read as the structure of the fixture; files for ChemDraw, molfile, SMILES', async () => {
    await page.click('#clear');
    await drawIn(page, 'pad', drawing.strokes, 60, 60);
    await page.click('#go');
    const s = await state();
    eq(s.result && s.result.smiles, want, 'SMILES read');
    if (!/V2000/.test(s.result.molfile)) throw new Error('no molfile');
    if (!/<CDXML[\s\S]*Element="17"[\s\S]*<\/CDXML>/.test(s.result.cdxml)) throw new Error('no chlorine in the CDXML');
    eq(Export.parseMolfile(s.result.molfile).atoms.length, (s.result.cdxml.match(/<n /g) || []).length, 'atoms of the CDXML');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dl-cdxml')]);
    eq(dl.suggestedFilename(), 'structure.cdxml', 'file name');
    if (shots) await page.screenshot({ path: path.join(shots, 'draw.png'), fullPage: true });
  });

  await test('iodine is asked with serifs: a single line is refused, an I with two bars is taken', async () => {
    await page.click('#symbols button:has-text("I")');
    eq((await page.locator('#hint').textContent()).includes('serifs'), true, 'hint for I');
    await drawIn(page, 'write', [[[0, 0], [0, 0.5], [0, 1]]], 110, 70);
    await page.waitForTimeout(1100);
    eq((await state()).letters.I, 0, 'a single line is not a letter of I');
    eq((await page.locator('#hint').textContent()).includes('single line'), true, 'the refusal is said');
    await drawIn(page, 'write', [[[0.2, 0], [0.2, 0.5], [0.2, 1]], [[0, 0], [0.2, 0], [0.4, 0]], [[0, 1], [0.2, 1], [0.4, 1]]], 110, 70);
    await page.waitForTimeout(1100);
    eq((await state()).letters.I, 1, 'an I with serifs is taken');
    await page.click('#symbols button:has-text("Cl")');
    eq(await page.locator('#hint').textContent(), '', 'no hint for another symbol');
  });

  await test('the letters stay after a reload; a structure asked that is drawn and read as asked adds its letter', async () => {
    await page.reload();
    await ready();
    eq((await state()).letters.Cl, 5, 'letters of Cl after a reload');
    // the structure asked is set to the one of the fixture drawing through the list the page loaded
    await page.route('**/data/draw_structures.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify({ structures: [{ smiles: want, atoms: 5 }, { smiles: want, atoms: 5 }] }) }));
    await page.reload();
    await ready();
    await drawIn(page, 'pad', drawing.strokes, 60, 60);
    await page.click('#go');
    eq((await page.locator('#verdict').textContent()).trim(), 'Read as the structure asked.', 'verdict');
    eq((await state()).letters.Cl, 6, 'letters of Cl after a drawing read as asked');
    eq(errors.length, 0, 'page errors ' + errors.join('; '));
  });

  await browser.close();
  server.close();
  console.log(passed + '/' + total + ' passed');
  process.exit(passed === total ? 0 : 1);
})();
