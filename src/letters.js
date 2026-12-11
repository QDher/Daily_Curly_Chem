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
const VERSION = '0.3.0';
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

// Charges written in a circle (writing rule 1, decision 152): a closed round stroke smaller than 0.9 bond length L
// that holds one straight stroke (a minus) or two straight strokes that cross (a plus), and nothing else. strokes:
// [[{x, y}, ...], ...]. Returns [{ q, x, y, idx: [indices of the circle and of the strokes inside] }]. A circle that
// holds nothing is not a sign (it is a letter O), and a circle that holds anything else is left to the recognizer.
function circled(strokes, L) {
  const box = (st) => { const xs = st.map((q) => q.x), ys = st.map((q) => q.y); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return { x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, diag: Math.hypot(x1 - x0, y1 - y0) }; };
  const len = (st) => st.reduce((t, q, i) => (i ? t + Math.hypot(q.x - st[i - 1].x, q.y - st[i - 1].y) : 0), 0);
  const chord = (st) => Math.hypot(st[st.length - 1].x - st[0].x, st[st.length - 1].y - st[0].y);
  const out = [], taken = new Set();
  strokes.forEach((c, i) => {
    if (c.length < 8) return;
    const b = box(c), path = len(c);
    if (!(b.diag > 0.15 * L && b.diag < 0.9 * L)) return;
    if (Math.min(b.w, b.h) < 0.6 * Math.max(b.w, b.h)) return;                 // round, not a flat loop
    if (chord(c) > 0.35 * b.diag) return;                                      // closed
    if (path < 1.8 * b.diag || path > 3.4 * b.diag) return;                    // once around (a circle: 2.2)
    const m = 0.1 * b.diag, inside = [];
    let other = false;
    strokes.forEach((st, j) => {
      if (j === i || other) return;
      const n = st.filter((q) => q.x >= b.x0 - m && q.x <= b.x1 + m && q.y >= b.y0 - m && q.y <= b.y1 + m).length;
      if (n === st.length) inside.push(j); else if (n > 0.2 * st.length) other = true;   // a stroke that crosses the circle
    });
    if (other || !inside.length || inside.length > 2 || inside.some((j) => taken.has(j))) return;
    if (inside.some((j) => strokes[j].length > 1 && len(strokes[j]) > 1.3 * chord(strokes[j]) + 1e-9)) return;   // straight strokes only
    if (inside.some((j) => box(strokes[j]).diag < 0.2 * b.diag)) return;       // a dot is not a bar
    let q = -1;
    if (inside.length === 2) {
      const [u, v] = inside.map((j) => strokes[j]);
      const du = [u[u.length - 1].x - u[0].x, u[u.length - 1].y - u[0].y], dv = [v[v.length - 1].x - v[0].x, v[v.length - 1].y - v[0].y];
      const cos = Math.abs(du[0] * dv[0] + du[1] * dv[1]) / ((Math.hypot(du[0], du[1]) || 1) * (Math.hypot(dv[0], dv[1]) || 1));
      if (cos > 0.6) return;                                                   // two bars that do not cross: not a plus
      q = 1;
    }
    [i].concat(inside).forEach((j) => taken.add(j));
    out.push({ q, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, idx: [i].concat(inside) });
  });
  return out;
}

// A drawing read with its circled charges: the drawing is read once for its bond length, the circled signs are taken
// out and given to the recognizer as charges at their place (as a charge entered without handwriting), and the
// indices of the strokes in the result are those of the drawing given. Returns the result of Recognize.recognize with
// `circled` ([{ q, idx }]); without a circled sign it is the first reading.
function readDrawing(Recognize, strokes, opt) {
  const first = Recognize.recognize(strokes, opt);
  const signs = first && first.L ? circled(strokes, first.L) : [];
  if (!signs.length) return Object.assign(first, { circled: [] });
  const out = new Set([].concat(...signs.map((g) => g.idx)));
  const keep = strokes.map((_, i) => i).filter((i) => !out.has(i));
  const labels = (opt.labels || []).concat(signs.map((g) => ({ el: null, q: g.q, x: g.x, y: g.y })));
  const r = Recognize.recognize(keep.map((i) => strokes[i]), Object.assign({}, opt, { labels }));
  r.labels = r.labels.map((l) => Object.assign({}, l, { ink: (l.ink || []).map((i) => keep[i]) }));
  if (r.bondInk) { const b = strokes.map(() => false); r.bondInk.forEach((v, i) => { b[keep[i]] = v; }); r.bondInk = b; }
  return Object.assign(r, { circled: signs.map((g) => ({ q: g.q, idx: g.idx })) });
}

return { VERSION, P, MAX_D, fromPoints, normalize, distance, read, own, circled, readDrawing };
});
