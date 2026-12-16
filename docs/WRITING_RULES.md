# Writing rules of the drawing page (`draw.html`)

Version 1 (2026-12-11, decision 152). The version shown to the person is recorded with each entry
(`versions.rules`); a drawing made before a rule was shown is not judged by it (decision 126). These rules hold on
the drawing page only: in the test run and its fixtures every way of writing stays a form (decision 136).

## 1. Rules for the person

Only where the ink cannot be told apart otherwise. The page shows this list in the panel "Writing rules"; the
person opens it and accepts the rules before the first drawing, and again when the version changes (decision 153).
From page 0.12.0 the acceptance is kept per tester, so that each person of a shared device accepts them (decision 160).

| # | Rule | Reason | How the page uses it |
|---|---|---|---|
| 1 | A charge is written inside a circle, next to its atom: ⊕ or ⊖ | a bare + or - is small and looks like parts of letters and short bonds; of 5 recorded drawings with a charge written bare, none was read (2026-12-11) | `Letters.circled`: a closed round stroke smaller than 0.9 bond length that holds one straight stroke (minus) or two that cross (plus) and nothing else; the charge goes to the nearest atom within 0.9 bond length. A bare sign is still read by the recognizer as before |
| 2 | A hydrogen on an atom other than carbon is drawn as its own H with a bond (O-H, N-H) | the structure asked is shown that way (decision 145) | read by the recognizer |
| 3 | Iodine is written with serifs | a single line is a bond (decision 144) | not enforced |
| 4 | N is read best in one or two strokes when three bonds meet at it | three separate strokes there are taken as bonds (8 of the 20 drawings not read on 2026-12-11) | advice, not a rule; the search over groups of strokes (decision 151) is the correction |

## 2. Forms the reader accepts

A form listed here is never an error. Every form has templates in `data/letter_templates.json` or a rule of the
recognizer, and a measure reports the forms apart when their number allows it.

| Symbol | Forms seen in people's drawings |
|---|---|
| N | 1 stroke; 2 strokes; 3 separate strokes |
| Cl | 1 stroke (C and l joined); 2 strokes |
| H | 3 strokes; 2 strokes |
| I | with serifs (3 strokes); single line (test run only) |
| Br, Si | capital and small letter in 2 to 4 strokes |
| + | 2 strokes, in a circle (rule 1) or bare |
| - | 1 stroke, in a circle (rule 1) or bare |

A new form seen in recorded drawings is added to this table and to the templates at the next calibration.

## Changing the rules

A change of section 1 raises the version here and `RULES` in `draw.html`, and is logged in `docs/DECISIONS.md`.
