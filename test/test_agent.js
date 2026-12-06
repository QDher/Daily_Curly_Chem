// Tests of the agent tester (tools/agent_ink.js, tools/agent_tester.js; docs/AGENT_TESTER.md).
// Run: node test/test_agent.js. Needs rdkit/ (npm run setup) and Playwright. Last line "N/N passed".
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const Ink = require('../tools/agent_ink.js');
const { labelOf, testerFor, reasons } = require('../tools/agent_tester.js');

let pass = 0, total = 0;
function test(name, fn) {
  total += 1;
  try { fn(); pass += 1; } catch (e) { console.log('FAIL ' + name + ': ' + e.message.split('\n')[0]); }
}
const ok = (c, what) => { if (!c) throw new Error(what); };

// a ring with a carbonyl and a charged oxygen, laid out with bond length 1.5
const ring = (() => {
  const atoms = [];
  for (let i = 0; i < 6; i++) atoms.push({ id: 'a' + i, el: 'C', q: 0, x: 1.5 * Math.cos((i * Math.PI) / 3), y: 1.5 * Math.sin((i * Math.PI) / 3) });
  atoms.push({ id: 'o', el: 'O', q: 0, x: 3, y: 0 });
  atoms.push({ id: 'm', el: 'O', q: -1, x: -3, y: 0 });
  const bonds = [];
  for (let i = 0; i < 6; i++) bonds.push({ a: 'a' + i, b: 'a' + ((i + 1) % 6), order: 1 });
  bonds.push({ a: 'a0', b: 'o', order: 2 }, { a: 'a3', b: 'm', order: 1 });
  return { atoms, bonds };
})();
const box = { x: 0, y: 0, w: 16, h: 9 };
const { SN2, ALDOL, DISULFIDE, build: buildSheet } = require('../tools/agent_convention_sheet.js');
const Readings = require('../src/readings.js');
// rules the testers break on purpose: rule 4 only while they apply it (on hold 2026-12-03 to 12-05, decisions 112, 116)
const breaksOn = () => Object.keys(Ink.BREAKS).filter((k) => Ink.CONVENTION.path || Ink.BREAKS[k].rule !== 4);
const arrowOf = (d) => Ink.arrows(d, SN2.scene, SN2.reference);

test('the same writer and seed give the same ink; another seed gives other ink', () => {
  const w = Ink.writer('john0002');
  const a = JSON.stringify(Ink.structure(Ink.drawing(w, 7), ring, box));
  ok(a === JSON.stringify(Ink.structure(Ink.drawing(Ink.writer('john0002'), 7), ring, box)), 'not reproducible');
  ok(a !== JSON.stringify(Ink.structure(Ink.drawing(w, 8), ring, box)), 'seed has no effect');
  ok(JSON.stringify(arrowOf(Ink.drawing(w, 3))) === JSON.stringify(arrowOf(Ink.drawing(w, 3))), 'arrow not reproducible');
});

test('structure: one typed atom per oxygen, a charge on the charged one; strokes inside the frame', () => {
  const s = Ink.structure(Ink.drawing(Ink.writer('john0004'), 5), ring, box);
  ok(s.typed.filter((t) => t.el === 'O').length === 2, 'typed oxygens');
  ok(s.typed.filter((t) => t.el === null && t.q === -1).length === 1, 'typed charge');
  ok(s.strokes.length >= 3, 'strokes');
  for (const p of [].concat(...s.strokes)) ok(p.x > 0 && p.x < 16 && p.y > 0 && p.y < 9, 'point outside the frame');
  ok(Ink.structure(Ink.drawing(Ink.writer('john0002'), 1), { atoms: [{ id: 'x', el: 'Na', q: 1, x: 0, y: 0 }], bonds: [] }, box).unsupported[0] === 'Na', 'unsupported element');
});

test('copies: hydrogens of heteroatoms are drawn as bonds ending on a typed H, bent at 120 degrees (C=N-H); none on carbon', () => {
  const imine = { atoms: [{ id: 'c1', el: 'C', q: 0, h: 3, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 1, x: 1.3, y: -0.75 }, { id: 'n', el: 'N', q: 0, h: 1, x: 2.6, y: 0 }], bonds: [{ a: 'c1', b: 'c2', order: 1 }, { a: 'c2', b: 'n', order: 2 }] };
  const x = Ink.withHydrogens(imine);
  const hs = x.atoms.filter((a) => a.el === 'H');
  ok(hs.length === 1 && x.bonds.some((b) => b.a === 'n' && b.b === hs[0].id), 'one N-H bond');
  const N = x.atoms.find((a) => a.id === 'n'), C = x.atoms.find((a) => a.id === 'c2'), H = hs[0];
  const v1 = { x: C.x - N.x, y: C.y - N.y }, v2 = { x: H.x - N.x, y: H.y - N.y };
  const angle = (Math.acos((v1.x * v2.x + v1.y * v2.y) / Math.hypot(v1.x, v1.y) / Math.hypot(v2.x, v2.y)) * 180) / Math.PI;
  ok(Math.abs(angle - 120) < 1, 'angle ' + angle);
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  ok(Math.sign(cross(N, C, H)) !== Math.sign(cross(N, C, x.atoms.find((a) => a.id === 'c1'))), 'zig-zag: H opposite the methyl');
  const iminium = { atoms: imine.atoms.map((a) => (a.id === 'n' ? Object.assign({}, a, { q: 1, h: 2 }) : a)), bonds: imine.bonds };
  const s = Ink.structure(Ink.drawing(Ink.writer('john0002'), 5), iminium, box);
  ok(s.typed.filter((t) => t.el === 'H').length === 2, 'two typed H');
  ok(s.typed.filter((t) => t.el === null && t.q === 1).length === 1, 'charge');
  ok(s.strokes.length >= 4, 'strokes ' + s.strokes.length);
  // the page merges typed atoms closer than 0.45 (src/canvas.js): a bond between two labels must be longer
  const chord = (st) => Math.hypot(st[st.length - 1].x - st[0].x, st[st.length - 1].y - st[0].y);
  // (precise testers; imprecise ones draw some short strokes, which is part of their imprecision)
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const name of ['john0002', 'john0003']) {
    const t = Ink.structure(Ink.drawing(Ink.writer(name), seed), iminium, box);
    const shortest = Math.min(...t.strokes.map(chord));
    ok(shortest > 0.45, name + ' seed ' + seed + ': shortest stroke ' + shortest.toFixed(2));
  }
});

test('arrows bulge to the side free of bonds and of the arrows already drawn (ink 0.3.0)', () => {
  // a bond lies under the arrow from (0, 0) to (3, 0.5): count arrows that pass over it, with and without the scene
  const bond = [{ x: 0.9, y: 0.95 }, { x: 2.1, y: 1.15 }];
  const near = (pts) => pts.slice(3, -3).some((p) => {
    const dx = bond[1].x - bond[0].x, dy = bond[1].y - bond[0].y, l2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((p.x - bond[0].x) * dx + (p.y - bond[0].y) * dy) / l2));
    return Math.hypot(p.x - bond[0].x - t * dx, p.y - bond[0].y - t * dy) < 0.3;
  });
  const count = (name, withCtx) => {
    const w = Ink.writer(name);
    let n = 0;
    for (let s = 0; s < 60; s++) {
      const d = Ink.drawing(w, s);
      const pts = Ink.arc(d, { x: 0, y: 0 }, { x: 3, y: 0.5 }, withCtx ? { segs: [bond], prev: [] } : undefined);
      if (near(pts)) n += 1;
    }
    return n;
  };
  for (const name of ['john0002', 'john0003']) {
    const without = count(name, false), withScene = count(name, true);
    ok(withScene <= 3 && withScene < without, name + ': over the bond ' + withScene + ' of 60 with the scene, ' + without + ' without');
  }
  // a second arrow keeps off the first one
  const d = Ink.drawing(Ink.writer('john0002'), 7);
  const first = Ink.arc(d, { x: 0, y: 0 }, { x: 3, y: 0 }, { segs: [], prev: [] });
  const second = Ink.arc(d, { x: 0, y: 0.1 }, { x: 3, y: 0.1 }, { segs: [], prev: [first] });
  const mid = (pts) => pts[Math.floor(pts.length / 2)];
  ok(Math.sign(mid(first).y - 0.05) !== Math.sign(mid(second).y - 0.05), 'the two arcs bulge to opposite sides');
});

test('consistency: habits vary much less between drawings of a consistent tester (john0002, john0004) than of a variable one (john0003, john0005)', () => {
  const spread = (key) => {
    const w = Ink.writer(key);
    const v = [];
    for (let s = 0; s < 60; s++) v.push(Ink.drawing(w, s).style.arrowBend);
    const m = v.reduce((x, y) => x + y, 0) / v.length;
    return Math.sqrt(v.reduce((x, y) => x + (y - m) ** 2, 0) / v.length);
  };
  ok(spread('john0002') * 4 < spread('john0003'), 'john0002 ' + spread('john0002') + ' john0003 ' + spread('john0003'));
  ok(spread('john0004') * 4 < spread('john0005'), 'john0004 ' + spread('john0004') + ' john0005 ' + spread('john0005'));
});

test('precision: inside the place the convention allows, arrow ends of an imprecise tester (john0004) spread more than those of a precise one (john0002)', () => {
  const C2 = SN2.scene.atoms.find((a) => a.id === 'c2');
  const err = (key) => {
    const w = Ink.writer(key);
    let sum = 0, n = 0;
    for (let s = 0; s < 200; s++) {
      const d = Ink.drawing(w, s);
      d.style.undershoot = 0; // the habit is not the noise
      const out = arrowOf(d);
      if (out.convention !== 'ok') continue;
      const e = out.strokes[0][out.strokes[0].length - 1];
      sum += Math.hypot(e.x - C2.x, e.y - C2.y);
      n += 1;
    }
    return sum / n;
  };
  ok(err('john0004') > 1.5 * err('john0002'), 'john0002 ' + err('john0002') + ' john0004 ' + err('john0004'));
});

