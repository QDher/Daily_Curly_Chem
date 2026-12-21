# Daily Curly Chem

Test run and shared modules for curly-arrow mechanisms on One-Pot Puzzles
(QDher/Daily-organic-chemistry-puzzles) and Name Reaction Daily (QDher/Daily-name-reaction-puzzle).

Plan: `docs/PLAN.md` (six stages; components C1 to C4; test run in section F), moved from `ML_PLAN.md` of
QDher/Daily-organic-chemistry-puzzles on 2026-11-21. Decisions: `docs/DECISIONS.md`. Work queue and requests between
the people side and the agent side: `docs/BOARD.md`. Contracts between the parts: `docs/INTERFACES.md`.

For a new working session: `docs/CONTEXT.md` (state, decisions, known issues and fixes, pitfalls).

## Status (phase 1, build)

| Work package | Content | Status |
|---|---|---|
| 1 | Scene format (`docs/SCENE.md`), arrow interpreter C1 (`src/arrows.js`), tests | done (2026-11-13) |
| 2 | Canvas (`src/canvas.js`, `index.html`): structure from RDKit with atom ids (`src/scene.js`), pointer input (mouse, touch, pen), raw strokes kept, drawn hydrogens, clean re-layout of the result | done (2026-11-13) |
| 3 | Candidate readings and fixed ranking I0 (`src/readings.js`), accept / reject of each reading | done (2026-11-13); thresholds in `Readings.P` not tuned on real drawings |
| 4 | Hand-drawn structures R0 (`src/recognize.js`, `src/glyphs.js`): draw mode on an empty frame or on a shown structure, reading, correction by tapping atoms and bonds, confirmation or flag; atoms and charges can be entered without handwriting (row of atoms, pointing and typing with a mouse and keyboard, or a right click that opens a text box), snapped to bond ends; synthetic ink (`src/ink.js`) and benchmark | done (2026-11-13); version 0.3.0 after the first real drawings: 5 of 14 read exactly (1 of 14 before), 81 % on neat synthetic ink (`docs/RECOGNITION.md`); handwritten letters remain the weak part |
| 5 | Task list of the test run (`data/tasks.json`, `src/tasks.js`): 6 arrow tasks, 4 structures to copy, 2 draw-and-arrow tasks, 2 mechanisms for a vote; reference arrows and mechanisms written by Claude and verified by `src/arrows.js` (`test/test_tasks.js`); page sequence with votes, five questions and a file of the entries (the level is not asked) | done (2026-11-13); the chemistry of the references is not reviewed by a chemist |
| 6 | Storage and replay: the page posts each entry to the Worker `curly-entries` of this repository (`worker/`, table `mech_entries`, site key `mechpilot`); `tools/replay.js` re-runs readings and recognition on stored entries and on Worker exports | page and replay done (2026-11-13); Worker deployed and sending on 2026-11-26 (decisions 64, 66, 67), rows read back with the export the same day; the file is still saved when sending fails; no contact e-mail (decision 68) |
| 8 | Daily set: 5 arrow tasks and 5 structures to copy (10 in the set of 2026-11-13) from the problems of the two sites (`tools/make_daily.js`, `src/solver.js`, `data/daily/`), built by the workflow every day; "No new task today" when too few good tasks are left | done (2026-11-13); first set made in a session, the scheduled run not yet observed; tasks not reviewed by a chemist |
| 10 | Sets of problems and letter tasks (decisions 120, 121): from the set built after 2026-12-06 a daily set holds at most 2 problems of the sites to work through with arrows, entry after entry (task type T5; entries linked by `chain`; a submitted structure is compared with every species of the problem as on the sites, `src/chemkey.js`, decision 124; only reagents with a carbon are drawn), and 5 letter tasks (T6: a small structure with one element other than carbon, copied with the letter written by hand and recorded without a reading shown); page 0.17.0, `tools/make_daily.js` | done (2026-12-06); no entry of people yet From 2026-12-06 (decision 128) a species of a problem may carry where its structure comes from (`origin`), and the sites mark the problems verified by their visitors (decision 129: `verified` and `verifiedBy` of their `data/problems.json`) From 2026-12-06 (decision 131): letter tasks only, 10 a day, drawn again at will, with a tick "should not be recognized"; problems with arrows on hold Letter sets on their own links, `?set=letters-1` and `?set=letters-2` (decisions 132 and 135, page 0.19.0); their drawings are split into bonds and letter by `tools/letter_split.js` (decision 134) |
| 11 | Fixture of people's arrows and its measure (decision 119): `test/fixtures/arrows_2026-12-04.json` (124 entries of two testers), `tools/arrow_fixture.js`, `tools/measure_arrows.js`; acceptance rule for changes of the readings | done (2026-12-06); held-out, no version tuned on it |
| 9 | Agent testers (`docs/AGENT_TESTER.md`): john0002, john0003, ... draw the arrow and copy tasks with real mouse events and ink made from two traits (precision, consistency), every tester every day from a Claude Code scheduled task; every run is added to a review page where the user judges the attempts; synthetic entries, never tester data | four runs (2026-11-14, local); daily scheduled task from 2026-11-16 (all testers); from 2026-11-27 testers john0006 to john0009 with the ink of people and handwritten letters, review sampling (decision 62); the standard set as boundary panel (decision 63); boundary panel and drawing check (decisions 71 to 76) applied on 2026-11-29: recognizer 0.6.0, agent ink 0.10.0, review sampling by distance to the reviewers' limits (decisions 77, 78); letters planned (`docs/PLAN_LETTERS.md`, decision 79); review after two weeks done on 2026-12-04 (decision 116): runs continue with 4 pen testers, task at 09:17 New York, agent ink 0.15.0 (rule 4 of the arrow convention, fewer overlapping arrows), at most one ink version a week, reference steps judged doubtful or wrong to a GitHub issue per week Goal restated on 2026-12-06 (decision 130): human-like drawings, flawed ones included, for a very large training set of the recognizer; step 1 reached, step 2 in progress Paused on 2026-12-06 (decision 131) |
| 7 | Test run with 3 to 5 testers, `REPORT.md` | to do |
| 8 | Drawing fixes and features after the first run (`docs/PLAN_DRAWING.md`): straightening, pause preview, third-row valence, move and rotate, snapping, overlapping bonds, H next to a heteroatom, subscripts, stylized arrows, fishhook arrows, wedge and hash bonds | planned (2026-11-14); no page change during the first run |
| 12 | Paths towards the light recognizer (decision 138, `docs/PLAN.md`, end of section F): labelled hand drawings from the sites in stage 3, the trained recognizer as small learned parts on strokes with the interpreter as verifier, reviewers shown the drawings on which readers disagree, a letter reader made of the writer's own letters | planned (2026-12-07); nothing built. Trial for the letter reader, one tester: 82 % and 92 % of the letters written alone read, against 61 % and 50 % for recognizer 0.10.0 |
| 13 | Letter reader and drawing page (decisions 142, 143): `tools/letter_reader.js` and `src/letters.js` (held-out letters of two writers: 95 % read with both writers' templates, 53 % by recognizer 0.10.0 on the letter alone); `draw.html` (a structure drawn by hand to SMILES, molfile and ChemDraw file; each reading recorded with the structure asked and the drawing, decision 147; no letters step, decision 148; whole drawings of the letter fixtures read as asked 43 %, 61 % offline with five letters of the writer per symbol) | page 0.16.0 (testers whose code is a number may sign in with their first name, shown in the bar, decision 165); 0.14.0 (one menu of structures of 4 to 15 atoms, elements balanced in the choice, decision 163; result of the reading shown as a band below the structure read, decision 162; shared device: name of the person signed in shown, switch of tester, rules accepted per tester; codes of round 1, decisions 159 and 160); 0.11.0 (letter templates of people read the symbols, decision 150; writing rules and circled charges, decision 152; 795 structures with a weighted choice, plain double bond without E/Z, decision 155; 140 recorded drawings: 88 read as asked, decision 154), not part of the test run |

## Two separate choices

1. Arrows: the user draws arrows, sees the structure they give and says whether it is what they meant. This is the
   recorded entry (strokes, readings, accepted or rejected); it is never judged against the problem.
2. Answer: the user may submit a structure as an answer to the problem. Only then is it compared with the problem's
   structures. Arrows do not have to lead to an intermediate of the problem.

Entries are sent to the Worker `curly-entries` (`worker/`; decision 67) and also kept in the tester's browser as they are recorded (restored after a
reload or a later visit with the same code), and at the end the file is saved in the downloads without asking
(`curly-entries-<label>-<device tag>.json`; the tag differs per browser, so files from two devices do not share a
name); the tester sends it back. Where the device offers it, a "Send the file" button opens the share sheet with the file
attached; `contact` in `data/config.json` would add a link that opens an e-mail to an address (null, decision 68:
a file saved because sending failed goes back by the channel of the invitation). The files are
checked with `tools/replay.js`. When `worker` is set in `data/config.json`, each entry is also posted to the Worker
when it is recorded and again when it is completed; an entry that cannot be sent is kept and tried again.

