/* gpusample.js — THE SAMPLER ON THE GPU (stage 2 of the GPU pipeline, 2026-12-29).

   The CPU map of a 20 fps window (471 looks, the camera twin, the field
   laptop): the decode spent 10.6 ms a look, 8.0 of it in sample.sampleBoundary
   — five rings × 256 rays × ~35 bilinear taps, a min/max, a smoothed 0.5
   crossing — and everything after the crossing is one-dimensional per ring and
   cheap. So the cut is after the crossing: the GPU hands the CPU contours, not
   pixels.

   Here, in the decode worker, every look of every ring in a window is sampled
   by ONE WebGL2 job per emitter: the window's luma frames go up as a 2D-array
   texture (R8 for camera frames, R32F for the twin's), a job table carries per
   row (one look × one ring) the layer, the ray count N, the sample count S,
   the step, the homography and the radial window, and a fragment per ray
   walks the ray exactly as sampleBoundary does — the same per-angle constants
   (the homography is linear-over-linear along a fixed-angle ray), the same
   taps (geom.bilinear itself: the clamp, the four texels by texelFetch, the
   weights in float — NOT the texture unit's filter, whose 8-bit weights moved
   the sample values by up to a third of a grey level and, on a camera's
   quantized, noisy profiles, flipped the choice between two crossings of
   near-equal slope on a few rays per million; that was the field's beacon
   degradation of 2026-12-29 and the 8-bit twin's max |Δr| 0.06), the same
   min/max, the same 3-tap-smoothed, normalised crossing with the strongest
   slope (both sides take the FIRST of two slopes within 1e-6 of each other,
   and both detect a crossing with a margin of 1e-5 on the 0.5 threshold — a
   blended look's midpoint plateau normalizes to exactly 0.5 on 8-bit frames,
   and a bare >= 0.5 let float64 and float32 part on the last bit and pick
   different edges), the same subpixel refinement — and writes (radius,
   contrast, image row, found).
   One readback per job (RGBA32F); get(gi, ci, annulus) assembles the result
   sampleBoundary would have returned: r (NaN where no edge), found, N, the
   mean contrast, rowMin/rowMax.

   What differs from the CPU: float32 arithmetic (the contours agree to a few
   1e-5 units; the camera's noise is a thousand times that). With
   opts.gpuVerify the pipeline runs the CPU sampler beside this on every look
   and records the disagreement; the bench twin asserts it on float frames
   and, with ?u8=1, on 8-bit frames.

   Without WebGL2 or EXT_color_buffer_float, create() returns { ok: false,
   why } and the pipeline samples on the CPU as before — the suites in-page
   and the file:// standalone never see this module. */
