// Agent ink against the ink of people, offline (no browser, no reviewer): the structures people copied
// (test/fixtures/drawings_2026-11-20.json and later) are drawn by agent testers and read by the recognizer.
// Run: node tools/compare_ink.js [--testers a,b] [--seeds 2]            table of people and testers
//      node tools/compare_ink.js --boundary [--seeds 20] [--testers a,b] share read per boundary measure and band
// To run after each change of tools/agent_ink.js, src/recognize.js or data/ink_profile.json. Nothing is written.
// Decision 81: two columns on double bonds of the drawings read exactly (tools/double_bonds.js): centring of a double
// bond to a letter outside a ring (median; 0 = the two lines on either side of the axis to the letter, 0.5 = one line
// on it) and the share of ring second lines drawn inside the ring. Decision 85: the length of the second line of a C=O
// outside rings over the other line (median). Decision 98 (ink 0.14.0): corners and single C-C lines measured where they
// apply (tools/ink_shape.js, drawings read exactly) in place of the joint gap and wobble of whole strokes: gap where a
// line stops at a corner, share of corners drawn through, middle bow of a line, turning of its middle.
const path = require('path');
const initRDKit = require('@rdkit/rdkit');
const Scene = require('../src/scene.js');
const Recognize = require('../src/recognize.js');
const Ink = require('./agent_ink.js');
const DoubleBonds = require('./double_bonds.js');
const InkShape = require('./ink_shape.js');

const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const chord = (s) => dist(s[0], s[s.length - 1]);
const pathLen = (s) => s.slice(1).reduce((t, p, i) => t + dist(s[i], p), 0);
const median = (v, d) => { const s = v.slice().sort((a, b) => a - b); return s.length ? (s[Math.floor(s.length / 2)]).toFixed(d || 2) : '–'; };
const BOX = { x: 0, y: 0, w: 16, h: 9 };
const MEASURES = ['letterHeight', 'strokeLength'];

function measure(strokes, r, acc) {
  const L = r.L;
  if (!L || !r.bondInk) return;
  const bonds = strokes.filter((s, i) => r.bondInk[i] && s.length > 1);
  for (const s of bonds) acc.strokeLength.push(pathLen(s) / L);
  for (const l of r.labels.filter((x) => !x.typed && x.ink.length && !x.sign)) {
    const ys = [].concat(...l.ink.map((i) => strokes[i])).map((p) => p.y);
    acc.letterHeight.push((Math.max(...ys) - Math.min(...ys)) / L);
  }
}
const newRow = () => ({ n: 0, kinds: {}, acc: Object.fromEntries(MEASURES.map((k) => [k, []])), centring: [], inside: [], co: [], gap: [], through: [], bow: [], turn: [] });

initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
  const err = process.stderr.write;
  const smi = (scene) => { process.stderr.write = () => true; let s = null; try { s = Scene.canonical(R, scene); } catch (e) { /* not a structure */ } process.stderr.write = err; return s; };
  const atoms = (sc) => sc.atoms.map((a) => a.el + (a.q || '')).sort().join(',');
  // exact | atoms differ (one missing, added or misread) | bonds differ
  const kind = (r, want, asked) => (smi(r.scene) === asked ? 'exact' : atoms(r.scene) !== atoms(want) ? 'atoms' : 'bonds');
  const add = (row, strokes, typed, want, asked) => {
    const r = Recognize.recognize(strokes, { nominal: 1.5, labels: typed });
    const k = kind(r, want, asked);
    row.n += 1; row.kinds[k] = (row.kinds[k] || 0) + 1;
    measure(strokes, r, row.acc);
    if (k === 'exact') {
      const sh = InkShape.shape(strokes, r, r.L / 1.5);
      for (const c of sh.corners) { row.through.push(c.through ? 1 : 0); if (!c.through) row.gap.push(c.gap); }
      for (const l of sh.lines) { row.bow.push(l.bow); if (l.turn !== null) row.turn.push(l.turn); }
    }
    if (k === 'exact') for (const x of DoubleBonds.sides(r, strokes, false)) { if (x.kind === 'letter') { row.centring.push(x.c); if (x.el === 'O' && x.ratio !== null) row.co.push(x.ratio); } else row.inside.push(x.inside ? 1 : 0); }
    return k;
  };
  const fixtures = ['drawings_2026-11-20.json', 'drawings_2026-11-25.json'].flatMap((f) => require(path.join('..', 'test', 'fixtures', f)).drawings);
  const targets = [...new Set(fixtures.map((d) => d.asked))].filter((t) => Scene.fromSpecies(R, t.split('.')));
  const testers = (arg('--testers', '') || Ink.TESTERS.rotation.join(',')).split(',').filter(Boolean);
  const draw = (name, t, seed, opt) => {
    const want = Scene.fromSpecies(R, t.split('.'));
    const s = Ink.structure(Ink.drawing(Ink.writer(name), Ink.seedOf(name, t, seed)), want, BOX, opt);
    if (!s.strokes.length) return null;
    return { s, want, strokes: s.strokes.map((st) => st.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p))) };
  };

  if (process.argv.includes('--boundary')) {
    const seeds = Number(arg('--seeds', 20));
    const bands = {}; // measure -> band -> [read, n]
    for (const name of testers) for (const t of targets) for (let seed = 1; seed <= seeds; seed++) {
      const d = draw(name, t, seed, { boundary: true });
      if (!d || !d.s.boundary) continue;
      const [lo, hi] = Ink.BOUNDARY[d.s.boundary.name];
      const band = Math.min(4, Math.floor((5 * (d.s.boundary.value - lo)) / (hi - lo)));
      const r = Recognize.recognize(d.strokes, { nominal: 1.5, labels: d.s.typed || [] });
      const cell = ((bands[d.s.boundary.name] = bands[d.s.boundary.name] || {})[band] = (bands[d.s.boundary.name] || {})[band] || [0, 0]);
      cell[0] += smi(r.scene) === t ? 1 : 0; cell[1] += 1;
    }
    console.log('Boundary attempts read exactly, recognizer ' + Recognize.VERSION + ', agent ink ' + Ink.VERSION + ' (' + testers.join(', ') + '; ' + targets.length + ' structures, ' + seeds + ' seeds)');
    console.log('| Measure | Band | Values | Read exactly |');
    console.log('|---|---|---|---|');
    for (const name of Object.keys(bands)) for (let b = 0; b < 5; b++) {
      const [lo, hi] = Ink.BOUNDARY[name], c = bands[name][b] || [0, 0];
      console.log('| ' + name + ' | ' + (b + 1) + ' | ' + (lo + (b * (hi - lo)) / 5).toFixed(2) + ' to ' + (lo + ((b + 1) * (hi - lo)) / 5).toFixed(2) + ' | ' + c[0] + '/' + c[1] + (c[1] ? ' (' + Math.round((100 * c[0]) / c[1]) + ' %)' : '') + ' |');
    }
    return;
  }

  const seeds = Number(arg('--seeds', 2));
  const rows = {};
  for (const d of fixtures) {
    const key = 'People, ' + (d.pointer === 'mouse' ? 'mouse' : 'pen and touch');
    add((rows[key] = rows[key] || newRow()), d.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] }))), d.typed || [], Scene.fromSpecies(R, d.asked.split('.')), d.asked);
  }
  for (const name of testers) {
    const t0 = Ink.TESTERS.testers[name];
    const key = name + ' (' + [t0.pointer, t0.precision === 'high' ? 'precise' : t0.precision === 'medium' ? 'middle' : 'imprecise'].filter(Boolean).join(', ') + ')';
    for (const t of targets) for (let seed = 1; seed <= seeds; seed++) {
      const d = draw(name, t, seed, {});
      if (d) add((rows[key] = rows[key] || newRow()), d.strokes, d.s.typed || [], d.want, t);
    }
  }
  console.log('Recognizer ' + Recognize.VERSION + ', agent ink ' + Ink.VERSION + ', ' + targets.length + ' structures copied by people, ' + seeds + ' seeds per tester');
  console.log('| Writer | Read exactly | Atoms differ | Bonds differ | Corner gap | Corners drawn through | Line bow | Line turning | Letter height | Stroke length | Double bond to a letter: centring | Ring second lines inside | C=O second line over the other |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [name, r] of Object.entries(rows)) {
    const k = (x) => (r.kinds[x] || 0);
    const inside = r.inside.length ? r.inside.filter(Boolean).length + '/' + r.inside.length + ' (' + Math.round((100 * r.inside.filter(Boolean).length) / r.inside.length) + ' %)' : '–';
    console.log('| ' + name + ' | ' + k('exact') + '/' + r.n + ' (' + Math.round((100 * k('exact')) / r.n) + ' %) | ' + k('atoms') + ' | ' + k('bonds') + ' | ' + median(r.gap, 3) + ' | ' + (r.through.length ? Math.round((100 * r.through.filter(Boolean).length) / r.through.length) + ' %' : '–') + ' | ' + median(r.bow, 3) + ' | ' + median(r.turn) + ' | ' + MEASURES.map((m) => median(r.acc[m])).join(' | ') + ' | ' + median(r.centring) + ' (' + r.centring.length + ') | ' + inside + ' | ' + median(r.co) + ' (' + r.co.length + ') |');
  }
  console.log('Medians, in bond lengths of the drawing (corner gap: where a line stops at a corner; line bow: middle of a single C-C line from its chord; turning: radians per bond length; tools/ink_shape.js); corners, lines and the last three columns on drawings read exactly. The fixtures of people include the drawings the recognizer was tuned on.');
});
