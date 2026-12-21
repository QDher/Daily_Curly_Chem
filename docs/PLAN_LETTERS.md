# Plan: letters (atom symbols) by the procedure of the drawing check

Recorded 2026-11-29 at the user's request (decision 79). Status: **planned, not started**. Agent side for steps a to c
and for the agent ink in step d; people side for the recognizer in step d and for the letter samples of people.

Note of 2026-12-06 (decision 121): the letters of people are now collected by the letter tasks of the daily set (one
element other than carbon per structure, written by hand, recorded without a reading shown; `LETTERS` of
`tools/make_daily.js`; the label of a letter is the element of its task). This is point 1 of request R7 for O, N, S, P,
Si, F, Cl, Br, I and the charges written with them; written C and H alone are not asked. Steps a to c below (panels
judged by reviewers) are not started; the review of 2026-12-05 proposes to keep thresholds for where a letter is
attached and to let a reader trained on these letters name the symbol (proposal 6 B, not decided; board B38).

## Procedure (the one used for bonds, decisions 71 to 78)

| Step | What | Done for bonds by | For letters |
|---|---|---|---|
| a | Agent ink draws structures, one measure varied at a time, everything else at people's median | `tools/agent_ink.js` `panelCopy`, `tools/agent_panel.js` | panel drawings of letters (below), same tool, new measures |
| b | Reviewers judge the drawings (phase 1 coarse, phase 2 precise) | review page, panel section; `tools/agent_boundaries.js --panel` | the same page and rule; question "which symbol is written at the marked atom?" |
| c | Refinement: finer values where answers are split; proposed reading rules shown on new structures with their reading, agreement with the reviewer | drawing check page (decision 76), `tools/agent_panel.js --check` | the same page, letter groups and confusion pairs |
| d | Implementation: recognizer rules measured on people's drawings first; agent ink inside people's range, boundary attempts in the uncertain zones | recognizer 0.6.0, ink 0.9.0 and 0.10.0, `tools/review_thresholds.json` | `src/glyphs.js`, `src/recognize.js` (people side); letter samples and zones in the agent ink |

Rules kept from the bond panels: one measure per drawing; one drawing per structure, layout and value; answers kept
per reviewer; a value is judged by the share of "read as intended"; phase 1 5 values × 3 drawings, threshold between
the last value with at least half and the next; phase 2 80 % / 20 % with at least 10 judgements per value, at most
3 rounds, "reviewers disagree" when their 50 % points are more than a band apart.

## Elements and states

Eleven elements: H, C, O, N, P, S, Si, F, Cl, Br, I. The letter does not show the hybridization; the state sets what
is drawn around it (number, order and directions of the bonds, hydrogens and charge written with it), which changes
how the letter is written and read. Each element is drawn in its common states:

| Element | States | Around the letter | Example structures (SMILES) |
|---|---|---|---|
| C (written) | sp3 | four single bonds or written H (CH3, CH2, CH) | `CO` written H3C–OH, `ClC(Cl)(Cl)Cl`, `CI` |
| | sp2 | one double, two single (H2C=, C=O written) | `C=O` written H2C=O, `C=C` written H2C=CH2 |
| | sp | one triple and one single, or two double | `C#N` written H–C≡N, `O=C=O` |
| | charged | carbocation, carbanion written with their sign | `C[C+](C)C`, `[CH2-]C#N` |
| H | s | one single bond; or written next to its atom (OH, NH2, CH3) | `O`, `N`, `CO`, `CN` |
| O | sp3 | two single (alcohol, ether, water); one single and − ; three single and + | `CCO`, `COC`, `C[O-]`, `C[OH+]C` |
| | sp2 | one double; one double and one single with + | `CC(C)=O`, `CC(=O)O`, `C=[OH+]` |
| N | sp3 | three single; four single and + ; two single and − | `CN(C)C`, `C[NH3+]`, `C[NH-]` |
| | sp2 | one double and one single; one double and two single with + ; aromatic; nitro | `CC=NC`, `C=[N+](C)C`, `c1ccncc1`, `C[N+](=O)[O-]` |
| | sp | one triple; two double (azide, diazo) | `CC#N`, `C=[N+]=[N-]` |
| P | sp3 | three single; four single and + ; P=O with three single | `CP(C)C`, `C[P+](C)(C)C`, `CP(C)(C)=O` |
| | ylide | P=C, or P+–C− | `CP(C)(C)=C` |
| S | sp3 | two single; three single and + ; one single and − | `CSC`, `C[S+](C)C`, `C[S-]` |
| | S=O, S=C | sulfoxide, sulfone, sulfonate, thione | `CS(C)=O`, `CS(C)(=O)=O`, `CS(=O)(=O)[O-]`, `CC(C)=S` |
| Si | sp3 | four single | `C[Si](C)(C)C`, `CO[Si](C)(C)C`, `C[Si](C)(C)Cl` |
| F, Cl, Br, I | sp3 | one single bond; anion without bond | `CF`, `CCl`, `CBr`, `CI`, `[Cl-]`, `[Br-]`, `[I-]` |
| Br, I | ring cation | two single bonds in a three-membered ring with + | `C1C[Br+]1`, `C1C[I+]1` |

Hypervalent iodine (I(III)) and other rare states are left out of the first round. Every example is checked with
RDKit and with the recognizer's element list (`ROW` of `tools/agent_ink.js`) before it is used.

## Measures (step a)

One measure varied per drawing; the values are fractions of the bond length L or of the letter height h:

