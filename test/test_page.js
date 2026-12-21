// Browser test of index.html with simulated pointer drags (Playwright, headless Chromium).
// Run: node test/test_page.js [screenshot directory]. Needs rdkit/ (npm run setup). Last line "N/N passed".
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const rootDir = path.join(__dirname, '..');
const shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };

const crypto = require('crypto');
const CODE = 'local-test-code';
const OLD_CODE = 'old-public-code';
// ALIAS: a first name given as an alias of CODE (decision 165)
const ALIAS = 'aliasname';
const TESTERS = JSON.stringify({ short: [crypto.createHash('sha256').update(CODE).digest('hex').slice(0, 7)], sha256: [crypto.createHash('sha256').update(CODE).digest('hex')], retired: [crypto.createHash('sha256').update(OLD_CODE).digest('hex')], aliases: { [crypto.createHash('sha256').update(ALIAS).digest('hex')]: crypto.createHash('sha256').update(CODE).digest('hex').slice(0, 8) } });
const LABEL = crypto.createHash('sha256').update(CODE).digest('hex').slice(0, 8);
let remarkLabels = [LABEL]; // labels served as "remarks" in data/config.json

const posts = []; // bodies received by the stand-in for the feedback Worker
let failPosts = false;
const collected = []; // entries of the page tests, replayed at the end

let dailyMode = 'file'; // 'file': data/daily/latest.json as it is; 'none': an empty set; 'missing': no file; 'new': newSet
// a set of problems (T5) and letter tasks (T6) built from the fixture problems when the tests start (page 0.16.0)
let newSet = null;

const server = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/data/daily/latest.json' && dailyMode !== 'file') {
    if (dailyMode === 'missing') { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': 'application/json' });
    if (dailyMode === 'new') return res.end(JSON.stringify(newSet));
    return res.end(JSON.stringify({ date: '2026-01-01', tasks: [], found: { arrows: 2, copies: 4 } }));
  }
  if (req.url.split('?')[0] === '/data/config.json') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ worker: 'http://localhost:' + server.address().port, site: 'mechpilot', remarks: remarkLabels }));
  }
  if (req.url === '/mech_entries' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (failPosts) { res.writeHead(500); return res.end('{}'); }
      const b = JSON.parse(body);
      const again = posts.some((x) => x.session === b.session && x.seq === b.seq);
      posts.push(b);
      res.writeHead(again ? 200 : 201, { 'content-type': 'application/json' });
      res.end('{}');
    });
    return;
  }
  if (req.url.split('?')[0] === '/data/testers.json') {
    // the test uses its own code; the real hashes are not needed
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(TESTERS);
  }
  const f = path.join(rootDir, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(rootDir) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

let pass = 0, total = 0;
const pages = [];
async function test(name, fn) {
  total += 1;
  try { await fn(); pass += 1; } catch (e) { console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); }
  // keep the entries of the pages this test opened, for the replay test
  for (const p of pages.splice(0)) {
    try { collected.push(...(await p.evaluate(() => (window.__entries ? JSON.parse(JSON.stringify(window.__entries)) : [])))); } catch (e) { /* page closed */ }
  }
}
const eq = (got, want, what) => { if (got !== want) throw new Error((what || 'value') + ': got ' + got + ', expected ' + want); };

