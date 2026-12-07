// Builds the daily set from the problems of the two daily sites (One-Pot: undergraduate and graduate problems only;
// Name Reaction Daily: all), from the day before the set and older, the newest first.
// From 2026-12-06 (decisions 120 and 121): at most 2 problems to work through with arrows (puzzle tasks, T5: the
// substrate and the reagents on the canvas, the intermediates and the product of the problem to find, entry after
// entry) and 5 letter tasks (T6: a small structure with one element other than carbon, to copy with the letter
// written by hand). Before: 5 arrow tasks of one step (T1) and 5 structures to copy (T2); their builders are kept.
// Nothing is written by hand or by a model: a problem is kept only when src/solver.js finds at least its first entry
// of arrows (the reference, never shown, goes on as far as the solver gets); the letter structures come from the list
// LETTERS below and are checked here. A problem already used is not used again; the letter structures of an element
// come back once all of them were used. Fewer than 2 problems left: the set has 1 or none, and the letter tasks.
//
//   node tools/make_daily.js --onepot FILE --namerxn FILE [--candidates FILE] [--date YYYY-MM-DD] [--out data/daily]
//                            [--dry] [--rebuild]
//
// FILE: data/problems.json of each site. --dry prints the result and writes nothing.
// --candidates: data/candidates.json of the One-Pot repository (decision 128). A species of a problem made from a
// paper that was read then carries where its structure comes from (origin: "paper", "paper text" or "established
// mechanism", as recorded when the paper was read). Without the file, or for a structure it does not hold, a
// species has no origin: nothing is guessed.
// An arrow task is also refused when the structure the page would show for it has an overlap (an atom on a bond, two
// bonds crossing; Scene.overlaps on the start with its hydrogens shown): the test of the shown structures would
// fail on the set and the site would not be published (failed build of 2026-12-05).
// --rebuild builds the set of the date again when it exists, for the newest date only: its tasks are taken out of
// used.json first. For a set that could not be published; never for a set testers have seen.
const fs = require('fs');
const path = require('path');
const initRDKit = require('@rdkit/rdkit');
const Scene = require('../src/scene.js');
const Solver = require('../src/solver.js');
const Recognize = require('../src/recognize.js');
const Ink = require('../src/ink.js');
const Tasks = require('../src/tasks.js');
const ChemKey = require('../src/chemkey.js');

