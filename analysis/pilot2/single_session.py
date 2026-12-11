"""Pilot 2: analysis of a single session (e.g. a test run), standard library only.

    python analysis/pilot2/single_session.py data/pilot2/manual/<file>.json

Prints session timing, calibration, each task's results and data checks. A quick check of one
session, not the pilot's analysis (that is to be written as analysis.qmd, in R, like pilot 1's).
"""
import json, math, sys, statistics as st
from collections import defaultdict
from datetime import datetime

d = json.load(open(sys.argv[1]))
A, B, C, D = d["size_trials"], d["vernier_trials"], d["match_trials"], d["depth_trials"]

def solve(M, v):
    n = len(v); M = [row[:] + [v[i]] for i, row in enumerate(M)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c])); M[c], M[p] = M[p], M[c]
        for r in range(n):
            if r != c:
                f = M[r][c] / M[c][c]
                M[r] = [a - f * b for a, b in zip(M[r], M[c])]
    return [M[i][n] / M[i][i] for i in range(n)]

def inverse(M):
    n = len(M)
    cols = [solve(M, [1.0 if i == j else 0.0 for i in range(n)]) for j in range(n)]
    return [[cols[j][i] for j in range(n)] for i in range(n)]

def logit_fit(X, y, iters=50):
    k = len(X[0]); b = [0.0] * k
    for _ in range(iters):
        p = [1 / (1 + math.exp(-sum(bi * xi for bi, xi in zip(b, x)))) for x in X]
        H = [[sum(p[n] * (1 - p[n]) * X[n][i] * X[n][j] for n in range(len(X))) for j in range(k)] for i in range(k)]
        g = [sum((y[n] - p[n]) * X[n][i] for n in range(len(X))) for i in range(k)]
        step = solve(H, g); b = [bi + s for bi, s in zip(b, step)]
        if max(abs(s) for s in step) < 1e-8: break
    cov = inverse(H)
    return b, [math.sqrt(cov[i][i]) for i in range(k)]

def show(name, b, se):
    for n, bi, si in zip(name, b, se):
        print(f"    {n:28s} {bi:8.3f}  SE {si:6.3f}  95% CI [{bi-1.96*si:7.3f}, {bi+1.96*si:7.3f}]  z {bi/si:6.2f}")

print("=== Session ===")
s = d["session"]
t0 = datetime.fromisoformat(s["start_time"].replace("Z", "+00:00")); t1 = datetime.fromisoformat(s["end_time"].replace("Z", "+00:00"))
print("  total", round((t1 - t0).total_seconds() / 60, 1), "min (consent to end screen)")
a_start = A[0]["stimulus_onset"]; a_end = A[-1]["stimulus_onset"] + A[-1]["rt"]
d_start = D[0]["stimulus_onset"]; d_end = D[-1]["stimulus_onset"] + D[-1]["rt"]
print("  task A", round((a_end - a_start) / 60000, 1), "min (first stimulus to last response)")
print("  tasks B + C incl. instructions", round((d_start - a_end) / 60000, 1), "min;",
      "B adjusting", round(sum(t["rt"] for t in B) / 60000, 1), "min, C adjusting", round(sum(t["rt"] for t in C) / 60000, 1), "min")
print("  task D", round((d_end - d_start) / 60000, 1), "min")
print("  before task A (consent, demographics, calibration, instructions) ~",
      round((t1 - t0).total_seconds() / 60 - (d_end - a_start) / 60000, 1), "min")

