# Plan: curly-arrow interface and models

Moved here on 2026-11-21 (user request) from `ML_PLAN.md` of QDher/Daily-organic-chemistry-puzzles: the sections
"Overall plan in six stages" and "Future development: curly-arrow mechanisms", with their text unchanged except
where "this repository" or "this file" meant the One-Pot repository. `ML_PLAN.md` keeps the plan for problem
selection and visitor feedback of the two daily sites (stage 2) and the note on the HPC cluster, and points here.

When a decision changes: edit this file, add a line to `docs/DECISIONS.md`, and update the status table of
`README.md`. Work in progress and requests between the people side and the agent side: `docs/BOARD.md`. Contracts
between the parts: `docs/INTERFACES.md`.

## Overall plan in six stages (user, 2026-11-14)

Coordinates the work of the three repositories (QDher/Daily_Curly_Chem, QDher/Daily-organic-chemistry-puzzles, QDher/Daily-name-reaction-puzzle).
Session summaries of 2026-11-14 are in `docs/handoff/` of each repository.

| Stage | Content | End of the stage |
|---|---|---|
| 1 | QDher/Daily_Curly_Chem collects data from people and from agent testers judged by a person (section F), to obtain a well-behaved drawing and arrow interface | the creator judges the interface good enough |
| 2 (in parallel with 1) | One-Pot Puzzles and Name Reaction Daily keep publishing; visitor feedback keeps being recorded to improve problem selection (`ML_PLAN.md` of QDher/Daily-organic-chemistry-puzzles) | continuous |
| 3 | on both daily pages, selected test users ("curly_merge" users) get the curly interface as an optional step once the product is found: the arrows from the substrate to the product, not scored; Ketcher stays the way to answer for everyone (user, 2026-12-06, decision 123; before: the curly interface in place of Ketcher for these users) | curly_merge users draw the arrows of the daily problems after solving them |
| 4 | feedback and entries of the curly_merge users refine the interface on the more complex structures and mechanisms of the daily problems | the creator judges the interface ready for all visitors |
| 5 | "final merge": the daily problems use the curly interface for all visitors (what this means under decision 123 is not decided) | decided at that time |
| 6 (final goal, if enough visitors provide data) | a model draws human-like curly-arrow mechanisms from substrate to product; its intermediates correspond to the arrow sets people draw, also when the problem's mechanism does not list them | – |

Consequences for the sections below (2026-11-14):
- Worker part of the curly entries (`mech_entries`, branch `claude/beautiful-pasteur-7tg1k3`): merged at the start of
  stage 3, not after the training work (replaces the order of 2026-11-13). Before the merge: add the entry kind
  `remark` to `MECH_KINDS`, exclude the labels of the agent testers, lower the limits, set the secret
  `MECH_EXPORT_KEY`. During stage 1 entries stay files saved by the testers.
- Stage 3 (decision 123, 2026-12-06): Ketcher stays; the curly interface is an optional step after the product is
  found. The sentence that follows is the earlier order of 2026-11-14 and holds for that step.
- Stage 3 replaces Ketcher for the curly_merge users (before: freehand next to Ketcher). The two choices of section
  C3 stay separate on the daily pages: confirming the structure given by the arrows is the recorded entry; only a
  structure submitted as an answer is compared with the problem.
- Stage 6 needs, for each problem, the sequence of confirmed arrow sets of one visitor with the structure each gives,
  from substrate to product. To check before stage 3: that the entries of one visitor on one problem are linked in
  order (session, task, step). Done on the test page on 2026-12-06 (decision 120, page 0.16.0): the arrow entries of
  a problem carry `chain` (problem, place in the sequence, entry continued from).
- Agent testers: rules of 2026-11-14 in section F ("judged agent entries", replacement of clear-cut testers).
- Page changes of `docs/PLAN_DRAWING.md` (QDher/Daily_Curly_Chem, 11 planned items) belong to stages 1 and 4; the
  page is not changed for them while the first test run collects data. Exception (user, 2026-11-20): item 6
  (overlapping bonds in shown structures, extended to atom labels and charge signs) is done in round 1 of the
  rule-based drawing fixes (2026-11-21), before the testers are invited, so that the whole test run uses one page
  version.

Order of work in stages 1 and 2:
1. Invitation of the five testers (no contact e-mail: entries are sent to the Worker `curly-entries`, decisions 67
   and 68). On hold (user, 2026-12-06, decision 125): no new tester until the improvements of letters, drawings and
   arrows are done on the drawings of the two present testers. Strokes of people are needed by: calibration of the agent ink, tuning of `Readings.P` and of
   the recognizer, the evidence log of `docs/PLAN_DRAWING.md`, acceptance of any trained reading model.
2. Agent testers: every tester every day by a Claude Code scheduled task (since 2026-11-16); the user judges the
   attempts in the review page.
3. Independent of the test run: Name Reaction Daily (corrections of the catalogue draft, queue buffer rule, prompt
   update that keeps steps 3b and 3c); QDher/Daily-organic-chemistry-puzzles (items 1 and 2 of "Next steps" in its `ML_PLAN.md`); fuzz test of `src/arrows.js`.
4. After the first files of people: replay, `docs/WEAKNESSES.md`, one ink model calibrated on people's strokes
   (`tools/agent_ink.js`; a second synthetic generator is not built beside it), then the items of
   `docs/PLAN_DRAWING.md` in their order.

