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

The record starts with the three days of field work before the design froze
its first contract. Profiles v1 and v2 (the first half of August 2026) came
before it: v1 emitted at 15 fps for a 30 fps camera as a defence against
rolling-shutter tears, and v2 moved the base ring to the outermost edge and
brought the first harmonic back as a registration guide. v2 is kept as the
suites' test substrate, and its archived clips still decode; v1 and the v2
rate variants (20 and 30 fps) were removed on 2026-08-21 (the prune).

## Contents


**Before the contract (13 to 15 August 2026)**

- [Registration marks carry contrast, not brightness (2026-08-13)](#registration-marks-carry-contrast-not-brightness-2026-08-13)
- [The floor and the kit (2026-08-15)](#the-floor-and-the-kit-2026-08-15)
- [The trough packing (2026-08-15)](#the-trough-packing-2026-08-15)
- [Rate negotiation is point-to-point only (2026-08-15)](#rate-negotiation-is-point-to-point-only-2026-08-15)

**The v3 plate (15 to 23 August 2026)**

- [Three bands (2026-08-15)](#three-bands-2026-08-15)
- [v3 ruling 1 (2026-08-15)](#v3-ruling-1-2026-08-15)
- [v3 ruling 2 (2026-08-15)](#v3-ruling-2-2026-08-15)
- [The fill-shade plate (2026-08-16)](#the-fill-shade-plate-2026-08-16)
- [The layer model (2026-08-16)](#the-layer-model-2026-08-16)
- [v3.1 amendment 2 (2026-08-17)](#v31-amendment-2-2026-08-17)
- [Floor-first development (2026-08-17)](#floor-first-development-2026-08-17)
- [The inverted ladder (2026-08-21)](#the-inverted-ladder-2026-08-21)
- [Lags compare in frames (2026-08-21)](#lags-compare-in-frames-2026-08-21)
- [Versioned carriage rules (2026-08-21)](#versioned-carriage-rules-2026-08-21)
- [The prune (2026-08-21)](#the-prune-2026-08-21)
- [The capture path (2026-08-22)](#the-capture-path-2026-08-22)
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
- [v4 clause 1 (2026-08-29)](#v4-clause-1-2026-08-29)
- [v4 clause 2′ (2026-08-29)](#v4-clause-2-2026-08-29)
- [v4 clause 3 (2026-08-29)](#v4-clause-3-2026-08-29)
- [v4 clause 4 (2026-08-29)](#v4-clause-4-2026-08-29)
- [The rotor (2026-08-29)](#the-rotor-2026-08-29)
- [Frame type 1 (2026-08-30)](#frame-type-1-2026-08-30)
- [The array as the A/B fixture (2026-08-30)](#the-array-as-the-ab-fixture-2026-08-30)
- [The inner-ring rescue (2026-08-30)](#the-inner-ring-rescue-2026-08-30)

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
- [The keyed corner (2026-12-26)](#the-keyed-corner-2026-12-26)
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

**Steering the receiver, and the beacon as a construct (30 to 31 December 2026)**

- [The look triage (2026-12-30)](#the-look-triage-2026-12-30)
- [The beat in runs, and the lattice pacer (2026-12-30)](#the-beat-in-runs-and-the-lattice-pacer-2026-12-30)
- [The beacon as a construct (2026-12-30)](#the-beacon-as-a-construct-2026-12-30)
- [Two distinct reads seal a component (2026-12-31)](#two-distinct-reads-seal-a-component-2026-12-31)
- [The header slots staggered in time (2026-12-31)](#the-header-slots-staggered-in-time-2026-12-31)
- [The kinds alternate in time (2026-12-31)](#the-kinds-alternate-in-time-2026-12-31)
- [The clock's pick (2026-12-31)](#the-clocks-pick-2026-12-31)
- [The rendered emission (2026-12-31)](#the-rendered-emission-2026-12-31)

[Open questions](#open-questions) · [Paths not taken](#paths-not-taken)

## Before the contract (13 to 15 August 2026)

### Registration marks carry contrast, not brightness (2026-08-13)

**Nothing on the plate may be brighter than its field.** The first plates'
registration mark was a QR code whose light modules were white (0.95 of full
scale) on a mid-grey field (0.62): the brightest thing on the screen. A
phone's auto exposure metered on it and crushed the low-contrast rings, worst
of all under the advice then given to lock focus and exposure on the mark.
The owner saw it while watching the phone lock focus: "I think the brightness
of the white in the QR is throwing off the contrast." The mark became dark
modules on the field's own grey, so the finder scan reads contrast and the
exposure reads the field, and the profile validator has warned ever since
when the mark's light shade out-brights the field. Evidence: at about a metre
through the 1× lens, the base ring's symbol error rate was 0.85 on the day's
second set of takes and 0.034 on the third, filmed that evening after the
change; the collapse had been filed under lens geometry. The white had been
doing a second job, lifting the scan threshold above the rings, so removing
it exposed ring chords as false finder candidates and brought the decoy rule
forward (see Paths not taken, the autofocus collar). Landed: `ee2f707`. The
QR itself left the plate with v3 and v4; the rule outlived it, and no plate
since has carried an element brighter than its field.

### The floor and the kit (2026-08-15)

**A bare phone and a screen must complete the link, handheld.** Accessories
that improve the odds under a given capture — a tripod, a brace, a polarizer
on the phone, a lamp behind the screen — are welcome and never required, and
no protocol step, rate or claim may assume them. The owner's ruling on the
day of the first full carriage, which was filmed braced, handheld and
deliberately angled: a tripod "would be nice but ideally you shouldn't need
to carry a tripod around for this to work", and of the polarizer, "not
necessary for function but improves your odds under varying capture
conditions. That class of accessory gets the thumbs-up". The same morning the
owner asked whether filming should have to be square to the screen; it does
not: the decoder is to tolerate the angles a hand gives it, including the
deliberate tilt that steps out of a glare. The perspective correction of that
afternoon (`e506f98`) and the corner marks that followed (v3.1 amendment 2)
are the consequences. Floor-first development (2026-08-17) extends the floor
to the camera and the computation. Every range and reliability figure on the
progress page is read against this floor: a tripod, a brace or a telephoto
zoom in the setup is a lift, and is named as one.

### The trough packing (2026-08-15)

**Four modulated edges in three bands' footprint.** The plate's three bands
modulate four edges between them: the innermost band its outer edge only, the
outermost its inner edge only, and the middle band both, so that each gap
between bands becomes a trough with a modulated edge on either side, and a
fourth ring's worth of bandwidth fits where three rings stood. The outermost
circle stays flat and takes three jobs: the unit of length (F4), the crop
guard, and a tilt gauge, an unmodulated conic the pose can be read from. The
owner's geometry, "the same footprint as our existing rings but with one
extra ring's worth of bandwidth and a free guard"; the sketch it replaced had
modulated both edges of every ring and grown the plate by a tenth or two of a
unit to make room. Two rulings of the same afternoon rode on it, v3 rulings 3
and 4: the constellation ladder — sixteen, sixteen, eight and four phase
steps across the four edges, the coarsest on the base edge, and thirty-two,
thirty-two, sixteen and four in the high-rate preset — and an amplitude
budget of 0.090 per edge, which the trough guards fix exactly, with a
first-harmonic pilot of 0.030 on every edge, because the one v2 ring whose
pilot was 0.020 had been the first to fall to the pose trap. The amplitude
ruling was accepted provisionally ("We can tweak values later if needed.")
and still stands in the v3.1 profile. Landed with the v3 emitter: `9ac001a`.
The ring table on the architecture page is this geometry with its ladder
inverted (2026-08-21); the fourth band the packing made unnecessary is the
subject of Three bands, below.

### Rate negotiation is point-to-point only (2026-08-15)

**A link between two devices may negotiate its rate; a broadcast never does.**
A receiver may feed its pass rates back to an emitter, so that a clean link
speeds up and a lossy one slows down in the manner of a transport's window —
but only between two devices. A screen facing many watchers runs at its
profile's rate, and the fountain is its rate adaptation: every watcher
collects at its own quality and merely finishes at a different time. The
owner's design: "If you have two phones in a box facing each other, that's a
different game than thousands of phones in a stadium filming a screen." The
envelope's capability byte (byte 12 on the architecture page) was reserved
for it as the hello of a link that can negotiate; today it carries one bit,
60 fps capture, and nothing negotiates on it. A rate-report message was
sketched for the return path and is not built. The return path itself, when
built, is the audio lane for a phone filming a screen (see 2026-09-07) and
the facing screen's own light when two screens face each other. The two
beacon trims under Paths not taken followed from this ruling.

## The v3 plate (15 to 23 August 2026)

### Three bands (2026-08-15)

**Three ring bands, not four.** The data rings stay within three bands, four
modulated edges (A outer, B inner, B outer, C inner). A fourth band is parked:
the packing of the gaps between bands had already taken a fourth channel out
of three bands' footprint without growing the plate; a fourth band would have
pushed the flat circle outward and shrunk everything at a fixed render size;
and cheaper capacity rungs (tiling, the high-rate preset, 32 phase steps) come
first. It reopens on evidence only: if the validator's guards on the gaps
between bands prove over-conservative in the field, or, the owner's clause, if
4K-class displays supply the pixels for it. Ruled the afternoon the v3
contract froze; landed with the v3 emitter: `9ac001a`.

### v3 ruling 1 (2026-08-15)

**Two presets, one droplet size each.** v3 has a resilient preset with 24-bit
droplets and a high-rate preset with 48-bit droplets, and within a preset every
ring carries the same droplet size, so every ring's droplets are views of the
same blocks and all of them pool into one peel. Ruled on the afternoon of
2026-08-15, the contract frozen that evening. Landed the next day with the v3
emitter and decoder: `9ac001a`, `fcf1d7c`, `3d64b94`.

### v3 ruling 2 (2026-08-15)

**The steady state is QR-free.** The plate carries no QR while it runs; the
envelope rode a countdown QR at each loop boundary instead. v4 clause 1 later
omitted the QR altogether. Landed: `9ac001a`.

### The fill-shade plate (2026-08-16)

**The plate's dark field is the fill shade, not black.** The bands, the corner
marks and the centre target render at the plate's fill level, 0.32 against a
background of 0.62 on a 0 to 1 scale, a contrast of 0.30; only the countdown QR
of the v3 era kept a dark 0.05. A full-dark field would steer a camera's auto
exposure and crush the rings' contrast, and it failed the matched-mean rule
that holds the plate's centre at one mean luminance whether it shows the
countdown face or the steady face: a mismatch of 0.17 against the 0.05 bound at
full dark, 0.029 at the fill shade. Detection is self-normalised and the marks
are large, so the low contrast the flicker bound already buys (F1) is the right
spend here too. The owner's call, the day the v3 emitter landed: "fill shade
should be fine over full dark so we don't blow out our contrast". Landed:
`9ac001a`.

### The layer model (2026-08-16)

**Four layers say where a problem lives.** Physical: screens and cameras, with
brightness, contrast, frame rate and exposure. Signal: the rings' modulation
and registration, with the beacon as each plate's negotiator. Information:
droplets and their ledgers, a rateless transport that rebuilds a payload from
fragments gathered by any tile, camera or clip, without acknowledgments. Above
them, the archive the recovered payload is filed into. The envelope carries
fields of both the signal and the information layers, the one overlap, named
rather than fought. At the information layer a droplet is one piece of a whole
that any large enough set rebuilds: the design borrows the promise and the
assembly of TCP and the erasure coding and parity of RAID, and none of TCP's
conversation. The owner's frame, stated on the first v3 field day; the day's
two field failures fall on different layers, the angled take's registration at
the signal layer and the array's tile identity at the information layer.

### v3.1 amendment 2 (2026-08-17)

**Quadrant swap-target corner marks.** The corner marks are quadrant
swap-targets, whose crossing points are exact under perspective, read by
saddle-first registration. A bullseye's centre is biased under tilt, because a
circle images as an ellipse whose centre is not the circle's; lines map to
lines under a homography, so a crossing point does not move. Evidence: the
saddle suite's tilt referees at 30° and 45°, and a field take at 45° that
carried under saddle registration on 2026-08-22, on a pre-scan rung that sat
inside the 45° scale band by coincidence; the ladder was widened to cover the
band on purpose the same day. Landed: `4791c7d`, `2d8f61b`; the widened
ladder, `d0cd348`; the finer rung for small marks and multi-plate
registration, `a2ea16e`, `0e3caf7`.

### Floor-first development (2026-08-17)

**The phone is the platform.** The project optimises for the capture a phone's
camera app can make: 1080p at 30 or 60 fps, an auto exposure that cannot be
switched off, a rolling shutter, a frame rate that wanders under thermal
throttling. Those quirks stay in the benchmark, and the recordings that count
are phone recordings. A camera with manual controls, higher frame rates or raw
output is welcome as an instrument that freezes one of the phone's confounds at
a time, and nothing in the protocol may require one: a higher frame rate that
helps is taken, nothing may depend on it. The same floor holds for computation:
encoding and decoding should be doable on a phone alone, so a stage's cost is
weighed against a phone's processor (2026-08-21; the decode and encode speedups
`70efb4f` and `5df3d72` followed). Ruled by the owner during the search for a
bench camera, as the candidates were escalating toward capabilities no phone
has. The Sony α6700 of the December bench is such an instrument, not the
platform; a phone filming handheld at range remains the test the project
answers to.

### The inverted ladder (2026-08-21)

**The base ring moves innermost.** The ring configurations are mirrored
across the radii: the most robust constellation (four phase steps, layer 0,
the base) sits at the innermost edge and the fine constellations move outward.
The rates travel with their configurations, so every flicker product is
unchanged. Registration error is leveraged by radius, so the outermost edge
takes the largest pixel displacement per unit of pose error, and the base's
droplets are the longest exposure to a CRC failure on the plate; both push the
base inward. The first complete v3 field carriage ran this way before the
ruling made it the default. The trial preset that preceded the ruling
(`70d2aee`, 2026-08-17) was the owner's proposal, made the evening of the
first field decode under quadrant marks, in which the innermost fine ring
out-delivered the outermost base ring at range; the owner also judged the
inverted plate better to look at. The "classic" preset keeps the original
order for clips filmed before it. Landed: `8222f08`. The architecture page's ring table
was corrected to this order on 2026-12-29.

### Lags compare in frames (2026-08-21)

**A ring's alignment lag counts that ring's own symbols**, so the only
quantity comparable across rings is lag × frames per symbol, the window's
start frame. Every cross-ring comparison (the lag consensus, the quarantine
of a ring that disagrees with it, and the admission of a ring on its siblings'
consensus) normalises to frames, with a tolerance set by the coarsest ring in
the comparison. This is what made a per-ring frames per symbol safe to vary,
and what pacing rests on. The owner asked whether lags could be compared at a
known ratio; this is the answer. The first paced field clip proved it on
footage the same night: lags of 169, 113, 85 and 85 symbols at 2, 3, 4 and 4
frames per symbol named one window start within two frames. Landed:
`90658e0`.

### Versioned carriage rules (2026-08-21)

**The droplet subset rule and the carousel length are versioned contract
items.** Both ride in the profile's carriage (`subset_version`,
`carousel_version`); a profile that declares neither gets version 1, so every
archived clip decodes unchanged. Subset rule 2 derives each ring's forced
degree-1 seeds from the ring's own seed and scales the degree cap with K (8, or
K/4 when that is larger), so four rings seed up to twelve distinct blocks
instead of three; at K=73 in the high-rate preset, rule 1 had reached 71 of 73
blocks at 120 droplets and never completed, and rule 2 completed at 112.
Carousel rule 2 sizes each ring's carousel to the loop, never shorter than
2K+12 slots, so a fast ring's surplus airtime carries new droplets instead of
repeats: at K=16 and a 60 s loop the four carousels went from 44 slots each to
44, 53, 71 and 71, and the slots that paid went from 44 to 70 of the 70 that
fit. The peel falls back across subset versions, ranking a validated peel over
an honest partial over a completed-but-invalid one, so a clip filmed under the
old rule needs no setting; the decoder derives a droplet's slot from its
position and needed no change. The owner approved each change before it was
built. The hazard the carousel change was proposed on, a repeat read past the
wrap entering the peel under the wrong subset, was not real: a droplet's CRC
binds its slot, so a repeat read at a shifted slot fails its check, and the
repeated airtime had been dead, not corrupt. Landed: `13a1603`, `37fb3c7` (the
loop readout that made the carousel period legible), `c143741`.

### The prune (2026-08-21)

**A selectable standard that is more liability than benefit goes.** Profile v1,
the v2 rate variants at 20 and 30 fps and the high-rate-classic preset were
removed from the code and from the harness pages, with their tests, under the
owner's rule that the old standards go when they are more liability by existing
than the benefit they would likely give. Every selectable standard is a surface
for a mismatch between what the emitter shows and what the receiver expects,
and mismatch, not optics, had cost three field trials that month; these bought
nothing against it. A clip filmed in a removed profile decodes only from the
history that still holds its builder. The v2 profile at 15 fps stays as the
suites' test substrate, and the classic ladder stays for clips filmed before
the inverted ladder. One test's coverage left with the rate variants and has
not been rebuilt at v3: the torn-frame regime with no clean duplicate frame to
select, the hardest exercise of the row-time repair. Landed: `6f668c1`. The
same rule retired more in December ([the attic](attic.md)).

### The capture path (2026-08-22)

**The receiver's capture is keyed to a target fiducial, not a crop width.**
The frame handed to the decoder is scaled so that the plate's fiducial lands
near 122 pixels, the value the old 1024-pixel cap on the crop's width had been
producing for every near plate by accident (the crop was 8.4 fiducials wide,
so the fiducial cancelled), which is why a closer camera had bought nothing;
the crop box is the plate's projected extent plus slack scaled to the sway
observed between probe instants (0.30 fiducials plus half the sway; zero sway
on braced footage), and it reaches every tile of an array by the declared
layout; the pre-scan ladder gained a 1280-pixel rung so that the 45° scale
band is covered on purpose rather than by the coincidence that had carried
the 45° take; and the corner-mark search takes a 2× upsampled rung when fewer
than four marks are found. Two questions of the owner's shaped the day:
whether the capture could be cropped to the plate, which found the ceiling,
and whether the decoder's input could be scale-fixed, which set the order of
the fixes. The order was load-bearing: the scale key had to land before the
tighter margin, or the 45° take would have been pushed past its registration
ceiling. The ladder was widened rather than the registration's ratio gates
loosened, and the measurement then showed the gates right: at 45° and 1920
pixels the two most foreshortened corner marks measured 21% and 33% too
large. Capture area fell 7 to 10 times, memory per window from about 700 MB
to under 100 MB, and the 45° decode's wall time from 160 s to 82 s, with
byte-identical droplets. Landed: `a2ea16e`, `d0cd348`, `7a4df31`, `3d0707a`,
`f2530a9`.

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
Before any seal the operator's declared profile stands in for the identity, and
a resumption in grace banks provisionally until the next matching seal. The
session id never enters the fountain code, so content and identity separate
cleanly; a content switch within one session changes the tag and must split.
Two of the owner's principles stand under it. A signal is identified by the
information it carries, not by its place in the frame, and plates in an array
coordinate nothing but their signals (2026-08-16, after the first six-plate
capture banked nothing: the ledger knew emitters only by their order in each
window and read every tile with the base tile's seeds, so its guards
quarantined the other tiles' droplets as poison); droplets were keyed by tile
seed first (`ca30eff`) and by content since the lease. And a receiver always
wants content it does not hold and is always safe to ignore content it holds
(2026-08-22), the rule the content key serves: the same content pools wherever
it was seen, and a duplicate is dropped as a duplicate. The store's export
format moved to a second version with no import path for the first; backward
compatibility was ruled not required this early in development (2026-08-23),
and a store in the old format is refused rather than converted. Evidence: a
field clip at 5 ft bound and peeled byte-identically to the runs before the
lease, and a second clip decoded against the carried store answered in zero
seeks. Landed: `366c459`.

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
frames per symbol, kept as the rate lever. The field comparison that followed
refuted the lever at both ends: a44q locked more cleanly but bound three times
slower close up and banked nothing at 13 ft (4 m), where a42q had sealed in
one window. Slower symbols were not the remedy for the beacon's lock; a44q
remains for unmagnified range or low light. Their keyed-corner editions a42qx
and a44qx (2026-12-26) are the plates in use. Landed: `5aaa7a4`, `f819d0b`.

### v4 clause 1 (2026-08-29)

**The envelope QR is omitted.** The beacon carries the envelope alone; freeze 0
is the posture. Built ahead of the ruling, with freeze 0 on 2026-08-26, and
ratified with the contract on 2026-08-29. Landed with `f8c7f01`.

### v4 clause 2′ (2026-08-29)

**Identity by shape: the three-section centre target.** The owner's proposal
of 2026-08-27, built the same day and ratified with the contract on
2026-08-29. The bullseye and the
breaker retire into a three-section centre target, and on an array the
designated tile carries the inverted variant, so tile identity reads from the
shape alone. Landed: `5aaa7a4` (a42q, the centre revision). Since 2026-12-26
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

**The training window, refuted by its own build.** A known sequence at the
loop's start, for the receiver to calibrate on, was ruled, built and reverted
the same day. With the window present, a lock from the loop's start banked no
droplets where the same capture had banked 45 without it, and a window of
repeated header droplets banked one of them, the one at its native slot: a
droplet's CRC binds its slot to its position in the stream, so the receiver
already knows where it is, and any prefix shifts every droplet off its slot.
Freeze 0 is the standing posture instead. In withdrawing the window the owner
set the rule that an emitter carries only the data of its own transmission,
so a calibration sequence does not belong on a data plate; an array could give
one tile to it, since the tiles share a frame clock, and that training tile is
banked for the array era, not built. Built and reverted without a commit of
its own; `39dff21`, which points the code at the v4 contract, records the
refutation and the banked training emitter in its message.

### The rotor (2026-08-29)

**The beacon's chunks are whitened by a rotor.** Chunk content is positional,
so a single plate's envelope has near-constant chunks (zero tile and grid
fields, freeze 0), the demodulator's weakest case, and one chunk index had
never passed its CRC across about 45 s of held windows: every retry was the
same experiment. The owner's remedy, after Enigma's rotor: a stream that never
sits still on the air, read back by a receiver that knows the step. As built,
the stream carries four envelope cycles, one rotor step each; a data chunk's
bytes are XORed with a fixed mask per step and index, the chunk's first byte
names the step in the clear, the CRC8 covers the clear bytes so that a
corrupted step bit fails the check instead of banking garbage, and step 0 is
the identity, so every earlier clip decodes through the same path. The
accepted cost is that the receiver's filter on that first byte admits 21
values instead of 6; the owner's word on the trade: "the whole project is a
series of day-scale builds and we can always revert". Landed: `d6e7488`.

### Frame type 1 (2026-08-30)

**The payload carries its own CRC16.** A standing rule of its own, outside the
v4 contract, ruled on the night of the a42u take: the self-frame's type 1
appends a CRC16 of the payload outside the length field, so a type-0 reader
parses it unchanged, and a completed peel validates by it, with the envelope's
fingerprint when the identity is known. A peel that completes on poisoned
droplets must be caught by the payload itself, not only by the identity
layer. Landed: `85ba087`.

### The array as the A/B fixture (2026-08-30)

**One capture, several beacon configurations: the array is the controlled
experiment.** The owner's design: the tiles of a 2-up or a 6-up carry
different beacon configurations inside one capture, so every condition of the
capture is shared by construction; a 2-up is an A/B, a 6-up a six-point sweep.
Phase 1 gives each tile its own beacon code while geometry, family and the
symbol clock stay uniform across the array, which the validator enforces;
per-tile data-ring ladders are banked as phase 2. The rig's first twin found
that a 2-up's pre-bind chunk bank mixed the tiles' envelopes, which differ at
the tile byte, so arrays ran with windows no shorter than the envelope cycle
until the per-emitter beacon streams of the continuous receiver retired that
rule on 2026-09-01. Landed: `e308e77`.

### The inner-ring rescue (2026-08-30)

**Rescue the beacon in place before any reallocation.** The owner asked
whether the beacon could be rescued where it sits, on band A's inner edge,
before a new plate moved it. Since the field verdict on the v4 geometry
dividend had convicted the relative excursion, not the pattern's speed, the
rescue spent the beacon's budget on higher harmonics instead of deeper ones:
a42k, harmonics 2, 3 and 5 with no first harmonic, at the working
configuration's amplitude budget of 0.075, and a42c, the same shape at two
thirds of the excursion (0.050). Dropping the first harmonic showed it was
load-bearing for the phase tracker at four phase steps and two frames per
symbol, so the first-harmonic-free ladder got a pair anchor on the second and
third harmonics, gated to the frames where the pair agrees with itself. On
camera at 5 ft both codes peeled complete and the fifth harmonic survived at
7 to 9 dB over the second, but neither cold-locked the beacon: both bound
through the bank in windows 5 to 8 where the working configuration had bound
in window 3, and the gated tracker was field-neutral on the same clips. The
owner dropped the circularity lane (a42c, the beacon drawn nearer a true
circle by its smaller excursion); a42c went to the attic on 2026-12-28, and
a42k stays as the array rig's variant. Landed: `c3660b2`, `016b226`.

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
two passers bank as garbage in pairs. Of the six remedies laid out that
night, the owner chose the phase ledger and elimination by lock group.
Evidence: a brute force of the CRC over the droplet showed that one wrong
symbol never passes and two neighbouring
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
content's radius in the frame, which only the framing changes. The owner
asked for a registration-only preview ahead of the full decoder, to see the
lock's grade and the camera move that would better it; the sight is that
preview. Landed: `9d235d4`, `36caa1d`, `285c625`.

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

### The keyed corner (2026-12-26)

On the keyed plates `a42qx` and `a44qx` the upper-left corner mark is turned
an eighth, its dark lobes along the plate's horizontal, so the four marks are
no longer alike under a quarter turn or a mirror: registration carries the
plate's own labelling, roll reads in full, and a mirrored capture can be told.
A quarter turn would not do, because a plate with one quarter-turned mark is
its own mirror image turned a quarter. The centre target joins every pose as a
fifth point. Evidence: on the first bench with the keyed plate, 37 trials,
registration held at a fiducial of 143.09 ± 0.11 pixels where the unkeyed
baseline had wandered by ± 21.8. Landed: `afbe0ec` (its message dates the
ruling 2026-12-25, a day early).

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
photons a chunk passed about one time in four (1.43 passes per beacon window
over the overnight run's 676 windows; the first eight trials had read one in
three), so a missing index needed three to four cycles to come round, and the
old bound quit before it: 85 of the overnight run's banks had ended that way.
Landed: `8f2c747`.

### The shutter is not the cause (2026-12-27)

A finding that changed nothing in the code and much in the search: the first 77
trials of a run at a 1/250 s shutter dropped 19.2% of their looks as blends,
against 18.6% at 1/60 s. The blends do not depend on exposure, so they come from the
display's transitions, not the camera's. The owner's question, "shouldn't we
always get one good frame?", also overturned a reading of the clock's gaps as
its own bookkeeping: classified by the phase span across each, the gaps stood
at real displayed frames, which the next day's full look record showed the
camera had caught only blended, not missed (the display's settling, below).

### The frame pacer (2026-12-27)

The emitter advances its frame index by counted vsync callbacks: a frame holds
for round(vsync Hz ÷ frame rate) callbacks, two on a 60 Hz panel at 30 fps.
It replaces a wall-clock index read from two drivers, a requestAnimationFrame
chain and a 33 ms timer, which frame durations measured from the camera's kept
looks had seemed to convict of putting one frame in six on the glass for one
refresh or less; that reading was wrong, an artefact of dropped first looks,
and was retracted on the pacer's own bench, so the pacer stays for its
determinism rather than as a remedy. The timer now only watches for a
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

Three pages, eight beacon configurations, three legacy presets and five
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

## Steering the receiver, and the beacon as a construct (30 to 31 December 2026)

### The look triage (2026-12-30)

**The receiver samples one look per displayed frame first, and the rest only
where the display's beat is unsure.** A 60 fps camera over a 20 fps plate
takes three looks of every displayed frame, and the ring sampler on the GPU had
been sampling all of them. The frame clock already told the looks apart after
the fact; the triage predicts them before the sampler runs. It fits the
display's **beat**, the lattice of frame changes at the panel's refresh
period, from the clock's own straddling looks of the previous windows, carries
it into the next window, and labels every look by its place in the lattice: a
clean look near the centre of a frame's hold is a **pick**, a look near a
change is a straddler. In steer mode the picks are sampled first, one per
frame; the clock walks them; and where the clock's verdict disagrees with the
beat, the window's other looks are sampled as the fallback. Shadow mode, built
first, computed the plan on every window and steered nothing, so that the
plan's agreement with the clock could be measured before it was trusted: the
per-window agreement between the carried beat and the clock's own frames, and
the ceiling the window's own beat would reach.

Evidence, on the bench with the camera at 1080p60 and 1/250 s over the plate
at 20 fps: in steer mode every window steered, 34 to 36% of the looks were
sampled, the GPU job's looks, upload and readback fell to a third to a half,
droplets per window did not fall (11 to 19 against 12.9), the time to payload
halved (about 12 s on median against 25), and the plate window stalled a third
as often, because the receiver's GPU job had been competing with the plate's
own rendering for the same GPU process. Steer became the receiver's default
the same evening; `?triage=shadow` keeps the measuring mode and `?triage=0`
turns the triage off. Landed: shadow mode `355a5ed`; steer mode `fef839a`; the
default `9f69ebe`.

### The beat in runs, and the lattice pacer (2026-12-30)

**The beat is one lattice shifted by whole refreshes at the plate's stalls,
and the emitter keeps the lattice instead of the frame count.** The first
shadow bench showed the carried beat holding for two or three windows and then
agreeing with the clock anywhere from 13 to 98% of the time. It was not drift.
The frame pacer never skipped a frame: when the plate window stalled, the
emission fell behind the wall clock by the stall and every later frame change
moved by whole refreshes, so the lattice jumped (267 jumps in 234 windows,
every one of them ±16.7 ms, one refresh of a 60 Hz panel) and a period fitted
across a jump tilted by a tenth of a millisecond, which is 50 ms of phase by
the end of the next window. Two changes. The receiver's fit became one lattice
in **runs**: a chain walk in time order finds the break points where the
changes sit a whole refresh from the run before, each run keeps its own phase,
only the period carries across windows (the median of the last eight locked
windows), and a window's straddlers narrow its brackets so that a step cannot
hide inside them. The emitter's pacer became the **lattice pacer**: the frame
index follows the refresh count, so a stall skips the frames whose refreshes
have passed and the display's grid holds across it (`?pace=hold` keeps the
old pacing). Beside them, three small changes of the same afternoon: the clock
numbers a gap of four frames or more by the elapsed time rather than the
phase, the capture's grab pool grew from 3 frames to 16, and a plate stall is
told from the camera's own drops by the plate's heartbeat.

Evidence: with the plate in Chrome beside the receiver the plate window had
held one frame for nine or more refreshes 59 times in 13 minutes and lagged
the wall clock by 33 frames a trial; with the plate in another browser on the
same GPU the long holds, the lag and the receiver's phase resets vanished, so
the choke was the browser's GPU process, not the GPU. After the lattice pacer,
the carried beat's agreement with the clock rose from 58–84% to 93–97% of
looks, the ceiling from 92–97% to 98–99%, the clock's phase resets fell from
six a trial to none to three, the lattice's label fit locked on every window
where it had locked on none, and the panel's refresh period measured 49.95 ms
(60.06 Hz) in the camera's time. The jumps that remain, under one a window,
are transients of the compositor's presentation latency, which neither pacer
nor receiver can see from a canvas. Landed: the beat in runs `153b9d5`; the
straddle rule, the carried period and the lattice pacer `9265b21`; the three
small changes `84612c8`.

### The beacon as a construct (2026-12-30)

**The identity rides the data rings; the beacon ring is retired from the new
family, and its band carries data.** The beacon had been the control ring
since August: a ring of its own carrying the 20-byte envelope as a stream of
chunks, sealed when all five chunk indices were in hand. On the bench at 20
fps it sealed, but as a coupon collector: about one chunk caught a window,
random among the five, so the first four arrived in three or four windows and
the fifth took five to ten more. Over 25 steer-mode trials the envelope
sealed at window 14 on median and never in 14 of them, while the payload
completed in 16 s. The practitioner's observation settled the direction: the
receiver has to process the image to reach the beacon in any case, so a
separate control channel cannot admit or exclude an emitter before the rings
are read, and what the envelope carried that the receiver needs (the content
fingerprint and the session) fits in the data rings' own headers.

Ruled, with the profile named **a5aa**: the identity rides the data rings as a
second header kind, **header B**, four slots after each ring's header A, its
two bytes either the wire's CRC16 (the content fingerprint) or the low half of
the session id; the kind is bound into the droplet's CRC8 by an XOR twist, so
a receiver that declares no header B reads nothing at those slots and a header
B receiver on a plain plate reads no identity. The identity's **tag** is a
CRC16 over the session, K and the fingerprint. The **seal** is the same
identity read twice, which does what the envelope's seal did: binds the lease
context, adopts the operator ledger into the content ledger, and holds,
coasts, and releases as the lease always has. No descriptors travel: the
operator's declaration of the plate is the configuration. The inner band,
where the beacon stood, carries a fifth data ring, a4, in the base ring's
rotation class (four phase steps, two frames a symbol, 1.5 Hz, the band's
amplitude class as the validator already priced it). A plate without a beacon
names the ring the frame clock walks: a0, the base ring, whose phase levels
sit 0.31 rad clear of a duplicate at 20 to 30 fps where the finer rings' do
not. a42qx stays the comparison baseline. Built in three steps, with a bench
evening after the first two.

Evidence, 99 trials on the bench the same night: the identity sealed at
window 3 on median where the beacon had taken 14, failed in 3 trials of 99
where the beacon had failed in 14 of 25, the payload completed in 12.7 s
against 16.3, and the fifth ring's droplet yield matched the other four at
1.7 dB less signal. Landed: header B, the seal and the clock on the base ring
`4041d97`; the fifth ring `dcc144e`; header B's kinds spread across the rings
`919c83a`.

### Two distinct reads seal a component (2026-12-31)

**A component of the identity is confirmed by two distinct droplets, a
different ring or a different slot, never by the same slot decoded twice.**
The first bench of a5aa left two trials capped at the window limit: a storm
of plate stalls had clipped the context, and the rebind that followed did not
adopt the operator ledger the rings had banked meanwhile, so the payload sat
complete and unvalidated. And the slow seals repeated the same identity
tallies window after window. The live windows slide: each ends at the live
edge and the next begins where the decode of the previous one finished, so
consecutive windows share most of their frames (85% on the bench), and a
re-decode of the same header slot is the same droplet. The two-window rule had
counted it as a second read. Ruled: the rebind adopts the operator ledger; two
rings reading a component in one window confirm it; and a confirmation needs
two distinct (ring, slot) droplets. Landed: `6a592ab`, `9a15e09`.

### The header slots staggered in time (2026-12-31)

**Ring r carries header A at slot r and header B at slot r + 4 of every
eight.** With every ring's headers at the same slots, and the paced rings
sharing one droplet cadence, a header slot sat at the same instant on every
ring, and one plate stall took a header kind off all five rings for a whole
cycle: the dead slot, which held a trial at window 10 and left another never
sealed. Staggered, a stall takes one ring's header of one kind. With it, a
preamble lock that passes no droplets is dropped so that the CRC scan runs; the
new inner ring had taken such a lock. Evidence, 87 trials before and 47 after under
the same optics: no trial unsealed where four had been, the latest seal at
window 8 where it had been 10, the payload at 12.3 s against 15.9; but the
seals at window 1 fell from 33% to 11%, for the reason the next ruling repairs.
Landed: `9a15e09`.

### The kinds alternate in time (2026-12-31)

**Header B's two kinds alternate along the plate's B slots in time order,
across the rings and across the cycle boundary.** The header cycle is eight
droplets, 9.6 s at 20 fps; the first window is 8 s and holds five to seven of
them. Under the staggered layout the kind of a ring's B slot had flipped every
cycle and been offset between rings by the seed's parity, which is balanced
over a whole cycle but not over part of one: the two-ring group at the end of
a cycle carried the kind the three-ring group opened the next with, so a
window spanning the boundary read one kind three or four times and the other
once or never. Every header slot inside a window's span was read; the loss was
the window's length against the cycle. The rule became positional in time:
the B slot's ordinal is the ring count times its cycle plus its ring's rank in
the cycle's time order, so consecutive B slots carry opposite kinds, any four
in a row hold two of each, and with five rings every ring still carries both
kinds over time. Replaying the 47-trial run's own windows under the new rule
predicted 36% of seals at window 1 and 83% by window 2, against 11% and 66%
under the old. The ceiling is the window: 8 s cannot hold a 9.6 s cycle, so a
first-window seal needs four consecutive B slots inside it. Landed:
`cab8805`.

### The clock's pick (2026-12-31)

**The frame clock walks one of the plate's clocking rings per window, chosen
from the previous window's verdicts, and walks the other in shadow.** The
beacon ruling had the clock read the union of the rings' changes with one ring
as the fallback. Built as a merge, the union would walk both clocking rings on
every look and arbitrate their boundaries; but a0 and a4 share the parameters
that set the walk's phase levels, so they read the same transitions against the
same thresholds, and the walk's errors are blends at refresh boundaries, which
both rings see alike. A merge would add a second reading's noise where noise is
not the limit, over the receiver's most-tuned code, for no measured failure:
window-1 clock gaps appeared in 4 trials of 47 on the bench, all from missing
camera looks. Ruled instead: the profile names its clocking rings (`clock_union`,
a0 and a4) and the fallback (a0); each window's clock ring is chosen before the
walk from the previous window's lock and signal on those rings, a0 unless it
failed to lock or read 3 dB weaker than a4, and a0 for the first window; a
picked ring found unreadable within the window gives way to a readable union
ring there and then; and the other ring is walked in shadow on the same looks,
steering nothing, with the receipt counting the look pairs where its boundaries
differ from the walked ring's. The validator refuses a clocking ring whose phase
levels sit within 0.2 rad of a duplicate frame at the profile's rate. The shadow
count is the merge's value measured in advance: if it stays near zero on the
bench, the merge is moot. Landed: `2610563`.

### The rendered emission (2026-12-31)

**The plate may play its loop as a video instead of rendering it live, and the
bench arms either emission.** The live plate renders each frame as it is due
under the lattice pacer, and its stalls — holds of nine refreshes and more, the
lag behind the wall clock — had been the receiver's clock gaps since the
knife-edge; steer mode cut them to a third, not to none. The emitter already
rendered the whole loop into a WebM for export, through the analytic renderer
and the project's own muxer, and the August export had decoded without a
camera. On the practitioner's ask ("renders the video then plays that video
instead of trying to render it live", with the bench able to start a run with
either emission), the plate window now renders the loop once and plays it in
the canvas's place, looped, so that the browser's media pipeline presents the
frames on its own clock, with nothing for a stalled main thread to hold, and
reports what it presented and dropped in the pacer's fields; the render is
kept in the browser under a key of everything the frames depend on, so a
setting renders once; the bench's plate presets carry the emission type and a
ticket check confirms it. The frames come from the live canvas renderer, the
pixels the camera has always filmed, encoded as VP8: on the bench machine the
export's analytic renderer costs 79 ms a frame against 3 for the canvas, and
VP8 encodes the plate's content in 15 ms a frame against VP9's 26, both far
under the 16 Mbit/s cap, so a 180 s loop renders in about a minute at 20 fps
where the first form took several; the export keeps the analytic renderer and
VP9. Evidence: at 30 fps the video emission removed the pacer's share of that
rate's hit — the clock's dropped looks from 9 % to 3 % of looks, gaps from 31
to 10 a window, the decode per window from 15 s to 7, the payload from 82 s to
27 — and left the display's settling share exactly where it was, every ring
still 11 dB under 20 fps, which is the look triage's pick to fix. Landed:
`60a109b`; the canvas renderer, VP8 and the receipt's frame counting, `0a5d22b`.

### The live window steps, and one missing frame is not an erasure (2026-12-31)

**On a live source the harvest steps its window forward by the floor less the
droplet seam and waits for the fresh frames, instead of re-decoding the newest
window the moment the last decode returns; and the demodulator reads a symbol
from any two of its frames instead of erasing it for one unobserved.** The
planner had treated the live horizon as a clip's end: a fresh span shorter
than the floor was padded back from the horizon, so every live window was the
newest eight seconds plus the seam, decoded as soon as the previous decode
finished — at 20 fps a window every two seconds, each second of media decoded
four times over, 68 % of every window's droplets duplicates, and the receiver
at three-quarters duty beside the plate it was filming on the same machine.
The first message-sized payload on the bench (204 characters, K = 105;
[findings.md](findings.md)) showed what that cost: once the decode ran
continuously the plate's compositor held a frame for two slots and skipped
the next about once every two seconds, never in a trial's first ten seconds,
and the receiver banked half the droplets the plate emitted. Each such gap
took a droplet from every ring, because a symbol with one frame unobserved
was an erasure — an F = 2 ring lost the symbol (two frames are not three) and
any ring lost both symbols beside a missing boundary frame — and a droplet
with an erased symbol fails whole. Now a live window takes 6.8 s of fresh
media past the last, so each frame is decoded once plus the seam; the
receiver's panel carries a live-slide field (blank for this, 0 for the former
sliding window, a number of seconds for a shorter step, which exits sooner at
small K at the cost of load) that a capture preset or a ticket may pin; and a
symbol is read from any two observed frames, the within-symbol sweep being
linear, with the residual test and the CRC still judging it. Recordings are
unchanged: a clip's end is a real end. Evidence: over 24 trials of the K = 105
payload with the sliding windows, windows without a clock gap yielded 0.86
droplets per ring per emitted slot and windows with four gaps 0.38, the same
relation in every 20 fps run since the frame clock; in 85 % of the gaps the
frame before was on screen for two slots and the frame after for one; the
plate's own counters showed every frame presented at exactly 20.00 fps, so
the repeats and skips were the compositor's, not the file's. The step costs
up to 6.8 s of exit granularity, which the change's first ticket measures
against its sliding-window reference. Landed: `759fe18`. The first stepping
run (22 trials the same night) brought the payload from 90 s to 65 s on
median, the gaps from four a window to one and the bank's share of the
emitted droplets from about half to 82 %; its windows came out 12 s long
stepping 9.6 s, because the planner's legacy header-slot skip leaves a hole
every eighth slot and the stepping window had been clustered across it, so
the stepping plan now makes one window from the first unknown frame and
nothing beyond it (`3fb5868`); under that window, 60 trials the same night
closed the payload in 57 s on median, on a 6.8 s lattice of exit times. The
demodulator's two-frame reading did not change what a gap costs (about one
droplet on every ring, F = 2 or F = 4 alike), so that cost has another
cause, still open ([findings.md](findings.md)).

## Arrays again (1 January 2027)

### One identity bank for an array's tiles; the carried state per tile (2027-01-01)

**The tiles of one array share one identity bank, and the beat and the
clock's pick are carried per tile.** Nothing with more than one plate had
seen photons since the phone contact of August, and the December machinery
was built on one tile. Reviewing it for arrays: registration, tile identity
by shape, the frame clock, the look triage, the GPU sampling and the stepping
window are per emitter or tile-aware by construction and need nothing; two
things did not hold. The identity bank on an a5aa plate was kept per emitter,
though its three components (K, the wire's CRC16, the session) carry no tile
and every tile of an array announces the same tag; and a read was keyed by
ring and slot alone, so the same slot read on two tiles counted as one read.
Now a read is keyed by ring, slot and the tile's seed, and the tiles of an
array share one bank, before the seal as the operator's and after it as the
context's, so that a component read once on each tile is confirmed and the
array seals in the first window where a single plate needs two; the beacon's
chunk banks stay per emitter, since their envelopes differ at the tile byte.
The beat is the display's frame grid and the clock's pick a verdict on one
emitter's rings, so one display's tiles share them and two displays do not:
each emitter's decode now receives the beat and pick carried for its own
tile, with the first emitter's standing in the single-plate fields. The
rendered emission covers the array's whole canvas; at two tiles of 620 px
(what a laptop screen holds beside the receiver) each tile has about 30 %
fewer pixels than the single plate at 850, some 2 to 3 dB. Landed: `64cc376`.
The ticket's first run rendered the old unkeyed plate on both tiles: it had
named the D-ring as a two-code list, which the bench's select did not hold, so
the select stayed at its default. Since `2ff889b` an array of identical tiles
takes one code, the bench's checks say whether the code it will send is the
ticket's, and the plate size is per tile rather than per array.
The rerun found the array's second fault: in ten trials of 26 the payload was
in hand at 32 to 46 s and the trial ran on to its 240 s cap. The tiles are
judged in order, and when the second tile's read completed the shared bank,
the first tile, judged a moment before with the bank still wanting a read,
had no context: its droplets banked into a fresh operator ledger that the
bind had already adopted and dropped, and a ledger that can never peel held
the early exit open, since the exit waits for every ledger. Now a tile still
unsealed when the array's bank seals or confirms in its window takes that
context, plate and all, and banks where the sealing tile banks (`7f75b69`).

### The dense fountain (2027-01-01)

**a5aa's droplets mix about half the blocks, so that the peel closes a few
droplets past K.** The first message-sized payload on the bench (K = 105, 60
trials under the stepping window) closed its peel on 1.38 K unique droplets
on median and 2.28 K at worst, and that spread was the whole spread of the
payload times, 44 to 92 s: a fountain droplet of the August rule mixes two or
three blocks on average, so a block that no droplet happened to touch held
the solve until a late one did. The receiver has had a rank solve over GF(2)
behind the greedy peel since August, and at K ≤ 200 elimination is cheap, so
the droplets can be what a rank solve likes. Under subset version 3, which
a5aa now declares in its carriage, nine droplets in ten mix a random subset
of about half the blocks, the degree drawn from a band around K/2 so that
both parities occur, and one in ten is a single, a pair or a triple, which
peels a few blocks early and keeps tiny payloads solvable. The parity matters:
rows all of one even weight span only the even-weight subspace and can never
reach full rank, which the first dense trial on the twin fell into. Measured
on the twin under the bench's arrival model (five rings, header slots skipped,
a random start, losses of 17 % or 50 %): the peel closes on 1.01 to 1.02 K on
median and under 1.05 K at the 90th percentile at K = 105 and 200, with five
rings or with one, where the August rule sat at 1.33 K on median and 2.0 K at
the 90th. One ring's nominal carousel of 2K + 12 slots therefore carries the
payload with margin, and the loop-classes arithmetic holds as written. The
cost: no partial recovery to show until the solve closes (the count of
distinct droplets is the progress), and a chance-passed droplet poisons the
whole solve rather than a few blocks, against which the content key's CRC16
and the elimination loop stand where they stood. The August rules are
untouched and a42qx keeps the second. Landed: `897d875`. The bench the same
afternoon: the 204-character payload in 44.2 s on median over 21 trials, 13
of them at the lattice's first step, the peel at 1.07 K, from 57.4 s under the
August rule.

### The beacon-ring family retired (2027-01-01)

**The seven beacon-ring plate codes and the mechanism behind them leave the
harness; the envelope and the QR that carries it stay.** Once a5aa carried
the identity on the data rings and sealed it in one or two windows where the
beacon ring's envelope had taken fourteen on median and often never, nothing
on the bench or in the field asked for a42qx or its kin: every open ticket was
a5aa, the December baselines live in the results and the findings, and at
range the identity rides the outer ring at the beacon's own modulation, so
whatever could seal a beacon can read the identity. What a5aa took from the
family stays, since none of it is beacon code: the plate geometry, the
three-section centre and the keyed corner; the lease; the two-reads discipline
the chunk bank taught. Three things were put to the owner and ruled: the
envelope and the QR path stay, as the emission's statement and one candidate
for the self-describing plate; the two open a42qx tickets close to the attic,
the 2-up's lease now being measured on a5aa; and the tag `attic-2027-01-01`
marks the last commit holding the family. The work is staged: the attic
written and the tag placed first, with no code change; then the receiver's
side with its tests; then the emitter's side, proven by frame hashes of the
a5aa loop before and after, byte for byte, so that no cached emission
re-renders and the plate is unchanged. The settings key stays `dring=<code>`
so every ticket, row and log since August still reads. Landed so far: the
attic section and the tag (the code's commits are named here as they land).

## Open questions

- The analysis width, since 2026-12-25: 640 pixels today. 960 or 1280 would
  give the decoder more pixels per unit at the same framing, at 2.25 to 4
  times the scan and ring-buffer cost.
- 20 fps as the profile's standing rate rather than an overlay, and the
  window's bounds (8 s by default) as fields of the capture preset, as the
  live window's step has been since 2026-12-31.
- The plate on a device of its own. Every bench figure comes from one machine
  compositing the plate and decoding the camera at once, and the hold-and-skip
  of 2026-12-31 was that machine's. A rendered loop plays on any screen; a run
  with the plate on a second device would say how much of the remaining loss
  is the rig's.
- A shorter beacon envelope, so that it fits one window at 20 fps, for the
  beacon plates; the a5aa family carries no envelope.
- The merge of a5aa's two clocking rings into one walk, if the shadow count
  of the clock's pick (2026-12-31) ever shows it earning its cost.
- The plate self-describing its family, so that a receiver can tell what to
  decode by looking at it: the keyed corner names an orientation; nothing yet
  names the family.
- Whether a42qx retires once a5aa has sealed on the bench for long enough; and
  header B at a lower cadence if the headers' quarter share of the slots matters.
- Stage 3 of the GPU pipeline: frames staying on the GPU from the grab to the
  sampler.
- The GPU sampler's parity on camera frames: a bench ticket is queued.
- Which parts of the decode the suites should certify, at what cost: three
  tiers were proposed on 2026-12-28 and are not built.
- Carriage for a stream with no fixed end (a count-up frame serial with an
  unbounded total), opened 2026-08-18 with the self-coordinatized plate sketch
  under paths not taken, and open since.
- A v5 plate, the owner's direction of 2026-08-29 and 30, never drafted: the
  beacon's edge at band A's inner edge goes flat, the beacon moves to the flat
  outer circle, the freed excursion goes to the outer data edge (about +2 dB,
  within the relative-excursion ceiling) and to margins, the ladder slides
  inward for clearance at the bezel, and each ring's harmonics are picked by
  its radius so that the teeth stay one size (sparse ladders such as 2, 5, 13,
  34, for more bandwidth close up). Set behind the inner-ring rescue, then the
  continuous receiver, then the bench.
- Camera control beside the stream, deferred 2026-12-24: the Sony α6700 over
  USB is a pixel pipe with no controls, and its remote-control mode cannot run
  alongside the stream, so the body is set by hand and the bench can neither
  set nor read the shutter. A control path (the maker's SDK over Wi-Fi, with
  an HDMI capture card for the pixels) waited on the bench proving out; it
  has, and the path is not chosen.

## Paths not taken

- **The training window** (v4 clause 4): built, refuted by its own build,
  reverted the same day.
- **A beacon at four frames per symbol** as the remedy for blended looks
  (a44qx, 2026-12-28): 15 trials, no envelope sealed, erasures 36%. It stays
  available; it is not the remedy.
- **A beacon at one frame per symbol**: the two-frame symbol founds frames and
  flags gaps in the frame clock; at one frame per symbol the clock loses its
  reference.
- **A time-aware walk** in the frame clock, numbering frames by the camera's
  timestamps (2026-12-27): withdrawn before it was built, because the gaps it
  would have closed were real frames the camera had caught only blended.
- **A cleaning stage in front of the decoder** (the owner's question,
  2026-12-27), pulling a clean 30 fps stream from the 60 fps capture before
  the pipeline runs: the frame clock already is that stage, grouping the
  camera's looks into the frames the display showed by the beacon's own
  phases, and a front end can only regroup what the camera captured; a frame
  of which every look is a blend has no clean look to be recovered from, so
  the remedy belonged in the emitter's pacing, the one stage ahead of it.
- **A lattice clock**, numbering frames by the camera's time lattice (proposed
  2026-12-28): not needed once 20 fps removed the blends from the looks that
  matter.
- **A rotating indicator on the plate** to flag blended frames (2026-12-28):
  not built; the beacon's own phases already classify every look.
- **Hard black and white ring boundaries** (the owner's proposal, 2026-12-28)
  to beat the panel's settling: about 10 dB more edge signal, but the beacon
  already read at 26 to 37 dB and failed on blends, not noise; whether a
  black-to-white step settles faster on this panel was unmeasured; the plate's
  flicker rule warns at an edge contrast above 0.35; and nothing on the plate
  may be brighter than the surrounding field, since a phone's exposure once
  metered a 0.95 white and crushed the rings (August 2026). Set aside when
  emission at 20 fps removed the blends from the looks that matter.
- **The amplitude split weighted toward the first harmonic** (2026-08-24):
  refuted; the tracker does not weigh it (F5b).
- **The v4 geometry dividend** (a42v, a42u): see v4 clause 3.
- **The self-coordinatized plate** (the owner's sketch of 2026-08-18, three
  revisions, not built): a checkerboard surround with the registration marks
  set against it, a binary frame counter in rings around the upper-left mark
  with a static ring for the total (counting up: the frame's serial number),
  and a clock ring around the centre target advancing one section per frame,
  so that a receiver reads time from the plate and solves only for space,
  buckets its camera frames by displayed frame and keeps the cleanest look of
  each. The v4 contract kept the ring plate with a three-section centre target
  and the beacon as the control ring; the keyed corner (2026-12-26) tells the
  mirror and the roll, and the frame clock (2026-12-26) numbers the display's
  frames from the beacon's own phases instead.
- **Other modulation bases** (surveyed on the night of 2026-08-17 to 18):
  counter-rotation, radial motion, independent phases per harmonic, a texture
  channel keyed by spatial frequency, and a bidirectional rate scale, as
  routes to higher rates, near-field use and angle robustness. None is built;
  a symbol remains one phase step of a rotating edge.
- **Receiver-side membership** (designed 2026-08-16, not built): once a
  receiver holds what a plate offers, every further droplet from it costs
  decode time for nothing, so the receiver would identify an emitter by its
  beacon, subscribe to or exclude its region, and keep an excluded emitter
  tracked, with an occasional read of its beacon, so that it can be
  re-admitted. The state machine (discover, evaluate, subscribed, tracked) was
  designed and not built: the receiver harvests everything in frame, and the
  conviction and exclusion of registration hypotheses (2026-09-01) is a
  different mechanism.
- **Two trims for the beacon** (proposed 2026-08-16, not built): a simplex
  broadcast trim (two phase steps, eight frames per symbol, about 2 bit/s,
  identity only, legible some 4 to 6 dB farther) for a central screen that
  negotiates nothing, and a negotiated trim (four phase steps, two or four
  frames per symbol, 15 to 30 bit/s) whose envelope also announces the
  capacity available for control traffic. The far trim was named simplex, not
  half-duplex, since a screen facing a crowd has no return path. The working
  configuration and its rate lever (2026-08-27) run at the negotiated trim's
  rates; the simplex trim and the capacity announcement were not built.
- **The marginal-candidate buffer** (designed 2026-08-22, not built): one
  buffer of recent frames, held for the best emitter in frame that registers
  but cannot frame, first come first served and ranked by fiducial size, sized
  to the intermittency rather than to the tag, released when its oldest frame
  ages past the horizon within which a late lock could still be applied
  backwards, with a receipt when nothing recovers (move closer, steady the
  camera, or add light). The per-emitter beacon streams of September carry
  framing across windows for emitters that register; an emitter too marginal
  to be tagged still has no banking path.
- **The persistent centre QR** (2026-08-16 to 27): before saddle registration
  existed, a labelled, default-off diagnostic kept the envelope QR at the
  plate's centre on every frame (later `qrp=1` in a settings string), so that
  its finder patterns registered tilted captures where the bullseye solve
  could not; off the contract (v3 ruling 2) and explicitly temporary. On a
  ladder of phone clips at 0°, 20°, 30° and 45° it registered at every angle,
  but it displaced the centre mark the plate solve anchored on, and the
  droplets followed the solve: 5, 2 and 4 passed their CRC at 0°, 20° and 30°
  against 15, 12 and 12 without it; the corner bullseyes, about 22 px wide and
  1.7 px from a dark bezel, could not be fitted at any reasonable floor. Saddle
  registration replaced it the next day; the emitter's option was retired on
  2026-08-27, and the receiver still decodes clips filmed with it. Landed:
  `1f74c7f`, `7c0755d`; retired from the emitter: `6103bfe`.
- **The fine rings at six frames per symbol**, as a bench overlay (approved
  2026-12-24): the two 16-step rings had banked droplets at half the base
  ring's rate at 28 to 36 dB, and slowing their symbols would test time per
  symbol as the limiter. Proven on the synthetic twin; attempted once on
  photons, where registration failed before the detector was fixed, so it was
  never read against its baseline. The frame clock then found the time-axis
  trouble in the receiver's grouping of looks rather than in the plate (135 of
  135 overnight trials completed with no plate change), and emission at 20 fps
  took the time to payload lower still, so the trial was not rerun; its
  alternative, a darker ring fill (0.32 to about 0.26) for more contrast,
  which touches the flicker budget, was never brought to a ruling.
- **An autofocus collar around the registration mark** (2026-08-13): a static
  ring of twelve thin spokes, then of four fat arcs, in the dead band between
  the finder and the inner ring, to give a phone's autofocus something to hold
  at range. Both shapes scanned as finder candidates of their own and
  assembled a plausible wrong pose (the mark read 96 px where the truth was
  124), caught by the suite twice before any filming. Withdrawn; the
  renderer's support is kept and the option left off. The rule since, which
  the registration code still cites: any high-contrast static texture near a
  registration mark is a decoy until a candidate is verified against the
  mark's own structure — the timing pattern along its implied grid, and its
  finder centres dark against their light quiet zones. Landed: `0f748e3`; the
  verification itself, `ee2f707`. The v3 plate's centre target later gave
  autofocus a static shape to hold, in a form the decoy rule can verify.