| Measure | Elements | Question it answers |
|---|---|---|
| letter height (L) | all | from which size a letter is taken for bonds, or a bond for a letter |
| letter gap (L) | all, by number of bonds | done for O on copies (0.26 L); repeated per element and state |
| aim of the bond (offset of the bond line from the letter centre, h) | all | from which offset the bond is no longer attached to the letter |
| gap inside a two-letter symbol (h) | Cl, Br, Si | from which gap "Cl" is read as C and a bond or l, "Si" as S and i |
| shape, per letter | O and C (opening of the ring), N and H (slant, crossbar), S and 5, I and l (bars; a bare line next to a bond), P, F and E (bowl, bars), r of Br, dot of i | which drawn shape is read as which symbol (confusion pairs) |
| hydrogens and charge written with the letter (h) | O, N, S, P, C | size and place of H, subscript and sign before they are read as separate atoms |

The ranges are set from the letter measures of people (`tools/ink_stats.js`, per element when samples exist) widened
to both sides, as for the bond panels.

## Double bonds to a letter (note of the user, 2026-11-29)

People draw the two lines of a double bond to a letter (C=O, C=N, S=O) on either side of the axis from the carbon to
the centre of the letter. The agent ink draws the bond itself on that axis (from the carbon to the letter, as a
single bond) and adds the second line beside it, at the spacing, on one side (`structureProfile` and `panelCopy` of
`tools/agent_ink.js`, ink 0.10).

Measure (session of 2026-11-29): for each double bond from a carbon to a letter in a drawing read exactly, the bond
strokes between 20 % and 80 % of the bond give the offsets d1 and d2 of the two lines from the axis (in L); centring
c = |d1 + d2| / (2 |d1 − d2|), 0 for two lines on either side of the axis, 0.5 for one line on the axis.

| Ink | Bonds | Median c | c below 0.2 | c above 0.35 |
|---|---|---|---|---|
| People (fixtures of 2026-11-20 and 2026-11-25) | 78 | 0.17 | 60 % | 14 % |
| john0006 (pen, precise) | 50 | 0.54 | 8 % | 88 % |
| john0007 (pen, imprecise) | 33 | 0.50 | 6 % | 79 % |
| john0008 (touch, precise) | 44 | 0.39 | 7 % | 68 % |
| john0009 (mouse, imprecise) | 33 | 0.49 | 18 % | 70 % |

Agent copies of the structures people copied, 2 seeds per structure, boundary attempts left out. Example drawings
(benzaldehyde, phenylacetic acid; person and john0006) were shown to the user.

Improvement, in the steps of the procedure:
- a. Agent ink: a double bond to a letter is drawn as two lines placed around the axis, with the centring drawn from
  people's distribution (most pairs split around the axis, a share with one line on it); the same check for triple
  bonds to a letter (C≡N: the middle line on the axis or not). The centring is added to `tools/compare_ink.js` (column)
  and to the letter measures of `data/ink_profile.json` (people side, R7), so that each ink version is checked
  against people.
- b, c. Panel drawings of C=O, C=N and S=O with the centring varied from 0 to 0.5 (other measures at people's
  median), question "Is the marked bond a double bond to the letter?": whether reviewers accept both forms, and from
  which offset a line beside the letter is no longer counted.
- d. Recognizer (people side): check on people's drawings that both forms attach to the letter, the letter gap being
  measured from the end of either line; drawing 2026-11-20 #19 (lines of a double bond ending apart at a typed atom,
  `docs/RECOGNITION.md`) is a case of this form.

Status (2026-11-29, decision 81): step a done for double bonds in agent ink 0.11.0, with the second lines of rings
drawn inside the ring (note of the reviewer: in rings, above all conjugated ones, people put every second line
inside). The measure is `tools/double_bonds.js`; `tools/compare_ink.js` shows it per writer and `tools/ink_stats.js`
0.2.0 writes `doubleCentring` and `ringInside` to `data/ink_profile.json`. Centring measured (median): people pen 0.13,
mouse 0.34; agents 0.11 to 0.26 (ink 0.10: 0.39 to 0.52). Triple bonds to a letter and steps b to d are open.

## Data needed from the people side

- Letter samples of people for every element (now in `data/letter_samples.json`: O 134, N 35, H 5, Si 2 and "−";
  none of C, P, S, F, Cl, Br, I) and for "+" and charges written beside a letter (asked in R5). Stroke points only,
  with the agreement of the person who drew them, as for the fixtures.
- Letter measures per element and pointer type in `data/ink_profile.json` (height, gap, aim).

Until samples exist, letters of the missing elements are drawn from the templates of `src/glyphs.js` with
distortion and are marked `source: "template"` in the run records. Reviewers' answers on them count for the
thresholds of legibility; the recognizer's readings of them are not a measure (the templates are its own, as for the
synthetic benchmark) and are not used to tune it.

## Letters of people first (user, 2026-12-06, decision 131)

The daily set holds letter tasks only, 10 a day, one per element of the page's buttons other than carbon (O, N, S, P,
F, Cl, Br, I, B, Si; `LETTERS` of `tools/make_daily.js`, 112 structures from 2026-12-07, with Si first as SiH3
(decision 137); hydrogens and charges come with the letters
that carry them). A task can be drawn again; a drawing that went wrong is ticked "should not be recognized" and is
then not a sample.

Target: 40 letters per symbol and tester, 20 to fit and 20 held out: 400 letters per tester. Basis (session of
2026-12-06, on the letters of people in `data/letter_samples.json` 0.6.0: O 190, N 30): a reader that matches a
letter with templates, tried on held-out letters with the built-in templates of the other letters as competitors:

