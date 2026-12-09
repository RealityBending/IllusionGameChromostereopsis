# Pilot 2: test run (9 December 2026)

One full session by an informed tester, on a 27" 2560 x 1440 desktop monitor.
A check that the session runs and records what it should, not data. Knowing the hypothesis makes
the subjective task (D) uninformative. Script: [`single_session.py`](single_session.py).

## Session

| Part | Minutes |
| ---- | ------- |
| Consent to start of A (demographics, calibration, instructions) | ~1.9 |
| A | 7.1 |
| B and C, with instructions | 9.0 (adjusting: B 1.9, C 2.1) |
| D | 1.6 |
| **Total** | **19.7** |

## Calibration

- Card match: 368 px, so 4.30 px/mm; implied screen width 59.5 cm (a 27" 2560 x 1440 monitor is
  59.7 cm).
- Blind spot: 5 of 5 sweeps valid, spread 4.7%; distance 65.9 cm.
- 1.21 arcmin per pixel.

## A, size

**Overall**

| | |
| - | - |
| Trials | 168 |
| Accuracy | 80% |
| Median RT | 634 ms |
| RTs under 200 ms / over 5 s | 0 / 0 |
| Left presses | 46% |

**Accuracy by size difference.** Difference is the extra area of the larger disc (0.01 = 1% more
area, about 0.5% more diameter). Guessing gives 50%.

| Difference | Correct | Accuracy |
| ---------- | ------- | -------- |
| 0.01 | 14 / 28 | 50% (chance) |
| 0.025 | 19 / 28 | 68% |
| 0.05 | 21 / 28 | 75% |
| 0.1 | 26 / 28 | 93% |
| 0.25 | 27 / 28 | 96% |
| 0.5 | 28 / 28 | 100% |

At 0.01 this tester was guessing: the difference was too small to see. Those trials still count
towards the bias, since when the sizes look the same, any red/blue bias decides the answer. With 28
trials, true accuracy at 0.01 could lie anywhere from about 31% to 69%.

**Bias** (effect of illusion strength in a logistic model; positive = red disc judged larger)

| | Estimate | SE |
| - | -------- | -- |
| All trials | **+0.56** (95% CI -0.09 to 1.21) | 0.33 |
| Blocks 1-2 | +0.45 | 0.48 |
| Blocks 3-4 | +0.76 | 0.50 |
| Density 0.5 | +0.89 | 0.58 |
| Density 0.75 | +0.03 | 0.53 |
| Density 1 | +0.79 | 0.68 |

At full strength, the overall bias equals about a 2.7% difference in area. It is within noise
(z 1.7).

## B, vernier

| Eye | Black (arcmin) | Magenta (arcmin) |
| --- | -------------- | ---------------- |
| Left | +0.59 (SE 0.25) | -0.43 (SE 0.23) |
| Right | +1.21 (SE 0.27) | -1.47 (SE 0.12) |

- Both eyes have clear black offsets and reverse on magenta: **pass**.
- Left minus right on black: **-0.62 arcmin (SE 0.37, z -1.7)**, red-nearer direction but within
  noise: **unclassified** by the |z| > 2 rule.
- SD per setting ~0.5 arcmin; median 29 key presses, 7.3 s per setting. No covered-eye errors.

## C, size match

- Both eyes: red/blue ratio **1.011 (SE 1.5%)**; one eye: 1.003 (SE 1.4%).
- Both eyes minus one eye: **+0.8% (SE 2.1%)**.
- SD per setting ~4%; median 7.4 s per setting. No covered-eye errors.

## D, depth

Depth score +0.46 (SE 0.03), red nearer on all 24 trials; figure-in-front -0.06. Median RT 1.7 s.
Not interpretable (informed tester).

## Comparisons

- A vs C: A within noise (z 1.7), C within noise (0.7 SE): inconclusive.
- A vs B: B unclassified.
- C, both eyes minus one: the stereo part predicted from B's -0.62 arcmin at 65.9 cm is ~1.2 mm of
  depth, ~0.2% in size, against an SE of 2.1%.

## Data checks

- All tasks logged with their expected counts (168, 16, 16, 24); no missing values, other than the
  covered-eye fields in C's both-eyes block (by design).
- A: correct answers consistent with `difference`; density 56 each; gap 0.03.
- B and C: fully balanced by eye, top bar, adjusted colour and side.
- Colours: red (158, 0, 0), blue (0, 0, 255), magenta (158, 0, 255).

## Feasibility

- Runs start to finish on a desktop; about 20 minutes for an informed tester.
- Calibration plausible and consistent.
- B: precise enough to pass the magenta check; one person's between-eye difference was not
  classifiable with 4 settings per eye and background.
- C: per-setting noise (~4%) far larger than the predicted stereo part.
- A: the smallest difference (0.01) was too small for this tester to see (14 of 28 correct, as
  guessing); the larger ones were seen increasingly well.