Hand-drawn structures give a third kind of entry: strokes, structure read, corrections made by the user, and one of
three outcomes: confirmed (`accepted`), flagged as a wrong reading (`flagged: "wrong"` with what is wrong: bond
missing, bond or atom added, bond order, letter, charge, nothing like the drawing), or discarded to draw again.

When a hand-drawn structure is confirmed, the arrow phase starts from a clean layout of all structures. In a
draw-and-arrows task it starts from the structures asked for, also when the confirmed drawing differs from them (the
drawing entry keeps what was confirmed, with `replaced: true`), so that an error of the drawing phase does not make
the arrows or the answer unusable.

Tools per task (2026-11-13, at the user's request): a task or phase that asks for arrows has the drawing tools off
(Draw, row of atoms, typed and right-click atoms, "Read drawing"); a task or phase that asks for a drawing has the
arrow tools off (Arrow, H, "Apply arrows"). Erase, Undo and Clear work in both. A copy task ends with the confirmed
drawing; a draw-and-arrows task switches from drawing to arrows when the drawing is confirmed.

Remarks: the testers of the first round (labels in `remarks` of `data/config.json`: the creator and five testers) see
a box under each task for a remark of at most 500 characters on anything not foreseen. It is an entry of kind
`remark` (`step`, `text`), one per task, replaced when edited, removed when emptied, and saved when the tester leaves
the task. Remark text is free text: it stays in the files (and later in D1), never in this repository.

## Use

```bash
npm ci
npm run setup      # copies RDKit into rdkit/ (not committed)
npm test           # interpreter (19), readings (15), recognizer (26), task list (28), solver and daily set (13); about 5 minutes
npm run test:page  # index.html in headless Chromium with simulated pointer input, sending, replay, daily set and day selection (42); needs Playwright
node tools/replay.js entries.json --verbose   # a file saved from the page, or an export of the Worker
node tools/measure_arrows.js   # people's arrows: rank of the accepted reading per readings version (decision 119)
npm run test:agent # agent testers (49); runs of john0002 and john0006 on the standard set, of john0010 on a set of problems and letter tasks
npm run agent -- --agent john0002   # one agent tester run (docs/AGENT_TESTER.md); outputs in agent-runs/ (not committed)
python3 -m http.server 8000   # then open http://localhost:8000/
```

`data/tasks.json`: the task list of the test run, from published problems of both sites. `data/steps.json`: earlier
sample steps, kept as a fixture of `test/test_readings.js` and `test/test_recognize.js`. `data/structures.json`: benchmark set of the recognizer. `src/arrows.js` has no dependency; the other modules need RDKit (`@rdkit/rdkit` 2026.9.1).

Site: GitHub Pages, unlisted (decided 2026-11-13): deployed by `.github/workflows/pages.yml`, not linked from the
daily sites, `noindex`. Each tester has a personal link (`#t=CODE`); the browser remembers the code after the first
visit and removes it from the address bar ("Forget me on this device" clears it; "Switch tester" hands a shared
tablet to the next tester, decision 102). `data/testers.json` holds the
SHA-256 of the codes; no code of a person is in the repository (the agent testers' codes, `agent-<name>`, open
only the page served locally by `tools/agent_tester.js` and are not in `data/testers.json`). The check runs in the page: it identifies testers (entries carry
the first 8 hex digits of the hash) and keeps the page unlisted; it is not access control, since the repository is
public. Details: `docs/CONTEXT.md`, "Tester access".

Known limits: structures are compared by RDKit canonical SMILES; in problems (T5) by `src/chemkey.js` of the sites (tautomers, protonation), in the other tasks not
yet; the re-laid result is not aligned with the drawing it comes from; no stereochemistry is drawn.
