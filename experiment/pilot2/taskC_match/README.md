# Pilot 2, task C: size matching

Task 3 for participants. Try: `index.html?task=C&calib=skip`.

## Aim

Which colour **looks larger** on plain discs: A's bias measured with a simpler stimulus and a
different method (both eyes, as in A). Red set larger here should mean red judged smaller in A.
Then with one eye, which has no stereo depth: **both eyes minus one eye** is the stereo part of the
bias. Predicted from the optics at ~0.2%, below the task's precision; measured to find out whether
it is detectable online.

## Task

Red and blue solid discs on black. A slider resizes one (the arrow keys nudge it; <kbd>Shift</kbd>:
bigger steps) until both look the same size; <kbd>Enter</kbd>. Reminder on screen. Cues below the
adjustable disc: a pointer at onset (until the first change, at most 1 s), then faint arrows for
0.3 s after each change, pointing out (larger) or in (smaller). Diagrams as in task B: in the
instructions, both eyes open and one eye covered (a screen, lines of sight, a grey rectangle over the
covered eye); before each setting, only the eyes, without labels. One-eye block: "Which eye did you cover?" after
each setting (text only).

The adjustable disc starts far off (25-50%), and **Enter is refused** while the two diameters differ
by more than 24%: "Are you sure the two circles are the same size? Try to adjust it further." 24% is
far beyond the expected bias (~1.5%) and per-setting noise (~4%), so it should only catch settings
not made in earnest. Refusals are logged.

## Design

`MATCH_DESIGN` in [`design.js`](design.js); runtime [`match.js`](match.js). In visual angle,
anti-aliased in linear light.

| | |
| - | - |
| Standard | 3 deg |
| Separation | 8 deg centre to centre |
| Slider | On log(ratio), spanning 1.2 (a 3.3-fold range); the match at a random 35-65% of its length per setting |
| Arrow-key nudges | ~1% of the diameter (0.01 log); Shift ~5% |
| Start | 25-50% off (ratio 1.25-1.5 or its inverse), random sign |
| Enter refused | Diameters more than 24% apart |
| Blocks | Both eyes, then one eye (eyes alternate) |
| Per block | 8: adjusted colour x side x 2, random order |

## Data

`match_trials` (`task: "match"`):

| Field | What |
| ----- | ---- |
| `red_blue_ratio` | **Measure**: red / blue diameter at the match; > 1 = red set larger (looked smaller) |
| `condition` | `binocular`, `monocular` |
| `adjusted_color`, `adjusted_side`, `standard_color` | Counterbalancing |
| `ratio`, `start_ratio`, `standard_deg`, `adjusted_deg` | Sizes |
| `slider_zero`, `slider_range_ratio` | Where the match was on the slider; the `ratio` it spanned |
| `eye_covered`, `eye_covered_reported`, `eye_check` | One-eye block only |
| `rt`, `rt_first_input` | Time to the accepted Enter; to the first change |
| `n_changes`, `n_key_steps`, `n_drags`, `n_reversals`, `path_length_log` | Adjustment summaries |
| `n_refused`, `refused` | Enter refused (too different, or not yet adjusted): each with time, log ratio, message |
| `trajectory` | Every change: [ms from the slider appearing, log(`ratio`), `"d"` drag / `"k"` key] |

## Analysis

1. Drop `eye_check: false`.
2. Bias per participant and condition: geometric mean of `red_blue_ratio`, with its SE (~±1.5%
   per person per condition).
3. Both-eyes bias against A's (does A follow C?) and B's groups.
4. Both eyes minus one eye (log): the stereo part; per person and at group level.
5. Checks: precision, start ratio, colour and side effects; refusals per person.
6. Adjustment dynamics, from `trajectory`: speed, number of reversals, time to settle; whether
   careful adjusting (more reversals, slower approach) goes with better precision.
