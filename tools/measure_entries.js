// Drawings recorded by the drawing page (test/fixtures/draw_*.json) read whole, offline: by the recognizer alone and
// with the letter templates of the page (data/letter_templates.json, decision 150), as draw.html reads them
// (Letters.own, Letters.readDrawing). Reports read as asked, gained and lost, per fixture. The H templates come from drawings of these fixtures and
// the limit and the guard were chosen on the fixture of 2026-12-11: its figures are tuning figures.
// Marks of the person: up to page 0.16.0 `flagged` (the reading is incorrect; a miss without it is undetermined); from
// page 0.17.0 (decision 166) `shouldRead: false` (the drawing is the person's own mistake): such a drawing is not the
// structure asked and is left out of the counts; a miss without it counts as an error of the reader.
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
  const out = [];
  for (const f of fs.readdirSync(dir).filter((x) => /^draw_.*\.json$/.test(x)).sort()) {
    const o = { file: f, n: 0, builtin: 0, templates: 0, gained: [], lost: [], flagged: 0, flaggedRead: 0, mistakes: 0, page: 0 };
    out.push(o);
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).entries) {
      if (!e.asked) continue;
      if (e.shouldRead === false) { o.mistakes += 1; continue; }
      const st = e.strokes.map((s) => s.map((p) => ({ x: p[0], y: p[1] })));
      const want = Scene.canonicalSmiles(R, e.asked);
      const read = (opt, whole) => { try { const r = (whole ? Letters.readDrawing(Recognize, st, Object.assign({ nominal: 1.5, labels: [] }, opt)) : Recognize.recognize(st, Object.assign({ nominal: 1.5, labels: [] }, opt))); return r.scene.atoms.length ? Scene.canonical(R, r.scene) : null; } catch (err) { return null; } };
      const a = read({}, false), b = read({ symbol }, true);
      o.n += 1; if (a === want) o.builtin += 1; if (b === want) o.templates += 1;
      if (e.read && Scene.canonicalSmiles(R, e.read) === want) o.page += 1;
      if (e.flagged) { o.flagged += 1; if (b === want) o.flaggedRead += 1; }
      if (a !== want && b === want) o.gained.push(e.n);
      if (a === want && b !== want) o.lost.push(e.n);
      if (verbose && b !== want) console.log(f + '#' + e.n, e.flagged ? 'W' : '-', e.asked, '=>', b);
    }
  }
  return out;
}
if (require.main === module) run(process.argv.includes('-v')).then((all) => {
  for (const o of all) {
    console.log(o.file + ': drawings with a structure asked ' + o.n + '; read as asked by the page when drawn ' + o.page);
    console.log('  recognizer alone ' + o.builtin + '; page of today (templates, circled charges) ' + o.templates + ' (gained ' + o.gained.length + ', lost ' + o.lost.length + ')');
    console.log('  marked incorrect by the person ' + o.flagged + ', of which now read as asked ' + o.flaggedRead + '; marked as their own mistake (left out) ' + o.mistakes);
  }
});
module.exports = { run };
