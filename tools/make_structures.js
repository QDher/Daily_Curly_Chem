// Structures of past problems of the two daily sites for the drawing page (draw.html, decision 143): the substrate,
// the product, every form of every intermediate and the reagents drawn, as SMILES without stereo marks; each
// molecule of a structure with several is taken alone. No radical (user, 2026-12-12).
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
      // every structure of the problem: substrate, product, every form of every intermediate, reagents drawn
      // (any field `smiles` or `forms` of the steps); each molecule of a structure with several is taken alone
      const found = [p.substrate && p.substrate.smiles, p.product && p.product.smiles];
      const walk = (o) => {
        if (Array.isArray(o)) o.forEach(walk);
        else if (o && typeof o === 'object') for (const k of Object.keys(o)) {
          if (k === 'smiles' && typeof o[k] === 'string') found.push(o[k]);
          else if (k === 'forms' && Array.isArray(o[k])) found.push(...o[k].filter((x) => typeof x === 'string'));
          else walk(o[k]);
        }
      };
      walk(p.steps || []);
      const list = [].concat(...found.filter(Boolean).map((x) => x.split('.')));
      for (const smi of list) {
        if (!smi) continue;
        read += 1;
        const flat = smi.replace(/[\/\\]/g, '').replace(/@+/g, '');
        const sc = quiet(() => Scene.fromSmiles(R, flat));
        if (!sc || sc.atoms.length < 4 || sc.atoms.length > 22) continue;
        if (!sc.atoms.every((a) => ELEMENTS.has(a.el))) continue;
        const o = Scene.overlaps(sc);
        if (o.crossings.length || o.near.length) continue;
        const key = quiet(() => Scene.canonical(R, sc));
        if (!key || seen.has(key) || /\[(C|c|CH|CH2|CH3|N|NH|O|S)\]/.test(key)) continue; // no carbene, no open valence
        if (quiet(() => { const m = R.get_mol(key); try { return JSON.parse(m.get_json()).molecules[0].atoms.filter((x) => x.nRad).length; } finally { m.delete(); } }) !== 0) continue; // no radical (user, 2026-12-12)
        const letters = sc.atoms.filter((a) => a.el !== 'C').length;
        const els = [...new Set(sc.atoms.filter((a) => a.el !== 'C' && a.el !== 'H').map((a) => a.el))].sort();
        seen.set(key, { smiles: key, atoms: sc.atoms.length, letters, els, charged: sc.atoms.some((a) => a.q), site });
      }
    }
  }
  const structures = [...seen.values()].sort((a, b) => a.atoms - b.atoms || a.smiles.localeCompare(b.smiles));
  fs.writeFileSync(out, JSON.stringify({ note: 'Structures of past problems of the two daily sites (substrates, products, forms of intermediates, reagents drawn; one molecule each, no radical), without stereo marks, for draw.html. els: the elements other than carbon. Written by tools/make_structures.js; do not edit by hand.', structures }));
  const count = (f) => structures.filter(f).length;
  console.log('with ' + ['N', 'O', 'S', 'P', 'F', 'Cl', 'Br', 'I', 'B', 'Si'].map((e) => e + ' ' + count((s) => s.els.includes(e))).join(', '));
  console.log('different elements other than carbon: ' + [0, 1, 2, 3, 4].map((k) => k + (k === 4 ? '+' : '') + ': ' + count((s) => (k === 4 ? s.els.length >= 4 : s.els.length === k))).join(', '));
  console.log('structures read ' + read + ', kept ' + structures.length + ' (charged ' + structures.filter((s) => s.charged).length + '); written ' + out);
}).catch((e) => { console.error(e); process.exit(1); });
