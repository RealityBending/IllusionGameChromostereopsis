// Helpers shared by every task of the session: randomisation, timing, keyboard input, visual-angle
// conversion and drawing in linear light. Loads after stimulus.js and before the tasks' files.
//
// Pilot 2 is for desktops and laptops (see the gate in experiment.js), so there are no touch code
// paths. Task A is answered with the arrow keys; the card match and tasks B and C are adjusted with a
// slider (mouse, plus arrow-key nudges), and task D is answered on a slider.

// --- Randomisation -----------------------------------------------------------------------------
function shuffle(array) {
    const a = array.slice()
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
}

// n values in which each level appears floor(n/k) or ceil(n/k) times, in random order
function balancedLevels(levels, n) {
    const out = []
    const cycle = shuffle(levels)
    for (let i = 0; i < n; i++) out.push(cycle[i % cycle.length])
    return shuffle(out)
}

function randomInteger(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomUniform(min, max) {
    return min + Math.random() * (max - min)
}

function randomSign() {
    return Math.random() < 0.5 ? -1 : 1
}

// A factor level is either a value (sets the option of that name) or an object (sets several options)
function applyLevel(options, name, level) {
    if (level !== null && typeof level === "object") Object.assign(options, level)
    else options[name] = level
}

// Whether a trial's options break one of the design's exclusion rules
function isExcluded(design, options) {
    return (design.exclude || []).some((rule) => rule(options))
}

// --- Timing ------------------------------------------------------------------------------------
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

// Resolves, with a timestamp, at the start of the next frame: the callback runs just before the
// browser paints, so style changes made before the call are on screen within that frame. Falls
// back to a timer in case the browser is not painting at all (e.g. the tab is not visible), so a
// trial cannot hang.
function nextPaint() {
    return Promise.race([
        new Promise((resolve) => requestAnimationFrame(() => resolve(performance.now()))),
        sleep(250).then(() => performance.now()),
    ])
}

function round(x, digits = 2) {
    const f = 10 ** digits
    return Math.round(x * f) / f
}

// --- Keyboard ----------------------------------------------------------------------------------
// `keys` are KeyboardEvent.code values ("ArrowLeft", "Space", "Enter"); event.key is accepted too.
const KEY_ALIASES = { " ": "Space", Spacebar: "Space", Left: "ArrowLeft", Right: "ArrowRight", Up: "ArrowUp", Down: "ArrowDown", NumpadEnter: "Enter" }

function keyName(event) {
    return KEY_ALIASES[event.code] || event.code || KEY_ALIASES[event.key] || event.key
}

// One press of one of `keys` (held-down repeats are ignored). Resolves {key, time}.
function waitForKey(keys) {
    return new Promise((resolve) => {
        function onKey(event) {
            if (event.repeat) return
            let pressed = keyName(event)
            if (!keys.includes(pressed)) pressed = KEY_ALIASES[event.key] || event.key
            if (!keys.includes(pressed)) return
            event.preventDefault()
            document.removeEventListener("keydown", onKey)
            resolve({ key: pressed, time: performance.now() })
        }
        document.addEventListener("keydown", onKey)
    })
}

// Method of adjustment with a slider: the card match, task B and task C. The slider is dragged (or
// clicked) with the mouse; the arrow keys nudge it by `step` (Shift: `stepCoarse`) for fine-tuning.
// Enter or the slider's button confirms, at least `minTime` ms after the start (so a stray Enter from
// the previous screen cannot confirm at once).
//
// The slider maps linearly onto `range` [min, max] of the task's own value (px, arcmin, log ratio).
// Callers shift that range at random on each setting, so that the handle's position (e.g. the middle
// of the track) says nothing about where the match lies.
//
// - `onChange(value, direction, source)` after each change (direction +1/-1; source "drag" or "key").
// - `onFirstInput()` once, at the first change.
// - `check(value)`, on confirming: null to accept, or a message to refuse it with (shown under the
//   slider; each refused confirmation is logged).
// - `requireInput`: refuse confirming before anything was changed.
// - An aborted `signal` removes the slider (the promise then never resolves).
//
// Resolves {value, time, first_input_time, n_changes, n_key_steps, n_drags, n_reversals,
// path_length, trajectory, refused}. `trajectory` holds every change as [ms since the slider
// appeared, value, "d" (drag) or "k" (key)], from which speed, back-and-forths etc. can be derived;
// `n_reversals` counts changes of direction.
function sliderAdjust({
    parent,
    range,
    value,
    step,
    stepCoarse,
    increase = ["ArrowRight"],
    decrease = ["ArrowLeft"],
    onChange = () => {},
    onFirstInput = () => {},
    check = () => null,
    requireInput = true,
    minTime = 400,
    signal = null,
    digits = 4,
}) {
    const box = document.createElement("div")
    box.className = "adj-slider"
    box.innerHTML =
        "<div class='adj-track'><div class='adj-handle'></div></div>" +
        "<div class='adj-note'></div><button class='adj-confirm'>Confirm (Enter)</button>"
    parent.appendChild(box)
    const track = box.querySelector(".adj-track")
    const handle = box.querySelector(".adj-handle")
    const note = box.querySelector(".adj-note")
    const confirmButton = box.querySelector(".adj-confirm")
    const [lo, hi] = range
    const clamp = (v) => Math.min(hi, Math.max(lo, v))
    const place = () => (handle.style.left = ((value - lo) / (hi - lo)) * 100 + "%")
    value = clamp(value)
    place()

    const start = performance.now()
    const trajectory = []
    const refused = []
    let firstInput = null
    let nKeys = 0
    let nDrags = 0
    let reversals = 0
    let lastDirection = 0
    let path = 0
    let dragging = false
    let grab = 0 // px between the pointer and the handle's centre when the handle itself is grabbed

    function set(v, source) {
        v = clamp(v)
        if (Math.abs(v - value) < 1e-9 * (hi - lo)) return // no change (e.g. the handle just grabbed)
        const direction = v > value ? 1 : -1
        if (lastDirection !== 0 && direction !== lastDirection) reversals++
        lastDirection = direction
        path += Math.abs(v - value)
        value = v
        place()
        const now = performance.now()
        if (firstInput === null) {
            firstInput = now
            onFirstInput()
        }
        trajectory.push([Math.round(now - start), round(value, digits), source === "drag" ? "d" : "k"])
        onChange(value, direction, source)
    }

    const fromPointer = (event) => {
        const r = track.getBoundingClientRect()
        return lo + Math.min(1, Math.max(0, (event.clientX + grab - r.left) / r.width)) * (hi - lo)
    }

    return new Promise((resolve) => {
        function cleanup() {
            track.removeEventListener("pointerdown", onDown)
            document.removeEventListener("pointermove", onMove)
            document.removeEventListener("pointerup", onUp)
            document.removeEventListener("keydown", onKey)
            box.remove()
        }
        function tryConfirm() {
            const now = performance.now()
            if (now - start < minTime) return
            const problem = requireInput && firstInput === null ? "Move the slider to adjust first." : check(value)
            if (problem) {
                refused.push({ time: Math.round(now - start), value: round(value, digits), message: problem })
                note.textContent = problem
                note.classList.remove("flash")
                void note.offsetWidth // restart the flash animation
                note.classList.add("flash")
                return
            }
            cleanup()
            resolve({
                value: value,
                time: now,
                first_input_time: firstInput,
                n_changes: trajectory.length,
                n_key_steps: nKeys,
                n_drags: nDrags,
                n_reversals: reversals,
                path_length: round(path, digits),
                trajectory: trajectory,
                refused: refused,
            })
        }
        function onDown(event) {
            if (event.button !== 0) return
            event.preventDefault()
            nDrags++
            dragging = true
            // On the handle: drag it from where it was grabbed, without a jump. Elsewhere on the
            // track: the handle jumps to the pointer.
            const h = handle.getBoundingClientRect()
            const offset = h.left + h.width / 2 - event.clientX
            grab = Math.abs(offset) <= h.width / 2 ? offset : 0
            set(fromPointer(event), "drag")
        }
        const onMove = (event) => dragging && set(fromPointer(event), "drag")
        const onUp = () => (dragging = false)
        function onKey(event) {
            const key = keyName(event)
            if (increase.includes(key) || decrease.includes(key)) {
                event.preventDefault()
                nKeys++
                set(value + (increase.includes(key) ? 1 : -1) * (event.shiftKey ? stepCoarse : step), "key")
            } else if (key === "Enter" && !event.repeat) {
                event.preventDefault()
                tryConfirm()
            }
        }
        track.addEventListener("pointerdown", onDown)
        document.addEventListener("pointermove", onMove)
        document.addEventListener("pointerup", onUp)
        document.addEventListener("keydown", onKey)
        confirmButton.onclick = (event) => {
            event.currentTarget.blur() // so that a later Enter does not click it again
            tryConfirm()
        }
        if (signal) signal.addEventListener("abort", cleanup)
    })
}

// --- Cues for tasks B and C (which object is adjustable, which way it moved) -------------------
// A faint symbol over the canvas, placed *away* from the stimulus (below the adjustable disc or bar),
// so that it does not touch the shapes being judged. `show(html, x, y, ms)` puts it at CSS px (x, y)
// of `parent` and fades it out after `ms` (0 = until hidden).
function makeCue(parent) {
    const el = document.createElement("div")
    el.className = "cue"
    parent.appendChild(el)
    let timer = null
    const fade = () => {
        el.style.transition = "opacity 250ms"
        el.style.opacity = 0
    }
    return {
        show(html, x, y, ms = 0) {
            clearTimeout(timer)
            el.innerHTML = html
            el.style.left = x + "px"
            el.style.top = y + "px"
            el.style.transition = "none"
            el.style.opacity = 1
            if (ms > 0) timer = setTimeout(fade, ms)
        },
        hide() {
            clearTimeout(timer)
            el.style.transition = "none"
            el.style.opacity = 0
        },
        remove() {
            clearTimeout(timer)
            el.remove()
        },
    }
}

// --- Eye-cover figures -----------------------------------------------------------------------
// Not used at the moment (replaced by the head-free diagrams below); kept as an alternative.
// A plain grey silhouette seen from behind, facing a screen, as the participant is: their left is on
// the left of the figure, so it needs no mirror-reversal. Neutral on purpose (no hair, skin tone or
// other features). `covered` ("left", "right" or "none") raises the arm on that side to the face:
// solid where it is beside the head, faint and dashed where it goes behind it (the forearm and the
// hand over the eye, in front of the face). That side's label is highlighted. Returns SVG markup,
// `width` CSS px wide.
let eyeFigureCount = 0 // for each figure's own clip-path id
function eyeFigure(covered, width = 160) {
    const W = 200
    const H = 230
    const body = "#4a4a4a"
    const head = "#686868"
    const headShape = "cx='100' cy='108' rx='41' ry='46'"
    const clipId = "eye-figure-head-" + ++eyeFigureCount
    // x on the person's `side` (left = smaller x), given as a distance from the midline
    const sx = (side, dx) => (side === "left" ? W / 2 - dx : W / 2 + dx)
    let armSolid = ""
    let armHidden = ""
    if (covered === "left" || covered === "right") {
        const c = covered
        const elbow = [sx(c, 86), 150]
        const wrist = [sx(c, 34), 110]
        const len = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1])
        const px = (-(wrist[1] - elbow[1]) / len) * 6 // half the forearm's width, perpendicular to it
        const py = ((wrist[0] - elbow[0]) / len) * 6
        const pt = (p, k) => round(p[0] + k * px, 1) + "," + round(p[1] + k * py, 1)
        const faint = "fill='rgba(255,255,255,0.12)' stroke='#ddd' stroke-width='1.5' stroke-dasharray='4 3'"
        // Drawn under the head: the whole arm, solid (the head then covers the part behind it)
        armSolid =
            "<g stroke='" + body + "' stroke-linecap='round' fill='none'>" +
            "<path d='M" + sx(c, 62) + " 186 L" + elbow[0] + " " + elbow[1] + "' stroke-width='18'/>" +
            "<path d='M" + elbow[0] + " " + elbow[1] + " L" + wrist[0] + " " + wrist[1] + "' stroke-width='12'/>" +
            "</g>"
        // Drawn over the head, clipped to it: the forearm and hand behind it, faint and dashed
        armHidden =
            "<g clip-path='url(#" + clipId + ")'>" +
            "<polygon points='" + [pt(elbow, 1), pt(wrist, 1), pt(wrist, -1), pt(elbow, -1)].join(" ") + "' " + faint + "/>" +
            "<ellipse cx='" + sx(c, 20) + "' cy='100' rx='15' ry='19' " + faint + "/>" +
            "</g>"
    }
    const label = (side) =>
        "<text x='" + sx(side, 62) + "' y='" + (H - 6) + "' text-anchor='middle' font-size='15' font-weight='" +
        (covered === side ? "700" : "400") + "' fill='" + (covered === side ? "#fc6" : "#999") + "'>" + side + "</text>"
    return (
        "<svg class='eye-figure' viewBox='0 0 " + W + " " + H + "' width='" + width + "' height='" + Math.round((width * H) / W) +
        "' aria-hidden='true'>" +
        "<defs><clipPath id='" + clipId + "'><ellipse " + headShape + "/></clipPath></defs>" +
        // The screen they face
        "<rect x='52' y='6' width='96' height='54' rx='4' fill='#1a1a1a' stroke='#888' stroke-width='2'/>" +
        "<rect x='94' y='60' width='12' height='8' fill='#666'/>" +
        // Shoulders, neck, ears, the raised arm, the head from behind, then the arm's hidden part
        "<path d='M22 " + (H - 22) + " Q24 166 100 160 Q176 166 178 " + (H - 22) + " Z' fill='" + body + "'/>" +
        "<rect x='86' y='140' width='28' height='26' fill='" + head + "'/>" +
        "<ellipse cx='58' cy='112' rx='7' ry='12' fill='" + head + "'/><ellipse cx='142' cy='112' rx='7' ry='12' fill='" + head + "'/>" +
        armSolid +
        "<ellipse " + headShape + " fill='" + head + "'/>" +
        armHidden +
        label("left") + label("right") +
        "</svg>"
    )
}

