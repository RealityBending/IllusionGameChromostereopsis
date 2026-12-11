# Chromostereopsis pilot 2

**In design**, not yet online ([Before collecting](#before-collecting)).

Plain HTML/JS. Open `index.html` locally, or online (once pushed to `main`):

| Test | Link |
| ---- | ---- |
| Full session | [`index.html?test`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/index.html?test) |
| Calibration, then A onwards | [`?task=A`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/index.html?task=A) |
| A onwards | [`?task=A&calib=skip`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/index.html?task=A&calib=skip) |
| B onwards | [`?task=B&calib=skip`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/index.html?task=B&calib=skip) |
| C onwards | [`?task=C&calib=skip`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/index.html?task=C&calib=skip) |
| D | [`?task=D&calib=skip`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/index.html?task=D&calib=skip) |
| A stimuli | [`taskA_size/stimuli.html`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/taskA_size/stimuli.html) |
| D stimuli | [`taskD_depth/stimuli.html`](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot2/taskD_depth/stimuli.html) |

`?task=` skips consent and demographics and starts at that task, then carries on to the end (close
the tab to stop). `?calib=skip` uses nominal values (96 dpi, 60 cm) instead of the calibration.
All of these are saved as test runs.

## Aim

**Can these tasks run online and make sense to participants?** For each task: does it run on
participants' own setups, is it understood, how long does it take, how precise is it per person,
and does it pass its own checks. Results bear on the main study's questions (below) only as a
first indication.

## What the tasks are for (main study)

A is the outcome: does it show a red/blue size bias? B, C and D interpret it:

- **Does A follow B** (optically predicted depth direction)?
- **Does A follow C** (plain-disc size match)?
- **Does A follow D** (subjective depth assessment using a similar stimulus design)?

B and D also check each other: do people report the depth their optics predict?

**Caveat:** ~0.6 arcmin disparities imply ~1 mm of depth at 66 cm, so size constancy predicts only
~0.2% size change. A bias that does follow B would point to more than disparity-driven size
constancy.

## Tasks

- **Calibration:** arcmin per pixel for B; fixes C's disc size in visual angle.
- **A, size:** the task under test (Illusion Game style).
- **B, vernier:** each person's optically predicted depth direction (red-nearer, blue-nearer or
  unclassified). Optics, not perception; validated by the magenta reversal.
- **C, size match:** the same bias with a simpler stimulus and a different method (8 settings with
  both eyes; per-person precision ~1.5%, close to A's effect size). Then 8 with one eye: both eyes
  minus one is the stereo part, expected (~0.2%) to be below precision.
- **D, depth:** subjective rating of the direction and strength of the depth seen, on A's stimulus;
  figure-ground and expectation feed in.

## Session

Desktop or laptop with a keyboard; about 20 minutes in one timed test run (an informed tester), so
likely 22-25 for first-timers. Participants see the
tasks as 1-4.

| Task | What | Settings | README |
| ---- | ---- | -------- | ------ |
| Calibration | Card match on a slider (screen scale), blind spot (distance) | 1 + 5 sweeps | [`calibration/`](calibration/README.md) |
| A, size | Which disc is larger? (2AFC) | 168 | [`taskA_size/`](taskA_size/README.md) |
| B, vernier | Align red and blue bars on a slider, one eye, on black and magenta | 16 | [`taskB_vernier/`](taskB_vernier/README.md) |
| C, size match | Match a red and a blue disc on a slider, both eyes then one | 8 + 8 | [`taskC_match/`](taskC_match/README.md) |
| D, depth | How much closer or further away the circle seems than its surround, on a slider | 24 | [`taskD_depth/`](taskD_depth/README.md) |

Flow: device check > consent (set-up: card, arm's length, zoom 100%, lights on) > demographics >
calibration > A > B > C > D > end screen. The end screen shows A's accuracy and RT and a D summary,
saves the whole session (all tasks) to Zenodo, and offers a download; participants from a
recruitment platform get a return button with the completion code, or the "no card" code if they
stopped at the card step. A comes first so size is judged before participants know the study is about colour and
depth.

**Desktop only**: steadier viewing distance, finer resolution, a keyboard for task A and a mouse (or
trackpad) for the sliders. Recruit with a desktop filter. The task stops on touch-only devices or
screens under 1000 px, and asks for a wider window if needed.

## Adjustment (card match, B, C)

- **Slider**, dragged with the mouse; the arrow keys nudge it for fine-tuning (`common.js >
  sliderAdjust`). Enter or the slider's button confirms.
- In B and C, where the match lies on the slider is **random on each setting**, so the handle's
  position (e.g. the middle) does not give the answer away.
- Every change is logged (`trajectory`: time, value, drag or key), with summaries: number of changes,
  reversals of direction, total travel, time to the first change. Speed and back-and-forths can be
  derived from the trajectory.
- **Cues** (B, C), placed *below* the adjustable bar or disc, never on it: a pointer at onset, removed
  at the first change or after 1 s, shows which object will change; then a faint arrow for 0.3 s after
  each change shows which way it moved (out = larger, in = smaller in C). Nothing is drawn on or next
  to the shapes being judged, so the cues should not interact with the illusion.
- **Eye diagrams** (blind spot, B, C), head-free: the participant's two eyes (their left on the
  left), each open, closed (blind spot) or under a plain grey rectangle (B, C's one-eye block),
  labelled. In the instructions, with a screen and the open eye's dashed line of sight to it (the
  blind spot's shows the square and dot; B's and C's no stimulus); before each setting, the eyes
  only. "Which eye did you cover?" is text only.

## Files

| File | What |
| ---- | ---- |
| `stimulus.js` | Pyllusion port (A and D stimuli); re-renders a trial from its `Seed` |
| `common.js` | Helpers: randomisation, keys, adjustment slider, cues, eye-cover figures, visual angle, colours, sub-pixel drawing |
| `calibration/calibration.js` | Calibration |
| `taskA_size/design.js` | A's design, plus stimulus settings shared with D |
| `taskB_vernier/`, `taskC_match/` | `design.js` (settings, trial list) and runtime |
| `taskD_depth/design.js` | D's design and trial order |
| `experiment.js` | Flow, tasks A and D, data, saving |
| `index.html` | Page and instructions |
| `vendor/datapipe-client.js` | DataPipe client (only third-party file) |

## Visual angle and colours

- B and C are drawn in visual angle from the calibration, at device-pixel resolution. A and D keep
  pilot 1's window-fitted canvas (comparable with pilot 1); the calibration is logged.
- All tasks use the same **equiluminant red and blue** (red scaled to blue's luminance in linear
  light): sRGB (158, 0, 0) and (0, 0, 255).
- B's **magenta** is red + blue light *added*, (158, 0, 255), not a 50/50 mix: only the sum
  reverses the optical prediction. It looks purple because the red is dimmed.

## Feasibility checks

- **Calibration:** share of plausible card matches and blind-spot distances.
- **A:** accuracy by difference (is 0.01 above chance?); per-person bias precision.
- **B:** share passing the magenta reversal (both eyes); share classifiable as red- or
  blue-nearer.
- **C:** per-person precision (expected ~1.5%); is the stereo part (both eyes minus one) detectable?
- **D:** within-person consistency.
- **All:** duration, drop-outs (including "no card"), wrong covered eye, participant comments.

## Decision rules

- B: an eye whose black offset is near zero (e.g. |z| < 2) cannot show a reversal and is
  unclassified, not a failure. Fails only if an eye with a clear black offset does not reverse on
  magenta; failures are left out of the B comparisons.
- B and C settings with a wrong reported covered eye are dropped.
- People whose bias is within noise are inconclusive, not failures.
- A disagreement between A and C may come from A's surround, the method or noise.
- Implausible calibrations are kept; arcmin analyses are repeated without them.

## Shared settings (A and D)

| Fixed | Value |
| ----- | ----- |
| `equiluminant` | true |
| `gap` | 0.03 (pilot 1: 0, 0.02, 0.06) |
| `size` | 0.5 (D: 0.5, 1) |
| `dither_size` | 4 px |
| `size_panel` | fill |
| `outline` | 0 |

## Data

One JSON per session: `session` (ids, times, device, `test`, `start_task`, `stopped`, `recruitment`:
`ids`, `completion`),
`demographics`, `calibration`, `design` (`size`, `calibration`, `vernier`, `match`, `depth`),
`size_trials`, `vernier_trials`, `match_trials`, `depth_trials`. Fields: each task's README. CSV:
all tasks in one table.

## Saving

DataPipe to Zenodo as `[test_]chromostereopsis_pilot2_<start, UTC>_<id>.json`; abandoned sessions
leave a `.partial.json`; "no card" stops are saved too. Fetch with
`python data/download.py --pilot 2`. Client vendored: `datapipe-client@0.2.0`, sha256
`b2af030b77d8ccc6619582691dd94022b8d388230186b1a24cc736939774310c`.

## Before collecting

- **Study description**: state clearly that participants need a **bank card (or any card
  that size, e.g. a driving licence)** and a **desktop or laptop with a keyboard**, and that the study
  ends early without a card. Filter on desktop devices.
- **Recruitment platform** (if used): fill in `RECRUITMENT` in `experiment.js` (id parameters,
  completion link, completion and "no card" codes); decide the payment for the "no card" exit and
  check the platform's policy on early exits.
- **Participant ids** from the platform are logged (`session.recruitment`): if the Zenodo deposit is
  public, restrict it or strip the ids before publishing.
- Choose the gap and check strength 0 at density 0.5 in [`stimuli.html`](taskA_size/stimuli.html).
- Time runs by naive testers; if too long, trim A first (`n_sets`, even), then B (`n_per_eye`, even).
- Check B's fine steps and the calibration on a retina and a standard screen.
- DataPipe experiment and Zenodo deposit (`DATAPIPE_EXPERIMENT`, `DEPOSITS[2]`).
- Live link here and in the main README; `analysis/pilot2/analysis.qmd` (a test-run report and
  single-session script are there already).

## Saved for later

Magenta in A, C, D; coloured outline and sparse dither; confidence ratings in A; surround versions
of C; per-participant equiluminance. A **comparison task** for depth: two versions of the stimulus side
by side (e.g. different dither), "which gives the stronger depth?" (AGENTS.md > Options considered).

## Caveats

Calibration error (~3 cm in lab validation) and movement after it; covering an eye is only
self-reported; A's retinal size varies; screens and lighting are not controlled.
