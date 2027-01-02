# The beacon across the rings

What the project calls the beacon is no longer a ring. Since the a5aa plate of
30 December 2026 the emission's identity rides every data ring as two kinds of
header droplet, and the receiver assembles it across rings, slots and windows.
This page gathers that construct in one place: what the identity is, where it
rides, how the receiver reads and seals it, how arrays share it, what it does
not yet carry, and where it came from. The dated rulings are in
[decisions.md](decisions.md), the measurements in [findings.md](findings.md),
and the wire's formats in [architecture.md](architecture.md).

## What the identity is

Three components, all of them facts about the emission and none about a tile:

| component | carried by | what it tells the receiver |
|---|---|---|
| K | header A | how many blocks the payload was framed into, so the peel knows its target and the fountain its subsets |
| the content fingerprint | header B, the content kind | the wire's CRC16, which names the content: droplets of the same content pool into one ledger across sessions and restarts |
| the session | header B, the session kind | the low 16 bits of the emission's session id, which keeps two emissions of the same content apart |

The identity's **tag** is a CRC16 over the session, K and the fingerprint; the
lease keys its contexts by it. The content key of a ledger is
`24:<K>:-:<fingerprint>`: the wire's length is not on the air, so the peel
validates by the self-frame's own length and the fingerprint.

## Where it rides

A droplet on the resilient wire is 24 bits: two data bytes and a CRC8 that also
binds the slot number. Every eighth slot of a ring is a header. On a plate that
declares header B, ring r (its annulus index) carries **header A**, a magic
byte and K, at every slot c ≡ r (mod 8), and **header B** at every slot
c ≡ r + 4: the header slots are staggered in time across the rings, so a plate
stall at one instant takes one ring's header of one kind rather than every
ring's. Header B's two kinds alternate along the plate's B slots in time order,
so consecutive B slots carry opposite kinds, any four in a row hold two of
each, and with five rings every ring carries both kinds over time. No byte is
spent on the kind: it is positional, and bound into the droplet's CRC8 by an
XOR twist per kind, so a receiver that declares no header B reads nothing at
those slots, and a header-B receiver on a plate without one reads no identity.
The header cycle is eight droplets, 9.6 s at 20 fps; the headers take a
quarter of a ring's slots.

## How the receiver reads it

**The tally.** A window's header sightings are tallied per emitter by
majority: K from the header A droplets, the fingerprint from the content kind,
the session from the session kind, each with the distinct reads (ring, slot
and tile) that carried it.

**The bank.** The identity bank follows the emitter across windows and keeps
each component's reads. A component is **confirmed** by two distinct droplets:
a different ring, a different slot or a different tile, never the same slot
decoded again in a later window that overlaps the last, since the live windows
share frames. Two rings reading a component in one window confirm it at once;
a single ring's read waits for its second. When all three components are
confirmed the identity **seals**. A tag already known is confirmed by one
complete sighting.

**The seal.** Sealing does what the envelope's seal did in the beacon-ring
family: it binds a lease context under the tag, creates or joins the content
ledger, and adopts the operator ledger, the droplets banked before any seal
under the operator's own declaration of the plate. From the bind the lease
holds the context while the tag is seen or the rings stay locked, lets it
coast through a quiet window, drops it to grace and then clips it when nothing
locks, and rebinds on one complete sighting, adopting whatever the operator
rung banked meanwhile. The receiver's early exit waits for every ledger to
peel, which is why a ledger that can never peel must not be left behind.

**Arrays.** The tiles of one array announce the same tag, so they share one
bank: a component read once on each tile is confirmed, and the array seals in
the first window where a single plate needs two. The tiles are judged in
order; a tile judged before the array's bank sealed joins the seal in the same
window, plate and all, and banks where the sealing tile banks. The display's
beat and the frame clock's pick are carried per tile, since one display's
tiles share them and two displays would not.

## The clock across the rings

The beacon ring gave the frame clock its reference. Without it a plate names
its clocking rings: on a5aa the outer base ring and the inner fifth ring, the
two whose phase levels sit clear of a duplicate at 20 to 30 fps. Each window
the clock walks one of them, chosen before the walk from the previous window's
lock and signal, and walks the other in shadow on the same looks, steering
nothing, so the receipt says how often a merge of the two would have had to
arbitrate. The pick is carried per tile.

## What the identity does not carry

The envelope of the beacon-ring family named more than the identity does: the
wire's length, the loop and freeze times, the tiling and grid, the tile
carrying the copy, a capability bit and a version. The identity carries K, the
fingerprint and the session; the rest is the operator's declaration on the
bench, the plate code and the tiling in the settings string, and the tile is
derived from the plate's marks. A self-describing plate, one that tells a
receiver how to read it from its own headers, would put those fields into
further kinds of header B; it is an open question in
[decisions.md](decisions.md#open-questions).

## Where it came from

| when | what | the evidence |
|---|---|---|
| August 2026 | the D-ring: a control channel in a data ring's shape and place, carrying a 20-byte envelope | the rulings of 23 August in decisions.md |
| 27 August to December 2026 | the beacon ring of a42q and a42qx: the envelope as a stream of chunks with a rotor, sealed when its five indices are in hand; the lease, the content key and the chunk bank built on it | sealed in one window at 13 ft on a phone in August; on the bench at 20 fps, window 14 on median and never in 14 of 25 steer-mode trials, while the payload completed in 16 s |
| 30 December 2026 | the beacon as a construct: the identity rides the data rings, the beacon's band carries a fifth data ring (a5aa) | window 3 on median on the first night, 82 trials, 3 never |
| 31 December 2026 | two distinct reads confirm a component; the header slots staggered in time; the kinds alternating in time; the clock's pick | window 2 on median after the lease fixes (47 trials, 1 never); window 2 with the slots staggered and the kinds in time (55 trials, none); window 1 in about half the trials under the stepping window and by window 2 in 98 to 100 % |
| 1 January 2027 | one bank for an array's tiles; a tile judged before the seal joins it | two tiles sealed in window 1 in 24 of 26 trials, then in 103 of 107 |
| 1 January 2027 | the beacon-ring family retired by ruling: the codes, the chunked envelope stream and the chunk bank leave in the commits after the tag `attic-2027-01-01`; the envelope stays as the QR's statement | [the attic](attic.md) |

The plate code in the settings string is still spelled `dring=<code>`: the key
kept its name when the ring lost it, so that every ticket, bench row and field
log since August reads the same way.
