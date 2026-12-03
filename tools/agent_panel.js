// Boundary panel, phase 1 (request R6, decision 71; docs/handoff/boundary-panel_2026-11-26.md). Writes a run of the
// review page whose attempts are panel drawings (tools/agent_ink.js panelCopy, panelArrows): for each of the 9
// measures (3 of the copies, 6 of the arrows), 5 values (the centres of the 5 bands of its range) x 3 drawings (the
// simple structure twice, the crowded one once), each with a question that names the element, marked in the drawing.
// The order of the 15 drawings of a measure is mixed by a fixed hash, the same for every reviewer. The run also holds
// the offline reading of the same values on more drawings (copies: src/recognize.js, read exactly; arrows:
// src/readings.js, the intended structure among the readings): the threshold of the page for tools/agent_boundaries.js.
// Second pass of phase 1 (0.3.0, user 2026-11-27): --pass 2 writes <date>_panel1b, the same 9 measures with values
// shifted by half a band (lo + k band, k = 0 to 4; with the first pass, 10 values per measure) on two other structures
// per measure (STRUCTURES2; the end of a new bond keeps the step ALDOL, the only one with such an arrow), so that the
// thresholds are located twice as finely and checked on other structures. tools/agent_boundaries.js adds the passes
// of a measure together. Writing it closes the first pass in the index (its answers are kept).
// Drawing check (0.4.0, user 2026-11-28; copies only): --check writes <out>/check.json for a separate page, one
// reviewer, two parts. (1) More drawings where the answers of phase 1 change and the signal is weak (fewer than 10
// judgements per value or no 80 % / 20 % step): the same values as phase 1, 6 drawings each on the four structures of
// both passes, set "panel", added to phase 1 by tools/agent_boundaries.js (run panel { phase: 1, pass: 3 }). (2) Proposed
// reading rules drawn from phase 1 (CHECK.rules), on structures not used before: each drawing shows the reading the rule
// gives and asks whether the reviewer agrees (set "rules"; answers in expected, asked "rule").
// Drawing check 2 (0.5.0, user 2026-11-29; copies only, one reviewer): --check2 writes <out>/check.json for the same
// page, checking the two limits of recognizer 0.6.0 that rest on few judgements: (1) the smallest gap between the two
// lines of a double bond (ink 0.10.0 draws it exactly; 0.03 to 0.08 L; recognizer limit 0.045 L), (2) the length of a
// second line on the inner side (the side of the neighbours, ring or cis) and on the outer side of the same bonds,
// mixed in one group (0.25 to 0.55 of the bond; recognizer limits 0.25 inner, 0.46 outer). 10 structures not used in
// earlier panels, 10 drawings per value (and side), no reading shown. The run is `separate` (not added to phase 1);
// node tools/agent_boundaries.js --check gives the threshold per task and side.
// Drawing check 3 (0.6.0, user 2026-11-29; one reviewer): --check3 refines the three limits of check 2 by the phase 2
// rule (decision 74: 4 values half a band apart around the 50 % point, at least 10 judgements per value; here 14 or
// 15 drawings per value so that unsure answers leave 10): smallest gap around 0.055 L, second line on the inner side
// of ring bonds around 0.40, and, after the reviewer's note that people draw ring lines inside only, the length of
// the second line of double bonds outside rings (C=C, no letter) around 0.50 instead of ring bonds drawn outside.
// Drawing check 4 (0.7.0, user 2026-11-30; one reviewer): --check4 gap|ring|outside writes one page per measure, the
// next round of each after check 3, 15 drawings per value (12 per kind of bond on the outside page): gap 0.05 to 0.07
// (the gradual change of checks 2 and 3, now on ring bonds, C=C outside rings and C=O together, so that the limit holds
// for every double bond), second line inside a ring 0.35 to 0.425 in steps of 0.025 around 0.384, and second line
// outside rings 0.25 to 0.45 below the lowest value judged so far, C=C and C=O as two sets (variants). Structures
// already used in a check are drawn again with new seeds where no unused one is left.
// Phase 2 (0.2.0; decision 71, phase 2): --phase 2 reads the panel runs and the reviewers' answers (export as in
// docs/INTERFACES.md I4c) and writes the next round: for each threshold to refine, 4 values half a band (of phase 1)
// apart around it (the two around the threshold and their neighbours, kept inside the range), 6 drawings per value
// (the simple structure 4 times, the crowded one twice), in a fixed mixed order. Round 1 refines the measures phase 1
// marks relevant, around the reviewers' threshold (else the page's, else each reviewer's; one target per threshold);
// rounds 2 and 3 refine, around its 50 % point, a target the rule of tools/agent_boundaries.js did not determine. A
// target is done when determined, when the reviewers disagree, or after round 3 (no sharp threshold). The tool
// refuses while the round before has fewer judgements than the rule needs (phase 1: 6 per value, both reviewers;
// phase 2: 10 per value), unless --force. Writing a round closes every other open panel in the index.
// Run: node tools/agent_panel.js --out <dir> [--date YYYY-MM-DD] [--index <runs/index.json of the live page>] [--seeds 10]
//      node tools/agent_panel.js --pass 2 --out <dir> [--date] [--index <file>]   (second pass of phase 1)
//      node tools/agent_panel.js --check --out <dir> [--date]   (drawing check page: check.json)
//      node tools/agent_panel.js --check2 --out <dir> [--date]  (drawing check 2: check.json)
//      node tools/agent_panel.js --check3 --out <dir> [--date]  (drawing check 3: check.json)
//      node tools/agent_panel.js --check4 gap|ring|outside --out <dir> [--date]  (drawing check 4: check.json)
//      node tools/agent_panel.js --phase 2 --runs <dir> --answers <dir> --out <dir> [--index <file>] [--date] [--force]
//      node tools/agent_panel.js --close <runId> --index <runs/index.json> --out <dir>   (marks the panel closed)
// Writes <dir>/runs/<runId>.json and <dir>/runs/index.json (the given index plus the panel line), and prints the
// files to publish. runId = <date>_panel1, or <date>_panel2r<round>. Synthetic, never committed.
'use strict';
const fs = require('fs');
const path = require('path');
const Ink = require('./agent_ink.js');
const Scene = require('../src/scene.js');
const Tasks = require('../src/tasks.js');
const Arrows = require('../src/arrows.js');
const Readings = require('../src/readings.js');
const Recognize = require('../src/recognize.js');