test('arrow from a lone pair to its own bond, and short arrows, are long enough to be kept by the page (0.5 units)', () => {
  const pathLen = (pts) => pts.slice(1).reduce((m, q, i) => m + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
  for (const name of ['john0002', 'john0003', 'john0004', 'john0005']) for (let s = 0; s < 40; s++) {
    for (const step of [SN2, ALDOL]) {
      const out = Ink.arrows(Ink.drawing(Ink.writer(name), s), step.scene, step.reference);
      for (const st of out.strokes) ok(pathLen(st) >= 0.5, name + ' seed ' + s + ': stroke of ' + pathLen(st).toFixed(2));
    }
  }
});

// The rules of docs/handoff/arrow-convention_2026-11-26.md, checked from the geometry alone (L = 1.5).
const L = 1.5;
const at = (sc, id) => sc.atoms.find((a) => a.id === id);
const bondDirs = (sc, id) => sc.bonds.filter((b) => b.a === id || b.b === id).map((b) => { const o = at(sc, b.a === id ? b.b : b.a), a = at(sc, id); return Math.atan2(o.y - a.y, o.x - a.x); });
const gapDeg = (v, dirs) => dirs.reduce((m, t) => Math.min(m, Math.abs(Math.atan2(Math.sin(Math.atan2(v.y, v.x) - t), Math.cos(Math.atan2(v.y, v.x) - t)))), Math.PI) * 180 / Math.PI;
const segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
// fraction of p along a->b and distance from the line
const along = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); return { f: ((p.x - a.x) * dx + (p.y - a.y) * dy) / (l * l), perp: Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / l }; };
const E = 1e-6;
// which rule an arrow breaks at its start or end (null: none); ref: the reference arrow; sign: charge sign of the atom
function broken(sc, ref, st, sign) {
  const s = st[0], e = st[st.length - 1];
  const out = [];
  if (ref.from.lp) {
    const a = at(sc, ref.from.lp), dirs = bondDirs(sc, a.id), v = { x: s.x - a.x, y: s.y - a.y }, r = Math.hypot(v.x, v.y);
    const atSign = sign && Math.hypot(s.x - sign.x, s.y - sign.y) <= 0.05 * L + E;
    if (r >= 0.5 * L) out.push('lp-start-far');
    else if (dirs.length && sc.bonds.some((b) => (b.a === a.id || b.b === a.id) && segD(s, at(sc, b.a), at(sc, b.b)) <= 0.05 * L)) out.push('lp-start-on-bond');
    else if (!atSign && (r < 0.15 * L - E || r > 0.3 * L + E || (dirs.length && gapDeg(v, dirs) < 30 - E) || sc.bonds.some((b) => segD(s, at(sc, b.a), at(sc, b.b)) < 0.15 * L - E))) out.push('lp-start-other');
  } else {
    const [x, y] = ref.from.bond, t = ref.to;
    const toward = t.atom && (t.atom === x || t.atom === y) ? t.atom : t.atom ? t.via : t.bond ? [x, y].find((u) => t.bond.includes(u)) : [x, y].find((u) => t.pair.includes(u));
    const T = at(sc, toward), O = at(sc, toward === x ? y : x);
    const order = sc.bonds.find((b) => [b.a, b.b].sort().join() === [x, y].sort().join()).order;
    const forms = !!(t.pair || (t.atom && t.atom !== x && t.atom !== y));
    const g = along(s, O, T);
    if (order >= 2 && forms) {
      if (g.f < 0.5) out.push('multiple-start-far-half');
      else if (g.f < 0.55 - E || g.f > 0.75 + E || g.perp > 0.1 * L + E) out.push('multiple-start-other');
    } else if (g.perp >= 0.25 * L) out.push('short-off-bond');
    else if (g.f < 0.25 - E || g.f > 0.75 + E) out.push('bond-start-outer');
    else if (g.perp > 0.1 * L + E) out.push('bond-start-other');
    // rule 4 (ink 0.15.0, readings 0.2.0): the first atom of the bond on the path, as the page finds it; only while the
    // testers apply it (on hold, decision 112)
    if (forms && Ink.CONVENTION.path) {
      const bid = sc.bonds.find((b) => [b.a, b.b].sort().join() === [x, y].sort().join()).id;
      const first = Readings.pathAtom(sc, bid, st);
      if (first !== toward) out.push(first ? 'path-through-other' : 'path-none');
    }
  }
  const atomOk = (id) => { const X = at(sc, id), v = { x: e.x - X.x, y: e.y - X.y }, r = Math.hypot(v.x, v.y); return r <= 0.2 * L + E && (r < 0.05 * L || !bondDirs(sc, id).length || gapDeg(v, bondDirs(sc, id)) >= 30 - E); };
  if (ref.to.atom && !atomOk(ref.to.atom)) out.push('atom-end');
  if (ref.to.bond) { const g = along(e, at(sc, ref.to.bond[0]), at(sc, ref.to.bond[1])); if (g.f < 0.3 - E || g.f > 0.7 + E || g.perp > 0.1 * L + E) out.push('bond-end'); }
  if (ref.to.pair) {
    const src = ref.from.lp ? [ref.from.lp] : ref.from.bond;
    const F = ref.to.pair.find((u) => src.includes(u)), Z = ref.to.pair.find((u) => u !== F);
    const g = along(e, at(sc, F), at(sc, Z));
    const middle = g.f >= 0.45 - E && g.f <= 0.55 + E && g.perp <= 0.1 * L + E;
    if (!middle && !atomOk(Z)) out.push(g.f > 0.55 ? 'pair-end-between' : 'pair-end-other');
  }
  return out;
}

test('convention: arrows that follow it start and end where the rules allow; in a broken attempt one arrow breaks exactly the rule stated', () => {
  const seen = new Set();
  for (const name of ['john0002', 'john0003', 'john0004', 'john0005']) for (let s = 0; s < 150; s++) {
    for (const step of [SN2, ALDOL]) {
      const out = Ink.arrows(Ink.drawing(Ink.writer(name), Ink.seedOf(name, 'conv', s)), step.scene, step.reference);
      const signs = Ink.chargeSigns(step.scene);
      const found = out.strokes.map((st, i) => broken(step.scene, step.reference[i], st, step.reference[i].from.lp ? signs[step.reference[i].from.lp] : null));
      const where = name + ' seed ' + s + ' ' + step.name;
      if (out.convention === 'ok') ok(found.every((f) => !f.length), where + ': ' + JSON.stringify(found));
      else {
        seen.add(out.convention.rule);
        const k = out.convention.arrow - 1;
        ok(found.every((f, i) => (i === k ? f.length === 1 && f[0] === out.convention.rule : !f.length)), where + ': stated ' + out.convention.rule + ' on arrow ' + out.convention.arrow + ', found ' + JSON.stringify(found));
      }
    }
  }
  ok(breaksOn().every((k) => seen.has(k)), 'rules never broken: ' + breaksOn().filter((k) => !seen.has(k)).join(', '));
});

test('rule breaking per attempt: about 20 % for precise testers and 40 % for imprecise ones (decision 55); rules drawn among those that apply', () => {
  for (const [name, rate] of [['john0002', 0.2], ['john0003', 0.2], ['john0004', 0.4], ['john0005', 0.4]]) {
    let n = 0, b = 0;
    const rules = {};
    for (let s = 0; s < 600; s++) {
      const out = Ink.arrows(Ink.drawing(Ink.writer(name), Ink.seedOf(name, 'rate', s)), ALDOL.scene, ALDOL.reference);
      n += 1;
      if (out.convention !== 'ok') { b += 1; rules[out.convention.rule] = (rules[out.convention.rule] || 0) + 1; }
    }
    ok(Math.abs(b / n - rate) < 0.05, name + ': ' + b + ' of ' + n);
    for (const k of breaksOn()) ok((rules[k] || 0) > (0.5 * b) / 6, name + ': ' + k + ' ' + (rules[k] || 0) + ' of ' + b);
  }
  // a step whose arrows allow fewer rules: only those are drawn
  const sn2 = new Set();
  for (let s = 0; s < 300; s++) { const out = Ink.arrows(Ink.drawing(Ink.writer('john0005'), s), SN2.scene, SN2.reference); if (out.convention !== 'ok') sn2.add(out.convention.rule); }
  ok([...sn2].sort().join() === 'bond-start-outer,lp-start-far,lp-start-on-bond,short-off-bond', 'rules on the SN2 step: ' + [...sn2].join());
});

test('copies are drawn as with ink 0.3.0 (same habits and noise for the same seed): only arrows changed in ink 0.4.0', () => {
  const crypto = require('crypto');
  const atoms = [];
  for (let i = 0; i < 6; i++) atoms.push({ id: 'a' + i, el: 'C', q: 0, h: 1, x: 1.5 * Math.cos((i * Math.PI) / 3), y: 1.5 * Math.sin((i * Math.PI) / 3) });
  atoms.push({ id: 'o', el: 'O', q: 0, h: 0, x: 3, y: 0 }, { id: 'm', el: 'N', q: 1, h: 2, x: -3, y: 0 });
  const bonds = [];
  for (let i = 0; i < 6; i++) bonds.push({ a: 'a' + i, b: 'a' + ((i + 1) % 6), order: 1 });
  bonds.push({ a: 'a0', b: 'o', order: 2 }, { a: 'a3', b: 'm', order: 1 });
  const out = [];
  for (const n of ['john0002', 'john0003', 'john0004', 'john0005']) for (let s = 0; s < 25; s++) {
    const d = Ink.drawing(Ink.writer(n), Ink.seedOf(n, '2026-11-26', 'c' + s, 1));
    out.push(Ink.structure(d, { atoms, bonds }, box));
    out.push(['scale', 'rotation', 'trail', 'leftToRight', 'doubleInner', 'doubleGap', 'labelGap', 'arrowBend', 'arrowLeft', 'chargeDx', 'chargeDy', 'speed'].map((k) => d.style[k]));
  }
  const h = crypto.createHash('sha256').update(JSON.stringify(out)).digest('hex');
  ok(h === 'ffb11d51444f542fd17e105505588ef5e1fffc03922dc6a89acc702e6ad15218', 'hash ' + h);
});

test('ink 0.15.0 (decision 116): rule 4 applied again after the hold of decision 112', () => {
  ok(Ink.CONVENTION.path === true && Ink.VERSION === '0.15.0', 'path ' + Ink.CONVENTION.path + ', ink ' + Ink.VERSION);
  ok(breaksOn().includes('path-through-other'), 'path-through-other broken on purpose');
});

test('ink 0.15.0 (R8): an arrow from a bond to a distant atom passes through the atom that forms the bond, also the farther one; read first by readings 0.2.0; broken on purpose through the other', () => {
  rule4();
});

test('ink 0.15.0 (B33, decision 116): fewer overlapping arrows; a second arrow clears the first by its side or a taller arc; the first arrow unchanged', () => {
  // offline measure on the arrow steps of the standard set and the daily sets (ink 0.14.0: 5.7 % with 50 seeds)
  const outp = execFileSync('node', [path.join(__dirname, '..', 'tools', 'arrow_overlaps.js'), '--seeds', '10'], { encoding: 'utf8' });
  const m = outp.match(/attempts with overlapping arrows: (\d+) of (\d+)/);
  ok(m && Number(m[1]) / Number(m[2]) < 0.03, 'overlaps: ' + (m ? m[1] + ' of ' + m[2] : outp));
  // a second arrow whose two sides both run over the first: drawn taller on a side that clears it
  const w = Ink.writer('john0013');
  let cleared = 0, n = 0;
  for (let s = 0; s < 40; s++) {
    const d = Ink.drawing(w, s);
    const first = Ink.arc(d, { x: 0, y: 0 }, { x: 3, y: 0 }, { segs: [], prev: [] });
    const second = Ink.arc(d, { x: 0.6, y: 0 }, { x: 2.4, y: 0 }, { segs: [], prev: [first] });
    const { overlapPair } = require('../tools/arrow_overlaps.js');
    n += 1;
    if (!overlapPair(first, second)) cleared += 1;
  }
  ok(cleared >= 0.9 * n, 'second arrow clear of the first in ' + cleared + ' of ' + n);
  // the first arrow of a step does not depend on B33 (no arrow drawn before it)
  const d1 = Ink.drawing(Ink.writer('john0010'), 3), d2 = Ink.drawing(Ink.writer('john0010'), 3);
  const a = Ink.arc(d1, { x: 0, y: 0 }, { x: 3, y: 0.5 }, { segs: [], prev: [] });
  const b = Ink.arc(d2, { x: 0, y: 0 }, { x: 3, y: 0.5 }, { segs: [] });
  ok(JSON.stringify(a) === JSON.stringify(b), 'first arrow');
});
function rule4() {
  const ref = DISULFIDE.reference[0]; // S-S to the carbon, via the upper sulfur (farther from the carbon)
  let ok1 = 0, other = 0, n = 0;
  for (const name of ['john0010', 'john0007', 'john0012', 'john0013']) for (let s = 0; s < 120; s++) {
    const out = Ink.arrows(Ink.drawing(Ink.writer(name), Ink.seedOf(name, 'r8', s)), DISULFIDE.scene, DISULFIDE.reference);
    const st = out.strokes[0];
    const marked = Readings.pathAtom(DISULFIDE.scene, 'b2', st);
    const strokes = out.strokes.map((x) => ({ start: x[0], end: x[x.length - 1], points: x }));
    const first = Readings.read(DISULFIDE.scene, strokes).readings[0];
    const where = name + ' seed ' + s;
    n += 1;
    if (out.convention !== 'ok' && out.convention.rule === 'path-through-other') {
      other += 1;
      ok(marked === 's2' && out.cases[0].path === 'other', where + ': through ' + marked);
      ok(first && first.arrows[0].to.via === 's2', where + ': reading first not through s2');
      continue;
    }
    ok(marked === 's1' && out.cases[0].path === 'forming', where + ': through ' + marked);
    ok(Math.hypot(st[0].x, st[0].y - 1.5) >= Ink.CONVENTION.pathClear * L - 1e-6, where + ': start in the ring of the other sulfur');
    if (out.convention === 'ok') { ok1 += 1; ok(first && first.arrows[0].to.via === 's1', where + ': intended reading not first'); }
  }
  ok(ok1 > 0.5 * n && other > 0.03 * n, 'attempts ' + n + ', following ' + ok1 + ', through the other ' + other);
  // without the points (readings 0.1.0 behaviour) the nearer sulfur would come first
  const out = Ink.arrows(Ink.ideal(5), DISULFIDE.scene, DISULFIDE.reference, { force: null });
  const ends = out.strokes.map((x) => ({ start: x[0], end: x[x.length - 1] }));
  ok(Readings.read(DISULFIDE.scene, ends).readings[0].arrows[0].to.via === 's2', 'start and end only: the nearer sulfur first');
  ok(ref.to.via === 's1', 'reference');
}