const N_ARROWS = 5, N_COPIES = 5;
// From 2026-12-06 (decisions 120 and 121) a daily set holds problems to work through with arrows (puzzle tasks, T5)
// in place of the arrow tasks of one step (T1), and letter tasks (T6) in place of the structures to copy (T2). The
// builders of T1 and T2 tasks are kept (options arrows and copies, 0 by default) for the sets built before and for the
// time copies of whole structures come back.
const N_PUZZLES = 2, N_LETTERS = 5;
// From the set built after 2026-12-06 (decision 131): letter tasks only, until the letters of people are enough for a
// letter reader; problems with arrows are on hold. The builder of problems is kept (option puzzles).
const DAILY = { puzzles: 0, letters: 10 };
const PER_PROBLEM = { arrows: 2, copies: 3 };
// Letter tasks: small structures with one element other than carbon, which the tester writes by hand (the letters of
// people are the data; docs/PLAN_LETTERS.md). One line per element, in the order the days go through them.
const LETTERS = {
  O: ['CCOCC', 'CCCO', 'CCC(C)=O', 'C1CCOC1', 'CC(C)O', 'CCCOC', 'O=C1CCCCC1', 'CCC[O-]', 'OC1CCCCC1', 'CC(C)OC(C)C', 'CCC=O', 'COc1ccccc1', 'CC(C)(C)O', 'C1CCOCC1', 'Oc1ccccc1', 'CCC(=O)CC', 'C=CCO', 'CC(C)=O'],
  N: ['CCN(CC)CC', 'CCCN', 'CCC#N', 'C1CCNC1', 'CCNCC', 'CCC[N+](C)(C)C', 'c1ccncc1', 'CC(C)N', 'CC(C)C#N', 'C1CCNCC1', 'Nc1ccccc1', 'CCC=NC'],
  S: ['CCSCC', 'CCCS', 'C1CCSC1', 'CCC[S+](C)C', 'CCCSC', 'CCC[S-]', 'CC(C)S', 'CCC(C)=S', 'Sc1ccccc1', 'C1CCSCC1', 'CSc1ccccc1', 'CC(C)SC(C)C'],
  P: ['CCP(CC)CC', 'CCCP(C)C', 'CCC[P+](C)(C)C', 'CC(C)P(C)C', 'CCCCP(C)C', 'CCCP', 'Pc1ccccc1', 'CP1CCCC1'],
  // Si with one bond first (written SiH3; decision 137): with four bonds at the letter, the letter of a drawing is
  // rarely set aside by tools/letter_split.js (4 of 14 drawings of the first two sets)
  Si: ['CCC[SiH3]', '[SiH3]C1CCCC1', 'CCCC[SiH3]', '[SiH3]c1ccccc1', 'C=CC[SiH3]', 'CC(C)C[SiH3]', '[SiH3]C1CCCCC1', 'CCC(C)[SiH3]',
    'CCCC[Si](C)(C)C', 'CCC[Si](C)(C)C', 'CC(C)[Si](C)(C)C', 'C=CC[Si](C)(C)C', 'C[Si]1(C)CCCC1', 'CC[Si](C)(CC)CC'],
  F: ['CCCF', 'CC(C)F', 'Fc1ccccc1', 'FC1CCCCC1', 'CC(C)(C)F', 'CCCCF', 'CCC(C)F', 'FCCCF', 'C=CCF', 'FC1CCCC1'],
  Cl: ['CCCCl', 'CC(C)Cl', 'Clc1ccccc1', 'ClC1CCCCC1', 'CC(C)(C)Cl', 'CCCCCl', 'CCC(C)Cl', 'ClCCCCl', 'C=CCCl', 'ClC1CCCC1'],
  Br: ['CCCBr', 'CC(C)Br', 'Brc1ccccc1', 'BrC1CCCCC1', 'CC(C)(C)Br', 'CCCCBr', 'CCC(C)Br', 'BrCCCBr', 'C=CCBr', 'BrC1CCCC1'],
  I: ['CCCI', 'CC(C)I', 'Ic1ccccc1', 'IC1CCCCC1', 'CC(C)(C)I', 'CCCCI', 'CCC(C)I', 'ICCCI', 'C=CCI', 'IC1CCCC1'],
  // boron: the tenth element of the page's buttons (decision 131)
  B: ['CCB(CC)CC', 'CCCB(C)C', 'CC(C)B(C)C', 'CCCCB(C)C', 'CB1CCCC1', 'C=CCB(C)C', 'CCC[B-](C)(C)C', 'Bc1ccccc1'],
};
const LETTER_ORDER = ['O', 'Br', 'N', 'Cl', 'S', 'F', 'P', 'I', 'Si', 'B'];
const ELEMENTS = ['C', 'N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si'];
const SPECTATORS = ['[Na+]', '[K+]', '[Li+]', '[Cs+]'];
// words that must not appear in a text shown before the answer (same list as test/test_tasks.js)
const BANNED = /saponif|strecker|hofmann|favorskii|baylis|hillman|michael|aldol|mannich|claisen|paal|knorr|perkin|grignard|corey|enolate|nucleophil|electrophil|addition|elimination|substitution|leaving|attack|tetrahedral|iminium|conjugate/i;

function args() {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--dry') o.dry = true;
    else if (a[i] === '--rebuild') o.rebuild = true;
    else if (a[i] === '--index') o.index = true;
    else if (a[i].startsWith('--')) o[a[i].slice(2)] = a[++i];
  }
  return o;
}

