# Field workflow

A capture moves through five steps: a **ticket** in the order window, a
**synthetic twin**, the **emitter**, the **camera**, and the **ingest** into the
registry. One card, filled once in the take console, configures every step
with the same settings, so the steps cannot disagree.

```
orders.html ──► take.html ──► ① twin      receive.html?synth=…
  the ticket     the card  ├─► ② emit      emit.html?settings=…
                           └─► ③ ingest    receive.html?settings=…  ──► registry.html
                                           (choose the clip file)
```

## 1. The order window

`harness/orders.html` shows the capture queue, `harness/capture-queue.json`,
against the evidence on disk. The queue is committed: the experiment plan is
part of the record. Each ticket names what to capture and how to recognize it:

```json
{
  "id": "stream-handheld-range",
  "title": "…", "why": "…",
  "twin": true, "count": 1,
  "match": { "dring": "a42q,a42k", "tiling": 2, "distance_ft": 13, "distance_tol": 2,
             "zoom_x": 5, "mount": "hand", "peel_ok": true },
  "card": { "t_dring": "a42q", "t_tiling": "2", "t_dring2": "a42k", "t_loop": "180", "…": "…" }
}
```

Completion is derived from evidence, never checked off by hand. Every 10 s the
page scans the posted harvest logs (`harness/results/field-*.json`). A ticket is
satisfied when a matching twin exists (if `twin` is true) and `count` camera
logs match. The `match` fields are `dring`, `tiling`, `distance_ft` (with
`distance_tol`, default ±1), `zoom_x` (±0.5), `angle_deg` (with `angle_tol`,
default ±8), `mount` (a substring of the card's mount), `live` (the log came
from a live harvest), and `peel_ok` (the payload validated).

The top card is the next capture to take. Its button opens the take console
with the ticket's card.

