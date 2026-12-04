# Pen run-back rule: check on new drawings and revised proposal (people side, 2026-12-03)

Follows weakness case 23 (`docs/WEAKNESSES.md`). Proposal for `src/recognize.js`; not implemented. Figures with
recognizer 0.9.0 and a prototype kept outside the repository.

## The fault

A pen often lands with a short run against the direction of the line: the first points run back along it. The path is
then longer than the line, `isStraight` (end-to-end distance at least 0.88 of the path) says no, and a bond is taken
for letter ink. Seen on 21 % of the line-shaped strokes of `4f7c82a3` (tablet), 8 to 16 % for `3005a301` (pen), 0 to
1 % with mouse and touch.

## Check of the first rule on drawings it was not found on

First rule (2026-12-02): at the ends of a stroke, remove the run-back when the stroke is then straight.
New drawings since: 20 copies of `4f7c82a3` (tablet) (9 later on 2026-12-02, 11 on 2026-12-03, daily sets back to
2026-11-27).

| Set | Recognizer 0.9.0 | First rule | Revised rule |
|---|---|---|---|
| Tablet, the 26 drawings the rule was found on | 3 | 8 | 8 |
| Tablet, 20 new drawings | 5 | 6 | 6 |
| Fixture 2026-11-13 (14) | 4 | 4 | 4 |
| Fixture 2026-11-20 (168, tuning set) | 84 | 83 | 85 |
| Fixture 2026-11-25 (21, held-out) | 5 | 6 | 6 |
| Fixture 2026-11-27 (35, held-out) | 18 | 19 | 21 |

The first rule gained 4 fixture drawings and lost 3, so it did not pass the rule of decision 92 (no loss on the
tuning set). The three losses:

- two (fixture 2026-11-20, n 82 and 87): the upright of an H written in two strokes ("HO") has a run-back; made
  straight, it is long enough to be a bond;
- one (fixture 2026-11-27, n 25): a long bond made straight changes the bond length estimated for the drawing
  (2.26 to 3.14), and another bond is then too short.

## Revised rule (proposed)

1. The bond length is estimated on the strokes as drawn, as now.
2. Then, for each stroke of at least 5 points that is not straight: the point farthest from the end among the first
   40 % of the points is taken as the start, and the same from the other side as the end. When the removed runs are
   each at most 0.4 of the line kept and the line kept is straight, the stroke is replaced by it for all later steps.
3. Except when another stroke that is not straight starts or ends on the inside of the line (between 0.2 and 0.8 of
   its length, closer than 0.12 of its length): the upright of an H written in two strokes stays letter ink.

Result: no drawing lost on any set; gains on both held-out fixtures (5 → 6 and 18 → 21) and on the tuning set
(84 → 85); tablet 8 → 14 of 46. A further condition (removed points within 0.05 to 0.12 of the line) changed
nothing and is left out.

To implement: new `Recognize.VERSION`, fixtures rebuilt, a test from the strokes of one tablet drawing (the tester
agreed to the use of the data, decisions 60 and 66), `docs/RECOGNITION.md`, `node tools/measure.js`,
`node tools/ink_stats.js --write`.

## What is left on the tablet drawings

With the revised rule 32 of 46 are still not read. All 32 involve letters: 13 with the carbons right (a letter
misread, missing or added), 19 with letters and carbons wrong. By size: 5 of 10 read up to 8 atoms, 8 of 17 from 9
to 14, 1 of 19 from 15 atoms. 43 of the 46 drawings have every atom written by hand, so the reading of bonds cannot
be told apart from the reading of letters on this data.

## One-off set to separate the two

`data/sets/pen-check.json`, opened with `?set=pen-check` (page 0.12.0, decision 104): ten structures to copy, six
without any letter (chains, rings, a double and a triple bond, a benzene ring) and four with atoms other than carbon
and no hydrogen to write. Step ids `pen1-c01` to `pen1-c10`. Wanted: `4f7c82a3` (tablet), and if possible a second
person on the same tablet or the same person on another device, to tell the device from the hand.

Read afterwards with `node tools/measure.js --entries <export>` and `node tools/failures.js <export>`.