print("\n=== Task A ===")
acc = st.mean(t["correct"] for t in A)
print(f"  accuracy {acc:.1%}, median RT {st.median(t['rt'] for t in A):.0f} ms, fast <200 ms: {sum(t['rt']<200 for t in A)}, slow >5 s: {sum(t['rt']>5000 for t in A)}, left presses {st.mean(t['response']=='ArrowLeft' for t in A):.1%}")
by = defaultdict(list)
for t in A: by[abs(t["parameters"]["Difference"])].append(t["correct"])
print("  accuracy by |difference|:", ", ".join(f"{k}: {st.mean(v):.0%} (n={len(v)})" for k, v in sorted(by.items())))
by = defaultdict(list)
for t in A: by[t["parameters"]["Density"]].append(t["correct"])
print("  accuracy by density:", ", ".join(f"{k}: {st.mean(v):.0%} (n={len(v)})" for k, v in sorted(by.items())))
# P(left) ~ difference (per 10% area) + strength (+ = red disc on left): + strength = red judged larger
X = [[1, t["parameters"]["Difference"] * 10, t["parameters"]["Illusion_Strength"]] for t in A]
y = [1 if t["response"] == "ArrowLeft" else 0 for t in A]
b, se = logit_fit(X, y)
print("  logistic P(left):")
show(["intercept (left bias)", "difference (per 10% area)", "illusion strength"], b, se)
print(f"  -> strength effect {'+ = red disc judged LARGER' if b[2]>0 else '- = red disc judged SMALLER'}; at full strength, equivalent to {abs(b[2]/b[1])*10:.1f}% area")
by = defaultdict(list)
for t in A: by[t["parameters"]["Illusion_Strength"]].append(t["response"] == "ArrowLeft")
print("  P(left) by strength:", ", ".join(f"{k:+.2f}: {st.mean(v):.2f}" for k, v in sorted(by.items())))
for dens in sorted({t["parameters"]["Density"] for t in A}):
    sub = [t for t in A if t["parameters"]["Density"] == dens]
    b2, se2 = logit_fit([[1, t["parameters"]["Difference"] * 10, t["parameters"]["Illusion_Strength"]] for t in sub],
                        [1 if t["response"] == "ArrowLeft" else 0 for t in sub])
    print(f"  density {dens}: strength {b2[2]:.3f} (SE {se2[2]:.3f})")
for half, blocks in (("blocks 1-2", (1, 2)), ("blocks 3-4", (3, 4))):
    sub = [t for t in A if t["block"] in blocks]
    b2, se2 = logit_fit([[1, t["parameters"]["Difference"] * 10, t["parameters"]["Illusion_Strength"]] for t in sub],
                        [1 if t["response"] == "ArrowLeft" else 0 for t in sub])
    print(f"  {half}: strength {b2[2]:.3f} (SE {se2[2]:.3f})")

print("\n=== Task B ===")
print("  eye checks failed:", sum(not t["eye_check"] for t in B), "of", len(B))
cell = defaultdict(list)
for t in B: cell[(t["background"], t["eye_viewing"])].append(t["offset_arcmin"])
for k, v in sorted(cell.items()):
    print(f"  {k[0]:8s} viewing {k[1]:5s}: offsets {[round(x,2) for x in v]}  mean {st.mean(v):+.2f}  SD {st.stdev(v):.2f}  SE {st.stdev(v)/math.sqrt(len(v)):.2f} arcmin")
for eye in ("left", "right"):
    bl, mg = st.mean(cell[("black", eye)]), st.mean(cell[("magenta", eye)])
    print(f"  {eye} eye: black {bl:+.2f} -> magenta {mg:+.2f}: {'REVERSES' if bl*mg<0 else 'same sign'}")
diff = st.mean(cell[("black", "left")]) - st.mean(cell[("black", "right")])
print(f"  predictor (left - right eye, black): {diff:+.2f} arcmin")
for top in ("red", "blue"):
    v = [t["offset_arcmin"] for t in B if t["top_color"] == top and t["background"] == "black"]
    print(f"  black, {top} on top: mean {st.mean(v):+.2f}")
print("  start vs final (black): r =", round(st.correlation([t["start_offset_red_arcmin"] for t in B if t["background"]=="black"], [t["offset_arcmin"] for t in B if t["background"]=="black"]), 2))
changes = lambda t: t.get("n_changes", t.get("n_steps"))  # n_steps: sessions before the slider
print("  arcmin per device px", B[0]["arcmin_per_device_px"], "; median changes", st.median(changes(t) for t in B), "; median time", round(st.median(t["rt"] for t in B)/1000, 1), "s")
if "n_reversals" in B[0]:
    print("  median reversals", st.median(t["n_reversals"] for t in B), "; median time to first change", round(st.median(t["rt_first_input"] or 0 for t in B)/1000, 1), "s")

