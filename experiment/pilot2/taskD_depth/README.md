# Pilot 2, task D: depth report

Task 4 for participants, last. Try: `index.html?task=D&calib=skip`.

## Aim

A **subjective depth rating** (-1 to +1, + = red nearer) on A's stimulus, of how strongly the depth
is seen: does reported depth follow B? Figure-ground and expectation feed in. Last, so it cannot reveal the topic earlier.

## Task

One disc on its square surround, centred, task A's gap and colours. "Compared to the surround, the
circle seems...", on a slider labelled only "Much further away from me", "Same distance", "Much
closer to me": the strength of the depth seen, rather than confidence in its direction (as the
earlier "Circle / Surround definitely nearer" asked), and as distance from the viewer, not
"background"/"foreground" (figure-ground terms: a circle on a square reads as the foreground). No handle until clicked; click or drag, then
<kbd>Enter</kbd>. No time limit.

## Design

`DEPTH_DESIGN` in [`design.js`](design.js); preview [`stimuli.html`](stimuli.html). Left panel of
the full stimulus, centred (sign of strength = disc colour). 24 trials: red or blue disc x size
(0.5, 1) x 6, solid. Never the same trial twice in a row; at most 2 of one colour in a row. Tests can
override `size`, `gap`, `density`, `equiluminant` in the URL.

## Data

`depth_trials` (`task: "depth"`):

| Field | What |
| ----- | ---- |
| `slider_position` | 0 = left end, 1 = right end |
| `circle_nearer` | +1 circle much closer, 0 same distance, -1 much further away |
| `red_nearer` | `circle_nearer` signed by disc colour; + = red nearer |
| `disc_color` | `red`, `blue` |
| `n_clicks`, `rt_first_click`, `rt` | |

## Analysis

- Score: mean `red_nearer` (cancels the figure-in-front bias).
- Class (red nearer, blue nearer, no depth, unclear): cut-offs set from D alone, before looking at
  other tasks.
- Does D follow B? Does A follow D? Checks: mean `circle_nearer`, very fast answers.
