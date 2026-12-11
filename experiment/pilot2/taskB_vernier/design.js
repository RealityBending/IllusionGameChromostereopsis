// Task B, monocular vernier alignment: the design. Loads after ../common.js.
//
// A thin red bar above a thin blue bar (vertical, end to end, a small gap between them). One eye is
// covered by hand; the participant moves the lower bar with a slider until the two look
// aligned. With one eye, the setting at which they look aligned measures that eye's transverse
// chromatic aberration (TCA): the horizontal offset between the red and the blue retinal images. The
// difference between the eyes is the optical predictor of chromostereopsis.
//
// Two backgrounds, blocked: black, then magenta (the equiluminant red and blue lights added
// together; common.js > addLights). On magenta the optical model predicts each eye's offset to
// reverse in sign (Winn et al.): a red bar there is the background minus its blue light. A reversal
// is the check that a participant's settings reflect TCA rather than response habits or noise. Its
// size may differ, as the pupil constricts on the brighter background. Black comes first, so the
// main measure is not affected by having seen magenta.
//
// Offsets are logged in arcmin as `offset_arcmin` = x(red bar) - x(blue bar) at the setting
// (positive = red to the right of blue), whichever bar moved.

const VERNIER_DESIGN = {
    backgrounds: ["black", "magenta"], // one block each, in this order
    n_per_eye: 4, // settings per eye per background (16 in all).
    // Eyes alternate (first eye random per participant). Keep it even, so that each eye sees each
    // bar on top equally often
    // Which bar is on top swaps halfway through each block (which first: random per participant).
    // The lower bar is the one that moves.

    bar: {
        length_arcmin: 180, // 3 deg
        width_arcmin: 12,
        gap_arcmin: 8, // vertical gap between the two bars' ends
    },
    // Adjusted with a slider (common.js > sliderAdjust), positions drawn sub-pixel (edges mixed in
    // linear light). The slider spans `slider_span_arcmin` of offsets; where alignment (offset 0)
    // falls on it is random on each setting, between `slider_zero` of its length, so the handle's
    // position does not give the answer away. The arrow keys nudge it.
    slider_span_arcmin: 40,
    slider_zero: [0.3, 0.7],
    step_arcmin: 0.25, // per arrow-key nudge
    step_coarse_arcmin: 2, // with Shift
    start_offset_arcmin: [2, 10], // |starting offset| of the moving bar, random sign (stays within
    // the slider: its ends are at least 0.3 x 40 = 12 arcmin from alignment)
    // Cues, below the lower (moving) bar, away from where the bars meet: a pointer at its onset,
    // until the first change or `cue_onset_ms`; then a faint arrow for `cue_move_ms` after each
    // change, showing which way the bar moved
    cue_gap_arcmin: 40, // from the bar's lower end
    cue_onset_ms: 1000,
    cue_move_ms: 300,
    jitter_arcmin: 30, // the pair is shifted at random horizontally by up to this, so the screen
    // (edges, pixels) cannot serve as a reference
    blank_ms: 400, // background only, between a setting and the next prompt
}

// Settings in order: {block, background, setting, eye_covered, top_color, start_offset_arcmin,
// slider_zero, jitter_arcmin}
function makeVernierTrials(design) {
    const firstEye = Math.random() < 0.5 ? "left" : "right"
    const otherEye = firstEye === "left" ? "right" : "left"
    const firstTop = Math.random() < 0.5 ? "red" : "blue"
    const otherTop = firstTop === "red" ? "blue" : "red"
    const perBlock = 2 * design.n_per_eye
    const trials = []
    design.backgrounds.forEach((background, b) => {
        for (let i = 0; i < perBlock; i++) {
            trials.push({
                block: b + 1,
                background: background,
                setting: i + 1,
                eye_covered: i % 2 === 0 ? firstEye : otherEye,
                top_color: i < perBlock / 2 ? firstTop : otherTop,
                start_offset_arcmin: round(randomSign() * randomUniform(...design.start_offset_arcmin), 3),
                slider_zero: round(randomUniform(...design.slider_zero), 3),
                jitter_arcmin: round(randomUniform(-design.jitter_arcmin, design.jitter_arcmin), 3),
            })
        }
    })
    trials.forEach((t, i) => (t.trial = i + 1))
    return trials
}