print("\n=== Task C ===")
print("  eye checks failed:", sum(t["eye_check"] is False for t in C))
for cond in ("binocular", "monocular"):
    v = [t["red_blue_ratio"] for t in C if t["condition"] == cond]
    g = math.exp(st.mean(math.log(x) for x in v)); sl = st.stdev(math.log(x) for x in v)
    print(f"  {cond:9s}: ratios {[round(x,3) for x in v]}  geo mean {g:.3f}  SE(log) {sl/math.sqrt(len(v)):.3f}")
    for col in ("red", "blue"):
        vv = [t["red_blue_ratio"] for t in C if t["condition"] == cond and t["adjusted_color"] == col]
        print(f"      adjusting {col}: geo mean {math.exp(st.mean(math.log(x) for x in vv)):.3f}")
lb = [math.log(t["red_blue_ratio"]) for t in C if t["condition"] == "binocular"]
lm = [math.log(t["red_blue_ratio"]) for t in C if t["condition"] == "monocular"]
dd = st.mean(lb) - st.mean(lm); sed = math.sqrt(st.variance(lb)/len(lb) + st.variance(lm)/len(lm))
print(f"  binocular - monocular (log): {dd:+.3f} (SE {sed:.3f}) = {(math.exp(dd)-1)*100:+.1f}% red diameter")
by = defaultdict(list)
for t in C: by[t["condition"]].append(t["start_ratio"])
if "n_reversals" in C[0]:
    print("  median changes", st.median(t["n_changes"] for t in C), "; median reversals", st.median(t["n_reversals"] for t in C),
          "; Enter refused", sum(t["n_refused"] for t in C), "times in", sum(t["n_refused"] > 0 for t in C), "settings")
print("  start vs final ratio r =", round(st.correlation([t["start_ratio"] for t in C], [t["ratio"] for t in C]), 2), "; median time", round(st.median(t["rt"] for t in C)/1000, 1), "s")

print("\n=== Task D ===")
rn = [t["red_nearer"] for t in D]
print(f"  depth score (mean red_nearer) {st.mean(rn):+.3f}  SD {st.stdev(rn):.3f}  SE {st.stdev(rn)/math.sqrt(len(rn)):.3f}")
print(f"  figure-in-front (mean circle_nearer) {st.mean(t['circle_nearer'] for t in D):+.3f}")
for col in ("red", "blue"):
    v = [t["circle_nearer"] for t in D if t["disc_color"] == col]
    print(f"  {col} disc: circle_nearer {[round(x,2) for x in v]}")
print(f"  trials red>0.1: {sum(x>0.1 for x in rn)}, blue (<-0.1): {sum(x<-0.1 for x in rn)}, neutral: {sum(abs(x)<=0.1 for x in rn)}")
print("  median RT", round(st.median(t["rt"] for t in D)/1000, 1), "s; clicks", st.mean(t["n_clicks"] for t in D))

print("\n=== Data checks ===")
for name, rows in (("size", A), ("vernier", B), ("match", C), ("depth", D)):
    nulls = sorted({k for t in rows for k, v in t.items() if v is None})
    print(f"  {name}: {len(rows)} rows, keys with null: {nulls}")
print("  correct flag consistent:", all((t["parameters"]["Difference"] > 0) == (t["correct_response"] == "ArrowLeft") for t in A))
print("  density counts:", {k: sum(t["parameters"]["Density"] == k for t in A) for k in (0.5, 0.75, 1)})
print("  gap:", {t["parameters"]["Gap"] for t in A}, "; canvas", A[0]["parameters"]["Width"], "x", A[0]["parameters"]["Height"])
print("  B colours", B[0]["red_rgb"], B[0]["blue_rgb"], "magenta", [t["background_rgb"] for t in B if t["background"]=="magenta"][0])
print("  B top/eye balance:", {k: sum(1 for t in B if (t["background"], t["eye_covered"], t["top_color"]) == k) for k in {(t["background"], t["eye_covered"], t["top_color"]) for t in B}})
print("  C balance:", {k: sum(1 for t in C if (t["condition"], t["adjusted_color"], t["adjusted_side"]) == k) for k in {(t["condition"], t["adjusted_color"], t["adjusted_side"]) for t in C}})
print("  design keys:", list(d["design"].keys()))
