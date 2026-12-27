/* source.js — SOURCE UNIFICATION (the continuous receiver, phase C, part
   ii): live capture or a recording behind ONE interface, the first stage of
   the practitioner's pipeline (source → temporal scheduler → spatial slicer
   → processing). A source answers two questions — how much exists so far
   (`availS`), and give me the frames of a span (`window`) — and nothing
   above it knows which kind it is. A recording seeks (the whole clip
   exists at once); a synthetic recording renders lazily; a LIVE source is
   a ring buffer the camera fills in real time, so `availS` advances with
   the wall clock, `window` hands back what has arrived, and a span that
   does not exist yet is WAITED for (`waitFor`) rather than fetched — the
   scheduler answers WAIT with the frame count it needs, the driver waits
   here. The synthetic source can run LIVE too (frames become available on
   a wall clock at the emission rate): the same driver, the same scheduler,
   the same wait — the live path certified without a camera.

   Seeks remain the recording's receipt currency; a live window costs no
   seeks (it reports grabs instead). Frames carry LOCAL emission indices
   from the window's first emission frame (the pipeline sees each window
   like a capture that started there); the caller keeps fBase.

   No DOM here: the recording and live sources take the fetch/grab
   closures the harness owns; the ring buffer is plain arrays. */
(function (global) {
  "use strict";

  /* A recording: `fetchWindow(tA, tB, onStep)` is the harness's seek loop
     (video element + crop geometry live in that closure); returns
     { frames, seeks, fBase }. */
  function sourceRecording(durationS, fetchWindow) {
    return {
      kind: "recording", live: false, ended: true,
      duration: function () { return durationS; },
      availS: function () { return durationS; },
      oldestS: function () { return 0; },
      window: function (tA, tB, onStep) { return fetchWindow(tA, tB, onStep); },
      waitFor: function () { return Promise.resolve(true); },
      end: function () {}
    };
  }

  /* A synthetic recording, rendered lazily; `live` gates availability on
     the wall clock at the emission rate (the live twin). `renderWindow(tA,
     tB, onStep)` is the harness's synth window loop. */
  function sourceSynth(durationS, renderWindow, opts) {
    opts = opts || {};
    var live = !!opts.live, t0 = null, ended = !live;
    // `retentionS` models the camera path's ring buffer: a live twin forgets
    // frames older than it, so a receiver slower than real time meets the
    // same forgotten stretches a camera would hand it.
    var retentionS = live && opts.retentionS ? opts.retentionS : 0;
    var now = function () { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); };
    var availS = function () {
      if (!live) return durationS;
      if (t0 === null) t0 = now();
      var a = (now() - t0) / 1000 - (opts.latencyS !== undefined ? opts.latencyS : 0.2);
      if (a >= durationS) { ended = true; return durationS; }
      return Math.max(0, a);
    };
    var oldestS = function () { return retentionS ? Math.max(0, availS() - retentionS) : 0; };
    return {
      kind: live ? "synth-live" : "synth", live: live,
      get ended() { return ended; },
      duration: function () { return durationS; },
      availS: availS, oldestS: oldestS,
      window: function (tA, tB, onStep) { return renderWindow(Math.max(tA, oldestS()), Math.min(tB, availS()), onStep); },
      waitFor: function (tS) {
        if (!live) return Promise.resolve(true);
        return new Promise(function (resolve) {
          (function poll() {
            if (availS() >= tS || ended) resolve(availS() >= tS);
            else setTimeout(poll, opts.pollMs || 150);
          })();
        });
      },
      end: function () { ended = true; }
    };
  }

  /* The LIVE source: a ring buffer of camera frames. The harness's grab
     loop calls push({ t, img }) with t = the media time in seconds (the
     capture's own clock); frames older than retentionS fall off. window
     maps t → local emission index floor(t·emitFps) − fBase and keeps at most
     `looks` looks per emission index (a memory bound; default 3). Each frame
     carries its t: the pipeline's FRAME CLOCK regroups the looks into the
     frames the display actually showed — the index here is the camera's
     clock, not the display's (pipeline.js, frameClock, 2026-12-26). */
  function sourceLive(emitFps, opts) {
    opts = opts || {};
    var retentionS = opts.retentionS || 90, looks = opts.looks || 3;
    var stallS = opts.stallS !== undefined ? opts.stallS : 30;
    var buf = [], latest = 0, ended = false, grabs = 0;
    var prune = function () {
      var cut = latest - retentionS;
      var i = 0;
      while (i < buf.length && buf[i].t < cut) i++;
      if (i > 0) buf.splice(0, i);
    };
    return {
      kind: "live", live: true,
      get ended() { return ended; },
      duration: function () { return ended ? latest : Infinity; },
      availS: function () { return latest; },
      // the oldest frame still held — the guaranteed mark, whether or not the
      // prune has run since the last push
      oldestS: function () { return Math.max(buf.length ? buf[0].t : latest, latest - retentionS); },
      push: function (frame) {
        if (ended) return;
        buf.push(frame); grabs++;
        if (frame.t > latest) latest = frame.t;
        if (grabs % 60 === 0) prune();
      },
      buffered: function () { return buf.length; },
      window: function (tA, tB) {
        var fBase = Math.round(tA * emitFps), frames = [], perIdx = {};
        for (var i = 0; i < buf.length; i++) {
          var fr = buf[i];
          if (fr.t < tA || fr.t >= tB) continue;
          var idx = Math.floor(fr.t * emitFps) - fBase;
          if ((perIdx[idx] || 0) >= looks) continue;
          perIdx[idx] = (perIdx[idx] || 0) + 1;
          // A COPY, never the buffer's own frame: the decode worker takes a
          // window's pixel buffers by TRANSFER (zero-copy), which detaches
          // them — and the ring buffer must keep its frames for the overlap
          // pad, a grown retry, a cure. The first camera trial (2026-12-24)
          // threw on a retry over detached frames; the twins never could,
          // since they render every window fresh.
          var img = fr.img;
          frames.push({ f: idx, t: fr.t, img: img && img.data && img.data.slice ? { w: img.w, h: img.h, norm: img.norm, data: img.data.slice() } : img });
        }
        return { frames: frames, seeks: 0, grabs: frames.length, fBase: fBase };
      },
      // Resolves true when the frames exist, false when the source ended
      // short of them — or false after `stallS` without a new frame while
      // waiting (default 30 s): the camera stopped, and the driver should
      // say so rather than wait forever. `ended` tells the two apart.
      waitFor: function (tS) {
        var seen = latest, since = Date.now();
        return new Promise(function (resolve) {
          (function poll() {
            if (latest >= tS || ended) return resolve(latest >= tS);
            if (latest !== seen) { seen = latest; since = Date.now(); }
            else if (stallS > 0 && (Date.now() - since) / 1000 > stallS) return resolve(false);
            setTimeout(poll, opts.pollMs || 150);
          })();
        });
      },
      end: function () { ended = true; }
    };
  }

  var API = { sourceRecording: sourceRecording, sourceSynth: sourceSynth, sourceLive: sourceLive };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  global.OC = global.OC || {}; global.OC.source = API;
})(typeof window !== "undefined" ? window : globalThis);
