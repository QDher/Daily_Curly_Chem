// Copies set apart (request R7, decisions 86, 88 and 89): copies of the agent testers, in the run files of the review
// page, in which the recognizer (0.8.0 and later) finds hydrogens written with a letter that its atom cannot hold
// (`writtenH`: written > allowed; "OH" written for the O of a C=O or C–O–C, from letter samples before 0.4.0). Such a
// copy is not a copy of the structure asked: answers given on it are kept, but `tools/measure.js` does not count it.
// Writes setapart.json, published with the review page, which lists the copies in its panel "Copies set apart" and
// marks them where the runs are shown.
//
// Run: node tools/agent_set_apart.js <runs dir> --out <file>
//   <runs dir>: the runs/<runId>.json files of the review page (agent testers only, runs dated up to
//   GROUP_SAMPLES_UNTIL; panels and people's files are left out). Prints the number of copies read and set apart.
// setapart.json: { version, recognizer, made, note, read, copies: [{ key, runId, tester, date, ink, set, task,
//   attempt, type, outcome, listed, asked, reading, strokes, typed, atoms: [{ el, q, written, allowed, x, y }] }],
//   scenes: { smiles: layout } }. key = <runId>__<set>__<task>__<attempt>, as the answers of the page. x, y: the atom
//   in the coordinates of the strokes. asked: SMILES of the structure to copy; reading: what the page read in the run.
'use strict';
const fs = require('fs');
const path = require('path');
const Recognize = require('../src/recognize.js');

const VERSION = '0.1.0';
// last run date made with letter samples before 0.4.0, which held groups (OH, NH) taken for one letter. Later runs
// write single letters only; an atom with more written hydrogens than allowed there is a misread letter, a weakness
// of the recognizer to keep in the judged copies, not a copy to set apart.
const GROUP_SAMPLES_UNTIL = '2026-11-30';

// one run file -> the copies set apart, with the layouts they need
function setApart(run) {
  const copies = [], scenes = {};
  if (!run || !Array.isArray(run.attempts) || !/^john\d+$/.test(String(run.tester || ''))) return { copies, scenes, read: 0 };
  if (String(run.date || run.runId).slice(0, 10) > GROUP_SAMPLES_UNTIL) return { copies, scenes, read: 0 };
  const target = {};
  for (const t of run.tasks || []) if (t.target) target[(t.set || '') + '|' + t.id] = t.target;
  const ink = (run.versions && run.versions.ink) || run.ink || null;
  let read = 0;
  for (const a of run.attempts) {
    if (a.type !== 'T2' || !a.ink || !a.ink.length) continue;
    read += 1;
    const strokes = a.ink.map((st) => st.map((p) => ({ x: p[0], y: p[1] })));
    let r;
    try { r = Recognize.recognize(strokes, { nominal: 1.5, labels: a.typed || [] }); } catch (e) { continue; }
    const over = (r.writtenH || []).filter((w) => w.written > w.allowed);
    if (!over.length) continue;
    const k = r.L / 1.5; // scene units back to the coordinates of the strokes
    const atoms = over.map((w) => {
      const at = r.scene.atoms.find((x) => x.id === w.atom);
      return { el: at.el, q: at.q, written: w.written, allowed: w.allowed, x: Math.round(at.x * k * 1000) / 1000, y: Math.round(at.y * k * 1000) / 1000 };
    });
    const asked = target[a.set + '|' + a.task] || target['|' + a.task] || null;
    for (const s of [asked, a.reading]) if (s && run.scenes && run.scenes[s]) scenes[s] = run.scenes[s];
    copies.push({ key: [run.runId, a.set, a.task, a.attempt].join('__'), runId: run.runId, tester: run.tester, date: run.date || String(run.runId).slice(0, 10), ink,
      set: a.set, task: a.task, attempt: a.attempt, type: 'T2', outcome: a.outcome || null, listed: a.listed !== false, asked, reading: a.reading || null,
      strokes: a.ink, typed: a.typed || [], atoms });
  }
  return { copies, scenes, read };
}

function build(dir) {
  const out = { version: VERSION, recognizer: Recognize.VERSION, made: new Date().toISOString().slice(0, 10),
    note: 'Copies of the agent testers in which a letter was written with hydrogens its atom cannot hold (written > allowed by valence, bonds and charge read). Not copies of the structure asked: answers given on them are kept, not counted with the judged agent copies (tools/measure.js). Request R7, decisions 86, 88, 89.',
    read: 0, copies: [], scenes: {} };
  for (const f of fs.readdirSync(dir).filter((x) => /\.json$/.test(x) && !/\.scenes\.json$/.test(x) && x !== 'index.json').sort()) {
    let run;
    try { run = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; }
    const s = setApart(run);
    out.read += s.read;
    out.copies.push(...s.copies);
    Object.assign(out.scenes, s.scenes);
  }
  return out;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--'));
  const i = args.indexOf('--out');
  if (!dir || i < 0 || !args[i + 1]) { console.error('usage: node tools/agent_set_apart.js <runs dir> --out <file>'); process.exit(2); }
  const quiet = process.stderr.write;
  const doc = build(dir);
  process.stderr.write = quiet;
  fs.writeFileSync(args[i + 1], JSON.stringify(doc));
  const by = {};
  for (const c of doc.copies) by[c.ink] = (by[c.ink] || 0) + 1;
  console.log('copies read ' + doc.read + ', set apart ' + doc.copies.length + ' (' + Object.keys(by).sort().map((k) => 'ink ' + k + ': ' + by[k]).join(', ') + '), recognizer ' + doc.recognizer + '; written ' + args[i + 1]);
}

module.exports = { VERSION, GROUP_SAMPLES_UNTIL, setApart, build };
