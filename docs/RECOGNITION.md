# Hand-drawn structure recognition, version 0.10.0 (component R0)

Implemented by `src/recognize.js` (letter shapes in `src/glyphs.js`), tested by `test/test_recognize.js`.
No training: geometry and templates. Thresholds are in `Recognize.P`, as fractions of the bond length L.

## Input and output

`Recognize.recognize(strokes, { scene, L, nominal, labels })` → `{ scene, L, unknown, edits, writtenH, labels, counts }`.

- `strokes`: point lists (the raw ink). Stroke order and timing are not used.
- Without `scene`: a new structure; coordinates are scaled so that a bond is 1.5 units. `nominal` (the bond length
  of rendered structures) is used only when the drawing has no stroke long enough to be a bond.
- With `scene`: the strokes are merged into it (L = 1.5): a line from an atom adds a bond and an atom, a line between
  two atoms adds a bond, a line along a bond raises its order, a letter written on an atom changes its element or
  charge. Atom and bond ids of the scene are kept; `edits` lists the changes.
- `labels`: atoms and charges entered without handwriting, `[{ el | null, q, x, y }]` (`el` null: a charge alone,
  given to the nearest atom). They need no reading and are never in `unknown`. On the page they come from the row of
  atoms (click an element, click the place) or, with a mouse, from pointing at a place and typing the letters (B then
  r for Br, C then l for Cl, S then i for Si; + and − for charges; Backspace removes), or from a right click, which
  opens a text box for the symbol (Br, N+, O-, or a charge alone; Enter places it). The place snaps to an atom, to
  the end or a corner of a stroke, or stays where it is. When two or more bond ends lie around the place (bonds
  drawn first, with room left for the atom), the atom goes to the middle of these ends (page 0.6.0).
- `unknown`: atoms whose label was not read with confidence; the page circles them.
- Hydrogens are not atoms of the result: they follow from the usual valence, the charge and the bonds
  (`implicitH`). An H written with an atom (OH, NH2) is recognized and left out of the letter (step 5); from 0.8.0
  each label gives `h` (H characters written with it) and `hCount` (counts after an H; the digit is not read), and
  `writtenH` lists the atoms with written hydrogens, `[{ atom, written, allowed }]` (written: `h` plus one per count;
  allowed: the hydrogens the valence leaves with the bonds and charge read). An atom with more written than allowed
  (C=O with "OH", C–O–C with "OH") keeps the hydrogens of the valence and is put in `unknown` (step 7).

## Steps

1. Bond length L: the long straight pieces of the strokes; a straight stroke that points at a letter is counted up to
   that letter; lines of two or three times the usual length are left out, and so is a line with no other line at
   least 0.45 of its length (0.4.2: Ph–C–C≡N drawn as one straight line through a carbon with four bonds made L about one
   and a half bond lengths, and the lines of the triple bond were then too short to count). After a first reading, if the atoms found
   are farther apart than L, the drawing is read again with the larger value. On a shown structure the drawing has
   its own scale: L is estimated from the strokes when the estimate is between 0.5 and 1.4 times the bond length of
   the structure, else that bond length is used.
2. Straight strokes: end-to-end distance above 0.88 of the path, and no turning of 40° or more between the fifth of
   the stroke before and the fifth after any point. A bowed or wobbly line is straight; a zigzag is not.
