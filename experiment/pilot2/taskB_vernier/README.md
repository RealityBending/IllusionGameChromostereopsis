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

Red bar above blue (or the reverse), one eye covered by hand (a diagram in the blind-spot step's
style: an empty screen, the viewing eye open and looking at it, a plain grey rectangle over the covered eye; one example in the instructions; during the task, per
setting, only the eyes, without the screen, line of sight or labels). Move the lower
bar with a slider (the arrow keys nudge it; <kbd>Shift</kbd>: coarse) until aligned; <kbd>Enter</kbd>.
Then "Which eye did you cover?" (text only). Reminder on screen while
adjusting. Cues below the lower bar: a pointer at onset (until the first change, at most 1 s), then a
faint arrow for 0.3 s after each change, showing which way it moved.

## Design

`VERNIER_DESIGN` in [`design.js`](design.js); runtime [`vernier.js`](vernier.js). In visual angle,
device pixels.

| | |
| - | - |
| Bars | 180 x 12 arcmin, 8 arcmin gap |
| Colours | Task A's equiluminant red and blue |
| Backgrounds | Black, then magenta (red + blue light added: (158, 0, 255)) |
| Slider | Spans 40 arcmin; alignment at a random 30-70% of its length per setting |
| Arrow-key nudges | 0.25 arcmin; Shift 2 |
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
| `slider_zero`, `slider_range_arcmin` | Where alignment was on the slider; the `delta_arcmin` it spanned |
| `rt`, `rt_first_input` | Time to Enter; to the first change |
| `n_changes`, `n_key_steps`, `n_drags`, `n_reversals`, `path_length_arcmin`, `n_refused` | Adjustment summaries |
| `trajectory` | Every change: [ms from the slider appearing, `delta_arcmin`, `"d"` drag / `"k"` key] |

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
