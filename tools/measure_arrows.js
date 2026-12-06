// One table for a readings version on people's arrows (decision 119): the fixtures test/fixtures/arrows_*.json,
// each entry scored by the rank the readings give the reading its tester accepted (tools/arrow_fixture.js).
// Run: node tools/measure_arrows.js [--against <file of another build of src/readings.js>] [--list]
//   --against: the same entries read with that build too; prints the entries gained (accepted reading first now, not
//   with the other build) and lost. --list names them.
// Acceptance of a change of Readings.P or of the ranking (decision 119, as decision 92 for the recognizer): no entry
// of a tuning fixture loses its accepted reading at the first rank, and at least one entry of a held-out fixture
// gains it. A fixture stays held-out until a rule is found on it; then its entry in TUNED is set.
// Limit of the measure: the version that recorded an entry is favoured, since a tester often accepts the first
// reading shown when it is plausible; the rows are therefore split by the version that recorded the entries.
// Decision 126 (user, 2026-12-06): a rule that asks testers to draw in a certain way (the atom on the path of an
// arrow, decision 110) is not judged on entries drawn before the testers were told it. Such entries are printed but
// count neither for nor against the rule; told with readings 0.2.0: the path rule (page 0.15.0, 2026-12-03).
'use strict';
const fs = require('fs');
const path = require('path');
const Readings = require('../src/readings.js');
const { rankOf, fixtures } = require('./arrow_fixture.js');

// fixture -> first readings version tuned on it (null: none yet, held-out)
const TUNED = { 'arrows_2026-12-04.json': null };

const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const pct = (a, b) => (b ? a + '/' + b + ' (' + Math.round((100 * a) / b) + ' %)' : '–');

function rows(lib) {
  const out = [];
  for (const f of fixtures()) {
    const name = path.basename(f), doc = JSON.parse(fs.readFileSync(f, 'utf8'));
    const groups = new Map();
    for (const e of doc.arrows) { const k = e.recorded.readings || '?'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    for (const [version, list] of Array.from(groups.entries()).sort()) {
      const r = { set: name.replace(/\.json$/, '') + ', recorded with readings ' + version, role: TUNED[name] ? 'tuning' : 'held-out', n: list.length, first: 0, three: 0, absent: 0, recorded: 0, ptr: {}, ranks: [] };
      for (const e of list) {
        const k = rankOf(e, lib).rank;
        r.ranks.push([name, e.n, e.task, k]);
        if (k === 1) r.first += 1;
        if (k >= 1 && k <= 3) r.three += 1;
        if (!k) r.absent += 1;
        if (e.recorded.rank === 1) r.recorded += 1;
        const p = r.ptr[e.pointer || 'unknown'] || (r.ptr[e.pointer || 'unknown'] = [0, 0]);
        p[0] += k === 1 ? 1 : 0; p[1] += 1;
      }
      out.push(r);
    }
  }
  return out;
}

module.exports = { rows, TUNED };

if (require.main === module) {
  const now = rows(Readings);
  console.log('Readings ' + Readings.VERSION + ', ' + new Date().toISOString().slice(0, 10));
  console.log('| Set | Role | Entries | Accepted reading first | Within three | Not offered | First when recorded | By pointer |');
  console.log('|---|---|---|---|---|---|---|---|');
  for (const r of now) console.log('| ' + [r.set, r.role, r.n, pct(r.first, r.n), r.three, r.absent, r.recorded, Object.keys(r.ptr).sort().map((k) => k + ' ' + r.ptr[k][0] + '/' + r.ptr[k][1]).join(', ')].join(' | ') + ' |');
  if (!now.length) console.log('no fixture test/fixtures/arrows_*.json');
  const other = arg('--against');
  if (other) {
    const lib = require(path.resolve(other));
    const old = rows(lib);
    console.log('Against readings ' + lib.VERSION + ' (' + other + '); entries recorded before a rule was told do not count for or against that rule (decision 126):');
    now.forEach((r, i) => {
      const gained = [], lost = [];
      r.ranks.forEach((x, j) => { const y = old[i].ranks[j][3]; if (x[3] === 1 && y !== 1) gained.push(x); if (x[3] !== 1 && y === 1) lost.push(x); });
      console.log('  ' + r.set + ' (' + r.role + '): gained ' + gained.length + ', lost ' + lost.length);
      if (process.argv.includes('--list')) for (const [tag, list] of [['gained', gained], ['lost', lost]]) for (const x of list) console.log('    ' + tag + ' ' + x[0] + ' entry ' + x[1] + ' ' + x[2] + ' (rank ' + x[3] + ')');
    });
  }
}