Decided on 2026-11-14 (user):
- Data generation and evaluation stay as described in this file (entries of people, judged agent entries, section F).
- Note, not adopted: Monte Carlo generation of synthetic arrow strokes to fit `Readings.P`
  (`docs/handoff/ml-training-data_2026-11-14.md` of QDher/Daily_Curly_Chem). It may not be the best method; it is
  kept as one option to compare when a reading model is considered.
- Several sessions may change the page of QDher/Daily_Curly_Chem. Rule: rebase on `origin/main`, run `npm run check`
  (all unit, page and agent-driver tests) and push only when every set ends with N/N passed.

## Future development: curly-arrow mechanisms (plan, 2026-11-11; refined 2026-11-13 and 2026-11-14)

Tracked on GitHub: https://github.com/QDher/Daily-organic-chemistry-puzzles/issues/4. Status (2026-11-14): the
test-run page and the modules C1, R0, I0 are built in QDher/Daily_Curly_Chem (state in its `docs/CONTEXT.md`); the
Worker part is prepared on a branch, not merged; no tester has been invited yet. The stages are in "Overall plan in
six stages" above.

### A. Goals

1. Intent model: a user draws curly arrows on a structure; a trained model converts them into the structure the user
   meant (intermediate or product), also when the arrows are imprecise or ambiguous.
2. Mechanism model: the AI draws the curly-arrow mechanism itself when given a substrate (with reagents) and a product,
   in the way people draw it: its intermediates correspond to the arrow sets people draw, also when the problem's
   mechanism does not list them (stage 6).
3. Drawing recognition (required by 1 and 2): a hand-drawn structure (mouse or touch screen) is converted into a clean
   structure with a SMILES-based representation, as in chemistry viewers. Software-drawn and hand-drawn content are
   interchangeable on one canvas: hand-drawn arrows and additions act on a rendered structure, and a hand-drawn
   structure becomes a rendered one.
4. Later (section G): mechanisms drawn on 3D structures (ball-and-stick models optimized by molecular mechanics).

### B. One representation for all views

Goals 1 to 4 need the same data whatever the view (ink, clean 2D, 3D). A SMILES string alone loses atom positions and
atom identity, which arrows need; the stored object is therefore a scene, and SMILES is derived from it.

| Part | Content |
|---|---|
| Graph | atoms (stable id, element, charge, explicit H, radical; 2D coordinates; optional 3D coordinates), bonds (atom ids, order, stereo). Stored as a molfile or CXSMILES with coordinates; canonical SMILES and the comparison key (`src/chemkey.js`) are derived |
| Strokes | raw pointer input: points (x, y, time, pressure), pointer type (mouse, touch, pen), in scene coordinates |
| Arrows | source (atom lone pair, bond), sink (atom, bond, or new bond between two atoms), electrons (2; 1 later), id of the stroke it came from |
| Edits | what each structure stroke became: add bond, change bond order, set element or charge, delete; or "unresolved ink" |

Rules:
- Arrows refer to atom and bond ids, never to pixels, so one arrow can be shown and entered in any view.
- Ink and clean rendering are two views of one graph. A stroke drawn on a rendered structure is snapped to its atoms
  and merged into the graph; a fully hand-drawn structure is recognized, shown clean, and confirmed or corrected.
- Raw strokes are always kept next to the confirmed graph: these pairs are the training data of goal 3.
- Atom ids of a problem's species follow the atom mapping of `curate.py` (RXNMapper when doubtful), so the same atom
  keeps its id from substrate to product.

### C. Components

Four components. Each has a version without training (enough for the test run) and a trained version (needs the data
collection phase).

**C1. Arrow interpreter (deterministic, no ML).** Applies arrows to a graph: bond orders, charges, lone pairs; checks
valence, total charge and electron count. `src/arrows.js` (same file in both repositories, runs in the page and in
Node) with tests. Conventions:
- Hydrogens on carbon are implicit; an arrow never involves an implicit hydrogen. To move a C–H proton or hydride, the
  user draws that hydrogen.
- Lone pairs and vacant orbitals are implicit. An arrow end in empty space next to an atom attaches to that atom only
  if the atom can play the role: start = available valence lone pair (ether O, amine N, halide, anion); end = vacant
  valence orbital (BEt3, carbocation). An atom with a full octet accepts an arrow end only if another arrow of the same
  entry breaks one of its bonds (SN2, addition to C=O).
- Bond → one of its own atoms: heterolysis toward that atom. Lone pair or bond → another atom, or → the space between
  two atoms: new σ or π bond.
- Outside the first version: half-headed (radical) arrows, transition metals.

**C2. Drawing recognition (goal 3).** Input is strokes (order and timing known), not a picture, which is an easier
problem than image recognition.

