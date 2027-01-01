/* fountain.js — Phase 1 payload framing: LT droplet carousels per ring.
   The three walks characterized the channel precisely: an ERASURE channel
   (honest erasures everywhere, low residual confident-error rate) received
   in arbitrary capture windows. That is the fountain code's home turf.

   Layout per ring: [preamble] then droplets c = 0..L−1 cycled forever
   (period L·D symbols; D = droplet_bits / log2(M) symbols). Droplet 0 is
   the HEADER (magic, K, and — when capacity allows — payload length +
   CRC16); droplets 1..L−1 are LT droplets: XOR of a pseudo-random subset
   of the K payload blocks, subset derived from (ring seed, c) — both ends
   share the profile, so the wire carries no subset descriptions. Every
   droplet ends in CRC8 over (c || data): residual symbol ERRORS become
   erasures (a poisoned XOR would corrupt the peel), and the CRC doubles as
   the ALIGNMENT signal — scan candidate lags within one carousel period
   and the true lag lights up with CRC passes. No reference stream needed:
   sync in payload mode never requires knowing the payload.
   All rings carry the SAME blocks with ring-distinct subsets; one peeling
   decoder pools every verified droplet from every ring (and, later, every
   tile). Bits→symbol mapping is Gray (adjacent phase error = 1 bit). */