const VERSION = '0.7.1';
const repo = path.join(__dirname, '..');
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; };
const BOX = { x: 0, y: 0, w: 16, h: 9 };
const r3 = (v) => Math.round(v * 1000) / 1000;

// Structures of each measure: [set, task id, arrow (1-based)] for arrows; [set, task id] for copies. Simple first
// (drawn twice per value), crowded second (once). 'sheet' is a step of the reviewer sheet
// (tools/agent_convention_sheet.js, hand-laid). pairEnd applies only to t1-cc-bond among the tasks of the standard set
// and the daily sets up to 2026-11-25, and on its layout (src/tasks.js startScene) no arrow of that step is read as
// intended (the methyl carbon of the second molecule lies between the two atoms that form the bond): pairEnd uses the
// step ALDOL of the sheet, one structure, three drawings.
const STRUCTURES = {
  letterGap: [['standard', 't2-diketone'], ['standard', 't2-bromoketone']],
  secondLineLength: [['standard', 't2-iminium'], ['standard', 't2-ester']],
  secondLineSpacing: [['standard', 't2-iminium'], ['standard', 't2-ester']],
  lpDistance: [['standard', 't1-substitution', 1], ['standard', 't1-addition', 1]],
  lpAngle: [['standard', 't1-substitution', 1], ['standard', 't1-addition', 1]],
  bondStart: [['standard', 't1-substitution', 2], ['standard', 't1-addition', 2]],
  multipleStart: [['2026-11-22', 'd20261122-a2', 2], ['2026-11-24', 'd20261124-a3', 2]],
  atomEnd: [['standard', 't1-substitution', 1], ['standard', 't1-addition', 1]],
  pairEnd: [['sheet', 'ALDOL', 2], ['sheet', 'ALDOL', 2]],
};
// second pass of phase 1: two other structures per measure (checked to be read as intended at a value inside the
// convention, offline)
const STRUCTURES2 = {
  letterGap: [['2026-11-16', 'd20261116-c4'], ['2026-11-13', 'd20261113-c8']],
  secondLineLength: [['2026-11-19', 'd20261119-c1'], ['2026-11-20', 'd20261120-c2']],
  secondLineSpacing: [['2026-11-19', 'd20261119-c1'], ['2026-11-20', 'd20261120-c2']],
  lpDistance: [['standard', 't1-water-loss', 1], ['standard', 't1-collapse', 1]],
  lpAngle: [['standard', 't1-water-loss', 1], ['standard', 't1-collapse', 1]],
  bondStart: [['standard', 't1-water-loss', 2], ['standard', 't1-collapse', 2]],
  multipleStart: [['2026-11-17', 'd20261117-a4', 2], ['2026-11-20', 'd20261120-a2', 2]],
  atomEnd: [['2026-11-20', 'd20261120-a5', 1], ['2026-11-16', 'd20261116-a3', 1]],
  pairEnd: [['sheet', 'ALDOL', 2], ['sheet', 'ALDOL', 2]],
};
const COPY = ['letterGap', 'secondLineLength', 'secondLineSpacing'];
// heading of a measure on the review page (each drawing asks its own question, which names the element)
const HEADING = {
  letterGap: 'Is the letter attached to the marked bond?', secondLineLength: 'Is the marked bond drawn as a double bond?',
  secondLineSpacing: 'Is the marked bond drawn as a double bond?', lpDistance: 'Does the marked arrow start from a lone pair of the marked atom?',
  lpAngle: 'Does the marked arrow start from a lone pair of the marked atom?', bondStart: 'Does the marked arrow start from the marked bond?',
  multipleStart: 'Does the marked arrow start from the marked double bond?', atomEnd: 'Does the marked arrow end on the marked atom?',
  pairEnd: 'Does the marked arrow form a new bond between the two marked atoms?',
};
// the panel measures across the whole range of a measure (the daily boundary attempts keep to the uncertain zones,
// Ink.BOUNDARY from ink 0.9.0)
const PANEL_RANGES = { letterGap: [0, 0.5], secondLineLength: [0.3, 1.0], secondLineSpacing: [0.05, 0.4] };
const rangeOf = (m) => (COPY.includes(m) ? PANEL_RANGES[m] : Ink.ARROW_BOUNDARY[m].range);
// band centres (first pass) or band starts (second pass, half a band lower)
const valuesOf = (m, pass) => { const [lo, hi] = rangeOf(m); return [0, 1, 2, 3, 4].map((i) => r3(lo + ((hi - lo) * (i + (pass === 2 ? 0 : 0.5))) / 5)); };
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return h >>> 0; };

function taskOf(set, id) {
  if (set === 'sheet') {
    const st = require('./agent_convention_sheet.js')[id];
    return { id, type: 'T1', reference: st.reference, scene: st.scene };
  }
  const list = set === 'standard' ? require(path.join(repo, 'data', 'tasks.json')).tasks : JSON.parse(fs.readFileSync(path.join(repo, 'data', 'daily', set + '.json'), 'utf8')).tasks;
  const t = list.find((x) => x.id === id);
  if (!t) throw new Error('task ' + set + '/' + id + ' not found');
  return t;
}
const name = (el) => ({ C: 'carbon', N: 'N', O: 'O', S: 'S', Br: 'Br', Cl: 'Cl', I: 'I' }[el] || el);

