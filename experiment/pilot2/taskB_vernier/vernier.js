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
        // Where the cues go, in CSS px: below the moving bar's lower end
        const dpr = window.devicePixelRatio || 1
        return { x: xMoving / dpr, y: (botY0 + L + VisualAngle.arcminToDevicePx(VERNIER_DESIGN.cue_gap_arcmin)) / dpr }
    }

    function eyeText(eye) {
        return "<b>" + eye.toUpperCase() + "</b>"
    }

    // "Which eye did you cover?" (text only)
    const EYE_QUESTION =
        "<p>Which eye did you cover?</p><p><span class='key'>&larr;</span> left eye &nbsp; " +
        "<span class='key'>&rarr;</span> right eye</p>"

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
            screen.classList.toggle("on-magenta", trial.background === "magenta") // white slider (index.html)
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
                coveredEyesOnly(trial.eye_covered, 160) +
                "<p>Cover your " + eyeText(trial.eye_covered) + " eye with your hand, and keep it covered until the bars are lined up.</p>" +
                "<p>Press <span class='key'>space</span> when ready.</p>"
            await waitForKey(["Space"])

            // Adjust. The slider spans `slider_span_arcmin` of `delta`, with 0 at `slider_zero` of its
            // length (random per setting)
            let delta = trial.start_offset_arcmin
            const span = VERNIER_DESIGN.slider_span_arcmin
            const range = [-trial.slider_zero * span, (1 - trial.slider_zero) * span]
            prompt.style.display = "none"
            fitCanvasToWindow(canvas)
            let at = draw(canvas, base, background, trial, delta)
            canvas.style.visibility = "visible"
            hint.style.display = "block"
            const cue = makeCue(screen)
            const onset = await nextPaint()
            cue.show("&#9650;", at.x, at.y, VERNIER_DESIGN.cue_onset_ms) // points up at the bar that moves
            const result = await sliderAdjust({
                parent: screen,
                range: range,
                value: delta,
                step: step,
                stepCoarse: coarse,
                onFirstInput: () => cue.hide(),
                onChange: (value, direction) => {
                    delta = value
                    at = draw(canvas, base, background, trial, delta)
                    cue.show(direction > 0 ? "&#10230;" : "&#10229;", at.x, at.y, VERNIER_DESIGN.cue_move_ms)
                },
            })
            cue.remove()
            canvas.style.visibility = "hidden"
            hint.style.display = "none"

            // Which eye was covered (a check that the instruction was followed)
            prompt.style.display = "block"
            prompt.innerHTML = EYE_QUESTION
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
                slider_range_arcmin: range.map((v) => round(v, 3)), // of delta_arcmin
                rt: round(result.time - onset),
                rt_first_input: result.first_input_time === null ? null : round(result.first_input_time - onset),
                n_changes: result.n_changes,
                n_key_steps: result.n_key_steps,
                n_drags: result.n_drags,
                n_reversals: result.n_reversals,
                path_length_arcmin: result.path_length,
                n_refused: result.refused.length,
                trajectory: result.trajectory, // [ms from the slider appearing, delta_arcmin, "d" drag / "k" key]
                background_rgb: background,
                red_rgb: base.red,
                blue_rgb: base.blue,
                arcmin_per_device_px: round(VisualAngle.devicePxToArcmin(1), 4),
            }))
            prompt.innerHTML = ""
            await sleep(VERNIER_DESIGN.blank_ms)
        }
        screen.style.background = ""
        screen.classList.remove("on-magenta")
    }

    return { run }
})()
