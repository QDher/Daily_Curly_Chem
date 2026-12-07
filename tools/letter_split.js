// Letter drawings of people split into their bond strokes and their letter strokes, by search (decision 134,
// 2026-12-06), so that a drawing that is not read tells whether the letter or something else is the cause.
//
// A letter task (T6) has one atom other than carbon. The letter is the run of consecutive strokes whose removal
// leaves bonds that the recognizer reads, without any letter, as the carbon skeleton of the structure asked: the atom
// other than carbon becomes one carbon where its bonds meet, or several when the bonds stop apart at the letter.
// A run that holds a long straight stroke is a bond, not a letter, and a single straight stroke is a letter only
// when the symbol asked is I; a run taller than one bond length or wider than 1.4 is not a letter either (the letters
// of the first set are 0.25 to 0.85 bond lengths tall and up to 1.0 wide). A label of more than three characters
// (SiH3; 0.2.0, decision 137) may be 0.4 bond length wider and two strokes longer per character more; this allowance
// is not yet tested on a drawing. Of several runs the longest is taken (a letter with its second letter, its hydrogens and
// its charge), and of runs of the same length the most compact. When another run that shares no stroke with it fits
// as well, the drawing has two candidates for the letter and no split is given.
//
// Outcome of a drawing with a split:
//   read     the page's recognizer reads the whole drawing as the structure asked
//   letter   the bonds are right once the letter is set aside, and the letter read alone is not the symbol asked
//   joining  bonds and letter are each right alone, and the whole drawing is not read as the structure asked
// A drawing without a split is "undetermined": the search cannot say whether the bonds or the letter are the cause.
// Such drawings are not used: not as letter samples and not in the counts of errors (user, 2026-12-06).
//
// Build:   node tools/letter_split.js <entries file or Worker export> [--out test/fixtures/letters_<date>.json]
//          [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--list]
//   Letter entries of people (collected: true, with the element of the task). Drawings the tester ticked "should not
//   be recognized" are counted and left out. Prints the counts per symbol and, per tester label, the letters used
//   (the labels are printed only, never written). --out writes the drawings with a split: stroke points rounded to
//   0.001, the run of the letter, the pointer type, the task; no timing, pressure, tester label, session or free text.
//   Real strokes enter the repository only with the agreement of the persons who drew them (CLAUDE.md).
// Update:  node tools/letter_split.js [fixture ...] [--write]
//   Splits and reads every drawing of the fixtures again with the current recognizer; --write stores the result.
'use strict';
const fs = require('fs');
const path = require('path');
const Scene = require('../src/scene.js');
const Recognize = require('../src/recognize.js');

const VERSION = '0.2.0';
const DIR = path.join(__dirname, '..', 'test', 'fixtures');
const MAX_RUN = 8;        // strokes of a letter with its hydrogens and its charge, at most
const LONG = 0.75;        // a straight stroke longer than this share of the bond length is a bond
const STRAIGHT = 0.97;    // chord over path of a straight stroke
const MAX_H = 1.0, MAX_W = 1.4; // height and width of a letter with its hydrogens and charge, in bond lengths, at most
const SESSION_LABEL = '93cd24ee';
const r3 = (v) => Math.round(v * 1000) / 1000;
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const quiet = (fn) => { const w = process.stderr.write; process.stderr.write = () => true; try { return fn(); } catch (e) { return null; } finally { process.stderr.write = w; } };

function partitions(xs) {
  if (!xs.length) return [[]];
  const [first, ...rest] = xs;
  const out = [];
  for (const p of partitions(rest)) {
    out.push([[first]].concat(p));
    for (let i = 0; i < p.length; i++) out.push(p.slice(0, i).concat([[first].concat(p[i])], p.slice(i + 1)));
  }
  return out;
}