// One structure of a measure, ready to draw: scene, what to ask, how to read it offline.
function prepare(R, m, [set, id, arrow]) {
  const t = taskOf(set, id);
  if (!COPY.includes(m)) {
    const scene = t.scene ? JSON.parse(JSON.stringify(t.scene)) : Tasks.showHydrogens(Tasks.startScene(R, t), t.drawH);
    const ms = Ink.measuresOf(scene, t.reference);
    if (!ms[arrow - 1] || !ms[arrow - 1].includes(m)) throw new Error(m + ' does not apply to ' + id + ' arrow ' + arrow);
    const ref = t.reference[arrow - 1];
    const el = (aid) => scene.atoms.find((a) => a.id === aid).el;
    const q = {
      lpDistance: 'Does the marked arrow start from a lone pair of the marked ' + name(ref.from.lp && el(ref.from.lp)) + '?',
      lpAngle: 'Does the marked arrow start from a lone pair of the marked ' + name(ref.from.lp && el(ref.from.lp)) + '?',
      bondStart: 'Does the marked arrow start from the marked bond?',
      multipleStart: 'Does the marked arrow start from the marked double bond?',
      atomEnd: 'Does the marked arrow end on the marked ' + name(ref.to.atom && el(ref.to.atom)) + '?',
      pairEnd: 'Does the marked arrow form a new bond between the two marked atoms?',
    }[m];
    const applied = Arrows.apply(scene, Tasks.resolve(scene, t.reference));
    const intended = applied.ok ? Scene.canonical(R, applied.scene) : null;
    return { set, id, type: 'T1', scene, reference: t.reference, arrow, question: q, intended, conditions: t.conditions || null };
  }
  const scene0 = Scene.fromSpecies(R, t.target.split('.'));
  const scene = { atoms: scene0.atoms.map((a) => ({ id: a.id, el: a.el, q: a.q || 0, h: a.h || 0, x: a.x, y: a.y })), bonds: scene0.bonds.map((b) => ({ a: b.a, b: b.b, order: b.order })) };
  const deg = (aid) => scene.bonds.filter((b) => b.a === aid || b.b === aid).length;
  const panel = {};
  let q;
  if (m === 'letterGap') {
    const a = scene.atoms.find((x) => x.el !== 'C' && deg(x.id) === 1 && Ink.panelSample(x.el));
    if (!a) throw new Error('no letter with a sample in ' + id);
    panel.atom = a.id;
    q = 'Is the letter ' + a.el + ' attached to the marked bond?';
  } else {
    const dbl = scene.bonds.filter((b) => b.order === 2);
    const cc = dbl.find((b) => scene.atoms.find((x) => x.id === b.a).el === 'C' && scene.atoms.find((x) => x.id === b.b).el === 'C');
    const b = cc || dbl[0];
    if (!b) throw new Error('no double bond in ' + id);
    panel.bond = [b.a, b.b];
    q = 'Is the marked bond drawn as a double bond?';
  }
  return { set, id, type: 'T2', scene, panel, question: q, target: t.target, intended: Scene.canonicalSmiles(R, t.target) };
}

function draw(R, m, p, value, seed) {
  if (p.type === 'T1') {
    const out = Ink.panelArrows(p.scene, p.reference, { name: m, value, arrow: p.arrow }, seed);
    return { strokes: out.strokes, typed: [], boundary: out.boundary, mark: out.mark };
  }
  const out = Ink.panelCopy(p.scene, BOX, Object.assign({ name: m, value }, p.panel), seed);
  return { strokes: out.strokes, typed: out.typed, hand: out.hand, boundary: out.boundary, mark: out.mark, L: out.L };
}
// read offline as the page would: copies read exactly; arrows give the intended structure among their readings
function readOffline(R, p, dr) {
  const err = process.stderr.write;
  process.stderr.write = () => true;
  try {
    if (p.type === 'T2') {
      const r = Recognize.recognize(dr.strokes, { nominal: 1.5, labels: dr.typed || [] });
      return Scene.canonical(R, r.scene) === p.intended;
    }
    // the points of each stroke too (readings 0.2.0: the atom on the path of an arrow, request R8)
    const rd = Readings.read(p.scene, dr.strokes.map((st) => ({ start: st[0], end: st[st.length - 1], points: st }))).readings;
    return rd.some((x) => Scene.canonical(R, x.scene) === p.intended);
  } catch (e) {
    return false;
  } finally {
    process.stderr.write = err;
  }
}

// drawings of one task: per value, [structure index, seed] pairs; seeds are kept apart when both structures are the
// same, so that no drawing is repeated (the published phase 1 of 2026-11-26 repeats one pairEnd drawing per value)
function taskRun(R, m, ps, taskId, values, pairs, seeds, extra) {
  const same = ps.length > 1 && ps[0].set === ps[1].set && ps[0].id === ps[1].id;
  const used = pairs.map(([k, seed]) => [k, same && k === 1 ? seed + 100 : seed]);
  const list = [];
  values.forEach((v, vi) => {
    for (const [k, seed] of used) {
      const p = ps[k], dr = draw(R, m, p, v, seed);
      list.push({ p, v, vi, seed, dr, key: taskId + '|' + v + '|' + k + '|' + p.id + '|' + seed });
    }
  });
  list.sort((x, y) => hash(x.key) - hash(y.key) || x.key.localeCompare(y.key));
  const attempts = list.map((x, i) => {
    const a = {
      set: 'panel', task: taskId, type: x.p.type, attempt: i + 1, listed: true, panel: true, structure: x.p.set + '/' + x.p.id,
      question: x.p.question, seed: x.seed, boundary: Object.assign({}, x.dr.boundary, { band: x.vi + 1 }), mark: x.dr.mark,
      ink: x.dr.strokes.map((st) => st.map((q) => [r3(q.x), r3(q.y)])), typed: (x.dr.typed || []).map((t) => ({ el: t.el, q: t.q || 0, x: r3(t.x), y: r3(t.y) })),
      read: readOffline(R, x.p, x.dr), outcome: 'panel',
    };
    if (x.p.type === 'T1') a.scene = x.p.scene;
    if (x.p.variant) a.variant = x.p.variant;
    return a;
  });
  // offline reading of the same values on more drawings (both structures, seeds 101 to 100 + seeds)
  const offline = { values, read: [], n: [] };
  for (const v of values) {
    let ok = 0, n = 0;
    for (const p of ps) for (let s = 1; s <= seeds; s++) { ok += readOffline(R, p, draw(R, m, p, v, 1000 + s)) ? 1 : 0; n += 1; }
    offline.read.push(ok); offline.n.push(n);
  }
  const task = Object.assign({ set: 'panel', id: taskId, measure: m, type: ps[0].type, text: COPY.includes(m) ? m : Ink.ARROW_BOUNDARY[m].text, question: HEADING[m], values, range: rangeOf(m),
    structures: ps.map((p) => p.set + '/' + p.id + (p.arrow ? ' arrow ' + p.arrow : '')) }, extra || {});
  return { attempts, offline, task };
}
const runDoc = (runId, date, panel, parts) => ({ runId, date, tester: 'panel', label: 'panel', panel, ink: Ink.VERSION, script: VERSION, tasks: parts.map((x) => x.task),
  attempts: [].concat(...parts.map((x) => x.attempts)), offline: Object.fromEntries(parts.map((x) => [x.task.id, x.offline])), scenes: {}, svg: {},
  versions: { ink: Ink.VERSION, panel: VERSION, recognize: Recognize.VERSION, readings: Readings.VERSION, arrows: Arrows.VERSION } });