// Head-free diagrams: a screen with the task's content, the participant's two eyes below it (their
// left on the left), and a dashed line of sight from the open eye to the `target` on the screen.
// `eyes` gives each eye's state: "open", "closed" (a lid with lashes) or "covered" (a plain grey
// rectangle over the eye); the label of the eye that is not open is highlighted. Returns SVG markup, `width`
// CSS px wide.
function screenEyesFigure(screenContent, target, eyes, width = 300, labels = true) {
    const W = 300
    const H = 230
    const at = { left: [118, 182], right: [182, 182] } // the eyes' centres
    const openEye = ([x, y]) =>
        "<path d='M" + (x - 22) + " " + y + " Q" + x + " " + (y - 16) + " " + (x + 22) + " " + y +
        " Q" + x + " " + (y + 16) + " " + (x - 22) + " " + y + " Z' fill='#eee'/>" +
        "<circle cx='" + x + "' cy='" + y + "' r='7' fill='#556'/><circle cx='" + x + "' cy='" + y + "' r='3' fill='#000'/>"
    const closedEye = ([x, y]) =>
        "<path d='M" + (x - 22) + " " + y + " Q" + x + " " + (y + 12) + " " + (x + 22) + " " + y +
        "' stroke='#ccc' stroke-width='2.5' fill='none' stroke-linecap='round'/>" +
        [-12, -4, 4, 12].map((dx) => "<path d='M" + (x + dx) + " " + (y + 6 - Math.abs(dx) / 4) + " l" + dx / 6 + " 7' stroke='#ccc' stroke-width='2' stroke-linecap='round'/>").join("")
    // A plain grey rectangle over the eye
    const cover = ([x, y]) =>
        "<rect x='" + (x - 27) + "' y='" + (y - 17) + "' width='54' height='34' rx='4' fill='#8c8c8c' stroke='#333' stroke-width='1.5'/>"
    const drawEye = (side) =>
        eyes[side] === "open" ? openEye(at[side]) : eyes[side] === "closed" ? closedEye(at[side]) : openEye(at[side]) + cover(at[side])
    const label = (side) =>
        "<text x='" + at[side][0] + "' y='" + (H - 24) + "' text-anchor='middle' font-size='13' fill='" + (eyes[side] === "open" ? "#ccc" : "#fc6") +
        "'>" + side + " eye<tspan x='" + at[side][0] + "' dy='16' font-weight='700'>" + eyes[side] + "</tspan></text>"
    const sight = ["left", "right"]
        .filter((side) => eyes[side] === "open")
        .map((side) => "<path d='M" + at[side][0] + " " + (at[side][1] - 10) + " L" + target[0] + " " + target[1] + "' stroke='#ddd' stroke-width='1.5' stroke-dasharray='5 4'/>")
        .join("")
    // `screenContent` null: the eyes and their labels only, without the screen or line of sight
    // Without labels, cropped just below the eyes
    const bottom = labels ? H : 206
    const box = screenContent === null ? [70, 150, 160, bottom - 150] : [0, 0, W, bottom]
    return (
        "<svg class='eye-figure' viewBox='" + box.join(" ") + "' width='" + width + "' height='" + Math.round((width * box[3]) / box[2]) +
        "' aria-hidden='true'>" +
        (screenContent === null ? "" : "<rect x='10' y='10' width='280' height='118' rx='6' fill='#111' stroke='#888' stroke-width='2'/>" + screenContent + sight) +
        drawEye("left") + drawEye("right") + (labels ? label("left") + label("right") : "") +
        "</svg>"
    )
}

