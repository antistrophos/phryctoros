/* grab.js — THE CAMERA GRABBER, shared by the receiver and the sight
   (2026-12-25; one copy where each page had carried its own).

   Camera frames → luma frames at the analysis width, stamped with the
   capture's own clock, OFF the main thread when the browser allows: a
   MediaStreamTrackProcessor turns the camera track into VideoFrames, its
   readable stream is transferred to grab-worker.js, which reduces each frame
   to one Uint8 luma frame — on the GPU where it can (the frame as a WebGL
   texture, a shader's box average, only the result read back: stage 1 of the
   GPU pipeline, 2026-12-28), else by one copy and a decimation — and posts it
   back by transfer. Without the API (or under file://) the canvas grab runs here:
   drawImage + getImageData per presented frame. Why the worker: at 1080p60
   the canvas grab held the receiver's main thread so hard that the plate
   window sharing its process skipped 29% of its frames and the grab itself
   managed 27 of 60 — no carrier survives that on either side.

   ocGrabber(stream, video, onFrame, opts)
     opts.targetW     the luma width (default OC.register.ANALYSIS_W, the
                      receiver's analysis width)
     opts.pull        ask for frames one at a time (g.next()) and drop the
                      rest at the source — the sight's mode; the receiver's
                      ring buffer takes every frame
     opts.canvasOnly  force the canvas grab
     opts.how         "gpu" | "copy": force the worker's path (the grab
                      selftest's second pass); default: the worker times both
                      on its first frames and keeps the cheaper
     opts.onError(message)
     onFrame(t, img, wall): t in seconds on the camera's clock (normalize to
       the first frame yourself); img = { w, h, data: Uint8Array, norm: 255 };
       wall = Date.now() when the frame was in hand (the worker's clock, or
       this thread's for the canvas grab) — a page measures how far behind
       the camera it runs from it.
     returns { mode: "worker" | "canvas", pull, frames, seen, dropped, src,
               fmt, error, ms, how, gpu_ms, copy_ms, gpu_error, t0, tLast,
               next(), stop() }: frames = frames
       handed to onFrame, seen = frames read from the track, dropped = frames
       closed unasked in pull mode, ms = the smoothed cost per frame (the
       worker's path, or the canvas grab's), how = the path that runs ("gpu":
       the frame downsampled as a WebGL texture and only the luma read back;
       "copy": the frame copied out and decimated; "canvas"), gpu_ms /
       copy_ms = the worker's trial of both paths on its first frames,
       gpu_error = why the GPU path is off, t0/tLast = the first and last
       frame's camera time.
   toLum(ctx, w, h): the luma of a canvas context's pixels as the same frame
     shape — the canvas grab's and the pre-scan's. */
"use strict";

function ocGrabber(stream, video, onFrame, opts) {
  opts = opts || {};
  const targetW = opts.targetW || (window.OC && OC.register && OC.register.ANALYSIS_W) || 640;
  let stopped = false;
  const track = stream && stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
  if (track && window.MediaStreamTrackProcessor && window.Worker && location.protocol !== "file:" && !opts.canvasOnly) {
    try {
      const proc = new MediaStreamTrackProcessor({ track });
      const w = new Worker("grab-worker.js");
      const g = { mode: "worker", pull: !!opts.pull, frames: 0, seen: 0, dropped: 0, src: null, fmt: null, error: null, ms: null, how: null, gpu_ms: null, copy_ms: null, gpu_error: null, t0: null, tLast: null,
        next() { if (!stopped && this.pull) { try { w.postMessage({ next: true }); } catch (e) {} } },
        stop() { if (stopped) return; stopped = true; try { w.postMessage({ stop: true }); } catch (e) {} setTimeout(() => { try { w.terminate(); } catch (e) {} }, 300); } };
      w.onmessage = (ev) => {
        const m = ev.data || {};
        if (m.error) { g.error = m.error; if (opts.onError) opts.onError(m.error); return; }
        if (m.ended || stopped || !m.data) return;
        g.frames++; g.src = m.src; g.fmt = m.fmt; if (m.seen != null) g.seen = m.seen; if (m.dropped != null) g.dropped = m.dropped;
        if (m.how) g.how = m.how;   // the path this frame took; the trial's receipt once, the GPU's refusal once
        if (m.trial) { g.gpu_ms = m.trial.gpu_ms; g.copy_ms = m.trial.copy_ms; }
        if (m.gpu_error) g.gpu_error = m.gpu_error;
        if (g.t0 === null) g.t0 = m.t; g.tLast = m.t;
        if (m.ms != null) g.ms = g.ms === null ? m.ms : +(g.ms * 0.95 + m.ms * 0.05).toFixed(1);   // the worker's cost per frame, smoothed
        onFrame(m.t, { w: m.w, h: m.h, data: new Uint8Array(m.data), norm: 255 }, m.wall);
      };
      w.onerror = (ev) => { g.error = String((ev && ev.message) || "grab worker failed"); if (opts.onError) opts.onError(g.error); };
      w.postMessage({ readable: proc.readable, targetW, pull: !!opts.pull, how: opts.how || null }, [proc.readable]);
      return g;
    } catch (e) { /* fall through to the canvas grab */ }
  }
  const v = video;
  const W = targetW, H = Math.round(targetW * v.videoHeight / v.videoWidth) || Math.round(targetW * 9 / 16);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  const t0Wall = performance.now();
  const g = { mode: "canvas", pull: false, frames: 0, seen: 0, dropped: 0, src: v.videoWidth + "×" + v.videoHeight, fmt: "canvas", error: null, ms: null, how: "canvas", gpu_ms: null, copy_ms: null, gpu_error: null, t0: null, tLast: null, next() {}, stop() { stopped = true; } };
  const grab = (now, meta) => {
    if (stopped) return;
    const t = meta ? meta.mediaTime : (now - t0Wall) / 1000;
    const tA = performance.now();
    ctx.drawImage(v, 0, 0, W, H);
    const img = toLum(ctx, W, H);
    g.frames++; g.seen++; if (g.t0 === null) g.t0 = t; g.tLast = t;
    g.ms = g.ms === null ? +(performance.now() - tA).toFixed(1) : +(g.ms * 0.95 + (performance.now() - tA) * 0.05).toFixed(1);   // the main thread's cost per frame
    onFrame(t, img, Date.now());
    if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(grab); else requestAnimationFrame(grab);
  };
  if ("requestVideoFrameCallback" in v) v.requestVideoFrameCallback(grab); else requestAnimationFrame(grab);
  return g;
}

function toLum(ctx, w, h) {
  const id = ctx.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (id[j] * 77 + id[j + 1] * 150 + id[j + 2] * 29) >> 8;
  return { w, h, data: out, norm: 255 };
}