test('the reviewer sheet (tools/agent_convention_sheet.html) is current with the ink', () => {
  const cur = fs.readFileSync(path.join(__dirname, '..', 'tools', 'agent_convention_sheet.html'), 'utf8');
  ok(cur === buildSheet(), 'run node tools/agent_convention_sheet.js');
  ok(cur.includes('agent ink ' + Ink.VERSION), 'ink version in the sheet');
  ok((cur.match(/class="cv-fig cv-wrong"/g) || []).length === breaksOn().length, 'one wrong drawing per rule broken on purpose');
});

test('one tester per day in the order of the rotation from its epoch (john0010, john0007, john0012, john0013 from 2026-12-03); each has its own label', () => {
  const days = ['2026-11-15', '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19'].map(testerFor);
  ok(days.join() === 'john0010,john0007,john0012,john0013,john0010', 'rotation ' + days.join());
  const labels = Object.keys(Ink.TESTERS.testers).map(labelOf);
  ok(new Set(labels).size === labels.length && labels.every((l) => /^[0-9a-f]{8}$/.test(l)), 'labels');
  ok(labelOf('john0002') === 'cf87ec24', 'label of john0002');
  // the labels of people and of Claude Code sessions (data/testers.json) are never those of agent testers
  const people = require('../data/testers.json').sha256.map((h) => h.slice(0, 8));
  ok(!labels.some((l) => people.includes(l)), 'label shared with a person');
  for (const n of Ink.TESTERS.rotation) ok(Ink.TESTERS.testers[n], 'tester ' + n + ' not defined');
  // decision 100 (user, 2026-12-02): pen testers only until touch and mouse are planned
  for (const n of Ink.TESTERS.rotation) ok(Ink.TESTERS.testers[n].pointer === 'pen', n + ' is not a pen tester');
});

test('reasons for a wrong reading: bond order, missing bond, letter, charge', () => {
  const want = { atoms: [{ el: 'C' }, { el: 'O' }], bonds: [{ order: 2 }] };
  ok(reasons(want, { atoms: [{ el: 'C' }, { el: 'O' }], bonds: [{ order: 1 }] }).join() === 'bond-order', 'order');
  ok(reasons(want, { atoms: [{ el: 'C' }, { el: 'O' }], bonds: [] }).join() === 'bond-missing', 'missing');
  ok(reasons(want, { atoms: [{ el: 'C' }, { el: 'N' }], bonds: [{ order: 2 }] }).join() === 'letter', 'letter');
  ok(reasons(want, { atoms: [{ el: 'C' }, { el: 'O', q: -1 }], bonds: [{ order: 2 }] }).join() === 'charge', 'charge');
});

// ---------- ink 0.5.0: ink of people, handwritten letters, boundary attempts (request R4) ----------
const profileScene = (() => {
  // a ring with C=O, an N-H and a negative O: labels, a double bond and a charge
  const atoms = [];
  for (let i = 0; i < 6; i++) atoms.push({ id: 'a' + i, el: 'C', q: 0, h: 1, x: 1.5 * Math.cos((i * Math.PI) / 3), y: 1.5 * Math.sin((i * Math.PI) / 3) });
  atoms.push({ id: 'o', el: 'O', q: 0, h: 0, x: 3, y: 0 }, { id: 'n', el: 'N', q: 0, h: 1, x: -3, y: 0 }, { id: 'm', el: 'O', q: -1, h: 0, x: 0.75, y: -2.8 });
  const bonds = [];
  for (let i = 0; i < 6; i++) bonds.push({ a: 'a' + i, b: 'a' + ((i + 1) % 6), order: 1 });
  bonds.push({ a: 'a0', b: 'o', order: 2 }, { a: 'a3', b: 'n', order: 1 }, { a: 'a5', b: 'm', order: 1 });
  return { atoms, bonds };
})();

test('ink 0.13.0: the middle precision lies between high and low in every noise value and rate; john0010, john0011 and john0012 have it', () => {
  const P = Ink.PRECISION;
  for (const k of Object.keys(P.medium)) {
    const lo = Math.min(P.high[k], P.low[k]), hi = Math.max(P.high[k], P.low[k]);
    ok(P.medium[k] > lo && P.medium[k] < hi, k + ' ' + P.medium[k]);
  }
  ok(Ink.BOUNDARY.rate.medium > Ink.BOUNDARY.rate.high && Ink.BOUNDARY.rate.medium < Ink.BOUNDARY.rate.low, 'boundary rate');
  for (const n of ['john0010', 'john0012']) ok(Ink.TESTERS.testers[n].precision === 'medium' && Ink.TESTERS.rotation.includes(n), n);
  for (const n of ['john0006', 'john0008']) ok(Ink.TESTERS.testers[n].precision === 'high' && !Ink.TESTERS.rotation.includes(n), n + ' kept, out of the rotation');
  // john0011 (touch) and john0009 (mouse) keep their traits, out of the rotation from 2026-12-03 (decision 100)
  ok(Ink.TESTERS.testers.john0011.precision === 'medium' && Ink.TESTERS.testers.john0011.pointer === 'touch' && !Ink.TESTERS.rotation.includes('john0011'), 'john0011');
  ok(Ink.TESTERS.testers.john0009.pointer === 'mouse' && !Ink.TESTERS.rotation.includes('john0009'), 'john0009');
});

test('ink 0.5.0: testers with a pointer type take their habits between the quantiles of people that fit their precision', () => {
  for (const name of ['john0006', 'john0007', 'john0008', 'john0009', 'john0010', 'john0011', 'john0012', 'john0013']) {
    const w = Ink.writer(name);
    ok(w.profile && w.traits.pointer, name + ': no profile');
    for (const [m, q] of Object.entries(w.profile)) {
      const [lo, hi] = Ink.QRANGE[w.traits.precision][Ink.SIDE[m]];
      ok(q >= lo && q <= hi, name + ' ' + m + ' ' + q);
    }
  }
  ok(!Ink.writer('john0002').profile, 'john0002 has no profile');
  // quantiles: p50 of the pen joint gap at q 0.5
  ok(Math.abs(Ink.quantileOf('pen', 'jointGap', 0.5) - require('../data/ink_profile.json').pointers.pen.jointGap.p50) < 1e-9, 'quantile');
});

test('ink 0.7.0: the share of the atoms other than carbon written by hand is the tester\'s hand (people of its pointer type), with samples of people; the others typed', () => {
  for (const name of ['john0006', 'john0009']) {
    let hand = 0, atoms = 0;
    const w = Ink.writer(name);
    for (let s = 0; s < 120; s++) {
      const out = Ink.structure(Ink.drawing(w, Ink.seedOf('hand', s)), profileScene, box);
      const letters = out.hand.filter((x) => x !== '-').length;
      hand += letters;
      // labelled atoms: O, N, O and the H of N (drawn as a bond)
      atoms += 4;
      ok(out.typed.filter((t) => t.el).length + letters === 4, 'every labelled atom is typed or written: seed ' + s);
      for (const p of [].concat(...out.strokes)) ok(p.x > -0.5 && p.x < 16.5 && p.y > -0.5 && p.y < 9.5, 'point outside the frame');
    }
    ok(Math.abs(hand / atoms - w.traits.hand) < 0.08, name + ' share written by hand ' + (hand / atoms).toFixed(2) + ' for hand ' + w.traits.hand);
  }
});

test('ink 0.7.0: bonds meet at a typed atom as at a corner (no gap left short of it), except in a boundary attempt on the letter gap', () => {
  const near = (out, t) => Math.min(...out.strokes.filter((st) => st.length > 2).flatMap((st) => [st[0], st[st.length - 1]]).map((p) => Math.hypot(p.x - t.x, p.y - t.y))) / out.L;
  const plain = [], gapped = [];
  for (let s = 0; s < 150; s++) {
    const d = Ink.drawing(Ink.writer('john0009'), Ink.seedOf('typed', s));
    d.forceBoundary = null;
    const out = Ink.structure(d, profileScene, box);
    for (const t of out.typed.filter((x) => x.el && x.el !== 'H')) plain.push(near(out, t));
    const d2 = Ink.drawing(Ink.writer('john0009'), Ink.seedOf('typed', s));
    d2.forceBoundary = { name: 'letterGap', value: 0.4 };
    const out2 = Ink.structure(d2, profileScene, box);
    for (const t of out2.typed.filter((x) => x.el && x.el !== 'H')) gapped.push(near(out2, t));
  }
  const med = (v) => v.slice().sort((a, b) => a - b)[Math.floor(v.length / 2)];
  ok(plain.length > 200 && med(plain) < 0.15, 'typed atom to nearest bond end, median ' + med(plain).toFixed(3) + ' L (' + plain.length + ')');
  ok(med(gapped) > 0.3, 'letter gap boundary 0.4 L: median ' + med(gapped).toFixed(3) + ' L');
});

test('ink 0.7.0: strokes go on through the next bond with the probability of the pointer type (TRAIL): fewer strokes for touch than for pen', () => {
  const strokes = (name) => {
    // every atom typed (hand 0): the strokes are the bond strokes and the second line of the one double bond
    const w = Ink.writer(name);
    w.traits = Object.assign({}, w.traits, { hand: 0 });
    let n = 0;
    for (let s = 0; s < 80; s++) {
      const d = Ink.drawing(w, Ink.seedOf('trail', s));
      d.forceBoundary = null;
      const out = Ink.structure(d, profileScene, box);
      ok(!out.hand.length, 'nothing written by hand');
      n += out.strokes.length - 1;
    }
    return n / 80;
  };
  ok(Ink.TRAIL.pen[1] < Ink.TRAIL.touch[0], 'ranges');
  const pen = strokes('john0006'), touch = strokes('john0008');
  ok(touch < pen, 'strokes per drawing: pen ' + pen.toFixed(2) + ', touch ' + touch.toFixed(2));
});

test('ink 0.5.0: boundary attempts in about 20 % (precise) and 40 % (imprecise) of the copies, one measure across its range, recorded', () => {
  for (const [name, rate] of [['john0006', 0.2], ['john0007', 0.4]]) {
    let b = 0;
    const seen = new Set();
    for (let s = 0; s < 400; s++) {
      const out = Ink.structure(Ink.drawing(Ink.writer(name), Ink.seedOf('boundary', s)), profileScene, box);
      if (!out.boundary) continue;
      b += 1;
      seen.add(out.boundary.name);
      const [lo, hi] = Ink.BOUNDARY[out.boundary.name];
      ok(out.boundary.value >= lo && out.boundary.value <= hi, name + ' value ' + JSON.stringify(out.boundary));
    }
    ok(Math.abs(b / 400 - rate) < 0.06, name + ': ' + b + ' of 400');
    // the only double bond of this structure is a C=O: no length boundary on it (ink 0.12.0, decision 85)
    ok(seen.size === 2 && seen.has('letterGap') && seen.has('secondLineSpacing'), name + ': measures ' + [...seen].join());
  }
  // a structure without labels or multiple bonds has no measure to vary
  const plain = { atoms: [{ id: 'c1', el: 'C', q: 0, h: 3, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 3, x: 1.5, y: 0 }], bonds: [{ a: 'c1', b: 'c2', order: 1 }] };
  for (let s = 0; s < 50; s++) ok(!Ink.structure(Ink.drawing(Ink.writer('john0007'), s), plain, box).boundary, 'boundary on ethane');
});