// The blind-spot step: the white square near the screen's right edge and the red dot partway across
// (moving left); left eye open, looking at the square; right eye closed
function blindSpotFigure(width = 300) {
    const square = [250, 70]
    const dot = [178, 70]
    const content =
        "<rect x='" + (square[0] - 8) + "' y='" + (square[1] - 8) + "' width='16' height='16' fill='#ddd'/>" +
        "<circle cx='" + dot[0] + "' cy='" + dot[1] + "' r='7' fill='#e33'/>" +
        "<path d='M" + (dot[0] - 14) + " " + dot[1] + " L" + (dot[0] - 46) + " " + dot[1] + "' stroke='#e33' stroke-opacity='0.6' stroke-width='2' stroke-dasharray='3 3'/>" +
        "<path d='M" + (dot[0] - 46) + " " + dot[1] + " l7 -5 l0 10 z' fill='#e33' fill-opacity='0.6'/>"
    return screenEyesFigure(content, [square[0], square[1] + 10], { left: "open", right: "closed" }, width, false)
}

// Tasks with one eye covered (B): an empty screen, a grey rectangle over the `covered` eye ("left"
// or "right"), the other open and looking at the screen's centre. `screen` false: the eyes only
// (during the task, where the instructions' full diagram is already known).
function coveredEyeFigure(covered, width = 300, screen = true, labels = !screen) {
    const eyes = covered === "left" ? { left: "covered", right: "open" } : { left: "open", right: "covered" }
    // By default, with the screen (the instructions, which have a caption): no eye labels
    return screenEyesFigure(screen ? "" : null, [150, 69], eyes, width, labels)
}

