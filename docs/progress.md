# Progress

The project over time: when data first crossed the air, how far and how fast,
how reliably, and what each month added. Every figure is from the project's
own runs, with its setup; the bench figures are one rig's (a 60 Hz laptop
panel filmed by a Sony α6700 over USB at 1080p60), and the August figures
come from a Pixel phone filming a laptop screen. The commit of each date
carries the detail; [decisions.md](decisions.md) says why, and
[findings.md](findings.md) holds the measurements in full.

## Milestones

| date | milestone | setup and numbers |
|---|---|---|
| by 2026-08-13 | **The first field decode.** The base ring carries data from a screen through a phone to the decoder. | v1 plate at 15 fps, a Pixel at 1080p30 at arm's length: 25 of 25 symbols, zero errors, 4 erasures, 36 to 40 dB. The repository opens with it (`00e3c20`). |
| 2026-08-14 | **Payload framing.** Fountain-coded droplets in carousels; any large enough set rebuilds the payload. | `e6f9420`. The first droplets came through the air the same week, recovery still incomplete. |
| 2026-08-15 | **The first full carriage.** "PHRYCTOROS CARRIES THE STORE", 28 characters, recovered end to end. | v2 at 30 fps emission, filmed at 1080p60, about a metre, braced handheld: 6 of 6 blocks from 16 droplets, on the inner ring alone. The 15 fps takes of the same session passed no droplets (`2ebf5f6`). |
| 2026-08-15 to 16 | **The harvest decoder**, which seeks only what it lacks, and **a 125-byte message from one phone clip**. | On the 15th the perspective correction peeled the message from pooled segments of the clip (`e506f98`) and the decoder landed that evening (`6453b5b`, its fix round `252ef95`); the owner's run of the 16th found it unaided: 25 of 25 blocks from 41 droplets, the payload in hand after 20.1 s of a 124 s clip, 81% of seeks skipped. |
| 2026-08-15 to 16 | **The v3 contract frozen**; the v3 emitter, decoder and tiling built in the day after it. | Four rings on a self-anchored plate; suites at 70, 74 and 77 cases (`9ac001a`, `fcf1d7c`, `3d64b94`). |
| 2026-08-17 | **Saddle registration.** Quadrant corner marks whose crossings are exact under perspective. | Tilt referees at 30° and 45° pass the same day (`4791c7d`). |
| 2026-08-21 | **v3's first carriage**, handheld, with the ring ladder inverted. | A phone at half a metre: 16 of 16 blocks at 16.9 s of a 59 s clip; 254 of 254 frames registered at 0.2 px; every droplet tried passed (`8222f08`). |
| 2026-08-22 | **45° carried** in the field under saddle registration. | The angle the earlier registration could not hold: a 20 s phone clip at 45° gave 99 droplets off all four rings and 64 of 69 blocks, and the 30° clip closed the peel. The take rested on a pre-scan rung that sat inside the 45° scale band by coincidence, made deliberate the same day (`4791c7d`, `d0cd348`). |
| 2026-08-23 | **The beacon.** Chunked framing, the identity tag, the lease, the envelope's tile fields, built to four rulings in one day. | `43d35ee`, `f6bff71`, `319a60e`, `366c459`. |
| 2026-08-24 | **Two plates in one capture.** The first 2-up field contact. | `18675c2`. |
| 2026-08-26 | **The envelope's first field seal.** | From a tripod with the plate full screen (`26835be`). |
| 2026-08-28 | **Sealed in one window at 13 ft (4 m).** The longest range to date; the payload with it. | The phone's 5× telephoto zoomed digitally to 10×, on a tripod, windows raised to 16 to 24 s, zero erasures; the payload 59 of 59 in 48.6 s with 48% skipped (`5aaa7a4`). |
| 2026-08-29 | **The largest field payload to date.** 163 blocks from one phone take, while the plate's deeper-modulated beacon never locked. | The v4 dividend plate at a fiducial of 122 px, 222 droplets, ring SNR 22 to 35 dB; the plate `a274f43`, the verdict `be22888`; the plate went to the attic on 2026-12-28. |
| 2026-08-30 | **The field kit.** The take console, the capture registry, the order window, the synthetic harvest. | `f971227`, `96c0538`, `e308e77`, `3864c21`. |
| 2026-09-01 to 03 | **The continuous receiver.** State that survives window boundaries, convicts false registrations, and frames an envelope across seams; one source for recordings and a live camera; the live twin. | Built in three phases after a 13 ft range take banked 127 poisoned droplets (`c4d5aa5`, `31d534d`, `7635c4e`, `b51c4ab`). |
| 2026-12-24 | **The first payload on photons through a live camera.** The bench: a plate window, the camera, the receiver decoding live. | The Sony α6700 over USB; the phase ledger convicts the liar the same day: 53 wrong droplets become 2 (`50515ae`, `84551aa`). |
| 2026-12-25 to 26 | **Registration for a filmed screen.** The sight, the keyed corner, handedness from the plate. | The fiducial steady to ± 0.11 px where it had wandered ± 21.8 (`9d235d4`, `0d622d3`, `afbe0ec`, `60b3959`). |
| 2026-12-26 | **The frame clock.** The camera's looks regrouped into the frames the display showed. | Overnight: 135 of 135 trials, time to payload 52 to 39 s, nine envelopes sealed where one window in 747 had (`a323c7d`). |
| 2026-12-27 | **The frame pacer.** No frame reaches the screen for less than its hold. | Built on a reading of short frames that its own record then refuted; the emitter's timing cleared as a cause, the pacer kept for its determinism (`dfead31`). |
| 2026-12-28 | **The display's settling found**, and 20 fps as the remedy. | Each frame's first look a blend (0.62 settled), the second settled (`5b00617`, `e4b573b`). |
| 2026-12-29 | **The beacon seals at 20 fps.** | 30 of 31 steady trials; time to payload 18.4 s on median over them, from 47 s that morning; 16.2 s over the whole 84-trial run (the payload clock below). |
| 2026-12-28 to 29 | **The GPU pipeline.** The grab, then the ring sampler, on the GPU. | Grab 13.9 to 4.3 ms a frame; decode 10.6 to 2.2 ms a look; every envelope sealed, time to payload 14.1 s (`5dc46b4`, `bce7cdc`). |
| 2026-12-29 | **The knife-edge found and fixed.** The 8-bit case the GPU sampler's oracle had missed. | Seals back from window 9 to the morning's 4, pending the field's parity run (`eca169f`). |
| 2026-12-30 | **The look triage steers.** One look per displayed frame sampled first; the rest only where the display's beat is unsure. | Shadow mode measured it first. In steer mode 34 to 36% of looks sampled, the GPU job a third to a half, time to payload about 12 s against 25, the plate's stalls a third as often (`355a5ed`, `153b9d5`, `9265b21`, `fef839a`, `9f69ebe`). |
| 2026-12-30 | **The lattice pacer.** The emitter keeps the display's grid across a stall instead of the frame count. | The carried beat's agreement with the clock from 58–84% to 93–97%; phase resets from six a trial to none to three; the panel at 60.06 Hz in camera time (`9265b21`). |
| 2026-12-30 to 31 | **The identity rides the data rings.** The a5aa family: no beacon, a second header kind on every ring, a fifth data ring in the beacon's band. | Sealed at window 3 on median where the envelope took 14, then window 2 after the lease fixes; 47 of 47 trials complete on the staggered layout, the payload at 12.3 s (`4041d97`, `dcc144e`, `919c83a`, `6a592ab`, `9a15e09`, `cab8805`). |
| 2026-12-31 | **The clock's pick.** One clocking ring per window, chosen from the last window's lock; the fifth ring walked in shadow beside it. | The base ring in all 182 windows of 55 trials, the shadow ring disagreeing on 0.15 % of pairs; the payload at 11.6 s (`2610563`). |
| 2026-12-31 | **The rendered emission.** The plate plays its loop as a video; the bench arms either emission. | At 20 fps 62 of 63 trials, the payload at 11.1 s, no frame dropped; at 30 fps the pacer's share of that rate's hit removed, 82 s to 41 s (`60a109b`, `0a5d22b`). |
| 2026-12-31 | **A message-sized payload**, and the hold-and-skip found. 204 characters in 90 s; half the emitted droplets lost to frames the plate's compositor skipped under the receiver's own load. | 24 of 25 trials, the peel at 1.42 K; the live window steps and one missing frame is no longer an erasure, built the same night (`759fe18`), and the same payload then crossed in 65 s over 22 trials and, with the window built as designed, in 57 s over 60 trials with one gap a window (`3fb5868`). |
| 2027-01-01 | **The dense fountain.** a5aa's droplets mix about half the blocks; the peel closes a few droplets past K. | On the twin 1.02 K where the August rule needed 1.33; on the bench the 204-character payload in 44 s over 21 trials (1.07 K), from 57 s that morning and 90 s the evening before (`897d875`). |
| 2027-01-01 | **Two tiles, one bank.** The first array since August: two a5aa tiles of 620 px share one identity bank, and the message-sized payload crosses in 32 s. | 26 trials; the identity sealed in the first window in 24; ten trials ran to the cap with the payload in hand, a tile judged before the array's seal having left a ledger that could never peel — fixed the same evening (`7f75b69`). |