test('ink 0.5.0: a boundary on the second line sets its length and spacing as given', () => {
  const ethene = { atoms: [{ id: 'c1', el: 'C', q: 0, h: 2, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 2, x: 1.5, y: 0 }], bonds: [{ a: 'c1', b: 'c2', order: 2 }] };
  const d = Ink.drawing(Ink.writer('john0006'), 3);
  d.forceBoundary = { name: 'secondLineLength', value: 0.4 };
  const out = Ink.structure(d, ethene, box);
  const chord = (st) => Math.hypot(st[st.length - 1].x - st[0].x, st[st.length - 1].y - st[0].y);
  const [a, b] = out.strokes.map(chord).sort((x, y) => x - y);
  ok(Math.abs(a / b - 0.4) < 0.06, 'second line / first ' + (a / b).toFixed(2));
});

test('ink 0.6.0: in a boundary attempt (standard set) one graded measure is set on one arrow, at its value; the other arrows follow the convention; inside is the check of the convention', () => {
  const seen = new Set();
  let inside = 0, n = 0;
  for (const name of ['john0006', 'john0007']) for (let s = 0; s < 200; s++) {
    for (const step of [SN2, ALDOL]) {
      const out = Ink.arrows(Ink.drawing(Ink.writer(name), Ink.seedOf(name, 'bm', s)), step.scene, step.reference, { boundary: true });
      const bd = out.boundary;
      ok(out.convention === 'boundary' && bd && Ink.ARROW_BOUNDARY[bd.name], 'no boundary');
      const [lo, hi] = Ink.ARROW_BOUNDARY[bd.name].range;
      ok(bd.value >= lo && bd.value <= hi, 'value ' + JSON.stringify(bd));
      seen.add(bd.name);
      const signs = Ink.chargeSigns(step.scene);
      const found = out.strokes.map((st, i) => broken(step.scene, step.reference[i], st, step.reference[i].from.lp ? signs[step.reference[i].from.lp] : null));
      found.forEach((f, i) => { if (i !== bd.arrow - 1) ok(!f.length, 'other arrow ' + (i + 1) + ' breaks ' + f.join()); });
      ok(bd.inside === !found[bd.arrow - 1].length, 'inside flag ' + JSON.stringify(bd) + ' ' + found[bd.arrow - 1].join());
      // the measure is where it says: distance of a lone-pair start, distance of an end from its atom
      const st = out.strokes[bd.arrow - 1], ref = step.reference[bd.arrow - 1];
      if (bd.name === 'lpDistance') { const a = at(step.scene, ref.from.lp); ok(Math.abs(Math.hypot(st[0].x - a.x, st[0].y - a.y) / L - bd.value) < 1e-6, 'lpDistance'); }
      if (bd.name === 'atomEnd') { const X = at(step.scene, ref.to.atom), e = st[st.length - 1]; ok(Math.abs(Math.hypot(e.x - X.x, e.y - X.y) / L - bd.value) < 1e-6, 'atomEnd'); }
      n += 1; inside += bd.inside ? 1 : 0;
    }
  }
  ok(seen.size === Object.keys(Ink.ARROW_BOUNDARY).length, 'measures seen: ' + [...seen].join());
  ok(inside > 0.15 * n && inside < 0.6 * n, 'inside ' + inside + ' of ' + n);
});

test('ink 0.6.0: on the standard set every copy with a measure to vary is a boundary attempt', () => {
  for (let s = 0; s < 60; s++) {
    const out = Ink.structure(Ink.drawing(Ink.writer('john0006'), s), profileScene, box, { boundary: true });
    ok(out.boundary && Ink.BOUNDARY[out.boundary.name], 'seed ' + s);
  }
});

// End to end: the standard set with the precise, consistent tester, in a temporary folder
let run = null;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-'));
try {
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_tester.js'), '--agent', 'john0002', '--date', '2026-11-15', '--sets', 'standard', '--out', dir], { stdio: 'pipe', timeout: 300000 });
} catch (e) { /* exit code 1 is checked through the run record */ }
try { run = JSON.parse(fs.readFileSync(path.join(dir, 'run-2026-11-15-john0002.json'), 'utf8')); } catch (e) { run = null; }

test('end to end: the page is driven through all arrow and copy tasks of the standard set without error', () => {
  ok(run, 'no run record');
  ok(run.errors.length === 0, 'errors: ' + run.errors.join('; '));
  ok(run.summary.arrows.tasks === 6 && run.summary.copies.tasks === 4, 'tasks ' + run.summary.arrows.tasks + ' ' + run.summary.copies.tasks);
  ok(run.attempts.filter((a) => a.outcome === 'not-done').length === 4, 'T3 and T4 left out');
});

test('end to end: the entries file carries the agent label and every entry replays', () => {
  const label = labelOf('john0002');
  ok(run && run.tester === 'john0002' && run.label === label, 'tester and label in the record');
  ok(run.file === 'curly-entries-' + label + '-' + run.device + '.json', 'file name ' + run.file);
  const doc = JSON.parse(fs.readFileSync(path.join(dir, run.file), 'utf8'));
  ok(doc.tester === label && doc.entries.every((e) => e.tester === label), 'label');
  ok(run.replay.of > 0 && run.replay.replayed === run.replay.of, 'replayed ' + run.replay.replayed + '/' + run.replay.of);
  ok(!doc.entries.some((e) => e.kind === 'questionnaire' || e.kind === 'votes' || e.kind === 'remark'), 'no questions, votes or remarks');
});

test('end to end: each attempt is linked to the entries it recorded, with its seed and habits', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(dir, run.file), 'utf8'));
  const seqs = new Set(doc.entries.map((e) => e.seq));
  const done = run.attempts.filter((a) => a.attempt > 0);
  ok(done.every((a) => Number.isInteger(a.seed) && a.style && typeof a.style.scale === 'number'), 'seed and habits');
  ok(done.filter((a) => a.entries).every((a) => a.entries.every((s) => seqs.has(s))), 'entry links');
  const linked = new Set([].concat(...done.map((a) => a.entries || [])));
  ok(linked.size === doc.entries.length, 'linked ' + linked.size + ' of ' + doc.entries.length);
});

test('end to end: on the standard set every arrow attempt is a boundary attempt (ink 0.6.0), recorded with its measure; arrows inside the convention are read as intended', () => {
  const t1 = run.attempts.filter((a) => a.type === 'T1' && a.attempt > 0);
  ok(t1.every((a) => a.convention === 'boundary' && a.boundary && Ink.ARROW_BOUNDARY[a.boundary.name] && typeof a.boundary.inside === 'boolean'), 'boundary recorded');
  ok(t1.every((a) => Array.isArray(a.arrowCases) && a.arrowCases.length === a.strokes), 'arrow cases recorded');
  ok(run.summary.arrows.boundary === t1.length, 'summary of boundary attempts');
  // with exact intent and small noise, an attempt whose varied arrow stays inside the convention is read as intended
  // (t1-cc-bond aside: its new bond is longer than the page reaches when it ends at the middle)
  const inside = t1.filter((a) => a.boundary.inside && a.task !== 't1-cc-bond');
  ok(inside.length && inside.every((a) => a.outcome === 'accepted'), 'inside the convention, not accepted: ' + inside.filter((a) => a.outcome !== 'accepted').map((a) => a.task).join(', '));
});

// End to end, ink 0.5.0 and 0.6.0: john0006 on the standard set (letters written by hand go through the page; every
// copy is a boundary attempt)
let run6 = null;
const dir6 = fs.mkdtempSync(path.join(os.tmpdir(), 'agent6-'));
try { execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_tester.js'), '--agent', 'john0006', '--date', '2026-11-26', '--sets', 'standard', '--out', dir6], { stdio: 'pipe', timeout: 300000 }); } catch (e) { /* checked below */ }
try { run6 = JSON.parse(fs.readFileSync(path.join(dir6, 'run-2026-11-26-john0006.json'), 'utf8')); } catch (e) { run6 = null; }

test('end to end: john0006 does the standard set without error; every standard copy is a boundary attempt and records hand; entries replay', () => {
  ok(run6, 'no run record');
  ok(run6.errors.length === 0, 'errors: ' + run6.errors.join('; '));
  ok(run6.ink === Ink.VERSION && run6.traits.pointer === 'pen', 'ink and pointer');
  const copies = run6.attempts.filter((a) => a.type === 'T2');
  ok(copies.length >= 4 && copies.every((a) => Array.isArray(a.hand) && a.boundary && Ink.BOUNDARY[a.boundary.name]), 'hand and boundary recorded');
  ok(run6.replay.of > 0 && run6.replay.replayed === run6.replay.of, 'replayed ' + run6.replay.replayed + '/' + run6.replay.of);
  ok(run6.summary.copies.standard === copies.filter((a) => a.set === 'standard').length, 'standard copies counted');
});

// ---------- ink 0.8.0: boundary panel (request R6, decision 71) ----------
test('panel copy: only the measure changes between values (same strokes elsewhere); one letter by hand with a sample read as its label; others typed; mark', () => {
  const sc = { atoms: [{ id: 'c1', el: 'C', q: 0, h: 3, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 0, x: 1.3, y: 0.75 }, { id: 'o', el: 'O', q: 0, h: 0, x: 1.3, y: 2.25 }, { id: 'c3', el: 'C', q: 0, h: 3, x: 2.6, y: 0 }],
    bonds: [{ a: 'c1', b: 'c2', order: 1 }, { a: 'c2', b: 'o', order: 2 }, { a: 'c2', b: 'c3', order: 1 }] };
  const a = Ink.panelCopy(sc, box, { name: 'letterGap', value: 0.05, atom: 'o' }, 1), b = Ink.panelCopy(sc, box, { name: 'letterGap', value: 0.45, atom: 'o' }, 1);
  ok(a.hand.length === 1 && a.hand[0] === 'O' && !a.typed.some((t) => t.el === 'O'), 'one O by hand, not typed');
  ok(Ink.panelSample('O').read === 'O', 'sample read as its label');
  ok(a.boundary.panel && a.boundary.name === 'letterGap' && a.boundary.value === 0.05, 'boundary recorded');
  ok(a.mark && a.mark.atoms.length === 1 && a.mark.bonds.length === 1, 'mark');
  // the two C-C bonds are identical; the C=O bond and its second line differ
  const same = (s1, s2) => s1.length === s2.length && s1.every((p, i) => Math.abs(p.x - s2[i].x) < 1e-9 && Math.abs(p.y - s2[i].y) < 1e-9);
  ok(same(a.strokes[0], b.strokes[0]) && same(a.strokes[2], b.strokes[2]), 'other bonds unchanged');
  ok(!same(a.strokes[1], b.strokes[1]), 'bond to the letter changed');
  const c = Ink.panelCopy(sc, box, { name: 'secondLineLength', value: 0.5, bond: ['c2', 'o'] }, 1);
  ok(!c.hand.length && c.typed.some((t) => t.el === 'O'), 'second line measure: every atom typed');
  const chord = (st) => Math.hypot(st[st.length - 1].x - st[0].x, st[st.length - 1].y - st[0].y);
  ok(Math.abs(chord(c.strokes[3]) / chord(c.strokes[1]) - 0.5) < 0.03, 'second line length ' + (chord(c.strokes[3]) / chord(c.strokes[1])).toFixed(3));
  // ink 0.10.0 (decision 78): the spacing value is the smallest gap between the second line (its ends left out) and its bond
  const segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
  const gapOf = (st, bond) => { const k = Math.floor(0.15 * (st.length - 1)); return Math.min(...st.slice(k, st.length - k).map((p) => Math.min(...bond.slice(1).map((q, i) => segD(p, bond[i], q))))); };
  for (const v of [0.03, 0.05, 0.1]) {
    const g = Ink.panelCopy(sc, box, { name: 'secondLineSpacing', value: v, bond: ['c2', 'o'] }, 1);
    ok(Math.abs(gapOf(g.strokes[3], g.strokes[1]) / g.L - v) < 1e-6, 'smallest gap ' + (gapOf(g.strokes[3], g.strokes[1]) / g.L).toFixed(4) + ' for ' + v);
  }
});

test('panel arrows: the measure, arrow and value given; the other arrows keep the convention; mark names the arrow', () => {
  const out = Ink.panelArrows(SN2.scene, SN2.reference, { name: 'lpDistance', value: 0.6, arrow: 1 }, 3);
  ok(out.boundary.panel && out.boundary.name === 'lpDistance' && out.boundary.value === 0.6 && out.boundary.arrow === 1, JSON.stringify(out.boundary));
  const a = at(SN2.scene, 'o1'), st = out.strokes[0];
  ok(Math.abs(Math.hypot(st[0].x - a.x, st[0].y - a.y) / L - 0.6) < 1e-6, 'start at 0.6 L');
  ok(!broken(SN2.scene, SN2.reference[1], out.strokes[1], null).length, 'second arrow keeps the convention');
  ok(out.mark.arrow === 1 && out.mark.atoms.length === 1, 'mark');
  const far = Ink.panelArrows(SN2.scene, SN2.reference, { name: 'lpDistance', value: 0.2, arrow: 1 }, 3);
  ok(far.strokes[1].every((p, i) => p.x === out.strokes[1][i].x && p.y === out.strokes[1][i].y), 'the other arrow is the same at another value');
  let threw = false;
  try { Ink.panelArrows(SN2.scene, SN2.reference, { name: 'pairEnd', value: 0.6, arrow: 1 }, 1); } catch (e) { threw = true; }
  ok(threw, 'a measure that does not apply is refused');
});

test('panel tool: 9 measures x 5 values x 3 drawings, values at band centres, fixed mixed order, offline reading; boundary attempts of daily runs not listed while it is open', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-'));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_panel.js'), '--out', out, '--date', '2026-01-05', '--seeds', '1'], { stdio: 'pipe' });
  const run = JSON.parse(fs.readFileSync(path.join(out, 'runs', '2026-01-05_panel1.json'), 'utf8'));
  const index = JSON.parse(fs.readFileSync(path.join(out, 'runs', 'index.json'), 'utf8'));
  ok(run.attempts.length === 135 && run.tasks.length === 9, 'counts ' + run.attempts.length + ', ' + run.tasks.length);
  for (const t of run.tasks) {
    const list = run.attempts.filter((a) => a.task === t.id);
    ok(list.length === 15 && new Set(list.map((a) => a.attempt)).size === 15, t.id + ' drawings');
    const [lo, hi] = t.range;
    t.values.forEach((v, i) => ok(Math.abs(v - (lo + ((hi - lo) * (i + 0.5)) / 5)) < 1e-3 && list.filter((a) => a.boundary.value === v).length === 3, t.id + ' value ' + v));
    ok(list.every((a) => a.question && a.mark && a.listed && a.panel && typeof a.read === 'boolean'), t.id + ' fields');
    ok(list.some((a, i) => i > 0 && a.boundary.value < list[i - 1].boundary.value), t.id + ' order mixed');
    ok(run.offline[t.id].read.length === 5, t.id + ' offline');
  }
  ok(index.length === 1 && index[0].panel.open === true && index[0].tester === 'panel', 'index line');
  const D = require('../tools/agent_review_data.js');
  ok(D.panelIsOpen(index) && !D.listedOf({ boundary: { name: 'letterGap' } }, { traits: { precision: 'low' } }, true), 'not listed while open');
  ok(D.listedOf({ boundary: { name: 'letterGap' } }, { traits: { precision: 'high' } }, false), 'listed when no panel is open');
  const B = require('../tools/agent_boundaries.js');
  ok(B.thresholds([1, 2, 3], [true, true, false]) === 'between 2 (yes) and 3 (no)' && B.thresholds([1, 2], [true, true]) === 'all accepted', 'phase 1 rule');
  fs.rmSync(out, { recursive: true, force: true });
});

