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

- **The emitter's timing was suspected and cleared** (2026-12-27). Frame
  durations measured from the camera's kept looks suggested that an emitter
  drawing the frame due by the wall clock, from two drivers at once (a
  requestAnimationFrame chain and a 33 ms timer), put one frame in six on
  screen for one refresh or less. The emitter was rebuilt to advance by
  counted refreshes, and its new record of frames by refreshes showed every
  frame holding its two, with no frame short, while the beacon's erasures did
  not move: the short frames had been an artefact of the dropped first looks,
  not the emitter's doing (the old emitter kept only a skip count, which sees
  none of this), and the pacer stays for its determinism. About one frame in
  fourteen still presents as three refreshes followed by one, the
  compositor's doing, which the receiver's clock tolerates.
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
- **The 30 fps hit, split** (2026-12-31). The a5aa plate at 30 fps, live (14
  trials): every ring 11 dB under its 20 fps figure (31.9, 29.2, 28.4, 28.8
  and 29.2 dB), the lock at 29 s and the payload at 82 s on median, the
  decode taking 15 s for each 8 s window so that the windows fell 15 s apart
  with the media between them never decoded. As a rendered video at 30 fps
  (16 trials): the rings unchanged, the lock at 23 s, the payload at 41 s.
  The pacer's share of the hit is gone — the clock's dropped looks from 9 % to
  3 % of looks, the gaps from 31 a window to 10 — and the settling's share is
  exactly where it was: the two refreshes of a 30 fps frame leave the camera's
  first look half-settled, and the look triage's pick takes it half the time.
  The decode at 30 fps still runs at 1.9 s per second of media against 0.21 at
  20 fps, for 1.5 times the sampled looks; the stage is not yet named.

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
  the display's, not the camera's. The shorter shutter did not cost signal:
  ring signal-to-noise rose from 30.5 to 34.5 dB on median and the share of
  windows with a beacon lock from 2.7% to 20.7%, so 1/250 s stayed the
  bench's shutter. Over those 77 trials the median time to lock was 22.9 s
  against 20.6 s overnight, and the payload came about one window later at
  the same decode speed in both runs (1.37 times real time), which was read
  as the cost of the visible tab and the full look record, not of the
  shutter; over the full run of 291 trials the median time to lock was 26.9 s.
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
  carried a field take at 45° on 2026-08-22. The circle-centre method before
  them had held to 30° and failed every clip at 45°: on the angle ladder of
  2026-08-16 the bullseye solve held 541 of 601 frames at 0° and 20° and 535
  at 30°, with 15, 12 and 12 droplet CRC passes, and no 45° clip decoded.
- **A handheld v3 capture registered 254 of 254 frames at 0.2 px**
  (2026-08-21), a phone at about half a metre, with the chained tracker
  re-solving each frame from the last.
- **The corner detector had a small-mark floor** (2026-08-21 to 22). On a 1 to
  5 ft ladder at 1×, a 0.30 m plate on a laptop screen, braced, the quadrant
  corners were found at 1 and 2 ft (fiducials 361 and 179 px) and not at 3 to
  5 ft, and not monotonically: a fixed 5 px probe on a pyramid that only
  coarsens, not the optics. The same frames upsampled 2× gave all four corners
  at every range; with the 2× rung every range registers (5 ft at 76 px), the
  floor moving from about 180 px to about 75 px of fiducial, at about four
  times the detect cost when the rung fires. The rung never fired on the angle
  clips (plates of 210 to 220 px), so it is a range finding, not the reason
  45° carried.
- **A filmed plate has a working scale band that depends on its angle**
  (2026-08-22): 30° registered at analysis widths of 1280 to 1920 pixels and
  45° at 1024 to 1600, bands that do not nest, so the pre-scan ladder's rungs
  must cover their overlap on purpose; the 45° take had decoded because the
  old ladder's 1600 rung sat in the band by coincidence. The old 1024-pixel
  crop cap had scaled every near plate's fiducial to 122 px, a ceiling nobody
  chose; sway between probe instants measured zero on braced footage, so the
  flat crop margin was all margin; and the band-contrast decoy gate had
  compared a 0 to 255 camera value against a 0 to 1 threshold and had never
  been live on a camera frame. At 1792 and 1920 pixels the registration's
  ratio gates were right to refuse: a junk candidate tripped the spread
  prefilter at 1792, and at 1920 the two most foreshortened corners' radii
  over-measured by 21% and 33%.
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
  2026-08-28 it sealed inside one window at 13 ft (4 m) through the phone's
  5× telephoto zoomed digitally to 10×, with zero erasures, once the harvest's
  windows were raised to 16 to 24 s, longer than the 13.3 s envelope cycle. A
  beacon at four frames per symbol locked more cleanly but bound three times
  slower close up and banked nothing at range.