// The same, eyes only, without labels (task B, before each setting)
const coveredEyesOnly = (covered, width) => coveredEyeFigure(covered, width, false, false)

// Both eyes open (C's first block): `covered` "none" gives both eyes open, each with its line of
// sight to the screen's centre; "left" or "right" is coveredEyeFigure. `screen` false: eyes only.
function eyesFigure(covered, width = 300, screen = true, labels = !screen) {
    if (covered !== "none") return coveredEyeFigure(covered, width, screen, labels)
    return screenEyesFigure(screen ? "" : null, [150, 69], { left: "open", right: "open" }, width, labels)
}
// Eyes only, without labels (task C, before each setting)
const eyesOnly = (covered, width) => eyesFigure(covered, width, false, false)

// A figure with its caption, e.g. eyeFigureBox("right", "Cover your <b>RIGHT</b> eye"). `draw` is
// the figure's function (eyeFigure, or coveredEyeFigure for task B).
function eyeFigureBox(covered, caption, width = 160, draw = eyeFigure) {
    return "<figure class='eye-box'>" + draw(covered, width) + "<figcaption>" + caption + "</figcaption></figure>"
}

// --- Visual angle ------------------------------------------------------------------------------
// From the calibration (calibration/calibration.js): CSS pixels per mm and viewing distance in mm.
// Canvases of tasks B and C are drawn in *device* pixels (CSS px x devicePixelRatio), so that
// sub-pixel steps are real on high-density screens. Sizes are converted at the screen centre
// (symmetric about the line of sight), which is where those stimuli are.
const VisualAngle = {
    pxPerMm: null, // CSS px per mm
    distanceMm: null,
    set(pxPerMm, distanceMm) {
        this.pxPerMm = pxPerMm
        this.distanceMm = distanceMm
    },
    // Device pixels spanned by `deg` degrees, centred on the line of sight
    degToDevicePx(deg) {
        const mm = 2 * this.distanceMm * Math.tan((deg * Math.PI) / 360)
        return mm * this.pxPerMm * (window.devicePixelRatio || 1)
    },
    arcminToDevicePx(arcmin) {
        return this.degToDevicePx(arcmin / 60)
    },
    devicePxToArcmin(px) {
        const mm = px / (this.pxPerMm * (window.devicePixelRatio || 1))
        return ((2 * Math.atan(mm / (2 * this.distanceMm)) * 180) / Math.PI) * 60
    },
    // Arcmin per CSS pixel at the screen centre (logged with the calibration)
    arcminPerCssPx() {
        return ((2 * Math.atan(1 / (2 * this.pxPerMm * this.distanceMm)) * 180) / Math.PI) * 60
    },
}

