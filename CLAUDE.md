# Daily Curly Chem: notes for Claude Code sessions

Start with `docs/CONTEXT.md`: state, decisions, open and fixed issues, pitfalls, commands. Keep it up to date.

Coordination (2026-11-21): two sides work on this repository, the people side (test run, human drawings) and the
agent side (agent testers, review page). At the start of a session read `docs/BOARD.md` (work queue, requests
between the sides, shared files being changed) and `docs/DECISIONS.md` (decision log). Before changing a shared
file (`src/`, `index.html`, `data/tasks.json`), add a line under "Shared files being changed" on the board. Before
ending: update the board, append each new decision to `docs/DECISIONS.md` (and to `docs/PLAN.md` when it changes
the plan), and add `docs/handoff/<topic>_<date>.md` when work continues in another session. A decision exists only
once it is in `docs/DECISIONS.md`; chat transcripts are not read by the other side.

- Commits go to `main` (no pull requests unless asked): the site is deployed from `main`, and all work so far was
  pushed there with the user's agreement. Start with `git fetch origin main && git checkout -B main origin/main`;
  if a push is rejected, rebase on `origin/main`; never force-push.
- Setup in a new session: `npm ci && npm run setup`, then `npm test` and `npm run test:page` before any change.
- Several sessions may change the page (decision of 2026-11-14). Before every push that touches `index.html`,
  `src/`, `data/` or `tools/`: rebase on `origin/main`, then `npm run check` (unit, page and agent-driver tests)
  must end with N/N passed for every set.

- Purpose: test-run page and single source of the shared curly-arrow modules for the two puzzle sites; stage 1 of
  the six stages of `docs/PLAN.md` (moved from `ML_PLAN.md` of QDher/Daily-organic-chemistry-puzzles on 2026-11-21).
  When a decision changes, update `docs/PLAN.md`, log it in `docs/DECISIONS.md` and update the status table of
  `README.md`. Contracts between the parts (problem repositories, page, entries, agent runs, review answers):
  `docs/INTERFACES.md`.
- The two site repositories are not changed from here before the test run is evaluated (one exception asked by the
  user, decision 129: the rule for verified problems). Deployment is a versioned
  copy of the modules into their `src/`, by pull request.
- `src/arrows.js` (component C1): no dependency, runs in Node and in the page. Every rule is described in
  `docs/SCENE.md` and covered in `test/test_arrows.js`; `node test/test_arrows.js` must end with N/N passed. A change
  of the rules or of the scene format increases `VERSION`.
- `src/scene.js`, `src/readings.js` (I0), `src/canvas.js`, `index.html`: after a change, `npm test` and
  `npm run test:page` must end with N/N passed (`npm run setup` first). A change of `Readings.P` or of the ranking
  increases `Readings.VERSION`.
- `src/recognize.js` (R0): rules, benchmark figures and limits in `docs/RECOGNITION.md`; a change of `Recognize.P`
  or of the rules increases `Recognize.VERSION` and the figures are updated from `node test/test_recognize.js`. The
  benchmark uses synthetic ink made from the recognizer's own letter templates: do not tune thresholds further on
  it; tune on drawings from the test run.
- `data/tasks.json`: every reference and mechanism step must pass `node test/test_tasks.js` (valid for
  `src/arrows.js`, stated result, no names or mechanism words in the texts shown). References are never shown before
  the answer and never judge a tester's arrows. Exception (user, 2026-11-21, page 0.5.0): an arrow task says how many
  arrows its step uses, so that the tester knows where the step ends.
- Order of work from 2026-12-06 (decision 131): no agent drawing for now (scheduled task "Daily tester" disabled; the
  job `testers` of the workflow runs only when started by hand with `testers_only`; do not switch them on again
  before the user says so). Drawings of people come first, by theme, letters first; arrows are on hold. The daily
  set holds 10 letter tasks (T6) and nothing else (`DAILY` of `tools/make_daily.js`; the builders of problems, arrow
  tasks and copies are kept and tested). Page 0.18.0: a letter task can be drawn again (`repeat`), and a drawing
  counts as one that should be read unless the tester ticks "should not be recognized" (`shouldRead: false`). A
  drawing is correct when the recognizer reads the structure asked and `shouldRead` is true; not every drawing of a
  person has to be read. Target of the letter task: 40 letters per symbol and tester (`docs/PLAN_LETTERS.md`). The
  next point describes the sets of 2026-12-07 and the builder of problems, which is on hold.
