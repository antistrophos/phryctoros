/* nav.js — the harness's top bar (2026-12-29, "a minimal top bar with all of
   the harness links in dropdowns"): one fixed row at the top of every harness
   page — the home link, the pages in four dropdowns (field, tests,
   diagnostics, docs), the page you are on marked in its menu and named at the
   right. Every page's <head> loads it with `defer`. It stands aside where a
   bar would cost something: on file:// (the standalone build strips the tag —
   one file has no neighbours) and on a plate window that is emitting
   (emit.html with ?bench= or ?settings=: the plate's place on the glass is the
   camera's). The pages themselves are untouched; the bar takes 30 px of
   padding at the top of the html element. */
(function () {
  "use strict";
  if (location.protocol === "file:") return;
  var here = location.pathname.split("/").pop() || "index.html";
  var q = new URLSearchParams(location.search);
  if (here === "emit.html" && (q.has("bench") || q.has("settings"))) return;
  if (document.querySelector(".oc-nav")) return;

  var GROUPS = [
    ["field", [
      ["orders.html", "orders", "the order window: the capture queue against the posted evidence"],
      ["take.html", "take", "the take console: one card arms the twin, the emitter and the receiver"],
      ["emit.html", "emit", "the emitter: validate, the flicker report, Start, Fullscreen"],
      ["align.html", "align", "the sight: registration on the live camera, ahead of any decode"],
      ["receive.html", "receive", "the receiver: file harvest, live harvest, synthetic twins"],
      ["receive.html?bench=1", "bench", "the bench: a plate window, the camera filming it, a row per trial"],
      ["registry.html", "registry", "the capture registry: logs, conditions, metrics, fits"]
    ]],
    ["tests", [
      ["test.html", "test", "suite 1: the v2 core and the harvest family"],
      ["test-v3.html", "test-v3", "suite 2: conic correction, the v3 emitter and decoder, tiling"],
      ["test-saddle.html", "test-saddle", "suite 3: saddle registration and the tilt referees"],
      ["test-v3-dring.html", "test-v3-dring", "suite 4: the identity across the rings, the beacon ring, the lease, arrays"],
      ["test-track.html", "test-track", "suite 5: the continuous receiver"],
      ["runner.html", "runner", "the job channel: suites and scripts from jobs/next.json"]
    ]],
    ["diagnostics", [
      ["diag.html", "diag", "one field clip, stage by stage"],
      ["batch-diag.html", "batch-diag", "batch autopsy: one row per capture"],
      ["elim.html", "elim", "liar elimination over an exported store"]
    ]],
    ["docs", [   // the built-in list; docs/manifest.json replaces it once it loads (below)
      ["doc.html?f=README.md", "README", "the overview"],
      ["doc.html?f=docs%2Farchitecture.md", "architecture", "the carriage end to end"],
      ["doc.html?f=docs%2Fbeacon.md", "beacon", "the identity across the rings"],
      ["doc.html?f=docs%2Fglossary.md", "glossary", "the vocabulary"],
      ["doc.html?f=docs%2Fdecisions.md", "decisions", "what was decided, when and why"],
      ["doc.html?f=docs%2Ffield-workflow.md", "field-workflow", "from ticket to record"],
      ["doc.html?f=docs%2Ftesting.md", "testing", "the suites and the selftests"],
      ["doc.html?f=docs%2Fattic.md", "attic", "what left the harness, and the tag that holds it"]
    ]]
  ];
  // a suite page starts its suite when it opens: the menu says so
  var HEAVY = { "test.html": 1, "test-v3.html": 1, "test-saddle.html": 1, "test-v3-dring.html": 1, "test-track.html": 1 };

  // the current page: the link whose path is this page and whose query, if it
  // has one, this URL carries; the most specific match wins (the bench over the
  // receiver on receive.html?bench=1)
  function matches(href) {
    var parts = href.split("?"), path = parts[0].split("/").pop();
    if (path !== here) return -1;
    if (!parts[1]) return 0;
    var want = new URLSearchParams(parts[1]), n = 0, ok = true;
    want.forEach(function (v, k) { n++; if (q.get(k) !== v) ok = false; });
    return ok ? n : -1;
  }
  var best = null, bestScore = -1;
  GROUPS.forEach(function (g) { g[1].forEach(function (l) { var s = matches(l[0]); if (s > bestScore) { bestScore = s; best = l; } }); });

  var css = [
    "html{padding-top:30px}",
    ".oc-nav{position:fixed;top:0;left:0;right:0;height:30px;box-sizing:border-box;display:flex;align-items:stretch;gap:.15rem;padding:0 .8rem;background:#0e1013;border-bottom:1px solid #262a31;color:#9aa3ad;font:12.5px/1 system-ui,sans-serif;z-index:2000}",
    ".oc-nav a{color:#9ecbff;text-decoration:none}",
    ".oc-nav .oc-home{display:flex;align-items:center;color:#d8dce2;font-weight:600;letter-spacing:.02em;margin-right:.7rem}",
    ".oc-dd{position:relative;display:flex;align-items:stretch}",
    ".oc-dd>summary{list-style:none;cursor:pointer;display:flex;align-items:center;padding:0 .55rem;color:#9aa3ad;user-select:none}",
    ".oc-dd>summary::-webkit-details-marker{display:none}",
    ".oc-dd>summary::after{content:'\\25BE';font-size:9px;margin-left:.3rem;opacity:.65}",
    ".oc-dd>summary:hover,.oc-dd[open]>summary{color:#fff;background:#171a1f}",
    ".oc-menu{position:absolute;top:29px;left:0;min-width:27rem;background:#14161a;border:1px solid #2c313a;box-shadow:0 10px 26px rgba(0,0,0,.5);padding:.3rem 0;display:flex;flex-direction:column}",
    ".oc-menu a{display:block;padding:.4rem .9rem;white-space:nowrap;color:#d8dce2;line-height:1.25}",
    ".oc-menu a:hover{background:#1c2027}",
    ".oc-menu a b{font-weight:600;color:#9ecbff}",
    ".oc-menu a span{color:#8a93a0;margin-left:.4rem}",
    ".oc-menu a em{font-style:normal;color:#c9a44a;margin-left:.45rem;font-size:11px}",
    ".oc-menu a.oc-current{box-shadow:inset 3px 0 #9ecbff}",
    ".oc-menu.oc-right{left:auto;right:0}",
    ".oc-here{margin-left:auto;min-width:0;padding-left:1rem;line-height:30px;color:#6f7883;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "@media (max-width:720px){.oc-here{display:none}}",
    "@media (max-width:560px){.oc-nav{font-size:12px;padding:0 .5rem}.oc-nav .oc-home{margin-right:.3rem}.oc-dd>summary{padding:0 .4rem}.oc-menu{min-width:10rem}.oc-menu a span{display:none}}"
  ].join("\n");
  var style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

  var nav = document.createElement("nav"); nav.className = "oc-nav"; nav.setAttribute("aria-label", "harness");
  var home = document.createElement("a"); home.className = "oc-home"; home.href = "index.html"; home.textContent = "phryctoros"; home.title = "the harness index"; nav.appendChild(home);
  var dds = [];
  GROUPS.forEach(function (g) {
    var dd = document.createElement("details"); dd.className = "oc-dd";
    var sm = document.createElement("summary"); sm.textContent = g[0]; dd.appendChild(sm);
    var menu = document.createElement("div"); menu.className = "oc-menu";
    g[1].forEach(function (l) {
      var a = document.createElement("a"); a.href = l[0];
      var b = document.createElement("b"); b.textContent = l[1]; a.appendChild(b);
      var sp = document.createElement("span"); sp.textContent = l[2]; a.appendChild(sp);
      if (HEAVY[l[0]]) { var em = document.createElement("em"); em.textContent = "runs on open"; a.appendChild(em); }
      if (l === best) { a.className = "oc-current"; a.setAttribute("aria-current", "page"); }
      if (l[0].indexOf("doc.html") === 0) { a.target = "_blank"; a.rel = "noopener"; }   // a doc opens beside the tool, not over it
      menu.appendChild(a);
    });
    dd.appendChild(menu); nav.appendChild(dd); dds.push(dd);
  });
  var hereEl = document.createElement("span"); hereEl.className = "oc-here";
  hereEl.textContent = (best ? best[1] + " \u00b7 " : "") + here + location.search;
  hereEl.title = document.title; nav.appendChild(hereEl);
  document.body.insertBefore(nav, document.body.firstChild);

  // one menu open at a time; the pointer moves an open menu to its neighbour;
  // a click outside, or Escape, closes
  function closeAll(except) { dds.forEach(function (d) { if (d !== except) d.removeAttribute("open"); }); }
  dds.forEach(function (d) {
    d.addEventListener("toggle", function () {
      if (!d.open) return;
      closeAll(d);
      // a menu that would run past the right edge hangs from its right instead
      var m = d.querySelector(".oc-menu"); m.classList.remove("oc-right");
      if (m.getBoundingClientRect().right > document.documentElement.clientWidth - 2) m.classList.add("oc-right");
    });
    d.querySelector("summary").addEventListener("mouseenter", function () {
      if (!d.open && dds.some(function (o) { return o.open; })) { closeAll(d); d.setAttribute("open", ""); }
    });
  });
  document.addEventListener("click", function (e) { if (!nav.contains(e.target)) closeAll(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });

  // the docs menu follows docs/manifest.json once it loads — one list for the
  // index page and the bar; the built-in list stands until then, or without a server
  try {
    fetch("../docs/manifest.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
      if (!m || !m.docs || !m.docs.length) return;
      var dd = dds.filter(function (d) { return d.querySelector("summary").textContent === "docs"; })[0];
      if (!dd) return;
      var menu = dd.querySelector(".oc-menu");
      var docs = m.docs.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      menu.innerHTML = "";
      docs.forEach(function (d) {
        var a = document.createElement("a"); a.href = "doc.html?f=" + encodeURIComponent(d.path); a.target = "_blank"; a.rel = "noopener";
        var b = document.createElement("b"); b.textContent = d.title; a.appendChild(b);
        var sp = document.createElement("span"); sp.textContent = d.line; a.appendChild(sp);
        if (here === "doc.html" && q.get("f") === d.path) { a.className = "oc-current"; a.setAttribute("aria-current", "page"); }
        menu.appendChild(a);
      });
    }).catch(function () {});
  } catch (e) {}
})();
