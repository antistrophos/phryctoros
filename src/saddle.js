/* saddle.js — quadrant swap-target detection + constellation solve
   (v3.1 amendment 2: saddle-first registration).

   The mark: a disc of radius R whose quadrants alternate shade/background,
   polarity inverted inside the swap circle at 0.5R (emission.quadrantCov).
   Three properties carry the whole design:
     1. The crossing point is PROJECTIVELY EXACT — the two boundary lines map
        to lines under any homography, so their intersection is the true
        projected center. No eccentricity bias (the failure that killed the
        circle-center DLT at angle).
     2. The pattern is CENTRALLY SYMMETRIC, and central symmetry survives any
        linear map — so odd angular harmonics vanish at ANY pose. The
        detector's |c2| >> |c1|,|c3| gate is tilt-immune, and it is the
        anti-decoy discriminator: QR corners and texture junk have no such
        symmetry.
     3. The swap circle gives a radial 2nd-harmonic profile with two lobes in
        ANTI-PHASE — a signature no accidental saddle (QR module diagonals
        included) reproduces, plus a size estimate (flip radius = 0.5R).

   Detection: pyramid ring-response scan (16-point rings, radius 5px/level)
   → per-candidate radial-profile verify → cross-selective Förstner subpixel
   (gradients on the crossing lines vote for the center; ring/ellipse edges,
   whose gradients run radial, are weighted out — keeping the refined point
   exact under tilt). Constellation: 4-subset enumeration ordered by angle,
   scored by the fold's φ2 pattern (each plate corner is oriented radially
   from plate center, so a quarter turn carries every mark onto the next
   corner with its diagonal turned along: on an UNKEYED plate roll resolves
   mod 90°, the constellation keeps the labelling of least roll, and DPSK
   absorbs the roll; on a KEYED plate — plate.corners.key names one corner
   whose mark is turned an EIGHTH, its dark lobes along the plate's x axis,
   "TL" on the a42qx/a44qx plates — the true labelling scores a clean φ2
   match and every other carries at least two quarter-turn mismatches, a
   mean of π/4 against the 0.7 gate, so the labelling is the plate's own and
   roll reads in full) + per-corner scale coherence + a flat-circle
   band-contrast gate; then the centre target (quadrant3) joins the pose as
   a fifth correspondence by least squares (refineCentre). Three corners
   and the centre target hold a pose when one corner is lost (solvePartial
   and trackPartial, below).

   WHY AN EIGHTH AND NOT A QUARTER (2026-12-25, T24i's first run). A
   quadrant mark has two states, its dark lobes on one plate diagonal or the
   other, and a mirror of the plate swaps the two along with the corners; so
   every two-state colouring of four corners keeps one mirror symmetry, and
   a plate with one mark turned a QUARTER is its own mirror image turned a
   quarter — the solve read the mirrored frame as an upright plate rolled
   90°. The eighth turn is a third state no turn or mirror of the fold
   reproduces: the eight labellings (four turns × two windings) are all
   distinct. Mirrored captures therefore produce reversed winding and are
   refused by default (C9: handedness is never guessed from an achiral
   frame); with opts.mirror "read" the reversed winding is tried too and a
   lock reports mirrored: true — the sight's handedness row, and since the
   ruling of 2026-12-26 the pipeline's own read when its mirror flag is
   unset (it then flips the frames and registers again). An unkeyed plate
   stays achiral — its mirror image registers as an upright plate — so the
   read is only offered from a keyed one. */
