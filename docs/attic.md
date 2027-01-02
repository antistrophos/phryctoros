# The attic

What left the harness, when, and why. Nothing here is lost: the annotated tag
named on each line is the last commit that holds the files and code, so
`git show attic-2026-12-28:harness/golden.html` (or a checkout of the tag)
brings any of it back.

## 2027-01-01 — tag `attic-2027-01-01` — the beacon-ring family

Retired on the owner's word ("Do we still care to keep qx around for anything?
I'm game for removing it if not." and, on the plan, "Good to keep the QR for
now, attic the tickets, and tag works for me."), after the a5aa plate had put
the emission's identity on the data rings and the beacon ring had become a
construct ([beacon.md](beacon.md)). The tag marks the last commit that holds
the whole family; the code leaves in the commits after it, the receiver's side
first and the emitter's second, each certified by every suite.

**Plate codes** (`profile.js` `applyDring`, the emitter's, the bench's and the
take console's selects), what each was and what it taught:

- `a42` — the D-ring at band A's inner edge: the chunked framing at M=4 and two
  frames a symbol on a control contour of its own per tile, the breaker static
  (D-ring ruling 1b, 2026-08-23). The base the family grew from.
- `a82` — the same at M=8, the chunked family's rate A/B.
- `a42q` — the centre revision (2026-08-27): a42g's geometry (floor 1.00,
  quiet 0.80, the 0.075 amplitude class) with the three-section quadrant centre
  and the variant as tile identity; the working configuration from 27 August
  until the keyed corner. Its geometry and centre are a5aa's.
- `a42qx` — a42q keyed (2026-12-26): the upper-left corner mark turned an
  eighth, its dark lobes along the plate's horizontal, which gave the receiver
  the full roll and the handedness. The December bench plate through the frame
  clock, the GPU grab and sampler, the look triage and the settling read; the
  plate a5aa inherited whole.
- `a44q`, `a44qx` — a42q and a42qx at four frames a symbol: the rate lever (the
  tag in about 2.7 s, 3 dB a symbol at half the rate).
- `a42k` — the k-split rescue ([2,3,5] without k=1 at the full 0.075 class,
  3.6 dB over a42q): the array rig's surviving variant and T22var's fixture.
- `f24` — the v0 framing: the envelope as one 23-byte CRC8 frame at M=2 and
  four frames a symbol on the breaker pair (24.5 s), the legacy read path.

What they taught lives on in a5aa's plate (the geometry, the centre, the key),
in the lease (contexts by tag, the content key, grace and rebind, adoption),
in the identity bank (the two-reads rule and the bank hold came from the chunk
bank), in the frame clock (which first walked on the beacon's phases), and in
the envelope the plate's QR still carries.

**The envelope's transport on the beacon ring** (from architecture.md, moved
here verbatim; the envelope's byte table stays there, as the QR's statement):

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

**Beacon configurations.** `dring=<code>` selected the beacon's placement,
modulation, and plate revision (`profile.applyDring`; the codes were
`profile.DRING_CHUNKED`). `a42qx` was the beacon-ring plate: the beacon on band
A's inner edge at M=4 and 2 frames per symbol, with the three-section center and
the keyed corner (2026-12-26); `a5aa` (2026-12-30) is the same plate without its
beacon — the identity on the data rings as header B and a fifth data ring in the
beacon's band — and the plate on the bench since. `a42q` was a42qx's unkeyed
base, the working configuration since 2026-08-27; `a44qx` and `a44q` the same at
four frames per symbol, the rate lever; `a42k` the array rig's variant; `a42`
and `a82` the chunked family's bases. A comma list, such as `dring=a42q,a42k`,
gave each tile of an array its own code: geometry and symbol clock stayed
shared, and the validator enforced that.

