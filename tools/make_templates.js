// Letter templates of the drawing page (decision 150): data/letter_templates.json, read by draw.html, where they
// read the symbol of a label through the option `symbol` of Recognize.recognize (src/letters.js).
// Sources: the letter fixtures (test/fixtures/letters_*.json; the first PER letters per fixture and symbol, written
// without hydrogens) and, for H, the letters H of the drawings of the draw fixtures listed in H_FROM that
// recognizer reads as the structure asked. Every way of writing a symbol is kept (decision 136).
// Run: node tools/make_templates.js [--check]   (--check: the file is the one this tool builds)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const Recognize = require('../src/recognize.js');
const Scene = require('../src/scene.js');
const Letters = require('../src/letters.js');
const PER = 20;
// draw fixtures whose letters H are templates; the other draw fixtures stay held-out for the templates (decision 154)
const H_FROM = ['draw_2026-12-11.json'];
const OUT = path.join(root, 'data', 'letter_templates.json');

async function build() {
  const R = await require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
  const dir = path.join(root, 'test', 'fixtures');
  const files = fs.readdirSync(dir).sort();
  const templates = [], counts = {};
  const add = (el, strokes) => {
    templates.push({ el, pts: Letters.normalize(strokes).map((q) => q.map((v) => Math.round(v * 1e5) / 1e5)) });
    counts[el] = (counts[el] || 0) + 1;
  };
  for (const f of files.filter((x) => /^letters_.*\.json$/.test(x))) {
    const seen = {};
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).letters) {
      if (e.hydrogens) continue;
      seen[e.element] = (seen[e.element] || 0) + 1;
      if (seen[e.element] > PER) continue;
      add(e.element, e.strokes.slice(e.letter.start, e.letter.start + e.letter.length));
    }
  }
  for (const f of files.filter((x) => H_FROM.includes(x))) {
    for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).entries) {
      const st = e.strokes.map((s) => s.map((p) => ({ x: p[0], y: p[1] })));
      let r = null;
      try { r = Recognize.recognize(st, { nominal: 1.5, labels: [] }); } catch (err) { continue; }
      if (!r.scene.atoms.length || Scene.canonical(R, r.scene) !== Scene.canonicalSmiles(R, e.asked)) continue;
      for (const l of r.labels) if (l.el === 'H' && !l.h && !l.sign) add('H', l.ink.map((i) => e.strokes[i]));
    }
  }
  return { note: 'Built by tools/make_templates.js; never by hand. pts: points [x, y, dx, dy] of Letters.normalize.', letters: Letters.VERSION, recognizer: Recognize.VERSION, per: PER, counts, templates };
}

if (require.main === module) {
  build().then((data) => {
    const text = JSON.stringify(data) + '\n';
    if (process.argv.includes('--check')) {
      const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text;
      console.log(same ? 'data/letter_templates.json is up to date' : 'data/letter_templates.json differs from the build');
      process.exit(same ? 0 : 1);
    }
    fs.writeFileSync(OUT, text);
    console.log(data.templates.length + ' templates: ' + Object.entries(data.counts).map(([k, v]) => k + ' ' + v).join(', '));
  });
}
module.exports = { build };
