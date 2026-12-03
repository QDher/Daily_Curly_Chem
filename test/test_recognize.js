// Tests of src/recognize.js (hand-drawn structure -> scene) and of the benchmark on synthetic ink (src/ink.js).
// Needs @rdkit/rdkit. Last line "N/N passed". The benchmark table is printed before it.
const path = require('path');
const initRDKit = require('@rdkit/rdkit');
const Scene = require('../src/scene.js');
const Ink = require('../src/ink.js');
const Rec = require('../src/recognize.js');
const structures = require('../data/structures.json').smiles;
const drawings = require('../data/steps.json').drawings;

let pass = 0, total = 0;
function test(name, fn) {
  total += 1;
  try { fn(); pass += 1; } catch (e) { console.log('FAIL ' + name + ': ' + e.message); }
}
const eq = (got, want, what) => { if (got !== want) throw new Error((what || 'value') + ': got ' + got + ', expected ' + want); };
const line = (x1, y1, x2, y2, n) => {
  const pts = [];
  for (let i = 0; i <= (n || 10); i++) pts.push({ x: x1 + ((x2 - x1) * i) / (n || 10), y: y1 + ((y2 - y1) * i) / (n || 10) });
  return pts;
};
const poly = (...xy) => {
  let pts = [];
  for (let i = 2; i < xy.length; i += 2) pts = pts.concat(line(xy[i - 2], xy[i - 1], xy[i], xy[i + 1]).slice(i > 2 ? 1 : 0));
  return pts;
};

// RDKit prints its parse errors for structures the recognizer got wrong; they are expected here.
const quiet = (fn) => {
  const w = process.stderr.write;
  process.stderr.write = () => true;
  try { return fn(); } finally { process.stderr.write = w; }
};

initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
  const smi = (scene) => quiet(() => Scene.canonical(R, scene));
  const can = (s) => Scene.canonicalSmiles(R, s);
  const usual = (sc) => !sc.atoms.some((a) => a.h < Rec.implicitH(a.el, a.q, sc.bonds.reduce((t, b) => t + (b.a === a.id || b.b === a.id ? b.order : 0), 0)));

  test('implicit hydrogens from valence and charge', () => {
    eq(Rec.implicitH('C', 0, 2), 2); eq(Rec.implicitH('C', 1, 3), 0); eq(Rec.implicitH('C', -1, 2), 1);
    eq(Rec.implicitH('N', 1, 2), 2); eq(Rec.implicitH('O', -1, 1), 0); eq(Rec.implicitH('O', 1, 2), 1);
    eq(Rec.implicitH('B', -1, 4), 0); eq(Rec.implicitH('Br', 0, 0), 1); eq(Rec.implicitH('S', 0, 6), 0);
  });

  test('a zigzag in one stroke is a chain', () => {
    eq(smi(Rec.recognize([poly(0, 0, 40, 23, 80, 0, 120, 23)]).scene), can('CCCC'));
  });

  test('a closed stroke is a ring; an edge is not cut by a false corner', () => {
    const v = [];
    for (let k = 0; k <= 6; k++) v.push(50 * Math.cos((k * Math.PI) / 3), 50 * Math.sin((k * Math.PI) / 3));
    eq(smi(Rec.recognize([poly(...v)]).scene), can('C1CCCCC1'));
  });

  test('a shorter parallel line makes a double bond, two make a triple bond', () => {
    eq(smi(Rec.recognize([line(0, 0, 50, 0), line(50, 0, 75, 43), line(54, -7, 76, 31)]).scene), can('CC=C'));
    eq(smi(Rec.recognize([line(0, 0, 50, 0), line(50, 0, 100, 0), line(56, -7, 94, -7), line(56, 7, 94, 7)]).scene), can('CC#C'));
  });

  test('C–C≡N drawn as one straight line to a typed N: the carbon where the triple-bond lines start is an atom (proportions of an agent copy, 2026-11-21)', () => {
    const strokes = [poly(231.5, 162.4, 274.3, 138.6, 346.0, 189.0), line(239.8, 167.8, 274.3, 152.3), line(314.3, 177.8, 330.5, 195.1), line(326.2, 162.4, 347.8, 177.1)];
    eq(smi(Rec.recognize(strokes, { labels: [{ el: 'N', q: 0, x: 346.0, y: 189.0 }] }).scene), can('C=CC#N'));
  });

  test('Ph–C–C≡N drawn as one straight line through a carbon with four bonds: the line does not set the bond length (0.4.2, agent copy of 2026-11-21)', () => {
    const strokes = [poly(50.0, 0.0, 25.0, 43.3, -25.0, 43.3, -50.0, 0.0, -25.0, -43.3, 25.0, -43.3, 50.0, -0.0), line(38.9, 5.5, 24.2, 30.9), line(-24.1, 30.9, -38.9, 5.5), line(-14.7, -36.4, 14.7, -36.4), line(50, 0, 190, 0, 28), line(100, 0, 100, -50), line(100, 0, 100, 50), line(155, -7, 185, -7), line(155, 7, 185, 7)];
    eq(smi(Rec.recognize(strokes, { labels: [{ el: 'N', q: 0, x: 200, y: 0 }] }).scene), can('CC(C)(C#N)c1ccccc1'));
  });

  test('a short second line of a double bond with a kink is kept as one line (agent copies, 2026-11-21)', () => {
    const strokes = [poly(0, 0, 43, -25, 73, -7.5), poly(45.5, -15.4, 52.1, -8.75, 61.1, -6.3), line(99, -7.5, 116, -17.5), line(86, 15, 86, 35)];
    const labels = [{ el: 'N', q: 1, x: 86, y: 0 }, { el: 'H', q: 0, x: 129, y: -25 }, { el: 'H', q: 0, x: 86, y: 50 }];
    eq(smi(Rec.recognize(strokes, { labels }).scene), can('CC=[NH2+]'));
  });

  // 0.6.0 (decision 78): limits from the drawing check of the reviewers, kept against people's drawings
  // par: a line parallel to the bond (ax, ay)-(bx, by) at d pixels (to the left of a to b), over its central share f;
  // the bond length is given (a zigzag in one stroke does not set it)
  const par = (ax, ay, bx, by, d, f) => {
    const l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l, s = ((1 - f) / 2) * l;
    return line(ax + ux * s + uy * d, ay + uy * s - ux * d, bx - ux * s + uy * d, by - uy * s - ux * d);
  };
  test('two lines of a bond closer than the gap limit (0.059 bond length from 0.7.0) are one bond drawn again; from 0.08 a double bond (0.6.0)', () => {
    eq(smi(Rec.recognize([poly(0, 0, 43, 25, 86, 0), par(0, 0, 43, 25, 1.5, 0.7)], { L: 50 }).scene), can('CCC'));
    eq(smi(Rec.recognize([poly(0, 0, 43, 25, 86, 0), par(0, 0, 43, 25, 4, 0.7)], { L: 50 }).scene), can('C=CC'));
  });
  test('a second line over 0.35 of its bond counts on the inner side of a cis bond only; over 0.55 on either side (0.6.0)', () => {
    const chain = poly(0, 0, 25, 43, 75, 43, 100, 0);
    eq(smi(Rec.recognize([chain, par(25, 43, 75, 43, 7.5, 0.35)], { L: 50 }).scene), can('CC=CC'));
    eq(smi(Rec.recognize([chain, par(25, 43, 75, 43, -7.5, 0.35)], { L: 50 }).scene), can('CCCC'));
    eq(smi(Rec.recognize([chain, par(25, 43, 75, 43, -7.5, 0.55)], { L: 50 }).scene), can('CC=CC'));
    // 0.9.0: this side of a terminal C=C has a substituent at one end (group B): counts from 0.34
    eq(smi(Rec.recognize([poly(0, 0, 43, 25, 86, 0), par(0, 0, 43, 25, 7.5, 0.35)], { L: 50 }).scene), can('C=CC'));
    eq(smi(Rec.recognize([poly(0, 0, 43, 25, 86, 0), par(0, 0, 43, 25, 7.5, 0.3)], { L: 50 }).scene), can('CCC'));
  });
  test('C=C outside rings by the side of the second line (0.9.0, decision 90): A between substituents from 0.25, B one substituent beside from 0.34, C open side from 0.46; C=O and ring bonds strict', () => {
    const cis = poly(0, 0, 25, 43, 75, 43, 100, 0), trans = poly(0, 0, 25, 43, 75, 43, 100, 86), term = poly(0, 0, 43, 25, 86, 0);
    const read = (strokes, opt) => smi(Rec.recognize(strokes, Object.assign({ L: 50 }, opt || {})).scene);
    // A: inside a cis U
    eq(read([cis, par(25, 43, 75, 43, 7.5, 0.3)]), can('CC=CC'), 'A 0.30');
    // B: either side of a trans C=C
    for (const d of [7.5, -7.5]) {
      eq(read([trans, par(25, 43, 75, 43, d, 0.37)]), can('CC=CC'), 'B 0.37 side ' + d);
      eq(read([trans, par(25, 43, 75, 43, d, 0.3)]), can('CCCC'), 'B 0.30 side ' + d);
    }
    // C: outside a cis U, and the hydrogen side of a terminal C=C
    eq(read([cis, par(25, 43, 75, 43, -7.5, 0.42)]), can('CCCC'), 'C cis outside 0.42');
    eq(read([term, par(0, 0, 43, 25, -7.5, 0.42)]), can('CCC'), 'C terminal open side 0.42');
    // a C=O with a substituent beside the line: strict (decision 85)
    eq(read([term, par(43, 25, 86, 0, 7.5, 0.42)], { labels: [{ el: 'O', q: 0, x: 92, y: -4 }] }), can('CCO'), 'C=O 0.42');
    eq(read([term, par(43, 25, 86, 0, 7.5, 0.6)], { labels: [{ el: 'O', q: 0, x: 92, y: -4 }] }), can('CC=O'), 'C=O 0.60');
    // a ring bond with its line outside the ring and a substituent at one end: strict
    const V = [0, 1, 2, 3, 4, 5].map((i) => [100 + 50 * Math.cos((Math.PI / 3) * i + Math.PI / 6), 100 + 50 * Math.sin((Math.PI / 3) * i + Math.PI / 6)]);
    const hex = poly(...V.concat([V[0]]).flat()), exo = line(V[0][0], V[0][1], 2 * V[0][0] - 100, 2 * V[0][1] - 100);
    eq(read([hex, exo, par(V[0][0], V[0][1], V[1][0], V[1][1], 7.5, 0.42)]), can('CC1CCCCC1'), 'ring outside 0.42');
  });

  test('a bond that ends on the inside of a line makes an atom there', () => {
    eq(smi(Rec.recognize([line(0, 0, 100, 0), line(50, 0, 50, 50)]).scene), can('CC(C)C'));
  });

  test('letters drawn with their bond: element, hydrogens by valence, charge', () => {
    for (const s of ['CCO', 'CC(=O)O', 'CC[NH3+]', 'CC[O-]', 'CCCl', 'CCBr', 'CC(C)=[OH+]', 'CS(C)=O', 'CCN', 'C[Si](C)(C)C']) {
      const r = Rec.recognize(Ink.draw(Scene.fromSpecies(R, [s]), { level: 0 }));
      eq(smi(r.scene), can(s), s);
    }
  });

  test('hydrogens written with a letter: given with the label; more than the valence leaves marks the atom (0.8.0, request R7)', () => {
    // OH on the O of an alcohol: fits, no mark
    let sc = Scene.fromSpecies(R, ['CCO']);
    let r = Rec.recognize(Ink.draw(sc, { level: 0 }));
    eq(smi(r.scene), can('CCO'), 'CCO');
    eq(r.unknown.length, 0, 'marks on CCO');
    eq(JSON.stringify(r.labels.map((l) => [l.el, l.h])), JSON.stringify([['O', 1]]), 'labels of CCO');
    eq(JSON.stringify(r.writtenH.map((w) => [w.written, w.allowed])), JSON.stringify([[1, 1]]), 'writtenH of CCO');
    // OH written on the O of C=O (a group written for a bare atom): read with the valence, the O marked
    sc = Scene.fromSpecies(R, ['CC(C)=O']);
    const o = sc.atoms.find((a) => a.el === 'O');
    o.h = 1;
    r = Rec.recognize(Ink.draw(sc, { level: 0 }));
    eq(smi(r.scene), can('CC(C)=O'), 'C=O with OH');
    const ro = r.scene.atoms.find((a) => a.el === 'O');
    eq(JSON.stringify(r.unknown), JSON.stringify([ro.id]), 'marked atoms');
    eq(JSON.stringify(r.writtenH), JSON.stringify([{ atom: ro.id, written: 1, allowed: 0 }]), 'writtenH');
    // the other settings: 'keep' leaves no valid structure, 'drop' is the reading of 0.7.0
    const strokes = Ink.draw(sc, { level: 0 });
    try {
      Rec.P.writtenH = 'keep';
      r = Rec.recognize(strokes);
      eq(r.scene.atoms.find((a) => a.el === 'O').h, 1, 'keep: hydrogen on the O');
      eq(r.unknown.length, 0, 'keep: marks');
      Rec.P.writtenH = 'drop';
      r = Rec.recognize(strokes);
      eq(r.scene.atoms.find((a) => a.el === 'O').h, 0, 'drop: hydrogen on the O');
      eq(r.unknown.length, 0, 'drop: marks');
    } finally { Rec.P.writtenH = 'mark'; }
  });
  test('Br with the r written in one stroke, B in one or three strokes (weakness 3)', () => {
    const G = require('../src/glyphs.js');
    const P = (st, dx) => st.map((p) => ({ x: (p[0] + dx) * 20, y: p[1] * 20 }));
    const dense = (pts) => {
      const o = [];
      for (let i = 1; i < pts.length; i++) for (let k = 0; k < 6; k++) o.push({ x: pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * k) / 6, y: pts[i - 1].y + ((pts[i].y - pts[i - 1].y) * k) / 6 });
      o.push(pts[pts.length - 1]);
      return o;
    };
    const B3 = G.G.B.map((st) => dense(P(st, 0)));
    const B1 = [dense(P([[0, 1], [0, 0], [0.3, 0], [0.45, 0.1], [0.45, 0.35], [0.3, 0.47], [0, 0.47], [0.35, 0.47], [0.52, 0.6], [0.52, 0.85], [0.35, 1], [0, 1]], 0))];
    const r1 = [dense(P([[0, 0.42], [0, 1], [0, 0.6], [0.14, 0.45], [0.32, 0.42]], 0.72))];
    const r2 = G.G.r.map((st) => dense(P(st, 0.72)));
    for (const [name, strokes] of [['B3 r1', B3.concat(r1)], ['B1 r1', B1.concat(r1)], ['B3 r2', B3.concat(r2)], ['B1 r2', B1.concat(r2)]]) {
      eq(Rec.readLabel(strokes).el, 'Br', name);
    }
    // a B alone stays B, and B followed by H is not Br
    eq(Rec.readLabel(B3).el, 'B', 'B alone');
    eq(Rec.readLabel(B1).el, 'B', 'B alone, one stroke');
  });

  test('atoms and charges entered without handwriting (typed labels)', () => {
    const typed = (el, q, x, y) => ({ el, q, x, y });
    // a zigzag of two bonds with O typed on one end and a typed minus on it
    eq(smi(Rec.recognize([poly(0, 0, 40, 23, 80, 0)], { labels: [typed('O', 0, 80, 0)] }).scene), can('CCO'), 'element');
    eq(smi(Rec.recognize([poly(0, 0, 40, 23, 80, 0)], { labels: [typed('O', -1, 80, 0)] }).scene), can('CC[O-]'), 'charge');
    eq(smi(Rec.recognize([poly(0, 0, 40, 23, 80, 0)], { labels: [typed('Br', 0, 80, 0), typed('N', 0, 0, 0)] }).scene), can('NCBr'), 'two labels');
    // a charge alone on a corner
    eq(smi(Rec.recognize([poly(0, 0, 40, 23, 80, 0)], { labels: [typed(null, 1, 40, 23)] }).scene), can('C[CH+]C'), 'charge on carbon');
    // a short bond between two typed atoms, and typed atoms without any stroke
    eq(smi(Rec.recognize([line(10, 0, 30, 0)], { labels: [typed('Br', 0, 0, 0), typed('Br', 0, 40, 0)], nominal: 45 }).scene), can('BrBr'), 'short bond');
    eq(smi(Rec.recognize([], { labels: [typed('O', -1, 3, 3)], nominal: 1.5 }).scene), can('[OH-]'), 'no stroke');
    // on a shown structure: typing on an atom changes it
    const base = Scene.fromSpecies(R, ['CC=O']);
    const O = base.atoms.find((a) => a.el === 'O');
    eq(smi(Rec.recognize([], { scene: base, labels: [typed('S', 0, O.x, O.y)] }).scene), can('CC=S'), 'on a scene');
  });

  test('a drawing without any bond is read with the nominal bond length', () => {
    const r = Rec.recognize(Ink.draw(Scene.fromSpecies(R, ['[OH-]']), { level: 0 }), { nominal: 45 });
    eq(smi(r.scene), can('[OH-]'));
  });

  test('strokes drawn on a scene are merged into it', () => {
    const base = Scene.fromSpecies(R, ['CC=O']);
    const C1 = base.atoms.find((a) => a.h === 3), C2 = base.atoms.find((a) => a.h === 1), O = base.atoms.find((a) => a.el === 'O');
    // a new bond from the methyl carbon
    const out = { x: C1.x - 1.3, y: C1.y - 0.75 };
    let r = Rec.recognize([line(C1.x, C1.y, out.x, out.y)], { scene: base });
    eq(smi(r.scene), can('CCC=O'), 'new bond');
    eq(r.scene.atoms.filter((a) => base.atoms.some((b) => b.id === a.id)).length, 3, 'ids kept');
    // a parallel line along the C–C bond
    const ux = (C2.x - C1.x) / 1.5, uy = (C2.y - C1.y) / 1.5;
    r = Rec.recognize([line(C1.x + 0.2 * ux - 0.25 * uy, C1.y + 0.2 * uy + 0.25 * ux, C2.x - 0.2 * ux - 0.25 * uy, C2.y - 0.2 * uy + 0.25 * ux)], { scene: base });
    eq(r.scene.bonds.find((b) => (b.a === C1.id && b.b === C2.id) || (b.a === C2.id && b.b === C1.id)).order, 2, 'order');
    // a letter written over an atom
    const ink = Ink.draw({ atoms: [{ id: 'x', el: 'S', q: 0, h: 0, x: O.x, y: O.y }], bonds: [] }, { level: 0, scale: 1 });
    r = Rec.recognize(ink, { scene: base });
    eq(smi(r.scene), can('CC=S'), 'label');
  });

  test('corrections: element, charge, bond order, removals', () => {
    const sc = Rec.recognize([poly(0, 0, 40, 23, 80, 0)]).scene;
    const end = sc.atoms.find((a) => a.h === 3);
    eq(smi(Rec.setAtom(sc, end.id, 'O')), can('CCO'));
    eq(smi(Rec.setAtom(Rec.setAtom(sc, end.id, 'O'), end.id, null, -1)), can('CC[O-]'));
    eq(smi(Rec.setBondOrder(sc, sc.bonds[0].id, 2)), can('CC=C'));
    eq(smi(Rec.removeAtom(sc, end.id)), can('CC'));
    eq(smi(Rec.setBondOrder(sc, sc.bonds[0].id, 0)).split('.').length, 2);
  });

  test('the structures to copy on the page are read at zero and neat noise', () => {
    for (const d of drawings) {
      for (const level of [0, 1]) {
        const r = Rec.recognize(Ink.draw(Scene.fromSpecies(R, d.target.split('.')), { level, seed: 3, scale: 1 }), { nominal: 1.5 });
        eq(smi(r.scene), can(d.target), d.id + ' level ' + level);
      }
    }
  });

  // Real drawings (stroke points only): what the recognizer reads must not change without notice, and the
  // number read exactly must not go down.
  const real = require('./fixtures/drawings_2026-11-13.json');
  // 0.7.0 (decision 87): drawing 14 (a C=O drawn with its two lines 0.05 to 0.055 bond lengths apart) is read with a
  // single bond since the gap limit is the reviewer's 50 % point (0.059), so the floor is 4
  test('real drawings of 2026-11-13: same readings as recorded for this version, at least 4 of 14 exact', () => {
    let exact = 0;
    const changed = [];
    for (const d of real.drawings) {
      const strokes = d.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
      const got = smi(Rec.recognize(strokes, d.base ? { scene: d.base } : { nominal: 1.5 }).scene);
      if (got === d.asked) exact += 1;
      if (got !== d.reads) changed.push(d.n + ': ' + got + ' instead of ' + d.reads);
    }
    console.log('real drawings read exactly: ' + exact + '/' + real.drawings.length + ' (fixture made with recognizer ' + real.recognizer + ')');
    if (exact < 4) throw new Error('exact: ' + exact);
    if (changed.length) throw new Error('readings changed (update the fixture and docs/RECOGNITION.md if intended): ' + changed.join('; '));
  });

  // Drawings of the week files of 2026-11-20 (two testers, pen, touch and mouse; stroke points and typed atoms):
  // the regression test of weakness cases 13 and 14 (rings with inner double-bond lines, hydrogens written with
  // the atom, the l of Cl, lines of a multiple bond that spread out from a letter).
  const week = require('./fixtures/drawings_2026-11-20.json');
  test('drawings of the week files of 2026-11-20: same readings as recorded, at least 80 of 168 exact (32 of the aromatic ones)', () => {
    let exact = 0, aromatic = 0;
    const changed = [];
    for (const d of week.drawings) {
      const strokes = d.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
      const got = smi(Rec.recognize(strokes, { nominal: 1.5, labels: d.typed || [] }).scene);
      if (got === d.asked) { exact += 1; if (/c/.test(d.asked)) aromatic += 1; }
      if (got !== d.reads) changed.push(d.n + ': ' + got + ' instead of ' + d.reads);
    }
    console.log('week drawings read exactly: ' + exact + '/' + week.drawings.length + ', aromatic ' + aromatic + '/' + week.drawings.filter((d) => /c/.test(d.asked)).length + ' (fixture made with recognizer ' + week.recognizer + ')');
    if (exact < 80 || aromatic < 32) throw new Error('exact: ' + exact + ', aromatic: ' + aromatic);
    if (changed.length) throw new Error('readings changed (update the fixture and docs/RECOGNITION.md if intended): ' + changed.slice(0, 8).join('; ') + (changed.length > 8 ? ' ... ' + changed.length + ' in all' : ''));
  });

  // Drawings of the entries file of 2026-11-25 (one tester, pen): no recognizer up to 0.5.0 was tuned on them.
  // Held-out measure of tools/measure.js; here only: the readings stay as recorded.
  const held = require('./fixtures/drawings_2026-11-25.json');
  test('drawings of 2026-11-25 (held-out for recognizers up to 0.5.0): same readings as recorded', () => {
    let exact = 0;
    const changed = [];
    for (const d of held.drawings) {
      const strokes = d.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
      const got = smi(Rec.recognize(strokes, { nominal: 1.5, labels: d.typed || [] }).scene);
      if (got === d.asked) exact += 1;
      if (got !== d.reads) changed.push(d.n + ': ' + got + ' instead of ' + d.reads);
    }
    console.log('held-out drawings read exactly: ' + exact + '/' + held.drawings.length + ' (fixture made with recognizer ' + held.recognizer + ')');
    if (changed.length) throw new Error('readings changed (update the fixture and docs/RECOGNITION.md if intended): ' + changed.join('; '));
  });

  // Drawings sent to the Worker on 2026-11-26 and 2026-11-27 (two testers, pen and mouse): no recognizer up to 0.9.0
  // was tuned on them (decision 91). Here only: the readings stay as recorded.
  const held2 = require('./fixtures/drawings_2026-11-27.json');
  test('drawings of 2026-11-27 (held-out for recognizers up to 0.9.0): same readings as recorded', () => {
    let exact = 0;
    const changed = [];
    for (const d of held2.drawings) {
      const strokes = d.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
      const got = smi(Rec.recognize(strokes, { nominal: 1.5, labels: d.typed || [] }).scene);
      if (got === d.asked) exact += 1;
      if (got !== d.reads) changed.push(d.n + ': ' + got + ' instead of ' + d.reads);
    }
    console.log('held-out drawings of 2026-11-27 read exactly: ' + exact + '/' + held2.drawings.length + ' (fixture made with recognizer ' + held2.recognizer + ')');
    if (changed.length) throw new Error('readings changed (update the fixture and docs/RECOGNITION.md if intended): ' + changed.join('; '));
  });

  // Drawings of one tester with a pen on a tablet (2026-12-02 and 2026-12-03, weakness case 23): many lines start
  // with a run against their direction. The run-back rule of 0.10.0 was found on the first 26 of them. The ten
  // drawings of the one-off set pen-check (no letter, or atoms from the buttons) must all be read.
  const tablet = require('./fixtures/drawings_2026-12-02.json');
  test('tablet pen drawings of 2026-12-02: same readings as recorded, at least 12 of the 46 daily copies and the 10 of the pen check exact', () => {
    let daily = 0, check = 0;
    const changed = [];
    for (const d of tablet.drawings) {
      const strokes = d.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
      const got = smi(Rec.recognize(strokes, { nominal: 1.5, labels: d.typed || [] }).scene);
      if (got === d.asked) { if (/^pen1-/.test(d.task)) check += 1; else daily += 1; }
      if (got !== d.reads) changed.push(d.n + ': ' + got + ' instead of ' + d.reads);
    }
    console.log('tablet pen drawings read exactly: daily ' + daily + '/' + tablet.drawings.filter((d) => !/^pen1-/.test(d.task)).length + ', pen check ' + check + '/10 (fixture made with recognizer ' + tablet.recognizer + ')');
    if (daily < 12 || check < 10) throw new Error('exact: daily ' + daily + ', pen check ' + check);
    if (changed.length) throw new Error('readings changed (update the fixture and docs/RECOGNITION.md if intended): ' + changed.slice(0, 8).join('; '));
  });

  test('pen run-back: a bond whose first points run back along the line is still a bond; the upright of an H written in two strokes is not', () => {
    const line = (x0, y0, x1, y1, n) => Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n }));
    // a vertical bond drawn downwards after a run of 0.3 upwards, between two other bonds, next to a letter O
    const back = line(4, 3.3, 4, 3.0, 4).concat(line(4, 3.05, 4, 4.5, 14));
    const circle = Array.from({ length: 25 }, (_, i) => ({ x: 4.45 + 0.22 * Math.cos((2 * Math.PI * i) / 24), y: 2.75 + 0.22 * Math.sin((2 * Math.PI * i) / 24) }));
    const strokes = [line(2.7, 2.25, 4, 3.0, 12), back, line(4, 4.5, 5.3, 5.25, 12), circle];
    if (Rec.isStraight && Rec.isStraight(back)) throw new Error('the stroke of the test is straight without the rule');
    const r = Rec.recognize(strokes, { nominal: 1.5 });
    if (!r.bondInk[1]) throw new Error('the bond with a run-back is read as letter ink');
  });

  // Benchmark: structures of the published problems redrawn as synthetic ink. Exact structure required.
  const rate = {};
  let used = 0;
  for (const level of [0, 1, 2, 3]) {
    let ok = 0, n = 0, flagged = 0;
    for (const s of structures) {
      const sc = Scene.fromSpecies(R, s.split('.'));
      if (!sc || !usual(sc) || smi(sc) !== can(s)) continue;
      for (const seed of level === 0 ? [1] : [1, 2]) {
        n += 1;
        const r = Rec.recognize(Ink.draw(sc, { level, seed }), { nominal: 45 });
        const got = smi(r.scene);
        if (got === can(s)) ok += 1;
        if (r.unknown.length) flagged += 1;
      }
    }
    if (level === 0) used = n;
    rate[level] = ok / n;
    console.log('benchmark level ' + level + ': ' + ok + '/' + n + ' = ' + (100 * rate[level]).toFixed(1) + ' %  (drawings with a label to check: ' + flagged + ')');
  }
  console.log('structures used: ' + used + ' of ' + structures.length);
  test('benchmark floors (exact, neat, ordinary)', () => {
    if (rate[0] < 0.8) throw new Error('level 0: ' + rate[0]);
    if (rate[1] < 0.75) throw new Error('level 1: ' + rate[1]);
    // 0.7.0 (decision 87): 0.50; the second lines of the synthetic ink at level 2 come closer to their bond than people's
    // (below 0.059 bond length: people 0.8 %), and the limit is the reviewers', not tuned on this benchmark
    if (rate[2] < 0.5) throw new Error('level 2: ' + rate[2]);
  });

  console.log(pass + '/' + total + ' passed');
  process.exit(pass === total ? 0 : 1);
});