function build(R, date, seeds, pass) {
  const S = pass === 2 ? STRUCTURES2 : STRUCTURES;
  const parts = Object.keys(S).map((m) => taskRun(R, m, S[m].map((s) => prepare(R, m, s)), m, valuesOf(m, pass), pass === 2 ? [[0, 11], [0, 12], [1, 11]] : [[0, 1], [0, 2], [1, 1]], seeds));
  return runDoc(date + (pass === 2 ? '_panel1b' : '_panel1'), date, pass === 2 ? { phase: 1, pass: 2, open: true } : { phase: 1, open: true }, parts);
}

// values of a phase 2 target: 4 values half a band apart around its centre, inside the range
function targetValues(t) {
  const [lo, hi] = t.range, step = t.band / 2;
  const start = Math.max(lo, Math.min(t.center - 1.5 * step, hi - 3 * step));
  return [0, 1, 2, 3].map((k) => r3(start + k * step));
}
// what the next round of phase 2 refines, from the rows of tools/agent_boundaries.js panelTable
function plan2(rows, force) {
  const targets = [], done = [], problems = [];
  const p2 = rows.filter((r) => r.phase === 2);
  if (!p2.length) {
    const p1 = rows.filter((r) => r.phase === 1);
    if (!p1.length) problems.push('no phase 1 panel in the runs given');
    for (const r of p1) {
      const few = r.values.filter((v, i) => r.all[i].n < (force ? 1 : 6));
      if (few.length) { problems.push(r.measure + ': fewer than ' + (force ? 1 : 6) + ' judgements at ' + few.join(', ')); continue; }
      if (!r.relevant) { done.push([r.measure, 'closed in phase 1 (reviewers: ' + r.threshold.reviewers + '; page: ' + r.threshold.page + ')']); continue; }
      let cs = r.cuts.reviewers, source = 'reviewers';
      if (!cs.length) { cs = r.cuts.page; source = 'page'; }
      if (!cs.length) { cs = [].concat(...Object.values(r.cuts.perReviewer)); source = 'each reviewer'; }
      const uniq = [];
      for (const c of cs.slice().sort((a, b) => a.center - b.center)) if (!uniq.some((u) => Math.abs(u.center - c.center) < r.band / 2)) uniq.push(c);
      if (!uniq.length) { done.push([r.measure, 'relevant, but no threshold inside the range (reviewers: ' + r.threshold.reviewers + '; page: ' + r.threshold.page + ')']); continue; }
      uniq.forEach((c, k) => targets.push({ chain: r.measure + ':' + (k + 1), measure: r.measure, center: r3(c.center), band: r3(r.band), range: r.range, accepted: c.accepted, round: 1, source, reasons: r.reasons }));
    }
  } else {
    const last = Math.max(...p2.map((r) => r.round));
    for (const r of p2.filter((x) => x.round === last)) {
      const few = r.values.filter((v, i) => r.all[i].n < (force ? 1 : 10));
      if (few.length) { problems.push(r.chain + ': fewer than ' + (force ? 1 : 10) + ' judgements at ' + few.join(', ')); continue; }
      if (r.determined || r.disagree || last >= 3) { done.push([r.chain, r.outcome]); continue; }
      if (r.fifty === null) { problems.push(r.chain + ': no 50 % point'); continue; }
      targets.push(Object.assign({}, r.target, { center: r3(Math.max(r.target.range[0], Math.min(r.target.range[1], r.fifty))), round: last + 1, source: 'previous round' }));
    }
  }
  return { targets, done, problems };
}
function buildRound(R, date, targets, seeds) {
  const round = targets[0].round;
  const parts = targets.map((t) => {
    const k = Number(t.chain.split(':')[1]);
    const values = targetValues(t);
    const part = taskRun(R, t.measure, STRUCTURES[t.measure].map((s) => prepare(R, t.measure, s)), t.chain.replace(':', '-'), values,
      [[0, 1], [0, 2], [0, 3], [0, 4], [1, 1], [1, 2]], seeds, { target: Object.assign({}, t, { values }) });
    if (k > 1) part.task.question = HEADING[t.measure] + ' (threshold ' + k + ')';
    return part;
  });
  return runDoc(date + '_panel2r' + round, date, { phase: 2, round, open: true, targets: targets.map((t) => t.chain) }, parts);
}

function indexLine(run, file) {
  const p = run.panel;
  return { runId: run.runId, date: run.date, visibleFrom: run.date, tester: 'panel', label: 'panel', panel: p, file, ink: run.ink, script: run.script,
    traits: { text: p.phase === 2 ? 'boundary panel, phase 2, round ' + p.round + ': finer values around the thresholds' : 'boundary panel, phase 1' + (p.pass === 2 ? ', second pass (values shifted by half a band, other structures)' : '') + ': one measure varied per drawing' },
    attemptCount: run.attempts.length, listedCount: run.attempts.length,
    summary: { tasks: run.tasks.length, values: run.tasks.length ? run.tasks[0].values.length : 0, drawings: run.tasks.length ? run.attempts.length / run.tasks.length / run.tasks[0].values.length : 0 },
    added: new Date().toISOString(), source: 'tools/agent_panel.js ' + VERSION };
}
// a new panel closes the others that are open
function addToIndex(index, run, file) {
  for (const r of index) if (r && r.panel && r.panel.open !== false) r.panel = Object.assign({}, r.panel, { open: false, closed: new Date().toISOString(), closedBy: run.runId });
  index.push(indexLine(run, file));
}

