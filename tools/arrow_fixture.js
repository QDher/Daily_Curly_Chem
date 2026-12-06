// Fixture of people's arrows (decision 119, 2026-12-06): what test/fixtures/drawings_*.json are for the recognizer,
// for the readings of arrows (src/readings.js). One entry = one arrow entry of a person in which a reading was
// accepted: the structure shown, the stroke points of the arrows, and the reading the tester accepted. A readings
// version is scored, per entry, by the rank it gives that reading (1 = shown first; 0 = not offered).
//
// Build:   node tools/arrow_fixture.js <entries file or Worker export> --out test/fixtures/arrows_<date>.json
//          [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--note TEXT]
//   Keeps the arrow entries of people with an accepted reading whose accepted arrows give the stored structure with
//   src/arrows.js. Written: stroke points rounded to 0.001, the structure shown, the pointer type of most strokes,
//   the task, the versions that recorded the entry and the rank the tester accepted. Not written: timing, pressure,
//   tester label, session, seconds, free text. Entries of Claude Code sessions and of agent testers are left out.
//   Real strokes enter the repository only with the agreement of the persons who drew them (CLAUDE.md).
// Update:  node tools/arrow_fixture.js [fixture ...] [--write]
//   Reads every entry again with the current readings and prints the entries whose rank changed; --write stores the
//   new ranks (reads) and the readings version, after an intended change of src/readings.js.
'use strict';
const fs = require('fs');
const path = require('path');
const Arrows = require('../src/arrows.js');
const Readings = require('../src/readings.js');

const DIR = path.join(__dirname, '..', 'test', 'fixtures');
const r3 = (v) => Math.round(v * 1000) / 1000;
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
// labels that are never tester data: Claude Code sessions, and the agent testers (code 'agent-<name>')
const SESSION_LABEL = '93cd24ee';

const fixtures = () => fs.readdirSync(DIR).filter((f) => /^arrows_.*\.json$/.test(f)).sort().map((f) => path.join(DIR, f));
const strokesOf = (e) => e.strokes.map((st) => { const pts = st.map((p) => ({ x: p[0], y: p[1] })); return { start: pts[0], end: pts[pts.length - 1], points: pts }; });

// Rank of the accepted reading among the readings of `lib` (a build of src/readings.js): 1-based, 0 when it is not
// offered. The accepted reading is the structure its arrows give on the scene shown, atom by atom (signature).
function rankOf(e, lib) {
  const L = lib || Readings;
  const want = Arrows.apply(e.scene, e.accepted.arrows);
  if (!want.ok) return { rank: 0, n: 0 };
  const sig = L.signature(want.scene);
  const out = L.read(e.scene, strokesOf(e));
  return { rank: out.readings.findIndex((r) => L.signature(r.scene) === sig) + 1, n: out.readings.length };
}

// Counts of one fixture with the current readings: { n, first, three, absent, byPointer: { pen: [first, n] } }
function score(doc, lib) {
  const s = { n: 0, first: 0, three: 0, absent: 0, byPointer: {}, recordedFirst: 0 };
  for (const e of doc.arrows) {
    const r = rankOf(e, lib);
    s.n += 1;
    if (r.rank === 1) s.first += 1;
    if (r.rank >= 1 && r.rank <= 3) s.three += 1;
    if (!r.rank) s.absent += 1;
    if (e.recorded.rank === 1) s.recordedFirst += 1;
    const p = s.byPointer[e.pointer || 'unknown'] || (s.byPointer[e.pointer || 'unknown'] = [0, 0]);
    p[0] += r.rank === 1 ? 1 : 0; p[1] += 1;
  }
  return s;
}

