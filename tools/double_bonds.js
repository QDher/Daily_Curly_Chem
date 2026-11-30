// Where the two lines of a double bond lie (decision 81; docs/PLAN_LETTERS.md, "Double bonds to a letter"). Shared by
// tools/ink_stats.js (people) and tools/compare_ink.js (people and agent testers). For each double bond of a reading:
// the bond strokes running along it (points between 20 % and 80 % of the bond, within 0.35 L of the axis between its
// two atoms) are grouped by stroke; the two strokes with most points give the mean offsets d1, d2 of the two lines
// from the axis, in bond lengths L of the drawing.
// - bond to a letter (an end other than carbon), not in a ring: centring c = |d1 + d2| / (2 |d1 - d2|); 0 = the two
//   lines on either side of the axis, 0.5 = one line on the axis and the other beside it;
// - bond in a ring: the second line is the one of the two strokes that runs along the bond over the shorter length;
//   inside = it lies, with respect to the other line, on the side of the centre of the smallest ring (judged against
//   the other line, not the axis, which an imprecise drawing can place between the two lines).
// 0.2.0 (decision 85): every entry also has `ratio`, the length along the bond (inside the bond) of the shorter of the
// two lines over that of the longer one: the second line's length as people draw it.
// Atoms of the reading are in scene units (bond length 1.5) unless the drawing was made on a shown structure.
'use strict';

const VERSION = '0.2.0';

// atoms of the smallest ring through a bond (shortest other path between its ends, up to 8 atoms), or null
function ringOf(scene, bond) {
  const nb = new Map(scene.atoms.map((a) => [a.id, []]));
  for (const b of scene.bonds) if (b !== bond) { nb.get(b.a).push(b.b); nb.get(b.b).push(b.a); }
  const prev = new Map([[bond.a, null]]);
  let front = [bond.a];
  for (let depth = 0; depth < 8 && front.length; depth++) {
    const next = [];
    for (const id of front) for (const o of nb.get(id) || []) {
      if (prev.has(o)) continue;
      prev.set(o, id);
      if (o === bond.b) { const ring = []; for (let x = o; x !== null; x = prev.get(x)) ring.push(x); return ring; }
      next.push(o);
    }
    front = next;
  }
  return null;
}

// result: recognize() output; strokes: [[{x, y}]]; base: true when the drawing was made on a shown structure
function sides(result, strokes, base) {
  const out = [];
  if (!result || !result.L || !result.bondInk) return out;
  const L = result.L, k = base ? 1 : L / 1.5;
  const sc = result.scene;
  const at = new Map(sc.atoms.map((a) => [a.id, { x: a.x * k, y: a.y * k, el: a.el }]));
  for (const b of sc.bonds.filter((x) => x.order === 2)) {
    const A = at.get(b.a), B = at.get(b.b);
    const ring = ringOf(sc, b);
    const letter = A.el !== 'C' || B.el !== 'C';
    if (!ring && !letter) continue;
    const len = Math.hypot(B.x - A.x, B.y - A.y);
    if (len < 1e-9) continue;
    const ux = (B.x - A.x) / len, uy = (B.y - A.y) / len;
    const groups = new Map(); // stroke -> { d: offsets between 20 and 80 % of the bond, t: positions along it near the bond }
    strokes.forEach((st, i) => {
      if (!result.bondInk[i]) return;
      for (const p of st) {
        const t = ((p.x - A.x) * ux + (p.y - A.y) * uy) / len, d = ((p.x - A.x) * -uy + (p.y - A.y) * ux) / L;
        if (Math.abs(d) >= 0.35 || t < -0.2 || t > 1.2) continue;
        const gr = groups.get(i) || groups.set(i, { d: [], t: [] }).get(i);
        gr.t.push(t);
        if (t >= 0.2 && t <= 0.8) gr.d.push(d);
      }
    });
    const g = [...groups.values()].filter((v) => v.d.length >= 3).sort((x, y) => y.d.length - x.d.length).slice(0, 2);
    if (g.length < 2) continue;
    const [d1, d2] = g.map((v) => v.d.reduce((s, x) => s + x, 0) / v.d.length);
    const span = g.map((v) => Math.max(...v.t) - Math.min(...v.t));
    const inside = g.map((v) => Math.min(1, Math.max(...v.t)) - Math.max(0, Math.min(...v.t)));
    const ratio = Math.max(...inside) > 0 ? Math.round((1000 * Math.min(...inside)) / Math.max(...inside)) / 1000 : null;
    if (Math.abs(d1 - d2) < 0.03) continue;
    if (ring) {
      const cx = ring.reduce((s, id) => s + at.get(id).x, 0) / ring.length, cy = ring.reduce((s, id) => s + at.get(id).y, 0) / ring.length;
      const toCentre = (cx - A.x) * -uy + (cy - A.y) * ux;
      const [second, main] = span[0] < span[1] ? [d1, d2] : [d2, d1];
      out.push({ kind: 'ring', inside: Math.sign(second - main) === Math.sign(toCentre), d1, d2, ring: ring.length, ratio });
    } else {
      out.push({ kind: 'letter', c: Math.abs(d1 + d2) / (2 * Math.abs(d1 - d2)), d1, d2, el: A.el !== 'C' ? A.el : B.el, ratio });
    }
  }
  return out;
}

module.exports = { sides, ringOf, VERSION };
