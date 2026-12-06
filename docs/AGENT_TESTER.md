# Agent testers: synthetic drawing data, every tester every day

Decisions of the user: agent testers named john0002, john0003, and so on (2026-11-14); every tester of
`rotation` runs every day (2026-11-16; one per day before); the daily run is a Claude Code scheduled task that adds each run to the review page (2026-11-16;
it replaces the Claude Console deployment of 2026-11-14, whose files in `console/` are kept but not used). They know the correct answer of every task; only the drawing of arrows, bonds and
atoms is under test, with two traits: precision and reproducibility (consistency). Each run also reports what
it saw on the page.

Files: `tools/agent_testers.json` (testers and rotation), `tools/agent_ink.js` (ink from the traits),
`tools/agent_tester.js` (drives the page), `test/test_agent.js` (`npm run test:agent`),
`tools/agent_review_data.js` (run record to review files), `tools/agent_review_page.html` (review page),
`tools/agent_convention_sheet.js` (reviewer sheet of the arrow convention, written to `tools/agent_convention_sheet.html`),
`docs/AGENT_TASK_PROMPT.md` (prompt of the scheduled task), `console/` (Console resources, not used).

Paused on 2026-12-06 (decision 131): no agent drawing until the letters and the drawings of people have been worked
on. The scheduled task "Daily tester" is disabled and the workflow job `testers` runs only when started by hand with
`testers_only`. The text below describes the task as it ran until then.

## Goal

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

Open after this decision (board B44): one question and one meaning of "correct" for the reviewers, since the
judgements become training labels; the list of ink measures with a known boundary; what step 3 needs (checked
labels of the references, the layout of the person, the ink measures of one drawing).

## What the data are and are not

- **Synthetic.** A model has no hand: the ink is made by code from the intended arrows or structure, with noise
  and habits set by the traits of the tester. The model (Claude, in the scheduled session) runs the script, checks
  the output, looks at the readings that went wrong, reviews the chemistry of the day's reference steps and writes
  the report. It does not draw stroke by stroke and does not set the traits.
- **Use:** pre-training of the recognition model (R2) and of the arrow-reading ranker (I1), with exact labels (the
  intended structure or arrows of every attempt are in the run record); a daily end-to-end check of the page, the
  entries file and the replay; feedback on the page and on the reference steps.
- **Not tester data.** Agent entries are never counted in the readiness criteria of the test run (`docs/PLAN.md`,
  section F), in the start conditions of phase 4 (drawings, visitors) or in the "at least 3 different visitors"
  rule. Every evaluation of a model and every frequency figure use entries of people only. The gap between models trained on
  synthetic ink and their results on human drawings is measured on the human entries.
- **Judged agent entries and replacement (2026-11-14).** Attempts judged by the user in the review page are "judged agent entries" (2026-11-14): kept with the answers, right or wrong, used to find weaknesses and as labelled training examples; frequencies and model evaluations use entries of people only. A tester always judged correct, or always incorrect, with more than 98 % confidence is retired and replaced by a new tester (new name) closer to the less clear-cut cases; rules in `docs/PLAN.md`, section F.
- **Letters are typed**, not handwritten: the only letter shapes available are the recognizer's own templates
  (`src/glyphs.js`), so handwritten letters from them would test the recognizer against itself. Atoms other than
  carbon and charges are placed with the row of atoms, as testers may do. Letter recognition needs letters from
  people.
- **Hydrogens on heteroatoms** (user, 2026-11-16): only hydrogens on carbon are implicit. From ink 0.2.0 (script
  0.1.3), every hydrogen of N, O, S, ... in a copy is drawn as a bond stroke with a typed H at its end, as long as the
  other bonds, with the geometry of the review page (C=N-H bent at 120 degrees, two H at +-120 degrees, ...); a bond
  between two labels keeps at least 0.6 of its length (gap at most 0.2 bond at each end). The page cannot yet read a
  hydrogen written next to a heteroatom (NH2 as a label, items 7 and 8 of `docs/PLAN_DRAWING.md`). Structures shown
  in the review page and in the run record carry the hydrogen counts (`h`, from script 0.1.2).
- **Not calibrated yet.** The noise levels are set by hand. After the first files of testers, measure endpoint
  gaps, bond angle and length errors and arrow end distances on human drawings (`test/fixtures/`, tester files)
  and set `PRECISION` in `tools/agent_ink.js` to match (a change of the ink raises its `VERSION`).
- Mouse only; stroke timing is not human (a point every 3 to 12 ms); the questions at the end, remarks, the
  draw-and-arrows tasks (T3) and the votes on mechanisms (T4) are not done.

## Script 0.3.0: problems and letter tasks (2026-12-06, decisions 120 to 122)

Written by a people-side session so that the daily runs keep working on the sets built from 2026-12-06 on; for the
agent side to review (board R10).
- A problem (T5) is done along its `reference` (the entries the solver found, `tools/make_daily.js`): each entry is an
  arrow attempt recorded with type T1 and the task id `<problem id>.<entry>` (fields `puzzle`, `chain`, `gives`), drawn
  with the same ink and convention as an arrow task (rule breaking included), accepted when a reading gives the
  structure of the entry, submitted, then continued from ("Continue from this structure"). The tester stops at the
  first entry not read as intended after two attempts. The agent knows only the reference, which is shorter than the
  problem in most cases (it reaches the product in 2 of 21 problems on 2026-12-06).
- A letter task (T6) is done as a copy recorded with type T2 and `letters: true`: every atom other than carbon is
  written by hand with a letter sample of people (the first of 8 seeds in which nothing is typed). The page shows no
  reading; the outcome says what its silent reading gave ("confirmed": the structure asked; "flagged": another one,
  with `reasons`). An element without a letter sample of people is not drawn (attempt 0, `not-drawn`): on 2026-12-06
  samples exist for O and N (and a few H, Si, I, + and −).
- Review data 0.11.0 keeps these fields and gives a problem's entries the conditions of the problem and their own
  reference arrows. The review page is unchanged: it shows them as arrow attempts and copies.
- Summary of the run record: `problems` (tasks, entries, accepted, productReached) and `letters` (tasks, readAsAsked,
  readOtherwise, notDrawn); the console lines "arrow tasks" and "copy tasks" count them too.
- Option `--daily FILE` of the script and of the review data: a set served in place of the newest one (tests).

## Testers

| Name | Label in entries | Precision | Consistency | Seed |
|---|---|---|---|---|
| john0002 | `cf87ec24` | high | high | 1101 |
| john0003 | `55a54912` | high | low | 2203 |
| john0004 | `4f85c0b1` | low | high | 3307 |
| john0005 | `cdf81363` | low | low | 4409 |
| john0006 | `8d3f6873` | high | high | 5501; pen, hand 0.87 |
| john0007 | `770f7a8b` | low | low | 6607; pen, hand 0.87 |
| john0008 | `d37c5816` | high | low | 7703; touch, hand 1 |
| john0009 | `c6a16cb5` | low | high | 8809; mouse, hand 0.04 |
| john0010 | `c013c4e2` | medium | high | 9901; pen, hand 0.87 |
| john0011 | `cca3b9fa` | medium | low | 11003; touch, hand 1 |
| john0012 | `3458fc1d` | medium | low | 12107; pen, hand 0.87 |
| john0013 | `a85e7e53` | low | high | 13209; pen, hand 0.87 |