| Letters of people used as templates, per symbol | 0 | 1 | 2 | 4 | 8 | 12 | 18 |
|---|---|---|---|---|---|---|---|
| Held-out N read as N | 70 % | 83 % | 88 % | 90 % | 93 % | 96 % | 99 % |
| Held-out O read as O | 95 % | 95 % | 96 % | 97 % | 97 % | 97 % | 97 % |

Limits of this figure: two symbols, two hands, the same people in the templates and in the test; two-letter symbols
(Cl, Br, Si) and the symbols that look like a line or like each other (I, P and F, S) may need more. Time: 14 days at
10 structures a day when each is drawn 3 times, 40 days when each is drawn once. The count per symbol and tester is
read from the entries (`collected: true`, `element`, `shouldRead`); the fixture and the measure are item B38.

## What fails in a letter drawing: bonds, letter or joining (decision 134)

`tools/letter_split.js` finds the strokes of the letter by search (the run of consecutive strokes whose removal leaves
the carbon skeleton of the structure asked) and judges the two parts apart. A drawing without a split is not used.
First set (`letters-1`, 67 drawings of one tester with a pen, recognizer 0.10.0):

| Symbol | Drawings | Not used (no cause found) | Used | Read as asked | Letter error | Joining error | Letter read alone as |
|---|---|---|---|---|---|---|---|
| B | 7 | 3 | 4 | 0 | 4 | 0 | N 2, H 1, O 1 |
| Br | 7 | 1 | 6 | 4 | 1 | 1 | Br 5, P 1 |
| Cl | 8 | 1 | 7 | 0 | 7 | 0 | O 5, H 1, F 1 |
| F | 6 | 0 | 6 | 2 | 3 | 1 | F 3, P 3 |
| I | 8 | 1 | 7 | 1 | 1 | 5 | I 6, S 1 |
| N | 6 | 1 | 5 | 1 | 4 | 0 | H 3, P 2 |
| O | 5 | 2 | 3 | 1 | 2 | 0 | O 1, P 1, H 1 |
| P | 5 | 0 | 5 | 5 | 0 | 0 | P 5 |
| S | 8 | 5 | 3 | 0 | 3 | 0 | I 2, F 1 |
| Si | 7 | 4 | 3 | 1 | 1 | 1 | Si 2, F 1 |
| All | 67 | 18 | 49 | 15 | 26 | 8 | |

Read from it: the bonds are rarely the cause (49 of 67 have right bonds once the letter is set aside, and the 18 others
are undetermined, mostly S, Si and B, whose atom has two or more bonds or a charge). The letter is the cause in 26
of the 49: Cl written in one stroke is read as O, N as H or P, B as N. The joining is the cause in 8, of which 5 are
I: the letter is read as I alone and is not attached to its bond in the whole drawing. P is read in 5 of 5.
The letter reader has these 49 runs of strokes as its first samples of people for the 10 symbols.

### Second set (`letters-2`, 90 drawings of the same tester, 2026-12-06 to 2026-12-07 UTC, recognizer 0.10.0)

One drawing was ticked "should not be recognized" and is left out; 89 judged, 75 used
(`test/fixtures/letters_2026-12-07.json`).

| Symbol | Drawings | Not used (no cause found) | Used | Read as asked | Letter error | Joining error | Letter read alone as | Strokes of the letter (drawings) |
|---|---|---|---|---|---|---|---|---|
| B | 8 | 1 | 7 | 5 | 1 | 1 | B 6, F 1 | 2 (7) |
| Br | 8 | 0 | 8 | 6 | 2 | 0 | Br 6, H 1, B 1 | 3 (8) |
| Cl | 15 | 1 | 14 | 6 | 7 | 1 | Cl 6, O 5, H 1, F 1, P 1 | 1 (6), 2 (8) |
| F | 8 | 0 | 8 | 3 | 3 | 2 | F 5, P 3 | 3 (8) |
| I | 12 | 1 | 11 | 8 | 2 | 1 | I 8, S 2, C 1 | 1 (5), 3 (6) |
| N | 8 | 2 | 6 | 4 | 2 | 0 | N 3, H 1, P 1, I 1 | 1 (2), 2 (1), 3 (1), 5 (1), 6 (1) |
| O | 8 | 0 | 8 | 7 | 1 | 0 | O 7, H 1 | 1 (5), 4 (3) |
| P | 8 | 2 | 6 | 4 | 2 | 0 | P 4, F 1, H 1 | 2 (2), 6 (4) |
| S | 7 | 1 | 6 | 1 | 5 | 0 | I 5, S 1 | 1 (3), 4 (3) |
| Si | 7 | 6 | 1 | 1 | 0 | 0 | Si 1 | 3 (1) |
| All | 89 | 14 | 75 | 45 | 25 | 5 | | |

By way of writing: Cl in one stroke is never read as Cl (6 of 6: O 4, F 1, P 1), Cl in two strokes is read in 6 of 8;
I in one stroke is read in 4 of 5, I with serifs in 4 of 6 (twice read as S); S in one stroke is read as I in 3 of 3.
Si has four bonds in every structure of the list and the search finds a split in 1 of 7 (3 of 7 in the first set). From
2026-12-07 the Si line starts with 8 structures where Si has one bond, written SiH3 (decision 137).
Letters used in the two sets together: Cl 21, I 18, Br 14, F 14, B 11, N 11, O 11, P 11, S 9, Si 4 (124), of the 40
per symbol aimed at. The split was looked at by eye on 35 drawings of this set: no wrong split seen among those used.