**Glossary terms retired with it**: *chunk* (one unit of the beacon's stream:
a tag chunk, the envelope's CRC16, or a data chunk, an index and four envelope
bytes, each with its own CRC8); *envelope cycle* (one pass of the 50-byte chunk
stream at one rotor step, 13.3 s at 30 fps and 20 s at 20 fps; the rotor's full
period four cycles; the unit the beacon-priced rules counted in); *rotor* (the
chunk whitening: a step through four values so that no chunk repeats as a
constant run). *Bank*, *bank hold*, *seal* and *tag* now name the identity's.

**Modules and functions that leave** (in the commits after the tag):
`src/stream.js` whole (the continuous receiver's beacon phase stream across
windows); in `src/plate.js` beaconAnnulus, beaconBitsPer, beaconBytes,
beaconFrames, beaconChunkScan, beaconDecode, beaconFramesFor, beaconAlign,
beaconChunkSweep and beaconRead; in `src/emission.js` beaconPack,
beaconSymbols, beaconChunkStream, buildBeaconSchedule and the renderer's
beacon contours; in `src/harvest.js` the chunk bank (assembleBank, the chunk
sweep routes, the "chunk-bank" event); in `src/pipeline.js` the beacon channel,
the per-emitter beacon descriptor, the beacon's alignment and sweep, and the
stream fields; in `src/profile.js` the beacon block, the chunked branches of
applyDring, the variant map (applyDringVariants, beaconVariantFor) and the
validator's beacon rules; on the pages the selects' beacon-ring options, the
per-tile beacon schedules and drawing, the beacon knobs and presets, the
beacon flags and receipt lines, and the a42qx bench twin.

**Suite cases that leave**: in test-beacon.html T22i, T22r, T22s, T22t, T22v
(the beacon ring, its framings, the chunk bank) and T22var (the variant map);
in test-v3.html T22c (the beacon ring's luminance constancy); in test-track.html
TR6 (chunk-bank epochs), TR7 (the beacon stream), TR8 (per-emitter operator
banks) and TR9 (the lease time-priced by the envelope cycle); in test.html TH7g
(the chunk bank) and TH9 (the rotor). Rewritten rather than retired: T22u (the
lease, on the identity), T22z and T22ov (on a5aa's fields), TH6, TH7c and TH7f
(the lease cases, fed identity reads), T24i and the saddle suite's plates (on
a5aa). The envelope's own cases (T22e, T22e0's byte-13 clause) stay with the QR.

**Tickets** (`harness/capture-queue.json`), the a42qx tickets of December, out
of the queue on 2027-01-01:

- `settle-20fps-a6700` — the 20 fps settle trial (a42qx held three refreshes,
  the α6700 at 1/250). Done: 155 trials against 3 wanted, 2026-12-28 to 29; the
  display's settling read and emission at 20 fps adopted.
- `knife-edge-20fps-a6700` — the knife-edge re-run on the fixed GPU sampler.
  Done: 80 trials against 5, 2026-12-29 to 30; the knife-edge found and fixed
  (`eca169f`).
- `beat-in-runs-20fps-a6700` — the carried beat through the plate's stalls with
  the plate in Chrome. Done: 41 trials against 12, 2026-12-30; the beat in runs
  and the lattice pacer landed (`153b9d5`, `9265b21`).
- `steer-20fps-a6700` — steer mode on photons. Done: 25 trials against 12,
  2026-12-30; steer mode made the default (`9f69ebe`).
