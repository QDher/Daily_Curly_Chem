# Reading recorded drawings by image (offline trial, decision 154)

Trial of 2026-12-12, asked by the user: can a language model with vision read people's drawings consistently?
Not part of the page and not a reader of testers' drawings (decision 127 stands).

- `prep.js`: reads the draw fixtures (`test/fixtures/draw_*.json`) with the page reader of today, prints the comparison
  of drawings read and not read, and writes one image per drawing (strokes only, no answer, shuffled names) to `work/`.
- The images were read by eye by 12 readers (6 batches of at most 24 images, each batch twice, independent sessions;
  told: the conventions of the page, read what is drawn, no other file, no code). Answers: `work/out/run<r>_b<b>.json`.
- `score.js`: canonical SMILES of each answer against the structure asked.
- `readings_2026-12-12.json`: the answers of the two runs per drawing. `work/` is not committed.

Figures: `docs/PLAN_LETTERS.md`, section "Reading by image".