### Second tester (`3005a301`, sets `letters-1` and `letters-2`, 121 drawings, 2026-12-08 UTC, pen, recognizer 0.10.0)

The 20 tasks of each set were drawn, 3 or 4 times each (60 and 61 drawings); none was ticked "should not be
recognized". 121 judged, 93 used (`test/fixtures/letters_2026-12-08.json`: 47 of `letters-1`, 46 of `letters-2`). The
page read 41 of the 121 as the structure asked when they were drawn.

| Symbol | Drawings | Not used (no cause found) | Used | Read as asked | Letter error | Joining error | Letter read alone as | Strokes of the letter (drawings) |
|---|---|---|---|---|---|---|---|---|
| B | 12 | 9 | 3 | 1 | 0 | 2 | B 3 | 2 (3) |
| Br | 12 | 2 | 10 | 0 | 10 | 0 | P 10 | 3 (10) |
| Cl | 12 | 1 | 11 | 5 | 0 | 6 | Cl 11 | 2 (11) |
| F | 12 | 0 | 12 | 3 | 7 | 2 | P 7, F 5 | 2 (11), 3 (1) |
| I | 12 | 1 | 11 | 2 | 6 | 3 | S 5, I 5, P 1 | 1 (2), 3 (8), 4 (1) |
| N | 13 | 1 | 12 | 8 | 4 | 0 | N 8, P 4 | 1 (7), 3 (3), 4 (2) |
| O | 12 | 2 | 10 | 9 | 1 | 0 | O 9, H 1 | 1 (6), 3 (4) |
| P | 12 | 3 | 9 | 2 | 6 | 1 | F 6, P 3 | 1 (4), 2 (1), 4 (4) |
| S | 12 | 5 | 7 | 5 | 2 | 0 | S 5, C 2 | 1 (6), 3 (1) |
| Si | 12 | 4 | 8 | 0 | 5 | 3 | Si 3, S 2, N 1, O 1, C 1 | 3 (8) |
| All | 121 | 28 | 93 | 35 | 41 | 17 | | |

Read from it, against the first tester: Cl is always written in two strokes and always read alone as Cl (11 of 11);
its 6 failures are in the joining. Br, in three strokes, is read alone as P in 10 of 10 (the first tester's Br is read
as Br in 11 of 14). F in two strokes is read as P in 6 of 11, and P is read as F in 6 of 9. I with serifs is read as S
in 5 of 8. N in one stroke is read as P in 4 of 7; with its hydrogens it is read in 5 of 5. Si is written as an S with
a small i: read alone as Si in 3 of 8. B is not used in 9 of 12 (BH2 on a ring, the borate, B with three bonds). Of
the 28 drawings not used, 5 are read as asked by the page: the search finds no run for them.
The split was looked at by eye on the 93 drawings used: no wrong split seen.

### Daily sets of 2026-12-07 and 2026-12-08 (`4f7c82a3`, 109 drawings, counted from the export; no fixture written)

None ticked; 99 with a split (read 45, letter error 38, joining error 16): B 8, Br 7, Cl 13, F 10, I 18, N 11, O 10,
P 4, S 10, Si 8. P is not used in 6 of 10 (P with three bonds). SiH3 (decision 137): a split in 8 of 8 drawings, looked
at by eye (the run holds Si, H and 3); the label is read alone as H in 7 and N in 1, never as Si.

### Letters used per symbol and tester on 2026-12-08 (target: 40)

| Tester | B | Br | Cl | F | I | N | O | P | S | Si | All |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `4f7c82a3` (two letter sets 124, two daily sets 99) | 19 | 21 | 34 | 24 | 36 | 22 | 21 | 15 | 19 | 12 | 223 |
| `3005a301` (two letter sets) | 3 | 10 | 11 | 12 | 11 | 12 | 10 | 9 | 7 | 8 | 93 |

### Sets to reach the target by 2026-12-11 (decision 139, 2026-12-09)

Letters missing on 2026-12-08: `4f7c82a3` B 21, Br 19, Cl 6, F 16, I 4, N 18, O 19, P 25, S 21, Si 28 (177);
`3005a301` B 37, Br 30, Cl 29, F 28, I 29, N 28, O 30, P 31, S 33, Si 32 (307).

| Set | For | Tasks | Tasks per symbol | Drawings at three per task |
|---|---|---|---|---|
| `letters-3` (`?set=letters-3`) | both testers | 76 | B 9, Br 7, Cl 3, F 6, I 2, N 8, O 8, P 11, S 10, Si 12 | 228 |
| `letters-4` (`?set=letters-4`), adjusted (decision 141) | `3005a301`, after `letters-3` | 50 (first 63) | B 10, Br 4, Cl 9, F 4, I 10, N 7, O 1, P 5 (first B 17, Br 5, Cl 8, F 4, I 9, N 3, O 4, P 3, S 6, Si 4) | 150 |

Tasks of a symbol = letters missing / (3 drawings x share of drawings with a split), rounded up. The share was
measured per kind of structure and tester on the 386 letter drawings judged of 2026-12-06 to 2026-12-08 (drawings
with a split / drawings):

