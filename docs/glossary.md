# Glossary

The project's vocabulary in plain words, with the place each term lives: a
page in `harness/`, a module in `src/`, or a section of another document. The
short IDs the code's comments cite (C1–C11, F1–F12) are defined in
[architecture.md](architecture.md#reference-ids); the dated decisions are in
[decisions.md](decisions.md).

- **a5aa** — the plate family of December 2026 with no beacon: a42qx's plate
  with the identity on the data rings as header B and a fifth data ring in
  the beacon's band. `dring=a5aa` in a settings string. *(architecture: header
  B; `src/profile.js`, `applyDring`)*
- **analysis width** — the width, 640 pixels, that every captured frame is
  reduced to before registration and decoding. The sight and the receiver
  share it, so their numbers compare. *(`src/register.js`, `ANALYSIS_W`)*
- **array** — several plates on one screen (2-up, 6-up). The tiles share
  geometry and symbol clock; each tile has its own droplet seed and may have
  its own beacon code. *(architecture: the emission; `tiling=` in a settings
  string)*
- **bank** (the beacon bank) — the receiver's collection of the envelope's
  five chunk indices, kept across windows until all five are in hand and the
  envelope's CRC16 checks. *(`src/harvest.js`; the bench's beacon column)*
- **bank hold** — after the payload completes, the harvest keeps taking
  windows while the bank is still gaining indices. The bank is stale after
  three envelope cycles without a new index, and the hold is capped at twice
  that. *(the receiver's "bank hold" field; decisions: the bank hold)*
- **beacon** — in the a42q family, the control ring: the ring that carries the
  envelope as a stream of chunks instead of data droplets, on band A's inner
  edge with four phase steps and two frames per symbol, whose phases also gave
  the frame clock its reference. Earlier documents call it the D-ring. The a5aa
  family carries no beacon ring: its identity rides every data ring's headers
  and the receiver assembles it across the rings ([beacon.md](beacon.md); see
  header A, header B and identity bank). *(architecture: beacon; `src/plate.js`)*
- **beat** — the display's lattice of frame changes at the panel's refresh
  period, fitted from the clock's straddling looks and carried into the next
  window as one lattice in runs, each run shifted by whole refreshes at a
  plate stall. The look triage reads every look's place in it.
  *(`src/pipeline.js`, `beatFit`; decisions: the beat in runs)*
- **bench** — the receive page opened with `?bench=1`: one window shows the
  plate, the bench window films it with the camera and decodes, and every
  trial lands as a row. *(`harness/receive.html?bench=1`; field-workflow: the
  bench)*
- **blend** (a blended look) — a camera look that caught the display between
  two frames, so its pixels mix both: the exposure straddled a frame change,
  or the panel had not finished settling. *(architecture: the decode
  pipeline, step 1)*
- **block** — one fixed-size piece of the framed payload; the payload has K
  blocks. *(architecture: the wire)*
- **carousel** — one ring's droplet sequence, sized to fill the loop (at least
  2K+12 slots) and repeated with it. *(`src/fountain.js`)*
- **checklist** — the manual steps a ticket lists, which no page can set: the
  camera body's mode and shutter, the tripod, the windows' arrangement. The
  bench waits for every box before Run. *(field-workflow: tickets and the
  checklist)*
- **chunk** — one unit of the beacon's stream: a tag chunk (the envelope's
  CRC16) or a data chunk (an index and four envelope bytes), each with its own
  CRC8. *(architecture: chunked framing)*