## The payload clock

Time to lock and time to payload on the bench, run by run, for the
28-character test message (17 blocks of 2 bytes once framed). Medians over
each run; "complete" counts trials whose payload validated within the trial's
cap. Before the phase ledger the payload took about 90 s.

| date | plate | what changed | time to lock | time to payload | complete |
|---|---|---|---|---|---|
| 2026-12-24 | a42q at 30 fps | the phase ledger | 20.9 s | 60.5 s | 11 of 13 |
| 2026-12-26 | a42qx | the keyed corner | 19.8 s | 53.8 s | 36 of 37 |
| 2026-12-27 | a42qx | the frame clock (overnight) | 20.6 s | 39.1 s | 135 of 135 |
| 2026-12-27 | a42qx, 1/250 s shutter | the bank hold; a shorter shutter | 26.9 s | 47.9 s | 289 of 291 |
| 2026-12-28 | a42qx | the frame pacer | 22.9 s | 48.6 s | 59 of 59 |
| 2026-12-28 | a42qx | every look recorded (the settling read) | 16.4 s | 31.2 s | 14 of 14 |
| 2026-12-29 | a42qx at 20 fps | the frame rate | 13.0 s | 16.2 s | 68 of 84 |
| 2026-12-29 | a42qx at 20 fps | the camera grab on the GPU | 10.9 s | 14.1 s | 35 of 35 |
| 2026-12-29 | a42qx at 20 fps | the ring sampler on the GPU | 9.8 s | 13.9 s | 48 of 49 |
| 2026-12-30 | a42qx at 20 fps | the look triage steers | 10.6 s | 16.3 s | 25 of 25 |
| 2026-12-30 | a5aa at 20 fps | the identity on the data rings; the fifth ring | 9.4 s | 12.7 s | 99 of 99 |
| 2026-12-31 | a5aa at 20 fps | the lease fixes | 10.2 s | 15.9 s | 87 of 87 |
| 2026-12-31 | a5aa at 20 fps | the header slots staggered in time | 10.1 s | 12.3 s | 47 of 47 |
| 2026-12-31 | a5aa at 20 fps | the kinds alternate in time; the clock's pick | 9.9 s | 11.6 s | 55 of 55 |
| 2026-12-31 | a5aa at 30 fps | the frame rate, on the live plate | 29.2 s | 82.0 s | 14 of 15 |
| 2026-12-31 | a5aa at 30 fps, rendered video | the rendered emission | 23.2 s | 40.8 s | 16 of 16 |
| 2026-12-31 | a5aa at 20 fps, rendered video | the rendered emission | 9.8 s | 11.1 s | 62 of 63 |

