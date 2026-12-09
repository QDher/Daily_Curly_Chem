# Handoff: review of 2026-12-05, decisions of 2026-12-06 (problems, letter tasks, fixture of arrows)

People-side session of 2026-12-05 and 2026-12-06. The review itself was given in the session; this file keeps what
the other side and a later session need. Figures come from command outputs of the session, with their date.

## 1. Scope

- Review of the test run, of the loop between people's entries and judged agent entries, and of the path to the two
  puzzle sites, with the results of QDher/chem-structure-reading (structure recognition from images) as a second view.
- Decisions of the user of 2026-12-06 on three of its proposals, implemented the same day (decisions 119 to 122).

## 2. Findings of the review (2026-12-05)

| Finding | Evidence |
|---|---|
| No recognizer version that came from agent drawings or reviewers' limits gained a drawing of people | 0.4.1: people's counts unchanged; 0.6.0 to 0.9.0: held-out 2026-11-27 unchanged (19 of 35 on the export), tuning set −1; gains came from people's strokes (0.10.0: 5 → 6 of 21, 18 → 21 of 35) |
| The loop is closed on two persons | the two testers are the two reviewers; the pen ink target is one handwriting (B27); limits of 0.7.0 and 0.9.0 are one reviewer's 50 % points |
| Labels "too permissive" and "misread" have no route into the recognizer | they may only make the reading stricter (decision 50), and a stricter rule rarely gains a held-out drawing (decision 92); B13, B16, B17 open since 2026-11-20 and 2026-11-24 |
| The ink target follows the recognizer | recognizer 0.10.0 moved john0012 from 50 % to 59 % read |
| The use on the puzzle sites was not specified and not exercised | `docs/PLAN.md` says both "replaces Ketcher" and "optional step after the product is found"; copies show the difference from a target, which a puzzle does not have (33 of 76 confirmed copies were not the target before page 0.3.0) |

Coverage of the published problems by the tools as they were (one run on 2026-12-05, both `data/problems.json`,
127 problems, builder limits and solver 0.2.0; scratch script, not in a repository):

| | Undergraduate | Graduate | Advanced | Name Reaction | All |
|---|---|---|---|---|---|
| Species in the scene format | 150/153 | 144/152 | 168/199 | 159/167 | 621/671 |
| Species accepted as a copy | 106/153 | 73/152 | 49/199 | 125/167 | 353/671 |
| Transitions between listed species drawn as one entry | 38/122 | 41/121 | 22/168 | 47/133 | 148/544 |
| Problems with every transition drawn | 1 | 4 | 0 | 2 | 7 |

## 3. Decisions of 2026-12-06 and what was built

| Decision | Built | Where |
|---|---|---|
| 119, fixture of people's arrows | `test/fixtures/arrows_2026-12-04.json` (124 entries, Worker export of 2026-12-06), `tools/arrow_fixture.js`, `tools/measure_arrows.js`, a test that keeps the ranks | `docs/DECISIONS.md` 119 |
| 120, problems replace the arrow tasks of the daily set | builder, page 0.16.0 (T5, `chain`, `submitted.found`), `Tasks.speciesFound`, `Tasks.sameUpToProtons`, `Tasks.chainSpec`, `Tasks.runChain`, `Solver.solveFrom` | 120 |
| 121, letter tasks replace the copies of the daily set | builder (`LETTERS`, 96 structures), page 0.16.0 (T6, `collected`) | 121 |
| 122, agent testers on such sets | script 0.3.0, review data 0.11.0 | 122; board R10 |

Figures of 2026-12-06:
- Arrows, readings 0.2.0: accepted reading first in 74 of the 85 entries recorded with readings 0.1.0 (77 when
  recorded) and in 39 of 39 recorded with 0.2.0; against readings 0.1.0: 2 gained, 4 lost. Pen 101 of 110, mouse 12
  of 14. The entries recorded with 0.1.0 were drawn before the rule of decision 110 was told.
- Problems: 21 of 94 eligible problems qualify; their references have 1 to 3 entries and reach the product in 2.
- One agent run (john0010) on a set built for 2026-12-07 in a scratch folder: 3 of 3 reference entries accepted, 2 of
  5 letter tasks drawn (O, N) and read as asked, 3 not drawn (Br, Cl, S: no letter sample of people), replay 5 of 5.

## 4. Not done: proposals of the review and points raised with them

