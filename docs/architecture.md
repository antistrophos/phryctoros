# Architecture

This document describes the emission, the wire format, the per-window decode
pipeline, and the receiver that runs it over a clip or a live camera. It is the
map. The header comment of each module in `src/` is the detailed reference, and
the code governs where the two differ. The last section defines the constraint
and finding IDs (C1, F5b, …) that comments in the code use; the rulings they
cite by name (D-ring ruling 1b, the frame clock, …) are recorded with their
dates and evidence in [decisions.md](decisions.md), and the vocabulary is in
[glossary.md](glossary.md).

## Terms

| term | meaning |
|---|---|
| plate | the emission's image: the data rings, the registration marks, and on a plate that has one the beacon ring |
| emitter | one plate on a screen; an array shows several |
| ring (annulus) | one modulated ring edge; each ring carries its own droplet carousel |
| symbol | one phase step of a ring's rotation |
| droplet | one CRC8-checked unit of the fountain code, carried by one ring |
| carousel | a ring's droplet sequence, sized to fill the loop and repeated with it |
| block | one fixed-size piece of the framed payload; a payload has K blocks |
| peel | rebuilding the K blocks from droplets |
| envelope | the beacon's 20-byte description of the emission; the a5aa family carries none (see header B) |
| tag | the envelope's CRC16: the emission's short identity |
| window | one span of frames decoded as a unit |
| harvest | the receiver's decode run over a clip or a live camera: plans windows, pools droplets, stops when the payload validates |
| store | the harvest's durable state: droplet ledgers and identity contexts, as JSON |
| twin | a synthetic run: the emission rendered in the page and fed to the real harvest |

## The emission

`src/profile.js` holds the profiles and the validator; `src/emission.js`
renders them. Every length is in **fiducial widths** from the plate center, so
the geometry is independent of the camera's scale.

- **v2** (`defaultProfile`): three rings at 15 fps emission, seeded reference
  streams, the Phase 0 measurement profile. Archived clips still decode.
- **v3.1** (`profileV3`): four data rings at 30 fps emission, filmed at 60 fps,
  in payload mode. The presets are resilient (24-bit droplets) and high-rate
  (48-bit droplets). The legacy variants `flat`, `high-rate-flat` and
  `classic`, for clips filmed before the pacing and ladder rulings, left the
  pages' selects on 2026-12-28 and stay in `profile.js` only as the v3 suite's
  fixtures ([the attic](attic.md)).

The v3.1 data rings:

| ring | edge | radius | nominal rotation | M (resilient / high-rate) | frames per symbol | harmonics |
|---|---|---|---|---|---|---|
| 0 | A-outer | 1.42 | 1.5 Hz | 4 | 2 | 1, 2, 3 |
| 1 | B-inner | 1.80 | 1.0 Hz | 8 / 16 | 3 | 1, 2, 3, 5, 8 |
| 2 | B-outer | 2.30 | 1.0 Hz | 16 / 32 | 4 | 1, 2, 3, 5, 8, 13 |
| 3 | C-inner | 2.68 | 0.75 Hz | 16 / 32 | 4 | 1, 2, 3, 5, 8, 13 |