The 20 fps run's sixteen incomplete trials were not the display's: four fell
among the first six, run before the plate window's pinch zoom was cleared;
eleven fell in the nineteen trials run with the bench window hidden, which
throttles the receiver; the last was cut off by the stop. The one steady
trial whose beacon did not seal had its capture dip to 51 fps, most likely
under a test suite run on the same machine. The last row's data rings were
unharmed by the knife-edge, which cost the beacon's seal, not the payload.

## Throughput

The channel's raw rate is set by the profile. The v3.1 resilient preset at
30 fps carries 120 bit/s of symbols across its four rings (15 symbols a
second at 2 bits, 10 at 3 bits, and twice 7.5 at 4 bits), of which two thirds
are droplet data and one third the droplets' CRC: 80 bit/s. At 20 fps those
are 80 and 53 bit/s. v1 and v2 carried three rings at 15 fps.

What a receiver gets is governed by the time to lock, not by that rate: once
the rings lock, the test payload closes within one window. In message bits
over the time to payload, the bench went from 3.7 bit/s on 24 December to
16 bit/s on 29 December, 4.3 times better in five days with a third less raw
rate, because the gains were in reliability per symbol: the receiver's
assignment of frames and the display's settling. The
125-byte August message, decoded from a phone clip, came to 50 bit/s of air
time, because a larger payload amortises the lock.

The first message-sized payload on the bench (2026-12-31): 204 characters,
K = 105, the rendered a5aa plate at 20 fps, 90 s on median over 24 trials —
2.3 characters a second, 18 bit/s of message — with the bank holding half the
droplets the plate emitted, because the plate's compositor skipped a frame
every two seconds under the receiver's own load ([findings.md](findings.md)).
The peel itself closed on 1.42 K droplets. Under the stepping window the
same night the payload came in 64.8 s on median over 22 trials with the
windows still growing to 12 s, then 57.4 s over 60 trials once the window
was built as designed (9.2 s stepping 6.8 s): 3.6 characters a second,
28 bit/s of message, the bank holding 83 % of the emitted droplets and the
peel at 1.38 K. The spread of the payload times, 44 to 92 s, was the
fountain's: how many droplets a given trial's peel needed, 1.1 K to 2.3 K.
The dense fountain of 2027-01-01 put that at 1.07 K on the bench (1.00 to
1.19) and the same payload at 44.2 s on median over 21 trials, 13 of them at
the lattice's first step: 4.6 characters a second, 37 bit/s of message. From
the sliding windows of the evening before to the dense fountain the next
afternoon the message-sized payload went from 90 s to 44 s, with the plate,
the camera and the rings as they were. That evening two tiles of 620 px side
by side, sharing one identity bank, carried the same payload in 32 s on
median over 26 trials, three to five windows of the lattice: 6.3 characters a
second, 51 bit/s of message, with the identity sealed in the first window
in 24 of the 26.