// The carbon skeletons the bond strokes of a letter structure can show when its letter is left out; null when the
// structure does not hold exactly one atom other than carbon.
function skeletons(R, target) {
  const sc = quiet(() => Scene.fromSpecies(R, target.split('.')));
  if (!sc) return null;
  const het = sc.atoms.filter((a) => a.el !== 'C');
  if (het.length !== 1) return null;
  const h = het[0];
  const ends = sc.bonds.filter((b) => b.a === h.id || b.b === h.id).map((b) => ({ to: b.a === h.id ? b.b : b.a, order: b.order }));
  const out = new Set();
  for (const part of partitions(ends)) {
    const atoms = sc.atoms.filter((a) => a.id !== h.id).map((a) => ({ id: a.id, el: 'C', q: 0, h: 0, x: a.x, y: a.y }));
    const bonds = sc.bonds.filter((b) => b.a !== h.id && b.b !== h.id).map((b) => ({ id: b.id, a: b.a, b: b.b, order: b.order }));
    part.forEach((group, g) => {
      atoms.push({ id: 'k' + g, el: 'C', q: 0, h: 0, x: h.x + 0.01 * g, y: h.y });
      group.forEach((e, k) => bonds.push({ id: 'k' + g + 'b' + k, a: e.to, b: 'k' + g, order: e.order }));
    });
    let ok = true;
    for (const a of atoms) {
      const v = bonds.filter((b) => b.a === a.id || b.b === a.id).reduce((s, b) => s + b.order, 0);
      if (v > 4) ok = false;
      a.h = 4 - v;
    }
    const smi = ok ? quiet(() => Scene.canonical(R, { atoms, bonds })) : null;
    if (smi) out.add(smi);
  }
  return [...out].sort();
}

const pathLength = (st) => st.reduce((s, p, i) => (i ? s + Math.hypot(p.x - st[i - 1].x, p.y - st[i - 1].y) : 0), 0);
const chord = (st) => Math.hypot(st[st.length - 1].x - st[0].x, st[st.length - 1].y - st[0].y);
const diag = (ss) => {
  const xs = [].concat(...ss.map((st) => st.map((p) => p.x))), ys = [].concat(...ss.map((st) => st.map((p) => p.y)));
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};
const reading = (R, strokes) => {
  const r = quiet(() => Recognize.recognize(strokes, { nominal: 1.5, labels: [] }));
  if (!r || !r.scene.atoms.length) return null;
  return { r, smiles: quiet(() => Scene.canonical(R, r.scene)) };
};

// strokes: [[{x, y}, ...], ...] in the order drawn. Returns { start, length, runs } (the run of the letter and the
// number of runs that fit) or null when no run of consecutive strokes leaves the carbon skeleton.
function split(R, strokes, target, element) {
  const want = new Set(skeletons(R, target) || []);
  if (!want.size) return null;
  // characters of the label asked: the symbol, its hydrogens (H and their number) and its charge
  const het = quiet(() => Scene.fromSpecies(R, target.split('.')).atoms.find((a) => a.el !== 'C'));
  const chars = het ? het.el.length + (het.h ? 1 : 0) + (het.h > 1 ? 1 : 0) + (het.q ? 1 : 0) : 1;
  const extra = Math.max(0, chars - 3);
  const maxRun = MAX_RUN + 2 * extra, maxW = MAX_W + 0.4 * extra;
  let best = null, runs = 0;
  const fits = [];
  for (let length = 1; length <= Math.min(maxRun, strokes.length - 1); length++) {
    for (let start = 0; start + length <= strokes.length; start++) {
      const rest = strokes.filter((_, k) => k < start || k >= start + length);
      const x = reading(R, rest);
      if (!x || !x.smiles || !want.has(x.smiles)) continue;
      if (x.r.scene.atoms.some((a) => a.el !== 'C' || a.q) || (x.r.unknown || []).length) continue;
      const run = strokes.slice(start, start + length);
      const L = x.r.L || 1.5;
      const straight = (st) => chord(st) / (pathLength(st) || 1) > STRAIGHT;
      if (run.some((st) => straight(st) && chord(st) > LONG * L)) continue;
      if (run.length === 1 && straight(run[0]) && element !== 'I') continue;
      const xs = [].concat(...run.map((st) => st.map((p) => p.x))), ys = [].concat(...run.map((st) => st.map((p) => p.y)));
      if (Math.max(...ys) - Math.min(...ys) > MAX_H * L || Math.max(...xs) - Math.min(...xs) > maxW * L) continue;
      runs += 1;
      const d = diag(run);
      fits.push({ start, length });
      if (!best || length > best.length || (length === best.length && d < best.d - 1e-9)) best = { start, length, d };
    }
  }
  if (!best) return null;
  // two candidates that share no stroke: which one is the letter cannot be told
  if (fits.some((f) => f.start + f.length <= best.start || f.start >= best.start + best.length)) return null;
  return { start: best.start, length: best.length, runs };
}

// The split and the outcome of one drawing: { letter: { start, length } | null, runs, whole, letterRead, outcome }
function judge(R, strokes, target, element) {
  const all = reading(R, strokes);
  const whole = !!all && !!all.smiles && all.smiles === Scene.canonicalSmiles(R, target);
  const s = split(R, strokes, target, element);
  if (!s) return { letter: null, runs: 0, whole, letterRead: null, outcome: 'undetermined' };
  const lab = quiet(() => Recognize.readLabel(strokes.slice(s.start, s.start + s.length)));
  const letterRead = lab && lab.el ? lab.el : null;
  return { letter: { start: s.start, length: s.length }, runs: s.runs, whole, letterRead, outcome: whole ? 'read' : letterRead === element ? 'joining' : 'letter' };
}