Ring 0, the innermost edge, is layer 0, the base: the most robust
constellation, and the carrier gate for the emission. The ladder was inverted
on 2026-08-21 so that the base sits where registration error is smallest and
the fine constellations move outward
([decisions.md](decisions.md#the-inverted-ladder-2026-08-21)); the "classic"
preset, which keeps the original order, survives since 2026-12-28 only as a
suite fixture ([the attic](attic.md)). **Pacing** sets each ring's symbol length so that every
ring's droplets last the same time — 24 frames (0.8 s) in the resilient preset.

**Symbols.** Each ring's edge is a sum of harmonics that rotates at a nominal
rate. A symbol is a Gray-coded, differential phase step of s·2π/M, spread
linearly across the symbol's frames (continuous-phase modulation). The decoder
removes the nominal rotation, fits the slope of the remaining phase across each
symbol, and rounds it to the nearest step. A low-confidence step becomes an
**erasure**, never a guess.

**The plate.** Registration marks sit at the four corners: bullseyes by default,
or quadrant swap-targets (`quad=1`, the field configuration), whose crossing
points are exact under perspective. Each quadrant mark's dark diagonal runs
along its own radius, which makes the four alike under a quarter turn; on the
keyed plates (`a42qx`, `a44qx`) the upper-left mark is turned an eighth
instead, its dark lobes along the plate's horizontal, so the registration
reads the plate's orientation in full and can tell a mirrored capture (a
quarter turn would not do: a plate with one quarter-turned mark is its own
mirror image turned a quarter). In the current beacon configurations the center is a
three-section quadrant target, which also serves registration as a fifth
point; on an array, the designated tile carries the inverted variant, so tile
identity is readable from the shape alone. A quiet zone separates the center
from the rings.

**Flicker.** `src/flicker.js` computes the worst local flicker per ring and
harmonic (k·f_rot plus the modulation's deviation) against the 3–60 Hz
photosensitive band. The validator consults it, and the emitter shows it before
it will start.

## The wire

### Payload

1. **Self-frame** (`fountain.selfFrame`): `[len hi][len lo][type][0]` then the
   payload, then for frame type 1 a CRC16 of the payload. The CRC16 sits outside
   `len`, so a type-0 reader parses a type-1 frame unchanged.
2. **Blocks.** The frame splits into K blocks of the droplet's data size: 2
   bytes (resilient) or 5 bytes (high-rate). K is at most 200.
3. **Droplets** (`fountain.dropletBytes`). Droplet `c` is the XOR of a seeded
   subset of the blocks (an LT fountain code), followed by a CRC8 over
   `[c, data]`. The CRC binds the slot number, so a droplet read at the wrong
   position fails its check. Every 8th slot is a header droplet:
   `[magic, K, len, pcrc]` as far as the data size allows (a resilient header
   holds only `[magic, K]`).
4. **Carousels.** Each ring runs its own droplet sequence for the whole loop,
   after a short preamble. Since carousel version 2 (2026-08-21) the sequence
   is sized to fill the loop, at least 2K+12 slots, so a fast ring's surplus
   airtime carries new droplets instead of repeats; the classic preset keeps
   the fixed 2K+12. Each ring, and each tile of an array, uses a different
   seed (`tileSeed(seed, t) = seed + 7919·t`), so its droplets are a different
   view of the same blocks, and all of them pool into one peel.
5. **Peel** (`fountain.assemble`). Iterative peeling over every held droplet. A
   completed peel must validate: the frame's CRC16, and the envelope's
   fingerprint when the emission's identity is known.
   `fountain.assembleEliminating` retries without suspected liars (droplets
   whose CRC8 passed by chance) before it gives up.
Since 2027-01-01 the a5aa family's droplets are dense (subset version 3): nine in ten mix about half the blocks, in both parities, and one in ten is a single, a pair or a triple, so the peel's rank solve closes a few droplets past K; the August rules stand for the earlier families.

### Beacon

The envelope below is the beacon-ring family's (a42q, a42qx and their kin). The
a5aa plate on the bench since 30 December 2026 carries no beacon ring: its
identity rides the data rings as header B, described below and gathered in
[the beacon across the rings](beacon.md).

The envelope (`plate.parseEnvelope`; written by `emission.envelopeBytes`):

| byte | field |
|---|---|
| 0 | format version (1) |
| 1 | profile family: 3, or 4 for the v4 geometry |
| 2 | flags; bit 0 = high-rate preset |
| 3–6 | session id (32 bits) |
| 7 | K |
| 8–9 | wire length |
| 10–11 | payload CRC16 (the fingerprint) |
| 12 | capability; bit 0 = 60 fps capture |
| 13 | freeze, in tenths of a second |
| 14 | loop length, in seconds (one byte: a loop past 255 s wraps; the take console's default is 180 s) |
| 15 | tiling |
| 16 | index of the tile carrying this copy |
| 17 | grid, cols·16 + rows (0 = single plate) |
| 18–19 | CRC16 over bytes 0–17: the **tag** |

**Chunked framing** (`emission.beaconChunkStream`, `plate.beaconChunkScan`).
The beacon repeats a stream of chunks: tag chunks `[0xC0][tag][crc8]` between
data chunks `[0xC0 + rot·8 + idx][4 envelope bytes XOR mask(rot, idx)][crc8]`,
idx 1–5 covering the 20 envelope bytes. The **rotor** steps `rot` through 1, 2,
3, 0, so no chunk repeats as a constant run; rot 0 is the identity, so older
streams read through the same path. A receiver assembles the five data chunks
from anywhere in the stream and accepts the envelope only when its CRC16 checks.
One rotor block is 50 bytes: the **envelope cycle**, 13.3 s at M=4, 2 frames per
symbol, 30 fps. The legacy framing (`dring=f24`) sends the envelope as one
23-byte CRC8 frame.

**Content key.** The harvest keys droplet ledgers by content, not by session:
`<droplet bits>:<K>:<len>:<pcrc16>`. The same content pools across sessions,
restarts, and clips, and the key's fingerprint arms the peel's full validation.

**Beacon configurations.** `dring=<code>` selects the beacon's placement,
modulation, and plate revision (`profile.applyDring`; the codes are
`profile.DRING_CHUNKED`). `a42qx` is the beacon-ring plate: the beacon on band A's
inner edge at M=4 and 2 frames per symbol, with the three-section center and
the keyed corner (2026-12-26); `a5aa` (2026-12-30) is the same plate without its
beacon — the identity on the data rings as header B (below) and a fifth data
ring in the beacon's band — and the plate on the bench since. `a42q` is a42qx's
unkeyed base, the working
configuration since 2026-08-27; `a44qx` and `a44q` are the same at four frames
per symbol, the rate lever; `a42k` is the array rig's variant; `a42` and `a82`
are the chunked family's bases. The trials that led to them went to
[the attic](attic.md) on 2026-12-28. A comma list, such as `dring=a42q,a42k`,
gives each tile of an array its own code: geometry and symbol clock stay
shared, and the validator enforces that.

### Header B: the identity on the data rings

The **a5aa** family (2026-12-30) carries no beacon. What the envelope carried
that the receiver needs rides the data rings as a second header kind, and the
beacon's band carries a fifth data ring.

**Slots.** On a plate that declares `carriage.header_b`, ring r (its annulus
index) carries header A at every slot c ≡ r (mod 8) and **header B** at every
slot c ≡ r + 4: the header slots are staggered in time across the rings, so a
plate stall at one instant takes one ring's header of one kind, not every
ring's (2026-12-31). A header B droplet's two data bytes are either the wire's
CRC16 (the **content** kind: the fingerprint the envelope used to carry) or
the low 16 bits of the session id (the **session** kind). The kinds alternate
along the plate's B slots in time order (`fountain.headerBKind`): a B slot's
ordinal is the ring count times its carousel cycle plus its ring's rank in the
cycle's time order, so consecutive B slots carry opposite kinds, any four in a
row hold two of each, and with an odd ring count every ring carries both kinds
over time. No magic byte is spent: the kind is positional, and it is bound into
the droplet's CRC8 by an XOR twist per kind, so a receiver that declares no
header B reads nothing at those slots (what it takes for data fails the CRC),
and a header B receiver on a plate without one reads no identity. The headers'
share of a ring's slots is a quarter, up from an eighth.

**The identity.** A window's header sightings per emitter are tallied by
majority (`fountain.identityOf`): K from header A, the fingerprint from the
content kind, the session from the session kind, each with the distinct
(ring, slot) pairs that read it. The identity's **tag** is a CRC16 over the
session, K and the fingerprint. The **identity bank** (`harvest.js`, in the
lease) follows the emitter across windows: a component is confirmed by two
distinct droplets, a different ring or a different slot, never by the same slot
decoded again in a sliding window; when all three components are confirmed the
identity **seals**, which does what the envelope's seal did: it binds the
lease context under the tag, adopts the operator ledger into the content
ledger, and from there the lease holds, coasts and releases as before. A known
tag is confirmed by one complete sighting. The content key of an a5aa ledger is
`24:<K>:-:<pcrc16>`: the wire's length is not on the air, so the peel validates
by the self-frame's own length and the fingerprint's CRC16.

**The plate.** a5aa is a42qx's plate (the keyed upper-left mark, the
three-section centre, the quiet radius 0.80) with the beacon removed and its
band carrying **a4**, a fifth data ring in the base ring's rotation class:
four phase steps, two frames a symbol, 1.5 Hz nominal, its own seed, at the
amplitude class the band's geometry already priced for the beacon. A plate
without a beacon names its clocking rings (`clock_ring: "union"`, `clock_union`,
`clock_fallback`): a0 and a4, whose phase levels sit 0.31 rad clear of a
duplicate at 20 to 30 fps where the finer rings' sit within 0.05 rad. The frame
clock walks one of them per window, chosen before the walk from the previous
window's lock and signal on both (a0 unless it failed to lock or read 3 dB
weaker; a0 for the first window; a picked ring unreadable within the window
gives way to a readable one), and walks the other in shadow on the same looks,
steering nothing, so the receipt counts the look pairs where a merge of the two
walks would have had to arbitrate. No descriptors travel: the
operator's declaration of the plate (`dring=a5aa` in the settings string) is
the configuration, as the validator checks it. a42qx stays the comparison
baseline, and everything that decodes it is unchanged.

## The decode pipeline (one window)

`pipeline.decodeSequence(frames, profile, opts)` decodes one window. It is
synchronous and keeps no state between calls; the receive page runs it in a
worker (`harness/worker.js`).

1. **Group** the frames by emission index and keep up to three looks per
   emission frame, so the cleanest look can win. Then, once the plate is
   registered, the **frame clock** regroups a timestamped capture's looks
   into the frames the display actually showed (`pipeline.js`, `frameClock`;
   F10): the source's index is the camera's clock, and the display's frame
   changes fall where they fall in it, so a 60 fps camera's two looks of one
   index are two different frames about half the time. The clock ring's
   own phases (the beacon's, or on a plate without one the data ring the
   profile names) say which looks are one frame; a look whose exposure straddled
   a change is dropped; a frame the display skipped leaves a gap in the
   numbering. A look under half the window's median beacon magnitude is a
   deep blend and founds nothing (`faint` in the receipt); a step that reads
   as three levels numbers +3. One look per index, no timestamps, or no
   clock ring: the groups stay as the source made them. The emitter, for its
   part, paces frames by counted vsync callbacks (`emit.html`, the pacer),
   so no frame reaches the screen for less than its hold.
2. **Register** every plate in frame (`register.registerAll`: saddle
   constellations — four corner marks with the centre target as a fifth
   point, or three marks and the centre when one is lost — then a ring fit,
   then finder patterns; the finder leads, with the ring fit as its fallback,
   only on a v2 clip or on one filmed with the persistent centre QR, a
   diagnostic of August 2026), or take pose priors from the caller
   (`opts.regPrior`). On a keyed plate the constellation's labelling is the
   plate's own; on an unkeyed one it is the quarter turn nearest upright.
3. **Track the pose** per frame: the saddle tracker re-solves each frame from
   the previous one (`saddle.trackSolve` on the four corners and the centre,
   or `saddle.trackPartial` on three marks and the centre while a corner is
   missing, upgrading the moment all four read); bullseye corners use
   `plate.plateSolve`, with the static ellipse correction (`conic.js`).
4. **Identify tiles**: find the designated tile (the center variant, or the
   breaker on older plates) and index the rest from the lattice. The caller's
   tile hints (`opts.tileHints`) place plates the fresh read could not.
5. **Per ring**: sample the edge radially through the pose (`sample.js`), take
   the harmonics (`transform.js`), track the rotation phase (`separate.js`),
   repair rolling-shutter tears (`rowtime.js` — the repaired and the plain
   series are both decoded and the better result is kept), align (preamble,
   CRC-pass scan, or the sibling rings' consensus), demodulate (`demap.js`), and
   collect the droplets whose CRC passes (`fountain.collect`).
6. **Beacon**: align on the chunk stream or frame (`plate.beaconAlign`), parse
   the envelope, or report a partial chunk sweep. The beacon row also exports its
   phase track for the receiver's streams. On a plate without a beacon (a5aa)
   this step reads the headers instead: the window's header sightings per
   emitter (`fountain.identityOf`) go to the identity bank in the lease (header
   B, above).
7. **Pool** the tiles' droplets and peel.

## The receiver

The receiver runs the pipeline over time. It is the owner's staging:
**source → temporal scheduler → spatial slicer → processing**. Window
boundaries are load-bearing for I/O and nothing else; the state lives across
them.

```
source            scheduler              pipeline (per window)     state
recording ──┐     which span next;       pose priors and tile      track: registration hypotheses,
synthetic ──┼──►  WAIT when live   ──►   hints from the track  ──► designation, epochs, convictions
live ───────┘     frames lag                                       streams: per-emitter beacon phase
                                                                   store + lease: ledgers, identities
                                                                          │
                                                   exit ◄── peel ◄────────┘
                                          (early exit, exhausted,  (coalition ladder)
                                           dead clip, dead air)
```

- **Source** (`src/source.js`): one interface — how much exists so far, the
  oldest frame still held, and the frames of a span. A recording seeks; a
  synthetic source renders lazily; a live source is a ring buffer the camera
  fills (30 s of 640-px luma), and a span that does not exist yet is waited
  for. A wait with no new frame for 30 s ends the run: the camera stopped.
- **Scheduler** (`src/schedule.js`): which spans to decode and when to stop —
  the bootstrap window, the ledger-steered plan (`harvest.planSpans`: seek only
  spans that hold unknown droplets), the unvisited sweep, one retry at double
  length for a window that locks nothing, the hold for a beacon still
  assembling after the payload completes, the dead-clip guard, and the cure
  windows. Live, it keeps pace with the camera: a receiver slower than real
  time finds the span it would decode next already gone from the ring buffer,
  marks the forgotten stretch visited as a `skip`, and moves up to the oldest
  retained frame. Dead air is 30 s of decoded media since the last lock with
  nothing locking — measured in frames examined, not frames arrived, so a slow
  receiver is not mistaken for a quiet emitter.
- **Track** (`src/track.js`): one registration history per emitter per clip. A
  new solve continues its hypothesis only within a scale class; a jump starts a
  new hypothesis, recorded and never silently adopted. Tile designation is a
  clip-wide majority. Every banked droplet carries its **epoch** — the window
  and the hypothesis it was read under.
- **Conviction.** A hypothesis is convicted when its scale breaks from the
  clip's hardened consensus by more than that consensus's own spread allows,
  and it is also a minority in support or used a different registration method.
  Conviction is reversible and recomputed as evidence arrives.
- **The cure** for a false registration: droplet-level liar elimination, then
  exclusion of the convicted epochs, then a re-decode of their spans under the
  track's consensus pose. Exclusion is a view, never a deletion: the ledger
  keeps every conflicting read as a witness, and the peel tries a ranked ladder
  of views (trusted, everything, each alternative) until one validates.
- **Streams** (`src/stream.js`): each emitter's beacon phase track accumulates
  across windows, so an envelope longer than a window still frames. Seams are
  stitched by whole-turn offsets; a span that overlaps nothing is marked with an
  erasure. The span rolls at 60 s to bound clock drift.
- **The sampler on the GPU** (`src/gpusample.js`, stage 2 of the GPU pipeline,
  2026-12-29): in the decode worker, every look of every ring in a window is
  sampled by one WebGL2 job per emitter — the window's luma frames as a 2D-array
  texture, a fragment per ray that walks the same taps, normalisation and
  crossing as `sample.sampleBoundary`, and one readback of contours (radius,
  contrast, image row, found). The CPU map that chose the cut: of a 20 fps
  window's 10.6 ms a look, the sampler was 8.0; everything after the crossing
  is one-dimensional per ring and stays on the CPU. The CPU sampler is the path
  without WebGL2 (the suites in-page, the file:// standalone) and the oracle:
  the bench's parity oracle (`?gpuverify=1`, or a capture preset that carries
  `gpuverify`) runs it beside the GPU on every look and the log carries their
  disagreement (float32 and 8-bit bilinear weights: a few 1e-5 units). The
  camera grab moved to the GPU the day before (stage 1, `harness/grab-worker.js`).
- **Store and lease** (`src/harvest.js`): ledgers are content-addressed;
  identity **contexts** are keyed by the tag. A context is *bound* while the tag
  is seen, *coasting* while only data locks hold, in *grace* when nothing locks,
  and *clipped* when grace expires. Resumption in grace banks provisionally
  until the next seal matches. Before any seal, the operator's declared profile
  stands in for the identity: droplets bank into one operator ledger, and each
  emitter's beacon chunks bank separately until its envelope seals.
- **The phase ledger** (`src/harvest.js`, `absorb`). A ring's alignment is a
  CRC scan over every lag, accepted at two passes; a wrong lag with two chance
  passes is available in nearly every scan and wins whenever the true one
  scores less. Its two passers bank as garbage droplets at wrong slots: the
  liar, every one of the 53 in the first photon session. Rings that agree on
  the window's start frame still quarantine the odd one out; a ring alone in
  its window is now placed on the emitter's loop. Every honest lock of a clip
  shares one loop phase (the absolute frame of the loop's start, modulo the
  loop), so a lonely lock at the bare two passes is *held* until a consensus
  window sets the phase, then banked if it matches and discarded if not; once
  the phase is known a lonely lock is judged at once, and a lonely lock at
  three or more passes banks and votes. The window line reports `held`,
  `promoted` and `discarded`. Each banked group's lock quality is recorded,
  and the peel's liar elimination searches by lock group first: a false
  lock's pair convicts as one group in a few assembles where blind droplet
  tries ran out (`fountain.assembleEliminating`, `excludedGroups`).

**Time pricing** (the lease defaults, ruled 2026-09-01). Beacon-priced rules
count envelope cycles; data-priced rules count seconds.

| rule | default |
|---|---|
| grace before a lost context is clipped | 2 envelope cycles |
| a coasting hold ends after a zero-lock stretch of | 8 s |
| a beacon bank is stale after no new chunk index for | 3 envelope cycles (the receiver's "bank hold" field, `hold=` in its URL; 1.5 until 2026-12-27) |
| holding for a beacon after the payload completes, at most | twice the staleness bound, at least 4 envelope cycles |

Profiles without a beacon count windows instead.

**Outputs.** Every harvest posts a log, `harness/results/field-<stamp>.json`:
per-window rows, the event stream, the track and stream summaries, the
scheduler's exit reason, and the final peel. Beside it goes the ending store,
`harness/results/store-<stamp>.json`, which a later harvest can carry in so it
decodes only what this one lacked.

## Module map

| group | modules |
|---|---|
| emission | `profile.js` (the contract and validator), `emission.js` (schedules and the analytic renderer), `flicker.js`, `dtrig.js` (deterministic trig for golden frames), `prng.js` |
| geometry and registration | `geom.js` (homographies, sampling), `register.js`, `saddle.js`, `plate.js` (bullseye solve and the beacon channel), `conic.js` |
| measurement | `sample.js`, `transform.js`, `separate.js`, `rowtime.js` |
| symbols and carriage | `demap.js`, `fountain.js`, `ser.js` (reference-stream scoring) |
| orchestration | `pipeline.js` |
| receiver state | `harvest.js` (ledgers, the lease, the planner), `track.js`, `stream.js`, `schedule.js`, `source.js` |
| test support | `degrade.js` (blur, noise, drops, flips, rotations, exposure, resampling) |

## Conventions

- Plain classic scripts. Each module registers `OC.<name>` in the browser and
  exports through a CommonJS guard. No dependencies, no build step, no WASM.
- Images are `{w, h, data}` luminance: `Float32Array` in [0, 1], or
  `Uint8Array` with `norm`.
- The `src/` modules are pure. The pages own the DOM, the video element, and
  the network.
- The golden render path uses `dtrig.js`, so frames are bit-identical across
  engines; the live decoder uses native `Math`.

## Reference IDs

Comments in the code refer to the design's constraints, findings, and rulings
by short IDs. The documents they come from — the original design spec, its
first review, and the rulings recorded as the design evolved — are not in this
repository; this section defines the constraint and finding IDs, and
[decisions.md](decisions.md) records every ruling by name. Comments also credit
decisions to *the practitioner*, the project's owner, with the date each was
made.

### Constraints (C1–C11)

The original spec's hard constraints on the deployment environment.

| ID | constraint |
|---|---|
| C1 | Live camera capture (`getUserMedia`) needs a secure context: HTTPS or `localhost`. Recorded clips do not. |
| C2 | Auto white balance and auto exposure cannot be reliably disabled, so no information may live in absolute brightness or colour — only in geometry, rate, and phase. |
| C3 | A rolling shutter reads the sensor row by row, so a moving edge shears during capture (see F2). |
| C4 | Frames drop routinely, so nothing may depend on a contiguous frame sequence: the symbols are differential and the payload is fountain-coded. |
| C5 | Display refresh limits modulation to 60–240 Hz. |
| C6 | Global-shutter phone cameras exist: never depend on rolling-shutter behavior. |
| C7 | Visible light only in practice: near-infrared is never required. |
| C8 | The decoder is plain JavaScript: no WASM and no libraries. |
| C9 | A mirror flips handedness. A keyed plate declares its own: the receiver reads the key mark's winding at registration and flips the frames of a mirrored capture before decoding (ruled 2026-12-26). An unkeyed plate is achiral, so there the configuration flag decides and the receiver never guesses. |
| C10 | Front and rear cameras are different instruments: measure each separately. |
| C11 | People can see the emission, so photosensitivity limits its parameters (see F1). |

### Findings (F1–F12)

F1 to F9 are the findings of the spec's first review; F10 to F12 are the bench's
([findings.md](findings.md) holds the measurements behind them).

| ID | finding |
|---|---|
| F1 | Local flicker near a ring edge is k·f_rot for harmonic k, not f_rot. The photosensitivity bound applies to k times the rotation rate, including the modulation's deviation; low contrast and soft edges are the free mitigation. `flicker.js` computes it. |
| F2 | A rolling shutter samples each part of a ring at a different time. The static shear cancels in frame-to-frame phase differences; the remaining tears are repaired by fitting against each sample's image row (`rowtime.js`). |
| F3 | Layer 0's parameters are fixed; everything above layer 0 is declared by the emission. A receiver must not decode higher rings before reading that declaration, because a rotating pattern can alias into a plausible false rotation. |
| F4 | Every length is measured in fiducial widths from the plate center (in v3, the flat outer circle defines the unit), so the geometry is independent of the camera's scale. |
| F5 | Coupling rules between the shape and phase channels: (a) the harmonics' phases are static pilots; (b) the k = 1 harmonic is confounded with registration error, so it guides the phase branch but never enters the estimate (**F5b**); (c) every ring needs an odd harmonic, or a half-turn symmetry halves the cycle-slip bound (**F5c**); (d) harmonic magnitudes need floors so their phase stays defined. |
| F6 | A one-way broadcast has no return path, so any liveness signal must ride another medium. |
| F7 | Persistent occlusion identifies itself: mark it as erasures, not errors, because erasures are worth about twice as much to the decoder. |
| F8 | Golden vectors: a decoder must be byte-exact against committed frames, and an encoder conforms when a reference decoder recovers its output byte-exact. The reference frames render with deterministic trigonometry (`dtrig.js`). |
| F9 | Smaller notes, among them: keep a mid-gray surround so the plate never saturates, and normalize each radial profile locally, because an absolute threshold would bring back intensity dependence. |
| F10 | A camera and a display are two clocks. Grouping camera frames by the camera's time alone (floor of t times the emission rate) assigns a look near a display change to either neighbouring frame, and the phase of the camera's looks against the changes sweeps with the beat between the clocks, so with two looks per period the two looks of one index show two different frames about half the time. Picking between two clean frames by noise rank is a coin flip, and the kept sequence duplicates and skips frames (the a6700 benches of 2026-12-26: 27% bad frame steps and 20% beacon symbol erasures with the signal at 40 dB; a 24-symbol chunk needs under 2%). The frames must be told apart by their content, and the beacon's phases do it (the frame clock, stage 1). |
| F11 | A display panel's pixel settling blends a camera's first look of every frame. On a 60 Hz laptop panel showing the plate at 30 fps, two refreshes a frame, filmed at 60 fps, each frame's first look had moved only 0.62 of the way from the old frame's value to the new on median (a grey-to-grey time constant near 10 ms) and the second look was settled; the frame clock had founded 28% of its frames on half-settled looks and refilled the frames it dropped as gaps (2026-12-28, over 58 windows with every look recorded). Neither the shutter nor the emitter's timing was the cause. At 20 fps a frame holds three refreshes and the second and third looks are settled, which is why the plate emits at 20 fps on a 60 Hz panel; the envelope then sealed in 30 of 31 trials where it had sealed in a few windows in a hundred. |
| F12 | The ring sampler's crossing threshold is a knife-edge on 8-bit frames. A blended look's midpoint plateau normalises to exactly one half, the threshold; float64 arithmetic lands on it and takes the first ramp, float32 lands a hair under and takes the second, two edges apart. A GPU sampler that matched the CPU's to 2.4e-4 units on float frames disagreed by 0.06 units on a few rays per million of a camera's 8-bit frames, enough to move the beacon's seal from window 4 to window 9 on median (2026-12-29). Both samplers carry a margin of 1e-5 at the threshold, and the 8-bit twin under the parity oracle is the standing check for any change to a sampler. |

### Rulings and amendments

The rulings and amendments the code cites by name — v3 ruling 1, v3.1
amendment 2, D-ring rulings 1b to 4, v4 clauses 1 to 4, the keyed corner,
handedness from the keyed plate, the frame clock, the frame pacer, the bank
hold, the beacon as a construct, and those since — are recorded with their dates, reasons and evidence in
[decisions.md](decisions.md).

Test IDs (T…, TH…, TR…) name the cases on the suite pages ([testing.md](testing.md)).