## Reliability

| when | the beacon's envelope | wrong droplets banked | registration spread |
|---|---|---|---|
| 2026-08-26 | first field seal | | |
| 2026-08-28 | sealed in one window at 13 ft | | |
| 2026-12-24 | 2 to 3% of windows at 36 dB (the twin: 66 of 81 windows, 81%) | 53 in 727 | |
| 2026-12-24 | | 2 in 392, under the phase ledger | |
| 2026-12-26 | | | ± 21.8 px to ± 0.11 px |
| 2026-12-27 | 9 of 135 trials, across windows | | |
| 2026-12-28 | 4 of 14 at 30 fps; 0 of 15 at four frames per symbol | | |
| 2026-12-29 | 30 of 31 at 20 fps; 27 of 27 with the GPU grab; 47 of 49 on the GPU sampler, late | | |
| 2026-12-30 | 11 of 25 in steer mode, at window 14 on median | | |
| 2026-12-30 to 31 | a5aa's identity in the envelope's place: 96 of 99 at window 3 on median; 83 of 87 at window 2 after the lease fixes; 47 of 47 at window 2 on the staggered slots | | |
| 2026-12-31 | 55 of 55 at window 2 on median with the kinds alternating in time; 62 of 62 complete on the rendered plate at 20 fps; 24 of 24 complete at K = 105 | | |
| 2027-01-01 | 24 of 26 at window 1 on two tiles sharing one identity bank; 26 of 26 complete at K = 105 on the 2-up plate (ten ran to the cap with the payload in hand: the exit's fault, fixed) | | |

## Range and conditions

Arm's length, the base ring only (v1, August). About a metre, braced
handheld and deliberately angled, the full payload (v2 at 30 fps, 15
August). Half a metre handheld (v3, 21 August). A tilt of 45° carried (22
August). Five feet braced at 1× (22 August). Two plates in one capture at
5 ft (24 August). 13 ft (4 m) through the phone's 5× telephoto zoomed
digitally to 10×, on a tripod, payload and envelope both (28 August). Then
the bench: a laptop screen filmed by a tripod camera on the same machine,
every day since 24 December. Handheld captures at range remain untested.

## What each month added

- **August 2026** (86 commits in three weeks): plate profiles v1, v2, v3,
  v3.1 and the v4 contract; registration from finder patterns to ring fits to
  saddles with a per-frame tracker; payload framing and the harvest decoder;
  the beacon with chunked framing, the identity tag and the lease; tiling and
  arrays; the take console, the registry and the order window; the synthetic
  harvest; the suites from 25 to 86 cases.
- **September 2026** (7 commits): the continuous receiver in three phases,
  the live receiver with its synthetic twin, and the documentation.
- **October and November 2026**: no commits; the project waited for a camera.
- **December 2026** (67 commits in eight days): the bench and the camera over
  USB; the phase ledger; the sight; the keyed corner and handedness; the frame
  clock; the bank hold; the frame pacer; emission at 20 fps; the GPU grab and
  sampler; tickets with a checklist; the top bar; the viewer and these
  documents; then the look triage and the lattice pacer, and the beacon as a
  construct: the a5aa family, with the identity on the data rings and a fifth
  data ring in the beacon's band; the clock's pick; the rendered emission; the
  first message-sized payload, and the stepping live window it called for.

The suites today hold 143 cases across five pages (v2 59, v3 43, saddle 10,
the beacon and the identity 13, the continuous receiver 18), with nine page
selftests beside them ([testing.md](testing.md)).

## Reading the numbers

One display and one camera since December, one phone before; a test payload
small enough that the lock dominates its clock; and a channel whose
reliability, not its raw rate, has set every number on this page. The first
payload large enough to show the rate after lock (204 characters, 2026-12-31)
showed that rate set by the receiver's yield on a shared machine, not by the
fountain; under the stepping window the yield came back, and the spread of
the payload times is the fountain's own. The next figures that would move it
are the fountain's overhead at a message-sized K, a second panel or a plate
on its own device, and handheld range.