(function (global) {
  "use strict";

  function P() { return (typeof module !== "undefined" && module.exports) ? require("./prng.js") : global.OC.prng; }

  var MAGIC = 0xA7;
  /* HEADER B — the beacon as a construct (a5aa, ruled 2026-12-30). A profile
     that declares carriage.header_b carries its identity on the data rings:
     four slots after each ring's header A rides a droplet of kind B (ring r:
     A at c ≡ r, B at c ≡ r + 4 mod 8), its two data bytes either the wire's
     CRC16 (the content fingerprint the envelope used to carry) or the
     emission's 16-bit session (session32's low half) — the kinds alternate
     in TIME across the rings (headerBKind). A B droplet's CRC8 is XORed with
     its kind's twist, so the kind is bound into the CRC exactly as the slot
     index is: a receiver that declares no header B reads nothing at those
     slots (what it takes for data fails the CRC and is dropped, never
     peeled), and a header-B receiver on a plate without one reads no
     identity (the data droplets there fail the twisted CRC). No magic byte
     is spent — 24-bit droplets hold two data bytes — the kind is
     positional, and the within-window majority (identityOf) plus the lease's
     two-window seal (harvest.js) do for B what the magic does for A. Header A
     is unchanged, [magic, K] at 24 bits, so the first peel waits no longer
     than before; the headers' share rises from an eighth to a quarter. */
  var HEADER_B_AT = 4;
  var B_TWIST = { content: 0x5A, session: 0xA5 };

  function crc8(bytes, n) {
    var c = 0;
    for (var i = 0; i < n; i++) {
      c ^= bytes[i];
      for (var b = 0; b < 8; b++) c = (c & 0x80) ? (((c << 1) ^ 0x07) & 0xFF) : ((c << 1) & 0xFF);
    }
    return c;
  }

  function crc16(bytes) {
    var c = 0xFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c ^= bytes[i] << 8;
      for (var b = 0; b < 8; b++) c = (c & 0x8000) ? (((c << 1) ^ 0x1021) & 0xFFFF) : ((c << 1) & 0xFFFF);
    }
    return c;
  }

  function toGray(n) { return n ^ (n >> 1); }
  function fromGray(g) { var n = 0; while (g) { n ^= g; g >>= 1; } return n; }

  function log2M(M) { return M === 4 ? 2 : M === 8 ? 3 : M === 16 ? 4 : Math.round(Math.log(M) / Math.LN2); }

  /* Droplet geometry. droplet_bits must be divisible by 12 so every
     constellation (2/3/4 bits per symbol) gets an integer symbol count.
     Production default 48 (40 data + 8 CRC); tests may shrink to 24. */
  function geom(profile) {
    var db = (profile.carriage && profile.carriage.droplet_bits) || 48;
    // subset_version selects the droplet-subset rule (see subsetFor). 1 is the
    // original and stays the DEFAULT for any profile that does not declare
    // one, so every archived clip and every legacy profile decodes unchanged.
    var sv = (profile.carriage && profile.carriage.subset_version) || 1;
    // carousel_version selects how long each ring's carousel is (see
    // ringCarouselLen). 1 is the original fixed 2K+12 and stays the DEFAULT for
    // any profile that does not declare one.
    var cv = (profile.carriage && profile.carriage.carousel_version) || 1;
    var hb = !!(profile.carriage && profile.carriage.header_b) && (db - 8) / 8 >= 2;   // header B needs two data bytes a droplet
    // The rings' header-B slots in TIME order within a carousel cycle: ring r's B slot sits at phase (r + HEADER_B_AT) mod 8,
    // so with the annuli 0–4 the order is a4 (phase 0), a0 (4), a1 (5), a2 (6), a3 (7). headerBKind alternates the kinds
    // along this order, cycle after cycle (bRank: annulus index → rank in the order; bCount: the rings carrying header B).
    var bRank = {}, bCount = 0;
    if (hb && profile.annuli) {
      var order = profile.annuli.map(function (a) { return a.index; }).sort(function (x, y) {
        var px = (((x + HEADER_B_AT) % HEADER_EVERY) + HEADER_EVERY) % HEADER_EVERY, py = (((y + HEADER_B_AT) % HEADER_EVERY) + HEADER_EVERY) % HEADER_EVERY;
        return (px - py) || (x - y); });
      for (var oi = 0; oi < order.length; oi++) bRank[order[oi]] = oi;
      bCount = order.length;
    }
    return { dropletBits: db, dataBits: db - 8, dataBytes: (db - 8) / 8, subsetVersion: sv, carouselVersion: cv,
             headerB: hb, bRank: bRank, bCount: bCount };
  }
  // D = symbols per droplet. Ceil: droplet_bits divisible by 12 covers the
  // 2/3/4-bit constellations exactly; M=32 (5 bits, the v3 high-rate preset)
  // pads the tail symbol with zero bits — the block universe stays global
  // (v3 ruling 1), only the wire pads.
  function ringD(annulus, g) { return Math.ceil(g.dropletBits / log2M(annulus.rotation.M)); }
  // A capture window is short; the header must RECUR or mid-loop assembly
  // would wait a whole carousel (~minutes on the base ring). Every 8th
  // droplet is a header — 12.5% overhead buys a header sighting every few
  // seconds of pooled 3-ring capture.
  var HEADER_EVERY = 8;
  // The header slots on ring r (its annulus index). Without header B declared: header A alone at c ≡ 0 (mod 8) on every
  // ring, as every legacy caller knows it (g and r may be left out). With header B (a5aa) the header slots are STAGGERED
  // IN TIME across the rings (2026-12-31): ring r carries header A at c ≡ r and header B at c ≡ r + 4 (mod 8). The paced
  // rings share one droplet cadence, so slot c sits at the same instant on every ring, and a plate stall kills that slot on
  // all of them — with the headers at one residue it took a kind off every ring for a whole eight-slot cycle (the first a5aa
  // bench: trial 9 lost header A at slots 0 and 8 on all five rings and sealed at window ten; trial 28 lost header B the same
  // way and never sealed). Staggered, a stall takes one ring's header of a kind. The price: rings 1–3 put header A on one of
  // the forced degree-1 seed slots (c = 1–3), which rings 0 and 4 keep.
  function headerPhase(c, r) { return (((c - (r || 0)) % HEADER_EVERY) + HEADER_EVERY) % HEADER_EVERY; }
  function isHeaderASlot(c, g, r) { return (g && g.headerB) ? headerPhase(c, r) === 0 : c % HEADER_EVERY === 0; }
  function isHeaderBSlot(c, g, r) { return !!(g && g.headerB) && headerPhase(c, r) === HEADER_B_AT; }
  function isHeaderSlot(c, g, r) { return isHeaderASlot(c, g, r) || isHeaderBSlot(c, g, r); }
  // The kind header-B slot c carries on ring r — "content" or "session" — or null. The kinds alternate IN TIME across the
  // rings: a B slot's ordinal is bCount × its carousel cycle + its ring's rank in the cycle's time order (g.bRank), so
  // consecutive B slots on the plate carry opposite kinds, cycle boundaries included, and any four in a row hold two of
  // each. With an odd ring count (a5aa's five) each ring's kind also flips every cycle, so every ring carries both kinds
  // over time; an even count would fix each ring's kind. (Until 2026-12-31 the kinds alternated per RING per cycle and
  // were staggered across the rings by the seed's parity — balanced over a whole cycle, but the two-ring group at the end
  // of a cycle carried the kind the three-ring group opened the next with, so a window shorter than the 9.6-s cycle that
  // spanned the boundary read one kind three or four times and the other once or never: 5 seals in 47 at window one on the
  // bench of 2026-12-31. The seed no longer enters; baseSeed stays in the signature for its callers.)
  function headerBKind(c, g, baseSeed, r) {
    if (!isHeaderBSlot(c, g, r)) return null;
    var m = Math.floor(c / HEADER_EVERY), n = (g && g.bCount) || 1, rank = (g && g.bRank && g.bRank[r || 0]) || 0;
    var i = n * m + rank;
    return ((((i % 2) + 2) % 2) === 0) ? "content" : "session";
  }
  // The annulus index behind a ring seed (a tile's seed is the annulus's, shifted by tileSeed): the header slots are
  // staggered by it. 0 when nothing matches — the legacy layout.
  function ringIndexOf(profile, seed) {
    var tiles = profile.tiling || 1;
    for (var i = 0; i < profile.annuli.length; i++)
      for (var t = 0; t < tiles; t++) if (tileSeed(profile.annuli[i].rotation.seed, t) === seed) return profile.annuli[i].index;
    return 0;
  }
  function headerBBytes(kind, session16, pcrc16, g) {
    var h = new Uint8Array(g.dataBytes);
    var v = kind === "content" ? pcrc16 : session16;
    h[0] = (v >> 8) & 0xFF; h[1] = v & 0xFF;
    return h;
  }
  function parseHeaderB(bytes, kind) {
    if (!bytes || bytes.length < 2) return null;
    var v = ((bytes[0] << 8) | bytes[1]) & 0xFFFF;
    return kind === "content" ? { pcrc: v } : { session16: v };
  }
  // The identity's tag — CRC16 over [session16, K, pcrc16], hex 4: the lease's context key for a plate without a beacon
  function identityTag(session16, K, pcrc16) {
    var b = new Uint8Array(5);
    b[0] = (session16 >> 8) & 255; b[1] = session16 & 255; b[2] = K & 255; b[3] = (pcrc16 >> 8) & 255; b[4] = pcrc16 & 255;
    return ("0000" + crc16(b).toString(16)).slice(-4);
  }
  function carouselLen(K) { return 2 * K + 12; }

  /* PER-RING carousel length (carousel_version 2).

     v1 gave every ring the same 2K+12 droplets. But D varies with M, so a ring's
     carousel period — (preamble + L·D)·F frames — varies too, and the fast rings
     come around long before the loop ends: measured at the shipped defaults
     (v3 resilient, 60 s loop, K=16), the M=16 rings finish their 44 droplets at
     36 s and spend the remaining 21 s re-sending, while the base ring never
     reaches its own 44 at all.

     v2 extends each ring's carousel to cover the loop, so that surplus buys
     DISTINCT droplets instead of repeats — strictly more information into the
     peel at identical rate, amplitude and symbol count. It never SHORTENS a
     carousel (max with the 2K+12 floor), so a ring too slow to finish is left
     exactly as it was.

     The decoder needs no version switch and no knowledge of L: it derives c from
     the symbol position alone, and collect() checksums [c, ...bytes] — the
     droplet INDEX is bound into the CRC. That binding is what keeps v1 SAFE
     rather than merely lucky: a re-sent droplet read at a shifted position fails
     CRC8 and is discarded, so it can never enter the peel under a wrong subset.
     The post-wrap airtime is therefore not corrupt, it is DEAD. Measured on the
     fast ring at the shipped defaults: 70 droplet slots fit inside the loop, v1
     fills 44 of them and the remaining 26 yield nothing at all; v2 fills 70.
     (Reading such a window through crcAlign rather than at absolute framing
     lands on the aliased-down lag instead, which recovers them as duplicates —
     no new information either way. Wasted, not wrong.) */
  function ringCarouselLen(annulus, profile, g, K) {
    var base = carouselLen(K);
    var cd = profile.countdown;
    if (g.carouselVersion !== 2 || !cd) return base;
    var fps = profile.frame_rate_hz;
    var loopF = Math.max(2, Math.round(cd.loop_s * fps));
    var freezeF = Math.min(loopF - 1, Math.round(cd.freeze_s * fps));
    // Mirrors emission.timeline/buildSchedule exactly: the freeze is carved OUT
    // of the loop, and buildSchedule sizes itself ceil(frames/F)+1 symbols.
    var symTotal = Math.ceil(Math.max(1, loopF - freezeF) / annulus.rotation.frames_per_symbol) + 1;
    var symData = Math.max(0, symTotal - profile.preamble_symbols);
    // Ceil so the droplet straddling the loop's end is a FRESH one rather than a
    // wrap back to c = 0 (it is truncated either way; only its identity differs).
    return Math.max(base, Math.ceil(symData / ringD(annulus, g)));
  }

  /* Degree + subset for LT droplet c (c ≥ 1), deterministic from ring seed.
     Droplets c = 1..min(3,K) are forced degree-1 singles of blocks 0..2 —
     guaranteed peel seeds for tiny K. */
  // a 32-bit finaliser for the droplet's generator seed: mulberry32's FIRST output is correlated across nearby seeds
  // (the v2 seeding feeds it (ringSeed × 2654435761) ^ (c × 40503) raw, harmless there since that output only picks a
  // degree), and a dense subset built from correlated first outputs repeats itself slot after slot
  function mix32(x) { x = x >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b) >>> 0; x ^= x >>> 16; return x >>> 0; }
  function subsetFor(ringSeed, c, K, ver) {
    if (ver === 3) {
      /* THE DENSE FOUNTAIN (subset_version 3, 2027-01-01). v2's droplets mix two or three blocks on average, and a
         block no droplet happened to touch holds the peel until a late one does: the first message-sized payload on
         the bench (K = 105) closed on 1.42 K unique droplets on median and 2.3 K at worst, and the twin put v2 at
         1.34 K on median (p90 1.8) under the bench's arrival model. The receiver's peel has had a GF(2) rank solve
         behind the greedy pass since August, and for K ≤ 200 elimination is cheap, so the droplets can be what a
         rank solve likes: DENSE. Nine droplets in ten mix a random subset of about half the blocks, the degree drawn
         from a band around K/2 so that both parities occur — rows all of one even weight span only the even-weight
         subspace and can never reach full rank, the trap the first dense trial fell into; one in ten is a single, a
         pair or a triple, which peels a few blocks early and keeps tiny payloads solvable. Measured on the twin:
         1.01–1.02 K on median and under 1.05 K at the 90th percentile at K = 105 and 200, five rings or one, 17 % or
         50 % loss — so one ring's nominal carousel (2K + 12 slots, 1.5 K + 9 payload droplets) carries the payload
         with margin, and the loop-classes arithmetic holds as written. The cost: no partial recovery to show until
         the solve closes (the distinct-droplet count is the progress), and a liar (a chance-passed CRC8) poisons the
         whole solve rather than a few blocks — the content key's CRC16 and the elimination loop stand where they
         stood. v1 and v2 are untouched; a5aa declares 3 in its carriage (profile.js), a42qx stays at 2. */
      var rng3 = P().mulberry32(mix32(((ringSeed * 2654435761) ^ (c * 40503)) >>> 0)); rng3(); rng3();
      var u3 = rng3(), d3;
      if (u3 < 0.10 || K <= 3) d3 = 1 + Math.floor(rng3() * Math.min(3, K));
      else { var half3 = Math.floor(K / 8) || 1, lo3 = Math.max(1, Math.floor(K / 2) - half3); d3 = lo3 + Math.floor(rng3() * (2 * half3 + 1)); if (d3 > K) d3 = K; }
      var pool3 = [], out3 = [];
      for (var i3 = 0; i3 < K; i3++) pool3.push(i3);
      for (var j3 = 0; j3 < d3; j3++) { var pk3 = j3 + Math.floor(rng3() * (K - j3)); var t3 = pool3[j3]; pool3[j3] = pool3[pk3]; pool3[pk3] = t3; out3.push(pool3[j3]); }
      return out3;
    }
    var S = Math.min(3, K);
    if (c >= 1 && c <= S) {
      // v1 returned blocks 0,1,2 for EVERY ring at every K — it ignores
      // ringSeed entirely — so four rings' twelve forced seeds covered three
      // distinct blocks total: 25% of the payload seeded at K=12, but 4% at
      // K=72. v2 makes the seed ring-dependent and spreads a ring's three
      // across the block space, so four rings seed up to twelve distinct
      // blocks and the peel has somewhere to start at large K.
      if (ver !== 2) return [c - 1];
      var h = ((ringSeed * 2654435761) >>> 0) % K;
      var stride = Math.max(1, Math.floor(K / S));
      return [(h + (c - 1) * stride) % K];
    }
    var rng = P().mulberry32(((ringSeed * 2654435761) ^ (c * 40503)) >>> 0);
    var r = rng(), d;
    if (r < 0.12) d = 1;
    else if (r < 0.55) d = 2;
    else if (r < 0.80) d = 3;
    else if (r < 0.93) d = 4;
    // The top bucket is the coverage tail. v1 capped it at 8 regardless of K,
    // which left ~1 block of 73 untouched by ANY droplet even at 120 droplets
    // (measured) — a coverage ceiling the rank solve cannot lift, since it
    // cannot invent information. v2 scales the cap with K; for K ≤ 32 the two
    // are IDENTICAL, so small payloads are bit-for-bit unchanged.
    else d = ver === 2 ? Math.max(8, Math.round(K / 4)) : 8;
    if (d > K) d = K;
    var pool = [];
    for (var i = 0; i < K; i++) pool.push(i);
    var out = [];
    for (var j = 0; j < d; j++) {
      var pick = j + Math.floor(rng() * (K - j));
      var t = pool[j]; pool[j] = pool[pick]; pool[pick] = t;
      out.push(pool[j]);
    }
    return out;
  }

  /* Payload → K blocks of dataBytes each (zero-padded). */
  function toBlocks(payloadBytes, g) {
    var K = Math.max(1, Math.ceil(payloadBytes.length / g.dataBytes));
    var blocks = [];
    for (var i = 0; i < K; i++) {
      var b = new Uint8Array(g.dataBytes);
      for (var j = 0; j < g.dataBytes; j++) {
        var idx = i * g.dataBytes + j;
        b[j] = idx < payloadBytes.length ? payloadBytes[idx] : 0;
      }
      blocks.push(b);
    }
    return { blocks: blocks, K: K };
  }

  function headerBytes(K, payloadBytes, g) {
    var h = new Uint8Array(g.dataBytes);
    h[0] = MAGIC; h[1] = K & 0xFF;
    if (g.dataBytes >= 5) {
      h[2] = (payloadBytes.length >> 8) & 0xFF; h[3] = payloadBytes.length & 0xFF;
      h[4] = crc16(payloadBytes) >> 8;
      if (g.dataBytes >= 6) h[5] = crc16(payloadBytes) & 0xFF;
    }
    return h;
  }

  function parseHeader(bytes, g) {
    if (bytes[0] !== MAGIC) return null;
    var K = bytes[1];
    if (K < 1) return null;
    var h = { K: K, len: null, pcrc: null };
    if (g.dataBytes >= 5) {
      h.len = (bytes[2] << 8) | bytes[3];
      if (h.len < 1 || h.len > K * g.dataBytes) return null;
      h.pcrc = g.dataBytes >= 6 ? ((bytes[4] << 8) | bytes[5]) : bytes[4];
      h.pcrcBits = g.dataBytes >= 6 ? 16 : 8;
    }
    return h;
  }

  /* Droplet c's wire bytes: data(dataBytes) + crc8(c || data). */
  function dropletBytes(c, blocks, K, ringSeed, payloadBytes, g, session16, baseSeed, r) {
    var data, kindB = headerBKind(c, g, baseSeed, r);
    if (kindB) data = headerBBytes(kindB, session16 || 0, crc16(payloadBytes), g);
    else if (isHeaderSlot(c, g, r)) data = headerBytes(K, payloadBytes, g);
    else {
      data = new Uint8Array(g.dataBytes);
      var sub = subsetFor(ringSeed, c, K, g.subsetVersion);
      for (var s = 0; s < sub.length; s++)
        for (var j = 0; j < g.dataBytes; j++) data[j] ^= blocks[sub[s]][j];
    }
    var buf = new Uint8Array(g.dataBytes + 2);
    buf[0] = c & 0xFF;
    buf.set(data, 1);
    buf[g.dataBytes + 1] = crc8(buf, g.dataBytes + 1) ^ (kindB ? B_TWIST[kindB] : 0);   // header B: the kind rides the CRC
    return { data: data, crc: buf[g.dataBytes + 1] };
  }

  /* Bits → Gray symbols for one ring. */
  function bitsToSymbols(bytes, crc, annulus, g) {
    var b = log2M(annulus.rotation.M);
    var totalBits = g.dropletBits;
    var nSyms = Math.ceil(totalBits / b);
    var bits = new Uint8Array(nSyms * b); // zero pad past totalBits (M=32 tail)
    for (var i = 0; i < g.dataBits; i++) bits[i] = (bytes[i >> 3] >> (7 - (i & 7))) & 1;
    for (var j = 0; j < 8; j++) bits[g.dataBits + j] = (crc >> (7 - j)) & 1;
    var syms = new Uint8Array(nSyms);
    for (var s = 0; s < syms.length; s++) {
      var v = 0;
      for (var k = 0; k < b; k++) v = (v << 1) | bits[s * b + k];
      syms[s] = toGray(v);
    }
    return syms;
  }

  /* The v3 payload self-framing: block 0 opens with len16 + type8 + reserved8,
     paid once per payload — the true length (and a type lane) ride the wire
     itself, so delivery NEVER depends on envelope sighting. The 24-mode header
     is just [magic, K]; this is where its length lives. */
  function selfFrame(payloadBytes, type) {
    // Frame type 1 (v4 bare-peel hardening, ruled 2026-08-30): a CRC16 of the
    // payload rides AFTER it — outside len, so a length-only (v1) reader
    // parses a type-1 frame unchanged and simply never sees the check, while
    // a type-aware reader gets content-borne validation with NO identity
    // needed: the 24-bit mode's headers carry no pcrc, and this is where the
    // liar class (chance-passed CRC8 droplets) finally dies on bare peels.
    var t = (type || 0) & 255;
    var tail = t === 1 ? 2 : 0;
    var out = new Uint8Array(payloadBytes.length + 4 + tail);
    out[0] = (payloadBytes.length >> 8) & 255; out[1] = payloadBytes.length & 255;
    out[2] = t; out[3] = 0;
    out.set(payloadBytes, 4);
    if (t === 1) {
      var pc = crc16(payloadBytes);
      out[4 + payloadBytes.length] = pc >> 8;
      out[5 + payloadBytes.length] = pc & 255;
    }
    return out;
  }
  /* Self-framing parse. This is the ONLY payload-level integrity check in
     24-bit mode — dataBytes is 2 there, so the header holds [magic, K] and
     carries no CRC — which makes its strictness load-bearing: it is what
     rejects a peel that completed over the wrong block assignment. len ≥ 1
     and the reserved byte are both free to demand (selfFrame always writes
     them) and together take a random block 0 from ~1-in-3000 to ~1-in-800000.
     Caught in testing: without them, decoding a v1-subset clip under v2 rules
     returned ok:true with an EMPTY payload rather than failing over to v1. */
  function unframe(bytes) {
    if (bytes.length < 4) return null;
    var len = (bytes[0] << 8) | bytes[1];
    if (len < 1 || len > bytes.length - 4) return null;
    if (bytes[3] !== 0) return null;              // reserved byte, always 0
    var fr = { len: len, type: bytes[2], bytes: bytes.subarray(4, 4 + len) };
    if (fr.type === 1) {
      // Type 1 carries crc16(payload) after the payload. A frame that claims
      // type 1 but cannot fit or match its check is REFUSED content — crcOk
      // false — never silently degraded to unchecked.
      if (bytes.length < 4 + len + 2) fr.crcOk = false;
      else {
        var want = (bytes[4 + len] << 8) | bytes[5 + len];
        fr.crcOk = crc16(fr.bytes) === want;
      }
    }
    return fr;
  }

  /* Tile t's ring seed (v3 multi-tile): same blocks, tile-distinct subsets —
     the (ringSeed, c) dedupe key is tile-safe because seeds never collide
     across tiles. Both ends derive it; the wire carries nothing. */
  function tileSeed(seed, t) { return (seed + 7919 * (t || 0)) >>> 0; }

  /* The emitter side: per-annulus symbol carousels (period L·D symbols).
     opts.tile: encode tile t's carousels (seed-shifted; forced degree-1
     slots stay the same blocks by design — the peel seeds every tile). */
  function encodeCarousels(profile, payloadBytes, opts) {
    var g = geom(profile);
    var framed = !!(profile.carriage && profile.carriage.self_framing);
    // Frame type defaults to 1 (crc16-tailed) for every new emission — the
    // ruled wire change (2026-08-30). opts.type: 0 pins the legacy frame
    // (era tests, A/B specimens); v1 readers parse type-1 frames unchanged.
    if (framed) payloadBytes = selfFrame(payloadBytes, opts && opts.type !== undefined ? opts.type : 1);
    var tb = toBlocks(payloadBytes, g);
    if (tb.K > 200) throw new Error("payload too large: K=" + tb.K + " blocks (cap 200 — " + (200 * g.dataBytes) + " bytes at this droplet size)");
    var L = carouselLen(tb.K);
    var tShift = opts && opts.tile ? opts.tile : 0;
    var Ls = [];
    var carousels = profile.annuli.map(function (a) {
      var D = ringD(a, g);
      var Lr = ringCarouselLen(a, profile, g, tb.K);
      Ls.push(Lr);
      var syms = new Uint8Array(Lr * D);
      for (var c = 0; c < Lr; c++) {
        var dr = dropletBytes(c, tb.blocks, tb.K, tileSeed(a.rotation.seed, tShift), payloadBytes, g, (profile.session32 || 0) & 0xFFFF, a.rotation.seed, a.index);
        syms.set(bitsToSymbols(dr.data, dr.crc, a, g), c * D);
      }
      return syms;
    });
    // L stays the nominal 2K+12 (what the carousel would be without the loop
    // extension); Ls is what each ring actually carries.
    // wireCrc16 = the content fingerprint over the (framed) wire — what the
    // envelope's pcrc carries on the air, and what expectPcrc16 validates.
    return { carousels: carousels, K: tb.K, L: L, Ls: Ls, geom: g, framed: framed,
             wireLen: payloadBytes.length, wireCrc16: crc16(payloadBytes),
             session16: g.headerB ? ((profile.session32 || 0) & 0xFFFF) : undefined };   // what header B carries (a5aa)
  }

  /* Decoder side: decoded symbol list (+erasures) at a known lag → verified
     droplets. Emission symbol j = i + lag; data position = j − preamble;
     droplet c = floor(dataPos / D) — captures live inside one carousel
     period, so c needs no modulus and no knowledge of L. */
  function collect(decoded, lag, annulus, profile) {
    var g = geom(profile);
    var D = ringD(annulus, g);
    var b = log2M(annulus.rotation.M);
    var Pn = profile.preamble_symbols;
    var buckets = {};
    for (var i = 0; i < decoded.length; i++) {
      var j = i + lag;
      if (j < Pn) continue;
      var dataPos = j - Pn;
      var c = Math.floor(dataPos / D), pos = dataPos % D;
      if (!buckets[c]) buckets[c] = { syms: new Array(D), n: 0 };
      if (buckets[c].syms[pos] === undefined) {
        buckets[c].syms[pos] = decoded[i].s;
        buckets[c].n++;
      }
    }
    var passed = [], tried = 0;
    for (var ck in buckets) {
      var bu = buckets[ck];
      if (bu.n < D) continue;
      var ok = true;
      for (var p2 = 0; p2 < D; p2++) if (bu.syms[p2] === null || bu.syms[p2] === undefined) { ok = false; break; }
      if (!ok) continue;
      tried++;
      var bits = new Uint8Array(D * b); // D·b ≥ dropletBits; pad bits ignored below
      for (var s2 = 0; s2 < D; s2++) {
        var v = fromGray(bu.syms[s2]);
        for (var k2 = 0; k2 < b; k2++) bits[s2 * b + k2] = (v >> (b - 1 - k2)) & 1;
      }
      var bytes = new Uint8Array(g.dataBytes), crcRead = 0;
      for (var i2 = 0; i2 < g.dataBits; i2++) bytes[i2 >> 3] |= bits[i2] << (7 - (i2 & 7));
      for (var j2 = 0; j2 < 8; j2++) crcRead = (crcRead << 1) | bits[g.dataBits + j2];
      var buf = new Uint8Array(g.dataBytes + 1);
      buf[0] = (+ck) & 0xFF; buf.set(bytes, 1);
      var kB = headerBKind(+ck, g, annulus.rotation.seed, annulus.index);   // a header-B slot's CRC carries its kind's twist (none without header B declared)
      if ((crc8(buf, g.dataBytes + 1) ^ (kB ? B_TWIST[kB] : 0)) === crcRead) passed.push({ c: +ck, bytes: bytes });
    }
    passed.sort(function (a, b2) { return a.c - b2.c; });
    return { passed: passed, tried: tried };
  }

  /* Alignment without a reference stream: scan (offset, lag) and score by
     CRC passes — the true framing lights up (chance rate 1/256/droplet).
     Needs ≥2 passes to lock. lagHint ({min,max}, harvest): a hop window's
     lag is already priced by the bootstrap lock, so the predicted band is
     scanned FIRST and the full carousel scan becomes the fallback, not the
     routine — the scan is most of a window's self-alignment cost, and the
     hint deletes it when the lock holds while losing nothing when it
     doesn't (a stale lock past an emitter loop restart just falls through).

     opts: { minPasses, hintOnly, offsets } — the CONSENSUS-ADMISSION path.
     The ≥2-pass bar exists to stop a wrong (offset, lag) being CHOSEN from
     this ring's own data: over ~4096 lags × 4 offsets, single chance passes
     are certain and doubles are order-1. When sibling rings have already
     agreed a framing, the hypothesis is not being chosen here at all — it is
     GIVEN — so scanning that one hypothesis and accepting a single CRC pass
     carries only CRC8's ordinary 1/256 residual, the same standard every
     banked droplet already meets. Callers must therefore pass a single
     explicit lag AND offset with hintOnly (never a band: predictLag's ±24
     symbols is ~196 hypotheses, where a 1-pass bar would be noise). */
  function crcAlign(track, annulus, profile, baseOverride, maxLagSymbols, lagHint, opts) {
    var demap = (typeof module !== "undefined" && module.exports) ? require("./demap.js") : global.OC.demap;
    var F = annulus.rotation.frames_per_symbol;
    var maxLag = maxLagSymbols || 4096;
    var base = (baseOverride !== undefined && baseOverride !== null) ? baseOverride : (track.firstValid || 0);
    opts = opts || {};
    var minPasses = opts.minPasses || 2;
    var offList = null;
    if (opts.offsets && opts.offsets.length) offList = opts.offsets;
    function scan(lagLo, lagHi) {
      var best = null;
      var nOff = offList ? offList.length : F;
      for (var oi = 0; oi < nOff; oi++) {
        var off = offList ? offList[oi] : base + oi;
        var decoded = demap.decode(track, annulus, profile, off);
        if (!decoded.length) continue;
        for (var lag = lagLo; lag <= lagHi; lag++) {
          var col = collect(decoded, lag, annulus, profile);
          if (col.passed.length < minPasses) continue;
          if (!best || col.passed.length > best.score ||
              (col.passed.length === best.score && lag < best.lag))
            best = { offset: off, lag: lag, score: col.passed.length, max: col.tried, method: "crc" };
        }
      }
      return best;
    }
    if (lagHint && lagHint.max >= 0 && lagHint.max >= (lagHint.min | 0)) {
      var hinted = scan(Math.max(0, lagHint.min | 0), Math.min(maxLag, lagHint.max | 0));
      if (hinted) { hinted.hinted = true; return hinted; }
      if (opts.hintOnly) return null;
    }
    if (opts.hintOnly) return null;
    return scan(0, maxLag);
  }

  /* GF(2) rank solve — the fallback when greedy peeling stalls.

     Belief-propagation peeling only advances through degree-1 droplets, so it
     stops the moment no droplet has exactly one unknown left — and the old
     code then THREW AWAY everything it held. But those droplets are a linear
     system: N equations over the U still-unknown blocks, and greedy succeeds
     only where a degree-1 cascade happens to exist, while elimination
     succeeds whenever the system has full rank — which typically happens
     well earlier. (Field case: K=72 with 107 droplets banked stalled at
     66/72, leaving ~41 unused droplets over 6 unknowns.)

     Input is the POST-PEEL reduced state: each surviving droplet's `sub` is
     its remaining unknowns and `bytes` already has every recovered block
     XORed out, so the system is pre-reduced for free. Row echelon over a
     bitset per row (U ≤ K ≤ 255, so ≤ 8 words), payload bytes carried along
     under the same XORs. Back-substitution runs high column to low and stops
     at any column without a pivot, so a rank-deficient system still yields
     whatever suffix IS determined rather than nothing. Decoder-side only —
     no wire change, and it re-reads existing clips and carried ledgers. */
  function rankSolve(drops, blocks, K, dataBytes) {
    var colOf = new Int32Array(K), cols = [], i, c, w;
    for (i = 0; i < K; i++) { colOf[i] = -1; }
    for (i = 0; i < K; i++) if (!blocks[i]) { colOf[i] = cols.length; cols.push(i); }
    var U = cols.length;
    if (!U) return 0;
    var W = (U + 31) >> 5;
    var pivot = new Array(U);
    for (i = 0; i < U; i++) pivot[i] = null;

    for (var q = 0; q < drops.length; q++) {
      var dr = drops[q];
      if (!dr.sub || !dr.sub.length) continue;
      var bits = new Uint32Array(W), bad = false;
      for (var s = 0; s < dr.sub.length; s++) {
        c = colOf[dr.sub[s]];
        if (c < 0) { bad = true; break; }        // already-known block: can't happen post-peel
        bits[c >> 5] ^= (1 << (c & 31));
      }
      if (bad) continue;
      var row = { bits: bits, bytes: new Uint8Array(dr.bytes) };
      for (c = 0; c < U && row; c++) {
        if (!((row.bits[c >> 5] >>> (c & 31)) & 1)) continue;
        if (!pivot[c]) { pivot[c] = row; row = null; break; }
        var pr = pivot[c];
        for (w = 0; w < W; w++) row.bits[w] ^= pr.bits[w];
        for (var b = 0; b < dataBytes; b++) row.bytes[b] ^= pr.bytes[b];
      }
    }

    // Back-substitute high→low: a pivot row for column c carries bits only at
    // columns ≥ c, so it resolves once every later column it touches is known.
    var sol = new Array(U), gained = 0;
    for (c = U - 1; c >= 0; c--) {
      var p = pivot[c];
      if (!p) continue;
      var val = new Uint8Array(p.bytes), okCol = true;
      for (var c2 = c + 1; c2 < U; c2++) {
        if (!((p.bits[c2 >> 5] >>> (c2 & 31)) & 1)) continue;
        if (!sol[c2]) { okCol = false; break; }
        for (var b2 = 0; b2 < dataBytes; b2++) val[b2] ^= sol[c2][b2];
      }
      if (!okCol) continue;
      sol[c] = val;
      blocks[cols[c]] = val;
      gained++;
    }
    return gained;
  }

  /* Pool verified droplets from every ring (and eventually every tile) and
     peel. Header (c=0, MAGIC) supplies K; blocks XOR out one by one. */
  /* Version fallback. A wrong subset_version still PEELS — the cascade is
     purely structural and never checks itself — so it completes and hands
     back garbage, which the payload CRC16 (48-bit mode) and the self-framing
     parse then reject. That "completed but did not validate" signature is
     exactly the wrong-version fingerprint, and it is the only case worth
     paying a second assemble for: while the peel is merely INCOMPLETE we are
     short of droplets, not on the wrong rule, so accumulation costs nothing
     extra. This is what lets a profile default to v2 while every clip already
     filmed under v1 — including the first complete field carriage and the loopback specimens —
     keeps decoding with no setting to remember. */
  function assemble(perRing, profile, opts) {
    var declared = geom(profile).subsetVersion;
    var res = assembleWith(perRing, profile, opts, declared);
    if (res.ok === true || (opts && opts.noVersionFallback)) return res;
    // Only "completed but did not validate" is the mis-version fingerprint.
    // No header yet, or a peel still short, means we are accumulating — both
    // return before paying for a second assemble.
    if (res.recovered == null || res.recovered !== res.K) return res;
    var alt = declared === 2 ? 1 : 2;
    var res2 = assembleWith(perRing, profile, opts, alt);
    // The alt wins ONLY when it VALIDATES. The old rank preferred an
    // honest-incomplete alt over a completed-but-invalid declared read —
    // reasonable when completed-invalid could only mean "wrong subset rule",
    // but that inference is obsolete now that completed-invalid is the
    // LEASE'S POISON SIGNATURE: the caller's provisional rejection and the
    // liar eliminator both trigger on it, and the alt-incomplete preference
    // silently disarmed both (TH7d's bad leg, caught 2026-08-30 — the
    // poisoned union came back "peel incomplete" and the rejection never
    // fired). A genuinely mis-versioned clip still rescues itself here: at
    // the right version it completes AND validates.
    if (res2.ok === true) {
      res2.subsetVersion = alt;
      res2.versionFallback = true;
      return res2;
    }
    return res;
  }

  function byteEq(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  /* LIAR ELIMINATION (bare-peel hardening layer 1, 2026-08-30). When a peel
     COMPLETES and fails validation or framing, the prime suspect is a
     chance-passed CRC8 droplet (the priced 1/256 residual — the a42g
     conviction, and the a42u field take that recovered 168/168 and refused).
     A completed solve over TRUE equations is a linear system with one
     solution: excluding a GOOD droplet reproduces the same bytes, excluding
     a LIAR changes them. So: singles pass (accept the first exclusion whose
     assembly VALIDATES — the ladder's own oracle: content key > header CRC >
     in-frame CRC > frame parse); singles that merely CHANGE the output form
     the suspect set, and pairs/triples search only that handful. Capped —
     on a dry run the original result returns with the receipts attached. */
  function assembleEliminating(perRing, profile, opts) {
    var first = assemble(perRing, profile, opts);
    if (first.ok === true || first.recovered == null || first.recovered !== first.K) return first;
    var gE = geom(profile);
    var flat = [];
    perRing.forEach(function (ring, ri) {
      if (ring && ring.droplets) ring.droplets.forEach(function (d, di) {
        if (!isHeaderSlot(d.c, gE, ring.index != null ? ring.index : ringIndexOf(profile, ring.seed))) flat.push({ ri: ri, di: di, seed: ring.seed, c: d.c, ep: d.ep, lock: d.lock });
      });
    });
    var CAP = 1200, tried = 0;
    var minus = function (exclude) {
      return perRing.map(function (ring, ri) {
        if (!ring || !ring.droplets) return ring;
        var drop = null;
        exclude.forEach(function (e) { if (e.ri === ri) { (drop = drop || {})[e.di] = 1; } });
        if (!drop) return ring;
        return { seed: ring.seed, droplets: ring.droplets.filter(function (_, di) { return !drop[di]; }) };
      });
    };
    var accept = function (r, exc, groupKeys) {
      if (r.ok !== true) return null;
      r.excluded = exc.map(function (e) { return e.seed + ":" + e.c; });
      if (groupKeys) r.excludedGroups = groupKeys;
      r.eliminationTried = tried;
      return r;
    };
    // LOCK GROUPS (2026-12-25, the liar convicted). Every liar of the first
    // photon session was one of the two chance passes of a FALSE LOCK — one
    // ring in one window — so exclusion is searched by (ring, window) GROUP
    // before by droplet: a droplet carries its epoch (d.ep, from the
    // ledger's eps table) and its lock's quality (d.lock, from ledger.locks).
    // Suspects are the groups whose lock banked LONELY at the bare 2-pass
    // minimum; a store without lock records (every pre-phase store) treats
    // groups of one or two droplets — a bare lock's signature — as suspects.
    // Every subset of up to 8 suspects (255 assembles, smallest first), then
    // singles and pairs over all groups; the droplet cascade below takes the
    // remaining budget. Two or three false locks cost 121–159 blind droplet
    // tries in the field and still failed; by group they cost 3 to 7.
    var groups = {}, gList = [], withLocks = false;
    flat.forEach(function (e) {
      if (e.ep == null) return;
      var k = e.ri + "@" + e.ep;
      if (!groups[k]) { groups[k] = { key: e.seed + "@" + e.ep, members: [], lonely: false, passes: 0 }; gList.push(groups[k]); }
      groups[k].members.push(e);
      if (e.lock) {
        withLocks = true;
        if (e.lock.lonely) groups[k].lonely = true;
        if (e.lock.passes) groups[k].passes = e.lock.passes;
      }
    });
    if (gList.length) {
      var gSuspects = gList.filter(function (G) {
        return withLocks ? (G.lonely && G.passes <= 2) : (G.members.length <= 2);
      });
      gSuspects.sort(function (x, y) { return (x.passes - y.passes) || (x.members.length - y.members.length); });
      var tryGroups = function (gs) {
        var exc = [];
        gs.forEach(function (G) { exc = exc.concat(G.members); });
        tried++;
        return accept(assemble(minus(exc), profile, opts), exc, gs.map(function (G) { return G.key; }));
      };
      // Suspect subsets by SIZE (every single, then every pair, …) over the
      // whole suspect list, within the group budget: a trial with six false
      // locks needs the six-group subset, and a hard cut at eight suspects
      // would miss it when the lonely groups are not the first eight.
      var S = gSuspects, nS = S.length, inS = {};
      S.forEach(function (G) { inS[G.key] = true; });
      var GROUP_CAP = Math.floor(CAP * 0.7), gFound = null;
      var combos = function (size) {
        var idx = [], i;
        for (i = 0; i < size; i++) idx.push(i);
        while (true) {
          if (tried >= GROUP_CAP) return;
          var gs = idx.map(function (k) { return S[k]; });
          var rg = tryGroups(gs);
          if (rg) { gFound = rg; return; }
          // next combination in lexicographic order
          for (i = size - 1; i >= 0 && idx[i] === nS - size + i; i--) { /* find the rightmost index that can advance */ }
          if (i < 0) return;
          idx[i]++;
          for (var j = i + 1; j < size; j++) idx[j] = idx[j - 1] + 1;
        }
      };
      for (var size = 1; size <= nS && !gFound && tried < GROUP_CAP; size++) combos(size);
      if (gFound) return gFound;
      for (var g1 = 0; g1 < gList.length && tried < CAP; g1++) {
        if (inS[gList[g1].key]) continue;                 // tried above as a single
        var r1g = tryGroups([gList[g1]]);
        if (r1g) return r1g;
      }
      for (var ga = 0; ga < gList.length && tried < CAP; ga++)
        for (var gb = ga + 1; gb < gList.length && tried < CAP; gb++) {
          if (inS[gList[ga].key] && inS[gList[gb].key]) continue;   // tried above as a pair
          var r2g = tryGroups([gList[ga], gList[gb]]);
          if (r2g) return r2g;
        }
    }
    var suspects = [];
    for (var i = 0; i < flat.length && tried < CAP; i++) {
      tried++;
      var r1 = assemble(minus([flat[i]]), profile, opts);
      var a1 = accept(r1, [flat[i]]);
      if (a1) return a1;
      if (r1.recovered === r1.K && r1.bytes && !byteEq(r1.bytes, first.bytes)) suspects.push(flat[i]);
    }
    for (var a2i = 0; a2i < suspects.length; a2i++)
      for (var b2i = a2i + 1; b2i < suspects.length && tried < CAP; b2i++) {
        tried++;
        var r2 = assemble(minus([suspects[a2i], suspects[b2i]]), profile, opts);
        var a2 = accept(r2, [suspects[a2i], suspects[b2i]]);
        if (a2) return a2;
      }
    if (suspects.length <= 12)
      for (var x = 0; x < suspects.length; x++)
        for (var y = x + 1; y < suspects.length; y++)
          for (var z = y + 1; z < suspects.length && tried < CAP; z++) {
            tried++;
            var r3 = assemble(minus([suspects[x], suspects[y], suspects[z]]), profile, opts);
            var a3 = accept(r3, [suspects[x], suspects[y], suspects[z]]);
            if (a3) return a3;
          }
    first.eliminationTried = tried;
    first.suspects = suspects.length || undefined;
    first.groups = gList.length || undefined;
    return first;
  }

  function assembleWith(perRing, profile, opts, ver) {
    var g = geom(profile);
    // HEADER MAJORITY (bare-peel hardening, 2026-08-30): first-header-wins
    // let one magic-byte-passing forged header poison K/len/pcrc for the
    // whole peel (the a42g specimen actually produced one, rejected only by
    // the magic byte). Headers recur every HEADER_EVERY slots on every ring,
    // so tally every parsed sighting and take the majority; ties keep the
    // first-seen. headerOutvoted surfaces how many sightings lost.
    var lt = []; // { ringSeed, c, bytes }
    var hTally = {}, hOrder = [];
    for (var r = 0; r < perRing.length; r++) {
      var ring = perRing[r];
      if (!ring || !ring.droplets) continue;
      var rIx = g.headerB ? (ring.index != null ? ring.index : ringIndexOf(profile, ring.seed)) : 0;   // the header slots are staggered by the ring
      for (var i = 0; i < ring.droplets.length; i++) {
        var d = ring.droplets[i];
        if (isHeaderBSlot(d.c, g, rIx)) continue;   // header B: the identity's droplets (identityOf), never the peel's
        if (isHeaderSlot(d.c, g, rIx)) {
          var h = parseHeader(d.bytes, g);
          if (h) {
            var hk = h.K + ":" + h.len + ":" + h.pcrc + ":" + (h.pcrcBits || 0);
            if (!hTally[hk]) { hTally[hk] = { h: h, n: 0 }; hOrder.push(hk); }
            hTally[hk].n++;
          }
        } else lt.push({ ringSeed: ring.seed, c: d.c, bytes: d.bytes });
      }
    }
    var header = null, headerVotes = 0, headerTotal = 0;
    for (var ho = 0; ho < hOrder.length; ho++) {
      var cand = hTally[hOrder[ho]];
      headerTotal += cand.n;
      if (cand.n > headerVotes) { headerVotes = cand.n; header = cand.h; }
    }
    if (!header) return { ok: false, reason: "no header droplet yet", got: lt.length };
    var headerOutvoted = headerTotal - headerVotes;
    var K = header.K;
    // dedupe (same ring+c seen across carousel repeats/branches)
    var seen = {}, uniq = [];
    for (var u = 0; u < lt.length; u++) {
      var key = lt[u].ringSeed + ":" + lt[u].c;
      if (seen[key]) continue;
      seen[key] = 1; uniq.push(lt[u]);
    }
    // peel
    var drops = uniq.map(function (d2) {
      return { sub: subsetFor(d2.ringSeed, d2.c, K, ver).slice(), bytes: new Uint8Array(d2.bytes) };
    });
    var blocks = new Array(K);
    var peelGreedy = function () {
      var progress = true;
      while (progress) {
        progress = false;
        for (var q = 0; q < drops.length; q++) {
          var dr = drops[q];
          if (!dr.sub) continue;
          var unknown = [];
          for (var s3 = 0; s3 < dr.sub.length; s3++) {
            var bi = dr.sub[s3];
            if (blocks[bi]) { for (var j3 = 0; j3 < g.dataBytes; j3++) dr.bytes[j3] ^= blocks[bi][j3]; }
            else unknown.push(bi);
          }
          dr.sub = unknown;
          if (unknown.length === 1) {
            blocks[unknown[0]] = new Uint8Array(dr.bytes);
            dr.sub = null;
            progress = true;
          } else if (unknown.length === 0) dr.sub = null;
        }
      }
    };
    var countBlocks = function () {
      var n = 0;
      for (var z = 0; z < K; z++) if (blocks[z]) n++;
      return n;
    };
    peelGreedy();
    var recovered = countBlocks(), rankGain = 0;
    // Greedy stalled with droplets still in hand: solve the residual system
    // instead of discarding it, then let peeling cascade on anything freed.
    if (recovered < K && (!opts || opts.rankSolve !== false)) {
      rankGain = rankSolve(drops, blocks, K, g.dataBytes);
      if (rankGain > 0) { peelGreedy(); recovered = countBlocks(); }
    }
    if (recovered < K)
      return { ok: false, reason: "peel incomplete", K: K, recovered: recovered, droplets: uniq.length, rankGain: rankGain };
    // opts.expectLen: the exact wire length when the header cannot carry one
    // (24-bit droplets) — from the content key / the envelope. Without it the
    // padded K·dataBytes buffer stands in, and a wire-length fingerprint
    // could never match.
    // A content key from the headers (a5aa) carries the fingerprint but no
    // length: the self-frame's own len16 names the wire once the peel completes.
    var len = header.len !== null ? header.len
            : (opts && opts.expectLen != null) ? opts.expectLen
            : (opts && opts.expectPcrc16 != null && profile.carriage && profile.carriage.self_framing) ? framedWireLen(blocks, g, K)
            : K * g.dataBytes;
    var out = new Uint8Array(len);
    for (var b3 = 0; b3 < len; b3++) out[b3] = blocks[Math.floor(b3 / g.dataBytes)][b3 % g.dataBytes];
    var ok = true, why = null;
    // The header's len/pcrc cover the WIRE — framed when self-framing is on —
    // so the CRC checks precede unframing.
    // opts.expectPcrc16: the FULL 16-bit fingerprint when the caller knows it
    // (a content-keyed ledger carries it in its own key; the envelope carries
    // it on the air). The header alone cannot: 48-bit droplets hold 5 data
    // bytes, so v3-family headers carry only the HIGH BYTE — and until
    // 2026-08-27 the validation below required pcrcBits === 16, which meant
    // NO v3 profile ever validated content at all. Two chance-passed CRC8
    // droplets (the priced 1/256 residual) peeled into a corrupted payload
    // that printed as valid: the a42g field specimen (store export
    // 1787846567849; liars 403:137 and 404:9; healed at exactly the
    // envelope's 0x9edc). The 8-bit branch catches 255/256 of that class;
    // expectPcrc16 catches it all.
    var wireCrc = crc16(out);
    var expect16 = opts && opts.expectPcrc16 != null ? opts.expectPcrc16 : null;
    var validatedBy = null;
    if (expect16 !== null && wireCrc !== expect16) { ok = false; why = "payload CRC16 mismatch (vs the content key's fingerprint)"; }
    else if (expect16 !== null) validatedBy = "content-key-crc16";
    else if (header.pcrc !== null && header.pcrcBits === 16 && wireCrc !== header.pcrc) { ok = false; why = "payload CRC16 mismatch"; }
    else if (header.pcrc !== null && header.pcrcBits === 16) validatedBy = "header-crc16";
    else if (header.pcrc !== null && header.pcrcBits === 8 && ((wireCrc >> 8) & 0xFF) !== header.pcrc) { ok = false; why = "payload CRC8-of-16 mismatch (the header's high byte)"; }
    else if (header.pcrc !== null && header.pcrcBits === 8) validatedBy = "header-crc8";
    var ftype;
    if (ok && profile.carriage && profile.carriage.self_framing) {
      var fr = unframe(out);
      if (!fr) { ok = false; why = "self-framing parse failed (block 0 len16 out of range)"; }
      else if (fr.crcOk === false) { ok = false; why = "in-frame CRC16 mismatch (frame type 1)"; }
      else {
        out = fr.bytes; ftype = fr.type;
        if (fr.crcOk === true && !validatedBy) validatedBy = "frame-crc16";
      }
    }
    return { ok: ok, reason: why, K: K, recovered: recovered, droplets: uniq.length, bytes: out,
             ftype: ftype, validatedBy: ok ? validatedBy : undefined,
             headerVotes: headerVotes, headerOutvoted: headerOutvoted || undefined,
             text: bytesToText(out) };
  }

  /* The wire's length from the peeled blocks when neither the header nor the
     caller carries one (24-bit droplets: the header is [magic, K]; a content
     key from the headers — a5aa — carries K and the CRC16 but no length):
     the self-frame opens with len16, type8, reserved8, so the frame's own
     length sits in blocks 0–1 once the peel completes. The padded
     K·dataBytes stands in when the frame does not parse (the validation
     then refuses it, as it would have). */
  function framedWireLen(blocks, g, K) {
    var pad = K * g.dataBytes;
    if (pad < 4 || !blocks[0]) return pad;
    var b = new Uint8Array(4);
    for (var i = 0; i < 4; i++) { var bl = blocks[Math.floor(i / g.dataBytes)]; if (!bl) return pad; b[i] = bl[i % g.dataBytes]; }
    var len = (b[0] << 8) | b[1], type = b[2];
    if (len < 1 || b[3] !== 0) return pad;
    var wire = 4 + len + (type === 1 ? 2 : 0);
    return wire <= pad ? wire : pad;
  }

  /* A window's identity sightings per emitter (a5aa): the majority of each
     header kind over every ring's verified droplets — A (K; the magic byte
     checked by parseHeader), B-content (the wire's CRC16), B-session (the
     emission's 16-bit session). A tie is no majority. `pairs` lists the
     DISTINCT DROPLETS — ring index and slot, "r:c" — behind each majority:
     two droplets with the same value are two independent reads (two rings at
     one slot, or two slots of one ring), and a re-decode of the same slot by
     the next sliding window is the same droplet and no read; the lease's
     identity bank counts the pairs (harvest.js). `rings` is the distinct
     rings among them. The peel never reads any of this. null for a profile
     without header B. */
  function identityOf(perRing, profile) {
    var g = geom(profile);
    if (!g.headerB) return null;
    var tally = { A: {}, content: {}, session: {} }, n = { A: 0, content: 0, session: 0 };
    for (var r = 0; r < perRing.length; r++) {
      var ring = perRing[r];
      if (!ring || !ring.droplets) continue;
      var base = ring.base != null ? ring.base : ring.seed;   // the annulus's own seed names the kind; the pipeline carries it beside the tile seed
      var rIx = ring.index != null ? ring.index : ringIndexOf(profile, ring.seed);   // the annulus index: the header slots are staggered by it
      for (var i = 0; i < ring.droplets.length; i++) {
        var d = ring.droplets[i], kb = headerBKind(d.c, g, base, rIx), key = null, kind = null;
        if (kb) { var hb = parseHeaderB(d.bytes, kb); if (hb) { kind = kb; key = kb === "content" ? hb.pcrc : hb.session16; } }
        else if (isHeaderASlot(d.c, g, rIx)) { var ha = parseHeader(d.bytes, g); if (ha) { kind = "A"; key = ha.K; } }
        if (kind === null) continue;
        var slot = tally[kind][key] || (tally[kind][key] = { n: 0, pairs: {} });
        slot.n++; slot.pairs[rIx + ":" + d.c + "@" + (ring.seed != null ? ring.seed : base)] = 1; n[kind]++;   // the read's key: ring, slot and the TILE's seed (2027-01-01), so an array's tiles reading one slot are two reads
      }
    }
    var maj = function (t) {
      var best = null, bn = 0, tie = false, bp = [];
      for (var k in t) {
        if (t[k].n > bn) { bn = t[k].n; best = +k; tie = false; bp = Object.keys(t[k].pairs); }
        else if (t[k].n === bn) tie = true;
      }
      return best === null || tie ? null : { v: best, n: bn, pairs: bp };
    };
    var ringsIn = function (pairs) { var seen = {}; for (var q = 0; q < pairs.length; q++) seen[pairs[q].split(":")[0]] = 1; return Object.keys(seen).length; };
    var A = maj(tally.A), C = maj(tally.content), S = maj(tally.session);
    return { K: A ? A.v : null, pcrc: C ? C.v : null, session16: S ? S.v : null,
             n: { A: n.A, content: n.content, session: n.session },
             pairs: { A: A ? A.pairs : [], content: C ? C.pairs : [], session: S ? S.pairs : [] },
             rings: { A: A ? ringsIn(A.pairs) : 0, content: C ? ringsIn(C.pairs) : 0, session: S ? ringsIn(S.pairs) : 0 },
             outvoted: { A: A ? n.A - A.n : 0, content: C ? n.content - C.n : 0, session: S ? n.session - S.n : 0 } };
  }

  /* CHUNK WHITENING — the rotor (ruled 2026-08-28). The beacon's data chunks
     XOR a fixed 4-byte mask per (rotor, idx): chunk content is positional,
     and a 1-up envelope guarantees zero regions (tile/grid, freeze-0) whose
     constant symbol runs are the demodulator's weakest case at ANY SNR — the
     missing-index conviction (idx 5 never passed CRC8 across ~45 s of held
     windows). The rotor steps once per emitted envelope cycle, so repeats
     decorrelate: each cycle airs a different symbol pattern over the same
     clear bytes, and one clean catch per index suffices. Rot 0 is the
     identity, which makes every legacy clip a valid rot-0 stream — one code
     path, no era gate anywhere. The anchor byte carries the rotor in the
     clear (0xC0 + rot*8 + idx) and the chunk CRC8 spans anchor + CLEAR
     bytes, so a corrupted rotor bit de-whitens wrongly and dies at the CRC
     instead of mis-banking. Masks come from mulberry32(909) — the QR cells'
     seed — with constant words re-drawn (a constant mask cannot break a
     constant run). Pure integer math, stable across engines; TH9 pins the
     table's CRC16 so drift screams. */
  var CHUNK_ROT_N = 4;
  var CHUNK_MASKS = (function () {
    var t = new Uint8Array(CHUNK_ROT_N * 5 * 4); // rot-0 block stays zero: the identity
    var rng = P().mulberry32(909);
    for (var rot = 1; rot < CHUNK_ROT_N; rot++)
      for (var idx = 1; idx <= 5; idx++) {
        var o = (rot * 5 + (idx - 1)) * 4, constant = true;
        while (constant) {
          for (var j = 0; j < 4; j++) t[o + j] = Math.floor(rng() * 256) & 255;
          constant = t[o] === t[o + 1] && t[o] === t[o + 2] && t[o] === t[o + 3];
        }
      }
    return t;
  })();
  function chunkMask(rot, idx) {
    var o = ((rot & 3) * 5 + (idx - 1)) * 4;
    return CHUNK_MASKS.subarray(o, o + 4);
  }

  function bytesToText(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) {
      var c = bytes[i];
      s += (c >= 32 && c < 127) ? String.fromCharCode(c) : (c === 0 ? "" : "\\x" + c.toString(16));
    }
    return s;
  }

  function textToBytes(t) {
    var out = new Uint8Array(t.length);
    for (var i = 0; i < t.length; i++) out[i] = t.charCodeAt(i) & 0xFF;
    return out;
  }

  var API = { encodeCarousels: encodeCarousels, collect: collect, crcAlign: crcAlign, assemble: assemble,
              assembleEliminating: assembleEliminating,
              geom: geom, ringD: ringD, carouselLen: carouselLen, ringCarouselLen: ringCarouselLen, subsetFor: subsetFor,
              isHeaderSlot: isHeaderSlot, parseHeader: parseHeader, HEADER_EVERY: HEADER_EVERY,
              headerBKind: headerBKind, headerBBytes: headerBBytes, parseHeaderB: parseHeaderB, identityOf: identityOf, identityTag: identityTag,
              isHeaderASlot: isHeaderASlot, isHeaderBSlot: isHeaderBSlot, headerPhase: headerPhase, ringIndexOf: ringIndexOf,
              framedWireLen: framedWireLen, HEADER_B_AT: HEADER_B_AT, B_TWIST: B_TWIST,
              crc8: crc8, crc16: crc16, toGray: toGray, fromGray: fromGray, chunkMask: chunkMask,
              selfFrame: selfFrame, unframe: unframe, tileSeed: tileSeed,
              textToBytes: textToBytes, bytesToText: bytesToText, MAGIC: MAGIC };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  global.OC = global.OC || {}; global.OC.fountain = API;
})(typeof window !== "undefined" ? window : globalThis);