// ---------- drawing check (copies only) ----------
const CHECK = {
  refine: { letterGap: [0.2, 0.25, 0.3, 0.35], secondLineLength: [0.37, 0.44, 0.51, 0.58], secondLineSpacing: [0.05, 0.085, 0.12] },
  rules: [
    { id: 'rule-letter', measure: 'letterGap', limit: 0.25, accept: 'max', values: [0.1, 0.2, 0.3, 0.4],
      structures: [['2026-11-22', 'd20261122-c1'], ['2026-11-14', 'd20261114-c4']],
      text: 'A handwritten letter belongs to a bond when the gap between the end of the bond and the letter is at most a quarter of a bond length.',
      reading: (ok, el) => (ok ? 'The ' + el + ' is attached to the marked bond.' : 'The ' + el + ' is not attached to the marked bond: the bond ends without an atom.') },
    { id: 'rule-length', measure: 'secondLineLength', limit: 0.5, accept: 'min', values: [0.35, 0.45, 0.55, 0.7],
      structures: [['2026-11-17', 'd20261117-c1'], ['2026-11-18', 'd20261118-c1']],
      text: 'A line drawn beside a bond makes it a double bond when it is at least half as long as the bond.',
      reading: (ok) => (ok ? 'The marked bond is a double bond.' : 'The marked bond is a single bond: the short line is not counted.') },
    { id: 'rule-spacing', measure: 'secondLineSpacing', limit: 0.07, accept: 'min', values: [0.04, 0.06, 0.1, 0.2],
      structures: [['2026-11-17', 'd20261117-c1'], ['2026-11-18', 'd20261118-c1']],
      text: 'Two lines make a double bond when they are at least 0.07 of a bond length apart.',
      reading: (ok) => (ok ? 'The marked bond is a double bond.' : 'The marked bond is a single bond: the two lines are too close to count as two.') },
  ],
};
function buildCheck(R, date, seeds) {
  const runId = date + '_drawcheck1';
  // (1) finer data: the four structures of both passes, 6 drawings per value
  const parts = Object.entries(CHECK.refine).map(([m, values]) => {
    const ps = STRUCTURES[m].concat(STRUCTURES2[m]).map((x) => prepare(R, m, x));
    return taskRun(R, m, ps, m, values, [[0, 21], [0, 22], [1, 21], [2, 21], [2, 22], [3, 21]], seeds);
  });
  const run = runDoc(runId, date, { phase: 1, pass: 3, check: true }, parts);
  // (2) proposed rules: 2 structures x 2 drawings per value, mixed order per rule
  run.ruleTasks = [];
  for (const rule of CHECK.rules) {
    const ps = rule.structures.map((x) => prepare(R, rule.measure, x));
    const list = [];
    for (const v of rule.values) for (const [k, seed] of [[0, 31], [0, 32], [1, 31], [1, 32]]) {
      const p = ps[k], dr = draw(R, rule.measure, p, v, seed);
      const ok = rule.accept === 'max' ? v <= rule.limit : v >= rule.limit;
      const el = p.panel.atom ? p.scene.atoms.find((a) => a.id === p.panel.atom).el : null;
      list.push({ p, v, seed, dr, ok, el, key: rule.id + '|' + v + '|' + k + '|' + seed });
    }
    list.sort((x, y) => hash(x.key) - hash(y.key) || x.key.localeCompare(y.key));
    list.forEach((x, i) => run.attempts.push({
      set: 'rules', task: rule.id, type: 'T2', attempt: i + 1, listed: true, panel: true, structure: x.p.set + '/' + x.p.id, seed: x.seed,
      boundary: Object.assign({}, x.dr.boundary), mark: x.dr.mark, rule: { id: rule.id, limit: rule.limit, verdict: x.ok },
      reading: rule.reading(x.ok, x.el), question: 'Do you agree with this reading?',
      ink: x.dr.strokes.map((st) => st.map((q) => [r3(q.x), r3(q.y)])), typed: (x.dr.typed || []).map((t) => ({ el: t.el, q: t.q || 0, x: r3(t.x), y: r3(t.y) })),
      read: readOffline(R, x.p, x.dr), outcome: 'rule',
    }));
    run.ruleTasks.push({ set: 'rules', id: rule.id, measure: rule.measure, text: rule.text, limit: rule.limit, accept: rule.accept, values: rule.values, structures: ps.map((p) => p.set + '/' + p.id) });
  }
  return run;
}

