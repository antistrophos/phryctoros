/* worker.js — the decode off the UI thread (the v3.1 obligation the first
   6-up field session forced: every decode stage was synchronous on the main
   thread, so the page froze for each window and painted only at boundaries).
   decodeSequence itself is untouched and stays synchronous — it just runs
   HERE. Frames arrive as transferred ArrayBuffers (zero-copy); results are
   plain JSON-safe objects (droplets travel as hex, buffers never return).
   The suite still calls the pipeline in-page; only receive.html routes
   through this file, with an in-thread fallback where workers can't load
   (the file:// standalone). */
importScripts(
  "../src/prng.js", "../src/dtrig.js", "../src/geom.js", "../src/flicker.js",
  "../src/profile.js", "../src/emission.js", "../src/register.js",
  "../src/plate.js", "../src/saddle.js", "../src/sample.js", "../src/gpusample.js", "../src/conic.js",
  "../src/transform.js", "../src/separate.js", "../src/rowtime.js",
  "../src/demap.js", "../src/fountain.js", "../src/harvest.js",
  "../src/ser.js", "../src/degrade.js", "../src/pipeline.js"
);

// THE SAMPLER ON THE GPU (stage 2 of the GPU pipeline, 2026-12-29): one WebGL2
// sampler for the worker's life, handed to every decode as opts.gpu; the page
// sends gpu: false (?gpu=0) to sample on the CPU. Without WebGL2 the sampler
// reports why and the pipeline samples on the CPU as before.
var gpuSampler = null, gpuTried = false;
function gpuSamplerFor(opts) {
  if (opts && opts.gpu === false) return undefined;
  if (!gpuTried) {
    gpuTried = true;
    try { gpuSampler = (OC.gpusample && OC.gpusample.create) ? OC.gpusample.create() : { ok: false, why: "no gpusample module" }; }
    catch (err) { gpuSampler = { ok: false, why: String((err && err.message) || err) }; }
  }
  return gpuSampler || undefined;
}

onmessage = function (e) {
  var m = e.data;
  try {
    var frames = m.frames.map(function (fr) {
      return {
        f: fr.f,
        t: fr.t,   // the look's camera time: the frame clock reads it (pipeline.js frameClock)
        img: { w: fr.w, h: fr.h, norm: fr.norm,
               data: fr.u8 ? new Uint8Array(fr.buf) : new Float32Array(fr.buf) }
      };
    });
    var opts = Object.assign({}, m.opts || {}, { gpu: gpuSamplerFor(m.opts) });
    var res = m.auto
      ? OC.pipeline.decodeV3Auto(frames, opts)
      : OC.pipeline.decodeSequence(frames, m.profile, opts);
    postMessage({ id: m.id, result: res });
  } catch (err) {
    postMessage({ id: m.id, error: String((err && err.stack) || err) });
  }
};