| Kind of structure | `4f7c82a3` | `3005a301` |
|---|---|---|
| F, Cl, Br, I with one bond | 117 / 122 | 44 / 48 |
| N alone (nitrile, imine, amine with three bonds) | 13 / 13 | 7 / 7 |
| N with hydrogens | 9 / 12 | 5 / 6 |
| O alone (carbonyl, ether) | 11 / 13 | 6 / 6 |
| O with its hydrogen | 10 / 10 | 4 / 6 |
| S alone (thioether) | 10 / 16 | 6 / 9 |
| S with its hydrogen | 9 / 9 | 1 / 3 |
| P with three bonds | 9 / 17 | 5 / 6 |
| P with hydrogens | 6 / 6 | 4 / 6 |
| B with three bonds | 15 / 18 | 3 / 6 |
| B with hydrogens | 3 / 3 | 0 / 3 |
| B with four bonds and a charge | 1 / 4 | 0 / 3 |
| Si with four bonds | 4 / 14 | 8 / 12 |
| Si as SiH3 | 8 / 8 | not drawn |

Shares taken for the sizing, per symbol: `4f7c82a3` B 0.8, Br 0.95, Cl 0.95, F 1.0, I 0.95, N 0.9, O 0.9, P 0.8, S 0.75,
Si 0.85; `3005a301` B 0.5, Br 0.83, Cl 0.92, F 1.0, I 0.92, N 0.9, O 0.9, P 0.75, S 0.7, Si 0.67.
Structures: small, no aromatic ring (on a benzene ring the second tester's drawings had a split in 8 of 18), exactly
one atom other than carbon, no charge; per symbol the kinds above in turn (for S also the thiocarbonyl, by analogy
with the carbonyl; for B, P and Si also the atom with one hydrogen or two); none is in both sets or in `letters-1` and
`letters-2`. The tasks of a symbol are spread evenly over a set (never three of one symbol in a row).
Time at the pace of the earlier sets (5 to 15 s per drawing): `letters-3` 20 to 60 min, `letters-4` 12 to 15 min for
the second tester. A set can be left and taken up again in the same browser.
Limits: 3 to 122 drawings per kind and tester behind a share (under 20 for every kind but the halogens); SiH3, BH2 on a chain and the thiocarbonyl were never drawn
by the second tester. The daily sets go on and are not counted. After the sets are drawn: the count per symbol and
tester from the export.

### Count of 2026-12-09 and `letters-4` adjusted (decision 141)

Every letter drawing of people up to 2026-12-09 21:16 UTC, split by `tools/letter_split.js` (letters used = drawings
with a split):

| Tester | Drawings | B | Br | Cl | F | I | N | O | P | S | Si | All |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `4f7c82a3` | 698 | 49 | 57 | 60 | 45 | 47 | 54 | 68 | 57 | 56 | 61 | 554 |
| `3005a301` | 438 | 23 | 33 | 21 | 33 | 19 | 25 | 39 | 30 | 54 | 48 | 325 |
| `3005a301`, missing to 40 | | 17 | 7 | 19 | 7 | 21 | 15 | 1 | 10 | 0 | 0 | 97 |

`3005a301` drew `letters-3` on an iPad; tasks 17 to 25 were drawn 4 to 8 times after reloads (decision 140); these
drawings count. With the 63 tasks first planned, `letters-4` would have given about 5 N and 5 P. Share of this
tester's drawings with a split, per kind of structure: B with three carbons 21 of 30, BH or BH2 2 of 12, borate 0 of
3; N of an imine 8 of 9, in a ring 6 of 6, NH2 or NH on a chain 1 of 15, nitrile on a chain 1 of 6; P on a ring carbon
9 of 9, in a ring 8 of 11, with three carbons on a chain 5 of 6, PH or PH2 on a chain 5 of 18; halogens on a tertiary
carbon 7 of 18. `letters-4` now holds 50
tasks of the kinds with the best share (tasks = missing / (3 x share x 0.8)): B 10, Br 4, Cl 9, F 4, I 10, N 7, O 1,
P 5; expected without the margin: B 23, Br 11, Cl 26, F 11, I 27, N 19, O 3, P 14. `4f7c82a3` has reached the target.

### Count of 2026-12-10 and letter reader 0.1.0 (decision 142)

Every letter drawing of people up to 2026-12-10 18:10 UTC (1,380 drawings, 1 ticked "should not be recognized"),
split by `tools/letter_split.js` 0.2.0 with recognizer 0.10.0: 1,070 letters used, 309 drawings without a split.

| Tester | Drawings | B | Br | Cl | F | I | N | O | P | S | Si | All |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `4f7c82a3` | 786 | 59 | 61 | 72 | 52 | 55 | 61 | 71 | 61 | 60 | 64 | 616 |
| `3005a301` | 594 | 46 | 41 | 48 | 45 | 47 | 45 | 42 | 38 | 54 | 48 | 454 |

The target of 40 letters per symbol and tester is reached except P of `3005a301` (38). Fixtures: the drawings that
were in no fixture are `test/fixtures/letters_2026-12-10.json` (492 drawings of `4f7c82a3`: daily sets of 2026-12-07
to 2026-12-10 and `letters-3`) and `test/fixtures/letters_2026-12-10b.json` (357 drawings of `3005a301`: `letters-3`
and `letters-4`). The five fixtures hold 1,066 letters (616 and 450).

Reader `tools/letter_reader.js` 0.1.0 (not in the page): the run of the letter as 32 points with the direction of
the stroke at each point, centred and scaled by its longer side; distance = mean distance to the nearest point of
the other letter, both ways; the symbol of the nearest template. The number and the order of the strokes do not
count. Per writer and symbol the first 20 letters in the order drawn are the letters to fit (400), the others are
held out (666). The variant was chosen on the letters to fit (leave one out, 48 variants, 371 to 394 of 400).

| Held-out letters | Letters | Templates: the writer's own 20 per symbol | The other writer only | Both | Recognizer 0.10.0 on the letter alone |
|---|---|---|---|---|---|
| `4f7c82a3` | 416 | 382 (92 %) | 331 (80 %) | 391 (94 %) | 224 (54 %) |
| `3005a301` | 250 | 238 (95 %) | 209 (84 %) | 241 (96 %) | 132 (53 %) |
| All | 666 | 620 (93 %) | 540 (81 %) | 632 (95 %) | 356 (53 %) |
| B | 65 | 54 | 59 | 62 | 39 |
| Br | 62 | 61 | 18 | 61 | 27 |
| Cl | 80 | 79 | 60 | 80 | 46 |
| F | 57 | 54 | 46 | 51 | 35 |
| I | 62 | 62 | 59 | 62 | 35 |
| N | 64 | 62 | 59 | 62 | 26 |
| O | 73 | 70 | 69 | 71 | 61 |
| P | 59 | 42 | 44 | 42 | 27 |
| S | 72 | 71 | 63 | 72 | 51 |
| Si | 72 | 65 | 63 | 69 | 9 |

Per way of writing (`node tools/letter_reader.js --ways`): a way that is not among the 20 letters to fit is not
read. P written with two hydrogens in 5 strokes by `4f7c82a3`: 0 of 10 with the writer's own templates (the first 20
P hold none), 4 of 10 with the other writer's; B with its hydrogens in 6 strokes: 0 of 7 with the own templates, 6
of 7 with both. Cl in one stroke of `4f7c82a3`: 27 of 27 with the own templates, 9 of 27 with the other writer's
(who writes Cl in two strokes only). Br: 18 of 62 with the other writer's templates, 61 with the own. Errors left
with both sets: P as N 6, P as F 5, F as P 5, P as B 3.