- **The beacon's relative excursion has a ceiling on camera** (2026-08-29).
  A plate whose beacon modulated 9.5% of its ring radius (the v4 dividend's
  0.090 class at radius 0.95) carried a 163-block payload to completion while
  its beacon passed 2 chunks in 80 s at 28 to 35 dB: harmonic magnitudes
  intact, symbols dead, which is phase corruption. The same emission exported
  as video and ingested without a camera locked and sealed, so the fault was
  the camera path's. The same plate at the working class, 7.9%, passed about
  five times as many chunks a second at 1.5 to 3 dB less signal, so the depth
  of modulation, not the pattern's speed, was convicted; the ring's new
  position stayed a lesser suspect for the gap that remained, and the data
  edges modulate 4 to 6% and decode. The owner's observation that the inner
  ring looked lumpier than the outer rings opened the question. A phone
  filming a laptop screen, the evening of 2026-08-29.
- **Marginal on photons since August, for the receiver's reasons**
  (2026-12-24 to 26). On the bench the envelope sealed in 2 to 3% of windows
  at a 36 dB signal with registration steady to 0.1 px, while the synthetic
  twin had sealed in 66 of 81 windows (81%) across its logs: the difference
  was the receiver's assignment of looks to frames (F10), not the channel.
- **After the frame clock** (2026-12-27): 135 of 135 overnight trials
  completed, time to payload fell from 52.2 s to 39.1 s on median, and nine
  envelopes sealed across windows where one window in 747 had sealed before;
  85 banks had quit by the old staleness bound just before a missing index
  came round. About one chunk in four passed: 1.43 passes per beacon window
  on average over 676 windows (the first eight trials of the night had read
  one in three).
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
- **The browser's GPU process is the plate's competitor** (2026-12-30). With
  the plate window and the receiver in one Chrome, the plate held a frame for
  nine or more refreshes 59 times in 13 minutes and fell 33 frames a trial
  behind the wall clock; with the plate in another browser on the same GPU
  the long holds, the lag and the receiver's phase resets vanished. The
  receiver's per-window GPU job, 178 ms after the knife-edge fix's exact
  texel fetches, was the load. Steer mode later cut the job to a third and
  the plate's stalls with it.
- **The carried beat holds two or three windows, then jumps** (2026-12-30).
  In shadow mode the carried beat agreed with the clock on 99 to 100% of
  looks for the first three windows of a trial and on 13 to 98% after. Every
  one of 267 jumps in 234 windows measured ±16.7 ms, one refresh of the 60 Hz
  panel: the frame pacer never skipped a frame, so each plate stall shifted
  every later change by whole refreshes, and a period fitted across a jump
  tilted by 0.1 ms, which is 50 ms of phase by the end of the next window.
  With the beat fitted in runs and the emitter's lattice pacer, the carried
  beat's agreement rose to 93 to 97% (the window's own beat reaching 98 to
  99%), the clock's phase resets fell from six a trial to none to three, the
  labels' fit locked on every window where it had locked on none, and the
  panel's period measured 49.95 ms (60.06 Hz) in the camera's time. The
  jumps that remain, under one a window and often in opposite-sign pairs a
  quarter second apart, are presentation-latency transients of the
  compositor, invisible to a canvas.
- **Steer mode on photons** (2026-12-30). Over 15 trials every window
  steered; 34 to 36% of the camera's looks were sampled; the GPU job's looks
  per window fell from about 510 to 165–229, its upload from 82 ms to 23–59
  and its readback from 143 ms to 62–83; droplets per window held (11 to 19
  against 12.9 before); time to payload fell to about 12 s on median from 25;
  and the plate window stalled a third as often. The fallback restored about
  one rejected pick a window, most for a gap in the run or a pulled look.
- **The envelope is a coupon collector at 20 fps** (2026-12-30). About one
  chunk a window, random among the five: over 17 trials, 251 catches of which
  158 were duplicates; the first four indices arrived in three or four
  windows and the fifth took five to ten more; 14 trials sealed at their last
  window and 3 ended at the hold's cap with four of five. Over the 25 trials
  of the steer run the envelope sealed at window 14 on median and never in
  14 of them, while the payload completed in 16 s. This is the measurement
  behind the beacon as a construct.

