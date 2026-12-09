# IllusionGameChromostereopsis

Chromostereopsis is the perception of depth between colours on a flat surface. For example, with
red and blue on black, most observers report red as nearer, although some report the reverse and
some no depth.

**Main question:** does chromostereopsis bias **size** judgements and, if so, in which direction and
under which stimulus conditions?

The study is framed as a **viability screening**: whether a size-based task could provide an
objective measure of chromostereopsis, as a possible first step towards paradigms such as the
Illusion Game. Criteria: [`AGENTS.md`](AGENTS.md#aim).

**Primary aim:** does the perceived depth from chromostereopsis carry over into size judgements
and, if so, in which direction?

**Secondary aim:** develop and evaluate an online method for measuring the effect of
chromostereopsis on size judgements.

**Limitation:** chromostereopsis depends partly on each observer's eye optics, so any effect on size
judgements may reflect optics as well as perception. The present design is unlikely to separate the
two; viability concerns the task as a measurement, not the mechanism. Details:
[`AGENTS.md`](AGENTS.md#limitation-optics-vs-perception).

## Pilots

| Pilot | Task | Status |
| ----- | ---- | ------ |
| 1 | [experiment/pilot1/](https://realitybendinglab.com/IllusionGameChromostereopsis/experiment/pilot1/) | Done, n = 15. [Write-up](analysis/pilot1/pilot_analysis.pdf). Frozen (git tag `pilot1`). |
| 2 | [experiment/pilot2/](experiment/pilot2/) | In design, not yet online. Desktop only: calibration, then tasks A (size), B (vernier), C (size matching), D (depth, optional). [Plan and predictions](experiment/pilot2/README.md). |

Add `?test` to a URL to try it without counting as data.

### Design by pilot

| | Pilot 1 | Pilot 2 |
| - | ------- | ------- |
| `difference` | 0.025 to 0.5 (5 levels) | 0.01 to 0.5 (6 levels) |
| `illusion_strength` | -1 to 1 in 0.5 steps (5) | -1 to 1 in thirds (7) |
| `equiluminant` | false, true | true |
| `gap` | 0, 0.02, 0.06 | 0.03 |
| `size` | 0.25, 0.5, 0.75 | 0.5 (depth task: 0.5, 1) |
| `dither_size` | 2, 4, 8 | 4 |
| `size_panel` | fill, "match" | fill |
| `density` | 0.5, 0.75, 1 | 0.5, 0.75, 1 (depth task: 1) |
| Left/right larger | balanced within each strength level | also within each difference size |
| Trials | 10 sets of 25 = 250 | 4 sets of 42 = 168 |
| Other tasks | none | Calibration (card + blind spot); B, monocular vernier alignment on black and magenta (16 settings); C, red/blue disc size matching, both eyes then one (8 + 8); D, depth slider, one disc at a time (24, optional) |
| Device | any, keyboard or touch | desktop or laptop, keyboard only |

What each parameter does: [`AGENTS.md`](AGENTS.md#the-parameters). More on each pilot's changes:
its `experiment/pilotN/README.md`.

## Layout

```
experiment/pilotN/   the task (HTML/JS), frozen once run; its README covers design, data, saving
                     (pilot 2: one subfolder and README per task: calibration/, taskA_size/,
                     taskB_vernier/, taskC_match/, taskD_depth/)
data/pilotN/manual/  sessions downloaded from the end screen, if any
data/pilotN/raw/     sessions from Zenodo (git-ignored): python data/download.py --pilot N
analysis/pilotN/     analysis.qmd (R)
```

**New pilot:** tag the current commit, copy the previous `experiment/pilotN/`, give it a new
DataPipe experiment (`DATAPIPE_EXPERIMENT` in `experiment.js`, `DEPOSITS` in `data/download.py`),
then add `data/` and `analysis/` folders.
