// Experiment runtime: the session's flow, tasks A and D, data logging, saving and export. Tasks B
// and C run from their own folders (taskB_vernier/vernier.js, taskC_match/match.js), the calibration
// from calibration/calibration.js; helpers are in common.js. No dependencies.
//
// Session: device check (silent unless it fails) > consent > demographics > calibration > A (size, 2AFC) > B (vernier) >
// C (size matching) > D (depth slider) > end. Participants see the tasks numbered 1 to 4.
// Desktop and laptop only: task A with the arrow keys; the card match, B, C and D with sliders (the
// arrow keys nudge the card, B and C sliders).

const Experiment = (() => {
    // --- Data log -------------------------------------------------------------------------------
    // One JSON container for the whole session. Each trial or setting is logged as its own object.
    // Random participant id (8 alphanumeric characters) plus the session's date and time, both as an
    // ISO timestamp (UTC) and as the participant's local date/time with their timezone
    function randomId(n = 8) {
        const alphabet = "abcdefghijkmnpqrstuvwxyz23456789"
        const bytes = new Uint8Array(n)
        ;(window.crypto || {}).getRandomValues ? crypto.getRandomValues(bytes) : bytes.forEach((_, i) => (bytes[i] = Math.random() * 256))
        return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")
    }
    const started = new Date()
    const pad = (n) => String(n).padStart(2, "0")
    const log = {
        session: {
            pilot: 2, // which version of the task produced this file (experiment/pilot2/)
            participant_id: randomId(),
            start_time: started.toISOString(),
            date: started.getFullYear() + "-" + pad(started.getMonth() + 1) + "-" + pad(started.getDate()),
            time: pad(started.getHours()) + ":" + pad(started.getMinutes()) + ":" + pad(started.getSeconds()),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
        },
        demographics: {},
        calibration: null,
        design: null,
        size_trials: [], // task A
        vernier_trials: [], // task B
        match_trials: [], // task C
        depth_trials: [], // task D
    }
    let sizeTrials = []
    let depthTrials = []
    let canvasSize = { width: 800, height: 600 }

    // A test run (`?test` in the URL, or the page opened from disk or a local server) is saved like
    // any other, but under a name starting `test_` and with `test: true` in the session, so it can
    // be told apart from participants' data (data/download.py counts it separately).
    // `?task=B` (or A, C, D) skips consent and demographics and starts at that task; `?calib=skip`
    // replaces the calibration by nominal values (flagged). Both always count as a test run.
    const urlParams = new URLSearchParams(location.search)
    const TASKS = ["A", "B", "C", "D"]
    const startTask = TASKS.includes((urlParams.get("task") || "").toUpperCase()) ? urlParams.get("task").toUpperCase() : "A"
    const skipCalibration = urlParams.get("calib") === "skip"
    const isTest =
        urlParams.has("test") ||
        urlParams.has("task") ||
        skipCalibration ||
        location.protocol === "file:" ||
        ["localhost", "127.0.0.1", ""].includes(location.hostname)
    log.session.test = isTest
    log.session.start_task = startTask

    // --- Recruitment platform ------------------------------------------------------------------
    // Platform-neutral. A recruitment platform passes participant ids in the study link's URL
    // parameters; `id_params` names those to log (under `session.recruitment.ids`), so a file can be
    // matched to a submission (check whether the data deposit is public before collecting: README >
    // Before collecting). At the end, participants who arrived with the first of them are given a
    // button to `return_url`, with `{code}` replaced by the code for how the session ended:
    // `completed` for a full session, `no_card` for the "I don't have a card" exit.
    // TODO before collecting: fill in from the platform's study settings. Empty = no ids logged, no
    // return button (as now).
    const RECRUITMENT = {
        id_params: [], // e.g. the platform's participant, study and session id parameters
        return_url: "", // the platform's completion link, with {code} where the code goes
        codes: { completed: "", no_card: "" },
    }
    if (RECRUITMENT.id_params.length && urlParams.has(RECRUITMENT.id_params[0])) {
        log.session.recruitment = {
            ids: Object.fromEntries(RECRUITMENT.id_params.map((name) => [name, urlParams.get(name)])),
        }
    }

    // After saving: the button back to the platform, with the code for how the session ended. Without
    // a link or code (not yet set), the participant is asked to return to the platform themselves.
    function showRecruitmentReturn(stopped) {
        if (!log.session.recruitment) return
        const code = stopped === "no_card" ? RECRUITMENT.codes.no_card : RECRUITMENT.codes.completed
        const box = document.getElementById("recruitment-return")
        box.innerHTML = code && RECRUITMENT.return_url
            ? "<p><a class='button' href='" + RECRUITMENT.return_url.replace("{code}", encodeURIComponent(code)) +
              "'>Return to finish</a></p>"
            : "<p>Please return to the study website to finish.</p>"
        box.style.display = "block"
    }
    const runs = (task) => TASKS.indexOf(task) >= TASKS.indexOf(startTask)

    // --- Screens --------------------------------------------------------------------------------
    function show(id) {
        // A button keeps the focus after a click, and a later Enter or space would click it again
        document.activeElement?.blur?.()
        document.querySelectorAll(".screen").forEach((s) => (s.style.display = "none"))
        document.getElementById(id).style.display = "flex"
    }

    // A screen whose button (or Enter/space) continues
    async function showAndContinue(id, keys = ["Space"]) {
        show(id)
        await sleep(300) // so that the key that ended the previous screen cannot skip this one
        await waitForKey(keys)
    }

    // --- Device check: desktop or laptop ------------------------------------------------------------
    // Stops on touch-only devices (no fine pointer: phones, most tablets) and on screens under
    // MIN_WIDTH px wide, with a message. A window narrower than that on a large enough screen only has
    // to be enlarged. Otherwise nothing is shown. Task A needs a keyboard (arrow keys); the study
    // description asks for one.
    const MIN_WIDTH = 1000
    function deviceCheck() {
        const finePointer = window.matchMedia?.("(any-pointer: fine)").matches ?? true
        const touchOnly = !finePointer
        const smallScreen = Math.max(screen.width, screen.height) < MIN_WIDTH
        Object.assign(log.session, { fine_pointer: finePointer, touch_points: navigator.maxTouchPoints || 0 })
        const text = document.getElementById("gate-text")
        if (touchOnly || smallScreen) {
            log.session.gate = touchOnly ? "touch_only" : "small_screen"
            text.innerHTML =
                "<p>Sorry, this study only runs on a <b>desktop or laptop computer with a keyboard</b>.</p>" +
                "<p>Please come back on a computer. You can close this page.</p>"
            show("screen-gate")
            return new Promise(() => {}) // stops here
        }
        if (window.innerWidth >= MIN_WIDTH) return Promise.resolve()
        text.innerHTML = "<p>Your browser window is too narrow. Please make it larger (or maximise it) to continue.</p>"
        show("screen-gate")
        return new Promise((resolve) => {
            function onResize() {
                if (window.innerWidth < MIN_WIDTH) return
                window.removeEventListener("resize", onResize)
                resolve()
            }
            window.addEventListener("resize", onResize)
        })
    }

    // --- Task A canvas: fixed for the session, 4:3 like Pyllusion's 800x600, fitted to the viewport
    // (as in pilot 1, so retinal size varies with viewing distance; the calibration records it)
    function fitCanvas() {
        let h = Math.floor(Math.min(window.innerHeight * 0.85, (window.innerWidth * 0.96 * 3) / 4))
        // A window without usable dimensions (hidden tab, not yet laid out) falls back to Pyllusion's
        // default 800x600 rather than a zero-sized canvas, which cannot be drawn on
        if (!(h >= 120)) h = 600
        canvasSize = { width: Math.floor((h * 4) / 3), height: h }
        const canvas = document.getElementById("stimulus")
        canvas.width = canvasSize.width
        canvas.height = canvasSize.height
    }

    // --- Demographics ---------------------------------------------------------------------------
    function readDemographics() {
        const form = document.getElementById("demographics-form")
        const out = { correction_type: "" }
        for (const [key, value] of new FormData(form).entries()) {
            // Checkbox groups (correction type) are joined with ";"
            out[key] = out[key] ? out[key] + ";" + value : value
        }
        return out
    }

    // The correction questions only appear (and are only required) for glasses/contact wearers
    function toggleCorrectionDetails() {
        const checked = document.querySelector("input[name=glasses]:checked")
        const wears = checked !== null && checked.value !== "none"
        const details = document.getElementById("correction-details")
        details.hidden = !wears
        document.querySelector("input[name=correction_now]").required = wears
        if (!wears) {
            details.querySelectorAll("input").forEach((input) => (input.checked = false))
        }
    }

    // --- Task A instructions: worked examples with the correct response animated -----------------
    // Same colour context in both (red disc on blue on the left), only the size difference changes.
    // The difference is far larger than any used in the task, so the answer is obvious.
    function drawExamples() {
        const examples = [
            { canvas: "example-left", difference: 1.5, illusion_strength: 1 },
            { canvas: "example-right", difference: -1.5, illusion_strength: 1 },
        ]
        for (const example of examples) {
            const canvas = document.getElementById(example.canvas)
            const params = Chromostereopsis.parameters(
                Object.assign({}, DESIGN.fixed, {
                    width: canvas.width,
                    height: canvas.height,
                    size: 0.4,
                    difference: example.difference,
                    illusion_strength: example.illusion_strength,
                    seed: 1,
                })
            )
            Chromostereopsis.draw(canvas, params)
        }
    }

    // --- Mask: achromatic dynamic noise over each panel, to cut the colour afterimage -------------
    // Noise squares at exactly the positions and sizes of the panels just shown (both, unless `rects`
    // gives others); the rest of the canvas is the background.
    async function showMask(canvas, params, rects = Chromostereopsis.panelRects(params)) {
        const m = DESIGN.mask
        if (!m || m.duration <= 0) return 0
        const ctx = canvas.getContext("2d")
        const size = rects[0].size
        const cols = Math.ceil(size / m.cell)
        const image = ctx.createImageData(size, size)
        const data = image.data
        const cells = new Uint8Array(cols * cols)
        const bg = params.Color_Background
        ctx.fillStyle = "rgb(" + bg.join(",") + ")"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        const start = performance.now()
        while (performance.now() - start < m.duration) {
            for (const rect of rects) {
                for (let i = 0; i < cells.length; i++) cells[i] = Math.floor(Math.random() * (m.max_grey + 1))
                for (let y = 0; y < size; y++) {
                    const row = Math.floor(y / m.cell) * cols
                    for (let x = 0; x < size; x++) {
                        const g = cells[row + Math.floor(x / m.cell)]
                        const i = (y * size + x) * 4
                        data[i] = g
                        data[i + 1] = g
                        data[i + 2] = g
                        data[i + 3] = 255
                    }
                }
                ctx.putImageData(image, rect.x, rect.y)
            }
            await sleep(Math.min(m.refresh, m.duration - (performance.now() - start)))
        }
        return Math.round(performance.now() - start)
    }

    // --- Progress bar (per block) ---------------------------------------------------------------
    function setProgress(done, total) {
        document.getElementById("progress-fill").style.width = Math.round((100 * done) / total) + "%"
    }

    // --- Task A: one trial ----------------------------------------------------------------------
    async function runSizeTrial(trial, perBlock) {
        const fixation = document.getElementById("fixation")
        const canvas = document.getElementById("stimulus")
        setProgress(trial.trial_in_block - 1, perBlock)

        // Fixation cross with jittered duration: this is the inter-stimulus interval (ISI). The cross
        // is painted first, then the stimulus is rendered into the hidden canvas while the cross is
        // up, with the rendering time counted as part of the ISI. Showing the stimulus is then a
        // single visibility flip of a canvas whose bitmap is already complete.
        canvas.style.visibility = "hidden"
        fixation.style.visibility = "visible"
        const isi = randomInteger(DESIGN.fixation_duration[0], DESIGN.fixation_duration[1])
        const fixationOnset = await nextPaint()
        const params = Chromostereopsis.parameters(trial.options)
        Chromostereopsis.draw(canvas, params)
        const renderTime = performance.now() - fixationOnset
        await sleep(Math.max(0, isi - renderTime))

        fixation.style.visibility = "hidden"
        canvas.style.visibility = "visible"
        const onset = await nextPaint()
        const response = await waitForKey(["ArrowLeft", "ArrowRight"])
        // Replace the stimulus by the noise mask at once (the canvas stays visible), then blank it
        const maskDuration = await showMask(canvas, params)
        canvas.style.visibility = "hidden"
        setProgress(trial.trial_in_block, perBlock)

        const correctResponse = params.Difference > 0 ? "ArrowLeft" : "ArrowRight"
        record("size", {
            task: "size",
            order: trial.trial,
            set: trial.set,
            block: trial.block,
            trial_in_block: trial.trial_in_block,
            isi: isi,
            render_time: round(renderTime), // ms spent drawing the stimulus during the ISI
            stimulus_onset: Math.round(onset),
            response: response.key,
            correct_response: correctResponse,
            correct: response.key === correctResponse,
            rt: round(response.time - onset),
            mask_duration: maskDuration,
            parameters: params,
        })
        await sleep(200) // short blank between the mask and the next fixation
    }

    async function runSize() {
        drawExamples()
        await new Promise((resolve) => {
            show("screen-instructions")
            document.getElementById("instructions-button").onclick = resolve
        })
        show("screen-trial")
        document.getElementById("progress-label").textContent = "Task 1"
        for (let block = 1; block <= DESIGN.n_blocks; block++) {
            const blockTrials = sizeTrials.filter((t) => t.block === block)
            for (const trial of blockTrials) await runSizeTrial(trial, blockTrials.length)
            if (block < DESIGN.n_blocks) {
                document.getElementById("break-text").innerHTML =
                    "<p>Take a short break. Press <span class='key'>space</span> when you are ready to continue.</p>"
                await showAndContinue("screen-break")
                show("screen-trial")
            }
        }
    }

    // --- Task D: depth report with a slider -----------------------------------------------------
    // One panel at a time, centred: a disc on its square surround. "Compared to the surround, the
    // circle seems...", on a continuous slider labelled only at the ends ("Much further
    // away from me", "Much closer to me") and the middle ("Same distance"): direction and strength
    // of the depth seen. Distance from the viewer rather than "background"/"foreground", which are
    // figure-ground terms (a circle on a square reads as the figure, i.e. the foreground). No handle until the participant clicks the track; the answer is
    // then confirmed with Enter (or the button).
    //
    // The panel shown is always the left panel of the usual two-panel stimulus, so the signed
    // strength gives the disc's colour: positive = red disc on a blue surround. The full stimulus is
    // drawn as usual (so it re-renders from its Seed) and only that panel is copied to the centre.
    const DEPTH_PANEL = "Left"

    // Draw the full stimulus off screen and copy one panel to the centre of `canvas`. Returns the
    // panel's rectangle on `canvas` (for the mask).
    const offscreen = document.createElement("canvas")
    function drawSinglePanel(canvas, params, side) {
        Chromostereopsis.draw(offscreen, params)
        const rect = Chromostereopsis.panelRects(params).find((r) => r.side === side)
        canvas.width = params.Width
        canvas.height = params.Height
        const ctx = canvas.getContext("2d")
        ctx.fillStyle = "rgb(" + params.Color_Background.join(",") + ")"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        const x = Math.floor((canvas.width - rect.size) / 2)
        ctx.drawImage(offscreen, rect.x, rect.y, rect.size, rect.size, x, rect.y, rect.size, rect.size)
        return { side: side, x: x, y: rect.y, size: rect.size }
    }

    // Resolves {position (0 = left end, 1 = right end), time, first_click_time, n_clicks}
    function sliderResponse() {
        const slider = document.getElementById("depth-slider")
        const track = document.getElementById("slider-track")
        const handle = document.getElementById("slider-handle")
        const confirm = document.getElementById("slider-confirm")
        handle.style.display = "none"
        confirm.disabled = true
        slider.style.display = "block"
        let position = null
        let firstClick = null
        let clicks = 0
        let dragging = false
        const place = (event) => {
            const r = track.getBoundingClientRect()
            position = Math.min(1, Math.max(0, (event.clientX - r.left) / r.width))
            handle.style.left = position * 100 + "%"
            handle.style.display = "block"
            confirm.disabled = false
        }
        return new Promise((resolve) => {
            function onDown(event) {
                if (event.button !== 0) return
                event.preventDefault()
                clicks++
                if (firstClick === null) firstClick = performance.now()
                dragging = true
                place(event)
            }
            const onMove = (event) => dragging && place(event)
            const onUp = () => (dragging = false)
            function finish() {
                if (position === null) return
                track.removeEventListener("pointerdown", onDown)
                document.removeEventListener("pointermove", onMove)
                document.removeEventListener("pointerup", onUp)
                document.removeEventListener("keydown", onKey)
                confirm.onclick = null
                slider.style.display = "none"
                resolve({ position: position, time: performance.now(), first_click_time: firstClick, n_clicks: clicks })
            }
            function onKey(event) {
                if (keyName(event) === "Enter" && !event.repeat) {
                    event.preventDefault()
                    finish()
                }
            }
            track.addEventListener("pointerdown", onDown)
            document.addEventListener("pointermove", onMove)
            document.addEventListener("pointerup", onUp)
            document.addEventListener("keydown", onKey)
            confirm.onclick = finish
        })
    }

    async function runDepthTrial(trial, total) {
        const fixation = document.getElementById("fixation")
        const canvas = document.getElementById("stimulus")
        setProgress(trial.trial - 1, total)

        canvas.style.visibility = "hidden"
        fixation.style.visibility = "visible"
        const isi = randomInteger(DESIGN.fixation_duration[0], DESIGN.fixation_duration[1])
        const fixationOnset = await nextPaint()
        const params = Chromostereopsis.parameters(trial.options)
        const rect = drawSinglePanel(canvas, params, DEPTH_PANEL)
        const renderTime = performance.now() - fixationOnset
        await sleep(Math.max(0, isi - renderTime))

        fixation.style.visibility = "hidden"
        canvas.style.visibility = "visible"
        const onset = await nextPaint()
        const response = await sliderResponse()
        const maskDuration = await showMask(canvas, params, [rect])
        canvas.style.visibility = "hidden"
        setProgress(trial.trial, total)

        const strength = params.Illusion_Strength
        const discRed = strength > 0
        // Left end = "Much further away from me" = -1, right end = "Much closer to me" = +1
        const circleNearer = 2 * response.position - 1
        record("depth", {
            task: "depth",
            order: trial.trial,
            isi: isi,
            render_time: round(renderTime),
            stimulus_onset: Math.round(onset),
            panel_shown: DEPTH_PANEL, // the panel of the two-panel stimulus shown, centred
            disc_color: discRed ? "red" : "blue",
            slider_position: round(response.position, 4), // 0 = left end, 1 = right end, as clicked
            circle_nearer: round(circleNearer, 4), // +1 circle much closer, 0 same distance, -1 much further away
            red_nearer: round(discRed ? circleNearer : -circleNearer, 4), // +1 = red strongly in front of blue
            n_clicks: response.n_clicks,
            rt_first_click: round(response.first_click_time - onset),
            rt: round(response.time - onset),
            mask_duration: maskDuration,
            parameters: params,
        })
        await sleep(200)
    }

    async function runDepth() {
        await new Promise((resolve) => {
            show("screen-depth-instructions")
            document.getElementById("depth-button").onclick = resolve
        })
        show("screen-trial")
        document.getElementById("progress-label").textContent = "Task 4"
        document.body.classList.add("show-cursor")
        for (const trial of depthTrials) await runDepthTrial(trial, depthTrials.length)
        document.body.classList.remove("show-cursor")
    }

    // --- End-screen summaries -------------------------------------------------------------------
    // Task A accuracy and mean RT, shown on the end screen only: not on the break screens, so that
    // participants do not change how they judge size to raise their score (the illusion lowers it).
    function sizeSummary(items) {
        if (!items.length) return ""
        const accuracy = items.filter((t) => t.correct).length / items.length
        const rt = items.reduce((s, t) => s + t.rt, 0) / items.length
        return "<p>In task 1, your accuracy was <b>" + Math.round(accuracy * 100) +
            "%</b> and your average response time was <b>" + Math.round(rt) + " ms</b>.</p>"
    }

    // What the participant saw in task D: the share of trials on which their rating put red or blue
    // nearer (ratings within NEUTRAL of the middle count as no difference)
    const NEUTRAL = 0.1
    function depthSummary(items) {
        if (!items.length) return ""
        const pct = (f) => Math.round((100 * items.filter(f).length) / items.length)
        return "<p>In task 4, when a red area and a blue area were shown together on a black background, you saw " +
            "<b>red in front of blue " + pct((t) => t.red_nearer > NEUTRAL) + "%</b> of the time, and <b>blue in front of red " +
            pct((t) => t.red_nearer < -NEUTRAL) + "%</b> of the time.</p>" +
            "<p>When viewing coloured objects on a flat screen, many people perceive depth between those objects. " +
            "This is a known effect called <b>chromostereopsis</b>, and is most pronounced when viewing red " +
            "next to blue.</p>"
    }

    // --- Saving to Zenodo, through DataPipe (pipe.jspsych.org) -----------------------------------
    // The experiment ID is bound, on DataPipe, to this project's Zenodo deposit, into which DataPipe
    // files what it is sent. The session goes there in two ways:
    //   - As it runs: when the tasks start, a "frame" record (session, demographics, calibration,
    //     design), then one record per trial or setting (`size_trial`, `vernier_trial`,
    //     `match_trial`, `depth_trial`), into a DataPipe session. If the participant leaves before the
    //     end, DataPipe files what it holds, about 15 minutes later, as `<FILENAME>-<id>.partial.json`:
    //     a bare JSON array of those records.
    //   - At the end: the whole `log` container, exactly as the JSON download, under FILENAME. Sending
    //     it with the session and closing the session as submitted tells DataPipe to drop the staged
    //     records instead of filing them as a partial.
    // The staging is best-effort: if the client is missing or the session will not start, the trials
    // run as usual and only the final file is attempted.
    // TODO before collecting: pilot 2's own DataPipe experiment, bound to its own Zenodo deposit (and
    // that deposit's id in data/download.py). Don't reuse pilot 1's ("Xykm83c1D95D"). Until this is
    // set, DataPipe refuses the file and the end screen asks the participant to download it instead.
    const DATAPIPE_EXPERIMENT = ""

    // `chromostereopsis_pilot2_<start, UTC>_<participant_id>.json`: the start time makes the name
    // unique (DataPipe refuses a filename it already has) and lists the deposit in chronological order
    const FILENAME =
        (isTest ? "test_" : "") +
        "chromostereopsis_pilot2_" +
        log.session.start_time.replace(/[-:]/g, "").slice(0, 15) + // 20260924T141530
        "_" +
        log.session.participant_id +
        ".json"

    let session = null

    // Opened when the tasks start rather than on page load, so that someone who only read the
    // consent form does not hold one of the experiment's concurrent sessions
    function openSession() {
        if (!window.DataPipe) return console.warn("DataPipe client not loaded: data will only be sent at the end")
        try {
            session = DataPipe.createSession({ experiment_id: DATAPIPE_EXPERIMENT, filename: FILENAME })
        } catch (error) {
            console.warn("DataPipe session could not start:", error)
            return
        }
        stage("frame", { session: Object.assign({}, sessionInfo(false)), demographics: log.demographics, calibration: log.calibration, design: log.design })
    }

    function stage(kind, body) {
        if (!session) return
        try {
            session.record(Object.assign({ record: kind }, body))
        } catch (error) {
            console.warn("DataPipe record failed:", error)
        }
    }

    // Log one trial or setting of a task ("size", "vernier", "match", "depth") and stage it
    function record(task, entry) {
        log[task + "_trials"].push(entry)
        stage(task + "_trial", entry)
    }

    async function save(json) {
        let result = { ok: false }
        try {
            if (!window.DataPipe) throw new Error("DataPipe client not loaded")
            const body = { experiment_id: DATAPIPE_EXPERIMENT, filename: FILENAME, data: json }
            // The session itself rather than its id: the client waits for it to have started (not
            // for the staged records to be flushed) and attaches the id to the request
            result = await DataPipe.saveData(session ? Object.assign(body, { session: session }) : body)
        } catch (error) {
            console.warn("DataPipe save failed:", error)
        }
        // Not awaited: the file has gone, and closing only tidies up the staged copy
        if (session) session.close({ submitted: result.ok }).catch(() => {})
        // A refusal carries a reason (FILE_EXISTS, EXPERIMENT_FINALIZED, ...) in `body`
        if (!result.ok) console.warn("DataPipe did not accept the file:", result.status, result.body)

        const note = document.getElementById("save-note")
        note.className = result.ok ? "done" : "failed"
        note.textContent = result.ok
            ? log.session.recruitment
                ? "Your data has been saved."
                : "Your data has been saved. You can now close this page."
            : "Your data could not be sent. Please download it with the buttons below and send it to the experimenter."
    }

    // --- Data export ----------------------------------------------------------------------------
    // With `ended` false (the frame staged at the start), the device info without an end time
    function sessionInfo(ended = true) {
        Object.assign(log.session, {
            canvas_width: canvasSize.width,
            canvas_height: canvasSize.height,
            window_width: window.innerWidth,
            window_height: window.innerHeight,
            screen_width: screen.width,
            screen_height: screen.height,
            device_pixel_ratio: window.devicePixelRatio,
            fullscreen: document.fullscreenElement !== null,
            user_agent: navigator.userAgent,
        })
        if (ended) log.session.end_time = new Date().toISOString()
        return log.session
    }

    // Flat version: one row per trial or setting of any task (column `task`), session, demographics
    // and the calibration's main values repeated, parameters spread out. A list of plain values is
    // joined with ","; anything nested (B and C's `trajectory` and `refused`) is kept as JSON text.
    const cell = (v) =>
        Array.isArray(v) && v.every((x) => x === null || typeof x !== "object") ? v.join(",")
            : v !== null && typeof v === "object" ? JSON.stringify(v)
            : v
    function flatRows() {
        const cal = log.calibration || {}
        const calibration = {
            calibration_px_per_mm: cal.px_per_mm ?? null,
            calibration_distance_mm: cal.distance_mm ?? null,
            calibration_arcmin_per_css_px: cal.arcmin_per_css_px ?? null,
        }
        const all = log.size_trials.concat(log.vernier_trials, log.match_trials, log.depth_trials)
        return all.map((t) => {
            const row = Object.assign({}, log.session, log.demographics, calibration)
            for (const [key, value] of Object.entries(t)) {
                if (key === "parameters") {
                    for (const [k, v] of Object.entries(value)) row[k] = cell(v)
                } else {
                    row[key] = cell(value)
                }
            }
            return row
        })
    }

    function toCSV(data) {
        const keys = []
        for (const row of data) for (const k of Object.keys(row)) if (!keys.includes(k)) keys.push(k)
        const escape = (v) => {
            if (v === null || v === undefined) return ""
            const s = String(v)
            return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
        }
        const lines = [keys.join(",")]
        for (const row of data) lines.push(keys.map((k) => escape(row[k])).join(","))
        return lines.join("\n")
    }

    function download(filename, text, type) {
        const blob = new Blob([text], { type: type })
        const a = document.createElement("a")
        a.href = URL.createObjectURL(blob)
        a.download = filename
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(a.href)
    }

    // End screen. `stopped`, if given, is why the session ended early (logged; e.g. "no_card").
    function finish(stopped = null) {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
        sessionInfo()
        if (stopped) log.session.stopped = stopped
        if (log.session.recruitment) log.session.recruitment.completion = stopped || "completed"
        const json = JSON.stringify(log, null, 2)
        const name = FILENAME.replace(/\.json$/, "") // the downloads carry the deposit's name
        document.getElementById("end-title").textContent = stopped ? "The study has ended" : "Thank you!"
        document.getElementById("end-summary").innerHTML = stopped === "no_card"
            ? "<p>This study needs a bank card (or any card of that size) to measure your screen, so it " +
              "cannot continue without one. Thank you for your interest.</p>"
            : sizeSummary(log.size_trials) + depthSummary(log.depth_trials)
        document.getElementById("data-preview").value = json
        document.getElementById("download-json").onclick = () => download(name + ".json", json, "application/json")
        document.getElementById("download-csv").onclick = () => download(name + ".csv", toCSV(flatRows()), "text/csv")
        show("screen-end")
        window.CHROMOSTEREOPSIS_DATA = log // also reachable from the console
        save(json).then(() => showRecruitmentReturn(stopped))
    }

    // --- Flow -----------------------------------------------------------------------------------
    async function start() {
        document.getElementById("n-trials").textContent = DESIGN.n_total
        // Eye diagrams in the instructions (common.js > screenEyesFigure)
        document.getElementById("bs-figure").innerHTML = blindSpotFigure()
        document.getElementById("vernier-figures").innerHTML =
            eyeFigureBox("left", "For example, <b>left eye covered</b>", 300, coveredEyeFigure)
        document.getElementById("match-figures").innerHTML =
            eyeFigureBox("none", "First: <b>both eyes open</b>", 260, eyesFigure) +
            eyeFigureBox("left", "Then: <b>one eye covered</b>", 260, eyesFigure)
        document.getElementById("depth-figure").innerHTML = eyesOnly("none", 160)
        document.querySelectorAll("input[name=glasses]").forEach((input) => (input.onchange = toggleCorrectionDetails))

        await deviceCheck()

        if (startTask === "A" && !urlParams.has("task")) {
            await new Promise((resolve) => {
                show("screen-consent")
                document.getElementById("consent-form").onsubmit = (event) => {
                    event.preventDefault()
                    log.session.consent_time = new Date().toISOString()
                    document.documentElement.requestFullscreen?.().catch(() => {}) // needs a user gesture
                    resolve()
                }
            })
            await new Promise((resolve) => {
                show("screen-demographics")
                document.getElementById("demographics-form").onsubmit = (event) => {
                    event.preventDefault()
                    log.demographics = readDemographics()
                    resolve()
                }
            })
        } else {
            document.documentElement.requestFullscreen?.().catch(() => {}) // may be refused without a click
        }

        // Calibration: before task A, as in the plan; only needed for B and C (D and A only log it)
        if (!skipCalibration) {
            await new Promise((resolve) => {
                show("screen-calibration-intro")
                document.getElementById("calibration-button").onclick = resolve
            })
        }
        log.calibration = await Calibration.run(show, skipCalibration)
        if (log.calibration === null) return finish("no_card")

        fitCanvas()
        sizeTrials = makeTrials(DESIGN, canvasSize.width, canvasSize.height)
        // Test runs only: `?size=`, `?gap=`, `?density=` or `?equiluminant=` override task D's
        // stimulus, for trying settings by eye (e.g. index.html?task=D&size=1.2&gap=0). A varied
        // factor (e.g. size) is then held at that one value, so there are fewer trials.
        if (isTest) {
            for (const key of ["size", "gap", "density", "equiluminant"]) {
                if (!urlParams.has(key)) continue
                const raw = urlParams.get(key)
                const value = raw === "true" ? true : raw === "false" ? false : Number(raw)
                if (DEPTH_DESIGN.factors[key]) DEPTH_DESIGN.factors[key] = [value]
                else DEPTH_DESIGN.fixed[key] = value
            }
        }
        depthTrials = makeDepthTrials(DEPTH_DESIGN, DESIGN, canvasSize.width, canvasSize.height)
        log.design = {
            size: { n_sets: DESIGN.n_sets, n_per_set: DESIGN.n_per_set, n_total: DESIGN.n_total,
                n_blocks: DESIGN.n_blocks, difference: DESIGN.difference,
                illusion_strength: DESIGN.illusion_strength, factors: DESIGN.factors, fixed: DESIGN.fixed,
                fixation_duration: DESIGN.fixation_duration, mask: DESIGN.mask },
            calibration: CALIBRATION_DESIGN,
            vernier: VERNIER_DESIGN,
            match: MATCH_DESIGN,
            depth: Object.assign({ n_total: depthTrials.length }, DEPTH_DESIGN),
        }
        openSession()

        if (runs("A")) await runSize()
        if (runs("B")) {
            await showAndContinue("screen-vernier-instructions")
            await Vernier.run(show, (entry) => record("vernier", entry))
        }
        if (runs("C")) {
            await showAndContinue("screen-match-instructions")
            await Match.run(show, (entry) => record("match", entry))
        }
        if (runs("D")) await runDepth()
        finish()
    }

    return { start, log, get sizeTrials() { return sizeTrials }, get depthTrials() { return depthTrials } }
})()

document.addEventListener("DOMContentLoaded", Experiment.start)