| Version | Method | Needs |
|---|---|---|
| R0 (test run) | geometry: strokes cut at corners into segments = bonds; close endpoints merged = atoms; parallel close segments = double or triple bond; small strokes near a vertex = label, matched against templates (N, O, S, P, F, Cl, Br, I, H, B, Si, +, −) with a point-cloud recognizer; unrecognized label → the user picks the element. Structure, arrow and erase are explicit modes | no training, no API call; runs in the page |
| R1 (optional cross-check; not pursued, decision 127 of 2026-12-06: the recognizer of the page stays the only reader of testers' drawings) | the ink as an image to the Claude API, fixed JSON output (graph), through the feedback Worker (API key as Worker secret, limit per visitor and day) | API cost; accuracy to be measured |
| R2 (after data collection) | model trained on (strokes, confirmed graph) pairs; pre-training on synthetic ink (published structures redrawn with jitter) and on open hand-drawn recognition work (DECIMER hand-drawn, ChemPix; not reviewed here); also learns stroke type (structure, arrow, label), which removes the modes | collected pairs; GPU (Nibi) |

In the modes of R0 every stroke carries its type, so the test run already yields labelled strokes for R2.
From 2026-12-07 (decision 138) R2 is planned as small learned parts on strokes with C1 as the verifier, and the
letter reader as a reader adapted to its writer (end of section F, paths 3 and 5).

**C3. Intent model (goal 1).** Formulated as ranking, not generation, so that little data is needed:
1. Candidates: for each arrow end, the k nearest attachment points that pass the role rules of C1; all combinations
   are applied by C1; invalid results are dropped.
2. Ranking: I0 (test run) = fixed score (snapping distance, validity, fewest formal charges). I1 (trained) = learned
   ranker on features of the stroke (distances, curvature, start and end direction), of the graph (element, charge,
   hybridization at each end) and of the context (reagents, step); label = the reading the user accepted, or the
   problem's known intermediate.
3. The first-ranked structure is shown; on rejection the next one; accepted and rejected readings are recorded with
   their rank.
4. Repair (later): when no candidate is accepted (missing arrow, arrow drawn in the wrong direction), the model
   proposes the smallest change of the arrows that gives a valid structure; these cases are recorded by type from the
   test run on.

The intent model predicts what the user meant, not what is chemically correct. On the pages these are two separate
choices of the user (precision of 2026-11-13): (1) confirming the structure given by the arrows, which is the recorded
entry and is never judged against the problem; (2) submitting a structure as an answer to the problem, which alone is
compared with the problem's structures. Arrows do not have to lead to an intermediate of the problem; an entry that is
read as intended but is wrong chemistry, or a step the problem does not list, is kept as such and never corrected
silently.

**C4. Mechanism model (goal 2).**

| Version | Method |
|---|---|
| M0 (test run) | Claude writes each elementary step as arrows in the format of section B; C1 applies them; a step is accepted only if it gives the next species and the last one gives the product (comparison key). Repeated until every step passes. Produces the reference mechanisms of the test-run tasks; shown to testers, who mark each step correct, wrong or unclear |
| M1 (after data collection) | separate model: pre-trained on public elementary-step datasets (e.g. PMechDB, mech-USPTO-31K, FlowER; licences and content not reviewed here), fine-tuned on crowd-confirmed steps; measured on a held-out set (share of steps whose predicted arrows give the correct next species; share of complete mechanisms) |
| Use | Claude is not retrained. M1 is a tool Claude calls and a cross-check of M0; confirmed crowd steps also serve as retrieved examples for M0 and as its test set. Every output still passes C1 |

What the crowd data add over public datasets: accepted alternative depictions of one step, step granularity that users
expect, frequent wrong arrows per reaction class, and votes on the AI's own steps.

#### The atom on the path of an arrow (user, 2026-12-03, decisions 108 to 110; implemented in readings 0.2.0 and page 0.15.0)

Problem. An arrow that starts on a bond and ends on a distant atom breaks the bond and makes a new one from one of
its two atoms. Start and end alone do not say which of the two (`bond` X–Y to `atom` Z without `via` in
`docs/SCENE.md`). Today the readings offer both, the atom nearer to the target first (`viaWeight` in
`src/readings.js`), and the tester chooses among the structures shown.

Proposal. The path of the arrow says it: when the arrow, after leaving the bond, passes through one of the two atoms
of the bond without stopping there, that atom is the one that forms the new bond (`via`). The atom found on the path
is shown in a light colour while and after the arrow is drawn, so that the tester sees how the arrow was read.

Illustrations (drawn by the user):

- `docs/img/atom-on-path_alkene_2026-12-03.png`: an arrow from the C=C bond of an alkene to the carbon of a
  carbonyl group (a second arrow moves the C=O pair to the oxygen). The arrow drawn through one end of the double
  bond gives the cation on the other carbon and the new C–C bond at the end it passes; drawn through the other end
  it gives the other structure.
- `docs/img/atom-on-path_disulfide_2026-12-03.png`: the same with the S–S bond of a disulfide: the sulfur the arrow
  passes through forms the new S–C bond, the other sulfur leaves with the positive charge.

What it changes, when implemented:

- `src/readings.js` reads the stroke of an arrow, not only its start and end (the entries already record the whole
  stroke). An atom of the source bond counts as "on the path" when the stroke passes within a set distance of it
  after leaving the middle zone of the bond; the reading with that `via` is ranked first, the other one stays offered.
  A change of the ranking raises `Readings.VERSION`; `tools/replay.js` then passes the strokes.
- `src/canvas.js` highlights the atom found on the path. A change of what the page shows raises `PAGE`.
- The arrow convention of the agent testers (decisions 53 to 55) gains this case; the agent ink draws both variants
  and the review page asks which atom the arrow shows.
- No measure on the arrows already recorded (user, 2026-12-03): testers and agents did not know this rule, so their
  strokes do not use it. The rule is told to the testers when it is implemented, and measured on arrows drawn after.

Settled by the user (2026-12-03, decision 109):

- Distance: the same as for choosing the start or end atom of an arrow (`Readings.P.radius`).
- Only the first atom of the source bond that the arrow passes through counts; a later one is ignored.
- The atom is highlighted while the arrow is drawn, in the way the start and end are shown now.
- Pen is a supported way of drawing. Touch (finger) is seldom used and is not a priority: the page is not developed
  for it, here or elsewhere.

Implemented on 2026-12-03 (decision 110): "through" is the ring drawn around an end atom, 0.38 units (option B of
`docs/handoff/atom-on-path_2026-12-03.md`). Agent side (R8) done on 2026-12-03 (decision 111: rule 4 of the arrow
convention, agent ink 0.15.0, review question); the agent testers do not apply rule 4 until after the weekend review
of 2026-12-05 and 2026-12-06 (decision 112). Left: tell the testers, measure on arrows drawn from now on.

### D. Data recorded

D1 table `mech_entries` (migration `0004_mech_entries.sql`, site key `mechpilot` during the test run; `onepot` and
`namerxn` reserved for phase 3), one row per entry of a page session, replaced when the entry is completed later:

| Kind | Payload (JSON) |
|---|---|
| `arrows` | scene before, raw strokes, candidate readings with score and structure, readings rejected, reading accepted (or none), structure submitted as an answer and its verdict (separate choice), seconds, tool versions |
| `drawing` | raw strokes, scene drawn on (if any), structure read, labels not read with confidence, corrections, final structure; outcome: confirmed, flagged as a wrong reading (with what is wrong), or discarded |
| `votes` | mechanism and one vote per step (correct, wrong, unclear) |
| `questionnaire` | input used, ease of arrows and of drawing, clarity of the rules, free text |

Columns outside the payload: visitor (tester label in the test run), session, level, task, `accepted`, `flagged`.
`mech_summary` returns counts per task and kind without payloads; `mech_export` returns the rows and needs a key
(Worker secret `MECH_EXPORT_KEY`), because payloads hold strokes and free text. Remarks stay in D1 (never in a
repository).

Order decided on 2026-11-14 (replaces the order of 2026-11-13, merge after the training work): the Worker part (this
table and its endpoints, on branch `claude/beautiful-pasteur-7tg1k3`) is merged at the start of stage 3. Until then
the test-run page sends nothing: testers save their entries as a JSON file (same entry format), and these files are
the data of stage 1.

Training sets come from stored entries (files, later this table) only through a replay: `tools/replay.js` of QDher/Daily_Curly_Chem re-runs
recognition, snapping and C1 on the stored row and must reproduce the stored result. Rows that do not replay are
excluded.

The label is the visitor's answer on the structure produced by their arrows (accepted or rejected, with the rank of
the reading). Whether that structure equals a structure of the problem is stored as a separate field, filled when
the visitor submits it as an answer (and computable afterwards); it is a label for the mechanism model, not for the
intent model. Only entries that pass C1 and are confirmed train a model; for I1 and M1, a step counts when at least
3 different visitors gave the same result or it equals a structure of the problem.