## The identity on the data rings

The a5aa family of 2026-12-30 carries no beacon: the identity rides the data
rings as header B and the beacon's band carries a fifth data ring. The bench
is the same throughout: the Sony α6700 at 1080p60 with a 1/250 s shutter over
the plate at 850 px and 20 fps in Chrome, steer mode, a 28-character payload.

- **The first night** (99 trials). The identity sealed at window 3 on median
  where the envelope had taken 14, and failed in 3 trials of 99 where the
  envelope had failed in 14 of 25; the payload completed in 12.7 s on median
  against 16.3 s; the fifth ring yielded droplets like the other four at 1.7
  dB less signal than the base ring. Two trials ran to the window cap with
  the payload complete and unvalidated: a storm of plate stalls had clipped
  the lease context, and the rebind did not adopt the operator ledger.
- **After the lease fixes** (87 trials): window 2 on median, 33% at window 1
  and 61% by window 2, four trials unsealed, none capped, the payload at
  15.9 s.
- **The dead slot** (2026-12-31). The live windows slide: each ends at the
  live edge and the next begins where the previous decode finished, so
  consecutive windows shared 85% of their frames, and the slow trials
  repeated the same identity tallies window after window. With every ring's
  header slots at the same slot numbers and the rings on one droplet
  cadence, a header slot sat at the same instant on all five rings, and one
  plate stall took a header kind off every ring for a whole 9.6 s cycle; the
  two-window seal had then counted the re-decode of a surviving slot as a
  second read. One trial sealed at window 10 and one never.
- **The staggered layout** (47 trials, ring r's headers at slots r and r+4):
  window 2 on median, none unsealed, none capped, the latest seal at window 8
  where it had been 10, the payload at 12.3 s on median (9.5 s at best); every
  ring in every window locked by the CRC scan; but the seals at window 1
  fell from 33% to 11%. The miss is geometry. The first window, 8.0 to 8.4 s,
  holds five to seven of the header cycle's eight slots; every header slot
  inside a window's span was read (the in-range misses, 10%, are the ordinary
  decode loss); and the kind of a ring's header B flipped every cycle, so a
  window spanning a cycle boundary read one kind three or four times and the
  other once or never. The five trials that sealed at window 1 were the five
  whose first window held slots 4 to 7 of a single cycle. Replaying the run's
  own windows with the kinds alternating in time predicted 36% at window 1
  and 83% by window 2.
- **Five rings' signal** (the same 47 trials): 43.0, 41.3, 40.6, 41.5 and
  41.9 dB on median for a0 to a4; the fifth ring, innermost, reads above the
  three fine rings and 1.1 dB under the base ring.
- **The kinds alternating in time, and the clock's pick** (2026-12-31, 55
  trials): the identity sealed at window 1 in 31 % of trials and by window 2
  in 71 %, none unsealed, the payload at 11.6 s on median; the frame clock
  walked the base ring in all 182 windows, and the fifth ring, walked in
  shadow beside it, disagreed on 0.15 % of 32,044 look pairs.
- **The plate as a rendered video at 20 fps** (62 trials): the payload at
  11.1 s on median against 11.6 s live; sealed at window 1 in 34 % of trials
  and by window 2 in 79 %; the plate presented every frame, none dropped and
  no stall; the rings at 42.3, 40.5, 39.2, 40.1 and 41.5 dB, about 1.5 dB
  under the live run's, which is the evening's light or VP8's edges.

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
- **The first paced field result** (2026-08-21, late evening; the high-rate
  paced preset, indoor dim light, a phone handheld at 0.5 m): the four rings'
  alignment lags of 169, 113, 85 and 85 symbols, at 2, 3, 4 and 4 frames per
  symbol, named one window start within two frames; the droplets read passed
  20 of 20 CRCs, 252 of 252 frames solved at 0.13 px, and 41 droplets closed a
  26-block payload at 23.5 s, about 0.8 × K seconds.
