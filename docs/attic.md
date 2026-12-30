# The attic

What left the harness, when, and why. Nothing here is lost: the annotated tag
named on each line is the last commit that holds the files and code, so
`git show attic-2026-12-28:harness/golden.html` (or a checkout of the tag)
brings any of it back.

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
