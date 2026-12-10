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

const VERSION = '0.1.0';
const DIR = path.join(__dirname, '..', 'test', 'fixtures');
const FIT = 20;
// fixtures per writer, in the order drawn (docs/PLAN_LETTERS.md names the tester of each fixture)
const WRITERS = {
  w1: ['letters_2026-12-06.json', 'letters_2026-12-07.json', 'letters_2026-12-10.json'],
  w2: ['letters_2026-12-08.json', 'letters_2026-12-10b.json'],
};
const P = { n: 32, k: 1, dir: 2, aspect: true };

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// strokes: [[[x, y], ...], ...]. Returns n points [x, y, dx, dy] spread along the strokes by path length, centred on
// the box of the run and scaled by its longer side (aspect: the shape of the box is kept).
function normalize(strokes, p) {
  p = p || P;
  const lens = strokes.map((st) => st.reduce((s, q, i) => (i ? s + dist(q, st[i - 1]) : 0), 0));
  const total = lens.reduce((s, v) => s + v, 0) || 1;
  const pts = [];
  strokes.forEach((st, si) => {
    const m = Math.max(2, Math.round(p.n * lens[si] / total));
    if (st.length === 1 || lens[si] === 0) { for (let i = 0; i < m; i++) pts.push([st[0][0], st[0][1], 0, 0]); return; }
    const step = lens[si] / (m - 1);
    let seg = 0, acc = 0;
    for (let i = 0; i < m; i++) {
      const want = i * step;
      while (seg < st.length - 2 && acc + dist(st[seg], st[seg + 1]) < want) { acc += dist(st[seg], st[seg + 1]); seg += 1; }
      const d = dist(st[seg], st[seg + 1]) || 1;
      const t = Math.min(1, Math.max(0, (want - acc) / d));
      const ux = (st[seg + 1][0] - st[seg][0]) / d, uy = (st[seg + 1][1] - st[seg][1]) / d;
      pts.push([st[seg][0] + t * (st[seg + 1][0] - st[seg][0]), st[seg][1] + t * (st[seg + 1][1] - st[seg][1]), ux, uy]);
    }
  });
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = x1 - x0, h = y1 - y0, s = Math.max(w, h) || 1;
  const sx = p.aspect ? s : (w || 1), sy = p.aspect ? s : (h || 1);
  return pts.map((q) => [(q[0] - (x0 + x1) / 2) / sx, (q[1] - (y0 + y1) / 2) / sy, q[2], q[3]]);
}

// Mean distance from each point of one cloud to the nearest point of the other, both ways. The direction of the
// stroke at the point counts with the weight dir, without its sign (a stroke drawn the other way round is the same).
function distance(a, b, p) {
  p = p || P;
  const one = (u, v) => {
    let s = 0;
    for (const q of u) {
      let best = Infinity;
      for (const r of v) {
        const dx = q[0] - r[0], dy = q[1] - r[1];
        let d = dx * dx + dy * dy;
        if (p.dir) { const c = Math.abs(q[2] * r[2] + q[3] * r[3]); d += p.dir * p.dir * (1 - c) * 0.1; }
        if (d < best) best = d;
      }
      s += Math.sqrt(best);
    }
    return s / u.length;
  };
  return Math.max(one(a, b), one(b, a));
}

// templates: [{ el, label, pts }]. Returns { el, label, d, second } (second: distance of the nearest template of
// another symbol) or null without a template.
function read(templates, pts, p) {
  p = p || P;
  const ds = templates.map((t) => ({ t, d: distance(pts, t.pts, p) })).sort((x, y) => x.d - y.d);
  if (!ds.length) return null;
  let el = ds[0].t.el;
  if (p.k > 1) {
    const votes = {};
    for (const x of ds.slice(0, p.k)) votes[x.t.el] = (votes[x.t.el] || 0) + 1 / (x.d + 1e-6);
    el = Object.entries(votes).sort((x, y) => y[1] - x[1])[0][0];
  }
  const other = ds.find((x) => x.t.el !== el);
  return { el, label: ds[0].t.label, d: ds[0].d, second: other ? other.d : null };
}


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