From 2026-11-26 (request R4, decision 62) the rotation is john0006 to john0009, drawn with ink 0.5.0 (section "Ink of
people"); john0002 to john0005 have no pointer type, left the rotation and keep their runs and answers.
From 2026-11-30 (ink 0.13.0, decisions 94 and 95) the rotation is john0010, john0007, john0011, john0009: john0006
and john0008 left it and keep their runs and answers (section "Ink 0.13.0").
From 2026-12-03 (decision 100, user: pen testers only for now; the page is tuned for pen users first) the rotation
is john0010, john0007, john0012, john0013, all with a pen: john0012 and john0013 have the traits of john0011 (touch)
and john0009 (mouse), which left it and keep their runs and answers (section "Pen testers only").

- **Precision** (noise of one drawing, fractions of the bond length L): high = bond ends 0.05, atom positions
  0.04, arrow start and end 0.07, clicks 0.05, rotation 2°; low = 0.16, 0.12, 0.22 and 0.25, 0.18, 7°. From ink
  0.4.0 the noise moves an arrow end only inside the place the convention allows, and a rule of the convention is
  broken on purpose in 20 % (high) or 40 % (low) of the arrow attempts (below).
- **Consistency** (reproducibility): each tester has fixed habits drawn from its seed: drawing scale and rotation,
  how many bonds go into one stroke, stroke direction, side and gap of the second line of a double bond, gap left
  before an atom label, arrow bend and side, where an arrow from a lone pair starts, how short of the target it
  stops, whether a new single bond ends at the middle or on the receiving atom, where a charge is clicked, drawing
  speed; from ink 0.4.0 also where an arrow starts on a bond or a multiple bond and how often it starts at a charge
  sign (drawn from a random stream of their own, so the other habits and the copies are those of ink 0.3.0 for the
  same seed). At each drawing the
  habits move towards a new random set by a factor of 0.1 (high consistency) or 1 (low: drawn anew each time).
- **Label**: first 8 hex digits of the SHA-256 of `agent-<name>`. That code opens only the page served locally by
  the script (with its own tester list); it is not valid on the live site and is not in `data/testers.json`.
- **Daily testers**: every tester listed in `rotation` runs every day (user, 2026-11-16), so each date has one
  run per tester. Each tester draws the standard set at every run: its 6 arrow tasks and 4 copies are the fixed
  panel on which reproducibility is measured across runs; the daily set adds new tasks. (`--agent auto` of the
  script still picks one tester by date, counted from 2026-11-15, for local runs.)
- **More testers**: add a name, traits and seed to `tools/agent_testers.json` and to `rotation`. Never reuse a
  name and never change the seed or traits of a tester that has run. A tester listed in `rotation` runs from the
  next day on; one removed from it stops (its runs stay on the review page). The run id is `<date>_<tester>`.

## Arrow convention (ink 0.4.0, 2026-11-26)

Decisions 53 to 55 (`docs/DECISIONS.md`), rules in `docs/handoff/arrow-convention_2026-11-26.md`, request R3 of
`docs/BOARD.md`; implementation: decision 57. L: bond length of the structure shown (1.5 units).

| Case | Start | End |
|---|---|---|
| 1. From a lone pair or a charge | in a direction at least 30° from each bond of the atom (the habit of facing the target is kept inside that sector), 0.15 to 0.3 L from the atom and at least 0.15 L from every bond line; on a charged atom, at the charge sign (habit, 0 to 60 % of the arrows; the sign's place as written by the test page) | – |
| 2. From or to a single bond | on the line (within 0.1 L), 25 % to 75 % of the bond; a short arrow (bond to one of its own atoms) keeps its start on the bond and has an arc at least 0.3 L high | on an atom: within 0.2 L, in a direction at least 30° from each bond of that atom, nearest to the start |
| 3. From or to a multiple bond | to another atom (new bond): 55 % to 75 % toward the atom that forms the new bond, the arc bulging on that atom's side; toward its own atom or an adjacent bond: as case 2 | on a bond that gains an order: 30 % to 70 % of its line (middle half, and 0.3 L from both atoms for implicit carbons); a new single bond: at the middle (45 % to 55 %) or on the receiving atom (habit), both right |

- Noise of the precision level is applied inside these places (a few draws, else the noiseless point); the ends of
  a stroke are not moved by the wobble of the line. Every arrow is at least 0.6 units long along its path (the page
  drops strokes shorter than 0.5 units).
- Rule breaking (decision 55): an arrow attempt breaks one rule with probability 20 % (john0002, john0003) or 40 %
  (john0004, john0005), drawn from a stream of its own. The rule is drawn among those that apply to the arrows of
  the step, then the arrow among those it applies to; the other arrows follow the convention. Rules:
  `lp-start-on-bond` (start 0.15 to 0.3 L along a bond of the atom), `lp-start-far` (0.5 to 0.65 L from the atom,
  in the free sector), `bond-start-outer` (6 % to 20 % or 80 % to 94 % of the bond), `short-off-bond` (0.3 to
  0.45 L off the bond line), `multiple-start-far-half` (25 % to 45 % toward the atom that forms the bond),
  `pair-end-between` (62 % of the way to the receiving atom up to 0.3 L from it). Copies are not affected.
- Record: each arrow attempt of the run record has `convention` (`'ok'`, or `{ arrow, rule, text }`, arrow counted
  from 1 in the order of the reference) and `arrowCases` (start and end of each arrow: `lp`, `charge-sign`, `bond`,
  `bond-short`, `multiple-toward`; `atom`, `bond`, `pair-middle`, `pair-atom`, `pair-between`); the run summary
  counts `arrows.ruleBroken`. Review data 0.5.0 keeps both fields in `runs/<runId>.json`. This is the generator's
  intent, not a judgement; the review page does not show it, and reviewers answer on what they see.
- Reviewer sheet (board item B10): `node tools/agent_convention_sheet.js` draws, with this ink without noise, a right
  and a wrong arrow for each rule that is broken on purpose, plus the right variants (start at the charge sign, end
  on the receiving atom, end on a bond or an atom), on two small steps; the place each rule allows is shaded. It is
  published with the review page as `convention.html` and shown in its "Arrow convention" panel. A change of the ink
  or of the convention: run it again (`npm run test:agent` checks that the file is current).
- Check of the rules (`npm run test:agent`): on the sheet's two steps, 600 attempts per step (four testers), every
  arrow that follows the convention starts and ends where the rules allow, and in a broken attempt exactly one
  arrow breaks exactly the rule stated; rates within 5 points of 20 % and 40 % over 600 attempts per tester. The
  same check on the arrow tasks of the standard set and of the daily sets of 2026-11-19 to 2026-11-24 (4,080
  attempts, session of 2026-11-26): no deviation.
- What the page does with them (same 4,080 attempts, read by `src/readings.js` in Node, not in the browser): the
  intended structure among the readings for 98 % of the attempts that follow the convention (first reading 87 %);
  for the rules broken: `lp-start-on-bond` 95 % (first reading 39 %), `lp-start-far` 85 %, `bond-start-outer`
  98 %, `short-off-bond` 99 %, `multiple-start-far-half` 91 % (35 attempts), `pair-end-between` 4 of 6. An arrow
  that ends at the middle of a new bond whose atoms are farther apart than `pairReach` (4.5 units; `t1-cc-bond`,
  5.1 units) gives no reading as intended although it follows the convention (known since 2026-11-14; not changed,
  thresholds are set on drawings of people).
- Comparison run (2026-11-26): the four testers with ink 0.4.0 on the seeds and the daily set (2026-11-24) of the
  scheduled run of 2026-11-25 (ink 0.3.0), arrow tasks only (`--types T1`), published as
  `2026-11-25_<tester>_ink0.4.0`. Arrow tasks on the first attempt and first reading / accepted, of 11 per tester,
  ink 0.3.0 → 0.4.0: john0002 6/10 → 7/11, john0003 6/10 → 6/9, john0004 5/10 → 5/10, john0005 8/10 → 7/11; 10 of
  47 attempts broke a rule on purpose. `t1-cc-bond` gave no reading for all four with ink 0.3.0; with 0.4.0 it is
  read when the arrow ends on the receiving carbon or between (2 testers) and not when it ends at the middle
  (`pairReach`). New with 0.4.0: john0003 `d20261124-a1` (board item B19, lone pair of an atom with three bonds).
- Retirement rule (`docs/PLAN.md` F, board item B12): with one rule broken in 20 % of the arrow attempts, a precise
  tester's arrows cannot all be judged "correct" when reviewers answer "should not give the right structure" for the
  broken ones; copies have no rule breaking. The bound is still computed over all judged attempts, as decided.

## Ink of people (ink 0.5.0, 2026-11-26)

Request R4 of `docs/BOARD.md` (`docs/handoff/request-R4-agent-side_2026-11-26.md`), decision 62. For testers with a
pointer type (john0006 and later); the others draw as with ink 0.4.0 (same strokes for the same seed).

- Habits from `data/ink_profile.json` (people's ink per pointer type, in bond lengths L): joint gap, wobble, second
  line spacing, length and shift, letter height and gap. A tester's habit is a position (quantile) between p10 and
  p90 of people: precise testers p25 to p50 on the side of a measure that is worse (joint gap, wobble), p50 to p75
  for the length of a second line, p25 to p75 for the others; imprecise testers p50 to p90, p10 to p50 and p10 to p90.
  Consistency moves the position per drawing as for the other habits; each stroke varies it a little (0.05). A
  pointer type with fewer than 10 values of a measure uses the pen values (mouse: letters).
- Strokes: a stroke end at a corner with other bonds stops short of it by about half a joint gap; the bow of a line is
  the wobble (largest deviation over the chord); a second line has the spacing, the length (shorter over longer) and
  the shift along the bond of the profile. Arrows are unchanged (convention of ink 0.4.0).
- Handwritten letters: each atom other than carbon (H of N, O, S included) is written by hand with probability
  `hand` (0.5 until ink 0.7.0; then the share of people with the same pointer type, section "Ink 0.7.0"), with a sample of `data/letter_samples.json` of the same label (O, N, Si, H; those of the tester's
  pointer type when there are 3 or more), scaled to the letter height habit, the bond ending at the letter gap from
  the letter; other labels, and atoms not written, are typed with the row of atoms. A negative charge is written
  with a "-" sample with the same probability; other charges are typed. Samples are single letters: from letter
  samples 0.4.0 (decision 86) a group written in one piece ("OH", "NH2") is left out by its strokes and shape, and
  from 0.5.0 (decision 88) also any label in which recognizer 0.8.0 finds hydrogens written with it (151 samples).
  Before 0.4.0, copies of ink 0.8.0 to 0.11.0 could write "OH" for a bare O: 40 of the copies published up to
  2026-11-30; `tools/measure.js` sets the judged ones apart.
- Boundary attempts (request R4, part 3): in 20 % (precise) or 40 % (imprecise) of the copy attempts one measure is
  set for the whole drawing across its range: gap between bond and letter 0 to 0.5 L, length of a second line 0.3 to
  1.0, spacing of a second line 0.05 to 0.4 L (the measure is drawn among those that apply). Recorded as
  `boundary: { name, value }` (null otherwise); `hand` lists the letters and signs written by hand. Neither is shown
  to reviewers. `node tools/agent_boundaries.js --runs <dir> --answers <dir>` gives, per measure and band of values,
  the attempts, the share judged "should be read" and the share read by the page.
- Check (session of 2026-11-26, recognizer 0.5.0, copies of the standard set and of the daily sets of 2026-11-17 to
  2026-11-24, 3 seeds, read in Node): read exactly, ink 0.4.0 testers 94 %, 97 %, 43 %, 35 %; ink 0.5.0 testers
  john0006 75 %, john0007 40 %, john0008 67 %, john0009 42 % (copies with handwritten letters 68 %, 35 %, 61 %, 36 %;
  typed only 100 %, 72 %, 95 %, 77 %). People (`node tools/measure.js`): 49 % on the tuning set (46 % with
  handwritten letters), 24 % held-out. Most copies not read exactly have an atom read wrong, with handwritten
  letters, as for people. In the browser (`tools/agent_tester.js`, date 2026-11-26, standard set and daily set of
  2026-11-25): copies confirmed on the first attempt 7, 3, 5, 6 of 9 (john0006 to john0009), arrow tasks on the first
  reading 10, 9, 9, 8 of 11; no page error; every entry replays.

## The standard set as boundary panel (ink 0.6.0, 2026-11-26)

Decision 63 (user: more variance on the standard set, to find sooner what reviewers accept; standard copies at every
run). On the standard set (same molecules every day, so that only the deviation changes):

- Every arrow attempt sets one measure of the convention on one arrow at a value drawn across its range (the other
  arrows follow the convention; no rule is broken on purpose there): start from a lone pair at 0.05 to 0.7 L from the
  atom (`lpDistance`) or at 0 to 90 degrees from its nearest bond (`lpAngle`); start on a bond at 0 to 0.5 of its
  length from the nearer end (`bondStart`); start on a multiple bond at 0.2 to 0.8 of the way toward the atom that
  forms the new bond (`multipleStart`); end at 0 to 0.5 L from the target atom (`atomEnd`); end of a new bond at 0.45 to
  1.0 of the way to the receiving atom (`pairEnd`). The measure is drawn among those that apply to the step, then the
  arrow. Recorded: `convention: 'boundary'`, `boundary: { arrow, name, value, inside }` (`inside`: the arrow keeps every
  rule of the convention, checked by `arrowBreaks`, the same checks as the tests).
- Every copy of a tester with a pointer type is a boundary attempt (measures of section "Ink of people").
- The four standard copies are drawn at every run (script 0.2.1; `--index` of script 0.2.0 is withdrawn).
- Daily sets keep the rates of decisions 55 (arrows) and 62 (copies). Review data 0.6.1 lists every boundary attempt.
- `node tools/agent_boundaries.js --runs <dir> --answers <dir>` gives, per measure and band of values, the attempts,
  the share inside the convention, the share judged "should be read" or "should give the right structure", and the
  share the page read as intended.

## Ink 0.7.0 (request R5, 2026-11-26)

Decision 70. Request R5 of the people side (`node tools/compare_ink.js`, decision 69): the joint gap of the agents was
0.17 to 0.19 L against 0.10 L for people; misread letter samples were diluted; precise testers were read more often
than people. Measured in this session (scripts not kept): the corners themselves were not counted twice (two stroke
ends at a corner 0.06 L apart for john0006). The measure was raised by (a) bonds stopping 0.2 to 0.38 L short of a typed
atom (two such ends 0.35 L apart), where people place the typed atom at the end of their bonds (typed atom to nearest
bond end: median 0 for pen and mouse), and (b) longer strokes through several bonds (1.44 bonds per bond stroke for
john0006 against 1.16 for people with a pen), so that fewer corners have two stroke ends and more ends pair with the
end of a second line (about 0.19 L). Letters: people with a pen or on touch write 87 % and 100 % of the labelled atoms
by hand, with a mouse 4 %; the testers wrote 50 %, so the misread samples came half as often.

Changes, copies of testers with a pointer type only (arrows and the testers without a pointer type are unchanged):
- Bonds meet at a typed atom as at a corner (half a joint gap of people when the atom has two or more bonds); the
  click of the typed atom is at the atom. A boundary attempt on the letter gap still sets the gap to a typed atom.
- The probability to draw on through the next bond is set per pointer type (`TRAIL`: pen 0.2 to 0.45, touch 0.7 to
  0.98, mouse 0.4 to 0.7; the tester's trail habit gives its place). Bonds per bond stroke, people against testers:
  pen 1.16 against 1.15 (john0006) and 1.16 (john0007), touch 1.47 against 1.44, mouse 1.33 against 1.35.
- `hand` of john0006 to john0009 (before their first run) set to the share of people of their pointer type: pen 0.87,
  touch 1, mouse 0.04. Samples are drawn uniformly among those of the label, so misread samples keep their share.
  Letters with no sample (Cl, Br, S, F, I, ...) and positive charges are still typed.

`node tools/compare_ink.js` (recognizer 0.5.0, 43 structures, 2 seeds), ink 0.6.0 then 0.7.0:

| Writer | Read exactly | Joint gap (L) | Stroke length (L) |
|---|---|---|---|
| People, pen and touch | 46 % | 0.10 (pen 0.10, touch 0.21) | 0.72 |
| People, mouse | 57 % | 0.09 | 0.88 |
| john0006 (pen, precise) | 76 % then 69 % | 0.19 then 0.08 | 0.87 then 0.88 |
| john0007 (pen, imprecise) | 44 % then 40 % | 0.17 then 0.15 | 0.71 then 0.69 |
| john0008 (touch, precise) | 78 % then 59 % | 0.17 then 0.21 | 0.85 then 0.88 |
| john0009 (mouse, imprecise) | 47 % then 44 % | 0.19 then 0.17 | 0.72 then 0.80 |

Precise testers are still read more often than people. On the 29 structures with only C, N, O and H and no charge
(letters all with samples): people with a pen 59 % (106 drawings), on touch 40 % (15), with a mouse 50 % (16); john0006
67 %, john0007 43 %, john0008 57 %, john0009 45 % (58 copies each). Moving the precise testers' quantiles from p25 to
p50 toward the median (p40 to p60, or p50 to p75) did not lower john0006 (61 and 62 of 86), so the ranges of R4 are
kept. What remains, seen on people's copies not read exactly: letters without samples written by hand (Cl read as O
in 3), charges written by hand and not read, and one carbon more or less (7 of the pen copies), which the measured
habits do not produce. Not examined: why the stroke length of the precise testers stays at 0.88 L against 0.72 L.

## Boundary panel (ink 0.8.0, request R6, 2026-11-26)

Decision 71 (people side, `docs/handoff/boundary-panel_2026-11-26.md`), implemented on the agent side (decision 73).
Thresholds of what reviewers accept come from a panel in which a drawing varies one measure only.

- Ink 0.8.0 (`panelCopy`, `panelArrows` of `tools/agent_ink.js`): the measure is set to the value given; copies have
  every other measure at the median of people with a pen (`data/ink_profile.json`), one stroke per bond, no rotation
  or placement noise, every atom typed at its place except, for the letter gap, the one letter asked about, written
  with one fixed sample of `data/letter_samples.json` that the recognizer read as its label (`panelSample`); arrows
  follow the convention without noise except the measured one. Each line or arrow has its own random stream, so that
  another value of the measure leaves the rest of the drawing as it was; the seed changes only the side of the slight
  bow of a line. The element asked about is returned as `mark`. The daily testers draw as with ink 0.7.0.
- Tool `tools/agent_panel.js` (0.1.0): writes the phase 1 panel as a run of the review page, `<date>_panel1`, tester
  `panel`: 9 measures × 5 values (centres of the 5 bands of each range) × 3 drawings (simple structure twice,
  crowded once), 135 drawings, mixed in a fixed order per measure, each with a question that names the element
  (`question`) and the element to mark (`mark`). Structures: letter gap `t2-diketone`, `t2-bromoketone` (letter O);
  second line `t2-iminium`, `t2-ester` (the C=C); lone-pair start, bond start and end on an atom `t1-substitution`,
  `t1-addition`; start on a multiple bond `d20261122-a2`, `d20261124-a3`; end of a new bond the step ALDOL of the
  reviewer sheet, three drawings (the only task with that end, `t1-cc-bond`, is not read as intended on its layout:
  the methyl carbon of the second molecule lies between the two atoms that form the bond). The run also holds the
  offline reading of each value (10 drawings of each structure; copies read exactly by `src/recognize.js`, arrows
  giving the intended structure among the readings of `src/readings.js`), and each drawing's own reading (`read`);
  neither is shown. Index line: `panel: { phase: 1, open: true }`.
- Review page: open panels are shown apart from the daily runs ("Boundary panel", one group per measure, the
  measure's 15 drawings), never in the runs table; the element is marked (dashed circle round an atom or letter,
  band along a bond; the arrow asked about in the accent colour, the others grey). Answer: `expected` yes, no or
  unsure with `asked` "panel", under the attempt's key. "Not reviewed by you" shows the panel's count.
- Thresholds: `node tools/agent_boundaries.js --panel --runs <dir> --answers <dir>` (export as in
  `docs/INTERFACES.md` I4c): per measure the judgements per value, the threshold of the reviewers by the phase 1 rule
  (a value is accepted when at least half of its yes/no judgements are yes; the threshold lies between neighbouring
  values that differ), each reviewer's threshold, the page's threshold (offline reading) and "relevant" (reviewers and
  page differ at a value inside or next to the range of people, p10 to p90 widened by a band; arrows: no measure of
  people, every value counts; or two reviewers differ at two values or more).
- While a panel is open, review data 0.7.0 does not list boundary attempts of the daily runs (`listed` false); the
  scheduled task needs no change, since it passes the live index. To close a panel:
  `node tools/agent_panel.js --close <runId> --index <runs/index.json of the live page> --out <dir>`, then publish
  `runs/index.json`.
- Phase 2 (`tools/agent_panel.js` 0.2.0, `tools/agent_boundaries.js` 0.4.0, decision 74):
  `node tools/agent_panel.js --phase 2 --runs <dir> --answers <dir> --out <dir> --index <live runs/index.json>` reads
  the panel runs and the answers (export as for `tools/measure.js`) and writes the next round, `<date>_panel2r<round>`:
  round 1 takes the measures phase 1 marks relevant, around the reviewers' threshold (else the page's, else each
  reviewer's; one target per threshold); rounds 2 and 3 take the targets not determined, around their 50 % point. A
  target has 4 values half a band of phase 1 apart (kept inside the range) and 6 drawings per value (simple structure
  4 times, crowded twice; no drawing repeated), 24 drawings. Rule (`--panel` of `tools/agent_boundaries.js`):
  determined when, from the accepted side, one value has 80 % or more "yes" and the next 20 % or less, each with at
  least 10 judgements; "reviewers disagree" when the 50 % points of two reviewers lie more than a band apart; after
  round 3 "no sharp threshold" with its width. The tool waits (exit 2) while the round before has fewer than 6
  judgements per value (phase 1) or 10 (phase 2), unless `--force`. A new round closes every other open panel; when
  nothing is left it closes the last one. Publish the files it prints with the review page, which shows the phase and
  round. Checked on made-up answers of two reviewers (letter gap determined in round 2, end on an atom "reviewers
  disagree" after round 1, a gradual reviewer "no sharp threshold" after round 3); no real answers yet.
- The phase 1 panel published on 2026-11-26 repeats one drawing per value for the end of a new bond (its two
  structures are the same step and had the same seed); later builds keep the seeds apart. In every measure, the
  drawings of one structure at one value differ by 0.03 to 0.12 units only (the seed changes the bow of a line), so
  they are near repeats.
- Second pass of phase 1 (decision 75, user 2026-11-27; `tools/agent_panel.js` 0.3.0 `--pass 2`, run
  `<date>_panel1b`, `panel: { phase: 1, pass: 2 }`): the 9 measures again, values half a band lower (the starts of
  the 5 bands; with the first pass 10 values per measure) on two other structures per measure (`STRUCTURES2`: letter
  gap `d20261116-c4`, `d20261113-c8`; second line `d20261119-c1`, `d20261120-c2`; lone-pair start and bond start
  `t1-water-loss`, `t1-collapse`; start on a double bond `d20261117-a4`, `d20261120-a2`; end on an atom
  `d20261120-a5`, `d20261116-a3`; end of a new bond the step ALDOL again). Writing it closes the first pass; its
  answers stay. `tools/agent_boundaries.js` 0.5.0 adds the passes of a measure together (values, judgements and
  offline reading per value); two reviewers are more than a band apart when the values where they differ span more
  than a band. Ink 0.8.1: in panel drawings an arc whose two sides are equally clear bulges to the same side in
  every drawing (the second pass showed both sides for one structure).
- Phase 1, first pass, answered by both reviewers (2026-11-27, 269 of 270 judgements): reviewers' thresholds letter
  gap between 0.25 and 0.35 L, lone-pair distance between 0.505 and 0.635 L, lone-pair angle between 27 and 45
  degrees (closer to the bond is not read as a lone pair), bond start between 0.25 and 0.35 of the bond, end on an
  atom between 0.35 and 0.45 L, end of a new bond between 0.725 and 0.835 of the way (at the middle, 0.505, no
  reviewer answered yes); second line length and spacing and start on a double bond accepted at every value. The
  page reads every value of the arrows; so lone-pair distance and angle, bond start, end on an atom and end of a new
  bond are relevant (page more permissive than the reviewers), and the letter gap (page reads up to 0.35 L, the
  reviewers differ by two values).
- Offline reading of the phase 1 values (panel of 2026-11-26): the page reads every value of the eight measures other
  than the letter gap; the letter gap is not read at 0.45 L (0 of 20) and is read below it. So any "no" of the
  reviewers at a value the page reads points to a reading too permissive there.

### Phase 1, both passes, and the drawing check (2026-11-28)

Both passes answered (reviewer `3005a301` 270 of 270, reviewer `4f7c82a3` 265; 45 unsure left out). Drawings (copies), the scope the user
set for what follows ("only drawings should be evaluated here"): reviewers accept a letter up to 0.25 L from the bond
(one reviewer up to 0.15 to 0.2 L), the page attaches it up to 0.35 L, people draw gaps up to 0.31 L (p90); a second
line from about half the bond (the page reads it from 0.3, people draw 0.57 and more); a spacing from 0.085 L (0.05
rejected; the page reads both). Arrows, for the record: the page reads every value drawn while reviewers reject part
of each range; for the end of a new bond they reject the middle that decision 55 allows (1 yes in 30 below 0.73 of the
way); the lone-pair angle, bond start and lone-pair distance limits depend on the structure.

Drawing check (`tools/agent_panel.js` 0.4.0 `--check`, page https://claude.ai/artifact/PDxCgqWZHpmpmFsFdpxEeL, source
`tools/drawing_check_page.html`, data file `check.json` published with it, run `2026-11-28_drawcheck1`; private to the
user until shared), for one reviewer, copies only, 114 drawings:
1. Where the signal was weak (fewer than 10 judgements per value, no 80 % / 20 % step): 6 more drawings at each value
   where answers change, the same values as phase 1 on the four structures of both passes (letter gap 0.2 to 0.35 L,
   second line length 0.37 to 0.58, spacing 0.05 to 0.12 L); `tools/agent_boundaries.js --panel` adds them to phase 1
   (`panel: { phase: 1, pass: 3 }`), so most values reach 10 judgements.
2. Proposed reading rules, on structures not used before, each drawing with the reading the rule gives and the
   question "Do you agree with this reading?": a letter belongs to a bond up to 0.25 L (values 0.1, 0.2, 0.3, 0.4 on
   `d20261122-c1`, `d20261114-c4`); a second line counts from half the bond (0.35, 0.45, 0.55, 0.7) and from 0.07 L of
   spacing (0.04, 0.06, 0.1, 0.2), on `d20261117-c1`, `d20261118-c1`. `node tools/agent_boundaries.js --rules --runs <dir>
   --answers <dir>` gives the share of answers that agree, per rule and value. Showing the rule's reading may lead the
   reviewer toward it; part 1 asks without it.
Answers of the check are in that page's own database (`reviews/<id>/answers/<runId>__<set>__<task>__<attempt>`, `asked`
"panel" or "rule"); export them with the ArtifactData tool on its url. A rule the reviewer agrees with goes to the people
side as a proposal for `src/recognize.js` (letter reach, second line length and spacing), to be checked with
`node tools/measure.js` on people's drawings before any change.

Results (2026-11-29; reviewer `4f7c82a3`, the stricter one in phase 1, answered all 114 drawings, 12 unsure; added to phase 1):
- Letter attached: yes 9/9 at 0.2 L, 5/9 at 0.25, 2/9 at 0.3, 2/12 at 0.35 (both reviewers, all passes). 50 % point
  0.26 L; reviewer `4f7c82a3` 0.24, reviewer `3005a301` 0.36, more than a band apart. Rule "attached up to 0.25 L": reviewer `4f7c82a3` agreed with
  16 of 16 readings. On two structures (`t2-bromoketone`, `d20261116-c4`) reviewer `4f7c82a3` already rejected 0.25 L.
- Second line length: yes 3/12 at 0.37, 2/7 at 0.44, 9/9 at 0.51, 12/12 at 0.58. 50 % point 0.46; reviewer `4f7c82a3` 0.47,
  reviewer `3005a301` 0.34. Rule "from half the bond": agreed 12 of 13 (3 unsure at 0.45). Reviewer `4f7c82a3` noted, on four drawings,
  that a short line on the inner side of a cis-substituted double bond looks longer than it is, and suggested a lower
  limit there.
- Second line spacing: yes 1/10 at 0.05 L, 9/12 at 0.085, 11/12 at 0.12. 50 % point 0.072 (reviewers 0.070 and 0.076,
  in agreement). Rule "from 0.07 L": agreed 12 of 15; at 0.1 L two drawings were judged single bonds because the two
  lines touch where their slight bows meet (reviewer's note): the mean spacing is not what a reader sees; the smallest
  gap between the lines is.
- No measure meets the 80 % / 20 % step with 10 judgements per value yet; the transitions are 0.2 to 0.3 L (letter),
  0.44 to 0.51 (length) and 0.05 to 0.085 L (spacing). The page reads every one of these drawings as attached or
  double, so it is more lenient than the reviewers below these limits.

### Applied: thresholds file, sampling, recognizer 0.6.0, ink 0.10.0 (2026-11-29, decisions 77 and 78)

- `tools/review_thresholds.json` (0.1.0) holds, per copy measure, the unit, the side accepted, the 50 % points (all,
  and each reviewer by tester label) and the uncertain zone: letter gap 0.15 to 0.4 L, second line length 0.3 to 0.6 of the bond,
  spacing 0.04 to 0.12 L. Ink 0.9.0 draws boundary attempts of copies inside these zones only (before: the whole range,
  so many attempts were plainly right or plainly wrong) and every copy of a tester with a pointer type records the
  values it used (`measures`: letter gap per bond end at a handwritten letter, length and spacing per second line).
  Review data 0.8.0 lists such a copy when a value lies in a zone or the copy was not confirmed, and a 15 % seeded
  sample of the others. The panel tool keeps its own ranges (`PANEL_RANGES`).
- Recognizer 0.6.0 (people-side file, board line set while it changed): a second line covers at least 0.46 of its bond
  (0.25 on the inner side of a cis bond or a ring: people's inner lines read right start at 0.28), and two lines whose
  smallest gap is below 0.045 L are one bond drawn again. People's figures are unchanged (tuning 89/182, held-out 5/21;
  4 readings of 2026-11-20 changed, none to or from exact); `docs/RECOGNITION.md`.
- Smallest gap of second lines (ends left out), below 0.045 L: people 1.1 %; testers with ink 0.9.0 2.5 to 8.1 %
  (0.0 to 4.9 % without boundary attempts): the two lines bowed independently. Ink 0.10.0 makes the second line follow
  the drawn bond (own bow halved): 0.0 to 0.2 % without boundary attempts. Agent copies without boundary attempts are
  read the same by recognizers 0.5.0 and 0.6.0 (john0006 63/86, john0007 35, john0008 54, john0009 44); the copies
  that 0.6.0 reads otherwise are boundary attempts in the uncertain zones, as intended. In panel drawings the spacing
  value is now the smallest gap between the two lines (decision 78).
- Letter attachment (proposal 1): no recognizer change; reviewer `3005a301` answers the same drawing check (the page keeps each
  reviewer's answers apart), then `node tools/agent_boundaries.js --panel` and `--rules` are run again.
- Letters: plan in `docs/PLAN_LETTERS.md` (decision 79).

### Drawing check 2: smallest gap and side of the second line (2026-11-29, decision 80)

One reviewer (the user's choice, "can evaluate more structures"), page https://claude.ai/artifact/KcTnnVwXLsEzFtiGbsbYrs
(source `tools/drawing_check_page.html` with the title set to "Second Line Check"; data file `check.json` from
`node tools/agent_panel.js --check2 --out <dir>`, run `2026-11-29_drawcheck2`; private to the user until shared). It
checks the two limits of recognizer 0.6.0 that rest on few judgements, without showing any reading:
1. Set A, smallest gap between the two lines of a double bond (ink 0.10.0 draws it exactly): 0.03, 0.04, 0.05, 0.06,
   0.07 and 0.08 L, 10 drawings per value on 5 structures (`d20261115-c4`, `d20261119-c5`, `d20261120-c4`,
   `d20261114-c5`, `d20261127-c2`); recognizer limit 0.045 L.
2. Set B, length of the second line on the inner side (the side of the neighbours, ring or cis bond) and on the outer
   side of the same bonds, mixed in one set: 0.25, 0.35, 0.45 and 0.55 of the bond, 10 drawings per value and side on
   5 structures (`d20261126-c4`, `d20261121-c1`, `d20261117-c4`, `d20261113-c9`, `d20261122-c3`); recognizer limits
   0.25 (inner) and 0.46 (outer). Ink 0.10.1 adds the panel option `side: 'outer'`.
None of the 10 structures was used in an earlier panel or check. The page reads (offline, recognizer 0.6.0): gap
0/10, 4/10, 8/10, 8/10, 9/10, 10/10; inner 2/10 then 10/10 from 0.35; outer 0/10 up to 0.45, 10/10 at 0.55 (near the
limits the page's own estimate of the bond length moves the values by a few hundredths). The run is `separate`: it is
not added to phase 1. Results: `node tools/agent_boundaries.js --check --runs <dir> --answers <dir>` (per set and side:
yes / judged and page reads per value, 50 % point, the 80 % / 20 % step with 10 judgements per value, recognizer
limit). Answers are exported with the ArtifactData tool on the page's url, as for the first check.

Results (2026-11-29; reviewer `4f7c82a3`, the reviewer of the first check, 139 of 140 answered, 9 unsure, no notes):

| Set | Values | Yes / judged | Page reads | 50 % point | Recognizer 0.6.0 |
|---|---|---|---|---|---|
| A, smallest gap (L) | 0.03, 0.04, 0.05, 0.06, 0.07, 0.08 | 0/10, 0/10, 2/9, 7/9, 8/10, 9/9 | 0, 4, 8, 8, 9, 10 of 10 | 0.055 | 0.045 |
| B, inner side (share of the bond) | 0.25, 0.35, 0.45, 0.55 | 0/10, 0/7, 10/10, 10/10 | 2, 10, 10, 10 of 10 | 0.40 | 0.25 |
| B, outer side | 0.25, 0.35, 0.45, 0.55 | 0/10, 0/9, 1/7, 7/10 | 0, 0, 0, 10 of 10 | 0.51 | 0.46 |

The 80 % / 20 % step with 10 judgements per value is not met (unsure answers leave 7 to 9 at the values where the
answers change), but each transition lies between two neighbouring values: gap 0.05 to 0.06 L, inner 0.35 to 0.45,
outer 0.45 to 0.55. The reviewer is stricter than recognizer 0.6.0 on all three. For inner lines the reviewer is also
stricter than people's practice: people's inner lines read right start at 0.28 of the bond (median 0.42), which the
reviewer did not accept at 0.35. Note of the reviewer, passed on by the user: on cyclic structures, above all with
conjugated double bonds, people draw the second lines all inside the ring, never some inside and some outside; the
outer drawings of set B were all ring bonds drawn outside, so the outer row describes drawings people do not make
(an outer limit should be measured on bonds outside rings: cis C=C, C=O). These are proposals for the recognizer
(people side, step d); nothing was changed in it.

### Drawing check 3: finer values around the three limits (2026-11-29, decision 82)

Page https://claude.ai/artifact/4nvmHsJcgxgyfuvWYDYHPZ (same source page, title "Second Line Refine"; data from
`node tools/agent_panel.js --check3 --out <dir>`, run `2026-11-29_drawcheck3`; private to the user until shared), for
the reviewer of check 2. Check 2 placed each transition between two neighbouring values but left 7 to 9 judgements
there (unsure answers), short of the 10 the phase 2 rule needs. Check 3 is a phase 2 round on these limits (decision
74: 4 values half a band apart around the 50 % point), with 14 or 15 drawings per value so that unsure answers still
leave 10; no reading shown; structures not used in an earlier panel or check:
1. Set A, smallest gap: 0.0475, 0.0525, 0.0575, 0.0625 L (around 0.055), ring C=C with the line inside, 7 structures
   × 2 seeds.
2. Set B, second line inside a ring: 0.325, 0.375, 0.425, 0.475 of the bond (around 0.40), 7 structures × 2 seeds.
3. Set C, second line of a C=C outside rings (no letter): 0.425, 0.475, 0.525, 0.575 (around 0.50), 5 structures × 3
   seeds. It replaces the outer row of check 2 (ring bonds drawn outside, which people do not draw).
172 drawings. Page reads offline (recognizer 0.6.0): set A 14/14 at every value; set B 12, 12, 12, 14 of 14; set C 6,
15, 15, 15 of 15. Results with `node tools/agent_boundaries.js --check` (one row per set): the 80 % / 20 % step between
two neighbouring values with 10 judgements each, else the 50 % point and, after this round, the width between the
last value at 80 % or more and the first at 20 % or less.

Results (2026-11-29; reviewer `4f7c82a3`, 172 of 172 answered, 9 unsure, no notes):

| Set | Values | Yes / no / unsure | Check 3 alone: 50 % point | Checks 2 and 3: 50 % point, 20 % to 80 % |
|---|---|---|---|---|
| A, smallest gap (L) | 0.0475, 0.0525, 0.0575, 0.0625 | 0/14/0, 1/12/1, 6/8/0, 9/5/0 | 0.059 | 0.058; 0.0525 to 0.07 |
| B, inside a ring | 0.325, 0.375, 0.425, 0.475 | 0/14/0, 5/7/2, 12/2/0, 14/0/0 | 0.384 | 0.384; 0.35 to 0.425 |
| C, C=C outside rings | 0.425, 0.475, 0.525, 0.575 | 9/1/5, 14/0/1, 15/0/0, 15/0/0 | below 0.425 | every value accepted |

No set meets the 80 % / 20 % step between neighbouring values. The gap changes gradually over about 0.0175 L (0.0525
to 0.07); the inner length changes between 0.35 and 0.425 (0.375 at 42 %); outside rings the reviewer accepts C=C
second lines from 0.425 up (90 % at 0.425, with 5 of the 9 unsure answers there), so that limit lies lower than any
value drawn and lower than recognizer 0.6.0 (0.46), and needs a round below 0.425. `node tools/agent_boundaries.js
--check` prints "0.375" as the 50 % point of set C: when every value is above one half, the rule places the point one
step beyond the values drawn, which is not a measured value. People's lines below the 50 % points (drawings read
exactly): gap 0.8 % of 250, inner 3.6 % of 110, outside rings 0 % of 93 below 0.425.

Unsure answers (all tools): they count as neither yes nor no. The share of a value is yes / (yes + no) and its number of
judgements is yes + no, so an unsure answer lowers the count the 80 % / 20 % rule needs (10 per value); `tools/measure.js`
takes only "yes" as "should be read". The unsure answers gather where the reviewer hesitates (check 3: 5 of 9 at the
lowest value of set C, 2 at 0.375 of set B).

Graphs of all rounds against people's values: dashboard https://claude.ai/artifact/HyBNhEcdwP3UthGsqypia7 ("Second Line
Rules", private to the user until shared): per measure, the share of "double bond" answers per value and round (phase 1
panels with both reviewers, check 1 with its rule drawings, checks 2 and 3), the recognizer limit, the reviewer's 50 %
point and transition (checks 2 and 3), and the distribution of the same measure in people's drawings. Data: the
answers exported from the three review pages (504 yes, no or unsure answers), people's values from the fixtures read
exactly (gap from the recognizer's accepted second lines; length as the shorter line over the longer one along the
bond), the limits of `src/recognize.js` 0.6.0.

### Drawing check 4: one page per measure (2026-11-30, decision 83)

Three pages for one reviewer (user: "3 more one-off judgement pages on the 3 parameters"), each the next round of one
measure after check 3, built by `node tools/agent_panel.js --check4 gap|ring|outside --out <dir>` (runs
`2026-11-30_drawcheck4<measure>`, `panel: { check: 4, measure, separate: true }`), published with the same page source;
private to the user until shared; no reading shown; 15 drawings per value (12 per kind of bond outside rings) so that
unsure answers still leave 10:

| Page | Values | Drawings | Bonds | Page reads offline (recognizer 0.6.0) |
|---|---|---|---|---|
| Gap, https://claude.ai/artifact/SUqohFM9jCp65n5VMZ73fo | 0.05, 0.055, 0.06, 0.065, 0.07 L | 75 | ring C=C (line inside), C=C outside rings, C=O, 5 structures each | 14/15 at every value |
| Inside a ring, https://claude.ai/artifact/NEq36mvz4V8gVb4M82FpTW | 0.35, 0.375, 0.4, 0.425 | 60 | 5 ring structures not used for this measure before × 3 seeds | 12/15 at every value |
| Outside rings, https://claude.ai/artifact/4Pjr1hfd9LAmpotViX3obD | 0.25, 0.3, 0.35, 0.4, 0.45 | 120 | C=C outside rings and C=O, 6 structures × 2 seeds each, two sets (`variant` chain, letter) | C=C 0, 6, 6, 6, 6 of 12; C=O 0 of 12 |

The gap page measures the width of the gradual change (third round of the rule: "no sharp threshold" gives that width);
it pools the three kinds of bond, the attempts keep `variant`. The ring page steps by 0.025 around 0.384, where the
80 % / 20 % step may now fall between neighbouring values. The outside page looks for the limit below 0.425, where check
3 accepted everything, and judges C=O apart from C=C (recognizer 0.6.0 uses 0.46 for both). Structures already used in
a check are drawn again with new seeds (61 to 66) where no unused one was left. Results: `node tools/agent_boundaries.js
--check --runs <dir> --answers <dir>`.
Before any answer (user, 2026-11-30) the page source shows every drawing of a page at one scale: the same number of
pixels per bond length (bond length of a drawing = the distance of the two atoms of its marked bond), set so that the
widest drawing of the page fits its card (cards of at least 300 px; at most 56 px per bond), with lines, letters and
marks in bond lengths, and a line on the page saying so. Before, each drawing filled its card, so a small structure
was shown larger than a large one (widths 1.8 to 6.5 bond lengths on these pages). Checks 1 to 3 were answered with the
earlier display.

Results (2026-11-30; reviewer `4f7c82a3`, 250 of 255 answered, 33 unsure, no notes; the third round of each measure after checks 2
and 3, so where no 80 % / 20 % step appears the rule gives "no sharp threshold" and its width):

| Page | Yes / judged per value | 50 % point | Band (last ≤ 20 % to first ≥ 80 %) | Recognizer 0.6.0 |
|---|---|---|---|---|
| Gap, all bonds | 0.05: 0/15, 0.055: 0/11, 0.06: 6/13, 0.065: 12/15, 0.07: 14/15 | 0.061 L | 0.055 to 0.065 | 0.045 |
| Gap, ring and C=C / C=O | 0.06: 6/8, 0.065: 10/10 / 0.06: 0/5, 0.065: 2/5, 0.07: 4/5 | – | C=O needs about 0.07 | 0.045 |
| Inside a ring | 0.35: 2/10, 0.375: 4/12, 0.4: 8/10, 0.425: 11/11 (14 unsure, 5 at 0.35) | 0.384 | 0.35 to 0.40 | 0.25 |
| Outside rings, C=C | 0.25: 0/12, 0.3: 1/10, 0.35: 4/9, 0.4: 11/11, 0.45: 12/12 | 0.355 | 0.30 to 0.40 | 0.46 |
| Outside rings, C=O | 0.25: 0/12, 0.3: 0/11, 0.35: 5/10, 0.4: 12/12, 0.45: 12/12 | 0.35 | 0.30 to 0.40 | 0.46 |

C=C outside rings by geometry (side of the second line, small counts): line between two substituents (cis-like, the
three trisubstituted alkenes) 0.35: 3/5; substituent at one end only (terminal alkenes) 0.35: 1/4; both 100 % from 0.4.
Note of the user (2026-11-30): a C=O has no cis or trans side, so its second line must not get the relaxed length of an
inner line; the C=O drawings of this page had a second line shortened on purpose, which people do not draw (people's C=O
second line over its bond: median 0.89, p10 0.75; ring inner lines: median 0.71), so the C=O row measures legibility of
an unusual drawing (decision 85). Recognizer 0.6.0 gives the inner limit only when another bond leaves both ends of the
double bond on the line's side: never for a carbonyl, only on the inner side of a cis (or trisubstituted) C=C or a ring;
example drawings were made for the user (the same 0.35 line on each side of cis, trans and terminal C=C and of C=O).
Dashboard "Second Line Rules" (https://claude.ai/artifact/HyBNhEcdwP3UthGsqypia7) updated with check 4 (754 answers, five
rounds), the outside-rings chart split in two (user): C=C outside rings (50 % point 0.355, band 0.30 to 0.40; the rule
depends on the side of the line, cis or trans) and double bond to a heteroatom (C=O of check 4, C=N of phase 1 and check
1; 50 % point 0.35, band 0.30 to 0.40, measured on C=O lines shortened on purpose; people's lines median 0.89 of the
other line). Gap 0.059 (band 0.055 to 0.065) and inside a ring 0.382 (band 0.35 to 0.40) over checks 2 to 4.
What the C=C outside-rings answers contain (2026-11-30, asked by the user), by the geometry of the marked bond and the side
its second line was drawn on: (1) ring bonds with the line outside the ring: check 2 only, 5 ring structures, 0.45: 1/7,
0.55: 7/10, shown hollow and left out of the 50 % point; (2) cis 1,2-disubstituted C=C outside rings: none; (3) trans
1,2-disubstituted: one structure (`d20261122-c2`), check 3 only, accepted from 0.425 (1/2 there, 1 unsure); (4a) tri-
substituted C=C with the line between the two substituents (the framed side, as on a cis side): 4 structures, check 1
and checks 3 and 4 (check 4: 0.3: 0/5, 0.35: 3/5, 0.4: 6/6); (5) terminal C=C (=CH2): 5 structures in all rounds (phase
1: 0.44: 1/4; check 1: 0.44: 0/2, 0.51: 3/3; check 3: 0.425: 2/2 with 4 unsure; check 4: 0.35: 1/4, 0.4: 5/5). The
chart pools (3), (4a) and (5); its 50 % point (0.355) uses checks 2 to 4 only. Recognizer 0.7.0 gives the relaxed
limit (0.25) to (4a) and to the inner side of (2), and 0.46 to (1), (3) and (5). The spread comes from pooling framed
and open sides, from the earlier rounds (both reviewers in phase 1, drawings not at one scale before check 4) and from
few drawings per class and value; cis and trans 1,2-disubstituted C=C were not tested.
Groups A, B, C (decision 90, 2026-11-30): page https://claude.ai/artifact/NqMcffBby7Ndu3bktNvpta draws every C=C pattern
outside rings with its second line on each side; the user chose three groups by the carbons with a substituent on the
line's side (A 2, B 1, C 0). Every judgement of a C=C outside rings was sorted by the side read from its drawing
(script in the session's scratchpad: the second line is the stroke nearest the middle of the marked bond, substituents
from the drawing as read): A 62 judgements on 4 structures (50 % point over checks 2 to 4: 0.342), B 115 on 6 (0.338),
C none (the panels drew the line on the side of the substituents); people's C=C lines read exactly: A 2, B 10, C 1, all
0.71 of the bond or longer. The dashboard shows one chart per group, with recognizer 0.9.0 limits 0.25, 0.34, 0.46;
ring bonds drawn outside (check 2) moved to the ring chart, hollow and left out of its 50 % point.

## Ink 0.13.0: testers of middle precision (2026-11-30, decisions 94 and 95)

Target (decision 94): per pointer type, the kinds of failure of a tester's copies follow those of people, and no
tester is read more often than the best person of its pointer type. Measured offline on the 53 structures of the
fixtures of 2026-11-20, 2026-11-25 and 2026-11-27 (recognizer 0.9.0, 4 seeds per tester and structure; kinds in % of
the drawings: letter misread = as many heteroatoms as asked with another element or charge; heteroatom added or
missing; carbons = heteroatoms as asked, another number of carbons; bonds = same atoms, another structure):

| Writer | Drawings | Read exactly | Letter misread | Heteroatom added | Heteroatom missing | Carbons | Bonds |
|---|---|---|---|---|---|---|---|
| People, pen | 178 | 47 % | 19 | 23 | 4 | 6 | 1 |
| People, touch | 16 | 38 % | 19 | 19 | 0 | 25 | 0 |
| People, mouse | 30 | 57 % | 7 | 10 | 0 | 20 | 7 |
| john0006 (pen, precise) | 212 | 75 % | 11 | 8 | 2 | 1 | 3 |
| john0007 (pen, imprecise) | 212 | 34 % | 22 | 24 | 4 | 9 | 7 |
| john0008 (touch, precise) | 212 | 64 % | 13 | 8 | 9 | 5 | 2 |
| john0009 (mouse, imprecise) | 212 | 42 % | 1 | 25 | 1 | 18 | 12 |
| john0010 (pen, middle) | 212 | 46 % | 21 | 21 | 3 | 7 | 3 |
| john0011 (touch, middle) | 212 | 30 % | 24 | 11 | 12 | 12 | 11 |

- The precise testers were read far more often than any person; the imprecise pen tester already followed the pen
  tester. The joint gap of john0008 (0.20 L) is that of people's touch ink (median 0.21 L, 142 values), not a fault.
- Route chosen by the user: new testers, the testers that have run keep their traits. Precision `medium`: noise three
  quarters of the way from high to low (bond ends 0.1325, atom positions 0.1, wobble 0.029, arrow start 0.1825 and end
  0.205, clicks 0.1475, rotation 5.75°, care 0.76), habits between p40 and p80 of people on the worse side of a measure
  (p20 to p60 for the length of a second line, p10 to p90 for the others), one rule of the arrow convention broken in
  30 % of the arrow attempts, 30 % boundary copies. The noise decides the share read (halfway: 59 %; three quarters:
  46 %; as low: 41 %, for john0010); the quantile range changes it by about 1 point.
- The share read depends on the tester's seed: 45 to 59 % for four seeds tried for a pen tester of middle precision;
  john0010 (seed 9901) is at 46 %. john0011 reads 40 % on the 5 structures `3005a301` drew by touch (people 36 %, 16
  drawings: a weak target).
- john0010 and john0011 take the places of john0006 and john0008 in the rotation (four testers a day, as before).
  The ink of every earlier tester is unchanged (same strokes for the same seeds, checked on 120 drawings). All
  attempts of a tester of middle precision are listed on the review page (the fifth sampled applies to precise
  testers only).
- john0009 (mouse): heteroatoms added in 25 % against 10 % for `4f7c82a3` with a mouse (30 drawings); not
  changed, the tester has run. The pen target is the handwriting of `3005a301`.
- `node tools/compare_ink.js` (43 structures of two fixtures, 2 seeds): john0010 34/86 (40 %), john0007 30/86,
  john0011 25/86, john0009 34/86; people pen and touch 76/166 (46 %), mouse 13/23.

## Ink 0.14.0: lines and corners as people draw them (2026-12-02, decision 98)

User (2026-12-01): the C-C lines of the agent drawings look wobbly and their corners poorly joined. Measured where
they apply (`tools/ink_shape.js`, drawings read exactly; corners of carbons, single C-C lines): the agent ink took a
"wobble" (largest deviation of a whole stroke from its chord) and drew it as a bow along every line, while people's
deviation is mostly a hook at a line end; and it took a "joint gap" (from a bond end to the nearest end of any other
bond stroke, ends of second lines included) and left it at every corner drawn as two strokes, in a direction up to 50
degrees off the line. Medians (gap where a line stops at a corner and line bow in bond lengths, turning of the middle
of a line in radians per bond length):

| Writer | Corners drawn through | Corner gap | Line bow | Turning |
|---|---|---|---|---|
| People, pen (84 drawings, 427 corners, 389 lines) | 25 % | 0.047 | 0.013 | 0.51 |
| People, mouse (17 drawings) | 32 % | 0.027 | 0.022 | 1.82 |
| People, touch (6 drawings, 24 corners: a weak target) | 50 % | 0.156 | 0.013 | 0.42 |
| john0010 (pen, medium), ink 0.13.0 / 0.14.0 | 17 % / 20 % | 0.135 / 0.082 | 0.032 / 0.014 | 1.16 / 0.72 |
| john0007 (pen, low), ink 0.13.0 / 0.14.0 | 18 % / 16 % | 0.148 / 0.075 | 0.031 / 0.017 | 1.30 / 0.84 |
| john0011 (touch, medium), ink 0.13.0 / 0.14.0 | 51 % / 44 % | 0.140 / 0.161 | 0.034 / 0.013 | 1.23 / 0.55 |
| john0009 (mouse, low), ink 0.13.0 / 0.14.0 | 34 % / 33 % | 0.152 / 0.072 | 0.030 / 0.031 | 1.18 / 3.64 |

(ink 0.13.0: 53 structures, 2 seeds; ink 0.14.0: 4 seeds.) Changes:
- `tools/ink_stats.js` 0.6.0 writes `cornerGap`, `cornerThrough`, `lineBow`, `lineHook` and `lineTurn` per pointer type
  (`data/ink_profile.json`; `jointGap` and `wobble` kept, no longer used). The profile now includes the fixture of
  2026-11-27 (238 drawings: pen copies of `3005a301`, mouse copies of `4f7c82a3`; letter samples 169 instead of 151).
- `tools/agent_ink.js` 0.14.0: a line bows by the tester's `lineBow` in its middle and turns by its `lineTurn` (a sine
  arc plus an independent move of each point); a line end at a corner stops short along its own line by a share of the
  tester's `cornerGap`, with a scatter of up to 15 degrees. `FIT` (bow 0.83, turning 1.16, corner 0.65) was set so that
  the measured values equal those the habits ask for (measured over asked: bow 1.06, turning 1.00, corner gap 1.03 to
  1.04 for the pen testers, 0.86 for john0009, mouse). Panel drawings use the same lines and corners at people's median.
  The new measures are added at the end of `SIDE`, so the habits drawn before keep their values. The testers' values
  stay on the worse side of people by design (medium: p40 to p80, low: p50 to p90), so their medians lie above people's.
- Precision medium recalibrated (the user): the noise of the level, from high to low, set where john0010 is read about
  as often as the pen drawings of `3005a301` in the fixtures (47 %, 178 drawings), on the 53 structures, 4 seeds:

| Medium at | 0.6 | 0.75 (ink 0.13.0) | 0.825 (ink 0.14.0) | 0.9 |
|---|---|---|---|---|
| john0010 (pen) read exactly | 56 % | 50 % | 46 % | 44 % |
| john0011 (touch) read exactly | 35 % | 27 % | 28 % | 25 % |

Ink 0.14.0 at 0.825, kinds of failure in % of the drawings (as in "Ink 0.13.0"):

| Writer | Drawings | Read exactly | Letter misread | Heteroatom added | Heteroatom missing | Carbons | Bonds |
|---|---|---|---|---|---|---|---|
| People, pen | 178 | 47 % | 16 | 19 | 9 | 7 | 2 |
| People, touch | 16 | 38 % | 6 | 6 | 13 | 31 | 6 |
| People, mouse | 30 | 57 % | 7 | 3 | 0 | 20 | 13 |
| john0010 (pen, medium) | 212 | 46 % | 25 | 8 | 7 | 11 | 2 |
| john0007 (pen, low) | 212 | 42 % | 21 | 7 | 10 | 10 | 10 |
| john0011 (touch, medium) | 212 | 28 % | 21 | 5 | 23 | 13 | 10 |
| john0009 (mouse, low) | 212 | 34 % | 1 | 9 | 0 | 40 | 15 |

- Not changed: corners drawn through (pen testers 16 to 20 % against 25 %; `TRAIL` matches people's bonds per stroke,
  ink 0.7.0); the low level (john0007, john0009 have run); letter misreads above people's and heteroatoms added below
  (letters, not precision). The touch targets come from 6 drawings of one person; john0011's corner gaps measure half
  of what its habits ask (0.161 against 0.297), on the drawings read exactly only. john0009 stays far below the mouse
  person (34 % against 57 %, 30 drawings), with more carbon failures (40 % against 20 %).
- `node tools/compare_ink.js` (43 structures of two fixtures, 2 seeds) shows these measures in place of the joint gap
  and wobble: john0010 35/86 (41 %), john0007 40/86, john0011 23/86, john0009 26/86; people pen and touch 76/166 (46 %),
  mouse 13/23.

## Runs of 2026-12-02 made again with ink 0.14.0; answers of 2026-12-02

The daily runs of 2026-12-02 were made at 03:30 UTC with ink 0.13.0, before ink 0.14.0 was pushed. At the user's request
the four testers were run again for that date with ink 0.14.0 (`2026-12-02_<tester>_ink0.14.0`, source "made again
with agent ink 0.14.0"); the morning runs stay listed with the answers given on them, and the review page shows the
newest run of each tester by default. All entries replay (23, 25, 26 and 23). Copy attempts flagged, morning (0.13.0)
against this run: john0010 6 of 12 and 6 of 12, john0007 9 of 14 and 10 of 14, john0011 10 of 15 and 12 of 16, john0009
7 of 14 and 6 of 12 (one day, 9 copy tasks: a small sample; the offline figures of "Ink 0.14.0" are the reference).
john0011 (touch) keeps the most readings with a bond missing (8 of 16): its corner gaps come from 12 corners of one
person drawn by touch (median 0.156 L).

Answers of reviewer `4f7c82a3` on 2026-12-02 (New York date; reviewer `3005a301` none): 65, of which 60 on the morning runs of that day
(ink 0.13.0) and 5 on copies of a person (file of 2026-11-25). Arrows: 46 answered, 25 "should give the right
structure: yes", 17 no, 4 unsure. Copies: 14 answered, 1 yes, 12 no, 1 unsure; of the 12, 10 readings judged wrong. The
copies answered "no" are mostly copies the page read with a bond missing (reason `bond-missing`), the open corners of
ink 0.13.0 that ink 0.14.0 narrows. No note and no "a person would not draw this" on that day.

## Answers on the runs made again with ink 0.14.0; pen testers only (2026-12-02)

Answers of reviewer `4f7c82a3` on the four runs `2026-12-02_<tester>_ink0.14.0` (58, between 15:42 and 16:09 UTC; reviewer `3005a301`
none; no note), set against the same reviewer's answers on the morning runs of that date (ink 0.13.0, same tasks, same
seeds). "Should give the right structure":

| Attempts | Ink 0.13.0: yes / no / unsure | Ink 0.14.0: yes / no / unsure |
|---|---|---|
| Arrows (46 and 46) | 25 / 17 / 4 | 27 / 13 / 6 |
| Copies (14 and 12) | 1 / 12 / 1 | 7 / 4 / 1 |
| Copies, john0010 (pen, medium) | 1 / 2 / 1 | 4 / 0 / 0 |
| Copies, john0007 (pen, low) | 0 / 3 / 0 | 1 / 1 / 1 |
| Copies, john0011 (touch, medium) | 0 / 4 / 0 | 2 / 2 / 0 |
| Copies, john0009 (mouse, low) | 0 / 3 / 0 | 0 / 1 / 0 |

Arrows answered on both runs (46): 28 unchanged (18 yes, 10 no), 9 from no or unsure to yes, 7 from yes to no or
unsure, 2 between no and unsure. Copies answered on both runs (10): 6 from no or unsure to yes, 4 unchanged (3 no,
1 yes). Of the 12 copies answered on the new runs, 9 readings judged wrong (10 of 14 in the morning), 4 of them on
copies answered "yes" (drawn right, read wrong). One day and one reviewer: a small sample. The arrows are
drawn on a shown structure; ink 0.14.0 changed only copies, so the change on arrows comes from new drawings of the
same attempts, not from the ink.

The same day (user): the structures of the review page were too small at the one scale of decision 99 (31 px per bond
on a 1280 px window); the scale is 1.2 times the one at which the widest tester drawing fills its box (38 px per bond
on that window, bounds 26 to 53 px), and the widest drawings scroll sideways in their box (decision 101).

### Pen testers only (decision 100)

User, 2026-12-02: agent drawings use a pen only for now; touch and mouse are planned later; the page is tuned for pen
users first, and improving touch or mouse drawings must not be done to the detriment of pen users. From 2026-12-03 the
rotation is john0010 (pen, medium, high consistency), john0007 (pen, low, low consistency), john0012 (pen, medium,
low consistency, seed 12107) and john0013 (pen, low, high consistency, seed 13209): the two new testers have the
precision and consistency of john0011 and john0009, which leave the rotation, so that four testers a day still cover
the four pairs of traits. Hand 0.87 (people with a pen). Offline (`ink2/cal.js` of the session, 53 structures of the
fixtures × 4 seeds, recognizer 0.9.0, ink 0.14.0):

| Writer | Drawings | Read exactly | Letter misread | Heteroatom added | Heteroatom missing | Carbons | Bonds |
|---|---|---|---|---|---|---|---|
| People, pen | 178 | 47 % | 16 | 19 | 9 | 7 | 2 |
| john0010 (pen, medium) | 212 | 46 % | 25 | 8 | 7 | 11 | 2 |
| john0007 (pen, low) | 212 | 42 % | 21 | 7 | 10 | 10 | 10 |
| john0012 (pen, medium) | 212 | 50 % | 16 | 7 | 10 | 10 | 6 |
| john0013 (pen, low) | 212 | 50 % | 17 | 5 | 8 | 13 | 8 |

(kinds in % of drawings). With recognizer 0.9.0 no new tester was read more often than people with a pen by more than
3 points (decision 94).

Recognizer 0.10.0 (people side, decision 105; same structures and seeds, ink profile of 2026-12-03):

| Writer | Drawings | Read exactly | Letter misread | Heteroatom added | Heteroatom missing | Carbons | Bonds |
|---|---|---|---|---|---|---|---|
| People, pen | 178 | 50 % | 15 | 15 | 11 | 8 | 2 |
| john0010 (pen, medium) | 212 | 48 % | 25 | 6 | 5 | 11 | 5 |
| john0007 (pen, low) | 212 | 45 % | 17 | 8 | 7 | 10 | 12 |
| john0012 (pen, medium) | 212 | 59 % | 15 | 8 | 7 | 8 | 5 |
| john0013 (pen, low) | 212 | 50 % | 14 | 6 | 9 | 12 | 8 |

`tools/compare_ink.js` (2 seeds): people with a pen or touch 78/166 (47 %), john0010 43 %, john0007 51 %, john0012
62 %, john0013 48 %. john0012 is now read more often than people with a pen by 9 to 15 points, beyond the target of
decision 94; it has run, so its traits stay. Kept in the rotation (user, 2026-12-03, decision 106): it is replaced by
a new, less precise tester only if reviewer answers show its copies are read more often than those of people.
Line bow, turning and corner gap measured on their copies read exactly: 0.93, 0.97 and 0.97 of what their habits ask
(mean of the four pen testers). The touch and mouse testers keep their traits; when touch and mouse are planned, a
tester of those types is added again or put back in the rotation.

Pen priority for changes (decision 100): a change of the recognizer or of the agent ink is judged on pen drawings
first. A change that gains touch or mouse drawings is not accepted if it loses pen drawings (tuning set or held-out),
in addition to the rule of decision 92.

## Ink 0.15.0: the atom on the path of an arrow (2026-12-03, request R8, decision 111)

Hold and lift: rule 4 was on hold for the testers from 2026-12-03 (user, decision 112: `CONVENTION.path` false, ink
drawn and labelled as 0.14.0). Lifted after the review B11 (decision 116, 2026-12-04): `CONVENTION.path` true, label
0.15.0, reviewer sheet with case 4, review page texts of decision 111; first runs with it on 2026-12-05. Ink 0.15.0 also
carries B33 (below). From decision 116, at most one new ink version a week; 0.15.0 is the first.

Readings 0.2.0 (people side, decision 110): for an arrow that starts on a bond and ends on a distant atom (or at the
place of a new bond to it), the first atom of that bond the path passes through, within 0.38 units (the ring the page
draws around an atom), is taken as the atom that forms the new bond; that reading is ranked first, the other stays
offered. Request R8 asked the agent side for the convention, the ink, the review question and the stroke points.

- Convention, rule 4 (`docs/handoff/arrow-convention_2026-11-26.md`; reviewer sheet, case 4): such an arrow passes
  through the forming atom, within 0.2 L of it (0.3 units, inside the ring); its start lies at least 0.3 L from the
  other atom, since a start inside that atom's ring would mark it (rule 2's middle half becomes 0.3 to 0.75 for these
  arrows; `bond-start-outer` broken on purpose is drawn on the side of the forming atom). The arc on the forming
  atom's side (rule 3) is replaced by the path through it.
- Ink: from its start on the bond the arrow hooks off the line by `pathHook` (0.25 to 0.45 L), comes back through
  the forming atom at `pathPass` (0 to 0.12 L, with the noise of the arrow end, at most 0.2 L) and goes on to its end
  by the arc of the other arrows, as in the user's drawings (`docs/img/atom-on-path_*.png`). New habits in
  `HABITS3`, drawn from their own random stream: the other habits of a tester keep their values. The hook is drawn
  again lower (up to four times) if the path would enter the other atom's ring first.
- Broken on purpose: `path-through-other` (rule 4), the path passes through the other atom of the bond; drawn among
  the rules that apply to the step, as the others (decision 55). `arrowCases[i].path` records `forming` or `other`.
- Checks (`node test/test_agent.js`, test "ink 0.15.0 (R8)"; offline, 4 rotation testers × 300 seeds on the ALDOL
  step of the sheet and a disulfide step): every arrow that follows the convention passes through the forming atom
  first and every broken one through the other; `Ink.arrowBreaks` finds exactly the rule stated. On the disulfide
  step, where the forming sulfur is the farther one from the carbon, the intended reading is first in 521 of 521
  attempts when the stroke points are given and in 0 of 521 with start and end only (readings 0.1.0 order: nearer
  atom first). A local run of john0012 (daily set of 2026-12-03, page 0.15.0): 2 such arrows, both through the atom
  intended (one following the convention, one broken on purpose), arrows 11 of 11 accepted at the first reading,
  25 of 25 entries replayed, no page error. Copies are not changed: `node tools/compare_ink.js` gives the figures of
  recognizer 0.10.0 above (john0010 43 %, john0007 51 %, john0012 62 %, john0013 48 %).
- Stroke points: `tools/agent_panel.js` 0.7.1 and the review page (readings of people's arrows drawn again) pass the
  points of each stroke to `Readings.read`; `tools/agent_tester.js` reads through the page, which passes them.
- Review question (review data 0.9.0, `pathArrows`): on agent arrow attempts of ink 0.15.0, the two atoms of the bond
  of each such arrow are lettered (a, b; c, d for a second arrow) and the page asks "Arrow k goes from a bond to
  another atom: which atom of its bond does it pass through?" (a, b, neither, unsure; answer field `through`, not
  required for an attempt to count as reviewed). The page's ring is not shown, so that the answer is about the
  drawing; it is compared afterwards with `arrowCases` and with `Readings.pathAtom` on the ink.
- Comparability: runs made with readings 0.1.0 or with ink before 0.15.0 are not compared with later runs on these
  arrows (first-reading rates, reviewer answers).
- Fewer overlapping arrows (B33, decision 116): an arrow keeps clear of the arrows of its step already drawn, whatever
  the writer's care: it bulges to the side that runs over fewer of them, and when both sides do, its arc is drawn
  taller (1.4, 1.9 or 2.5 times) on the side that clears them. The first arrow of a step is not changed by this.
  Measure: `node tools/arrow_overlaps.js` (0.1.0): the arrow tasks with two or more arrows of the standard set (as
  boundary attempts) and of every daily set, drawn offline by the testers of the rotation; an overlap is two points of
  two arrows closer than 0.15 L, both farther than 0.3 L from every end of the two arrows. Steps that use a hydrogen on
  carbon (drawn by the tester on the page) are left out (12). 4 testers × 85 steps × 50 seeds:

  | Ink | Attempts with overlapping arrows | Arrows crossing a bond away from their ends |
  |---|---|---|
  | 0.14.0 | 963 of 17,000 (5.7 %) | 4,764 of 40,200 (11.9 %) |
  | 0.15.0 | 318 of 17,000 (1.9 %) | 5,037 of 40,200 (12.5 %) |

  Per tester with 0.15.0: 1.8 to 2.0 % (0.14.0: 4.9 to 6.6 %). Copies are not changed (`node tools/compare_ink.js`:
  john0010 43 %, john0007 51 %, john0012 62 %, john0013 48 %). `node test/test_agent.js` (test "ink 0.15.0 (B33)")
  checks the share below 3 % at 10 seeds, a second arrow inside the first clear in at least 90 % of 40 seeds, and
  the first arrow unchanged.

## Agreement of the reviewers on arrows, recomputed (2026-11-30)

Corrected on 2026-12-04 (decision 115): this section first named the two reviewers with the letters A and B the
other way round from every other text; the reviewers are now named by their tester labels (`data/reviewers.json`).

Answers read from the review page on 2026-11-30 (reviewer `4f7c82a3` 1,404 answers, reviewer `3005a301` 1,081; `expected`, attempts of
agent testers judged by both). Reviewer `3005a301` had answered no daily run after 2026-11-26, so the runs with the arrow
convention judged by both are those of 2026-11-26 (ink 0.4.0).

| Attempts | Judged by both (yes or no) | Agree | Kappa |
|---|---|---|---|
| Arrows, ink 0.2.0 | 94 | 77 | 0.50 |
| Arrows, ink 0.3.0 | 91 | 80 | 0.75 |
| Arrows, ink 0.4.0 (convention), all | 44 | 34 | 0.48 |
| – convention followed | 30 | 27 | 0.67 |
| – one rule broken on purpose | 14 | 7 | −0.04 |
| Boundary panel, the 6 arrow measures (both passes) | 149 | 134 | 0.75 |
| Copies, ink before 0.4.0 / ink 0.4.0 | 223 / 49 | 196 / 42 | 0.76 / 0.71 |
| Boundary panel, the 3 copy measures | 76 | 64 | 0.59 |

Panel, per arrow measure: pairEnd 0.90 (21), bondStart 0.83 (26), atomEnd 0.78 (25), lpDistance 0.65 (24),
multipleStart 0.61 (28), lpAngle 0.53 (25). With "unsure" as a third answer the arrows of the runs up to 2026-11-20
give 0.40 on 108 attempts (0.38 on 92 when first computed; answers were added since).
- Reviewers agree on arrows that follow the convention and on panel drawings where one measure varies; they do not
  agree on the daily attempts where one rule is broken on purpose (7 of 14). The disagreement on arrows is there, not
  in the arrows as a whole.
- Limits: 44 attempts of one date; the rule broken is known per attempt (`convention`), 14 attempts over several
  rules are too few for a figure per rule. A second date judged by reviewer `3005a301` is needed for that.

## Ink 0.12.0: second line of a C=O (2026-11-30, decision 85)

A C=O outside rings has no cis or trans side, so its second line is not shortened like an inner line (user). Its length
now comes from people's C=O lines (`secondLineLengthCO` in `data/ink_profile.json`, written by `tools/ink_stats.js` 0.3.0
from `tools/double_bonds.js` 0.2.0: the shorter line over the longer one, inside the bond; pen median 0.92, p10 0.84,
against 0.85 and 0.57 for all second lines pooled, which include ring inner lines). Boundary attempts on the length no
longer pick a C=O; panel drawings draw a C=O that is not the panel bond at people's C=O median. `node
tools/compare_ink.js` has a column for it: people 0.92 (pen and touch, 60 bonds) and 0.88 (mouse, 10); john0006 0.97,
john0007 0.92, john0008 0.94, john0009 0.94. Read exactly: 56, 33, 53 and 40 of 86 (ink 0.11.0: 55, 33, 51, 39).
Ink 0.12.1 (user: centre these values around 0.9): the measured ratio exceeded the value drawn because the main line is
shortened at the carbon and at the letter, so that a second line of 0.92 of the bond was longer than the main line on
touch and mouse ink and the ratio turned to main over second. The C=O second line is now a share of the main line as
drawn, centred on it, at 0.97 of the value taken from people's middle quantiles (habit `secondLineLengthCO` 'mid'):
john0006 0.92, john0007 0.90, john0008 0.89, john0009 0.89 (mean 0.90; people pen 0.92, mouse 0.88). Read exactly
(`compare_ink.js`, boundary attempts included): 56, 36, 52 and 35 of 86; john0009 lost 5 copies, none through a C=O read
as single (10 before, 9 now), the others through readings moved with the C=O line.

## Ink 0.11.0: second lines in rings, double bonds to a letter (2026-11-29, decision 81)

Step a of `docs/PLAN_LETTERS.md` for double bonds, with the reviewer's note on rings. Measured with
`tools/double_bonds.js` on drawings read exactly (people: the three fixtures; agents: copies of the structures people
copied, 2 seeds, `node tools/compare_ink.js`, which now has both columns; `tools/ink_stats.js` 0.2.0 writes
`doubleCentring` and `ringInside` to `data/ink_profile.json`):

| Writer | Ring second lines inside | Double bond to a letter: centring (median) |
|---|---|---|
| People, pen and touch | 83/83 (100 %) | 0.13 (62 bonds) |
| People, mouse | 10/11 (91 %) | 0.34 (10) |
| Ink 0.10.1, john0006 to john0009 | 29 to 73 % (mixed in most drawings) | 0.39 to 0.52 |
| Ink 0.11.0, john0006 / 0007 / 0008 / 0009 | 100 / 91 / 98 / 88 % | 0.20 / 0.20 / 0.11 / 0.26 |

- In a ring the second line is drawn inside the smallest ring (always). The ink does this for every ring line; the
  remaining "outside" counts of the imprecise testers come from the measure, which cannot always tell the bond from
  its second line when both are about as long (large joint gaps, long shifted second lines).
- A double bond to a letter outside a ring is drawn as a stroke of its own and the pair is placed around the axis to
  the letter: centring drawn from people's `doubleCentring` of the tester's pointer type (new habit `doubleCentring`,
  added after the others so that the habits of the testers are unchanged), at half scale (`CENTRING_SCALE` 0.5): the
  rest of the ink adds about as much again to the measured centring (pen testers 0.18 even when drawn at 0.1 of the
  value). Panel drawings use people's median. Triple bonds are unchanged.
- Read exactly (same table): john0006 55/86, john0007 33/86, john0008 51/86, john0009 39/86 (ink 0.10: 54, 32, 47,
  39).

## One run

1. Clone `main`, `npm ci`, `npm run setup` (in the scheduled session).
2. `node tools/agent_tester.js --out agent-runs/<date>`: serves the page of the clone, opens it in headless
   Chromium with the tester's code, does the arrow and copy tasks of the standard set, then those of the newest
   daily set (`data/daily/latest.json`), with real mouse events. About one minute.
   - Arrow task: draws the reference arrows (and taps the hydrogens to draw first). A reading is accepted when its
     structure is the one the reference arrows give; readings before it are rejected; the accepted structure is
     then submitted as an answer (separate choice). No reading as intended: all are rejected and the arrows are
     drawn again once.
   - Copy task: draws the bonds, places the atoms and charges with the row of atoms, reads the drawing. Read as
     the structure shown: confirmed. Otherwise: flagged as a wrong reading with the differences (bond missing,
     bond added, bond order, letter, charge) and drawn again once.
3. The page saves the entries file as for a tester; the script replays it (`tools/replay.js`) and writes the run
   record `run-<date>-<tester>.json`: tester, label, traits, habits, commit, tool versions, and for each attempt
   the seed, the habits used, the intended answer, the strokes as the page recorded them (and, for arrows,
   the structure they were drawn on, `convention` and `arrowCases`), the readings, the outcome, the entries recorded
   and the screenshot. Exit code 1 if the page reported an error or an entry does not replay.
4. The session replays the file, opens the screenshots of the attempts that did not end as intended (at most 12),
   reviews the reference steps of the daily set (sound, doubtful or wrong) and writes `report.md`.
5. `tools/agent_review_data.js` turns the run record into `runs/<runId>.json`, adds the run to `runs/index.json` and
   copies the entries file; the session publishes them with the review page (below).

Locally: `npm run agent -- --agent john0004 --date 2026-11-17` (outputs in `agent-runs/<date>/`, ignored by git).
`--index` (script 0.2.0, standard copies once per ink version) was withdrawn by decision 63 (script 0.2.1): the
standard copies are drawn at every run.
`--types T1` (script 0.1.9) does the arrow tasks only: used for a run made again with a new arrow ink, whose
copies would be drawn with the same strokes as the first run (ink 0.4.0 draws copies as 0.3.0 did).

## Daily run: Claude Code scheduled task (2026-11-16)

- Scheduled task "Daily tester" (before 2026-11-23: "Agent tester daily run (Daily Curly Chem)"), a fresh session
  every day at 09:17 America/New_York (06:17 until 2026-12-04; decision 116), Saturday and Sunday included,
  after the daily set is built (scheduled at 03:30 UTC; GitHub started it as late as 13:48 UTC on 2026-12-04). Prompt: `docs/AGENT_TASK_PROMPT.md` (identical to the stored one; a
  change is made in both). Every tester of `rotation` runs once per date; a run already in `runs/index.json` is not
  run again (a second firing on the same date adds only the missing testers). One publish adds all runs of the
  date. Time: about 2 minutes per tester for the script, plus the report.
- Runs dated Saturday or Sunday are listed on the review page from the next Monday (decision of 2026-11-23): review
  data 0.4.0 writes `visibleFrom` (`Tasks.releaseDate`) in each line of `runs/index.json`, and the page leaves out a
  run whose `visibleFrom` is after today in New York ("waiting" count in the status line). The agents open the test
  page with `?ahead=1` (script 0.1.7), so a run on Sunday tests the set dated Saturday.
- Workflow job `testers` (decision 72, 2026-11-26): the mechanical steps (3a, tester runs, and 3b, replay) run in
  `.github/workflows/pages.yml` right after the daily set is built (scheduled run at 03:30 UTC, or a manual run;
  input `testers_only` runs only this job, dated today). Each tester's folder (run record, entries file, `shots/`,
  `tester.txt`, `exit.txt`, `replay.txt`) goes into the artifact `agent-runs-<date>` (14 days; about 14 MB for four
  testers), never committed; the figures are in the job summary. Runs are dated with the New York date of the job's
  start plus 12 hours (decision 116; before, the set's date plus one day), the morning the task publishes them, also
  when the scheduled run starts late (up to noon in New York). A run started by hand that builds the set (a repair with
  `rebuild`) is dated with the date of the newest daily set, the set it drew (decision 118, request R9); when it is
  made after the day's task has run, no task takes it and only the session that started it publishes its runs, as a
  further run of that date (`--suffix`). The scheduled task fetches the artifact with `gh api`
  (step 2b, decision 116: the newest artifact `agent-runs-DATE` created after noon in New York the day before DATE;
  before, with the GitHub MCP tools, which were not available in its sessions) and does steps 3a and 3b itself when it
  cannot. Checked from an interactive session on 2026-12-04 (list and download of the artifact); not yet from a
  scheduled session (board B35). A failure of the job does not stop the site.
- Reference steps (decision 116): the task adds the steps its report judges doubtful or wrong to one GitHub issue per
  week ("Reference steps judged doubtful or wrong, week of <Monday>", one comment per day, step 4b), for the owner to
  confirm or reject.
- The session changes nothing in the repository and commits nothing; its outputs go to the review page only.
- `console/` (Managed Agents agent, environment and deployment of 2026-11-14) is kept but not used: it was never
  applied.

## Review page

https://claude.ai/artifact/FBAAfPecNh2iYkYfb7Fbi4 (claude.ai artifact, private to the user; source
`tools/agent_review_page.html`, capabilities `db` and `user`).

- Structures (the scene of an arrow task, the structure to copy or that the reference arrows give, the structures the
  page read) are drawn by the review page itself from their layout, with every hydrogen of N, O, S, ... drawn as a
  bond and hydrogens of carbon implicit (user, 2026-11-16, for clarity of the review). Geometry: one heavy
  neighbour and one H bent at 120 degrees on the side away from the neighbour's other bonds (C=N-H, C-O-H); two H at
  +-120 degrees; three at 90, 180, 270 degrees; with two or more heavy neighbours the H go into the largest gaps;
  lone H2O as a V, H3O+ as a Y; bonds to H are two thirds of a bond. Charge signs go in the direction the test page
  uses (`Scene.labelPlan`: the free direction nearest to the upper right, tried from -45° in steps of 15°, at least
  0.75 rad from every bond; from 2026-11-26, so that an arrow drawn from a charge sign is seen where the tester saw
  the sign; before, the first free of eight directions, which differed for 17 of the 36 charged atoms of the arrow
  tasks up to 2026-11-24).
- Sampling (request R4, review data 0.6.0): each attempt of a run has `listed`; the page shows only listed attempts
  (the count left out is in the progress line). Listed: every arrow attempt with a rule broken on purpose, every
  copy with a boundary measure, every attempt of an imprecise tester, and a fifth of the other attempts of a precise
  tester, drawn from the attempt's seed (the same for every reviewer). Runs made before have no `listed`: all shown.
  Review data 0.10.0 (decision 116): every copy of a tester in `ALL_COPIES` of `tools/agent_review_data.js` is listed
  on the run dates given there: john0012, 2026-12-05 to 2026-12-18 (condition of decision 106, board B36).
- People's entries files (upload route, `uploads` in the page's database; described in `docs/INTERFACES.md` I4):
  listed on the day they are added (New York), with the date the tester saved the file beside the tester. A file
  written by `node tools/failures.js <file> --write <out>` carries `failuresOnly`; its copies ask "Did the person draw
  the structure asked?" (structure asked beside what the page read). Arrow attempts of people with no accepted
  reading ask "Do these arrows show the step asked?". Both stored in `outcome` (right, wrong, unsure) with `asked`
  "drawn-as-asked" (request R4, decision 62).
- "Not reviewed by you" (2026-11-26): above the runs table, the dates that still hold attempts without an answer of
  the reviewer shown, with their number (listed attempts less answers saved, per run), each a link to its date.
  People's entries files are not counted there; the five copies of the panel below are, for dates up to today.
- Boundary panels (decision 84, 2026-11-30): a panel is shown only on the date it was published; it has a line with a
  tick box in the runs table of that date (ticked while the panel is open, a closed panel can be ticked), and the
  button "Boundary panel (n)" of "Not reviewed by you" goes to that date.
- One scale (decision 99, 2026-12-02, user; as on the drawing checks): every drawing and every structure on the page is
  drawn with the same number of pixels per bond length, so that a small or large structure does not look different to
  a reviewer. Bond length of a drawing: its marked bond (panels), the median bond of the structure it is drawn on
  (arrows), else the bond length the recognizer finds in the copy (`src/glyphs.js` and `src/recognize.js` are published
  with the page for this only; 1.5 when they are missing or find none). The pixels per bond length (22 to 44) are set
  so that the widest drawing shown fits a card; a wider drawing or structure scrolls in its box. Checked locally on the
  runs of 2026-12-02: 58 drawings and 24 structures at 31 px per bond length, no sideways scroll of the page.
- "Copies set apart" (decision 89, 2026-11-30): a closed panel below "Drawings of people", from `setapart.json`
  (`node tools/agent_set_apart.js <runs dir> --out setapart.json`, published with the page). It lists the copies of
  the agent testers in which recognizer 0.8.0 finds a letter written with hydrogens its atom cannot hold (`writtenH`,
  written > allowed; "OH" for the O of a C=O or C–O–C, letter samples before 0.4.0): 40 of the 987 copies of the runs
  of 2026-11-15 to 2026-11-30, all of ink 0.8.0 to 0.11.0 (2026-11-27 to 2026-11-30). Each card: the ink with the
  atom circled, the reason, the structure to copy and the structure read in the run, whether it was listed for
  review, and the answer of the reviewer shown (kept, not counted). No question is asked. Where the runs are shown,
  the cards of these copies carry the same note. `tools/measure.js` leaves them out of the judged agent copies. Only
  runs up to 2026-11-30 (`GROUP_SAMPLES_UNTIL`, the last made with letter samples before 0.4.0) are read: later, such
  an atom is a misread letter, kept in the judged copies. Run the tool again after a change of the recognizer, and
  publish the file.
- "Drawings of people" (decision 65, 2026-11-26): below the runs, five structures copied by people for the date shown,
  the same for every reviewer, with the questions of the agents' copies. Pool of a date: the copies with ink of the
  people's entries files added up to that date (not files of failures only), only those whose structure to copy has a
  layout in the file (the daily set of 2026-11-13 has none: 40 of the 166 copies of the file of 2026-11-25 are left
  out); files in the order they were added, within a file one copy of each task before a second one, tasks and copies
  ordered by a hash of their keys. The k-th weekday from the date of the first file takes copies 5k to 5k + 4, from
  the start again once used up; Saturday and Sunday show Friday's copies; a past date keeps its copies. Answers are
  stored under the attempt's key (`reviews/<reviewer id>/answers/<runId>__<set>__<task>__<attempt>`), so an answer
  given when the file was shown as a run counts here too. People's files are no longer shown as runs by default;
  they can be ticked in the runs table.
- "Arrow convention" panel (2026-11-26): opened, it loads `convention.html` (the reviewer sheet, published with the
  page) and shows its drawings. The page does not show the `convention` of an attempt. Layouts come from `tools/agent_review_data.js` (`scenes` in the run file,
  RDKit 2D coordinates); runs published before 2026-11-16 have them in `runs/<runId>.scenes.json`; RDKit drawings
  (`svg`) are the fallback. The test page itself still shows hydrogens in labels (OH, NH2); drawing arrows with N-H
  as a bond on the test page is to be explored later (user, 2026-11-16).
- Every run is kept. A run is three files published with the page: `runs/<runId>.json` (attempts, structures, run
  figures, report), a line in `runs/index.json`, and `entries/<entries file>` (the entries saved by the page during
  the run). A publish adds the files it names and keeps the others, so earlier runs stay. runId = `<date>_<tester>`;
  a further run of the same tester and date (made again with a new ink, user request of 2026-11-16) is
  `<date>_<tester>_<suffix>` (`--suffix` of `tools/agent_review_data.js`, e.g. `ink0.2.0`), and the first run is kept
  with the answers given on it. The index line carries the ink and script versions.
- The page shows one run date at a time; each run's column keeps the width of a quarter of the page (arrows next to "Runs" go to the earlier or later date; it opens on the newest date or the date shown last); all runs of that date are listed with their ink version, except runs drawn with ink 0.1.0 (not listed since 2026-11-20, user request; files and answers kept); the newest run of each tester is shown by default, each run can be ticked or unticked, and each
  task shows the chosen runs side by side.
- Reviewer labels (decision 115, 2026-12-04): reviewers are named by their tester label in every text; `data/reviewers.json`
  maps each reviewer id of the page's database to it, and is published with the page as `reviewers.json` (the scheduled
  publish keeps it, as every file it does not name); the table of reviewers shows the label beside the name. Publish it
  again after a change of `data/reviewers.json`.
- Reviewers (decision of 2026-11-16): members of the organization, given access in the page's Share menu at
  Contributor level (Viewers and Commenters cannot save; Editors could also republish the page). Each reviewer's
  answers are kept apart under their claude.ai account: `reviews/<reviewer id>/answers/<runId>__<set>__<task>__<attempt>`,
  plus `reviews/<reviewer id>` (marks the reviewer). Database rules declared with the page: `reviews` read `admin`,
  write `owner`; `reviews/{self}` read and write `interact`. So a reviewer reads and writes only their own answers;
  the owner and Editors read all and see a table of reviewers (answers, answers on the date shown, disagreements
  with another reviewer) and can show one reviewer's answers (read only). The page stores reviewer ids, never names.
- Each answer has `drawing` ("not-person" when a person would not draw it), `expected` (yes, no, unsure), `outcome`
  (right, wrong, unsure; asked only when the right structure was not found; for "no reading" the question is whether
  the no reading is correct, also for a copy whose reading is not a valid structure, from 2026-11-24), `asked` (the
  question `outcome` answers), `note`, `reviewer`. Arrow attempts of people (entries files added from the page,
  decision 58): one question only, "Is this structure what these arrows show?", on the reading the tester accepted
  (`outcome`, `asked` "accepted-reading"); the structure of the problem and the answer submitted are shown, not
  judged; no accepted reading, no question. The readings are drawn from the arrows on the tester's structure (bonds
  formed or changed in colour, bonds broken dotted; decision 59): uploads keep the arrows of each reading
  (`readingArrows`); for earlier uploads the page computes the readings again from the recorded strokes, with
  `src/arrows.js` and `src/readings.js` published with the page (republish them when their `VERSION` changes),
  and falls back to the SMILES when the versions, the number of readings or the atoms and charge differ.
  `outcome` refines the label (`docs/PLAN.md` F, decision of
  2026-11-24): "should not give the right structure" with another structure read and the outcome judged wrong is a
  "page misread", a negative example for both structures. Every judgement counts on its own: an attempt can be "correct" for
  one reviewer and "incorrect" for another, and all judgements count in the 98 % bound of the replacement rule
  (`docs/PLAN.md`, section F). Answers saved before reviewers were kept apart were moved by the owner's page into the
  owner's space (31 answers, 2026-11-16).
- People outside the organization cannot open the page: its organization does not allow public links or e-mail
  invitations to outside people.
- Limits: a version holds at most 511 files (two per run: about 250 runs) and 256 MB; split the page before that.
- Earlier versions of the page are kept by claude.ai; the answers are in the database, not in a version.

## Review after two weeks (decision of the user)

After 14 runs (each tester 3 or 4 times):
- per tester on the fixed panel: arrow tasks accepted on the first reading, copies confirmed on the first attempt,
  reasons of the flags;
- reproducibility: spread of arrow end points and of the habits used between runs of one tester, compared with
  the variable testers (from the run records; analysis script to be written when the records exist);
- report quality;
- then: calibrate precision on human drawings, add testers or runs per day, or stop.

Done on 2026-12-04 (B11, decision 116). Figures read from the review page (96 tester runs, 2 boundary panels; answers
of `4f7c82a3` 1,712 and of `3005a301` 1,228) and the scheduled task:
- Runs: 96 over 20 days (2026-11-15 to 2026-12-04), ten ink versions; ink 0.14.0 has 1 to 3 runs per tester. No
  replay failure in the runs on the page; one page breakage found by the daily run (2026-12-03, page 0.12.0
  answered the driver with a 404).
- Reproducibility (john0002 to john0005, standard set, between runs of one ink): spread of arrow end points 0.06 to
  0.10 L for the precise testers, 0.20 to 0.25 L for the imprecise ones; habits identical between runs; the
  consistency trait shows in the style (relative spread 0.12 against 1.15 to 1.18).
- Reviewer coverage: 1,991 attempts listed; judged by `4f7c82a3` 1,399, by `3005a301` 625, by both 623, by neither
  590 (all before 2026-11-30); from 2026-11-30 every listed attempt has an answer of `4f7c82a3`.
- Retirement bound (B12, 98 %, threshold 0.90): no tester reaches it; highest lower bound for "correct" 0.81
  (john0002, 337 judgements).
- Agreement of the reviewers on "should it have given the right structure": kappa 0.71 on 501 attempts up to
  2026-11-30, 0.55 on 71 attempts of 2026-12-02 to 2026-12-04.
- Copies of the pen testers (runs of 2026-12-03 and 2026-12-04): confirmed john0007 14 of 30, john0010 13 of 25,
  john0012 16 of 25, john0013 13 of 28; 6 judgements of john0012's copies.
- Reports: 76, all with the six sections; arrow figures match the run records in 76 of 76 (three formats). Reference
  steps: 95 verdicts on 18 daily sets (sound 50, doubtful 30, wrong 15), written by the scheduled model, not checked
  by a chemist; the set reviewed twice got the same verdicts (5 of 5).
- Cost: one figure, 3.13 USD at list price for the run of 2026-12-04 (445 s, default model).
- Schedule: GitHub started the 03:30 UTC build late (about 04:20 UTC up to 2026-11-30, 05:38 to 05:48 UTC from
  2026-12-01, 13:48 UTC on 2026-12-04); on 2026-12-04 the task ran before the build and tested the set of 2026-12-03
  again; the artifact of the job `testers` was never used (GitHub tools not available in the task's sessions).

Outcome (user): runs continue with 4 testers; the task starts at 09:17 New York; step 2b fetches the artifact with
`gh api` and the job dates its runs with the New York date of its start plus 12 hours; ink 0.15.0 (rule 4 and B33),
then at most one ink version a week; reference steps judged doubtful or wrong go to a GitHub issue per week; every copy
of john0012 is listed from 2026-12-05 to 2026-12-18; cost is not measured; the report format is kept.

## First runs (session of 2026-11-14)

Run in a Claude Code cloud session (not yet in the Console), seeds of 2026-11-15: standard set (6 arrow tasks,
4 copies) and daily set of 2026-11-13 (5 arrow tasks, 10 copies). Figures are counts of tasks or attempts.

| Tester | Arrow tasks accepted on the first reading / accepted (of 11) | Copies confirmed on the first attempt / confirmed (of 14) | Flagged drawings | Entries replayed | Page errors | Time |
|---|---|---|---|---|---|---|
| john0002 (precise, consistent) | 11 / 11 | 10 / 12 | 6 | 29 / 29 | 0 | 64 s |
| john0003 (precise, variable) | 10 / 10 | 10 / 13 | 5 | 28 / 28 | 0 | 66 s |
| john0004 (imprecise, consistent) | 8 / 10 | 0 / 2 | 26 | 39 / 39 | 0 | 94 s |
| john0005 (imprecise, variable) | 10 / 11 | 2 / 5 | 21 | 37 / 37 | 0 | 91 s |

Observations:
- Arrow task `t1-cc-bond` (standard set): the two atoms joined by the new bond are 5.1 units apart on the page,
  above `pairReach` (4.5 units) of `src/readings.js`. An arrow that ends in the middle of the two atoms cannot give
  the reference; it is read as intended only when it ends near the atom that receives the bond. The first version
  of the script, which ended such arrows at the middle, failed this task on both attempts for the two testers run
  with it; where such an arrow ends is now a habit of each tester (from the middle to near the atom). Not changed
  in the page: thresholds are set on drawings of people (`CLAUDE.md`); to watch in the test run.
- An arrow from a lone pair to a bond of the same atom drawn shorter than 0.5 units is dropped by the page
  (`src/canvas.js`) without a message; the script now draws such arrows from farther out.
- Copies by the imprecise testers are mostly flagged: bonds that do not meet, two bonds drawn in one nearly
  straight stroke, second lines of double bonds not read. Whether people draw this way is not known until the
  noise is calibrated.
- Drawn N-H bonds (ink 0.2.0, 2026-11-16): the page places a typed atom on the nearest ink point within 0.6 units
  and, when another typed atom lies within 0.45 units of that point, changes that atom instead of adding one
  (`place` in `src/canvas.js`). A short N-H stroke then turns the typed N into H: the N is lost, and the reading has
  a separate H (H-), H-H or a short stroke read as a letter (F, I). A first draft of the ink (bonds to H 0.9 of a
  bond, full gap at both labels, N-H strokes of about 16 px) hit it often; ink 0.2.0 draws bonds to H at full
  length with smaller gaps between two labels. Copies confirmed of 9 (first attempt) on the set of 2026-11-16, ink
  0.1.0 (scheduled run) → ink 0.2.0 (session run): john0002 8 (7) → 8 (8); john0003 9 (8) → 9 (9); john0004 3 (3)
  → 2 (2); john0005 3 (1) → 2 (1). The imprecise testers still lose the N of their NH2 and NH copies this way. Not
  changed in the page (synthetic evidence; thresholds are set on drawings of people). To watch in the test run:
  whether people draw X-H bonds short enough to hit it.
- Round 1 (2026-11-21), from the judged agent entries of 2026-11-16 to 2026-11-20 (205 copies, 185 arrow attempts):
  - Recognizer 0.4.1: copies judged readable by every reviewer who answered, read as the structure to copy: 75 → 80
    of 90 (C–C≡N drawn in one line; short second line of C=N). Copies judged not readable but read as the structure
    to copy: 20 → 28. People's fixtures unchanged in counts (`docs/RECOGNITION.md`).
  - Ink 0.3.0: 11 reviewer notes said arrows were drawn over bonds or other arrows (all 11 read as intended). An
    arrow now bulges to the side whose arc stays clear of the bonds and of the arrows of the step already drawn,
    when one side is clearly freer (probability `care`: 0.95 precise, 0.7 imprecise); otherwise the habit
    `arrowLeft` decides as before. Figures on the set of 2026-11-21 in the round-1 report (`docs/BOARD.md` B3).