A ticket can also carry a **shot** and a **checklist** (2026-12-28), and then
a second button runs it in the bench: `shot` holds the bench's three presets in
full (`plate`, `camera`, `capture`, as the bench saves them), `checklist` lists
the steps no page can set, in words (the body's mode and shutter, the tripod,
the window beside the plate), `needs_page_after` is an ISO time both pages must
have been built after, or `{ receiver, plate }` when the two differ (the bench
reads each page's build date and refuses a stale one), and `bench: true` says
the ticket is satisfied only by bench runs.
Three stops guard the run itself (2026-12-28 evening, after a ticket naming
the α6700 ran seventeen dead trials on the laptop's own camera, with the plate
window pinch-zoomed five times by a touchpad): a plate window that answers the
arm without the build date the ticket needs, or with an older one, stops the
run with "reload the plate window"; a camera the shot names that the browser
does not list stops it with "is it on, awake and in USB streaming mode?"; and a
plate window that is pinch-zoomed, or too small for the plate, stops it too
(the plate page refuses the touchpad's pinch, reports its zoom with every
heartbeat, and shows a banner on the plate). Run anyway overrides any of them,
and every row records it.
A bench run names its ticket in the log (`bench.ticket`), and that name is the
match, with `peel_ok` if the ticket asks; a bench twin counts as the twin leg.
Drafts saved from a bench (`results/ticket-<id>.json`) join the queue, marked,
until one is committed. The ticket `settle-20fps-a6700` is the first of this
kind: a42qx at 20 fps, the α6700 at 1/250, diag on, three trials. The second,
`knife-edge-20fps-a6700` (2026-12-29), re-runs that shot on the fixed GPU
sampler with the parity oracle beside it: its capture carries `gpuverify`, and
its `needs_page_after` names a date for each page.

## 2. The take console

`harness/take.html` holds the card. Fill it once:

- **The emission**: the D-ring code (a second code for the B tile of a 2-up,
  or a list of six for a 6-up sweep), the profile (v3.1 resilient or
  high-rate), the tiling, the loop length (default 180 s), quadrant corners
  (on), the countdown freeze (off: the current center target requires none),
  and the payload text. The window floor and ceiling are optional, and so is
  the bank hold (`hold=` in the receiver's URL, in envelope cycles, default 3):
  after the payload completes, how long the harvest keeps taking windows for a
  beacon bank that has stopped gaining chunk indices. The log's notes say why
  a hold ended ("bank … left at 2/5 idx — no new index for 41.2 s"). For a
  live camera the window's step is a knob too (`slide=` in the receiver's URL,
  or the harness panel's live slide): blank takes the floor less the droplet
  seam of fresh media per window, so each frame is decoded once; 0 takes the
  newest window at every decode, as before 2026-12-31; a number of seconds is
  a shorter step, which exits sooner at small K and loads the machine more.
  A capture preset or a ticket may pin it (`slide` in its capture).
- **The shot**: distance (ft), angle (°), zoom (×), lux, lighting, device,
  mount (tripod, handheld, or braced), and notes. The console stamps a take id.

The card becomes one settings string, the same for every step:

```
oc1 prof=v3 payload=1 tiling=1 quad=1 qrp=0 dring=a42q loop=180 freeze=0 capfps=60
```

The three buttons hand it on:

1. **Twin** — `receive.html?synth=…` runs the synthetic twin of this exact
   configuration and posts its log. Run it before the film session: if the twin
   fails, the fault is in the software, and no footage is needed to find it.
2. **Emit** — `emit.html?settings=…&msg=…&take=…` arms the emitter.
3. **Ingest** — `receive.html?settings=…&take=…&phys=…` arms the receiver. The
   take id and the shot's conditions ride into the harvest log, so the registry
   inherits them without retyping.

## 3. The emitter

The emitter page validates the profile and shows the flicker report. Press
**Start**, then **Fullscreen**. Keep the emitter plugged in, its window
focused, and battery saver off: a throttled browser freezes the pattern, and
the page then paints a red **RENDERING STALLED** banner. Do not film while the
banner shows. Stop the emission before changing any setting.

Run the emitting display at 100% operating-system scaling with the browser at
zoom 1: the owner's setting since 2026-08-15, when the first walks turned out
to have been filmed at 150%. Under the bench the plate size (`plate_px`) is in
CSS pixels, which is its size on the panel only at a device-pixel ratio of 1;
the plate window reports its ratio (`dpr`) beside its zoom with every state
record and heartbeat, and a value other than 1 means the display is scaled or
the browser zoomed. The bench stops on a pinch-zoomed window, not on `dpr`.

**Emission: rendered video** (2026-12-31) renders the loop once from the live
canvas renderer (the plate's own pixels, as VP8), keeps the file in the browser,
and plays it in the plate's place, so the browser's media pipeline presents the
frames on its own clock instead of the canvas and the pacer; the export below
keeps the analytic renderer and VP9. The HUD and the bench's plate column read the frames it
presented and dropped in the pacer's fields (pace `video`); the bench's plate
presets carry the emission type, so a ticket can ask for either; the first run
of a setting renders (a minute or two for a 180 s loop) and later runs play the
cached render at once.

**Export loop video** renders the whole loop to a `.webm` file. Any screen that
plays video becomes an emitter, and ingesting the export directly is a
camera-free check of the video path (the registry lists it as an export
capture).

## 4. The camera

- Use the stock camera app at **60 fps** (the v3.1 emission runs at 30 fps, so
  each emission frame gets two looks).
- Use **optical zoom only**. On a phone whose telephoto lens is 5×, zoom past
  5× is digital: in the 2-up takes at 13 ft, digital zoom kept the payload but
  lost the beacon.
- Frame every plate with margin. Hold still or use a tripod, and record the
  mount honestly on the card.
- Light the background behind the screen, not the screen. The screen is its
  own light: a lamp on the camera's side of it comes back off the panel as
  glare, while a lit background gives the camera's exposure, white balance and
  focus something steady to hold and adds no glare to the plate. The owner's
  practice since 2026-08-15; the first take under it, with the phone's
  stabilisation off as well, passed 91% of the inner ring's droplets against
  59% on the take that had carried the first full payload.
- Keep only the screen in frame when the framing allows: the laptop's body
  competes for focus, and its bezel edges look like marks to the corner search
  (the owner's practice since August 2026; the detector's bezel fix of
  2026-12-25).
- Ingest the camera's original file. A clip trimmed or re-encoded in a gallery
  editor will do for checking the plate's structure, never for a beacon
  verdict: a trimmed copy of one August take read the beacon's second and
  third harmonics 15 to 25 dB below the original and the data rings about
  10 dB down, and the beacon alive in the original was unreadable in the copy.
- Start at any point in the loop; the receiver joins mid-loop. Film for a minute
  or more at range. The harvest stops as soon as the payload validates, so a
  longer clip costs nothing.
- **Keep clips local.** Footage shows the room. Store clips outside the
  repository or in `clips/`, which git ignores; never commit them.

## 5. The ingest

The card's **Ingest** link opens the receiver armed. Choose the clip in the
video-file input. The harvest decodes window by window and prints a line for
each: droplets banked, binds and seals, the peel's progress. When it finishes
it posts:

- `harness/results/field-<stamp>.json` — the harvest log: settings, take id,
  physical conditions, per-window rows, the event stream, and the verdict.
- `harness/results/store-<stamp>.json` — the ending store, which a later
  harvest can carry in so it decodes only what this one lacked.

Within 10 s the order window counts the log against its tickets.

With `?diag=1` on the receiver's URL (the bench too), every window's clock ring's
row (the beacon's, or a0's on an a5aa plate) also carries its raw receipts: the per-frame phase track, each camera
look's camera time, noise sigma, harmonic magnitudes and phases with the look
the decoder kept, and the per-frame registration centre. A no-lock window can
then be re-decoded offline from what the camera delivered. Since 2026-12-27 the
beacon row also carries `all`: every look the frame clock saw, in camera order,
kept (`f` the displayed frame it joined, `A` when it is that frame's anchor) or
dropped (`why`: faint, pulled, weak, rescreen, deviant, straddle, anchor-blend),
with its harmonics and `d`, the walk's own step from the anchor it was judged
against, so the walk can be replayed offline look for look. The log grows by
about 80 KB a window; nothing in the decode changes.

Every window line also carries the **frame clock's receipt** — `clock 312
looks → 159 frames, 23 straddling dropped` — the camera's looks regrouped into
the frames the display showed (the pipeline reads them from the clock ring's
phases — the beacon's, or a0's on a5aa; the camera's own clock cannot tell them apart). A `gap` means a frame
the display skipped or the camera never caught; `faint` counts looks under
half the window's median beacon magnitude — deep blends — dropped before the
walk. On the bench of 2026-12-31 the gaps were the plate's compositor holding
a frame for two slots and skipping the next, under the receiver's own decode
load on the same machine; the bench row's `clock` field counts them per trial.
A two-tile array on the bench (the 2-up ticket of 2027-01-01) fits the laptop
screen at 620 px a tile; the camera frames both tiles, each fiducial near 100
to 125 px, and the rendered video is the array's whole canvas, about two
minutes to render a 300 s loop at 20 fps. The plate size is per tile, and an
array of identical tiles takes one D-ring code with the tiling (the tiles
differ only by their seeds); a two-code list is for two different beacon
codes. The page's checks say whether the D-ring code the bench will send is
the ticket's. Where the clock stood aside
(one look per frame, no timestamps, no clock ring) the field log's row
says why: `clock: {"identity": "one look per index"}`. On a synthetic run the camera
can be emulated: `?cam=58.4&exp=4&phase=11` takes looks at 58.4 fps with a
4 ms exposure, the display's frame changes falling 11 ms into the camera's
clock (`exp=16` blends two frames at every change, as a long shutter does);
`&clock=0` turns the clock off to see the old grouping's cost.

## Live capture

The receiver can also decode straight from a camera. In the metadata row, pick
the camera in the device list (USB cameras list by name after the first **Start
camera** grants permission) and a capture size; the frame rate asked for is the
**capture fps** the settings string sets (60 for a v3.1 emission: two looks per
emission frame). **Start camera** opens it and reads back what it delivers —
name, size, frame rate — beside the buttons and into the log; a rate below the
one asked for is flagged, and the harvest still runs, at one look per emission
frame. Frame the plate, then **Live harvest**. The harvest follows the camera
and stops when the payload validates, or after 30 s in which nothing locks;
**Stop live** ends it early. The log records the source as live, the camera's
mode, and the capture's own receipt: frames grabbed, their measured rate, and
the ring buffer's size. Keep the receiver tab visible: a hidden tab is throttled
and drops frames.

Live capture needs a secure context: `localhost`, or HTTPS. The rig is a camera
on the machine that serves the harness — its own, or a USB camera (a stills
camera in USB-streaming mode counts) — with the receiver page on `localhost`.
A phone can reach the page only through an HTTPS tunnel or another server. The
emitter can run on another device: `python serve.py 8123 0.0.0.0` binds the
server to every interface, so a phone or tablet on the same network can open
`http://<the machine's address>:8123/harness/emit.html`. The result endpoint
then accepts writes from that network, so do it on a network you trust. Live
capture is certified on the synthetic live twin ([testing.md](testing.md)) and
has run daily on the bench's camera since 2026-12-24
([progress.md](progress.md)).

## The sight

`harness/align.html` runs the receiver's registration stage alone on the
live camera, ahead of any decode, and reads it out as you move the camera.
Open it before a live session or a bench run: Start the camera (the same
device list and size the receiver remembers), frame the plate, and read the
panel. Green is a saddle lock with nothing to fix; amber is a lock with a move
to make — the plate's offset from the frame's centre as a camera move (the
plate right of centre: pan or slide the camera right), its size as a fiducial
against the band the receiver registers in, keystone as which side reads
shorter and which way the camera is off square, roll; orange means only the
rings register — the plate is in view but its corner marks do not read; red
is no plate. The panel also carries sharpness measured at the corner marks
alone (the moving rings cannot fake it: rack focus for the peak, with a
fifteen-second best held beside it), exposure over the plate with clipping
flagged, and the lock rate and centre jitter over the last thirty readings.

The fiducial is the ring content's radius in analysis pixels, so it fixes
how much of the frame the plate fills, and no lens or distance changes that.
The corner marks sit at 2.65 units, and each needs the verifier's reach — a
little over one mark-radius of frame beyond it, where the radial profile
walks out past the mark's edge; a mark cut short by the frame fails however
well it reads, so a plate can be fully in view and still not register on
saddles. At the receiver's 640×360 analysis a fiducial of 150 is a plate
spanning 83% of the frame's height with ±20 px of centring to spare, and
169 is the frame's hard ceiling with the plate dead-centre. The sight's band
runs from 125 — the fiducial from which the native search solves a plate
filmed off a laptop screen (measured 2026-12-25; the 2× rung carries it down
to about 80, at five times the cost) — up to the frame's ceiling less 10 px,
with the target at the ceiling less 20 px. The dashed box on the preview is
where the plate's centre may sit at its current size with every mark still
verifiable, and the margin row says how many pixels of centring are left.
The sight names the marks at risk and draws, in red, where marks should be
and are not read. A lock holds on any three corner marks and the centre
target, so losing one mark loses only its name: the panel says which, and
the red circle shows where it should be; the full lock returns within two
seconds of the mark. The receiver's registration and per-frame tracker hold
the same three-mark lock (the same module code), so what the sight shows is
what a harvest gets. The centre target joins every full solve as a fifth
point (the badge says 4/4 + centre).

On an unkeyed plate the four corner marks are alike under a quarter turn, so
the sight's roll reads modulo 90° and the handedness row says "not read". The
keyed plates, `a42qx` and `a44qx`, turn the upper-left mark an eighth, its
dark lobes along the plate's horizontal: the lock then carries the plate's own
labelling, roll reads in full, the handedness row names the image corner the
key mark sits at (TL when the camera is upright), and a mirrored capture — a
front camera, a mirror in the path — reads MIRRORED at grade C. The receiver
reads the same handedness at registration and flips the frames before
decoding, so a mirrored capture of a keyed plate still decodes (the window
line and the harvest log say MIRRORED); a straight capture remains the one to
aim for, and an unkeyed plate's handedness is still the receiver's mirror flag
alone. Emitter and
receiver should be set to the same code: a receiver set to a42q still locks on
an a42qx plate (one mark an eighth off passes the gate), but with the quarter
turn nearest upright and no handedness, and the sight's handedness row says
"not read" on the wrong code.

A filmed screen is a hard subject for the detector: the screen's pixel rows
put a stripe texture on the frame, and the bezel's edges crossed by it look
like marks to a plain scan. The detector ranks scan hits by the mark's own
anti-phase signature, centres each candidate by symmetry before its gates,
and takes the 2× rung when the constellation fails rather than when the
candidate count is short, so it solves such frames from fiducial 78 to 202.
Bench rows from before 2026-12-25 were registered by an earlier detector and
are not comparable on lock time.

The sight asks the camera for one frame at a time and drops the rest at the
source, so what it shows is never older than the frame it last analysed,
however slow a search. While a track holds it asks for the next frame as
each analysis starts, so the camera's wait and the worker's copy overlap the
analysis and readings come up to twenty-five times a second; a frame that
waited behind a slow search is dropped for a fresh one; and the two-second
re-search does not take the slow 2× rung while a track holds. The panel's
overlay-lag row measures how far the drawn marks run behind the camera —
from the frame in the worker's hands to the reading drawn — so the lag is a
number rather than a feeling: tens of milliseconds with a track held. The
emitter's content is never read, so the rings may spin or stand still. The
heartbeat posts to `results/align.json` every two seconds; **Snapshot**
posts the reading with the frame's luma to `results/align-<stamp>.json`, so
a reader without the camera can see what the camera saw. `?fid=lo-hi` sets
the size band, `?w=` the analysis width (the live receiver's 640 by
default).

## The bench

The bench is for trying an idea before it is a standard: change one field of
the emitted profile, watch what the camera makes of it, change it again. It is
the live twin with photons in the middle. Open
`receive.html?bench=1`. The bench panel sits at the top of the receiver.

**Open plate window** opens the emitter as a bare plate (`emit.html?bench=1`)
on the right half of the screen, in a browsing context of its own so the
browser can give it its own process; keep the receiver on the left, both
visible (a hidden window is throttled). The button sleeps while a plate window
is alive, since two plates would both answer every arm. Click inside the plate window once: that click
is the operator's consent to emit, and the photosensitivity notice is on it.
After that, every **Run** in the bench re-arms the plate without another
click. Point the camera at the plate and pick it and its size in the metadata
row (1920×1080 for the α6700). **Run** starts the camera, or restarts
it, at the emission's capture fps, so a camera started earlier at 30 fps does
not ride into the trials; the panel's camera line says what it delivers and
flags a rate or size below what the emission wants. Set the body as you want
it, auto or manual: the bench never touches exposure. The camera preview must
keep moving and this window must stay unobscured by the plate window; a trial
that sees no frames for 30 s ends as stalled, and a camera whose track has
ended stops the run with a message. A live window is probed before it is
decoded: three frames across it are registered alone, and a window in which
no plate appears is reported empty at once rather than searched frame by
frame (an empty 10-second window once cost the field laptop nine minutes), and
the scheduler does not grow it. The camera's frames are read off the main
thread where the browser allows it (a worker imports each frame as a WebGL
texture and averages it down to the analysis luma on the GPU, reading back
only the result — the copy of the whole frame, which cost 14 ms of a 1080p60
frame's 16.7, stands by as the fallback and the worker keeps whichever its
first frames time cheaper; the gauge says `grab worker/gpu` or `worker/copy`
and the cost per frame, and the log carries both costs; stage 1 of the GPU
pipeline, 2026-12-28), else by a canvas
grab on the page (`grab canvas`), which on a small machine costs the plate and
the grab their frames. The decode itself samples the rings on the GPU inside
its worker (stage 2 of the GPU pipeline, 2026-12-29): one job per window walks
every ray of every ring as the CPU sampler would and hands back contours;
`?gpu=0` turns it off, the bench's **parity oracle** box (or `?gpuverify=1`)
runs the CPU sampler beside it and logs their disagreement, and each window's
line carries the sampler's receipt. The
row's plate column carries the share of emission
frames the plate never drew; above a few percent, the trial is not evidence.

The knobs are the settings string's keys (D-ring code, profile, tiling, corners,
loop, payload) and an **overlay**: dotted profile paths applied after the code
on both sides at once, so the two sides agree by construction. Sliders write
the common ones (beacon class, the band-A floor, the quiet radius, background,
fill, the beacon's M and F); the overlay JSON takes any other field by hand,
the frame rate included: `{"frame_rate_hz": 20}` emits at 20 fps, three
refreshes per frame on a 60 Hz panel, so a 60 fps camera's second and third
looks of every frame see a settled panel (the 20 fps trial, 2026-12-28); the
receiver follows the same overlay, keeps one more look per frame than the rate
ratio allows, and the log's `emit_fps` says which rate ran.
The plate validates the effective profile before it emits and refuses an
overlay that breaks a rule, with the validator's reason shown in the bench.
Two rules bite early: on a42q the beacon class sits exactly at its
geometry-priced ceiling (floor − quiet radius − 0.125), so the class can only go
down unless the floor goes out, and a quiet radius inside 0.80 is family-4
geometry. Plate size and surround are bench-only knobs: the plate's size on
screen is a distance lever that needs no tripod move, and the surround is what
the camera's exposure sees around the plate.

**Shots.** The bar at the top of the bench names three presets, so a shot is
three choices and **Run**: the **plate** (the D-ring code, the profile, corners,
tiling, the overlay, the surround; a saved one keeps the size too), the
**camera** (which device by its name, the capture size and fps, and the body's
settings as a reminder — the bench cannot set a shutter over USB), and the
**capture** (diag on or off, the trial cap, the trial count, the loop). The
built-ins cover the standing runs: a42qx at 30 fps and at 20 fps, a44qx, the
unkeyed a42q; the α6700 at 1080p60 with the shutter noted (1/250, 1/60, or the
body on full auto, which tends to sit near 1/60 without promising it), a phone
at 1080p60 or 1080p30, any camera at 720p60; a diagnostic run, a quick look of three trials, a
baseline. **Save** keeps the knobs as they stand under a name in this browser
(and **delete** removes a saved one; the built-ins stay), `?shot=plate|camera|capture`
names a shot in the URL for a bookmark, and a plain `?bench=1` restores the
last shot run. The plate size the last run used is remembered in this browser
as well (a fresh load once came up at the screen's default, 590 px, where the
morning had been dialled to 850); `?px=` in the URL overrides it. The knobs stay under "all the knobs": a knob moved by hand
turns its shot to custom, and the knobs are always the truth — the shot is
their name. Every row and log carries the three names (`shot`) and the camera
note (`camera_body`). The selftest `?bench=1&shottest=1` exercises the presets
without a camera and posts `shot-selftest.json`.

**Tickets and the checklist.** The bar's first select is the order window's
queue (and `?bench=1&ticket=<id>` is the window's own button). Choosing a ticket
applies its shot, labels the run with its id, and shows the checklist: the
manual items as boxes, then the page's own checks — this window visible, diag
as the ticket wants, both pages built after the ticket's `needs_page_after`
(the plate's date arrives with its hello), and, once they can be known, the
camera's delivered size, rate and name and the plate's hold with no short
frames. **Run** waits for the boxes and the pre-run checks; **Run anyway** goes
ahead and records what was skipped. Every row and log carries the ticket's id
and the checklist's state (`bench.ticket`, `bench.checklist`), which is how the
order window counts bench runs. **draft ticket** saves the presets as they stand
plus the active checklist as `results/ticket-<name>.json`, listed by both pages
until it is committed into the queue. The **diag** box in the metadata row is
the look record's switch for every harvest on this page, remembered in the
browser and on by default; a capture preset sets it, and `?diag=` in a URL
overrides it for that load. The **parity oracle** box beside it runs the CPU
sampler beside the GPU sampler on every look and puts their disagreement in the
row (`gpu.parity`); it is off unless a capture preset or `?gpuverify=1` turns
it on, and a ticket's check names the state the ticket wants.

**Run** arms both sides and runs trials: each trial is a live harvest
on a fresh store, capped by the trial cap (the source ends and the harvest
stops at the next window boundary; the row's exit says `capped`) or ended by
the driver (payload validated, dead air, camera stopped), and lands as one row — time to lock, time
to payload, windows locked, blocks recovered, the beacon by its bank (sealed
at which window and when, else the indices in hand of five — the envelope
assembles across windows, 12 s of it at 20 fps against an 8 s window, so a
window's own lock is the lesser figure and sits beside it in grey), mean SNR
per ring and for the beacon, media skipped, the plate's rendered fps and its frames by refreshes
on screen (the pacer's receipt: a `SHORT` count marks a trial whose plate put
a frame up for less than its hold), the camera's mode. Trials
repeat until **Stop** or the trial count. The rows post to
`harness/results/bench-<stamp>.json` as they land, and each row names the full
harvest log it came from (`log_name`), which carries the overlay and the plate's
digest under `bench`. A trial whose harvest raised an error carries the error
text and whatever windows it had decoded; one whose plate row says STALLED is
not evidence.

Changing the code resets the knobs to the new preset and drops the overlay keys
they own; keys typed by hand for other fields stay. The bench is a harness
mode, not a take: it writes no take card, and the order window counts its logs
only against the ticket they name (`bench.ticket`, since 2026-12-28); a ticket
marked `bench` is satisfied by nothing else.

## The registry

`harness/registry.html` turns harvest logs into capture records. It ingests the
posted logs, extracts the metrics (per-ring lock duty, wire rate, goodput, the
exit point, bind and seal windows, the receiver's exit reason, convictions,
re-decodes), and shows each record's physical conditions — inherited from the
take card, or annotated by hand. It compares the captures against proposed
standards and fits range falloff.

Select a capture to **re-run** it: the registry re-arms the emitter and the
receiver with the capture's exact settings, and can carry its ending store.

**Save** writes `harness/results/registry.json`, the one results file the
repository lets you commit.

## Practice

- Run the twin before every film session.
- Change one thing between takes, and let the card record it.
- Record the conditions honestly: mount, zoom, lighting.
- Leave the room safe: the emitter never autoplays, and nobody needs to watch
  it.
