# Testing

The tests are pages. They run in a browser against `serve.py` and post their
verdicts to `harness/results/`. Run the suites after any change to `src/`, and
run the checks below before any commit.

Start the server first (`python serve.py 8126`), and keep the tab that runs a
test **in the foreground**. Browsers throttle background tabs: a suite that
takes four minutes in front can take forty behind another tab, and its timing
assertions can fail.

## The suite pages

| page | results file | covers | cases | time in front |
|---|---|---|---|---|
| `test.html` | `v2.json` | the v2 core: registration, the degradation ladder, the tear defense, payload framing, the TH harvest family (the phase ledger TH12, elimination by lock group TH13) | 59 | ~4 min |
| `test-v3.html` | `v3.json` | conic correction (T21), the v3 emitter and decoder core (T22), tiling (T23), the look triage's beat (T40) | 43 | ~9 min |
| `test-saddle.html` | `saddle.json` | quadrant marks, saddle registration, the 30° and 45° tilt referees, the tracker, the three-marks-and-centre lock, the keyed corner and the centre as a fifth point (T24) | 10 | ~2 min |
| `test-beacon.html` | `beacon.json` | the beacon, chunked framing, the rotor, the lease, per-tile variants, the overlay (T22e0 … T22ov; the retired trials' cases left with their codes, 2026-12-28), the identity on the data rings — header B, the identity bank, the a5aa plate (T22hb), one identity bank for an array's tiles and the carried state per tile (T22hc), the dense fountain (T22hd), a tile judged before the array's seal joins it in the same window (T22he); the page was `test-v3-dring.html` until 2027-01-01 | 14 | ~13 min |
| `test-track.html` | `track.json` | the continuous receiver: the track, conviction, the coalition peel, the committed specimen, streams, lease pricing, the scheduler, sources, the partial lock, the keyed plate and its mirrored capture through the pipeline, the frame clock on an emulated camera and its walk on a crafted sequence, the identity across windows on an a5aa plate (TR1–TR18) | 18 | ~3 min |

Case counts are as of the last certification (2026-12-31); the pages are the
source of truth.

To run a suite, open its page. The tab title shows live progress, such as
`v3 19P — T22h: …`. The page posts:

- `<results>-progress.json` after every case: a heartbeat, so a quiet run can
  be told apart from a frozen one from the file system.
- `<results>.json` when it finishes, then a final progress post with
  `done: true`. Read the results only after `done: true` appears.

`?only=<prefix>[,<prefix>…]` runs the matching cases only (for example
`test-beacon.html?only=T22z`). A filtered run posts to
`<results>-partial.json` and titles itself `PARTIAL`; it never counts as
certification. The suite pages refuse to run from `file://`.

## Synthetic twins

A **twin** renders the emission inside the receive page and feeds the frames to
the real harvest driver: the same scheduler, track, streams, lease, and peel
that a camera clip gets. It certifies the receiver with no camera and no video.

`harness/receive.html?synth=<code>&loop=<seconds>` starts one. Parameters:

| parameter | meaning |
|---|---|
| `synth` | the plate code, or a comma list with one code per tile (for example `a42q,a42k`) |
| `loop` | loop length in seconds (default 180, minimum 30) |
| `msg` | the payload text, URL-encoded (default: a fixed quotation) |
| `tiling` | number of tiles (default: the length of the `synth` list) |
| `prof` | `v3` (default) or `v3hr` |
| `quad` | `0` removes the quadrant corners (default: on) |
| `minwin`, `maxwin` | window floor and ceiling in seconds (defaults 8 and 12) |
| `poison` | `w0-w1`: the cure fixture — see below |
| `poisonscale` | the false solve's scale for `poison` (default 1/3) |
| `live` | `1`: the live twin — frames become available on the wall clock |
| `retain` | the live twin's retention in seconds (default 30, the camera path's ring buffer): frames older than this are forgotten |
| `take` | a take id to record in the log (the take console sets it) |
| `return` | `runner`: go back to `runner.html` when finished |

Every twin posts its harvest log and store like a camera harvest
(`field-<stamp>.json`, `store-<stamp>.json`) and a verdict:

| verdict file | written by |
|---|---|
| `synth-harvest.json` | every twin (last write wins) |
| `synth-harvest-<code>.json` | clean twins: the per-configuration baseline (commas are dropped from the name) |
| `synth-cure-<code>.json` | poisoned twins; they never overwrite a baseline |
| `synth-live-<code>.json` | live twins |

A clean twin asserts four things: the driver finished, a context bound (or a
carried store completed without decoding), the peel completed and validated,
and the decoded text matches the emitted text byte for byte.

### Trajectory parity

