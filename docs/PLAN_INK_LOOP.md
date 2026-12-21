# Plan: generated drawings read by the reader and checked by image

Plan of 2026-12-12 (decision 156), asked by the user. Nothing is built. It uses what exists: the agent ink
(`tools/agent_ink.js` 0.15.0, habits taken from people's ink, `data/ink_profile.json`), the reader of the drawing page
(`Letters.readDrawing`: recognizer 0.10.0, letter templates, circled charges) and the reading by image tried in
decision 154 (`tools/proto_vision/`).

Aims: (1) improve the reader; (2) possibly train a neural network.

Adapted on 2026-12-12 (decision 157, user): the clusters of the Digital Research Alliance of Canada are available to
train networks; the generation of agent ink is on hold until drawings of at least 4 different people exist; two readers
are planned (a light one in the page, a large one for demanding use).

Adapted on 2026-12-16 (decision 159, user): two rounds of people, a first of 5 to 6 to refine the rules and the reader,
a second of about 12 for the networks (section "Two rounds of people").

## Decisions this plan touches (they stand until the user changes them)

- 131: no agent drawing for now. The plan needs agent ink again, offline only (no scheduled task, no review page).
- 127: the recognizer is the only reader of testers' drawings. Here the reading by image checks generated drawings and
  sorts people's drawings for a person to look at; it never judges a tester and is not part of the page.
- 125: no new tester before the improvements on the present testers' drawings. Decision 157 changes this for the
  drawing page: drawings of at least 4 different people are collected there first (each with a tester code and their
  agreement to the use of the stroke points), and steps 1 to 4 wait for them.
- 138: agent ink made by resampling people's strokes is not in the plan. Letters written with samples of people
  (ink 0.5.0) are already used; whole structures stay generated from measured habits.
- 92: a change of the recognizer is accepted on people's drawings (tuning set loses nothing, a held-out fixture gains).
  Generated drawings never accept a change.

## On hold (decision 157)

Steps 1 to 4 (calibration of the ink, generation, reading, check by image) do not start before the drawing page holds
drawings of at least 4 different people: per person 20 to 40 letters per symbol and about 100 structure drawings (table
below). With 4 people, 3 calibrate and 1 is held out in turn (leave one writer out), so that every figure is given for a
writer the ink has not seen. Not on hold: collecting the drawings, the reader's improvement on people's drawings
(search over groups of strokes, decision 151), and the preparation of the training on the cluster.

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

### Estimate of 2026-12-12: people and drawings per person

Estimates; the measured basis is two writers. To be replaced by a measure from the fourth writer on: whether the rate
read on a held-out writer still rises when a writer is added.

| Goal | People | Why |
|---|---|---|
| Start the loop (minimum of decision 157) | 4 | 3 calibrate, 1 held out in turn; shows whether the ink transfers at all |
| Ink and light reader with a usable test | 10 to 12 | 8 to calibrate, 3 to 4 never used |
| Claim for people in general; large reader | 20 to 30 | bound below |

Bound: when a reader works for all of n held-out writers, the share of new writers for whom it could still fail is at
most about 3/n (95 % confidence): 75 % for 4, 30 % for 10, 10 % for 30. Each pointer type to be supported needs at
least 2 to 3 people, since the ink profile is kept per pointer type. Only the pen on a tablet is supported (decision 167,
2026-12-21); finger and mouse are not.

Drawings per person: 150 to 200 structure drawings.

- The letters seldom met set the number: with the weighted choice of page 0.11.0 each of B, P, Si, I, Cl, Br, F comes
  in about 8 to 12 of 100 drawings; 20 per symbol (the level at which a writer's own letters were read at 93 %) need
  about 200 drawings. N, O and H pass 40 each within the first 100.
- Habits of the ink: about 100 drawings (about 800 bonds).
- Rate read per writer: with 150 drawings, a rate near 60 % is known within about 8 points.
- Charges: about a third of the list is charged; 150 drawings give about 50 charged ones.
- A person who draws less: 60 to 80 drawings serve as a held-out writer (a rate to measure, nothing to calibrate).

| Stage | People | Drawings each | Total |
|---|---|---|---|
| Minimum | 4 | 150 to 200 | 600 to 800 |
| Ink and light reader | 8 calibrating and 4 held out | 150 to 200 and 60 to 80 | about 1,500 to 1,900 |
| General claim, large reader | 20 to 30 | 100 to 200 | 3,000 to 5,000 |

Variety of the list for 150 structures per person (decision 163, page 0.14.0; simulated, 526 structures of 4 to 15
atoms): about 114 different structures, the most repeated about 4 times; letters written N 100, O 189, Cl 45, F 41,
Br 32, S 26, P 19, Si 16, B 15, I 13. For 80 structures: Si 8, B 8, I 7; for 250: Si 27, B 24, I 21.

Generated drawings: aim 1 needs few (500 to 2,000 per round; the causes are grouped, not counted). Aim 2 needs many:
50,000 to 200,000 drawings (about 0.5 to 2 million strokes) for small models on strokes. Generation and reading run in
Node, without a server.

## Two rounds of people (decision 159, 2026-12-16)

The user asked for two rounds: a first round of 5 to 6 people to find and refine the rules and the reader, then a
second round with about 12 people for the networks (decision 158). Round 1 has four new people (codes of decision 160,
entered on one shared device) besides the two present writers (`4f7c82a3`, `3005a301`): 6 writers in all (decision
161); the four agreed to the use of their stroke points.

What round 1 gives:
- A measure in place of the estimates of decision 158: the rate read on a writer left out, writer by writer, and
  whether it still rises when a writer is added. The present figures come from two writers who both tuned the reader
  (own letters 93 %, the other writer's 81 %).
- The writing rules (decision 152) and the ways of writing a symbol (decision 136) tested on people who did not shape
  them. A rule counts only on drawings made after the person was told it (decision 126): the rules are final before
  round 2.
- Habits shared by several people, not rare ones. A way of drawing used by a share p of people appears in at least one
  of 6 writers with probability 1 − (1 − p)^6: 88 % for p = 30 %, 47 % for p = 10 %; in at least two of 6, 58 % for
  p = 30 %. Round 2 will still show new ways.
- The time per drawing and how many people finish the number of drawings asked (pointer: pen only, decision 167).
- The minimum of decision 157 (4 people) to start the loop.

Conditions:
1. Round-1 drawings are tuning data once a rule or setting is chosen on them. The 3 to 4 held-out writers of round 2
   are people who did not draw in round 1, and their drawings never choose a setting (decision 92). Round-1 people may
   be calibrating writers in round 2 when they draw again under the final rules; distinct people then number about
   12 to 14, not 17 to 18.
2. Page, writing rules (`RULES` of `draw.html`), structure list and reader are changed between the rounds only, never
   during round 2. Entries carry `versions` (page, rules, recognizer, letters, templates), so the rounds stay apart.
3. Round 1: 60 to 100 structure drawings per person (enough to find causes of failure and measure a rate). Round 2:
   150 to 200 (60 to 80 for a held-out writer), set by the rare letters.
4. Outputs of round 1, fixed before it starts: causes of failure with the number of writers who show each; the rule and
   reader changes; the curve of the rate on a writer left out against the number of writers; time and drop-out per
   person.

Size of round 2: about 12 (8 calibrating, 3 to 4 held out). Set from the curve of round 1: if the rate on a writer left
out no longer rises from the fifth to the sixth writer, fewer may do for the light reader; if it still rises, 12 is a
minimum. With 12 held-out writers all read, the share of new writers for whom the reader could still fail is at most
about 25 % (95 % confidence): a usable test, not a claim about people in general (20 to 30 people).

Role of people's drawings: they calibrate the agent ink and test the readers. The small models on strokes are trained on
generated drawings (50,000 to 200,000); the 1,500 to 1,900 drawings of 12 people are not a training set by themselves,
so round 2 aims at a spread of writers (all with a pen, decision 167) and at clean held-out writers more than at a
count.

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
| a. Light reader: small models on strokes with the rules as verifier (path 3 of decision 138): bond, letter or sign per stroke; grouping; symbol of a group | 0.05 to 2 MB | generated strokes (labels per stroke come free from the generator) and people's letters | yes: plain JavaScript or a runtime for small models; milliseconds per drawing on a phone | recommended first; the trial of decision 151 (random forest per stroke, 96 % and 92 % across writers, rules 97 % and 94 %) shows that a model must beat good rules: the gain is expected in grouping and symbols, not in bond or letter |
| b. One model from the strokes to the structure (sequence or graph) | 5 to 50 MB | 0.5 to several million generated drawings; many writers | possible, slower first load | later, if (a) reaches its limit |
| c. A model from the image to the structure | 50 to 500 MB | millions of images | not reasonably; a server, or an installed application | of interest only for input without strokes (photo or scan of a drawing on paper, image pasted); for drawings made in the page the strokes hold more than the image |

Feasibility of (a): good for training (a laptop, minutes to hours); the open point is the transfer from generated ink
to people, measured on held-out writers. Interest: a reader that learns from data instead of one rule per case, and
that can be retrained when writers are added; `src/arrows.js` and the valence rules stay the verifier, so a wrong
structure is still refused.

### Two readers (decision 157)

Both are relevant, with this division:

| Reader | Model | Where it runs | For |
|---|---|---|---|
| Light | option (a), 0.05 to 2 MB, rules as verifier | in the page, on the device, offline | every user; structures of the size of the page |
| Large | option (b) on strokes, 5 to 50 MB; option (c) only if photos or scans are to be read | an installed application or a server; (b) may still run in a browser with a longer first load | larger structures, drawings the light reader refuses, later schemes |

Reasons to build the large reader even if few people use it: (1) it is the teacher of the light one (its answers on
generated and on people's drawings train the small models); (2) it replaces the reading by image as the second reader
of the loop, without a cost per drawing; (3) drawings on which the two readers disagree are the ones a person looks at
(path 4 of decision 138). For a drawing made in the page, the large reader should be (b), not (c): same input as the
light reader, smaller, and no loss of the stroke order. (c) answers another need, reading a picture; open models of
that kind exist and would be tried as they are before training one (not checked in this session).

### Training on the cluster

Training is no longer the limit: options (b) and (c) need graphics cards for hours to days, which an allocation on an
Alliance cluster covers; the generation of 0.5 to several million drawings runs there as an array of Node jobs on
processors. What the cluster does not provide: serving the large reader to users (a cluster runs jobs, not a public
service). A server for the large reader is a separate cost of the project (a virtual machine, with or without a
graphics card); an installed application moves that cost to the user's device. The cluster also does not lower the
cost of the reading by image, unless an open model with vision is run there (not tried). On the cluster: only stroke
points agreed for use, as in the fixtures; no tester label, no remark.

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

## Order (decision 157)

1. Collect drawings of at least 4 different people on the drawing page: round 1 (decision 159; four new people from
   2026-12-16, decision 160). Meanwhile: the reader on people's drawings (decision 92), and the training scripts
   prepared on the cluster with the letters of people that exist. Rules and reader refined on round 1; round 2 (about
   12 people) under frozen rules.
2. Steps 1 and 2 (calibration, leave one writer out); the trial of reading by image on 200 generated drawings.
3. Step 5, one round, accepted on held-out drawings of people.
4. Light reader, option (a), on generated strokes; measured against the rules on the same held-out drawings.
5. Large reader, option (b), trained on the cluster; used first as second reader and teacher, offered to users only
   when it reads held-out writers better than the light one. Option (c) only if reading pictures is wanted.
