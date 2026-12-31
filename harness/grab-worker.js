/* grab-worker.js — THE CAMERA GRAB, OFF THE MAIN THREAD (2026-12-24).

   The first photon session's lesson: a canvas grab (drawImage 1080p → 640 px,
   getImageData, a luma loop) at 60 Hz held the receiver's main thread so hard
   that the plate window sharing its process skipped 29% of its frames and the
   grab itself managed 27 of 60. Here the camera track's frames arrive as
   VideoFrames through a MediaStreamTrackProcessor whose readable stream the
   page transferred in; each frame is reduced to one Uint8 luma frame at the
   target width and goes back by transfer with the frame's own capture
   timestamp. The main thread only pushes into the ring buffer.

   THE GPU PATH (2026-12-28 evening — stage 1 of the GPU pipeline). At 1080p60
   the copy of a frame out of the GPU cost 13.9 ms of the 16.7 ms a frame
   allows: the α6700's frames are hardware-decoded NV12 and live on the GPU, so
   copyTo is a readback of the whole 3 MB frame, and the luma loop after it is
   a millisecond. Measured on the field laptop's Intel HD 620 with
   hardware-decoded NV12 frames: copyTo 17 ms; the frame imported as a WebGL2
   texture (0.3 ms — the import shares the GPU memory), one fragment shader
   averaging the k×k source box behind each analysis pixel, and the 640×360
   result read back synchronously, 5.5 ms; the same with the readback issued
   into a pixel-pack buffer behind a fence and collected a frame later, 2.7 ms
   — and the worker never waits on the GPU. That pipelined path is what runs:
   up to three frames in flight, delivered in order, each with the timestamp
   it was captured with. The first frames alternate the two paths and the cheaper
   median of the worker's own time per frame is kept for the session — for
   the GPU path the issue plus the collection, the pipelined cost; frames
   leave in capture order whichever path they took; every message says which
   ran (how), the deciding one carries both costs (trial), so the field log
   holds the receipt. Without WebGL2, or when the import
   fails, the copy path runs as before. The GPU luma differs from the copy
   path's in two ways the decoder does not mind: the whole k×k box is averaged
   (the copy path reads a 2×2 patch of it, for speed), and a YUV frame arrives
   through the browser's YUV→RGB conversion, so a limited-range Y plane becomes
   a full-range luma (a linear rescale; the sampler self-normalizes every ray,
   and the contrast gates only gain margin).

   Messages in:  { readable, targetW, pull, how } — start (how: "gpu" |
   "copy" forces a path; default: time both, keep the cheaper);
   { next: true } — in pull mode, the request for one frame; { stop: true }.
   Messages out: { t, w, h, data, fmt, src, n, seen, dropped, ms, wall, how,
   trial?, gpu_error? } per frame (t in seconds, from the frame's timestamp;
   seen = frames read from the track, dropped = frames closed unposted; ms =
   this frame's cost on the path that ran — for the pipelined GPU path, the
   worker's own time on it: issue plus collection; wall = Date.now() when the
   frame was in hand, a clock the page shares; how = "gpu" | "copy"; trial =
   { n, gpu_ms, copy_ms } once, on the frame that decided; gpu_error = why the
   GPU path is off, once), or { error }.

   PULL MODE (2026-12-25, the sight): a consumer slower than the camera
   cannot be left to queue every posted frame — a page analysing at one
   frame a second was handed 60 a second, worked through the backlog in
   order, and fell minutes behind real time while looking live. With
   pull:true the worker posts a frame only when a { next: true } request is
   pending, and closes every other frame unread and uncopied; the page
   asks again when it is ready, so what it gets is at most one camera
   frame old. In pull mode the GPU path collects each frame as soon as its
   fence signals rather than at the next frame, which may be long in coming.
   The receiver's ring buffer keeps the default: every frame. */
"use strict";

let reader = null, stopped = false, pull = false, wanted = true;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* THE COPY PATH. Downsample by the integer factor k = floor(W / targetW),
   reading a 2×2 patch per output pixel (one pixel when k is 1) — what the
   canvas path's bilinear scaler also read — rather than the whole k×k box: a
   full 3×3 box over a 1080p BGRA frame cost 32 ms on the field laptop (30 fps
   at most); four reads cost a fraction, and the decoder self-normalizes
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

let copyBuf = null;
async function copyLuma(frame, W, H, targetW) {
  const size = frame.allocationSize();
  if (!copyBuf || copyBuf.byteLength < size) copyBuf = new Uint8Array(size);
  const layout = await frame.copyTo(copyBuf);
  return lumaFrom(copyBuf, layout, frame.format, W, H, targetW);
}

/* THE GPU PATH. One WebGL2 context on an OffscreenCanvas of the output size;
   the frame goes in as a texture (the browser converts YUV on the GPU), a
   full-screen triangle runs the shader once per output pixel, and readPixels
   goes into one of three pixel-pack buffers behind a fence; the result is
   collected once the fence has signalled — at the next frame, or, in pull
   mode, as soon as it is ready. texelFetch addresses source pixels exactly,
   so the box is the same k×k block the copy path's patch sits in; the luma
   weights and the rounding are the copy path's (77/150/29 over 256, the box
   mean rounded half up), so a static RGB frame comes out identical to a CPU
   box average — the grab selftest holds the two to within a count. Fragment
   row r reads source rows r·k…; readPixels returns rows bottom-up, so row r
   of the returned buffer is fragment row r is image row r. */