## Result of the one-off set (2026-12-03, tablet tester, pen, page 0.12.0)

Ten drawings, one attempt each, all read exactly by recognizer 0.9.0 on the first attempt (10 of 10; the same with
the revised rule). Six had no letter; one had an O written by hand, read correctly; three had their atoms placed with
the buttons. 50 strokes, 39 line-shaped, 8 of them doubling back (21 %, the same share as in this tester's daily
sets), 9 strokes of several bonds.

Reading: with a pen on this tablet the bonds are read, run-back included, when there is no handwritten letter beside
them. The run-back turns a bond into letter ink where letter ink is close; the 3 of 26 of the daily sets come from
handwritten letters together with the run-back, not from the bonds alone. One tester and one attempt per structure;
the structures are smaller (5 to 9 atoms) than most of the daily ones. Device or hand: not settled (no second person
or device yet).

## Implemented (2026-12-03, decision 105)

Recognizer 0.10.0 holds the revised rule (`withoutRunBack`, `P.runBack`, `P.runBackSpan`, `P.runBackInside`); figures in
`docs/RECOGNITION.md`. Second one-off set: `data/sets/pen-check-2.json` (`?set=pen-check-2`, page 0.13.0).

## Result of the second one-off set, pen-check-2 (2026-12-03, recognizer 0.10.0)

43 attempts in the Worker, in three groups (tablets told apart by the pen pressure, which varies on one and is
constant on the other; the device itself is not recorded): tester `4f7c82a3` on both tablets (17 and 13 attempts),
tester `3005a301` on the tablet with varying pressure (13). Tester `3005a301` did not do the set on the other tablet
(user, 2026-12-04); nothing was lost.

By how the atoms were actually entered (as read by the page at the time):

| Atoms entered | Attempts read |
|---|---|
| From the buttons only | 12 of 14 |
| Letters by hand only | 14 of 25 |
| Both in one drawing | 0 of 4 |

Per structure, letters by hand: the two with oxygen only and the largest sizes (c04, 13 atoms; c05, 19 atoms) 8 of
8; c01 (two O, benzene ring) 3 of 4; c02 (lactone) 2 of 5; c03 (N, Br and O) 1 of 8, against 3 of 3 with the
buttons. The size of the structure is not what fails: handwritten N and Br are (read as P, I, F, S, or lost), while
handwritten O is read. The two failures with the buttons are one tester's first two attempts on the benzene ring
of c01.

Run-back of the pen: tester `4f7c82a3` 16 to 17 % of the line-shaped strokes on both tablets (35 of 207 and 45 of
271); tester `3005a301` 5 % on the same tablet (7 of 151). It follows the hand, not the tablet.

In 6 of the 15 attempts where the buttons were asked, tester `4f7c82a3` wrote letters by hand (alone or mixed).

## Pen checks completed on all four tester and tablet combinations (2026-12-04)

Tester `3005a301` did pen check 1 and pen check 2 on the second tablet on 2026-12-04 (pen check 1: 12 of 12
attempts read). Pen check 2, all 55 attempts, as read by the page (recognizer 0.10.0):

| Tester, tablet | Buttons only | Letters by hand only | Both in one drawing | Run-back |
|---|---|---|---|---|
| `4f7c82a3`, pressure varies | 4 of 4 | 3 of 9 | 0 of 4 | 45 of 271 (17 %) |
| `4f7c82a3`, pressure constant | 3 of 3 | 7 of 10 | – | 34 of 209 (16 %) |
| `3005a301`, pressure varies | 5 of 7 | 4 of 6 | – | 7 of 151 (5 %) |
| `3005a301`, pressure constant | 5 of 6 | 6 of 6 | – | 7 of 126 (6 %) |
| All | 17 of 20 | 20 of 31 | 0 of 4 | |

By hand, per tester: `3005a301` 10 of 12, `4f7c82a3` 10 of 19. The structure with N and Br by hand: 2 of 9 over
all, both read ones by `3005a301` or on a later attempt. The run-back follows the hand on all four combinations.
The three failures with the buttons are first attempts on a benzene ring (bonds, not atoms).

