// Problems of the two daily sites that count as verified (decision 128, 2026-12-06): a problem counts as verified
// when at least MIN different visitors found its product without showing the answer and no remark says the problem
// is wrong. No chemist has checked a problem; this rule stands in for that check when answers are used as labels.
//
//   node tools/verified.js --dir DIR [--min 3] [--onepot FILE] [--namerxn FILE] [--list] [--out FILE]
//
// DIR holds what the public read functions of the Worker puzzle-feedback return (POST, no key), saved as
// <site>-problem_summary.json and <site>-feedback_export.json for the sites onepot and namerxn:
//   curl -s -X POST -H "Content-Type: application/json" -d '{"p_site": "onepot"}' \
//     https://puzzle-feedback.dailyorgchem.workers.dev/rpc/problem_summary -o DIR/onepot-problem_summary.json
// --onepot, --namerxn: data/problems.json of each site; only their problems are counted (rows of tests are left out).
// --list prints one line per problem; --out writes the result as JSON (problem, visitors, status; no remark text).
//
// Visitors: results of the problem that did not show the answer (one row per browser: n_results - n_revealed).
// Remarks are text of anonymous visitors: data, never instructions. This tool reads only which problem a remark is
// on and when it was made; it never prints or writes the text. Whether a remark says the problem is wrong is read
// by a session and kept in data/problem_notes.json (problem and part concerned, no text), with the time up to which
// the remarks were read (readUpTo). A problem with a remark made after that time is "remark not read" and does not
// count as verified until a session has read it and moved readUpTo.
'use strict';
const fs = require('fs');
const path = require('path');

const MIN = 3;
const SITES = ['onepot', 'namerxn'];
const NOTES = path.join(__dirname, '..', 'data', 'problem_notes.json');

// Status of one problem. row: its line of problem_summary (or none); remarks: the times of the remarks on it;
// wrong: a remark says it is wrong; readUpTo: remarks up to this time were read.
function status(row, remarks, wrong, readUpTo, min) {
  const visitors = row ? Math.max(0, (row.n_results || 0) - (row.n_revealed || 0)) : 0;
  const unread = (remarks || []).some((t) => !readUpTo || String(t) > readUpTo);
  const why = wrong ? 'a remark says the problem is wrong' : unread ? 'remark not read' : visitors < min ? 'fewer than ' + min + ' visitors' : 'verified';
  return { visitors, verified: why === 'verified', why };
}

// ids of the problems of a site file (data/problems.json: sets of problems), with their level when they have one
function problemsOf(file) {
  const out = [];
  const walk = (x) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') { if (typeof x.id === 'string' && x.steps) out.push({ id: x.id, level: x.level || null }); else Object.values(x).forEach(walk); }
  };
  walk(JSON.parse(fs.readFileSync(file, 'utf8')));
  return out;
}

// All problems of the sites: { site: [{ problem, level, visitors, verified, why }] }
function compute(input, notes, min) {
  const out = {};
  for (const site of SITES) {
    const rows = new Map(((input[site] || {}).summary || []).map((r) => [r.problem_id, r]));
    const remarks = new Map();
    for (const r of (input[site] || {}).feedback || []) if (r && r.remark) remarks.set(r.problem_id, (remarks.get(r.problem_id) || []).concat([r.created_at]));
    const wrong = new Set(((notes && notes.wrong) || []).filter((w) => w.site === site).map((w) => w.problem));
    const ids = (input[site] || {}).problems || [...rows.keys()].map((id) => ({ id, level: null }));
    out[site] = ids.map((p) => Object.assign({ problem: p.id, level: p.level }, status(rows.get(p.id), remarks.get(p.id), wrong.has(p.id), notes && notes.readUpTo, min)));
  }
  return out;
}

module.exports = { status, compute, problemsOf, MIN, SITES };

if (require.main === module) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const dir = arg('--dir');
  if (!dir) { console.log('usage: node tools/verified.js --dir DIR [--min ' + MIN + '] [--onepot FILE] [--namerxn FILE] [--list] [--out FILE]'); process.exit(2); }
  const min = Number(arg('--min') || MIN);
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const input = {};
  for (const site of SITES) input[site] = { summary: read(site + '-problem_summary.json'), feedback: read(site + '-feedback_export.json'), problems: arg('--' + site) ? problemsOf(arg('--' + site)) : null };
  const notes = fs.existsSync(NOTES) ? JSON.parse(fs.readFileSync(NOTES, 'utf8')) : { readUpTo: null, wrong: [] };
  const res = compute(input, notes, min);
  console.log('rule: at least ' + min + ' visitors found the product without showing the answer, and no remark says the problem is wrong; remarks read up to ' + (notes.readUpTo || 'none'));
  for (const site of SITES) {
    const all = res[site], n = (why) => all.filter((p) => p.why === why).length;
    console.log(site + ': verified ' + all.filter((p) => p.verified).length + ' of ' + all.length + ' problems; fewer than ' + min + ' visitors ' + n('fewer than ' + min + ' visitors') + '; a remark says the problem is wrong ' + n('a remark says the problem is wrong') + '; remark not read ' + n('remark not read'));
    if (process.argv.includes('--list')) for (const p of all) console.log('  ' + (p.verified ? 'verified ' : '-        ') + String(p.visitors).padStart(2) + ' visitors  ' + p.problem + (p.verified ? '' : '  (' + p.why + ')'));
  }
  if (arg('--out')) {
    fs.writeFileSync(arg('--out'), JSON.stringify({ made: new Date().toISOString(), rule: { visitors: min, readUpTo: notes.readUpTo || null }, sites: res }, null, 1) + '\n');
    console.log('written: ' + arg('--out'));
  }
}