test('panel phase 2: the 80 / 20 rule, the 50 % point, no sharp threshold after round 3, reviewers who disagree; values inside the range', () => {
  const B = require('../tools/agent_boundaries.js');
  const P = require('../tools/agent_panel.js');
  const c = (y, n) => ({ yes: y, n });
  const t = { band: 0.1, accepted: 'lo', round: 1 };
  ok(B.phase2Rule([0.2, 0.25, 0.3, 0.35], [c(12, 12), c(11, 12), c(1, 12), c(0, 12)], {}, t).determined.lo === 0.25, 'determined');
  ok(!B.phase2Rule([0.2, 0.25, 0.3, 0.35], [c(9, 9), c(9, 9), c(0, 9), c(0, 9)], {}, t).determined, 'fewer than 10 judgements: not determined');
  const nd = B.phase2Rule([0.2, 0.25, 0.3, 0.35], [c(12, 12), c(8, 12), c(5, 12), c(2, 12)], {}, t);
  ok(!nd.determined && Math.abs(nd.fifty - 0.2833) < 1e-3 && /next round/.test(nd.outcome), 'next round around the 50 % point: ' + nd.outcome);
  ok(/no sharp threshold/.test(B.phase2Rule([0.2, 0.25, 0.3, 0.35], [c(12, 12), c(8, 12), c(5, 12), c(2, 12)], {}, Object.assign({}, t, { round: 3 })).outcome), 'round 3');
  const dis = B.phase2Rule([0.2, 0.25, 0.3, 0.35], [c(12, 12), c(6, 12), c(6, 12), c(6, 12)], { a: [c(6, 6), c(6, 6), c(6, 6), c(6, 6)], b: [c(6, 6), c(0, 6), c(0, 6), c(0, 6)] }, t);
  ok(dis.disagree && /reviewers disagree/.test(dis.outcome), 'disagree');
  const hi = B.phase2Rule([0.2, 0.25, 0.3, 0.35], [c(0, 12), c(1, 12), c(11, 12), c(12, 12)], {}, Object.assign({}, t, { accepted: 'hi' }));
  ok(hi.determined && hi.determined.lo === 0.25 && hi.determined.hi === 0.3, 'accepted on the high side');
  const v = P.targetValues({ center: 0.02, band: 0.1, range: [0, 0.5] });
  ok(v.length === 4 && v[0] === 0 && Math.abs(v[1] - v[0] - 0.05) < 1e-9, 'values kept inside the range: ' + v.join());
});

test('panel phase 2: from phase 1 answers the tool writes round 1 for the relevant measures only (4 values x 6 drawings), and closes the open panel', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'panel2-'));
  const tool = path.join(__dirname, '..', 'tools', 'agent_panel.js');
  execFileSync('node', [tool, '--out', path.join(out, 'p1'), '--date', '2026-01-05', '--seeds', '1'], { stdio: 'pipe' });
  const run1 = JSON.parse(fs.readFileSync(path.join(out, 'p1', 'runs', '2026-01-05_panel1.json'), 'utf8'));
  // two reviewers: letter gap accepted below 0.3, every other measure accepted at every value
  for (const id of ['r1', 'r2']) {
    const d = path.join(out, 'answers', 'reviews', id, 'answers');
    fs.mkdirSync(d, { recursive: true });
    for (const a of run1.attempts) fs.writeFileSync(path.join(d, [run1.runId, a.set, a.task, a.attempt].join('__') + '.json'),
      JSON.stringify({ runId: run1.runId, set: 'panel', task: a.task, attempt: a.attempt, expected: a.task === 'letterGap' && a.boundary.value > 0.3 ? 'no' : 'yes', asked: 'panel', reviewer: id }));
  }
  const log = execFileSync('node', [tool, '--phase', '2', '--runs', path.join(out, 'p1', 'runs'), '--answers', path.join(out, 'answers'), '--out', path.join(out, 'p2'),
    '--index', path.join(out, 'p1', 'runs', 'index.json'), '--date', '2026-01-06', '--seeds', '1'], { stdio: 'pipe' }).toString();
  const run2 = JSON.parse(fs.readFileSync(path.join(out, 'p2', 'runs', '2026-01-06_panel2r1.json'), 'utf8'));
  const index = JSON.parse(fs.readFileSync(path.join(out, 'p2', 'runs', 'index.json'), 'utf8'));
  // the page reads the letter gap up to 0.35 and the reviewers up to 0.25: relevant; the others closed
  ok(run2.tasks.length === 1 && run2.tasks[0].measure === 'letterGap' && run2.tasks[0].target.round === 1, 'targets ' + run2.tasks.map((t) => t.id).join());
  ok(run2.tasks[0].values.length === 4 && run2.attempts.length === 24 && run2.panel.phase === 2 && run2.panel.round === 1, 'round size');
  ok(run2.tasks[0].values[0] < 0.3 && run2.tasks[0].values[3] > 0.3, 'values around the threshold: ' + run2.tasks[0].values.join());
  ok(new Set(run2.attempts.map((a) => a.seed + a.structure + a.boundary.value)).size === 24, 'no drawing repeated');
  ok(index.length === 2 && index[0].panel.open === false && index[1].panel.open === true, 'phase 1 closed, round 1 open');
  ok(/closed in phase 1/.test(log), 'closed measures listed');
  // round 1 not judged yet: the next call waits
  let waited = false;
  try { execFileSync('node', [tool, '--phase', '2', '--runs', path.join(out, 'p2', 'runs'), '--answers', path.join(out, 'answers'), '--out', path.join(out, 'p3'), '--seeds', '1'], { stdio: 'pipe' }); } catch (e) { waited = e.status === 2; }
  ok(waited, 'waits for judgements');
  fs.rmSync(out, { recursive: true, force: true });
});

test('panel, second pass of phase 1: values half a band lower on other structures, closes the first pass; the threshold table adds both passes (10 values)', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'panel1b-'));
  const tool = path.join(__dirname, '..', 'tools', 'agent_panel.js');
  execFileSync('node', [tool, '--out', path.join(out, 'a'), '--date', '2026-01-05', '--seeds', '1'], { stdio: 'pipe' });
  execFileSync('node', [tool, '--pass', '2', '--out', path.join(out, 'b'), '--date', '2026-01-06', '--seeds', '1', '--index', path.join(out, 'a', 'runs', 'index.json')], { stdio: 'pipe' });
  const r1 = JSON.parse(fs.readFileSync(path.join(out, 'a', 'runs', '2026-01-05_panel1.json'), 'utf8'));
  const r2 = JSON.parse(fs.readFileSync(path.join(out, 'b', 'runs', '2026-01-06_panel1b.json'), 'utf8'));
  const index = JSON.parse(fs.readFileSync(path.join(out, 'b', 'runs', 'index.json'), 'utf8'));
  ok(r2.attempts.length === 135 && r2.panel.phase === 1 && r2.panel.pass === 2, 'second pass');
  for (const t of r2.tasks) {
    const t1 = r1.tasks.find((x) => x.id === t.id);
    const band = (t.range[1] - t.range[0]) / 5;
    ok(t.values.every((v, i) => Math.abs(v - (t1.values[i] - band / 2)) < 1e-3), t.id + ' values shifted');
    if (t.id !== 'pairEnd') ok(t.structures.every((x) => !t1.structures.includes(x)), t.id + ' other structures');
  }
  ok(index[0].panel.open === false && index[1].panel.open === true, 'first pass closed');
  // answers: letter gap accepted up to 0.25 in both passes, by two reviewers
  for (const run of [r1, r2]) for (const id of ['r1', 'r2']) {
    const d = path.join(out, 'answers', 'reviews', id, 'answers');
    fs.mkdirSync(d, { recursive: true });
    for (const a of run.attempts.filter((x) => x.task === 'letterGap')) fs.writeFileSync(path.join(d, [run.runId, a.set, a.task, a.attempt].join('__') + '.json'),
      JSON.stringify({ runId: run.runId, set: 'panel', task: a.task, attempt: a.attempt, expected: a.boundary.value <= 0.25 ? 'yes' : 'no', asked: 'panel', reviewer: id }));
  }
  fs.mkdirSync(path.join(out, 'runs'));
  fs.copyFileSync(path.join(out, 'a', 'runs', '2026-01-05_panel1.json'), path.join(out, 'runs', 'p1.json'));
  fs.copyFileSync(path.join(out, 'b', 'runs', '2026-01-06_panel1b.json'), path.join(out, 'runs', 'p1b.json'));
  const rows = require('../tools/agent_boundaries.js').panelTable(path.join(out, 'runs'), path.join(out, 'answers'));
  const lg = rows.find((r) => r.phase === 1 && r.measure === 'letterGap');
  ok(lg.values.length === 10 && lg.all.every((c) => c.n === 6), 'letter gap: 10 values, 6 judgements each');
  ok(lg.threshold.reviewers === 'between 0.25 (yes) and 0.3 (no)', 'threshold to half a band: ' + lg.threshold.reviewers);
  ok(/2026-01-05_panel1 \+ 2026-01-06_panel1b|2026-01-06_panel1b \+ 2026-01-05_panel1/.test(lg.runId), 'both passes: ' + lg.runId);
  fs.rmSync(out, { recursive: true, force: true });
});

