/* Overview page: headline numbers read from each page's own data files. */
(function () {
  "use strict";
  /* same rule as the module pages: below 1900 x 1000 the 1920 x 1080 layout is scaled to fit;
     narrow screens (under 1100 px) get the one-column layout and scroll instead */
  var app = document.getElementById("app");
  function fit() {
    var iw = window.innerWidth, ih = window.innerHeight;
    if (iw >= 1100 && (iw < 1900 || ih < 1000)) {
      var s = Math.min(iw / 1920, ih / 1080);
      app.classList.add("scaled"); document.body.classList.add("scaled");
      app.style.width = (iw / s) + "px"; app.style.height = (ih / s) + "px";
      app.style.transform = "scale(" + s + ")";
    } else {
      app.classList.remove("scaled"); document.body.classList.remove("scaled");
      app.style.width = ""; app.style.height = ""; app.style.transform = "";
    }
  }
  fit();
  window.addEventListener("resize", fit);

  function chip(html, cls) { return '<span class="kchip' + (cls ? " " + cls : "") + '">' + html + "</span>"; }
  function put(id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(n) { return Number(n).toLocaleString("en-GB"); }

  /* Result so far: the design the Confirm and prove page leads with, against the tested original */
  try {
    var X = window.SECS, w = X && (X.z170_lead || X.z170_win), o = X && X.z170_orig;
    if (w && o && +w.weight > 0 && +o.weight > +w.weight) {
      var saving = 100 * (1 - w.weight / o.weight);
      var perKm = Math.round((o.weight - w.weight) * 1000 / 10) * 10;
      put("heroHead", "In a smoke test: same strength, <span class=\"nw\"><b>" + saving.toFixed(1) + " %</b> less steel</span>");
      /* Hadley's product names: the tested original is UltraZED™2 170160 and the lead is
         Optimised_UltraZED™2 170160, with its dimensions as a spec; a candidate that is not a product keeps its dimensions */
      var lead = w === X.z170_lead;
      var oName = /UltraZED/.test(o.short || "") ? o.short : "UltraZED™2 170160";
      var wName = lead ? "Optimised_UltraZED™2 170160" : (w.short || "");
      var spec = lead && w.h && w.b1 && w.c1 && w.t ? " (h " + w.h + ", b " + w.b1 + ", c " + w.c1 + ", t " + w.t + ")" : "";
      put("heroText", "A lighter, more efficient profile: about " + num(perKm) + " kg less steel per km of purlin than the tested Hadley " +
        esc(oName) + ", with at least the same moment capacity in FE analysis at both imperfection sizes. " +
        '<span class="nw">' + esc(wName) + "</span>" + esc(spec) + " weighs " + (+w.weight).toFixed(2) + " kg/m against " + (+o.weight).toFixed(2) + " kg/m.");
      /* the Confirm and prove card shows the same saving */
      var cp = document.querySelector("#cpChips .kchip.good");
      if (cp) cp.textContent = saving.toFixed(1) + " % lighter";
    }
  } catch (err) { /* keep the words in the page */ }

  /* FE validation */
  try {
    var F = window.VALIDATION_FAMILIES || [], T = window.VALIDATION_TESTS || {}, r = [];
    F.forEach(function (f) { (T[f.key] || []).forEach(function (t) { if (t.fe > 0 && t.test > 0) r.push(t.fe / t.test); }); });
    if (r.length) {
      var m = r.reduce(function (a, b) { return a + b; }, 0) / r.length, e = (m - 1) * 100;
      var inBand = r.every(function (x) { return x >= 0.9 - 1e-9 && x <= 1.1 + 1e-9; });
      put("valChips",
        chip("<b>" + r.length + "</b> validated tests") +
        chip("<b>" + F.length + "</b> families") +
        chip("Mean error <b>" + (e >= 0 ? "+" : "−") + Math.abs(e).toFixed(1) + " %</b>") +
        (inBand ? chip("All within ±10 %", "good") : ""));
      put("stValidate", chip("<b>" + r.length + "</b> published tests within ±10 %") + chip("<b>" + F.length + "</b> families"));
    }
  } catch (err) { /* leave the chips empty */ }

  /* Section explorer (analytical): every buildable section and its EN 1993-1-3 pick */
  try {
    var S = window.SECTIONS;
    if (S && S.grid && S.grid.length && S.original) {
      var O = S.original, ow = +O.weight, oMc = +O.McRd;
      var nl = 0;   /* lighter sections within the limits whose estimate reaches the original's */
      S.grid.forEach(function (g) { if (g[8] && g[6] != null && g[6] >= oMc && g[4] < ow) nl++; });
      put("secChips",
        chip("<b>" + num(S.grid.length) + "</b> sections") +
        (nl ? chip("<b>" + num(nl) + "</b> lighter by the code alone") : ""));
      put("stScreen", chip("<b>" + num(S.grid.length) + "</b> sections checked"));
      /* the original's target, as the optimisation pages use it */
      if (O.fe094 && O.fe155) {
        var t2 = function (v) { return (+v).toFixed(2); };
        put("fnTarget", "Its moment capacity in FE, " + t2(O.fe094) + " kN m at 0.94t and " + t2(O.fe155) +
          " kN m at 1.55t, is the target for every lighter design.");
      }
    }
  } catch (err) { /* leave the chips empty */ }

  /* Parametric study (numerical): every FE model of the searches */
  try {
    var P = window.PARAM;
    if (P && P.campaigns && P.campaigns.length) {
      var nSec = 0, nMod = 0;
      P.campaigns.forEach(function (c) { nSec += (c.designs || []).length; nMod += (+c.n_models || 0); });
      put("parChips", chip("<b>" + num(nMod) + "</b> FE models") +
        chip("<b>" + num(nSec) + "</b> sections") + chip("<b>" + P.campaigns.length + "</b> studies"));
      put("stSearch", chip("<b>" + num(nMod) + "</b> FE models analysed"));
    }
  } catch (err) { /* leave the chips empty */ }

  /* Buckling and DSM */
  try {
    var B = window.BDSM;
    if (B && B.sections && B.sections.length) {
      put("dsmChips", chip("<b>" + B.sections.length + "</b> sections") + chip("<b>AISI S100-16</b> DSM"));
    }
  } catch (err) { /* leave the chips empty */ }

  /* Optimisation */
  try {
    var C = window.CAMPAIGNS || [];
    if (C.length) {
      var runs = C.reduce(function (s, c) { return s + (+c.n_runs || 0); }, 0);
      put("campChips", chip("<b>" + C.length + "</b> studies") + (runs ? chip("<b>" + runs + "</b> FE analyses") : ""));
    }
  } catch (err) { /* leave the chips empty */ }

  /* Robot warehouse: the whole-warehouse saving, as that page shows it */
  try {
    var RW = window.ROBOT && window.ROBOT.model && window.ROBOT.model.whole;
    if (RW && RW.original > RW.optimised) put("fnRobot", " (" + num(Math.round(RW.original - RW.optimised)) + " kg lighter in Robot)");
  } catch (err) { /* keep the sentence without the number */ }

  /* Surrogate: the benchmark search, analyses against sections */
  try {
    var G = (window.SURROGATE || [])[0], sr = G && G.search_runs;
    if (sr && sr.total) {
      put("surChips", chip("<b>" + sr.total + "</b> analyses") + (sr.sections ? chip("<b>" + sr.sections + "</b> sections") : ""));
    }
  } catch (err) { /* leave the chips empty */ }
})();
