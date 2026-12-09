// Helpers shared by every task of the session: randomisation, timing, keyboard input, visual-angle
// conversion and drawing in linear light. Loads after stimulus.js and before the tasks' files.
//
// Pilot 2 is keyboard only (desktop and laptop; see the gate in experiment.js), so there are no
// touch code paths. Task D's slider is the one mouse response.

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

// Method of adjustment. Calls `onStep(direction, coarse)` for each press of an `increase` or
// `decrease` key (held-down repeats included, so a held key keeps moving; Shift = coarse step), and
// resolves when Enter is pressed, at least `minTime` ms after the start (so a stray Enter from the
// previous screen cannot confirm at once). Resolves {time, n_steps}. An aborted `signal` stops it
// (the promise then never resolves).
function adjust({ increase, decrease, onStep, minTime = 400, signal = null }) {
    return new Promise((resolve) => {
        const start = performance.now()
        let steps = 0
        function onKey(event) {
            const key = keyName(event)
            if (key === increase || key === decrease) {
                event.preventDefault()
                steps++
                onStep(key === increase ? 1 : -1, event.shiftKey)
            } else if (key === "Enter" && !event.repeat && performance.now() - start >= minTime) {
                event.preventDefault()
                document.removeEventListener("keydown", onKey)
                resolve({ time: performance.now(), n_steps: steps })
            }
        }
        document.addEventListener("keydown", onKey)
        if (signal) signal.addEventListener("abort", () => document.removeEventListener("keydown", onKey))
    })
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
