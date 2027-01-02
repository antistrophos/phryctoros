# Phryctoros

**The beacon-watcher** (φρυκτωρός): an optical carriage lane that moves small
signed artifacts between devices as rotating light — any commodity screen is the
fire, any phone camera is the watcher. The contingency tier of the Stasima
carriage tree; sibling of [stasima](https://github.com/antistrophos/stasima).

## How it works

The emitter shows a **plate**: concentric rings drawn on a screen. Each ring's
edge is a shape made of a few harmonics, and the shape rotates. The rotation is
not steady: small, continuous deviations from its nominal rate carry the
symbols. A camera films the plate. The receiver finds the plate in each frame,
measures each ring's rotation phase, turns the phase steps back into symbols,
and reads the symbols as CRC-checked **droplets** of a fountain code. Any large
enough set of droplets, from any part of the loop, rebuilds the payload.

The link is one-way broadcast: no pairing, no network, no return path. A
receiver may start filming at any point in the loop.

The emission's **identity** (how many blocks the payload was framed into, the
content's fingerprint and a session id) rides every data ring as header
droplets, and the receiver assembles it across rings and windows
([docs/beacon.md](docs/beacon.md)). The earlier **beacon ring** of the a42q
family carried it as a 20-byte envelope on a ring of its own; the **a5aa**
plate of December 2026 has no beacon ring, and its band carries a fifth data
ring. A screen can show several plates at once (an **array**); each plate is an
emitter, the tiles of one array share one identity, and the receiver pools what
it reads from all of them.

[docs/architecture.md](docs/architecture.md) describes the wire and the
receiver in full.

## Status (December 2026)

Built and covered by the suites:

- **The v3.1 profile** — four data rings with per-ring symbol pacing; 30 fps
  emission for 60 fps capture; a resilient preset (24-bit droplets) and a
  high-rate preset (48-bit); payloads self-framed with a CRC16 and validated
  against the envelope's fingerprint.
- **Registration** — quadrant swap-target corners read by saddle registration
  (suite referees at 30° and 45° tilt), a per-frame pose tracker, and fallbacks
  to finder patterns and ring fits; the center target joins every solve as a
  fifth point, and any three corners and the center hold the pose when one
  corner is lost. On the keyed plates (`a42qx`, `a44qx`) the upper-left mark
  breaks the quarter-turn symmetry, so the plate's orientation reads in full
  and a mirrored capture is told and flipped before decoding. A three-section center target marks the
  designated tile of an array by its shape. A frame clock regroups a camera's
  looks into the frames the display actually showed, read from the beacon
  ring's own phases, so a 60 fps camera over the 30 fps plate never pairs two
  different frames as one.
- **The beacon** — chunked framing with a whitening rotor, a fast identity tag,
  and a lease that binds, holds, and releases an emitter's identity.
- **The identity on the data rings** — the a5aa family (December 2026): every
  ring carries a second header kind with the payload's fingerprint and the
  session, the kinds alternating in time across the rings; two distinct reads
  confirm each component and the lease binds on the seal; the beacon's band
  carries a fifth data ring. On the bench the identity seals at window 2 on
  median where the envelope took 14.
- **The look triage** — one look per displayed frame sampled first, the rest
  only where the display's beat is unsure; the emitter's lattice pacer keeps
  the display's grid across a stall.
- **Arrays** — 2-up and 6-up tilings, with per-tile beacon variants so that one
  capture can compare two configurations under identical conditions.
- **The continuous receiver** — registration state that survives window
  boundaries and convicts false solves; per-emitter beacon streams that frame an
  envelope across window seams; a scheduler that decides what to decode next;
  one source interface for recorded clips and live camera capture.

Field record, a phone camera filming a laptop screen: the payload and the
beacon's envelope both decoded at 13 ft (4 m), the longest range tested so far;
two beacon configurations compared inside one 2-up capture at 5 ft. The live
camera harvest has since run daily on the bench; handheld captures at range
remain untested.

What changed after September is in [docs/decisions.md](docs/decisions.md). The
largest change is the camera bench of December 2026: a camera over the plate
on the same machine, the frame clock and the frame pacer, emission at 20 fps
so that a 60 Hz panel's pixel settling no longer blends the camera's looks,
and the camera grab and the ring sampler on the GPU. With those, and the look
triage that followed, the payload completes in about 12 s on the bench; the a5aa
family then moved the emission's identity from the beacon ring onto the data
rings, where it seals in two windows on median. The first message-sized
payload (204 characters, 31 December) crossed in 90 s, and showed the
receiver's own decode load costing half the emitted droplets on a machine
that also composites the plate; the live window steps since, and the same
message crossed in 57 s on median over 60 trials, then in 44 s once the
fountain's droplets went dense, and in 32 s on two tiles sharing one identity
bank (1 January 2027).
The bench camera is an instrument, not the platform: the project is built for
what a phone's camera and a phone's processor can do, and a phone filming
handheld at range remains the test it answers to (floor-first development,
2026-08-17, in the decisions).

## Quick start

No build step and no dependencies: the code is plain JavaScript loaded as
classic scripts, and Python 3 runs the helper scripts.

1. Start the dev server from the repository root:

   ```
   python serve.py 8126
   ```

   The port is optional (default 8123). The server sends
   `Cache-Control: no-store`, so edited scripts always reload, and it accepts
   `POST /harness-result?page=<name>`, which writes
   `harness/results/<name>.json`. The pages post suite verdicts, harvest logs,
   and stores through it.
2. Open `http://localhost:8126/harness/` for the page index.
3. Confirm the install: run a suite page, or a synthetic twin such as
   `http://localhost:8126/harness/receive.html?synth=a42q&loop=60`.

**Without a server.** `harness/receive.html` also decodes a video file when
opened from disk. `dist/receive-standalone.html` is the same receiver with every
script inlined into one file, for copying to a phone. Rebuild it after any
change to `src/`:

```
python build_standalone.py
```

**Live camera** capture needs a secure context: `localhost` or HTTPS. The rig
is a camera on the machine that serves the harness (its own, or a USB camera),
picked in the receiver's camera list; `python serve.py 8123 0.0.0.0` puts the
emitter page within reach of a phone or tablet on the same network.

**The bench** (`harness/receive.html?bench=1`) tries ideas before they are
standards: it opens the emitter as a plate window, drives it over a channel,
films it with the camera, and runs trial after trial while you move single
fields of the emitted profile on both sides at once. Every trial is a row
(time to lock, time to payload, SNR per ring, the exit) posted to the results
folder. See [docs/field-workflow.md](docs/field-workflow.md).

> **Photosensitivity.** The emission is a rotating concentric pattern. Local
> flicker near a ring edge is k·f_rot for harmonic k. The emitter computes a
> flicker report before it will start and never autoplays. Nobody needs to
> watch the screen for the link to work.

## Pages

Field work — how a capture goes from plan to record
([docs/field-workflow.md](docs/field-workflow.md)):

| page | purpose |
|---|---|
| `harness/orders.html` | the order window: the capture queue (`harness/capture-queue.json`) against the posted evidence; the top card is the next capture to take |
| `harness/take.html` | the take console: one card arms the synthetic twin, the emitter, and the receiver with the same settings string |
| `harness/emit.html` | the emitter: validate, read the flicker report, Start, Fullscreen; can export the loop as a WebM video |
| `harness/align.html` | the sight: registration alone on the live camera, ahead of any decode — lock grade, the plate's offset and the camera move that closes it, size against the band harvests decode in, keystone, roll, sharpness at the corner marks, exposure; posts a heartbeat and snapshots |
| `harness/receive.html` | the receiver: video-file harvest, live camera harvest, synthetic twins; posts a structured log per harvest. `?bench=1` is the bench: the plate window, the knobs, the trial loop |
| `harness/registry.html` | the capture registry: harvest logs plus physical conditions, extracted metrics, standards, range-falloff fits, and a re-run lane |

Testing ([docs/testing.md](docs/testing.md)):

| page | purpose |
|---|---|
| `harness/test.html` | suite 1: the v2 core and the harvest family |
| `harness/test-v3.html` | suite 2: conic correction, the v3 emitter and decoder core, tiling |
| `harness/test-saddle.html` | suite 3: saddle registration and the tilt referees |
| `harness/test-v3-dring.html` | suite 4: the identity across the rings, the beacon ring and its chunked framing, the lease, arrays |
| `harness/test-track.html` | suite 5: the continuous receiver |
| `harness/runner.html` | the job channel: runs suites and scripts from `harness/jobs/next.json` |

Diagnostics:

| page | purpose |
|---|---|
| `harness/diag.html` | stage-by-stage autopsy of one field clip |
| `harness/batch-diag.html` | batch autopsy: one row per capture |
| `harness/elim.html` | liar elimination over an exported store |
| [docs/attic.md](docs/attic.md) | what left the harness and when — pages, plate codes, presets, tickets — and the tag that still holds them |

Every harness page carries a top bar with these pages in dropdowns; its docs
menu opens the documents in `harness/doc.html?f=<path>`, a viewer that renders
the markdown with a table of contents.

## Repository layout

```
src/                  the emitter and decoder core (browser globals under OC.*)
harness/              the pages, the suite pages, the decode and render workers
harness/fixtures/     committed specimens (the 2026-09-01 range take's log and store)
harness/capture-queue.json   the order window's tickets (committed)
harness/results/      posted verdicts, harvest logs, stores (not committed,
                      except registry.json when it is worth keeping)
harness/jobs/         the runner's job channel (not committed)
clips/                field footage — stays local, never committed
dist/                 the single-file receiver
docs/                 architecture, the beacon, glossary, decisions, findings, progress, testing,
                      field workflow, the attic, the Phase 0 protocol; manifest.json lists them
serve.py              the dev server
build_standalone.py   inlines every script into dist/receive-standalone.html
peel36.py             a bit-exact Python port of the fountain peel (forensics)
```

## Design record

The decisions that shape the code — what was decided, when, why, and on what
evidence — are in [docs/decisions.md](docs/decisions.md); the measurements
behind them are in [docs/findings.md](docs/findings.md), the project's course
over time in [docs/progress.md](docs/progress.md), and its vocabulary in
[docs/glossary.md](docs/glossary.md). The design was worked
out in a private design log that is not part of this repository; the decisions
page is its public summary. The module header comments in `src/` carry the
implementation detail, and the short names those comments use (C1, F5b, D-ring
ruling 1b, …) are defined in
[docs/architecture.md](docs/architecture.md#reference-ids) and
[docs/decisions.md](docs/decisions.md). [docs/manifest.json](docs/manifest.json)
lists every document in reading order; the harness's index page and the top
bar on every page read it.

## License

[Apache 2.0](LICENSE) — see also [NOTICE](NOTICE).
