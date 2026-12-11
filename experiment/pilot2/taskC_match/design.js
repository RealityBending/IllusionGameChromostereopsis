// Task C, size matching: the design. Loads after ../common.js.
//
// A red disc and a blue disc, solid and equiluminant, side by side on black with no surround. One is
// a fixed standard, the other adjustable; the participant adjusts it with a slider until both look
// the same size.
// Plain discs with no surround: simpler than task A's stimulus and independent of it, so that C's
// bias can be compared with A's without sharing A's surround effects.
//
// Two blocks of 8: binocular (both eyes, as in task A), the red/blue size bias compared with A's;
// then monocular (one eye covered, alternating), which has no stereo depth. Binocular minus monocular is
// the stereo part of the bias: predicted from the optics at ~0.2%, below the task's precision, and
// measured to find out whether it is detectable online.
//
// The measure, `red_blue_ratio`, is the diameter of the red disc over that of the blue disc at the
// match point (> 1 = red set larger to look equal, i.e. red looked smaller).

const MATCH_DESIGN = {
    blocks: ["binocular", "monocular"], // in this order
    n_reps: 2, // per adjusted colour (red, blue) x its side (left, right): 8 settings per block
    standard_deg: 3, // diameter of the standard disc
    separation_deg: 8, // centre to centre: even at the slider's largest (2.2x the standard), the two
    // stay over 3 deg apart edge to edge
    // Adjusted with a slider (common.js > sliderAdjust) on the log of `ratio` (adjustable / standard
    // diameter), so that a given slider movement is the same proportional change at any size. The
    // slider spans `slider_span_log` (1.2 = a 3.3-fold range of diameters); where the match (ratio 1)
    // falls on it is random on each setting, between `slider_zero` of its length, so the handle's
    // position does not give the answer away. The arrow keys nudge it.
    slider_span_log: 1.2,
    slider_zero: [0.35, 0.65], // so the ends are 0.42 or more (ratio 0.66 or 1.52) from the match
    step_log: 0.01, // per arrow-key nudge: about 1% of the diameter
    step_coarse_log: 0.05, // with Shift
    // The adjustable disc starts far off, so that simply confirming at once is not an option: this
    // much larger (ratio 1 + x) or smaller (1 / (1 + x)), random sign
    start_offset: [0.25, 0.5],
    // Enter is refused (with a message, logged) while the two diameters differ by more than this
    // proportion: far beyond the expected bias (~1.5%) and per-setting noise (~4%), so it should only
    // catch settings that were not made in earnest. Keep it below `start_offset`'s minimum, so that
    // confirming the starting size at once is always refused
    max_confirm_diff: 0.24,
    // Cues, below the adjustable disc, clear of it at any size the slider allows: a pointer at its
    // onset, until the first change or `cue_onset_ms`; then faint arrows for `cue_move_ms` after each
    // change, pointing out (larger) or in (smaller)
    cue_gap_deg: 0.6, // below the largest possible disc
    cue_onset_ms: 1000,
    cue_move_ms: 300,
    blank_ms: 500, // black screen after each setting, to let the afterimage fade
}

// Settings in order, random within each block:
// {trial, block, condition, setting, adjusted_color, adjusted_side, eye_covered, start_ratio,
// slider_zero}
function makeMatchTrials(design) {
    const firstEye = Math.random() < 0.5 ? "left" : "right"
    const otherEye = firstEye === "left" ? "right" : "left"
    const trials = []
    design.blocks.forEach((condition, b) => {
        const cells = []
        for (const color of ["red", "blue"]) {
            for (const side of ["left", "right"]) {
                for (let r = 0; r < design.n_reps; r++) cells.push({ adjusted_color: color, adjusted_side: side })
            }
        }
        shuffle(cells).forEach((cell, i) => {
            trials.push(Object.assign({
                block: b + 1,
                condition: condition,
                setting: i + 1,
                eye_covered: condition === "monocular" ? (i % 2 === 0 ? firstEye : otherEye) : "none",
                start_ratio: round((1 + randomUniform(...design.start_offset)) ** randomSign(), 4),
                slider_zero: round(randomUniform(...design.slider_zero), 3),
            }, cell))
        })
    })
    trials.forEach((t, i) => (t.trial = i + 1))
    return trials
}