// Where the structures of a problem come from (decision 128): per "site/problem id", the intermediates and the
// product of the sequences read in a paper (data/candidates.json of the One-Pot repository: sequences with problemId
// and details). The product of a sequence read is a compound of the paper.
const ORIGINS = ['paper', 'paper text', 'established mechanism'];
function originsOf(doc) {
  const out = {};
  const list = doc && doc.candidates ? (Array.isArray(doc.candidates) ? doc.candidates : Object.values(doc.candidates)) : [];
  for (const c of list) for (const q of (c && c.sequences) || []) {
    if (!q || !q.problemId || !q.details) continue;
    const key = 'onepot/' + q.problemId;
    const rows = out[key] || (out[key] = []);
    for (const im of q.details.intermediates || []) if (im && typeof im.smiles === 'string' && ORIGINS.includes(im.source)) rows.push({ smiles: im.smiles, origin: im.source });
    if (q.details.product && typeof q.details.product.smiles === 'string') rows.push({ smiles: q.details.product.smiles, origin: 'paper' });
  }
  return out;
}

function setsOf(file) {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(d) ? d : d.sets || [];
}

// Problems that may be used, newest first: { site, date, problem }. Only problems dated before the day of the set:
// the puzzle of the day itself is never used, so that a task does not show one of its intermediates.
function eligible(onepot, namerxn, date) {
  const out = [];
  for (const s of onepot) for (const p of s.problems) {
    if (s.date < date && (p.level === 'undergraduate' || p.level === 'graduate')) out.push({ site: 'onepot', date: s.date, problem: p });
  }
  for (const s of namerxn) for (const p of s.problems) if (s.date < date) out.push({ site: 'namerxn', date: s.date, problem: p });
  return out.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.site < y.site ? 1 : -1));
}