- Daily set from 2026-12-06 (decisions 120 and 121, page 0.16.0): at most 2 problems to work through with arrows
  (task type T5: entries linked by `chain`; a structure submitted is compared with every species of the problem as
  on the sites, `Tasks.speciesFound` with `src/chemkey.js`: one molecule that is the species counts, also as a
  tautomer or in another protonation state (decision 124, page 0.17.0); only the reagents that hold a carbon are on
  the canvas; no number of arrows told, nothing to reach shown; `reference` = the entries the solver finds, never
  shown) and 5 letter tasks (T6: one element other than carbon, written by hand; recorded with
  `collected: true` and no reading shown; the label of the letter is the element of the task). Sets built before keep
  their arrow tasks (T1) and copies (T2); the page and the tools handle both. Do not show a reading in a letter task
  and do not tell the tester what a problem's next structure is.
- People's arrows (decision 119): `test/fixtures/arrows_*.json` (stroke points only, as the drawings). After a change
  of `src/readings.js`: `node tools/arrow_fixture.js --write`, then `node tools/measure_arrows.js` and report the
  entries gained and lost; a change of `Readings.P` or of the ranking is accepted when no entry of a tuning fixture
  loses its accepted reading at the first rank and a held-out fixture gains one. When a readings version is tuned on
  a fixture, set its entry in `TUNED` of `tools/measure_arrows.js`. A rule that asks testers to draw in a certain way
  is not judged on entries drawn before they were told it (decision 126).
- People's letters (decision 134): `tools/letter_split.js` splits a letter drawing into bond strokes and letter
  strokes by search and gives its outcome (read, letter error, joining error). A drawing without a split is
  "undetermined": it is not used, neither as a letter sample nor in the counts of errors, and is not written to a
  fixture. Fixtures `test/fixtures/letters_*.json` (stroke points, the run of the letter, the outcome). From an
  export: `node tools/letter_split.js <export> [--out test/fixtures/letters_<date>.json]`. After a change of the
  recognizer: `node tools/letter_split.js --write` and report the outcomes per symbol; `node test/test_tasks.js`
  checks the fixtures. A letter has several ways of being written (I with or without serifs, Cl in one or two
  strokes, ...; decision 136): each is a form of the symbol, never an error; the reader keeps samples of every way,
  counts are given per symbol and per way, and no rule of the split or of the recognizer may shut a way out.
- Letter reader (decision 142): `tools/letter_reader.js`, a nearest-template reader made of people's letters, measured
  offline on the letter fixtures (`WRITERS` lists the fixtures of each writer; first 20 letters per writer and symbol
  to fit, the others held out). It is not part of the page. A variant (`P`) is chosen on the letters to fit only
  (`--choose`), never on the held-out letters; a change raises its `VERSION` and the figures of
  `docs/PLAN_LETTERS.md` and of the test in `test/test_tasks.js` are updated from `node tools/letter_reader.js`.