test('drawing check: finer drawings at the values of phase 1 (6 per value, four structures), proposed rules with the reading they give; agreement table', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'check-'));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_panel.js'), '--check', '--out', out, '--date', '2026-01-07', '--seeds', '1'], { stdio: 'pipe' });
  const run = JSON.parse(fs.readFileSync(path.join(out, 'check.json'), 'utf8'));
  const P = require('../tools/agent_panel.js');
  ok(run.panel.phase === 1 && run.panel.pass === 3 && run.tasks.length === 3 && run.ruleTasks.length === 3, 'parts');
  for (const t of run.tasks) {
    const phase1 = P.valuesOf(t.id, 1).concat(P.valuesOf(t.id, 2));
    ok(t.values.every((v) => phase1.includes(v)), t.id + ' values of phase 1');
    ok(t.structures.length === 4, t.id + ' four structures');
    for (const v of t.values) ok(run.attempts.filter((a) => a.task === t.id && a.boundary.value === v).length === 6, t.id + ' 6 drawings at ' + v);
  }
  for (const r of run.ruleTasks) {
    const list = run.attempts.filter((a) => a.set === 'rules' && a.task === r.id);
    ok(list.length === 16 && list.every((a) => a.reading && a.question && a.mark && typeof a.rule.verdict === 'boolean'), r.id + ' drawings');
    ok(list.every((a) => a.rule.verdict === (r.accept === 'max' ? a.boundary.value <= r.limit : a.boundary.value >= r.limit)), r.id + ' verdict follows the limit');
    ok(list.some((a) => a.rule.verdict) && list.some((a) => !a.rule.verdict), r.id + ' both sides of the limit');
    const used = Object.values(P.STRUCTURES).concat(Object.values(P.STRUCTURES2)).flat().map((x) => x[1]);
    ok(r.structures.every((x) => !used.includes(x.split('/')[1])), r.id + ' structures not used before');
  }
  // one reviewer agreeing with every rule reading
  const d = path.join(out, 'answers', 'reviews', 'r1', 'answers');
  fs.mkdirSync(d, { recursive: true });
  for (const a of run.attempts.filter((x) => x.set === 'rules')) fs.writeFileSync(path.join(d, [run.runId, a.set, a.task, a.attempt].join('__') + '.json'), JSON.stringify({ runId: run.runId, set: 'rules', task: a.task, attempt: a.attempt, expected: 'yes', asked: 'rule' }));
  fs.mkdirSync(path.join(out, 'runs'), { recursive: true });
  fs.copyFileSync(path.join(out, 'check.json'), path.join(out, 'runs', 'check.json'));
  const rows = require('../tools/agent_boundaries.js').rulesTable(path.join(out, 'runs'), path.join(out, 'answers'));
  ok(rows.length === 3 && rows.every((r) => r.n === 16 && r.agree === 16), 'agreement table');
  fs.rmSync(out, { recursive: true, force: true });
});

test('ink 0.12.0: the second line of a C=O is drawn from people\'s C=O lines (not shortened like an inner line); length boundary attempts leave a C=O alone', () => {
  const DB = require('../tools/double_bonds.js');
  const Rec = require('../src/recognize.js');
  // acetone and benzaldehyde laid out with bond length 1.5
  const acetone = { atoms: [{ id: 'a', el: 'C', h: 3, x: -1.3, y: -0.75 }, { id: 'b', el: 'C', h: 0, x: 0, y: 0 }, { id: 'c', el: 'C', h: 3, x: 1.3, y: -0.75 }, { id: 'o', el: 'O', h: 0, x: 0, y: 1.5 }].map((x) => Object.assign({ q: 0 }, x)),
    bonds: [{ a: 'a', b: 'b', order: 1 }, { a: 'b', b: 'c', order: 1 }, { a: 'b', b: 'o', order: 2 }] };
  const ratios = [];
  for (const name of ['john0006', 'john0007', 'john0008', 'john0009']) for (let seed = 1; seed <= 10; seed++) {
    const dr = Ink.drawing(Ink.writer(name), Ink.seedOf(name, 'acetone', seed));
    const s = Ink.structure(dr, acetone, box, {});
    ok(!s.boundary || s.boundary.name !== 'secondLineLength', 'no length boundary on a C=O');
    const strokes = s.strokes.map((st) => st.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p)));
    const r = Rec.recognize(strokes, { nominal: 1.5, labels: s.typed });
    for (const x of DB.sides(r, strokes, false)) if (x.kind === 'letter' && x.el === 'O' && x.ratio !== null) ratios.push(x.ratio);
  }
  ratios.sort((x, y) => x - y);
  const med = ratios[Math.floor(ratios.length / 2)];
  ok(ratios.length >= 20 && med >= 0.8, 'C=O second line over the other: median ' + (med || 0).toFixed(2) + ' of ' + ratios.length);
  // panel drawings: a C=O that is not the panel bond is drawn at people's C=O median, the panel bond at the value asked
  const scene = { atoms: acetone.atoms.concat([{ id: 'd', el: 'C', q: 0, h: 2, x: 2.6, y: 0 }, { id: 'e', el: 'C', q: 0, h: 2, x: 3.9, y: -0.75 }]), bonds: acetone.bonds.concat([{ a: 'c', b: 'd', order: 2 }, { a: 'd', b: 'e', order: 1 }]) };
  const chord = (st) => Math.hypot(st[st.length - 1].x - st[0].x, st[st.length - 1].y - st[0].y);
  const out = Ink.panelCopy(scene, box, { name: 'secondLineLength', value: 0.3, bond: ['c', 'd'] }, 3);
  const second = out.strokes.slice(scene.bonds.length);
  ok(second.length === 2, 'two second lines');
  const [coLine, ccLine] = [second[0], second[1]];
  ok(chord(coLine) / chord(out.strokes[2]) > 0.8, 'C=O second line ' + (chord(coLine) / chord(out.strokes[2])).toFixed(2));
  ok(Math.abs(chord(ccLine) / chord(out.strokes[3]) - 0.3) < 0.05, 'panel C=C second line ' + (chord(ccLine) / chord(out.strokes[3])).toFixed(2));
});

test('ink 0.14.0: lines bow and turn, and stop short of corners, as people\'s lines do (measured as people are, tools/ink_shape.js)', () => {
  const Shape = require('../tools/ink_shape.js');
  const Rec = require('../src/recognize.js');
  const prof = require('../data/ink_profile.json').pointers.pen;
  // a chain of six carbons and a cyclohexane, laid out with bond length 1.5
  const zig = { atoms: [0, 1, 2, 3, 4, 5].map((i) => ({ id: 'z' + i, el: 'C', q: 0, h: 2, x: 1.3 * i, y: i % 2 ? 0.75 : 0 })), bonds: [0, 1, 2, 3, 4].map((i) => ({ a: 'z' + i, b: 'z' + (i + 1), order: 1 })) };
  const ring = { atoms: [0, 1, 2, 3, 4, 5].map((i) => ({ id: 'r' + i, el: 'C', q: 0, h: 2, x: 1.5 * Math.cos((Math.PI / 3) * i), y: 1.5 * Math.sin((Math.PI / 3) * i) })), bonds: [0, 1, 2, 3, 4, 5].map((i) => ({ a: 'r' + i, b: 'r' + ((i + 1) % 6), order: 1 })) };
  const m = { bow: [], turn: [], gap: [] };
  for (const sc of [zig, ring]) for (let seed = 1; seed <= 12; seed++) {
    const s = Ink.structure(Ink.drawing(Ink.writer('john0010'), Ink.seedOf('john0010', 'shape' + sc.atoms[0].id, seed)), sc, box, {});
    const strokes = s.strokes.map((st) => st.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p)));
    const r = Rec.recognize(strokes, { nominal: 1.5, labels: s.typed });
    if (r.scene.atoms.length !== 6) continue;
    const sh = Shape.shape(strokes, r, r.L / 1.5);
    for (const l of sh.lines) { m.bow.push(l.bow); if (l.turn !== null) m.turn.push(l.turn); }
    for (const c of sh.corners) if (!c.through) m.gap.push(c.gap);
  }
  const med = (v) => v.slice().sort((x, y) => x - y)[Math.floor(v.length / 2)];
  // within people's p10 to p90 of the pen, and below the values of ink 0.13.0 (bow 0.032, turning 1.16, gap 0.135)
  for (const [k, key, old] of [['bow', 'lineBow', 0.032], ['turn', 'lineTurn', 1.16], ['gap', 'cornerGap', 0.135]]) {
    const v = med(m[k]);
    ok(m[k].length >= 20 && v >= prof[key].p10 && v <= prof[key].p90 && v < old, k + ': median ' + (v || 0).toFixed(3) + ' of ' + m[k].length + ', people p10 ' + prof[key].p10 + ' p90 ' + prof[key].p90);
  }
});

test('ink 0.11.0: ring second lines inside the ring; a double bond to a letter drawn as a pair around the axis to the letter (measured as people are, tools/double_bonds.js)', () => {
  const DB = require('../tools/double_bonds.js');
  const Rec = require('../src/recognize.js');
  // benzaldehyde laid out with bond length 1.5 (Kekule ring)
  const atoms = [];
  for (let i = 0; i < 6; i++) atoms.push({ id: 'a' + i, el: 'C', q: 0, h: i ? 1 : 0, x: 1.5 * Math.cos((i * Math.PI) / 3), y: 1.5 * Math.sin((i * Math.PI) / 3) });
  atoms.push({ id: 'c', el: 'C', q: 0, h: 1, x: 3, y: 0 }, { id: 'o', el: 'O', q: 0, h: 0, x: 3.75, y: 1.3 });
  const bonds = [];
  for (let i = 0; i < 6; i++) bonds.push({ a: 'a' + i, b: 'a' + ((i + 1) % 6), order: i % 2 ? 1 : 2 });
  bonds.push({ a: 'a0', b: 'c', order: 1 }, { a: 'c', b: 'o', order: 2 });
  const sc = { atoms, bonds };
  const ring = [], centring = [];
  for (const name of ['john0006', 'john0008']) for (let seed = 1; seed <= 12; seed++) {
    const dr = Ink.drawing(Ink.writer(name), Ink.seedOf(name, 'benzaldehyde', seed));
    dr.forceBoundary = null;
    const s = Ink.structure(dr, sc, box, {});
    const strokes = s.strokes.map((st) => st.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p)));
    const r = Rec.recognize(strokes, { nominal: 1.5, labels: s.typed });
    // drawings read with the same atoms and the four double bonds only
    if (r.scene.atoms.length !== 8 || r.scene.bonds.filter((b) => b.order === 2).length !== 4) continue;
    for (const x of DB.sides(r, strokes, false)) (x.kind === 'ring' ? ring : centring).push(x.kind === 'ring' ? x.inside : x.c);
  }
  // the ink puts every ring line inside; the measure cannot always tell the bond from its second line when both are
  // about as long (touch: large joint gaps), so 95 %
  ok(ring.length >= 30 && ring.filter(Boolean).length >= 0.95 * ring.length, 'ring second lines inside: ' + ring.filter(Boolean).length + '/' + ring.length);
  centring.sort((a, b) => a - b);
  ok(centring.length >= 10 && centring[Math.floor(centring.length / 2)] < 0.3, 'centring median ' + (centring[Math.floor(centring.length / 2)] || 0).toFixed(2) + ' of ' + centring.length);
  // the measure on a hand-made pair: lines at +0.1 and -0.1 L of the axis, and at 0 and 0.2 L
  const pair = (o1, o2) => {
    const strokes = [[{ x: 0, y: 0 }, { x: 1.5, y: 0 }].map((p) => ({ x: p.x, y: p.y + o1 * 1.5 })), [{ x: 0.1, y: 0 }, { x: 1.4, y: 0 }].map((p) => ({ x: p.x, y: p.y + o2 * 1.5 }))].map((st) => [0, 0.25, 0.5, 0.75, 1].map((t) => ({ x: st[0].x + t * (st[1].x - st[0].x), y: st[0].y + t * (st[1].y - st[0].y) })));
    const res = { L: 1.5, bondInk: [true, true], scene: { atoms: [{ id: 'c', el: 'C', x: 0, y: 0 }, { id: 'o', el: 'O', x: 1.5, y: 0 }], bonds: [{ a: 'c', b: 'o', order: 2 }] } };
    return DB.sides(res, strokes, false)[0].c;
  };
  ok(Math.abs(pair(0.1, -0.1)) < 1e-9 && Math.abs(pair(0, 0.2) - 0.5) < 1e-9, 'centring 0 and 0.5');
});

