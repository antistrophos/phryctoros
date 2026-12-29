# Decisions

The dated record of the decisions that shape the code: what was decided, why,
on what evidence, and where it landed. The code's comments cite these by the
names in the headings ("D-ring ruling 1b", "the frame clock"); the constraints
and findings they also cite (C1–C11, F1–F12) are defined on the
[architecture page](architecture.md#reference-ids), and the vocabulary in the
[glossary](glossary.md).

Each entry names the commit that landed it; the commit messages carry the
detail. Measurements are described with their setup. The recordings and bench
logs they came from are not in the repository: footage stays on the owner's
machine, and the bench's logs are working files. Design questions are ruled by
the project's owner; an entry says when a reading or a remedy was theirs.

The record starts where the design froze its first contract. Profiles v1 and
v2 (the first half of August 2026) came before it: v1 emitted at 15 fps for a
30 fps camera as a defence against rolling-shutter tears, and v2 moved the base
ring to the outermost edge and brought the first harmonic back as a
registration guide. Both are kept so that archived clips still decode.

## Contents


**The v3 plate (16 to 23 August 2026)**

- [v3 ruling 1 (2026-08-16)](#v3-ruling-1-2026-08-16)
- [v3 ruling 2 (2026-08-16)](#v3-ruling-2-2026-08-16)
- [v3.1 amendment 2 (2026-08-17)](#v31-amendment-2-2026-08-17)
- [The inverted ladder (2026-08-21)](#the-inverted-ladder-2026-08-21)
- [D-ring ruling 3 (2026-08-23)](#d-ring-ruling-3-2026-08-23)
- [D-ring ruling 1b (2026-08-23)](#d-ring-ruling-1b-2026-08-23)
- [D-ring ruling 2 (2026-08-23)](#d-ring-ruling-2-2026-08-23)
- [D-ring ruling 4 (2026-08-23)](#d-ring-ruling-4-2026-08-23)
- [The lease (2026-08-23)](#the-lease-2026-08-23)
- [The amplitude budget follows the tracker (2026-08-24)](#the-amplitude-budget-follows-the-tracker-2026-08-24)
- [Hold for the bank (2026-08-27)](#hold-for-the-bank-2026-08-27)

**The v4 contract (26 to 30 August 2026)**

- [Freeze 0 (2026-08-26)](#freeze-0-2026-08-26)
- [The working configuration (2026-08-27)](#the-working-configuration-2026-08-27)
- [v4 clause 1 (2026-08-28)](#v4-clause-1-2026-08-28)
- [v4 clause 2′ (2026-08-28)](#v4-clause-2-2026-08-28)
- [v4 clause 3 (2026-08-29)](#v4-clause-3-2026-08-29)
- [v4 clause 4 (2026-08-29)](#v4-clause-4-2026-08-29)
- [Frame type 1 (2026-08-30)](#frame-type-1-2026-08-30)

**The continuous receiver (1 to 7 September 2026)**

- [The thesis (2026-09-01)](#the-thesis-2026-09-01)
- [Epochs and exclusion (2026-09-01)](#epochs-and-exclusion-2026-09-01)
- [Time pricing (2026-09-01)](#time-pricing-2026-09-01)
- [The audio return channel (2026-09-07)](#the-audio-return-channel-2026-09-07)

**The camera on the bench (24 to 29 December 2026)**

- [The bench (2026-12-24)](#the-bench-2026-12-24)
- [The phase ledger (2026-12-24)](#the-phase-ledger-2026-12-24)
- [The sight (2026-12-25)](#the-sight-2026-12-25)
- [The detector registers a filmed screen (2026-12-25)](#the-detector-registers-a-filmed-screen-2026-12-25)
- [The keyed corner (2026-12-25)](#the-keyed-corner-2026-12-25)
- [Handedness from the keyed plate (2026-12-26)](#handedness-from-the-keyed-plate-2026-12-26)
- [The frame clock (2026-12-26)](#the-frame-clock-2026-12-26)
- [The bank hold (2026-12-27)](#the-bank-hold-2026-12-27)
- [The shutter is not the cause (2026-12-27)](#the-shutter-is-not-the-cause-2026-12-27)
- [The frame pacer (2026-12-27)](#the-frame-pacer-2026-12-27)
- [Emission at 20 fps for the display's settling (2026-12-28)](#emission-at-20-fps-for-the-displays-settling-2026-12-28)
- [Tickets, shots and the bench's stops (2026-12-28)](#tickets-shots-and-the-benchs-stops-2026-12-28)
- [The attic (2026-12-28)](#the-attic-2026-12-28)
- [The beacon reads as the bank (2026-12-28)](#the-beacon-reads-as-the-bank-2026-12-28)
- [The GPU pipeline, stages 1 and 2 (2026-12-28)](#the-gpu-pipeline-stages-1-and-2-2026-12-28)
- [The knife-edge (2026-12-29)](#the-knife-edge-2026-12-29)

[Open questions](#open-questions) · [Paths not taken](#paths-not-taken)

## The v3 plate (16 to 23 August 2026)

### v3 ruling 1 (2026-08-16)

**Two presets, one droplet size each.** v3 has a resilient preset with 24-bit
droplets and a high-rate preset with 48-bit droplets, and within a preset every
ring carries the same droplet size, so every ring's droplets are views of the
same blocks and all of them pool into one peel. Landed with the v3 emitter and
decoder: `9ac001a`, `fcf1d7c`, `3d64b94`.

### v3 ruling 2 (2026-08-16)

**The steady state is QR-free.** The plate carries no QR while it runs; the
envelope rode a countdown QR at each loop boundary instead. v4 clause 1 later
omitted the QR altogether. Landed: `9ac001a`.

### v3.1 amendment 2 (2026-08-17)

**Quadrant swap-target corner marks.** The corner marks are quadrant
swap-targets, whose crossing points are exact under perspective, read by
saddle-first registration. A bullseye's centre is biased under tilt, because a
circle images as an ellipse whose centre is not the circle's; lines map to
lines under a homography, so a crossing point does not move. Evidence: the
saddle suite's tilt referees at 30° and 45°, and a field take at 45° that
carried under saddle registration on 2026-08-22. Landed: `4791c7d`, `2d8f61b`;
the finer rung and multi-plate registration, `a2ea16e`, `0e3caf7`.

### The inverted ladder (2026-08-21)

**The base ring moves innermost.** The ring configurations are mirrored
across the radii: the most robust constellation (four phase steps, layer 0,
the base) sits at the innermost edge and the fine constellations move outward.
The rates travel with their configurations, so every flicker product is
unchanged. Registration error is leveraged by radius, so the outermost edge
takes the largest pixel displacement per unit of pose error, and the base's
droplets are the longest exposure to a CRC failure on the plate; both push the
base inward. The first complete v3 field carriage ran this way before the
ruling made it the default. The "classic" preset keeps the original order for
clips filmed before it. Landed: `8222f08`. The architecture page's ring table
was corrected to this order on 2026-12-29.

### D-ring ruling 3 (2026-08-23)

**Pacing is the standard.** Each ring's frames per symbol is set so that every
ring's droplets last the same time (24 frames, 0.8 s, in the resilient
preset); pacing is the definition of v3.1 rather than a mode, so the wire
needs no flag, and "flat" is the opt-out for clips filmed before it. Under one
frames-per-symbol for all rings the base's droplets were the longest and the
base starved inside a harvest window: about 2.5 droplets per 8 s window
against a two-pass lock bar, the diagnosed cause of its lock fragility, which
finer sampling had not moved. Both field sessions before the ruling already
ran paced. Landed: `6f668c1` (paced rings), `bd60158` (the standard).

### D-ring ruling 1b (2026-08-23)

**The control ring moves to band A's inner edge.** The beacon, then called the
D-ring, takes a data ring's shape and sits on band A's inner edge on every
tile. The older breaker ring, a static identity mark, stayed one generation as
the slow path: identity quickly when the beacon resolves, slowly from the
breaker and the lattice when it does not. Landed: `43d35ee`; the breaker
retired under v4 clause 2′.

### D-ring ruling 2 (2026-08-23)

**Chunked framing, with the envelope's CRC16 as the fast tag.** The beacon
sends the 20-byte envelope as short indexed chunks, each with its own CRC8,
instead of one long frame, and between data chunks it sends a tag chunk that
carries the envelope's own CRC16. The owner wanted the identity interval near
a second rather than three without raising the ring's rate toward the
flicker band; shrinking the tag does it. The tag changes exactly when anything
in the envelope changes, so it is also the interlock against a content switch.
Scoping: the short tag confirms the continuity of one emitter and never merges
contexts across plates; the full envelope is the merge authority. At 30 fps
with four phase steps and two frames per symbol, a tag lasts 1.07 s and the
full envelope 13.3 s. Landed: `f6bff71`; the rotor that whitens the stream,
`d6e7488` (2026-08-29).

### D-ring ruling 4 (2026-08-23)

**Tile and grid fields, scoped to one panel.** The envelope carries a tile
index and a grid, scoped to one screen. Separate screens or grids never tile
together by default: tiles pool only when they share a session and hold a
valid position in that session's grid. A deliberate video wall is an explicit
override, never an inference. Landed: `319a60e`.

### The lease (2026-08-23)

**Identity by tag, droplets by content.** Droplet ledgers are keyed by content
(the droplet size, K, the payload's length and CRC16), so the same content
pools across sessions, restarts and clips; identity contexts are keyed by the
envelope's tag. A context is bound while the tag is seen, coasting while only
data locks hold, in grace when nothing locks, and clipped when grace expires.
Before any seal the operator's declared profile stands in for the identity,
and a resumption in grace banks provisionally until the next matching seal.
The session id never enters the fountain code, so content and identity
separate cleanly; a content switch within one session changes the tag and
must split. Evidence: a field clip at 5 ft bound and peeled byte-identically
to the runs before the lease, and a second clip decoded against the carried
store answered in zero seeks. Landed: `366c459`.

### The amplitude budget follows the tracker (2026-08-24)

The beacon's amplitude is spent on the harmonics the phase tracker weighs. The
first harmonic guides registration but never enters the phase estimate (F5b),
so a budget concentrated on it bought nothing, and the split moved toward the
second and third. In the working configuration the beacon's three harmonics
carry amplitudes of 0.012, 0.018 and 0.045. Landed: `8109028`; the trial codes
have since gone to the attic, their lesson kept in the codes that stayed.

### Hold for the bank (2026-08-27)

The payload completing no longer ends the harvest while the beacon is still
assembling its envelope: a payload that wins the race does not forfeit
identity. The envelope cycle, 13.3 s, is longer than a window, so the identity
often arrived after the payload. Landed: `d584d58`. Priced in time on
2026-09-01 and extended on 2026-12-27 (the bank hold).

## The v4 contract (26 to 30 August 2026)

### Freeze 0 (2026-08-26)

The emission rotates from its first frame: no countdown and no QR. Both cost
the loop's start and gave the receiver nothing the beacon does not. Landed:
`f8c7f01`, the v4 preview, which pulled clauses 1 and 4 forward.

### The working configuration (2026-08-27)

The working beacon configuration is the beacon on band A's inner edge with
four phase steps and two frames per symbol (a42q); a44q is the same at four
frames per symbol, kept as the rate lever. Their keyed-corner editions a42qx
and a44qx (2026-12-25) are the plates in use. Landed: `5aaa7a4`, `f819d0b`.

### v4 clause 1 (2026-08-28)

**The envelope QR is omitted.** The beacon carries the envelope alone; freeze 0
is the posture. Landed with `f8c7f01`.

### v4 clause 2′ (2026-08-28)

**Identity by shape: the three-section centre target.** The bullseye and the
breaker retire into a three-section centre target, and on an array the
designated tile carries the inverted variant, so tile identity reads from the
shape alone. Landed: `5aaa7a4` (a42q, the centre revision). Since 2026-12-25
the target is also the fifth registration point.

### v4 clause 3 (2026-08-29)

**The geometry dividend behind family byte 4.** With the QR and the breaker
gone, the plate's geometry can change: the quiet zone to 0.70, band A's inner
edge to 0.95, and the control amplitude budget to 0.090, behind family byte 4
in the envelope so that a family-3 plate decodes as before. Built as a42v and
probed as a42u; the field verdict convicted the larger relative excursion, not
the position, and neither went forward. The working plates keep the family-3
geometry; the trial codes went to the attic on 2026-12-28. Landed: `a274f43`,
`be22888`.

### v4 clause 4 (2026-08-29)

**The training window, refuted.** A known sequence at the loop's start, for the
receiver to calibrate on, was ruled and then withdrawn before it was built: a
droplet's CRC binds its slot to its position in the stream, so the receiver
already knows where it is. Freeze 0 is the standing posture instead.

### Frame type 1 (2026-08-30)

**The payload carries its own CRC16.** The self-frame's type 1 appends a CRC16
of the payload outside the length field, so a type-0 reader parses it
unchanged, and a completed peel validates by it, with the envelope's
fingerprint when the identity is known. A peel that completes on poisoned
droplets must be caught by the payload itself, not only by the identity
layer. Landed: `85ba087`.

## The continuous receiver (1 to 7 September 2026)

### The thesis (2026-09-01)

**Window boundaries are I/O, not state.** The receiver keeps fetching frames in
windows, and its state — registration, tile designation, beacon alignment,
droplet ledgers — lives across them. A range take at 13 ft on 2026-09-01
showed what per-window state cost: two windows fell to a registration at a
third of the true scale and banked 127 droplets that passed their CRC from the
misregistered read; the peel completed on the poisoned pool and only the
payload's validation caught it; in other windows the two tiles of the array
swapped or went unplaced. Every safety layer worked, and the intake had still
let poison in, because no window knew what its neighbours had solved. The
staging is source, temporal scheduler, spatial slicer, processing. Landed in
three phases: A, `c4d5aa5` (the registration track, epochs, the coalition
cure); B, `31d534d` (per-emitter beacon streams; the chunk bank as a
mechanism, the window floor and the mixed-bank limitation retire); C,
`7635c4e` and `b51c4ab` (the scheduler as its own stage, the lease priced in
time, one source interface for recordings and the live camera, the synthetic
live twin, event telemetry).

### Epochs and exclusion (2026-09-01)

Every banked droplet carries its epoch, the window and the registration
hypothesis it was read under, at the granularity of window × hypothesis, so
that with three or more contending registrations the adjudication can run
pairwise over several rounds. A convicted hypothesis is excluded from the
trusted coalition, never deleted: the peel tries the trusted view first and
walks down a ranked ladder of views until one validates. Because exclusion is
reversible, it acts automatically at conviction, and the receipt is
telemetry, not a consent gate. Conviction thresholds adapt to the clip's own
honest epochs. The 2026-09-01 take's log and store are committed as the
fixture (`harness/fixtures/`); its footage is not.

### Time pricing (2026-09-01)

Rules about the beacon count envelope cycles; rules about data count seconds.
As defaults: grace before a lost context is clipped, 2 cycles; a coasting hold
ends after a zero-lock stretch of 8 s; a beacon stream is stale after 1.5
cycles without a fresh chunk (raised to 3 on 2026-12-27); holding for a beacon
after the payload completes, at most 4 cycles (now twice the staleness bound,
at least 4). Profiles without a beacon count windows. Landed: `7635c4e`.

### The audio return channel (2026-09-07)

A return channel over sound may help the emitter but never be required:
nothing about decode, identity or admission may depend on it. It is off by
default and enabled per venue by the operator, because a television in a home
is not a projector in a shared space. Its use, when built, is the lane from
the receiver's receipts to the emitter: "move closer, steady, or add light"
arriving where the person who can act is standing. Nothing acoustic is
built.

## The camera on the bench (24 to 29 December 2026)

### The bench (2026-12-24)

The live camera harvest is exercised on one machine: a plate window driven
over a channel, a camera filming the screen, the receiver decoding live, and a
row per trial. The synthetic twin stays the certification path; the bench is
where photons enter. Landed: `f66033d`, with the live path's cures `5a961c0`,
`951ff56`, `2418a8a` and `50515ae`, the first payload on photons.

### The phase ledger (2026-12-24)

**The liar convicted.** A ring's lock, its CRC-scan alignment, that stands
alone in its window at the bare two passes is held until the clip's loop phase
is known, then banked if it agrees and discarded if not; a lock that agrees
with its sibling rings, or passes three or more, banks and votes; and the
peel's liar elimination searches by lock group first. The first photon
session's 53 liars, droplets that passed their CRC8 and were wrong, were not
corrupted droplets but false locks: a wrong lag with two chance passes exists
in nearly every scan and wins whenever the true alignment scores less, and its
two passers bank as garbage in pairs. Evidence: a brute force of the CRC over
the droplet showed that one wrong symbol never passes and two neighbouring
errors never pass; classifying every lock by loop phase separated 272 honest
locks, within 13 frames of their trial's phase, from 39 false ones scattered
at random; replaying the session's 22 trials under the ledger turned 53
banked liars into 2. Landed: `84551aa`.

### The sight (2026-12-25)

Registration gets its own page on the live camera, ahead of any decode: lock
grade, the plate's offset and the camera move that closes it, the plate's size
against the band the harvests decode in, keystone, roll, sharpness at the
corner marks, exposure. The size band is the plate's fiducial between 125 and
159 pixels at the 360-pixel analysis height, with 150 the target; that is the
content's radius in the frame, which only the framing changes. Landed:
`9d235d4`, `36caa1d`, `285c625`.

### The detector registers a filmed screen (2026-12-25)

Four changes to the corner-mark detector, after the sight's snapshots showed
the cold search finding three marks and the lock living on the tracker: the
candidate cap no longer floods with bezel edges and stripe texture; the
verifier centres a candidate by symmetry rather than anchoring on the stripes;
a failed solve takes the finer, upsampled rung; and the quarter-turn tie
between four alike marks has a margin. On the owner's frames the solve then
held across a wide range of plate sizes where it had held in a narrow band.
Three marks and the centre became a tracked lock in the receiver the same
day, so a corner leaving the frame no longer drops it. Landed: `0d622d3`,
`8bc2ac4`.

### The keyed corner (2026-12-25)

On the keyed plates `a42qx` and `a44qx` the upper-left corner mark is turned
an eighth, its dark lobes along the plate's horizontal, so the four marks are
no longer alike under a quarter turn or a mirror: registration carries the
plate's own labelling, roll reads in full, and a mirrored capture can be told.
A quarter turn would not do, because a plate with one quarter-turned mark is
its own mirror image turned a quarter. The centre target joins every pose as a
fifth point. Evidence: on the first bench with the keyed plate, 37 trials,
registration held at a fiducial of 143.09 ± 0.11 pixels where the unkeyed
baseline had wandered by ± 21.8. Landed: `afbe0ec`.

### Handedness from the keyed plate (2026-12-26)

**C9 amended.** With the mirror flag unset, the receiver asks a keyed plate for
its handedness at registration and flips every frame of a mirrored capture
before decoding; the result says so, and the flag holds for the rest of the
harvest. An explicit flag still rules either way, and an unkeyed plate still
takes its handedness from the flag alone. Landed: `60b3959`.

### The frame clock (2026-12-26)

**F10.** A timestamped capture's looks are regrouped into the frames the
display showed, read from the beacon ring's phases, before any ring is
decoded. A look whose exposure straddled a change is dropped, and a frame the
display skipped leaves a gap in the numbering. The beacon stream's stitch
tolerates a one-frame disagreement between windows. The camera twin (`?cam=`,
`?exp=`, `?phase=` on a synthetic run) emulates a camera over the display, so
the suites prove the clock without photons. The receiver had grouped looks by
the camera's clock, and a 60 fps camera's two looks of one index were two
different display frames about half the time; picking between two clean
frames by noise rank was a coin flip, and the kept sequence duplicated and
skipped frames: 27% bad frame steps and 20% beacon symbol erasures at 40 dB,
where a 24-symbol chunk needs under 2%. The beacon had been marginal on
photons since August for this reason. Evidence: overnight on the clock, 135 of
135 bench trials completed, time to payload fell from 52 s to 39 s on median,
and nine envelopes sealed across windows where one window in 747 had sealed
before. Landed: `a323c7d`.

### The bank hold (2026-12-27)

A beacon bank is stale after 3 envelope cycles without a new chunk index (1.5
before), a field of the receiver and `hold=` in its URL; the whole hold is
capped at twice that, at least 4 cycles; the log says why a hold ended. On
photons a chunk passed about one time in three, so a missing index needed
about three cycles to come round, and the old bound quit just before it: 85 of
the overnight run's banks had ended that way. Landed: `8f2c747`.

### The shutter is not the cause (2026-12-27)

A finding that changed nothing in the code and much in the search: the first 77
trials of a run at a 1/250 s shutter dropped 19.2% of their looks as blends,
against 18.6% at 1/60 s. The blends do not depend on exposure, so they come from the
display's transitions, not the camera's. The owner's question, "shouldn't we
always get one good frame?", also overturned a reading of the clock's gaps as
artefacts of its walk: classified by the phase span across each, the gaps were
real.

### The frame pacer (2026-12-27)

The emitter advances its frame index by counted vsync callbacks: a frame holds
for round(vsync Hz ÷ frame rate) callbacks, two on a 60 Hz panel at 30 fps.
It replaces a wall-clock index read from two drivers, a requestAnimationFrame
chain and a 33 ms timer, which had put one frame in six on the glass for one
refresh or less and one in forty not at all. The timer now only watches for a
stopped vsync. The plate's health record carries frames by refreshes on
screen, the vsync rate and hold, short and long frames, and the lag behind the
wall clock. In the frame clock's walk a look under half the window's median
beacon magnitude is faint and founds nothing, and a triple step numbers +3.
Evidence: on the next bench the plate held every frame for two refreshes with
no short frames, and the beacon's erasures did not move (21%), so the emitter
was not the cause either, which sent the search to the display. Landed:
`dfead31`; the clock's full look record, `5b00617`.

### Emission at 20 fps for the display's settling (2026-12-28)

On a 60 Hz panel the plate emits at 20 fps, so that each frame stays on the
glass for three refreshes and the camera's second and third looks of every
frame are settled. It runs as an overlay the bench applies to both sides
(`{"frame_rate_hz": 20}`); making it the profile's standing rate is open.
With the emitter and the shutter ruled out, the full look record showed the
cause in the display: each frame's first camera look is a partial blend of the
old frame and the new, with a settled fraction of 0.62 on median, a
grey-to-grey time near 10 ms on this laptop panel, and the second look is
settled. The frame clock had founded 28% of its frames on half-settled looks
and refilled the frames it dropped as gaps. The camera saw every frame; the
panel had not finished drawing it. A beacon at four frames per symbol did not
help (15 trials, no envelope sealed, erasures 36%: a longer symbol is more
exposed to a wrong phase). The owner proposed the frame rate as the remedy.
Evidence, on 2026-12-29: with the plate at 20 fps, a Sony α6700 over USB at
1080p60 with a 1/250 s shutter, and the plate 850 pixels across, the envelope
sealed in 30 of 31 steady trials; time to payload fell to 18.4 s on median
from 47 s at 30 fps the same morning (60.5 s on the 24 December baseline);
gaps fell to about zero; the clock's walk was right in 98.6% of its anchor
pairs. Landed: `e4b573b`.

### Tickets, shots and the bench's stops (2026-12-28)

A capture is ordered as a ticket that carries the bench's three presets
(plate, camera, capture), a checklist of the steps no page can set, and the
build date each page must be newer than. The bench applies the ticket, waits
for the checklist, and counts the run as the ticket's evidence; it stops on a
camera the ticket names that the browser does not list, on a plate page older
than the ticket needs, and on a plate window that is pinch-zoomed or too small
for the plate. One evening's trial had run seventeen dead trials on the
laptop's own camera, with a stale plate page and a plate window a touchpad
had zoomed five times. Landed: `d448966`, `5e4cfc3`, `be13e3b`, `7d2b817`,
`80e1924`.

### The attic (2026-12-28)

Three pages, eight beacon configurations, four legacy presets and five
tickets left the harness; v2 stays, as does the array experiment rig; nothing
left history, and the tag `attic-2026-12-28` holds it all. The list and the
reasons are in [the attic](attic.md). Landed: `f66be71`.

### The beacon reads as the bank (2026-12-28)

The bench reports the beacon by its bank, sealed at which window and when,
else the indices in hand, rather than by each window's own lock. The envelope
is 240 emission frames (5 chunks × 24 symbols × 2 frames), 12 s at 20 fps,
and outlasts the 8 s window, so a window's own lock rarely completes while the
bank seals across three or four windows; the owner read the discrepancy as
window length against envelope length before the figures confirmed it. The
window stays the receiver's data-priced unit and the beacon's rules count
envelope cycles. A beacon at one frame per symbol is not a remedy: the
two-frame symbol is what founds frames and flags gaps in the clock. Landed:
`c48a6e6`.

### The GPU pipeline, stages 1 and 2 (2026-12-28)

The camera grab and the ring sampler move to the GPU; everything after the
sampler's crossing stays on the CPU. Stage 1, the grab: the capture worker
downsamples each camera frame as a WebGL2 texture (a box mean exact to the
CPU's), with three readback buffers in flight behind fences, delivered in
order; the first frames of a session time the GPU path against a plain copy
and keep the cheaper, so a machine whose frames are not hardware-decoded loses
nothing. Stage 2, the sampler: in the decode worker the window's frames become
a 2D-array texture and one fragment per ray reproduces the CPU sampler's
arithmetic; the contours come back in one read. The CPU sampler stays as the
path without WebGL2 and as the parity oracle. The grab had cost 13.9 ms a
frame, the readback of a 3 MB frame; the decode 10.6 ms a look, of which the
radial sampler was 8.0. Evidence: the grab fell to 4.3 ms a frame; the gaps
fell from 1,879 across the previous run to 38 across 136 windows; in
the 27 trials of a 35-trial run read for the beacon, every envelope sealed, and
the run's time to payload was 14.1 s on median; the decode fell to 2.2 ms a
look on the twin. Landed: `5dc46b4` and `9617e22`
(stage 1), `bce7cdc` (stage 2).

### The knife-edge (2026-12-29)

Both samplers detect the edge crossing with a margin of 1e-5 on the
threshold, keeping the choice the CPU sampler always made; both take the first
of two slopes within 1e-6; the GPU samples by exact texel fetches with float
weights; and the 8-bit twin under the parity oracle is the standing check for
any change to a sampler. The first field run on the GPU sampler sealed 47 of
49 envelopes, but at window 9 on median where the morning sealed at 4, with
chunk passes down from 2.9 to 2.4 a sweep and the data rings unchanged. The
oracle had covered float frames only. On 8-bit frames a blended look's
midpoint plateau normalises to exactly 0.5, the threshold; float64 lands on it
and takes the first ramp, float32 lands a hair under and takes the second,
two edges apart; the beacon, with the smallest amplitudes, paid first.
Evidence: the 8-bit twin under the oracle, 1.87 million rays, a worst
disagreement of 0.005 units (one radial step) on 8 rays in 600 thousand, and
no found mismatch. The parity on camera frames is a queued bench ticket.
Landed: `eca169f`; the ticket, and the oracle as a capture setting,
`b16eb6a`.

## Open questions

- The analysis width, since 2026-12-25: 640 pixels today. 960 or 1280 would
  give the decoder more pixels per unit at the same framing, at 2.25 to 4
  times the scan and ring-buffer cost.
- 20 fps as the profile's standing rate rather than an overlay, and the
  window's bounds (8 s by default) as fields of the capture preset.
- A shorter beacon envelope, so that it fits one window at 20 fps.
- Stage 3 of the GPU pipeline: frames staying on the GPU from the grab to the
  sampler.
- The GPU sampler's parity on camera frames: a bench ticket is queued.
- Which parts of the decode the suites should certify, at what cost: three
  tiers were proposed on 2026-12-28 and are not built.

## Paths not taken

- **The training window** (v4 clause 4): refuted before it was built.
- **A beacon at four frames per symbol** as the remedy for blended looks
  (a44qx, 2026-12-28): 15 trials, no envelope sealed, erasures 36%. It stays
  available; it is not the remedy.
- **A beacon at one frame per symbol**: the two-frame symbol founds frames and
  flags gaps in the frame clock; at one frame per symbol the clock loses its
  reference.
- **A time-aware walk** in the frame clock, numbering frames by the camera's
  timestamps (2026-12-27): withdrawn before it was built, because the gaps it
  would have closed were real frames the camera had caught only blended.
- **A lattice clock**, numbering frames by the camera's time lattice (proposed
  2026-12-28): not needed once 20 fps removed the blends from the looks that
  matter.
- **A rotating indicator on the plate** to flag blended frames (2026-12-28):
  not built; the beacon's own phases already classify every look.
- **The amplitude split weighted toward the first harmonic** (2026-08-24):
  refuted; the tracker does not weigh it (F5b).
- **The v4 geometry dividend** (a42v, a42u): see v4 clause 3.