let gpu = null, gpuDead = null;   // gpuDead: why the GPU path is off (reported once)
const POOL = 16;   // pack buffers in flight (2026-12-30; 3 before): with three, the receiver's own per-window GPU job — 178 ms at its worst — filled the pool and the worker stopped reading, about ten camera frames lost a window, each a gap for the clock and a chunk the beacon could lose; sixteen is a quarter second of frames, 15 MB of pack buffers
const VS = "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}";
const FS = "#version 300 es\nprecision highp float;precision highp int;uniform sampler2D u_tex;uniform int u_k;out vec4 o;\n" +
  "void main(){ivec2 base=ivec2(gl_FragCoord.xy)*u_k;int sum=0;\n" +
  "for(int j=0;j<8;j++){if(j>=u_k)break;for(int i=0;i<8;i++){if(i>=u_k)break;" +
  "ivec3 c=ivec3(texelFetch(u_tex,base+ivec2(i,j),0).rgb*255.0+0.5);sum+=(77*c.r+150*c.g+29*c.b)>>8;}}\n" +
  "int n=u_k*u_k;int l=(sum+n/2)/n;o=vec4(float(l)/255.0,0.0,0.0,1.0);}";
function gpuInit(W, H, k) {
  if (typeof OffscreenCanvas === "undefined") throw new Error("no OffscreenCanvas in this worker");
  const ow = Math.floor(W / k), oh = Math.floor(H / k);
  const canvas = new OffscreenCanvas(ow, oh);
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: false, desynchronized: true });
  if (!gl) throw new Error("no WebGL2 in this worker");
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("program: " + gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.uniform1i(gl.getUniformLocation(prog, "u_tex"), 0);
  gl.uniform1i(gl.getUniformLocation(prog, "u_k"), k);
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.viewport(0, 0, ow, oh);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  const pool = [];
  for (let i = 0; i < POOL; i++) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, ow * oh * 4, gl.STREAM_READ);
    pool.push(b);
  }
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gpu = null; gpuDead = "WebGL context lost"; });
  const err = gl.getError();
  if (err) throw new Error("WebGL error 0x" + err.toString(16) + " at setup");
  return { gl, canvas, prog, tex, ow, oh, k, W, H, free: pool, pending: [], pix: new Uint8Array(ow * oh * 4) };
}
// import + draw + readPixels into a free pack buffer, behind a fence; the frame may be closed on return
function gpuIssue(frame, W, H, targetW, meta) {
  const k = Math.max(1, Math.floor(W / targetW));
  if (!gpu || gpu.W !== W || gpu.H !== H || gpu.k !== k) gpu = gpuInit(W, H, k);
  if (!gpu.free.length) throw new Error("no free pack buffer (collect first)");
  const gl = gpu.gl, pbo = gpu.free.pop();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
  gl.readPixels(0, 0, gpu.ow, gpu.oh, gl.RGBA, gl.UNSIGNED_BYTE, 0);
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.flush();
  const err = gl.getError();
  if (err) { gpu.free.push(pbo); throw new Error("WebGL error 0x" + err.toString(16)); }
  gpu.pending.push({ pbo, fence, meta });
}
function gpuReady() {
  const p = gpu && gpu.pending[0];
  if (!p) return false;
  const st = gpu.gl.clientWaitSync(p.fence, 0, 0);   // a poll: WebGL allows no blocking wait
  return st === gpu.gl.ALREADY_SIGNALED || st === gpu.gl.CONDITION_SATISFIED;
}
async function gpuWaitReady(maxMs) {
  const t0 = performance.now();
  while (gpu && gpu.pending.length && !gpuReady()) {
    if (performance.now() - t0 > maxMs) throw new Error("the GPU did not finish a frame in " + maxMs + " ms");
    await sleep(1);
  }
}
// collect the oldest pending frame (ready, or the caller has waited)
function gpuTake() {
  const gl = gpu.gl, p = gpu.pending.shift();
  gl.deleteSync(p.fence);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p.pbo);
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, gpu.pix);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gpu.free.push(p.pbo);
  const out = new Uint8Array(gpu.ow * gpu.oh), q = gpu.pix;
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = q[j];
  return { w: gpu.ow, h: gpu.oh, data: out, meta: p.meta };
}
function gpuDrop() {   // the GPU path is given up: forget what is in flight (the frames are lost to the ring, as a dropped frame is)
  if (!gpu) return;
  try { for (const p of gpu.pending) { gpu.gl.deleteSync(p.fence); gpu.free.push(p.pbo); } } catch (e) {}
  gpu.pending = [];
}

