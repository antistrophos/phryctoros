/* grab-worker.js — THE CAMERA GRAB, OFF THE MAIN THREAD (2026-12-24).

   The first photon session's lesson: a canvas grab (drawImage 1080p → 640 px,
   getImageData, a luma loop) at 60 Hz held the receiver's main thread so hard
   that the plate window sharing its process skipped 29% of its frames and the
   grab itself managed 27 of 60. Here the camera track's frames arrive as
   VideoFrames through a MediaStreamTrackProcessor whose readable stream the
   page transferred in; each frame's pixels are copied once, its luma plane
   (or an RGBA luma) is box-downsampled to the target width, and one Uint8
   luma frame goes back by transfer with the frame's own capture timestamp.
   The main thread only pushes into the ring buffer.

   Messages in:  { readable, targetW, pull } — start; { next: true } — in
   pull mode, the request for one frame; { stop: true } — end.
   Messages out: { t, w, h, data, fmt, n, seen, dropped, ms, wall } per
   frame (t in seconds, from the frame's timestamp; seen = frames read from
   the track, dropped = frames closed unposted; ms = this frame's copy and
   luma cost; wall = Date.now() when the frame was in hand, a clock the page
   shares, so the page can measure how far its overlay runs behind the
   camera), or { error }.

   PULL MODE (2026-12-25, the sight): a consumer slower than the camera
   cannot be left to queue every posted frame — a page analysing at one
   frame a second was handed 60 a second, worked through the backlog in
   order, and fell minutes behind real time while looking live. With
   pull:true the worker posts a frame only when a { next: true } request is
   pending, and closes every other frame unread and uncopied; the page
   asks again when it is ready, so what it gets is at most one camera
   frame old. The receiver's ring buffer keeps the default: every frame. */
"use strict";

let reader = null, stopped = false, pull = false, wanted = true;

/* Downsample by the integer factor k = floor(W / targetW), reading a 2×2
   patch per output pixel (one pixel when k is 1) — what the canvas path's
   bilinear scaler also read — rather than the whole k×k box: a full 3×3
   box over a 1080p BGRA frame cost 32 ms on the field laptop (30 fps at
   most); four reads cost a fraction, and the decoder self-normalizes
   contrast anyway. Planar formats read the Y plane; RGB formats take the
   luma of three bytes. */
function lumaFrom(buf, layout, fmt, W, H, targetW) {
  const k = Math.max(1, Math.floor(W / targetW));
  const ow = Math.floor(W / k), oh = Math.floor(H / k);
  const out = new Uint8Array(ow * oh);
  const f = String(fmt || "");
  const planar = /^(I420|I422|I444|NV12|NV21|I420A|I422A|I444A|I420P|I422P|I444P)/.test(f);
  const off = layout[0].offset, stride = layout[0].stride;
  const d = k > 1 ? 1 : 0;   // the second sample of the 2×2 patch, when there is room
  if (planar) {
    for (let oy = 0; oy < oh; oy++) {
      const p0 = off + oy * k * stride, p1 = p0 + d * stride;
      for (let ox = 0; ox < ow; ox++) {
        const x = ox * k;
        out[oy * ow + ox] = d ? (buf[p0 + x] + buf[p0 + x + 1] + buf[p1 + x] + buf[p1 + x + 1] + 2) >> 2 : buf[p0 + x];
      }
    }
    return { w: ow, h: oh, data: out };
  }
  const bgr = /^BGR/.test(f);
  const lum = (p) => bgr ? (buf[p + 2] * 77 + buf[p + 1] * 150 + buf[p] * 29) >> 8 : (buf[p] * 77 + buf[p + 1] * 150 + buf[p + 2] * 29) >> 8;
  for (let oy = 0; oy < oh; oy++) {
    const p0 = off + oy * k * stride, p1 = p0 + d * stride;
    for (let ox = 0; ox < ow; ox++) {
      const x4 = ox * k * 4;
      out[oy * ow + ox] = d ? (lum(p0 + x4) + lum(p0 + x4 + 4) + lum(p1 + x4) + lum(p1 + x4 + 4) + 2) >> 2 : lum(p0 + x4);
    }
  }
  return { w: ow, h: oh, data: out };
}

self.onmessage = async (ev) => {
  const m = ev.data || {};
  if (m.stop) { stopped = true; try { if (reader) await reader.cancel(); } catch (e) {} return; }
  if (m.next) { wanted = true; return; }
  if (!m.readable) return;
  const targetW = m.targetW || 640;
  pull = !!m.pull; wanted = true;
  reader = m.readable.getReader();
  let buf = null, n = 0, seen = 0, dropped = 0;
  try {
    while (!stopped) {
      const r = await reader.read();
      if (r.done || !r.value) break;
      const frame = r.value;
      seen++;
      if (pull && !wanted) { dropped++; frame.close(); continue; }
      if (pull) wanted = false;
      try {
        const tA = performance.now(), wall = Date.now();
        const vr = frame.visibleRect;
        const W = vr ? vr.width : frame.codedWidth, H = vr ? vr.height : frame.codedHeight;
        const size = frame.allocationSize();
        if (!buf || buf.byteLength < size) buf = new Uint8Array(size);
        const layout = await frame.copyTo(buf);
        const t = frame.timestamp != null ? frame.timestamp / 1e6 : performance.now() / 1000;
        const out = lumaFrom(buf, layout, frame.format, W, H, targetW);
        n++;
        // ms: this frame's copy + luma cost — the worker's own receipt, so a
        // run says whether 60 fps was within reach of this machine
        self.postMessage({ t, w: out.w, h: out.h, data: out.data.buffer, fmt: frame.format, src: W + "×" + H, n, seen, dropped, ms: +(performance.now() - tA).toFixed(1), wall }, [out.data.buffer]);
      } finally { frame.close(); }
    }
  } catch (e) {
    if (!stopped) self.postMessage({ error: String((e && e.message) || e) });
  }
  self.postMessage({ ended: true, n, seen, dropped });
};