Limits: two writers; the letters are those the split set aside (the drawings without a split, 22 % of all, are not
measured, and the split uses the recognizer of the page); the letter is read alone, already cut out of its drawing:
finding the letter strokes in a drawing and joining the letter to its bonds are not measured; no answer "not a
letter" is measured; a symbol with its hydrogens is read as one shape. The held-out letters were read twice: once
with a first variant (48 points, weight of the direction 0.5: 606, 531 and 624 of 666) before the variants were
compared on the letters to fit, then with the variant chosen.

Next steps proposed (none decided): (1) templates taken by way of writing instead of the first 20 (each label, such
as P, PH and PH2, and each number of strokes gets its templates); (2) the letter found in the drawing by the reader
instead of by the split (candidate runs of strokes, the reader's distance as the measure, the answer "not a letter");
(3) the reader put in `src/recognize.js` in place of the built-in templates of `src/glyphs.js`, measured by the
acceptance rule of decision 92 on the drawing fixtures; (4) enrolment of a new user (path 5).

### Reader made of people's letters, two writers (trial of 2026-12-08, path 5 of decision 138)

Script of the session, not in the repository. Letters written alone (no hydrogen, no charge in the label) of the
three fixtures: 101 of `4f7c82a3`, 79 of `3005a301`. Nearest-template reader (32 points per letter, compared as point
clouds); only the symbols that have a template are read. "Other set": the templates are the letters of `letters-1`
when those of `letters-2` are read, and the reverse.

| Templates | Letters read | Read as the symbol asked | Recognizer 0.10.0 on the letter alone |
|---|---|---|---|
| the writer's own letters of the other set | 165 | 143 (87 %; 77 of 89 and 66 of 76 per writer) | 90 (55 %) |
| the letters of the other writer only | 180 | 124 (69 %; 57 of 79 and 67 of 101) | 104 (58 %) |
| the letters of the other writer and the writer's own of the other set | 180 | 160 (89 %) | 104 (58 %) |

With the other writer's letters only: S is read in 0 of 12, Br in 9 of 24, and the Cl of `4f7c82a3` in 10 of 21 (13
of them are in one stroke; the other writer has Cl in two strokes only). Adding the other writer's letters to the writer's own loses
nothing and gives a template for the symbols the writer has not written alone. Limits: two writers, 3 to 21 letters
per symbol, letters written alone and already set apart by the split; the letter in its structure is not measured.

## Ways of writing a letter (user, 2026-12-06, decision 136)

A symbol is written in several ways: I with or without serifs, Cl in one stroke or as C and l, and others. Each way is
a form of the symbol. The reader needs samples of every way and is measured per way; the counts of letters are given
per symbol and per way, the number of strokes of the letter being the first sign of the way. First set (49 drawings,
one tester):

| Symbol | Strokes of the letter (drawings) | Read alone as |
|---|---|---|
| I | 1 stroke (3), 3 strokes with serifs (4) | I in 6 of 7, S once (with serifs) |
| Cl | 1 stroke (7); two strokes not drawn yet | O 5, H 1, F 1 |
| Br | 3 strokes (6) | Br 5, P 1 |
| F | 3 strokes (6) | F 3, P 3 |
| S | 1 stroke (3) | I 2, F 1 |
| N | 3 strokes (3); 6 or 7 with its hydrogens (2) | P 2, H 3 |
| P | 2 strokes (3); 6 with its hydrogens (2) | P 5 |
| B | 3 strokes (1); 6 with its hydrogens (3) | N 2, H 1, O 1 |
| Si | 3 strokes (2), 4 strokes (1) | Si 2, F 1 |
| O | 4 strokes with its hydrogen (3) | O 1, P 1, H 1 |

Second tester (`3005a301`, 93 drawings, 2026-12-08):

