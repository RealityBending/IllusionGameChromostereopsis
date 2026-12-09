// Task B, monocular vernier alignment: the runtime. Uses VERNIER_DESIGN (design.js), common.js and
// the calibration (VisualAngle). Called from experiment.js as Vernier.run(...).

const Vernier = (() => {
    const EYE_KEYS = { ArrowLeft: "left", ArrowRight: "right" }

    // Draw the two bars. `delta` = x(moving, lower bar) - x(fixed, upper bar), arcmin. The canvas
    // has been fitted to the window (device pixels) at the start of the setting.
    function draw(canvas, colors, background, trial, delta) {
        const width = canvas.width
        const height = canvas.height
        const bar = VERNIER_DESIGN.bar
        const w = VisualAngle.arcminToDevicePx(bar.width_arcmin)
        const L = Math.round(VisualAngle.arcminToDevicePx(bar.length_arcmin))
        const g = Math.round(VisualAngle.arcminToDevicePx(bar.gap_arcmin))
        const cx = width / 2 + VisualAngle.arcminToDevicePx(trial.jitter_arcmin)
        const cy = Math.round(height / 2)
        const xMoving = cx + VisualAngle.arcminToDevicePx(delta)
        const top = trial.top_color
        const bottom = top === "red" ? "blue" : "red"
        const topY0 = cy - Math.ceil(g / 2) - L
        const botY0 = cy + Math.floor(g / 2)
        paintShapes(canvas.getContext("2d"), width, height, background, [
            rectShape(cx - w / 2, topY0, cx + w / 2, topY0 + L, colors[top]),
            rectShape(xMoving - w / 2, botY0, xMoving + w / 2, botY0 + L, colors[bottom]),
        ])
    }

    function eyeText(eye) {
        return "<b>" + eye.toUpperCase() + "</b>"
    }

    // `show(id)` switches screens; `record(entry)` logs and stages a setting
    async function run(show, record) {
        const trials = makeVernierTrials(VERNIER_DESIGN)
        const base = equiluminantColors()
        const backgrounds = { black: [0, 0, 0], magenta: addLights(base.red, base.blue) }
        const screen = document.getElementById("screen-vernier")
        const canvas = document.getElementById("vernier-canvas")
        const prompt = document.getElementById("vernier-prompt")
        const progress = document.getElementById("vernier-progress")
        const hint = document.getElementById("vernier-hint")
        const step = VERNIER_DESIGN.step_arcmin
        const coarse = VERNIER_DESIGN.step_coarse_arcmin

        show("screen-vernier")
        let block = 0
        for (const trial of trials) {
            const background = backgrounds[trial.background]
            screen.style.background = "rgb(" + background.join(",") + ")"
            canvas.style.visibility = "hidden"
            prompt.style.display = "block"
            progress.textContent = "Task 2: " + trial.trial + " of " + trials.length

            // A new background: let the eyes adapt to it while the participant reads
            if (trial.block !== block) {
                const first = block === 0
                block = trial.block
                if (!first) {
                    prompt.innerHTML =
                        "<p>The background colour has changed. Same task: line up the two bars.</p>" +
                        "<p>Press <span class='key'>space</span> to continue.</p>"
                    await sleep(300)
                    await waitForKey(["Space"])
                }
            }
            prompt.innerHTML =
                "<p>Cover your " + eyeText(trial.eye_covered) + " eye with your hand, and keep it covered until the bars are lined up.</p>" +
                "<p>Press <span class='key'>space</span> when ready.</p>"
            await waitForKey(["Space"])

            // Adjust
            let delta = trial.start_offset_arcmin
            prompt.style.display = "none"
            fitCanvasToWindow(canvas)
            draw(canvas, base, background, trial, delta)
            canvas.style.visibility = "visible"
            hint.style.display = "block"
            const onset = await nextPaint()
            const result = await adjust({
                increase: "ArrowRight",
                decrease: "ArrowLeft",
                onStep: (direction, isCoarse) => {
                    delta += direction * (isCoarse ? coarse : step)
                    draw(canvas, base, background, trial, delta)
                },
            })
            canvas.style.visibility = "hidden"
            hint.style.display = "none"

            // Which eye was covered (a check that the instruction was followed)
            prompt.style.display = "block"
            prompt.innerHTML =
                "<p>Which eye did you cover?</p><p><span class='key'>&larr;</span> left eye &nbsp; " +
                "<span class='key'>&rarr;</span> right eye</p>"
            const eye = await waitForKey(Object.keys(EYE_KEYS))

            const movingColor = trial.top_color === "red" ? "blue" : "red"
            const offset = movingColor === "red" ? delta : -delta
            record(Object.assign({ task: "vernier" }, trial, {
                moving_color: movingColor,
                eye_viewing: trial.eye_covered === "left" ? "right" : "left",
                eye_covered_reported: EYE_KEYS[eye.key],
                eye_check: EYE_KEYS[eye.key] === trial.eye_covered,
                delta_arcmin: round(delta, 3), // x(moving) - x(fixed)
                offset_arcmin: round(offset, 3), // x(red) - x(blue): the measure
                start_offset_red_arcmin: round(movingColor === "red" ? trial.start_offset_arcmin : -trial.start_offset_arcmin, 3),
                n_steps: result.n_steps,
                rt: round(result.time - onset),
                background_rgb: background,
                red_rgb: base.red,
                blue_rgb: base.blue,
                arcmin_per_device_px: round(VisualAngle.devicePxToArcmin(1), 4),
            }))
            prompt.innerHTML = ""
            await sleep(VERNIER_DESIGN.blank_ms)
        }
        screen.style.background = ""
    }

    return { run }
})()
