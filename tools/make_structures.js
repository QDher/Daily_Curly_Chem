// Structures of past problems of the two daily sites for the drawing page (draw.html, decision 143): the substrate,
// the product and the first form of every intermediate, as SMILES without stereo marks.
//   node tools/make_structures.js <problems.json or archive.json.gz of a site> ... [--out data/draw_structures.json]
// Kept: one molecule, 4 to 22 atoms other than hydrogen, only the elements the page reads (C, H, O, N, S, P, F, Cl,
// Br, I, B, Si), a layout without overlap, and a structure that src/scene.js can hold. Each structure once, by its
// canonical SMILES; sorted by size. No text of a problem is written: the size and the site only.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const Scene = require('../src/scene.js');
const ELEMENTS = new Set(['C', 'H', 'O', 'N', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si']);
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const quiet = (fn) => { const w = process.stderr.write; process.stderr.write = () => true; try { return fn(); } catch (e) { return null; } finally { process.stderr.write = w; } };

require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
  const files = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--out');
  const out = arg('--out') || path.join(__dirname, '..', 'data', 'draw_structures.json');
  const seen = new Map();
  let read = 0;
  for (const f of files) {
    const raw = fs.readFileSync(f);
    const doc = JSON.parse(/\.gz$/.test(f) ? zlib.gunzipSync(raw) : raw);
    const site = /name-reaction/i.test(path.resolve(f)) ? 'namerxn' : 'onepot';
    for (const set of doc.sets || []) for (const p of set.problems || []) {
      const list = [p.substrate && p.substrate.smiles, p.product && p.product.smiles];
      for (const st of p.steps || []) for (const im of st.intermediates || []) list.push((im.forms || [])[0]);
      for (const smi of list) {
        if (!smi || smi.includes('.')) continue;
        read += 1;
        const flat = smi.replace(/[\/\\]/g, '').replace(/@+/g, '');
        const sc = quiet(() => Scene.fromSmiles(R, flat));
        if (!sc || sc.atoms.length < 4 || sc.atoms.length > 22) continue;
        if (!sc.atoms.every((a) => ELEMENTS.has(a.el))) continue;
        const o = Scene.overlaps(sc);
        if (o.crossings.length || o.near.length) continue;
        const key = quiet(() => Scene.canonical(R, sc));
        if (!key || seen.has(key) || /\[(C|c|CH|CH2|CH3|N|NH|O|S)\]/.test(key)) continue; // no radical, no carbene
        const letters = sc.atoms.filter((a) => a.el !== 'C').length;
        seen.set(key, { smiles: key, atoms: sc.atoms.length, letters, charged: sc.atoms.some((a) => a.q), site });
      }
    }
  }
  const structures = [...seen.values()].sort((a, b) => a.atoms - b.atoms || a.smiles.localeCompare(b.smiles));
  fs.writeFileSync(out, JSON.stringify({ note: 'Structures of past problems of the two daily sites (substrates, products, first forms of intermediates), without stereo marks, for draw.html. Written by tools/make_structures.js; do not edit by hand.', structures }));
  console.log('structures read ' + read + ', kept ' + structures.length + ' (charged ' + structures.filter((s) => s.charged).length + '); written ' + out);
}).catch((e) => { console.error(e); process.exit(1); });