- Drawing page (decisions 143, 147, 148, 150, 152, 153, 154, 155, 164, 166, 167, 168, 169, 170): `draw.html`, option 1 of the user's five options (structure drawn by hand to SMILES,
  molfile, CDXML; then arrows, the sites, schemes, 3D). Independent of `index.html`, of the daily sets and of the test
  run; do not link it from the test page. From page 0.5.0 (decision 147) each press of "Read drawing" is stored in the
  Worker `curly-entries` (kind `drawing`, task `draw`, payload `page: "draw"`, `asked`, `strokes` with points and pointer
  type only, `read`; up to page 0.16.0 `flagged: "wrong"` when the person pressed "Click if reading incorrect"; from
  page 0.17.0 (decision 166) `shouldRead: true`, and `false` when the person presses "I've made a mistake" (the drawing
  is not the structure asked or breaks a writing rule; a miss without the mark is an error of the reader): the same
  entry sent again, its row replaced, decision 149; "Draw again" starts from a blank area and sends nothing; drawings
  are made with a pen only, decision 167; from page 0.18.0 a touch draws nothing once a pen has drawn, decision 168;
  pen check page `draw_diag.html`, not linked, sends nothing, decision 169; from page 0.19.0 the link option `#pen=fix`
  leaves out pen points handed over again (time stamp, then cleaning C) and records `penFix`, default unchanged, decision
  170), under the tester label
  (code of the test page kept in the browser, a link `#t=CODE`, or the field of the page); without a valid code nothing
  is sent. From page 0.12.0 (decision 160) a bar kept in view shows the person signed in (the code itself for the labels
  of `names` in `data/testers.json`, codes that are first names), "Switch tester" hands a shared device to the next
  person, each entry stays under the tester who drew it, and the writing rules are accepted per tester. From page 0.16.0
  (decision 165) `aliases` of `data/testers.json` (SHA-256 of a first name -> label) let `4f7c82a3` and `3005a301` sign
  in with a name on both pages; the entries keep the label of the code. These entries
  are not entries of the test run: `tools/replay.js` leaves them aside; do not count them with
  the entries of the test page. From page 0.6.0 (decision 148) the page has no letters step; the calibration is done
  from the recorded entries, periodically and only when the user starts it (do not change it otherwise). First
  calibration (decision 150, page 0.8.0): the symbol of a label is read by letter templates of people
  (`data/letter_templates.json`, built by `tools/make_templates.js` from the letter fixtures and the draw fixtures,
  never by hand; `Letters.own` of `src/letters.js` through the option `symbol` of `Recognize.recognize`); the
  recognizer itself is unchanged. Recorded drawings used: `test/fixtures/draw_<date>.json` (stroke points, structure
  asked, mark; only of people who agreed). After a change of the templates, of `src/letters.js` or of the recognizer:
  `node tools/make_templates.js`, then `node tools/measure_entries.js` (report read, gained, lost; a fixture used to
  choose a setting gives tuning figures). Plan of the personal letter profile:
  `docs/PLAN_LETTERS.md`, last section. Structures to draw: `data/draw_structures.json` (`tools/make_structures.js`,
  from the problems of the two sites; never by hand). After a change of the page, `src/export.js` or the recognizer:
  `npm run test:draw` (N/N passed); a change of what the page shows or records raises its `PAGE`.
  From page 0.15.0 (decision 164) the page links its guide `draw_guide/` (seven steps on screenshots, opened in a new
  tab), built by `tools/draw_guide.js`, never by hand: after a change of what the page shows, run it (`npm run test:draw`
  checks that the guide is of the current `PAGE`).
  Its pictures show every hydrogen of an atom other than carbon as H with its bond, so that the user draws them
  (decision 145, `Export.withHydrogens`); the files keep hydrogens implied.
  From page 0.11.0 (decision 155): a double bond without E/Z is plain in pictures and molfile (`Export.plainDouble`; E/Z
  comes later), no radical in the list, and the page chooses the structure with weights (one in four with two different
  elements other than carbon; B, P, Si, I, Cl, Br, F favoured; `els` of the list). From page 0.13.0 (decision 162) one menu:
  structures of 4 to 15 atoms mixed, or free drawing; larger structures stay in the list and are not offered. From page 0.14.0
  (decision 163) the choice balances the elements (`WEIGHT` of `draw.html`: N twice, O half, S included), prefers the
  structures the person has read least often (kept in the browser) and holds about three in ten with two different elements. Draw fixtures after that of 2026-12-11
  are held-out for the templates (`H_FROM` of `tools/make_templates.js`). Reading drawings by image was tried offline
  only (`tools/proto_vision/`, decision 154); decision 127 stands.
  Writing rules of the page (decision 152): `docs/WRITING_RULES.md` (rules for the person, opened and accepted on the page before the first drawing, decision 153, and
  the forms of each symbol the reader accepts); a change of the rules raises its version and `RULES` in `draw.html`
  (`versions.rules` of the entries). A charge is written in a circle (`Letters.circled`, `Letters.readDrawing`).
  Iodine is written with serifs on this page (decision 144): the page says so above the drawing (the refusal of a
  single line went with the letters step). This is an instruction of this page only; in the test run and the fixtures
  every way of writing stays a form (decision 136).
