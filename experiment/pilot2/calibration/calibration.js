// Calibration: screen scale and viewing distance, so that tasks B and C can be drawn and measured in
// visual angle. A port of the logic of the Virtual Chinrest (Li, Joo, Yeatman & Reinecke, 2020,
// Scientific Reports 10, 904; github.com/QishengLi/virtual_chinrest), not of its jsPsych plugin.
//
// 1. Card match: the participant holds a bank card (ISO/IEC 7810 ID-1, 85.60 x 53.98 mm) against the
//    screen and resizes a rectangle with a slider (arrow keys nudge it) until it matches. CSS px per mm = rectangle
//    width / 85.6.
// 2. Blind spot: right eye closed, left eye on a square near the right edge of the screen; a dot
//    moves left from the square and the participant presses space when it disappears. With the
//    blind spot taken to sit at 13.5 deg from fixation, viewing distance = (square-to-dot distance in
//    mm) / tan(13.5 deg). Repeated `n_sweeps` times; the median is used (the original uses the mean),
//    as one late or early press then does not move it.
//
// Everything is in CSS pixels here (what the card is matched in); tasks B and C convert to device
// pixels themselves (common.js > VisualAngle).

const CALIBRATION_DESIGN = {
    card_width_mm: 85.6, // ISO/IEC 7810 ID-1
    card_height_mm: 53.98,
    card_corner_mm: 3.18,
    card_start_px: [220, 420], // random starting width, CSS px
    card_slider_px: [80, 1000], // widths the slider spans (the top end capped by the window's width)
    card_step_px: 1, // per arrow-key nudge of the slider; with Shift, `card_step_coarse_px`
    card_step_coarse_px: 10,
    // Plausibility of the match: the screen width it implies (screen.width / px per mm) should be
    // that of a laptop or desktop screen, and the rectangle should have been adjusted at all. If not,
    // the participant is asked to check and adjust again (up to `card_max_checks` times); a match
    // they confirm after that is accepted and flagged (`card_plausible: false`), not discarded.
    card_screen_mm: [200, 900],
    card_max_checks: 2,

    blindspot_angle_deg: 13.5,
    n_sweeps: 5, // valid sweeps wanted per attempt. A sweep where the dot reaches the window's edge
    // (no response) is discarded and repeated, up to `max_sweeps` sweeps in all per attempt; an attempt
    // with fewer than `min_sweeps` valid sweeps fails and the test is explained and run again
    max_sweeps: 8,
    min_sweeps: 3,
    dot_speed_mm_s: 20, // slow, so that reaction time adds little: 250 ms = 5 mm = about 2 cm of distance
    dot_start_mm: 30, // the dot starts this far left of the square, well outside the blind spot
    marker_px: 30, // square and dot size
    square_margin_px: 60, // from the right edge of the window

    // Plausible viewing distance, mm. Outside it, if the sweeps disagree by more than `max_spread` of
    // the median, or with fewer than `min_sweeps` valid sweeps, the blind-spot test is explained and
    // run once more (both attempts are logged). If the last attempt has no valid sweep at all, the
    // nominal distance below is used and the calibration flagged (`distance_source: "nominal"`).
    plausible_mm: [250, 1200],
    max_spread: 0.3,
    max_attempts: 2,

    // `?calib=skip` (test runs only): no calibration, a nominal 96 dpi screen at 60 cm, flagged.
    // The distance is also the fallback when no blind-spot sweep succeeded.
    skip_defaults: { px_per_mm: 96 / 25.4, distance_mm: 600 },
}