// ---------- drawing check 2 (copies only, one reviewer) ----------
const CHECK2 = {
  gap: { values: [0.03, 0.04, 0.05, 0.06, 0.07, 0.08], limit: 0.045,
    structures: [['2026-11-15', 'd20261115-c4'], ['2026-11-19', 'd20261119-c5'], ['2026-11-20', 'd20261120-c4'], ['2026-11-14', 'd20261114-c5'], ['2026-11-27', 'd20261127-c2']] },
  length: { values: [0.25, 0.35, 0.45, 0.55], limit: { inner: 0.25, outer: 0.46 },
    structures: [['2026-11-26', 'd20261126-c4'], ['2026-11-21', 'd20261121-c1'], ['2026-11-17', 'd20261117-c4'], ['2026-11-13', 'd20261113-c9'], ['2026-11-22', 'd20261122-c3']] },
};
// a double bond whose two ends have neighbours on one side only (a ring or a cis bond); a C=C first
function oneSidedBond(scene) {
  const at = new Map(scene.atoms.map((a) => [a.id, a]));
  const found = [];
  for (const b of scene.bonds.filter((x) => x.order === 2)) {
    const A = at.get(b.a), B = at.get(b.b), ux = B.x - A.x, uy = B.y - A.y;
    const sidesAt = (id) => scene.bonds.filter((o) => o !== b && (o.a === id || o.b === id)).map((o) => { const p = at.get(o.a === id ? o.b : o.a), c = at.get(id); return Math.sign(ux * (p.y - c.y) - uy * (p.x - c.x)); });
    const sa = sidesAt(b.a), sb = sidesAt(b.b);
    if ([1, -1].some((v) => sa.includes(v) && sb.includes(v) && !sa.includes(-v) && !sb.includes(-v))) found.push(b);
  }
  return found.find((b) => at.get(b.a).el === 'C' && at.get(b.b).el === 'C') || found[0] || null;
}
function prepareCheck2(R, m, s, side) {
  const p = prepare(R, m, s);
  const b = oneSidedBond(p.scene);
  if (!b) throw new Error('no double bond with neighbours on one side in ' + s[1]);
  p.panel = { bond: [b.a, b.b], side };
  p.variant = side;
  return p;
}
function buildCheck2(R, date, seeds) {
  const C = CHECK2;
  const gapPs = C.gap.structures.map((x) => prepareCheck2(R, 'secondLineSpacing', x, 'inner'));
  const gap = taskRun(R, 'secondLineSpacing', gapPs, 'secondLineGap', C.gap.values, [].concat(...gapPs.map((p, k) => [[k, 41], [k, 42]])), seeds,
    { measure: 'secondLineGap', heading: 'Is the marked bond drawn as a double bond? (lines at different distances)', range: [0.03, 0.08], limit: C.gap.limit, accepted: 'hi',
      text: 'smallest gap between the two lines (ends left out), bond lengths' });
  const lenPs = C.length.structures.map((x) => prepareCheck2(R, 'secondLineLength', x, 'inner')).concat(C.length.structures.map((x) => prepareCheck2(R, 'secondLineLength', x, 'outer')));
  const n = C.length.structures.length;
  const len = taskRun(R, 'secondLineLength', lenPs, 'secondLineSide', C.length.values, [].concat(...lenPs.map((p, k) => (k < n ? [[k, 41], [k, 42]] : [[k, 43], [k, 44]]))), seeds,
    { measure: 'secondLineSide', heading: 'Is the marked bond drawn as a double bond? (second lines of different lengths)', range: [0.25, 0.55], limit: C.length.limit, accepted: 'hi',
      variants: ['inner', 'outer'], text: 'length of the second line as a share of the bond, on the side of the neighbours (inner) or the other side (outer)' });
  const run = runDoc(date + '_drawcheck2', date, { check: 2, separate: true }, [gap, len]);
  run.page = {
    title: 'Second line check', intro: 'Structures drawn by hand, one double bond marked in each (a band along the bond). Each drawing varies how close or how long the second line is. Answer for each drawing on its own: the same structure comes back several times, in a mixed order. Your answers are saved under your account; other reviewers do not see them.',
    part1: { title: 'Is the marked bond a double bond?', text: 'Two sets. Answer the question under each drawing; no reading is shown.' },
  };
  return run;
}

// ---------- drawing check 3: finer values around the limits of check 2 (one reviewer) ----------
const CHECK3 = {
  gap: { values: [0.0475, 0.0525, 0.0575, 0.0625], limit: 0.045, seeds: [51, 52],
    structures: [['2026-11-15', 'd20261115-c5'], ['2026-11-16', 'd20261116-c1'], ['2026-11-16', 'd20261116-c2'], ['2026-11-17', 'd20261117-c5'], ['2026-11-20', 'd20261120-c3'], ['2026-11-21', 'd20261121-c2'], ['2026-11-28', 'd20261128-c1']] },
  inner: { values: [0.325, 0.375, 0.425, 0.475], limit: 0.25, seeds: [53, 54],
    structures: [['2026-11-16', 'd20261116-c3'], ['2026-11-20', 'd20261120-c5'], ['2026-11-22', 'd20261122-c2'], ['2026-11-27', 'd20261127-c1'], ['2026-11-28', 'd20261128-c1'], ['2026-11-16', 'd20261116-c1'], ['2026-11-15', 'd20261115-c5']] },
  chain: { values: [0.425, 0.475, 0.525, 0.575], limit: 0.46, seeds: [55, 56, 57],
    structures: [['2026-11-15', 'd20261115-c3'], ['2026-11-17', 'd20261117-c2'], ['2026-11-18', 'd20261118-c3'], ['2026-11-20', 'd20261120-c1'], ['2026-11-22', 'd20261122-c2']] },
};
// a C=C outside rings (no letter at either end)
function prepareChain(R, s) {
  const p = prepare(R, 'secondLineLength', s);
  const el = (id) => p.scene.atoms.find((a) => a.id === id).el;
  const b = p.scene.bonds.find((x) => x.order === 2 && el(x.a) === 'C' && el(x.b) === 'C' && !require('./double_bonds.js').ringOf(p.scene, x));
  if (!b) throw new Error('no C=C outside rings in ' + s[1]);
  p.panel = { bond: [b.a, b.b] };
  p.variant = 'chain';
  return p;
}
function buildCheck3(R, date, seeds) {
  const C = CHECK3;
  const pairsOf = (ps, sd) => [].concat(...ps.map((p, k) => sd.map((x) => [k, x])));
  const gapPs = C.gap.structures.map((x) => prepareCheck2(R, 'secondLineSpacing', x, 'inner'));
  const gap = taskRun(R, 'secondLineSpacing', gapPs, 'secondLineGap', C.gap.values, pairsOf(gapPs, C.gap.seeds), seeds,
    { measure: 'secondLineGap', heading: 'Is the marked bond drawn as a double bond? (lines at different distances)', range: [0.0475, 0.0625], limit: C.gap.limit, accepted: 'hi',
      text: 'smallest gap between the two lines (ends left out), bond lengths; ring bonds, line inside' });
  const innerPs = C.inner.structures.map((x) => prepareCheck2(R, 'secondLineLength', x, 'inner'));
  const inner = taskRun(R, 'secondLineLength', innerPs, 'secondLineInner', C.inner.values, pairsOf(innerPs, C.inner.seeds), seeds,
    { measure: 'secondLineInner', heading: 'Is the marked bond drawn as a double bond? (second lines inside a ring, different lengths)', range: [0.325, 0.475], limit: C.inner.limit, accepted: 'hi',
      text: 'length of the second line as a share of the bond, inside a ring' });
  const chainPs = C.chain.structures.map((x) => prepareChain(R, x));
  const chain = taskRun(R, 'secondLineLength', chainPs, 'secondLineChain', C.chain.values, pairsOf(chainPs, C.chain.seeds), seeds,
    { measure: 'secondLineChain', heading: 'Is the marked bond drawn as a double bond? (bonds outside rings, second lines of different lengths)', range: [0.425, 0.575], limit: C.chain.limit, accepted: 'hi',
      text: 'length of the second line as a share of the bond, C=C outside rings' });
  const run = runDoc(date + '_drawcheck3', date, { check: 3, separate: true }, [gap, inner, chain]);
  run.page = {
    title: 'Second line check, finer values', intro: 'Structures drawn by hand, one double bond marked in each (a band along the bond). Each drawing varies how close or how long the second line is, in small steps. Answer for each drawing on its own: the same structure comes back several times, in a mixed order. Your answers are saved under your account; other reviewers do not see them.',
    part1: { title: 'Is the marked bond a double bond?', text: 'Three sets. Answer the question under each drawing; no reading is shown.' },
  };
  return run;
}