// Make a canvas cover the window at device-pixel resolution. Returns {width, height} in device px.
function fitCanvasToWindow(canvas) {
    const dpr = window.devicePixelRatio || 1
    canvas.style.width = window.innerWidth + "px"
    canvas.style.height = window.innerHeight + "px"
    canvas.width = Math.round(window.innerWidth * dpr)
    canvas.height = Math.round(window.innerHeight * dpr)
    return { width: canvas.width, height: canvas.height }
}

// --- Colours -----------------------------------------------------------------------------------
// The equiluminant red and blue of every task (red scaled down in linear light to blue's
// luminance), taken from the stimulus port so they are exactly task A's full-strength colours.
function equiluminantColors() {
    const p = Chromostereopsis.parameters({ color1: "red", color2: "blue", equiluminant: true, illusion_strength: 1 })
    return { red: p.Color_Inner_Left, blue: p.Color_Surround_Left }
}

// The two lights added together in linear light: the magenta of task B, which holds the full red
// and the full blue light at once. A red bar on it is then the background *minus* its blue light,
// so its retinal image is displaced as a blue one would be, which is what reverses the optical
// (TCA) prediction (Winn et al.).
function addLights(rgb1, rgb2) {
    const a = Chromostereopsis.srgbToLinear(rgb1)
    const b = Chromostereopsis.srgbToLinear(rgb2)
    return Chromostereopsis.linearToSrgb(a.map((v, i) => v + b[i]))
}

