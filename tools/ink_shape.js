// Corners and single C-C lines of a drawing as read (agent ink 0.14.0, decision 98). Shared by tools/ink_stats.js
// (people's profile), tools/compare_ink.js (agent testers against people) and test/test_agent.js. Before, the agent
// ink took a "wobble" (largest deviation of a whole stroke from its chord, end hooks included) and a "joint gap" (from a
// bond end to the nearest end of any other bond stroke, ends of second lines included); drawn as a bow along every line
// and as a gap at every corner, both came out larger than people's.
// - Corner: a carbon of the reading with two bonds or more. The main stroke of a bond is the bond stroke with most
//   points within 0.12 L of the bond axis between 10 % and 90 % of it (second lines lie further out). The corner is
//   drawn through when every pair of its bonds shares a main stroke; otherwise its gap is, over the main-stroke ends
//   within 0.5 L of the atom, the largest distance from such an end to the nearest point of another main stroke of the
//   atom's bonds, in bond lengths L.
// - Line: a single bond between two carbons, from its main stroke (points between -15 % and 115 % along it, within
//   0.3 L of the axis). bow: largest deviation from the chord between the line's points at 15 % and 85 %, over that
//   middle part; hook: the same for the parts before 15 % and after 85 %; turn: total turning of the middle part,
//   resampled every 0.04 L, in radians per bond length.
// Atoms of the reading are scaled by k (L / 1.5 for a drawing read alone, 1 for a drawing made on a shown structure).
'use strict';

const VERSION = '0.1.0';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const segD = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1e-12; const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
const polyD = (p, st) => { let m = Infinity; for (let i = 1; i < st.length; i++) m = Math.min(m, segD(p, st[i - 1], st[i])); return st.length === 1 ? dist(p, st[0]) : m; };

// strokes: [[{x, y}]]; r: recognize() output (scene, L, bondInk)
function shape(strokes, r, k) {
  const out = { corners: [], lines: [] };
  if (!r || !r.L || !r.bondInk) return out;
  const L = r.L;
  const at = new Map(r.scene.atoms.map((a) => [a.id, { id: a.id, el: a.el, x: a.x * k, y: a.y * k }]));
  const bonds = r.scene.bonds;
  const coord = (A, B, p) => { const len = dist(A, B) || 1e-9, ux = (B.x - A.x) / len, uy = (B.y - A.y) / len; return { t: ((p.x - A.x) * ux + (p.y - A.y) * uy) / len, d: ((p.x - A.x) * -uy + (p.y - A.y) * ux) / L }; };
  const mainOf = (b) => {
    const A = at.get(b.a), B = at.get(b.b);
    let best = -1, n = 0;
    strokes.forEach((s, i) => {
      if (!r.bondInk[i]) return;
      const c = s.filter((p) => { const q = coord(A, B, p); return q.t > 0.1 && q.t < 0.9 && Math.abs(q.d) < 0.12; }).length;
      if (c > n) { n = c; best = i; }
    });
    return n >= 3 ? best : -1;
  };
  const main = new Map(bonds.map((b) => [b, mainOf(b)]));
  for (const a of at.values()) {
    if (a.el !== 'C') continue;
    const mine = bonds.filter((b) => b.a === a.id || b.b === a.id);
    if (mine.length < 2 || mine.some((b) => main.get(b) < 0)) continue;
    const own = [...new Set(mine.map((b) => main.get(b)))];
    if (own.length === 1) { out.corners.push({ through: true, gap: 0 }); continue; }
    let g = 0;
    for (const si of own) {
      const s = strokes[si];
      for (const e of [s[0], s[s.length - 1]]) {
        if (dist(e, a) >= 0.5 * L) continue;
        const others = own.filter((x) => x !== si);
        g = Math.max(g, Math.min(...others.map((x) => polyD(e, strokes[x]))) / L);
      }
    }
    out.corners.push({ through: false, gap: g });
  }
  for (const b of bonds) {
    if (b.order !== 1) continue;
    const A = at.get(b.a), B = at.get(b.b);
    if (A.el !== 'C' || B.el !== 'C' || main.get(b) < 0) continue;
    const pts = strokes[main.get(b)].map((p) => coord(A, B, p)).filter((q) => q.t > -0.15 && q.t < 1.15 && Math.abs(q.d) < 0.3).sort((x, y) => x.t - y.t);
    if (pts.length < 4) continue;
    const dAt = (t) => { const i = pts.findIndex((q) => q.t >= t); if (i <= 0) return pts[Math.max(0, i)].d; const p = pts[i - 1], q = pts[i]; return p.d + ((q.d - p.d) * (t - p.t)) / ((q.t - p.t) || 1e-9); };
    const d15 = dAt(0.15), d85 = dAt(0.85);
    const chordD = (t) => d15 + ((d85 - d15) * (t - 0.15)) / 0.7;
    let bow = 0, hook = 0;
    for (const q of pts) { const dev = Math.abs(q.d - chordD(q.t)); if (q.t >= 0.15 && q.t <= 0.85) bow = Math.max(bow, dev); else hook = Math.max(hook, dev); }
    const sc = dist(A, B) / L;
    const rs = [];
    for (let t = 0.15; t <= 0.85 + 1e-9; t += 0.04 / sc) rs.push({ t, d: dAt(t) });
    let turn = 0;
    for (let i = 2; i < rs.length; i++) {
      const a1 = Math.atan2(rs[i - 1].d - rs[i - 2].d, (rs[i - 1].t - rs[i - 2].t) * sc), a2 = Math.atan2(rs[i].d - rs[i - 1].d, (rs[i].t - rs[i - 1].t) * sc);
      turn += Math.abs(a2 - a1);
    }
    out.lines.push({ bow, hook, turn: rs.length >= 3 ? turn / (0.7 * sc) : null });
  }
  return out;
}

module.exports = { VERSION, shape };