function make(R, opt) {
  const quiet = (fn) => { const w = process.stderr.write; process.stderr.write = () => true; try { return fn(); } finally { process.stderr.write = w; } };
  const can = (s) => quiet(() => Scene.canonicalSmiles(R, s));

  // one species: supported elements, no radical, size within limits
  const usable = (smiles, minHeavy, maxHeavy) => {
    const sc = quiet(() => Scene.fromSpecies(R, [smiles]));
    if (!sc) return null;
    if (sc.atoms.some((a) => !ELEMENTS.includes(a.el))) return null;
    if (sc.atoms.length < minHeavy || sc.atoms.length > maxHeavy) return null;
    const sum = (id) => sc.bonds.reduce((t, b) => t + (b.a === id || b.b === id ? b.order : 0), 0);
    if (sc.atoms.some((a) => a.h < Recognize.implicitH(a.el, a.q, sum(a.id)))) return null; // radical or carbene
    return sc;
  };
  const organic = (smiles) => smiles.split('.').filter((f) => !SPECTATORS.includes(f));

  // ---- structures to copy ----
  function copyCandidates(e) {
    const p = e.problem, list = [p.substrate.smiles, p.product.smiles];
    for (const st of p.steps) {
      for (const r of st.reagents) if (r && r.smiles) list.push(r.smiles);
      for (const im of st.intermediates) if (im.forms && im.forms[0]) list.push(im.forms[0]);
    }
    const out = [];
    for (const s of list) {
      // the largest species of an entry with several species
      const frags = organic(s).map((f) => ({ f, sc: usable(f, 1, 999) })).filter((x) => x.sc).sort((x, y) => y.sc.atoms.length - x.sc.atoms.length);
      if (!frags.length) continue;
      const f = frags[0].f, sc = usable(f, 4, 20);
      if (!sc) continue;
      if (sc.bonds.length - sc.atoms.length + 1 > 3) continue; // more than three rings
      const c = can(f);
      // a clean drawing of it must be read back as the same structure, at two noise levels
      const readable = [0, 1].every((level) => quiet(() => Scene.canonical(R, Recognize.recognize(Ink.draw(sc, { level, seed: 7, scale: 1 }), { nominal: 1.5 }).scene)) === c);
      if (readable) out.push({ target: c, source: { site: e.site, problem: p.id, date: e.date } });
    }
    return out;
  }

  // ---- arrow tasks ----
  function arrowCandidates(e) {
    const p = e.problem, out = [];
    // the species of the problem in order: substrate, intermediates, product
    const chain = [{ forms: [p.substrate.smiles], step: null }];
    for (const st of p.steps) for (const im of st.intermediates) if (im.forms && im.forms.length) chain.push({ forms: im.forms, step: st });
    chain.push({ forms: [p.product.smiles], step: p.steps[p.steps.length - 1] });
    for (let i = 0; i + 1 < chain.length; i++) {
      const next = chain[i + 1], st = next.step;
      const reagents = st ? st.reagents.filter((r) => r && r.smiles).map((r) => organic(r.smiles).join('.')).filter(Boolean) : [];
      const text = st ? st.reagents.map((r) => r.text).filter(Boolean).join(', ') + (st.conditions ? '; ' + st.conditions : '') : '';
      if (!text || BANNED.test(text)) continue;
      let hit = null;
      for (const form of chain[i].forms) {
        // the species alone, then with each reagent of the step
        for (const extra of [[]].concat(reagents.map((r) => [r]))) {
          const start = organic(form).concat(extra.length ? extra[0].split('.') : []);
          if (!start.every((s) => usable(s, 1, 30))) continue;
          if (start.reduce((n, s) => n + usable(s, 1, 30).atoms.length, 0) > 30) continue;
          const sol = quiet(() => Solver.solve(R, start, next.forms));
          if (sol && sol.result) { hit = { start, sol }; break; }
        }
        if (hit) break;
      }
      if (!hit) continue;
      // the structure the page shows for this task (hydrogens of atoms other than carbon as atoms) must have no overlap
      const shown = quiet(() => Tasks.showHydrogens(Tasks.startScene(R, { start: hit.start, drawH: hit.sol.drawH }), hit.sol.drawH));
      const ov = shown ? Scene.overlaps(shown) : null;
      if (!ov || ov.crossings.length || ov.near.length) continue;
      const startCan = hit.start.map(can).sort().join('.');
      out.push({
        key: startCan + '>' + hit.sol.result,
        source: { site: e.site, problem: p.id, date: e.date },
        conditions: text + (hit.sol.drawH.length && !Tasks.hydrogensShown(Scene.fromSpecies(R, hit.start), hit.sol.drawH) ? '. Draw the hydrogen you need first (button H).' : ''),
        start: hit.start,
        drawH: hit.sol.drawH,
        reference: Solver.toSpec(hit.sol.scene, hit.sol.arrows),
        expected: Array.from(new Set(next.forms.concat([hit.sol.result]))),
      });
    }
    return out;
  }

  // ---- problems to work through with arrows (puzzle tasks, T5) ----
  // The canvas holds the substrate and every reagent of the problem that has a structure and a carbon; the species to find are the
  // intermediates of the problem in their order (named "intermediate k", as the daily sites show a found one) and the
  // product. A problem is kept when all of that is in the scene format (elements, no radical, at most 30 atoms on the
  // canvas, no overlap in the structures shown), its texts are allowed, and the solver finds at least the first entry
  // toward its first species. reference: the entries the solver finds from the start, each from the result of the one
  // before, as far as it gets (never shown; for the tests and the agent testers). It is not the mechanism of the
  // problem and stops where a step needs more than one entry or a rule of the solver refuses it.
  function puzzleCandidate(e) {
    const p = e.problem;
    const texts = p.steps.map((st) => st.reagents.map((r) => r.text).filter(Boolean).join(', ') + (st.conditions ? '; ' + st.conditions : ''));
    if (texts.some((t) => !t || BANNED.test(t))) return null;
    const conditions = texts.length === 1 ? texts[0] : texts.map((t, i) => (i + 1) + ') ' + t).join(' ');
    const start = organic(p.substrate.smiles);
    // Decision 124 (user, 2026-12-06): only the reagents that hold a carbon are drawn. A reagent without carbon
    // (hydroxide, water, ozone, hydrogen peroxide, a Lewis acid) stays in the text of the conditions, whether the
    // problem gives it a structure or not. opt.carbonOnly false puts every reagent with a structure on the canvas (as
    // the sets of 2026-12-06 were meant to be built; used to count what the rule changes).
    const hasCarbon = (f) => { const sc = quiet(() => Scene.fromSpecies(R, [f])); return !!sc && sc.atoms.some((a) => a.el === 'C'); };
    const drawn = (f) => opt.carbonOnly === false || hasCarbon(f);
    for (const st of p.steps) for (const r of st.reagents) if (r && r.smiles) for (const f of organic(r.smiles)) if (drawn(f)) start.push(f);
    if (!start.length || !start.every((x) => usable(x, 1, 30))) return null;
    if (start.reduce((n, x) => n + usable(x, 1, 30).atoms.length, 0) > 30) return null;
    const ok = (form) => organic(form).length > 0 && organic(form).every((x) => usable(x, 1, 40)) && !!can(form);
    const species = [];
    let k = 0;
    for (const st of p.steps) for (const im of st.intermediates || []) {
      k += 1;
      const forms = (im.forms || []).filter(ok);
      if (forms.length) species.push({ name: 'intermediate ' + k, forms });
    }
    if (!ok(p.product.smiles)) return null;
    species.push({ name: 'product', forms: [p.product.smiles] });
    // where each structure comes from, when the paper of the problem was read (decision 128): the same structure
    // as written, else the same species for the sites' comparison (src/chemkey.js)
    const known = (opt.origins && opt.origins[e.site + '/' + p.id]) || [];
    if (known.length) {
      const safe = (fn) => { try { return quiet(fn); } catch (x) { return null; } };
      const rows = known.map((k) => ({ origin: k.origin, can: safe(() => Scene.canonicalSmiles(R, k.smiles)), info: safe(() => ChemKey.speciesInfo(R, k.smiles)) }));
      for (const sp of species) {
        const cans = sp.forms.map((f) => safe(() => Scene.canonicalSmiles(R, f)));
        let hit = rows.find((k) => k.can && cans.includes(k.can));
        if (!hit) {
          const infos = sp.forms.map((f) => safe(() => ChemKey.speciesInfo(R, f))).filter(Boolean);
          hit = rows.find((k) => k.info && infos.some((d) => safe(() => ChemKey.matches(d, k.info))));
        }
        if (hit) sp.origin = hit.origin;
      }
    }
    let base = quiet(() => Tasks.startScene(R, { start }));
    if (!base) return null;
    const ov = Scene.overlaps(Tasks.showHydrogens(base, []));
    if (ov.crossings.length || ov.near.length) return null;
    const reference = [];
    for (let i = 0; i < species.length; i++) {
      const sol = quiet(() => Solver.solveFrom(R, base, species[i].forms, { maxTried: opt.maxTried || 20000 }));
      if (!sol || !sol.result) break;
      const entry = { arrows: Solver.toSpec(sol.scene, sol.arrows), gives: species[i].name };
      if (sol.drawH.length) entry.drawH = sol.drawH;
      reference.push(entry);
      base = quiet(() => Scene.relayout(R, sol.after));
      if (!base) break;
    }
    // kept only as far as the entries pass on the scenes the page shows and give the species they name (the check of
    // the tests): a set is never written with a reference that would fail them
    const substrate = organic(p.substrate.smiles).join('.');
    const passed = quiet(() => Tasks.runChain(R, { start, substrate, species, reference })).length;
    if (!passed) return null;
    return { key: e.site + '/' + p.id, source: { site: e.site, problem: p.id, date: e.date }, conditions, start, substrate, species, reference: reference.slice(0, passed) };
  }

  // ---- letter tasks (T6) ----
  // n structures, each of another element, in the order of LETTER_ORDER continued from the sets before; for an
  // element the first structure of its line not used yet, and from the start of the line again once all were used.
  function letterTasks(n, usedLetters) {
    const valid = (smi) => {
      const sc = usable(smi, 3, 8);
      if (!sc) return false;
      if (new Set(sc.atoms.map((a) => a.el).filter((el) => el !== 'C')).size !== 1) return false;
      if (sc.bonds.filter((b) => sc.atoms.find((a) => a.id === b.a).el === 'C' && sc.atoms.find((a) => a.id === b.b).el === 'C').length < 2) return false;
      const ov = Scene.overlaps(sc);
      return !ov.crossings.length && !ov.near.length;
    };
    const lib = {};
    for (const el of LETTER_ORDER) lib[el] = LETTERS[el].filter(valid).map(can);
    const all = new Map(); // structure -> element
    for (const el of LETTER_ORDER) for (const c of lib[el]) all.set(c, el);
    const mine = usedLetters.filter((c) => all.has(c));
    const out = [];
    for (let k = 0; out.length < n && k < n + LETTER_ORDER.length; k++) {
      const el = LETTER_ORDER[(mine.length + k) % LETTER_ORDER.length];
      const line = lib[el];
      if (!line.length) continue;
      const seen = mine.concat(out.map((x) => x.target)).filter((c) => all.get(c) === el);
      // the round in progress: the uses since the line was last used up
      const round = seen.slice(seen.length - (seen.length % line.length));
      const next = line.find((c) => !round.includes(c));
      out.push({ target: next, element: el });
    }
    return out;
  }

  const used = opt.used;
  const nArrows = opt.arrows === undefined ? 0 : opt.arrows, nCopies = opt.copies === undefined ? 0 : opt.copies;
  const nPuzzles = opt.puzzles === undefined ? DAILY.puzzles : opt.puzzles, nLetters = opt.letters === undefined ? DAILY.letters : opt.letters;
  const puzzles = [];
  const arrows = [], copies = [];
  const perProblem = new Map();
  const count = (id, k) => (perProblem.get(id + k) || 0);
  for (const e of eligible(opt.onepot, opt.namerxn, opt.date)) {
    if (arrows.length >= nArrows && copies.length >= nCopies && puzzles.length >= nPuzzles) break;
    const id = e.site + '/' + e.problem.id;
    if (opt.stats) {
      opt.stats.push({ site: e.site, date: e.date, id: e.problem.id, arrows: arrowCandidates(e).length, copies: copyCandidates(e).length, puzzle: (() => { const c = puzzleCandidate(e); return c ? c.reference.length : 0; })() });
      continue;
    }
    if (puzzles.length < nPuzzles && !(used.puzzles || []).includes(id)) {
      const c = puzzleCandidate(e);
      if (c) puzzles.push(c);
    }
    if (arrows.length < nArrows) {
      for (const c of arrowCandidates(e)) {
        if (arrows.length >= nArrows || count(id, 'a') >= PER_PROBLEM.arrows) break;
        if (used.arrows.includes(c.key) || arrows.some((x) => x.key === c.key)) continue;
        arrows.push(c);
        perProblem.set(id + 'a', count(id, 'a') + 1);
      }
    }
    if (copies.length < nCopies) {
      for (const c of copyCandidates(e)) {
        if (copies.length >= nCopies || count(id, 'c') >= PER_PROBLEM.copies) break;
        if (used.copies.includes(c.target) || copies.some((x) => x.target === c.target)) continue;
        copies.push(c);
        perProblem.set(id + 'c', count(id, 'c') + 1);
      }
    }
  }
  const letters = opt.stats ? [] : letterTasks(nLetters, used.letters || []);
  const found = { arrows: arrows.length, copies: copies.length, puzzles: puzzles.length, letters: letters.length };
  // arrow tasks and copies are all or nothing, as before; problems are taken as far as there are (0 to nPuzzles) and
  // letter tasks never run out, so a set of today's kind is never empty
  if (arrows.length < nArrows || copies.length < nCopies) return { tasks: [], found, keys: { arrows: [], copies: [], puzzles: [], letters: [] } };
  // order: arrow tasks and structures to copy alternate (PER = structures after each arrow task)
  const PER = Math.ceil(nCopies / nArrows);
  const tasks = [];
  const tag = opt.date.replace(/-/g, '');
  for (let k = 0; k < nArrows; k++) {
    const a = arrows[k];
    tasks.push({ id: 'd' + tag + '-a' + (k + 1), type: 'T1', source: a.source, conditions: a.conditions, start: a.start, drawH: a.drawH.length ? a.drawH : undefined, reference: a.reference, expected: a.expected });
    for (const c of copies.slice(PER * k, Math.min(PER * k + PER, nCopies))) tasks.push({ id: 'd' + tag + '-c' + (copies.indexOf(c) + 1), type: 'T2', source: c.source, target: c.target });
  }
  // each reference must pass the interpreter from a fresh start scene, as test/test_tasks.js checks
  for (const t of tasks.filter((x) => x.type === 'T1')) {
    const s = Tasks.runStep(R, Tasks.startScene(R, t), { drawH: t.drawH, arrows: t.reference });
    const got = Solver.species(R, s.raw);
    if (!t.expected.some((e2) => e2.split('.').every((f) => got.includes(can(f))))) throw new Error('reference of ' + t.id + ' does not give an expected structure');
  }
  // problems, with the letter tasks shared out after each of them (after the first one when there is only one)
  const perP = puzzles.length ? Math.ceil(letters.length / puzzles.length) : letters.length;
  puzzles.forEach((c, k) => {
    tasks.push({ id: 'd' + tag + '-p' + (k + 1), type: 'T5', source: c.source, conditions: c.conditions, start: c.start, substrate: c.substrate, species: c.species, reference: c.reference });
    letters.slice(perP * k, perP * k + perP).forEach((l) => tasks.push({ id: 'd' + tag + '-l' + (letters.indexOf(l) + 1), type: 'T6', target: l.target, element: l.element }));
  });
  if (!puzzles.length) letters.forEach((l, i) => tasks.push({ id: 'd' + tag + '-l' + (i + 1), type: 'T6', target: l.target, element: l.element }));
  // the reference entries of a problem must pass the interpreter one after the other and give the species they name
  for (const t of tasks.filter((x) => x.type === 'T5')) {
    const run = Tasks.runChain(R, t);
    if (run.length !== t.reference.length) throw new Error('reference of ' + t.id + ' stops at entry ' + (run.length + 1));
  }
  return { tasks, found, keys: { arrows: arrows.map((a) => a.key), copies: copies.map((c) => c.target), puzzles: puzzles.map((c) => c.key), letters: letters.map((l) => l.target) } };
}