// ---------- drawing check 4: one page per measure (one reviewer) ----------
const CHECK4 = {
  gap: { measure: 'secondLineSpacing', task: 'secondLineGap', values: [0.05, 0.055, 0.06, 0.065, 0.07], limit: 0.045, seeds: [61],
    kinds: { ring: [['2026-11-13', 'd20261113-c9'], ['2026-11-17', 'd20261117-c4'], ['2026-11-21', 'd20261121-c1'], ['2026-11-22', 'd20261122-c3'], ['2026-11-27', 'd20261127-c1']],
      chain: [['2026-11-29', 'd20261129-c1'], ['2026-11-17', 'd20261117-c1'], ['2026-11-19', 'd20261119-c1'], ['2026-11-20', 'd20261120-c2'], ['2026-11-18', 'd20261118-c1']],
      letter: [['2026-11-13', 'd20261113-c6'], ['2026-11-14', 'd20261114-c2'], ['2026-11-18', 'd20261118-c4'], ['2026-11-23', 'd20261123-c2'], ['2026-11-25', 'd20261125-c5']] },
    heading: 'Is the marked bond drawn as a double bond? (lines at different distances)', text: 'smallest gap between the two lines (ends left out), bond lengths; ring bonds (line inside), C=C outside rings and C=O',
    title: 'Double bond gap', intro: 'Structures drawn by hand, one double bond marked in each (a band along the bond). The two lines of the marked bond are drawn at different distances from each other. Answer for each drawing on its own: the same structure comes back several times, in a mixed order. Your answers are saved under your account; other reviewers do not see them.' },
  ring: { measure: 'secondLineLength', task: 'secondLineInner', values: [0.35, 0.375, 0.4, 0.425], limit: 0.25, seeds: [62, 63, 64],
    kinds: { ring: [['2026-11-14', 'd20261114-c5'], ['2026-11-15', 'd20261115-c4'], ['2026-11-19', 'd20261119-c5'], ['2026-11-20', 'd20261120-c4'], ['2026-11-27', 'd20261127-c2']] },
    heading: 'Is the marked bond drawn as a double bond? (second lines inside a ring, different lengths)', text: 'length of the second line as a share of the bond, inside a ring',
    title: 'Ring second line', intro: 'Structures drawn by hand, one double bond of a ring marked in each (a band along the bond). Its second line, inside the ring, is drawn at different lengths. Answer for each drawing on its own: the same structure comes back several times, in a mixed order. Your answers are saved under your account; other reviewers do not see them.' },
  outside: { measure: 'secondLineLength', task: 'secondLineOutside', values: [0.25, 0.3, 0.35, 0.4, 0.45], limit: 0.46, seeds: [65, 66], variants: ['chain', 'letter'],
    kinds: { chain: [['2026-11-29', 'd20261129-c1'], ['2026-11-17', 'd20261117-c1'], ['2026-11-19', 'd20261119-c1'], ['2026-11-20', 'd20261120-c2'], ['2026-11-18', 'd20261118-c1'], ['2026-11-17', 'd20261117-c2']],
      letter: [['2026-11-13', 'd20261113-c6'], ['2026-11-14', 'd20261114-c2'], ['2026-11-18', 'd20261118-c4'], ['2026-11-23', 'd20261123-c2'], ['2026-11-25', 'd20261125-c5'], ['2026-11-28', 'd20261128-c4']] },
    heading: 'Is the marked bond drawn as a double bond? (bonds outside rings, second lines of different lengths)', text: 'length of the second line as a share of the bond, C=C outside rings and C=O',
    title: 'Outside second line', intro: 'Structures drawn by hand, one double bond outside rings marked in each (a band along the bond): a C=C or a C=O. Its second line is drawn at different lengths. Answer for each drawing on its own: the same structure comes back several times, in a mixed order. Your answers are saved under your account; other reviewers do not see them.' },
};
// a double bond C=O (or C to another letter) outside rings, not cumulated
function prepareLetter(R, s) {
  const p = prepare(R, 'secondLineLength', s);
  const el = (id) => p.scene.atoms.find((a) => a.id === id).el;
  const { ringOf } = require('./double_bonds.js');
  const cumulated = (b) => p.scene.bonds.some((o) => o !== b && o.order === 2 && [o.a, o.b].some((x) => x === b.a || x === b.b));
  const b = p.scene.bonds.find((x) => x.order === 2 && (el(x.a) === 'C') !== (el(x.b) === 'C') && !ringOf(p.scene, x) && !cumulated(x));
  if (!b) throw new Error('no double bond to a letter outside rings in ' + s[1]);
  p.panel = { bond: [b.a, b.b] };
  p.variant = 'letter';
  return p;
}
function buildCheck4(R, date, which, seeds) {
  const C = CHECK4[which];
  if (!C) throw new Error('--check4 takes gap, ring or outside');
  const ps = [];
  for (const [kind, list] of Object.entries(C.kinds)) for (const x of list) {
    const p = kind === 'ring' ? prepareCheck2(R, C.measure, x, 'inner') : kind === 'chain' ? prepareChain(R, x) : prepareLetter(R, x);
    p.variant = kind;
    ps.push(p);
  }
  const pairs = [].concat(...ps.map((p, k) => C.seeds.map((sd) => [k, sd])));
  const part = taskRun(R, C.measure, ps, C.task, C.values, pairs, seeds,
    Object.assign({ measure: C.task, heading: C.heading, range: [C.values[0], C.values[C.values.length - 1]], limit: C.limit, accepted: 'hi', text: C.text }, C.variants ? { variants: C.variants } : {}));
  const run = runDoc(date + '_drawcheck4' + which, date, { check: 4, measure: which, separate: true }, [part]);
  run.page = { title: C.title, intro: C.intro, part1: { title: 'Is the marked bond a double bond?', text: 'Answer the question under each drawing; no reading is shown.' } };
  return run;
}