3. Bond ink or label ink.
   - Curved strokes: label below 0.7 L; never a label from 1.3 L. In between, a label when the stroke is compact
     (path at least 1.6 times the diagonal of its box) or turns back sharply (125° or more, as in N); a closed stroke
     is a ring when it has three sides of at least 0.6 L and two corners, else a letter (O). Letters written by hand
     are often two thirds of a bond high, so size alone does not decide.
   - Straight strokes: bond from 0.55 L. Shorter ones (from 0.25 L) are bonds when both ends point at something (a
     letter, the end of a bond, an atom of the scene, a typed atom), when one end does and the stroke is at least
     0.4 L (a bond with a free end drawn short), or when they run along a bond. Two short lines side by side
     (0.5.0; within 20° of each other, 0.08 to 0.35 L apart, overlapping over 0.6 of the shorter): both are bonds
     when one end of the pair points at the end of a bond, or when one of them is already a bond of at most 1 L; a
     line of the pair may have a hook (a flat stroke), and a letter stroke between the two (the bar of H, the
     diagonal of N) excludes the pair. People draw the lines of C=O short and with a hook; the pair was read as
     F, S, I or B. Straight strokes with a small curved
     stroke running along them (B, P) or a short bar ending on their inside (H, F) are letter parts.
4. Bonds: corners of each stroke from the turning of its direction (between the 0.2 L before and the 0.2 L after each
   point, local maxima of at least 25°, at least 0.35 L apart). A bowed line turns a little everywhere and is one
   bond; two bonds at an angle turn at one place. A shorter parallel line within 0.3 L raises the order of the longer
   one; a long line is cut where such a piece starts or ends (C–C≡N, C=C=O). A parallel line counts for every
   piece it covers by half; one that covers no piece by half (a short second line next to a long ring bond) counts
   for the piece it overlaps most when it runs at least 0.25 L along it (0.5.0; before, such a line was lost).
   From 0.6.0 (decision 78, limits of the reviewers' drawing check): such a line counts only when it also covers
   0.46 of that piece (`secondLine`, the reviewers' 50 % point), or 0.25 on the inner side of a cis bond or a ring
   (`secondLineInner`: people's inner lines read right start at 0.28 of the bond, and 0.3 loses a drawing of
   2026-11-20); and a parallel line whose smallest gap to its bond is below 0.045 L (`minLineGap`, ends of the
   line, 15 % each, left out; the ink of a bond is the part of its stroke nearest to it) is the same bond drawn
   again, not a second line. The ring rule below uses the same two limits. 0.7.0 (decision 87, user): the gap limit is
   the reviewer's 50 % point over drawing checks 2 to 4, 0.059 L. 0.9.0 (decision 90, user): a second line of a C=C
   outside rings is in group A, B or C by the ends of its bond with another bond leaving to its side (2, 1, 0); A
   takes 0.25 (`secondLineInner`), C 0.46 (`secondLine`), B (one substituent beside the line: either side of a trans
   C=C, a 1,1-disubstituted C=C, a terminal C=C on its substituent side, a trisubstituted C=C on its pair side)
   0.34 (`secondLineBeside`), between the two as the user set it: the reviewer's 50 % point of group B over checks
   2 to 4 (0.338; group A 0.342; no drawing of the checks had its line on an open side). A bond with an end at a
   letter (handwritten, or typed other than C: C=O, C=N) or in a ring (another path of at most 7 bonds between its
   ends) keeps the limits of 0.6.0.
   The second line of a double bond
   drawn inside a ring (0.4.0): a shorter line along a bond, within its span, up to 0.5 L away when both its ends
   are free, up to 0.8 L when the bonds next to that bond turn to the side of the line (a ring); it may then start
   close to a ring corner, and it may have hooks at its ends (a flat stroke: within 0.2 of its length from the
   line between its ends). It goes to the nearest such bond, which becomes double over its whole length. Lines of
   a double or triple bond that spread out from a letter (C≡N): a bond from the letter to a free end within 0.6 L
   of another neighbour of the letter and within 32° of that bond is a further line of it. A line is cut where another bond ends
   on its inside, and into two or three bonds when it is two or three bond lengths long. A short straight stroke
   whose wobble gives a corner, when every piece would be shorter than 0.25 L, is kept as one line (0.4.1: the short
   second line of a C=N next to a typed N+ vanished).
5. Labels: strokes closer than 0.2 L form one label. A letter left without a bond is joined to the nearest free
   end of a bond that points at it within 0.9 L (0.5.0: bonds drawn short of their letter gave a separate
   fragment); the free end becomes the letter. Removed in this order: + and − (small, raised, at the right), H
   written with the atom (0.4.0: in two strokes, an upright then the bar and the second upright, or in three; a
   smaller stroke set lower right after it is its count), H
   (two uprights joined by a bar), the tail of a two-letter symbol (l, r, i; an r may be one stroke or an upright with
   a hook). The capital: one stroke with two sharp reversals and no loop is N; otherwise it is matched against the
   templates (C, N, O, S, F, P, B, H, I) by point-cloud distance ($P). The H characters removed and the counts are
   given with the label (`h`, `hCount`, 0.8.0).
6. Atoms: ends of segments closer than 0.38 L are one atom; an end ends on a label when the nearest point of the
   label's box is within 0.45 L, ahead of the end and within 0.2 L of the line of the bond, except when another segment
   goes on forward from that end (0.4.1: C–C≡N drawn as one straight line and cut where the triple-bond lines start;
   the cut point was given to the N, which made one long bond and a second reading with a doubled bond length). A
   lone + or − is given to the nearest atom within 0.9 L.
7. Stray ink (0.4.0). An upright line as long as a bond, with both ends free, right of a letter, is the l of Cl.
   A label without a bond that reads H, or a smaller one set lower, right next to another label, is that atom's
   hydrogen or its count and is left out. A single straight stroke left as a label and joined to nothing is left
   out. A letter read as H that has two or more bonds is read as N and marked to check.
8. Written hydrogens (0.8.0, request R7, decision 88). Hydrogens: from the valence, charge and bonds. An atom with
   more hydrogens written with its letter than that leaves is marked to check (`P.writtenH` 'mark'); its hydrogens
   stay those of the valence. The two other settings were measured: 'drop' (up to 0.7.0: no mark) and 'keep' (the
   written hydrogens on the atom, so the structure is not valid). On the three fixtures of people (203 drawings) no
   drawing read exactly has such an atom: exact 4/14, 84/168, 5/21 with all three settings. 6 drawings have one; in
   all 6 the letter is misread (5 times H read for the N or O written before an H, "NH" read as "HH"; once O read for
   N); 'mark' adds a mark to 4 of them (the other 2 were already marked), which lets the person correct the letter. On the agent
   copies of the review page (987 copies, runs of 2026-11-15 to 2026-11-30), 40 copies made with ink 0.8.0 to
   0.11.0 have such an atom (none before ink 0.8.0): mostly "OH" written for the O of a C=O or C–O–C, from letter
   samples before 0.4.0 (decision 86); 18 of them are read as the structure asked with 'drop' and 'mark', none with
   'keep'.

## Benchmark (synthetic ink; figures of versions 0.7.0 to 0.9.0, 2026-11-30)

`data/structures.json`: 390 structures of the published problems of both sites (no metals); 376 are used (the others
have radicals or are not read back by RDKit). Each is redrawn by `src/ink.js` and must be read as exactly the same
structure.

| Noise level of the synthetic ink | Exact structures |
|---|---|
| 0 (exact lines and letters) | 83.8 % |
| 1 (neat) | 82.4 % |
| 2 (ordinary) | 51.6 % |
| 3 (careless) | 16.5 % |

Version 0.4.0: 83.5, 80.6, 60.9 and 20.3 %; version 0.4.1: 83.5, 81.8, 64.1 and 23.5 %; version 0.4.2: 83.8,
82.4, 65.0 and 24.1 %; version 0.5.0: 83.8, 82.6, 67.2 and 27.0 %; version 0.6.0: 83.8, 82.6, 56.5 and 18.0 %. The loss of 0.6.0 at levels 2 and 3 comes from
the smallest-gap rule: the two lines of a double bond in `src/ink.js` bow independently and come closer than
people's (second lines with a smallest gap below 0.045 L: level 2 4.8 %, level 3 16 %, people 1.1 %). The limit
was not changed for the benchmark (rule of `CLAUDE.md`); the floor of level 2 (55 %) still holds. Version 0.7.0 (gap
limit 0.059) lowers level 2 to 51.6 %; its floor was set to 50 % (decision 87), for the same reason. Version 0.8.0:
the same figures (it adds marks only); version 0.9.0: level 3 125 of 752 (16.6 %), the others the same; version
0.10.0 (pen run-back): level 1 620 of 752 (82.4 %), the others the same.

The letters of the synthetic ink are the recognizer's own templates with distortion: these figures say that the
method is consistent, not how it performs on real handwriting. That is measured in the test run.

## Real drawings (first file, 2026-11-13)

One tester, mouse, 14 drawings recorded with version 0.1.1 (letters written by hand). Their stroke points are in
`test/fixtures/drawings_2026-11-13.json` (no timing, pressure or tester label; committed with the tester's
agreement), with the structure asked and what the current version reads; `test/test_recognize.js` fails when a
reading changes or fewer than 5 are exact. Read as exactly the structure asked:

| Version | Exact | Bonds right, a letter wrong |
|---|---|---|
| 0.1.1 (as recorded) | 1 of 14 | 0 |
| 0.3.0 | 5 of 14 | 3 (N read as P once; Br read as B or O) |
| 0.4.0 | 5 of 14 | two readings changed, none of them to or from exact |
| 0.4.1 | 5 of 14 | no reading changed |
| 0.4.2 | 5 of 14 | no reading changed |
| 0.5.0 | 5 of 14 | no reading changed |
| 0.6.0 | 5 of 14 | no reading changed |
| 0.7.0 | 4 of 14 | drawing 14 (a C=O drawn with its two lines 0.05 to 0.055 L apart) read with a single bond; floor of the test 4 |
| 0.8.0 | 4 of 14 | no reading changed; drawing 9 (H read for N, with a written H and a count) marked to check |
| 0.9.0 | 4 of 14 | no reading changed |
| 0.10.0 | 4 of 14 | no reading changed |

Of the other 6: three drawings are incomplete (a letter alone, or a bond that does not reach the letter), one writes
methyl groups as "Me", two write "NH2+" with a subscript. Main causes found in version 0.1.1: letters written as
large as two thirds of a bond were taken for bonds (size rule), slightly bowed bonds were cut in two (corner
tolerance), on a shown structure the drawing was read at the scale of the structure, and bond ends next to a letter
were attached to it. The synthetic figures above went down by 2 to 8 points with these changes: the synthetic ink
has letters of 0.42 bond length, smaller than real ones.

## Drawings of the week files (2026-11-20)

Two testers (pen with some touch: 145 attempts; mouse with typed atoms: 23 attempts), copies of the structures of the
daily sets of 2026-11-13 to 2026-11-19, recorded with version 0.3.0. Stroke points and typed atoms are in
`test/fixtures/drawings_2026-11-20.json` (no timing, pressure, pointer type or tester label; committed with the
agreement of both testers); `test/test_recognize.js` fails when a reading changes or fewer than 80 are exact (32 of
the aromatic ones). Read as exactly the structure asked:

| Version | All (168) | Aromatic targets (69) | Other targets (99) | Pen and touch (145) | Mouse (23) |
|---|---|---|---|---|---|
| 0.3.0 | 45 | 10 | 35 | 33 | 12 |
| 0.4.0 | 65 | 23 | 42 | 52 | 13 |
| 0.4.1 | 65 | 23 | 42 | 52 | 13 |
| 0.4.2 | 65 | 23 | 42 | 52 | 13 |
| 0.5.0 | 84 | 35 | 49 | 71 | 13 |
| 0.6.0 | 84 | 35 | 49 | 71 | 13 |
| 0.7.0 | 84 | 35 | 49 | 71 | 13 |
| 0.8.0 | 84 | 35 | 49 | 71 | 13 |
| 0.9.0 | 84 | 35 | 49 | 71 | 13 |
| 0.10.0 | 85 | – | – | – | – |

Version 0.4.1 changed one reading (drawing 47, wrong before and after); version 0.4.2 changed two (drawings 15 and
166, wrong before and after). Version 0.5.0 (people side, improvement cycle 2) changed 42 readings: 19 became
exact, none was lost. By rule: short second line next to a long ring bond 6; letter with no bond joined to a
free bond end 3; two short lines of a double bond read as a letter 10. The rules were found on these drawings,
so the figure is a regression measure, not an independent one. Version 0.6.0 changed 4 readings, none to or from
exact: drawing 143 loses two double bonds that were not drawn (two lines of one bond less than 0.045 L apart),
drawings 46 and 72 lose double bonds (wrong before and after), drawing 147 gets a reading (none before; the ring is
attached at another place). A limit of 0.4 for inner lines (instead of 0.25) loses drawing 67 and changes 3 more.

Tasks with at least one attempt read exactly: 30 → 35 → 38 of 54 (0.3.0, 0.4.0, 0.5.0); first attempt of a task:
20 → 25 → 29.

Version 0.4.0 was tuned on these drawings (weakness cases 13 and 14): they are no longer an independent measure.
Most are from one tester's hand; the rules are geometric and were kept only when the synthetic benchmark did not go
down, but how they do on other hands is not known. Causes seen in the ink and not corrected in 0.4.0:

- The corner between two ring bonds is rounded, so two sides are read as one bowed bond (a six-membered ring read
  as five-membered).
- The C of Cl closed like an O; N written in two strokes; "HO" with the H at the left when its first upright has a
  tick; letters larger than 1.3 bond lengths taken for bonds.
- A bond drawn to a hydrogen that is not written (O–H as a line) is read as a bond to a carbon, as the conventions
  say; an aldehyde C–H drawn as a line likewise.
- A bond that stops more than 0.45 L short of its letter is not attached to it.
- A small drawing in which every stroke is shorter than a bond of the page is read as letters only.
- Drawings that differ from the structure asked (a substituent on another position) count as not exact here.

## Drawings read with too many or too few carbons (2026-11-29, recognizer 0.6.0)

Of the 203 drawings of people in the three fixtures, 94 are read exactly; 24 others have the heteroatoms asked and a
different number of carbons. Each was looked at with its reading drawn over the strokes (agent side, decision 80):

| Cause | Drawings | Kind |
|---|---|---|
| Bond near a letter not joined to it: free end 0.58 to 0.71 L from the centre of a handwritten N (4 drawings), 0.17 L from a typed N (1) | 2026-11-20 #76, #126, #130, #132, #133 | letter attachment |
| Short strokes beside a letter (methyls on Si and N) not read as bonds | 2026-11-20 #35, #42; 2026-11-25 #19, #20 | letter attachment |
| A bond stroke next to a letter read as part of the letter | 2026-11-20 #75 | letter |
| Handwritten H read as bonds | 2026-11-20 #25, #105 | letter |
| Hydrogen drawn as a bare line (O–H, H of an aldehyde), read as a methyl as the convention says | 2026-11-20 #140, #156, #158 | drawing convention |
| Second line inside a ring read as a bond (joined to a ring bond or corner, or alone) | 2026-11-20 #70, #79, #80, #149 | bond geometry |
| Lines of a double bond ending apart at a typed atom: one end becomes a carbon | 2026-11-20 #19 | bond geometry |
| Bowed bond cut in two (false corner) | 2026-11-20 #143 | bond geometry |
| Rounded ring corner not found (ring opened); a methyl next to N read as part of the letter | 2026-11-20 #152 | bond geometry, letter |
| Drawing not finished | 2026-11-13 #5, #6 | – |

Bond geometry: 7 drawings (inner ring lines 4); letters and the bonds at them: 12; convention: 3; unfinished: 2. With
the 67 drawings where a heteroatom differs, letters remain the main cause of wrong readings of people; the letter
plan (`docs/PLAN_LETTERS.md`) covers the 12 here as "letter gap" and "bond aim".

## Known limits

- Not read: wedge and hash bonds, aromatic circles, abbreviations (Me, Ph, OMe); written hydrogen counts are left
  out only when they follow an H that was recognized (a label such as NH2 with a large 2 can still be misread), radicals, elements other than C, N, O, S, F, P, B, H, I, Cl, Br, Si.
- A drawing whose bonds all run between two labels (Br–Br, H–O–O–H) or that has one bond only (CH3–I) is read
  unreliably: the bond length cannot be found.
- Letters that touch a bond or each other, and bonds shorter than half the usual length, are often misread.
- Two bonds drawn in one stroke at an angle wider than about 155° are read as one line; it is cut in two only when
  it is about two bond lengths long.
- Handwritten two-letter symbols (Br) and small letters are read unreliably with a mouse; atoms can be entered
  without handwriting (`labels`).
- Failures at noise level 0 are mostly crowded layouts (cages, bridged rings) where atoms or bonds nearly overlap.

## Shared measure (`node tools/measure.js`)

One table after each change of the recognizer (decision 61). Tuning set: the fixtures of 2026-11-13 and 2026-11-20
(the rules were found on them: regression only). Held-out (second fixture below): `test/fixtures/drawings_2026-11-25.json`, 21 copies of
one tester (pen) made after the week files; no version up to 0.5.0 was tuned on them. Judged agent copies: copies
that at least one reviewer judged "should be read" (`--runs`, `--answers`).

Second held-out fixture (2026-11-30, decision 91): `test/fixtures/drawings_2026-11-27.json`, 35 copies of two
testers (pen 28, mouse 7) sent to the Worker on 2026-11-26 and 2026-11-27, 10 structures of the daily sets of
2026-11-25 and 2026-11-26, none in an older fixture. Recognizer 0.9.0: 18/35 (pen 14/28, mouse 4/7; with handwritten
letters 13/29); on the export before rounding 19/35, the same with recognizer 0.5.0, so versions 0.6.0 to 0.9.0
changed no count on it. What the testers did after the 16 failures (`tools/failures.js`): flagged and drew again 8,
flagged and left the task 4, corrected by tapping 2 (1 then right), confirmed as read 1, drew again 1. The table
has one row per held-out fixture. A recognizer change is accepted when it loses no drawing of the tuning set and
gains on a held-out fixture (decision 92); pen drawings come first: a change that gains touch or mouse drawings is not
accepted if it loses pen drawings (decision 100).

Recognizer 0.10.0, 2026-12-03 (decision 105, pen run-back, weakness case 23). A pen often lands with a short run
against the direction of the line; the path is then longer than the line and a bond was not straight any more.
Rule: the bond length is estimated on the strokes as drawn; then, for a stroke that is not straight, the points before
the one farthest from the end (among the first 40 %) and after the one farthest from the start (among the last 40 %)
are removed when each removed run is at most 0.4 of the line kept and that line is straight; not when another stroke
with a corner starts or ends on the inside of the line (the upright of an H written in two strokes). New fixture
`drawings_2026-12-02.json` (56 copies of one tester with a pen on a tablet; the rule was found on its first 26).

| Set | 0.9.0 | 0.10.0 |
|---|---|---|
| Fixture 2026-11-13 (14) | 4 | 4 |
| Fixture 2026-11-20 (168, tuning) | 84 | 85 |
| Fixture 2026-11-25 (21, held-out) | 5 | 6 |
| Fixture 2026-11-27 (35, held-out) | 18 | 21 |
| Tablet, daily copies (46; 26 of them tuning) | 8 | 13 |
| Tablet, one-off set pen-check (10) | 10 | 10 |

No drawing of people is lost. `node tools/measure.js`: tuning set 112/238 (47 %; with handwritten letters 84/200),
held-out 2026-11-25 6/21, held-out 2026-11-27 21/35. The tablet copies still not read all involve handwritten
letters; the pen-check set (no letter, or atoms from the buttons) is read 10 of 10.

Recognizer 0.9.0, 2026-11-30: no reading of people changed (tuning set 88/182, held-out 5/21): people's C=C lines
outside rings are 0.71 of their bond or longer (13 read exactly: A 2, B 10, C 1).

Recognizer 0.8.0, 2026-11-30: tuning set 88/182, held-out 5/21; no reading changed (marks only, step 8). Judged
agent copies with written hydrogens that their atom cannot hold, in runs up to 2026-11-30 (letter samples before
0.4.0; decision 89), are set apart (not counted in their row; printed count, `--list` names them): with the runs of 2026-11-27 to 2026-11-30 and the answers given on them, 1 copy judged
"should be read" is set apart (2026-11-29_john0008, d20261128-c1: "OH" written on the O of an OMe).

Recognizer 0.7.0, 2026-11-30: tuning set 88/182 (drawing 14 of 2026-11-13 lost), held-out 5/21; two readings of
2026-11-20 changed (148, 158, wrong before and after).

Recognizer 0.6.0, 2026-11-29: the same figures as 0.5.0 on both rows of people (the limits come from the
reviewers; no variant tried changed a reading of the held-out file, so it was not used to choose them).

Recognizer 0.5.0, 2026-11-26 (0.4.2 on the held-out row: 5/21):

| Row | Exact | Aromatic | With handwritten letters | By pointer or ink |
|---|---|---|---|---|
| People, tuning set | 89/182 (49 %) | 35/69 (51 %) | 71/154 (46 %) | mouse 13/23, pen 65/129, touch 6/16 |
| People, held-out | 5/21 (24 %) | – | 5/21 (24 %) | pen 5/21 |
| Judged agent copies | 12/20 (60 %) | 0/1 | 0/3 | ink 0.2.0 3/7, ink 0.3.0 9/13 |

The agent row uses only the 5 run records saved on the people side on 2026-11-26, not all judged copies (request
R4, point 4). "With handwritten letters": drawings where the recognizer takes some strokes for letters or signs.
The held-out drawings have no aromatic ring. The rules of 0.5.0 gained 19 drawings on the tuning set and none on
the held-out set.

Output of the recognizer (no rule change): each label carries `typed` and `ink`, the indices of its strokes;
`tools/ink_stats.js` uses them for `data/ink_profile.json` and `data/letter_samples.json`.

## Judged agent copies (synthetic, 2026-11-21)

Version 0.4.1 comes from the copies of the agent testers judged in the review page (ink 0.2.0, runs of 2026-11-16 to
2026-11-20; 205 distinct copies judged, `docs/AGENT_TESTER.md`). These drawings are synthetic: they find faults, they
are not a measure of the recognizer and they are not in the repository. Copies judged readable by every reviewer who
answered: 90; read as the structure to copy with 0.4.0: 75, with 0.4.1: 80 (the 74 read before are still read). The 10
left are messy or crowded drawings (a ring read with an I, chains cut short, a bromonium ring with Si and a boronate).
Copies judged not readable that are read as the structure to copy: 20 with 0.4.0, 28 with 0.4.1 (short second lines
kept are read as double bonds).

Version 0.4.2 (2026-11-22) comes from one copy of the reruns with ink 0.3.0 (2026-11-21, john0002, both attempts of
the nitrile with a carbon of four bonds): both now read exactly; the other 50 copies of those reruns read as before.
Judged copies (above): readable 80 of 90 read exactly, as with 0.4.1; judged not readable but read as the structure:
29 (28 with 0.4.1).