| Symbol | Strokes of the letter (drawings) | Read alone as |
|---|---|---|
| I | 3 strokes with serifs (8), 1 stroke (2), 4 strokes (1) | with serifs S 5, I 3; one stroke I 2; four strokes P 1 |
| Cl | 2 strokes (11); one stroke never | Cl 11 |
| Br | 3 strokes (10) | P 10 |
| F | 2 strokes (11), 3 strokes (1) | two strokes P 6, F 5; three strokes P 1 |
| S | 1 stroke (6); 3 with its hydrogen (1) | S 5, C 2 |
| N | 1 stroke (7); 3 or 4 with its hydrogens (5) | one stroke P 4, N 3; with hydrogens N 5 |
| P | 1 stroke (4), 2 strokes (1); 4 with its hydrogens (4) | one stroke F 2, P 2; two strokes F 1; with hydrogens F 3, P 1 |
| B | 2 strokes (3) | B 3 |
| Si | 3 strokes, an S and a small i (8) | Si 3, S 2, N 1, O 1, C 1 |
| O | 1 stroke (6); 3 with its hydrogen (4) | O 9, H 1 |

The two testers differ in the way for Cl (one stroke in 13 of 21 for the first, two strokes always for the second), F
(three strokes, two strokes), and N and P written without hydrogens (two or three strokes for the first, most often
one stroke for the second).

Open: whether the target of 40 letters per symbol and tester is also asked per way of writing.

## Order

1. Group 1: O, N, C, H (most frequent in the daily sets). Group 2: Cl, Br, S, Si. Group 3: P, F, I. Each group is
   one panel of about 150 drawings (the bond panel of phase 1 had 135).
2. For each group: step a (panel written as a run of the review page), step b (both reviewers, phase 1 then phase
   2 where relevant), step c (letter check page where answers are split or reviewers disagree, with proposed reading
   rules), step d (thresholds added to `tools/review_thresholds.json` under `letters`; recognizer change by the
   people side, measured on people's drawings first; agent ink boundary attempts in the uncertain zones).
3. The next group starts when the reviewers have answered phase 1 of the previous one.

## What is not changed

The page and the recognizer are not changed by steps a to c. Thresholds are never tuned on the synthetic benchmark
or on template letters. Agent outputs are never committed; tester labels and remarks never enter the repository.

## Personal letter profile (plan of 2026-12-11, decision 148; nothing built)

Goal of the user: no letters step. A person draws structures; a drawing read wrong is corrected by the person and
submitted; the corrections calibrate a letter profile of that person, which follows the person across devices.

Steps, each with the decision it needs:

1. Record (done, decision 147). Each reading: structure asked, strokes, reading, mark "incorrect" (up to page 0.16.0)
   or mark "I've made a mistake" (`shouldRead: false`, from page 0.17.0, decision 166).
2. Calibration started by hand (next; decision of the user when). From the export of the entries: for a drawing whose
   structure is known (from page 0.17.0 the structure asked unless the person marked the drawing as their own mistake;
   up to page 0.16.0 the structure asked when the reading matches or the person marked it as incorrect), find which strokes are which atom label (search of `tools/letter_split.js`, extended to several atoms other
   than carbon) and keep each letter as a template of its symbol. Measure as in decision 142: first letters to fit,
   later drawings held out; report read, gained, lost against the recognizer alone. Decision: threshold of drawings
   per person before a profile is used.
3. Correction on the page. After a reading, the person taps an atom of the structure read and picks the symbol, or
   redraws a letter; "submit" stores the corrected structure with the entry. A corrected structure is the label of the
   drawing. Decision: whether an uncorrected reading that the person did not mark counts as right (it does on the
   drawings of a structure asked that match; on free drawings it is a weaker label).
4. Profile. Per person and symbol at most about 30 templates (32 points each, about 40 kB as JSON for 12 symbols); the
   oldest learned ones leave first, every way of writing kept (decision 136). The reader is the nearest-template reader
   of `src/letters.js`: it runs in the browser in a few milliseconds per label. The profile is updated in the browser
   after each drawing known to be right and saved to the store.
5. Login. The profile is stored under an account so that it is the same on a tablet and a computer. For the present
   testers the tester code is enough (label = key of the profile). For the public: sign-in by e-mail link or by an
   existing account (Google, GitHub) handled by a Worker; the store keeps an account id, never the handwriting under a
   name. Decision: which sign-in; consent text and a way to erase one's profile and strokes (handwriting is personal
   data).
6. Shared reader. Letters of all people who agreed train the shared shapes offline (a session or the cluster), at
   intervals; the result is a static file of the page. A new person starts from the shared reader and the profile
   takes over as letters arrive.

Is a server with machine learning needed? No, for this design: reading and the update of a profile run in the browser;
the cloud part stores entries and profiles (Worker, D1 for rows, R2 for strokes when the volume grows). A learned
model in place of templates (path 3 of decision 138) would be trained offline and still run in the browser; a GPU
server is needed only for a model too large for a browser, which is not planned.

Size and cost (orders of magnitude; Cloudflare prices to be checked when the step is decided):

| Users | Entries a day (30 drawings each, about 40 kB) | Storage a year | Store | Cost |
|---|---|---|---|---|
| 5 | 150, 6 MB | 2 GB | D1 as now | free tier |
| 100 | 3,000, 120 MB | 44 GB | strokes in R2, rows and profiles in D1 | about 5 USD a month (Workers paid plan) plus under 1 USD a month of storage in the first year |
| 1,000 | 30,000, 1.2 GB | 440 GB | the same; strokes compressed (about 5 times smaller) or only letters kept after calibration | 5 USD a month plus about 1 to 7 USD a month of storage, growing with the data kept |

