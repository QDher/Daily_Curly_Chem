// Files of a structure for other programs (draw.html, decision 143): ChemDraw (CDXML) from a molfile.
// No dependency; runs in Node and in the page. The molfile (V2000) comes from RDKit, with 2D coordinates.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Export = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const VERSION = '0.3.0';
const Z = { H: 1, B: 5, C: 6, N: 7, O: 8, F: 9, Si: 14, P: 15, S: 16, Cl: 17, Br: 35, I: 53 };
const CHARGE = { 1: 3, 2: 2, 3: 1, 5: -1, 6: -2, 7: -3 }; // charge field of a V2000 atom line

// { atoms: [{ el, x, y, q }], bonds: [{ a, b, order }] } (a, b: indices from 0), or null
function parseMolfile(text) {
  const lines = String(text).split(/\r?\n/);
  const c = lines[3];
  if (!c || !/V2000/.test(c)) return null;
  const na = parseInt(c.slice(0, 3), 10), nb = parseInt(c.slice(3, 6), 10);
  const atoms = [], bonds = [];
  for (let i = 0; i < na; i++) {
    const l = lines[4 + i];
    atoms.push({ x: parseFloat(l.slice(0, 10)), y: parseFloat(l.slice(10, 20)), el: l.slice(31, 34).trim(), q: CHARGE[parseInt(l.slice(36, 39), 10)] || 0 });
  }
  for (let i = 0; i < nb; i++) {
    const l = lines[4 + na + i];
    bonds.push({ a: parseInt(l.slice(0, 3), 10) - 1, b: parseInt(l.slice(3, 6), 10) - 1, order: parseInt(l.slice(6, 9), 10) });
  }
  for (const l of lines.slice(4 + na + nb)) {
    if (!/^M  CHG/.test(l)) continue;
    const f = l.trim().split(/\s+/);
    for (let k = 3; k + 1 < f.length; k += 2) atoms[parseInt(f[k], 10) - 1].q = parseInt(f[k + 1], 10);
  }
  return { atoms, bonds };
}

// CDXML of one molecule: bond length 14.4 points (the ACS document setting), y down, as ChemDraw writes it.
// hydrogens (optional): the number of hydrogens of each atom, in the order of the molfile; written for every atom
// other than a neutral carbon, so that the valence is the one drawn.
function cdxml(molfile, hydrogens) {
  const m = parseMolfile(molfile);
  if (!m || !m.atoms.length) return null;
  const hs = hydrogens && hydrogens.length === m.atoms.length ? hydrogens : null;
  const len = m.bonds.map((b) => Math.hypot(m.atoms[b.a].x - m.atoms[b.b].x, m.atoms[b.a].y - m.atoms[b.b].y)).sort((p, q) => p - q);
  const s = 14.4 / (len.length ? len[Math.floor(len.length / 2)] || 1.5 : 1.5);
  const x0 = Math.min(...m.atoms.map((a) => a.x)), y1 = Math.max(...m.atoms.map((a) => a.y));
  const f = (v) => (Math.round(v * 100) / 100).toFixed(2);
  const out = ['<?xml version="1.0" encoding="UTF-8" ?>', '<!DOCTYPE CDXML SYSTEM "http://www.cambridgesoft.com/xml/cdxml.dtd" >',
    '<CDXML CreationProgram="Daily Curly Chem" BondLength="14.4" LabelFont="3" LabelSize="10" LineWidth="0.6" BoldWidth="2" HashSpacing="2.5" MarginWidth="1.6" BondSpacing="18">',
    '<fonttable><font id="3" charset="iso-8859-1" name="Arial"/></fonttable>', '<page id="1">', '<fragment id="2">'];
  m.atoms.forEach((a, i) => {
    if (!Z[a.el]) throw new Error('element ' + a.el);
    out.push('<n id="' + (10 + i) + '" p="' + f(72 + (a.x - x0) * s) + ' ' + f(72 + (y1 - a.y) * s) + '"' + (a.el === 'C' ? '' : ' Element="' + Z[a.el] + '"') + (a.q ? ' Charge="' + a.q + '"' : '') + (hs && (a.el !== 'C' || a.q) ? ' NumHydrogens="' + hs[i] + '"' : '') + '/>');
  });
  m.bonds.forEach((b, i) => {
    out.push('<b id="' + (10 + m.atoms.length + i) + '" B="' + (10 + b.a) + '" E="' + (10 + b.b) + '"' + (b.order > 1 ? ' Order="' + b.order + '"' : '') + '/>');
  });
  out.push('</fragment>', '</page>', '</CDXML>');
  return out.join('\n') + '\n';
}

// The molfile with every hydrogen of an atom other than carbon as an atom with a bond (decision 145), so that a
// picture made from it shows O-H and N-H drawn out. The new atoms have no coordinates: lay the molecule out again.
function withHydrogens(molfile, hydrogens) {
  const lines = String(molfile).split(/\r?\n/);
  const c = lines[3];
  if (!c || !/V2000/.test(c)) return null;
  const na = parseInt(c.slice(0, 3), 10), nb = parseInt(c.slice(3, 6), 10);
  const atoms = lines.slice(4, 4 + na), bonds = lines.slice(4 + na, 4 + na + nb), rest = lines.slice(4 + na + nb);
  const pad = (v) => String(v).padStart(3);
  let n = na;
  atoms.forEach((l, i) => {
    if (l.slice(31, 34).trim() === 'C') return;
    for (let k = 0; k < (hydrogens[i] || 0); k++) {
      n += 1;
      atoms.push('    0.0000    0.0000    0.0000 H   0  0  0  0  0  0  0  0  0  0  0  0');
      bonds.push(pad(i + 1) + pad(n) + '  1  0');
    }
  });
  if (n > 999 || bonds.length > 999) return null;
  lines[3] = pad(n) + pad(bonds.length) + c.slice(6);
  return lines.slice(0, 4).concat(atoms, bonds, rest).join('\n');
}

// The molfile without the mark "either" on a double bond (stereo field 3, which RDKit writes for a double bond whose
// E/Z geometry is not given and which is drawn as a crossed bond): a double bond is plain (user, 2026-12-12).
function plainDouble(molfile) {
  const lines = String(molfile).split(/\r?\n/);
  const c = lines[3];
  if (!c || !/V2000/.test(c)) return molfile;
  const na = parseInt(c.slice(0, 3), 10), nb = parseInt(c.slice(3, 6), 10);
  for (let i = 4 + na; i < 4 + na + nb; i++) {
    const l = lines[i];
    if (parseInt(l.slice(6, 9), 10) === 2 && parseInt(l.slice(9, 12), 10) === 3) lines[i] = l.slice(0, 9) + '  0' + l.slice(12);
  }
  return lines.join('\n');
}

// The hydrogens of each atom from the JSON of an RDKit molecule (mol.get_json(), CommonChem), in atom order.
function hydrogensOf(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  const mol = d.molecules[0], def = (d.defaults && d.defaults.atom) || {};
  return mol.atoms.map((a) => (a.impHs !== undefined ? a.impHs : def.impHs || 0));
}

return { VERSION, parseMolfile, cdxml, hydrogensOf, withHydrogens, plainDouble };
});
