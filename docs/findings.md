# Findings

The measured facts the design rests on, each with the setup it was measured
in. The findings the code cites by number (F1 to F12) are defined on the
[architecture page](architecture.md#reference-ids); this page holds the
measurements behind them and the others, by subsystem, oldest first within
each part. What was done about each is in [decisions.md](decisions.md), and the
vocabulary is in the [glossary](glossary.md).

The recordings and bench logs behind these numbers are not in the repository:
footage stays on the owner's machine, and the bench's logs are working files.
Every figure names its date; the commit of the same date carries the detail.
Unless a line says otherwise, a bench figure comes from one rig: a 60 Hz
laptop panel showing the plate, filmed by a Sony α6700 over USB at 1080p60,
on the same machine; the August figures come from a Pixel phone filming a
laptop screen.

## The display

- **A wall-clock emitter puts short frames on the glass** (2026-12-27). An
  emitter that drew the frame due by the wall clock, from two drivers at once
  (a requestAnimationFrame chain and a 33 ms timer), put one frame in six on
  screen for one refresh or less and one in forty not at all, measured from
  the plate's own record of frames by refreshes. After the emitter advanced by
  counted refreshes instead, every frame held its two refreshes and no frame
  was short. About one frame in fourteen still presents as three refreshes
  followed by one, the compositor's doing, which the receiver's clock
  tolerates.
- **The panel's pixel settling blends a camera's first look of every frame**
  (F11, 2026-12-28). With the plate at 30 fps on the 60 Hz panel, two
  refreshes a frame, and every camera look recorded over 58 windows: each
  frame's first look had moved only 0.62 of the way from the old frame's
  value to the new on median, a grey-to-grey time constant near 10 ms, and
  the second look was settled. The receiver's clock had founded 28% of its
  frames on half-settled looks and refilled the frames it dropped as gaps.
  Neither the camera's shutter nor the emitter's timing was the cause; both
  had been ruled out the day before. At 20 fps, three refreshes a frame, the
  first look still blends (settled fraction 0.53) and the second and third
  are settled (0.96).

## The camera

- **A 60 fps phone records 1080p60 at about 75% of the per-frame bitrate of
  1080p30** (2026-08-15): 33 Mbit/s against 22. The same phone could not
  sustain 4K at 60 fps: the clip averaged 40.6 fps at a variable rate. 1080p60
  is the capture mode for a 30 fps plate.
- **A camera and a display are two clocks** (F10, 2026-12-26). Grouping a 60
  fps camera's looks by the camera's own time assigns a look near a display
  change to either neighbouring frame, and the phase of the looks against the
  changes sweeps with the beat between the clocks, so the two looks of one
  index showed two different frames about half the time. Picking between two
  clean frames by noise rank was a coin flip: 27% bad frame steps and 20%
  beacon symbol erasures at a 40 dB signal, where a 24-symbol chunk needs
  under 2%. Read from the beacon's own phases instead, the looks group by the
  frames the display showed.
- **The shutter does not change the blends** (2026-12-27). Over the first 77
  trials at a 1/250 s shutter 19.2% of looks were dropped as blends, against
  18.6% at 1/60 s over 135 trials: exposure-independent, so the blends are
  the display's, not the camera's. The shorter shutter cost light: the median
  time to lock rose from 20.6 s to 26.9 s.
- **The camera sees every frame** (2026-12-28). Classified by the phase span
  across each, the clock's gaps were frames the camera had caught only
  blended, not frames it had missed; an earlier reading that most gaps were
  frames never seen was wrong, and the two-frame symbol's second look reads
  every frame once the panel has settled.
- **The Sony α6700 over USB offers 60 fps only at 1920×1080**, and a frame
  arrives as 3 MB of NV12; that size set the cost of the grab (see Costs).

## Registration

- **Saddles survive tilt where bullseyes do not** (2026-08-17 to 22). Quadrant
  swap-target corners, whose crossing points map exactly under perspective,
  passed the suite's referees at 30° and 45° the day they were built and
  carried a field take at 45° on 2026-08-22; the circle-centre method had
  failed every tilted clip before them.
- **A handheld v3 capture registered 254 of 254 frames at 0.2 px**
  (2026-08-21), a phone at about half a metre, with the chained tracker
  re-solving each frame from the last.
- **The keyed corner steadies the lock** (2026-12-26). On the first bench with
  the keyed plate, 37 trials, the fiducial read 143.09 ± 0.11 px; the unkeyed
  baseline on the same rig had wandered by ± 21.8 px, the quarter-turn tie
  resolving differently from frame to frame.
- **A filmed screen defeats a detector tuned on rendered frames** (2026-12-25).
  Bezel edges and stripe texture flooded the corner search's candidate cap,
  and the verifier anchored on the stripes; after the fixes the solve held on
  the owner's frames for fiducials from 78 to 202 px where it had held only
  near 125 px.
- **The fiducial is the content's radius** (2026-12-25). At the receiver's
  360 px analysis height the harvests decode with the fiducial between 125
  and 159 px, 150 px the target, which is 83% of the frame's height; no lens
  changes it, only the framing. The sight shows the band.

## The beacon and the clock

- **The first field seals** (August 2026). The envelope first sealed in the
  field on 2026-08-26, from a tripod with the plate full screen; on
  2026-08-28 it sealed inside one window at 13 ft (4 m) through a 10× tele
  lens with zero erasures, once the harvest's windows were raised to 16 to 24
  s, longer than the 13.3 s envelope cycle. A beacon at four frames per symbol
  locked more cleanly but bound three times slower close up and banked
  nothing at range.
- **Marginal on photons since August, for the receiver's reasons**
  (2026-12-24 to 26). On the bench the envelope sealed in 2 to 3% of windows
  at a 36 dB signal with registration steady to 0.1 px, while the synthetic
  twin sealed in about 70%: the difference was the receiver's assignment of
  looks to frames (F10), not the channel.
- **After the frame clock** (2026-12-27): 135 of 135 overnight trials
  completed, time to payload fell from 52.2 s to 39.1 s on median, and nine
  envelopes sealed across windows where one window in 747 had sealed before;
  85 banks had quit by the old staleness bound just before a missing index
  came round. A chunk passed about one time in three.
- **The frame pacer moved nothing on the beacon** (2026-12-28): with every
  frame held its two refreshes, erasures stayed at 21% and 4 of 59 trials
  sealed. The emitter's timing was not the cause.
- **A beacon at four frames per symbol did not help the blends** (2026-12-28):
  15 trials, no envelope sealed, erasures 36%, against 4 seals in 14 trials
  at two frames per symbol the same morning. A longer symbol is more exposed
  to a wrong phase.
- **20 fps seals the beacon** (2026-12-29). With the plate at 20 fps and a
  1/250 s shutter, the envelope sealed in 30 of 31 steady trials; gaps fell to
  about zero; three chunks passed a sweep; the clock's walk was right in 98.6%
  of its anchor pairs. With the camera grab on the GPU the same morning, gaps
  fell from 1,879 across the previous run to 38 across 136 windows, and every
  envelope sealed in the 27 trials read for it.
- **The envelope outlasts the window at 20 fps**: 5 chunks × 24 symbols × 2
  frames = 240 frames = 12 s, against the 8 s window, so a window's own lock
  rarely completes and the seal is the bank's, across three or four windows.
- **The knife-edge** (F12, 2026-12-29). The first run on the GPU sampler
  sealed 47 of 49 envelopes but at window 9 on median where the morning sealed
  at 4, with chunk passes down from 2.9 to 2.4 a sweep and the data rings
  unchanged; the cause and the fix are under Costs.

## The payload and the peel

- **The first field decode** (by 2026-08-13): the base ring carried data from
  a laptop screen through a phone's camera app to the decoder. A v1 plate at
  15 fps, a Pixel at 1080p30 at arm's length: 25 of 25 symbols, zero errors,
  4 erasures, harmonic signal-to-noise 36 to 40 dB.
- **Doubling the symbol rate made each droplet more robust** (2026-08-15). In
  one session, 15 fps takes completed droplets but passed none, while a 30 fps
  emission filmed at 60 fps passed 17 of 29 on the inner ring and carried the
  first full payload: a 60 fps capture restores two looks a frame, and the
  doubled rate halves the span over which each droplet accumulates the
  camera's wander.
- **The first full carriage** (2026-08-15): the 28-character test message,
  6 of 6 blocks from 16 pooled droplets, on the inner ring alone, at about a
  metre, braced handheld and deliberately angled.
- **A 125-byte message from one phone clip** (2026-08-16): 25 of 25 blocks
  from 41 droplets, the payload in hand after 20.1 s of a 124 s clip, 81% of
  the frame seeks skipped, 80 s of decode time.
- **v3's first carriage** (2026-08-21): 16 of 16 blocks after 16.9 s of a 59 s
  clip, 46% of seeks skipped; all four rings locked at one lag; every droplet
  tried passed its CRC (5 of 5, 7 of 7, 10 of 10, 10 of 10); the base ring at
  the innermost edge delivered 5 droplets to the fast outer rings' 10 each,
  the ratio the symbol arithmetic predicts.
- **A false registration banks poison that passes its CRC** (2026-09-01). In a
  range take at 13 ft, two windows fell to a registration at a third of the
  true scale and banked 127 droplets from the misregistered read (374 in the
  store: 247 honest, 127 poison); the peel completed on them and the payload's
  own validation caught it.
- **The liars were false locks, not corrupted droplets** (2026-12-24). The
  first photon session on the bench banked 53 wrong droplets that had passed
  their CRC8, out of 727. A brute force of the CRC over the droplet showed
  that one wrong symbol never passes and two neighbouring errors never pass;
  the liars came in pairs from a wrong alignment lag with two chance passes,
  which exists in nearly every scan. Classified by loop phase, 272 honest
  locks sat within 13 frames of their trial's phase and 39 false ones
  scattered at random. Under the phase ledger the 53 became 2, and the next
  run banked 2 liars in 392 droplets.
- **The fine rings complete at half the base ring's rate** at 28 to 36 dB
  (2026-12-24): over 13 trials the four rings banked 141, 113, 74 and 64
  droplets from the coarsest constellation to the finest, which is not the
  shape of additive noise.

## Costs

- **Decode and render on the CPU, August 2026**: an incremental-transform
  sampler and a shared trigonometry table cut the decode's wall time by 30%
  with byte-identical output; a table-driven renderer fanned across cores
  rendered 3.2× faster. The v3 field run was then bound by video seeking, at
  12 seeks a second.
- **The camera grab** (2026-12-28): copying a 1080p frame off the camera
  cost 13.9 ms a frame; reduced on the GPU and read back through a pipeline
  of three buffers, 4.3 ms in the field. On a machine whose frames are not
  hardware-decoded the plain copy wins and the grab keeps it.
- **The decode, per camera look** (2026-12-28, a 20 fps window): 10.6 ms on
  the CPU, of which the radial edge sampler was 8.0, the frame clock 1.6, the
  row-time repair 1.1, registration 0.7 and the harmonic transform 0.4. With
  the sampler on the GPU, 2.2 ms a look on the twin and about 1.5 on camera
  frames; the upload is the largest remaining GPU item, about 1 ms a look for
  float frames and a quarter of that for 8-bit frames.
- **The two samplers agree to a few 1e-5 units on float frames** (2026-12-28):
  worst disagreement 2.4e-4 units of radius over 1.87 million rays.
- **The knife-edge** (F12, 2026-12-29). On 8-bit frames a blended look's
  midpoint plateau normalises to exactly one half, the crossing threshold;
  float64 arithmetic lands on it and takes the first ramp, float32 lands a
  hair under and takes the second, two edges apart. The GPU sampler disagreed
  with the CPU by 0.06 units on a few rays per million of 8-bit frames, enough
  to move the beacon's seal from window 4 to window 9. With a margin of 1e-5
  at the threshold in both samplers, exact texel fetches on the GPU, and a tie
  tolerance of 1e-6 on the slope, the 8-bit twin agrees to one radial step
  (0.005 units) on 8 rays in 600 thousand, with no ray found by one sampler
  and missed by the other.
