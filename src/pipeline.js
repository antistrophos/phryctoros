/* pipeline.js — the decoder pipeline, stages 1–8 + scoring, per emitter.
   Multi-emitter is structural: registration returns a LIST and the
   pipeline decodes each. Mirror parity is applied ONCE, to the frame, before
   registration (C9: the flag rules where it is set; left unset, a KEYED
   plate declares its own handedness and the frames follow — ruled
   2026-12-26; an unkeyed plate still takes the flag alone). */
(function (global) {
  "use strict";

  function dep(n) { return (typeof module !== "undefined" && module.exports) ? require("./" + n + ".js") : global.OC[n]; }

  /* Target arc pitch for boundary sampling, in image pixels — roughly two rays
     per PSF width at the blur we measure in the field. See the sampOpts block
     in decodeSequence for the measurement this came from. */
  var ARC_PITCH_PX = 2.4;

  /* frames: [{ f, img, t }] — f is the capture/emission frame index the
     source assigned; t (optional) the look's camera time in seconds — with
     it, and more than one look per index, the FRAME CLOCK regroups the looks
     into the frames the display showed (frameClock below).
     opts: { mirror: {receive}, aligned, staticCamera (default true), maxEmitters,
             frameClock (false: never regroup — the source's indices as given),
             diag (true: the beacon row carries every look's spectral receipt,
             camera time and the per-frame centre; "all": every ring does) } */
  function decodeSequence(frames, profile, opts) {
    opts = opts || {};
    var register = dep("register"), sample = dep("sample"), transform = dep("transform"),
        separate = dep("separate"), demap = dep("demap"), serM = dep("ser"), degrade = dep("degrade");

    // opts.timing: per-stage wall-clock accumulators (ms) returned as
    // result.timings — the CPU map (where a phone's decode time goes).
    var T = opts.timing ? { register: 0, conic: 0, solve: 0, sample: 0, dft: 0, rowtime: 0, track: 0, align: 0, demod: 0, samples: 0, downstreams: 0 } : null;
    var tnow = (typeof performance !== "undefined" && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };
    var gpuInfo = null;   // the GPU sampler's receipt (gpusample.js, stage 2 of the GPU pipeline), when opts.gpu ran
    // THE MIRROR (C9, as ruled 2026-12-26). A mirror in the path — a front
    // camera, a reflection — reverses the frame's handedness, and a mirrored
    // frame decodes to nothing: registration winds backwards and every
    // symbol direction reverses. The parity is applied ONCE, to the frame,
    // before registration. mirror.receive true flips every frame, false
    // flips none. Left unset, a KEYED plate decides: its eighth-turned mark
    // makes the plate chiral, so the saddle solve, asked for the mirror read,
    // tells a mirrored capture from an upright one (saddle.js — the reversed
    // winding is tried too and the lock says mirrored). When the first
    // registration reads MIRRORED the frames are flipped and registration
    // runs again on them; the result carries mirrored: true so a driver can
    // hold the flag for the windows that follow (a pose prior or tile hints
    // it feeds back are in flipped coordinates). An unkeyed plate is achiral
    // — nothing in the frame says which way it winds — so there the flag
    // alone decides, as it always has, and the receiver never guesses.
    var mirrorMode = opts.mirror ? opts.mirror.receive : undefined;
    var flipAll = function (frs) { return frs.map(function (fr) { return { f: fr.f, t: fr.t, img: degrade.flipH(fr.img) }; }); };
    var work = mirrorMode === true ? flipAll(frames) : frames;
    var mirrorRead = mirrorMode !== true && mirrorMode !== false &&
                     !!(profile.plate && profile.plate.corner_style === "quadrant") &&
                     dep("saddle").keyedCorner(profile) >= 0;
    var mirrored = mirrorMode === true ? true : undefined;

    // Group capture frames by EMISSION index f. A 30 fps capture of the 15 fps
    // emission delivers ~2 candidates per emission frame; the tear (field-clip-2)
    // corrupts at most one of them, and each annulus later SELECTS its cleanest
    // candidate by spectral residual. Cap 3 candidates (60 fps recordings).
    var groupFrames = function (frs) {
      var gs = [], byF = {};
      for (var wi = 0; wi < frs.length; wi++) {
        var fr2 = frs[wi];
        var g = byF[fr2.f];
        if (!g) { g = { f: fr2.f, imgs: [], ts: [] }; byF[fr2.f] = g; gs.push(g); }
        if (g.imgs.length < 3) { g.imgs.push(fr2.img); g.ts.push(fr2.t); }
      }
      return gs;
    };
    var groups = groupFrames(work);

    // Registration anchors at the FIRST group where it succeeds — captures routinely
    // begin on a dead screen (the emitter's countdown freeze, or pre-framing wobble).
    // opts.registerOn: an alternate (already parity-corrected) frame to register on —
    // harness-only isolation of annulus degradation from registration death.
    var regOpts = { profile: profile, maxEmitters: opts.maxEmitters,
                    saddleOpts: mirrorRead ? { mirror: "read" } : undefined };
    var reg = null, regFrame = 0;
    var tReg = T && tnow();
    if (opts.regPrior && opts.regPrior.length) {
      // THE POSE PRIOR (continuous receiver, phase A): the caller's
      // registration track supplies the pose — re-acquisition after a
      // window where fresh registration found nothing, and the span
      // re-decode under the consensus track (cure rung 3; tripod truth).
      // The prior only SEEDS: the per-frame solve below still re-earns
      // geometry locally — a frozen prior would be the full-span aligner
      // that already lost once to clock drift (the a82 lesson).
      reg = { emitters: opts.regPrior.map(function (pr) {
        return { H: pr.H, fiducialWidthPx: pr.fid || 100, method: pr.method || "prior" };
      }) };
    } else if (opts.registerOn) {
      reg = register.registerAll(opts.registerOn, regOpts);
    } else {
      // For a TILED profile the operator declared how many plates exist, so
      // stopping at the first frame that yields ANY plate under-registers a
      // lattice whenever that instant was blurred (the first field 2-up:
      // both plates solve on clean frames, one on smeared ones — handheld
      // frame luck). Keep the best frame seen among a bounded SPREAD of
      // candidates (registration is the expensive stage — never per-frame);
      // stop early the moment the declared count is met. Untiled behavior
      // unchanged: first hit wins on the same spread.
      var registerSpread = function (gs) {
        var bestR = null, bestF = 0;
        var wantN = profile.plate ? (profile.tiling || 1) : 1;
        var triesN = Math.min(gs.length, wantN > 1 ? 8 : gs.length);
        for (var rt2 = 0; rt2 < triesN; rt2++) {
          var rf = wantN > 1 ? Math.min(gs.length - 1, Math.floor(rt2 * gs.length / triesN)) : rt2;
          var rTry = register.registerAll(gs[rf].imgs[0], regOpts);
          if (rTry.emitters.length > (bestR ? bestR.emitters.length : 0)) { bestR = rTry; bestF = rf; }
          if (bestR && bestR.emitters.length >= wantN) break;
        }
        return { reg: bestR, regFrame: bestF };
      };
      var rs = registerSpread(groups);
      reg = rs.reg; regFrame = rs.regFrame;
      // The keyed plate read MIRRORED: flip every frame and register again
      // on the flipped set (the mirror read stays on; an upright read is
      // what the flipped frames should now give). A flipped set that
      // registers nothing keeps the first read — the mirrored frames then
      // decode as they would have, which is to say not at all.
      if (mirrorRead && reg && reg.emitters.some(function (emM) { return emM.mirrored === true; })) {
        var workM = flipAll(frames), groupsM = groupFrames(workM);
        var rsM = registerSpread(groupsM);
        if (rsM.reg && rsM.reg.emitters.length) {
          work = workM; groups = groupsM; reg = rsM.reg; regFrame = rsM.regFrame; mirrored = true;
        }
      }
    }
    if (!reg || !reg.emitters.length)
      return { error: "no emitter found in any frame", frames: work.length, emitters: [], mirrored: mirrored };
    if (T) T.register += tnow() - tReg;
    var emitters = reg.emitters.slice(0, opts.maxEmitters || 4);

    // Per-frame homographies: static camera reuses H; handheld re-registers every
    // frame and tracks each emitter by fiducial-centre proximity (falls back to the
    // previous H on a missed frame — a wobble costs nothing downstream but noise).
    var geom = dep("geom");
    var tracksH = emitters.map(function (em) {
      var hs = new Array(groups.length);
      for (var z = 0; z <= regFrame && z < groups.length; z++) hs[z] = em.H;
      return { Hs: hs };
    });
    // v3.1 quadrant + per-frame solve: the saddle TRACKER owns the handheld
    // path (chained solve-as-tracker in the solve loop below). Blind per-frame
    // re-registration is both ~8× slower and ROLL-AMBIGUOUS across frames — a
    // mod-180 flip between frames scrambles every odd-harmonic phase. The
    // export loopback proved it: handheld per-frame registration zeroed the
    // decode; static + tracking rained 29 droplets in 18 s on the same file.
    var saddleTracked = !!(opts.plateSolve && profile.plate && profile.plate.corner_style === "quadrant");
    if (opts.handheld && !saddleTracked) {
      var prev = emitters.map(function (em) { return geom.applyH(em.H, 0, 0); });
      for (var fi = regFrame + 1; fi < groups.length; fi++) {
        var reg2 = register.registerAll(groups[fi].imgs[0], regOpts);
        for (var ei = 0; ei < tracksH.length; ei++) {
          var best = null, bd = Infinity;
          for (var c2 = 0; c2 < reg2.emitters.length; c2++) {
            var cc = geom.applyH(reg2.emitters[c2].H, 0, 0);
            var dd = Math.hypot(cc[0] - prev[ei][0], cc[1] - prev[ei][1]);
            if (dd < bd) { bd = dd; best = reg2.emitters[c2]; }
          }
          if (best && bd < emitters[ei].fiducialWidthPx * 0.8) {
            tracksH[ei].Hs[fi] = best.H;
            prev[ei] = geom.applyH(best.H, 0, 0);
          } else tracksH[ei].Hs[fi] = tracksH[ei].Hs[fi - 1];
        }
      }
    } else {
      for (var fj = regFrame + 1; fj < groups.length; fj++)
        for (var ej = 0; ej < tracksH.length; ej++) tracksH[ej].Hs[fj] = emitters[ej].H;
    }

    // Static-geometry correction (conic.js): a camera off the screen normal
    // leaves each ring's presumed circle on an ellipse registration didn't
    // absorb, and k=1/k=2 are DATA harmonics — the walk-7/8 outer-ring
    // wreckage. Estimate the static k≤2 from frame-averaged boundaries and
    // fold it into every per-frame H as ONE composition; everything below
    // samples through applyH and inherits the fix. Self-gated: below the
    // fit's own noise floor A stays the exact identity and this block
    // changes nothing (no branch doubling — the criterion-hunt lesson).
    // Skip the static conic when the saddle tracker owns geometry: trackSolve
    // re-fits a full per-frame projective H from the corner constellation and
    // OVERWRITES this composition on every frame it solves, so the frame-
    // averaged k≤2 estimate is wasted work (~11% of decode) except on the
    // frames trackSolve misses — and those keep their registration H, which
    // the tracker seeds from anyway. Bullseye plateSolve still gets the conic
    // (its circle-fit benefits from the seed).
    var conicBriefs = null;
    if (opts.conic !== false && !saddleTracked) {
      var conicM = dep("conic");
      conicBriefs = emitters.map(function (_, ce) {
        var tC = T && tnow();
        var est = conicM.estimateStatic(groups, tracksH[ce].Hs, profile, opts.conicOpts);
        if (T) T.conic += tnow() - tC;
        if (est.applied) {
          var HsC = tracksH[ce].Hs;
          for (var ch = 0; ch < HsC.length; ch++) HsC[ch] = conicM.compose(HsC[ch], est.A);
        }
        var brief = {};
        for (var bk in est) if (bk !== "A") brief[bk] = est[bk];
        // Wander probe (opt-in diagnostic): per-window k≤2 fits through the
        // same Hs the decode uses — confirms/kills a moving-pose hypothesis.
        if (opts.conicScan) brief.scan = conicM.scanWindows(groups, tracksH[ce].Hs, profile, opts.conicOpts);
        return brief;
      });
    }

    // Per-frame plate solve (the v3 pose ladder's second rung): re-fit H from
    // the measured bullseye constellation on every frame — the center-shift
    // field IS the perspective k=1, so the DLT absorbs per-frame what the
    // static conic could only average. Runs AFTER the conic composition:
    // frames where the solve verifies replace their H; frames where it fails
    // keep the conic-corrected track (each rung degrades to the one below).
    var solveBriefs = null;
    if (opts.plateSolve && profile.plate) {
      var plateM = dep("plate");
      // v3.1 quadrant corners: the per-frame solve IS the saddle tracker —
      // project last H, cross-selective refine, re-DLT (solve-as-tracker,
      // the pose ladder's shape). Bullseye corners keep the circle-fit plateSolve.
      var saddleM = profile.plate.corner_style === "quadrant" ? dep("saddle") : null;
      solveBriefs = emitters.map(function (em0, pe) {
        var HsP = tracksH[pe].Hs, solved = 0, residSum = 0, usedMin = 9, partialN = 0;
        // THREE CORNERS AND THE CENTRE (2026-12-25): a registration that read
        // three marks names the model corner it lacks, and the partial tracker
        // (saddle.trackPartial) carries it; the full tracker is tried first on
        // every frame, so the lock upgrades the moment all four marks read. A
        // full lock that loses a corner mid-window tries the partial tracker
        // with each corner in turn before the handheld re-registration or the
        // kept pose — a lost corner costs the window nothing.
        var missingP = (saddleM && em0.partial && em0.missing != null) ? em0.missing : -1;
        // qr_persistent: the center is a QR, not a bullseye — allow the
        // H-derived center anchor when a corner is missing (the A/B fix).
        var solveOpts = { hCenter: !!profile.qr_persistent };
        var tS = T && tnow();
        for (var pf = 0; pf < groups.length; pf++) {
          // The saddle tracker ALWAYS chains from the previous frame's best H:
          // for a static camera the prior H equals the registration H (no
          // cost), for any drift (handheld OR the slow fatigue wander of a
          // "static" hold) the prior H is the nearest pose and the only seed
          // trackSolve's local Förstner can reach the drifted corners from.
          // This is what lets the tracker stand in for the static conic
          // (which we now skip). On loss: re-register if handheld, else keep
          // the last good H. Bullseye plateSolve keeps the frame-static seed.
          var seedH = (saddleM && pf > 0 && HsP[pf - 1]) ? HsP[pf - 1] : HsP[pf];
          var sol = saddleM ? saddleM.trackSolve(groups[pf].imgs[0], seedH, profile, solveOpts)
                            : plateM.plateSolve(groups[pf].imgs[0], HsP[pf], profile, solveOpts);
          if (saddleM) {
            if (sol) missingP = -1;   // all four marks read: the full lock
            else {
              var tries = missingP >= 0 ? [missingP] : [0, 1, 2, 3];
              for (var ti = 0; ti < tries.length && !sol; ti++) {
                var ps = saddleM.trackPartial(groups[pf].imgs[0], seedH, profile, tries[ti], solveOpts);
                if (ps) { sol = ps; missingP = tries[ti]; partialN++; }
              }
            }
          }
          if (sol) { HsP[pf] = sol.H; solved++; residSum += sol.residPx; if (sol.used < usedMin) usedMin = sol.used; }
          else if (saddleM) {
            var rr = opts.handheld ? register.registerAll(groups[pf].imgs[0], regOpts) : null;
            if (rr && rr.emitters.length) { HsP[pf] = rr.emitters[0].H; missingP = rr.emitters[0].partial ? rr.emitters[0].missing : -1; }
            else if (pf > 0 && HsP[pf - 1]) HsP[pf] = HsP[pf - 1]; // keep the last good pose
          }
        }
        if (T) T.solve += tnow() - tS;
        return { solved: solved, frames: groups.length, usedMin: solved ? usedMin : null,
                 meanResidPx: solved ? Math.round(residSum / solved * 100) / 100 : null,
                 partial: partialN || undefined };   // frames carried by three marks and the centre
      });
    }

    // The beacon rides as one more channel: the breaker ring's outer
    // edge through the identical sample→track→align→demap chain; only the
    // byte framing downstream is beacon-specific. layer −1 = out of every
    // layer lookup; excluded from the payload pool.
    var channels = profile.annuli;
    if (opts.beacon && profile.plate && profile.beacon) channels = channels.concat([dep("plate").beaconAnnulus(profile)]);   // a5aa carries none

    // Multi-tile identity: exactly one tile carries the breaker pair —
    // find it, then read every other tile's grid offset in the designated
    // tile's own frame (tile 0 renders top-left, so offsets are non-negative
    // in emission coords; mirror stays config, never auto-detected). Tiles
    // differ ONLY by carousel seeds, so decode proceeds identically and the
    // tile index matters exactly twice: the assemble seed, and the pool.
    var tileOf = null, designatedIdx = -1;
    var tilesN = profile.plate ? (profile.tiling || 1) : 1;
    // v4 clause 2′ (center_style quadrant3): the designated tile is read from its
    // center target's VARIANT — identity by shape, per plate, no breaker. The
    // middle section's polarity flips on the designated tile: sample the four
    // quadrant mid-angles at two radii inside [R/3, 2R/3]; plain reads
    // dark-where-dx·dy>0, the variant reads the opposite.
    var readCenterVariant = function (imgV, H) {
      var gV = dep("geom");
      var R3 = profile.plate.center.r_out;
      var score = 0, n = 0;
      var rads = [0.42 * R3, 0.55 * R3];
      for (var qi = 0; qi < 4; qi++) {
        var ang = Math.PI / 4 + qi * Math.PI / 2;
        var sgn = (qi % 2 === 0) ? -1 : 1;   // dx·dy>0 quadrants are DARK on the plain target
        for (var ri3 = 0; ri3 < rads.length; ri3++) {
          var pt = gV.applyH(H, rads[ri3] * Math.cos(ang), rads[ri3] * Math.sin(ang));
          var xi = Math.round(pt[0]), yi = Math.round(pt[1]);
          if (xi < 0 || yi < 0 || xi >= imgV.w || yi >= imgV.h) return null;
          score += sgn * imgV.data[yi * imgV.w + xi];
          n++;
        }
      }
      score /= (n / 2) * (imgV.norm || 1);   // mean(light-class) − mean(dark-class), normalized
      if (score > 0.05) return "plain";
      if (score < -0.05) return "variant";
      return null;
    };
    if (tilesN > 1 && emitters.length) {
      var plateT = dep("plate");
      var imgT = opts.registerOn || groups[regFrame].imgs[0];
      tileOf = emitters.map(function () { return -1; });
      var q3T = profile.plate.center_style === "quadrant3";
      for (var de = 0; de < emitters.length; de++) {
        if (q3T) {
          if (readCenterVariant(imgT, emitters[de].H) === "variant" && designatedIdx < 0) designatedIdx = de;
        } else {
          var bT = plateT.findBullseye(imgT, emitters[de].H, 0, 0, profile.plate.center.r_out, { breaker: profile.plate.breaker });
          if (bT && bT.breaker && designatedIdx < 0) designatedIdx = de;
        }
      }
      if (designatedIdx >= 0) {
        var gT = dep("geom");
        var HinvT = gT.invertH(emitters[designatedIdx].H);
        var colsT = tilesN === 2 ? 2 : 3;
        for (var te = 0; te < emitters.length; te++) {
          var cT = gT.applyH(emitters[te].H, 0, 0);
          var uT = gT.applyH(HinvT, cT[0], cT[1]);
          var gx = Math.round(uT[0] / (profile.tile_pitch || 7.2));
          var gy = Math.round(uT[1] / (profile.tile_pitch || 7.2));
          var tt = gy * colsT + gx;
          tileOf[te] = (gx >= 0 && gx < colsT && tt >= 0 && tt < tilesN) ? tt : -1;
        }
      }
    }
    // THE MAJORITY-TILE FEED (continuous receiver, phase C): the caller's
    // registration track knows each plate's tile from clip-wide evidence
    // (opts.tileHints = [{ center, fid, tile }], capture pixels). A plate the
    // fresh read could not place — or a frame where no designated tile was
    // found at all — takes its hinted tile, so the beacon descriptor below
    // reads the RIGHT variant's harmonics (a wrong guess yields a wrong-
    // harmonic phase track for the whole window — the phase-B learning).
    // Placed reads are never overridden here; the driver's majority
    // judgment governs contradictions.
    var tileHinted = null;
    if (tileOf && opts.tileHints && opts.tileHints.length) {
      var gH = dep("geom");
      var centersH = emitters.map(function (em) { return gH.applyH(em.H, 0, 0); });
      var fidsH = emitters.map(function (em) { return em.fiducialWidthPx; });
      tileHinted = placeByHints(centersH, fidsH, tileOf, opts.tileHints);
    }
    var ringsByEmitter = tilesN > 1 && opts.payload ? [] : null;

    var results = emitters.map(function (em, emIdx) {
      var optsE = emitterOpts(opts, tileOf ? tileOf[emIdx] : -1);   // the beat and the clock's pick carried for THIS tile (2027-01-01)
      // THE ARRAY RIG (phase 1): with a variant map riding the profile, this
      // emitter's beacon descriptor carries its own TILE's lists — tile
      // identity is positional (tileOf, filled right after registration), so
      // it is known before any ring is read. Geometry and rotation stay the
      // shared profile's; an unplaced tile (-1) reads with the base code.
      var chans = channels;
      if (profile.beacon_variants && opts.beacon && profile.plate && profile.beacon) {
        var tvE = tileOf ? tileOf[emIdx] : -1;
        var bvE = dep("profile").beaconVariantFor(profile, tvE);
        chans = profile.annuli.concat([dep("plate").beaconAnnulus(profile, bvE)]);
      }
      // The arc-pitch ray count per annulus (the comment below, at its old
      // place); computed from THIS emitter's registration H, once per ring.
      var sampOptsFor = function (a) {
        var pitchPx = opts.arcPitchPx != null ? opts.arcPitchPx
                    : ((profile.bands && profile.plate) ? ARC_PITCH_PX : 0);
        if (!(pitchPx > 0)) return null;
        var scale0 = sample.unitScale(em.H);
        var nWant = Math.round(2 * Math.PI * a.r0 * scale0 / pitchPx);
        return { N: Math.max(256, Math.min(1024, 2 * Math.round(nWant / 2))) };
      };
      // THE FRAME CLOCK (2026-12-26; frameClock below): the camera's looks
      // regrouped into the frames the DISPLAY actually showed, straddling
      // exposures dropped. Without timestamps, with one look per index, or
      // without a beacon channel it is the identity — one group per source
      // index, every look of it — and every ring below reads exactly as before.
      // THE SAMPLER ON THE GPU (stage 2 of the GPU pipeline, 2026-12-29). With
      // opts.gpu — the decode worker's sampler, gpusample.js — every look of
      // every ring is sampled in one GPU job per emitter: the same rays, taps,
      // normalisation and crossing as sample.sampleBoundary, in a fragment
      // shader; the frame clock and the ring loops below read contours instead
      // of pixels. The CPU sampler stays the path without a GPU (the suites
      // in-page, file://) and, with opts.gpuVerify, runs beside the GPU on
      // every look so their disagreement is measured, not assumed.
      // STEER MODE (2026-12-30; triagePlan / steerGate below): with opts.triage === "steer" the plan runs before
      // the sampler — the labels, the labels' beat, one pick per slot — and the GPU job samples the picks (band 1);
      // the clock walks them; the slots whose pick the clock dropped or could not read, and the slots inside a
      // numbering gap, send their fallbacks to a second job (band 2) and the clock is walked again with both. A
      // window without a beat, and a window whose clock stands aside, run as today. Steering changes which looks
      // are sampled, never how: the parity oracle holds on every look that is.
      var plan = (opts.triage === "steer" && opts.frameClock !== false) ? triagePlan(groups, tracksH[emIdx].Hs, chans, profile, optsE) : null;
      var band = (plan && plan.band1) ? plan.band1 : null, gjob = null, gjob2 = null, gpuRun = null;
      if (opts.gpu && opts.gpu.ok) {
        gpuRun = function (set) { return opts.gpu.run(groups, tracksH[emIdx].Hs, chans, sampOptsFor, set || undefined); };
        try { gjob = gpuRun(band); }
        catch (eG) { gjob = null; gpuInfo = { used: false, error: String((eG && eG.message) || eG) }; }
      } else if (opts.gpu && !gpuInfo) gpuInfo = { used: false, why: opts.gpu.why || "no sampler" };
      var parity = (gjob && opts.gpuVerify) ? { n: 0, max_dr: 0, sum_dr: 0, found_diff: 0, max_dc: 0 } : null;
      var gpuNote = function () {
        if (!gjob) return;
        var st = gjob.stats, st2 = gjob2 ? gjob2.stats : null;
        gpuInfo = { used: true, looks: st.looks + (st2 ? st2.looks : 0), rings: st.rings, nmax: st.nmax, upload_ms: +(st.upload_ms + (st2 ? st2.upload_ms : 0)).toFixed(1), run_ms: +(st.run_ms + (st2 ? st2.run_ms : 0)).toFixed(1), read_ms: +(st.read_ms + (st2 ? st2.read_ms : 0)).toFixed(1), bands: st2 ? 2 : 1, parity: parity || undefined };
        if (T) { T.gpu_upload = (T.gpu_upload || 0) + gpuInfo.upload_ms; T.gpu_run = (T.gpu_run || 0) + gpuInfo.run_ms; T.gpu_read = (T.gpu_read || 0) + gpuInfo.read_ms; }
      };
      gpuNote();
      var sampleLook = function (gi, ci, a) {
        var g = gjob ? gjob.get(gi, ci, a) : null;
        if (!g && gjob2) g = gjob2.get(gi, ci, a);
        if (!g) return sample.sampleBoundary(groups[gi].imgs[ci], tracksH[emIdx].Hs[gi], a, sampOptsFor(a));
        if (parity) {
          var c = sample.sampleBoundary(groups[gi].imgs[ci], tracksH[emIdx].Hs[gi], a, sampOptsFor(a));
          for (var q = 0; q < c.r.length; q++) {
            var fa = !isNaN(c.r[q]), fb = !isNaN(g.r[q]);
            if (fa !== fb) parity.found_diff++;
            else if (fa) { var dd = Math.abs(c.r[q] - g.r[q]); parity.n++; parity.sum_dr += dd; if (dd > parity.max_dr) parity.max_dr = dd; }
          }
          var dc = Math.abs(c.contrast - g.contrast); if (dc > parity.max_dc) parity.max_dc = dc;
        }
        return g;
      };
      var tFc = T && tnow();
      var fc = frameClock(groups, tracksH[emIdx].Hs, chans, profile, band ? Object.assign({}, optsE, { lookSet: band }) : optsE, sample, transform, sampOptsFor, T, tnow, sampleLook);
      var steer = null;
      if (plan) {
        if (band && fc.clock) {
          var gate = steerGate(plan, fc);
          if (gate.looks) {
            if (gpuRun) { try { gjob2 = gpuRun(gate.band2); } catch (eG2) { gjob2 = null; } }
            var both = Object.assign({}, band, gate.band2);
            fc = frameClock(groups, tracksH[emIdx].Hs, chans, profile, Object.assign({}, optsE, { lookSet: both }), sample, transform, sampOptsFor, T, tnow, sampleLook);
          }
          steer = { mode: "steer", anchor: plan.anchor, slots: plan.slots, picks: plan.picks, looks_total: plan.looks, looks_sampled: plan.picks + (gate.looks || 0),
                    fallback_slots: gate.flagged, fallbacks: gate.looks || 0, flagged: gate.whys, unseen: gate.unseen, bands: gjob2 ? 2 : 1, frames: fc.clock ? fc.groups.length : null, plan_ms: plan.ms,
                    clock_looks: fc.clock ? fc.clock.looks.length : 0 };
        } else if (band && !fc.clock) {
          // the clock stood aside on the picks (beacon unreadable, …): the window runs as today, every look sampled
          if (gpuRun) { try { gjob = gpuRun(null); gjob2 = null; } catch (eG3) { gjob = null; } }
          fc = frameClock(groups, tracksH[emIdx].Hs, chans, profile, optsE, sample, transform, sampOptsFor, T, tnow, sampleLook);
          steer = { mode: "steer", anchor: plan.anchor, why: "clock stood aside on the picks: " + (fc.why || "identity"), looks_total: plan.looks, looks_sampled: plan.looks, plan_ms: plan.ms };
        } else steer = { mode: "steer", anchor: plan.anchor, why: plan.why, looks_total: plan.looks, looks_sampled: plan.looks, plan_ms: plan.ms };
        gpuNote();
      }
      var fgroups = fc.groups;
      if (T) T.clock = (T.clock || 0) + (tnow() - tFc);
      // THE LOOK TRIAGE: shadow mode reports what the triage would pick against what the clock decided (triageShadow); steer mode reports its plan and the beat to carry (triageSteerBrief)
      var tri = (opts.triage === "steer") ? (fc.clock ? triageSteerBrief(plan, steer, fc, profile) : null)
              : (opts.triage !== false && fc.clock) ? triageShadow(fc, groups, tracksH[emIdx].Hs, chans, profile, optsE) : null;
      if (T && tri) T.triage = (T.triage || 0) + (tri.brief.ms || 0);
      var annuliPairs = chans.map(function (a) {
        var kmax = Math.max.apply(null, a.boundary.harmonics) + 4;
        // ARC-PITCH SAMPLING. The sampler used a fixed 256 rays per ring
        // regardless of circumference, so an inner edge was sampled ~2× denser
        // in PIXELS than an outer one — meaning the OUTER rings, which carry
        // the most droplets, were the under-sampled ones and were throwing
        // away signal for free. Ray count now comes from a target arc pitch
        // (~2 rays per PSF width), floored at the old 256 so no ring ever
        // samples coarser than before. Measured at field scale (70 px/unit,
        // blur 1.2 px, noise 0.028) against the old fixed-256 baseline:
        // a1 +1.2 dB, a2 +2.0 dB, a3 +3.0 dB, a0 unchanged (already at pitch),
        // for ~19% more decode time — the gain tracks radius exactly as
        // σ ∝ 1/√N predicts, so the rays really are independent at this pitch.
        // Computed ONCE per annulus from the registration H: N must stay
        // constant across a ring's series (the DFT and row-time compare
        // contours frame to frame). opts.arcPitchPx overrides; ≤ 0 restores
        // the flat 256.
        // V3 ONLY. v2 (defaultProfile) is a frozen profile with an archived clip
        // corpus; its sampling stays bit-stable so those captures keep decoding
        // exactly as recorded — the same contract logic that keeps
        // profileV3("classic") around for field37–44. (Enabling it for v2 moved
        // T12's torn-duplicate stress case across its tolerance bar, which is
        // the archived-decode drift this rule exists to prevent.)
        var sampOpts = sampOptsFor(a);
        // Presence is judged over the ACTIVE span (first valid frame onward) — a
        // capture that starts on the countdown freeze has honest dead frames first.
        var series = [], contrastAct = 0, valid = 0, firstValidIdx = -1, tornRejected = 0;
        var candsPerGroup = new Array(fgroups.length);
        // The clock ring's looks were sampled by the clock already: reuse them.
        var cacheA = (fc.clock && fc.clock.caches && fc.clock.caches[a.index]) || ((fc.clock && fc.clock.annulus === a) ? fc.clock.cache : null);   // the clock ring's, or a shadow ring's (the union)
        for (var i = 0; i < fgroups.length; i++) {
          // Candidate selection, pass 1 (spatial): sample every look of this
          // displayed frame; keep the lowest inactive-bin residual — a torn frame's
          // r(θ) step splashes broadband energy the clean duplicate doesn't have.
          var cands = [], lks = fgroups[i].looks;
          for (var ci = 0; ci < lks.length; ci++) {
            var gi = lks[ci].gi, cj = lks[ci].ci;
            var cached = cacheA && cacheA[gi] ? cacheA[gi][cj] : undefined;
            if (cached === false) continue;                       // the clock found this look unreadable
            if (cached) { cands.push({ spec: cached.spec, sigma: cached.sigma, contrast: cached.contrast, rRaw: cached.rRaw, gi: gi }); continue; }
            var tSm = T && tnow();
            var s = sampleLook(gi, cj, a);   // the GPU job's contour, or sample.sampleBoundary on the CPU
            // Pre-fill copy for the F2 row-time scan: gap-filled angles are
            // fabrications the least-squares refit must never see, and each
            // retained radius + H reproduces its own image row on demand.
            var rRaw = new Float64Array(s.r);
            var gapFrac = sample.fillGaps(s.r);
            if (T) { T.sample += tnow() - tSm; T.samples++; }
            if (gapFrac < 0 || s.found < s.N * 0.7) continue;
            var tDf = T && tnow();
            var spec2 = transform.dft(s.r, kmax);
            cands.push({ spec: spec2, sigma: transform.noiseSigma(spec2, a.boundary.harmonics, kmax), contrast: s.contrast, rRaw: rRaw, gi: gi });
            if (T) T.dft += tnow() - tDf;
          }
          candsPerGroup[i] = cands;
          if (!cands.length) { series.push(null); continue; }
          var best = cands[0];
          for (var c4 = 1; c4 < cands.length; c4++) if (cands[c4].sigma < best.sigma) best = cands[c4];
          if (cands.length > 1) tornRejected += cands.length - 1;
          if (firstValidIdx < 0) firstValidIdx = i;
          valid++;
          contrastAct += best.contrast;
          series.push({ f: fgroups[i].f, spec: best.spec, rRaw: best.rRaw, H: tracksH[emIdx].Hs[best.gi] });
        }
        // THE DIAGNOSTIC DUMP (opts.diag; the beacon investigation,
        // 2026-12-26). The verdict rows say THAT a window's symbols failed,
        // never why: the raw measurements behind them are gone by the time
        // the row is written. With opts.diag the row also carries every
        // camera look's spectral receipt per emission frame — the noise
        // sigma the selection ranked by, the harmonics' magnitudes and
        // phases, which look the row kept — and the per-frame registration
        // centre, so a no-lock window can be re-decoded offline from what
        // the camera actually delivered (a temporal blend of two emission
        // frames, a slipped look, a wandering centre) instead of inferred.
        // Beacon rows only, unless opts.diag === "all". Nothing here
        // changes a decode; the pre-repair spectra are what is recorded.
        var diagRow = null, clockRow = fc.clock ? fc.clock.annulus === a : !!a.beacon;   // the clock ring's row carries the look record (the beacon's, or a5aa's clock ring)
        if (opts.diag && (a.beacon || clockRow || opts.diag === "all")) {
          var gD = dep("geom");
          diagRow = { frames: [], pick: [], looks: [], centres: [], t: [], clock: fc.clock ? fc.clock.brief : { identity: fc.why } };
          for (var di = 0; di < fgroups.length; di++) {
            var cd = candsPerGroup[di] || [];
            var pk = -1;
            for (var dj = 0; dj < cd.length; dj++) if (pk < 0 || cd[dj].sigma < cd[pk].sigma) pk = dj;
            diagRow.frames.push(fgroups[di].f);
            diagRow.pick.push(pk);
            diagRow.looks.push(cd.map(function (c) {
              return { s: round4(c.sigma), c: round3(c.contrast),
                       m: a.boundary.harmonics.map(function (k) { return round4(c.spec.mag[k]); }),
                       a: a.boundary.harmonics.map(function (k) { return round3(c.spec.arg[k]); }) };
            }));
            // the camera time of each look of the frame (seconds, the source's clock)
            diagRow.t.push(fgroups[di].ts.map(function (tv) { return typeof tv === "number" ? Math.round(tv * 10000) / 10000 : null; }));
            var Hd = fgroups[di].looks.length ? tracksH[emIdx].Hs[fgroups[di].looks[0].gi] : null;
            var cD = Hd ? gD.applyH(Hd, 0, 0) : null;
            diagRow.centres.push(cD ? [round3(cD[0]), round3(cD[1])] : null);
          }
          // Every look the clock saw, in camera order, kept or dropped (2026-12-27,
          // the pacer bench: the kept looks alone could not say which rule of the
          // walk makes the gaps). A kept look carries f (the displayed frame it
          // joined) and A (1 when it is that frame's anchor); a dropped look
          // carries why (faint | pulled | weak | rescreen | deviant | straddle |
          // anchor-blend); every valid look its harmonics and d, the walk's own
          // step from the anchor it was judged against — so the walk can be
          // replayed offline, look for look, against what the camera delivered.
          if ((a.beacon || clockRow) && fc.clock && fc.clock.looks) {
            diagRow.all = fc.clock.looks.map(function (l) {
              var o = { gi: l.gi, ci: l.ci, t: typeof l.t === "number" ? Math.round(l.t * 10000) / 10000 : null };
              if (!l.valid) { o.v = 0; return o; }
              o.m = a.boundary.harmonics.map(function (k) { return round4(l.spec.mag[k]); });
              o.a = a.boundary.harmonics.map(function (k) { return round3(l.spec.arg[k]); });
              if (l.fw !== undefined) o.f = l.fw;
              if (l.isA) o.A = 1;
              if (l.why) o.why = l.why;
              if (typeof l.dA === "number") o.d = round3(l.dA);
              if (tri && tri.by) { var tb = tri.by[l.gi + ":" + l.ci]; if (tb) { o.L = tb.label; if (typeof tb.u === "number") o.u = round3(tb.u); } }   // the triage's label and slot position (shadow)
              return o;
            });
          }
        }
        var activeN = firstValidIdx >= 0 ? fgroups.length - firstValidIdx : 0;
        var meanContrast = valid ? contrastAct / valid : 0;
        var present = firstValidIdx >= 0 && valid >= activeN * 0.6 && meanContrast > 0.02;
        if (!present)
          // The row keeps its CHANNEL identity even when absent: downstream
          // filters branch on `beacon` (the payload pool indexes profile.annuli
          // by row position for data rows), and a presence-failed beacon row
          // without the flag walks into the data branch — the first field 2-up
          // at breaker placement found it: tile 1 has no beacon ring, its
          // beacon channel fails presence, and the pool read profile.annuli[4].
          return { res: { annulus: a.index, layer: a.layer, beacon: a.beacon || undefined, present: false, contrast: round3(meanContrast), validFrames: valid }, retry: null };

        // The downstream (track → onset → carrier gates → align → demap → score)
        // as a function of the series, so the row-time branch can be judged
        // EMPIRICALLY (walk 5: the repair stage rescued 5× enhancement rings,
        // 0.87→0.12, and destroyed lit-1× base tracks, 0.14→0.67 — the same
        // gates cannot serve both; the decoder tries both and keeps the winner).
        var downstream = function (seriesX, tearX, consensus) {
          if (T) T.downstreams++;
          var tT = T && tnow();
          var track = separate.trackPhase(seriesX, a, profile);
          // Motion onset: the emitter freezes frame 0 through the countdown, so a
          // capture may begin with valid-but-static samples. Sync bases at onset;
          // no onset at all IS the emitter-stall case.
          var onset = separate.motionOnset(track, a, profile);

          // Carrier check BEFORE symbol work: is the pattern actually rotating?
          // ratio ≈ 1 → healthy; ≈ 0 → static (emitter stalled); else clock mismatch.
          var omega = 2 * Math.PI * a.rotation.nominal_hz;
          var nomStep = omega / profile.frame_rate_hz + Math.PI / (a.rotation.M * a.rotation.frames_per_symbol);
          var stepSum = 0, stepN = 0, pF = null, pPhi = null;
          for (var ff = (onset !== null ? onset : 0); ff <= track.maxF; ff++) {
            if (isNaN(track.phi[ff])) continue;
            if (pF !== null && ff - pF === 1) { stepSum += track.phi[ff] - pPhi; stepN++; }
            pF = ff; pPhi = track.phi[ff];
          }
          var carrierRatio = stepN ? round3((stepSum / stepN) / nomStep) : null;
          // Early-verdict rows carry the same per-harmonic receipt as the
          // no-lock row: STRONG harmonics on a slow track = the emitter's
          // pacing; ABSENT harmonics = the channel never reached the camera
          // (range floor / wrong placement) — a bare static verdict cannot
          // say which, and the first a42r retry take needed exactly that.
          var sigmaEV = averageNoise(seriesX, a, kmax, transform);
          var snrEV = {};
          a.boundary.harmonics.forEach(function (kEV) {
            snrEV[kEV] = round1(20 * Math.log10((track.meanMag[kEV] || 1e-9) / (sigmaEV + 1e-9)));
          });
          // Beacon rows NEVER take the early static/clock verdicts: a window
          // straddling the countdown carries a legitimately static prefix
          // (the D-ring HOLDS through the countdown face by design), reads a
          // low mean carrier, and the early return would starve the chunk
          // sweep — the a42r retry take sealed over its full span while every
          // harvest window static-verdicted and banked nothing. The stalled-
          // emitter verdict belongs to annulus 0 (a stalled canvas stalls ALL
          // annuli); the beacon falls through to alignment + sweep, and the
          // row keeps carrier + snr as its receipt.
          if (onset === null && a.rotation.M <= 4 && !a.beacon)
            return { annulus: a.index, layer: a.layer, present: true, contrast: round3(meanContrast), validFrames: valid,
                     carrierRatio: carrierRatio, snr_db: snrEV,
                     error: "STATIC PATTERN — no motion onset in the whole capture (" + (carrierRatio !== null ? carrierRatio + "× expected" : "no track") + "). The emitter's rendering was stalled: re-film with the rings visibly turning; keep the emitter window focused, plugged in, Fullscreen." };
          // Gate only on low-M annuli (M ≤ 4): a stalled canvas stalls ALL annuli,
          // so annulus 0's verdict covers the emission; higher-M rows report only.
          // A LOW carrier is not always a stalled emitter: walk 4 produced 0.37×
          // from a heavily sway-degraded handheld capture. Say so.
          var swayHint = tearX && valid && (tearX.slipSuspect > valid * 0.2 || tearX.torn > valid * 0.1)
            ? " OR this is a sway-degraded handheld capture (tear/slip diagnostics are heavy) — steady the phone or add light and re-film."
            : "";
          if (carrierRatio !== null && a.rotation.M <= 4 && Math.abs(carrierRatio) < 0.4 && !a.beacon)
            return { annulus: a.index, layer: a.layer, present: true, contrast: round3(meanContrast), validFrames: valid,
                     carrierRatio: carrierRatio, tear: tearBrief(tearX), snr_db: snrEV,
                     error: "STATIC PATTERN — annulus present but not rotating (" + carrierRatio + "× expected). The emitter's rendering was stalled (browser throttling / battery saver): re-film with the emitter animating; keep its window focused, plug in power, use Fullscreen." + swayHint };
          if (carrierRatio !== null && a.rotation.M <= 4 && (carrierRatio < 0.4 || carrierRatio > 1.8) && !a.beacon)
            return { annulus: a.index, layer: a.layer, present: true, contrast: round3(meanContrast), validFrames: valid,
                     carrierRatio: carrierRatio, snr_db: snrEV,
                     error: "CLOCK MISMATCH — rotation at " + carrierRatio + "× expected. Emitter stalling intermittently, or capture fps ≠ profile fps." };

          if (T) T.track += tnow() - tT;
          var tA = T && tnow();
          var syncBase = onset !== null ? onset : null;
          var maxLagSym = Math.ceil(((opts.loopSeconds || 60) * profile.frame_rate_hz) / a.rotation.frames_per_symbol) + profile.preamble_symbols;
          var align = opts.aligned ? { offset: 0, lag: 0, score: null, method: "aligned" } : demap.findAlignment(track, a, profile, syncBase);
          if (align && !align.method) align.method = "preamble";
          // A preamble lock in payload mode is held to the droplets it yields
          // (2026-12-31): the correlator fired on a5aa's ring a4 — a header-B
          // droplet opens its carousel under the staggered slots — with a
          // score of 3 and not one CRC-passing droplet, and pre-empted the CRC
          // alignment that had fifteen; the bench's "lag 4, no droplets" rows
          // on a4 in degraded windows were the same lock. A lock that yields
          // nothing where droplets were tried is no lock: the CRC scan takes
          // its turn, and a window with no true framing stays an honest
          // no-lock row.
          if (align && align.method === "preamble" && opts.payload && !a.beacon) {
            var probeDec = demap.decode(track, a, profile, align.offset);
            var probe = dep("fountain").collect(probeDec, align.lag, a, profile);
            if (probe.passed.length === 0 && probe.tried >= 2) align = null;
          }
          if (!align && !a.beacon) {
            // Payload mode has no reference stream — CRC-pass scanning is the
            // mid-loop sync (fountain.js); reference mode correlates the seeds.
            // opts.alignHints[annulus index] = {min,max} predicted-lag band
            // (harvest hop windows price their own lag from the bootstrap lock).
            align = opts.payload
              ? dep("fountain").crcAlign(track, a, profile, syncBase, maxLagSym,
                  opts.alignHints && opts.alignHints[a.index])
              : demap.correlateStream(track, a, profile, maxLagSym, syncBase);
          }
          if (!align && a.beacon) {
            // The beacon's mid-loop join: its data is the control carousel,
            // not the seeded stream, and it carries no droplets — so it frames
            // on ITSELF (magic + CRC8 + the envelope's CRC16; plate.beaconAlign).
            // Until this existed the beacon only read from captures that saw
            // the preamble, which field captures never do.
            align = dep("plate").beaconAlign(track, a, profile, syncBase, opts.beaconAlign);
          }
          // CONSENSUS ADMISSION (second chance): sibling rings already agreed a
          // framing, so this ring is not choosing one — it is reading at a given
          // one, and a single CRC pass there is the ordinary 1/256 standard.
          // Fixes the long-droplet ring's structural disadvantage: base carries
          // 24 symbols per droplet at high-rate against 10 for M=32, so a short
          // window offers it ~2 chances to clear a 2-pass bar and one CRC miss
          // costs it the whole window (measured: base locked 2 of 3 windows
          // where every other ring locked 3 of 3).
          if (!align && !a.beacon && opts.payload && consensus) {
            var Fc = a.rotation.frames_per_symbol;
            // The siblings pinned the window's START FRAME; this ring's lag is
            // that frame divided by its OWN F. The floor leaves ≤2 candidates
            // when F differs, still a ~2000× collapse from the full scan.
            var lagLo = Math.max(0, Math.floor(consensus.lagF / Fc));
            var lagHi = Math.max(0, Math.floor((consensus.lagF + consensus.F - 1) / Fc));
            var baseOff = (syncBase !== null && syncBase !== undefined) ? syncBase : (track.firstValid || 0);
            // Offset is only transferable when the siblings shared this ring's
            // symbol grid. Otherwise scan this ring's own offsets — which puts
            // F hypotheses back in play, so hold the 2-pass bar there rather
            // than relaxing a bar whose safety argument no longer applies.
            var sameGrid = consensus.sameGrid && consensus.F === Fc;
            var aOpts = sameGrid
              ? { minPasses: 1, hintOnly: true, offsets: [baseOff + ((((consensus.offMod - baseOff) % Fc) + Fc) % Fc)] }
              : { minPasses: 2, hintOnly: true };
            align = dep("fountain").crcAlign(track, a, profile, syncBase, maxLagSym,
              { min: lagLo, max: lagHi }, aOpts);
            if (align) align.method = "consensus";
          }
          if (T) T.align += tnow() - tA;
          var tDm = T && tnow();
          if (!align) {
            // A beacon window shorter than the envelope cycle can still carry
            // CHUNKS (the first a42 field clip: 13.3 s cycle vs 8–12 s harvest
            // windows). Sweep the best alignment's CRC8-passing chunks so the
            // lease can BANK them across windows and bind on assembly — the
            // droplet pattern applied to the control plane. Sub-seal evidence:
            // the row stays a no-lock row; only the assembled CRC16 ever binds.
            var sweep = a.beacon ? dep("plate").beaconChunkSweep(track, a, profile, syncBase) : null;
            // The no-lock row keeps its per-harmonic receipt (mag/sigma dB per
            // tracked k, same figure as the locked path): the measured SHAPE
            // identifies the emitted amp split from the clip alone, and the
            // absolute level separates a STARVED channel from a WRONG CLOCK —
            // the two readings of a low carrier that need different fixes.
            var sigmaNL = averageNoise(seriesX, a, kmax, transform);
            var snrNL = {};
            a.boundary.harmonics.forEach(function (kNL) {
              snrNL[kNL] = round1(20 * Math.log10((track.meanMag[kNL] || 1e-9) / (sigmaNL + 1e-9)));
            });
            return { annulus: a.index, layer: a.layer, beacon: a.beacon || undefined,
                     present: true, contrast: round3(meanContrast), validFrames: valid,
                     carrierRatio: carrierRatio, tear: tearBrief(tearX), snr_db: snrNL,
                     // THE STREAM (continuous receiver, phase B): a beacon row
                     // hands its per-frame phase track out, so the driver can
                     // accumulate it per EMITTER across windows on the absolute
                     // frame axis and align/frame the envelope wherever it
                     // completes — window fit stops being a constraint.
                     phi: a.beacon ? Array.from(track.phi) : undefined,
                     phiFirstValid: a.beacon ? track.firstValid : undefined,
                     phiMeanMag: a.beacon ? track.meanMag : undefined,
                     diag: diagRow || undefined,
                     chunkSweep: sweep && sweep.passes ? sweep.chunks : undefined,
                     chunkSweepPasses: sweep ? sweep.passes : undefined,
                     tagSeen: sweep && sweep.tagSeen != null ? ("0000" + (sweep.tagSeen >>> 0).toString(16)).slice(-4) : undefined,
                     tagSightings: sweep ? sweep.tagSightings : undefined,
                     error: "no lock — symbols match neither preamble nor stream at any lag (carrier " + carrierRatio + "× expected" + (carrierRatio !== null && carrierRatio < 0.5 ? "; low carrier — see the layer-0 row" : "") + ")" +
                            (sweep && sweep.passes ? " — chunk sweep banked " + Object.keys(sweep.chunks).length + " idx (" + sweep.passes + " passes)" : "") };
          }
          var decoded = demap.decode(track, a, profile, align.offset);

          if (a.beacon) {
            var plateB = dep("plate");
            var envFrames = plateB.beaconFramesFor(decoded, align, a.rotation.M);
            var envParses = false;
            for (var ep = 0; ep < envFrames.length && !envParses; ep++)
              envParses = !!plateB.parseEnvelope(envFrames[ep].envelope);
            if (align.method !== "framed" && !envParses) {
              // A preamble lock that yields no PARSED envelope is suspect two
              // ways: at M=2 the preamble (1, M−1, 1, …) is ALL ONES, so any
              // run of 1-bits false-locks it at a small lag (T22r found it);
              // and a genuine preamble lock reads only the v0 frame scan,
              // which is blind to the chunked framing and can even chance-hit
              // 0xB3 inside a chunk stream. Refit on the carousel itself —
              // beaconAlign scans BOTH framings — and keep the original read
              // if it finds nothing better (short synthetic envelopes parse
              // as nothing yet still frame legitimately).
              var alignF = plateB.beaconAlign(track, a, profile, syncBase, opts.beaconAlign);
              if (alignF) {
                align = alignF;
                decoded = demap.decode(track, a, profile, align.offset);
                envFrames = plateB.beaconFramesFor(decoded, align, a.rotation.M);
              }
            }
            // Prefer a frame that parses as a sealed v1 envelope (CRC16);
            // fall back to the first CRC8-framed one (short synthetic envelopes).
            var env = null, envFields = null;
            for (var ef = 0; ef < envFrames.length && !envFields; ef++) {
              var pf = plateB.parseEnvelope(envFrames[ef].envelope);
              if (pf) { env = envFrames[ef]; envFields = pf; }
            }
            if (!env && envFrames.length) env = envFrames[0];
            // Symbol-level receipt: the control frame is LONG (23 bytes = 184
            // symbols at M=2) under one CRC, so a few erasures sink every frame
            // where a 24-symbol droplet would shrug — the count says whether a
            // missing envelope is symbol quality or the carousel-phase draw.
            var nullSyms = 0;
            for (var ns = 0; ns < decoded.length; ns++) if (decoded[ns].s === null || decoded[ns].s === undefined) nullSyms++;
            // The chunk sweep must also run HERE: a false preamble lock (or
            // any alignment that parses nothing) routes around the no-lock
            // return where the sweep lives, and T22v's middle window lost its
            // two chunks to exactly that — the bank then never assembled.
            var sweepB = (!env && !align.tagConfirmed) ? plateB.beaconChunkSweep(track, a, profile, syncBase) : null;
            var sigmaBk = averageNoise(seriesX, a, kmax, transform);
            var snrBk = {};
            a.boundary.harmonics.forEach(function (kBk) {
              snrBk[kBk] = round1(20 * Math.log10((track.meanMag[kBk] || 1e-9) / (sigmaBk + 1e-9)));
            });
            return {
              annulus: a.index, layer: a.layer, present: true, beacon: true,
              contrast: round3(meanContrast), validFrames: valid, snr_db: snrBk,
              // the stream's raw material (phase B) — see the no-lock row
              phi: Array.from(track.phi), phiFirstValid: track.firstValid, phiMeanMag: track.meanMag,
              diag: diagRow || undefined,
              carrierRatio: carrierRatio, alignMethod: align.method || "preamble",
              alignOffset: align.offset, alignLag: align.lag,
              framing: align.framing || "frame",
              symbols: decoded.length, erasures: nullSyms,
              erasureRate: decoded.length ? round3(nullSyms / decoded.length) : null,
              folded: align.folded || undefined,
              foldAgree: align.folded ? align.foldAgree : undefined,
              foldCompared: align.folded ? align.foldCompared : undefined,
              // The fast tag = the envelope's CRC16 seal (D-ring ruling 2) — derivable
              // under either framing once the envelope is in hand; chunked
              // alignments also report how often the tag chunk itself was
              // seen, and a tagConfirmed row re-verified a KNOWN tag without
              // a full seal (the lease's identity heartbeat).
              tag: env && env.envelope.length === 20 ? toHex(env.envelope.subarray ? env.envelope.subarray(18, 20) : env.envelope.slice(18, 20)) : (align.tag || undefined),
              tagConfirmed: align.tagConfirmed || undefined,
              tagSightings: align.tagSightings !== undefined ? align.tagSightings :
                            (sweepB ? sweepB.tagSightings : undefined),
              chunkConflicts: align.chunkConflicts || undefined,
              chunkSweep: sweepB && sweepB.passes ? sweepB.chunks : undefined,
              chunkSweepPasses: sweepB ? sweepB.passes : undefined,
              tagSeen: sweepB && sweepB.tagSeen != null ? ("0000" + (sweepB.tagSeen >>> 0).toString(16)).slice(-4) : undefined,
              envelope: env ? toHex(env.envelope) : null,
              envelopeAt: env ? env.at : null,
              envelopeFrames: envFrames.length,
              envelopeFields: envFields || undefined,
              error: (env || align.tagConfirmed) ? undefined : "beacon locked but no framed envelope in the captured span (" + nullSyms + "/" + decoded.length + " symbols erased)" +
                     (sweepB && sweepB.passes ? " — chunk sweep banked " + Object.keys(sweepB.chunks).length + " idx (" + sweepB.passes + " passes)" : "")
            };
          }

          var sigma = averageNoise(seriesX, a, kmax, transform);
          var snr = {};
          a.boundary.harmonics.forEach(function (k) {
            snr[k] = round1(20 * Math.log10((track.meanMag[k] || 1e-9) / (sigma + 1e-9)));
          });

          if (opts.payload) {
            var col = dep("fountain").collect(decoded, align.lag, a, profile);
            if (T) T.demod += tnow() - tDm;
            return {
              annulus: a.index, layer: a.layer, present: true,
              contrast: round3(meanContrast), validFrames: valid, firstValidFrame: firstValidIdx >= 0 ? fgroups[firstValidIdx].f : null,
              duplicatesSeen: work.length - fgroups.length,
              carrierRatio: carrierRatio, alignMethod: align.method,
              alignOffset: align.offset, alignLag: align.lag, alignScore: align.score,
              dropletsPassed: col.passed.length, dropletsTried: col.tried,
              droplets: col.passed.map(function (d) { return { c: d.c, hex: toHex(d.bytes) }; }),
              _droplets: col.passed,
              snr_db: snr, tear: tearBrief(tearX),
              diag: diagRow || undefined
            };
          }

          var score = serM.evaluate(decoded, a, profile, align.lag);
          if (T) T.demod += tnow() - tDm;
          return {
            annulus: a.index, layer: a.layer, present: true,
            contrast: round3(meanContrast), validFrames: valid, firstValidFrame: firstValidIdx >= 0 ? fgroups[firstValidIdx].f : null,
            duplicatesSeen: work.length - fgroups.length,
            carrierRatio: carrierRatio, alignMethod: align.method, alignMatchFrac: align.matchFrac,
            alignOffset: align.offset, alignLag: align.lag, alignScore: align.score,
            ser: round3(score.ser), errors: score.errors, compared: score.compared,
            erasures: score.erasures, erasureRate: round3(score.erasureRate),
            preambleMiss: score.preambleMiss, ok: score.ok, snr_db: snr,
            tear: tearBrief(tearX)
          };
        };

        // F2 row-time repair (rowtime.js): seams refit from the clean side,
        // sway-warps de-warped, unlabelable seams invalidated to erasures.
        // (A neighbor-midpoint temporal adjudicator was tried and REVERTED:
        // at symbol kinks the midpoint is itself a temporal blend.)
        var rowtime = opts.rowTime !== false ? dep("rowtime") : null;
        var tear = null;
        var tR = T && tnow();
        if (rowtime) {
          var track0 = separate.trackPhase(series, a, profile);
          tear = rowtime.repairSeries(series, track0, a, profile, opts.rowTimeOpts);
          if (tear.repaired > 0 || tear.invalidated > 0 || tear.warped > 0) {
            var trackR = separate.trackPhase(series, a, profile);
            var tear2 = rowtime.repairSeries(series, trackR, a, profile, opts.rowTimeOpts);
            tear.repaired = tear2.repaired; tear.torn = tear2.torn;
            tear.warped = tear2.warped; tear.warpRate = tear2.warpRate;
            tear.invalidated = tear2.invalidated; tear.reasons = tear2.reasons;
            tear.slipSuspect = tear2.slipSuspect; tear.cuts = tear2.cuts;
          }
        }
        if (T) T.rowtime += tnow() - tR;
        var mutated = tear && (tear.repaired > 0 || tear.invalidated > 0 || tear.warped > 0);
        // Judge the repairs by outcome, not by gate: decode BOTH the repaired
        // series and the untouched originals (spec0, retained for exactly
        // this), and keep the better result. Rank: hard error < decodes;
        // then ok, lower SER, fewer erasures, stronger alignment.
        var seriesPlain = mutated ? series.map(function (e) {
          return e && e.spec0 ? { f: e.f, spec: e.spec0 } : e;
        }) : null;
        var rank = function (r) {
          return [r.error ? 0 : 1, r.ok ? 1 : 0,
                  r.dropletsPassed != null ? r.dropletsPassed : -1, // payload mode: droplets are the quality
                  r.ser != null && !isNaN(r.ser) ? -r.ser : -9,
                  r.erasures != null ? -r.erasures : -999,
                  r.alignMatchFrac != null ? r.alignMatchFrac : -1];
        };
        // Resolve this ring, optionally with a sibling-supplied framing. Kept
        // as a closure so a ring that fails to lock can be retried against the
        // consensus WITHOUT re-sampling (the expensive part is already done).
        var resolve = function (consensus) {
          if (!mutated) return downstream(series, tear, consensus);
          tear.applied = true;
          var rRep = downstream(series, tear, consensus);
          var tearOff = {};
          for (var tk in tear) tearOff[tk] = tear[tk];
          tearOff.applied = false;
          var rPlain = downstream(seriesPlain, tearOff, consensus);
          var ra = rank(rRep), rb = rank(rPlain), pick = rRep;
          for (var ri = 0; ri < ra.length; ri++) {
            if (ra[ri] > rb[ri]) { pick = rRep; break; }
            if (ra[ri] < rb[ri]) { pick = rPlain; break; }
          }
          return pick;
        };
        var first = resolve(null);
        return { res: first, retry: (first && first.error && !a.beacon) ? resolve : null };
      });

      // ——— consensus admission across this emitter's rings ———
      // A framing agreed by ≥2 rings is evidence independent of any one ring's
      // droplet supply; rings that could not clear the 2-pass bar on their own
      // get one read at exactly that (lag, offset mod frames_per_symbol).
      var annuli = annuliPairs.map(function (p) { return p.res; });
      if (opts.payload && opts.consensusLock !== false) {
        // Agreement is about WHEN the window began, so it is compared in
        // FRAMES: lag counts each ring's own symbols and a ring's symbol index
        // at emission frame f is floor(f / F), making lag × F the
        // ring-independent quantity. Raw-lag comparison is only valid while
        // every ring shares F; normalising here is what makes per-ring
        // frames_per_symbol safe to vary.
        var groups2 = [], cons = null;
        for (var cq = 0; cq < annuli.length; cq++) {
          var rq = annuli[cq];
          if (!rq || rq.beacon || rq.error || rq.alignLag == null || rq.alignOffset == null) continue;
          var pa2 = profile.annuli[rq.annulus];
          var Fq = pa2 ? pa2.rotation.frames_per_symbol : 4;
          var lagF = rq.alignLag * Fq, offM = (((rq.alignOffset % Fq) + Fq) % Fq);
          var placed = false;
          for (var gq = 0; gq < groups2.length; gq++) {
            var G = groups2[gq];
            if (Math.abs(G.lagF - lagF) <= Math.max(G.F, Fq)) {
              G.n++; if (Fq !== G.F) G.mixedF = true;
              if (G.offMod !== offM) G.mixedOff = true;
              placed = true; break;
            }
          }
          if (!placed) groups2.push({ lagF: lagF, F: Fq, offMod: offM, n: 1, mixedF: false, mixedOff: false });
        }
        for (var gq2 = 0; gq2 < groups2.length; gq2++) if (groups2[gq2].n >= 2) {
          var G2 = groups2[gq2];
          cons = { lagF: G2.lagF, offMod: G2.offMod, F: G2.F, sameGrid: !G2.mixedF && !G2.mixedOff };
          break;
        }
        if (cons) {
          for (var cr = 0; cr < annuli.length; cr++) {
            if (!annuliPairs[cr].retry) continue;
            var r2 = annuliPairs[cr].retry(cons);
            if (r2 && !r2.error) annuli[cr] = r2;
          }
        }
      }
      // Payload mode: pool every ring's verified droplets into one peel.
      var payload, identity;
      if (opts.payload) {
        // beacon rides last in channels — profile.annuli[ri] stays aligned
        // for the data rows; the beacon banks no droplets and joins no peel.
        // Tile seeds: this emitter's droplets were encoded under its tile's
        // shifted seeds — the assemble subsets must match.
        var emTile = tileOf ? tileOf[emIdx] : 0;
        var FNp = dep("fountain");
        var rings = annuli.map(function (r, ri) {
          // beacon rows never pool; the profile.annuli guard keeps any future
          // extra channel from aliasing into a data ring by position
          return (r.beacon || !profile.annuli[ri]) ? null : { seed: FNp.tileSeed(profile.annuli[ri].rotation.seed, emTile >= 0 ? emTile : 0), base: profile.annuli[ri].rotation.seed, index: profile.annuli[ri].index, droplets: r._droplets || [] };   // base: the annulus's own seed (header B's kind stagger); index: the header slots' stagger
        }).filter(function (x) { return x; });
        identity = FNp.identityOf(rings, profile) || undefined;   // a5aa: the window's header sightings per kind (the lease's identity bank reads them)
        annuli.forEach(function (r) { delete r._droplets; });
        if (ringsByEmitter) ringsByEmitter[emIdx] = emTile >= 0 ? rings : null;
        payload = FNp.assemble(rings, profile);
        if (payload && payload.bytes) payload.hex = toHex(payload.bytes);
        if (payload) delete payload.bytes;
      }
      // Plate centre in capture pixels (H maps plate units → image): the
      // spatial identity of this emitter for anything keyed per plate.
      var cPx = em.H ? dep("geom").applyH(em.H, 0, 0) : null;
      // The last frame's homography (post conic/solve) — the freshest pose,
      // for a registration track to carry into the next burst as a prior.
      var Hlast = tracksH[emIdx].Hs[groups.length - 1] || em.H;
      return { fiducialWidthPx: Math.round(em.fiducialWidthPx * 10) / 10, method: em.method || "finder",
               partial: em.partial || undefined, missing: em.partial ? em.missing : undefined,   // registered on three marks and the centre
               H: Hlast,
               center: cPx ? [Math.round(cPx[0] * 10) / 10, Math.round(cPx[1] * 10) / 10] : undefined,
               conic: conicBriefs ? conicBriefs[emIdx] : undefined,
               plateSolve: solveBriefs ? solveBriefs[emIdx] : undefined,
               tile: tileOf ? tileOf[emIdx] : undefined,
               tileHinted: tileHinted && tileHinted[emIdx] ? true : undefined,
               frameClock: fc.clock ? fc.clock.brief : { identity: fc.why },   // the camera's looks → displayed frames (frameClock), or why the clock stood aside
               triage: tri ? tri.brief : undefined,   // the look triage's receipt (2026-12-30): shadow — beat, labels, picks against the clock; steer — the plan, the gate, the beat to carry
               identity: identity,   // a5aa: this window's header-B identity sightings (the K, pcrc and session16 majorities with their counts)
               annuli: annuli, payload: payload };
    });

    // The multi-tile prize: one peel over every tile's verified droplets —
    // tile-distinct seeds make the (ringSeed, c) dedupe key collision-free
    // across the pool, so this is a longer rings list, nothing more.
    var pooled;
    if (ringsByEmitter) {
      var allRings = [];
      ringsByEmitter.forEach(function (rr) { if (rr) allRings = allRings.concat(rr); });
      if (allRings.length) {
        pooled = dep("fountain").assemble(allRings, profile);
        if (pooled && pooled.bytes) { pooled.hex = toHex(pooled.bytes); delete pooled.bytes; }
      }
    }

    return { emitters: results, emitterCount: emitters.length, regFrame: regFrame,
             designatedTile: designatedIdx >= 0 ? designatedIdx : undefined, pooled: pooled,
             mirrored: mirrored,   // true when the frames were flipped before registration (the flag, or the keyed plate's read)
             gpu: gpuInfo || undefined,   // the GPU sampler's receipt: looks × rings, upload/run/read ms, the CPU parity when verified
             timings: T || undefined };
  }

  /* v3 preset auto-detect (as ruled: binary, dual-geometry, ≥2 agreeing
     CRC passes). The presets share every optical stage — only M and droplet
     geometry differ — so the mechanism is decode-under-both and let the CRC
     passes vote: the wrong geometry's chance rate is 1/256 per droplet.
     Resilient first (the default); one full re-decode when wrong is the v0
     price — reusing the phase tracks across geometries is recorded future
     work, not a correctness need. */
  function decodeV3Auto(frames, opts) {
    opts = opts || {};
    var PRF = dep("profile");
    function passes(res) {
      if (!res || res.error) return 0;
      var t = 0;
      res.emitters.forEach(function (em) {
        em.annuli.forEach(function (r) { if (r.dropletsPassed) t += r.dropletsPassed; });
      });
      return t;
    }
    var o = {};
    for (var k in opts) o[k] = opts[k];
    o.payload = true;
    // The vote is COMPARATIVE, not first-past-bar: a wrong-geometry crcAlign
    // scan (≈458 lags × 4 offsets × 4 edges) has order-1 odds of a 2-pass
    // chance lock, so "≥2 agreeing passes" alone can misfire. The true
    // geometry lights up with many passes; chance produces a couple. Decode
    // both, let the counts vote; short-circuit only when the default's count
    // is already beyond what chance produces.
    var pR = PRF.profileV3(), rR = decodeSequence(frames, pR, o);
    var nR = passes(rR);
    if (nR >= 6) return { preset: "resilient", passes: nR, result: rR };
    var pH = PRF.profileV3("high-rate"), rH = decodeSequence(frames, pH, o);
    var nH = passes(rH);
    var win = nH > nR ? "high-rate" : "resilient";
    var nW = Math.max(nR, nH);
    if (nW >= 2 && nR !== nH)
      return { preset: win, passes: nW, passesOther: Math.min(nR, nH), result: win === "high-rate" ? rH : rR };
    return { preset: null, passes: nW, result: nR >= nH ? rR : rH };
  }

  function toHex(u8) {
    var s = "";
    for (var i = 0; i < u8.length; i++) s += (u8[i] < 16 ? "0" : "") + u8[i].toString(16);
    return s;
  }

  /* Place unplaced tiles from the track's hints by plate-center proximity
     (the lease's nearPlate tolerance: 0.75 × the larger fiducial width).
     Mutates tileOf in place for entries at −1; returns a per-emitter
     hinted flag array. Pure — the suite drives it directly. */
  /* THE FRAME CLOCK (2026-12-26). The source groups camera frames by its own
     clock — floor(t·fps) — and never learns where the DISPLAY's frame changes
     fall in camera time. A camera faster than the emission (60 fps on the 30
     fps plate) takes two looks per emission period, and the phase of those
     looks against the display's changes sweeps with the beat between the two
     clocks, so in about half of all periods the two looks show two DIFFERENT
     displayed frames; the noise-ranked pick between two clean frames is a
     coin flip, and the kept sequence ran 12% duplicated frames and 12%
     skipped ones on the a6700 rig (bench-20261226230557, 157 trials with the
     diagnostic dump: 27% bad frame steps, 20% beacon symbol erasures, one
     CRC8 chunk a window where the twin gets five to seven). The shutter was
     not it — a look whose exposure straddles a change is a BLEND of two
     frames, and those were a minority at both exposures tried.

     The clock reads the displayed frames from the content. The beacon ring is
     on every a42q-family plate, its per-frame rotation is never below ω/fps
     (0.157 rad at 0.75 Hz; the symbol steps add multiples of π/(M·F)), and
     its highest harmonic reads a look's pattern angle to ~0.005 rad. Walking
     the looks in camera order, a look near the current frame's anchor (its
     strongest look) belongs to that frame — a candidate for the rings when
     it agrees closely, absorbed when it is a straddling exposure that read
     mostly as this frame; a look that differs founds the next frame — unless
     it stands alone between two frames one clean step apart, which is a
     straddling exposure too: it is dropped, or, when it is the stronger look
     (a blend's harmonic magnitude falls), it takes the anchor from the blend
     that founded the frame. A double step is a frame the display skipped or
     the camera never caught: the index advances by two so the symbol
     boundaries hold. Every look that is not a straddler stays a candidate for
     every ring's own noise-ranked pick, exactly as before; the clock only
     decides WHICH looks are one displayed frame. Frames without
     timestamps, one look per index (the twins, a native-rate file), no
     beacon channel, a beacon the clock cannot read, or opts.frameClock ===
     false: the identity — one group per source index, every look of it, as
     it always was, bit for bit. */
  function frameClock(groups, Hs, chans, profile, opts, sample, transform, sampOptsFor, T, tnow, sampleLook) {
    var identity = function (why) {
      var gs = groups.map(function (g, gi) {
        var lk = [];
        for (var c = 0; c < g.imgs.length; c++) lk.push({ gi: gi, ci: c });
        return { f: g.f, looks: lk, ts: g.ts };
      });
      return { groups: gs, clock: null, why: why };
    };
    if (opts.frameClock === false) return identity("off");
    var multi = false, timed = true;
    for (var g0 = 0; g0 < groups.length; g0++) {
      if (groups[g0].imgs.length > 1) multi = true;
      for (var c0 = 0; c0 < groups[g0].imgs.length; c0++)
        if (typeof groups[g0].ts[c0] !== "number" || isNaN(groups[g0].ts[c0])) timed = false;
    }
    if (!multi) return identity("one look per index");
    if (!timed) return identity("no timestamps");
    var ca = null;
    for (var ai = 0; ai < chans.length; ai++) if (chans[ai].beacon) { ca = chans[ai]; break; }
    // A plate without a beacon (a5aa) names its clock ring: clock_ring an
    // annulus index, or "union" with clock_union the clocking rings and
    // clock_fallback the one that walks by default. The walk's levels come
    // from the ring's own omega, M and F; a0, the base ring (paced M=4/F=2 at
    // 1.5 Hz), keeps them 0.31 rad clear of a duplicate at 20–30 fps, which
    // the finer rings do not, and a4 shares its class.
    // THE CLOCK'S PICK (ruled 2026-12-31, "let's do the pick"): the union is
    // walked ONE ring per window — the caller's pick (opts.clockPick, chosen
    // from the previous window's lock and signal on the union rings) when it
    // names a union ring, else clock_fallback — and the other union rings are
    // sampled on the same looks and walked in SHADOW, steering nothing, so the
    // receipt counts the look pairs where a merge of the walks would have had
    // to arbitrate. A picked ring unreadable in the window gives way to a
    // readable union ring there and then. The two rings share the walk's
    // phase levels, so a merge would add a second reading of the same
    // transitions and nothing about where the frames change; the shadow count
    // is that claim measured.
    var pick = null, shadowRings = [];
    if (!ca && profile.clock_ring !== undefined) {
      var ringAt = function (ix) { for (var ac = 0; ac < chans.length; ac++) if (!chans[ac].beacon && chans[ac].index === ix) return chans[ac]; return null; };
      var wantRing = profile.clock_ring;
      if (profile.clock_ring === "union") {
        var union = (profile.clock_union && profile.clock_union.length) ? profile.clock_union : [profile.clock_fallback];
        var carried = (opts.clockPick !== undefined && opts.clockPick !== null && union.indexOf(opts.clockPick) >= 0) ? opts.clockPick : null;
        wantRing = carried !== null ? carried : profile.clock_fallback;
        pick = { ring: wantRing, union: union.slice(),
                 why: carried === null ? (opts.clockPick === undefined || opts.clockPick === null ? "the fallback ring: no pick carried" : "the fallback ring: the pick named no union ring")
                                       : (carried === profile.clock_fallback ? "carried: the fallback ring" : "carried: the previous window's verdicts") };
        for (var ui = 0; ui < union.length; ui++) if (union[ui] !== wantRing && ringAt(union[ui])) shadowRings.push(ringAt(union[ui]));
      }
      ca = ringAt(wantRing);
    }
    if (!ca) return identity(profile.beacon ? "no beacon channel" : "no clock ring");
    // every look's spectrum on the clock ring, in camera order (the ring's
    // own pick reuses these: the cache); the union's other rings are sampled
    // the same way for their shadow walks, and cached for their own picks
    var lookSet = opts.lookSet || null;   // steer mode: the band's looks only
    var sampleRing = function (ring) {
      var ks = ring.boundary.harmonics, kmax = Math.max.apply(null, ks) + 4, sampOpts = sampOptsFor(ring);
      var looks = [], cache = new Array(groups.length), nInvalid = 0;
      for (var gi = 0; gi < groups.length; gi++) {
        cache[gi] = new Array(groups[gi].imgs.length);
        for (var ci = 0; ci < groups[gi].imgs.length; ci++) {
          if (lookSet && !lookSet[gi + ":" + ci]) continue;
          var tSm = T && tnow();
          var s = sampleLook ? sampleLook(gi, ci, ring) : sample.sampleBoundary(groups[gi].imgs[ci], Hs[gi], ring, sampOpts);
          var rRaw = new Float64Array(s.r);
          var gapFrac = sample.fillGaps(s.r);
          if (T) { T.sample += tnow() - tSm; T.samples++; }
          var lk = { gi: gi, ci: ci, f: groups[gi].f, t: groups[gi].ts[ci], valid: false, spec: null };
          if (gapFrac >= 0 && s.found >= s.N * 0.7) {
            var tDf = T && tnow();
            var spec = transform.dft(s.r, kmax);
            lk.valid = true; lk.spec = spec;
            cache[gi][ci] = { spec: spec, sigma: transform.noiseSigma(spec, ks, kmax), contrast: s.contrast, rRaw: rRaw };
            if (T) T.dft += tnow() - tDf;
          } else { cache[gi][ci] = false; nInvalid++; }
          looks.push(lk);
        }
      }
      return { ring: ring, looks: looks, cache: cache, nInvalid: nInvalid, readable: looks.length - nInvalid >= looks.length * 0.6 };
    };
    var main = sampleRing(ca), shadows = [], caches = {};
    caches[ca.index] = main.cache;
    for (var si = 0; si < shadowRings.length; si++) { var shS = sampleRing(shadowRings[si]); caches[shadowRings[si].index] = shS.cache; shadows.push(shS); }
    if (!main.readable) {
      // the picked ring is unreadable in this window: a readable union ring takes the walk here and now
      var promoted = null;
      for (var pi = 0; pi < shadows.length; pi++) if (shadows[pi].readable && (!promoted || shadows[pi].nInvalid < promoted.nInvalid)) promoted = shadows[pi];
      if (!promoted) return identity(ca.beacon ? "beacon unreadable" : "clock ring unreadable");
      shadows = shadows.filter(function (x) { return x !== promoted; }).concat([main]);
      if (pick) pick.promoted = { from: ca.index, to: promoted.ring.index, why: "the picked ring was unreadable in this window" };
      ca = promoted.ring; main = promoted;
    }
    var looks = main.looks, cache = main.cache, nInvalid = main.nInvalid;
    var walk = clockWalk(looks, ca, profile);
    // the shadow walks: the same looks on the union's other rings, compared with the walk pair by pair
    var shadowBriefs = [];
    for (var sj = 0; sj < shadows.length; sj++) {
      var shd = shadows[sj];
      if (!shd.readable) { shadowBriefs.push({ ring: shd.ring.index, unreadable: true, looks: shd.looks.length, invalid: shd.nInvalid }); continue; }
      var wS = clockWalk(shd.looks, shd.ring, profile), cmp = walkCompare(walk, wS, looks, shd.looks);
      shadowBriefs.push({ ring: shd.ring.index, looks: shd.looks.length, frames: wS.frames.length, dropped: wS.dropped, gaps: wS.gaps,
                          pairs: cmp.pairs, disagree: cmp.disagree, drop_diff: cmp.dropDiff,
                          agree_pct: cmp.pairs ? Math.round(1000 * (cmp.pairs - cmp.disagree) / cmp.pairs) / 10 : null });
    }
    var fg = walk.frames.map(function (fr) {
      return { f: fr.f, looks: fr.looks.map(function (l) { return { gi: l.gi, ci: l.ci }; }),
               ts: fr.looks.map(function (l) { return l.t; }) };
    });
    var brief = { looks: looks.length, frames: fg.length, dropped: walk.dropped, gaps: walk.gaps, timed: walk.timed || undefined, faint: walk.faint || undefined, invalid: nInvalid || undefined,
                  pick: pick || undefined, shadow: shadowBriefs.length ? shadowBriefs : undefined };   // the union's pick and its shadow walks (a5aa)
    return { groups: fg, clock: { annulus: ca, cache: cache, caches: caches, brief: brief, looks: looks,
                                  // each displayed frame's anchor (its strongest look) with its camera time: the look triage's beat is fitted from these
                                  anchors: walk.frames.map(function (fr) { return { gi: fr.anchor.gi, ci: fr.anchor.ci, t: fr.anchor.t, f: fr.f }; }) } };
  }

  /* Two walks of the same looks on two rings, pair by pair: for consecutive
     looks both walks kept, do they agree on whether a frame boundary falls
     between them? A look one walk kept and the other dropped counts apart
     (dropDiff); a look either ring could not read is no evidence. The union's
     shadow receipt (the clock's pick, 2026-12-31): where a merge of the walks
     would have had to arbitrate. */
  function walkCompare(walkA, walkB, looksA, looksB) {
    var key = function (l) { return l.gi + ":" + l.ci; };
    var frameOf = function (walk) {
      var m = {};
      for (var i = 0; i < walk.frames.length; i++) for (var j = 0; j < walk.frames[i].looks.length; j++) m[key(walk.frames[i].looks[j])] = i;
      return m;
    };
    var fA = frameOf(walkA), fB = frameOf(walkB), validB = {}, pairs = 0, disagree = 0, dropDiff = 0, prev = null;
    for (var b = 0; b < looksB.length; b++) validB[key(looksB[b])] = looksB[b].valid;
    for (var i = 0; i < looksA.length; i++) {
      var l = looksA[i], k = key(l);
      if (!l.valid || !validB[k]) continue;
      var inA = fA[k] !== undefined, inB = fB[k] !== undefined;
      if (inA !== inB) { dropDiff++; continue; }
      if (!inA) continue;
      if (prev !== null) { pairs++; if ((fA[k] !== fA[prev]) !== (fB[k] !== fB[prev])) disagree++; }
      prev = k;
    }
    return { pairs: pairs, disagree: disagree, dropDiff: dropDiff };
  }

  /* The walk itself, pure: looks in camera order — { t, f (the source's
     index), valid, spec } — on the clock annulus `ca`, to displayed frames
     { f, looks, anchor }. Exported for the suite. */
  function clockWalk(looks, ca, profile) {
    var TAU = 2 * Math.PI;
    var wrapS = function (x) { x = x % TAU; if (x > Math.PI) x -= TAU; if (x <= -Math.PI) x += TAU; return x; };
    var ks = ca.boundary.harmonics;
    var kg = Math.min.apply(null, ks), kp = Math.max.apply(null, ks);
    var fps = profile.frame_rate_hz, P = 1 / fps;
    var omega = TAU * ca.rotation.nominal_hz / fps, M = ca.rotation.M, F = ca.rotation.frames_per_symbol;
    var levels = [], minAbs = Infinity;
    for (var sy = 0; sy < M; sy++) {
      var L = omega + wrapS(sy * TAU / M) / F;
      levels.push(L); if (Math.abs(L) < minAbs) minAbs = Math.abs(L);
    }
    var SAME = Math.min(0.05, minAbs / 3), TOL = Math.min(0.06, minAbs * 0.4);
    // A look within JOIN of the frame's anchor is the same displayed frame.
    // Within SAME it is a candidate for the rings' picks; pulled further it is
    // a straddling exposure that read mostly as this frame — the edge
    // detector snaps to the stronger of two blended edges and the weaker one
    // pulls the phase by up to ~0.1 rad (the camera twin, 2026-12-26) — and
    // is absorbed, not a candidate. The frame's anchor is its STRONGEST look
    // (a frame may be founded by a pulled straddler; the clean look that
    // follows takes the anchor from it).
    var JOIN = Math.min(0.10, minAbs * 0.64);
    // a look weaker than WEAK × its frame's anchor on the top harmonic is a
    // blend (clean looks of one frame agree in magnitude to a few percent)
    var WEAK = 0.9;
    // the pattern's advance from look A to look B (arg_k = ψ_k − k·φ): the
    // lowest harmonic guides the branch, the highest reads it finely
    var dphi = function (A, B) {
      var g = -wrapS(B.spec.arg[kg] - A.spec.arg[kg]) / kg;
      if (kp === kg) return g;
      var p = -wrapS(B.spec.arg[kp] - A.spec.arg[kp]) / kp, best = p, bd = Infinity;
      for (var m = -kp; m <= kp; m++) {
        var c = p + m * TAU / kp, d = Math.abs(c - g);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    };
    var isLevel = function (d) { for (var i = 0; i < levels.length; i++) if (Math.abs(wrapS(d - levels[i])) < TOL) return true; return false; };
    var isSum = function (d) {
      for (var i = 0; i < levels.length; i++) for (var j = i; j < levels.length; j++)
        if (Math.abs(wrapS(d - levels[i] - levels[j])) < TOL) return true;
      return false;
    };
    var mag = function (Lk) { return Lk.spec.mag[kp]; };
    // THE FAINT FLOOR (2026-12-27, the 1/250 run read): a look under FAINT ×
    // the median top-harmonic magnitude of the window's readable looks is a
    // deep blend — a one-refresh frame caught mid-transition, or no frame at
    // all — and its phase is not a reading. It founds no frame, anchors none
    // and rides with none: the data rings would read the same blend. On
    // photons two thirds of the walk's own misnumberings sat at such a look
    // (bench-20261227164549: 186 of 289 inserted gaps under 0.5 of the
    // median; 12% of lone looks under 0.5 misnumbered against 1.4% of clean
    // ones, and looks of 0.5–0.9 no worse than clean).
    var FAINT = 0.5, mags = [];
    for (var q = 0; q < looks.length; q++) if (looks[q].valid) mags.push(mag(looks[q]));
    mags.sort(function (a, b) { return a - b; });
    var medMag = mags.length ? mags[mags.length >> 1] : 0, faint = 0;
    var isFaint = function (Lk) { return Lk.valid && medMag > 0 && mag(Lk) < FAINT * medMag; };
    var frames = [], dropped = 0, gaps = 0, pending = [];
    var newFrame = function (Lk, f) { return { f: f, looks: [Lk], anchor: Lk, t0: Lk.t }; };
    // Lk takes the frame's anchor; the frame's other looks are screened
    // against it — a look no longer within SAME was a pulled straddler
    var adopt = function (Fr, Lk) {
      var kept = [Lk];
      for (var x = 0; x < Fr.looks.length; x++) {
        var lx = Fr.looks[x];
        if (lx === Lk) continue;
        if (!lx.valid || Math.abs(dphi(Lk, lx)) <= SAME) kept.push(lx);
        else { lx.straddler = true; lx.why = "rescreen"; dropped++; }
      }
      Fr.looks = kept; Fr.anchor = Lk;
    };
    for (var i = 0; i < looks.length; i++) {
      var Lk = looks[i];
      if (isFaint(Lk)) { Lk.faint = true; Lk.why = "faint"; dropped++; faint++; continue; }   // a deep blend: not a reading, not a candidate
      // an unreadable look rides with the frame it sits in (a candidate for the other rings still)
      if (!Lk.valid) { if (frames.length) frames[frames.length - 1].looks.push(Lk); else pending.push(Lk); continue; }
      if (!frames.length) {
        var f0 = newFrame(Lk, Lk.f);
        for (var p0 = 0; p0 < pending.length; p0++) f0.looks.push(pending[p0]);
        pending = []; frames.push(f0); continue;
      }
      var Fr = frames[frames.length - 1], A = Fr.anchor;
      var d = dphi(A, Lk); Lk.dA = d;
      if (Math.abs(d) <= JOIN) {
        if (mag(Lk) > mag(A)) adopt(Fr, Lk);                       // the stronger look anchors the frame
        else if (Math.abs(d) <= SAME && mag(Lk) >= WEAK * mag(A)) Fr.looks.push(Lk);   // a clean look of the frame: a candidate
        else { Lk.straddler = true; Lk.why = Math.abs(d) <= SAME ? "weak" : "pulled"; dropped++; }                     // pulled, or weakened by a blend: absorbed, not a candidate
        continue;
      }
      // the content changed: is this look a frame of its own, or a straddling exposure?
      var j = i + 1; while (j < looks.length && (!looks[j].valid || isFaint(looks[j]))) j++;
      var N = j < looks.length ? looks[j] : null;
      if (N) {
        var d2 = dphi(Lk, N);
        if (Math.abs(d2) > JOIN && !(isLevel(d) && isLevel(d2))) {   // the next look does not agree with this one either
          var dS = dphi(A, N);
          if (Math.abs(dS) <= JOIN) {
            // this look sits between two looks that agree with each other: a
            // deviant inside one frame — unless the agreeing look is the weak
            // one (a blend of the NEXT change pulled back onto this frame's
            // phase; the camera twin at a long exposure): then it is the
            // suspect, and this look stands as a frame of its own
            if (mag(N) >= WEAK * mag(Lk)) { Lk.straddler = true; Lk.why = "deviant"; dropped++; continue; }
          } else if (isLevel(dS)) {                                                   // it straddles the change from this frame to the next
            if (mag(A) < 0.85 * mag(Lk)) {                                            // the frame so far was blends: this look anchors it
              A.straddler = true; A.why = "anchor-blend"; Fr.looks = Fr.looks.filter(function (x) { return x !== A; });
              dropped++; adopt(Fr, Lk); continue;
            }
            Lk.straddler = true; Lk.why = "straddle"; dropped++; continue;                             // this look is the straddler (or the two cannot be told: the anchor stays)
          }
        }
      }
      frames.push(newFrame(Lk, Fr.f + 1));
    }
    // The numbering, from the anchors once they are known (a frame's founder
    // may have been a pulled straddler; its anchor is its strongest look):
    // +1 a frame, +2 where the anchors' step is a double — a frame the
    // display skipped (its time still passed on the emitter's clock) or one
    // the camera never caught. A double must sit clearly off every single
    // level (the pull of a lightly blended anchor is ~0.1 rad); the time
    // bound only refuses two looks of one camera period.
    var nearLevel = function (d, tol) { for (var i = 0; i < levels.length; i++) if (Math.abs(wrapS(d - levels[i])) < tol) return true; return false; };
    var nearSum = function (d, tol) {
      for (var i = 0; i < levels.length; i++) for (var j = i; j < levels.length; j++)
        if (Math.abs(wrapS(d - levels[i] - levels[j])) < tol) return true;
      return false;
    };
    // +3 where the step is a triple: two frames between the anchors that the
    // camera never caught — on photons a one-refresh frame's deep blend (now
    // under the floor) beside a frame that never reached the screen (the
    // emitter's wall-clock pacing, replaced the same day). A triple sits ω
    // past a double, so it must sit clearly off every double as well, and
    // most of two frames' time must have passed.
    var isSum3 = function (d) {
      for (var i = 0; i < levels.length; i++) for (var j = i; j < levels.length; j++) for (var k = j; k < levels.length; k++)
        if (Math.abs(wrapS(d - levels[i] - levels[j] - levels[k])) < TOL) return true;
      return false;
    };
    // THE GAP BY TIME (2026-12-30). With the lattice pacer the display's grid holds across a stall and the frames
    // whose refreshes passed are skipped, so the time between two anchors counts the frames between them. Past a
    // triple the phase cannot tell and the time can; a phase that matches no level, single or summed, defers to
    // the time as well. At one to three frames the phase keeps precedence (a presentation transient moves a
    // frame by a refresh, a third of a period, and the phase is the more direct witness there).
    var timed = 0;
    for (var fi = 1; fi < frames.length; fi++) {
      var dA = dphi(frames[fi - 1].anchor, frames[fi].anchor), fNum = frames[fi - 1].f + 1, dT = frames[fi].t0 - frames[fi - 1].t0;
      var nT = (typeof dT === "number" && dT > 0) ? Math.max(1, Math.round(dT / P)) : 1;
      if (nT >= 4) { fNum = frames[fi - 1].f + nT; gaps += nT - 1; timed++; }
      else if (nearLevel(dA, 2 * TOL)) { /* a frame */ }
      else if (isSum(dA) && dT >= 0.5 * P) { fNum++; gaps++; }
      else if (!nearSum(dA, 2 * TOL) && isSum3(dA) && dT >= 0.9 * P) { fNum += 2; gaps += 2; }
      else if (nT >= 2) { fNum = frames[fi - 1].f + nT; gaps += nT - 1; timed++; }
      frames[fi].f = fNum;
    }
    // the receipt per look (the diag's `all`): the displayed frame each kept
    // look joined, and which look is the frame's anchor
    for (var fw = 0; fw < frames.length; fw++) {
      for (var lw = 0; lw < frames[fw].looks.length; lw++) frames[fw].looks[lw].fw = frames[fw].f;
      frames[fw].anchor.isA = true;
    }
    return { frames: frames, dropped: dropped, gaps: gaps, timed: timed, faint: faint, same: SAME, tol: TOL };
  }

  /* THE LOOK TRIAGE, SHADOW MODE (2026-12-30; the draft's items 1–4, 8 and
     10). Today every look is sampled on every ring and the clock then keeps
     one look per displayed frame — two thirds of the sampler's work. The
     triage is the machinery that would choose that look BEFORE the sampler:
     the BEAT (the display's frame grid in camera time), the LABELS (each look
     against its predecessor over the ring band — a duplicate, a new frame, or
     a straddling exposure between), and the PICK per slot (the look nearest
     the centre of the hold's clean band). In shadow mode it steers nothing:
     every look is still sampled, the clock still decides, and the triage
     reports how often its pick was one of the clock's clean looks of that
     frame — measured on the bench before anything is skipped. opts.beat is
     the previous window's beat (the operating condition); without one the
     window's own fit stands in and the receipt says so. opts.triage === false
     switches it off. Pure, exported for the suite.
     The first shadow run on the twin (2026-12-30) corrected two pieces: a
     beat fitted to the ANCHORS never locked, because a frame's anchor is its
     strongest look and that jitters by a whole look spacing — the beat is
     fitted to the frame CHANGES, each bracketed by the last look of one frame
     and the first of the next; and a noise floor read from bit-identical
     duplicate looks was zero, so every pair read as a change — the floor has
     a minimum relative to the step.
     The first bench read (2026-12-30, the plate in Chrome stalling ten to
     fifteen times a trial) added the SEGMENTS: a plate whose pacer never skips
     moves its frame grid by a refresh at every stall, so a window's changes
     fall in runs with phases a third of a period apart; a single-phase fit
     tilted its period through them and the carried beat missed the next
     window by a third of a hold. beatFit now finds the runs and the jumps,
     carries the LAST run's phase, and fits the labels' own changes beside the
     clock's — what steer mode could anchor on before the sampler. */
  var triNow = (typeof performance !== "undefined" && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };
  var CLEAN_CENTRE = 0.5;    // the centre of the hold's clean band, in u (0 = the change, 1 = the next): the first bench run with the beat in runs put the straddlers at the change, within 0.15 of a hold either side, in every window — 0.65 was the assumption before it (ruled 0.5, 2026-12-30)

  // a phase difference on the period's circle, in (-P/2, P/2]
  function wrapHalf(x, P) { return x - Math.round(x / P) * P; }

  /* The beat from the frame changes, with the display's STEPS. Each change
     into frame f lies in a bracket (a, b): between the last look of the frame
     before and the first look of f. Slide every bracket to the slot nearest a
     reference and the brackets of one steady stretch of the display all
     contain one phase. A plate whose pacer never skips moves that phase by a
     whole refresh at every stall (a third of the period at 20 fps on 60 Hz),
     so a window's brackets fall in stretches a refresh apart. Fitted as one
     phase, a period tilted by a tenth of a millisecond passed a sloped line
     through two stretches (the brackets are as wide as the step), covered nine
     brackets in ten, and the carried beat missed the next window by a third
     of a hold. Here the model is the display's: one lattice, shifted by whole
     refreshes at a few break points. A chain walk in time order finds the
     stretches — a stretch continues while the running overlap of its brackets
     stays non-empty, one miss between fits is an outlier, two in a row end
     it — and a stretch of three or more that sits a whole refresh from the
     last such stretch shifts the lattice from there on; a drift under a
     tilted period is no whole refresh and shifts nothing.
     The period is scanned finely around nominal and scored by the cover, then
     by the intersection's width — a tilt covers less than the true period
     with its steps, and among equal covers the true period keeps the widest
     overlap. The result carries the runs in time order, the jumps between
     them, t0 at the END of the last run long enough to trust (the phase to
     carry), and t0_start at the first run's start (what a carried phase is
     checked against). opts.refreshHz (60) sets the refresh. */
  function beatFit(frames, fpsNominal, opts) {
    var fr = (frames || []).map(function (g) {
      if (!g || typeof g.f !== "number" || !g.ts) return null;
      var ts = g.ts.filter(function (t) { return typeof t === "number" && !isNaN(t); });
      return ts.length ? { f: g.f, lo: Math.min.apply(null, ts), hi: Math.max.apply(null, ts) } : null;
    }).filter(Boolean).sort(function (x, y) { return x.f - y.f; });
    // THE STRADDLERS AS BRACKETS (2026-12-30). A look the clock dropped as a straddler was exposed across the
    // change: the change lies within half a camera period of its time. Where the camera's frame boundary sits at
    // the change for a whole window, every change has a dropped straddler and the clean looks' bracket is two
    // camera frames wide — wide enough to hide a one-refresh step and tilt the period (the first bench runs' 50.05
    // cluster). The straddler's own time narrows that bracket to one camera frame.
    var strT = (opts && opts.straddlers) ? opts.straddlers : null, hwS = (opts && opts.camPeriod > 0) ? opts.camPeriod / 2 : 0, si0 = 0, narrowed = 0;
    var br = [];
    for (var i = 1; i < fr.length; i++) {
      if (!(fr[i].lo > fr[i - 1].hi)) continue;
      var a0 = fr[i - 1].hi, b0 = fr[i].lo, a1 = a0, b1 = b0;
      if (strT && hwS > 0) {
        while (si0 < strT.length && strT[si0] <= a0) si0++;
        var sj = si0, tmin = Infinity, tmax = -Infinity;
        while (sj < strT.length && strT[sj] < b0) { if (strT[sj] < tmin) tmin = strT[sj]; if (strT[sj] > tmax) tmax = strT[sj]; sj++; }
        if (tmin < Infinity) {
          var a2 = Math.max(a0, tmin - hwS), b2 = Math.min(b0, tmax + hwS);
          if (b2 - a2 > 0.002 && b2 - a2 < b0 - a0) { a1 = a2; b1 = b2; narrowed++; }
        }
      }
      br.push({ f: fr[i].f, a: a1, b: b1, t: (a1 + b1) / 2 });
    }
    var N = br.length;
    if (N < 2 || !(fpsNominal > 0)) return { locked: false, n: N, segments: [], jumps: [], why: "too few frame changes" };
    var Pn = 1 / fpsNominal, hold = Math.max(1, Math.round(((opts && opts.refreshHz) || 60) * Pn));
    var MIN_SEG = Math.max(5, Math.ceil(0.05 * N)), MIN_RUN = 3, best = null;
    var mids = new Float64Array(N), lo = new Float64Array(N), hi = new Float64Array(N), sh = new Float64Array(N), hw = new Float64Array(N);
    var cum = new Float64Array(N), cov = new Uint8Array(N);
    for (var h0 = 0; h0 < N; h0++) hw[h0] = (br[h0].b - br[h0].a) / 2;
    var pos = new Float64Array(2 * N), sgn = new Int8Array(2 * N), who = new Int32Array(2 * N), order = new Int32Array(2 * N);
    var cmp = function (x, y) { return pos[x] - pos[y] || sgn[y] - sgn[x]; };   // at a tie the opening comes first: touching brackets overlap
    // every bracket, less its shift, to the slot nearest `ref` on the lattice of period P; its ends as sorted events
    var wrapAll = function (P, ref, shift) {
      for (var q = 0; q < N; q++) {
        var m = mids[q] - shift[q]; sh[q] = Math.round((m - ref) / P) * P; var c = m - sh[q]; lo[q] = c - hw[q]; hi[q] = c + hw[q];
        pos[2 * q] = lo[q]; sgn[2 * q] = 1; who[2 * q] = q; pos[2 * q + 1] = hi[q]; sgn[2 * q + 1] = -1; who[2 * q + 1] = q;
      }
      for (var e = 0; e < 2 * N; e++) order[e] = e;
      order.sort(cmp);
    };
    // the phase most brackets contain: a walk over the sorted ends
    var sweep = function () {
      var cur = 0, bn = 0, ba = 0, bb = 0;
      for (var e = 0; e < 2 * N; e++) {
        var ev = order[e];
        cur += sgn[ev];
        if (cur > bn) { bn = cur; ba = pos[ev]; bb = e + 1 < 2 * N ? pos[order[e + 1]] : pos[ev]; }
      }
      return { n: bn, a: ba, b: bb };
    };
    var coverSet = function (phi) { var n = 0; for (var q = 0; q < N; q++) { cov[q] = (lo[q] <= phi && phi <= hi[q]) ? 1 : 0; n += cov[q]; } return n; };
    var evalP = function (P) {
      var R = P / hold, j, q;
      for (j = 0; j < N; j++) mids[j] = br[j].t - br[j].f * P;
      // the chain, in time order: a stretch continues while the running overlap of its brackets stays non-empty; one
      // bracket that misses is an outlier when the next one fits again; two in a row close the stretch. Positions are
      // wrapped to the previous bracket's period copy, so a stall's step reads as +R, and a frame held two holds as 0
      var stretches = [], cur = null, prev = mids[0], pj, l, h;
      var posj = new Float64Array(N), outl = new Uint8Array(N);
      for (j = 0; j < N; j++) {
        pj = mids[j] - Math.round((mids[j] - prev) / P) * P; prev = pj; posj[j] = pj; l = pj - hw[j]; h = pj + hw[j];
        if (cur && Math.max(cur.A, l) <= Math.min(cur.B, h)) { cur.A = Math.max(cur.A, l); cur.B = Math.min(cur.B, h); cur.i1 = j; cur.n++; continue; }
        if (cur && j + 1 < N) {
          var pn = mids[j + 1] - Math.round((mids[j + 1] - pj) / P) * P;
          if (Math.max(cur.A, pn - hw[j + 1]) <= Math.min(cur.B, pn + hw[j + 1])) { outl[j] = 1; continue; }   // one miss between two fits: an outlier
        }
        cur = { A: l, B: h, i0: j, i1: j, n: 1 }; stretches.push(cur);
      }
      // the shifts: a stretch long enough to trust that sits a whole refresh (mod P) from the last such stretch moves the
      // lattice by that much for every bracket from it on; a short stretch, an outlier, or a step that is no whole
      // refresh (drift under a tilted period) leaves the shift as it was
      var cumVal = 0, lastPhi = null, breaks = 0;
      for (var si = 0; si < stretches.length; si++) {
        var st = stretches[si], phiS = (st.A + st.B) / 2;
        if (st.n >= MIN_RUN) {
          if (lastPhi !== null) {
            var step = wrapHalf(phiS - lastPhi, P), m = Math.round(step / R);
            if (m !== 0 && Math.abs(step - m * R) <= 0.25 * R) { cumVal += m * R; breaks++; }
          }
          lastPhi = phiS;
        }
        for (q = st.i0; q <= st.i1; q++) cum[q] = cumVal;
      }
      for (q = 0; q < N; q++) if (outl[q]) cum[q] = q > 0 ? cum[q - 1] : cumVal;
      // the lattice over the whole window with the shifts taken out
      wrapAll(P, mids[0] - cum[0], cum);
      var s = sweep(), phi = (s.a + s.b) / 2;
      wrapAll(P, phi, cum); s = sweep(); phi = (s.a + s.b) / 2;   // cut the circle opposite the phase
      var cover = coverSet(phi);
      return { P: P, cover: cover, width: Math.max(0, s.b - s.a), phi: phi, breaks: breaks, cum: Float64Array.from(cum), sh: Float64Array.from(sh), cov: Uint8Array.from(cov) };
    };
    var scan = function (c, span, steps) {
      for (var q = 0; q <= steps; q++) {
        var r = evalP(c - span + 2 * span * q / steps);
        if (opts && opts.trace) (opts.trace.push ? opts.trace : (opts.trace = [])).push([Math.round(r.P * 1e6) / 1000, r.cover, r.breaks, Math.round(r.width * 1e4) / 10]);
        if (!best || r.cover > best.cover || (r.cover === best.cover && r.width > best.width)) best = r;   // the most brackets covered, then the WIDEST overlap — the true period keeps every bracket consistent, a tilt shrinks the overlap
      }
    };
    scan(Pn, 0.006 * Pn, 60);
    scan(best.P, 0.0002 * Pn, 20);
    scan(best.P, 0.00002 * Pn, 20);
    var P = best.P, width = best.width, z;
    for (z = 0; z < N; z++) { mids[z] = br[z].t - br[z].f * P; var c0 = mids[z] - best.cum[z] - best.sh[z]; lo[z] = c0 - hw[z]; hi[z] = c0 + hw[z]; }
    // the runs: maximal stretches of one shift, in time order; each with the overlap of its own covered brackets
    var runs = [], run = null;
    for (z = 0; z < N; z++) {
      if (!run || Math.abs(best.cum[z] - run.cum) > 1e-9) { run = { cum: best.cum[z], idx: [], A: -Infinity, B: Infinity, nc: 0 }; runs.push(run); }
      run.idx.push(z);
      if (best.cov[z]) { run.nc++; if (lo[z] > run.A) run.A = lo[z]; if (hi[z] < run.B) run.B = hi[z]; }
    }
    var segments = runs.map(function (rr) {
      var first = rr.idx[0], lst = rr.idx[rr.idx.length - 1];
      var ph = (rr.nc && rr.A <= rr.B) ? (rr.A + rr.B) / 2 : best.phi;   // the run's own phase, so the period's error levers only across the run, not the window
      return { n: rr.idx.length, cum: rr.cum, from: br[first].a, to: br[lst].b,
               t0: ph + br[lst].f * P + best.sh[lst] + rr.cum,            // the change into the run's last frame
               t_first: ph + br[first].f * P + best.sh[first] + rr.cum,   // the change into its first
               dphi_ms: Math.round(wrapHalf(ph - best.phi, P) * 1e4) / 10 };
    });
    var jumps = [];
    for (var ji = 1; ji < segments.length; ji++)
      jumps.push({ t: Math.round((segments[ji - 1].to + segments[ji].from) / 2 * 1000) / 1000, ms: Math.round((segments[ji].cum - segments[ji - 1].cum) * 1e4) / 10 });
    var main = null;   // the phase to carry: the last run long enough to trust
    for (var ri = segments.length - 1; ri >= 0; ri--) if (segments[ri].n >= MIN_SEG) { main = segments[ri]; break; }
    if (!main) main = segments[segments.length - 1];
    var cover = best.cover / N, t0 = main.t0, phi = ((t0 % P) + P) % P;
    var locked = N >= 20 && cover >= 0.9 && main.n >= MIN_SEG && width <= 0.4 * P && Math.abs(P - Pn) <= 0.01 * Pn;
    return { locked: locked, t0: t0, t0_start: segments[0].t_first, phi: phi, P: P, P_ms: Math.round(P * 1e5) / 100,
             cover: Math.round(cover * 1000) / 1000, width_ms: Math.round(width * 1e4) / 10, n: N, hold: hold, narrowed: narrowed || undefined,
             segments: segments.map(function (g) { return { n: g.n, from: round3(g.from), to: round3(g.to), t0: g.t0, dphi_ms: g.dphi_ms }; }),
             jumps: jumps,
             why: locked ? undefined : (N < 20 ? "fewer than 20 frame changes" : cover < 0.9 ? "the brackets disagree" : main.n < MIN_SEG ? "the last run is too short" : width > 0.4 * P ? "the phase is loose" : "period off nominal") };
  }
  // a look at time t against the beat: its slot k and its position u in the hold (0 = the change, 1 = the next). A beat
  // with several runs reads u against the run the look falls in (by the jump instants), and keeps the runs' slots apart
  function beatSlot(beat, t) {
    var P = beat.P, ref = typeof beat.t0 === "number" ? beat.t0 : beat.phi, si = 0;
    if (beat.segments && beat.segments.length > 1 && beat.jumps) {
      for (var i = 0; i < beat.jumps.length; i++) if (t >= beat.jumps[i].t) si = i + 1; else break;
      if (beat.segments[si] && typeof beat.segments[si].t0 === "number") ref = beat.segments[si].t0;
    }
    var x = (t - ref) / P, k = Math.floor(x);
    return { k: k + si * 100000, u: x - k };
  }
  // the labels' own displayed frames: a run of looks from one 'new' mark to the next, a straddler in neither run (the
  // bracket then spans it) — the frame-change brackets the triage would have before the sampler
  function labelFrames(looks, labels) {
    var out = [], run = null, f = 0;
    for (var i = 0; i < looks.length; i++) {
      var t = looks[i] && looks[i].t;
      if (typeof t !== "number" || isNaN(t)) continue;
      if (labels[i] === "straddle") { if (run) out.push(run); run = null; continue; }
      if (labels[i] === "new" || !run) { if (run) out.push(run); run = { f: f++, ts: [t] }; }
      else run.ts.push(t);
    }
    if (run) out.push(run);
    return out;
  }
  // the ring band as pixel indices: one mask per window, from one homography
  // (a tripod's plate barely moves inside a window); the rings' sampling
  // windows in canonical units, every pixel of the plate's box inverse-mapped,
  // thinned to about 8k indices — a mean needs no more, and the gather over a frame is the cost
  function ringMask(img, H, chans, profile) {
    var g = dep("geom"), PRF = dep("profile"), Hi = g.invertH(H);
    if (!Hi || !img || !img.w || !img.h) return null;
    var bands = [], rmax = 0;
    for (var b = 0; b < chans.length; b++) { var w = PRF.sampleWindow(chans[b]); bands.push([w.lo, w.hi]); if (w.hi > rmax) rmax = w.hi; }
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = 0; i < 32; i++) {
      var th = i * Math.PI / 16, p = g.applyH(H, rmax * Math.cos(th), rmax * Math.sin(th));
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
    }
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(img.w - 1, Math.ceil(x1)); y1 = Math.min(img.h - 1, Math.ceil(y1));
    if (!(x1 > x0 && y1 > y0)) return null;
    var idx = [];
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var c = g.applyH(Hi, x, y), r = Math.hypot(c[0], c[1]);
      for (var k = 0; k < bands.length; k++) if (r >= bands[k][0] && r <= bands[k][1]) { idx.push(y * img.w + x); break; }
    }
    if (!idx.length) return null;
    var stride = Math.max(1, Math.ceil(idx.length / 8000)), out = new Int32Array(Math.ceil(idx.length / stride));
    for (var m = 0, o = 0; m < idx.length; m += stride) out[o++] = idx[m];
    return out;
  }
  // each look against its predecessor in camera order: the mean absolute
  // difference over the ring band. The window's own distribution sets the
  // threshold for "differs": the floor is the median of the lowest third (the
  // duplicates) and the threshold sits ten of their own spreads above it, at
  // least 15% of the floor, and at least a tenth of the upper third (so
  // bit-identical duplicates do not zero it) — a mean over thousands of pixels
  // is that steady, and a partial frame a few percent updated must count. A
  // look that differs from BOTH its neighbours is a straddle (a partial
  // frame); one that differs only from its predecessor is the new frame's
  // first clean look. The first bench run (2026-12-30) showed why not a band
  // between floor and step: on real frames the step is only four floors, the
  // partials pull the step's median down, and the band was empty — the labels
  // called no straddler the clock had. The step (the median of the news) is
  // for the receipt
  /* THE CARRIED STATE PER TILE (2027-01-01). The beat is the display's frame grid and the clock's pick a verdict on
     one emitter's rings, so a caller may carry them per tile: opts.beats and opts.clockPicks map a tile index to the
     value, "*" standing for the rest; one display's tiles share a beat, two displays do not. A single opts.beat or
     opts.clockPick still applies to every emitter, as before. Pure; exported for the suite. */
  function emitterOpts(opts, tile) {
    if (!opts || (!opts.beats && !opts.clockPicks)) return opts;
    var k = (typeof tile === "number" && tile >= 0) ? tile : 0, out = Object.assign({}, opts);
    var pickFrom = function (m) { if (!m) return undefined; if (m[k] !== undefined) return m[k]; if (m["*"] !== undefined) return m["*"]; return undefined; };
    if (opts.beats) { var b = pickFrom(opts.beats); if (b !== undefined) out.beat = b; }
    if (opts.clockPicks) { var c = pickFrom(opts.clockPicks); if (c !== undefined) out.clockPick = c; }
    return out;
  }
  function triageLabels(looks, mask) {
    var n = looks.length, D = new Float64Array(n); D[0] = NaN;
    for (var i = 1; i < n; i++) {
      var a = looks[i - 1].img, b = looks[i].img;
      if (!a || !b || !a.data || !b.data || a.w !== b.w || a.h !== b.h) { D[i] = NaN; continue; }
      var da = a.data, db = b.data, sum = 0;
      for (var m = 0; m < mask.length; m++) { var q = mask[m]; sum += Math.abs(da[q] - db[q]); }
      D[i] = sum / mask.length;
    }
    var vals = []; for (var v = 1; v < n; v++) if (!isNaN(D[v])) vals.push(D[v]);
    vals.sort(function (x, y) { return x - y; });
    var med = function (arr) { return arr.length ? arr[arr.length >> 1] : NaN; };
    var lows = vals.slice(0, Math.max(1, Math.floor(vals.length / 3))), floor = med(lows);
    var devs = lows.map(function (x) { return Math.abs(x - floor); }).sort(function (x, y) { return x - y; }), mad = med(devs);
    var upper = med(vals.slice(Math.floor(vals.length * 2 / 3)));
    var hi = Math.max(floor + Math.max(10 * mad, 0.15 * floor), isNaN(upper) ? 0 : 0.1 * upper);
    var labels = new Array(n), hist = { dup: 0, new: 0, straddle: 0, unknown: 0 }, news = [];
    for (var j = 0; j < n; j++) {
      var d = D[j], dn = j + 1 < n ? D[j + 1] : NaN;
      if (isNaN(d)) labels[j] = "unknown";
      else if (d < hi) labels[j] = "dup";
      else labels[j] = (!isNaN(dn) && dn >= hi) ? "straddle" : "new";
      if (labels[j] === "new") news.push(d);
      hist[labels[j]]++;
    }
    news.sort(function (x, y) { return x - y; });
    return { D: D, labels: labels, floor: floor, mad: mad, step: med(news), hi: hi, hist: hist };
  }
  // the shadow run over one window: { brief, by } — brief rides the result, by (per look) feeds the diag receipt
  function triageShadow(fc, groups, Hs, chans, profile, opts) {
    var clock = fc && fc.clock;
    if (!clock || !clock.looks || !clock.anchors || !clock.looks.length) return null;
    var tS = triNow(), looks = clock.looks;
    var out = { mode: "shadow", looks: looks.length, frames: clock.anchors.length }, by = {};
    var mask = null;
    for (var gi = 0; gi < groups.length && !mask; gi++) {
      var img0 = groups[gi].imgs[0];
      if (Hs[gi] && img0 && img0.data) mask = ringMask(img0, Hs[gi], chans, profile);
    }
    var tM = triNow();
    if (!mask) { out.why = "no ring mask"; out.ms = Math.round(tM - tS); return { brief: out, by: by }; }
    out.mask_px = mask.length;
    var lab = triageLabels(looks.map(function (l) { return { img: groups[l.gi].imgs[l.ci] }; }), mask);
    var tL = triNow();
    out.labels = lab.hist; out.floor = round4(lab.floor); out.step = isNaN(lab.step) ? null : round4(lab.step);
    // the camera's period from the looks' own spacing, and the straddlers' times (the clock's, and the labels'): each narrows the bracket of the change it sat in
    var dts = [];
    for (var di = 1; di < looks.length; di++) if (typeof looks[di].t === "number" && typeof looks[di - 1].t === "number" && looks[di].t > looks[di - 1].t) dts.push(looks[di].t - looks[di - 1].t);
    dts.sort(function (x, y) { return x - y; });
    var camPeriod = dts.length ? dts[dts.length >> 1] : 0;
    var strClock = looks.filter(function (l) { return l.straddler && typeof l.t === "number"; }).map(function (l) { return l.t; }).sort(function (x, y) { return x - y; });
    var strLabels = looks.filter(function (l, i) { return lab.labels[i] === "straddle" && typeof l.t === "number"; }).map(function (l) { return l.t; }).sort(function (x, y) { return x - y; });
    var self = beatFit(fc.groups, profile.frame_rate_hz, { straddlers: strClock, camPeriod: camPeriod });   // the frame changes of THIS window, bracketed by the clock's kept looks and narrowed by its straddlers, in runs
    out.beat_self = self; out.cam_period_ms = round1(camPeriod * 1000);
    var tB = triNow();
    var labBeat = beatFit(labelFrames(looks, lab.labels), profile.frame_rate_hz, { straddlers: strLabels, camPeriod: camPeriod });   // the same fit on the labels' changes alone: what steer mode could anchor on before the sampler
    if (labBeat.locked && self.locked) labBeat.vs_self_ms = round1(1000 * wrapHalf(labBeat.t0 - self.t0, self.P));
    out.beat_labels = labBeat;
    out.ms_parts = { mask: Math.round(tM - tS), labels: Math.round(tL - tM), beat: Math.round(tB - tL), labels_beat: Math.round(triNow() - tB) };   // where the shadow pass spends its time
    var prior = (opts && opts.beat && opts.beat.locked) ? opts.beat : null;
    out.beat_source = prior ? "prior" : self.locked ? "self" : "none";
    if (prior && self.locked) out.prior_err_ms = round1(1000 * wrapHalf(self.t0_start - prior.t0, prior.P));   // the carried phase against this window's first change: how the boundary was crossed
    // the labels against the clock's verdicts (a straddler to the clock: a dropped straddling look, or a faint one)
    var conf = { ss: 0, sc: 0, cs: 0, cc: 0 }, i, l, actual, pred;
    for (i = 0; i < looks.length; i++) {
      l = looks[i]; actual = !!(l.straddler || l.faint); pred = lab.labels[i] === "straddle";
      if (pred && actual) conf.ss++; else if (pred) conf.sc++; else if (actual) conf.cs++; else conf.cc++;
      by[l.gi + ":" + l.ci] = { label: lab.labels[i], D: lab.D[i] };
    }
    out.confusion = conf;
    var ubeat = self.locked ? self : prior;   // the histogram and the per-look u read against the window's own runs when they locked, else the carried beat
    if (!ubeat) { out.ms = Math.round(triNow() - tS); return { brief: out, by: by }; }
    var uh = { straddle: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], clean: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, cx = 0, cy = 0;
    for (i = 0; i < looks.length; i++) {
      l = looks[i]; if (typeof l.t !== "number") continue;
      var sl = beatSlot(ubeat, l.t), rec = by[l.gi + ":" + l.ci]; rec.u = sl.u; rec.k = sl.k;
      actual = !!(l.straddler || l.faint);
      (actual ? uh.straddle : uh.clean)[Math.min(9, Math.max(0, Math.floor(sl.u * 10)))]++;
      if (actual) { cx += Math.cos(2 * Math.PI * sl.u); cy += Math.sin(2 * Math.PI * sl.u); }
    }
    out.u_hist = uh; out.u_beat = ubeat === self ? "self" : "prior";
    if (cx || cy) { var ang = Math.atan2(cy, cx) / (2 * Math.PI); out.straddle_u = Math.round((((ang % 1) + 1) % 1) * 100) / 100; }   // where the straddlers sit in the hold (their circular mean): the clean band's centre is half a hold from it
    // the pick per slot under a beat: the look nearest the clean band's centre; agreement with the clock's frame in that slot
    var judge = function (beat) {
      var slots = {}, j, lj, s2, S;
      for (j = 0; j < looks.length; j++) {
        lj = looks[j]; if (typeof lj.t !== "number") continue;
        s2 = beatSlot(beat, lj.t); S = slots[s2.k] || (slots[s2.k] = { pick: null, dist: Infinity, n: 0 });
        S.n++;
        var dist = Math.abs(s2.u - CLEAN_CENTRE);
        if (dist < S.dist) { S.dist = dist; S.pick = lj; }
      }
      var nA = 0, agreeA = 0, agreeC = 0, picksStraddle = 0, multi = 0;
      for (var a = 0; a < clock.anchors.length; a++) {
        var an = clock.anchors[a]; if (typeof an.t !== "number") continue;
        var S2 = slots[beatSlot(beat, an.t).k];
        if (!S2 || !S2.pick) continue;
        nA++; if (S2.n > 1) multi++;
        var pk = S2.pick;
        if (pk.gi === an.gi && pk.ci === an.ci) agreeA++;
        if (pk.fw === an.f && !pk.straddler && !pk.faint) agreeC++;
        if (pk.straddler || pk.faint) picksStraddle++;
      }
      return { slots: Object.keys(slots).length, frames_judged: nA, slots_with_choice: multi,
               agree_anchor_pct: nA ? Math.round(1000 * agreeA / nA) / 10 : null,   // the pick IS the clock's anchor (the strongest of several clean looks: strict, noisy)
               agree_cand_pct: nA ? Math.round(1000 * agreeC / nA) / 10 : null,     // the pick is one of the clock's clean looks of that frame: the gate
               picks_straddle: picksStraddle };
    };
    var gate = prior ? judge(prior) : null, ceil = self.locked ? judge(self) : null, J = gate || ceil;
    if (J) { out.slots = J.slots; out.frames_judged = J.frames_judged; out.slots_with_choice = J.slots_with_choice; out.agree_anchor_pct = J.agree_anchor_pct; out.agree_cand_pct = J.agree_cand_pct; out.picks_straddle = J.picks_straddle; }
    if (ceil) { out.agree_self_pct = ceil.agree_cand_pct; out.picks_straddle_self = ceil.picks_straddle; }   // the ceiling: judged by the window's own runs, every jump known
    out.beat_carry = self.locked ? self : labBeat.locked ? labBeat : null;   // the beat the next window is judged against: the window's own when it locked, else the labels'
    out.ms = Math.round(triNow() - tS);
    return { brief: out, by: by };
  }

  /* STEER MODE (2026-12-30; the draft's items 4, 5, 6 and 9, on the gate the shadow runs met). triagePlan runs before
     the sampler: the ring mask, the labels over every look, the labels' beat with the labels' straddlers as brackets;
     the beat to steer by is the labels' when it locks, else the carried one; without either the window runs as
     today. With a beat every look has a slot and a position u in the hold. Per slot the candidates are ordered by
     |u − CLEAN_CENTRE|, the looks the labels call straddles behind every clean one (flagged, not dropped: a straddle
     is still the fallback when nothing else reads); the first is the PICK, band 1. steerGate reads the clock's walk
     over the picks — what the clock already judges, no new thresholds: a pick dropped as a straddler, weak, pulled,
     faint, rescreen or deviant, a pick with no contour, and every slot inside a numbering gap, sends its fallbacks
     to band 2. The draft's duplicate rule (a duplicate of a picked look last) is not applied: the labels' 'dup' marks
     the clean looks of one frame, which are exactly the fallbacks wanted when a pick fails for a reason other than
     content. */
  function steerOrder(cands) {
    var byDist = function (a, b) { return Math.abs(a.u - CLEAN_CENTRE) - Math.abs(b.u - CLEAN_CENTRE); };
    var clean = cands.filter(function (c) { return c.label !== "straddle"; }).sort(byDist);
    var strad = cands.filter(function (c) { return c.label === "straddle"; }).sort(byDist);
    return clean.concat(strad);
  }
  function triagePlan(groups, Hs, chans, profile, opts) {
    var tS = triNow(), looks = [];
    for (var gi = 0; gi < groups.length; gi++) for (var ci = 0; ci < groups[gi].imgs.length; ci++) looks.push({ gi: gi, ci: ci, t: groups[gi].ts ? groups[gi].ts[ci] : undefined });
    var out = { mode: "steer", looks: looks.length };
    if (looks.length < 20) { out.why = "too few looks"; out.ms = Math.round(triNow() - tS); return out; }
    for (var q = 0; q < looks.length; q++) if (typeof looks[q].t !== "number" || isNaN(looks[q].t)) { out.why = "no timestamps"; out.ms = Math.round(triNow() - tS); return out; }
    var mask = null;
    for (var g2 = 0; g2 < groups.length && !mask; g2++) { var img0 = groups[g2].imgs[0]; if (Hs[g2] && img0 && img0.data) mask = ringMask(img0, Hs[g2], chans, profile); }
    if (!mask) { out.why = "no ring mask"; out.ms = Math.round(triNow() - tS); return out; }
    var lab = triageLabels(looks.map(function (l) { return { img: groups[l.gi].imgs[l.ci] }; }), mask);
    var dts = [];
    for (var di = 1; di < looks.length; di++) if (looks[di].t > looks[di - 1].t) dts.push(looks[di].t - looks[di - 1].t);
    dts.sort(function (x, y) { return x - y; });
    var camPeriod = dts.length ? dts[dts.length >> 1] : 0;
    var strL = looks.filter(function (l, i) { return lab.labels[i] === "straddle"; }).map(function (l) { return l.t; }).sort(function (x, y) { return x - y; });
    var labBeat = beatFit(labelFrames(looks, lab.labels), profile.frame_rate_hz, { straddlers: strL, camPeriod: camPeriod });
    var prior = (opts && opts.beat && opts.beat.locked) ? opts.beat : null;
    var beat = labBeat.locked ? labBeat : prior;
    out.labels = lab.hist; out.beat_labels = labBeat; out.cam_period_ms = round1(camPeriod * 1000); out.mask_px = mask.length;
    out.anchor = labBeat.locked ? "labels" : prior ? "prior" : "none";
    if (!beat) { out.why = "no beat"; out.ms = Math.round(triNow() - tS); return out; }
    var slots = {}, keys = [];
    for (var i = 0; i < looks.length; i++) {
      var sl = beatSlot(beat, looks[i].t), S = slots[sl.k];
      if (!S) { S = slots[sl.k] = { k: sl.k, cands: [] }; keys.push(sl.k); }
      S.cands.push({ gi: looks[i].gi, ci: looks[i].ci, t: looks[i].t, u: sl.u, label: lab.labels[i] });
    }
    keys.sort(function (a, b) { return a - b; });
    var band1 = {}, slotOfPick = {}, picks = 0;   // band1: membership ("gi:ci" → 1); slotOfPick: the pick's slot — kept apart, because slot 0 is a slot and would read as absence
    for (var ki = 0; ki < keys.length; ki++) {
      var S2 = slots[keys[ki]];
      S2.order = steerOrder(S2.cands);
      var pk = S2.order[0], pkey = pk.gi + ":" + pk.ci;
      band1[pkey] = 1; slotOfPick[pkey] = S2.k; picks++;
    }
    out.slots = keys.length; out.picks = picks; out.band1 = band1; out.slotOfPick = slotOfPick; out.slotsByKey = slots; out.beat = beat;
    out.ms = Math.round(triNow() - tS);
    return out;
  }
  function steerGate(plan, fc) {
    var clock = fc && fc.clock, flagged = {}, whys = {};
    if (!clock || !plan || !plan.band1 || !plan.slotOfPick) return { band2: {}, flagged: 0, looks: 0, whys: whys };
    var byKey = {};
    for (var i = 0; i < clock.looks.length; i++) { var l = clock.looks[i]; byKey[l.gi + ":" + l.ci] = l; }
    var flag = function (k, why) { if (flagged[k] === undefined) { flagged[k] = why; whys[why] = (whys[why] || 0) + 1; } };
    var unseen = [];
    for (var key in plan.slotOfPick) {
      var k = plan.slotOfPick[key], l2 = byKey[key];
      if (!l2) { flag(k, "unseen"); if (unseen.length < 8) unseen.push(key + "@" + k); }
      else if (!l2.valid) flag(k, "unreadable");
      else if (l2.straddler || l2.faint) flag(k, l2.why || "dropped");
    }
    // the slots inside a numbering gap: the display frames between two clock frames that no pick carried
    var frs = fc.groups;
    for (var j = 1; j < frs.length; j++) {
      if (!(frs[j].f - frs[j - 1].f > 1)) continue;
      var ka = null, kb = null;
      for (var a = 0; a < frs[j - 1].looks.length && ka === null; a++) { var la = frs[j - 1].looks[a]; if (plan.slotOfPick[la.gi + ":" + la.ci] !== undefined) ka = plan.slotOfPick[la.gi + ":" + la.ci]; }
      for (var b = 0; b < frs[j].looks.length && kb === null; b++) { var lb = frs[j].looks[b]; if (plan.slotOfPick[lb.gi + ":" + lb.ci] !== undefined) kb = plan.slotOfPick[lb.gi + ":" + lb.ci]; }
      if (ka === null || kb === null) continue;
      for (var kk = ka + 1; kk < kb; kk++) if (plan.slotsByKey[kk]) flag(kk, "gap");
    }
    var band2 = {}, n2 = 0, nf = 0;
    for (var fk in flagged) {
      nf++;
      var S = plan.slotsByKey[fk];
      if (!S) continue;
      for (var o = 1; o < S.order.length; o++) { var c = S.order[o]; band2[c.gi + ":" + c.ci] = 1; n2++; }
    }
    return { band2: band2, flagged: nf, looks: n2, whys: whys, unseen: unseen.length ? unseen : undefined };
  }
  // the steer brief that rides the emitter's result: the plan, the clock's verdict on it, and the beat to carry
  function triageSteerBrief(plan, steer, fc, profile) {
    var tS = triNow();
    var out = { mode: "steer", looks: plan.looks, frames: fc.groups.length, labels: plan.labels, cam_period_ms: plan.cam_period_ms, mask_px: plan.mask_px,
                beat_labels: plan.beat_labels, beat_source: plan.anchor, steer: steer };
    var self = beatFit(fc.groups, profile.frame_rate_hz, { straddlers: fc.clock.looks.filter(function (l) { return l.straddler && typeof l.t === "number"; }).map(function (l) { return l.t; }).sort(function (x, y) { return x - y; }), camPeriod: (plan.cam_period_ms || 0) / 1000 });
    out.beat_self = self;   // on the picks alone the brackets are a hold wide: usually loose
    if (plan.beat_labels && plan.beat_labels.locked && self.locked) out.beat_labels.vs_self_ms = round1(1000 * wrapHalf(plan.beat_labels.t0 - self.t0, self.P));
    out.beat_carry = self.locked ? self : (plan.beat_labels && plan.beat_labels.locked) ? plan.beat_labels : null;
    out.ms = (plan.ms || 0) + Math.round(triNow() - tS);
    return { brief: out, by: null };
  }

  function placeByHints(centers, fids, tileOf, hints) {
    var hinted = new Array(tileOf.length);
    for (var i = 0; i < tileOf.length; i++) {
      hinted[i] = false;
      if (tileOf[i] !== -1 || !centers[i]) continue;
      for (var h = 0; h < hints.length; h++) {
        var hint = hints[h];
        if (!hint || !hint.center || hint.tile === null || hint.tile === undefined || hint.tile < 0) continue;
        var tol = 0.75 * Math.max(fids[i] || 0, hint.fid || 0, 1);
        var dx = centers[i][0] - hint.center[0], dy = centers[i][1] - hint.center[1];
        if (dx * dx + dy * dy <= tol * tol) { tileOf[i] = hint.tile; hinted[i] = true; break; }
      }
    }
    return hinted;
  }

  function tearBrief(t) {
    if (!t) return undefined;
    return { applied: t.applied, scanned: t.scanned, torn: t.torn, repaired: t.repaired, warped: t.warped, warpRate: t.warpRate, invalidated: t.invalidated, slipSuspect: t.slipSuspect, reasons: t.reasons, cuts: t.cuts };
  }

  function averageNoise(series, a, kmax, transform) {
    var sum = 0, n = 0;
    for (var i = 0; i < series.length; i++) {
      if (!series[i] || !series[i].spec) continue; // row-time may invalidate a seam frame
      sum += transform.noiseSigma(series[i].spec, a.boundary.harmonics, kmax);
      n++;
    }
    return n ? sum / n : 0;
  }

  function round3(x) { return Math.round(x * 1000) / 1000; }
  function round4(x) { return Math.round(x * 10000) / 10000; }
  function round1(x) { return Math.round(x * 10) / 10; }

  var API = { decodeSequence: decodeSequence, decodeV3Auto: decodeV3Auto, placeByHints: placeByHints, clockWalk: clockWalk,
              beatFit: beatFit, beatSlot: beatSlot, wrapHalf: wrapHalf, labelFrames: labelFrames, ringMask: ringMask, triageLabels: triageLabels, triageShadow: triageShadow, steerOrder: steerOrder, steerGate: steerGate, triagePlan: triagePlan, emitterOpts: emitterOpts };   // the look triage's pieces, for the suite (2026-12-30); the carried state per tile (2027-01-01)
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  global.OC = global.OC || {}; global.OC.pipeline = API;
})(typeof window !== "undefined" ? window : globalThis);