async function build(file, out) {
  const initRDKit = require('@rdkit/rdkit');
  const Scene = require('../src/scene.js');
  const { agentLabels } = (() => {
    try { const t = require('./agent_testers.json'); const { labelOf } = require('./agent_tester.js'); return { agentLabels: Object.keys(t.testers).map(labelOf) }; } catch (e) { return { agentLabels: [] }; }
  })();
  const R = await initRDKit({ locateFile: (f) => path.join(path.dirname(require.resolve('@rdkit/rdkit')), f) });
  const err = process.stderr.write;
  const smi = (scene) => { process.stderr.write = () => true; let s = null; try { s = Scene.canonical(R, scene); } catch (e) { /* not a structure */ } process.stderr.write = err; return s; };
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const rows = Array.isArray(doc) ? doc.map((r) => (r && r.payload ? { e: typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload, at: String(r.created_at || '').slice(0, 10), who: r.visitor } : { e: r, at: '', who: r && r.tester }))
    : (doc.entries || []).map((e) => ({ e, at: String(doc.saved || '').slice(0, 10), who: doc.tester || e.tester }));
  const from = arg('--from') || '', to = arg('--to') || '9999';
  const count = { arrows: 0, kept: 0, noAccepted: 0, notReproduced: 0, notPeople: 0, outside: 0 };
  const arrows = [];
  let last = '';
  for (const { e, at, who } of rows) {
    if (!e || e.kind !== 'arrows') continue;
    count.arrows += 1;
    if (who === SESSION_LABEL || agentLabels.includes(who)) { count.notPeople += 1; continue; }
    if (at && (at < from || at > to)) { count.outside += 1; continue; }
    if (!Number.isInteger(e.accepted) || !e.readings || !e.readings[e.accepted]) { count.noAccepted += 1; continue; }
    const acc = e.readings[e.accepted];
    const res = Arrows.apply(e.scene, acc.arrows);
    if (!res.ok || smi(res.scene) !== acc.smiles) { count.notReproduced += 1; continue; }
    const ptr = {};
    for (const st of e.strokes) ptr[st.pointerType || 'unknown'] = (ptr[st.pointerType || 'unknown'] || 0) + 1;
    const entry = {
      n: arrows.length + 1,
      task: e.step || null,
      pointer: Object.keys(ptr).sort((a, b) => ptr[b] - ptr[a])[0] || 'unknown',
      recorded: { readings: (e.versions || {}).readings || null, page: (e.versions || {}).page || null, rank: e.accepted + 1, offered: e.readings.length },
      scene: {
        atoms: e.scene.atoms.map((a) => ({ id: a.id, el: a.el, q: a.q || 0, h: a.h || 0, x: r3(a.x), y: r3(a.y) })),
        bonds: e.scene.bonds.map((b) => ({ id: b.id, a: b.a, b: b.b, order: b.order })),
      },
      strokes: e.strokes.map((st) => st.points.map((p) => [r3(p.x), r3(p.y)])),
      accepted: { smiles: acc.smiles, arrows: acc.arrows },
    };
    entry.reads = rankOf(entry);
    arrows.push(entry);
    count.kept += 1;
    if (at > last) last = at;
  }
  const fixture = {
    note: (arg('--note') || 'Arrow entries of people with an accepted reading.') + ' Stroke points only, rounded to 0.001, the structure shown, the pointer type of most strokes, the task, the versions that recorded the entry and the rank of the reading the tester accepted (recorded); no timing, pressure, tester label or free text. accepted: the reading the tester accepted (its arrows and structure). reads: its rank among the readings of the version named in "readings" (1 = shown first, 0 = not offered) and their number. Rebuild reads with node tools/arrow_fixture.js <this file> --write.',
    readings: Readings.VERSION,
    arrows,
  };
  fs.writeFileSync(out, JSON.stringify(fixture));
  const s = score(fixture);
  console.log('arrow entries ' + count.arrows + ': kept ' + count.kept + '; no accepted reading ' + count.noAccepted + '; accepted arrows not reproduced ' + count.notReproduced + '; not of people ' + count.notPeople + '; outside the dates ' + count.outside);
  console.log('accepted reading first: recorded ' + s.recordedFirst + '/' + s.n + '; readings ' + Readings.VERSION + ' ' + s.first + '/' + s.n + ' (within three ' + s.three + ', not offered ' + s.absent + ')');
  console.log('written: ' + out + ' (' + Math.round(fs.statSync(out).size / 1024) + ' kB)');
}

function update(files, write) {
  for (const f of files) {
    const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
    let changed = 0;
    for (const e of doc.arrows) {
      const r = rankOf(e);
      if (r.rank !== e.reads.rank || r.n !== e.reads.n) {
        changed += 1;
        console.log(String(e.n).padStart(3) + ' ' + String(e.task).padEnd(15) + 'rank ' + e.reads.rank + ' of ' + e.reads.n + ' -> ' + r.rank + ' of ' + r.n + (r.rank === 1 && e.reads.rank !== 1 ? '  GAINED' : e.reads.rank === 1 && r.rank !== 1 ? '  LOST' : ''));
      }
      if (write) e.reads = r;
    }
    const s = score(doc);
    console.log(path.basename(f) + ': accepted reading first ' + s.first + '/' + s.n + ', within three ' + s.three + ', not offered ' + s.absent + '; entries changed ' + changed + '; readings ' + Readings.VERSION + ' (fixture: ' + doc.readings + ')');
    if (write) { doc.readings = Readings.VERSION; fs.writeFileSync(f, JSON.stringify(doc)); console.log('fixture updated'); }
  }
}

module.exports = { rankOf, score, fixtures, strokesOf };

if (require.main === module) {
  const out = arg('--out');
  const named = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !['--out', '--from', '--to', '--note'].includes(all[i - 1]));
  if (out) {
    if (!named.length) { console.log('usage: node tools/arrow_fixture.js <entries file or Worker export> --out test/fixtures/arrows_<date>.json [--from DATE] [--to DATE] [--note TEXT]'); process.exit(2); }
    build(named[0], out).catch((e) => { console.error(e); process.exit(1); });
  } else {
    const files = named.length ? named : fixtures();
    if (!files.length) { console.log('no fixture test/fixtures/arrows_*.json'); process.exit(0); }
    update(files, process.argv.includes('--write'));
  }
}