### E. Order

| Phase | Content | ML |
|---|---|---|
| 1. Build | scene format, C1 with tests, canvas (pointer input, snapping, modes), R0, I0, reference mechanisms by M0 for the tasks, Worker table and replay script | none |
| 2. Test run | section F; report; decision by the user | none |
| 3. Data collection (stages 3 to 5) | the curly interface on both daily pages (on the problem's own species), first for the curly_merge users instead of Ketcher, then for all visitors; confirmation of the arrows' structure separate from the submission of structures; notice of what is recorded | none; R1 optional |
| 4. Training (stage 6 for M1) | R2, I1, M1 on Nibi, each compared with its untrained version on held-out data; activation by pull request (shadow → advisory → active, as for the selection models) | yes |

Start conditions for phase 4 (proposed, to be revised after the test run): R2 at least 2,000 confirmed drawings from
at least 50 visitors; I1 at least 1,000 confirmed entries with at least 150 where the first reading was rejected; M1
fine-tuning at least 500 distinct confirmed steps.

### F. Test run

Thresholds of what reviewers accept (decision 71, 2026-11-26): found on a boundary panel with one measure varied
per drawing and a two-phase stopping rule (coarse, then precise on the relevant measures only):
`docs/handoff/boundary-panel_2026-11-26.md`.
Applied for copies (decisions 77, 78, 2026-11-29): limits in `tools/review_thresholds.json`, agent boundary attempts
inside the uncertain zones, recognizer 0.6.0 (second line length and smallest gap). Letters (atom symbols) follow
the same procedure, a. agent drawings, b. reviewers, c. refinement, d. recognizer and agent ink, for H, C, O, N, P,
S, Si, F, Cl, Br, I in their common states (decision 79): `docs/PLAN_LETTERS.md`.

Acceptance of a recognizer change (decision 92, 2026-11-30): no drawing lost on the tuning set and a gain on a
held-out fixture of people (`node tools/measure.js`); reviewers' limits alone do not justify a version. Pen first
(decision 100, 2026-12-02): the page is tuned for pen users in priority; a change is judged on pen drawings first, and
a change that gains touch or mouse drawings is not accepted if it loses pen drawings. Agent testers use a pen only
until touch and mouse are planned. The letter
task for people and the choice of proposal 6 B wait for two testers with a pen (decision 93).

Daily set from 2026-12-06 (user, decisions 119 to 121; review of 2026-12-05 and
`docs/handoff/problems-letters-arrow-fixture_2026-12-06.md`). (1) Problems to work through replace the arrow tasks of
one step: a problem of the sites dated before the set, with the substrate and the reagents that have a structure on
the canvas; the tester goes from entry to entry, each from the structure confirmed before, and may submit any of them;
the answer is compared with every species of the problem as on the sites (one molecule that is the species, also as a
tautomer or in another protonation state; decision 124), and only the reagents that hold a carbon are drawn. This is
the use of stage 3 tried in stage 1, on the test page only: the sites are not changed. Stage 3 itself is the step
after the product is found (decision 123). The criterion "first reading accepted" of the table below is
measured on these entries; the number of arrows of a step is no longer told. (2) Letter tasks replace the structures
to copy: small structures with one element other than carbon written by hand, recorded without a reading shown; they
collect the letters of people that R0 reads worst and that a letter reader (R2 for letters, proposal 6 B, not chosen)
would be trained and measured on. While they run, the criterion on copies (T2) of the table below is not measured;
copies of whole structures come back later in a mode where bonds and letters are read and learned together. (3) Arrow
readings have fixtures of people's arrows and an acceptance rule like decision 92: `tools/measure_arrows.js`.

Purpose (stage 1): obtain a well-behaved drawing and arrow interface and decide whether tool and logging are ready
for phase 3. Its entries (people, and judged agent entries below) are the data for this.

- Repository (decided 2026-11-13): QDher/Daily_Curly_Chem holds the test-run page (its own GitHub Pages site, opened
  with a tester code `?t=...`, not linked from the daily sites) and is the single source of the shared modules (scene
  format, C1, canvas, R0, I0, replay) with their tests. The daily pages, their problems and visitor progress are not
  changed during the test run.
- Worker: table and site key `mechpilot` are added to `feedback-worker/` of QDher/Daily-organic-chemistry-puzzles by a migration (one
  database and one export for test run and phase 3).
- Deployment (phase 3): a versioned bundle from QDher/Daily_Curly_Chem is copied into `src/` of both site
  repositories (identical files, as `src/chemkey.js`) and added by `src/build.js` as an optional step after the
  product is found; the daily pages do not load code from the test-run site.
- Testers: 3 to 5, with at least one mouse and one touch screen or stylus, and at least two declared levels.
- Verified problems (decision 128, 2026-12-06): no chemist has checked a problem; a problem counts as verified when at
  least 3 different visitors of its site found the product without showing the answer and no remark says the problem
  is wrong; from decision 129 the sites apply the rule themselves and the flag `verified` of a problem in their
  `data/problems.json` is the status. A species of a problem task carries where its
  structure comes from (`origin`) when the paper of the problem was read. Labels made from answers are kept apart by
  both: verified or not, and origin.
- Tasks (about 14, from published problems of both sites, none of which is marked verified yet: the steps used are
  reviewed first; about 20 minutes):

| Type | Number | Task | Tests |
|---|---|---|---|
| T1 | 6 | arrows on a rendered structure for one elementary step with a known result (substitution, carbonyl addition, elimination, proton transfer with a drawn H, enolate alkylation, iminium formation) | canvas, snapping, C1, I0 |
| T2 | 4 | copy a displayed structure by hand (chain with heteroatom, ring, charged species, stereocentre not required) | R0, correction |
| T3 | 2 | rendered substrate; the tester hand-draws the reagent or a change of the structure, then arrows | mixed ink and rendering |
| T4 | 2 | a mechanism drawn by M0 is displayed; the tester marks each step correct, wrong or unclear | M0 output, arrow rendering |

  A short questionnaire at the end (5 questions: input device comfort, clarity of the conventions, blocking problems).

- Readiness criteria (proposed; with about 60 entries the percentages are indicative, the decision is the user's):

| Criterion | Threshold |
|---|---|
| Stored rows that replay to the same result (`tools/replay.js` of QDher/Daily_Curly_Chem) | 100 % |
| Reference steps of the tasks reproduced by C1; C1 tests | 100 %; all pass |
| T1: first reading accepted / accepted within 3 readings | ≥ 80 % / ≥ 95 %, reported per pointer type |
| T2: structure confirmed without correction / with at most 2 corrections | ≥ 60 % / ≥ 90 % |
| Tasks started that are completed; median time per T1 entry | ≥ 80 %; ≤ 60 s |
| T4: steps marked correct | reported; no threshold (M0 quality, not tool readiness) |
| Blocking problem reported by at least 2 testers | none |

- Outcome: a report (`REPORT.md` in QDher/Daily_Curly_Chem) with the criteria, the failed entries by cause (recognition, snapping,
  convention, page) and the changes proposed. Below threshold: fix and repeat with the same tasks. All met: phase 3
  by pull request.
- Agent testers (decision of 2026-11-14; `docs/AGENT_TESTER.md` of QDher/Daily_Curly_Chem): synthetic testers named
  john0002, john0003, and so on; every tester runs every day from a Claude Code scheduled task (decisions of
  2026-11-16; it replaces the Claude Console deployment, never applied, and one tester per day). Each
  knows the answer and draws the arrow and copy tasks (standard set and daily set) through the real page with mouse
  events; the ink is made in code from two traits, precision and consistency (reproducibility), and atoms are typed
  (handwritten letters would only reproduce the recognizer's templates). The scheduled session runs the script, checks
  the replay, explains the attempts that failed, reviews the day's reference steps, writes a report and adds the run
  to the review page, which keeps every run (answers per run in its database). Use:
  pre-training of R2 and I1 with exact labels, a daily end-to-end check, feedback on the page. Review after two
  weeks (cost, report quality, calibration of the noise on drawings of people, more testers per day): decision of
  the user, made on 2026-12-04 (decision 116): the daily runs continue with 4 testers; the ink changes at most once
  a week (ink 0.15.0 first: rule 4 of the arrow convention and fewer overlapping arrows); the reference-step
  verdicts "doubtful" and "wrong" of the reports go to a GitHub issue per week for the owner to confirm or reject;
  cost is not measured.
- Judged agent entries (decision of 2026-11-14): every attempt of an agent tester that the user has judged in the
  review page is kept with the answers, whether right or wrong. "Could a person draw this" is the filter: a "no"
  is used to correct the ink model (`tools/agent_ink.js`), not the page. For the other attempts the label is the
  user's answer on whether the drawing should have given the right structure, compared with what the page gave:

| Judgement of the drawing | Page | Meaning |
|---|---|---|
| should give the right structure | right structure | confirmation; regression case |
| should give the right structure | other structure or no reading | weakness of the page (`docs/WEAKNESSES.md`) |
| should not give the right structure | right structure | page too permissive |
| should not give the right structure | other structure or rejected | correct rejection; negative example |

  When the page did not give the right structure, the reviewer also answers whether the page's outcome was right
  (`outcome`: "Reading of the drawing" or "Outcome of the arrows" when the page gave another structure, "Is the no
  reading correct?" when it gave none, also for a copy whose reading is not a valid structure). This answer refines
  the label (decision of 2026-11-24):

| Judgement of the drawing | Page | Outcome judged | Label |
|---|---|---|---|
| should not give the right structure | other structure | right | correct rejection; the structure read is what was drawn |
| should not give the right structure | other structure | wrong | page misread: the drawing should give no reading (or another one); negative example for the right structure and for the structure read |
| should not give the right structure | no reading | right | correct rejection |
| should not give the right structure | no reading | wrong | the drawing shows another structure that the page did not read |
| should give the right structure | other structure or no reading | any | weakness of the page (as above) |

  A "page misread" or a "page too permissive" label can only lead to a stricter reading (no reading, or a choice
  offered to the tester); it never makes the recognition looser. A stricter rule is adopted only when it keeps every
  drawing of people read today (fixtures of 2026-11-13 and 2026-11-20); judged agent entries find the cases, they do
  not measure the change.
  Each answer records the question it answered (`asked`). Before 2026-11-24 a copy whose reading was not a valid
  structure (valence error) was asked "Reading of the drawing"; those answers are kept and shown to the reviewer
  but carry no label until the reviewer answers "Is the no reading correct?" (51 answers on 37 attempts on
  2026-11-24).
  Arrow attempts of people (decision 58): only the reading the tester accepted is judged ("Is this structure what
  these arrows show?", `outcome` with `asked` "accepted-reading"); people sometimes draw another reaction, so the
  structure of the problem plays no part in the label: "yes" labels the strokes with the accepted structure
  (confirmation), "no" marks a reading the page offered and the tester accepted although the arrows do not show it.
  Attempts with no accepted reading carry no label.
  Answers "unsure" and attempts not judged carry no label. Judged agent entries are used to find and correct
  weaknesses and as labelled training examples. The strokes stay synthetic: these entries carry their own labels,
  are kept apart from the entries of people, are never counted in the readiness criteria above, in the phase-4
  start conditions or in the "at least 3 different visitors" rule, and frequencies (for example the share of first
  readings accepted) and model evaluations are measured on entries of people only.
- Replacement of clear-cut agent testers (decision of 2026-11-14): a tester whose attempts are always judged
  correct, or always judged incorrect, with more than 98 % confidence, is retired and replaced by a tester whose
  drawings are closer to the less clear-cut cases. Definition (user, 2026-11-14), per judged attempt:
  "correct" = the page accepted the agent's answer and the user answered "yes" to "should the arrows (or the
  drawing) have given the right structure"; "incorrect" = the page gave no reading or the answer was not accepted,
  and the user judged the outcome of the arrows right (the page was right not to give the structure). The other
  judged attempts (the page and the user's judgement disagree, or "unsure") are neither; they are the less
  clear-cut cases. Threshold (user, 2026-11-14): a tester is clear-cut when the one-sided 98 % confidence
  bound (exact binomial) of its share of "correct" among judged attempts is above 90 %, or of "incorrect" above
  90 %; with identical judgements this is reached at 38 judged attempts. The
  replacement gets a new name, seed and traits (precision and consistency moved toward the testers with mixed
  judgements); the retired tester's name is not reused, its traits are not changed and its judged entries are kept.
  From agent ink 0.4.0 (decisions 53 to 55 and 57), arrows follow a written convention and one rule is broken on purpose in
  20 % of the arrow attempts of the precise testers and 40 % of those of the imprecise testers, so that no tester's
  arrows stay always correct; copies have no rule breaking; the bound is computed over all judged attempts as above.
  From ink 0.13.0 (decisions 94 and 95) the target of the ink is that a tester's copies fail in the kinds people's
  copies fail in and are not read more often than those of the best person of its pointer type; testers of a middle
  precision (john0010, john0011) take the places of the precise ones in the rotation.
  From ink 0.5.0 (decision 62) the testers' copies follow the ink of people (`data/ink_profile.json`, handwritten
  letters from `data/letter_samples.json`) and a share of them are boundary attempts; the review page lists every
  boundary attempt and every attempt with a rule broken, every attempt of an imprecise tester and a fifth of the
  other attempts of a precise tester (sampling). The standard set is the boundary panel (decision 63): every arrow
  attempt sets one graded measure of the convention and every copy is a boundary attempt, at every run.
- Several reviewers (decision of 2026-11-16): members of the team review the agent testers in the same review page,
  each under their own claude.ai account; each reviewer's answers are kept apart and reviewers do not see each
  other's answers (the owner and Editors see all). Every judgement is a record of its own: one attempt can be
  "correct" for one reviewer and "incorrect" for another, and all judgements of all reviewers count in the 98 %
  bound above (n = number of judgements, not of attempts). Disagreements between reviewers are shown to the owner
  for information and do not change any count. Reviewers outside the organization cannot use this page.

Goal of the agent task (user, 2026-12-06, decision 130). Main goal: agents draw structures and arrows as people do,
with the variation and the imperfections of people, so that some drawings are not correct; these drawings make a very
large training set for the recognizer of structures and arrows. Reason: the recognizers of hand-drawn structures that
exist are heavy (hundreds of MB to 1 GB) and read no arrows. The recognizer to train is an evolution of the one of the
page, runs in the page if possible, and takes over the reading of letters. It must be able to answer "drawing not
valid" instead of always giving a structure: drawings judged not correct are kept as examples of that answer.

| Step | Content | State on 2026-12-06 |
|---|---|---|
| 1 | Agents draw structures and arrows that reviewers judge human-like and correct | reached (user) |
| 2 | Agents vary the ink on purpose and reviewers judge each drawing correct or not: what is always accepted, what is always refused, and where the boundary lies | in progress (user) |
| 3 | Drawings of people from this page are the references: agents reproduce them with variations inside the limits of step 2; reviewers judge both that the reproduction shows the same structure and arrows and that it looks drawn by a person | not started |
| 4 | Agents draw structures and arrows of whole mechanisms, on mechanisms held to be true and correct | long term |

Agents are the present scripted testers for now. Note: finding the arrows of a step from its structures alone may
need chemical reasoning, which these testers do not have. The proposals of 2026-12-06 for a smaller agent loop were
weighed against what the judgements gained for the rule-based recognizer; they are to be weighed again against this
goal and none is applied.

Order of work before agents draw again (user, 2026-12-06, decision 131). Step 2 above is paused and the agent runs
are stopped. In order: (a) the letter task alone, on the page of the daily set, until the letters of people are enough
for a letter reader (target: 40 letters per symbol and tester, `docs/PLAN_LETTERS.md`); (b) the letter reader, as a
part of the recognizer of the page; (c) full structures drawn carefully with a pen, 10 a day per tester, by theme
(lines and corners, double and triple bonds, rings, crowded atoms, chains in one stroke, very small structures,
several species, letters with hydrogens and charges), and the recognizer worked on where it fails on drawings that
should be read; (d) a new agent ink made from the correct drawings; (e) back to step 2. Arrows are on hold until
enough correct drawings exist. A drawing is correct when the recognizer reads the structure asked and the tester did
not tick "should not be recognized": not every drawing of a person has to be read.

Paths towards the light recognizer (user, 2026-12-07, decision 138). Five paths were proposed by a session for the
loop between people, agents and the recognizer as a whole; the user put four of them in the plan (the numbers are
those of the proposal). They add to the order of decision 131 and change none of its steps. Nothing is built yet.

| Path | Content | Attaches to | First step | State |
|---|---|---|---|---|
| 1 | Labelled drawings as a by-product of the two sites. A visitor who has found the product has given the structure: a drawing made by hand in the optional step that follows (decision 123) arrives with its label and needs no reviewer. The recognizer reads it without showing a reading, and a person looks only at the drawings where the reading and the label differ | stage 3 | a line of agreement on the use of the strokes (open decision "Notice to visitors"), then the step on one site, by pull request | planned, not started. Decision 125 (no new tester for now) and the rule that the sites are not changed before the test run is evaluated stand: when the step is put on a site is the user's decision |
| 3 | The trained recognizer (R2 of section C) as small learned parts on strokes: the kind of a stroke (bond, part of a letter, arrow), the reader of symbols, the joining of letters and bonds. The parts give candidates; the interpreter C1 and the valence rules refuse those that cannot be, which also gives the answer "drawing not valid". It runs in the page and reads no image (decisions 127 and 130); the rules of R0 stay the baseline | step (b) of decision 131 (the letter reader is the first part), then step (c) | labels per stroke from `tools/letter_split.js` (bond strokes and letter strokes of the 124 drawings of the letter fixtures) and from the atoms entered by typing; a part is accepted by the rule of decision 92 | planned, not started |
| 4 | Reviewer time where it informs. Reviewers see the drawings on which two readers disagree (the rules of R0, the learned parts, the reader made of people's letters) or that lie near a boundary already measured. The other drawings get a label from rules (reading of the recognizer against the structure asked, outcome of the split, result of the interpreter), kept apart from the judgements of reviewers. The limit of "drawing not valid" is set on flawed drawings made close to the boundary | step (e) of decision 131 (back to step 2) | choice of the attempts shown in the review page by disagreement, beside or in place of the sampling of decision 62 (to decide then) | planned; waits for the agent runs (decision 131) |
| 5 | The reader adapts to the writer. A short enrolment: each symbol written a few times, kept as the templates of that user. Every way of writing a symbol is kept and none is imposed (decision 136). Option: a "Letter" button by which the person marks the strokes of the letter (proposed with decision 134, not built, not decided) | step (b) of decision 131: the letter tasks are the enrolment of the present testers | a letter reader whose templates are the letters of the tester, measured on the letter fixtures per symbol and per way of writing | planned; trial below |

Path 2 of the proposal is not in the plan: an agent ink made from the strokes of people by resampling, with a label
per stroke, several layouts per structure and a classifier "agent or person" as the measure. `tools/agent_ink.js`
stays as it is.

Trial of 2026-12-07 for path 5 (script of the session, not in the repository). One tester (`4f7c82a3`); letters
written alone, without hydrogen or charge in the label, from the drawings of the two letter fixtures that have a
split. A nearest-template reader (32 points per letter, compared as point clouds) whose only templates are the letters
of the other fixture; only the symbols that have a template are read (the first fixture has no B and no O written
alone).

| Templates → letters read | Recognizer 0.10.0, letter alone | Letters of the tester as templates | The same with 20 resampled variants per letter (path 2) |
|---|---|---|---|
| `letters_2026-12-06` (38 letters) → `letters_2026-12-07` | 31 of 51 (61 %) | 42 of 51 (82 %) | 46 of 51 (90 %) |
| `letters_2026-12-07` (63 letters) → `letters_2026-12-06` | 19 of 38 (50 %) | 35 of 38 (92 %) | 35 of 38 (92 %) |

Both fixtures come from one tester: the figures measure a reader adapted to its writer, not a reader for every
writer. Not measured: the letter read in its structure (joining), a second tester, the size and the speed of a learned
part in the page, the number of visitors of the sites who would draw.

Second tester, 2026-12-08 (`letters_2026-12-08`, 79 letters written alone of `3005a301`; same reader, no resampled
variants): with the writer's own letters of the other set as templates 143 of 165 letters are read (87 %; recognizer
0.10.0 on the letter alone: 90); with the letters of the other writer only 124 of 180 (69 %; recognizer: 104); with
both 160 of 180 (89 %). Table in `docs/PLAN_LETTERS.md`. Still not measured: the letter read in its structure.

Precedents read for the proposal (links, 2026-12-07):
- path 1: Quick, Draw! (labelled drawings from a game that names what to draw, https://quickdraw.withgoogle.com/data);
  a model run silently beside the person, disagreements chosen for labelling (https://spectrum.ieee.org/tesla-autopilot-data-deluge);
- path 3: the sub-tasks of the CROHME competitions on handwritten mathematics (https://www.cs.rit.edu/~rlaz/files/CROHME+TFD%e2%80%932019.pdf);
  ChemInk, chemical sketches read on strokes at three levels (https://people.csail.mit.edu/ouyang/papers/Ouyang2011IUI.pdf);
  a network that proposes and a constraint solver that corrects (https://arxiv.org/abs/1707.09627v4); handwriting
  models on stroke curves (https://arxiv.org/abs/1902.10525v1);
- path 4: active learning (https://research.cs.wisc.edu/techreports/2009/TR1648.pdf); labelling functions in place
  of hand labels (https://arxiv.org/pdf/1711.10160); a rejection limit set on synthetic negatives near the boundary
  (https://www.eecs.ucf.edu/~jjl/pubs/Taranta2022.pdf);
- path 5: adaptation of a recognizer to a writer from a few samples
  (https://iapr.org/archives/icfhr2014/wp-content/uploads/2015/02/ICFHR2014-Albo.pdf); Graffiti
  (https://www.yorku.ca/mack/GI97a.html), which imposes one form per letter and is for that reason not followed
  (decision 136);
- path 2, not in the plan: stochastic resampling of strokes (https://www.cs.ucf.edu/~jjl/pubs/uist2016-taranta.pdf).

### G. Later: mechanisms on 3D structures

Not built. The only requirement now is in section B: arrows by atom id and optional 3D coordinates in the graph.
- Conformer per species from RDKit (ETKDG, then MMFF94) in the scheduled run or the Worker; whether RDKit's JavaScript
  build can do it in the page is to be checked.
- 3D viewer with atom and bond picking (e.g. 3Dmol.js); an arrow is entered by picking source and sink and shown as a
  curve in 3D; C1, C3 and C4 are unchanged.
- Hydrogens are explicit in 3D, so the implicit-hydrogen rule applies to the 2D views only.
- Possible gain: geometric conditions of a step (anti-periplanar elimination, trajectory of attack on C=O, facial
  selectivity) become part of the recorded data.

### Open decisions

| Decision | Proposal |
|---|---|
| Claude API in the test run (R1) | not used: R0 and I0 need no call; M0 runs in a maintenance session before the test run. Decide on R1 from the T2 results |
| Who pays API calls in phase 3, daily limit | open |
| Notice to visitors and publication of the data | page states that drawings (strokes with timing) and answers are stored anonymously; publication and licence (CC0 proposed) decided before phase 3 |
| Ketcher | kept as the way to answer; the curly interface is an optional step after the product is found, for the curly_merge users in stage 3 (2026-12-06, decision 123; 2026-11-14: replaced by the curly interface in stage 3 and for all visitors in stage 5; before: kept, freehand as an additional input) |
| Selection of the curly_merge users and the switch on the daily pages | open (stage 3) |