- Verified problems (decisions 128 and 129): a problem of the sites counts as verified when at least 3 visitors found
  its product without showing the answer and no remark says the problem is wrong. The sites apply the rule themselves
  (`src/verified.py` and step 3d of their scheduled tasks, from 2026-12-06): `verified` and
  `verifiedBy: { rule: "visitors" }` of a problem in their `data/problems.json` are the status; read it there when it is
  needed, it is not stored with a set and not computed here. No chemist has checked such a problem. A species of a
  problem task carries `origin` (paper, paper text, established mechanism) when the paper of its problem was read
  (`tools/make_daily.js --candidates`, from `data/candidates.json` of the One-Pot repository); nothing is guessed.
- The recognizer of the page is the only reader of testers' drawings (decision 127): no engine and no model reading
  the ink as an image is added to evaluate them.
- `src/chemkey.js` is the file of the two daily sites, copied unchanged (decision 124): never edit it here; a change
  is made in the sites first, then copied, and the SHA-256 in `test/test_tasks.js` is updated.
- Stage 3 (decision 123): on the daily sites the curly interface will be an optional step after the product is
  found; Ketcher stays the way to answer. No new tester before the improvements of letters, drawings and arrows are
  done on the present testers' drawings (decision 125).
- Daily set (`tools/make_daily.js`, `src/solver.js`, `data/daily/`): built by the workflow, never by hand. A change
  of the solver rules increases `Solver.VERSION`; `node test/test_daily.js` must pass. Do not edit `data/daily/`.
  Solver 0.2.0 refuses results no single step forms (`Solver.plausible`); sets built before are not rebuilt.
  The tool refuses an arrow task whose shown structure has an overlap; `--rebuild` (workflow input `rebuild`) builds the
  newest set again, only when it could not be published (decision 117).
  The page lists the days from `data/daily/index.json` (written by the tool); the fixed set of `data/tasks.json`
  is shown only with `?set=standard` (tests, agent testers), not to testers.
- Entries: from decision 67 (2026-11-26) the page sends them to the separate Worker `curly-entries` of this
  repository (`worker/`, `worker/README.md`; `worker` set in `data/config.json`) and still saves the file at the end
  when sending fails. Earlier rule, kept for the shared Worker: the page does not send to the Worker of
  QDher/Daily-organic-chemistry-puzzles (`puzzle-feedback`) until its branch is merged, which the user does at the
  start of stage 3 of `docs/PLAN.md` (decision of 2026-11-14, replaces that of 2026-11-13); do not switch it on or ask for the merge before that. The entry format is what `tools/replay.js` and the Worker's `mech_entries` table
  rely on: a change of a field is made in the page, the replay and the tests together. The export needs the key
  `MECH_EXPORT_KEY` (never in a repository).
  From page 0.19.1 (decision 140) the browser keeps an entry the database has confirmed as a summary (`trimmed`,
  no strokes), so that its storage is not filled; an entry not sent stays whole; a file holds whole entries only.
- Drawing entries carry `typed` (atoms and charges entered without handwriting); the replay passes them to the
  recognizer. Only handwritten letters are data for letter recognition.