| # | Proposal | State |
|---|---|---|
| 1 | Write what stage 3 is into the plan (answer input or step after solving, which levels, what counts in the score) and take the coverage of the problems as a readiness criterion computed by the builder | not done; the coverage was measured once (table above); the tool for it is not in the repository |
| 2 | Puzzle mode | done as decision 120, with these parts open: comparison by `src/chemkey.js` (B40), reagents given as text only, a proton handed over inside one molecule (B39), no trail of the structures as a row of pictures (a line of text says what is found) |
| 3 | Fixture of arrows | done as decision 119; open: B37 (next fixture, labels checked by reviewers, case 22 and B19 measured before a change) |
| 4 | More testers before more rules (B8) | open, user |
| 5 | Reduce the agent loop: a pass or fail run in the workflow without daily review, panels only for a question raised by people's failures, reviewer time on people's entries, ink recalibrated on a fixed schedule, B13, B16, B17 closed or given their own criterion | not done, not decided |
| 6 | Letters: buttons as default, typed group labels (Me, Bn, Ts, OTBS), a letter reader | letter tasks collect the data (decision 121); typed group labels not done; reader not chosen (B38) |
| 7 | Second reader offline: the fixture drawings as images read by the engines of QDher/chem-structure-reading (DECIMER has a hand-drawn model) | not done; installing the engines needs the user's agreement |
| 8 | Reference steps verified by a second independent reading before stage 3; the source of each intermediate (`candidates.json` of the One-Pot repository) carried into `problems.json` | not done |

Points left for the user from the letter proposal: a writer mark in a letter fixture (needed to measure a reader across
writers; fixtures carry no tester label today); whether the reading stays hidden in letter tasks (built hidden);
written carbon (left out).

## 5. Files

New: `tools/arrow_fixture.js`, `tools/measure_arrows.js`, `test/fixtures/arrows_2026-12-04.json`, this file.
Changed: `index.html`, `src/tasks.js`, `src/solver.js`, `tools/make_daily.js`, `tools/failures.js`, `tools/measure.js`,
`tools/agent_tester.js`, `tools/agent_review_data.js`, `test/test_tasks.js`, `test/test_readings.js`,
`test/test_daily.js`, `test/test_page.js`, `test/test_agent.js`, `CLAUDE.md`, `README.md`, `docs/` (BOARD, CONTEXT,
DECISIONS, INTERFACES, PLAN, PLAN_LETTERS, AGENT_TESTER). Not changed: `data/daily/` (the workflow builds the first
set of the new kind), `src/readings.js`, `src/recognize.js`, `tools/agent_ink.js`, `tools/agent_review_page.html`, the
Worker, the two scheduled tasks and their prompts, the two site repositories.

## 6. To check after the push

- The first scheduled build after the push: `data/daily/latest.json` with tasks of types T5 and T6, `npm test` green
  in the workflow, the site published; the job `testers` (script 0.3.0) and the run of "Daily tester" on it.
- The first entries of people on a problem and on a letter task in the Worker export: `chain`, `submitted.found`,
  `collected`; `node tools/replay.js`, `node tools/failures.js`, `node tools/measure.js --entries`.
- The testers are not told yet that the daily page changed (problems, letters written by hand, no reading shown).

## 7. Decisions of the user on the open points (2026-12-06, after the page on the eight open points)