(function (global) {
  "use strict";

  function G() { return (typeof module !== "undefined" && module.exports) ? require("./geom.js") : global.OC.geom; }

  var NS = 16, RESP_RHO = 5;
  // Förstner refinement window cap. The window is meant to sit INSIDE the swap
  // circle (0.9·rFlip), but the cap stops it scaling once the mark is large —
  // so at big mark sizes the window covers a shrinking fraction of the target.
  // Overridable per call (opts.forstnerRadMax) so the cap can be measured
  // rather than assumed; 14 is the shipped default.
  var FORSTNER_RAD_MAX = 14;
  // The margin by which a quarter-turn labelling of a quad must beat rot 0 to
  // be taken (constellation): the φ2 pattern cannot tell them apart, so only
  // noise ever separates them, and noise stays well under this.
  var ROT_MARGIN = 0.02;
  var COS = [], SIN = [], C1R = [], C1I = [], C2R = [], C2I = [], C3R = [], C3I = [];
  (function () {
    for (var k = 0; k < NS; k++) {
      var th = 2 * Math.PI * k / NS;
      COS.push(Math.cos(th)); SIN.push(Math.sin(th));
      C1R.push(Math.cos(th)); C1I.push(-Math.sin(th));
      C2R.push(Math.cos(2 * th)); C2I.push(-Math.sin(2 * th));
      C3R.push(Math.cos(3 * th)); C3I.push(-Math.sin(3 * th));
    }
  })();

  function wrapPi(a) {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  /* Angular harmonics 1..3 on a 16-sample ring about (cx, cy). Returns null
     when the ring leaves the frame. phi2 = arg Σ (I−mean)·e^{−2iθ}; for a
     quadrant mark whose DARK diagonal sits at image angle β this reads
     π − 2β (asserted empirically by T24b — the convention the constellation
     scorer encodes). */
  function ringHarm(img, cx, cy, rho) {
    var w = img.w, h = img.h, d = img.data;
    if (cx - rho < 1 || cy - rho < 1 || cx + rho >= w - 2 || cy + rho >= h - 2) return null;
    var vals = new Float64Array(NS), m = 0;
    for (var k = 0; k < NS; k++) {
      var x = cx + rho * COS[k], y = cy + rho * SIN[k];
      var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      var o = y0 * w + x0;
      var v = d[o] * (1 - fx) * (1 - fy) + d[o + 1] * fx * (1 - fy) +
              d[o + w] * (1 - fx) * fy + d[o + w + 1] * fx * fy;
      vals[k] = v; m += v;
    }
    m /= NS;
    var a1r = 0, a1i = 0, a2r = 0, a2i = 0, a3r = 0, a3i = 0, ss = 0;
    for (var q = 0; q < NS; q++) {
      var dv = vals[q] - m;
      ss += dv * dv;
      a1r += dv * C1R[q]; a1i += dv * C1I[q];
      a2r += dv * C2R[q]; a2i += dv * C2I[q];
      a3r += dv * C3R[q]; a3i += dv * C3I[q];
    }
    var s = 2 / NS;
    return { mean: m, rms: Math.sqrt(ss / NS),
             m1: Math.hypot(a1r, a1i) * s, m2: Math.hypot(a2r, a2i) * s, m3: Math.hypot(a3r, a3i) * s,
             re2: a2r * s, im2: a2i * s, phi2: Math.atan2(a2i, a2r) };
  }

  /* Bilinear ×2, the pyramid's missing direction. downsample2 only ever makes
     marks SMALLER, so the scan's finest probe is RESP_RHO at level 0 and any
     swap-target under ~5 px radius in native pixels matches nothing at any
     level — however sharp and well exposed it is. Upsampling is the only way to
     hand the scan a smaller EFFECTIVE probe. Half-pixel centres (the -0.5/+0.5
     convention) so an upsampled coordinate divided by 2 lands back on the
     original sample grid. */
  function upsample2(img) {
    var w = img.w, h = img.h, d = img.data;
    if (w < 2 || h < 2) return { w: w, h: h, data: new Float32Array(d) };
    var w2 = w * 2, h2 = h * 2;
    var out = { w: w2, h: h2, data: new Float32Array(w2 * h2) };
    for (var y = 0; y < h2; y++) {
      var sy = (y + 0.5) * 0.5 - 0.5, y0 = Math.floor(sy), fy = sy - y0;
      if (y0 < 0) { y0 = 0; fy = 0; }
      if (y0 > h - 2) { y0 = h - 2; fy = 1; }
      var r0 = y0 * w, r1 = r0 + w, oo = y * w2;
      for (var x = 0; x < w2; x++) {
        var sx = (x + 0.5) * 0.5 - 0.5, x0 = Math.floor(sx), fx = sx - x0;
        if (x0 < 0) { x0 = 0; fx = 0; }
        if (x0 > w - 2) { x0 = w - 2; fx = 1; }
        var a = d[r0 + x0], b = d[r0 + x0 + 1], c = d[r1 + x0], e = d[r1 + x0 + 1];
        out.data[oo + x] = (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
      }
    }
    return out;
  }

  function downsample2(img) {
    var w2 = img.w >> 1, h2 = img.h >> 1, d = img.data;
    var out = { w: w2, h: h2, data: new Float32Array(w2 * h2) };
    for (var y = 0; y < h2; y++) {
      var o0 = (2 * y) * img.w, o1 = o0 + img.w, oo = y * w2;
      for (var x = 0; x < w2; x++) {
        var x2 = 2 * x;
        out.data[oo + x] = 0.25 * (d[o0 + x2] + d[o0 + x2 + 1] + d[o1 + x2] + d[o1 + x2 + 1]);
      }
    }
    return out;
  }

  /* Förstner subpixel: solve (Σ w·ggᵀ)·x = Σ w·ggᵀ·p over the window — the
     point every weighted gradient line passes through. crossOnly weights by
     sin⁴ of the angle between the gradient and the radius from the current
     estimate: crossing-line edges (tangential gradients) keep full weight,
     ring/ellipse edges (radial gradients) drop out — the projective-exactness
     selector. */
  function forstner(img, cx, cy, rad, crossOnly) {
    var w = img.w, h = img.h, d = img.data;
    var x0 = Math.max(1, Math.round(cx - rad)), x1 = Math.min(w - 2, Math.round(cx + rad));
    var y0 = Math.max(1, Math.round(cy - rad)), y1 = Math.min(h - 2, Math.round(cy + rad));
    if (x1 - x0 < 3 || y1 - y0 < 3) return null;
    var Sxx = 0, Sxy = 0, Syy = 0, Bx = 0, By = 0;
    for (var y = y0; y <= y1; y++) {
      var o = y * w + x0;
      for (var x = x0; x <= x1; x++, o++) {
        var gx = (d[o + 1] - d[o - 1]) * 0.5;
        var gy = (d[o + w] - d[o - w]) * 0.5;
        var g2 = gx * gx + gy * gy;
        if (g2 < 1e-8) continue;
        var wgt = 1;
        if (crossOnly) {
          var rx = x - cx, ry = y - cy, rr2 = rx * rx + ry * ry;
          if (rr2 > 1e-9) {
            var dot = gx * rx + gy * ry;
            wgt = 1 - (dot * dot) / (g2 * rr2);
            wgt *= wgt;
          }
        }
        var wxx = wgt * gx * gx, wxy = wgt * gx * gy, wyy = wgt * gy * gy;
        Sxx += wxx; Sxy += wxy; Syy += wyy;
        Bx += wxx * x + wxy * y;
        By += wxy * x + wyy * y;
      }
    }
    var det = Sxx * Syy - Sxy * Sxy;
    if (det < 1e-10) return null;
    var px = (Syy * Bx - Sxy * By) / det;
    var py = (Sxx * By - Sxy * Bx) / det;
    if (!isFinite(px) || !isFinite(py) || Math.hypot(px - cx, py - cy) > rad) return null;
    var tr = Sxx + Syy, disc = Math.sqrt(Math.max(0, tr * tr * 0.25 - det));
    var lmax = tr / 2 + disc, lmin = tr / 2 - disc;
    if (lmax <= 0 || lmin / lmax < 0.08) return null;
    return { x: px, y: py, cond: lmin / lmax };
  }

  /* Cheap 2D-structure check for a scan hit: the gradient structure tensor's
     eigenvalue conditioning over a small window. A straight edge through the
     ring center is ALSO pure 2nd harmonic (the flooded-scan lesson: every
     point along a boundary line ties a true crossing on |c2| alone), but its
     tensor is rank-1; a crossing is 2D. */
  function structure2D(img, cx, cy, rad) {
    var w = img.w, h = img.h, d = img.data;
    var x0 = Math.max(1, cx - rad), x1 = Math.min(w - 2, cx + rad);
    var y0 = Math.max(1, cy - rad), y1 = Math.min(h - 2, cy + rad);
    var Sxx = 0, Sxy = 0, Syy = 0;
    for (var y = y0; y <= y1; y++) {
      var o = y * w + x0;
      for (var x = x0; x <= x1; x++, o++) {
        var gx = (d[o + 1] - d[o - 1]) * 0.5;
        var gy = (d[o + w] - d[o - w]) * 0.5;
        Sxx += gx * gx; Sxy += gx * gy; Syy += gy * gy;
      }
    }
    var tr = Sxx + Syy;
    if (tr <= 0) return 0;
    var det = Sxx * Syy - Sxy * Sxy;
    var disc = Math.sqrt(Math.max(0, tr * tr * 0.25 - det));
    var lmax = tr / 2 + disc, lmin = tr / 2 - disc;
    return lmax > 0 ? lmin / lmax : 0;
  }

  /* One pyramid level: grid scan of the 16-point ring response. The gates:
     absolute contrast floor, |c2| ≥ 1.1·rms (quadrant signature — an ideal
     square wave reads 1.27, blur pushes it UP toward the sine's 1.41),
     |c2| ≥ 1.5·max(|c1|,|c3|) (central symmetry — tilt-immune), and 2D
     structure (rejects the boundary-line flood before the caps).

     THE ANTI-PHASE RANK (2026-12-25, measured on the practitioner's frames of
     a plate on a laptop screen, fiducial 155). A filmed screen carries a
     stripe texture (its pixel rows), and the screen's bezel edges crossed by
     those stripes pass every gate above with |c2| of 57–66 — a column of
     hits down each edge. The corner marks read 38–41, so by strength they
     ranked 32nd to 46th at level 0 against a cap of 32 and never reached the
     verifier, which passed every one of them when pointed at them. Level 0
     is the only level that sees them: at fiducial 140–170 the swap radius is
     9–11 px, so level 1's 10-px probe sits ON the flip and reads nothing.
     What the flood lacks is the verifier's own signature — the ring at
     2.4·RESP_RHO sits in a mark's OUTER lobe and reads in anti-phase to the
     inner ring. Hits that carry it rank first (the frame's five marks rank
     1–6 by it, the flood +1 to a hit). It admits nothing by itself; it only
     orders the queue. The cap rises to 96 so the demoted remainder still
     reaches the verifier, which fails texture in its first radii — the
     search costs the same to the millisecond. */
  function antiFirst(a, b) {
    if (a.anti !== b.anti) return a.anti ? -1 : 1;
    return b.strength - a.strength;
  }
  function scanLevel(img, opts) {
    var w = img.w, h = img.h;
    var margin = RESP_RHO + 2, step = 2, rhoOut = 2.4 * RESP_RHO;
    var floorRms = opts.contrastFloor !== undefined ? opts.contrastFloor : 0.015;
    var hits = [];
    for (var y = margin; y < h - margin; y += step) {
      for (var x = margin; x < w - margin; x += step) {
        var hm = ringHarm(img, x, y, RESP_RHO);
        if (!hm || hm.rms < floorRms) continue;
        if (hm.m2 < 1.1 * hm.rms) continue;
        if (hm.m2 < 1.5 * Math.max(hm.m1, hm.m3)) continue;
        if (structure2D(img, x, y, 4) < 0.15) continue;
        var ho = ringHarm(img, x, y, rhoOut);
        var anti = !!ho && ho.m2 >= 1.2 * Math.max(ho.m1, ho.m3) && Math.cos(hm.phi2 - ho.phi2) < -0.2;
        hits.push({ x: x, y: y, strength: hm.m2, anti: anti });
      }
    }
    hits.sort(antiFirst);
    var keep = [], cap = opts.maxPerLevel || 96;
    for (var i = 0; i < hits.length && keep.length < cap; i++) {
      var c = hits[i], sup = false;
      for (var j = 0; j < keep.length; j++)
        if (Math.abs(keep[j].x - c.x) <= 6 && Math.abs(keep[j].y - c.y) <= 6) { sup = true; break; }
      if (!sup) keep.push(c);
    }
    return keep;
  }

  /* Full-res verify + refine of one candidate. The radial φ2 profile is
     projected onto its dominant complex axis (angle-doubling estimate), which
     turns the two anti-phase lobes into a signed profile: inner lobe one
     sign, outer lobe the other, zero crossing = the swap circle. Checks: both
     lobes present (inner ≥ 0.2·outer — blur eats the inner one first), outer
     death by ~2.8× flip radius, purity at the outer peak. Then two rounds of
     cross-selective Förstner.

     CENTRE BY SYMMETRY BEFORE THE SYMMETRY GATES (2026-12-25). The profile is
     only as good as the point it is walked from, and that point came from a
     plain Förstner step in a 6-px window. On a filmed screen the window is
     full of stripe edges, every one a horizontal line voting for its own y,
     and their least-squares answer is the window's own centre: the step
     stays where the scan's 2-px grid put it, up to 1.4 px off (2.8 at level
     1). From 1.5 px off the mark's own odd harmonic trips the m1 gate — on
     the practitioner's frames 21 of 40 seeds at 1.5 px passed and 12 of 40
     at 2 px, so a lock came only when a grid point happened to fall close.
     Once the two lobes and the flip radius are in hand (they survive the
     offset) the centre is re-found as the point of least odd harmonic over
     three radii of the mark — a ±3 px search at 1 px, then ½ px — and the
     profile is walked again from there before the death, purity and m1
     gates run. Measured: 40 of 40 at 1, 1.5 and 2 px, 34 of 40 at 2.5, the
     refined point 0.14–0.21 px (median) from the tracked truth, 0.25 ms a
     call; texture still fails in its first radii before the search runs. */
  function symCentre(img, cx, cy, rFlip, reach) {
    var radii = [Math.max(2, 0.6 * rFlip), rFlip, 1.4 * rFlip];
    function cost(x, y) {
      var s = 0;
      for (var i = 0; i < radii.length; i++) {
        var h = ringHarm(img, x, y, radii[i]);
        if (!h) return Infinity;
        s += h.m1;
      }
      return s;
    }
    var bx = cx, by = cy, bc = cost(cx, cy), dx, dy, c;
    for (dy = -reach; dy <= reach; dy++)
      for (dx = -reach; dx <= reach; dx++) {
        if (!dx && !dy) continue;
        c = cost(cx + dx, cy + dy);
        if (c < bc) { bc = c; bx = cx + dx; by = cy + dy; }
      }
    var x1 = bx, y1 = by;
    for (dy = -0.5; dy <= 0.5; dy += 0.5)
      for (dx = -0.5; dx <= 0.5; dx += 0.5) {
        if (!dx && !dy) continue;
        c = cost(x1 + dx, y1 + dy);
        if (c < bc) { bc = c; bx = x1 + dx; by = y1 + dy; }
      }
    return { x: bx, y: by };
  }
  function measureAt(img, x0, y0, opts) {
    opts = opts || {};
    var c0 = forstner(img, x0, y0, 6, false);
    var cx = c0 ? c0.x : x0, cy = c0 ? c0.y : y0;
    var floorC = opts.contrastFloor !== undefined ? opts.contrastFloor : 0.015;
    var rMaxLim = opts.rMax || 96;

    // the radial profile from a centre, until well past the outer lobe
    function walk(px, py) {
      var prof = [];
      for (var r = 2; r <= rMaxLim; r++) {
        var hm = ringHarm(img, px, py, r);
        if (!hm) break;
        prof.push(hm);
        if (prof.length > 8) {
          // stop once well past a strong outer lobe: last 3 radii all under 15% of peak
          var pk = 0;
          for (var t = 0; t < prof.length; t++) if (prof[t].m2 > pk) pk = prof[t].m2;
          var n = prof.length;
          if (pk > floorC && prof[n - 1].m2 < 0.15 * pk && prof[n - 2].m2 < 0.15 * pk && prof[n - 3].m2 < 0.15 * pk) break;
        }
      }
      return prof;
    }
    // the signed profile, its two lobes and the flip radius — null without
    // the anti-phase pair (the gates every texture hit fails first)
    function lobes(prof) {
      if (prof.length < 5) return null;
      // dominant axis by angle doubling: ψ = arg(Σ z²)/2, z = m2·e^{iφ2}
      var zr = 0, zi = 0;
      for (var i = 0; i < prof.length; i++) {
        var p = prof[i];
        zr += p.re2 * p.re2 - p.im2 * p.im2;
        zi += 2 * p.re2 * p.im2;
      }
      var psi = 0.5 * Math.atan2(zi, zr);
      var cs = Math.cos(psi), sn = Math.sin(psi);
      var s = prof.map(function (p) { return p.re2 * cs + p.im2 * sn; });

      // extreme lobes: global min and max of the signed profile
      var iMin = 0, iMax = 0;
      for (var k = 1; k < s.length; k++) { if (s[k] < s[iMin]) iMin = k; if (s[k] > s[iMax]) iMax = k; }
      var inner = Math.min(iMin, iMax), outer = Math.max(iMin, iMax);
      var innerMag = Math.abs(s[inner]), outerMag = Math.abs(s[outer]);
      if (inner === outer || outerMag < floorC) return null;
      if (s[inner] * s[outer] >= 0) return null;                 // must be anti-phase
      if (innerMag < 0.2 * outerMag) return null;                // both lobes present
      // zero crossing between the lobes = the swap circle
      var flipI = -1;
      for (var f = inner; f < outer; f++) {
        if (s[f] * s[f + 1] <= 0) {
          flipI = f; break;
        }
      }
      if (flipI < 0) return null;
      var frac = s[flipI] === s[flipI + 1] ? 0.5 : s[flipI] / (s[flipI] - s[flipI + 1]);
      return { s: s, psi: psi, outer: outer, outerMag: outerMag, rFlip: (2 + flipI) + frac };
    }

    var prof = walk(cx, cy), L = lobes(prof);
    if (!L) return null;
    // centre by symmetry, then walk again from there (see above)
    var sc = symCentre(img, cx, cy, L.rFlip, 3);
    if (Math.hypot(sc.x - cx, sc.y - cy) > 0.3) {
      cx = sc.x; cy = sc.y;
      prof = walk(cx, cy); L = lobes(prof);
      if (!L) return null;
    }
    var s = L.s, psi = L.psi, outer = L.outer, outerMag = L.outerMag, rFlip = L.rFlip;
    // outer death → R̂. The death must be OBSERVED inside the profile window:
    // a runaway (concentric-ring junk walking structure after structure, or a
    // frame-edge truncation) can't verify a mark.
    var died = false, rEnd = 0;
    for (var e = outer; e < s.length; e++) {
      if (Math.abs(s[e]) < 0.25 * outerMag) { rEnd = 2 + e; died = true; break; }
    }
    if (!died) return null;
    var Rhat = rEnd;
    if (Rhat / rFlip < 1.4 || Rhat / rFlip > 3.0) return null;
    // purity at the outer peak (central symmetry, pose-invariant)
    var po = prof[outer];
    if (po.m2 < 1.4 * Math.max(po.m1, po.m3)) return null;
    // central symmetry along the WHOLE mark: odd harmonics quiet at every
    // radius. An off-center point among concentric circles (the center-
    // bullseye junk class) reads a ladder of strong |c1| instead.
    var m1sum = 0;
    for (var q1 = 0; q1 <= outer; q1++) m1sum += prof[q1].m1;
    if (m1sum / (outer + 1) > 0.3 * outerMag) return null;

    // outer-lobe phase (grid orientation reference)
    var phi2 = s[outer] > 0 ? psi : psi + Math.PI;
    phi2 = Math.atan2(Math.sin(phi2), Math.cos(phi2));

    // cross-selective Förstner, window inside the swap circle
    var rad = Math.max(4, Math.min(opts.forstnerRadMax || FORSTNER_RAD_MAX, 0.9 * rFlip));
    var f1 = forstner(img, cx, cy, rad, true);
    if (!f1) return null;
    var f2 = forstner(img, f1.x, f1.y, rad, true) || f1;
    return { x: f2.x, y: f2.y, phi2: phi2, rFlip: rFlip, R: Rhat,
             strength: outerMag, rms: prof[outer].rms, cond: f2.cond };
  }

  /* Pyramid detect: scan every level, map hits to full-res, verify + refine
     each at full res, dedupe. Strongest first. */
  /* Candidate search over one image, coarsening pyramid only. detect() wraps
     this with the finer rung — see there. */
  function detectIn(img, opts) {
    var pyr = [img], maxLevels = opts.maxLevels || 4;
    while (pyr.length < maxLevels) {
      var top = pyr[pyr.length - 1];
      if (Math.min(top.w, top.h) < 96) break;
      pyr.push(downsample2(top));
    }
    var raw = [];
    for (var L = 0; L < pyr.length; L++) {
      var hits = scanLevel(pyr[L], opts);
      var fct = 1 << L, off = (fct - 1) / 2;
      for (var i = 0; i < hits.length; i++)
        raw.push({ x: hits[i].x * fct + off, y: hits[i].y * fct + off,
                   strength: hits[i].strength, level: L, anti: hits[i].anti });
    }
    raw.sort(antiFirst);   // the anti-phase rank again: it decides the dedupe and the verifier's order
    var seeds = [];
    for (var r = 0; r < raw.length; r++) {
      var c = raw[r], dup = false;
      for (var m = 0; m < seeds.length; m++) {
        var tol = 3 * (1 << Math.max(c.level, seeds[m].level));
        if (Math.hypot(seeds[m].x - c.x, seeds[m].y - c.y) < tol) { dup = true; break; }
      }
      if (!dup) seeds.push(c);
    }
    var out = [], cap = opts.maxCandidates || 24;
    for (var v = 0; v < seeds.length && out.length < cap; v++) {
      var meas = measureAt(img, seeds[v].x, seeds[v].y, opts);
      if (!meas) continue;
      var dupe = false;
      for (var o = 0; o < out.length; o++)
        if (Math.hypot(out[o].x - meas.x, out[o].y - meas.y) < 3) { dupe = true; break; }
      if (dupe) continue;
      meas.level = seeds[v].level;
      out.push(meas);
    }
    out.sort(function (a, b) { return b.strength - a.strength; });
    return out;
  }

  /* THE FINER RUNG (2026-08-22, found by the range ladder).

     The pyramid only coarsens, and RESP_RHO is a fixed 5 px, so the scan probes
     effective swap radii of 5/10/20/40 px and CANNOT go below 5 px in native
     pixels. Measured on the 1–5 ft ladder (high-rate paced, indoor-dim,
     0.30 m emitter): 4-of-4 corners at 1 ft and 2 ft (fiducial 360.6 and
     179.4 px), then 0, 1, 1 at 3, 4 and 5 ft — while the plate stayed sharp,
     well exposed, and obviously legible by eye. The cliff was ours, not the
     optics'. Re-running the same frames upsampled recovers every range:

       range   1x   1.5x   2x   3x
       2 ft     4     4     4    4
       3 ft     0     4     4    4
       4 ft     1     1     4    4
       5 ft     1     2     4    4

     So: scan normally, and only if the search comes up short, scan again on a
     2x upsample and keep it if it does better. Same escalate-on-failure shape
     the pre-scan already uses (800 -> 1600 -> native), and the near case — where
     the normal pyramid already finds its corners — pays nothing at all.

     NOT a contrast problem: floors of 0.015 / 0.008 / 0.004 returned identical
     candidates and identical strengths to four decimals. The candidates were
     never generated, so no threshold could have admitted them.

     opts.wantCandidates (default 4 — a constellation needs four corners) sets
     the bar; opts.upscale:false disables. Coordinates and radii come back in
     ORIGINAL pixels, so callers are unaffected. */
  /* The finer rung alone: the candidate search on the 2x upsample, mapped back
     to original pixels, or null when the frame is too large to upsample.
     detect() takes it when the native search comes up short; solve() and
     solveAll() take it when the native CONSTELLATION fails — see there. */
  function detectUpscaled(img, opts) {
    opts = opts || {};
    // Guard: transient, but 4x the pixels — decline absurd frames rather than
    // thrash. The decode path runs on the pre-scan's crop, so this is small there.
    if (4 * img.w * img.h > (opts.maxUpscalePx || 40e6)) return null;
    var up = detectIn(upsample2(img), opts);
    for (var i = 0; i < up.length; i++) {
      up[i].x *= 0.5; up[i].y *= 0.5;          // back to original pixels
      up[i].rFlip *= 0.5; up[i].R *= 0.5;      // radii scale with them
      up[i].upscaled = true;                   // phi2 is an angle; strength/rms/cond are responses
    }
    return up;
  }
  function detect(img, opts) {
    opts = opts || {};
    var out = detectIn(img, opts);
    var want = opts.wantCandidates || 4;
    if (out.length >= want || opts.upscale === false) return out;
    var up = detectUpscaled(img, opts);
    if (!up || up.length <= out.length) return out;
    return up;
  }

  function jacobianAt(H, x, y) {
    var w = H[6] * x + H[7] * y + H[8];
    var X = H[0] * x + H[1] * y + H[2], Y = H[3] * x + H[4] * y + H[5];
    var a = (H[0] * w - X * H[6]) / (w * w), b = (H[1] * w - X * H[7]) / (w * w);
    var c = (H[3] * w - Y * H[6]) / (w * w), d = (H[4] * w - Y * H[7]) / (w * w);
    return { a: a, b: b, c: c, d: d, det: a * d - b * c };
  }

  function ringMeanH(img, H, radiusU, g) {
    var n = 24, sum = 0, cnt = 0;
    var w = img.w, h = img.h;
    for (var k = 0; k < n; k++) {
      var th = 2 * Math.PI * k / n;
      var p = g.applyH(H, radiusU * Math.cos(th), radiusU * Math.sin(th));
      if (p[0] < 1 || p[1] < 1 || p[0] >= w - 2 || p[1] >= h - 2) continue;
      sum += g.bilinear(img, p[0], p[1]); cnt++;
    }
    if (cnt < n * 0.7) return null;
    return sum / cnt;
  }

  /* The model corners in plate units, in ascending angle about the centre:
     TL, TR, BR, BL — the order every solve and tracker here labels by. */
  function modelCorners(profile) {
    var a = profile.plate.corners.at;
    return [[-a, -a], [a, -a], [a, a], [-a, a]];
  }
  var KEY_NAMES = ["TL", "TR", "BR", "BL"];
  /* THE KEYED CORNER (2026-12-25, the practitioner's ruling on the
     quarter-turn tie: "let's try upper left corner"). plate.corners.key names
     the model corner whose mark is turned an EIGHTH — its dark lobes along
     the plate's x axis instead of its own radius — "TL" on the a42qx/a44qx
     plates. Returns its model index; −1 on an unkeyed plate. */
  function keyedCorner(profile) {
    var k = profile && profile.plate && profile.plate.corners ? profile.plate.corners.key : null;
    return k ? KEY_NAMES.indexOf(k) : -1;
  }
  /* The dark lobes' direction in the model frame at model corner c: (1, ±1)
     along the corner's own radius on the folded plate; (1, 0), the plate's
     x axis, at the keyed corner. */
  function darkDiag(model, c, key) {
    if (c === key) return [1, 0];
    return [1, model[c][0] * model[c][1] > 0 ? 1 : -1];
  }
  /* Pixels per plate unit under H, read along both axes at the flat circle. */
  function unitScale(H, flatR, g) {
    g = g || G();
    var c = g.applyH(H, 0, 0), pX = g.applyH(H, flatR, 0), pY = g.applyH(H, 0, flatR);
    return (Math.hypot(pX[0] - c[0], pX[1] - c[1]) + Math.hypot(pY[0] - c[0], pY[1] - c[1])) / 2 / flatR;
  }
  /* The flat circle's band contrast through a pose, the gate every solve
     here ends on: the C band's fill inside r = 0.95·flat_circle_r against
     the background just outside it (r + 0.06), normalized by img.norm; null
     when either ring leaves the frame. The outer reference hugs the flat
     circle because the emitter canvas leaves only 0.084 u of background
     beyond it (half-size 3.084): anything farther out walks off the plate's
     own canvas on suite frames and onto off-screen content on field frames. */
  function bandContrast(img, H, profile, g) {
    g = g || G();
    var flatR = profile.flat_circle_r;
    var inMean = ringMeanH(img, H, flatR * 0.95, g), outMean = ringMeanH(img, H, flatR + 0.06, g);
    if (inMean === null || outMean === null) return null;
    return (outMean - inMean) / (img.norm || 1);
  }

  /* Score one correspondence hypothesis: model corners (plate units) → 4
     image candidates. Gates: orientation (positive — a mirror is refused —
     unless sign is −1, the reversed winding scored for a mirror READ), φ2
     pattern match through the local Jacobian (the fold's radial orientation
     — kills labellings off the fold's pattern; on an unkeyed plate the four
     quarter turns tie, see constellation; on a keyed plate the eighth-turned
     mark at plate.corners.key gives every wrong labelling at least two
     quarter-turn mismatches, a mean of π/4 against the 0.7 gate, and the
     true one a clean match — so when noise lets a wrong one through the
     gate, the score still ranks the true one first by ~0.2 against a
     ROT_MARGIN of 0.02), per-corner scale coherence (R̂ vs Jacobian scale),
     then the decisive flat-circle
     band-contrast gate (C band fill inside r=2.85 vs background outside at
     r=3.20 — vote-safety against off-plate constellations). */
  function scoreHypothesis(model, pts, profile, img, g, opts, sign) {
    sign = sign || 1;
    var dst = pts.map(function (p) { return [p.x, p.y]; });
    var H = g.homographyFromPoints(model, dst);
    if (!H) return null;
    if (jacobianAt(H, 0, 0).det * sign <= 0) return null;
    var cR = profile.plate.corners.r_out, key = keyedCorner(profile);
    var phiErr = 0, ratios = [];
    for (var c = 0; c < 4; c++) {
      var J = jacobianAt(H, model[c][0], model[c][1]);
      if (J.det * sign <= 0) return null;
      var dd = darkDiag(model, c, key), dx = dd[0], dy = dd[1];   // dark diagonal, model frame
      var ix = J.a * dx + J.b * dy, iy = J.c * dx + J.d * dy;
      var expPhi = Math.PI - 2 * Math.atan2(iy, ix);
      phiErr += Math.abs(wrapPi(pts[c].phi2 - expPhi));
      ratios.push(pts[c].R / (cR * Math.sqrt(Math.abs(J.det))));
    }
    phiErr /= 4;
    if (phiErr > (opts.phiTol !== undefined ? opts.phiTol : 0.7)) return null;
    ratios.sort(function (a, b) { return a - b; });
    if (ratios[0] < 0.5 || ratios[3] > 2.0 || ratios[3] / ratios[0] > 2.0) return null;
    // bandContrast() NORMALIZES BY img.norm — the convention this codebase
    // already holds (sample.js: "Uint8 camera frames carry norm:255;
    // synthetic Float32 default 1"; plate.js and register.js both divide
    // before thresholding). saddle.js did not, so this gate compared a 0-255
    // quantity against a 0-1 threshold: ACTIVE on synthetic frames (where
    // T24f exercises it) and INERT on every camera frame. Measured on field
    // footage: raw ~70, i.e. 0.275 normalized — the right value, against a
    // threshold 4.5x below it.
    var bandC = bandContrast(img, H, profile, g);
    if (bandC === null) return null;
    if (bandC < (opts.bandContrastMin !== undefined ? opts.bandContrastMin : 0.06)) return null;
    var total = bandC + 0.3 * (0.7 - phiErr);
    return { total: total, H: H, phiErr: phiErr, bandContrast: bandC };
  }

  /* Constellation: choose 4 of ≤12 candidates, order by angle about their
     centroid (mirror winds backwards and never matches — unless the plate is
     keyed and opts.mirror is "read", when the reversed winding is tried too
     and the result says mirrored), try the 4 cyclic assignments, keep the
     best hypothesis passing every gate; then the centre target joins the
     pose as a fifth correspondence (refineCentre; opts.centre:false holds
     the four-corner pose). Returns { H, points (the four marks), phiErr,
     bandContrast, candidates, used (4 or 5), centre, mirrored }. */
  function constellation(cands, profile, img, opts) {
    opts = opts || {};
    if (!cands || cands.length < 4) return null;
    var g = G();
    var model = modelCorners(profile);   // ascending atan2 about origin: TL, TR, BR, BL
    // THE MIRROR READ (2026-12-25). An unkeyed plate is achiral: its mirror
    // image is an upright plate to every gate here, and nothing in the frame
    // says which is true — C9: there, handedness is configuration. A keyed
    // plate (the eighth-turned mark, see the header for why a quarter would
    // not do) is chiral: of the eight labellings (four turns × two windings)
    // the true one alone matches cleanly, so the winding it belongs to IS
    // the handedness. Read on request only, and only from a keyed plate; the
    // sight asks, and the pipeline asks when its mirror flag is unset
    // (ruled 2026-12-26).
    var readMirror = opts.mirror === "read" && keyedCorner(profile) >= 0;
    var n = Math.min(cands.length, opts.maxConstellation || 12);
    var list = cands.slice(0, n);
    var best = null, bestPts = null, bestSign = 1;
    for (var i = 0; i <= n - 4; i++)
      for (var j = i + 1; j <= n - 3; j++)
        for (var k = j + 1; k <= n - 2; k++)
          for (var l = k + 1; l <= n - 1; l++) {
            var quad = [list[i], list[j], list[k], list[l]];
            var rs = [quad[0].R, quad[1].R, quad[2].R, quad[3].R].sort(function (A, B) { return A - B; });
            if (rs[3] > 2.4 * rs[0]) continue;
            var mx = (quad[0].x + quad[1].x + quad[2].x + quad[3].x) / 4;
            var my = (quad[0].y + quad[1].y + quad[2].y + quad[3].y) / 4;
            var byAng = quad.slice().sort(function (A, B) {
              return Math.atan2(A.y - my, A.x - mx) - Math.atan2(B.y - my, B.x - mx);
            });
            // THE FOUR ROTATIONS TIE (2026-12-25). The fold orients every mark
            // radially, so a quarter turn of the plate carries each mark onto
            // the next corner with its diagonal turned along: the φ2 pattern is
            // 4-fold symmetric and the four cyclic labellings of one quad score
            // alike to the noise. Which one won used to be exact equality — the
            // first tried, rot 0, the labelling of least roll — until the
            // verifier's symmetry centring moved the corners by fractions of a
            // pixel and let noise pick a quarter turn, which the 2-up's centre
            // read (dark where dx·dy > 0) cannot survive (T22z). So rot 0 holds
            // unless a rotation is better by a margin no noise reaches; the
            // choice is the roll nearest zero, which the sort above makes rot 0.
            // On a keyed plate the tie is broken by the gate itself: three of
            // the four turns (and, with the mirror read, all four of the
            // reversed winding) fail it, and the margin never decides.
            var qBest = null, qPts = null, qSign = 1;
            for (var wnd = 0; wnd < (readMirror ? 2 : 1); wnd++) {
              var sign = wnd === 0 ? 1 : -1;
              var ring = sign > 0 ? byAng : byAng.slice().reverse();
              for (var rot = 0; rot < 4; rot++) {
                var pts = [ring[rot], ring[(rot + 1) % 4], ring[(rot + 2) % 4], ring[(rot + 3) % 4]];
                var sc = scoreHypothesis(model, pts, profile, img, g, opts, sign);
                if (sc && (!qBest || sc.total > qBest.total + ROT_MARGIN)) { qBest = sc; qPts = pts; qSign = sign; }
              }
            }
            if (qBest && (!best || qBest.total > best.total)) { best = qBest; bestPts = qPts; bestSign = qSign; }
          }
    if (!best) return null;
    var res = { H: best.H, points: bestPts, phiErr: best.phiErr, bandContrast: best.bandContrast,
                candidates: cands.length, used: 4, mirrored: readMirror ? bestSign < 0 : undefined };
    // THE CENTRE AS THE FIFTH POINT (2026-12-25, the practitioner's ruling):
    // the quadrant3 target at the plate's origin, refined and verified, then
    // the five correspondences fit by least squares. The four-corner pose
    // stands when the centre does not verify.
    if (opts.centre !== false) {
      var c5 = refineCentre(img, best.H, profile, g, opts);
      if (c5) {
        var H5 = g.homographyFromPointsN(model.concat([[0, 0]]),
                   bestPts.map(function (p) { return [p.x, p.y]; }).concat([[c5.x, c5.y]]));
        if (H5 && jacobianAt(H5, 0, 0).det * bestSign > 0) { res.H = H5; res.used = 5; res.centre = { x: c5.x, y: c5.y, devPx: c5.devPx }; }
      }
    }
    return res;
  }

  /* THE CENTRE AS THE FIFTH POINT (2026-12-25, the practitioner's ruling:
     "a common reference directly between all of the points"). The quadrant3
     centre target is a saddle mark at the plate's origin — the sampler's own
     origin, and the point keystone moves most. Project (0, 0) through the
     four-corner pose, refine with the cross-selective Förstner inside the
     target's innermost section (two fifths of its radius), verify the
     section signature (the inner and middle sections are in anti-phase: the
     ring at 0.2 R against the ring at 0.5 R), and accept when the refined
     point sits within max(3 px, a tenth of the target's radius) of the
     projection — a centre farther off is covered, blurred or not this
     plate's, and the four-corner pose stands alone. Plates whose centre is a
     bullseye have no saddle there: null. Returns { x, y, devPx } or null. */
  function refineCentre(img, H, profile, g, opts) {
    var pl = profile.plate;
    if (!pl || pl.center_style !== "quadrant3" || !pl.center || !(pl.center.r_out > 0)) return null;
    opts = opts || {};
    var floorC = opts.contrastFloor !== undefined ? opts.contrastFloor : 0.01;
    var c0 = g.applyH(H, 0, 0);
    var det = Math.abs(jacobianAt(H, 0, 0).det);
    if (!(det > 0)) return null;
    var rPx = pl.center.r_out * Math.sqrt(det);   // the target's radius in pixels
    var rad = Math.max(4, Math.min(opts.forstnerRadMax || FORSTNER_RAD_MAX, 0.9 * 0.4 * rPx));
    var f1 = forstner(img, c0[0], c0[1], rad, true);
    if (!f1) return null;
    var f2 = forstner(img, f1.x, f1.y, rad, true) || f1;
    var hIn = ringHarm(img, f2.x, f2.y, Math.max(2, 0.2 * rPx));
    var hMid = ringHarm(img, f2.x, f2.y, Math.max(3, 0.5 * rPx));
    if (!hIn || !hMid) return null;
    if (hMid.m2 < floorC || hMid.m2 < 1.2 * Math.max(hMid.m1, hMid.m3)) return null;
    if (Math.cos(hIn.phi2 - hMid.phi2) > -0.2) return null;
    var dev = Math.hypot(f2.x - c0[0], f2.y - c0[1]);
    if (dev > Math.max(3, 0.1 * rPx)) return null;
    return { x: f2.x, y: f2.y, devPx: dev };
  }

  /* One-call registration: detect + constellation.

     THE RUNG ON THE SOLVE, NOT ON THE COUNT (2026-12-25). detect() climbs to
     the finer rung when fewer than four candidates verify. On field frames
     the verifier also passes the odd ring crossing as a mark (R̂ two and a
     half times a corner's; the constellation's size gates refuse it), so a
     frame with two true corners and two of those counts four, the rung never
     runs, and the solve fails where the rung finds all four — measured on
     the practitioner's frames at fiducial 124–140. So the native search runs
     with the rung held back, and the rung is taken when the constellation
     fails. */
  function solve(img, profile, opts) {
    opts = opts || {};
    var dOpts = {}, k;
    for (k in opts) dOpts[k] = opts[k];
    dOpts.upscale = false;
    var cands = detect(img, dOpts);
    var con = constellation(cands, profile, img, opts);
    if (!con && opts.upscale !== false) {
      var up = detectUpscaled(img, opts);
      if (up && up.length) {
        con = constellation(up, profile, img, opts);
        if (!con && up.length > cands.length) cands = up;   // the richer pool for the partial below
      }
    }
    if (con) return con;
    // no four corners solve: three corners and the centre (opts.partial:false disables)
    return opts.partial !== false ? solvePartial(cands, profile, img, opts) : null;
  }

  /* MULTI-PLATE SOLVE (2026-08-22) — the tiled case, which registration has
     been refusing outright: register.js gated saddle-first on `tiling <= 1`, so
     a 6-up frame never attempted it and fell straight through to the rings
     ladder — the pre-saddle path, with the 30°/45° walls the saddle build
     existed to knock down.

     GREEDY PEEL, NOT SPATIAL CLUSTERING. Proximity is the obvious approach and
     it is wrong here: within a plate the corner marks sit 5.3 u apart (2 × 2.65),
     while the NEAREST corner of the adjacent plate is only 1.9 u away
     (pitch 7.2 − 2 × 2.65). Inter-tile spacing is SMALLER than intra-tile, so
     distance clustering would group across plates. Geometry separates them,
     not proximity — so take the best constellation, remove its four corners
     from the pool, and repeat.

     Cross-tile quads are refused by the band-contrast gate: four corners
     spanning two plates imply a centre in the gutter, so ringMeanH reads
     background at both flat_circle_r radii and the contrast collapses. Worth
     knowing that gate only became live on camera frames with the img.norm fix
     — before it a 0-255 quantity was compared against a 0-1 threshold and could
     never fail, which would have let cross-tile quads through unchallenged. */
  function solveAll(img, profile, opts) {
    opts = opts || {};
    var want = Math.max(1, opts.maxPlates || (profile.tiling || 1));
    if (want <= 1) { var one = solve(img, profile, opts); return one ? [one] : []; }
    var dOpts = {}, k;
    for (k in opts) dOpts[k] = opts[k];
    dOpts.maxCandidates = opts.maxCandidates || Math.max(24, 6 * want);
    dOpts.wantCandidates = opts.wantCandidates || 4 * want;   // the finer rung's bar, per plate
    dOpts.upscale = false;                                    // the rung is taken on the solve, below
    var cOpts = {};
    for (k in opts) cOpts[k] = opts[k];
    // The 4-subset search is O(n^4), so the cap matters: 4 corners per plate
    // plus slack, bounded so a large `tiling` cannot detonate the search.
    cOpts.maxConstellation = opts.maxConstellation || Math.min(32, 4 * want + 4);
    function peel(pool) {
      var out = [];
      for (var t = 0; t < want && pool.length >= 4; t++) {
        var con = constellation(pool, profile, img, cOpts);
        if (!con) break;
        out.push(con);
        var used = con.points, next = [];
        for (var i = 0; i < pool.length; i++)
          if (used.indexOf(pool[i]) < 0) next.push(pool[i]);
        pool = next;
      }
      return { out: out, rest: pool };
    }
    var r = peel(detect(img, dOpts)), out = r.out, rest = r.rest;
    // the finer rung when the native pool solved fewer plates than wanted (see solve)
    if (out.length < want && opts.upscale !== false) {
      var up = detectUpscaled(img, dOpts);
      if (up) { var rUp = peel(up); if (rUp.out.length > out.length) { out = rUp.out; rest = rUp.rest; } }
    }
    // a plate still short: three corners and the centre among the marks no constellation used
    if (out.length < want && opts.partial !== false) {
      var part = solvePartial(rest, profile, img, cOpts);
      if (part) out.push(part);
    }
    return out;
  }

  /* Per-frame solve-as-tracker: project the 4 model corners through the
     current H, refine each with cross-selective Förstner, light-verify the
     anti-phase signature at two radii, re-DLT. All four must hold — a miss
     returns null and the caller keeps its conic-corrected track (each rung
     degrades to the one below, exactly plateSolve's shape). residPx reports
     mean point movement (the drift the solve absorbed). */
  function trackSolve(img, Hprev, profile, opts) {
    opts = opts || {};
    var g = G();
    var cR = profile.plate.corners.r_out, model = modelCorners(profile);
    var floorC = opts.contrastFloor !== undefined ? opts.contrastFloor : 0.01;
    var pts = [], moved = 0;
    for (var c = 0; c < 4; c++) {
      var p = g.applyH(Hprev, model[c][0], model[c][1]);
      var J = jacobianAt(Hprev, model[c][0], model[c][1]);
      if (J.det <= 0) return null;
      var rFlipPx = 0.5 * cR * Math.sqrt(J.det);
      var rad = Math.max(4, Math.min(opts.forstnerRadMax || FORSTNER_RAD_MAX, 0.9 * rFlipPx));
      var f1 = forstner(img, p[0], p[1], rad, true);
      if (!f1) return null;
      var f2 = forstner(img, f1.x, f1.y, rad, true) || f1;
      var hIn = ringHarm(img, f2.x, f2.y, Math.max(2, 0.6 * rFlipPx));
      var hOut = ringHarm(img, f2.x, f2.y, 1.5 * rFlipPx);
      if (!hIn || !hOut) return null;
      if (hOut.m2 < floorC || hOut.m2 < 1.2 * Math.max(hOut.m1, hOut.m3)) return null;
      if (Math.cos(hIn.phi2 - hOut.phi2) > -0.2) return null;
      moved += Math.hypot(f2.x - p[0], f2.y - p[1]);
      pts.push([f2.x, f2.y]);
    }
    var Hn = g.homographyFromPoints(model, pts);
    if (!Hn) return null;
    var res = { H: Hn, points: pts, residPx: moved / 4, used: 4 };
    // the centre target as the fifth point, as the constellation takes it (opts.centre:false holds the four-corner pose)
    if (opts.centre !== false) {
      var c5 = refineCentre(img, Hn, profile, g, opts);
      if (c5) {
        var H5 = g.homographyFromPointsN(model.concat([[0, 0]]), pts.concat([[c5.x, c5.y]]));
        if (H5 && jacobianAt(H5, 0, 0).det > 0) { res.H = H5; res.used = 5; res.centre = [c5.x, c5.y]; }
      }
    }
    return res;
  }

  /* THREE CORNERS AND THE CENTRE (2026-12-25; built in the sight after "if I
     lose a corner it stays lost and the lock drops", moved here the same
     evening so the receiver registers and tracks the way the sight shows).

     The centre target (quadrant3: three concentric quadrant sections) is a
     saddle mark the detector finds like a corner, so when one corner is gone
     — off the frame, within the verifier's reach of its edge, covered,
     unsharp — the plate still offers a fourth mark. It cannot be a fourth
     CORRESPONDENCE: it lies on the diagonal between two of the three corners,
     and three collinear points leave the homography undetermined. So it
     GATES the hypothesis instead, and the pose is the AFFINE one, the missing
     corner completed as the parallelogram's fourth point. For every choice
     of centre and triple among the candidates: the three marks of one size
     (R within 1.6×); the triple's farthest pair a diagonal with the centre
     at its midpoint (within 12% of the diagonal); the third mark one
     half-diagonal from the centre (within 15%) at a right angle (|cos| ≤
     0.25); the four corners, in image-angle order about the centre, solve the
     homography, gated on the marks' size against the solved scale ([0.5, 2]),
     on the fold's φ2 pattern at the three marks read (as scoreHypothesis
     gates it), and on the flat circle's band contrast. The best by the
     constellation's own total wins. Returns the pose, which MODEL corner is
     missing (0 TL, 1 TR, 2 BR, 3 BL), partial: true. Keystone is not
     measurable from it (an affine pose has none). The labelling is the
     least-roll one on an unkeyed plate and the plate's own on a keyed one
     (the four labellings are tried, see inside); the partial lock does not
     read mirrors. */
  function solvePartial(cands, profile, img, opts) {
    opts = opts || {};
    if (!cands || cands.length < 4) return null;
    var g = G(), model = modelCorners(profile), flatR = profile.flat_circle_r, rOut = profile.plate.corners.r_out;
    var key = keyedCorner(profile);
    var bcMin = opts.bandContrastMin !== undefined ? opts.bandContrastMin : 0.06;
    var phiTol = opts.phiTol !== undefined ? opts.phiTol : 0.7;
    var n = Math.min(cands.length, opts.maxPartial || 10);
    var best = null;
    for (var m = 0; m < n; m++) {
      var M = cands[m];
      for (var i = 0; i < n; i++) {
        if (i === m) continue;
        for (var j = i + 1; j < n; j++) {
          if (j === m) continue;
          for (var k = j + 1; k < n; k++) {
            if (k === m) continue;
            var tri = [cands[i], cands[j], cands[k]];
            var Rs = [tri[0].R, tri[1].R, tri[2].R].sort(function (A, B) { return A - B; });
            if (Rs[2] > 1.6 * Rs[0]) continue;
            var a = 0, b = 1, dmax = -1, pairs = [[0, 1], [0, 2], [1, 2]];
            for (var q = 0; q < 3; q++) {
              var d = Math.hypot(tri[pairs[q][0]].x - tri[pairs[q][1]].x, tri[pairs[q][0]].y - tri[pairs[q][1]].y);
              if (d > dmax) { dmax = d; a = pairs[q][0]; b = pairs[q][1]; }
            }
            var Pa = tri[a], Pb = tri[b], Pc = tri[3 - a - b];
            if (dmax < 8) continue;
            if (Math.hypot(M.x - (Pa.x + Pb.x) / 2, M.y - (Pa.y + Pb.y) / 2) > 0.12 * dmax) continue;
            var half = dmax / 2, rc = Math.hypot(Pc.x - M.x, Pc.y - M.y);
            if (Math.abs(rc - half) > 0.15 * half) continue;
            if (Math.abs(((Pc.x - M.x) * (Pa.x - M.x) + (Pc.y - M.y) * (Pa.y - M.y)) / (rc * half)) > 0.25) continue;
            // image-angle order about the centre over the three marks and the missing corner, completed as the parallelogram's fourth point
            var four = [[Pa.x, Pa.y, Pa], [Pb.x, Pb.y, Pb], [Pc.x, Pc.y, Pc], [Pa.x + Pb.x - Pc.x, Pa.y + Pb.y - Pc.y, null]]
              .sort(function (u, v) { return Math.atan2(u[1] - M.y, u[0] - M.x) - Math.atan2(v[1] - M.y, v[0] - M.x); });
            var missingSorted = -1;
            for (var f = 0; f < 4; f++) if (four[f][2] === null) missingSorted = f;
            // THE FOUR LABELLINGS (2026-12-25, with the keyed corner): the
            // image-angle order fixes the cyclic order, not which mark is TL.
            // On an unkeyed plate the four tie and rot 0 — the least roll —
            // holds unless beaten by ROT_MARGIN, as in the constellation; on a
            // keyed plate the fold's pattern at the marks READ singles out
            // one: with the keyed mark among the three, every other labelling
            // carries two quarter-turn mismatches and fails the gate; with the
            // keyed mark the one missing, the three read are all radial and
            // only the labelling that puts the missing mark at the key is
            // free of a mismatch — a labelling that puts a radial mark there
            // carries one and may pass the gate, but loses the score by ~0.16.
            var qBest = null;
            for (var rot = 0; rot < 4; rot++) {
              var lab = [four[rot], four[(rot + 1) % 4], four[(rot + 2) % 4], four[(rot + 3) % 4]];
              var missing = (missingSorted - rot + 4) % 4;
              var Hh = g.homographyFromPoints(model, lab.map(function (p) { return [p[0], p[1]]; }));
              if (!Hh || jacobianAt(Hh, 0, 0).det <= 0) continue;
              var ppu = unitScale(Hh, flatR, g);
              if (!(ppu > 0)) continue;
              var ratio = (Pa.R + Pb.R + Pc.R) / 3 / (rOut * ppu);
              if (ratio < 0.5 || ratio > 2.0) continue;
              // the fold's pattern at the three marks read
              var phiErr = 0, bad = false;
              for (var c = 0; c < 4 && !bad; c++) {
                if (lab[c][2] === null) continue;
                var J = jacobianAt(Hh, model[c][0], model[c][1]);
                if (J.det <= 0) { bad = true; break; }
                var dd = darkDiag(model, c, key);
                var expPhi = Math.PI - 2 * Math.atan2(J.c * dd[0] + J.d * dd[1], J.a * dd[0] + J.b * dd[1]);
                phiErr += Math.abs(wrapPi(lab[c][2].phi2 - expPhi));
              }
              if (bad) continue;
              phiErr /= 3;
              if (phiErr > phiTol) continue;
              var bc = bandContrast(img, Hh, profile, g);
              if (bc === null || bc < bcMin) continue;
              var total = bc + 0.3 * (0.7 - phiErr);
              if (!qBest || total > qBest.total + ROT_MARGIN)
                qBest = { total: total, H: Hh, missing: missing, phiErr: phiErr, bandContrast: bc,
                          points: [Pa, Pb, Pc], centre: M, partial: true, candidates: cands.length };
            }
            if (qBest && (!best || qBest.total > best.total)) best = qBest;
          }
        }
      }
    }
    return best;
  }

  /* The partial tracker: trackSolve's shape over the three corners — project,
     refine with the cross-selective Förstner, verify the anti-phase signature
     at two radii — then the centre target, refined inside its innermost
     section (two fifths of its radius), must sit at the diagonal's midpoint
     (within 12% of the half-diagonal), and the missing corner is completed as
     the parallelogram's fourth point before the re-solve. `missing` is the
     MODEL corner index (0 TL, 1 TR, 2 BR, 3 BL). used: 3. */
  function trackPartial(img, Hprev, profile, missing, opts) {
    opts = opts || {};
    var g = G();
    var cR = profile.plate.corners.r_out, model = modelCorners(profile);
    var floorC = opts.contrastFloor !== undefined ? opts.contrastFloor : 0.01;
    var pts = [null, null, null, null], moved = 0;
    for (var c = 0; c < 4; c++) {
      if (c === missing) continue;
      var p = g.applyH(Hprev, model[c][0], model[c][1]);
      var J = jacobianAt(Hprev, model[c][0], model[c][1]);
      if (J.det <= 0) return null;
      var rFlipPx = 0.5 * cR * Math.sqrt(J.det);
      var rad = Math.max(4, Math.min(opts.forstnerRadMax || FORSTNER_RAD_MAX, 0.9 * rFlipPx));
      var f1 = forstner(img, p[0], p[1], rad, true);
      if (!f1) return null;
      var f2 = forstner(img, f1.x, f1.y, rad, true) || f1;
      var hIn = ringHarm(img, f2.x, f2.y, Math.max(2, 0.6 * rFlipPx));
      var hOut = ringHarm(img, f2.x, f2.y, 1.5 * rFlipPx);
      if (!hIn || !hOut) return null;
      if (hOut.m2 < floorC || hOut.m2 < 1.2 * Math.max(hOut.m1, hOut.m3)) return null;
      if (Math.cos(hIn.phi2 - hOut.phi2) > -0.2) return null;
      moved += Math.hypot(f2.x - p[0], f2.y - p[1]);
      pts[c] = [f2.x, f2.y];
    }
    var a = (missing + 1) % 4, b = (missing + 3) % 4, o = (missing + 2) % 4;   // a, b: the diagonal pair; o: opposite the missing corner
    var mid = [(pts[a][0] + pts[b][0]) / 2, (pts[a][1] + pts[b][1]) / 2];
    var half = Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]) / 2;
    var detC = jacobianAt(Hprev, 0, 0).det;
    if (detC <= 0 || !(half > 4)) return null;
    var inner = (profile.plate.center && profile.plate.center.r_out ? profile.plate.center.r_out : 0.6) * 0.4;
    var radC = Math.max(4, Math.min(opts.forstnerRadMax || FORSTNER_RAD_MAX, 0.9 * inner * Math.sqrt(detC)));
    var c1 = forstner(img, mid[0], mid[1], radC, true);
    if (!c1) return null;
    var c2 = forstner(img, c1.x, c1.y, radC, true) || c1;
    if (Math.hypot(c2.x - mid[0], c2.y - mid[1]) > 0.12 * half) return null;
    pts[missing] = [pts[a][0] + pts[b][0] - pts[o][0], pts[a][1] + pts[b][1] - pts[o][1]];
    var Hn = g.homographyFromPoints(model, pts);
    if (!Hn || jacobianAt(Hn, 0, 0).det <= 0) return null;
    return { H: Hn, points: pts, residPx: moved / 3, used: 3, missing: missing };
  }

  var API = { detect: detect, detectUpscaled: detectUpscaled, measureAt: measureAt, constellation: constellation,
              solve: solve, solveAll: solveAll, solvePartial: solvePartial, trackSolve: trackSolve, trackPartial: trackPartial,
              modelCorners: modelCorners, unitScale: unitScale, bandContrast: bandContrast,
              keyedCorner: keyedCorner, refineCentre: refineCentre,
              ringHarm: ringHarm, forstner: forstner };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  global.OC = global.OC || {}; global.OC.saddle = API;
})(typeof window !== "undefined" ? window : globalThis);
