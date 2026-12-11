// The reading of draw.html measured offline on the letter fixtures (decision 143): each drawing is read whole by the
// recognizer, once with its built-in letter shapes and once with the writer's own letters as the page uses them
// (options.symbol, src/letters.js): the first N letters per symbol of that writer, written without hydrogens, are
// the templates (N = 5, as the page asks), every later drawing is read.
//   node tools/measure_draw.js [--n 5] [--max 0.19] [--learn] [--adaptive]
//   --adaptive: as on the page from 0.4.0 (decision 146), a symbol whose first letter the built-in shapes read gets
//   that one letter as its template, the others get N.
//   --learn: as on the page, the letters of a drawing read as asked join the templates.
'use strict';
const path = require('path');
const fs = require('fs');
const Scene = require('../src/scene.js');
const Recognize = require('../src/recognize.js');
const Letters = require('../src/letters.js');
const { WRITERS } = require('./letter_reader.js');
const DIR = path.join(__dirname, '..', 'test', 'fixtures');
const arg = (name, d) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : d; };
const quiet = (fn) => { const w = process.stderr.write; process.stderr.write = () => true; try { return fn(); } catch (e) { return null; } finally { process.stderr.write = w; } };

function run(R, opts) {
  const N = opts.n, MAX = opts.max;
  const rows = [], asked = {};
  for (const [w, files] of Object.entries(WRITERS)) {
    const templates = [], have = {}, limit = {};
    asked[w] = limit;
    for (const f of files) {
      if (!fs.existsSync(path.join(DIR, f))) continue;
      for (const e of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).letters) {
        const het = quiet(() => Scene.fromSpecies(R, [e.target]).atoms.find((a) => a.el !== 'C'));
        const bare = het && !het.h && !het.q;
        // --adaptive (the page from 0.4.0): one letter when the built-in shapes read the first one, N otherwise
        if (bare && opts.adaptive && !have[e.element]) {
          const lab = quiet(() => Recognize.readLabel(e.strokes.slice(e.letter.start, e.letter.start + e.letter.length).map((st) => st.map((p) => ({ x: p[0], y: p[1] })))));
          limit[e.element] = lab && lab.el === e.element && !lab.unknown && !lab.q ? 1 : N;
        }
        if (bare && (have[e.element] || 0) < (limit[e.element] || N)) {
          have[e.element] = (have[e.element] || 0) + 1;
          templates.push({ el: e.element, pts: Letters.normalize(e.strokes.slice(e.letter.start, e.letter.start + e.letter.length)) });
          continue;
        }
        const strokes = e.strokes.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
        const want = Scene.canonicalSmiles(R, e.target);
        const seen = [];
        const symbol = (ss) => {
          const s = Letters.fromPoints(ss);
          const r = Letters.read(templates, Letters.normalize(s));
          const own = r && r.d <= MAX ? { el: r.el, d: r.d } : null;
          seen.push({ s, el: own ? own.el : null });
          return own;
        };
        const read = (o) => { const r = quiet(() => Recognize.recognize(strokes, Object.assign({ nominal: 1.5, labels: [] }, o))); return r && r.scene.atoms.length ? quiet(() => Scene.canonical(R, r.scene)) : null; };
        const builtin = read({}) === want, own = read({ symbol }) === want;
        if (own && opts.learn) for (const x of seen) if (x.el) templates.push({ el: x.el, pts: Letters.normalize(x.s) });
        rows.push({ w, el: e.element, h: het ? het.h : 0, builtin, own, file: f, n: e.n });
      }
    }
  }
  rows.asked = asked;
  return rows;
}

module.exports = { run };

if (require.main === module) {
  require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
    const opts = { n: arg('--n', 5), max: arg('--max', 0.19), learn: process.argv.includes('--learn'), adaptive: process.argv.includes('--adaptive') };
    const rows = run(R, opts);
    const pct = (x, k) => x.filter((r) => r[k]).length + ' (' + Math.round(100 * x.filter((r) => r[k]).length / (x.length || 1)) + ' %)';
    console.log('drawings of the letter fixtures read whole as the structure asked; templates: the first ' + opts.n + ' letters per symbol of the writer, written without hydrogens' + (opts.learn ? '; letters of drawings read as asked join the templates' : '') + '; recognizer ' + Recognize.VERSION + ', letters ' + Letters.VERSION);
    if (opts.adaptive) for (const [w, l] of Object.entries(rows.asked)) console.log('writer ' + w + ': one letter for ' + (Object.keys(l).filter((k) => l[k] === 1).join(', ') || 'none') + '; ' + opts.n + ' letters for ' + (Object.keys(l).filter((k) => l[k] !== 1).join(', ') || 'none'));
    console.log('| Drawings | Number | Built-in letter shapes | The writer\'s letters | Gained | Lost |\n|---|---|---|---|---|---|');
    const line = (label, x) => console.log('| ' + [label, x.length, pct(x, 'builtin'), pct(x, 'own'), x.filter((r) => r.own && !r.builtin).length, x.filter((r) => !r.own && r.builtin).length].join(' | ') + ' |');
    for (const w of Object.keys(WRITERS)) line('writer ' + w, rows.filter((r) => r.w === w));
    line('all', rows);
    line('letter without hydrogens', rows.filter((r) => !r.h));
    line('letter with hydrogens', rows.filter((r) => r.h));
    for (const el of [...new Set(rows.map((r) => r.el))].sort()) line(el, rows.filter((r) => r.el === el));
  }).catch((e) => { console.error(e); process.exit(1); });
}