module.exports = { build, buildRound, buildCheck, buildCheck2, buildCheck3, buildCheck4, CHECK3, CHECK4, oneSidedBond, plan2, targetValues, STRUCTURES, STRUCTURES2, CHECK, CHECK2, valuesOf, VERSION };

if (require.main === module) {
  const out = arg('--out');
  const indexIn = arg('--index');
  if (!out) { console.log('usage: node tools/agent_panel.js --out <dir> [--date YYYY-MM-DD] [--index <runs/index.json>] [--seeds 10] | --close <runId> --index <file> --out <dir>'); process.exit(2); }
  const index = indexIn && fs.existsSync(indexIn) ? JSON.parse(fs.readFileSync(indexIn, 'utf8')) : [];
  fs.mkdirSync(path.join(out, 'runs'), { recursive: true });
  const close = arg('--close');
  if (close) {
    const line = index.find((r) => r.runId === close && r.panel);
    if (!line) { console.log('no panel ' + close + ' in the index'); process.exit(2); }
    line.panel = Object.assign({}, line.panel, { open: false, closed: new Date().toISOString() });
    fs.writeFileSync(path.join(out, 'runs', 'index.json'), JSON.stringify(index, null, 1));
    console.log('panel ' + close + ' closed; publish runs/index.json: ' + path.join(out, 'runs', 'index.json'));
    process.exit(0);
  }
  const date = arg('--date', Tasks.todayNY());
  if (process.argv.includes('--check2') || process.argv.includes('--check3') || process.argv.includes('--check4')) {
    require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
      const run = process.argv.includes('--check4') ? buildCheck4(R, date, arg('--check4'), Number(arg('--seeds', 2)))
        : (process.argv.includes('--check3') ? buildCheck3 : buildCheck2)(R, date, Number(arg('--seeds', 10)));
      fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(run));
      for (const t of run.tasks) {
        const own = run.attempts.filter((a) => a.task === t.id);
        for (const v of t.variants || [null]) {
          const mine = own.filter((a) => !v || a.variant === v);
          console.log(t.id.padEnd(14) + (v ? ' ' + v.padEnd(6) : '       ') + ' per value: ' + t.values.map((x) => x + ' read ' + mine.filter((a) => a.boundary.value === x && a.read).length + '/' + mine.filter((a) => a.boundary.value === x).length).join(', '));
        }
      }
      console.log('drawings ' + run.attempts.length + '; file to publish with the page: check.json: ' + path.join(out, 'check.json'));
    });
    return;
  }
  if (process.argv.includes('--check')) {
    require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
      const run = buildCheck(R, date, Number(arg('--seeds', 10)));
      fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(run));
      for (const t of run.tasks) { const o = run.offline[t.id]; console.log('refine ' + t.id.padEnd(18) + ' values ' + t.values.join(', ') + ' | read offline ' + o.read.map((k, i) => k + '/' + o.n[i]).join(', ')); }
      for (const t of run.ruleTasks) { const own = run.attempts.filter((a) => a.task === t.id); console.log('rule   ' + t.id.padEnd(18) + ' limit ' + t.limit + ' values ' + t.values.join(', ') + ' | drawings ' + own.length + ', read by the page now ' + own.filter((a) => a.read).length); }
      console.log('drawings ' + run.attempts.length + '; file to publish with the page: check.json: ' + path.join(out, 'check.json'));
    });
    return;
  }
  let plan = null;
  if (arg('--phase') === '2') {
    const runs = arg('--runs'), answers = arg('--answers');
    if (!runs || !answers) { console.log('--phase 2 needs --runs <dir> and --answers <dir>'); process.exit(2); }
    plan = plan2(require('./agent_boundaries.js').panelTable(runs, answers), process.argv.includes('--force'));
    for (const [what, why] of plan.done) console.log('done   ' + what + ': ' + why);
    for (const p of plan.problems) console.log('wait   ' + p);
    if (plan.problems.length && !process.argv.includes('--force')) { console.log('not written: the round before is not judged enough (--force to write anyway)'); process.exit(2); }
    if (!plan.targets.length) {
      // phase 2 is over: the open panels are closed in the index given
      const open = index.filter((r) => r && r.panel && r.panel.open !== false);
      for (const r of open) r.panel = Object.assign({}, r.panel, { open: false, closed: new Date().toISOString(), closedBy: 'end of phase 2' });
      if (open.length) fs.writeFileSync(path.join(out, 'runs', 'index.json'), JSON.stringify(index, null, 1));
      console.log('nothing left to refine: phase 2 is over' + (open.length ? '; ' + open.map((r) => r.runId).join(', ') + ' closed; publish runs/index.json: ' + path.join(out, 'runs', 'index.json') : ''));
      process.exit(0);
    }
    for (const t of plan.targets) console.log('round ' + t.round + ' ' + t.chain + ': around ' + t.center + ' (' + t.source + ', accepted on the ' + (t.accepted === 'lo' ? 'low' : 'high') + ' side), values ' + targetValues(t).join(', '));
  }
  require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
    const run = plan ? buildRound(R, date, plan.targets, Number(arg('--seeds', 10))) : build(R, date, Number(arg('--seeds', 10)), Number(arg('--pass', 1)));
    if (index.some((r) => r.runId === run.runId)) { console.log('run ' + run.runId + ' is already in the index'); process.exit(2); }
    const file = 'runs/' + run.runId + '.json';
    fs.writeFileSync(path.join(out, file), JSON.stringify(run));
    addToIndex(index, run, file);
    fs.writeFileSync(path.join(out, 'runs', 'index.json'), JSON.stringify(index, null, 1));
    for (const t of run.tasks) {
      const o = run.offline[t.id];
      const own = run.attempts.filter((a) => a.task === t.id);
      console.log(t.id.padEnd(18) + ' values ' + t.values.join(', ') + ' | read offline ' + o.read.map((k, i) => k + '/' + o.n[i]).join(', ') + ' | panel drawings read ' + own.filter((a) => a.read).length + '/' + own.length);
    }
    console.log('attempts ' + run.attempts.length + '; files to publish: runs/index.json: ' + path.join(out, 'runs', 'index.json') + ', ' + file + ': ' + path.join(out, file));
  });
}