A change that should not alter the receiver's behavior must reproduce the
reference twins **exactly**: the same window boundaries, the same droplets
added per window, the same seeks per window, the same content key, and the same
decoded text. That is the strongest check a receiver refactor can pass, and it
is how the continuous receiver's three phases were certified. The references:

| twin | windows (start–end s: droplets added, seeks) | content key | notes |
|---|---|---|---|
| `?synth=a42qx&loop=180` | to be baselined on the keyed plate (the a42k reference of 2026-09-03 left with its code, 2026-12-28) | — | — |
| `?synth=a42qx&loop=180&msg=…` (below) | to be baselined (the a42c reference left with its code) | — | — |
| `?synth=a42q,a42k&loop=180` | 0–10: 88 · 9.2–17.3: 72 · 16.5–24.7: 74 | `24:105:210:142` | both tiles bind in window 2 (tags `bb59`, `8868`); 105/105 blocks |

The second reference message contains the bytes `0x1C` and `0x1D`; its `msg` is:

```
The%20electric%20light%20escapes%20attention%20as%20a%20communication%20medium%20just%20because%20it%20has%20no%20%1Ccontent.%1D%20And%20this%20makes%20it%20an%20invaluable%20instance%20of%20how%20people%20fail%20to%20study%20media%20at%20all.
```

Compare the per-window seeks, which must match exactly. A run's total seek
count also includes the prefetch that the early exit cancels (about 300 frames
here, varying by a few tens with timing), so the totals can differ.

### The cure fixture

`?synth=a42q&loop=60&poison=2-3&msg=<text>` injects a false registration into
windows 2 and 3: a one-third-scale solve on the ring-fit path, with every
droplet's bytes corrupted. The receiver must convict the false hypothesis,
exclude its epochs, re-decode the two spans under the track's pose, and
validate the peel. Use a payload long enough that the honest windows alone
cannot complete it: the certified run uses the sentence
`The intake is the hole, not the validation. ` eight times followed by
`Phase A closes it.` (370 characters, K = 188). The fixture adds three
assertions to the clean four; all seven must pass.

### The live twin

`?synth=a42qx&loop=60&live=1` gates the synthetic frames on the wall clock, so
the scheduler must wait for frames the way it waits for a camera, and forgets
frames older than 30 s the way the camera path's ring buffer does. It adds
three assertions: the source and the scheduler ran live, the driver waited at
least once, and the run ended by early exit rather than dead air.

The live twin runs in real time, so the machine matters. A receiver that
decodes slower than real time falls behind the clock, skips the stretches the
buffer forgot (`skip` events in the log; `skipped_s` in the verdict), and needs
a loop long enough to reach the peel on what remains: on a laptop decoding at a
third of real time, `loop=60` ends with the source exhausted, `loop=180`
passes. A laptop on battery may run at half its clock; plug it in for a twin or
a take.

### The bench twin

`receive.html?bench=1&synth=a42q&selftest=1` runs the bench
([field-workflow.md](field-workflow.md), "The bench") on the synthetic live
source instead of a camera: one trial through the bench's trial loop, with an
overlay on the profile (the code's beacon amplitudes scaled by 0.9). It asserts
that one row came out, that the trial ended by early exit with the payload
validated byte for byte, that time to lock and time to payload were measured,
that the overlay reached the profile the twin rendered without a knob
quantizing it, that per-ring SNR was summarized, and that the trial's log
carries the bench record and the beacon's bank state (the seal's window, or the indices in hand), and that the rings were sampled on the GPU in the decode worker (or the receipt says why not). With `&gpuverify=1` the CPU sampler runs beside the GPU on every look and the twin asserts they agree (max |Δr| under 0.01 units, found differing on under 0.5 % of rays); `&gpu=0` samples on the CPU. It posts `bench-selftest.json`. `&loop=`, `&cap=`,
`&trials=`, `&overlay=<json>` and `&msg=` override the defaults.

## Page selftests

The field pages check themselves when opened with `?selftest=1` and post
`<page>-selftest.json`:

| page | checks |
|---|---|
| `registry.html?selftest=1` | ingestion of the posted logs, metric extraction, settings parsing, goodput (4) |
| `take.html?selftest=1` | the card's canonical settings string and its URLs (6) |
| `orders.html?selftest=1` | the ticket matcher and completion logic, bench logs as a ticket's evidence, the queue's settle and knife-edge tickets (10) |
| `receive.html?bench=1&shottest=1` | the bench's shot bar: each kind of preset sets its knobs and reads back as itself, a moved knob turns a shot to custom, the parity oracle preset sets the flag and its box, save and delete, the summary (12); posts `shot-selftest.json` |
| `receive.html?bench=1&tickettest=1` | the queue's tickets in the bench: the shot reaches the knobs, the run is labelled, the checklist gates Run until ticked, the page's checks read each page's build date (one date or `{ receiver, plate }`) and the parity oracle's state, a capture preset moves the diag and oracle boxes (14); posts `ticket-selftest.json` |
| `emit.html?settings=<string>&selftest=1` | the profile validates as armed, and the settings string round-trips exactly (2) |
| `emit.html?bench=1&selftest=1` | the plate window: an arm over the bench channel emits with the overlay in the profile and in its reported digest, the look applies, the state reports the window's zoom and whether the plate fits, the pacer advances by counted refreshes with no frame short of its hold, stop stops, a re-arm without an overlay restores the code's preset, a 20 fps overlay drives the pacer and the loop's frame count, and an overlay that breaks the profile is refused with the validator's reason (11); posts `emit-bench-selftest.json` |
| `receive.html?bench=1&grabtest=1` | the camera grabber on a synthetic 1080p60 canvas stream: 640×360 luma frames at the stream's rate, increasing timestamps, a painted gray at its luma, the worker path where the browser has it, the worker's trial of its two paths, a static parity frame against the same reduction computed from the canvas, then a second pass forcing the GPU path through its pipelined readback (11 where the worker has WebGL2); posts `grab-selftest.json` |
| `align.html?selftest=1` | the sight on synthetic 1080p scenes downscaled as the grab would: a plate off-centre locks on saddles with its centre, fiducial, keystone and roll read back, the camera moves named, and the safe box's centring to spare read; four covered corner marks fall to rings with the marks named; one covered mark holds a lock on three marks and the centre, names the mark, and tracks; a plate at the frame's edge is not a full saddle lock and its edge marks are flagged; a rolled plate reads its roll; a blurred plate reads lower sharpness; the centre target joins the solve as a fifth point; the keyed plate (a42qx) reads roll in full with the key mark's image corner named, turned a quarter reads roll 90, mirrored reads MIRRORED, and its partial lock labels by the key with the key read or covered; the live loop on a canvas stream keeps up with the camera's clock under a drag of a third of a second per analysis with the worker dropping unasked frames, then locks on most frames with the tracker carrying frames between searches, a reading at least every 90 ms and the overlay under 120 ms behind the camera; the heartbeat posts (23); posts `align-selftest.json` |

The registry and order window need the server, and a few seconds to post. The
runner takes a `results` field on a suite job when a lane posts under a name
that is not its page's default (`"page": "emit", "params": "bench=1&selftest=1",
"results": "emit-bench-selftest"`).

## The runner

`harness/runner.html` runs jobs that a script or an agent writes to
`harness/jobs/next.json`, so tests can be driven without anyone clicking. Keep
it open in a foreground tab. It polls every 2 s and runs the job whenever its
`id` differs from the last job it ran.

```json
{ "id": "cert-v3-1", "kind": "suite", "page": "test-v3", "only": "T22z", "note": "optional" }
{ "id": "twin-a42q-1", "kind": "suite", "page": "receive", "params": "synth=a42q&loop=60" }
{ "id": "probe-1", "kind": "eval", "code": "return OC.fountain.geom(OC.profile.profileV3());" }
```

- A **suite** job navigates the runner tab to `<page>.html`, which returns when
  it has posted; `only` and `params` are passed through. Selftest pages get
  `selftest=1` automatically.
- An **eval** job runs `code` as the body of an async function with `OC` in
  scope. It has the same privileges as any page in the repository.
- Each job's result is written to `harness/results/job-<id>.json` (the id is
  cut to 30 characters), and the runner's heartbeat to
  `harness/results/runner-status.json`.
- After adding a script to `runner.html`, reload the runner with an eval job:
  `setTimeout(() => location.reload(), 400); return { reloading: true };`

`harness/jobs/` is not committed.

## Fixtures

`harness/fixtures/` holds committed evidence the suites replay:
`field-20260901003751.json` and `store-20260901003751.json`, the 2026-09-01
range take whose false one-third-scale registration banked 127 poisoned
droplets. TR5 replays it through the track and must convict exactly those
epochs. Field clips themselves are never committed.

## Before a commit

- **Any change to `src/`**: all five suite pages green, unfiltered.
- **A change to the receiver** (`harvest.js`, `track.js`, `stream.js`,
  `schedule.js`, `source.js`, or the harvest driver in `receive.html`): the
  reference twins at exact trajectory parity, the cure fixture, and the live
  twin.
- **A change to a field page** (`registry.html`, `take.html`, `orders.html`,
  `emit.html`): that page's selftest.
- **A change to the bench** (the bench block in `receive.html`, the plate
  window block in `emit.html`, `applyOverlay` in `profile.js`): the plate
  window's selftest and the bench twin.
- **Any change to `src/`, `receive.html` or a harness script it inlines**:
  rebuild the single-file receiver with `python build_standalone.py`, after
  the last edit; `python build_standalone.py --check` says whether the
  committed file is current (exit 1 when stale).