- **A decode at 5 ft, and droplets pooled across poses** (2026-08-22). At
  5 ft, 1× optics, braced, the high-rate preset: 13 of 13 blocks from 16.6 s
  of a 33 s clip, 30% of seeks skipped, from a clip that had yielded nothing
  before the 2× rung. The same day, three 20 s clips at 20°, 30° and 45°,
  each shorter than the payload needs by design: the 45° clip alone gave 64 of
  69 blocks (99 droplets, all four rings, no duplicates) and the 30° clip
  closed the peel in one 10 s window, 69 of 69: droplets from two camera
  poses pooled into one peel, since nothing about geometry enters a ledger's
  key.
- **No block depends on a single ring** (2026-08-22). Per-block coverage by
  ring, computed against the real subset rule at K = 16, 32, 69, 73, 100 and
  150: no block covered by one ring only under either subset rule; the
  minimum droplets per block rose from 7 to 22 at K = 150 under rule 2, and
  loop-sized carousels tripled the K = 16 slot count from 152 to 512. The
  harvest's exit near a quarter of the loop (K = 69 closed on 129 droplets,
  about 1.9 K, against about 8 K slots a loop; 25% and 27% in two field
  clips) comes from fourfold slot redundancy, not from any droplet repeating
  across rings: a droplet index is a different droplet on each ring.
- **The largest payload decoded in the field** (2026-08-29): 163 blocks
  peeled complete from one phone take of the v4 dividend plate at a fiducial
  of 122 px, 222 droplets, ring SNR 22 to 35 dB, while the plate's
  deeper-modulated beacon never locked (see the beacon's relative-excursion
  ceiling under The beacon and the clock).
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

- **A message-sized payload on the bench** (2026-12-31, 24 trials): a
  204-character text (K = 105 once framed) as the rendered a5aa plate at
  20 fps, loop 300 s. Every trial complete, the text byte for byte; the
  payload at 90 s on median (68 to 125), 37 windows a trial; the peel closed
  on 1.42 K unique droplets on median (1.14 to 2.01), so one nominal
  carousel's payload share (1.5 K + 9 droplets) would have sufficed in 17
  trials of 24, and a one-ring receiver's loop must be sized for about 2 K
  droplets rather than 2 K + 12 slots. The rate was set elsewhere: the bank
  held half the droplets the plate emitted. Every window carried clock gaps,
  a displayed frame the camera never caught, and the yield tracked them
  exactly: 0.86 droplets per ring per emitted slot in a window without gaps,
  0.38 with four, the same relation in the 20 fps runs of the test message
  (gaps there one to three a window; four here). The gap's shape: in 85 % of
  them the frame before was on screen for two slots and the frame after for
  one — the plate's compositor holding a frame and skipping the next — about
  once every two seconds once the receiver's decode ran continuously, and
  never in a trial's first ten seconds; the plate's counters showed every
  frame presented at 20.00 fps, so the video file was whole. The receiver had
  been decoding each second of media four times over (the sliding live
  windows) on the machine compositing the plate; the live plate had shown
  the same hold-and-skip at 3.9 % of frames. The stepping window and the
  tolerant demodulator of the same day ([decisions.md](decisions.md)) answer
  it.
