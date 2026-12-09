# Pilot 2, task B: monocular vernier alignment

Task 2 for participants. Try: `index.html?task=B&calib=skip`.

## Aim

Each person's **optically predicted depth direction** (red-nearer, blue-nearer or unclassified).
With one eye, where a red and a blue bar look aligned measures that eye's transverse chromatic
aberration (TCA); the **difference between the eyes** predicts the direction. Optics, not
perception. **Magenta check**: the optical model predicts each eye's offset reverses sign on
magenta (Winn et al.). Expect the sign to reverse; the size may not reverse exactly, due to a
number of confounding factors.

## Task

Red bar above blue (or the reverse), one eye covered by hand. Move the lower bar with
<kbd>&larr;</kbd>/<kbd>&rarr;</kbd> (<kbd>Shift</kbd>: coarse) until aligned; <kbd>Enter</kbd>.
Then "Which eye did you cover?". Key reminder on screen while adjusting.

## Design

`VERNIER_DESIGN` in [`design.js`](design.js); runtime [`vernier.js`](vernier.js). In visual angle,
device pixels.

| | |
| - | - |
| Bars | 180 x 12 arcmin, 8 arcmin gap |
| Colours | Task A's equiluminant red and blue |
| Backgrounds | Black, then magenta (red + blue light added: (158, 0, 255)) |
| Steps | 0.25 arcmin; Shift 2 |
| Start | 2-10 arcmin off, random sign; pair jittered up to 30 arcmin |
| Settings | 4 per eye per background = 16; eyes alternate; top bar swaps halfway |

Sub-pixel positions: edge pixels mixed with the background in linear light.

Equiluminance holds for the sRGB model (0.0727 vs 0.0722), not necessarily a given screen or eye.
Blue may look thinner: the eye resolves fine blue detail poorly.

## Data

`vernier_trials` (`task: "vernier"`):

| Field | What |
| ----- | ---- |
| `offset_arcmin` | **Measure**: x(red) - x(blue), + = red to the right |
| `background` | `black`, `magenta` |
| `eye_covered`, `eye_viewing`, `eye_covered_reported`, `eye_check` | Eye instructed, reported, match |
| `top_color`, `moving_color` | Lower bar moves |
| `delta_arcmin`, `start_offset_arcmin`, `start_offset_red_arcmin`, `jitter_arcmin` | Positions |
| `n_steps`, `rt` | Key presses, time to Enter |

## Analysis

1. Drop `eye_check: false`.
2. Mean offset and spread per participant, eye, background.
3. Magenta check, per eye: black offset near zero (e.g. |z| < 2) = unclassified (too small to
   show a reversal; may be someone with little depth); clear black offset that reverses = pass;
   that does not reverse = fail. A participant fails if either eye fails.
4. Predictor: left minus right eye offset on black (failures excluded). **Negative = red predicted
   nearer, positive = blue nearer.** The setting cancels the optical shift (red set left = its
   image fell right), and a nearer object's image falls further right in the left eye than in the
   right (crossed disparity). Classify only where the difference is clearly non-zero (e.g. |z| > 2);
   otherwise unclassified. Groups A's bias (does A follow B?); vs D.
5. Checks: effect of top bar and start offset.