test('drawing check 3: 4 values half a band apart around the 50 % points of check 2, at least 14 drawings per value, structures not used before; set C on C=C outside rings', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'check3-'));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_panel.js'), '--check3', '--out', out, '--date', '2026-01-09', '--seeds', '1'], { stdio: 'pipe' });
  const run = JSON.parse(fs.readFileSync(path.join(out, 'check.json'), 'utf8'));
  const P = require('../tools/agent_panel.js');
  ok(run.panel.separate && run.panel.check === 3 && run.runId === '2026-01-09_drawcheck3' && run.tasks.length === 3, 'run');
  for (const t of run.tasks) {
    ok(t.values.length === 4 && t.values.slice(1).every((v, i) => Math.abs(v - t.values[i] - (t.values[1] - t.values[0])) < 1e-9), t.id + ' 4 values, equal steps');
    for (const v of t.values) ok(run.attempts.filter((a) => a.task === t.id && a.boundary.value === v).length >= 14, t.id + ' 14 drawings at ' + v);
  }
  const used = Object.values(P.STRUCTURES).concat(Object.values(P.STRUCTURES2)).flat().map((x) => x[1]).concat(P.CHECK.rules.flatMap((r) => r.structures.map((x) => x[1])), P.CHECK2.gap.structures.map((x) => x[1]), P.CHECK2.length.structures.map((x) => x[1]));
  for (const t of run.tasks) ok(t.structures.every((x) => !used.includes(x.split('/')[1])), t.id + ' structures not used before');
  ok(run.attempts.filter((a) => a.task === 'secondLineChain').every((a) => a.variant === 'chain'), 'set C variant');
  ok(P.CHECK3.chain.structures.length === 5 && P.CHECK3.gap.structures.length === 7 && P.CHECK3.inner.structures.length === 7, 'structures');
  fs.rmSync(out, { recursive: true, force: true });
});

test('drawing check 4: one page per measure; at least 15 drawings per value (12 per kind outside rings); kinds of bond as intended', () => {
  const P = require('../tools/agent_panel.js');
  const { ringOf } = require('../tools/double_bonds.js');
  for (const [which, perValue] of [['gap', 15], ['ring', 15], ['outside', 24]]) {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'check4-'));
    execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_panel.js'), '--check4', which, '--out', out, '--date', '2026-01-10', '--seeds', '1'], { stdio: 'pipe' });
    const run = JSON.parse(fs.readFileSync(path.join(out, 'check.json'), 'utf8'));
    ok(run.panel.separate && run.panel.check === 4 && run.panel.measure === which && run.runId === '2026-01-10_drawcheck4' + which && run.tasks.length === 1 && run.page.title, which + ' run');
    const t = run.tasks[0];
    for (const v of t.values) ok(run.attempts.filter((a) => a.boundary.value === v).length === perValue, which + ' ' + perValue + ' drawings at ' + v);
    const kinds = new Set(run.attempts.map((a) => a.variant));
    ok([...kinds].every((k) => Object.keys(P.CHECK4[which].kinds).includes(k)), which + ' kinds ' + [...kinds].join(','));
    if (which === 'outside') for (const v of t.values) for (const k of ['chain', 'letter']) ok(run.attempts.filter((a) => a.boundary.value === v && a.variant === k).length === 12, 'outside ' + k + ' 12 at ' + v);
    fs.rmSync(out, { recursive: true, force: true });
  }
  ok(typeof ringOf === 'function' && P.CHECK4.outside.variants.join() === 'chain,letter', 'variants');
});

test('drawing check 2: smallest gap and second line on the inner or outer side, 10 drawings per value and side, structures not used before; outer side drawn away from the neighbours; check table', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'check2-'));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_panel.js'), '--check2', '--out', out, '--date', '2026-01-08', '--seeds', '1'], { stdio: 'pipe' });
  const run = JSON.parse(fs.readFileSync(path.join(out, 'check.json'), 'utf8'));
  const P = require('../tools/agent_panel.js');
  ok(run.panel.separate && run.runId === '2026-01-08_drawcheck2' && run.tasks.length === 2 && !run.ruleTasks && run.page && run.page.title, 'run');
  const gap = run.tasks.find((t) => t.id === 'secondLineGap'), side = run.tasks.find((t) => t.id === 'secondLineSide');
  for (const v of gap.values) ok(run.attempts.filter((a) => a.task === gap.id && a.boundary.value === v).length === 10, 'gap: 10 drawings at ' + v);
  for (const v of side.values) for (const s of ['inner', 'outer']) ok(run.attempts.filter((a) => a.task === side.id && a.variant === s && a.boundary.value === v).length === 10, 'side ' + s + ': 10 drawings at ' + v);
  ok(run.attempts.length === 140, 'drawings ' + run.attempts.length);
  const used = Object.values(P.STRUCTURES).concat(Object.values(P.STRUCTURES2)).flat().map((x) => x[1]).concat(P.CHECK.rules.flatMap((r) => r.structures.map((x) => x[1])));
  for (const t of run.tasks) ok(t.structures.every((x) => !used.includes(x.split('/')[1])), t.id + ' structures not used before');
  // the outer line lies on the other side of the bond than the inner one (same structure, same value)
  const sc = { atoms: [{ id: 'a', el: 'C', x: 0, y: 0 }, { id: 'b', el: 'C', x: 1.5, y: 0 }, { id: 'c', el: 'C', x: -0.75, y: 1.3 }, { id: 'd', el: 'C', x: 2.25, y: 1.3 }].map((x) => Object.assign({ q: 0, h: 0 }, x)),
    bonds: [{ a: 'a', b: 'b', order: 2 }, { a: 'a', b: 'c', order: 1 }, { a: 'b', b: 'd', order: 1 }] };
  const mid = (st) => st.reduce((m, p) => m + p.y, 0) / st.length;
  const inner = Ink.panelCopy(sc, box, { name: 'secondLineLength', value: 0.5, bond: ['a', 'b'] }, 1), outer = Ink.panelCopy(sc, box, { name: 'secondLineLength', value: 0.5, bond: ['a', 'b'], side: 'outer' }, 1);
  const yBond = mid(inner.strokes[0]);
  ok(Math.sign(mid(inner.strokes[3]) - yBond) === Math.sign(mid(inner.strokes[1]) - yBond) && Math.sign(mid(outer.strokes[3]) - yBond) === -Math.sign(mid(inner.strokes[1]) - yBond), 'inner toward the neighbours, outer away');
  // check table: simulated answers yes from the recognizer's limit
  const d = path.join(out, 'answers', 'reviews', 'r1', 'answers');
  fs.mkdirSync(d, { recursive: true });
  for (const a of run.attempts) {
    const t = run.tasks.find((x) => x.id === a.task), lim = typeof t.limit === 'object' ? t.limit[a.variant] : t.limit;
    fs.writeFileSync(path.join(d, [run.runId, a.set, a.task, a.attempt].join('__') + '.json'), JSON.stringify({ runId: run.runId, set: 'panel', task: a.task, attempt: a.attempt, expected: a.boundary.value >= lim ? 'yes' : 'no', asked: 'panel' }));
  }
  fs.mkdirSync(path.join(out, 'runs'), { recursive: true });
  fs.copyFileSync(path.join(out, 'check.json'), path.join(out, 'runs', 'check.json'));
  const B = require('../tools/agent_boundaries.js');
  const rows = B.checkTable(path.join(out, 'runs'), path.join(out, 'answers'));
  ok(rows.length === 3 && rows.every((r) => r.judged === r.values.length * 10), 'rows: ' + rows.length);
  ok(rows.find((r) => r.task === 'secondLineGap').determined.lo === 0.04, 'gap step between 0.04 and 0.05');
  ok(rows.find((r) => r.variant === 'outer').determined.lo === 0.45, 'outer step between 0.45 and 0.55');
  ok(!B.panelTable(path.join(out, 'runs'), path.join(out, 'answers')).length, 'not added to phase 1');
  fs.rmSync(out, { recursive: true, force: true });
});

test('reviewers named by tester label (decision 115): every reviewer of data/reviewers.json is a person of data/testers.json; tools print the label', () => {
  const crypto = require('crypto');
  const R = require('../data/reviewers.json').reviewers;
  const people = require('../data/testers.json').sha256.slice(0, 6).map((h) => h.slice(0, 8));
  const labels = Object.values(R).map((r) => r.tester);
  ok(labels.length >= 2 && new Set(labels).size === labels.length, 'one label per reviewer');
  for (const l of labels) ok(people.includes(l), l + ' is the label of a person in data/testers.json');
  for (const l of labels) ok(!/^(cf87ec24|55a54912|4f85c0b1|cdf81363)$/.test(l) && l !== crypto.createHash('sha256').update('agent-john0010').digest('hex').slice(0, 8), l + ' is not an agent');
  const B = require('../tools/agent_boundaries.js');
  for (const [id, r] of Object.entries(R)) ok(B.who(id) === r.tester, 'printed as ' + r.tester);
  ok(B.who('u_notlisted_123456') === 'u_notlis', 'unlisted id: first 8 characters');
  const TH = require('../tools/review_thresholds.json').copies;
  for (const [m, t] of Object.entries(TH)) for (const k of Object.keys(t.fifty)) ok(k === 'all' || labels.includes(k), m + ': fifty key ' + k + ' is a reviewer label');
});

test('ink 0.9.0: copies record the values they used; boundary attempts stay in the uncertain zones; review data lists copies near a threshold or not confirmed, and a share of the others', () => {
  const D = require('../tools/agent_review_data.js');
  const TH = require('../tools/review_thresholds.json').copies;
  for (const m of Object.keys(TH)) ok(Ink.BOUNDARY[m][0] === TH[m].zone[0] && Ink.BOUNDARY[m][1] === TH[m].zone[1], m + ' zone');
  let seen = 0;
  for (let s = 0; s < 60; s++) {
    const out = Ink.structure(Ink.drawing(Ink.writer('john0006'), Ink.seedOf('measures', s)), profileScene, box);
    ok(out.measures && Array.isArray(out.measures.letterGap), 'measures');
    // one value per bond end at a handwritten letter (a second line's ends included); none without a letter
    const letters = out.hand.filter((x) => x !== '-').length;
    ok(letters ? out.measures.letterGap.length >= letters : out.measures.letterGap.length === 0, 'letter gaps (' + out.measures.letterGap.length + ', ' + out.hand.join('') + ')');
    ok(out.measures.secondLineLength.length === 1 && out.measures.secondLineSpacing.length === 1, 'one second line');
    if (out.boundary) { const [lo, hi] = Ink.BOUNDARY[out.boundary.name]; ok(out.boundary.value >= lo && out.boundary.value <= hi, 'boundary in its zone'); seen += 1; }
  }
  ok(seen > 0, 'boundary attempts seen');
  const run = { traits: { precision: 'high' } };
  ok(D.listedOf({ type: 'T2', outcome: 'confirmed', seed: 1, measures: { letterGap: [0.25] } }, run, false), 'near a threshold: listed');
  ok(D.listedOf({ type: 'T2', outcome: 'flagged', seed: 1, measures: { letterGap: [0.05] } }, run, false), 'not confirmed: listed');
  let listed = 0;
  for (let k = 0; k < 400; k++) if (D.listedOf({ type: 'T2', outcome: 'confirmed', seed: k, measures: { letterGap: [0.05], secondLineLength: [0.8], secondLineSpacing: [0.2] } }, run, false)) listed += 1;
  ok(listed > 30 && listed < 90, 'clear copies sampled: ' + listed + ' of 400');
});