- `plate-in-edge-20fps-a6700` — the plate emitted from Edge while Chrome
  receives. Closed without rows of its own: the 11 Edge trials of 2026-12-30
  posted under the knife-edge ticket and answered it (the choke was the
  browser's GPU process).
- `lease-coasting-2up-a6700` — the lease on photons: a 2-up of keyed plates,
  each tile covered in turn (coasting, grace, the rebind). Open since
  2026-12-29, never filmed; closed here by ruling: the lease's behaviour on a
  2-up is now measured on a5aa (the 2-up runs of 2027-01-01), and a covering
  trial on a5aa is a new ticket when wanted.
- `fine-rings-f6-20fps-a6700` — the two 16-step rings at six frames a symbol.
  Open since 2026-12-29, attempted once before the detector work; closed here
  by ruling: a new ticket on a5aa when wanted.

**What stays**: the lease entire; the plate geometry a5aa inherited, now its
own; the identity machinery; the settings key `dring=<code>`, with a5aa the
only live value and the old values still readable as data in the registry, the
order window and old results; the row key `beacon` in bench rows and field
logs, which carries the identity bank's verdict; the envelope and the QR that
carries it.

## 2026-12-28 — tag `attic-2026-12-28`

Retired on the owner's word ("if they're baggage then I'm OK with
archiving them"), with v2 kept for now.

**Pages**

- `harness/golden.html` — scaffolding for a golden-vector manifest (a hash per
  quantized frame of the analytic renderer, to pin decoders byte-exact against
  committed frames). Never finished; the v2 suite's two golden cases keep the
  determinism check.
- `harness/pool36.html` — the field36 pooled peel: raw droplet hex mined from
  one August clip, pooled over two segments. A specimen, kept once under the
  rule that raws outlive the run that mined them; git history keeps it as well.
- `harness/selfchar.html` — self-characterisation v0 (display-to-capture
  latency and the refresh/capture beat, a phone filming its own screen in a
  mirror), never run on hardware. The next instrument of this kind is a panel
  probe: the grey-to-grey settle curve at the rings' own step sizes, filmed by
  the α6700 over a toggling patch, to feed the camera twin's settle model.

**Plate codes** (`profile.js` `applyDring`, the emitter's and receiver's
selects, the sight's and the take console's lists), each a trial whose
lesson lives in the codes that stayed:

- `c42`, `c82` — the first chunked framings, on the breaker pair (D-ring
  ruling 2, 2026-08-23). Superseded by the A-inner placement (ruling 1b);
  `a42` and `a82` keep the chunked family's bases.
- `a42r`, `a42x` — the amplitude re-split and the k=5 ladder climb
  (2026-08-24), both at the 0.025 class. Superseded by the geometry-priced
  0.075 class of `a42g` and its heirs.
- `a42g` — the geometry trial (floor 1.00, quiet 0.80, class 0.075,
  2026-08-27). Its geometry is `a42q`'s; the centre revision replaced it.
- `a42v`, `a42u` — the v4 dividend (floor 0.95, quiet 0.70, class 0.090,
  family 4) and its under-ceiling probe (2026-08-28/29). The field verdict
  convicted the relative excursion, not the position; neither went forward.
- `a42c` — the k-split rescue's circular end ([2,3,5] at Σ 0.050,
  2026-08-30). `a42k` stays as the array rig's one surviving variant and the
  rig's test fixture (T22var).

With them went the D-ring suite's cases T22w, T22y, T22f4 and T22kc (each an
optical round trip of a retired code); T22s now rides `a42`/`a82`, T22var's
geometry refusal rides `a42`.

**Presets**: the receiver's and emitter's options `v3f` (flat F), `v3hrf`
(high-rate flat) and `v3c` (the classic ladder), kept only to re-decode clips
from before the inverted ladder and pacing became the standard (the rulings of
21 and 23 August 2026). Nothing left to learn from those
clips; a settings string naming them now arms the paced standard, whose
decoder falls back to the old carriage on a validated mismatch. The presets
themselves stay in `profile.js` as the v3 suite's contrast fixtures (T22k,
T22Q, T22P).

**Tickets** (`harness/capture-queue.json`): `arrayab-close-1`,
`arrayab-close-2-swap`, `arrayab-range` (satisfied in September),
`stream-handheld-range` and `live-first-take` (open, but written for `a42q`
and `a42k`). The queue's tickets are now the 20 fps settle trial and, since
2026-12-29, the knife-edge re-run of that shot on the fixed GPU sampler with
the parity oracle beside it; tickets carry a shot and a checklist and run from
the bench.

**Twin references** (`docs/testing.md`): the trajectory-parity rows for
`a42k`, `a42c` and `a42q,a42k` (2026-09-03), to be re-baselined on `a42qx`.
