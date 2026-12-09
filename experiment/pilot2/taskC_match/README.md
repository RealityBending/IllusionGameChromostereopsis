# Pilot 2, task C: size matching

Task 3 for participants. Try: `index.html?task=C&calib=skip`.

## Aim

Which colour **looks larger** on plain discs: A's bias measured with a simpler stimulus and a
different method (both eyes, as in A). Red set larger here should mean red judged smaller in A.
Then with one eye, which has no stereo depth: **both eyes minus one eye** is the stereo part of the
bias. Predicted from the optics at ~0.2%, below the task's precision; measured to find out whether
it is detectable online.

## Task

Red and blue solid discs on black. <kbd>&uarr;</kbd>/<kbd>&darr;</kbd> resize one
(<kbd>Shift</kbd>: bigger steps) until both look the same size; <kbd>Enter</kbd>. Key reminder on
screen. One-eye block: "Which eye did you cover?" after each setting.

## Design

`MATCH_DESIGN` in [`design.js`](design.js); runtime [`match.js`](match.js). In visual angle,
anti-aliased in linear light.

| | |
| - | - |
| Standard | 3 deg |
| Separation | 8 deg centre to centre |
| Steps | 1% of the standard's diameter; Shift 5% |
| Start | 3-20% off, random sign; range 0.5-2x |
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
| `eye_covered`, `eye_covered_reported`, `eye_check` | One-eye block only |
| `n_steps`, `rt` | Key presses, time to Enter |

## Analysis

1. Drop `eye_check: false`.
2. Bias per participant and condition: geometric mean of `red_blue_ratio`, with its SE (~±1.5%
   per person per condition).
3. Both-eyes bias against A's (does A follow C?) and B's groups.
4. Both eyes minus one eye (log): the stereo part; per person and at group level.
5. Checks: precision, start ratio, colour and side effects.
