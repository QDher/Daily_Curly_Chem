// Tests of src/solver.js (search for one entry of arrows) and tools/make_daily.js (daily set), on a subset of the
// problems of the two sites (test/fixtures/problems_*.json). Last line "N/N passed".
const path = require('path');
const fs = require('fs');
const initRDKit = require('@rdkit/rdkit');
const Arrows = require('../src/arrows.js');
const Scene = require('../src/scene.js');
const Solver = require('../src/solver.js');
const Tasks = require('../src/tasks.js');
const Daily = require('../tools/make_daily.js');
const fixed = require('../data/tasks.json');

let pass = 0, total = 0;
function test(name, fn) {
  total += 1;
  try { fn(); pass += 1; } catch (e) { console.log('FAIL ' + name + ': ' + e.message); }
}
const eq = (got, want, what) => { if (got !== want) throw new Error((what || 'value') + ': got ' + got + ', expected ' + want); };

initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
  const err = process.stderr.write;
  process.stderr.write = () => true; // RDKit reports structures it cannot parse during the search
  const can = (s) => Scene.canonicalSmiles(R, s);
  const onepot = Daily.setsOf(path.join(__dirname, 'fixtures', 'problems_onepot.json'));
  const namerxn = Daily.setsOf(path.join(__dirname, 'fixtures', 'problems_namerxn.json'));

  test('solver: results a single step does not form are refused (HO+ with six electrons, an amide anion next to a new cation)', () => {
    const sc = (x) => Scene.fromSpecies(R, x.split('.'));
    // ids differ between two scenes built apart, so every atom of the result counts as new: the rules then
    // look at the result alone
    eq(Solver.plausible(sc('CC(=O)O.O=S(Cl)Cl'), sc('CC(=O)Cl.O=[S-]Cl.[OH+]')), false, 'HO+');
    eq(Solver.plausible(sc('NC(O)(O)Cc1ccccc1.O'), sc('O=C(O)Cc1ccccc1.[NH2-].[OH3+]')), false, 'amide anion with hydronium');
    eq(Solver.plausible(sc('CN(C)C.CBr'), sc('C[N+](C)(C)C.[Br-]')), true, 'ammonium and bromide');
    eq(Solver.plausible(sc('CC(=O)C.[OH-]'), sc('CC(=O)[CH2-].O')), true, 'carbanion and water');
    eq(Solver.plausible(sc('CC(C)[N-]C(C)C.CC(C)=O'), sc('CC(C)NC(C)C.CC(=O)[CH2-]')), true, 'an amide anion already there');
    eq(Solver.solve(R, ['CC(=O)O', 'O=S(Cl)Cl'], ['CC(=O)Cl']), null, 'no step straight to the acid chloride');
  });

  test('solver: every hand-written arrow task is found again, with at most three arrows', () => {
    for (const t of fixed.tasks.filter((x) => x.type === 'T1' || x.type === 'T3')) {
      const s = Solver.solve(R, t.draw ? t.start.concat([t.draw.smiles]) : t.start, t.expected);
      if (!s) throw new Error(t.id + ' not solved');
      if (s.arrows.length > 3) throw new Error(t.id + ': ' + s.arrows.length + ' arrows');
      eq(s.drawH.length, t.drawH ? 1 : 0, t.id + ' drawn hydrogen');
    }
  });

  test('solver: no step that skips an intermediate or hands a proton over inside one molecule', () => {
    // hydroxide and an ester straight to acid and alkoxide: two steps, not one entry
    eq(Solver.solve(R, ['CC(=O)OC', '[OH-]'], ['CC(=O)O.C[O-]']), null, 'substitution at C=O in one entry');
    eq(!!Solver.solve(R, ['CC(=O)OC', '[OH-]'], ['CC([O-])(O)OC']), true, 'the first of the two steps');
    // alkoxide taking the hydrogen of the neighbouring carbon of its own molecule
    eq(Solver.solve(R, ['C[N+](C)(C)CC(C(=O)OC)C(C)[O-]'], ['C[N+](C)(C)CC(=C([O-])OC)C(C)O']), null, 'proton inside one molecule');
    // the same hydrogen taken by another species is found
    eq(!!Solver.solve(R, ['O=C1CCCCCC1Br', '[OH-]'], ['[O-]C1=CCCCCC1Br']), true, 'proton to another species');
    // the lactone is not reached by throwing out an ethyl cation and an oxide ion
    const odd = Solver.solve(R, ['CCOC(=O)C(CC(=O)OCC)C(C)(C)[O-]'], ['CCOC(=O)C1CC(=O)OC1(C)C']);
    if (odd && /\[O-2\]|\[CH2\+\]/.test(odd.result)) throw new Error('absurd by-products: ' + odd.result);
    eq(Solver.solve(R, ['CCO'], ['CCO']), null, 'no change is not a step');
    eq(Solver.solve(R, ['CCO'], ['CCCCN']), null, 'impossible result');
  });

  test('solver: the solution is written with atom ids and passes the interpreter', () => {
    const s = Solver.solve(R, ['CC=[NH2+]', '[C-]#N'], ['CC(N)C#N']);
    const spec = Solver.toSpec(s.scene, s.arrows);
    const run = Tasks.runStep(R, Tasks.addSpecies(R, { atoms: [], bonds: [] }, ['CC=[NH2+]', '[C-]#N']), { arrows: spec });
    eq(Scene.canonical(R, run.raw), can('CC(N)C#N'));
  });

  // the sets of arrow tasks of one step and structures to copy (built until 2026-12-06): problems and letter tasks off
  const base = { onepot, namerxn, date: '2026-11-14', used: { arrows: [], copies: [] }, puzzles: 0, letters: 0 };

  test('daily set: undergraduate and graduate One-Pot problems, all Name Reaction problems, only from before the day of the set', () => {
    const all = Daily.eligible(onepot, namerxn, '2026-11-14');
    eq(all.some((e) => e.problem.level === 'advanced'), false, 'advanced left out');
    eq(all.filter((e) => e.site === 'namerxn').length, 4, 'name reaction problems');
    eq(all.filter((e) => e.site === 'onepot').length, 4, 'one-pot problems');
    for (let i = 1; i < all.length; i++) if (all[i - 1].date < all[i].date) throw new Error('not newest first');
    // the fixtures have problems dated 2026-11-13: a set of that day does not use them
    const day = Daily.eligible(onepot, namerxn, '2026-11-13');
    eq(day.some((e) => e.date >= '2026-11-13'), false, 'the puzzle of the day is not used');
    eq(day.length, all.length - 3, 'the three problems of that day are left out');
    eq(Daily.eligible(onepot, namerxn, '2026-10-28').length, 0, 'nothing before the first problem');
  });

  let first = null;
  test('daily set of 3 + 6: valid tasks, references verified, texts allowed, limits per problem', () => {
    first = Daily.make(R, Object.assign({}, base, { arrows: 3, copies: 6 }));
    eq(first.tasks.length, 9, 'tasks');
    const a = first.tasks.filter((t) => t.type === 'T1'), c = first.tasks.filter((t) => t.type === 'T2');
    eq(a.length, 3); eq(c.length, 6);
    eq(first.tasks.map((t) => t.type).join(''), 'T1T2T2T1T2T2T1T2T2', 'order');
    eq(new Set(first.tasks.map((t) => t.id)).size, 9, 'ids');
    for (const t of a) {
      const s = Tasks.runStep(R, Tasks.startScene(R, t), { drawH: t.drawH, arrows: t.reference });
      const got = Solver.species(R, s.raw);
      if (!t.expected.some((e) => e.split('.').every((f) => got.includes(can(f))))) throw new Error(t.id + ' reference');
      if (t.reference.length > 3) throw new Error(t.id + ' arrows');
      if (/addition|elimination|enolate|attack|tetrahedral/i.test(t.conditions)) throw new Error(t.id + ' text');
    }
    for (const t of c) if (!can(t.target)) throw new Error(t.id + ' target');
    const per = {};
    for (const t of first.tasks) { const k = t.source.problem + t.type; per[k] = (per[k] || 0) + 1; }
    if (Object.entries(per).some(([k, n]) => n > (k.endsWith('T1') ? 2 : 3))) throw new Error('limit per problem: ' + JSON.stringify(per));
  });

  test('daily set: the same input gives the same set; used tasks are not given again', () => {
    // an arrow task whose shown structure has an overlap is refused by the tool (failed build of 2026-12-05)
    for (const k of first.tasks.filter((x) => x.type === 'T1')) {
      const ov = Scene.overlaps(Tasks.showHydrogens(Tasks.startScene(R, k), k.drawH));
      if (ov.crossings.length || ov.near.length) throw new Error('overlap in the shown structure of ' + k.id);
    }
    const again = Daily.make(R, Object.assign({}, base, { arrows: 3, copies: 6 }));
    eq(JSON.stringify(again.tasks), JSON.stringify(first.tasks), 'deterministic');
    const next = Daily.make(R, Object.assign({}, base, { arrows: 3, copies: 6, used: first.keys }));
    const before = new Set(first.tasks.map((t) => t.target || t.start.join('.') + '>' + t.expected.join('|')));
    for (const t of next.tasks) if (before.has(t.target || t.start.join('.') + '>' + t.expected.join('|'))) throw new Error('given again: ' + t.id);
  });

  test('daily set: not enough good tasks gives an empty set (no new task)', () => {
    const r = Daily.make(R, Object.assign({}, base, { arrows: 500, copies: 6 }));
    eq(r.tasks.length, 0, 'tasks');
    if (!(r.found.arrows > 0 && r.found.arrows < 500)) throw new Error('found ' + JSON.stringify(r.found));
    eq(r.keys.arrows.length + r.keys.copies.length, 0, 'nothing marked as used');
  });

  // ---- sets of today's kind (decisions 120 and 121): problems to work through (T5) and letter tasks (T6) ----
  const heteroOf = (smi) => Array.from(new Set(Scene.fromSpecies(R, smi.split('.')).atoms.map((a) => a.el).filter((el) => el !== 'C')));
  const checkProblem = (t) => {
    if (!t.reference.length || !t.species.length || t.species[t.species.length - 1].name !== 'product') throw new Error(t.id + ': reference or species');
    if (/addition|elimination|enolate|attack|tetrahedral/i.test(t.conditions)) throw new Error(t.id + ' text');
    for (const e of t.reference) if (e.arrows.length > 3 || !t.species.some((x) => x.name === e.gives)) throw new Error(t.id + ' entry');
    const run = Tasks.runChain(R, t);
    if (run.length !== t.reference.length) throw new Error(t.id + ': the reference stops at entry ' + (run.length + 1));
    const ov = Scene.overlaps(Tasks.showHydrogens(Tasks.startScene(R, t)));
    if (ov.crossings.length || ov.near.length) throw new Error('overlap in the structures shown for ' + t.id);
    // the species named by the entries follow the order of the problem
    const order = t.reference.map((e) => t.species.findIndex((x) => x.name === e.gives));
    for (let i = 1; i < order.length; i++) if (order[i] <= order[i - 1]) throw new Error(t.id + ': entries out of order');
  };
  const checkLetters = (t) => {
    const sc = Scene.fromSpecies(R, t.target.split('.'));
    if (!sc || sc.atoms.length < 3 || sc.atoms.length > 8) throw new Error(t.id + ' size');
    const h = heteroOf(t.target);
    if (h.length !== 1 || h[0] !== t.element) throw new Error(t.id + ': elements other than carbon ' + h.join(','));
  };
  const now = { onepot, namerxn, date: '2026-11-14', used: { arrows: [], copies: [], puzzles: [], letters: [] } };
  let today = null;
  test('set of problems and letter tasks: at most 2 problems with a reference that passes the interpreter entry after entry, 5 letter tasks of 5 elements', () => {
    today = Daily.make(R, now);
    const P = today.tasks.filter((t) => t.type === 'T5'), L = today.tasks.filter((t) => t.type === 'T6');
    eq(P.length, 2, 'problems'); eq(L.length, 5, 'letter tasks'); eq(today.tasks.length, 7, 'tasks');
    eq(today.tasks[0].type, 'T5', 'a problem first');
    eq(new Set(today.tasks.map((t) => t.id)).size, 7, 'ids');
    for (const t of P) checkProblem(t);
    for (const t of L) checkLetters(t);
    eq(new Set(L.map((t) => t.element)).size, 5, 'elements of the letter tasks');
    eq(JSON.stringify(today.found), JSON.stringify({ arrows: 0, copies: 0, puzzles: 2, letters: 5 }), 'found');
    for (const t of P) if (t.source.date >= '2026-11-14') throw new Error(t.id + ' uses a problem of the day of the set or later');
  });

  test('set of problems: a species carries where its structure comes from when the paper of the problem was read (decision 128); nothing is written otherwise', () => {
    const P = today.tasks.filter((t) => t.type === 'T5');
    for (const t of P) for (const sp of t.species) if ('origin' in sp) throw new Error(t.id + ': an origin without a source');
    const t0 = P.find((t) => t.species.length >= 2);
    if (!t0) throw new Error('no problem with two species to find');
    const last = t0.species[t0.species.length - 1];
    const key = t0.source.site + '/' + t0.source.problem;
    const origins = { [key]: [{ smiles: t0.species[0].forms[0], origin: 'paper text' }, { smiles: last.forms[0], origin: 'paper' }], 'onepot/another-problem': [{ smiles: last.forms[0], origin: 'paper' }] };
    const again = Daily.make(R, Object.assign({}, now, { origins }));
    const t1 = again.tasks.find((t) => t.id === t0.id);
    eq(t1.species[0].origin, 'paper text', 'first species'); eq(t1.species[t1.species.length - 1].origin, 'paper', 'product');
    for (const sp of t1.species.slice(1, -1)) if ('origin' in sp) throw new Error('an origin on a structure the source does not hold');
    for (const t of again.tasks) if (t.type === 'T5' && t.id !== t0.id) for (const sp of t.species) if ('origin' in sp) throw new Error(t.id + ': origin of another problem');
    const strip = (tasks) => JSON.stringify(tasks, (k, v) => (k === 'origin' ? undefined : v));
    eq(strip(again.tasks), JSON.stringify(today.tasks), 'the set is the same apart from the origins');
    // the file of the One-Pot repository: sequences with problemId and details; other sources and sequences are left out
    const doc = { candidates: [{ doi: 'x', sequences: [
      { problemId: 'p1', details: { intermediates: [{ step: 1, smiles: 'CCO', source: 'paper text' }, { step: 1, smiles: 'CC=O', source: 'a guess' }], product: { smiles: 'CC(=O)O' } } },
      { problemId: 'p1', details: { intermediates: [{ step: 2, smiles: 'CC[O-]', source: 'established mechanism' }] } },
      { ref: 'not used', details: { intermediates: [{ smiles: 'CC', source: 'paper' }] } }, { problemId: 'p2' }] }] };
    eq(JSON.stringify(Daily.originsOf(doc)), JSON.stringify({ 'onepot/p1': [{ smiles: 'CCO', origin: 'paper text' }, { smiles: 'CC(=O)O', origin: 'paper' }, { smiles: 'CC[O-]', origin: 'established mechanism' }] }), 'origins of a candidates file');
    eq(JSON.stringify(Daily.originsOf({})), '{}', 'a file without candidates');
  });
  test('verified problems (decision 128): at least 3 visitors found the product without showing the answer, no remark says the problem is wrong, no remark is unread', () => {
    const V = require('../tools/verified.js');
    eq(V.MIN, 3, 'visitors asked');
    const st = (row, remarks, wrong, readUpTo) => { const x = V.status(row, remarks, wrong, readUpTo, V.MIN); return x.visitors + ' ' + x.verified + ' ' + x.why; };
    eq(st({ n_results: 5, n_revealed: 2 }, [], false, '2026-12-06T00:00:00.000Z'), '3 true verified', 'three visitors, no remark');
    eq(st({ n_results: 5, n_revealed: 3 }, [], false, '2026-12-06T00:00:00.000Z'), '2 false fewer than 3 visitors', 'answers shown do not count');
    eq(st(undefined, undefined, false, null), '0 false fewer than 3 visitors', 'no result');
    eq(st({ n_results: 4, n_revealed: 0 }, ['2026-12-01T10:00:00.000Z'], false, '2026-12-06T00:00:00.000Z'), '4 true verified', 'a remark that was read and does not say the problem is wrong');
    eq(st({ n_results: 4, n_revealed: 0 }, ['2026-12-01T10:00:00.000Z'], true, '2026-12-06T00:00:00.000Z'), '4 false a remark says the problem is wrong', 'a remark says the problem is wrong');
    eq(st({ n_results: 4, n_revealed: 0 }, ['2026-12-07T10:00:00.000Z'], false, '2026-12-06T00:00:00.000Z'), '4 false remark not read', 'a remark made after the last reading');
    eq(st({ n_results: 4, n_revealed: 0 }, ['2026-12-01T10:00:00.000Z'], false, null), '4 false remark not read', 'remarks never read');
    const res = V.compute({ onepot: { summary: [{ problem_id: 'a', n_results: 3, n_revealed: 0 }, { problem_id: 'b', n_results: 9, n_revealed: 0 }, { problem_id: 'zz-test', n_results: 9, n_revealed: 0 }],
      feedback: [{ problem_id: 'b', remark: 'text never kept', created_at: '2026-12-01T10:00:00.000Z' }, { problem_id: 'a', remark: null, created_at: '2026-12-08T10:00:00.000Z' }], problems: [{ id: 'a', level: 'graduate' }, { id: 'b', level: 'advanced' }, { id: 'c', level: 'undergraduate' }] } },
      { readUpTo: '2026-12-06T00:00:00.000Z', wrong: [{ site: 'onepot', problem: 'b', part: 'mechanism' }, { site: 'namerxn', problem: 'a', part: 'intermediates' }] }, 3);
    eq(JSON.stringify(res.onepot.map((x) => [x.problem, x.visitors, x.verified])), JSON.stringify([['a', 3, true], ['b', 9, false], ['c', 0, false]]), 'problems of the site file only; a rating without a remark is no remark');
    eq(JSON.stringify(res), JSON.stringify(res).replace('text never kept', ''), 'no remark text in the result');
    eq(res.namerxn.length, 0, 'a site without data');
    // the notes of the repository: problems and parts only
    const notes = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'problem_notes.json'), 'utf8'));
    if (!/^\d{4}-\d\d-\d\dT/.test(notes.readUpTo)) throw new Error('readUpTo');
    for (const w of notes.wrong) if (Object.keys(w).sort().join(',') !== 'part,problem,site' || !V.SITES.includes(w.site) || !['intermediates', 'mechanism', 'product', 'substrate', 'conditions'].includes(w.part)) throw new Error('notes: ' + JSON.stringify(w));
  });
  test('set of problems and letter tasks: the same input gives the same set; a problem used is not given again; the letter tasks go on through the elements and structures', () => {
    eq(JSON.stringify(Daily.make(R, now).tasks), JSON.stringify(today.tasks), 'deterministic');
    const next = Daily.make(R, Object.assign({}, now, { used: today.keys }));
    const before = new Set(today.tasks.filter((t) => t.type === 'T5').map((t) => t.source.problem));
    for (const t of next.tasks.filter((x) => x.type === 'T5')) if (before.has(t.source.problem)) throw new Error('problem given again: ' + t.source.problem);
    const L1 = today.tasks.filter((t) => t.type === 'T6'), L2 = next.tasks.filter((t) => t.type === 'T6');
    eq(L2.length, 5, 'letter tasks of the next set');
    for (const t of L2) { checkLetters(t); if (L1.some((x) => x.target === t.target)) throw new Error('letter structure given again: ' + t.target); }
    // nine elements in turn: the next set starts where the first one stopped
    eq(L2[0].element, Daily.LETTER_ORDER[5], 'element after the first five');
    // every structure of the list is valid, and after all structures of an element were used the first comes back
    let used = { arrows: [], copies: [], puzzles: [], letters: [] }, seen = [];
    for (let day = 0; day < 40; day++) {
      const r = Daily.make(R, Object.assign({}, now, { used, puzzles: 0 }));
      eq(r.tasks.length, 5, 'letter tasks of day ' + day);
      for (const t of r.tasks) { checkLetters(t); seen.push(t.target); }
      used = Object.assign({}, used, { letters: used.letters.concat(r.keys.letters) });
    }
    const all = Object.values(Daily.LETTERS).reduce((n, l) => n + l.length, 0);
    if (new Set(seen).size !== all) throw new Error('structures used: ' + new Set(seen).size + ' of ' + all + ' listed (a listed structure is refused by the rules of the tool)');
    console.log('letter structures: ' + new Set(seen).size + ' used of ' + all + ' listed');
  });

  test('set of problems and letter tasks: with no problem left the set holds the letter tasks', () => {
    const all = Daily.eligible(onepot, namerxn, '2026-11-14').map((e) => e.site + '/' + e.problem.id);
    const r = Daily.make(R, Object.assign({}, now, { used: { arrows: [], copies: [], puzzles: all, letters: [] } }));
    eq(r.tasks.filter((t) => t.type === 'T5').length, 0, 'problems'); eq(r.tasks.filter((t) => t.type === 'T6').length, 5, 'letter tasks');
  });

  test('the published daily set, when there is one: 5 arrow tasks and 5 structures (10 in the set of 2026-11-13), references verified; from the set of 2026-12-07 on, at most 2 problems and 5 letter tasks', () => {
    const file = path.join(__dirname, '..', 'data', 'daily', 'latest.json');
    if (!fs.existsSync(file)) return;
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!d.tasks.length) return;
    if (!d.tasks.some((t) => t.type === 'T1' || t.type === 'T2')) {
      const P = d.tasks.filter((t) => t.type === 'T5'), L = d.tasks.filter((t) => t.type === 'T6');
      if (P.length > 2) throw new Error('problems: ' + P.length);
      eq(L.length, 5, 'letter tasks'); eq(P.length + L.length, d.tasks.length, 'no other task');
      for (const t of P) checkProblem(t);
      for (const t of L) checkLetters(t);
      return;
    }
    eq(d.tasks.filter((t) => t.type === 'T1').length, 5); eq(d.tasks.filter((t) => t.type === 'T2').length, d.date <= '2026-11-13' ? 10 : 5);
    for (const t of d.tasks.filter((x) => x.type === 'T1')) {
      const s = Tasks.runStep(R, Tasks.startScene(R, t), { drawH: t.drawH, arrows: t.reference });
      const got = Solver.species(R, s.raw);
      if (!t.expected.some((e) => e.split('.').every((f) => got.includes(can(f))))) throw new Error(t.id + ' reference');
    }
    for (const t of d.tasks.filter((x) => x.type === 'T2')) if (!can(t.target)) throw new Error(t.id);
  });

  test('every daily set: reference arrows are valid on the scene the page shows (hydrogens of O, N, ... as bonds)', () => {
    const dir = path.join(__dirname, '..', 'data', 'daily');
    let n = 0;
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{4}-\d{2}-\d{2}\.json$/.test(x))) {
      for (const t of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).tasks.filter((x) => x.type === 'T1')) {
        let sc = Tasks.showHydrogens(Tasks.startScene(R, t), t.drawH);
        for (const id of t.drawH || []) if (sc.atoms.find((a) => a.id === id).h > 0) sc = Scene.drawHydrogen(sc, id).scene;
        const r = Arrows.apply(sc, Tasks.resolve(sc, t.reference));
        if (!r.ok) throw new Error(f + ' ' + t.id + ': ' + r.errors.map((e) => e.code).join(','));
        const got = Solver.species(R, r.scene);
        if (!t.expected.some((e) => e.split('.').every((x) => got.includes(can(x))))) throw new Error(f + ' ' + t.id + ' result');
        n += 1;
      }
      // problems (sets from 2026-12-07 on): the reference entries pass on the scenes the page shows, one after the other
      for (const t of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).tasks.filter((x) => x.type === 'T5')) {
        if (Tasks.runChain(R, t).length !== t.reference.length) throw new Error(f + ' ' + t.id + ': reference');
        const ov = Scene.overlaps(Tasks.showHydrogens(Tasks.startScene(R, t)));
        if (ov.crossings.length || ov.near.length) throw new Error(f + ' ' + t.id + ': overlap in the structures shown');
      }
    }
    if (!n) throw new Error('no daily arrow task found');
  });

  process.stderr.write = err;
  console.log(pass + '/' + total + ' passed');
  process.exit(pass === total ? 0 : 1);
});