(function (global) {
  "use strict";

  var TAU = Math.PI * 2;
  var SMAX = 256;   // the shader's loop bound; S = max(12, ceil(window / step) + 1) stays far under it at any field scale

  var VS = "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);gl_Position=vec4(p,0.0,1.0);}";
  var FS = [
    "#version 300 es",
    "precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D;",
    "uniform sampler2DArray u_frames;",   // the looks, one per layer
    "uniform sampler2D u_job;",           // RGBA32F, 4 texels a row: (layer, N, S, dr) (H0..H3) (H4..H7) (H8, lo, down, 0)
    "uniform vec2 u_size;",               // the frame's W, H
    "out vec4 o;",
    // geom.bilinear, exactly: the clamp, the four texels, float weights (never the texture unit's 8-bit filter)
    "float tap(float layer, float x, float y) {",
    "  x = clamp(x, 0.0, u_size.x - 1.001); y = clamp(y, 0.0, u_size.y - 1.001);",
    "  float x0f = floor(x), y0f = floor(y), fx = x - x0f, fy = y - y0f;",
    "  int x0 = int(x0f), y0 = int(y0f), L = int(layer + 0.5);",
    "  float v00 = texelFetch(u_frames, ivec3(x0, y0, L), 0).r, v10 = texelFetch(u_frames, ivec3(x0 + 1, y0, L), 0).r;",
    "  float v01 = texelFetch(u_frames, ivec3(x0, y0 + 1, L), 0).r, v11 = texelFetch(u_frames, ivec3(x0 + 1, y0 + 1, L), 0).r;",
    "  return v00 * (1.0 - fx) * (1.0 - fy) + v10 * fx * (1.0 - fy) + v01 * (1.0 - fx) * fy + v11 * fx * fy;",
    "}",
    "void main() {",
    "  int i = int(gl_FragCoord.x), row = int(gl_FragCoord.y);",
    "  vec4 t0 = texelFetch(u_job, ivec2(0, row), 0), t1 = texelFetch(u_job, ivec2(1, row), 0);",
    "  vec4 t2 = texelFetch(u_job, ivec2(2, row), 0), t3 = texelFetch(u_job, ivec2(3, row), 0);",
    "  float layer = t0.x; int N = int(t0.y + 0.5), S = int(t0.z + 0.5); float dr = t0.w;",
    "  float H0 = t1.x, H1 = t1.y, H2 = t1.z, H3 = t1.w, H4 = t2.x, H5 = t2.y, H6 = t2.z, H7 = t2.w, H8 = t3.x, lor = t3.y;",
    "  bool down = t3.z > 0.5;",
    "  if (i >= N) { o = vec4(-1e30, 0.0, 0.0, 0.0); return; }",
    "  float th = " + TAU + " * float(i) / float(N);",
    "  float cx = cos(th), sy = sin(th);",
    "  float ax = H0 * cx + H1 * sy, ay = H3 * cx + H4 * sy, aw = H6 * cx + H7 * sy;",
    "  float nx = lor * ax + H2, ny = lor * ay + H5, w = lor * aw + H8;",
    "  float dnx = ax * dr, dny = ay * dr, dw = aw * dr;",
    // pass 1: the ray's min and max
    "  float lo = 1e30, hi = -1e30, px = nx, py = ny, pw = w;",
    "  for (int s = 0; s < " + SMAX + "; s++) { if (s >= S) break; float iw = 1.0 / pw; float v = tap(layer, px * iw, py * iw); lo = min(lo, v); hi = max(hi, v); px += dnx; py += dny; pw += dw; }",
    "  float contrast = hi - lo;",
    "  if (contrast < 0.03) { o = vec4(-1e30, contrast, 0.0, 0.0); return; }",
    // pass 2: q(s) = ((p[s-1] + 2 p[s] + p[s+1]) / 4 - lo) / (hi - lo), the ends clamped; the crossing with the strongest slope
    "  float inv = 1.0 / contrast;",
    "  px = nx; py = ny; pw = w;",
    "  float pPrev = tap(layer, px / pw, py / pw), pCur = pPrev, pNext = pPrev;",
    "  if (S > 1) { px += dnx; py += dny; pw += dw; pNext = tap(layer, px / pw, py / pw); }",
    "  float qPrev = ((pPrev + 2.0 * pCur + pNext) * 0.25 - lo) * inv;",
    "  int best = -1; float bestSlope = 0.0, q0 = 0.0, q1 = 0.0;",
    "  for (int s2 = 1; s2 < " + SMAX + "; s2++) {",
    "    if (s2 >= S) break;",
    "    pPrev = pCur; pCur = pNext;",
    "    if (s2 + 1 < S) { px += dnx; py += dny; pw += dw; pNext = tap(layer, px / pw, py / pw); } else pNext = pCur;",
    "    float q = ((pPrev + 2.0 * pCur + pNext) * 0.25 - lo) * inv;",
    // the threshold's margin: a blend's midpoint plateau normalizes to exactly 0.5 on 8-bit frames (sample.js, the knife-edge)
    "    bool cross = down ? (qPrev >= 0.5 + 1e-5 && q < 0.5 + 1e-5) : (qPrev < 0.5 - 1e-5 && q >= 0.5 - 1e-5);",
    "    if (cross) { float slope = down ? qPrev - q : q - qPrev; if (slope > bestSlope + 1e-6) { bestSlope = slope; best = s2; q0 = qPrev; q1 = q; } }",
    "    qPrev = q;",
    "  }",
    "  if (best < 0) { o = vec4(-1e30, contrast, 0.0, 0.0); return; }",
    "  float frac = (0.5 - q0) / (q1 - q0);",
    "  float rEdge = lor + (float(best - 1) + frac) * dr;",
    // the edge point's image row (the rolling-shutter hook): applyH(H, rEdge·cx, rEdge·sy).y
    "  float ex = rEdge * cx, ey = rEdge * sy;",
    "  float rowY = (H3 * ex + H4 * ey + H5) / (H6 * ex + H7 * ey + H8);",
    "  o = vec4(rEdge, contrast, rowY, 1.0);",
    "}"
  ].join("\n");

  function PR() { return (typeof module !== "undefined" && module.exports) ? require("./profile.js") : global.OC.profile; }
  function SM() { return (typeof module !== "undefined" && module.exports) ? require("./sample.js") : global.OC.sample; }
  var nowMs = (typeof performance !== "undefined" && performance.now) ? function () { return performance.now(); } : function () { return Date.now(); };

  function create() {
    if (typeof OffscreenCanvas === "undefined") return { ok: false, why: "no OffscreenCanvas" };
    var canvas, gl;
    try { canvas = new OffscreenCanvas(4, 4); gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }); } catch (e) { gl = null; }
    if (!gl) return { ok: false, why: "no WebGL2" };
    if (!gl.getExtension("EXT_color_buffer_float")) return { ok: false, why: "no EXT_color_buffer_float" };
    var floatLinear = !!gl.getExtension("OES_texture_float_linear");   // not needed since the taps went to texelFetch; reported for the record
    var sh = function (type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("gpusample shader: " + gl.getShaderInfoLog(s));
      return s;
    };
    var prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("gpusample program: " + gl.getProgramInfoLog(prog));
    } catch (e) { return { ok: false, why: String((e && e.message) || e) }; }
    gl.useProgram(prog);
    gl.uniform1i(gl.getUniformLocation(prog, "u_frames"), 0);
    gl.uniform1i(gl.getUniformLocation(prog, "u_job"), 1);
    var uSize = gl.getUniformLocation(prog, "u_size");
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
    var maxLayers = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS), maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

    // the frames: one array texture, reallocated when the size, the format or the layer count grows
    var frames = { tex: null, W: 0, H: 0, fmt: null, layers: 0 };
    var jobTex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, jobTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var out = { tex: null, fbo: gl.createFramebuffer(), W: 0, H: 0, buf: null };
    var prepCache = (typeof WeakMap !== "undefined") ? new WeakMap() : null;
    var lost = false;
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; });

    function glErr(where) { var e = gl.getError(); if (e) throw new Error("gpusample WebGL error 0x" + e.toString(16) + " at " + where); }

    // THE FRAMES UP: every look of every group becomes a layer; the layer map rides the prep
    // lookSet (steer mode, 2026-12-30): an object keyed "gi:ci" — only those looks go up and get rows; a chosen set is never cached by its groups
    function prepare(groups, lookSet) {
      if (prepCache && !lookSet) { var hit = prepCache.get(groups); if (hit) return hit; }
      var t0 = nowMs();
      var looks = [], W = 0, H = 0, isFloat = null;
      for (var gi = 0; gi < groups.length; gi++) for (var ci = 0; ci < groups[gi].imgs.length; ci++) {
        var img = groups[gi].imgs[ci];
        if (!img || !img.data) continue;
        if (lookSet && !lookSet[gi + ":" + ci]) continue;
        if (!W) { W = img.w; H = img.h; isFloat = !(img.data instanceof Uint8Array); }
        if (img.w !== W || img.h !== H || (!(img.data instanceof Uint8Array)) !== isFloat) throw new Error("mixed frame shapes in one window");
        looks.push({ gi: gi, ci: ci, img: img });
      }
      if (!looks.length) throw new Error("no looks");
      if (looks.length > maxLayers) throw new Error("more looks than array layers (" + looks.length + " > " + maxLayers + ")");
      var fmt = isFloat ? gl.R32F : gl.R8, type = isFloat ? gl.FLOAT : gl.UNSIGNED_BYTE;
      gl.activeTexture(gl.TEXTURE0);
      if (!frames.tex || frames.W !== W || frames.H !== H || frames.fmt !== fmt || frames.layers < looks.length) {
        if (frames.tex) gl.deleteTexture(frames.tex);
        frames.tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, frames.tex);
        var layers = Math.min(maxLayers, Math.max(looks.length, Math.ceil(looks.length / 64) * 64));
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, fmt, W, H, layers);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);   // texelFetch: the filter is never used
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        frames.W = W; frames.H = H; frames.fmt = fmt; frames.layers = layers;
        glErr("texStorage3D");
      } else gl.bindTexture(gl.TEXTURE_2D_ARRAY, frames.tex);
      var layerOf = {};
      for (var L = 0; L < looks.length; L++) {
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, L, W, H, 1, gl.RED, type, looks[L].img.data);
        layerOf[looks[L].gi + ":" + looks[L].ci] = L;
      }
      glErr("texSubImage3D");
      var prep = { W: W, H: H, looks: looks.length, layerOf: layerOf, upload_ms: +(nowMs() - t0).toFixed(1), bytes: looks.length * W * H * (isFloat ? 4 : 1) };
      if (prepCache && !lookSet) prepCache.set(groups, prep);
      return prep;
    }

    // THE JOB: one emitter's homographies, its rings, its ray counts → every contour of the window
    function run(groups, Hs, chans, sampOptsFor, lookSet) {
      if (lost) throw new Error("WebGL context lost");
      var prep = prepare(groups, lookSet);
      var sample = SM(), profile = PR();
      var t0 = nowMs();
      var rings = [];
      for (var ai = 0; ai < chans.length; ai++) {
        var a = chans[ai], so = sampOptsFor ? sampOptsFor(a) : null, win = profile.sampleWindow(a);
        rings.push({ a: a, N: (so && so.N) || 256, scalePx: so && so.scalePx, lo: win.lo, hi: win.hi, down: a.crossing === "down" });
      }
      var Nmax = 0; for (var r0 = 0; r0 < rings.length; r0++) Nmax = Math.max(Nmax, rings[r0].N);
      // rows: look-major, ring-minor; the per-look scale sets the step and the sample count as sampleBoundary does
      var lookKeys = Object.keys(prep.layerOf), nLooks = lookKeys.length, nAnn = rings.length, rows = nLooks * nAnn;
      if (Nmax > maxTex || rows > maxTex) throw new Error("job too large for a texture (" + Nmax + "×" + rows + ")");
      var table = new Float32Array(rows * 16), rowOf = {};
      var scaleCache = {};
      for (var li = 0; li < nLooks; li++) {
        var key = lookKeys[li], gi = +key.split(":")[0], layer = prep.layerOf[key];
        var Hg = Hs[gi];
        if (!Hg) continue;
        var sc = scaleCache[gi]; if (sc === undefined) { sc = sample.unitScale(Hg); scaleCache[gi] = sc; }
        for (var ri = 0; ri < nAnn; ri++) {
          var rg = rings[ri], row = li * nAnn + ri, scalePx = rg.scalePx || sc;
          var dr = Math.max(0.35 / scalePx, (rg.hi - rg.lo) / 240);
          var S = Math.max(12, Math.ceil((rg.hi - rg.lo) / dr) + 1);
          if (S > SMAX) throw new Error("S " + S + " over the shader's bound");
          var o = row * 16;
          table[o] = layer; table[o + 1] = rg.N; table[o + 2] = S; table[o + 3] = dr;
          table[o + 4] = Hg[0]; table[o + 5] = Hg[1]; table[o + 6] = Hg[2]; table[o + 7] = Hg[3];
          table[o + 8] = Hg[4]; table[o + 9] = Hg[5]; table[o + 10] = Hg[6]; table[o + 11] = Hg[7];
          table[o + 12] = Hg[8]; table[o + 13] = rg.lo; table[o + 14] = rg.down ? 1 : 0; table[o + 15] = 0;
          rowOf[key + ":" + ri] = row;
        }
      }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, jobTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, rows, 0, gl.RGBA, gl.FLOAT, table);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, frames.tex);
      // the output: RGBA32F, Nmax × rows, reallocated when it grows
      if (!out.tex || out.W < Nmax || out.H < rows) {
        if (out.tex) gl.deleteTexture(out.tex);
        out.tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, out.tex);
        out.W = Math.max(Nmax, out.W); out.H = Math.max(rows, out.H);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, out.W, out.H);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out.tex, 0);
        var st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error("gpusample framebuffer incomplete 0x" + st.toString(16));
        out.buf = new Float32Array(out.W * out.H * 4);
        gl.activeTexture(gl.TEXTURE0);
      } else gl.bindFramebuffer(gl.FRAMEBUFFER, out.fbo);
      gl.useProgram(prog);
      gl.uniform2f(uSize, prep.W, prep.H);
      gl.viewport(0, 0, Nmax, rows);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      var t1 = nowMs();
      gl.readPixels(0, 0, Nmax, rows, gl.RGBA, gl.FLOAT, out.buf);
      glErr("readPixels");
      var t2 = nowMs();
      var W = Nmax;   // readPixels packs its rows tightly at the read width (PACK_ROW_LENGTH 0), whatever the texture's allocated width
      var stats = { looks: nLooks, rings: nAnn, rows: rows, nmax: Nmax, upload_ms: prep.upload_ms, run_ms: +(t1 - t0).toFixed(1), read_ms: +(t2 - t1).toFixed(1), bytes_up: prep.bytes, bytes_down: Nmax * rows * 16 };
      var buf = out.buf, cache = {};
      var get = function (gi2, ci2, a2) {
        var ri2 = -1; for (var k = 0; k < rings.length; k++) if (rings[k].a === a2) { ri2 = k; break; }
        if (ri2 < 0) return null;
        var rk = gi2 + ":" + ci2 + ":" + ri2, row2 = rowOf[rk];
        if (row2 === undefined) return null;
        if (cache[rk]) return cache[rk];
        var N = rings[ri2].N, r = new Float64Array(N), found = 0, cs = 0, rowMin = Infinity, rowMax = -Infinity, base = row2 * W * 4;
        for (var i = 0; i < N; i++) {
          var p = base + i * 4, ok = buf[p + 3] > 0.5;
          cs += buf[p + 1];
          if (ok) { r[i] = buf[p]; found++; var ry = buf[p + 2]; if (ry < rowMin) rowMin = ry; if (ry > rowMax) rowMax = ry; }
          else r[i] = NaN;
        }
        var res = { r: r, found: found, N: N, contrast: cs / N, rowMin: rowMin, rowMax: rowMax, gpu: true };
        cache[rk] = res;
        return res;
      };
      return { get: get, stats: stats };
    }

    return { ok: true, why: null, floatLinear: floatLinear, maxLayers: maxLayers, run: run, prepare: prepare };
  }

  var api = { create: create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { global.OC = global.OC || {}; global.OC.gpusample = api; }
})(typeof self !== "undefined" ? self : this);
