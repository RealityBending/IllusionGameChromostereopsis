// Task C, size matching: the runtime. Uses MATCH_DESIGN (design.js), common.js and the calibration
// (VisualAngle). Called from experiment.js as Match.run(...).

const Match = (() => {
    const EYE_KEYS = { ArrowLeft: "left", ArrowRight: "right" }
    const BLACK = [0, 0, 0]

    // Draw both discs; `ratio` = adjustable diameter / standard diameter
    function draw(canvas, colors, trial, ratio) {
        const width = canvas.width
        const height = canvas.height
        const d = MATCH_DESIGN
        const half = VisualAngle.degToDevicePx(d.separation_deg) / 2
        const rStandard = VisualAngle.degToDevicePx(d.standard_deg) / 2
        const rAdjusted = VisualAngle.degToDevicePx(d.standard_deg * ratio) / 2
        const other = trial.adjusted_color === "red" ? "blue" : "red"
        const xAdjusted = width / 2 + (trial.adjusted_side === "left" ? -half : half)
        const xStandard = width / 2 + (trial.adjusted_side === "left" ? half : -half)
        const cy = height / 2
        paintShapes(canvas.getContext("2d"), width, height, BLACK, [
            discShape(xAdjusted, cy, rAdjusted, colors[trial.adjusted_color]),
            discShape(xStandard, cy, rStandard, colors[other]),
        ])
    }

    // Where the cues go, in CSS px: below the adjustable disc, clear of the largest disc the slider
    // allows (`maxRatio`)
    function cuePosition(canvas, trial, maxRatio) {
        const d = MATCH_DESIGN
        const dpr = window.devicePixelRatio || 1
        const half = VisualAngle.degToDevicePx(d.separation_deg) / 2
        const x = canvas.width / 2 + (trial.adjusted_side === "left" ? -half : half)
        const y = canvas.height / 2 + VisualAngle.degToDevicePx(d.standard_deg * maxRatio + 2 * d.cue_gap_deg) / 2
        return { x: x / dpr, y: y / dpr }
    }

    // "Which eye did you cover?" (text only, as in task B)
    const EYE_QUESTION =
        "<p>Which eye did you cover?</p><p><span class='key'>&larr;</span> left eye &nbsp; " +
        "<span class='key'>&rarr;</span> right eye</p>"

    async function run(show, record) {
        const trials = makeMatchTrials(MATCH_DESIGN)
        const colors = equiluminantColors()
        const screen = document.getElementById("screen-match")
        const canvas = document.getElementById("match-canvas")
        const prompt = document.getElementById("match-prompt")
        const progress = document.getElementById("match-progress")
        const hint = document.getElementById("match-hint")
        const d = MATCH_DESIGN

        show("screen-match")
        let block = 0
        for (const trial of trials) {
            canvas.style.visibility = "hidden"
            prompt.style.display = "block"
            progress.textContent = "Task 3: " + trial.trial + " of " + trials.length
            // Announce the switch to one eye; the binocular block needs no announcement, as each
            // setting's own prompt says to keep both eyes open
            if (trial.block !== block) {
                block = trial.block
                if (trial.condition === "monocular") {
                    prompt.innerHTML =
                        "<p>For the last " + trials.filter((t) => t.block === block).length + ", you will cover <b>one eye</b> with your hand.</p>" +
                        "<p>Press <span class='key'>space</span> to continue.</p>"
                    await sleep(300)
                    await waitForKey(["Space"])
                }
            }
            prompt.innerHTML = trial.condition === "binocular"
                ? eyesOnly("none", 160) + "<p>Keep <b>both eyes open</b>.</p><p>Press <span class='key'>space</span> when ready.</p>"
                : eyesOnly(trial.eye_covered, 160) +
                  "<p>Cover your <b>" + trial.eye_covered.toUpperCase() + "</b> eye with your hand, and keep it covered until the circles match.</p>" +
                  "<p>Press <span class='key'>space</span> when ready.</p>"
            await waitForKey(["Space"])

            // Adjust, on the log of the ratio. The slider spans `slider_span_log`, with the match at
            // `slider_zero` of its length (random per setting)
            let ratio = trial.start_ratio
            const range = [-trial.slider_zero * d.slider_span_log, (1 - trial.slider_zero) * d.slider_span_log]
            prompt.style.display = "none"
            fitCanvasToWindow(canvas)
            draw(canvas, colors, trial, ratio)
            canvas.style.visibility = "visible"
            hint.style.display = "block"
            const at = cuePosition(canvas, trial, Math.exp(range[1]))
            const cue = makeCue(screen)
            const onset = await nextPaint()
            cue.show("&#9650;", at.x, at.y, d.cue_onset_ms) // points up at the disc that changes
            const result = await sliderAdjust({
                parent: screen,
                range: range,
                value: Math.log(ratio),
                step: d.step_log,
                stepCoarse: d.step_coarse_log,
                increase: ["ArrowRight", "ArrowUp"],
                decrease: ["ArrowLeft", "ArrowDown"],
                digits: 5,
                onFirstInput: () => cue.hide(),
                onChange: (value, direction) => {
                    ratio = Math.exp(value)
                    draw(canvas, colors, trial, ratio)
                    // Out (larger) or in (smaller)
                    cue.show(direction > 0 ? "&#10229;&nbsp;&#10230;" : "&#10230;&nbsp;&#10229;", at.x, at.y, d.cue_move_ms)
                },
                // Far from a match: not accepted
                check: (value) =>
                    Math.exp(Math.abs(value)) - 1 > d.max_confirm_diff
                        ? "Are you sure the two circles are the same size? Try to adjust it further."
                        : null,
            })
            cue.remove()
            canvas.style.visibility = "hidden"
            hint.style.display = "none"

            let reported = null
            if (trial.condition === "monocular") {
                prompt.style.display = "block"
                prompt.innerHTML = EYE_QUESTION
                reported = EYE_KEYS[(await waitForKey(Object.keys(EYE_KEYS))).key]
            }

            record(Object.assign({ task: "match" }, trial, {
                standard_color: trial.adjusted_color === "red" ? "blue" : "red",
                eye_covered_reported: reported,
                eye_check: reported === null ? null : reported === trial.eye_covered,
                ratio: round(ratio, 4), // adjustable / standard diameter
                red_blue_ratio: round(trial.adjusted_color === "red" ? ratio : 1 / ratio, 4), // the measure
                standard_deg: d.standard_deg,
                adjusted_deg: round(d.standard_deg * ratio, 4),
                separation_deg: d.separation_deg,
                slider_range_ratio: range.map((v) => round(Math.exp(v), 4)), // of `ratio`
                rt: round(result.time - onset),
                rt_first_input: result.first_input_time === null ? null : round(result.first_input_time - onset),
                n_changes: result.n_changes,
                n_key_steps: result.n_key_steps,
                n_drags: result.n_drags,
                n_reversals: result.n_reversals,
                path_length_log: result.path_length, // total slider travel, in log ratio
                n_refused: result.refused.length, // Enter refused: discs too different, or not adjusted yet
                refused: result.refused, // each: {time, value (log ratio), message}
                // Every change: [ms from the slider appearing, log(ratio), "d" drag / "k" key]
                trajectory: result.trajectory,
                red_rgb: colors.red,
                blue_rgb: colors.blue,
                standard_diameter_device_px: round(VisualAngle.degToDevicePx(d.standard_deg), 3),
            }))
            prompt.style.display = "block"
            prompt.innerHTML = ""
            await sleep(d.blank_ms)
        }
    }

    return { run }
})()