- Real strokes in the repository: only with the agreement of the person who drew them, and only stroke points
  (no timing, pressure, tester label or free text). `test/fixtures/drawings_2026-11-13.json` was agreed on
  2026-11-13. The stroke points of the week files of 2026-11-20 (labels `3005a301` and `4f7c82a3`) may be used the
  same way: both testers agreed (user, 2026-11-21): `test/fixtures/drawings_2026-11-20.json` (168 drawings, with the typed
  atoms; recognizers 0.4.0 and 0.5.0 were tuned on them, so they are a regression test, not an independent measure). After a change of the recognizer, rebuild its `reads` and `recognizer` fields
  (`node tools/update_fixture.js --write`, and the same with `test/fixtures/drawings_2026-11-20.json` as first
  argument) and report the counts.
  Agreement of 2026-11-26 (decision 60): the tester and the reviewer agreed to the use of their data; the entries
  file of 2026-11-25 (read from the review page) may be used the same way, stroke points only.
  `test/fixtures/drawings_2026-11-27.json` (35 copies of two testers sent to the Worker, held-out for recognizers up
  to 0.9.0, decision 91); a recognizer change is accepted when it loses nothing on the tuning set and gains on a
  held-out fixture (decision 92).
  Agreement of 2026-12-16 (decision 161): the four people of round 1 of the drawing page (`d7ae9de7`, `f5b1f644`,
  `31611159`, `5fb9e9ce`) agreed to the use of their drawings, stroke points only.
  `test/fixtures/drawings_2026-12-02.json` (56 copies with a pen on a tablet, with the 10 of the one-off set
  pen-check; tuning data from recognizer 0.10.0 on, decision 105).
  `test/fixtures/drawings_2026-11-25.json` (21 copies, held-out for recognizers up to 0.5.0): when a recognizer is
  tuned on it, set its entry in `TUNED` of `tools/measure.js`. After a change of the recognizer also run
  `node tools/measure.js` (table of `docs/RECOGNITION.md`) and `node tools/ink_stats.js --write` (ink profile and
  letter samples of people for the agent ink, `data/ink_profile.json`, `data/letter_samples.json`).
  After a change of `tools/agent_ink.js`, the recognizer or the ink profile: `node tools/compare_ink.js` (agent ink
  against people's ink, offline). Scheduled task "Daily curly entries" (prompt in `docs/ENTRIES_TASK_PROMPT.md`,
  change both together): daily report on the entries sent to the Worker; it commits nothing.
- One-off sets (`data/sets/<name>.json`, opened with `?set=<name>`): for the next one, do not offer it as an extra
  option of the daily page and do not show a list of days or anything modelled on the daily page (user, 2026-12-04,
  decision 113: a tester was confused). The page as it is (0.15.0) still shows the button beside the days; the user
  asked for no change now.
  From page 0.19.0 (decision 132) a set marked `alone: true` is shown by itself, with one start button and no list
  of days: every new one-off set carries it. `letters-1` and `letters-2` (20 letter tasks each, `?set=letters-1`,
  `?set=letters-2`, decisions 132 and 135) are the first; a letter set holds structures with exactly one atom other
  than carbon, so that `tools/letter_split.js` can split its drawings.
  `letters-3` (76 tasks, both testers) and `letters-4` (the second tester after it; 50 tasks from decision 141), decision
  139 of 2026-12-09: sized to reach 40 letters used per symbol and tester at three drawings per task (`docs/PLAN_LETTERS.md`).
- Weaknesses seen on real input: GitHub issues with the label `weakness` and the table in `docs/WEAKNESSES.md`
  (date, component, observation, cause, status). A correction comes with a test built from the reported strokes.
- Arrow tasks show every hydrogen of an atom other than carbon as an atom with a bond (`Tasks.showHydrogens`,
  page 0.2.0, 2026-11-21); hydrogens on carbon are drawn by the tester (button H). The ids are part of the
  interface with the reference arrows (`h1` for `drawH`, `x1`, ... for the others): `node test/test_daily.js`
  checks every daily set. A change of what the page shows or asks raises `PAGE` in `index.html`
  (`versions.page` of the entries).
- Copy tasks (page 0.3.0): the reading is compared with the structure to copy before the confirmation and the
  difference is named (`Tasks.differences`); the tester still decides. A confirmed drawing is a correct label for
  training only when `target.match` is true.
- Arrow entries hold the structure and strokes read by "Apply arrows" (page 0.4.0); a change afterwards closes the
  result. The answer check is exact (`submitted.match`) and says apart when the structure is the expected one up
  to the position of hydrogens (`submitted.hydrogens`).
- Two separate choices on the page: confirming the structure given by the arrows (the recorded entry, never judged
  against the problem) and submitting a structure as an answer to the problem. Do not merge them.
