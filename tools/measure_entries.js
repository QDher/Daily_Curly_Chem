// Drawings recorded by the drawing page (test/fixtures/draw_*.json) read whole, offline: by the recognizer alone and
// with the letter templates of the page (data/letter_templates.json, decision 150), as draw.html reads them
// (Letters.own). Reports read as asked, gained and lost. The H templates come from drawings of these fixtures and
// the limit and the guard were chosen on the fixture of 2026-12-11: its figures are tuning figures.
// Run: node tools/measure_entries.js [-v]
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const Recognize = require('../src/recognize.js');
const Scene = require('../src/scene.js');
const Letters = require('../src/letters.js');

async function run(verbose) {
  const R = await require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
  const templates = JSON.parse(fs.readFileSync(path.join(root, 'data', 'letter_templates.json'), 'utf8')).templates;
  const symbol = Letters.own(templates, Recognize);
  const dir = path.join(root, 'test', 'fixtures');
  const out = { n: 0, builtin: 0, templates: 0, gained: [], lost: [], flagged: 0, flaggedRead: 0 };
  for (const f of fs.readdirSync(dir).filter((x) => /^draw_.*\.json$/.test(x)).sort()) {
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).entries) {
      if (!e.asked) continue;
      const st = e.strokes.map((s) => s.map((p) => ({ x: p[0], y: p[1] })));
      const want = Scene.canonicalSmiles(R, e.asked);
      const read = (opt) => { try { const r = Recognize.recognize(st, Object.assign({ nominal: 1.5, labels: [] }, opt)); return r.scene.atoms.length ? Scene.canonical(R, r.scene) : null; } catch (err) { return null; } };
      const a = read({}), b = read({ symbol });
      out.n += 1; if (a === want) out.builtin += 1; if (b === want) out.templates += 1;
      if (e.flagged) { out.flagged += 1; if (b === want) out.flaggedRead += 1; }
      if (a !== want && b === want) out.gained.push(f + '#' + e.n);
      if (a === want && b !== want) out.lost.push(f + '#' + e.n);
      if (verbose && b !== want) console.log(f + '#' + e.n, e.asked, '=>', b);
    }
  }
  return out;
}
if (require.main === module) run(process.argv.includes('-v')).then((o) => {
  console.log('drawings with a structure asked: ' + o.n);
  console.log('read as asked, recognizer alone: ' + o.builtin + '; with the letter templates: ' + o.templates + ' (gained ' + o.gained.length + ', lost ' + o.lost.length + ')');
  console.log('marked incorrect by the person: ' + o.flagged + ', of which now read as asked: ' + o.flaggedRead);
});
module.exports = { run };