Requests are far below the limits at every size (30,000 writes a day against 100,000 requests a day of the free plan).
What grows is storage: a D1 database is limited in size, so whole drawings move to R2 from about 100 users, or only
the letters cut out of them are kept. Work, not hosting, is the main cost: sign-in, consent and erasure, the
correction interface, and the search that assigns strokes to atoms on drawings with several labels.

## First calibration from the recorded drawings (2026-12-11, decision 150)

46 drawings of `4f7c82a3` on `draw.html` (28 marked incorrect). `node tools/measure_entries.js`:

| Reader | Read as asked (46) |
|---|---|
| recognizer 0.10.0 alone | 15 |
| with the letter templates (626; page 0.8.0) | 26 (gained 11, lost 0) |

Tuning figures (the guard for H and the H templates were chosen on these drawings). Ways of writing seen: N in one,
two and three strokes; Cl in one stroke (C and l joined) and in two. Not corrected, 20 drawings: N whose strokes are taken as bonds or
grouped with a neighbouring stroke, mostly an N in three strokes at the meeting point of three bonds (8); O-H read
with a wrong hydrogen or charge (3); charged nitrogen (5); others (4). These need a change of the grouping of strokes in the recognizer, with its acceptance rule
(decision 92), or the search of the split tool on the page.

## Grouping of strokes: two offline trials (2026-12-11, decision 151)

On the 46 recorded drawings; scripts and commands in `tools/proto_grouping/`.

| Reader | Read as asked (46) | Gained | Lost |
|---|---|---|---|
| page 0.8.0 (base) | 26 | - | - |
| A: classifier of strokes, then templates | 20 | 2 | 8 |
| B: search over groups of strokes | 31 | 5 | 0 |
| B with the classifier as a prior | 29 | 4 | 1 |
| one of the readings tried by B is the structure asked | 36 | - | - |

A sorts the strokes of the letter fixtures no better than the rules of the recognizer (96 % and 92 % of strokes across
writers against 97 % and 94 %); its errors come from hydrogens drawn with their bond and from two letters close to each
other, which the fixtures (one atom other than carbon) do not hold. B gains the N in three strokes at a meeting point of
bonds and two charged nitrogens. Still not read with B (15): O-H read with a wrong hydrogen or charge, N in three
strokes when the search prefers another valid structure (5 drawings where the right reading was tried and not chosen),
and drawings where no reading tried is right (10). Next, if B is taken further: a better choice between the readings
(the 5 lost at the choice), and new recorded drawings as a held-out measure.


## Recorded drawings of 2026-12-11 and 2026-12-12 (decision 154)

140 drawings of `4f7c82a3` with a structure asked (32 different structures, 4 to 9 atoms). `node tools/measure_entries.js`:

| Fixture | Drawings | Read by the page when drawn | Recognizer alone | Page of today | Marked incorrect, now read |
|---|---|---|---|---|---|
| `draw_2026-12-11.json` (page 0.5.0 to 0.6.0; tuning) | 46 | 15 | 15 | 26 | 11 of 28 |
| `draw_2026-12-11b.json` (page 0.7.0; held-out) | 44 | 22 | 23 | 34 | 12 of 22 |
| `draw_2026-12-12.json` (page 0.10.0; held-out) | 50 | 28 | 13 | 28 | 0 of 17 |

Page of today, read as asked by kind of structure: charged 11 of 32, neutral 77 of 108; with N 31 of 65, O 55 of 79,
Cl 18 of 25, Br 13 of 18; no ring 57 of 90, one ring 31 of 45, two rings 0 of 5; one kind of element other than carbon
63 of 100, two 20 of 32, three 5 of 8. Search over groups of strokes (trial B of decision 151, no circled charges) on
the held-out fixtures: 34 to 34 of 44 and 21 to 27 of 50.

### Reading by image (offline trial; not a reader of the page, decision 127 stands)

Each drawing as an image of its strokes, without the answer, read by a language model with vision in two independent
runs (`tools/proto_vision/`).

| Drawings | n | Run 1 | Run 2 | Both runs | Same answer in both runs |
|---|---|---|---|---|---|
| all | 140 | 131 | 131 | 128 | 133 |
| read by the page of today | 88 | 85 | 86 | 85 | 86 |
| not read by the page | 52 | 46 | 45 | 43 | 47 |
| marked incorrect when drawn | 67 | 62 | 62 | 60 | 63 |
| charged | 32 | 27 | 27 | 24 | 26 |
| neutral | 108 | 104 | 104 | 104 | 107 |

Answers that differ from the structure asked: a charged nitrogen given one hydrogen more than drawn (6 drawings, in one
or both runs: the valence is completed), a double bond not seen (2), a charge on oxygen read as a group (1), one carbon
missed in one run (1); 2 drawings differ from the structure asked (N-H drawn without the letter H) and were read as
drawn. Limits: one writer, small structures, each structure drawn several times, clean images made from the strokes.
Agent ink was not read. Use this suggests, not built: a second reading of drawings (path 4 of decision 138: drawings on
which readers disagree) and a check that a generated drawing can still be read; charges and hydrogens of charged atoms
need a check apart.

## Structures to draw from 2026-12-12 (decision 155, page 0.11.0)

795 structures (every form of the intermediates and the reagents drawn, one molecule each, no radical). Choice on the
page: one in four with exactly two different elements other than carbon; within the group one in two with an element
drawn among B, P, Si, I, Cl, Br, F. A double bond without E/Z is drawn plain.