const fixtures = () => fs.readdirSync(DIR).filter((f) => /^letters_.*\.json$/.test(f)).sort().map((f) => path.join(DIR, f));
const pointsOf = (strokes) => strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));

function table(rows, elements) {
  // the number of strokes of the letter is the first sign of the way it is written (decision 136)
  const lines = ['| Symbol | Drawings | Not used (no cause found) | Used | Read as asked | Letter error | Joining error | Letter read alone as | Strokes of the letter (drawings) |', '|---|---|---|---|---|---|---|---|---|'];
  const tot = { n: 0, und: 0, used: 0, read: 0, letter: 0, joining: 0 };
  for (const el of elements) {
    const x = rows.filter((r) => r.element === el);
    if (!x.length) continue;
    const c = (o) => x.filter((r) => r.outcome === o).length;
    const as = {};
    for (const r of x) if (r.outcome !== 'undetermined') as[r.letterRead || 'not read'] = (as[r.letterRead || 'not read'] || 0) + 1;
    const ways = {};
    for (const r of x) if (r.letter) ways[r.letter.length] = (ways[r.letter.length] || 0) + 1;
    const row = { n: x.length, und: c('undetermined'), used: x.length - c('undetermined'), read: c('read'), letter: c('letter'), joining: c('joining') };
    for (const k of Object.keys(tot)) tot[k] += row[k];
    lines.push('| ' + [el, row.n, row.und, row.used, row.read, row.letter, row.joining, Object.entries(as).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '), Object.entries(ways).sort((a, b) => a[0] - b[0]).map(([k, v]) => k + ' (' + v + ')').join(', ')].join(' | ') + ' |');
  }
  lines.push('| All | ' + [tot.n, tot.und, tot.used, tot.read, tot.letter, tot.joining, '', ''].join(' | ') + ' |');
  return lines.join('\n');
}

async function build(R, file, out) {
  const { agentLabels } = (() => {
    try { const t = require('./agent_testers.json'); const { labelOf } = require('./agent_tester.js'); return { agentLabels: Object.keys(t.testers).map(labelOf) }; } catch (e) { return { agentLabels: [] }; }
  })();
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const list = Array.isArray(doc) ? doc.map((r) => (r && r.payload ? { e: typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload, at: String(r.created_at || '').slice(0, 10), who: r.visitor } : { e: r, at: '', who: r && r.tester }))
    : (doc.entries || []).map((e) => ({ e, at: String(doc.saved || '').slice(0, 10), who: doc.tester || e.tester }));
  const from = arg('--from') || '', to = arg('--to') || '9999';
  const count = { letters: 0, notPeople: 0, outside: 0, ticked: 0, noTarget: 0 };
  const rows = [];
  let last = '';
  for (const { e, at, who } of list) {
    if (!e || e.kind !== 'drawing' || !e.collected) continue;
    count.letters += 1;
    if (who === SESSION_LABEL || agentLabels.includes(who)) { count.notPeople += 1; continue; }
    if (at && (at < from || at > to)) { count.outside += 1; continue; }
    if (e.shouldRead === false) { count.ticked += 1; continue; }
    const target = e.target && e.target.smiles;
    if (!target || !e.element || !skeletons(R, target)) { count.noTarget += 1; continue; }
    const strokes = e.strokes.map((st) => st.points.map((p) => ({ x: r3(p.x), y: r3(p.y) })));
    const ptr = {};
    for (const st of e.strokes) ptr[st.pointerType || 'unknown'] = (ptr[st.pointerType || 'unknown'] || 0) + 1;
    const j = judge(R, strokes, target, e.element);
    rows.push(Object.assign({ who, task: e.step || null, element: e.element, target, pointer: Object.keys(ptr).sort((a, b) => ptr[b] - ptr[a])[0] || 'unknown', strokes }, j));
    if (at > last) last = at;
  }
  const elements = [...new Set(rows.map((r) => r.element))].sort();
  console.log('letter entries ' + count.letters + ': judged ' + rows.length + '; ticked "should not be recognized" ' + count.ticked + '; not of people ' + count.notPeople + '; outside the dates ' + count.outside + '; without a structure with one letter ' + count.noTarget);
  console.log(table(rows, elements));
  const exact = rows.filter((r) => r.outcome === 'read');
  console.log('check of the split: of the ' + exact.length + ' drawings read as asked, the letter read alone is the symbol asked in ' + exact.filter((r) => r.letterRead === r.element).length);
  for (const who of [...new Set(rows.map((r) => r.who))].sort()) {
    const x = rows.filter((r) => r.who === who && r.outcome !== 'undetermined');
    console.log('letters used, tester ' + who + ': ' + elements.map((el) => el + ' ' + x.filter((r) => r.element === el).length).join(', ') + ' (' + x.length + ')');
  }
  if (process.argv.includes('--list')) for (const r of rows) console.log(String(r.task).padEnd(10) + r.element.padEnd(3) + r.outcome.padEnd(13) + (r.letter ? 'strokes ' + r.letter.start + '+' + r.letter.length + ' of ' + r.strokes.length + ', read alone ' + (r.letterRead || 'nothing') : ''));
  if (!out) return;
  const used = rows.filter((r) => r.outcome !== 'undetermined');
  const fixture = {
    note: (arg('--note') || 'Letter drawings of people, split into bond strokes and letter strokes by tools/letter_split.js.') + ' Only the drawings with a split: those whose cause cannot be told apart (bonds or letter) are not used and not written (counts.notUsed). Stroke points rounded to 0.001, in the order drawn; letter: the run of strokes that is the letter (with its hydrogens and charge when written); reads: the whole drawing read as the structure asked (whole), the letter read alone (letter), and the outcome (read, letter, joining). No timing, pressure, tester label, session or free text. Rebuild reads with node tools/letter_split.js <this file> --write.',
    recognizer: Recognize.VERSION,
    split: VERSION,
    counts: Object.fromEntries(elements.map((el) => [el, { drawings: rows.filter((r) => r.element === el).length, notUsed: rows.filter((r) => r.element === el && r.outcome === 'undetermined').length }])),
    letters: used.map((r, i) => ({ n: i + 1, task: r.task, element: r.element, target: r.target, pointer: r.pointer, strokes: r.strokes.map((st) => st.map((p) => [p.x, p.y])), letter: r.letter, reads: { whole: r.whole, letter: r.letterRead, outcome: r.outcome } })),
  };
  fs.writeFileSync(out, JSON.stringify(fixture));
  console.log('written: ' + out + ' (' + used.length + ' drawings, ' + Math.round(fs.statSync(out).size / 1024) + ' kB)');
}

function update(R, files, write) {
  for (const f of files) {
    const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
    let changed = 0;
    const rows = [];
    for (const e of doc.letters) {
      const j = judge(R, pointsOf(e.strokes), e.target, e.element);
      const same = j.letter && e.letter && j.letter.start === e.letter.start && j.letter.length === e.letter.length && j.whole === e.reads.whole && j.letterRead === e.reads.letter && j.outcome === e.reads.outcome;
      if (!same) { changed += 1; console.log(String(e.n).padStart(3) + ' ' + String(e.task).padEnd(10) + e.reads.outcome + ' -> ' + j.outcome + (j.letter ? ' (letter read alone ' + (j.letterRead || 'nothing') + ')' : '')); }
      rows.push(Object.assign({ element: e.element }, j));
      if (write && j.letter) { e.letter = j.letter; e.reads = { whole: j.whole, letter: j.letterRead, outcome: j.outcome }; }
    }
    console.log(path.basename(f) + ': recognizer ' + Recognize.VERSION + ' (fixture: ' + doc.recognizer + '); drawings changed ' + changed);
    console.log(table(rows, [...new Set(rows.map((r) => r.element))].sort()));
    if (write) { doc.recognizer = Recognize.VERSION; doc.split = VERSION; fs.writeFileSync(f, JSON.stringify(doc)); console.log('fixture updated'); }
  }
}

module.exports = { VERSION, skeletons, split, judge, fixtures, pointsOf };

if (require.main === module) {
  const initRDKit = require('@rdkit/rdkit');
  const out = arg('--out');
  const named = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !['--out', '--from', '--to', '--note'].includes(all[i - 1]));
  initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
    const isFixture = (f) => /letters_.*\.json$/.test(path.basename(f)) && path.resolve(path.dirname(f)) === path.resolve(DIR);
    if (named.length && !named.every(isFixture)) return build(R, named[0], out);
    const files = named.length ? named : fixtures();
    if (!files.length) { console.log('usage: node tools/letter_split.js <entries file or Worker export> [--out test/fixtures/letters_<date>.json] [--list] | [fixture ...] [--write]'); return null; }
    return update(R, files, process.argv.includes('--write'));
  }).catch((e) => { console.error(e); process.exit(1); });
}
