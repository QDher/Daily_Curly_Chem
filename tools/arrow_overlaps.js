// Overlapping arrows in agent ink (board B33, user 2026-12-03: overlapping arrows are confusing to review). Draws the
// arrow tasks of the standard set (data/tasks.json, boundary attempts as in the tester runs) and of every daily set
// (data/daily/, attempts as in the daily runs) for the testers of the rotation, offline, and counts the attempts in
// which two arrows cross or run close to each other away from their ends: two points of two arrows closer than NEAR,
// both farther than ENDS from every end of the two arrows (arrows that meet at an end, where one arrow's electrons
// go on with the next, are not an overlap). Also counts arrows that cross a bond of the structure away from their
// ends (a bond line closer than 0.05 L to a point of the arrow, the bonds at its start and end excepted).
// Run: node tools/arrow_overlaps.js [--seeds N] [--testers a,b] [--list]
'use strict';
const fs = require('fs');
const path = require('path');
const Ink = require('./agent_ink.js');
const Tasks = require('../src/tasks.js');

const VERSION = '0.1.0';
const L = 1.5;
const NEAR = 0.15 * L;
const ENDS = 0.3 * L;
const repo = path.join(__dirname, '..');

const arg = (k, def) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : def; };

function segDist(p, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1e-12;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
  return Math.hypot(p.x - a.x - t * vx, p.y - a.y - t * vy);
}
// points of a stroke away from the ends of both strokes
function inner(st, ends) {
  return st.filter((q) => ends.every((e) => Math.hypot(q.x - e.x, q.y - e.y) > ENDS));
}
function overlapPair(a, b) {
  const ends = [a[0], a[a.length - 1], b[0], b[b.length - 1]];
  const pa = inner(a, ends), pb = inner(b, ends);
  for (const p of pa) for (let i = 1; i < pb.length; i++) if (segDist(p, pb[i - 1], pb[i]) < NEAR) return true;
  return false;
}
function overlaps(strokes) {
  for (let i = 0; i < strokes.length; i++) for (let j = i + 1; j < strokes.length; j++) if (overlapPair(strokes[i], strokes[j])) return true;
  return false;
}
function crossesBond(scene, st) {
  const A = new Map(scene.atoms.map((a) => [a.id, a]));
  const s0 = st[0], s1 = st[st.length - 1];
  for (const b of scene.bonds) {
    const p = A.get(b.a), q = A.get(b.b);
    if (segDist(s0, p, q) < 0.35 * L || segDist(s1, p, q) < 0.35 * L) continue; // a bond at its start or end
    if (st.some((x) => segDist(x, p, q) < 0.05 * L)) return true;
  }
  return false;
}

const skipped = [];
function steps(R) {
  const out = [];
  skipped.length = 0;
  const add = (set, t, boundary) => {
    const scene = Tasks.showHydrogens(Tasks.startScene(R, t), t.drawH);
    const ids = new Set(scene.atoms.map((a) => a.id));
    // hydrogens on carbon are drawn by the tester on the page (button H): steps that use one are left out offline
    const used = t.reference.flatMap((r) => [].concat(r.from.lp || r.from.bond || [], r.to.atom || r.to.bond || r.to.pair || []));
    if (!used.every((id) => ids.has(id))) { skipped.push(set + ' ' + t.id); return; }
    if (t.reference.length > 1) out.push({ set, id: t.id, scene, reference: t.reference, boundary });
  };
  for (const t of require(path.join(repo, 'data', 'tasks.json')).tasks) if (t.type === 'T1') add('standard', t, true);
  const dir = path.join(repo, 'data', 'daily');
  for (const f of fs.readdirSync(dir).filter((x) => /^\d{4}-\d\d-\d\d\.json$/.test(x)).sort()) {
    for (const t of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).tasks) if (t.type === 'T1') add(f.slice(0, 10), t, false);
  }
  return out;
}

function measure(R, opt = {}) {
  const seeds = opt.seeds || 50;
  const testers = opt.testers || Ink.TESTERS.rotation;
  const list = steps(R);
  const res = { version: VERSION, ink: Ink.VERSION, steps: list.length, skipped: skipped.slice(), attempts: 0, overlap: 0, arrows: 0, crossing: 0, perStep: {}, perTester: {} };
  for (const name of testers) {
    const w = Ink.writer(name);
    const pt = (res.perTester[name] = { attempts: 0, overlap: 0 });
    for (const s of list) {
      const key = s.set + ' ' + s.id;
      const ps = (res.perStep[key] = res.perStep[key] || { attempts: 0, overlap: 0 });
      for (let k = 0; k < seeds; k++) {
        const d = Ink.drawing(w, Ink.seedOf(name, 'overlaps', s.set, s.id, k));
        const out = Ink.arrows(d, s.scene, s.reference, { boundary: s.boundary });
        const o = overlaps(out.strokes);
        res.attempts += 1; pt.attempts += 1; ps.attempts += 1;
        if (o) { res.overlap += 1; pt.overlap += 1; ps.overlap += 1; }
        for (const st of out.strokes) { res.arrows += 1; if (crossesBond(s.scene, st)) res.crossing += 1; }
      }
    }
  }
  return res;
}

if (require.main === module) {
  require('@rdkit/rdkit')({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) }).then((R) => {
    const testers = arg('--testers') ? arg('--testers').split(',') : undefined;
    const r = measure(R, { seeds: Number(arg('--seeds', 50)), testers });
    const pc = (a, b) => (b ? ((100 * a) / b).toFixed(1) : '0.0') + ' %';
    console.log('arrow_overlaps ' + VERSION + ', ink ' + r.ink + ': ' + r.steps + ' arrow steps with two or more arrows (' + r.skipped.length + ' left out: a hydrogen on carbon drawn by the tester)');
    console.log('attempts with overlapping arrows: ' + r.overlap + ' of ' + r.attempts + ' (' + pc(r.overlap, r.attempts) + ')');
    console.log('arrows crossing a bond away from their ends: ' + r.crossing + ' of ' + r.arrows + ' (' + pc(r.crossing, r.arrows) + ')');
    for (const [k, v] of Object.entries(r.perTester)) console.log('  ' + k + ': ' + v.overlap + ' of ' + v.attempts + ' (' + pc(v.overlap, v.attempts) + ')');
    if (process.argv.includes('--list')) {
      for (const [k, v] of Object.entries(r.perStep).filter(([, v]) => v.overlap).sort((a, b) => b[1].overlap - a[1].overlap)) console.log('  ' + k + ': ' + v.overlap + ' of ' + v.attempts);
    }
  });
}

module.exports = { measure, overlaps, overlapPair, crossesBond, VERSION };