self.onmessage = async (ev) => {
  const m = ev.data || {};
  if (m.stop) { stopped = true; try { if (reader) await reader.cancel(); } catch (e) {} return; }
  if (m.next) { wanted = true; return; }
  if (!m.readable) return;
  const targetW = m.targetW || 640;
  pull = !!m.pull; wanted = true;
  reader = m.readable.getReader();
  let n = 0, seen = 0, dropped = 0;
  // THE TRIAL: the first frames alternate the two paths (six each) and the
  // cheaper median of the worker's own time per frame is kept — for the GPU
  // path that is the issue plus the collection, the pipelined cost it runs
  // at, not a wait on the GPU (the first field run's trial waited: 13.1 ms
  // against the copy's 14.7, a coin flip for a path that then ran at 4). A
  // forced `how` skips the trial; a path that throws loses.
  const TRIAL = 6;
  let how = (m.how === "gpu" || m.how === "copy") ? m.how : null, trial = null, gpuErrorSent = false, trialN = 0;
  const tGpu = [], tCopy = [];
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : Infinity; };
  // THE QUEUE: frames leave in capture order whichever path they took — a copy
  // frame waits behind a GPU frame still in flight (the trial mixes them).
  const q = [];
  const post = (e) => {
    n++;
    const msg = Object.assign({}, e.meta, { w: e.out.w, h: e.out.h, data: e.out.data.buffer, n, ms: e.ms, how: e.how });
    if (trial) { msg.trial = trial; trial = null; }
    if (gpuDead && !gpuErrorSent) { msg.gpu_error = gpuDead; gpuErrorSent = true; }
    self.postMessage(msg, [e.out.data.buffer]);
  };
  const decide = () => {
    if (how) return;
    if (gpuDead) { how = "copy"; trial = { n: tGpu.length + tCopy.length, gpu_ms: tGpu.length ? med(tGpu) : null, copy_ms: tCopy.length ? med(tCopy) : null }; }
    else if (tGpu.length >= TRIAL && tCopy.length >= TRIAL) { how = med(tGpu) <= med(tCopy) ? "gpu" : "copy"; trial = { n: tGpu.length + tCopy.length, gpu_ms: med(tGpu), copy_ms: med(tCopy) }; }
  };
  // deliver from the head of the queue while the head is ready
  const deliver = () => {
    while (q.length) {
      const e = q[0];
      if (!e.out) {
        if (!gpuReady()) break;
        const tC = performance.now(); e.out = gpuTake(); e.ms = +(e.ms + performance.now() - tC).toFixed(1);
        if (e.trialFrame) { tGpu.push(e.ms); decide(); }
      }
      q.shift(); post(e);
    }
  };
  const giveUpGpu = (err) => {
    gpuDead = String((err && err.message) || err); gpuDrop(); gpu = null; how = "copy";
    for (let i = q.length - 1; i >= 0; i--) if (!q[i].out) q.splice(i, 1);   // the GPU frames in flight are lost, as a dropped frame is
    deliver();
  };
  // THE POLLER: a frame in flight is collected within a few ms of the GPU
  // finishing it, whether or not another camera frame follows — a source that
  // goes quiet (the sight between pulls, the selftest's last paint) must not
  // leave its last frames in the pack buffers until the stream ends.
  let polling = false;
  const poll = () => {
    if (polling) return;
    polling = true;
    (async () => {
      try { while (!stopped && q.some(e => !e.out)) { await sleep(2); deliver(); } }
      catch (err) { giveUpGpu(err); }
      polling = false;
    })();
  };
  try {
    while (!stopped) {
      try { deliver(); if (gpu && !gpu.free.length) { await gpuWaitReady(2000); deliver(); } } catch (err) { giveUpGpu(err); }   // the pool full: the GPU is behind, wait for the oldest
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
        const t = frame.timestamp != null ? frame.timestamp / 1e6 : performance.now() / 1000;
        const meta = { t, fmt: frame.format, src: W + "×" + H, seen, dropped, wall };
        const inTrial = !how;
        const path = how || (gpuDead ? "copy" : (trialN++ % 2 === 0 ? "gpu" : "copy"));
        let e = null;
        if (path === "gpu") {
          try { gpuIssue(frame, W, H, targetW, meta); e = { meta, out: null, ms: +(performance.now() - tA).toFixed(1), how: "gpu", trialFrame: inTrial }; q.push(e); poll(); }
          catch (err) { giveUpGpu(err); }
        }
        if (!e) {
          const out = await copyLuma(frame, W, H, targetW);
          e = { meta, out, ms: +(performance.now() - tA).toFixed(1), how: "copy", trialFrame: inTrial };
          if (inTrial) { tCopy.push(e.ms); decide(); }
          q.push(e);
        }
        deliver();
      } finally { frame.close(); }
    }
    // the end of the stream: collect what is still in flight, in order
    try { while (q.some(e => !e.out)) { await gpuWaitReady(2000); deliver(); } deliver(); } catch (err) {}
  } catch (err) {
    if (!stopped) self.postMessage({ error: String((err && err.message) || err) });
  }
  self.postMessage({ ended: true, n, seen, dropped });
};
