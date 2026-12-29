/* sample.js — stages 4–5: per-annulus radial profiles → boundary contour r(θ).
   No edge detection, no contour tracing: sample radially through the
   homography, SELF-NORMALIZE the profile (review F9: an absolute threshold would
   quietly reintroduce intensity dependence), and locate the 0.5 crossing subpixel.
   Each angle also records its source ROW — the rolling-shutter timestamp hook
   (review F2): carried now, corrected when Phase 0 shows it matters. */
(function (global) {
  "use strict";

  function G() { return (typeof module !== "undefined" && module.exports) ? require("./geom.js") : global.OC.geom; }
  function PR() { return (typeof module !== "undefined" && module.exports) ? require("./profile.js") : global.OC.profile; }

  var TAU = Math.PI * 2;

  /* Pixels per canonical unit, measured from H itself. */
  function unitScale(H) {
    var g = G();
    var o = g.applyH(H, 0, 0), ux = g.applyH(H, 1, 0), uy = g.applyH(H, 0, 1);
    return (Math.hypot(ux[0] - o[0], ux[1] - o[1]) + Math.hypot(uy[0] - o[0], uy[1] - o[1])) / 2;
  }

  /* Sample one annulus's outer boundary at N angles.
     Returns { r: Float64Array(N) (NaN where no edge), found, contrast, rowMin, rowMax }. */
  // Cached cos/sin for the angular grid — identical across every ring and
  // frame (N is fixed), so the ~256 trig pairs are computed once, not per call.
  var _trigN = 0, _cosT = null, _sinT = null;
  function trigTable(N) {
    if (N !== _trigN) {
      _cosT = new Float64Array(N); _sinT = new Float64Array(N);
      for (var i = 0; i < N; i++) { var th = TAU * i / N; _cosT[i] = Math.cos(th); _sinT[i] = Math.sin(th); }
      _trigN = N;
    }
    return { cos: _cosT, sin: _sinT };
  }

  function sampleBoundary(img, H, annulus, opts) {
    opts = opts || {};
    var g = G();
    var N = opts.N || 256;
    var win = PR().sampleWindow(annulus);
    var scalePx = opts.scalePx || unitScale(H);
    var drUnits = Math.max(0.35 / scalePx, (win.hi - win.lo) / 240);
    var S = Math.max(12, Math.ceil((win.hi - win.lo) / drUnits) + 1);

    var r = new Float64Array(N);
    var found = 0, contrastSum = 0, rowMin = Infinity, rowMax = -Infinity;
    var prof = new Float64Array(S);
    var valScale = img.norm || 1; // Uint8 camera frames carry norm:255; synthetic Float32 default 1
    var bilinear = g.bilinear;
    // Along a fixed-angle ray the homography is linear-over-linear in the
    // radius, so applyH(H, r·cx, r·sy) factors into per-angle constants and
    // the inner loop steps by pure addition — no matrix multiply, no [x,y]
    // allocation per sample (this call ran ~58M times per decode). The sample
    // POINTS are identical to the old applyH path; only the arithmetic moved.
    var H0 = H[0], H1 = H[1], H2 = H[2], H3 = H[3], H4 = H[4], H5 = H[5], H6 = H[6], H7 = H[7], H8 = H[8];
    var trig = trigTable(N), cosT = trig.cos, sinT = trig.sin;

    for (var i = 0; i < N; i++) {
      var cx = cosT[i], sy = sinT[i];
      var ax = H0 * cx + H1 * sy, ay = H3 * cx + H4 * sy, aw = H6 * cx + H7 * sy;
      var nx = win.lo * ax + H2, ny = win.lo * ay + H5, w = win.lo * aw + H8;
      var dnx = ax * drUnits, dny = ay * drUnits, dw = aw * drUnits;
      var lo = Infinity, hi = -Infinity;
      for (var s = 0; s < S; s++) {
        var iw = 1 / w;
        var v = bilinear(img, nx * iw, ny * iw);
        prof[s] = v;
        if (v < lo) lo = v; if (v > hi) hi = v;
        nx += dnx; ny += dny; w += dw;
      }
      var contrast = (hi - lo) / valScale;
      contrastSum += contrast;
      if (contrast < 0.03) { r[i] = NaN; continue; }

      // Light 3-tap smooth, then normalized crossing with the strongest slope.
      // v2 annuli and outward-facing v3 edges cross UPWARD (fill→bg walking out);
      // v3 inner-facing edges (crossing: "down") cross bg→fill — the flipped
      // mode the v3 contract's sampler item names. Same subpixel math, sense
      // inverted; everything downstream reads the contour identically.
      var down = annulus.crossing === "down";
      var bestIdx = -1, bestSlope = 0;
      var qPrev = norm(prof, 0, lo, hi);
      // THE KNIFE-EDGE (2026-12-29): a blended look — the camera's exposure
      // straddling a frame change — has a plateau at the midpoint grey, and on
      // 8-bit frames that plateau normalizes to EXACTLY 0.5. A bare `>= 0.5`
      // then hangs on the last bit: float64 lands on 0.5 and takes the first
      // ramp, the GPU sampler's float32 (gpusample.js, the same arithmetic)
      // lands a hair under and takes the second ramp, two edges apart — the
      // field beacon's lost chunk passes. The threshold carries a margin of
      // 1e-5 on both sides: the first ramp that reaches the midpoint counts,
      // as it always did here, and a rounding of 1e-7 cannot change the pick.
      // The refinement below still interpolates to 0.5 itself.
      var EPS = 1e-5;
      for (var s2 = 1; s2 < S; s2++) {
        var q = norm(prof, s2, lo, hi);
        if (down ? (qPrev >= 0.5 + EPS && q < 0.5 + EPS) : (qPrev < 0.5 - EPS && q >= 0.5 - EPS)) {
          var slope = down ? qPrev - q : q - qPrev;
          // the FIRST of two crossings whose slopes are within 1e-6 of each
          // other wins (2026-12-29): the GPU sampler (gpusample.js) computes
          // the same profile in float32, and a bare > let its rounding pick
          // the later crossing on a camera's quantized, noisy rays — a few
          // rays per million 0.06 units off, enough to cost the beacon chunk
          // passes. For float64 alone the tolerance changes nothing: two
          // continuous slopes do not land within 1e-6 of each other.
          if (slope > bestSlope + 1e-6) { bestSlope = slope; bestIdx = s2; }
        }
        qPrev = q;
      }
      if (bestIdx < 0) { r[i] = NaN; continue; }
      var q0 = norm(prof, bestIdx - 1, lo, hi), q1 = norm(prof, bestIdx, lo, hi);
      var frac = (0.5 - q0) / (q1 - q0);
      var rEdge = win.lo + (bestIdx - 1 + frac) * drUnits;
      r[i] = rEdge;
      found++;
      var ptE = g.applyH(H, rEdge * cx, rEdge * sy);
      if (ptE[1] < rowMin) rowMin = ptE[1];
      if (ptE[1] > rowMax) rowMax = ptE[1];
    }

    return { r: r, found: found, N: N, contrast: contrastSum / N, rowMin: rowMin, rowMax: rowMax };
  }

  function norm(prof, s, lo, hi) {
    var a = prof[Math.max(0, s - 1)], b = prof[s], c = prof[Math.min(prof.length - 1, s + 1)];
    return (((a + 2 * b + c) / 4) - lo) / (hi - lo);
  }

  /* Fill NaN gaps by circular linear interpolation; returns fraction filled or -1 if hopeless. */
  function fillGaps(r) {
    var N = r.length, nan = 0;
    for (var i = 0; i < N; i++) if (isNaN(r[i])) nan++;
    if (nan === 0) return 0;
    if (nan > N * 0.2) return -1;
    for (var j = 0; j < N; j++) {
      if (!isNaN(r[j])) continue;
      var a = j, b = j;
      var guard = 0;
      while (isNaN(r[(a + N - 1) % N]) && guard++ < N) a = (a + N - 1) % N;
      guard = 0;
      while (isNaN(r[(b + 1) % N]) && guard++ < N) b = (b + 1) % N;
      var pa = (a + N - 1) % N, pb = (b + 1) % N;
      var span = ((b - a + N) % N) + 2;
      var t = ((j - a + N) % N) + 1;
      r[j] = r[pa] + (r[pb] - r[pa]) * (t / span);
    }
    return nan / N;
  }

  var API = { sampleBoundary: sampleBoundary, fillGaps: fillGaps, unitScale: unitScale };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  global.OC = global.OC || {}; global.OC.sample = API;
})(typeof window !== "undefined" ? window : globalThis);
