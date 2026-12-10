// Letter reader made of people's letters (path 5 of decision 138; step (b) of decision 131), measured offline.
// Not part of the page: the recognizer of the page stays the only reader of testers' drawings (decision 127).
//
// A letter is the run of strokes that tools/letter_split.js sets aside in a letter drawing (the symbol with its
// hydrogens and its charge when written). The reader compares the run, as a cloud of points, with the runs kept as
// templates and gives the symbol of the nearest ones. Nothing depends on the number or the order of the strokes, so
// that every way of writing a symbol is a template of it and none is shut out (decision 136).
//
//   node tools/letter_reader.js            measure on the fixtures test/fixtures/letters_*.json
//   node tools/letter_reader.js --choose   also: the variants compared on the letters to fit (leave one out)
//   node tools/letter_reader.js --ways     also: the table per number of strokes of the letter
//
// Protocol (decision 131: 40 letters per symbol and tester, 20 to fit and 20 held out). Per writer and symbol, in
// the order drawn: the first FIT letters are the letters to fit, the others are held out. The variant of the reader
// (P below) was chosen on the letters to fit only (--choose); the held-out letters are read once with it.
// Writers: the fixtures do not carry a tester label; the fixtures of one writer are listed in WRITERS.
'use strict';
const fs = require('fs');
const path = require('path');

const Letters = require('../src/letters.js');
const { VERSION, P, normalize, distance, read } = Letters;
const DIR = path.join(__dirname, '..', 'test', 'fixtures');
const FIT = 20;
// fixtures per writer, in the order drawn (docs/PLAN_LETTERS.md names the tester of each fixture)
const WRITERS = {
  w1: ['letters_2026-12-06.json', 'letters_2026-12-07.json', 'letters_2026-12-10.json'],
  w2: ['letters_2026-12-08.json', 'letters_2026-12-10b.json'],
};

function load(p) {
  p = p || P;
  const out = {};
  for (const [w, files] of Object.entries(WRITERS)) {
    out[w] = [];
    for (const f of files) {
      const file = path.join(DIR, f);
      if (!fs.existsSync(file)) continue;
      const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const e of doc.letters) {
        const run = e.strokes.slice(e.letter.start, e.letter.start + e.letter.length);
        out[w].push({ el: e.element, label: e.element, target: e.target, task: e.task, file: f, n: e.n, strokes: run.length, old: e.reads.letter, whole: e.reads.whole, pts: normalize(run, p) });
      }
    }
  }
  return out;
}

// per writer and symbol: the first FIT letters to fit, the others held out
function parts(letters) {
  const fit = [], held = [], seen = {};
  for (const l of letters) { seen[l.el] = (seen[l.el] || 0) + 1; (seen[l.el] <= FIT ? fit : held).push(l); }
  return { fit, held };
}

const pct = (a, b) => (b ? a + ' of ' + b + ' (' + Math.round(100 * a / b) + ' %)' : '0 of 0');

function measure(p, opts) {
  const data = load(p);
  const writers = Object.keys(data).filter((w) => data[w].length);
  const split = Object.fromEntries(writers.map((w) => [w, parts(data[w])]));
  const rows = [];
  for (const w of writers) {
    const others = [].concat(...writers.filter((v) => v !== w).map((v) => data[v]));
    const sets = { own: split[w].fit, other: others, both: split[w].fit.concat(others) };
    for (const l of split[w].held) {
      const r = { w, l };
      for (const [name, t] of Object.entries(sets)) r[name] = t.length ? read(t, l.pts, p) : null;
      rows.push(r);
    }
  }
  return { data, split, rows, writers };
}

function report(m, ways) {
  const { rows, writers, split } = m;
  const els = [...new Set(rows.map((r) => r.l.el))].sort();
  console.log('letter reader ' + VERSION + ', variant ' + JSON.stringify(P));
  for (const w of writers) console.log('writer ' + w + ': letters ' + (split[w].fit.length + split[w].held.length) + ', to fit ' + split[w].fit.length + ', held out ' + split[w].held.length);
  const ok = (r, name) => !!r[name] && r[name].el === r.l.el;
  const line = (label, x) => '| ' + [label, x.length, pct(x.filter((r) => ok(r, 'own')).length, x.length), pct(x.filter((r) => ok(r, 'other')).length, x.length), pct(x.filter((r) => ok(r, 'both')).length, x.length), pct(x.filter((r) => r.l.old === r.l.el).length, x.length)].join(' | ') + ' |';
  console.log('\n| Held-out letters | Letters | Templates: the writer\'s own ' + FIT + ' per symbol | Templates: the other writer only | Both | Recognizer of the page on the letter alone |');
  console.log('|---|---|---|---|---|---|');
  for (const w of writers) console.log(line('writer ' + w, rows.filter((r) => r.w === w)));
  console.log(line('all', rows));
  for (const el of els) console.log(line(el, rows.filter((r) => r.l.el === el)));
  if (ways) {
    console.log('\n| Symbol | Strokes of the letter | Writer | Letters | Own | Other only | Both | Page |');
    console.log('|---|---|---|---|---|---|---|---|');
    for (const el of els) for (const w of writers) {
      const x = rows.filter((r) => r.l.el === el && r.w === w);
      for (const n of [...new Set(x.map((r) => r.l.strokes))].sort((a, b) => a - b)) {
        const y = x.filter((r) => r.l.strokes === n);
        console.log('| ' + [el, n, w, y.length, y.filter((r) => ok(r, 'own')).length, y.filter((r) => ok(r, 'other')).length, y.filter((r) => ok(r, 'both')).length, y.filter((r) => r.l.old === r.l.el).length].join(' | ') + ' |');
      }
    }
  }
  const conf = {};
  for (const r of rows) if (r.both && r.both.el !== r.l.el) { const k = r.l.el + ' read as ' + r.both.el; conf[k] = (conf[k] || 0) + 1; }
  console.log('\nerrors with both sets of templates: ' + (Object.entries(conf).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ') || 'none'));
}

// Variants compared on the letters to fit only: each letter to fit is read with the other letters to fit of its
// writer (and all the letters to fit of the other writer) as templates.
function choose() {
  const variants = [];
  for (const n of [32, 48, 64]) for (const dir of [0, 0.5, 1, 2]) for (const k of [1, 3]) for (const aspect of [true, false]) variants.push({ n, k, dir, aspect });
  const out = [];
  for (const p of variants) {
    const data = load(p);
    const writers = Object.keys(data).filter((w) => data[w].length);
    const fit = Object.fromEntries(writers.map((w) => [w, parts(data[w]).fit]));
    let ok = 0, all = 0;
    for (const w of writers) {
      const others = [].concat(...writers.filter((v) => v !== w).map((v) => fit[v]));
      for (const l of fit[w]) {
        const r = read(fit[w].filter((t) => t !== l).concat(others), l.pts, p);
        all += 1; if (r && r.el === l.el) ok += 1;
      }
    }
    out.push({ p, ok, all });
  }
  out.sort((a, b) => b.ok - a.ok);
  console.log('variants on the letters to fit (leave one out), best first:');
  for (const o of out.slice(0, 12)) console.log('  ' + JSON.stringify(o.p) + ' ' + pct(o.ok, o.all));
  console.log('  ...\n  ' + JSON.stringify(out[out.length - 1].p) + ' ' + pct(out[out.length - 1].ok, out[out.length - 1].all));
}

module.exports = { VERSION, P, FIT, WRITERS, normalize, distance, read, load, parts, measure };

if (require.main === module) {
  if (process.argv.includes('--choose')) choose();
  report(measure(P), process.argv.includes('--ways'));
}
