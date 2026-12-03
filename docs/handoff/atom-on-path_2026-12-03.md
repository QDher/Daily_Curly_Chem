# Atom on the path of an arrow: draft plan (people side, 2026-12-03)

Draft for the rule of decisions 108 and 109 (`docs/PLAN.md`, section C). Nothing is implemented. Mock-up:
`docs/img/atom-on-path_mockup_2026-12-03.png` (the user's two examples, each with the arrow through one atom and
through the other).

## Rule

An arrow that starts on a bond X–Y and ends on a distant atom Z (or on the place of a new bond to Z): the first
atom of X–Y that the arrow passes through after its start is the atom that forms the new bond (`via`). The reading
with that atom is ranked first; the reading with the other atom stays offered after it. An arrow that passes
through neither is read as now (both readings, the atom nearer to Z first).

## What "passes through" means

Decision 109: the same distance as for choosing a start or end atom. Read literally, a point of the path counts
for atom X when an arrow ending at that point would be attached to X: within `Readings.P.radius` (1.1 units) of X,
and nearer to X than to the middle of a bond (`bondZone`).

Point to confirm before coding. With this reading the zone of an atom is large (a bond is 1.5 units long, the zone
1.1): an arrow that leaves the bond leaning to one side enters that atom's zone without visibly passing through the
atom, so most arrows would mark an atom, wanted or not. Two ways to keep the rule strict:

| Option | "Through" means | Effect |
|---|---|---|
| A (literal) | inside the zone in which an end would attach to the atom | nearly every arrow marks an atom; quick to draw, many unintended marks |
| B (proposed) | inside the ring the page draws around a start or end atom (13 pixels, 0.38 units) | the arrow must visibly cross the atom, as in the user's drawings; an arrow that only leans marks nothing |

Both use something the page already has for start and end atoms; B uses the ring that is shown, A the reach that
attaches an end. The mock-up is drawn for B.

## Steps

1. `src/readings.js`: `Readings.read(scene, strokes)` accepts the points of each stroke (`path`) beside `start` and
   `end`; without a path it reads as now. For a source on a bond and a sink that needs `via`, the first atom of the
   bond on the path gives the order of the two readings (score of the other one raised by a new weight). New
   `Readings.VERSION`; `docs/SCENE.md` (format unchanged: `via` exists) and `test/test_readings.js`: the two examples
   of the user in both variants, an arrow through neither atom, an arrow through both (the first counts).
2. `src/canvas.js`: while an arrow is drawn from a bond, the atom found on the path gets a ring in a light colour of
   its own (not the colour of start and end), kept once the arrow is finished and shown again in "Apply arrows".
3. `index.html`: the strokes are passed with their points; one line in the help of arrow tasks ("from a bond, draw
   the arrow through the atom that forms the new bond"); new `PAGE`. `tools/replay.js` passes the points for entries
   of the new versions (older entries are replayed with their own versions as now).
4. Tests of the page: the highlight appears and disappears; the reading with the marked atom is offered first.
5. Agent side (request to write when the steps above are in): the arrow convention gains the case, the agent ink
   draws through the intended atom (and, as a broken rule, through the other one), the review page asks which atom
   the arrow shows.
6. Measure, on arrows drawn after the rule is on the page: on such steps, the share of attempts with a marked atom
   and the share where the first reading is the one accepted, against the same share before (the atom nearer to the
   target first).

## Not in this plan

Touch with a finger (decision 109). Arrows from a lone pair or to a bond: they have no such ambiguity.

## Implemented (2026-12-03, decision 110)

Option B. Steps 1 to 4 are done (readings 0.2.0, page 0.15.0); step 5 is request R8 of the board, done by the agent
side on 2026-12-03 (decision 111: agent ink 0.15.0, reviewer sheet case 4, review question), then put on hold for the
agent testers until after the weekend review of 2026-12-05 and 2026-12-06 (decision 112); step 6 waits for arrows
drawn with the rule known.