- **The same payload under the stepping window** (2026-12-31, 22 trials):
  every trial complete, the text byte for byte; the payload at 64.8 s on
  median (46 to 96) over 7 windows against 90 s over 37; the clock gaps at
  one a window against four; the bank holding 82 % of the emitted droplets
  (68 to 87 %) against 50 to 60 %; the identity sealed at window 1 in 64 % of
  trials and by window 2 in all; the rings at 43.0, 40.8, 39.5, 40.2 and
  41.3 dB. The gaps fell with the load, which is the shared machine's
  confirmation. The peel closed on 1.48 K unique droplets on median (1.12 to
  2.34), so the slow trials are now the fountain's spread, not the
  receiver's. This run's windows were 12 s long stepping 9.6 s (a clustering
  fault the same night's fix removes), so its exit granularity was 9.6 s.
- **The same payload under the corrected stepping window** (2026-12-31,
  late: 60 trials, windows of 9.2 s stepping 6.8 s as designed): every trial
  complete, the text byte for byte; the payload at 57.4 s on median (44 to
  92, 71 s at the 90th percentile) over 8 windows, against 90 s under the
  sliding windows and 65 s under the 12 s ones; the clock gaps at one a
  window (22 % of windows had none); the bank holding 83 % of the emitted
  droplets (69 to 92 %); the identity sealed at window 1 in 53 % of trials
  and by window 2 in 98 %; the plate presented every frame, none dropped;
  the rings at 42.4, 39.5, 38.9, 39.5 and 41.3 dB. The payload times fall on
  a 6.8 s lattice (44, 50, 57, 64, 71), the exit granularity made visible.
  The peel closed on 1.38 K unique droplets on median (1.09 to 2.28), and
  the spread of the payload times is now the fountain's: the trials that
  closed on 1.1 to 1.3 K took 44 to 51 s, those that needed 2 K and more
  took 71 to 92 s. One negative result: the demodulator's reading of a
  symbol from two frames did not move the cost of a gap — 0.75 droplets per
  ring per slot at one gap before it, 0.73 after, and every ring loses the
  same — so a held-and-skipped frame costs about one droplet on every ring
  by some path other than the erasure rule. The mechanism is open; the
  per-ring slots that fail, against the frame the clock numbered as missing,
  are the next thing to record.
- **The fountain's overhead on the twin** (2027-01-01). Under the bench's
  arrival model (five rings, a droplet a slot on each, header slots skipped, a
  random start, independent losses), the August droplet rule needs 1.33 K
  unique droplets on median and 2.0 K at the 90th percentile at K = 105 with
  17 % loss, which is what the bench measured (1.38 K, worst 2.28 K). Droplets
  that mix about half the blocks, with one in ten a single, a pair or a
  triple, need 1.01 to 1.02 K on median and under 1.05 K at the 90th, at
  K = 105 and 200, with five rings or one, at 17 % or 50 % loss. A first trial
  of dense droplets all of one even weight never reached full rank at any K
  where that weight was even: they spanned only the even-parity subspace.
  Sending the blocks themselves first (a systematic pass) was the worst of
  the rules tried, 1.4 to 2.1 K, since a lost block waits for a late mixed
  droplet. The classic robust soliton matched the dense rule on median and
  trailed it at the 90th percentile.
- **The dense fountain on the bench** (2027-01-01, 22 trials of the
  204-character payload at 20 fps on the rendered plate, the stepping window):
  every trial complete, the text byte for byte; leaving aside the first trial,
  which the camera spent watching the plate render its new loop, the payload
  came in 44.2 s on median, 13 of the 21 at the first step of the 6.8 s lattice
  (44 s), five at the second (50 to 51 s), two at the third (58 s), against
  57.4 s and a 44 to 92 s spread under the August rule the morning before. The
  peel closed on 1.07 K unique droplets on median (1.00 to 1.19), a little over
  the twin's 1.02 because the bench's losses come in gaps that take a droplet
  from every ring at once, so they are not independent. 4.6 characters a
  second, 37 bit/s of message. The bank held 82 % of the emitted droplets, the
  clock saw one gap a window, the rings read 42.8, 40.8, 39.6, 39.6 and 41.7
  dB: the receiver unchanged, the fountain alone moved the number.
- **Two tiles on the bench** (2027-01-01, 26 trials of the 204-character
  payload on a 2-up a5aa plate, each tile 620 px, the rendered video at 20
  fps, the stepping window, one identity bank for both tiles): every trial
  carried the text byte for byte. The payload came in 32.2 s on median (24 to
  46 s), three to five windows of the 6.8 s lattice where the single plate at 850
  px took six to eight, and the identity sealed in the first window in 24 of
  26 trials where the single plate sealed about half of its first windows.
  The bank added 43 droplets a window against 22 on one tile; the peel closed
  on 1.07 K unique droplets on median over the trials that exited on their own
  (1.00 to 1.24); the clock saw 2.6 gaps a tile-window; the rings read 40.3, 37.8, 37.3, 38.7 and 37.5
  dB, 2 to 3 dB under the single plate's, as the pixel count predicted. 6.3
  characters a second, 51 bit/s of message. Ten trials ran on to the 240 s
  cap with the payload in hand since 32 to 46 s: a fault in the exit, not
  the optics (a ledger that could never peel, left by the tile judged before
  the array's seal — decisions, 1 January), fixed the same evening; their
  payload times stand in the medians above.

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
- **The rendered emission's cost** (2026-12-31): the analytic renderer 79 ms
  a frame on the bench machine's main thread (52 effective across three
  workers), the live canvas renderer 3 ms; VP9 encoding 26 ms a frame, VP8
  15, both far under the 16 Mbit/s cap; 600 frames in 10.3 s through the
  canvas and VP8, so a 180 s loop renders in about a minute at 20 fps.
