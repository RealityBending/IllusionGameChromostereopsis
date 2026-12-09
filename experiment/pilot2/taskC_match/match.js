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

    async function run(show, record) {
        const trials = makeMatchTrials(MATCH_DESIGN)
        const colors = equiluminantColors()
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
                ? "<p>Keep <b>both eyes open</b>.</p><p>Press <span class='key'>space</span> when ready.</p>"
                : "<p>Cover your <b>" + trial.eye_covered.toUpperCase() + "</b> eye with your hand, and keep it covered until the circles match.</p>" +
                  "<p>Press <span class='key'>space</span> when ready.</p>"
            await waitForKey(["Space"])

            let ratio = trial.start_ratio
            prompt.style.display = "none"
            fitCanvasToWindow(canvas)
            draw(canvas, colors, trial, ratio)
            canvas.style.visibility = "visible"
            hint.style.display = "block"
            const onset = await nextPaint()
            const result = await adjust({
                increase: "ArrowUp",
                decrease: "ArrowDown",
                onStep: (direction, coarse) => {
                    ratio += direction * (coarse ? d.step_coarse : d.step)
                    ratio = Math.min(d.ratio_range[1], Math.max(d.ratio_range[0], ratio))
                    draw(canvas, colors, trial, ratio)
                },
            })
            canvas.style.visibility = "hidden"
            hint.style.display = "none"

            let reported = null
            if (trial.condition === "monocular") {
                prompt.style.display = "block"
                prompt.innerHTML =
                    "<p>Which eye did you cover?</p><p><span class='key'>&larr;</span> left eye &nbsp; " +
                    "<span class='key'>&rarr;</span> right eye</p>"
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
                n_steps: result.n_steps,
                rt: round(result.time - onset),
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
