# Plan: generated drawings read by the reader and checked by image

Plan of 2026-12-12 (decision 156), asked by the user. Nothing is built. It uses what exists: the agent ink
(`tools/agent_ink.js` 0.15.0, habits taken from people's ink, `data/ink_profile.json`), the reader of the drawing page
(`Letters.readDrawing`: recognizer 0.10.0, letter templates, circled charges) and the reading by image tried in
decision 154 (`tools/proto_vision/`).

Aims: (1) improve the reader; (2) possibly train a neural network.

## Decisions this plan touches (they stand until the user changes them)

- 131: no agent drawing for now. The plan needs agent ink again, offline only (no scheduled task, no review page).
- 127: the recognizer is the only reader of testers' drawings. Here the reading by image checks generated drawings and
  sorts people's drawings for a person to look at; it never judges a tester and is not part of the page.
- 125: no new tester before the improvements on the present testers' drawings. Steps 1 to 4 run with two writers; a
  claim for other writers needs more writers (table below).
- 138: agent ink made by resampling people's strokes is not in the plan. Letters written with samples of people
  (ink 0.5.0) are already used; whole structures stay generated from measured habits.
- 92: a change of the recognizer is accepted on people's drawings (tuning set loses nothing, a held-out fixture gains).
  Generated drawings never accept a change.

## Loop

| Step | What | Output |
|---|---|---|
| 1 | Calibrate the agent ink on the drawings of the drawing page: bond length about 3 units, letters and H written by hand, charges in a circle, the forms of `docs/WRITING_RULES.md`; one profile per writer | ink profile per writer; `tools/compare_ink.js` extended to the draw fixtures |
| 2 | Check the calibration: the reader must fail on generated drawings as often and in the same places as on that writer's drawings (rate read as asked, by element, charge, rings) | table people against agent ink; calibration accepted when the rates agree within the sampling error |
| 3 | Generate: structures of `data/draw_structures.json`, several drawings each, habits varied inside people's range | drawings with their structure (the label is known from the generation) |
| 4 | Read each drawing with the reader; read by image the drawings the reader misses and a sample of those it reads | four groups (next table) |
| 5 | Aim 1: group the reader's misses by cause; change a rule or add templates; accept on people's fixtures only | reader version, figures on held-out fixtures |
| 6 | Aim 2: train small models on the generated strokes, test on people's held-out drawings | figures against the rules |

Groups after step 4:

| Reader | By image | Meaning | Use |
|---|---|---|---|
| as generated | as generated | drawing clear | training data; nothing to correct |
| not as generated | as generated | drawing clear, reader wrong | candidates for step 5; hard examples for step 6 |
| as generated | not as generated | reading by image wrong, or drawing at the limit | sample looked at by a person |
| not as generated | not as generated | drawing probably not legible | not used as a positive; kept as "drawing not valid" after a person's look at a sample |

The reading by image is a filter of legibility, not the label. Known limits (decision 154): 91 % right in both runs on
140 drawings of one writer; a charged nitrogen gets a hydrogen too many; small structures only were tried. Step 2
includes the same trial on generated drawings before the filter is trusted.

## How many drawings, by how many people

Figures marked "measured" come from this repository; the others are estimates to be replaced by measures.

| Purpose | Per writer | Writers | Basis |
|---|---|---|---|
| Letter shapes of a writer | 20 to 40 letters per symbol | each writer | measured: 20 per symbol give 93 % on that writer's held-out letters, 81 % with the other writer's templates only |
| Habits of a writer for the ink (gaps, bow, second lines, sizes) | about 100 structure drawings (about 800 bonds) | each writer | measured basis: the present profile uses 294 drawings of two people; estimate for stable medians and quantiles |
| Ink that covers people in general | as above | 8 to 10 to calibrate, 3 to 5 more never used for calibration | estimate; the gap between two writers (93 % against 81 %) shows that two are not enough |
| Acceptance of a reader change | 50 held-out drawings at least | 2 now, the held-out writers later | decision 92 |
| Present state | 140 drawings of the drawing page, 1,406 fixture drawings, 1,070 letters | 2 | measured |

With two writers the loop can be built and can improve the reader for these two writers. Whether it holds for others is
not known before the held-out writers exist.

Generated drawings: aim 1 needs few (500 to 2,000 per round; the causes are grouped, not counted). Aim 2 needs many:
50,000 to 200,000 drawings (about 0.5 to 2 million strokes) for small models on strokes. Generation and reading run in
Node, without a server.

## Aim 1: the reader

Feasibility: high. All parts exist; step 1 is an extension of the ink profile.

Interest: the generated drawings give many cases of a known cause (for example N in three strokes next to a bond, a
circled plus near two atoms), which the 140 drawings give a few of. Largest known gains to look for: grouping of
strokes (search of decision 151: 26 to 31 of 46; 21 to 27 of 50 held-out), charged structures (11 of 32 read), nitrogen
(31 of 65).

Risks: a rule tuned to generated ink fits the generator, not people (the rule of this repository for synthetic letters:
do not tune thresholds on them). Hence generated drawings propose, people's held-out drawings decide. If step 2 fails
(the reader does not fail in the same places), the ink is corrected first.

## Aim 2: a neural network

| Option | Size | Data | Runs in the page | Comment |
|---|---|---|---|---|
| a. Small models on strokes with the rules as verifier (path 3 of decision 138): bond, letter or sign per stroke; grouping; symbol of a group | 0.05 to 2 MB | generated strokes (labels per stroke come free from the generator) and people's letters | yes: plain JavaScript or a runtime for small models; milliseconds per drawing on a phone | recommended first; the trial of decision 151 (random forest per stroke, 96 % and 92 % across writers, rules 97 % and 94 %) shows that a model must beat good rules: the gain is expected in grouping and symbols, not in bond or letter |
| b. One model from the strokes to the structure (sequence or graph) | 5 to 50 MB | 0.5 to several million generated drawings; many writers | possible, slower first load | later, if (a) reaches its limit |
| c. A model from the image to the structure | 50 to 500 MB | millions of images | not reasonably; a server with a graphics card | not recommended: the page has the strokes, which hold more than the image, and the cost moves to a server |

Feasibility of (a): good for training (a laptop, minutes to hours); the open point is the transfer from generated ink
to people, measured on held-out writers. Interest: a reader that learns from data instead of one rule per case, and
that can be retrained when writers are added; `src/arrows.js` and the valence rules stay the verifier, so a wrong
structure is still refused.

## In a web page or an app

The present reader is 29 kB of code and 211 kB of templates (compressed), and reads in the browser. Option (a) adds at
most 2 MB, loaded once and kept by the browser; the page can be installed as an app that works offline. No server
reads a drawing in options (a) and (b).

## Size and cost for the person who draws

| Item | Size or cost |
|---|---|
| Reading a drawing | on the device; no cost per reading |
| First load | about 0.25 MB now (reader and templates) besides RDKit; up to 2 MB more with option (a) |
| A recorded drawing | about 8 kB as stored now (measured: 50 drawings, 418 kB), about 2 kB compressed |
| Storage and requests (Cloudflare Worker and D1) | within the free allowance for some users; the table of `docs/PLAN_LETTERS.md`, section "Personal letter profile", gives 100 and 1,000 users |
| The person | no payment, no account needed to read; an account only to keep a personal profile between devices |

Cost of the project, not of the person: the reading by image. Measured in decision 154: about 10,000 tokens per image
and reading when images are read in batches by an agent; a direct call per image would need about 2,000 (estimate).
Reading 10,000 generated drawings twice is then 40 to 200 million tokens; the price depends on the model and is to be
checked when the step is run. For this reason step 4 reads by image the reader's misses and a sample, not everything.

## Order proposed

1. Steps 1 and 2 with the two present writers (needs the user's agreement to use agent ink offline, decision 131).
2. The trial of reading by image on 200 generated drawings.
3. Step 5, one round, accepted on the held-out fixtures.
4. Option (a) on generated strokes, measured against the rules on the same fixtures.
5. More writers (decision 125) before any claim beyond the two present ones.
