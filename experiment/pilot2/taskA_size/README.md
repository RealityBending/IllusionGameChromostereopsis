# Pilot 2, task A: size (2AFC)

Task 1 for participants, first after the calibration. The task under test: is a red disc (on blue)
judged larger or smaller than a blue disc (on red)?

## Task

As in [pilot 1](../../pilot1/README.md): two panels on black, red disc on blue and blue disc on red,
equiluminant, dither 4 px, black gap. Which disc is larger? <kbd>&larr;</kbd>/<kbd>&rarr;</kbd>, fast.
4 blocks with breaks; score shown only at the end.

## Design

`DESIGN` in [`design.js`](design.js). **168 trials**: 4 sets of 42, each
crossing:

- `difference` (+ = left larger): 0.01, 0.025, 0.05, 0.1, 0.25, 0.5
- `illusion_strength` (sign = side of the red disc): -1, -0.67, -0.33, 0, 0.33, 0.67, 1

Larger side balanced within strength x set, difference x strength, and difference.
**Density** 0.5, 0.75, 1, balanced within sets (56 each). **Gap** 0.03. No exclusions yet: check
strength 0 at density 0.5 in [`stimuli.html`](stimuli.html) (compares gaps 0.02-0.04).

## Data

`size_trials` (`task: "size"`): `response`, `correct_response`, `correct`, `rt`, set, block, timing,
`parameters` (incl. `Seed`, `Density`, `Gap`, luminance covariates).

## Analysis

Estimates with bootstrap intervals; the bias is the `Illusion_Strength` effect in pilot 1's mixed
logistic model.

1. **Quality**: accuracy overall and at 0.5, one-key responding, very fast/slow RTs, self-reports,
   calibrated distance. Flag, don't exclude; check robustness.
2. **Bias**: direction and size; consistency between blocks 1-2 and 3-4.
3. **By strength**: bias at each of the 7 levels.
4. **Difficulty**: error rate by difference; is 0.01 above chance?
5. **Density**: bias at 0.5, 0.75, 1.
6. **Does A follow B, D, C?** Bias by B's red-nearer and blue-nearer groups; by D's reported
   direction; same sign as C's bias?
7. **Planning**: bias size and spread, levels to keep, duration.
