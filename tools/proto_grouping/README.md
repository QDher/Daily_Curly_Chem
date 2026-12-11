# Grouping of strokes: two offline trials (decision 151)

Not part of a page and not part of `npm run check`. Trials of 2026-12-11 on the drawings recorded by `draw.html`
(`test/fixtures/draw_2026-12-11.json`, 46 drawings); method and figures in `docs/PLAN_LETTERS.md`, last section.

1. `node tools/proto_grouping/feat.js`: features of every stroke of the letter fixtures (`train.json`, label: the
   stroke belongs to the letter) and of the recorded drawings (`test.json`).
2. `python3 tools/proto_grouping/train.py` (needs scikit-learn): classifier A, bond or letter, measured across the two
   writers; writes `pred.json` for the recorded drawings.
3. `node tools/proto_grouping/read.js [-v] [--p 0.5] [--link 0.3] [--d 0.19]`: the recorded drawings read by the page
   as it is (base), with the letters chosen by the classifier (A), by the search over groups of strokes (B), and by the
   search with the classifier as a prior (AB); `oracle`: one of the readings tried is the structure asked.

The `.json` files written here are not committed.