| Point of section 4 | Decision or answer | Where |
|---|---|---|
| 1 | Stage 3 is the optional step after the product is found; Ketcher stays | decision 123; open: B41 (does the problem task of the test page show the product) and coverage as a criterion |
| 2 | A structure counts as a species when one molecule is that species, also as a tautomer or in another protonation state (the sites' `src/chemkey.js`, page 0.17.0); only the reagents that hold a carbon are drawn (18 of 94 problems qualify) | decision 124; open: a proton handed over inside one molecule (B39) |
| 3 | No new tester for now | decision 125 |
| 4 | Asked for more detail on what a smaller agent loop would take (a page was made). Then the user restated the goal of the agent task: the proposals are weighed again against it, none is applied (section 8) | decision 130; open: B44 |
| 5 | Question answered in the session: the letter tasks collect labelled letters; the recognizer still reads letters with its templates until a reader is built and accepted on them. User, later the same day: no action on this point until the new recognizer is in; asked whether this can be enforced (answered in the session: a rule for sessions, or a test that pins the letter reading and stops the deployment when it changes; neither is in place). On hold (user, 2026-12-06): nothing is added for this point for now | B38 |
| 6 | Question answered in the session: the engines measured in QDher/chem-structure-reading are DECIMER, MolScribe and MolParser; the reading by eye in a session (Claude reading the image) was the reference they were compared with, and was itself checked on 3 of 28 structures only. Reading the fixture drawings as images in a session is possible without any installation and not done. User, later the same day: the recognizer of the page is kept | decision 127 |
| 7 | Question answered in the session: `candidates.json` of the One-Pot repository holds 185 intermediates with their source (104 drawn in the paper, 29 from its text, 52 from the established mechanism) for 71 sequences read; 7 of these sequences are used in problems; the 93 problems of the window keep `label` and `forms` only, none is verified. User, later the same day: a problem counts as verified when several people found the answer and no note says it is wrong; sources carried over to problems and intermediates . Then: the sites follow the rule, with 3 visitors | decisions 128 and 129 |
| 8 | No change; a rule is not validated on entries drawn before the testers knew it | decision 126 |

## 8. Agent task weighed against its goal (decision 130): proposals of the session, not decided

The goal is in `docs/PLAN.md` (end of section F). The six proposals for a smaller agent loop, seen again:

| Proposal of point 4 | Under the goal of decision 130 |
|---|---|
| 1. Daily run as a pass or fail check, no daily review | Stands, for another reason: step 1 is reached, so the plain attempts of a daily run no longer answer a question. Reviewer time goes to panels (step 2) and to reproductions (step 3) |
| 2. Panels only on a question raised by people's failures | Reversed. Panels are the instrument of step 2 and have to cover the ink measures. Failures of people set the order of the panels, not whether one is made |
| 3. Reviewer time on people's entries | Kept as a preparation of step 3: a drawing of a person is a reference only once its label is checked ("did the person draw the structure asked") |
| 4. Agent ink on a fixed schedule | Stands, stronger: a training set has to be made again from a recipe, so every generated drawing records the ink version, the profile, the seed and the value of every measure |
| 5. B13, B16, B17 closed or given a criterion | Not closed. These judgements ("should not give the structure", "misread") are examples of drawings the recognizer should refuse |
| 6. Who | Agent side, unchanged |

What the goal needs and the repository does not have:

- One question and one meaning of "correct" for the reviewers, asked without showing what the drawing was meant to be.
  The review page has several questions today ("should it have given the right structure", "was the outcome right",
  "is the letter attached", "is it a double bond"); as training labels they have to mean one thing.
- Boundaries: 9 measures were put on panels so far (6 of the arrow convention, 3 of copies), each alone with the others
  at the median of people. Combinations of measures, the other elements and the bond measures (wobble, corners, ring
  closing) have no boundary. The two reviewers agree less near a boundary (kappa 0.71, then 0.55): the share of
  "yes" per value is a better label than one limit.
- Step 3: checked labels on the references (294 copies, 124 arrow entries, none checked by a reviewer); the layout of
  the person (the ink takes a scene with coordinates, so the scene read from the person's drawing can be given to
  it: not tried); the ink measures of one drawing instead of the pooled profile.
- The answer "drawing not valid": what the recognizer returns and from which drawings it learns it (the refused side
  of each boundary; B13, B16, B17).
- Measure of the result: on drawings of people only (rule already in force). The ink is fitted to two hands; how
  human-like it is for other people cannot be measured before other people draw (decision 125 holds new testers).

Side proposal of the user (not decided): the user gives a reaction sequence with every intermediate, one bond made or
broken per structure, and the correct arrows, as the source of truth; agents reproduce it, either from the structures
alone (they find and draw the arrows) or by drawing the structures as people do with exactly the arrows given.
Comments of the session:

- It gives what the repository lacks: arrows that a chemist wrote. The reference entries of the problem tasks are found
  by the solver, and a model judged 95 of them: sound 50, doubtful 30, wrong 15.
- Format: SMILES carry neither arrows nor which atom is which from one structure to the next. Either the atoms are
  numbered the same way through the sequence (atom maps) and the arrows are written apart, or the ChemDraw file is
  given as CDXML, which keeps the atoms, their positions and the arrows. Reading arrows from CDXML is not tried.
- Check without a person: the arrows of a step, applied by `src/arrows.js` to its structure, must give the next
  structure (the check `data/tasks.json` already passes).
- One bond at a time: a concerted step (substitution in one step, elimination, pericyclic) has no species between its
  bond changes, so one bond per structure would draw species that do not exist. One elementary step per structure,
  with as many arrows as it has, keeps the sequence true; the interpreter and the ink handle several arrows.
- From the structures alone: when every intermediate is given, the arrows of a step follow from comparing two
  structures; the solver does this without chemical reasoning, and the result measures the solver against the true
  arrows. Chemical reasoning is needed only when intermediates are left out.
- With the arrows given: this is what the ink does today; the drawings carry true labels by construction and serve
  step 4. For training a recognizer the label has to match the drawing; the chemistry being true matters for what
  people will draw and for the sites.
- The same sequences can be problem tasks for the testers, with a reference that is true (18 of 94 problems qualify
  today and few references reach the product).

## 9. Order of work before agents draw again (decision 131)

Decided by the user after section 8: no agent drawing for now; people draw first, letters first; arrows on hold. Done
in this session: scheduled task "Daily tester" disabled; workflow job `testers` only by hand; the daily set holds 10
letter tasks (boron added, 104 structures); page 0.18.0 (a letter task can be drawn again, `repeat`; tick "should not
be recognized", `shouldRead`). Target: 40 letters per symbol and tester (`docs/PLAN_LETTERS.md`, with the figures it
rests on).

Next, in order: (1) count the letters per symbol and tester from the export once entries exist, and build the fixture
and the measure of letters (B38); (2) the letter reader, as a part of the recognizer of the page, accepted on held-out
letters; (3) the task of full structures by theme (10 a day per tester; the same tick; `Tasks.differences` already
names what differs), not built yet; (4) a new agent ink from the correct drawings; (5) the agent task again (B44).

Not done: the count of letters per symbol is not shown to the testers or reported by the scheduled task "Daily curly
entries"; the review page has no view of the letter entries.

Added the same day (decision 132): a letter set on its own link, `?set=letters-1` (20 letter tasks, two per element),
done in addition to the daily sets; page 0.19.0 shows a one-off set marked `alone` without the list of days.

First letters (decision 133): the set `letters-1` was drawn by `4f7c82a3` on 2026-12-06: 67 letters, 5 to 8 per symbol.
Its entries were sent under the other tester's label (the browser held that code) and were corrected in the entry
store. Before a tester draws on a device another tester used: "Switch tester" on the page.

Split of the letter drawings (decision 134): `tools/letter_split.js`, fixture `test/fixtures/letters_2026-12-06.json`
(49 of the 67 drawings; the 18 without a split are not used). Table and reading in `docs/PLAN_LETTERS.md`.

Second letter set (decision 135): `?set=letters-2`, made as the first, structures with one atom other than carbon only.

2026-12-07: the set `letters-2` was drawn (90 drawings, 75 used, fixture `letters_2026-12-07.json`); results and the
counts per way of writing in `docs/PLAN_LETTERS.md`. Open: Si (rarely split), the 4 structures with two letters.

2026-12-07 (decision 137): Si with one bond (SiH3), 8 structures, first in the Si line of the letter list; check the
split of the first SiH3 drawings (`tools/letter_split.js` 0.2.0 allows a wider label of four characters, untested).

2026-12-07 (decision 138): four paths towards the light recognizer are in `docs/PLAN.md` (end of section F): labelled
hand drawings from the sites (stage 3), learned parts on strokes with the interpreter as verifier, reviewers shown the
drawings on which readers disagree, a letter reader made of the writer's own letters. Nothing is built. Next for a
session (B45): the reader of the trial as a tool, measured on the two letter fixtures per symbol and per way of
writing; the script of the trial was not kept in the repository, the method and the figures are in the plan.

2026-12-08: the second tester (`3005a301`) drew `letters-1` and `letters-2` (121 drawings, 93 used, fixture
`letters_2026-12-08.json`, both sets in one file, tasks `let1-…` and `let2-…`). The daily sets of 2026-12-07 and
2026-12-08 of `4f7c82a3` (109 drawings) were counted from the export and not written to a fixture. SiH3 is split in 8
of 8 drawings and its label is not read. Trial with two writers for path 5: own letters 87 %, the other writer's
letters only 69 %. Tables in `docs/PLAN_LETTERS.md`. Open: a fixture for the daily letters; B, S and Si often without a
split (structures where the atom has several bonds).

2026-12-09 (decision 139): sets `letters-3` (both testers, 76 tasks) and `letters-4` (`3005a301` after it, 63 tasks) to
reach 40 letters used per symbol and tester by 2026-12-11. Sizing and the share of drawings with a split per kind of
structure: `docs/PLAN_LETTERS.md`. Next: after the sets are drawn, export, split per tester (the tool filters by date
only: give it the rows of one tester), counts against the target, fixtures. The page test of the repository's daily set
was corrected (it asked for a problem in a set of letter tasks only).

2026-12-09 (decision 140, weakness case 24): page 0.19.1. The browser storage of a tester was full after about 340
entries and the page stopped keeping entries without a word; after a reload the later tasks were shown as not done.
Entries the database has are now kept as summaries. Open: an entry not confirmed when the page is closed is not sent
again by a later visit. When counting letters of `letters-3`: tasks 17 to 25 of `3005a301` hold 4 to 8 drawings each.

2026-12-09 (decision 141): count of all letter drawings: `4f7c82a3` has reached 40 letters used for every symbol;
`3005a301` misses B 17, Br 7, Cl 19, F 7, I 21, N 15, O 1, P 10. `letters-4` rebuilt with 50 tasks for these (kinds of
structure with the best share for that tester). Next: count again once `letters-4` is drawn.