- The interpreter is deterministic and never guesses: an arrow with more than one reading is an error (`ambiguous`)
  that lists the options; choosing between readings belongs to the ranking component (C3).
- Text shown to testers before they answer follows the content rules of the site repositories (no reaction names,
  no mechanism words).
- Goal of the agent task (decision 130; `docs/PLAN.md`, end of section F): agents draw human-like structures and
  arrows, flawed ones included, for a very large training set of the recognizer of the page (structures, arrows,
  later letters, and the answer "drawing not valid"). Step 1 (human-like and correct) is reached, step 2
  (boundaries of what reviewers accept) is in progress, step 3 (reproductions of people's drawings) and step 4
  (whole mechanisms held to be true) follow. Judgements of reviewers are labels for that set; they are not judged by
  what they gain for the rule-based recognizer.
- Plan of 2026-12-12 (decision 156, `docs/PLAN_INK_LOOP.md`): generated drawings read by the reader and checked by image,
  to improve the reader and possibly train small models on strokes. Nothing built; agent ink stays off (decision 131)
  until the drawing page holds drawings of at least 4 different people (decision 157: new people may draw on the drawing
  page; training on an Alliance cluster; a light reader in the page and a large one on strokes); generated drawings never
  accept a change of the recognizer (decision 92). Two rounds of people (decision 159): round 1 of 5 to 6 writers to
  refine the rules and the reader (four new people from 2026-12-16, decision 160), round 2 of about 12 under frozen
  rules; its held-out writers never drew in round 1 and never choose a setting.
- Paths towards the light recognizer (decision 138; `docs/PLAN.md`, end of section F): in the plan, none built.
  Path 1: hand drawings on the sites after the product is found, labelled by it (stage 3; when is the user's decision).
  Path 3: the trained recognizer as small learned parts on strokes, `src/arrows.js` and the valence rules as verifier.
  Path 4: reviewers see the drawings on which readers disagree, when the agent runs start again. Path 5: a letter
  reader made of the writer's own letters (enrolment; every way of writing kept). Not in the plan: an agent ink made
  by resampling the strokes of people (path 2). Decisions 125, 127 and 131 stand.
- Agent testers (john0002, john0003, ...; `docs/AGENT_TESTER.md`, `tools/agent_testers.json`): synthetic entries,
  never tester data, never counted with entries of people, never committed. Never reuse a name or change the seed
  or traits of a tester that has run; a change of `tools/agent_ink.js` increases its `VERSION` and is followed by
  `node tools/agent_convention_sheet.js` (reviewer sheet of the arrow convention, decisions 53 to 55 and 57);
  `npm run test:agent` must end with N/N passed. Daily runs: Claude Code scheduled task, prompt in
  `docs/AGENT_TASK_PROMPT.md` (change both together); its mechanical steps (tester runs, replay) run in the job
  `testers` of `.github/workflows/pages.yml`, whose artifact the task fetches (decision 72); each run is published with the review page
  (`tools/agent_review_page.html`, `tools/agent_review_data.js`); `console/` is not used.
  The review page keeps each reviewer's answers apart (`reviews/<reviewer id>/answers/...`, rules declared with the page);
  every judgement counts on its own (2026-11-16). Attempts judged in the review page are "judged agent entries" (2026-11-14): kept with the answers, right or wrong, used to find weaknesses and as labelled training examples; frequencies and model evaluations use entries of people only. A tester always judged correct, or always incorrect, with more than 98 % confidence is retired and replaced by a new tester (new name) closer to the less clear-cut cases; rules in `docs/PLAN.md`, section F.
- Remarks of testers stay in D1; never copy them into the repository.
- People are named by their tester label (`data/testers.json`, 8 hex digits) as testers and as reviewers, in every file
  (decision 115): `4f7c82a3` (the user; "reviewer B" in older texts), `3005a301` ("reviewer A" in older texts). Reviewer
  ids of the review page map to labels in `data/reviewers.json`; a new reviewer gets a line there before their answers
  are reported, and the file is published again with the review page as `reviewers.json`. No letters, no "the pen
  tester" or "the creator" for a person in new text.
- Reporting: brief, neutral and objective; state what was verified and what was not.
