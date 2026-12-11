// Letter reader made of people's letters (decision 142; path 5 of decision 138): a letter, as the strokes of one
// symbol, is compared as a cloud of points with the letters kept as templates and gets the symbol of the nearest.
// Nothing depends on the number or the order of the strokes: every way of writing a symbol is a template of it
// (decision 136). No dependency; runs in Node (tools/letter_reader.js, the measure) and in a page (draw.html).
// Strokes are [[[x, y], ...], ...]; fromPoints turns [[{x, y}, ...], ...] into that form.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Letters = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const VERSION = '0.2.0';
// n points per letter; k nearest templates that vote; dir: weight of the stroke direction; aspect: the shape of the
// box is kept. Chosen on the letters to fit of the fixtures (node tools/letter_reader.js --choose).
const P = { n: 32, k: 1, dir: 2, aspect: true };
const fromPoints = (strokes) => strokes.map((st) => st.map((q) => [q.x, q.y]));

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

// The option `symbol` of Recognize.recognize made of templates (decision 150): the strokes of a label, signs and
// hydrogens set aside, get the symbol of the nearest template when it is nearer than max. A letter that the built-in
// shapes read as H stays theirs (few templates of H; without this an H drawn with its bond is read as N or P).
// Farther than max: null, the built-in shapes read the letter.
const MAX_D = 0.19;
function own(templates, Recognize, max) {
  const lim = max === undefined ? MAX_D : max;
  return (strokes) => {
    if (!templates || !templates.length) return null;
    try { const b = Recognize.readLabel(strokes); if (b && b.el === 'H') return null; } catch (e) { /* the templates read it */ }
    const r = read(templates, normalize(fromPoints(strokes)));
    return r && r.d <= lim ? { el: r.el, d: r.d } : null;
  };
}

return { VERSION, P, MAX_D, fromPoints, normalize, distance, read, own };
});