const Calibration = (() => {
    const D = CALIBRATION_DESIGN
    const median = (xs) => {
        const s = xs.slice().sort((a, b) => a - b)
        const m = Math.floor(s.length / 2)
        return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
    }

    // --- 1. Card match ---------------------------------------------------------------------------
    // Why a confirmed match looks wrong, or null if it looks fine
    function cardProblem(width, nChanges) {
        const screenMm = screen.width / (width / D.card_width_mm)
        if (nChanges === 0) return "You pressed Enter without changing the rectangle."
        if (screenMm < D.card_screen_mm[0] || screenMm > D.card_screen_mm[1]) {
            return "That size would make your screen about " + Math.round(screenMm / 10) + " cm wide, which seems unlikely."
        }
        return null
    }

    // Resolves {card_width_px, px_per_mm, ...}, or null if the participant has no card. Each confirmed
    // match is logged in `card_checks`.
    function cardMatch(show) {
        show("screen-card")
        const rect = document.getElementById("card-rect")
        const note = document.getElementById("card-note")
        note.style.display = "none"
        document.getElementById("card-slider").innerHTML = ""
        let width = randomInteger(D.card_start_px[0], D.card_start_px[1])
        const startWidth = width
        const draw = () => {
            const pxPerMm = width / D.card_width_mm
            rect.style.width = round(width, 1) + "px"
            rect.style.height = Math.round(D.card_height_mm * pxPerMm) + "px"
            rect.style.borderRadius = Math.round(D.card_corner_mm * pxPerMm) + "px"
        }
        draw()
        const t0 = performance.now()
        const abort = new AbortController()
        let noCard = false
        const noCardClicked = new Promise((resolve) => {
            document.getElementById("no-card").onclick = () => {
                noCard = true
                abort.abort()
                resolve(null)
            }
        })
        const checks = []
        const sliderBox = document.getElementById("card-slider")
        const maxWidth = Math.min(D.card_slider_px[1], window.innerWidth - 40)
        async function loop() {
            for (;;) {
                const result = await sliderAdjust({
                    parent: sliderBox,
                    signal: abort.signal,
                    range: [D.card_slider_px[0], maxWidth],
                    value: width,
                    step: D.card_step_px,
                    stepCoarse: D.card_step_coarse_px,
                    requireInput: false, // checked below, with the other plausibility checks
                    digits: 1,
                    onChange: (value) => {
                        width = value
                        draw()
                    },
                })
                if (noCard) return null
                const problem = cardProblem(width, result.n_changes)
                checks.push({
                    width_px: round(width, 1),
                    n_changes: result.n_changes,
                    n_key_steps: result.n_key_steps,
                    n_drags: result.n_drags,
                    time: Math.round(result.time - t0),
                    implied_screen_mm: round(screen.width / (width / D.card_width_mm)),
                    problem: problem,
                    trajectory: result.trajectory,
                })
                if (problem === null || checks.length > D.card_max_checks) {
                    return {
                        card_start_px: startWidth,
                        card_width_px: round(width, 1),
                        px_per_mm: width / D.card_width_mm,
                        card_time: Math.round(result.time - t0),
                        card_n_changes: checks.reduce((sum, c) => sum + c.n_changes, 0),
                        card_plausible: problem === null,
                        card_checks: checks,
                    }
                }
                note.innerHTML =
                    problem + " Please check the card is <b>flat against the screen</b> and the rectangle is " +
                    "<b>exactly as wide as the card</b>, adjust if needed, and press <span class='key'>Enter</span> again."
                note.style.display = "block"
            }
        }
        return Promise.race([loop(), noCardClicked])
    }

    // --- 2. Blind spot ---------------------------------------------------------------------------
    // One sweep: resolves the dot's centre x (CSS px) when space is pressed (or the mouse clicked), or
    // null if the dot reached the left edge first
    function sweep(square, dot, squareX, pxPerMm) {
        const startX = squareX - D.dot_start_mm * pxPerMm
        const speed = D.dot_speed_mm_s * pxPerMm / 1000 // px per ms
        dot.style.display = "block"
        let x = startX
        const place = () => (dot.style.left = x - D.marker_px / 2 + "px")
        place()
        return new Promise((resolve) => {
            let done = false
            const t0 = performance.now()
            function frame(now) {
                if (done) return
                x = startX - (now - t0) * speed
                if (x < D.marker_px / 2) {
                    done = true
                    stopListening()
                    dot.style.display = "none"
                    return resolve(null)
                }
                place()
                requestAnimationFrame(frame)
            }
            function respond(event) {
                event.preventDefault()
                done = true
                stopListening()
                x = startX - (performance.now() - t0) * speed
                dot.style.display = "none"
                resolve(x)
            }
            function onKey(event) {
                if (!event.repeat && keyName(event) === "Space") respond(event)
            }
            function onClick(event) {
                if (event.button === 0) respond(event)
            }
            function stopListening() {
                document.removeEventListener("keydown", onKey)
                document.removeEventListener("pointerdown", onClick)
            }
            document.addEventListener("keydown", onKey)
            document.addEventListener("pointerdown", onClick)
            requestAnimationFrame(frame)
        })
    }

    async function blindSpot(show, pxPerMm, attempt) {
        show("screen-blindspot")
        const square = document.getElementById("bs-square")
        const dot = document.getElementById("bs-dot")
        const prompt = document.getElementById("bs-prompt")
        for (const el of [square, dot]) {
            el.style.width = el.style.height = D.marker_px + "px"
        }
        const squareX = window.innerWidth - D.square_margin_px - D.marker_px / 2
        square.style.left = squareX - D.marker_px / 2 + "px"
        dot.style.display = "none"

        const sweeps = []
        let missed = 0
        let note = ""
        while (sweeps.length < D.n_sweeps && sweeps.length + missed < D.max_sweeps) {
            // The same two lines before and during the sweep, in the same place, so there is nothing new
            // to read while the dot moves. Only the line below them (how to start, and a note after a
            // missed sweep) is hidden during the sweep, without moving the two lines.
            prompt.innerHTML =
                "<p><b>Right eye closed</b> (or covered), left eye focuses on the <b>white square</b>.</p>" +
                "<p>Press <span class='key'>space</span> when the red dot <b>disappears</b> from your peripheral vision.</p>" +
                "<p id='bs-start'>" + note + "Press <span class='key'>space</span> to start (" + (sweeps.length + 1) + " of " + D.n_sweeps + ").</p>"
            await waitForKey(["Space"])
            document.getElementById("bs-start").style.visibility = "hidden"
            const x = await sweep(square, dot, squareX, pxPerMm)
            if (x === null) {
                missed++
                note = "The dot reached the edge of the screen without disappearing. Keep your eye on the square and try again. "
                continue
            }
            note = ""
            const distancePx = squareX - x
            const offsetMm = distancePx / pxPerMm
            sweeps.push({
                dot_x: round(x),
                square_x: round(squareX),
                distance_px: round(distancePx),
                distance_on_screen_mm: round(offsetMm),
                viewing_distance_mm: round(offsetMm / Math.tan((D.blindspot_angle_deg * Math.PI) / 180)),
            })
            await sleep(300)
        }
        const distances = sweeps.map((s) => s.viewing_distance_mm)
        const med = distances.length ? median(distances) : null
        return {
            attempt: attempt,
            sweeps: sweeps,
            n_valid: sweeps.length,
            n_missed: missed,
            distance_mm: med === null ? null : round(med),
            distance_mm_mean: med === null ? null : round(distances.reduce((a, b) => a + b, 0) / distances.length),
            spread: med === null ? null : round((Math.max(...distances) - Math.min(...distances)) / med, 3),
        }
    }

    function attemptOk(result) {
        return (
            result.n_valid >= D.min_sweeps &&
            result.distance_mm >= D.plausible_mm[0] &&
            result.distance_mm <= D.plausible_mm[1] &&
            result.spread <= D.max_spread
        )
    }

    // --- Both ------------------------------------------------------------------------------------
    // Resolves the calibration record (logged as `calibration`), or null if the participant has no
    // card. Sets VisualAngle for tasks B and C.
    async function run(show, skip = false) {
        const base = {
            device_pixel_ratio: window.devicePixelRatio || 1,
            window_width: window.innerWidth,
            window_height: window.innerHeight,
        }
        if (skip) {
            VisualAngle.set(D.skip_defaults.px_per_mm, D.skip_defaults.distance_mm)
            return Object.assign(base, {
                skipped: true,
                px_per_mm: D.skip_defaults.px_per_mm,
                distance_mm: D.skip_defaults.distance_mm,
                arcmin_per_css_px: round(VisualAngle.arcminPerCssPx(), 4),
            })
        }
        const card = await cardMatch(show)
        if (card === null) return null
        const attempts = []
        let result
        for (let attempt = 1; attempt <= D.max_attempts; attempt++) {
            // The instructions before every attempt; before a repeat, with a reminder of the common
            // mistakes (looking at the dot, the wrong eye)
            document.getElementById("bs-retry-note").style.display = attempt > 1 ? "" : "none"
            show("screen-blindspot-instructions")
            await sleep(300)
            await waitForKey(["Space"])
            result = await blindSpot(show, card.px_per_mm, attempt)
            attempts.push(result)
            if (attemptOk(result)) break
        }
        const nominal = result.distance_mm === null
        const distance = nominal ? D.skip_defaults.distance_mm : result.distance_mm
        VisualAngle.set(card.px_per_mm, distance)
        return Object.assign(base, card, {
            skipped: false,
            distance_mm: distance, // from the last attempt
            distance_source: nominal ? "nominal" : "blindspot",
            plausible: !nominal && attemptOk(result),
            blindspot: attempts,
            arcmin_per_css_px: round(VisualAngle.arcminPerCssPx(), 4),
        })
    }

    return { run }
})()