// ---------- copies set apart (decision 89) ----------
test('review data 0.10.0 (decision 116): every copy of john0012 listed on the run dates 2026-12-05 to 2026-12-18, not before or after, nor for another tester', () => {
  const D = require('../tools/agent_review_data.js');
  const copy = { type: 'T2', outcome: 'confirmed', seed: 3, measures: { letterGap: [0.05], secondLineLength: [0.8], secondLineSpacing: [0.2] } };
  const run = (tester, date) => ({ tester, date, traits: { precision: 'medium' } });
  let inside = 0, before = 0, other = 0;
  for (let k = 0; k < 200; k++) {
    const c = Object.assign({}, copy, { seed: k });
    if (D.listedOf(c, run('john0012', '2026-12-10'), false)) inside += 1;
    if (D.listedOf(c, run('john0012', '2026-12-04'), false) || D.listedOf(c, run('john0012', '2026-12-19'), false)) before += 1;
    if (D.listedOf(c, run('john0010', '2026-12-10'), false)) other += 1;
  }
  ok(inside === 200, 'inside the dates: ' + inside + ' of 200');
  ok(before < 100 && other < 100, 'outside the dates ' + before + ', other tester ' + other + ' (sample of the clear copies only)');
  ok(D.VERSION === '0.11.0' && D.ALL_COPIES.john0012[0] === '2026-12-05', 'version and dates');
});

test('set apart: a copy with OH written on the O of a C=O is set apart with its atom; a copy of an alcohol is not; panels and people are not read', () => {
  const SetApart = require('../tools/agent_set_apart.js');
  const InkS = require('../src/ink.js');
  const ketone = { atoms: [{ id: 'c1', el: 'C', q: 0, h: 3, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 0, x: 1.3, y: 0.75 }, { id: 'o', el: 'O', q: 0, h: 1, x: 1.3, y: 2.25 }, { id: 'c3', el: 'C', q: 0, h: 3, x: 2.6, y: 0 }],
    bonds: [{ id: 'b1', a: 'c1', b: 'c2', order: 1 }, { id: 'b2', a: 'c2', b: 'o', order: 2 }, { id: 'b3', a: 'c2', b: 'c3', order: 1 }] };
  const alcohol = { atoms: [{ id: 'c1', el: 'C', q: 0, h: 3, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 2, x: 1.3, y: 0.75 }, { id: 'o', el: 'O', q: 0, h: 1, x: 2.6, y: 0 }],
    bonds: [{ id: 'b1', a: 'c1', b: 'c2', order: 1 }, { id: 'b2', a: 'c2', b: 'o', order: 1 }] };
  const inkOf = (sc) => InkS.draw(sc, { level: 0 }).map((st) => (st.points || st).map((p) => [p.x, p.y]));
  const run = { runId: '2026-11-30_john0006', tester: 'john0006', date: '2026-11-30', ink: '0.11.0',
    tasks: [{ set: 'standard', id: 'k', target: 'CC(C)=O' }, { set: 'standard', id: 'a', target: 'CCO' }], scenes: { 'CC(C)=O': { atoms: [], bonds: [] } },
    attempts: [{ set: 'standard', task: 'k', type: 'T2', attempt: 1, ink: inkOf(ketone), typed: [], outcome: 'confirmed', reading: 'CC(C)=O', listed: false },
      { set: 'standard', task: 'a', type: 'T2', attempt: 1, ink: inkOf(alcohol), typed: [], outcome: 'confirmed', reading: 'CCO' }] };
  const s = SetApart.setApart(run);
  ok(s.read === 2, 'copies read: ' + s.read);
  ok(s.copies.length === 1, 'set apart: ' + s.copies.length);
  const c = s.copies[0];
  ok(c.key === '2026-11-30_john0006__standard__k__1' && c.asked === 'CC(C)=O' && c.listed === false && c.ink === '0.11.0', 'fields');
  ok(c.atoms.length === 1 && c.atoms[0].el === 'O' && c.atoms[0].written === 1 && c.atoms[0].allowed === 0, 'atom');
  // the atom in the coordinates of the strokes: near the O of the drawing (scale of Ink.draw)
  const xs = [].concat(...c.strokes).map((p) => p[0]), ys = [].concat(...c.strokes).map((p) => p[1]);
  ok(c.atoms[0].x >= Math.min(...xs) && c.atoms[0].x <= Math.max(...xs) && c.atoms[0].y >= Math.min(...ys) && c.atoms[0].y <= Math.max(...ys), 'atom inside the drawing');
  ok(s.scenes['CC(C)=O'], 'layout of the structure asked');
  ok(SetApart.setApart(Object.assign({}, run, { tester: 'person1' })).read === 0, 'people not read');
});

// ---- a set of problems (T5) and letter tasks (T6): script 0.3.0, review data 0.11.0 (decisions 120 and 121) ----
// The set is built by tools/make_daily.js from the fixture problems and served to the page in place of the newest set.
const dirN = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-new-'));
const setFile = path.join(dirN, 'set.json');
let runN = null, errN = null, siteN = null;
try {
  const makeSet = "const fs = require('fs'); const Daily = require('./tools/make_daily.js');"
    + "require('@rdkit/rdkit')().then((R) => { process.stderr.write = () => true;"
    + "const r = Daily.make(R, { onepot: Daily.setsOf('test/fixtures/problems_onepot.json'), namerxn: Daily.setsOf('test/fixtures/problems_namerxn.json'), date: '2027-01-04', used: { arrows: [], copies: [], puzzles: [], letters: [] }, puzzles: 2, letters: 5 });"
    + "fs.writeFileSync(process.argv[1], JSON.stringify({ date: '2027-01-04', tasks: r.tasks })); });";
  execFileSync('node', ['-e', makeSet, setFile], { stdio: 'pipe', cwd: path.join(__dirname, '..'), timeout: 300000 });
  try { execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_tester.js'), '--agent', 'john0010', '--date', '2027-01-05', '--sets', 'daily', '--daily', setFile, '--out', dirN], { stdio: 'pipe', timeout: 300000 }); } catch (e) { if (e.status !== 1) throw e; }
  runN = JSON.parse(fs.readFileSync(path.join(dirN, 'run-2027-01-05-john0010.json'), 'utf8'));
  execFileSync('node', [path.join(__dirname, '..', 'tools', 'agent_review_data.js'), path.join(dirN, 'run-2027-01-05-john0010.json'), '--out', path.join(dirN, 'site'), '--daily', setFile], { stdio: 'pipe', timeout: 120000 });
  siteN = JSON.parse(fs.readFileSync(path.join(dirN, 'site', 'runs', '2027-01-05_john0010.json'), 'utf8'));
} catch (e) { errN = e; }

test('end to end, problems and letter tasks (script 0.3.0): the entries of a problem are arrow attempts linked to it, each continued from the one before; letter tasks are recorded without a reading; entries replay', () => {
  if (errN) throw errN;
  const set = JSON.parse(fs.readFileSync(setFile, 'utf8'));
  const P = set.tasks.filter((t) => t.type === 'T5'), L = set.tasks.filter((t) => t.type === 'T6');
  ok(P.length > 0 && L.length === 5, 'set: ' + P.length + ' problems, ' + L.length + ' letter tasks');
  ok(runN.version === '0.3.0' && runN.errors.length === 0, 'script ' + runN.version + ', errors: ' + runN.errors.join('; '));
  ok(runN.replay.failures.length === 0 && runN.replay.of > 0 && runN.replay.replayed === runN.replay.of, 'replay ' + JSON.stringify(runN.replay));
  const pa = runN.attempts.filter((a) => a.puzzle);
  ok(P.every((t) => pa.some((a) => a.puzzle === t.id && a.chain === 1)), 'the first entry of every problem is attempted');
  for (const a of pa) ok(a.type === 'T1' && a.task === a.puzzle + '.' + a.chain && typeof a.gives === 'string' && Array.isArray(a.reference), 'fields of ' + a.task);
  ok(pa.some((a) => a.outcome === 'accepted' && a.submitted && a.submitted.found === a.gives), 'no entry accepted with its species found');
  for (const a of pa.filter((x) => x.chain > 1)) ok(pa.some((b) => b.puzzle === a.puzzle && b.chain === a.chain - 1 && b.outcome === 'accepted'), a.task + ' drawn although the entry before was not accepted');
  // the entries of the page: linked in the order they were made
  const doc = JSON.parse(fs.readFileSync(path.join(dirN, runN.file), 'utf8'));
  const E = doc.entries.filter((e) => e.kind === 'arrows' && e.chain);
  ok(E.length > 0 && E.every((e) => e.versions.page === '0.18.0' && e.chain.problem && Number.isInteger(e.chain.n)), 'chain of the arrow entries');
  const later = E.filter((e) => e.chain.from !== null);
  ok(later.every((e) => E.some((x) => x.seq === e.chain.from && x.step === e.step && Number.isInteger(x.accepted))), 'an entry continues from an accepted entry of the same problem');
  ok(pa.filter((a) => a.chain > 1 && a.outcome === 'accepted').length <= later.length, 'entries continued: ' + later.length);
  const la = runN.attempts.filter((a) => a.letters);
  ok(la.length === L.length, 'letter tasks attempted: ' + la.length);
  for (const a of la) ok(a.type === 'T2' && (a.outcome === 'not-drawn' ? a.attempt === 0 : a.collected === true && ['confirmed', 'flagged'].includes(a.outcome) && a.typed.length === 0 && a.hand.length > 0), 'letter task ' + a.task + ': ' + a.outcome);
  ok(la.some((a) => a.collected), 'no letter task drawn');
  const D = doc.entries.filter((e) => e.kind === 'drawing');
  ok(D.length === la.filter((a) => a.collected).length && D.every((e) => e.collected === true && e.accepted === false && e.typed.length === 0 && typeof e.target.match === 'boolean'), 'drawing entries of the letter tasks');
  ok(runN.summary.problems.tasks === P.length && runN.summary.letters.tasks === L.length, 'summary ' + JSON.stringify(runN.summary.problems) + ' ' + JSON.stringify(runN.summary.letters));
});

test('review data 0.11.0: the entries of a problem are arrow attempts with the conditions of the problem and their own reference arrows; letter tasks are copies; a letter task not drawn is not listed', () => {
  if (errN) throw errN;
  ok(siteN.data === '0.11.0' && siteN.script === '0.3.0', 'versions ' + siteN.data + ', ' + siteN.script);
  const pa = siteN.attempts.filter((a) => a.puzzle);
  ok(pa.length > 0 && pa.every((a) => a.type === 'T1' && a.scene && a.refArrows.length > 0 && a.chain >= 1), 'arrow attempts of the problems');
  const pt = siteN.tasks.filter((t) => /\.\d+$/.test(t.id));
  ok(pt.length > 0 && pt.every((t) => t.type === 'T1' && t.conditions && t.refText && t.intended), 'tasks of the problems: conditions, reference in words, structure intended');
  const la = siteN.attempts.filter((a) => a.letters);
  ok(la.length === runN.attempts.filter((a) => a.letters && a.collected).length && la.every((a) => a.type === 'T2' && a.ink.length > 0 && ['confirmed', 'flagged'].includes(a.outcome)), 'letter attempts: ' + la.length);
  ok(siteN.attemptCount === siteN.attempts.length && siteN.attempts.every((a) => a.attempt >= 1), 'only attempts that were drawn');
});

fs.rmSync(dirN, { recursive: true, force: true });
fs.rmSync(dir6, { recursive: true, force: true });
fs.rmSync(dir, { recursive: true, force: true });
console.log(pass + '/' + total + ' passed');
process.exit(pass === total ? 0 : 1);