- **clock ring** — on a plate without a beacon, the data ring the frame clock
  walks in a window. a5aa names two clocking rings, a0 and a4; the clock picks
  one per window from the previous window's lock and signal (a0 by default)
  and walks the other in shadow. *(architecture: header B; `src/pipeline.js`,
  `frameClock`; decisions: the clock's pick)*
- **constellation** — the registration points a pose is solved from: the four
  corner marks and the centre target. In a ring's description, the symbol
  alphabet. *(`src/register.js`, `src/saddle.js`)*
- **content key** — the key a droplet ledger is filed under: the droplet size,
  K, the payload's length and its CRC16. The same content pools across
  sessions and clips. *(architecture: content key)*
- **conviction** — the judgement that a registration hypothesis is false,
  because its scale breaks from the clip's consensus. Its droplets are
  excluded from the trusted peel, never deleted. *(architecture: the receiver)*
- **D-ring** — the beacon ring's earlier name, from the summer of 2026, when
  the control channel took a data ring's shape and place. The name survives only
  as the settings key `dring=<code>`, which names the plate code (see plate
  code). *(`src/profile.js`, `applyDring`)*
- **droplet** — one unit of the fountain code: the XOR of a seeded subset of
  the blocks, with a CRC8 that also binds its slot number. *(architecture: the
  wire)*
- **emitter** — one plate on a screen; an array shows several.
  *(`harness/emit.html`)*
- **envelope** — the beacon's 20-byte description of the emission: version,
  family, flags, session id, K, length, payload CRC16, capability, freeze,
  loop length, tiling, tile index, grid, and its own CRC16, the tag.
  *(architecture: beacon)*
- **envelope cycle** — one pass of the beacon's 50-byte chunk stream at one
  rotor step: 13.3 s at 30 fps emission and 20 s at 20 fps for the working
  configuration; the rotor's full period is four cycles, 200 bytes.
  Beacon-priced rules count in it. *(architecture: time pricing)*
- **epoch** — the window and registration hypothesis a droplet was read under;
  every banked droplet carries one. *(`src/track.js`)*
- **erasure** — a symbol the decoder declines to guess. An erasure is worth
  about twice as much to the decoder as an error (F7). *(`src/demap.js`)*
- **exit** — how a harvest ends: early exit (the payload validated), exhausted
  (nothing left to decode), dead clip, or dead air (30 s of decoded media
  with nothing locking). *(`src/schedule.js`)*
- **F** (frames per symbol) — the number of emission frames one symbol spans.
  Pacing sets it per ring so that every ring's droplets last the same time.
  *(architecture: the emission)*
- **fiducial** — the unit of plate length. In v3 the flat outer circle
  defines it, so every geometry is independent of the camera's scale (F4).
  The sight reports the fiducial's size in pixels, which is the plate's size
  in the frame. *(architecture: the emission; field-workflow: the sight)*
- **fountain code** — the payload's coding: droplets are random subsets of the
  blocks, and any large enough set of droplets, from any part of the loop,
  rebuilds the payload. *(`src/fountain.js`)* On a5aa since 2027-01-01 the droplets are dense: most mix about half the blocks, so the peel closes near K.
- **frame clock** — the step that regroups a camera's looks into the frames
  the display showed, read from the beacon ring's own phases, before any ring
  is decoded. *(`src/pipeline.js`, `frameClock`; F10)*
- **frame pacer** — the emitter's advance of its frame index by counted
  display refreshes, so no frame reaches the screen for less than its hold.
  *(`harness/emit.html`)*
- **freeze 0** — the emission rotates from its first frame, with no countdown
  and no QR. *(decisions: freeze 0)*
- **gap** — a frame the frame clock numbered but had no clean look for: the
  display showed it and the camera caught it blended, or not at all, or the
  display never showed it, holding the frame before for two slots (the plate's
  compositor under load, 2026-12-31).
  *(architecture: the decode pipeline, step 1)*
- **grace, coasting, bound, clipped** — the lease's four states for an
  emitter's identity: bound while its tag is seen, coasting while only data
  locks hold, in grace when nothing locks, clipped when grace expires.
  *(architecture: store and lease)*
- **handedness** — whether the capture is mirrored. A keyed plate declares its
  own, and the receiver flips a mirrored capture before decoding (C9).
  *(architecture: the plate)*
- **harmonics** — the sinusoidal components of a ring's edge shape. Their
  phases carry the symbols; the first harmonic guides registration but never
  enters the phase estimate (F5b). *(`src/transform.js`, `src/separate.js`)*
- **harvest** — the receiver's decode run over a clip or a live camera: it
  plans windows, pools droplets, and stops when the payload validates.
  *(`src/harvest.js`)*
- **header A, header B** — the header droplets of a ring's carousel. Header A,
  every eighth slot, carries the magic byte and K. Header B, on a plate that
  declares it, sits four slots after each ring's header A and carries either
  the wire's CRC16 or the low half of the session id, the kinds alternating
  in time across the rings; its kind is bound into the droplet's CRC8.
  *(architecture: header B; `src/fountain.js`)*
- **hold** (the plate's hold) — the number of display refreshes each emission
  frame stays on the glass: two at 30 fps on a 60 Hz panel, three at 20 fps.
  *(the plate's health record; field-workflow: the bench)*
- **hypothesis** (registration) — one candidate pose trajectory in the track.
  A jump in scale starts a new one rather than moving the old.
  *(`src/track.js`)*
- **identity bank** — on an a5aa plate, the lease's tally of header sightings
  per emitter across windows: K, the fingerprint and the session, each
  confirmed by two distinct (ring, slot) droplets; it seals when all three
  are confirmed, and the lease binds on the seal. *(`src/harvest.js`; the
  bench's beacon column on an a5aa plate)* Since 2027-01-01 the tiles of one array share one bank, a read being distinct by ring, slot and tile seed.
- **identity tag** — on an a5aa plate, the CRC16 over the session, K and the
  fingerprint: the lease context's key, as the envelope's tag is on a beacon
  plate. *(`src/fountain.js`, `identityTag`)*
- **K** — the number of blocks in the framed payload, at most 200.
  *(architecture: the wire)*
- **keyed plate** — `a42qx` or `a44qx`: the upper-left corner mark is turned
  an eighth, so the four marks are no longer alike under a quarter turn or a
  mirror, and registration reads the plate's orientation in full.
  *(architecture: the plate; decisions: the keyed corner)*
- **knife-edge** — the hazard at the ring sampler's crossing threshold: on
  8-bit frames a blended look's midpoint plateau normalises to exactly one
  half, and two arithmetics can choose different ramps. Both samplers carry a
  margin there. *(`src/sample.js`, `src/gpusample.js`; decisions: the
  knife-edge)*
- **lattice pacer** — the emitter's pacing since 2026-12-30: the frame index
  follows the display's refresh count, so a stall skips the frames whose
  refreshes have passed and the display's grid holds across it; `?pace=hold`
  keeps the earlier pacer. *(`harness/emit.html`; decisions: the beat in runs,
  and the lattice pacer)*
- **lease** — the identity layer: contexts keyed by the emission's tag over
  ledgers keyed by content, with the four hold states. *(architecture: store
  and lease)*
- **ledger** — the droplets held for one content key. *(`src/harvest.js`)*
- **liar** — a droplet that is wrong but passed its CRC8: by chance, or
  because a false lock banked garbage at plausible slots. The peel convicts
  liars by elimination. *(architecture: the phase ledger)*
- **live slide** — on a live source, how much fresh media each harvest window
  takes past the last: the floor less the droplet seam by default since
  2026-12-31, so each frame is decoded once; 0 for the newest window at every
  decode, the former sliding window. *(the harness panel; `slide=`)*
- **lock** — a ring's alignment accepted by the CRC scan: the lag at which its
  droplets pass. A lock alone in its window is judged against the clip's loop
  phase before it banks. *(architecture: the phase ledger)*
- **look** — one camera frame's view of the plate, as distinct from an
  emission frame: at 60 fps over a 20 fps emission there are three looks of
  every frame. *(architecture: the decode pipeline, step 1)*
- **look triage** — the receiver's choice of which camera looks to sample:
  in steer mode the picks (one clean look per displayed frame under the
  carried beat) first, the rest where the clock's verdict disagrees; in
  shadow mode the plan is computed and steers nothing; `?triage=0` turns it
  off. Steer is the default. *(`src/pipeline.js`; decisions: the look triage)*
- **loop** — the emission's repeat period in seconds; the carousels are sized
  to it. *(`loop=` in a settings string)*
- **M** — the number of phase steps in a ring's symbol alphabet: 4, 8, 16 or
  32. *(architecture: the emission)*
- **order window** — the page that shows the capture queue against the posted
  evidence; its top card is the next capture to take.
  *(`harness/orders.html`; field-workflow §1)*
- **overlay** — on the bench, a small JSON of profile fields that override the
  plate's preset for a trial, applied on both sides. `{"frame_rate_hz": 20}`
  is how the 20 fps emission runs today. *(field-workflow: the bench)*
- **pacing** — each ring's frames per symbol set so that every ring's droplets
  last the same time; the v3.1 standard since 2026-08-23. *(architecture: the
  emission)*
- **parity oracle** — the CPU sampler run beside the GPU sampler on every
  look, with their disagreement written into the log. A bench setting, which
  a capture preset can carry. *(field-workflow: the bench; testing: the bench
  twin)*
- **payload** — the message, self-framed with its length and a CRC16, then
  split into blocks. *(architecture: the wire)*
- **peel** — rebuilding the K blocks from the droplets in hand, by iterative
  peeling and a rank solve. *(`src/fountain.js`)*
- **phase ledger** — the receiver's record of a clip's loop phase, which every
  honest lock shares. A lonely lock at the bare two passes is held until the
  phase is known. *(architecture: the phase ledger)*
- **plate** — the emission's image: the data rings, the registration marks
  and the centre target, and in the a42q family the beacon ring.
  *(`src/emission.js`)*
- **plate code** — the code that names a plate family and its revision, spelled
  `dring=<code>` in the settings string (the key kept its name when the ring
  lost it): `a5aa` on the bench since 30 December 2026; the beacon-ring codes
  (`a42q`, `a42qx` and their kin) still read. *(`src/profile.js`, `applyDring`)*
- **plate size** — the plate's rendered diameter on the plate window, in CSS
  pixels; 850 on the current bench. *(the bench's plate size knob)*
- **preamble** — a ring's short lead-in before its carousel, one of the ways a
  window aligns. *(`src/fountain.js`)*
- **profile** — the complete description of an emission: rings, rates,
  alphabets, frames per symbol, plate geometry, beacon configuration. The
  profiles are v2 and v3.1 with its presets. *(`src/profile.js`)*
- **qrp** — `qrp=1` in a settings string: the persistent centre QR, a
  registration diagnostic of August 2026 that the emitter no longer offers and
  the receiver still honours for clips filmed with it. *(decisions: paths not
  taken)*
- **registration** — finding the plate's pose in a frame: the homography from
  plate coordinates to image pixels. *(`src/register.js`)*
- **registry** — the capture registry page: harvest logs with their physical
  conditions, metrics and fits. *(`harness/registry.html`)*
- **ring** (annulus) — one modulated ring edge; each data ring carries its own
  droplet carousel. *(architecture: the emission)*
- **rotor** — the beacon's chunk whitening: a step that cycles through four
  values so that no chunk repeats as a constant run. *(architecture: chunked
  framing)*
- **row-time repair** — the correction of rolling-shutter tears by fitting
  each sample against its image row (F2). *(`src/rowtime.js`)*
- **saddle** — the crossing point of a quadrant swap-target corner mark, exact
  under perspective; also the registration method built on those marks.
  *(`src/saddle.js`)*
- **sampler** — the radial edge sampler: it finds each ring's edge along rays
  through the pose and returns its radius, contrast and image row. On the CPU
  in `src/sample.js`, on the GPU in `src/gpusample.js`. *(architecture: the
  decode pipeline, step 5)*
- **seal** — the moment the bank holds all five envelope indices and the
  envelope's CRC16 checks; on an a5aa plate, the moment the identity bank has
  confirmed K, the fingerprint and the session, each by two distinct reads.
  The lease binds on it; the bench reports the window it happened in.
  *(the bench's beacon column)*
- **settling** — a display panel's pixel transition from one frame's value to
  the next (grey-to-grey), about 10 ms on the current laptop panel; the
  reason a frame's first camera look is a blend. *(decisions: the display's
  settling)*
- **shot** — the bench's three presets together: the plate, the camera and the
  capture settings for a run. *(field-workflow: the bench)*
- **sight** — the page that registers the plate on the live camera ahead of
  any decode and reports lock grade, offset, size, keystone, roll, sharpness
  and exposure. *(`harness/align.html`; field-workflow: the sight)*
- **source** — the receiver's frame supplier behind one interface: a recording
  that seeks, a synthetic render, or the live camera's ring buffer.
  *(`src/source.js`)*
- **standalone** — the receiver as one file, `dist/receive-standalone.html`,
  for a machine with no server. *(`build_standalone.py`)*
- **store** — the harvest's durable state as JSON: droplet ledgers and
  identity contexts. A later harvest can carry it in. *(architecture:
  outputs)*
- **straddler** — a look whose exposure straddled a frame change, told by the
  clock walk from its phase and by the triage from its place in the beat;
  dropped from the frame's candidates, and the beat's own evidence.
  *(`src/pipeline.js`, `clockWalk`)*
- **stream** (beacon stream) — the per-emitter accumulation of beacon phase
  across windows, so that an envelope longer than a window still frames.
  *(`src/stream.js`)*
- **symbol** — one phase step of a ring's rotation, spread across its frames.
  *(architecture: the emission)*
- **tag** — the envelope's CRC16: the emission's short identity, and the key a
  lease context is filed under. *(architecture: beacon)*
- **take, take console** — one filmed capture, and the page whose card arms
  the twin, the emitter and the receiver with the same settings.
  *(`harness/take.html`; field-workflow §2)*
- **ticket** — one order in the capture queue. It may carry a shot, a
  checklist, and the build date each page must be newer than.
  *(`harness/capture-queue.json`; field-workflow §1)*
- **track** — one registration history per emitter per clip: its hypotheses,
  their support, and the tile designation. *(`src/track.js`)*
- **twin** — a synthetic run: the emission rendered in the page and fed to the
  real harvest. The camera twin adds a camera's looks over the display, with
  an exposure and a phase. *(testing: synthetic twins)*
- **walk** (the clock walk) — the frame clock's pass along the looks that
  numbers the frames by the beacon's phase steps. *(`src/pipeline.js`)*
- **window** — one span of frames decoded as a unit, eight seconds by default:
  the receiver's I/O unit, across which its state persists. *(architecture:
  the receiver)*