// Counts over all problems that may be used (no limit per problem, nothing excluded): what the sites supply.
function supply(R, opt) {
  const rows = [];
  const r = make(R, Object.assign({}, opt, { used: { arrows: [], copies: [] }, stats: rows }));
  return rows;
}

async function main() {
  const o = args();
  if (!o.index && (!o.onepot || !o.namerxn)) { console.log('usage: node tools/make_daily.js --onepot FILE --namerxn FILE [--candidates FILE] [--date YYYY-MM-DD] [--out data/daily] [--dry] | --index [--out data/daily]'); process.exit(2); }
  const R = await initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
  const out = o.out || path.join(__dirname, '..', 'data', 'daily');
  // index.json: the days that have a set, oldest first, with task counts (day selection of the page)
  const writeIndex = () => {
    const days = fs.readdirSync(out).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map((f) => {
      const d = JSON.parse(fs.readFileSync(path.join(out, f), 'utf8'));
      const n = (type) => d.tasks.filter((t) => t.type === type).length;
      const day = { date: d.date, arrows: n('T1'), copies: n('T2') };
      // sets from 2026-12-06 on (decisions 120, 121): problems to work through (T5) and letter tasks (T6)
      if (n('T5') || n('T6')) { day.puzzles = n('T5'); day.letters = n('T6'); }
      return day;
    }).filter((d) => d.arrows + d.copies + (d.puzzles || 0) + (d.letters || 0) > 0);
    fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ days }, null, 1) + '\n');
    return days.length;
  };
  if (o.index) { console.log('index: ' + writeIndex() + ' days'); return; }
  const date = o.date || new Date().toISOString().slice(0, 10);
  // one set per date: a second run on the same day changes nothing
  const usedFile = path.join(out, 'used.json');
  if (!o.dry && fs.existsSync(path.join(out, date + '.json'))) {
    if (!o.rebuild) { writeIndex(); console.log(date + ': already built, nothing changed'); return; }
    const dated = fs.readdirSync(out).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    if (dated[dated.length - 1] !== date + '.json') { console.log(date + ': not the newest set, not rebuilt'); return; }
    // the tasks of that set are the last ones added to used.json
    const old = JSON.parse(fs.readFileSync(path.join(out, date + '.json'), 'utf8'));
    const u = JSON.parse(fs.readFileSync(usedFile, 'utf8'));
    const nA = old.tasks.filter((t) => t.type === 'T1').length, nC = old.tasks.filter((t) => t.type === 'T2').length;
    const nP = old.tasks.filter((t) => t.type === 'T5').length, nL = old.tasks.filter((t) => t.type === 'T6').length;
    if (nA) u.arrows.splice(-nA);
    if (nC) u.copies.splice(-nC);
    if (nP && u.puzzles) u.puzzles.splice(-nP);
    if (nL && u.letters) u.letters.splice(-nL);
    fs.writeFileSync(usedFile, JSON.stringify(u, null, 1) + '\n');
    fs.unlinkSync(path.join(out, date + '.json'));
    console.log(date + ': set removed (' + (nA + nP) + ' arrow tasks or problems, ' + (nC + nL) + ' structures), built again');
  }
  const used = Object.assign({ arrows: [], copies: [], puzzles: [], letters: [] }, fs.existsSync(usedFile) ? JSON.parse(fs.readFileSync(usedFile, 'utf8')) : {});
  // the tasks of the fixed set are not used again
  const fixed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'tasks.json'), 'utf8'));
  const base = { arrows: used.arrows.slice(), copies: used.copies.slice(), puzzles: used.puzzles.slice(), letters: used.letters.slice() };
  for (const t of fixed.tasks) if (t.target) base.copies.push(Scene.canonicalSmiles(R, t.target));
  // sources of the structures (decision 128): a file that is missing or unreadable gives no origin and stops nothing
  let origins = {};
  if (o.candidates) { try { origins = originsOf(JSON.parse(fs.readFileSync(o.candidates, 'utf8'))); } catch (x) { console.log('candidates not read (' + x.message + '): no origin written'); } }
  const r = make(R, { onepot: setsOf(o.onepot), namerxn: setsOf(o.namerxn), date, used: base, origins });
  const doc = {
    date,
    note: r.tasks.length ? 'Daily set built by tools/make_daily.js: ' + (r.found.puzzles ? 'problems to work through with arrows (T5) and ' : '') + 'letter tasks (T6: a small structure to copy with its letter written by hand; from 2026-12-06, decision 131, letter tasks only).' : 'No new task.',
    found: r.found,
    versions: { solver: Solver.VERSION, recognize: Recognize.VERSION },
    tasks: r.tasks,
  };
  console.log(date + ': ' + (r.tasks.length ? r.tasks.length + ' tasks' : 'no new task') + ' (' + r.found.puzzles + ' problems, ' + r.found.letters + ' letter tasks)');
  if (o.dry) {
    for (const t of r.tasks) console.log('  ' + t.id + ' ' + (t.type === 'T6' ? t.element + ' ' + t.target : t.source.site + '/' + t.source.problem + ' ' + t.start.join(' + ') + ', ' + t.species.length + ' species to find, reference of ' + t.reference.length + (t.reference.length === 1 ? ' entry' : ' entries')));
    return;
  }
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'latest.json'), JSON.stringify(doc, null, 1) + '\n');
  if (r.tasks.length) {
    fs.writeFileSync(path.join(out, date + '.json'), JSON.stringify(doc, null, 1) + '\n');
    fs.writeFileSync(usedFile, JSON.stringify({ arrows: used.arrows.concat(r.keys.arrows), copies: used.copies.concat(r.keys.copies), puzzles: used.puzzles.concat(r.keys.puzzles), letters: used.letters.concat(r.keys.letters) }, null, 1) + '\n');
  }
  writeIndex();
}

module.exports = { make, supply, eligible, setsOf, originsOf, ORIGINS, N_ARROWS, N_COPIES, N_PUZZLES, N_LETTERS, DAILY, LETTERS, LETTER_ORDER };
if (require.main === module) main();
