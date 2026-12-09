// Task C, size matching: the design. Loads after ../common.js.
//
// A red disc and a blue disc, solid and equiluminant, side by side on black with no surround. One is
// a fixed standard, the other adjustable; the participant adjusts it until both look the same size.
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
    separation_deg: 8, // centre to centre: even at 2x the standard, the two stay 3.5 deg apart
    // edge to edge
    step: 0.01, // per arrow press, as a proportion of the standard's diameter
    step_coarse: 0.05, // with Shift
    start_offset: [0.03, 0.2], // the adjustable disc starts this much larger or smaller (random sign)
    ratio_range: [0.5, 2], // limits of the adjustable disc, relative to the standard
    blank_ms: 500, // black screen after each setting, to let the afterimage fade
}

// Settings in order, random within each block:
// {trial, block, condition, setting, adjusted_color, adjusted_side, eye_covered, start_ratio}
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
                start_ratio: round(1 + randomSign() * randomUniform(...design.start_offset), 4),
            }, cell))
        })
    })
    trials.forEach((t, i) => (t.trial = i + 1))
    return trials
}