// Paint a background and shapes with anti-aliased edges, the edge pixels being mixed with the
// background in linear light (so a sub-pixel shift moves the light without changing its total).
// Each shape has a `color`, a `bbox` [x0, y0, x1, y1] (device px) and `coverage(x, y)`, the
// proportion (0-1) of pixel (x, y) it covers. Shapes must not overlap. Only the region the shapes
// span is painted pixel by pixel, so redrawing on every key press stays fast on large screens.
function paintShapes(ctx, width, height, background, shapes) {
    ctx.fillStyle = "rgb(" + background.join(",") + ")"
    ctx.fillRect(0, 0, width, height)
    if (!shapes.length) return
    const rx0 = Math.max(0, Math.floor(Math.min(...shapes.map((s) => s.bbox[0]))))
    const ry0 = Math.max(0, Math.floor(Math.min(...shapes.map((s) => s.bbox[1]))))
    const rx1 = Math.min(width, Math.ceil(Math.max(...shapes.map((s) => s.bbox[2]))))
    const ry1 = Math.min(height, Math.ceil(Math.max(...shapes.map((s) => s.bbox[3]))))
    const w = rx1 - rx0
    const h = ry1 - ry0
    if (w <= 0 || h <= 0) return
    const image = ctx.createImageData(w, h)
    const d = image.data
    for (let i = 0; i < d.length; i += 4) {
        d[i] = background[0]
        d[i + 1] = background[1]
        d[i + 2] = background[2]
        d[i + 3] = 255
    }
    const bgLin = Chromostereopsis.srgbToLinear(background)
    for (const shape of shapes) {
        const colLin = Chromostereopsis.srgbToLinear(shape.color)
        const x0 = Math.max(rx0, Math.floor(shape.bbox[0]))
        const y0 = Math.max(ry0, Math.floor(shape.bbox[1]))
        const x1 = Math.min(rx1, Math.ceil(shape.bbox[2]))
        const y1 = Math.min(ry1, Math.ceil(shape.bbox[3]))
        for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
                const c = shape.coverage(x, y)
                if (c <= 0) continue
                const rgb = c >= 1 ? shape.color : Chromostereopsis.linearToSrgb(colLin.map((v, k) => c * v + (1 - c) * bgLin[k]))
                const i = ((y - ry0) * w + (x - rx0)) * 4
                d[i] = rgb[0]
                d[i + 1] = rgb[1]
                d[i + 2] = rgb[2]
            }
        }
    }
    ctx.putImageData(image, rx0, ry0)
}

// A rectangle with sub-pixel horizontal edges (x0, x1 may be fractional) and whole-pixel rows
function rectShape(x0, y0, x1, y1, color) {
    return {
        color: color,
        bbox: [x0, y0, x1, y1],
        coverage: (x, y) => (y < Math.round(y0) || y >= Math.round(y1) ? 0 : Math.max(0, Math.min(x + 1, x1) - Math.max(x, x0))),
    }
}

// A disc with an anti-aliased edge: coverage from the distance of the pixel centre to the edge
function discShape(cx, cy, radius, color) {
    return {
        color: color,
        bbox: [cx - radius - 1, cy - radius - 1, cx + radius + 1, cy + radius + 1],
        coverage: (x, y) => {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            return Math.max(0, Math.min(1, radius - d + 0.5))
        },
    }
}
