/* Confirm and prove: every number, curve and picture comes from data/evidence.js, data/sections.js and
   figures/ (FE run records and FE output of the models named in README.md). */
(function () {
  "use strict";
  var S = window.SECS, E = window.EVIDENCE, CV = E.curves, RN = E.runs, SG = window.SIG || {}, VD = window.VERDICT || {};
  var app = document.getElementById("app");
  function $(id) { return document.getElementById(id); }
  function fit() {
    var iw = window.innerWidth, ih = window.innerHeight;
    if (iw < 1900 || ih < 1000) {
      var s = Math.min(iw / 1920, ih / 1080);
      app.classList.add("scaled");
      app.style.width = (iw / s) + "px"; app.style.height = (ih / s) + "px";
      app.style.transform = "scale(" + s + ")";
    } else {
      app.classList.remove("scaled");
      app.style.width = ""; app.style.height = ""; app.style.transform = "";
    }
  }
  function f(v, n) { if (v == null || !isFinite(v)) return "–"; v = Number(v); if (n === 3) return v.toFixed(3); /* weights: 3.8825 shows as 3.882, as on the other pages */ return (v + (v >= 0 ? 1e-9 : -1e-9)).toFixed(n == null ? 2 : n); }
  function pc(a, b) { var p = (a / b - 1) * 100; return (p >= 0 ? "+" : "−") + Math.abs(p).toFixed(1) + " %"; }
  function M(id, tag) { var r = RN[id] && RN[id][tag]; return r ? (r.Mc != null ? r.Mc : r.M) : null; } /* damping-corrected peak */
  function MR(id, tag) { var r = RN[id] && RN[id][tag]; return r ? r.M : null; } /* peak of the moment history, uncorrected */
  function SH(id, tag) { var r = RN[id] && RN[id][tag]; return r && r.sh != null ? r.sh : 0; } /* share of jack force from solver stabilisation at the peak, % */
  function K(id, tag) { var r = RN[id] && RN[id][tag]; return r ? r.k : null; }
  function weaker(id, size) { var a = M(id, "+" + size), b = M(id, "-" + size); return (a == null || b == null) ? null : Math.min(a, b); }
  /* the value every pass is judged on: the lower of the cluster run and a desktop re-run, where both exist */
  function lower(id, size) {
    var w = weaker(id, size), L = RN[id] && RN[id].loc;
    if (w != null && L && L["+" + size] != null && L["-" + size] != null) w = Math.min(w, L["+" + size], L["-" + size]);
    return w;
  }

  /* ---------- models ---------- */
  var MODELS = [
    { id: "z170_lead", fam: "UltraZED™2 170160", label: "Optimised_UltraZED™2 170160 (h 180, b 60, c 20, t 1.5)", orig: "z170_orig", kind: "opt", cur: "l", row: "Optimised_UltraZED™2 170160", prod: true },
    { id: "z170_win", fam: "UltraZED™2 170160", label: "Candidate h175 b60 c20 t1.5, from UltraZED™2 170160", orig: "z170_orig", kind: "opt", cur: "q", row: "h175 · at limit" },
    { id: "z170_pso", fam: "UltraZED™2 170160", label: "Candidate h185 b66 c20 t1.4, from UltraZED™2 170160", orig: "z170_orig", kind: "opt", cur: "p", row: "h185 · weaker" },
    { id: "z170_opt", fam: "UltraZED™2 170160", label: "Candidate h160 b60 c20 t1.6, from UltraZED™2 170160", orig: "z170_orig", kind: "opt", cur: "g", row: "h160 · GP" },
    { id: "z170_orig", fam: "UltraZED™2 170160", label: "UltraZED™2 170160 (tested original)", orig: null, kind: "orig", row: "UltraZED™2 170160" },
    { id: "z170_run", fam: "UltraZED™2 170160", label: "Candidate h180 b62 c18 t1.5, from UltraZED™2 170160", orig: "z170_orig", kind: "opt", row: "h180 b62 c18" },
    { id: "z145_opt", fam: "UltraZED™2 145150", label: "Optimised_UltraZED™2 145150 (provisional)", orig: "z145_orig", kind: "opt", row: "Optimised_UltraZED™2 145150", prod: true },
    { id: "z200_opt", fam: "UltraZED™2 200250", label: "Candidate h225 b66 c20 t2.0, from UltraZED™2 200250 (provisional)", orig: "z200_orig", kind: "opt", row: "h225 · 200250" }
  ];
  function nm(mid) { var m = byId[mid]; return m.kind === "orig" ? S[mid].short + " (tested original)" : m.prod ? S[mid].short : S[mid].short + ", from " + m.fam; }
  var byId = {}; MODELS.forEach(function (m) { byId[m.id] = m; });
  var LABEL = { verdict: "Verdict", pass: "Passed", limit: "At the limit", caveat: "Caveat", fail: "Not met", pending: "Pending", next: "Next step", ref: "Reference" };
  var TEST = 12.54; /* tested specimen Z-W170T1.6, mean of four tests, Nguyen et al. (2017) */

  /* curve styles */
  var CS = {
    test: ["Test (Nguyen et al. 2017, one of the four test curves, digitised)", "#111827", "6 4"],
    o_094_5: ["UltraZED™2 170160, +0.94t, 5 mm mesh", "#6b7280", ""], o_094_35: ["UltraZED™2 170160, +0.94t, 3.5 mm mesh", "#16a34a", ""],
    o_094_10: ["UltraZED™2 170160, +0.94t, 10 mm mesh", "#f59e0b", ""], o_155: ["UltraZED™2 170160, +1.55t", "#7c3aed", ""],
    o_010: ["UltraZED™2 170160, +0.10t", "#0891b2", ""], o_094_cw: ["UltraZED™2 170160, +0.94t, corner cold work", "#dc2626", ""],
    o_n155_cw: ["UltraZED™2 170160, −1.55t, corner cold work", "#6b7280", "6 3"], w_n155_cw: ["h 160, t 1.6, −1.55t, corner cold work", "#2563eb", ""]
  };
  [["l", "Optimised_UltraZED™2 170160"], ["q", "h 175, t 1.5"], ["p", "h 185, t 1.4"], ["g", "h 160, t 1.6"]].forEach(function (a) {
    CS[a[0] + "_094"] = [a[1] + ", +0.94t", "#2563eb", ""]; CS[a[0] + "_n094"] = [a[1] + ", −0.94t", "#0891b2", ""];
    CS[a[0] + "_155"] = [a[1] + ", +1.55t", "#7c3aed", ""]; CS[a[0] + "_n155"] = [a[1] + ", −1.55t", "#db2777", ""];
    CS[a[0] + "_094_35"] = [a[1] + ", +0.94t, 3.5 mm mesh", "#16a34a", ""];
  });
  var FIG = {
    z170_orig: [["figures/zed170-original-mode.jpg", "Buckling mode used as the imperfection (+0.94t model)"],
      ["figures/zed170-original-mises.jpg", "Von Mises stress at peak load (+0.94t)"],
      ["figures/zed170-original-peeq.jpg", "Equivalent plastic strain after the peak (+0.94t)"],
      ["figures/zed170-original-shape.jpg", "Buckled shape at peak, −1.55t with corner cold work"]],
    z170_opt: [["figures/zed170-optimised-shape.jpg", "Buckled shape at peak, −1.55t with corner cold work"]],
    z170_pso: [["figures/zed170-pso-shape.jpg", "Buckled shape at peak, +0.94t"]],
    z170_win: [["figures/zed170-h175-shape.jpg", "Buckled shape at peak, +0.94t"]],
    z170_lead: [["figures/zed170-h180-shape.jpg", "Buckled shape at peak, +0.94t, plotted from the FE output (Abaqus contours: Parametric study)"]]
  };

  /* ---------- the six checks, evaluated for one model ---------- */
  var CHECKS = [
    { id: "imp", title: "Worst-case geometric imperfection", sub: "0.94t and 1.55t, both signs" },
    { id: "mesh", title: "Finer mesh", sub: "3.5 mm against 5 mm elements" },
    { id: "cold", title: "Corner cold work", sub: "raised yield strength in the bends" },
    { id: "stiff", title: "Stiffness", sub: "initial slope of the same test" },
    { id: "buck", title: "Elastic buckling", sub: "finite strip signature curve" },
    { id: "manu", title: "Manufacturing sign-off", sub: "roll tooling, coil, tolerances" },
    { id: "test", title: "Full-scale structural testing", sub: "EN 1993-1-3 Section 9" },
    { id: "verdict", title: "Analytically or numerically", sub: "EN 1993-1-3 screen against Abaqus" }
  ];

  /* Abaqus plug-in screens (trial campaign on a desktop PC) */
  var PLUGPICS = {
    menu: ["figures/plugin-menu.jpg", "Abaqus/CAE: Plug-ins › Cold-Formed Steel › Section optimiser"],
    tab1: ["figures/plugin-tab1.jpg", "Dialog, tab 1: base section, target and EN 1993-1-3 pre-check"],
    tab2: ["figures/plugin-tab2.jpg", "Dialog, tab 2: design space and screening"],
    tab3: ["figures/plugin-tab3.jpg", "Dialog, tab 3: Gaussian-process search and imperfection check"],
    tab4: ["figures/plugin-tab4.jpg", "Dialog, tab 4: FE jobs, status and evidence"],
    imp: ["figures/plugin-imperfection.jpg", "Drawn in Abaqus: imperfection sensitivity"],
    mom: ["figures/plugin-moment.jpg", "Drawn in Abaqus: moment–displacement curves"],
    ovl: ["figures/plugin-overlay.jpg", "Drawn in Abaqus: section outlines to scale"],
    conv: ["figures/plugin-convergence.jpg", "Drawn in Abaqus: search convergence"],
    mises: ["figures/plugin-mises.jpg", "FE result of a candidate: von Mises stress"],
    peeq: ["figures/plugin-peeq.jpg", "FE result of a candidate: plastic strain"]
  };
  var PLUGORDER = ["menu", "tab1", "tab2", "tab3", "tab4", "imp", "mom", "ovl", "conv", "mises", "peeq"];
  var PLUGFIRST = { imp: ["imp", "tab3"], mesh: ["mom", "tab1"], cold: ["mom", "tab1"], stiff: ["mom", "tab4"], buck: ["ovl", "tab4"], manu: ["conv", "tab1"], test: ["mom", "tab4"], verdict: ["conv", "tab1", "tab2"] };
  var picMode = "fe";

  /* what the Abaqus plug-in produces for each check */
  var PLUG = {
    imp: "An optimisation run ends with a worst-case imperfection stage: the lightest designs are analysed at ±0.94t and ±1.55t and the imperfection sensitivity chart is drawn.",
    mesh: "Set the element size (here 3.5 mm) in Member analysis, then run a single analysis of this section and of the original.",
    cold: "Tick the corner strength enhancement (Karren) in Member analysis, then run a single analysis at −1.55t.",
    stiff: "The moment–displacement chart of the base section and the lead design gives the initial slope of each.",
    buck: "Every design analysed also gets a finite strip signature curve and a DSM moment; the signature curve chart compares the base section and the lead design.",
    manu: "The pre-check prints every placeholder manufacturing limit with its value and PASS / FAIL / FLAG before anything is submitted.",
    test: "The report lists the lead design with its checks as a candidate for physical testing, not as a design value.",
    verdict: "The pre-check prints the EN 1993-1-3 checks and Mc,Rd of every section before any FE, and the evidence table reports them beside the FE results."
  };

  function evaluate(mid, cid) {
    var m = byId[mid], o = m.orig, sec = S[mid], r = { tiles: [], pics: [] };
    var isO = m.kind === "orig";
    if (cid === "imp") {
      if (isO) {
        r.status = "ref";
        r.line = "Reference for every design: weaker sign <b>" + f(weaker(mid, "0.94")) + "</b> kN m at 0.94t and <b>" + f(weaker(mid, "1.55")) + "</b> at 1.55t.";
        r.chart = { type: "lines", keys: ["o_010", "o_094_5", "o_155"], ylab: "Moment (kN m)" };
        r.tiles = [["+0.94t / −0.94t", f(M(mid, "+0.94")) + " / " + f(M(mid, "-0.94")), "kN m"], ["+1.55t / −1.55t", f(M(mid, "+1.55")) + " / " + f(M(mid, "-1.55")), "kN m"], ["Weaker of four", f(Math.min(weaker(mid, "0.94"), weaker(mid, "1.55"))), "kN m"]];
        r.text = "<p>The larger the imperfection, the lower the peak: +0.10t gives " + f(CV.o_010.reduce(function (a, p) { return Math.max(a, p[1]); }, 0)) + " kN m, +1.55t gives " + f(M(mid, "+1.55")) + " kN m. Each optimised design must reach these values, size by size, taking its own weaker sign.</p>";
        r.src = "Curves: FE runs of the original at +0.10t, +0.94t and +1.55t (5 mm mesh). −0.94t and −1.55t from the campaign run record.";
      } else {
        /* one rule on every page: holds when more than 1 % above the original at both sizes, at the limit within 1 % */
        var a = lower(mid, "0.94"), b = lower(mid, "1.55"), A = weaker(o, "0.94"), B = weaker(o, "1.55");
        r.status = (a < A * 0.99 || b < B * 0.99) ? "fail" : (a > A * 1.01 && b > B * 1.01) ? "pass" : "limit";
        var tie = r.status === "limit" ? " At the limit at " + (a / A < b / B ? "0.94t" : "1.55t") + " (" + pc(Math.min(a / A, b / B) * A, A) + ")." : "";
        r.line = "Weaker sign <b>" + f(a) + "</b> against " + f(A) + " kN m at 0.94t; <b>" + f(b) + "</b> against " + f(B) + " at 1.55t." + tie;
        r.chart = m.cur ? { type: "lines", keys: [m.cur + "_094", m.cur + "_n094", m.cur + "_155", m.cur + "_n155", "o_155"], ylab: "Moment (kN m)", hlines: [[B, "Original, weaker sign at 1.55t", "#6b7280"]] } :
          { type: "bars", groups: ["+0.94t", "−0.94t", "+1.55t", "−1.55t"], ylab: "FE peak moment (kN m)",
          series: [{ name: "Original", color: "#9ca3af", v: ["+0.94", "-0.94", "+1.55", "-1.55"].map(function (t) { return M(o, t); }) },
                   { name: sec.short, color: "#2563eb", v: ["+0.94", "-0.94", "+1.55", "-1.55"].map(function (t) { return M(mid, t); }) }] };
        r.tiles = [["At 0.94t", f(a), "kN m", pc(a, A), a >= A], ["At 1.55t", f(b), "kN m", pc(b, B), b >= B], ["Weight", f(sec.weight, 3), "kg/m", pc(sec.weight, S[o].weight), true]];
        r.text = "<p>Each design is analysed four times: the buckled shape scaled to 0.94t and 1.55t, with both signs. It holds only if, at each size, the weaker of its two signs is more than 1 % above the original's; within 1 % it is at the limit, because repeat runs of the same model differ by about that much. Where a desktop re-run exists, the lower result is used. Peaks are taken without the solver's numerical stabilisation, for the original too.</p>";
        var LC = RN[mid].loc;
        if (mid === "z170_win" && LC) {
          r.status = "limit";
          r.line = "Weaker sign <b>" + f(a) + "</b> against " + f(A) + " kN m at 0.94t; at 1.55t " + f(weaker(mid, "1.55")) + " on the cluster but <b>" + f(LC["+1.55"]) + "</b> in a desktop re-run (" + pc(LC["+1.55"], B) + "): at the limit at 1.55t.";
          r.text = "<p>The lightest design that reaches the target, but only just: at +1.55t the cluster gives " + f(weaker(mid, "1.55")) + " kN m (" + pc(weaker(mid, "1.55"), B) + ") and a re-run of the same FE model on a desktop PC gives " + f(LC["+1.55"]) + " (" + pc(LC["+1.55"], B) + "). It sits at the limit, so the lead design is Optimised_UltraZED™2 170160, which holds at both sizes (about +9 % and +2 %).</p>";
        }
        if (mid === "z170_lead" && LC) {
          r.text += "<p>A re-run of the same FE model on a desktop PC confirms it: weaker sign " + f(Math.min(LC["+0.94"], LC["-0.94"])) + " at 0.94t and " + f(Math.min(LC["+1.55"], LC["-1.55"])) + " at 1.55t, the values shown here. The margin that governs is the one at 1.55t, about 2 %.</p>";
        }
        if (mid === "z170_pso") {
          r.line = "Raw peak " + f(MR(mid, "+1.55")) + " kN m at +1.55t, but " + f(SH(mid, "+1.55"), 1) + " % of it was solver damping: <b>" + f(b) + "</b> against " + f(B) + ". Weaker than the original at 1.55t.";
          r.chart = { type: "lines", keys: ["p_155", "p_n155", "o_155"], ylab: "Moment (kN m)", hlines: [[b, "+1.55t peak without solver damping", "#dc2626"], [B, "Target at 1.55t (UltraZED™2 170160)", "#6b7280"]] };
          r.text = "<p><b>A worst-case lesson.</b> The particle swarm's first pick looked " + pc(MR(mid, "+1.55"), B) + " above the target at +1.55t, but at that peak " + f(SH(mid, "+1.55"), 1) + " % of the jack force was carried by the solver's numerical stabilisation, not by the steel. Without it the peak is " + f(b) + " kN m, " + pc(b, B) + " against the target; a re-run on a desktop PC gave 11.37. The global energy check missed it; the check at the peak did not. h 175, b 60, c 20, t 1.5 is the lightest design that holds.</p>";
        }
        r.src = m.cur ? "Curves: nonlinear FE models in Abaqus (GMNIA) of this design at all four imperfections (5 mm mesh), from the computing cluster; the original at +1.55t for comparison." :
          "Peak moments from the FE run record of the " + m.fam + " campaign (5 mm mesh). Moment–displacement curves of these runs are kept on the computing cluster; peaks shown here.";
      }
    }
    if (cid === "mesh") {
      var c5 = M(mid, "+0.94"), c35 = M(mid, "+0.94_m3.5");
      if (isO) {
        r.status = "ref";
        r.line = "10, 5 and 3.5 mm elements: " + f(CV.o_094_10.reduce(mx, 0)) + ", " + f(c5) + " and " + f(c35) + " kN m (+0.94t).";
        r.chart = { type: "lines", keys: ["o_094_10", "o_094_5", "o_094_35"], ylab: "Moment (kN m)" };
        r.tiles = [["10 mm", f(CV.o_094_10.reduce(mx, 0)), "kN m"], ["5 mm", f(c5), "kN m"], ["3.5 mm", f(c35), "kN m", pc(c35, c5), true]];
        r.text = "<p>Going from 5 mm to 3.5 mm elements changes the peak by " + pc(c35, c5) + ", so the 5 mm mesh used in every search is converged for this section.</p>";
        r.src = "Curves: FE runs of the original at +0.94t with 10, 5 and 3.5 mm elements.";
      } else if (c35 != null && SH(mid, "+0.94_m3.5") > 5 && RN[mid]["+0.94_m3.5"].pat !== "sustained") {
        r.status = "pending";
        r.line = "Re-run under way: the cluster's 3.5 mm run is not valid (" + f(SH(mid, "+0.94_m3.5"), 1) + " % of the jack force at its peak was solver damping).";
        r.chart = { type: "lines", keys: [m.cur + "_094", m.cur + "_094_35", "o_094_5", "o_094_35"], ylab: "Moment (kN m)" };
        r.tiles = [["5 mm", f(c5), "kN m"], ["3.5 mm, cluster", "not valid", "", "raw " + f(MR(mid, "+0.94_m3.5")), "warn"], ["Original at 3.5 mm", f(M(o, "+0.94_m3.5")), "kN m"]];
        r.text = "<p>The cluster's 3.5 mm curve jumps to " + f(MR(mid, "+0.94_m3.5")) + " kN m because the solver's stabilisation takes load at the peak, so it cannot be used. A re-analysis with less stabilisation is running; until it is in, this check is pending.</p>";
        r.src = "Curves: FE runs of this design and the original at +0.94t with 5 mm and 3.5 mm elements; the 3.5 mm run of this design is shown but not used.";
      } else if (c35 != null) {
        var o35 = M(o, "+0.94_m3.5"), o5 = M(o, "+0.94");
        r.status = c35 >= o35 ? "pass" : "fail";
        r.line = "At 3.5 mm: <b>" + f(c35) + "</b> kN m against the original at 3.5 mm, " + f(o35) + " (+0.94t).";
        var loc35 = RN[mid]["+0.94_m3.5"].src === "local";
        r.chart = (m.cur && CV[m.cur + "_094_35"]) ? { type: "lines", keys: [m.cur + "_094", m.cur + "_094_35", "o_094_5", "o_094_35"], ylab: "Moment (kN m)" } :
          { type: "bars", groups: ["5 mm mesh", "3.5 mm mesh"], ylab: "FE peak moment at +0.94t (kN m)",
          series: [{ name: "Original", color: "#9ca3af", v: [o5, o35] }, { name: sec.short, color: "#2563eb", v: [c5, c35] }] };
        var LC5 = RN[mid].loc && RN[mid].loc["+0.94"];
        if (loc35 && LC5 != null) c5 = LC5;   /* like for like: desktop 5 mm against desktop 3.5 mm */
        r.tiles = [[loc35 && LC5 != null ? "5 mm, desktop" : "5 mm", f(c5), "kN m"], ["3.5 mm", f(c35), "kN m", pc(c35, c5) + " vs 5 mm", true], ["Original at 3.5 mm", f(o35), "kN m", pc(c35, o35) + " margin", c35 >= o35]];
        r.text = "<p>The design is re-analysed with smaller elements, and so is the original. The optimised section stays stronger than the original with the finer mesh too.</p>";
        if (loc35) r.text = "<p>The design was re-analysed with 3.5 mm elements on a desktop PC (same FE model and script, solver damping removed at the peak): " + pc(c35, c5) + " against 5 mm, and still above the original at 3.5 mm.</p>";
        r.text += mid === "z170_lead" ? "<p>This check is at +0.94t. At +1.55t, the size that governs, re-runs with the final model script (14 Dec, damping-corrected) on 4, 3, 2.5 and 2 mm meshes give 12.02 to 12.04 kN m against 11.83 to 11.91 kN m for the original: +1.1 % to +1.8 %. The design still holds, by a small margin; the 5 mm mesh (12.28 against 11.81 kN m) over-states it.</p>" :
          "<p>This check is at +0.94t. The case that governs is 1.55t, where the margin is smaller; the 3.5 mm run at 1.55t is still to do.</p>";
        r.src = loc35 ? "5 mm: computing cluster run record. 3.5 mm: desktop re-run of this design; original at 3.5 mm from its FE run." : m.cur ? "Curves: FE runs of this design and the original at +0.94t with 5 mm and 3.5 mm elements." : "Peak moments from the campaign run record (both re-analysed with 3.5 mm elements).";
      } else {
        r.status = "pending";
        r.line = "Not run yet: the 3.5 mm re-analysis of this design is still to do.";
        r.chart = { type: "bars", groups: ["5 mm mesh", "3.5 mm mesh (not run)"], ylab: "FE peak moment at +0.94t (kN m)",
          series: [{ name: "Original", color: "#9ca3af", v: [M(o, "+0.94"), null] }, { name: sec.short, color: "#2563eb", v: [c5, null] }] };
        r.tiles = [["5 mm", f(c5), "kN m"], ["3.5 mm", "not run", ""], ["Status", "pending", ""]];
        r.text = "<p>" + (m.fam === "UltraZED™2 170160" ? "This design was not re-analysed with the finer mesh." : "Until this design is re-analysed with 3.5 mm elements its saving stays <b>provisional</b>.") + "</p>";
        r.src = "5 mm values from the campaign run record.";
      }
    }
    if (cid === "cold") {
      if (mid === "z170_orig") {
        r.status = "ref";
        r.line = "With corner cold work: <b>" + f(CV.o_094_cw.reduce(mx, 0)) + "</b> kN m at +0.94t (" + pc(CV.o_094_cw.reduce(mx, 0), MR(mid, "+0.94")) + "), <b>" + f(CV.o_n155_cw.reduce(mx, 0)) + "</b> at −1.55t (" + pc(CV.o_n155_cw.reduce(mx, 0), MR(mid, "-1.55")) + ").";
        r.chart = { type: "lines", keys: ["o_094_5", "o_094_cw", "o_n155_cw"], ylab: "Moment (kN m)" };
        r.tiles = [["+0.94t, off / on", f(MR(mid, "+0.94")) + " / " + f(CV.o_094_cw.reduce(mx, 0)), "kN m"], ["−1.55t, off / on", f(MR(mid, "-1.55")) + " / " + f(CV.o_n155_cw.reduce(mx, 0)), "kN m"], ["Gain at −1.55t", pc(CV.o_n155_cw.reduce(mx, 0), MR(mid, "-1.55")), ""]];
        r.text = "<p>Corner yield strength raised by Karren's method (capped at the ultimate strength). The gain is small for this section because the corners are a small part of it.</p>";
        r.src = "Curves: FE runs of the original with and without corner cold work; peaks of the moment history on both sides, like for like.";
      } else if (mid === "z170_opt") {
        var on = CV.w_n155_cw.reduce(mx, 0), oon = CV.o_n155_cw.reduce(mx, 0);
        r.status = on >= oon ? "pass" : "fail";
        r.line = "At −1.55t with cold work: <b>" + f(on) + "</b> against " + f(oon) + " kN m. Gains: original " + pc(oon, MR("z170_orig", "-1.55")) + ", optimised " + pc(on, MR(mid, "-1.55")) + ".";
        r.chart = { type: "lines", keys: ["o_n155_cw", "w_n155_cw"], ylab: "Moment (kN m)" };
        r.tiles = [["Optimised, off / on", f(MR(mid, "-1.55")) + " / " + f(on), "kN m", pc(on, MR(mid, "-1.55")), true], ["Original, off / on", f(MR("z170_orig", "-1.55")) + " / " + f(oon), "kN m", pc(oon, MR("z170_orig", "-1.55")), true], ["Margin, cold work on", pc(on, oon), "", "saving holds", on >= oon]];
        r.text = "<p>Both sections re-analysed at their governing imperfection (−1.55t) with the corner strength enhancement. The optimised section gains more, so ignoring cold work in the search is on the safe side.</p>";
        r.src = "Curves: FE runs of both sections at −1.55t with corner cold work (Karren). Values without cold work from the campaign run record; uncorrected peaks on both sides, like for like.";
      } else {
        r.status = "pending"; r.line = "Not run yet for this design.";
        r.chart = { type: "none", msg: "Corner cold work has been checked only for UltraZED™2 170160 and the h 160, b 60, c 20, t 1.6 design." };
        r.tiles = [["Cold work run", "not run", ""], ["Expected effect", "small gain", ""], ["Status", "pending", ""]];
        r.text = "<p>For UltraZED™2 170160 the gain was +0.8 %, and +2.2 % for h 160, t 1.6, so the check is expected to be on the safe side, but it has not been run for this design" + (mid === "z170_lead" ? "; it is the next FE run for this section" : "") + ".</p>";
        r.src = "";
      }
    }
    if (cid === "stiff") {
      var tags = ["+0.94", "-0.94", "+1.55", "-1.55"];
      var k = K(mid, "+0.94");
      if (isO) {
        r.status = "ref";
        r.line = "Initial slope <b>" + f(k) + "</b> kN/mm at +0.94t; the test measured 2.76 kN/mm (digitised curve).";
        r.chart = { type: "lines", keys: ["test", "o_094_5"], ylab: "Moment (kN m)", xmax: 10 };
        r.tiles = [["FE initial slope", f(k), "kN/mm"], ["Test", "2.76", "kN/mm"], ["FE / test", f(k / 2.76, 2), ""]];
        r.text = "<p>The FE model is about 10 % stiffer than the test at the start of loading, the same for every imperfection; strength agrees with the test within 5 % (check 7). Stiffness of designs is compared FE against FE.</p>";
        r.src = "Initial part of the curves (up to 10 mm). Test curve digitised from Nguyen et al. (2017), Fig. 7(a).";
      } else {
        var ko = K(o, "+0.94");
        r.status = k >= ko ? "pass" : "caveat";
        r.line = "Initial slope <b>" + f(k) + "</b> against " + f(ko) + " kN/mm (" + pc(k, ko) + ")" + (k >= ko ? ": stiffer than the original." : ": less stiff, deflection must be checked.");
        r.chart = { type: "bars", groups: ["+0.94t", "−0.94t", "+1.55t", "−1.55t"], ylab: "Initial stiffness (kN/mm)", lo: 0, dp: 2,
          series: [{ name: "Original", color: "#9ca3af", v: tags.map(function (t) { return K(o, t); }) }, { name: sec.short, color: k >= ko ? "#16a34a" : "#f59e0b", v: tags.map(function (t) { return K(mid, t); }) }] };
        r.tiles = [["Initial slope", f(k), "kN/mm", pc(k, ko), k >= ko], ["Original", f(ko), "kN/mm"], ["Depth", f(sec.h, 0) + " / " + f(S[o].h, 0), "mm"]];
        r.text = k >= ko ? "<p>Deeper than the original, and stiffer in this test set-up. No deflection limit has been checked yet.</p>" :
          "<p>" + (sec.h > S[o].h ? "Deeper than the original but thinner, and still less stiff." : "Shallower than the original, so less stiff.") + " The search had no deflection limit. Where deflection governs the load table, Optimised_UltraZED™2 170160 (2 % stiffer than the original, 3.882 kg/m) is the better choice; deflection becomes a search constraint.</p>";
        r.src = "Initial slope of the load–displacement curve of each FE run, from the campaign run record.";
      }
    }
    if (cid === "buck") {
      var g = SG[mid], go = o ? SG[o] : null;
      if (!g) {
        r.status = "pending"; r.line = "Signature curve not computed for this design yet.";
        r.chart = { type: "none", msg: "The finite strip signature curve has not been computed for this design. The Buckling and DSM page has UltraZED™2 170160 and its optimised sections, and the UltraZED™2 145150 and UltraZED™2 200250 pairs." };
        r.tiles = [["Signature curve", "not computed", ""], ["DSM moment", "–", ""], ["Status", "pending", ""]];
        r.text = "<p>This design is not on the Buckling and DSM page; its FE results are on the other checks.</p>"; r.src = "";
      } else if (!go) {
        r.status = "ref";
        r.line = "Local <b>" + f(g.L.M) + "</b> and distortional <b>" + f(g.D.M) + "</b> kN m; DSM " + f(g.Mn) + " kN m (" + g.gov + ").";
        r.chart = { type: "sig", ids: [mid] };
        r.tiles = [["Local, Mcr", f(g.L.M), "kN m", "at " + f(g.L.L, 0) + " mm", null], ["Distortional, Mcr", f(g.D.M), "kN m", "at " + f(g.D.L, 0) + " mm", null], ["DSM moment", f(g.Mn), "kN m", g.gov + " governs", null]];
        r.text = "<p>Elastic critical moment against buckle half-wavelength. The two minima are local and distortional buckling; DSM turns them into a moment capacity. DSM (AISI S100-16) is not EN 1993-1-3 and sits below the FE and test values (" + f(TEST) + " kN m tested).</p>";
        r.src = "Finite strip curves and DSM moments from the Buckling and DSM page (no distortional restraint between braces).";
      } else {
        r.status = g.Mn >= go.Mn ? "pass" : "caveat";
        r.line = "Distortional <b>" + f(g.D.M) + "</b> against " + f(go.D.M) + " kN m; DSM <b>" + f(g.Mn) + "</b> against " + f(go.Mn) + ".";
        r.chart = { type: "sig", ids: [o, mid] };
        r.tiles = [["Local, Mcr", f(g.L.M), "kN m", pc(g.L.M, go.L.M), g.L.M >= go.L.M], ["Distortional, Mcr", f(g.D.M), "kN m", pc(g.D.M, go.D.M), g.D.M >= go.D.M], ["DSM moment", f(g.Mn), "kN m", pc(g.Mn, go.Mn), g.Mn >= go.Mn ? true : "warn"]];
        r.text = g.Mn >= go.Mn ? "<p>The longer lips raise the distortional buckling moment, so the lighter section is at least as strong by DSM too. With braces at 400 mm: " + f(g.Mn400) + " against " + f(go.Mn400) + " kN m.</p>" :
          "<p>By DSM the optimised section is " + pc(g.Mn, go.Mn) + " below the original with no distortional restraint, but " + pc(g.Mn400, go.Mn400) + " with braces at 400 mm. The FE analyses govern; DSM (AISI S100-16) is not EN 1993-1-3.</p>";
        r.src = "Finite strip curves and DSM moments from the Buckling and DSM page; the dots mark the local and distortional minima.";
      }
    }
    if (cid === "manu") {
      if (isO) {
        r.status = "ref"; r.line = "Existing product: the section the others must match.";
      } else {
        r.status = "pending";
        r.line = sec.strip ? "Placeholder limits met: strip <b>" + f(sec.strip, 0) + " mm</b> against " + f(S[o].strip, 0) + " mm today. To confirm with the manufacturer." : "To check against the manufacturer's limits.";
      }
      if (sec.strip) {
        var list = ["z170_orig", "z170_lead", "z170_win", "z170_pso", "z170_opt"];
        r.chart = { type: "bars", groups: ["Developed strip width"], ylab: "Strip width (mm)", lo: 250, dp: 0,
          series: list.map(function (id) { return { name: S[id].short, color: id === mid ? "#2563eb" : "#9ca3af", v: [S[id].strip] }; }) };
        r.tiles = [["Strip width", f(sec.strip, 0), "mm", isO ? "" : pc(sec.strip, S[o].strip), true], ["Shortest flat", f(sec.minflat, 1), "mm", "≥ " + f(Math.max(4, 2 * sec.t), 1) + " mm", sec.minflat >= Math.max(4, 2 * sec.t)], ["Thickness", f(sec.t, 1), "mm", "stock gauge", true]];
      } else {
        r.chart = { type: "none", msg: "Strip widths for this family are not computed in these pages yet." };
        r.tiles = [["Thickness", f(sec.t, 1), "mm", "stock gauge", true], ["Depth", f(sec.h, 0), "mm"], ["Status", "pending", ""]];
      }
      r.text = "<p><b>Placeholder limits</b> until the manufacturer confirms them: strip at most 450 mm, stock thickness, inner radius at least t, shortest flat at least max(4 mm, 2t), lip at least 10 mm, at most 12 bends. Still to confirm: roll tooling, coil widths and forming tolerances.</p>";
      r.src = "Strip widths and flats from the section geometry used on the Section explorer page.";
    }
    if (cid === "test") {
      if (mid === "z170_orig") {
        r.status = "pass";
        r.line = "Tested: <b>" + f(TEST) + "</b> kN m (mean of four tests); FE " + f(M(mid, "+0.94")) + " kN m at +0.94t (" + pc(M(mid, "+0.94"), TEST) + "), " + f(MR(mid, "+0.94")) + " before the damping correction (" + pc(MR(mid, "+0.94"), TEST) + ").";
        r.chart = { type: "lines", keys: ["test", "o_094_5", "o_155"], ylab: "Moment (kN m)" };
        r.tiles = [["Test, mean of 4", f(TEST), "kN m"], ["FE, +0.94t", f(M(mid, "+0.94")), "kN m", pc(M(mid, "+0.94"), TEST), true], ["FE, +1.55t", f(M(mid, "+1.55")), "kN m", pc(M(mid, "+1.55"), TEST), true]];
        r.text = "<p>This is the validation behind every result on this page: the same FE model, set-up and steel reproduce the test of the original within 5 % at 0.94t: " + pc(M(mid, "+0.94"), TEST) + " with solver damping removed, " + pc(MR(mid, "+0.94"), TEST) + " from the raw peak.</p>";
        r.src = "Test curve digitised from Nguyen et al. (2017), Fig. 7(a): one of the four tests, peak 12.46 kN m; mean of the four 12.54. Moment = jack load × 0.224 m. FE curves at +0.94t and +1.55t.";
        r.status = "pass";
      } else {
        r.status = "next";
        var w = Math.min(lower(mid, "0.94"), lower(mid, "1.55"));
        r.line = "To test: FE predicts at least <b>" + f(w) + "</b> kN m (weaker of four). EN 1993-1-3 5.2 and Section 9: design assisted by testing.";
        if (m.fam === "UltraZED™2 170160") {
          r.chart = { type: "lines", keys: ["test", "o_094_5"], ylab: "Moment (kN m)", hlines: [[w, "FE prediction for this design, weaker of four", "#2563eb"]] };
        } else {
          r.chart = { type: "bars", groups: ["Weaker of four imperfections"], ylab: "FE peak moment (kN m)",
            series: [{ name: "Original", color: "#9ca3af", v: [Math.min(weaker(o, "0.94"), weaker(o, "1.55"))] }, { name: sec.short, color: "#2563eb", v: [w] }] };
        }
        r.tiles = [["FE prediction", f(w), "kN m"], ["Original, tested", m.fam === "UltraZED™2 170160" ? f(TEST) : "–", m.fam === "UltraZED™2 170160" ? "kN m" : ""], ["Status", "next step", ""]];
        r.text = "<p>Next, validate the optimised solution experimentally: full-scale four-point bending tests of this section and the original, side by side, in the same set-up as the original's tests; then design values and load–span tables for Hadley products.</p>";
        r.src = m.fam === "UltraZED™2 170160" ? "Test curve of the original (Nguyen et al. 2017) and its FE curve; line: FE prediction for this design." : "FE run record of the campaign.";
      }
    }
    if (cid === "verdict") {
      var V = VD[m.fam === "UltraZED™2 170160" ? "z170" : "none"];
      if (!V) {
        r.status = "pending"; r.line = "The EN 1993-1-3 screen of every section has not been run for this design space yet.";
        r.chart = { type: "none", msg: "The analytical against numerical comparison needs the EN 1993-1-3 screen of the whole design space, which has been run for UltraZED™2 170160 only." };
        r.tiles = [["Analytical pick", "not run", ""], ["Numerical pick", f(sec.weight, 3), "kg/m", pc(sec.weight, S[o].weight), true], ["Status", "pending", ""]];
        r.text = "<p>Open a UltraZED™2 170160 model under Model for the full comparison.</p>"; r.src = "";
      } else {
        var oW = S.z170_orig.weight, a = V.analytical, pw = S.z170_lead, gw = S.z170_win;
        r.status = "verdict";
        r.line = "Analytically <b>" + f(a.mass, 3) + "</b> kg/m, not confirmed in FE; numerically <b>" + f(pw.weight, 3) + "</b> kg/m (" + pc(pw.weight, oW) + "), holding at both sizes (about +2 % at 1.55t, which governs).";
        r.chart = { type: "html", html: verdictTable(V) };
        r.tiles = [["Analytical pick", f(a.mass, 3), "kg/m", pc(a.mass, oW) + ", not in FE", null], ["Numerical pick", f(pw.weight, 3), "kg/m", pc(pw.weight, oW) + ", holds", true], ["Lighter design", f(gw.weight, 3), "kg/m", pc(gw.weight, oW) + ", at the limit", "warn"]];
        r.text = "<p>The code screen and the FE model rank sections differently. The lightest section by EN 1993-1-3 has not been analysed, and its nearest analysed neighbour is weaker than the original in FE; the lighter h 175 reaches the limit in FE although its code estimate is below the original's. The lead design passes both. So the screen chooses what to analyse, FE confirms which designs pass, and full-scale tests come last. The lead is a lighter, more efficient structural profile today (" + f((1 - pw.weight / oW) * 100, 1) + " % less steel), a first step towards the project's target of weight reductions of 15–20 % compared with current solutions.</p>";
        r.src = "Analytical: EN 1993-1-3 effective section with distortional buckling, " + V.screen.n_total.toLocaleString("en-GB") + " sections screened, " + V.screen.n_limits.toLocaleString("en-GB") + " within the code limits (Section explorer). Numerical: FE run records (Parametric study and Optimisation pages).";
      }
    }
    r.pics = FIG[mid] || []; r.plug = PLUG[cid];
    return r;
  }
  function mx(a, p) { return Math.max(a, p[1]); }
  function verdictTable(V) {
    var o = "z170_orig", a = V.analytical, n = a.near;
    function w(id) { return weaker(id, "0.94") == null ? null : Math.min(weaker(id, "0.94"), weaker(id, "1.55")); }
    var cols = [
      { h: "UltraZED™2 170160 (tested original)", d: "h 170, b 69.1, c 15.0, t 1.6", m: S[o].weight, c: V.orig_McRd, f94: weaker(o, "0.94"), f155: weaker(o, "1.55"), m35: M(o, "+0.94_m3.5"), v: "Reference", cl: "" },
      { h: "Analytically (EN 1993-1-3)", d: a.label, m: a.mass, c: a.McRd, f94: null, f155: null, m35: null, v: "Lightest whose Mc,Rd ≥ the original's. Not analysed in FE; its neighbour " + n.label + " gives " + f(n.M094) + " kN m at +0.94t, below the original's " + f(M(o, "+0.94")) + ".", cl: "ana" },
      { h: "Numerically (Abaqus): Optimised_UltraZED™2 170160", d: V.lead.label, m: S.z170_lead.weight, c: V.lead.McRd, f94: lower("z170_lead", "0.94"), f155: lower("z170_lead", "1.55"), m35: M("z170_lead", "+0.94_m3.5"), v: "Holds at both sizes (+9.4 % and +1.9 %, desktop re-run), with the finer mesh at +0.94t and, at +1.55t, on 2 to 4 mm meshes (+1.1 % to +1.8 %, 14 Dec re-runs); cold work is still to run. Found by the particle swarm search that checks all four imperfections; the Gaussian-process search's designs at this weight are at the limit. The swarm's first pick, " + V.pso.label + ", is weaker than the original at 1.55t once solver damping is removed (" + f(weaker("z170_pso", "1.55")) + ").", cl: "num" },
      { h: "Numerically (Abaqus): lighter candidate", d: V.win.label, m: S.z170_win.weight, c: V.win.McRd, f94: lower("z170_win", "0.94"), f155: lower("z170_win", "1.55"), m35: M("z170_win", "+0.94_m3.5"), v: "Lighter, but at the limit at 1.55t: " + f(weaker("z170_win", "1.55")) + " on the cluster, " + f(RN.z170_win.loc["+1.55"]) + " in a desktop re-run (" + pc(RN.z170_win.loc["+1.55"], weaker(o, "1.55")) + "). Its code estimate alone would reject it.", cl: "num2" }
    ];
    function row(lab, fn) { return "<tr><th>" + lab + "</th>" + cols.map(function (c) { return "<td class=\"" + c.cl + "\">" + fn(c) + "</td>"; }).join("") + "</tr>"; }
    function cmp(v, ref) { return v == null ? '<span class="mut">not analysed</span>' : "<b>" + f(v) + "</b>" + (ref == null ? "" : ' <span class="' + (v >= ref ? "g" : "r") + '">' + (v >= ref ? "≥ " : "< ") + f(ref) + "</span>"); }
    return '<table class="vt"><thead><tr><th></th>' + cols.map(function (c) { return '<th class="' + c.cl + '">' + c.h + "<small>" + c.d + "</small></th>"; }).join("") + "</tr></thead><tbody>" +
      row("Weight (kg/m)", function (c) { return "<b>" + f(c.m, 3) + "</b>" + (c.cl ? ' <span class="g">' + pc(c.m, S[o].weight) + "</span>" : ""); }) +
      row("EN 1993-1-3 Mc,Rd (kN m)", function (c) { return cmp(c.c, c.cl ? V.orig_McRd : null); }) +
      row("FE, weaker of ±0.94t", function (c) { return cmp(c.f94, c.cl ? weaker(o, "0.94") : null); }) +
      row("FE, weaker of ±1.55t", function (c) { return cmp(c.f155, c.cl ? weaker(o, "1.55") : null); }) +
      row("FE, 3.5 mm mesh at +0.94t", function (c) { return c.m35t ? '<span class="mut">' + c.m35t + "</span>" : cmp(c.m35, c.cl ? M(o, "+0.94_m3.5") : null); }) +
      row("Verdict", function (c) { return '<span class="vv">' + c.v + "</span>"; }) + "</tbody></table>";
  }

  /* ---------- SVG helpers ---------- */
  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }
  function txt(parent, x, y, s, attrs) { var t = el("text", Object.assign({ x: x, y: y }, attrs || {}), parent); t.textContent = s; return t; }
  function niceStep(x) { var p = Math.pow(10, Math.floor(Math.log10(x))), r = x / p; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p; }
  var tip = $("tip");
  function showTip(e, html) { tip.innerHTML = html; tip.style.display = "block"; tip.style.left = (e.clientX + 12) + "px"; tip.style.top = (e.clientY + 12) + "px"; }
  function hideTip() { tip.style.display = "none"; }

  var hidden = {};
  function drawChart(box, ch) {
    box.innerHTML = ""; $("evLegend").innerHTML = "";
    var w = box.clientWidth, h = box.clientHeight;
    if (ch.type === "html") { box.innerHTML = '<div class="vtwrap">' + ch.html + "</div>"; return; }
    if (ch.type === "none") { box.innerHTML = '<div class="nopic" style="padding:30px 10px">' + ch.msg + "</div>"; return; }
    var svg = el("svg", { viewBox: "0 0 " + w + " " + h, xmlns: NS }, box);
    var m = { l: 60, r: 18, t: 14, b: 44 }, pw = w - m.l - m.r, ph = h - m.t - m.b;
    if (ch.type === "sig") {
      var cols = ch.ids.length > 1 ? [["#6b7280", "6 4"], ["#2563eb", ""]] : [["#2563eb", ""]];
      var dmax = 0; ch.ids.forEach(function (id) { dmax = Math.max(dmax, SG[id].L.M, SG[id].D.M, SG[id].My); });
      var ylim = dmax * 1.35, lx0 = Math.log10(10), lx1 = Math.log10(10000);
      var Xs = function (v) { return m.l + pw * (Math.log10(v) - lx0) / (lx1 - lx0); }, Ys = function (v) { return m.t + ph * (1 - v / ylim); };
      axes(svg, m, pw, ph, null, null, 0, ylim, null, Ys, null, "Elastic critical moment Mcr (kN m)");
      [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].forEach(function (v) {
        el("line", { x1: Xs(v), x2: Xs(v), y1: m.t, y2: m.t + ph, stroke: "#f3f4f6" }, svg);
        txt(svg, Xs(v), m.t + ph + 16, String(v), { "text-anchor": "middle", "font-size": 11, fill: "#6b7280" });
      });
      txt(svg, m.l + pw / 2, m.t + ph + 36, "Buckle half-wavelength (mm, log scale)", { "text-anchor": "middle", "font-size": 12, fill: "#374151" });
      var cl2 = el("clipPath", { id: "clipSg" }, svg); el("rect", { x: m.l, y: m.t, width: pw, height: ph }, cl2);
      var g2 = el("g", { "clip-path": "url(#clipSg)" }, svg);
      var allp = [];
      ch.ids.forEach(function (id, i) {
        var d = SG[id], c = cols[i], nm;
        nm = (i === 0 && ch.ids.length > 1 ? "Original" : S[id].short);
        el("line", { x1: m.l, x2: m.l + pw, y1: Ys(d.My), y2: Ys(d.My), stroke: c[0], "stroke-width": 1, "stroke-dasharray": "2 4" }, g2);
        txt(svg, m.l + pw - 4, Ys(d.My) - 4, "My " + nm.toLowerCase() + " " + f(d.My), { "text-anchor": "end", "font-size": 10.5, fill: c[0] });
        el("polyline", { points: d.Lh.map(function (L, j) { return Xs(L).toFixed(1) + "," + Ys(Math.min(d.M[j], ylim * 2)).toFixed(1); }).join(" "), fill: "none", stroke: c[0], "stroke-width": 2.4, "stroke-dasharray": c[1] }, g2);
        [["L", "local"], ["D", "distortional"]].forEach(function (q) {
          var mn = d[q[0]];
          el("circle", { cx: Xs(mn.L), cy: Ys(mn.M), r: 5, fill: c[0], stroke: "#fff", "stroke-width": 1.5 }, svg);
          txt(svg, Xs(mn.L), Ys(mn.M) + (i === 0 ? 18 : -10), q[1] + " " + f(mn.M), { "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: c[0] });
        });
        d.Lh.forEach(function (L, j) { allp.push({ x: L, y: d.M[j], nm: nm, c: c[0] }); });
      });
      var hv = el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent" }, svg);
      var dt = el("circle", { r: 4.5, fill: "none", stroke: "#111827", "stroke-width": 1.5, visibility: "hidden" }, svg);
      hv.addEventListener("mousemove", function (e) {
        var bb = svg.getBoundingClientRect(), sx = w / bb.width, px = (e.clientX - bb.left) * sx, py = (e.clientY - bb.top) * sx, best = null;
        allp.forEach(function (p) { if (p.y > ylim) return; var dd = Math.pow(Xs(p.x) - px, 2) + Math.pow(Ys(p.y) - py, 2); if (!best || dd < best.d) best = { d: dd, p: p }; });
        if (best && best.d < 900) { dt.setAttribute("cx", Xs(best.p.x)); dt.setAttribute("cy", Ys(best.p.y)); dt.setAttribute("visibility", "visible"); showTip(e, best.p.nm + "<br>" + f(best.p.x, 0) + " mm, <b>" + f(best.p.y) + " kN m</b>"); }
        else { dt.setAttribute("visibility", "hidden"); hideTip(); }
      });
      hv.addEventListener("mouseleave", function () { dt.setAttribute("visibility", "hidden"); hideTip(); });
      $("evLegend").innerHTML = ch.ids.map(function (id, i) { var c = cols[i]; return '<span class="it" style="cursor:default"><span class="sw' + (c[1] ? " dash" : "") + '" style="border-color:' + c[0] + '"></span>' + (i === 0 && ch.ids.length > 1 ? "Original" : S[id].short) + " · DSM " + f(SG[id].Mn) + " kN m</span>"; }).join("") +
        '<span class="it" style="cursor:default"><span class="sw" style="border-top:1px dotted #6b7280"></span>My, first yield</span>';
      return;
    }
    if (ch.type === "lines") {
      var keys = ch.keys.filter(function (k) { return !hidden[k]; });
      var xmax = ch.xmax || 0, ymax = 0;
      ch.keys.forEach(function (k) { CV[k].forEach(function (p) { if (!ch.xmax) xmax = Math.max(xmax, p[0]); if (!ch.xmax || p[0] <= ch.xmax) ymax = Math.max(ymax, p[1]); }); });
      (ch.hlines || []).forEach(function (l) { ymax = Math.max(ymax, l[0]); });
      xmax = Math.min(xmax, ch.xmax || 1e9); ymax *= 1.08;
      var X = function (v) { return m.l + pw * v / xmax; }, Y = function (v) { return m.t + ph * (1 - v / ymax); };
      axes(svg, m, pw, ph, 0, xmax, 0, ymax, X, Y, "Jack displacement (mm)", ch.ylab);
      var cl = el("clipPath", { id: "clipEv" }, svg); el("rect", { x: m.l, y: m.t, width: pw, height: ph }, cl);
      var g = el("g", { "clip-path": "url(#clipEv)" }, svg);
      (ch.hlines || []).forEach(function (l) {
        el("line", { x1: m.l, x2: m.l + pw, y1: Y(l[0]), y2: Y(l[0]), stroke: l[2], "stroke-width": 2, "stroke-dasharray": "8 5" }, g);
        txt(svg, m.l + pw - 6, Y(l[0]) - 6, l[1] + ": " + f(l[0]) + " kN m", { "text-anchor": "end", "font-size": 11.5, fill: l[2], "font-weight": 700 });
      });
      keys.forEach(function (k) {
        var st = CS[k], pts = CV[k].filter(function (p) { return p[0] <= xmax * 1.02; });
        el("polyline", { points: pts.map(function (p) { return X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(" "), fill: "none", stroke: st[1], "stroke-width": k === "test" ? 2 : 2.2, "stroke-dasharray": st[2], "stroke-linejoin": "round" }, g);
        var pk = pts.reduce(function (a, p) { return p[1] > a[1] ? p : a; }, [0, 0]);
        if (!ch.xmax) { el("circle", { cx: X(pk[0]), cy: Y(pk[1]), r: 3.5, fill: st[1] }, g); }
      });
      // hover: nearest point on any visible curve
      var hov = el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent" }, svg);
      var dot = el("circle", { r: 4.5, fill: "none", stroke: "#111827", "stroke-width": 1.5, visibility: "hidden" }, svg);
      hov.addEventListener("mousemove", function (e) {
        var bb = svg.getBoundingClientRect(), sx = w / bb.width, px = (e.clientX - bb.left) * sx, py = (e.clientY - bb.top) * sx, best = null;
        keys.forEach(function (k) { CV[k].forEach(function (p) { var d = Math.pow(X(p[0]) - px, 2) + Math.pow(Y(p[1]) - py, 2); if (!best || d < best.d) best = { d: d, k: k, p: p }; }); });
        if (best && best.d < 900) { dot.setAttribute("cx", X(best.p[0])); dot.setAttribute("cy", Y(best.p[1])); dot.setAttribute("visibility", "visible"); showTip(e, CS[best.k][0] + "<br>" + f(best.p[0], 1) + " mm, <b>" + f(best.p[1]) + " kN m</b>"); }
        else { dot.setAttribute("visibility", "hidden"); hideTip(); }
      });
      hov.addEventListener("mouseleave", function () { dot.setAttribute("visibility", "hidden"); hideTip(); });
      $("evLegend").innerHTML = ch.keys.map(function (k) {
        var st = CS[k], pk = CV[k].reduce(mx, 0);
        return '<span class="it' + (hidden[k] ? " off" : "") + '" data-k="' + k + '" title="Click to show or hide"><span class="sw' + (st[2] ? " dash" : "") + '" style="border-color:' + st[1] + '"></span>' + st[0] + (ch.xmax ? "" : " · raw peak " + f(pk)) + "</span>";
      }).join("");
      Array.prototype.forEach.call($("evLegend").children, function (it) { it.addEventListener("click", function () { var k = it.getAttribute("data-k"); hidden[k] = !hidden[k]; drawChart(box, ch); }); });
    } else {
      var lo = ch.lo != null ? ch.lo : null, hi = 0, vmin = 1e9;
      ch.series.forEach(function (s) { s.v.forEach(function (v) { if (v != null) { hi = Math.max(hi, v); vmin = Math.min(vmin, v); } }); });
      if (lo == null) lo = Math.max(0, Math.floor((vmin - (hi - vmin) * 1.2 - 0.5)));
      hi = hi + (hi - lo) * 0.12;
      var Yb = function (v) { return m.t + ph * (1 - (v - lo) / (hi - lo)); };
      axes(svg, m, pw, ph, null, null, lo, hi, null, Yb, null, ch.ylab);
      var gw = pw / ch.groups.length, ns = ch.series.length, bw = Math.min(64, gw * 0.62 / ns), gap = 8, dp = ch.dp == null ? 2 : ch.dp;
      ch.groups.forEach(function (gname, gi) {
        var x0 = m.l + gi * gw + (gw - (ns * bw + (ns - 1) * gap)) / 2;
        ch.series.forEach(function (s, si) {
          var v = s.v[gi], x = x0 + si * (bw + gap);
          if (v == null) { txt(svg, x + bw / 2, m.t + ph - 8, "not run", { "text-anchor": "middle", "font-size": 11, fill: "#9ca3af" }); return; }
          var y = Yb(v);
          var rct = el("rect", { x: x, y: y, width: bw, height: m.t + ph - y, rx: 3, fill: s.color }, svg);
          rct.addEventListener("mousemove", function (e) { showTip(e, s.name + "<br>" + gname + ": <b>" + f(v, dp) + "</b>"); });
          rct.addEventListener("mouseleave", hideTip);
          txt(svg, x + bw / 2, y - 6, f(v, dp), { "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: "#111827" });
        });
        txt(svg, m.l + gi * gw + gw / 2, m.t + ph + 18, gname, { "text-anchor": "middle", "font-size": 12, fill: "#374151" });
      });
      if (lo > 0) txt(svg, m.l + pw, m.t + ph + 36, "axis starts at " + lo, { "text-anchor": "end", "font-size": 10.5, fill: "#9ca3af" });
      $("evLegend").innerHTML = ch.series.map(function (s) { return '<span class="it" style="cursor:default"><span class="sw" style="border-color:' + s.color + ';border-top-width:8px;width:14px"></span>' + s.name + "</span>"; }).join("");
    }
  }
  function axes(svg, m, pw, ph, x0, x1, y0, y1, X, Y, xlab, ylab) {
    var ys = niceStep((y1 - y0) / 6);
    for (var g = Math.ceil(y0 / ys) * ys; g <= y1 + 1e-9; g += ys) {
      el("line", { x1: m.l, x2: m.l + pw, y1: Y(g), y2: Y(g), stroke: "#eef0f4" }, svg);
      txt(svg, m.l - 7, Y(g) + 4, f(g, ys < 1 ? 1 : 0), { "text-anchor": "end", "font-size": 11, fill: "#6b7280" });
    }
    if (X) {
      var xs = niceStep((x1 - x0) / 8);
      for (var q = 0; q <= x1 + 1e-9; q += xs) {
        el("line", { x1: X(q), x2: X(q), y1: m.t, y2: m.t + ph, stroke: "#f3f4f6" }, svg);
        txt(svg, X(q), m.t + ph + 16, f(q, xs < 1 ? 1 : 0), { "text-anchor": "middle", "font-size": 11, fill: "#6b7280" });
      }
      txt(svg, m.l + pw / 2, m.t + ph + 36, xlab, { "text-anchor": "middle", "font-size": 12, fill: "#374151" });
    }
    el("line", { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, stroke: "#9ca3af" }, svg);
    el("line", { x1: m.l, x2: m.l, y1: m.t, y2: m.t + ph, stroke: "#9ca3af" }, svg);
    txt(svg, 16, m.t + ph / 2, ylab, { "text-anchor": "middle", "font-size": 12, fill: "#374151", transform: "rotate(-90 16 " + (m.t + ph / 2) + ")" });
  }

  /* ---------- cross-section ---------- */
  function drawSection(mid) {
    var m = byId[mid], o = m.orig || null, box = $("secBox"); box.innerHTML = "";
    var w = box.clientWidth, h = box.clientHeight, svg = el("svg", { viewBox: "0 0 " + w + " " + h }, box);
    var list = o ? [[S[o], "#9ca3af", "6 4", 2], [S[mid], "#2563eb", "", 3]] : [[S[mid], "#2563eb", "", 3]];
    var xs = [], ys = [];
    list.forEach(function (a) { a[0].points.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var pad = 14, sc = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (y1 - y0)), ox = (w - (x1 - x0) * sc) / 2, oy = (h - (y1 - y0) * sc) / 2;
    list.forEach(function (a) {
      el("polyline", { points: a[0].points.map(function (p) { return (ox + (p[0] - x0) * sc).toFixed(1) + "," + (h - oy - (p[1] - y0) * sc).toFixed(1); }).join(" "), fill: "none", stroke: a[1], "stroke-width": a[3], "stroke-dasharray": a[2], "stroke-linejoin": "round" }, svg);
    });
    $("secLegend").innerHTML = list.map(function (a) { return '<span class="it"><span class="sw' + (a[2] ? " dash" : "") + '" style="border-color:' + a[1] + '"></span>' + a[0].short + "</span>"; }).join("");
    var s = S[mid], so = o ? S[o] : null;
    var rows = [["Depth h", "h", 0], ["Top flange b", "b1", 1], ["Top lip c", "c1", 1], ["Thickness t", "t", 2], ["Weight (kg/m)", "weight", 3]];
    $("dimTable").innerHTML = '<table class="ct"><thead><tr><th>mm</th>' + (so ? '<th class="n">Original</th>' : "") + '<th class="n">' + (so ? "Optimised" : s.short) + "</th>" + (so ? '<th class="n">Change</th>' : "") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr><td>" + r[0] + "</td>" + (so ? '<td class="n">' + f(so[r[1]], r[2]) + "</td>" : "") + '<td class="n"><b>' + f(s[r[1]], r[2]) + "</b></td>" + (so ? '<td class="n' + (r[1] === "weight" ? " good" : "") + '">' + pc(s[r[1]], so[r[1]]) + "</td>" : "") + "</tr>"; }).join("") + "</tbody></table>";
  }

  /* ---------- state and rendering ---------- */
  var state = { m: "z170_lead", c: 0 };
  function readHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, "")).split("/");
    if (byId[h[0]]) state.m = h[0];
    var ci = CHECKS.findIndex(function (c) { return c.id === h[1]; }); if (ci >= 0) state.c = ci;
  }
  function writeHash() { history.replaceState(null, "", "#" + state.m + "/" + CHECKS[state.c].id); }

  function render() {
    var m = byId[state.m], ck = CHECKS[state.c], all = CHECKS.map(function (c) { return evaluate(state.m, c.id); }), r = all[state.c];
    $("modelSel").value = state.m; $("checkSel").value = ck.id; $("posText").textContent = "Check " + (state.c + 1) + " of " + CHECKS.length;
    $("chkTitle").textContent = nm(state.m); $("chkTitle").parentNode.title = "Checks: " + nm(state.m);
    var n = { pass: 0, limit: 0, caveat: 0, pending: 0, fail: 0 }; all.forEach(function (x) { if (n[x.status] != null) n[x.status]++; });
    $("chkCount").textContent = m.kind === "orig" ? "reference section" : (n.fail ? n.fail + " not met · " : "") + n.pass + " passed · " + (n.limit ? n.limit + " at the limit · " : "") + (n.caveat ? n.caveat + " caveat · " : "") + n.pending + " pending";
    $("steps").innerHTML = CHECKS.map(function (c, i) {
      var x = all[i];
      return '<li data-i="' + i + '"' + (i === state.c ? ' class="sel"' : "") + '><span class="num ' + x.status + '">' + (i + 1) + '</span><div class="what"><div class="t">' + c.title + "<small>" + c.sub + '</small></div><div class="r">' + x.line + '</div></div><span class="badge ' + x.status + '">' + LABEL[x.status] + "</span></li>";
    }).join("");
    Array.prototype.forEach.call($("steps").children, function (li) { li.addEventListener("click", function () { state.c = +li.getAttribute("data-i"); go(); }); });
    $("evTitle").innerHTML = "Evidence <span class=\"lab\">" + ck.title + " · " + nm(state.m) + "</span>";
    $("evBadge").className = "badge " + r.status; $("evBadge").textContent = LABEL[r.status];
    $("evHint").textContent = r.chart.type === "lines" ? "Hover for values; click the legend to hide a curve" : "";
    /* a long model name: the hint gives way, so the title and the Export button stay whole */
    $("evTitle").title = ck.title + " · " + nm(state.m);
    if ($("evTitle").scrollWidth > $("evTitle").clientWidth + 1) $("evHint").textContent = "";
    $("evSrc").textContent = r.src || "";
    drawChart($("evChart"), r.chart);
    $("btnExport").style.visibility = (r.chart.type === "html" || r.chart.type === "none") ? "hidden" : "visible";
    $("resTitle").textContent = ck.title;
    $("tiles").innerHTML = r.tiles.map(function (t) {
      var sub = t[3] != null && t[3] !== "" ? '<div class="sub ' + (t[4] === true ? "good" : t[4] === false ? "bad" : t[4] === "warn" ? "warn" : "") + '">' + t[3] + "</div>" : '<div class="sub">&nbsp;</div>';
      return '<div class="tile"><div class="lab">' + t[0] + '</div><div class="val' + (String(t[1]).indexOf(" / ") >= 0 ? " pair" : "") + '">' + t[1] + (t[2] ? "<small>" + t[2] + "</small>" : "") + "</div>" + sub + "</div>";
    }).join("");
    $("resText").innerHTML = r.text;
    $("plugLine").innerHTML = r.plug ? "<b>With the Abaqus plug-in:</b> " + r.plug : "";
    // pictures
    renderPics(r, m);
    statusTable();
    $("kpis").innerHTML = (m.kind === "orig" ? '<span class="kchip"><b>' + f(S[state.m].weight, 3) + "</b> kg/m, tested</span>" :
      (n.fail ? '<span class="kchip bad">' + f((1 - S[state.m].weight / S[m.orig].weight) * 100, 1) + " % lighter, but weaker</span>" : '<span class="kchip good">' + f((1 - S[state.m].weight / S[m.orig].weight) * 100, 1) + " % lighter</span>")) +
      '<span class="kchip"><b>' + n.pass + "</b> passed · " + (n.limit ? "<b>" + n.limit + "</b> at the limit · " : "") + (n.caveat ? "<b>" + n.caveat + "</b> caveat · " : "") + "<b>" + n.pending + "</b> pending</span>";
    writeHash();
  }
  function renderPics(r, m) {
    Array.prototype.forEach.call($("picSeg").children, function (b) { b.classList.toggle("on", b.getAttribute("data-v") === picMode); });
    var list, html = "";
    if (picMode === "plug") {
      $("picHead").innerHTML = "Same outputs from the Abaqus plug-in <span class=\"lab\">" + CHECKS[state.c].title + "</span>";
      var keys = (PLUGFIRST[CHECKS[state.c].id] || []).concat(["menu", "mises"]);
      list = keys.map(function (k) { return PLUGPICS[k]; });
      html = '<div class="plugnote">Running the plug-in in Abaqus/CAE repeats this workflow with the same FE model and draws these charts, tables and contour plots. Screens from a trial campaign on a desktop PC (26 FE analyses); click a picture to browse all ' + PLUGORDER.length + ".</div>";
    } else {
      $("picHead").innerHTML = "Pictures from the FE model <span class=\"lab\">" + nm(state.m) + "</span>";
      list = r.pics;
    }
    $("pics").className = "pics" + (picMode === "plug" ? " plug" : "");
    $("pics").innerHTML = html + (list.length ? '<div class="thumbs">' + list.map(function (p) { return '<div class="pic" tabindex="0" role="button" aria-label="Enlarge: ' + p[1] + '" data-src="' + p[0] + '" data-cap="' + p[1] + '"><img src="' + p[0] + '" alt=""><div class="cap" title="' + p[1] + '">' + p[1] + "</div></div>"; }).join("") + "</div>" :
      '<div class="nopic">No pictures exported for this design yet: its FE output is kept on the computing cluster. UltraZED™2 170160 and its optimised sections have pictures; choose them under Model, or see what the Abaqus plug-in draws.</div>');
    Array.prototype.forEach.call($("pics").querySelectorAll(".pic"), function (p) {
      p.addEventListener("click", function () {
        var gal = picMode === "plug" ? PLUGORDER.map(function (k) { return PLUGPICS[k]; }) : list;
        var i = gal.findIndex(function (g) { return g[0] === p.getAttribute("data-src"); });
        openLb(gal, Math.max(0, i));
      });
      p.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); p.click(); } });
    });
  }
  var lb = { list: [], i: 0 };
  function openLb(list, i) { lb.list = list; lb.i = i; showLb(); $("lightbox").classList.add("on"); }
  function showLb() { var g = lb.list[lb.i]; $("lbImg").src = g[0]; $("lbCap").textContent = g[1] + (lb.list.length > 1 ? "  ·  " + (lb.i + 1) + " of " + lb.list.length + " (click or use the arrow keys for the next)" : ""); }
  function stepLb(d) { if (!lb.list.length) return; lb.i = (lb.i + d + lb.list.length) % lb.list.length; showLb(); }
  function statusTable() {
    var head = "<tr><th>Model</th>" + CHECKS.map(function (c, i) { return '<th title="' + (i + 1) + ". " + c.title + '">' + ["Imp.", "Mesh", "Cold", "Stiff", "FSM", "Mfg", "Test", "Final"][i] + "</th>"; }).join("") + "</tr>";
    var body = MODELS.map(function (m) {
      return '<tr' + (m.id === state.m ? ' class="sel"' : "") + "><td>" + m.row + "</td>" + CHECKS.map(function (c, i) {
        var x = evaluate(m.id, c.id);
        return '<td class="c' + (m.id === state.m && i === state.c ? " on" : "") + '" data-m="' + m.id + '" data-c="' + i + '" title="' + c.title + ": " + LABEL[x.status] + '"><span class="dot ' + x.status + '"></span></td>';
      }).join("") + "</tr>";
    }).join("");
    $("statusTable").innerHTML = '<table class="st"><colgroup><col style="width:172px"></colgroup><thead>' + head + "</thead><tbody>" + body + "</tbody></table>";
    Array.prototype.forEach.call($("statusTable").querySelectorAll("td.c"), function (td) { td.addEventListener("click", function () { state.m = td.getAttribute("data-m"); state.c = +td.getAttribute("data-c"); hidden = {}; go(true); }); });
  }
  function go(sec) { render(); if (sec !== false) drawSection(state.m); }

  /* ---------- inputs ---------- */
  $("modelSel").innerHTML = MODELS.map(function (m) { return '<option value="' + m.id + '">' + m.label + "</option>"; }).join("");
  $("checkSel").innerHTML = CHECKS.map(function (c, i) { return '<option value="' + c.id + '">' + (i + 1) + ". " + c.title + "</option>"; }).join("");
  $("modelSel").addEventListener("change", function () { state.m = this.value; hidden = {}; go(); });
  $("checkSel").addEventListener("change", function () { state.c = CHECKS.findIndex(function (c) { return c.id === $("checkSel").value; }); hidden = {}; go(false); });
  $("btnPrev").addEventListener("click", function () { state.c = Math.max(0, state.c - 1); hidden = {}; go(false); });
  $("btnNext").addEventListener("click", function () { state.c = Math.min(CHECKS.length - 1, state.c + 1); hidden = {}; go(false); });
  $("btnReset").addEventListener("click", function () { state = { m: "z170_lead", c: 0 }; hidden = {}; go(); });
  $("lightbox").addEventListener("click", function (e) { if (e.target === $("lbImg") && lb.list.length > 1) stepLb(1); else $("lightbox").classList.remove("on"); });
  Array.prototype.forEach.call($("picSeg").children, function (b) { b.addEventListener("click", function () { picMode = b.getAttribute("data-v"); render(); }); });
  document.addEventListener("keydown", function (e) {
    if (e.target.tagName === "SELECT") return;
    if (e.key === "Escape") $("lightbox").classList.remove("on");
    if ($("lightbox").classList.contains("on")) { if (e.key === "ArrowRight") stepLb(1); if (e.key === "ArrowLeft") stepLb(-1); if (/Arrow/.test(e.key)) e.preventDefault(); return; }
    if (e.target.closest && e.target.closest("#srcText")) return;   /* the arrow keys scroll the focused Sources list */
    if (e.key === "ArrowDown") { state.c = Math.min(CHECKS.length - 1, state.c + 1); hidden = {}; go(false); e.preventDefault(); }
    if (e.key === "ArrowUp") { state.c = Math.max(0, state.c - 1); hidden = {}; go(false); e.preventDefault(); }
  });
  $("btnExport").addEventListener("click", function () {
    var s = $("evChart").querySelector("svg"); if (!s) return;
    var blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + s.outerHTML], { type: "image/svg+xml" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "confirm-" + state.m + "-" + CHECKS[state.c].id + ".svg"; a.click();
  });
  $("srcText").innerHTML =
    '<p class="fn">UltraZED™2 170160 is modelled from the tested specimen Z-W170T1.6 (Nguyen et al. 2017, Table 2), with its measured dimensions and yield strength; UltraZED™2 145150 and 200250 from the specimens Z-W145T1.5 and Z-W200T2.5 of the same paper. Original target 11.99 kN m (0.94t) and 11.80 (1.55t), damping-corrected (uncorrected 12.01 / 11.80).</p>' +
    '<p>Nguyen VB, Pham CH, Cartwright B, English MA (2017). Design of new cold rolled purlins by experimental testing and Direct Strength Method. Thin-Walled Structures 118:105-112. <a href="https://doi.org/10.1016/j.tws.2017.05.011">doi:10.1016/j.tws.2017.05.011</a></p>' +
    "<p>Schafer BW, Peköz T (1998). Computational modeling of cold-formed steel: characterizing geometric imperfections and residual stresses. Journal of Constructional Steel Research 47(3):193-210. <a href=\"https://doi.org/10.1016/S0143-974X(98)00007-8\">doi:10.1016/S0143-974X(98)00007-8</a></p>" +
    "<p>Karren KW (1967). Corner properties of cold-formed steel shapes. Journal of the Structural Division (ASCE) 93(1):401-432.</p>" +
    "<p>AISI S100-16 (2016). North American Specification for the Design of Cold-Formed Steel Structural Members. American Iron and Steel Institute (Direct Strength Method).</p>" +
    "<p>EN 1993-1-3:2006. Eurocode 3, Part 1-3 (5.2; Section 9, design assisted by testing).</p>";

  readHash();
  window.addEventListener("resize", function () { fit(); go(); });
  fit(); requestAnimationFrame(function () { go(); });
})();