(async () => {
  await new Promise((r) => server.listen(0, r));
  const url = 'http://localhost:' + server.address().port + '/';
  const browser = await chromium.launch();

  async function open(viewport, touch, noCode) {
    const ctx = await browser.newContext({ viewport, hasTouch: !!touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    pages.push(page);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(noCode ? url : url + '?set=standard#t=' + CODE);
    await page.waitForSelector(noCode ? 'body[data-ready="gate"]' : 'body[data-ready="1"]', { timeout: 30000 });
    if (!noCode) {
      await page.click('#start');
    }
    return { page, errors, ctx };
  }
  // client coordinates of points described in the page: atom lookups run in the browser
  const pts = (page, fn) => page.evaluate(fn);
  async function drag(page, a, b, bend) {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    const n = 12;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const k = Math.sin(Math.PI * t) * (bend === undefined ? 18 : bend);
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      await page.mouse.move(a.x + (b.x - a.x) * t - ((b.y - a.y) / L) * k, a.y + (b.y - a.y) * t + ((b.x - a.x) / L) * k);
    }
    await page.mouse.up();
  }
  const helpers = () => {
    const app = window.__app;
    const sc = app.input.getScene();
    const nb = (a) => sc.bonds.filter((b) => b.a === a.id || b.b === a.id)
      .map((b) => ({ order: b.order, atom: sc.atoms.find((x) => x.id === (b.a === a.id ? b.b : b.a)) }));
    const C = (p) => app.input.toClient(p);
    const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    return { sc, nb, C, mid };
  };

  // number of tasks of a day of data/daily/index.json, whatever the kinds of its tasks
  const countOf = (d) => (d.arrows || 0) + (d.copies || 0) + (d.puzzles || 0) + (d.letters || 0);
  // entries that finish every task of a day (for the mark "done")
  const finishing = (d) => {
    const tag = 'd' + d.date.replace(/-/g, ''), e = [];
    for (let i = 1; i <= (d.arrows || 0); i++) e.push({ seq: i, kind: 'arrows', step: tag + '-a' + i, accepted: 0 });
    for (let i = 1; i <= (d.copies || 0); i++) e.push({ seq: 100 + i, kind: 'drawing', step: tag + '-c' + i, accepted: true });
    for (let i = 1; i <= (d.puzzles || 0); i++) e.push({ seq: 200 + i, kind: 'arrows', step: tag + '-p' + i, accepted: 0 });
    for (let i = 1; i <= (d.letters || 0); i++) e.push({ seq: 300 + i, kind: 'drawing', step: tag + '-l' + i, accepted: false, collected: true });
    return e;
  };
  {
    // the set of problems and letter tasks used by the tests: built by the tool from the fixture problems
    const Daily = require(path.join(rootDir, 'tools', 'make_daily.js'));
    const R = await require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
    const w = process.stderr.write;
    process.stderr.write = () => true; // RDKit reports structures it cannot parse during the search
    const made = Daily.make(R, { onepot: Daily.setsOf(path.join(__dirname, 'fixtures', 'problems_onepot.json')), namerxn: Daily.setsOf(path.join(__dirname, 'fixtures', 'problems_namerxn.json')), date: '2027-01-04', used: { arrows: [], copies: [], puzzles: [], letters: [] }, puzzles: 2, letters: 5 });
    process.stderr.write = w;
    newSet = { date: '2027-01-04', found: made.found, tasks: made.tasks };
  }
  // A set of page 0.16.0: one problem (T5) worked through from its reference entries, each arrow drawn from its ideal
  // start to its ideal end, and one letter task (T6) recorded. Used with the set built from the fixture problems and
  // with the published set.
  async function newSetChecks(page, set) {
    const list = set.tasks;
    eq(await page.locator('#step option').count(), list.length, 'tasks');
    const centre = () => page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
    let done = false;
    for (let i = 0; i < list.length && !done; i++) {
      const t = list[i];
      if (t.type !== 'T5') continue;
      await page.selectOption('#step', { index: i });
      if (/uses \d+ arrow/.test(await page.textContent('#instr'))) throw new Error('a problem tells a number of arrows');
      eq(await page.textContent('#cond'), t.conditions, 'conditions shown');
      eq(await page.isVisible('#trail'), true, 'what is found is shown');
      if (!(await page.textContent('#trail')).includes('none yet')) throw new Error('trail of a problem not started: ' + (await page.textContent('#trail')));
      eq(await page.isVisible('#restart'), true, 'button to start again');
      eq(await page.isHidden('#target-wrap'), true, 'no structure to reach is shown');
      let from = null, ok = true;
      for (let k = 0; k < t.reference.length && ok; k++) {
        await centre();
        for (const id of await page.evaluate((entry) => Tasks.chainSpec(window.__app.input.getScene(), entry).need, t.reference[k])) {
          await page.click('#m-h');
          await centre();
          const h = await page.evaluate((a) => { const app = window.__app; return app.input.toClient(app.input.getScene().atoms.find((x) => x.id === a)); }, id);
          await page.mouse.click(h.x, h.y);
        }
        const r = await page.evaluate((entry) => {
          const app = window.__app, sc = app.input.getScene();
          const spec = Tasks.chainSpec(sc, entry).spec;
          const A = (id) => sc.atoms.find((a) => a.id === id);
          const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          const near = (a, b) => ({ x: a.x + 0.8 * (b.x - a.x), y: a.y + 0.8 * (b.y - a.y) });
          const strokes = spec.map((x) => ({
            start: x.from.lp ? { x: A(x.from.lp).x, y: A(x.from.lp).y } : mid(A(x.from.bond[0]), A(x.from.bond[1])),
            end: x.to.atom ? { x: A(x.to.atom).x, y: A(x.to.atom).y } : x.to.bond ? mid(A(x.to.bond[0]), A(x.to.bond[1])) : near(A(x.to.pair[0]), A(x.to.pair[1])),
          }));
          const res = Arrows.apply(sc, Tasks.resolve(sc, spec));
          const want = res.ok ? Scene.canonical(app.R, res.scene) : null;
          const readings = Readings.read(sc, strokes).readings.map((x) => Scene.canonical(app.R, x.scene));
          return { rank: want ? readings.indexOf(want) : -1, ends: strokes.map((st) => [app.input.toClient(st.start), app.input.toClient(st.end)]) };
        }, t.reference[k]);
        if (r.rank < 0) { ok = false; break; }
        await page.click('#m-arrow');
        for (const [a, b] of r.ends) await drag(page, a, b, 12);
        await page.click('#apply');
        await page.waitForSelector('#result:not([hidden])');
        for (let j = 0; j < r.rank; j++) await page.click('#no');
        await page.click('#yes');
        await page.click('#submit');
        const e = await page.evaluate(() => window.__entries[window.__entries.length - 1]);
        const gives = t.reference[k].gives;
        eq(e.step, t.id, 'task id'); eq(e.accepted, r.rank, 'reading accepted');
        eq(e.versions.page, await page.evaluate(() => window.__entries[window.__entries.length - 1].versions.page), 'page version');
        eq(e.chain.n, k + 1, 'place of the entry in the sequence'); eq(e.chain.from, from, 'entry it continues from');
        eq(e.chain.problem.problem, t.source.problem, 'problem of the entry');
        eq(e.submitted.found, gives, 'species found'); eq(typeof e.submitted.match, 'boolean', 'exact or up to protons');
        if (!(await page.textContent('#msg2')).includes(gives === 'product' ? 'the product' : gives)) throw new Error('answer not named: ' + (await page.textContent('#msg2')));
        if (!(await page.textContent('#trail')).includes(gives)) throw new Error('trail without ' + gives);
        from = e.seq;
        if (k + 1 < t.reference.length) await page.click('#continue');
      }
      if (!ok) continue;
      done = true;
      // back to the start of the problem: the next entry continues from nothing
      await page.click('#restart');
      eq(await page.evaluate((start) => Scene.canonical(window.__app.R, window.__app.input.getScene()) === Scene.canonicalSmiles(window.__app.R, start.join('.')), t.start), true, 'structures of the start again');
      if (!(await page.locator('#step option').nth(i).textContent()).endsWith('✓')) throw new Error('problem not marked');
    }
    // a daily set built from 2026-12-07 on holds letter tasks only (decision 131): the problem part applies when the set has one
    if (!done && list.some((t) => t.type === 'T5')) throw new Error('no problem of this set is read as expected from its reference entries');
    // a letter task: the structure is shown, no row of atoms, no reading; the drawing is recorded as it is
    const j = list.findIndex((t) => t.type === 'T6');
    if (j < 0) throw new Error('no letter task in this set');
    await page.selectOption('#step', { index: j });
    eq(await page.isVisible('#target-wrap'), true, 'structure to copy shown');
    eq(await page.isHidden('#atoms'), true, 'no row of atoms'); eq(await page.isHidden('#read'), true, 'no reading asked');
    eq(await page.isVisible('#keep'), true, 'button to record'); eq(await page.isHidden('#trail'), true, 'no trail');
    await page.click('#keep');
    eq(await page.textContent('#msg'), 'Draw the structure first.', 'nothing drawn');
    await centre();
    const P = await page.evaluate(() => [[5, 4], [6.5, 4.8], [8, 4]].map((p) => window.__app.input.toClient({ x: p[0], y: p[1] })));
    await drag(page, P[0], P[1], 0);
    await drag(page, P[1], P[2], 0);
    const before = await page.evaluate(() => window.__entries.length);
    await page.click('#keep');
    eq(await page.evaluate(() => window.__entries.length), before + 1, 'one entry recorded');
    const d = await page.evaluate(() => window.__entries[window.__entries.length - 1]);
    eq(d.kind, 'drawing'); eq(d.step, list[j].id, 'task id'); eq(d.collected, true, 'recorded as collected'); eq(d.accepted, false, 'nothing confirmed');
    eq(d.element, list[j].element, 'element of the task'); eq(d.strokes.length, 2, 'strokes'); eq(d.typed.length, 0, 'no typed atom');
    eq(d.target.match, false, 'two lines are not the structure'); eq(typeof d.target.smiles, 'string', 'structure asked');
    eq(await page.isHidden('#reading'), true, 'no reading shown');
    if (!(await page.textContent('#msg')).includes('recorded')) throw new Error('not said: ' + (await page.textContent('#msg')));
    if (!(await page.locator('#step option').nth(j).textContent()).endsWith('✓')) throw new Error('letter task not marked');
    // page 0.18.0 (decision 131): the first drawing is one that should be read, unless the tester ticks the box
    eq(d.repeat, 1, 'first drawing of the task'); eq(d.shouldRead, true, 'should be read unless ticked');
    eq(await page.isVisible('#refuse-wrap'), true, 'tick shown'); eq(await page.isChecked('#refuse'), false, 'tick off');
    // the same structure drawn again, this time marked as one that should not be recognized
    await drag(page, P[0], P[1], 0);
    await page.check('#refuse');
    await page.click('#keep');
    const d2 = await page.evaluate(() => window.__entries[window.__entries.length - 1]);
    eq(d2.step, list[j].id, 'same task'); eq(d2.repeat, 2, 'second drawing'); eq(d2.shouldRead, false, 'ticked');
    eq(d2.collected, true, 'recorded'); eq(d2.strokes.length, 1, 'strokes of the second drawing only');
    eq(await page.isChecked('#refuse'), false, 'tick off again for the next drawing');
    if (!(await page.textContent('#msg')).includes('2 drawings of this structure recorded')) throw new Error('count not said: ' + (await page.textContent('#msg')));
    eq(await page.evaluate(() => window.__entries.length), before + 2, 'two entries');
  }


  await test('desktop: two arrows, first reading, accept, submit as answer', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.id.startsWith('s1'));
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await drag(page, p.m, p.Oc, 10);
    if (shots) await page.screenshot({ path: path.join(shots, 'desktop-arrows.png'), fullPage: true });
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#yes');
    eq(await page.textContent('#msg2'), 'Arrows recorded.');
    let e = await page.evaluate(() => window.__entries[0]);
    eq(e.accepted, 0, 'accepted'); eq(e.tester.length, 8, 'tester'); eq(e.submitted, null, 'submitted before the choice'); eq(e.strokes.length, 2, 'strokes');
    await page.click('#submit');
    e = await page.evaluate(() => window.__entries[0]);
    eq(e.submitted.match, true, 'match');
    if (shots) await page.screenshot({ path: path.join(shots, 'desktop-result.png'), fullPage: true });
    await page.click('#continue');
    eq(await page.evaluate(() => window.__app.input.getScene().atoms.some((a) => a.q === -1)), true, 'continued scene');
    eq(errors.length, 0, 'page errors');
  });

  await test('atom on the path: an arrow from a bond drawn through one of its atoms rings that atom while drawing and afterwards', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.el === 'O' && a.q === -1);
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).some((n) => n.order === 2 && n.atom.el === 'O'));
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), id: Cc.id, cx: Cc.x, cy: Cc.y };
    }, helpers.toString());
    const steps = async (a, b, n) => { for (let i = 1; i <= n; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n); };
    await page.mouse.move(p.m.x, p.m.y);
    await page.mouse.down();
    eq(await page.locator('.cc-via').count(), 0, 'no ring at the start');
    await steps(p.m, p.Cc, 6);
    await steps(p.Cc, { x: (p.Cc.x + p.O.x) / 2, y: (p.Cc.y + p.O.y) / 2 }, 6);
    eq(await page.locator('.cc-via').count(), 1, 'ring while drawing');
    await steps({ x: (p.Cc.x + p.O.x) / 2, y: (p.Cc.y + p.O.y) / 2 }, p.O, 6);
    await page.mouse.up();
    eq(await page.locator('.cc-via').count(), 1, 'ring kept on the finished arrow');
    eq(await page.evaluate((id) => { const s = window.__app.input.getStrokes()[0]; const sc = window.__app.input.getScene(); const b = sc.bonds.find((x) => (x.a === id || x.b === id) && x.order === 2); return Readings.pathAtom(sc, b.id, s.points); }, p.id), p.id, 'the carbon of the bond is the atom on the path');
    await page.click('#undo');
    eq(await page.locator('.cc-via').count(), 0, 'ring removed with the arrow');
    eq(errors.length, 0, 'page errors');
  });

  await test('shown structures (plan item 6): a bond behind a crossing is drawn with a gap; charge and hydrogens off the bonds', async () => {
    const { page, errors } = await open({ width: 1200, height: 900 });
    const res = await page.evaluate(() => {
      const app = window.__app;
      const svg = document.querySelector('#stage2 svg');
      // two bonds that cross: four line pieces instead of two
      app.output.setScene({ atoms: [{ id: 'a', el: 'C', q: 0, h: 3, x: 0, y: 0 }, { id: 'b', el: 'C', q: 0, h: 3, x: 3, y: 1.5 }, { id: 'c', el: 'C', q: 0, h: 3, x: 0, y: 1.5 }, { id: 'd', el: 'C', q: 0, h: 3, x: 1.5, y: -0.6 }],
        bonds: [{ id: 'x', a: 'a', b: 'b', order: 1 }, { id: 'y', a: 'c', b: 'd', order: 1 }] });
      const lines = svg.querySelectorAll('.cc-bond').length;
      // ammonium with its bond to the upper right: the sign is not drawn along the bond, the hydrogens are written left
      app.output.setScene({ atoms: [{ id: 'n', el: 'N', q: 1, h: 3, x: 0, y: 0 }, { id: 'c', el: 'C', q: 0, h: 3, x: 1.06, y: -1.06 }], bonds: [{ id: 'b', a: 'n', b: 'c', order: 1 }] });
      const n = svg.querySelector('.cc-atom').getBBox();
      const sign = svg.querySelector('.cc-charge').getBBox();
      const texts = [...svg.querySelectorAll('.cc-atom')].map((t) => t.textContent);
      return { lines, nx: n.x + n.width / 2, ny: n.y + n.height / 2, sx: sign.x + sign.width / 2, sy: sign.y + sign.height / 2, texts };
    });
    eq(res.lines, 3, 'line pieces: the longer bond in two, the other whole');
    const ang = Math.atan2(res.sy - res.ny, res.sx - res.nx), off = Math.abs(Math.atan2(Math.sin(ang + Math.PI / 4), Math.cos(ang + Math.PI / 4)));
    eq(off > 0.6, true, 'sign away from the bond to the upper right (' + off.toFixed(2) + ' rad)');
    eq(res.texts.join(' '), 'N H3', 'symbol and its hydrogens');
    eq(errors.join('; '), '', 'page errors');
  });

  await test('one arrow to a full-octet atom: explanation, no result panel', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    const p = await page.evaluate((h) => {
      const { sc, nb, C } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.id.startsWith('s1'));
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      return { O: C(O), Cc: C(Cc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await page.click('#apply');
    eq(await page.isHidden('#result'), true, 'result hidden');
    if (!(await page.textContent('#msg')).includes('no room')) throw new Error('message');
  });

  await test('arrows changed after "Apply arrows": the result is closed; the entry holds the strokes and readings of the last apply', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.id.startsWith('s1'));
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await page.click('#apply');
    // one arrow alone may or may not give a structure; either way a second arrow closes any result
    await drag(page, p.m, p.Oc, 10);
    eq(await page.isHidden('#result'), true, 'result closed by the new arrow');
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#undo');
    eq(await page.isHidden('#result'), true, 'result closed by undo');
    await drag(page, p.m, p.Oc, 10);
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#yes');
    const e = await page.evaluate(() => window.__entries[window.__entries.length - 1]);
    eq(e.strokes.length, 2, 'strokes of the apply'); eq(e.accepted, 0, 'accepted'); eq(e.versions.page, '0.19.1', 'page version');
    // the entry replays: the stored strokes give the stored readings
    const again = await page.evaluate((en) => {
      const out = Readings.read(en.scene, en.strokes.map((st) => ({ start: st.points[0], end: st.points[st.points.length - 1], points: st.points })));
      return out.readings.length === en.readings.length && out.readings.every((r, i) => JSON.stringify(r.arrows) === JSON.stringify(en.readings[i].arrows));
    }, e);
    eq(again, true, 'entry replays');
    eq(errors.length, 0, 'page errors');
  });

  await test('arrow tasks say how many arrows the step uses; copy tasks do not', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    const list = await page.evaluate(() => window.__app.tasks.map((t) => ({ type: t.type, n: t.reference ? t.reference.length : 0 })));
    const k = list.findIndex((t) => t.type === 'T1');
    await page.selectOption('#step', { index: k });
    const text = await page.textContent('#instr');
    if (!text.endsWith('The step asked for uses ' + list[k].n + (list[k].n === 1 ? ' arrow.' : ' arrows.'))) throw new Error('text: ' + text);
    const c = list.findIndex((t) => t.type === 'T2');
    await page.selectOption('#step', { index: c });
    if ((await page.textContent('#instr')).includes('arrow')) throw new Error('copy task names arrows');
  });

  await test('bonds drawn first around an empty place: the atom placed there goes to the middle of the bond ends and all bonds are read', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    const list = await page.evaluate(() => window.__app.tasks.map((t) => t.type));
    await page.selectOption('#step', { index: list.indexOf('T2') });
    const res = await page.evaluate(() => {
      const app = window.__app, c = { x: 5, y: 5 }, gap = 0.6;
      const line = (a, b) => { const o = []; for (let i = 0; i <= 10; i++) o.push({ x: a.x + ((b.x - a.x) * i) / 10, y: a.y + ((b.y - a.y) * i) / 10 }); return o; };
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) app.input.addInk(line({ x: c.x + dx * gap, y: c.y + dy * gap }, { x: c.x + dx * (gap + 1.4), y: c.y + dy * (gap + 1.4) }));
      // the click is off the middle, nearer to one bond end
      const t = app.input.place({ x: 5.3, y: 5.1 }, { el: 'N' });
      const q = app.input.place({ x: 5.2, y: 4.9 }, { q: 1 });
      // a click right on a bond end still snaps to that end
      const o = app.input.place({ x: 5 + gap + 1.4 + 0.05, y: 5.02 }, { el: 'O' });
      return { t: { x: t.x, y: t.y, snap: t.snap }, sameLabel: q === t, o: { x: o.x, y: o.y, snap: o.snap }, typed: app.input.getTyped() };
    });
    if (Math.abs(res.t.x - 5) > 0.01 || Math.abs(res.t.y - 5) > 0.01) throw new Error('atom at ' + res.t.x + ', ' + res.t.y);
    eq(res.t.snap, 'ends', 'snapped to the middle of the ends'); eq(res.sameLabel, true, 'charge given to that atom');
    if (Math.abs(res.o.x - 7) > 0.01 || res.o.snap !== 'ink') throw new Error('end: ' + JSON.stringify(res.o));
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    eq(await page.evaluate(() => { const sc = window.__app.getReading().scene; const N = sc.atoms.find((a) => a.el === 'N'); return N.q + ':' + sc.bonds.filter((b) => b.a === N.id || b.b === N.id).length + ':' + sc.atoms.length; }), '1:4:5', 'N+ with four bonds, five atoms');
    eq(errors.length, 0, 'page errors');
  });

  await test('rejecting a reading shows the next one or asks to redraw', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.id.startsWith('s1'));
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await drag(page, p.m, p.Oc, 10);
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    const n = await page.evaluate(() => Number(document.getElementById('rank').textContent.match(/of (\d+)/)[1]));
    for (let i = 0; i < n; i++) await page.click('#no');
    eq(await page.isHidden('#result'), true, 'result hidden');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.accepted, null, 'accepted'); eq(e.rejected.length, n, 'rejected'); eq(e.level, '', 'no level asked');
  });

  await test('H mode: tap an atom, then three arrows', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 6 });
    await page.click('#m-h');
    const a = await page.evaluate((h) => {
      const { sc, nb, C } = eval('(' + h + ')')();
      const Cco = sc.atoms.find((x) => x.el === 'C' && x.h === 0);
      return C(nb(Cco).find((n) => n.atom.el === 'C' && n.atom.h === 2).atom);
    }, helpers.toString());
    await page.mouse.click(a.x, a.y);
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      // the hydrogen drawn by the tap is the one on a carbon (those of O are shown from the start)
      const H = sc.atoms.find((x) => x.el === 'H' && nb(x)[0].atom.el === 'C');
      if (!H) return null;
      const Ca = nb(H)[0].atom;
      const Cco = nb(Ca).find((n) => n.atom.h === 0 && n.atom.el === 'C').atom;
      const Oc = nb(Cco).find((n) => n.order === 2).atom;
      const Oh = sc.atoms.find((x) => x.id.startsWith('s1'));
      return { Oh: C(Oh), H: C(H), m1: C(mid(H, Ca)), m2: C(mid(Ca, Cco)), m3: C(mid(Cco, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    if (!p) throw new Error('hydrogen not drawn');
    await drag(page, p.Oh, p.H, 30);
    await drag(page, p.m1, p.m2, 8);
    await drag(page, p.m3, p.Oc, 8);
    if (shots) await page.screenshot({ path: path.join(shots, 'desktop-h.png'), fullPage: true });
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#yes');
    await page.click('#submit');
    eq((await page.evaluate(() => window.__entries[0])).submitted.match, true, 'match');
    eq(errors.length, 0, 'page errors');
  });

  await test('phone width with touch: no horizontal scroll, touch drag draws an arrow', async () => {
    const { page, ctx } = await open({ width: 390, height: 800 }, true);
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no horizontal scroll');
    const p = await page.evaluate((h) => {
      const { sc, nb, C } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.id.startsWith('s1'));
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      return { O: C(O), Cc: C(Cc) };
    }, helpers.toString());
    const cdp = await ctx.newCDPSession(page);
    const tp = (x, y) => [{ x, y, id: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(p.O.x, p.O.y) });
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(p.O.x + ((p.Cc.x - p.O.x) * i) / 8, p.O.y + ((p.Cc.y - p.O.y) * i) / 8) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const s = await page.evaluate(() => window.__app.input.getStrokes().map((x) => x.pointerType));
    eq(s.join(','), 'touch', 'strokes');
    if (shots) await page.screenshot({ path: path.join(shots, 'phone.png'), fullPage: true });
  });

  // hand-drawn structures: synthetic ink made in Node, placed in the frame of the page
  const initRDKit = require('@rdkit/rdkit');
  const SceneN = require('../src/scene.js');
  const InkN = require('../src/ink.js');
  const RN = await initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
  const inkFor = (smiles, level) => {
    const sc = SceneN.fromSpecies(RN, smiles.split('.'));
    const b = SceneN.bbox(sc);
    return InkN.draw(sc, { level, seed: 5, scale: 1 }).map((st) => st.points.map((p) => ({ x: p.x - (b.x0 + b.x1) / 2 + 8, y: p.y - (b.y0 + b.y1) / 2 + 4.5 })));
  };

  await test('copy task: ink is read, confirmed, compared with the structure shown; arrow tools stay off', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 5 }); // bromoketone
    eq(await page.isVisible('#target-wrap'), true, 'target shown');
    const tgt = await page.evaluate(() => window.__app.tasks[5].target);
    await page.evaluate((ink) => ink.forEach((pts) => window.__app.input.addInk(pts)), inkFor(tgt, 1));
    if (shots) await page.screenshot({ path: path.join(shots, 'draw-ink.png'), fullPage: true });
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    if (shots) await page.screenshot({ path: path.join(shots, 'draw-read.png'), fullPage: true });
    await page.click('#r-yes');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.kind, 'drawing'); eq(e.target.match, true, 'match'); eq(e.accepted, true); eq(e.corrections.length, 0, 'corrections');
    if (!(e.strokes.length > 3)) throw new Error('strokes');
    eq(await page.getAttribute('#m-draw', 'aria-pressed'), 'true', 'draw mode after confirmation');
    eq(await page.isDisabled('#m-arrow'), true, 'arrow off'); eq(await page.isDisabled('#m-h'), true, 'H off');
    eq(await page.isHidden('#apply'), true, 'apply hidden'); eq(await page.isVisible('#read'), true, 'read shown');
    eq(await page.evaluate(() => window.__app.input.getScene().atoms.length), 0, 'frame cleared');
    if (!(await page.locator('#step option').nth(5).textContent()).endsWith('\u2713')) throw new Error('done mark');
    eq(errors.length, 0, 'page errors');
  });

  await test('real pointer strokes in draw mode; a correction is recorded', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 2 });
    const P = (x, y) => page.evaluate(([px, py]) => window.__app.input.toClient({ x: px, y: py }), [x, y]);
    const a = await P(5, 5), b = await P(6.3, 4.25), c = await P(7.6, 5);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10);
    for (let i = 1; i <= 10; i++) await page.mouse.move(b.x + ((c.x - b.x) * i) / 10, b.y + ((c.y - b.y) * i) / 10);
    await page.mouse.up();
    eq(await page.evaluate(() => window.__app.input.getInk().length), 1, 'ink strokes');
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    eq(await page.evaluate(() => window.__app.getReading().scene.atoms.length), 3, 'atoms');
    // tap the first atom in the reading panel and make it an oxygen
    await page.evaluate(() => document.getElementById('stage3').scrollIntoView({ block: 'center' }));
    const t = await page.evaluate(() => { const r = window.__app.getReading().scene; const at = r.atoms.find((x) => x.h === 3); return window.__app.fixer.toClient(at); });
    await page.mouse.click(t.x, t.y);
    await page.waitForSelector('#pal-atom:not([hidden])');
    await page.click('#pal-atom button:text-is("O")');
    await page.click('#r-yes');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.smiles, 'CCO'); eq(e.corrections.length, 1, 'corrections'); eq(e.target.match, false, 'target');
    eq(e.strokes[0].pointerType, 'mouse');
    eq(errors.length, 0, 'page errors');
  });

  const zigzag = [];
  for (let i = 0; i <= 10; i++) zigzag.push({ x: 5 + 0.13 * i, y: 5 - 0.075 * i });
  for (let i = 1; i <= 10; i++) zigzag.push({ x: 6.3 + 0.13 * i, y: 4.25 + 0.075 * i });

  await test('atoms from the row: click an element, click the end of a bond; a charge the same way', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 2 });
    eq(await page.isVisible('#atoms'), true, 'row shown in draw mode');
    await page.evaluate((p) => window.__app.input.addInk(p), zigzag);
    const end = await page.evaluate(() => window.__app.input.toClient({ x: 7.75, y: 5.12 }));
    await page.click('#atoms button[data-tool="O"]');
    eq(await page.getAttribute('#atoms button[data-tool="O"]', 'aria-pressed'), 'true', 'tool selected');
    await page.mouse.click(end.x, end.y);
    let t = await page.evaluate(() => window.__app.input.getTyped());
    eq(t.length, 1); eq(t[0].el, 'O'); eq(t[0].snap, 'ink', 'snapped to the stroke end');
    if (Math.abs(t[0].x - 7.6) > 0.01 || Math.abs(t[0].y - 5) > 0.01) throw new Error('position ' + t[0].x + ',' + t[0].y);
    await page.click('#atoms button[data-tool="minus"]');
    await page.mouse.click(end.x, end.y);
    t = await page.evaluate(() => window.__app.input.getTyped());
    eq(t.length, 1, 'charge on the same label'); eq(t[0].q, -1);
    if (shots) await page.screenshot({ path: path.join(shots, 'typed.png'), fullPage: true });
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    await page.click('#r-yes');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.smiles, 'CC[O-]'); eq(e.typed.length, 1, 'typed atoms recorded'); eq(e.unknown.length, 0, 'nothing to check');
    eq(errors.length, 0, 'page errors');
  });

  await test('mouse and keyboard: point at a place and type the letters; + and Backspace; undo', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 2 });
    await page.click('#m-draw');
    await page.evaluate((p) => window.__app.input.addInk(p), zigzag);
    const C = (x, y) => page.evaluate(([px, py]) => window.__app.input.toClient({ x: px, y: py }), [x, y]);
    const a = await C(7.6, 5), b = await C(5, 5), far = await C(11, 2);
    await page.mouse.move(a.x + 3, a.y + 2);
    await page.keyboard.press('b');
    await page.keyboard.press('r');
    let t = await page.evaluate(() => window.__app.input.getTyped());
    eq(t.length, 1); eq(t[0].el, 'Br', 'two letters');
    await page.mouse.move(b.x, b.y);
    await page.keyboard.press('n');
    await page.keyboard.press('+');
    t = await page.evaluate(() => window.__app.input.getTyped());
    eq(t.length, 2); eq(t[1].el, 'N'); eq(t[1].q, 1, 'charge key');
    await page.keyboard.press('Backspace');
    eq(await page.evaluate(() => window.__app.input.getTyped().length), 1, 'removed by Backspace');
    await page.mouse.move(far.x, far.y);
    await page.keyboard.press('o');
    eq(await page.evaluate(() => window.__app.input.getTyped()[1].snap), 'free', 'free place');
    await page.click('#undo');
    eq(await page.evaluate(() => window.__app.input.getTyped().length), 1, 'undo removes the last typed atom');
    // keys are ignored when the pointer is outside the frame
    await page.mouse.move(5, 5);
    await page.keyboard.press('s');
    eq(await page.evaluate(() => window.__app.input.getTyped().length), 1, 'ignored outside');
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    await page.click('#r-yes');
    eq(await page.evaluate(() => window.__entries[0].smiles), 'CCBr');
    eq(errors.length, 0, 'page errors');
  });

  await test('right click: a text box at that place; the symbol typed is placed and snapped; wrong text is refused', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 2 });
    await page.click('#m-draw');
    await page.evaluate((p) => window.__app.input.addInk(p), zigzag);
    const C = (x, y) => page.evaluate(([px, py]) => window.__app.input.toClient({ x: px, y: py }), [x, y]);
    const a = await C(7.7, 5.1), b = await C(5, 5);
    await page.mouse.click(a.x, a.y, { button: 'right' });
    await page.waitForSelector('#stage .cc-ask');
    eq(await page.evaluate(() => document.activeElement.className), 'cc-ask', 'box focused');
    await page.keyboard.type('xx');
    await page.keyboard.press('Enter');
    eq(await page.getAttribute('#stage .cc-ask', 'aria-invalid'), 'true', 'unknown symbol refused');
    eq(await page.evaluate(() => window.__app.input.getTyped().length), 0, 'nothing placed');
    await page.fill('#stage .cc-ask', 'br');
    await page.keyboard.press('Enter');
    eq(await page.locator('#stage .cc-ask').count(), 0, 'box closed');
    let t = await page.evaluate(() => window.__app.input.getTyped());
    eq(t.length, 1); eq(t[0].el, 'Br'); eq(t[0].snap, 'ink', 'snapped');
    await page.mouse.click(b.x, b.y, { button: 'right' });
    await page.waitForSelector('#stage .cc-ask');
    await page.keyboard.type('N+');
    await page.keyboard.press('Enter');
    t = await page.evaluate(() => window.__app.input.getTyped());
    eq(t.length, 2); eq(t[1].el, 'N'); eq(t[1].q, 1, 'charge typed with the symbol');
    // Esc closes without placing; the box does not open in arrow mode
    await page.mouse.click(a.x + 60, a.y - 80, { button: 'right' });
    await page.waitForSelector('#stage .cc-ask');
    await page.keyboard.press('Escape');
    eq(await page.locator('#stage .cc-ask').count(), 0, 'closed by Esc');
    eq(await page.evaluate(() => window.__app.input.getTyped().length), 2, 'nothing added');
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    await page.click('#r-yes');
    eq(await page.evaluate(() => window.__entries[0].typed.length), 2, 'typed atoms recorded');
    eq(await page.evaluate(() => window.__entries[0].smiles), SceneN.canonicalSmiles(RN, '[NH3+]CBr'), 'structure');
    await page.mouse.click(a.x, a.y, { button: 'right' });
    eq(await page.locator('#stage .cc-ask').count(), 0, 'no box in arrow mode');
    eq(errors.length, 0, 'page errors');
  });

  await test('copy task: the reading is compared with the structure to copy before it is confirmed; what was shown is recorded', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 5 }); // bromoketone
    const tgt = await page.evaluate(() => window.__app.tasks[5].target);
    // one line only: two carbons instead of the structure
    const stroke = [];
    for (let i = 0; i <= 10; i++) stroke.push({ x: 5 + 0.15 * i, y: 5 });
    await page.evaluate((p) => window.__app.input.addInk(p), stroke);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    let text = await page.textContent('#cmp');
    if (!text.startsWith('This reading differs from the structure to copy')) throw new Error('text: ' + text);
    for (const part of ['C missing', '1 O missing', '1 Br missing', '1 double bond missing', '1 ring missing']) if (!text.includes(part)) throw new Error('not named: ' + part + ' in ' + text);
    eq(await page.getAttribute('#cmp', 'class'), 'bad', 'marked as different');
    await page.click('#r-no');
    let e = await page.evaluate(() => window.__entries[0]);
    eq(e.accepted, false); eq(e.shown.match, false, 'shown: differs'); eq(e.shown.differences.includes('1 Br missing'), true, 'differences recorded');
    eq(e.versions.page, '0.19.1', 'page version');
    // the structure itself
    await page.evaluate((ink) => ink.forEach((pts) => window.__app.input.addInk(pts)), inkFor(tgt, 1));
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    eq(await page.textContent('#cmp'), 'This reading is the structure to copy.', 'same structure');
    eq(await page.getAttribute('#cmp', 'class'), 'ok', 'marked as the same');
    // a correction updates the comparison
    await page.evaluate(() => document.getElementById('stage3').scrollIntoView({ block: 'center' }));
    const O2 = await page.evaluate(() => { const app = window.__app; const sc = app.fixer.getScene(); return app.fixer.toClient(sc.atoms.find((a) => a.el === 'O')); });
    await page.mouse.click(O2.x, O2.y);
    await page.waitForSelector('#pal-atom:not([hidden])');
    await page.click('#pal-atom button:text-is("S")');
    text = await page.textContent('#cmp');
    if (!text.includes('1 O missing') || !text.includes('1 S too many')) throw new Error('after correction: ' + text);
    await page.click('#r-yes');
    e = await page.evaluate(() => window.__entries[1]);
    eq(e.accepted, true); eq(e.shown.match, false, 'confirmed although different'); eq(e.target.match, false);
    // arrow tasks show no comparison
    await page.selectOption('#step', { index: 0 });
    eq(await page.isHidden('#cmp') || await page.isHidden('#reading'), true, 'no comparison outside copy tasks');
    eq(errors.length, 0, 'page errors');
  });

  await test('a reading can be flagged as wrong, with what is wrong; drawing again is recorded apart', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 2 });
    const stroke = [];
    for (let i = 0; i <= 10; i++) stroke.push({ x: 5 + 0.15 * i, y: 5 });
    await page.evaluate((p) => window.__app.input.addInk(p), stroke);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    eq(await page.isHidden('#wrong-what'), true, 'choices hidden first');
    await page.click('#r-wrong');
    await page.check('#wrong-what input[value="bond-missing"]');
    await page.check('#wrong-what input[value="letter"]');
    await page.click('#r-wrong-send');
    eq(await page.isHidden('#reading'), true, 'panel closed');
    eq(await page.evaluate(() => window.__app.input.getInk().length), 0, 'ink cleared');
    let e = await page.evaluate(() => window.__entries[0]);
    eq(e.accepted, false); eq(e.flagged, 'wrong'); eq(e.wrong.join(','), 'bond-missing,letter'); eq(e.strokes.length, 1, 'strokes kept');
    await page.evaluate((p) => window.__app.input.addInk(p), stroke);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    eq(await page.isChecked('#wrong-what input[value="letter"]'), false, 'choices reset');
    await page.click('#r-no');
    e = await page.evaluate(() => window.__entries[1]);
    eq(e.accepted, false); eq(e.flagged, null, 'not flagged');
  });

  await test('drawing on a shown structure is merged into it', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 11 });
    const pts = await page.evaluate(() => {
      const sc = window.__app.input.getScene();
      const C = sc.atoms.find((a) => a.id.startsWith('s0') && a.el === 'C' && a.h === 3);
      const out = [];
      for (let i = 0; i <= 10; i++) out.push({ x: C.x - (1.3 * i) / 10, y: C.y + (0.75 * i) / 10 });
      return out;
    });
    await page.evaluate((p) => window.__app.input.addInk(p), pts);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    await page.click('#r-yes');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.smiles, SceneN.canonicalSmiles(RN, 'C=CC(=O)OCC')); eq(e.base.atoms.length, 6, 'base kept');
  });

  await test('T3: a species written next to the structure, then arrows from it', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 9 });
    eq(await page.getAttribute('#m-draw', 'aria-pressed'), 'true', 'draw mode');
    eq(await page.isDisabled('#m-arrow'), true, 'arrow off while drawing'); eq(await page.isHidden('#apply'), true, 'apply hidden');
    if (!(await page.textContent('#instr')).includes('hydroxide')) throw new Error('instruction');
    const where = await page.evaluate(() => {
      const sc = window.__app.input.getScene();
      return { x: Math.max(...sc.atoms.map((a) => a.x)) + 3.5, y: sc.atoms.reduce((t, a) => t + a.y, 0) / sc.atoms.length };
    });
    const ink = InkN.draw({ atoms: [{ id: 'o', el: 'O', q: -1, h: 1, x: where.x, y: where.y }], bonds: [] }, { level: 1, seed: 2, scale: 1 }).map((st) => st.points);
    await page.evaluate((list) => list.forEach((pts) => window.__app.input.addInk(pts)), ink);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    if (shots) await page.screenshot({ path: path.join(shots, 't3-read.png'), fullPage: true });
    await page.click('#r-yes');
    let e = await page.evaluate(() => window.__entries[0]);
    eq(e.kind, 'drawing'); eq(e.target.match, true, 'species read');
    eq(await page.isDisabled('#m-draw'), true, 'draw off in the arrow phase'); eq(await page.isEnabled('#m-arrow'), true, 'arrow on');
    eq(await page.isHidden('#read'), true, 'read hidden'); eq(await page.isHidden('#atoms'), true, 'row of atoms hidden');
    await page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.el === 'O' && a.q === -1);
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await drag(page, p.m, p.Oc, 10);
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#yes');
    await page.click('#submit');
    e = await page.evaluate(() => window.__entries[1]);
    eq(e.kind, 'arrows'); eq(e.submitted.match, true, 'answer');
    eq(errors.length, 0, 'page errors');
  });

  await test('T3: a wrong structure confirmed in the drawing phase does not block the arrow phase; structures are redrawn cleanly', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 9 });
    // a line is drawn in place of hydroxide and confirmed
    const pts = await page.evaluate(() => {
      const sc = window.__app.input.getScene();
      const x = Math.max(...sc.atoms.map((a) => a.x)) + 3, y = sc.atoms.reduce((t, a) => t + a.y, 0) / sc.atoms.length;
      const out = [];
      for (let i = 0; i <= 10; i++) out.push({ x: x + 0.15 * i, y: y + 0.03 * i });
      return out;
    });
    await page.evaluate((p) => window.__app.input.addInk(p), pts);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    await page.click('#r-yes');
    let e = await page.evaluate(() => window.__entries[0]);
    eq(e.target.match, false, 'drawing differs'); eq(e.replaced, true, 'replaced');
    eq(e.final.atoms.some((a) => a.el === 'O' && a.q === -1), false, 'entry keeps what was confirmed');
    if (!(await page.textContent('#msg')).includes('differs from the species asked for')) throw new Error('message');
    eq(await page.evaluate(() => { const sc = window.__app.input.getScene(); return sc.atoms.some((a) => a.el === 'O' && a.q === -1 && a.h === 0 && sc.bonds.some((b) => (b.a === a.id || b.b === a.id) && sc.atoms.find((x) => x.id === (b.a === a.id ? b.b : b.a)).el === 'H')); }), true, 'hydroxide present, its hydrogen drawn with a bond');
    await page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.el === 'O' && a.q === -1);
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await drag(page, p.m, p.Oc, 10);
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#yes');
    await page.click('#submit');
    e = await page.evaluate(() => window.__entries[1]);
    eq(e.submitted.match, true, 'answer accepted');
    eq(errors.length, 0, 'page errors');
  });

  await test('after a drawing on a shown structure, the arrow phase shows all structures with a clean layout', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 11 });
    // trimethylamine drawn next to the structure with one long, crooked bond
    const where = await page.evaluate(() => {
      const sc = window.__app.input.getScene();
      return { x: Math.max(...sc.atoms.map((a) => a.x)) + 3.5, y: sc.atoms.reduce((t, a) => t + a.y, 0) / sc.atoms.length };
    });
    const { x, y } = where;
    const amine = {
      atoms: [{ id: 'n', el: 'N', q: 0, h: 0, x, y }, { id: 'c1', el: 'C', q: 0, h: 3, x: x + 2.2, y: y + 0.5 },
        { id: 'c2', el: 'C', q: 0, h: 3, x: x - 0.75, y: y + 0.75 }, { id: 'c3', el: 'C', q: 0, h: 3, x: x - 0.4, y: y - 1 }],
      bonds: [{ id: 'b1', a: 'n', b: 'c1', order: 1 }, { id: 'b2', a: 'n', b: 'c2', order: 1 }, { id: 'b3', a: 'n', b: 'c3', order: 1 }],
    };
    const ink = InkN.draw(amine, { level: 1, seed: 3, scale: 1 }).map((st) => st.points);
    await page.evaluate((list) => list.forEach((pts) => window.__app.input.addInk(pts)), ink);
    await page.click('#read');
    await page.waitForSelector('#reading:not([hidden])');
    await page.click('#r-yes');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.target.match, true, 'species read');
    const longest = await page.evaluate(() => {
      const sc = window.__app.input.getScene();
      const at = new Map(sc.atoms.map((a) => [a.id, a]));
      return Math.max(...sc.bonds.map((b) => Math.hypot(at.get(b.a).x - at.get(b.b).x, at.get(b.a).y - at.get(b.b).y)));
    });
    if (!(longest < 1.6)) throw new Error('bond length ' + longest);
    eq(await page.getAttribute('#m-arrow', 'aria-pressed'), 'true', 'arrow mode');
  });

  await test('arrow task: drawing tools are off; typed letters place nothing; copy task: arrow tools are off', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    for (const i of [0, 3, 4, 6, 7]) {
      await page.selectOption('#step', { index: i });
      eq(await page.isDisabled('#m-draw'), true, 'draw off in task ' + i);
      eq(await page.isEnabled('#m-arrow'), true, 'arrow on'); eq(await page.isEnabled('#m-h'), true, 'H on'); eq(await page.isEnabled('#m-erase'), true, 'erase on');
      eq(await page.isHidden('#read'), true, 'read hidden'); eq(await page.isHidden('#atoms'), true, 'row hidden');
    }
    await page.evaluate(() => document.getElementById('m-draw').click()); // a disabled button does nothing
    eq(await page.evaluate(() => window.__app.input.getMode()), 'arrow', 'still arrow mode');
    await page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
    const box = await page.locator('#stage').boundingBox();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.8);
    await page.keyboard.press('o');
    eq(await page.evaluate(() => window.__app.input.getTyped().length), 0, 'no typed atom');
    for (const i of [2, 5, 8, 10]) {
      await page.selectOption('#step', { index: i });
      eq(await page.isDisabled('#m-arrow'), true, 'arrow off in task ' + i); eq(await page.isDisabled('#m-h'), true, 'H off');
      eq(await page.isEnabled('#m-draw'), true, 'draw on'); eq(await page.isHidden('#apply'), true, 'apply hidden');
      eq(await page.evaluate(() => window.__app.input.getMode()), 'draw', 'draw mode');
    }
    eq(errors.length, 0, 'page errors');
  });

  await test('remarks: one per task, 500 characters at most, saved when leaving the task, replaced, removed, restored', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    eq(await page.isVisible('#remark-wrap'), true, 'box shown'); eq(await page.getAttribute('#remark', 'maxlength'), '500', 'maxlength');
    const remarks = () => page.evaluate(() => window.__entries.filter((e) => e.kind === 'remark'));
    await page.fill('#remark', 'x'.repeat(600));
    await page.click('#remark-save');
    let r = await remarks();
    eq(r.length, 1, 'one remark'); eq(r[0].text.length, 500, 'cut at 500'); eq(r[0].step, 't1-addition', 'task');
    await page.fill('#remark', 'The second structure is cut off.');
    await page.click('#next'); // saved when leaving the task
    r = await remarks();
    eq(r.length, 1, 'replaced, not added'); eq(r[0].text, 'The second structure is cut off.', 'new text');
    eq(await page.inputValue('#remark'), '', 'next task: empty box');
    if ((await page.locator('#step option').nth(0).textContent()).endsWith('\u2713')) throw new Error('a remark does not finish a task');
    await page.selectOption('#step', { index: 12 }); // also under a mechanism
    eq(await page.isVisible('#remark-wrap'), true, 'box under a mechanism');
    await page.fill('#remark', 'Step 2 is hard to read.');
    await page.selectOption('#step', { index: 0 });
    eq(await page.inputValue('#remark'), 'The second structure is cut off.', 'shown again');
    eq((await remarks()).length, 2, 'two tasks');
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    await page.evaluate(() => document.getElementById('start').click()); // fixed set: its button is hidden without ?set=standard
    eq(await page.inputValue('#remark'), 'The second structure is cut off.', 'restored after a reload');
    await page.fill('#remark', '');
    await page.click('#remark-save');
    r = await remarks();
    eq(r.length, 1, 'emptied remark removed'); eq(r[0].step, 't4-ester-hydroxide', 'other kept');
    eq(errors.length, 0, 'page errors');
  });

  await test('remarks: no box for a tester label not listed', async () => {
    remarkLabels = [];
    try {
      const { page } = await open({ width: 1100, height: 900 });
      eq(await page.isHidden('#remark-wrap'), true, 'box hidden');
      await page.selectOption('#step', { index: 12 });
      eq(await page.isHidden('#remark-wrap'), true, 'box hidden under a mechanism');
    } finally { remarkLabels = [LABEL]; }
  });

  await test('T4: mechanism shown with arrows; votes for every step are recorded', async () => {
    const { page, errors } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 13 });
    eq(await page.isHidden('#tools-wrap'), true, 'tools hidden');
    eq(await page.locator('#mech-steps .mstep').count(), 5, 'four steps and the result');
    eq(await page.locator('#mech-steps .mstep').first().locator('.cc-head').count(), 3, 'arrows of step 1');
    if (shots) await page.screenshot({ path: path.join(shots, 't4.png'), fullPage: true });
    await page.click('#votes');
    if (!(await page.textContent('#mech-msg')).includes('every step')) throw new Error('message');
    const rows = page.locator('#mech-steps .mstep [role="group"]');
    for (let k = 0; k < 4; k++) await rows.nth(k).locator('button[data-vote="' + (k === 2 ? 'unclear' : 'correct') + '"]').click();
    await page.click('#votes');
    const e = await page.evaluate(() => window.__entries[0]);
    eq(e.kind, 'votes'); eq(e.votes.join(','), 'correct,correct,unclear,correct'); eq(e.mechanism, 'acrylate-aldehyde');
    eq(errors.length, 0, 'page errors');
  });

  await test('after the last task: the list of days again, and the entries can be saved as a file; "Other days" goes back at any time', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 13 });
    eq(await page.textContent('#next'), 'Finish', 'label on the last task');
    await page.click('#to-days');
    eq(await page.isVisible('#intro'), true, 'list of days shown'); eq(await page.isHidden('#work'), true, 'work hidden');
    eq(await page.textContent('#intro-msg'), '', 'no end message with "Other days"');
    await page.click('#start');
    await page.selectOption('#step', { index: 13 });
    eq(await page.isHidden('#intro'), true, 'list hidden while working');
    failPosts = true; // as when no database answers: the file is saved without asking
    await page.evaluate(() => window.__entries.push({ kind: 'votes', step: 't4-test', votes: [] })); // an entry to send
    const [auto] = await Promise.all([page.waitForEvent('download'), page.click('#next')]);
    failPosts = false;
    eq(await page.isVisible('#intro'), true, 'list of days after the last task'); eq(await page.isHidden('#work'), true, 'work hidden');
    eq(await page.locator('#quest').count(), 0, 'no questions');
    if (!/^curly-entries-[0-9a-f]{8}-[a-z0-9]{4}\.json$/.test(auto.suggestedFilename())) throw new Error('file name ' + auto.suggestedFilename());
    await page.waitForFunction(() => document.getElementById('intro-msg').textContent.includes('was saved in your downloads'));
    eq(await page.isVisible('#save'), true, 'save button');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    eq(dl.suggestedFilename(), auto.suggestedFilename(), 'same name for the same browser');
    const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    eq('curly-entries-' + saved.tester + '-' + saved.device + '.json', dl.suggestedFilename(), 'tag in the file');
    // the tag is kept by the browser: same after a reload; another browser gets another one
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.evaluate(() => localStorage.getItem('curly:device')), saved.device, 'tag kept');
    const other = await open({ width: 1100, height: 900 });
    const tag2 = await other.page.evaluate(() => localStorage.getItem('curly:device'));
    if (!/^[a-z0-9]{4}$/.test(tag2) || tag2 === saved.device) throw new Error('second browser tag ' + tag2);
    eq(await page.evaluate(() => window.__entries.some((x) => x.kind === 'questionnaire')), false, 'no questionnaire entry');
  });

  await test('entries are kept in the browser: after a reload they are restored and the task is marked done', async () => {
    const { page } = await open({ width: 1100, height: 900 });
    await page.selectOption('#step', { index: 12 });
    const rows = page.locator('#mech-steps .mstep [role="group"]');
    for (let k = 0; k < 3; k++) await rows.nth(k).locator('button[data-vote="correct"]').click();
    await page.click('#votes');
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    if (!(await page.textContent('#intro-msg')).includes('1 entries from an earlier visit')) throw new Error('intro message');
    await page.evaluate(() => document.getElementById('start').click()); // fixed set: its button is hidden without ?set=standard
    const e = await page.evaluate(() => window.__entries);
    eq(e.length, 1, 'restored'); eq(e[0].kind, 'votes');
    if (!(await page.locator('#step option').nth(12).textContent()).endsWith('\u2713')) throw new Error('done mark');
    // a new entry continues the numbering
    await page.selectOption('#step', { index: 13 });
    const rows2 = page.locator('#mech-steps .mstep [role="group"]');
    for (let k = 0; k < 4; k++) await rows2.nth(k).locator('button[data-vote="unclear"]').click();
    await page.click('#votes');
    eq(await page.evaluate(() => window.__entries[1].seq), 1, 'seq continues');
  });

  await test('entries kept in the browser (page 0.19.1): an entry the database has is kept as a summary, one not sent is kept whole, and a full storage no longer loses the tasks done', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    pages.push(page);
    const loaded = () => page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    await page.goto(url + '?set=letters-1#t=' + CODE);
    await loaded();
    await page.click('#start-set');
    const record = async (i) => {
      await page.selectOption('#step', { index: i });
      await page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
      const P = await page.evaluate(() => [[5, 4], [6.5, 4.8], [8, 4]].map((p) => window.__app.input.toClient({ x: p[0], y: p[1] })));
      await drag(page, P[0], P[1], 0);
      await drag(page, P[1], P[2], 0);
      await page.click('#keep');
      await page.evaluate(() => window.__app.flush());
    };
    const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem(window.__app.storeKey) || '[]'));
    const marked = async (i) => (await page.locator('#step option').nth(i).textContent()).endsWith('✓');
    // sent: a summary in the browser, the whole entry in the page
    await record(0);
    let s = await stored();
    eq(s.length, 1, 'entries kept'); eq(s[0].trimmed, true, 'kept as a summary'); eq(s[0].strokes, undefined, 'no strokes in the summary');
    eq(s[0].step, 'let1-l01', 'task of the summary'); eq(s[0].collected, true, 'kind of record'); eq(s[0].seq, 0, 'number of the entry'); eq(s[0].versions.page, '0.19.1', 'page version');
    eq(await page.evaluate(() => window.__entries[0].strokes.length), 2, 'strokes still in the page'); eq(await page.evaluate(() => window.__entries[0].trimmed), undefined, 'entry of the page not changed');
    // not sent: kept whole, and a summary once the database has it
    failPosts = true;
    await record(1);
    s = await stored();
    eq(s.length, 2, 'entries kept'); eq(s[1].trimmed, undefined, 'entry not sent kept whole'); eq(s[1].strokes.length, 2, 'its strokes kept');
    eq(await page.evaluate(() => window.__app.unsent.size), 1, 'one entry not sent');
    failPosts = false;
    await page.evaluate(() => window.__app.flush());
    s = await stored();
    eq(s[1].trimmed, true, 'summary once sent'); eq(await page.evaluate(() => window.__app.unsent.size), 0, 'all sent');
    // an earlier visit made with a page before 0.19.1 left whole entries: they stay whole while there is room
    const big = Array.from({ length: 60000 }, (_, k) => ({ x: k / 1000, y: 1 }));
    const legacy = [2, 3, 4].map((k) => ({ kind: 'drawing', versions: { page: '0.19.0' }, step: 'let1-l0' + (k + 1), strokes: [{ points: big, times: [], pressure: [], pointerType: 'pen' }], collected: true, accepted: false, seq: k }));
    await page.evaluate((add) => { const key = window.__app.storeKey; localStorage.setItem(key, JSON.stringify(JSON.parse(localStorage.getItem(key)).concat(add))); }, legacy);
    await page.reload();
    await loaded();
    if (!(await page.textContent('#intro-msg')).includes('5 entries from an earlier visit in this browser were kept; 3 of them are included in the file, the database has the others.')) throw new Error('intro message: ' + await page.textContent('#intro-msg'));
    await page.click('#start-set');
    eq(await page.evaluate(() => window.__entries.length), 5, 'entries restored');
    for (let i = 0; i < 5; i++) eq(await marked(i), true, 'task ' + (i + 1) + ' marked after the reload');
    eq(await marked(5), false, 'task 6 not done yet');
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.getElementById('save2').click())]);
    const inFile = JSON.parse(fs.readFileSync(await file.path(), 'utf8')).entries;
    eq(inFile.length, 3, 'the file holds the whole entries only'); eq(inFile.every((e) => Array.isArray(e.strokes) && !e.trimmed), true, 'no summary in the file');
    // the storage of the browser is filled to the last characters: before 0.19.1 nothing more was kept
    const room = await page.evaluate(() => {
      const fits = (n) => { try { localStorage.setItem('filler', 'x'.repeat(n)); return true; } catch (e) { return false; } };
      let lo = 0, hi = 16 * 1024 * 1024;
      while (hi - lo > 32) { const mid = (lo + hi) >> 1; if (fits(mid)) lo = mid; else hi = mid; }
      fits(lo);
      let free = 0;
      try { localStorage.setItem('probe', 'x'.repeat(200)); free = 200; localStorage.removeItem('probe'); } catch (e) { /* no room for 200 characters */ }
      return { filler: lo, free };
    });
    if (room.filler < 100000 || room.free !== 0) throw new Error('storage not filled: ' + JSON.stringify(room));
    s = await stored();
    eq(s[2].strokes.length, 1, 'whole entries of the earlier visit still whole');
    await record(5);
    s = await stored();
    eq(s.length, 6, 'the new entry is kept although the storage was full');
    eq(s.slice(2, 5).every((e) => e.trimmed === true && e.strokes === undefined), true, 'entries of the earlier visit kept as summaries when the room lacks');
    eq(s[5].step, 'let1-l06', 'task of the new entry'); eq(s[5].trimmed, true, 'summary once sent');
    eq((await page.textContent('#sync')).includes('no room'), false, 'no warning: the entries are kept');
    await page.reload();
    await loaded();
    if (!(await page.textContent('#intro-msg')).includes('6 entries from an earlier visit in this browser were kept: the database has them.')) throw new Error('intro message: ' + await page.textContent('#intro-msg'));
    await page.click('#start-set');
    for (let i = 0; i < 6; i++) eq(await marked(i), true, 'task ' + (i + 1) + ' marked after the second reload');
    eq(await page.evaluate(() => window.__entries.length), 6, 'entries restored');
    await page.evaluate(() => localStorage.removeItem('filler'));
    await ctx.close();
  });

  await test('touch inside a frame that takes input draws and does not scroll; a frame that only shows keeps scrolling', async () => {
    const { page, ctx } = await open({ width: 390, height: 600 }, true);
    await page.selectOption('#step', { index: 2 });
    const cdp = await ctx.newCDPSession(page);
    const swipe = async (x, y0, y1) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0, id: 1 }] });
      for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + ((y1 - y0) * i) / 10, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(300);
    };
    const box = async (sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, top: r.top, bottom: r.bottom }; }, sel);
    await page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
    const y0 = await page.evaluate(() => window.scrollY);
    const b = await box('#stage');
    await swipe(b.x, b.bottom - 20, b.top + 20);
    eq(await page.evaluate(() => window.scrollY), y0, 'no scroll while drawing');
    eq(await page.evaluate(() => window.__app.input.getInk().length), 1, 'stroke drawn');
    eq(await page.evaluate(() => getComputedStyle(document.querySelector('#stage svg')).touchAction), 'none', 'touch-action of the input frame');
    // touch events that can be cancelled are cancelled in the input frame (browsers that scroll from touch events)
    const prevented = await page.evaluate(() => {
      const ev = new Event('touchmove', { bubbles: true, cancelable: true });
      document.querySelector('#stage svg').dispatchEvent(ev);
      const ev2 = new Event('contextmenu', { bubbles: true, cancelable: true });
      document.querySelector('#stage svg').dispatchEvent(ev2);
      const ev3 = new Event('touchmove', { bubbles: true, cancelable: true });
      document.querySelector('#target svg').dispatchEvent(ev3);
      return [ev.defaultPrevented, ev2.defaultPrevented, ev3.defaultPrevented];
    });
    eq(prevented.join(','), 'true,true,false', 'cancelled in the input frame only');
    // right click: the atom box opens under the pointer; the menu event that follows on it is cancelled too
    const r = await page.evaluate(() => { const q = document.querySelector('#stage svg').getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
    await page.mouse.move(r.x, r.y);
    await page.mouse.down({ button: 'right' });
    const onBox = await page.evaluate(() => {
      const b = document.querySelector('#stage .cc-ask');
      if (!b) return 'no box';
      const ev = new Event('contextmenu', { bubbles: true, cancelable: true });
      b.dispatchEvent(ev);
      return String(ev.defaultPrevented);
    });
    await page.mouse.up({ button: 'right' });
    await page.keyboard.press('Escape');
    eq(onBox, 'true', 'menu cancelled on the atom box');
    // the frame that shows the structure to copy scrolls the page
    await page.evaluate(() => document.getElementById('target').scrollIntoView({ block: 'center' }));
    const y1 = await page.evaluate(() => window.scrollY);
    const t = await box('#target');
    await swipe(t.x, t.bottom - 10, t.top + 10);
    if (!((await page.evaluate(() => window.scrollY)) > y1)) throw new Error('the showing frame does not scroll');
    eq(await page.evaluate(() => getComputedStyle(document.querySelector('#target svg')).touchAction), 'auto', 'touch-action of the showing frame');
  });

  await test('personal link: the code leaves the address bar, the browser remembers it, "Forget me" removes it', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    pages.push(page);
    await page.goto(url + '#t=' + CODE);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.evaluate(() => location.hash + location.search), '', 'code removed from the address');
    eq(await page.isVisible('#intro'), true, 'opened');
    // a later visit without the code
    await page.goto(url);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.isHidden('#gate'), true, 'remembered');
    // a second tab of the same browser is remembered too
    const page2 = await ctx.newPage();
    await page2.goto(url);
    await page2.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    await page2.close();
    // an entry, then forget: code and entries are removed, the gate comes back
    await page.evaluate(() => document.getElementById('start').click()); // fixed set: its button is hidden without ?set=standard
    await page.selectOption('#step', { index: 12 });
    const rows = page.locator('#mech-steps .mstep [role="group"]');
    for (let k = 0; k < 3; k++) await rows.nth(k).locator('button[data-vote="correct"]').click();
    await page.click('#votes');
    eq(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('curly:')).sort().map((k) => k.split(':')[1]).join(',')), 'code,device,entries', 'code, device tag and entries kept');
    page.once('dialog', (d) => d.accept());
    await page.click('#forget');
    await page.waitForSelector('body[data-ready="gate"]', { timeout: 30000 });
    eq(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('curly:')).join(',')), 'curly:device', 'only the device tag is left');
    // a link with a wrong code says so; the old ?t= form still works
    await page.goto(url + '#t=not-a-code');
    await page.reload();
    await page.waitForSelector('body[data-ready="gate"]', { timeout: 30000 });
    await page.goto(url + '?t=' + CODE);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.evaluate(() => location.search), '', 'query removed');
    await ctx.close();
  });

  await test('"Switch tester" (shared tablet): entries not sent are saved as a file first; code and level removed, entries kept for the code', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    pages.push(page);
    try {
      await page.goto(url + '#t=' + CODE);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      eq(await page.isVisible('#switch'), true, 'button shown');
      eq(await page.textContent('#who-label'), LABEL, 'tester label shown');
      await page.evaluate(() => localStorage.setItem('puzzles:level', 'graduate'));
      // an entry that cannot be sent
      failPosts = true;
      await page.evaluate(() => document.getElementById('start').click());
      await page.selectOption('#step', { index: 12 });
      const rows = page.locator('#mech-steps .mstep [role="group"]');
      for (let k = 0; k < 3; k++) await rows.nth(k).locator('button[data-vote="correct"]').click();
      await page.click('#votes');
      await page.evaluate(() => window.__app.flush());
      // first press: the file is saved and the page stays with this tester
      const download = page.waitForEvent('download');
      await page.click('#switch');
      eq((await download).suggestedFilename().startsWith('curly-entries-' + LABEL + '-'), true, 'file saved');
      eq(await page.isVisible('#gate'), false, 'not switched before the file is saved');
      // second press: sent now, then handed over
      failPosts = false;
      page.once('dialog', (d) => d.accept());
      await page.click('#switch');
      await page.waitForSelector('body[data-ready="gate"]', { timeout: 30000 });
      eq(await page.isVisible('#who'), false, 'no tester shown at the gate');
      eq(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('curly:') || k.startsWith('puzzles:')).sort().join(',')),
        'curly:device,curly:entries:' + LABEL, 'code and level removed, device tag and entries kept');
      // the same tester later: the entries kept come back
      await page.fill('#code', CODE);
      await page.click('#gate-form button');
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      eq((await page.textContent('#intro-msg')).startsWith('1 entries'), true, 'entries kept for the code');
    } finally {
      failPosts = false;
      await ctx.close();
    }
  });

  await test('a tester identifier of 7 characters opens the page under the label of the long code; other identifiers do not', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    pages.push(page);
    await page.goto(url);
    await page.waitForSelector('body[data-ready="gate"]', { timeout: 30000 });
    for (const bad of [LABEL.slice(0, 6), 'abcdef0', LABEL]) {
      await page.fill('#code', bad);
      await page.click('#gate-form button');
      await page.waitForFunction(() => document.getElementById('gate-msg').textContent.includes('not valid'));
      eq(await page.isVisible('#gate'), true, 'refused: ' + bad);
      await page.evaluate(() => { document.getElementById('gate-msg').textContent = ''; });
    }
    await page.fill('#code', ' ' + LABEL.slice(0, 7).toUpperCase() + ' ');
    await page.click('#gate-form button');
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.textContent('#who-label'), LABEL, 'label of the long code');
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.textContent('#who-label'), LABEL, 'remembered');
    const p2 = await (await browser.newContext()).newPage();
    pages.push(p2);
    await p2.goto(url + '#t=' + LABEL.slice(0, 7));
    await p2.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await p2.textContent('#who-label'), LABEL, 'identifier in the link');
  });

  await test('a first name given as an alias opens the page under the label of the code (decision 165)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    pages.push(page);
    await page.goto(url);
    await page.waitForSelector('body[data-ready="gate"]', { timeout: 30000 });
    await page.fill('#code', 'Aliasname');
    await page.click('#gate-form button');
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.textContent('#who-label'), LABEL, 'label of the code');
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.textContent('#who-label'), LABEL, 'remembered');
    await ctx.close();
  });

  await test('a level declared on a daily site (same browser) is recorded without asking', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    pages.push(page);
    await page.goto(url + '#t=' + CODE);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    await page.evaluate(() => localStorage.setItem('puzzles:level', 'postgraduate'));
    await page.reload();
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    await page.evaluate(() => document.getElementById('start').click()); // fixed set: its button is hidden without ?set=standard
    await page.selectOption('#step', { index: 12 });
    const rows = page.locator('#mech-steps .mstep [role="group"]');
    for (let k = 0; k < 3; k++) await rows.nth(k).locator('button[data-vote="correct"]').click();
    await page.click('#votes');
    eq(await page.evaluate(() => window.__entries[0].level), 'postgraduate', 'level recorded');
    await ctx.close();
  });

  await test('a set of problems and letter tasks (built from the fixture problems): a problem is worked through entry after entry, a letter task is recorded without a reading', async () => {
    dailyMode = 'new';
    try {
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
      const page = await ctx.newPage();
      pages.push(page);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url + '?ahead=1#t=' + CODE);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      const n = (type) => newSet.tasks.filter((t) => t.type === type).length;
      if (!n('T5') || !n('T6')) throw new Error('the fixture problems give no problem or no letter task');
      eq(await page.textContent('#daily-info'), 'Tasks of ' + newSet.date + ': ' + n('T5') + (n('T5') === 1 ? ' problem' : ' problems') + ' and ' + n('T6') + ' letter tasks.', 'kinds of tasks of the day');
      await page.click('#start-daily');
      await newSetChecks(page, newSet);
      eq(errors.length, 0, 'page errors: ' + errors.join('; '));
      await ctx.close();
    } finally { dailyMode = 'file'; }
  });

  await test('daily set of the repository: an arrow task is answered from its reference arrows (sets before 2026-12-07), or a problem, when the set has one, and a letter task are done (sets from then on)', async () => {
    const daily = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'daily', 'latest.json'), 'utf8'));
    if (!daily.tasks.length) throw new Error('no daily set in the repository to test with');
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    pages.push(page);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // ?ahead=1: the newest set may be dated Saturday or Sunday, which the page lists from Monday only
    await page.goto(url + '?ahead=1#t=' + CODE);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    if (!(await page.textContent('#daily-info')).includes(daily.date)) throw new Error('date not shown');
    await page.click('#start-daily');
    eq(await page.locator('#step option').count(), daily.tasks.length, 'tasks');
    if (!daily.tasks.some((t) => t.type === 'T1')) {
      // a set built from 2026-12-06 on: problems and letter tasks
      await newSetChecks(page, daily);
      eq(errors.length, 0, 'page errors');
      await ctx.close();
      return;
    }
    eq(await page.evaluate(() => window.__app.tasks.filter((t) => t.type === 'T1').length), 5, 'arrow tasks');
    // The first arrow task of the set whose reference arrows, drawn from their ideal start to their ideal end
    // (an arrow to the space between two atoms ending near the atom that gets the bond), give a reading with the
    // expected structure. Any shape of reference is accepted; the set changes every day.
    let k = -1, rank = -1, ends = null;
    for (let i = 0; i < daily.tasks.length && k < 0; i++) {
      const t = daily.tasks[i];
      if (t.type !== 'T1') continue;
      await page.selectOption('#step', { index: i });
      await page.evaluate(() => document.getElementById('stage').scrollIntoView({ block: 'center' }));
      for (const id of t.drawH || []) {
        // a hydrogen of an atom other than carbon is already shown
        if (!(await page.evaluate((a) => window.__app.input.getScene().atoms.find((x) => x.id === a).h > 0, id))) continue;
        await page.click('#m-h');
        const h = await page.evaluate((a) => { const app = window.__app; return app.input.toClient(app.input.getScene().atoms.find((x) => x.id === a)); }, id);
        await page.mouse.click(h.x, h.y);
      }
      const r = await page.evaluate(([ref, expected]) => {
        const app = window.__app, sc = app.input.getScene();
        const A = (id) => sc.atoms.find((a) => a.id === id);
        if ([].concat(...ref.map((x) => [].concat(x.from.lp || x.from.bond, x.to.atom || x.to.bond || x.to.pair))).some((id) => !A(id))) return null;
        const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        const near = (a, b) => ({ x: a.x + 0.8 * (b.x - a.x), y: a.y + 0.8 * (b.y - a.y) });
        const strokes = ref.map((x) => ({
          start: x.from.lp ? { x: A(x.from.lp).x, y: A(x.from.lp).y } : mid(A(x.from.bond[0]), A(x.from.bond[1])),
          end: x.to.atom ? { x: A(x.to.atom).x, y: A(x.to.atom).y } : x.to.bond ? mid(A(x.to.bond[0]), A(x.to.bond[1])) : near(A(x.to.pair[0]), A(x.to.pair[1])),
        }));
        const found = (smi) => { const have = smi ? smi.split('.') : []; return expected.some((e) => { const c = Scene.canonicalSmiles(app.R, e); return !!c && c.split('.').every((f) => have.includes(f)); }); };
        const readings = Readings.read(sc, strokes).readings.map((x) => Scene.canonical(app.R, x.scene));
        return { rank: readings.findIndex(found), ends: strokes.map((st) => [app.input.toClient(st.start), app.input.toClient(st.end)]) };
      }, [t.reference, t.expected]);
      if (r && r.rank >= 0) { k = i; rank = r.rank; ends = r.ends; }
    }
    if (k < 0) throw new Error('no arrow task of this set is read as expected from its reference arrows');
    for (const [a, b] of ends) await drag(page, a, b, 12);
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    for (let j = 0; j < rank; j++) await page.click('#no');
    await page.click('#yes');
    await page.click('#submit');
    const e = await page.evaluate(() => window.__entries[window.__entries.length - 1]);
    eq(e.step, daily.tasks[k].id, 'task id'); eq(e.accepted, rank, 'reading accepted'); eq(e.submitted.match, true, 'answer');
    eq(errors.length, 0, 'page errors');
    await ctx.close();
  });

  await test('no daily set (empty or missing): "No new task today"; an earlier day can be chosen and started', async () => {
    const index = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'daily', 'index.json'), 'utf8')).days;
    for (const mode of ['none', 'missing']) {
      dailyMode = mode;
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
      const page = await ctx.newPage();
      await page.goto(url + '?ahead=1#t=' + CODE);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      eq(await page.textContent('#daily-info'), 'No new task today.', mode);
      eq(await page.isHidden('#start-daily'), true, mode + ': no start button');
      eq(await page.isHidden('#start'), true, mode + ': the fixed set is not offered');
      eq(await page.locator('#day option').count(), index.length + 1, mode + ': days listed');
      await page.click('#day-prev');
      const last = index[index.length - 1];
      if (!(await page.textContent('#daily-info')).includes(last.date)) throw new Error(mode + ': earlier day not shown');
      await page.click('#start-daily');
      await page.waitForSelector('#entries:not([hidden])');
      eq(await page.locator('#step option').count(), countOf(last), mode + ': tasks of the earlier day');
      await ctx.close();
    }
    dailyMode = 'file';
  });

  await test('day selection: newest day selected, earlier and later buttons, an earlier day starts; the fixed set only with ?set=standard', async () => {
    const index = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'daily', 'index.json'), 'utf8')).days;
    const daily = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'daily', 'latest.json'), 'utf8'));
    if (!daily.tasks.length || index.length < 2) throw new Error('needs a daily set and an earlier day in the repository');
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url + '?ahead=1#t=' + CODE);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.isHidden('#start'), true, 'fixed set hidden');
    eq(await page.inputValue('#day'), daily.date, 'newest day selected');
    eq(await page.locator('#day option').count(), index.length, 'days listed');
    if (!(await page.locator('#day option:checked').textContent()).includes('(latest)')) throw new Error('latest not marked');
    eq(await page.isDisabled('#day-next'), true, 'no later day');
    await page.click('#day-prev');
    const prev = index[index.length - 2];
    eq(await page.inputValue('#day'), prev.date, 'earlier day');
    eq(await page.isDisabled('#day-next'), false, 'later day available');
    if (!(await page.textContent('#daily-info')).includes(prev.date)) throw new Error('date of the earlier day not shown');
    await page.click('#start-daily');
    await page.waitForSelector('#entries:not([hidden])');
    eq(await page.locator('#step option').count(), countOf(prev), 'tasks of the earlier day');
    const tag = 'd' + prev.date.replace(/-/g, '') + '-';
    eq(await page.evaluate((t) => window.__app.tasks.every((x) => x.id.startsWith(t)), tag), true, 'ids of that day');
    // a day whose tasks are all finished in this browser is marked
    await page.evaluate(({ e, key }) => { localStorage.setItem(key, JSON.stringify(e)); }, { e: finishing(prev), key: await page.evaluate(() => window.__app.storeKey) });
    await page.goto(url + '?set=standard&ahead=1');
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.isHidden('#start'), false, 'fixed set shown with ?set=standard');
    const marks = await page.locator('#day option').allTextContents();
    eq(marks.filter((t) => t.includes('✓ done')).length, 1, 'one day marked done');
    if (!marks[index.length - 2].includes('✓ done')) throw new Error('the wrong day is marked');
    await ctx.close();
  });

  await test('?set=pen-check offers the one-off set beside the days; without it, or with an unknown name, no such button', async () => {
    const go = async (query) => {
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
      const page = await ctx.newPage();
      pages.push(page);
      await page.goto(url + query + '#t=' + CODE);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      return page;
    };
    const page = await go('?set=pen-check');
    eq(await page.isVisible('#start-set'), true, 'button shown');
    eq(await page.isHidden('#start'), true, 'standard set not offered');
    await page.click('#start-set');
    const set = require('../data/sets/pen-check.json');
    eq(await page.locator('#step option').count(), set.tasks.length, 'tasks of the set');
    eq(await page.evaluate(() => window.__app.tasks.every((x) => x.type === 'T2')), true, 'copies only');
    eq(await page.evaluate(() => window.__app.tasks[0].id), 'pen1-c01', 'first task');
    eq(await page.isHidden('#start-set', { timeout: 1000 }).catch(() => true), true, 'list hidden while working');
    eq(await page.isVisible('#copy-how'), true, 'fixed line on how to copy');
    const p2 = await go('?set=pen-check-2');
    await p2.click('#start-set');
    const set2 = require('../data/sets/pen-check-2.json');
    eq(await p2.textContent('#instr'), set2.tasks[0].text, 'instruction of the task');
    eq(await p2.isHidden('#copy-how'), true, 'fixed line left out when the task has its own');
    await p2.selectOption('#step', { index: 1 });
    eq(await p2.textContent('#instr'), set2.tasks[1].text, 'instruction of the second task');
    // a set marked alone (page 0.19.0, decisions 113 and 132): shown by itself, no list of days, nothing of the daily page
    const p0 = await go('?set=pen-check');
    eq(await p0.isVisible('#daily-info') && await p0.isVisible('#intro-days') && await p0.isHidden('#intro-set'), true, 'a set not marked alone keeps the days beside it');
    const p3 = await go('?set=letters-1');
    const set3 = require('../data/sets/letters-1.json');
    eq(set3.alone, true, 'set marked alone');
    eq(await p3.isVisible('#start-set'), true, 'button of the set');
    eq(await p3.textContent('#start-set'), 'Start: ' + set3.title, 'title on the button');
    for (const id of ['#daybar', '#daily-info', '#start-daily', '#intro-days', '#start']) eq(await p3.isHidden(id), true, id + ' not shown');
    eq(await p3.isVisible('#intro-set'), true, 'line about the set');
    await p3.click('#start-set');
    eq(await p3.locator('#step option').count(), set3.tasks.length, 'tasks of the set');
    eq(await p3.evaluate(() => window.__app.tasks.every((x) => x.type === 'T6')), true, 'letter tasks only');
    eq(await p3.isVisible('#keep'), true, 'record button'); eq(await p3.isVisible('#refuse-wrap'), true, 'tick');
    eq(await p3.isHidden('#atoms'), true, 'no row of atoms'); eq(await p3.isVisible('#target-wrap'), true, 'structure shown');
    eq(await p3.textContent('#to-days'), 'Back to the start', 'no word about days');
    await p3.click('#to-days');
    for (const id of ['#daybar', '#daily-info', '#start-daily', '#intro-days']) eq(await p3.isHidden(id), true, id + ' not shown after coming back');
    eq(await p3.isVisible('#start-set'), true, 'button of the set again');
    eq(await (await go('')).isHidden('#start-set'), true, 'no button without the parameter');
    eq(await (await go('?set=no-such-set')).isHidden('#start-set'), true, 'no button for an unknown set');
  });

  await test('days dated Saturday or Sunday are listed from the next Monday; ?ahead=1 lists them at once', async () => {
    const Tasks = require(path.join(rootDir, 'src', 'tasks.js'));
    const index = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'daily', 'index.json'), 'utf8')).days;
    const daily = JSON.parse(fs.readFileSync(path.join(rootDir, 'data', 'daily', 'latest.json'), 'utf8'));
    const sat = index.map((d) => d.date).filter((d) => new Date(d + 'T12:00:00Z').getUTCDay() === 6).pop();
    if (!sat) throw new Error('needs a day dated Saturday in data/daily/index.json');
    const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
    // the page clock is moved to noon in New York (17:00 UTC) of the given day
    const open = async (day, query) => {
      const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
      await ctx.addInitScript((shift) => {
        const D = Date;
        class Shifted extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + shift); } static now() { return D.now() + shift; } }
        window.Date = Shifted;
      }, Date.parse(day + 'T17:00:00Z') - Date.now());
      const page = await ctx.newPage();
      await page.goto(url + (query || '') + '#t=' + CODE);
      await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
      const shown = await page.$$eval('#day option', (o) => o.map((x) => x.value));
      const latest = await page.$$eval('#day option', (o) => o.filter((x) => x.textContent.includes('(latest)')).map((x) => x.value));
      const value = await page.inputValue('#day');
      await ctx.close();
      return { shown, latest, value };
    };
    for (const [day, query] of [[sat, ''], [plus(sat, 1), ''], [plus(sat, 2), ''], [sat, '?ahead=1']]) {
      const want = index.filter((d) => query || Tasks.releaseDate(d.date) <= day).map((d) => d.date);
      const got = await open(day, query);
      eq(got.shown.join(' '), want.join(' '), 'days listed on ' + day + (query ? ' with ' + query : ''));
      const newest = query || Tasks.releaseDate(daily.date) <= day ? daily.date : want[want.length - 1];
      eq(got.latest.join(' '), newest, 'latest on ' + day);
      eq(got.value, newest, 'selected on ' + day);
    }
    eq((await open(sat, '')).shown.includes(sat), false, 'a Saturday is not listed on that Saturday');
    eq((await open(plus(sat, 2), '')).shown.includes(sat), true, 'a Saturday is listed on the next Monday');
  });

  await test('a replaced code says so; a pasted link with stray characters still opens; a failure of the page is shown', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url + '#t=' + OLD_CODE);
    await page.waitForSelector('body[data-ready="gate"]', { timeout: 30000 });
    if (!(await page.textContent('#gate-msg')).includes('was replaced')) throw new Error('link with a replaced code: ' + (await page.textContent('#gate-msg')));
    await page.fill('#code', 'something-else');
    await page.click('#gate-form button');
    await page.waitForFunction(() => document.getElementById('gate-msg').textContent.includes('not valid'));
    await page.fill('#code', OLD_CODE.toUpperCase());
    await page.click('#gate-form button');
    await page.waitForFunction(() => document.getElementById('gate-msg').textContent.includes('was replaced'));
    // pasted with a trailing period and spaces
    await page.fill('#code', '  ' + CODE + '. ');
    await page.click('#gate-form button');
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.evaluate(() => localStorage.getItem('curly:code')), CODE, 'stored without the stray characters');
    await ctx.close();
    // a browser without crypto.randomUUID still starts; a script failure is shown with its text
    const ctx2 = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    await ctx2.addInitScript(() => { delete Crypto.prototype.randomUUID; });
    const page2 = await ctx2.newPage();
    await page2.goto(url + '#t=' + CODE);
    await page2.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page2.isHidden('#fatal'), true, 'no failure without randomUUID');
    await page2.evaluate(() => setTimeout(() => { throw new Error('test failure of the page'); }, 0));
    await page2.waitForSelector('#fatal:not([hidden])');
    if (!(await page2.textContent('#fatal-text')).includes('test failure of the page')) throw new Error('failure text');
    await ctx2.close();
  });

  await test('without a code: gate only; wrong code refused; right code opens the page', async () => {
    const { page } = await open({ width: 1100, height: 900 }, false, true);
    eq(await page.isHidden('#work'), true, 'work hidden');
    eq(await page.isVisible('#gate'), true, 'gate shown');
    eq(await page.getAttribute('meta[name="robots"]', 'content'), 'noindex, nofollow', 'robots');
    await page.fill('#code', 'wrong');
    await page.click('#gate-form button');
    await page.waitForFunction(() => document.getElementById('gate-msg').textContent.includes('not valid'));
    await page.fill('#code', ' ' + CODE.toUpperCase() + ' ');
    await page.click('#gate-form button');
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    eq(await page.isVisible('#intro'), true, 'intro shown');
    eq(await page.isHidden('#gate'), true, 'gate hidden');
    eq(await page.locator('#level').count(), 0, 'no level prompt');
    await page.evaluate(() => document.getElementById('start').click()); // fixed set: its button is hidden without ?set=standard
    eq(await page.isVisible('#work'), true, 'work shown');
  });

  await test('entries are sent as they are recorded, and again when completed; failures are kept and retried', async () => {
    posts.length = 0;
    const { page } = await open({ width: 1100, height: 900 });
    const p = await page.evaluate((h) => {
      const { sc, nb, C, mid } = eval('(' + h + ')')();
      const O = sc.atoms.find((a) => a.id.startsWith('s1'));
      const Cc = sc.atoms.find((a) => a.el === 'C' && nb(a).filter((n) => n.atom.el === 'O').length === 2);
      const Oc = nb(Cc).find((n) => n.order === 2).atom;
      return { O: C(O), Cc: C(Cc), m: C(mid(Cc, Oc)), Oc: C(Oc) };
    }, helpers.toString());
    await drag(page, p.O, p.Cc);
    await drag(page, p.m, p.Oc, 10);
    await page.click('#apply');
    await page.waitForSelector('#result:not([hidden])');
    await page.click('#yes');
    await page.evaluate(() => window.__app.flush());
    eq(posts.length, 1, 'posts after confirmation');
    const b = posts[0];
    eq(b.site, 'mechpilot'); eq(b.kind, 'arrows'); eq(b.task, 't1-addition'); eq(b.seq, 0); eq(b.user_level, undefined, 'no level sent');
    if (!/^[0-9a-f]{8}$/.test(b.visitor)) throw new Error('visitor'); if (!/^[0-9a-f-]{36}$/.test(b.session)) throw new Error('session');
    eq(b.payload.accepted, 0); eq(b.payload.submitted, null); eq(b.payload.strokes.length, 2);
    if (JSON.stringify(b).length > 250000) throw new Error('payload size ' + JSON.stringify(b).length);
    await page.click('#submit');
    await page.evaluate(() => window.__app.flush());
    eq(posts.length, 2, 'sent again when completed'); eq(posts[1].seq, 0); eq(posts[1].payload.submitted.match, true);
    // the Worker fails: the entry is kept, the end message says so, and it is sent once the Worker answers
    failPosts = true;
    await page.evaluate(() => window.__entries.push({ kind: 'votes', step: 't4-test', votes: [] }));
    await page.selectOption('#step', { index: 13 });
    await page.click('#next');
    await page.waitForFunction(() => document.getElementById('intro-msg').textContent.includes('could not be sent'));
    eq(await page.evaluate(() => window.__app.unsent.size), 1, 'kept');
    failPosts = false;
    await page.click('#resend');
    await page.waitForFunction(() => document.getElementById('intro-msg').textContent.includes('were sent'));
    eq(await page.evaluate(() => window.__app.unsent.size), 0, 'sent');
    eq(await page.isHidden('#resend'), true, 'nothing left to send');
  });

  await browser.close();

  await test('the entries recorded by these tests replay to the same results (tools/replay.js); a changed stroke does not', async () => {
    const { replay } = require('../tools/replay.js');
    const r = await replay({ entries: collected });
    if (r.failures.length) throw new Error(JSON.stringify(r.failures.slice(0, 3)));
    if (r.count.arrows[1] < 4 || r.count.drawing[1] < 5) throw new Error('too few entries: ' + JSON.stringify(r.count));
    eq(r.count.version, 0, 'versions');
    const changed = JSON.parse(JSON.stringify(collected));
    const d = changed.find((e) => e.kind === 'drawing' && e.accepted && e.strokes.length > 3);
    d.strokes = d.strokes.slice(0, 2);
    const a = changed.find((e) => e.kind === 'arrows' && Number.isInteger(e.accepted));
    a.strokes[0].points[0] = { x: a.strokes[0].points[0].x + 30, y: a.strokes[0].points[0].y + 30 };
    const r2 = await replay({ entries: changed });
    eq(r2.failures.length, 2, 'failures after the change');
    // the export of the Worker has one payload per row
    const r3 = await replay(collected.map((e) => ({ payload: e })));
    eq(r3.failures.length, 0, 'export shape');
  });

  server.close();
  console.log(pass + '/' + total + ' passed');
  process.exit(pass === total ? 0 : 1);
})();
