# Pilot 2: calibration

Before task A, about a minute. Gives arcmin per pixel for B and fixes C's disc size in visual
angle. A port of the **Virtual
Chinrest** (Li et al., 2020; distance error ~3.25 cm in lab validation), from the authors' code, not
the jsPsych plugin. Settings: `CALIBRATION_DESIGN` in [`calibration.js`](calibration.js).

## Step 1: card match

Resize a rectangle with a slider (the arrow keys nudge it by 1 px, <kbd>Shift</kbd>: 10 px) to a
bank card held against the screen; <kbd>Enter</kbd> or the slider's button. ISO/IEC 7810 ID-1 cards are 85.60 mm wide, so
**px per mm = width / 85.6**. No card ("this will end the study"): the session stops
(`session.stopped: "no_card"`; the recruitment platform's "no card" code, if set).

**Plausibility**: if Enter is pressed without adjusting, or the match implies a screen narrower than
20 cm or wider than 90 cm, the participant is told why and asked to check and adjust again (up to
2 re-checks). A match confirmed after that is kept and flagged (`card_plausible: false`), not
discarded.

## Step 2: blind spot

Right eye closed, left eye on a white square at the right (a diagram on the instructions screen
shows the screen, square and dot, the open left eye's line of sight to the square, and the closed
right eye); a red dot moves left at 20 mm/s; space
(or click) when it disappears. The left eye's blind spot is on its outer side, ~13.5 deg from
fixation, so **distance = square-to-dot distance / tan(13.5 deg)**, from the median of the valid
sweeps (the original uses the mean).

- 5 valid sweeps wanted; a sweep where the dot reaches the edge is repeated, up to 8 in all.
- An attempt fails with fewer than 3 valid sweeps, a distance outside 25-120 cm, or a spread over
  30% of the median. It is then explained again and rerun once.
- No valid sweep at the end: nominal 60 cm (`distance_source: "nominal"`).

`?calib=skip` (tests): 96 dpi at 60 cm, `skipped: true`.

## Data

`calibration`: `px_per_mm`, `card_width_px`, `card_start_px`, `card_time`, `card_n_changes`,
`card_plausible`, `card_checks` (each confirmed match: width, `n_changes`, `n_key_steps`, `n_drags`,
implied screen width, problem, `trajectory` of every slider change);
`blindspot` (per attempt: sweeps, `n_valid`, `n_missed`, `distance_mm`, `distance_mm_mean`,
`spread`); `distance_mm`, `distance_source`, `plausible`, `arcmin_per_css_px`, `device_pixel_ratio`.

## Reference

Li, Q., Joo, S. J., Yeatman, J. D., & Reinecke, K. (2020). Controlling for participants' viewing
distance in large-scale, psychophysical online experiments using a virtual chinrest. *Scientific
Reports, 10*, 904. https://doi.org/10.1038/s41598-019-57204-1
