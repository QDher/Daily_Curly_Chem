// Checks data/tasks.json: every reference step and every mechanism step is valid for src/arrows.js and gives
// the stated structure; texts shown to testers contain no reaction or person names. Last line "N/N passed".
const path = require('path');
const initRDKit = require('@rdkit/rdkit');
const Arrows = require('../src/arrows.js');
const Scene = require('../src/scene.js');
const Tasks = require('../src/tasks.js');
const data = require('../data/tasks.json');

let pass = 0, total = 0;
function test(name, fn) {
  total += 1;
  try { fn(); pass += 1; } catch (e) { console.log('FAIL ' + name + ': ' + e.message); }
}
const eq = (got, want, what) => { if (got !== want) throw new Error((what || 'value') + ': got ' + got + ', expected ' + want); };

initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
  const can = (s) => Scene.canonicalSmiles(R, s);

  test('task list: 14 tasks, 6 T1, 4 T2, 2 T3, 2 T4, unique ids, both sites', () => {
    const count = (t) => data.tasks.filter((x) => x.type === t).length;
    eq(data.tasks.length, 14); eq(count('T1'), 6); eq(count('T2'), 4); eq(count('T3'), 2); eq(count('T4'), 2);
    eq(new Set(data.tasks.map((t) => t.id)).size, 14, 'ids');
    const sites = new Set(data.tasks.map((t) => (t.source || data.mechanisms[t.mechanism].source).site));
    eq(sites.has('onepot') && sites.has('namerxn'), true, 'sites');
  });


  // As the page does it: hydrogens of atoms other than carbon are shown, the tester draws those on carbon; the
  // reference arrows must then be valid on that scene and give the same structure.
  const onPage = (t, withDrawn) => {
    const base = Tasks.startScene(R, t, withDrawn);
    let sc = Tasks.showHydrogens(base, t.drawH);
    eq(Scene.canonical(R, sc), Scene.canonical(R, base), t.id + ': same structure with hydrogens shown');
    if (sc.atoms.some((a) => a.el !== 'C' && a.el !== 'H' && a.h > 0)) throw new Error(t.id + ': a hydrogen is not shown');
    for (const id of t.drawH || []) {
      if (!(sc.atoms.find((a) => a.id === id).h > 0)) continue;
      sc = Scene.drawHydrogen(sc, id).scene;
    }
    const r = Arrows.apply(sc, Tasks.resolve(sc, t.reference));
    if (!r.ok) throw new Error(t.id + ': reference rejected with hydrogens shown: ' + r.errors.map((e) => e.code).join(','));
    return Scene.canonical(R, r.scene);
  };
  for (const t of data.tasks.filter((x) => x.type === 'T1' || x.type === 'T3')) {
    test(t.id + ': reference arrows give an expected structure', () => {
      const scene = Tasks.startScene(R, t, true);
      const s = Tasks.runStep(R, scene, { drawH: t.drawH, arrows: t.reference });
      const got = Scene.canonical(R, s.after);
      if (!t.expected.map(can).includes(got)) throw new Error('got ' + got);
      eq(Scene.canonical(R, s.raw), got, 'layout keeps the structure');
      eq(onPage(t, true), got, 'with the hydrogens shown by the page');
    });
  }

  for (const t of data.tasks.filter((x) => x.type === 'T2')) {
    test(t.id + ': target is a valid structure', () => {
      if (!can(t.target)) throw new Error('invalid');
    });
  }

  for (const [id, m] of Object.entries(data.mechanisms)) {
    test('mechanism ' + id + ': every step is valid and gives its stated result; the last one gives the product', () => {
      const steps = Tasks.runMechanism(R, m);
      steps.forEach((s, i) => eq(Scene.canonical(R, s.after), can(m.steps[i].result), 'step ' + (i + 1)));
      eq(Scene.canonical(R, steps[steps.length - 1].after), can(m.product), 'product');
      const charge = (sc) => sc.atoms.reduce((q, a) => q + a.q, 0);
      steps.forEach((s, i) => eq(charge(s.raw), charge(s.before), 'charge, step ' + (i + 1)));
    });
  }

  test('hydrogens shown: ids of the scene kept, water and ammonium fully drawn, a drawn hydrogen on carbon keeps the reference id', () => {
    const sc = Tasks.addSpecies(R, { atoms: [], bonds: [] }, ['O', 'C[NH3+]', 'CC(=O)O']);
    const sh = Tasks.showHydrogens(sc);
    eq(sh.atoms.filter((a) => a.el === 'H').length, 2 + 3 + 1, 'hydrogens drawn');
    eq(sc.atoms.every((a) => sh.atoms.some((b) => b.id === a.id)), true, 'atom ids kept');
    eq(sh.atoms.filter((a) => a.el === 'H').every((a) => /^x\d+$/.test(a.id) && Number.isFinite(a.x) && Number.isFinite(a.y)), true, 'ids and coordinates');
    eq(sc.atoms.some((a) => a.el === 'O' && a.h > 0), true, 'the input is not changed');
    const acid = sc.atoms.find((a) => a.el === 'O' && a.h === 1 && sc.bonds.some((b) => b.a === a.id || b.b === a.id));
    const sh2 = Tasks.showHydrogens(sc, [acid.id]);
    eq(sh2.bonds.some((b) => b.id === 'hb1' && b.a === acid.id && b.b === 'h1'), true, 'hydrogen of drawH has the reference id');
    const carbon = sc.atoms.find((a) => a.el === 'C' && a.h === 3);
    eq(Tasks.hydrogensShown(sc, [acid.id]), true); eq(Tasks.hydrogensShown(sc, [carbon.id]), false);
    eq(Scene.drawHydrogen(Tasks.showHydrogens(sc, [carbon.id]), carbon.id).atom, 'h1', 'hydrogen drawn on carbon by the tester');
  });

  test('differences between a reading and the structure asked: atoms, bonds, rings, charges, pieces', () => {
    const sc = (x) => Scene.fromSpecies(R, x.split('.'));
    const d = (a, b) => Tasks.differences(sc(a), sc(b)).join('; ');
    eq(d('CC=O', 'CC(=O)O'), '1 O missing');
    eq(d('OCCc1ccccc1', 'O=C(O)Cc1ccccc1'), '1 O missing; 1 double bond missing');
    eq(d('O=C(O)Cc1ccccc1.F', 'O=C(O)Cc1ccccc1'), '1 F too many; in 2 pieces instead of 1');
    eq(d('CC(=N)Cc1ccccc1', 'N#CCc1ccccc1'), '1 C too many; 1 double bond too many; 1 triple bond missing');
    eq(d('O=CC1C=CC=C1', 'O=Cc1ccccc1'), '1 C missing; 1 double bond missing');
    eq(d('CCCCCC', 'C1CCCCC1'), '1 ring missing');
    eq(d('C[Si](C)(C)C', '[CH2-][Si](C)(C)C'), '1 charge missing');
    eq(d('CC(C)O', 'CCCO'), '', 'same counts, connected differently');
    eq(d('CCO', 'OCC'), '', 'same structure');
  });

  test('same structure up to the position of hydrogens: proton transfers and tautomers, not other structures', () => {
    const sc = (x) => Scene.fromSpecies(R, x.split('.'));
    const same = (a, b) => Tasks.sameSkeletons(sc(a), sc(b));
    eq(same('[O-]C([OH+]O)c1ccc(O)cc1', 'OOC(O)c1ccc(O)cc1'), true, 'zwitterion and neutral adduct');
    eq(same('CC1=NN=C(C)C1.NN.O', 'Cc1cc(C)[nH]n1'), true, 'tautomer; other molecules ignored');
    eq(same('O.OC(=[OH+])Cc1ccccc1.[NH2-]', 'O=C(O)Cc1ccccc1.[NH2-].[OH3+]'), true, 'proton on another molecule');
    eq(same('COc1ccc2c(c1)CCNC2.[H+]', 'COC1=C[CH+]C2CNCCC2=C1'), true, 'a free proton gives no molecule');
    eq(same('CC(=O)OS(=O)Cl.Cl', 'CC(=O)Cl'), false, 'another molecule');
    eq(same('CCCO', 'CC(C)O'), false, 'another connection');
    eq(same('CC=O', 'CC(=O)O'), false, 'an atom missing');
    eq(same('CC(=O)O', 'CC(=O)O.CC(=O)O'), false, 'two molecules asked, one given');
  });

  test('overlaps (plan item 6): crossing bonds and an atom on a bond are found; a ring and a chain have none', () => {
    const cross = { atoms: [{ id: 'a', el: 'C', x: 0, y: 0 }, { id: 'b', el: 'C', x: 1.5, y: 1.5 }, { id: 'c', el: 'C', x: 0, y: 1.5 }, { id: 'd', el: 'C', x: 1.5, y: 0 }, { id: 'e', el: 'O', x: 0.75, y: 0.95 }],
      bonds: [{ id: 'x', a: 'a', b: 'b', order: 1 }, { id: 'y', a: 'c', b: 'd', order: 1 }] };
    const o = Scene.overlaps(cross);
    eq(o.crossings.length, 1, 'crossing'); eq(o.crossings[0].touch, false, 'a real crossing');
    eq(o.near.length >= 1, true, 'atom on a bond');
    eq(Scene.overlaps(Scene.fromSpecies(R, ['c1ccccc1', 'CCCCCC'])).crossings.length, 0, 'ring and chain');
  });

  test('labels (plan item 6): hydrogens and charge on the free side, element centred; carbon written only alone or as a carbene', () => {
    // ammonium with its bond to the right: the hydrogens go left, the charge away from the bond
    const nh3 = { atoms: [{ id: 'n', el: 'N', q: 1, h: 3, x: 0, y: 0 }, { id: 'c', el: 'C', q: 0, h: 3, x: 1.5, y: 0 }], bonds: [{ id: 'b', a: 'n', b: 'c', order: 1 }] };
    const p = Scene.labelPlan(nh3);
    eq(p.get('n').label, 'N'); eq(p.get('n').hSide, 'left', 'hydrogens left of a bond to the right');
    eq(Math.abs(p.get('n').charge) >= 0.75, true, 'charge away from the bond at 0 rad');
    eq(p.get('c').label, null, 'carbon of a chain is a vertex');
    // a charge on a carbon whose bond goes to the upper right is placed elsewhere
    const cat = { atoms: [{ id: 'c1', el: 'C', q: 1, h: 2, x: 0, y: 0 }, { id: 'c2', el: 'C', q: 0, h: 3, x: 1.06, y: -1.06 }], bonds: [{ id: 'b', a: 'c1', b: 'c2', order: 1 }] };
    const t = Scene.labelPlan(cat).get('c1').charge, d = Math.abs(Math.atan2(Math.sin(t + Math.PI / 4), Math.cos(t + Math.PI / 4)));
    eq(d >= 0.75, true, 'charge not on the bond to the upper right (' + d.toFixed(2) + ' rad)');
    // a carbene carbon (two bonds, no hydrogen, no charge) is written and marked (request R2)
    const carbene = { atoms: [{ id: 'k', el: 'C', q: 0, h: 0, x: 0, y: 0 }, { id: 'm1', el: 'C', q: 0, h: 3, x: 1.3, y: 0.75 }, { id: 'm2', el: 'C', q: 0, h: 3, x: -1.3, y: 0.75 }],
      bonds: [{ id: 'b1', a: 'k', b: 'm1', order: 1 }, { id: 'b2', a: 'k', b: 'm2', order: 1 }] };
    eq(Scene.labelPlan(carbene).get('k').label, 'C', 'carbene written'); eq(Scene.labelPlan(carbene).get('k').carbene, true, 'carbene marked');
    // its pair is written away from the two bonds (they point down here: the pair points up), weakness case 19
    eq(Math.abs(Scene.labelPlan(carbene).get('k').pair + Math.PI / 2) < 0.01, true, 'pair opposite the bonds');
    // another atom right where the pair would go: the pair moves to a direction clear of it
    const crowded = { atoms: carbene.atoms.concat([{ id: 'z', el: 'Cl', q: -1, h: 0, x: 0, y: -0.9 }]), bonds: carbene.bonds };
    const tp = Scene.labelPlan(crowded).get('k').pair;
    eq(Math.hypot(Math.cos(tp) * 0.36 - 0, Math.sin(tp) * 0.36 + 0.9) >= 0.8, true, 'pair clear of the other atom');
  });

  test('letter drawings split into bonds and letter (tools/letter_split.js, decision 134): skeletons, the fixtures of people, a drawing without a letter', () => {
    const LS = require('../tools/letter_split.js');
    const fs = require('fs');
    eq(JSON.stringify(LS.skeletons(R, 'ClC1CCCC1')), JSON.stringify(['CC1CCCC1']), 'one bond to the letter');
    eq(JSON.stringify(LS.skeletons(R, 'CC(C)SC(C)C')), JSON.stringify(['CC(C)C.CC(C)C', 'CC(C)CC(C)C']), 'two bonds: joined, or stopping apart at the letter');
    eq(JSON.stringify(LS.skeletons(R, 'CC(C)=O')), JSON.stringify(['C=C(C)C']), 'a double bond keeps its order');
    eq(LS.skeletons(R, 'OCCN'), null, 'two atoms other than carbon: no letter task');
    eq(LS.skeletons(R, 'CCC'), null, 'no atom other than carbon');
    // three bonds of a chain and no letter: no stroke can be set aside, so the drawing has no split and is not used
    const zig = [[[2, 4], [3.3, 3.25]], [[3.3, 3.25], [4.6, 4]], [[4.6, 4], [5.9, 3.25]]].map((st) => { const out = []; for (let k = 0; k <= 10; k++) out.push({ x: st[0][0] + (st[1][0] - st[0][0]) * k / 10, y: st[0][1] + (st[1][1] - st[0][1]) * k / 10 }); return out; });
    eq(LS.judge(R, zig, 'CCCO', 'O').outcome, 'undetermined', 'bonds without a letter');
    const files = LS.fixtures();
    if (!files.length) throw new Error('no fixture test/fixtures/letters_*.json');
    let n = 0, kept = 0;
    const seen = {};
    for (const f of files) {
      const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
      // a fixture of more than 150 drawings: the format of every drawing is checked, the split of every tenth
      const every = doc.letters.length > 150 ? 10 : 1;
      for (const e of doc.letters) {
        for (const k of Object.keys(e)) if (!['n', 'task', 'element', 'target', 'pointer', 'strokes', 'letter', 'reads'].includes(k)) throw new Error(f + ' ' + e.n + ': field ' + k);
        if (!e.strokes.every((st) => st.every((p) => Array.isArray(p) && p.length === 2))) throw new Error(f + ' ' + e.n + ': points only');
        kept += 1;
        if (e.n % every) continue;
        const strokes = LS.pointsOf(e.strokes);
        const j = LS.judge(R, strokes, e.target, e.element);
        if (!j.letter) throw new Error(f + ' ' + e.n + ': no split (a drawing without a split is not kept in a fixture)');
        eq(j.letter.start + '+' + j.letter.length, e.letter.start + '+' + e.letter.length, f + ' ' + e.n + ' letter strokes');
        eq(j.outcome + ' ' + j.whole + ' ' + j.letterRead, e.reads.outcome + ' ' + e.reads.whole + ' ' + e.reads.letter, f + ' ' + e.n + ' reading');
        if (!['read', 'letter', 'joining'].includes(j.outcome)) throw new Error(f + ' ' + e.n + ': outcome ' + j.outcome);
        seen[j.outcome] = (seen[j.outcome] || 0) + 1;
        n += 1;
      }
    }
    console.log('letter drawings of people with a split: ' + kept + ', split checked on ' + n + ' (' + Object.entries(seen).map(([k, v]) => k + ' ' + v).join(', ') + ')');
  });
  test('letter templates of the drawing page (decision 150): the file is the one tools/make_templates.js builds; every symbol of the letter fixtures has templates', () => {
    const fs = require('fs');
    const out = require('child_process').spawnSync(process.execPath, [path.join(__dirname, '..', 'tools', 'make_templates.js'), '--check'], { encoding: 'utf8' });
    if (out.status !== 0) throw new Error(out.stdout + out.stderr);
    const t = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'letter_templates.json'), 'utf8'));
    for (const el of ['O', 'N', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si', 'H']) if (!(t.counts[el] > 0)) throw new Error('no template of ' + el);
    for (const x of t.templates) if (x.pts.length < 8 || x.pts.some((q) => q.length !== 4)) throw new Error('template of ' + x.el);
  });

  test('charges written in a circle (writing rule 1, decision 152): a circled plus or minus is found and read as the charge of the nearest atom; an empty circle is not a sign', () => {
    const fs = require('fs');
    const Letters = require('../src/letters.js');
    const Recognize = require('../src/recognize.js');
    const e = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'draw_2026-12-11.json'), 'utf8')).entries.find((x) => x.n === 14);
    const st = e.strokes.map((s) => s.map((p) => ({ x: p[0], y: p[1] })));
    const opt = { nominal: 1.5, labels: [] };
    const r0 = Recognize.recognize(st, opt), L = r0.L;
    const pts = [].concat(...r0.labels.find((l) => l.el === 'N').ink.map((i) => st[i]));
    const cx = (Math.max(...pts.map((p) => p.x)) + Math.min(...pts.map((p) => p.x))) / 2, cy = (Math.max(...pts.map((p) => p.y)) + Math.min(...pts.map((p) => p.y))) / 2;
    const occupied = (x, y) => st.some((t) => t.some((p) => Math.hypot(p.x - x, p.y - y) < 0.2 * L));
    let x = 0, y = 0;
    for (let k = 0; k < 16; k++) { x = cx + 0.4 * L * Math.cos(k * Math.PI / 8); y = cy + 0.4 * L * Math.sin(k * Math.PI / 8); if (!occupied(x, y)) break; }
    const circle = []; for (let k = 0; k <= 30; k++) circle.push({ x: x + 0.11 * L * Math.cos(k * Math.PI / 15), y: y + 0.11 * L * Math.sin(k * Math.PI / 15) });
    const a = 0.07 * L, bar = [{ x: x - a, y }, { x, y: y + 0.01 }, { x: x + a, y }], post = [{ x, y: y - a }, { x: x + 0.01, y }, { x, y: y + a }];
    const n = st.length;
    const plus = Letters.readDrawing(Recognize, st.concat([circle, bar, post]), opt);
    eq(JSON.stringify(plus.circled), JSON.stringify([{ q: 1, idx: [n, n + 1, n + 2] }]), 'circled plus');
    eq(plus.scene.atoms.filter((t) => t.q === 1 && t.el === 'N').length, 1, 'N with the charge +1');
    eq(JSON.stringify(Letters.readDrawing(Recognize, st.concat([bar, post, circle]), opt).circled), JSON.stringify([{ q: 1, idx: [n + 2, n, n + 1] }]), 'plus written before its circle');
    eq(JSON.stringify(Letters.circled(st.concat([circle, bar]), L).map((g) => g.q)), '[-1]', 'circled minus');
    eq(Letters.circled(st.concat([circle]), L).length, 0, 'empty circle');
    eq(Letters.readDrawing(Recognize, st, opt).circled.length, 0, 'drawing without a circle');
    const all = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'draw_2026-12-11.json'), 'utf8')).entries;
    let found = 0;
    for (const d of all) { const s2 = d.strokes.map((s) => s.map((p) => ({ x: p[0], y: p[1] }))); let l = 1.5; try { l = Recognize.recognize(s2, opt).L || 1.5; } catch (err) { /* keep */ } found += Letters.circled(s2, l).length; }
    eq(found, 0, 'circled signs found in the recorded drawings of 2026-12-11, which hold none');
  });

  test('letter reader made of people\'s letters (tools/letter_reader.js): every way of writing is a template; held-out letters', () => {
    const LR = require('../tools/letter_reader.js');
    const sq = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]], bar = [[[0, 0], [0, 1]]], bar3 = [[[0, 0], [0, 1]], [[-0.2, 0], [0.2, 0]], [[-0.2, 1], [0.2, 1]]];
    const t = [{ el: 'O', pts: LR.normalize(sq) }, { el: 'I', pts: LR.normalize(bar) }, { el: 'I', pts: LR.normalize(bar3) }];
    eq(LR.read(t, LR.normalize([[[5, 5], [5, 7.1]]])).el, 'I', 'a line, another size and place');
    eq(LR.read(t, LR.normalize([[[0, 1], [0, 0]], [[-0.2, 1], [0.2, 1]], [[-0.2, 0], [0.2, 0]]])).el, 'I', 'serifs, strokes in another order and direction');
    eq(LR.read(t, LR.normalize([[[0, 0], [2, 0], [2, 2]], [[2, 2], [0, 2], [0, 0]]])).el, 'O', 'a closed shape in two strokes');
    eq(LR.read([], LR.normalize(bar)), null, 'no template, no reading');
    const m = LR.measure(LR.P);
    const ok = (name) => m.rows.filter((r) => r[name] && r[name].el === r.l.el).length;
    const page = m.rows.filter((r) => r.l.old === r.l.el).length;
    console.log('letter reader ' + LR.VERSION + ': held-out letters ' + m.rows.length + ', read with the writer\'s own templates ' + ok('own') + ', with the other writer\'s ' + ok('other') + ', with both ' + ok('both') + '; recognizer of the page on the letter alone ' + page);
    eq(m.rows.length, 666, 'held-out letters');
    eq([ok('own'), ok('other'), ok('both')].join(' '), '620 540 632', 'letters read (own, other, both)');
  });
  test('drawing page (draw.html): structures of past problems are valid; ChemDraw file from a molfile; the symbol reader of the recognizer', () => {
    const fs = require('fs');
    const Export = require('../src/export.js');
    const Recognize = require('../src/recognize.js');
    const doc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'draw_structures.json'), 'utf8'));
    if (doc.structures.length < 100) throw new Error('structures ' + doc.structures.length);
    const seen = new Set();
    for (const st of doc.structures) {
      if (st.smiles.includes('.') || /[@\/\\]/.test(st.smiles)) throw new Error(st.smiles + ': one molecule, no stereo mark');
      eq(Scene.canonicalSmiles(R, st.smiles), st.smiles, 'canonical SMILES');
      if (seen.has(st.smiles)) throw new Error(st.smiles + ' twice');
      seen.add(st.smiles);
      if (st.atoms < 4 || st.atoms > 22) throw new Error(st.smiles + ': size');
      // no radical (user, 2026-12-12); els: the elements other than carbon, as the page uses them to choose
      const mm = R.get_mol(st.smiles); const js = JSON.parse(mm.get_json()).molecules[0].atoms, mb = mm.get_molblock(); mm.delete();
      if (js.some((a) => a.nRad)) throw new Error(st.smiles + ': radical');
      if (!Array.isArray(st.els)) throw new Error(st.smiles + ': els');
      // a double bond without E/Z is a plain double bond in the pictures and files of the page
      if (/^.{6}  2  3/m.test(Export.plainDouble(mb).split('\n').slice(4).join('\n'))) throw new Error(st.smiles + ': double bond marked either');
    }
    for (const e of ['B', 'P', 'Si', 'I', 'Cl', 'Br', 'F']) for (const [lo, hi] of [[4, 9], [10, 15], [16, 22]]) {
      if (!doc.structures.some((st) => st.atoms >= lo && st.atoms <= hi && st.els.includes(e))) throw new Error('no structure with ' + e + ' of ' + lo + ' to ' + hi + ' atoms');
    }
    { const mm = R.get_mol('CC=CC'); const mb = mm.get_molblock(); mm.delete();
      eq(/^.{6}  2  3/m.test(mb.split('\n').slice(4).join('\n')), true, 'RDKit marks the double bond of CC=CC as either');
      eq(Export.plainDouble(mb).split('\n').filter((l, i) => i > 3 && /^.{6}  2  0/.test(l)).length, 1, 'plain double bond'); }
    const mol = R.get_mol('C[NH2+]CC(=O)Cl');
    const x = Export.cdxml(mol.get_molblock(), Export.hydrogensOf(mol.get_json()));
    mol.delete();
    eq((x.match(/<n /g) || []).length, 6, 'atoms');
    eq((x.match(/<b /g) || []).length, 5, 'bonds');
    eq((x.match(/Order="2"/g) || []).length, 1, 'double bond');
    if (!/Element="7" Charge="1" NumHydrogens="2"/.test(x)) throw new Error('charged nitrogen with its hydrogens');
    if (!/Element="17" NumHydrogens="0"/.test(x) || !/Element="8" NumHydrogens="0"/.test(x)) throw new Error('chlorine and oxygen');
    eq(Export.cdxml('not a molfile'), null, 'no molfile, no file');
    // a square with a bond is read as O by the built-in shapes; a symbol reader that answers S decides, null leaves it
    const line = (a, b) => { const out = []; for (let k = 0; k <= 12; k++) out.push({ x: a[0] + (b[0] - a[0]) * k / 12, y: a[1] + (b[1] - a[1]) * k / 12 }); return out; };
    const ring = []; for (let k = 0; k <= 24; k++) ring.push({ x: 5.9 + 0.3 * Math.cos(k * Math.PI / 12), y: 3 + 0.35 * Math.sin(k * Math.PI / 12) });
    const strokes = [line([2, 3], [3.4, 3.6]), line([3.4, 3.6], [4.8, 3]), line([4.8, 3], [5.5, 3]), ring];
    const read = (symbol) => Scene.canonical(R, Recognize.recognize(strokes, { nominal: 1.5, labels: [], symbol }).scene);
    eq(read(undefined), 'CCCO', 'built-in shapes');
    eq(read(() => ({ el: 'S', d: 0.1 })), 'CCCS', 'the symbol reader decides');
    eq(read(() => null), 'CCCO', 'no answer of the symbol reader: built-in shapes');
    // a hydrogen drawn as H with its bond to the oxygen (decision 145) gives the same structure
    const hBond = line([6.3, 3], [7.0, 3]);
    const hLetter = [line([7.2, 2.7], [7.2, 3.3]), line([7.6, 2.7], [7.6, 3.3]), line([7.2, 3], [7.6, 3])];
    const withH = (symbol) => Scene.canonical(R, Recognize.recognize(strokes.concat([hBond], hLetter), { nominal: 1.5, labels: [], symbol }).scene);
    eq(withH(undefined), 'CCCO', 'O-H drawn out, built-in shapes');
    eq(withH((ss) => (ss.length === 3 ? { el: 'H', d: 0.1 } : null)), 'CCCO', 'O-H drawn out, H read by the symbol reader');
    const m2 = R.get_mol('CC(N)=O');
    const shown = Export.withHydrogens(m2.get_molblock(), Export.hydrogensOf(m2.get_json()));
    m2.delete();
    eq(Export.parseMolfile(shown).atoms.map((a) => a.el).join(''), 'CCNOHH', 'hydrogens of the nitrogen as atoms, none on carbon');
    eq(Export.parseMolfile(shown).bonds.length, 5, 'bonds with the two N-H');
    const m3 = R.get_mol(shown, JSON.stringify({ removeHs: false }));
    if (!m3) throw new Error('molfile with hydrogens not read');
    m3.delete();
  });
  test('one-off sets (data/sets): copies or letter tasks only, unique ids, every structure to copy is valid and has a layout', () => {
    const fs = require('fs');
    const dir = path.join(__dirname, '..', 'data', 'sets');
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.json')) : []) {
      const set = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      eq(set.name + '.json', f, 'name of ' + f);
      eq(new Set(set.tasks.map((t) => t.id)).size, set.tasks.length, 'ids of ' + f);
      if (set.alone !== undefined && set.alone !== true) throw new Error(f + ': alone');
      for (const t of set.tasks) {
        if (t.type !== 'T2' && t.type !== 'T6') throw new Error(f + ' ' + t.id + ': type ' + t.type);
        if (t.type === 'T6') {
          // a letter task: one element other than carbon, named by the task
          const els = [...new Set(Scene.fromSpecies(R, t.target.split('.')).atoms.map((a) => a.el).filter((el) => el !== 'C'))];
          if (els.length !== 1 || els[0] !== t.element) throw new Error(f + ' ' + t.id + ': element ' + t.element + ', structure holds ' + els.join(','));
        }
        if (t.atoms !== undefined && t.atoms !== 'buttons' && t.atoms !== 'hand') throw new Error(f + ' ' + t.id + ': atoms ' + t.atoms);
        if (t.text !== undefined && (typeof t.text !== 'string' || t.text.length < 10 || t.text.length > 200)) throw new Error(f + ' ' + t.id + ': text');
        const sc = Scene.fromSpecies(R, t.target.split('.'));
        if (!sc || !Scene.canonical(R, sc)) throw new Error(f + ' ' + t.id + ': ' + t.target);
        if (Scene.canonical(R, sc) !== Scene.canonicalSmiles(R, t.target)) throw new Error(f + ' ' + t.id + ': layout differs from the structure');
      }
    }
  });

  test('shown structures of all tasks and daily sets: no crossing, no atom on a bond; shown hydrogens clear of their own molecule', () => {
    const fs = require('fs');
    const sets = [data.tasks];
    for (const f of fs.readdirSync(path.join(__dirname, '..', 'data', 'daily')).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))) sets.push(require('../data/daily/' + f).tasks);
    const bad = [];
    for (const tasks of sets) for (const t of tasks) {
      let sc = null;
      if (t.type === 'T1') sc = Tasks.showHydrogens(Tasks.startScene(R, t), t.drawH);
      else if (t.type === 'T2' && t.target) sc = Scene.fromSpecies(R, t.target.split('.'));
      if (!sc) continue;
      const o = Scene.overlaps(sc);
      if (o.crossings.length || o.near.length) bad.push(t.id);
    }
    eq(bad.join(' '), '', 'structures with overlaps');
  });

  test('release of daily content: Saturday and Sunday go to the next Monday; today in New York', () => {
    eq(Tasks.releaseDate('2026-11-20'), '2026-11-20', 'Friday');
    eq(Tasks.releaseDate('2026-11-21'), '2026-11-23', 'Saturday');
    eq(Tasks.releaseDate('2026-11-22'), '2026-11-23', 'Sunday');
    eq(Tasks.releaseDate('2026-11-23'), '2026-11-23', 'Monday');
    eq(Tasks.releaseDate('2026-12-26'), '2026-12-28', 'Saturday before a month change');
    eq(Tasks.releaseDate('2027-02-28'), '2027-03-01', 'Sunday at the end of February');
    eq(Tasks.todayNY(new Date('2026-11-23T03:30:00Z')), '2026-11-22', '03:30 UTC is the evening before in New York');
    eq(Tasks.todayNY(new Date('2026-07-01T04:30:00Z')), '2026-07-01', 'summer time');
  });

  test('mechanisms used by T4 tasks exist', () => {
    for (const t of data.tasks.filter((x) => x.type === 'T4')) if (!data.mechanisms[t.mechanism]) throw new Error(t.id);
  });

  test('texts shown before solving: no reaction or person names, no mechanism words', () => {
    const banned = /saponif|strecker|hofmann|favorskii|baylis|hillman|michael|aldol|mannich|claisen|paal|knorr|perkin|grignard|corey|enolate|nucleophil|electrophil|addition|elimination|substitution|leaving|attack|tetrahedral|iminium|conjugate/i;
    const texts = [];
    for (const t of data.tasks) {
      if (t.conditions) texts.push(t.conditions);
      if (t.draw) texts.push(t.draw.text);
    }
    for (const m of Object.values(data.mechanisms)) texts.push(m.conditions);
    for (const x of texts) if (banned.test(x)) throw new Error(x);
  });

  // ---- puzzle tasks (page 0.16.0, decision 120) ----
  test('a structure that differs from a species only by protons counts as that species; a ketone and its alcohol, or two tautomers, do not', () => {
    const sc = (x) => Scene.fromSpecies(R, x.split('.'));
    const same = (a, b) => Tasks.sameUpToProtons(R, sc(a), sc(b));
    eq(same('CC[O-]', 'CCO'), true, 'alkoxide and alcohol');
    eq(same('O[C-](C#N)c1ccccc1', '[O-]C(C#N)c1ccccc1'), true, 'carbanion with OH and alkoxide with C-H');
    eq(same('CC[NH3+].O', 'CCN'), true, 'ammonium, with a by-product beside it');
    eq(same('Cc1ccc2[nH]ccc2c1C[O-]', 'Cc1ccc2[nH]ccc2c1CO'), true, 'a ring written another way does not count');
    eq(same('CC(C)=O', 'CC(C)O'), false, 'ketone and alcohol');
    eq(same('CC(C)=O', 'CC(O)=C'), false, 'two tautomers');
    eq(same('CCN', 'CC[NH3+].O'), false, 'a molecule of the species asked is missing');
    eq(same('C[N+](C)(C)C.[I-]', 'CN(C)C.CI'), false, 'another bond');
  });

  test('species of a problem (decision 124): one molecule that is the species counts, also as a tautomer or in another protonation state, as on the daily sites; none for the start or another structure', () => {
    const sc = (x) => Scene.fromSpecies(R, x.split('.'));
    const sp = [{ name: 'intermediate 1', forms: ['[O-]C(C#N)c1ccccc1', 'O[C-](C#N)c1ccccc1'] }, { name: 'product', forms: ['O=C(c1ccccc1)C(O)c1ccccc1'] }];
    const found = (x) => JSON.stringify(Tasks.speciesFound(R, sc(x), sp, 'O=Cc1ccccc1'));
    eq(found('N#CC([O-])c1ccccc1.O=Cc1ccccc1'), '{"name":"intermediate 1","exact":true}', 'a form, with the second equivalent of the substrate left over');
    eq(found('OC(C#N)c1ccccc1'), '{"name":"intermediate 1","exact":false}', 'another protonation state');
    eq(found('O=C(c1ccccc1)C(O)c1ccccc1.[C-]#N'), '{"name":"product","exact":true}', 'product with a by-product');
    eq(found('O=C(c1ccccc1)C([O-])c1ccccc1'), '{"name":"product","exact":false}', 'product without a proton');
    eq(found('OC(c1ccccc1)=C(O)c1ccccc1'), '{"name":"product","exact":false}', 'a tautomer of the product (proton moved from oxygen)');
    eq(found('O=Cc1ccccc1.[C-]#N'), 'null', 'the start');
    eq(found('O=Cc1ccccc1'), 'null', 'the substrate alone');
    eq(found('O=C(c1ccccc1)C(=O)c1ccccc1'), 'null', 'another structure');
    // a form written with a by-product: its main molecule (the one most like the substrate) is enough
    const two = [{ name: 'product', forms: ['CC(=O)OCC.O'] }];
    eq(JSON.stringify(Tasks.speciesFound(R, sc('CCOC(C)=O'), two, 'CC(=O)O')), '{"name":"product","exact":false}', 'main molecule of a form with a by-product');
    eq(JSON.stringify(Tasks.speciesFound(R, sc('O.CCO'), two, 'CC(=O)O')), 'null', 'the by-product alone is not the species');
  });

  test('src/chemkey.js is the file of the two daily sites, unchanged (a change is made there first, then copied)', () => {
    const text = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'chemkey.js'));
    eq(require('crypto').createHash('sha256').update(text).digest('hex'), 'c0cd50762e251b0c653ff7a246a347ed79552d14d2dd609ec80a6b80773ec8a4', 'SHA-256 of src/chemkey.js (QDher/Daily-organic-chemistry-puzzles at 4b54227)');
  });

  test('entries of a problem: a hydrogen of an atom other than carbon takes the id the page gave it; one of a carbon is to be drawn; the entries run one after the other', () => {
    // propanone and hydroxide: the hydrogen of a carbon next to C=O is taken by the oxygen of hydroxide
    const task = { start: ['CC(C)=O', '[OH-]'], species: [{ name: 'intermediate 1', forms: ['CC(=O)[CH2-]'] }, { name: 'product', forms: ['CC(=O)CC(C)(C)O'] }], reference: [] };
    const base = Tasks.startScene(R, task);
    const c = base.atoms.find((a) => a.el === 'C' && a.h === 3), o = base.atoms.find((a) => a.el === 'O' && a.q === -1);
    task.reference.push({ arrows: [{ from: { lp: o.id }, to: { atom: 'h1' } }, { from: { bond: [c.id, 'h1'] }, to: { atom: c.id } }], drawH: [c.id], gives: 'intermediate 1' });
    const shown = Tasks.showHydrogens(base);
    const first = Tasks.chainSpec(shown, task.reference[0]);
    eq(first.need.join(','), c.id, 'hydrogen to draw on the carbon');
    const drawn = Scene.drawHydrogen(shown, c.id);
    eq(drawn.atom, 'h1', 'id of the hydrogen drawn');
    eq(Tasks.chainSpec(drawn.scene, task.reference[0]).need.length, 0, 'nothing left to draw');
    // a hydrogen of the oxygen of hydroxide is already an atom (x1): an entry that names it h1 gets its id
    const hx = shown.bonds.filter((b) => b.a === o.id || b.b === o.id).map((b) => (b.a === o.id ? b.b : b.a))[0];
    const other = Tasks.chainSpec(shown, { arrows: [{ from: { bond: [o.id, 'h1'] }, to: { atom: o.id } }], drawH: [o.id], gives: 'x' });
    eq(other.need.length, 0, 'shown already'); eq(other.spec[0].from.bond[1], hx, 'id of the hydrogen shown');
    const run = Tasks.runChain(R, task);
    eq(run.length, 1, 'entries that pass'); eq(run[0].found.name, 'intermediate 1', 'species given');
    // an entry that does not give the species it names stops the run
    task.reference[0].gives = 'product';
    eq(Tasks.runChain(R, task).length, 0, 'wrong species named');
  });

  console.log(pass + '/' + total + ' passed');
  process.exit(pass === total ? 0 : 1);
});
