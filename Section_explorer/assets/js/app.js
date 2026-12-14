/* Section explorer: page logic. Data: window.SECTIONS (data/sections.js). */
(function () {
  "use strict";
  var P = window.PLOT, D = window.SECTIONS, M = D.meta, FX = M.fixed;
  var $ = function (id) { return document.getElementById(id); };
  var f = function (v, d) { return v == null || !isFinite(v) ? "n/a" : (+v).toFixed(d); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  /* ---------- data ---------- */
  var ROWS = D.grid.map(function (r) {
    return { h: r[0], b1: r[1], c1: r[2], t: r[3], w: r[4], My: r[5], Mc: r[6], chi: r[7], ok: !!r[8],
      fails: r[9].map(function (i) { return D.checks[i]; }), strip: r[10], minflat: r[11] };
  });
  var key = function (h, b1, c1, t) { return h + "|" + b1 + "|" + c1 + "|" + (+t).toFixed(1); };
  var BY = {}; ROWS.forEach(function (r) { r.key = key(r.h, r.b1, r.c1, r.t); BY[r.key] = r; });
  var O = D.original;
  var ORIG = { orig: true, name: O.name, h: O.h, b1: O.b1, b2: O.b2, c1: O.c1, c2: O.c2, t: O.t, w: O.weight, My: O.My, Mc: O.McRd,
    chi: O.chi_d, ok: true, fails: [], strip: O.strip, minflat: O.minflat };
  var FE = {}; D.fe.forEach(function (d) { FE[key(d.h, d.b1, d.c1, d.t)] = d; });
  var EXTRA = D.fe_extra || [];
  EXTRA.forEach(function (d) { FE[key(d.h, d.b1, d.c1, d.t)] = d; });
  var ALLFE = D.fe.concat(EXTRA);
  var ORIG_FE = { "0.94": O.fe094, "1.55": O.fe155 };

  function full(r) {
    return { h: r.h, b1: r.b1, c1: r.c1, t: r.t, b2: r.orig ? r.b2 : +(r.b1 - M.b2_offset).toFixed(2), c2: r.orig ? r.c2 : +(r.c1 - M.c2_offset).toFixed(2),
      ri: FX.ri, lip: FX.lip_angle, A: FX.A, D: FX.D, ret: FX.return_dy };
  }
  /* FE judgement, the same rule as the Section optimisation page: at each imperfection size a design
     passes when the weaker of its + and - results is at least the original's */
  function feState(d) {
    if (!d) return null;
    if (d.status) return d.status;
    if (d.worst4 != null) return d.pass_both ? "pass" : "weak";
    /* one rule on every page: holds when more than 1 % above the target at each size, weaker when more
       than 1 % below at either, at the limit otherwise (the band covers the scatter between repeat runs) */
    var m = function (v, t) { return v / t - 1; };
    var ma = d.full094 ? m(d.w094, ORIG_FE["0.94"]) : null, mb = d.full155 ? m(d.w155, ORIG_FE["1.55"]) : null;
    if ((ma !== null && ma < -0.01) || (mb !== null && mb < -0.01)) return "weak";
    if (ma === null || mb === null) return "part";
    if (ma > 0.01 && mb > 0.01) return "pass";
    return "tie";
  }
  var FE_TEXT = { pass: "Holds: more than 1 % above the original with 0.94t and with 1.55t", weak: "Weaker: more than 1 % below the original",
    part: "Not analysed with both imperfection sizes", pending: "FE checks pending", tie: "At the limit: within 1 % of the original" };

  var pct = function (v, ref) { return 100 * (v / ref - 1); };
  function lighterTxt(w) {
    var p = pct(w, ORIG.w);
    if (Math.abs(p) < 0.05) return '<span class="heavier">same as original</span>';
    return p < 0 ? '<span class="lighter">' + f(-p, 1) + " % lighter</span>" : '<span class="heavier">' + f(p, 1) + " % heavier</span>";
  }

  var BEST = ROWS.filter(function (r) { return r.ok && r.Mc != null && r.Mc >= ORIG.Mc; }).sort(function (a, b) { return a.w - b.w; });
  var LIGHTER = BEST.filter(function (r) { return r.w < ORIG.w; });
  var NOK = ROWS.filter(function (r) { return r.ok; }).length;
  /* analytical pick: lightest section within the limits whose estimate is at least the original's.
     optimised design: lightest FE-analysed section at least as strong as the original with 0.94t and 1.55t */
  var AW = BEST[0];
  var lightestPass = function (list) { return list.filter(function (d) { return feState(d) === "pass"; }).sort(function (a, b) { return a.weight - b.weight; })[0]; };
  var LEAD = EXTRA.filter(function (d) { return d.lead && d.status === "pass"; })[0];
  var NWD = LEAD || lightestPass(ALLFE), GPD = lightestPass(D.fe);
  var NW = NWD ? BY[key(NWD.h, NWD.b1, NWD.c1, NWD.t)] : null;
  var GPW = GPD && GPD !== NWD ? BY[key(GPD.h, GPD.b1, GPD.c1, GPD.t)] : null;
  var TIED = EXTRA.filter(function (d) { return d.status === "tie" && (!NWD || d.weight < NWD.weight); }).sort(function (a, b) { return a.weight - b.weight; })[0];
  var PCD = TIED || EXTRA.filter(function (d) { return d.status === "pending" && (!NWD || d.weight < NWD.weight); }).sort(function (a, b) { return a.weight - b.weight; })[0];
  if (TIED) GPW = null;
  var PC = PCD ? BY[key(PCD.h, PCD.b1, PCD.c1, PCD.t)] : null;
  var ALT = GPW || PC;

  var state = { sel: ORIG, colour: "t", overlay: true, showFe: true };

  /* ---------- screen fit: scale the 1920 x 1080 canvas on smaller windows ---------- */
  var app = $("app");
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
  fit();

  /* ---------- header ---------- */
  $("kpis").innerHTML =
    '<span class="kchip"><b>' + ROWS.length.toLocaleString("en-GB") + "</b> sections</span>" +
    '<span class="kchip good">' + LIGHTER.length + " lighter, estimate &#8805; original</span>";

  /* ---------- inputs ---------- */
  function setRange(id, r) { var e = $(id); e.min = r[0]; e.max = r[1]; e.step = r[2]; }
  setRange("inH", M.ranges.h); setRange("inB", M.ranges.b1); setRange("inC", M.ranges.c1);
  $("segT").innerHTML = M.gauges.map(function (g) { return '<button data-t="' + g + '">' + g.toFixed(1) + "</button>"; }).join("");
  var snap = function (v, r) { return Math.min(r[1], Math.max(r[0], r[0] + Math.round((v - r[0]) / r[2]) * r[2])); };
  function fromInputs() {
    var on = document.querySelector("#segT button.on");
    var r = BY[key(+$("inH").value, +$("inB").value, +$("inC").value, on ? +on.dataset.t : 1.6)];
    if (r) select(r);
  }
  ["inH", "inB", "inC"].forEach(function (id) { $(id).addEventListener("input", fromInputs); });
  document.querySelectorAll("#segT button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#segT button").forEach(function (x) { x.classList.toggle("on", x === b); });
      fromInputs();
    });
  });
  $("btnOrig").addEventListener("click", function () { select(ORIG); });
  $("btnBest").addEventListener("click", function () { select(AW); });
  $("btnFeWin").addEventListener("click", function () { if (NW) select(NW); });
  $("btnGpWin").addEventListener("click", function () { if (ALT) select(ALT); });
  if (!ALT) $("btnGpWin").style.display = "none"; else $("btnGpWin").textContent = GPW ? "Surrogate route" : TIED ? "At the limit" : "Candidate";
  $("chkOverlay").addEventListener("change", function () { state.overlay = this.checked; renderSection(); });
  $("chkFe").addEventListener("change", function () { state.showFe = this.checked; renderScatter(); });
  document.querySelectorAll("#segColour button").forEach(function (b) {
    b.addEventListener("click", function () {
      state.colour = b.dataset.c;
      document.querySelectorAll("#segColour button").forEach(function (x) { x.classList.toggle("on", x === b); });
      renderScatter();
    });
  });

  function syncInputs(r) {
    $("inH").value = snap(r.h, M.ranges.h); $("inB").value = snap(r.b1, M.ranges.b1); $("inC").value = snap(r.c1, M.ranges.c1);
    $("valH").textContent = f(r.h, r.orig ? 1 : 0) + " mm";
    $("valB").textContent = f(r.b1, r.orig ? 2 : 0) + " mm";
    $("valC").textContent = f(r.c1, r.orig ? 2 : 0) + " mm";
    document.querySelectorAll("#segT button").forEach(function (x) { x.classList.toggle("on", Math.abs(+x.dataset.t - r.t) < 1e-6); });
    var s = full(r);
    $("derived").innerHTML = r.orig
      ? "Original section UltraZED&#8482;2 170160, as tested (specimen Z-W170T1.6, Nguyen et al. 2017). Bottom flange b2 = " + f(s.b2, 2) + " mm, bottom lip c2 = " + f(s.c2, 2) + " mm. Moving a slider snaps to the design space."
      : "Bottom flange b2 = b1 &#8722; " + f(M.b2_offset, 2) + " = " + f(s.b2, 2) + " mm, bottom lip c2 = c1 &#8722; " + f(M.c2_offset, 2) + " = " + f(s.c2, 2) +
        " mm (same offsets as the original). Web stiffeners, bend radius, lip angle and steel stay as in the validated model.";
    $("btnOrig").classList.toggle("on", !!r.orig);
    $("btnBest").classList.toggle("on", r === AW);
    $("btnFeWin").classList.toggle("on", r === NW);
    $("btnGpWin").classList.toggle("on", !!ALT && r === ALT);
  }

  /* ---------- drawing helpers ---------- */
  function drawBox(id, draw) {
    var box = $(id); box.innerHTML = "";
    var W = Math.max(200, Math.floor(box.clientWidth)), H = Math.max(140, Math.floor(box.clientHeight));
    var host = document.createElement("div"); host.className = "svgbox"; box.appendChild(host);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); host.appendChild(svg);
    return draw(svg, W, H);
  }
  function kvRows(rows, cls) {
    return '<div class="kv">' + rows.map(function (r) {
      return '<div class="k' + (cls || "") + '" title="' + esc(r[0]) + '">' + r[0] + '</div><div class="v' + (cls || "") + '">' + r[1] + "</div>";
    }).join("") + "</div>";
  }

  /* ---------- left: cross-section ---------- */
  function renderSection() {
    var r = state.sel, s = full(r);
    drawBox("secBox", function (svg, W, H) { P.sectionSvg(svg, W, H, s, state.overlay && !r.orig ? full(ORIG) : null); });
    var a = [["Depth h", f(s.h, 1) + " mm"], ["Flanges b1 / b2", f(s.b1, 1) + " / " + f(s.b2, 1) + " mm"], ["Lips c1 / c2", f(s.c1, 1) + " / " + f(s.c2, 1) + " mm"]];
    var b = [["Thickness t", f(s.t, 2) + " mm"], ["Inner radius ri", f(FX.ri, 1) + " mm"], ["Lip angle", f(FX.lip_angle, 0) + "&#176; from vertical"]];
    $("secDims").innerHTML = kvRows(a) + kvRows(b);
    $("secStiff").innerHTML = kvRows([["Stiffener depth A, out of the web plane", f(FX.A, 1) + " mm"], ["Stiffener height D, from flange outer face", f(FX.D, 1) + " mm"]], " st");
    $("secNote").innerHTML = "mm; h and b out-to-out. Steel f<sub>y</sub> " + f(FX.fy, 0) + " MPa, E " + f(FX.E / 1000, 0) + " GPa (measured values, as in the validated FE model).";
  }

  /* ---------- middle: scatter ---------- */
  var SC = null;
  function renderScatter() {
    var pts = ROWS.filter(function (r) { return r.Mc != null; }).map(function (r) { return { x: r.w, y: r.Mc, ok: r.ok, t: r.t, row: r }; });
    var fe = state.showFe ? ALLFE.map(function (d) {
      var r = BY[key(d.h, d.b1, d.c1, d.t)];
      return r ? { x: r.w, y: r.Mc, state: feState(d), row: r, d: d } : null;
    }).filter(Boolean) : [];
    var sel = state.sel;
    drawBox("scBox", function (svg, W, H) {
      var wins = [{ x: AW.w, y: AW.Mc, label: "Analytical pick", color: "#2563eb" }];
      if (NW) wins.push({ x: NW.w, y: NW.Mc, label: "Optimised_UltraZED\u21222 170160", color: "#15803d" });
      if (GPW) wins.push({ x: GPW.w, y: GPW.Mc, label: "Surrogate route", color: "#0f766e" });
      else if (PC) wins.push({ x: PC.w, y: PC.Mc, label: TIED ? "Lighter, at the limit" : "Candidate, checks pending", color: "#b45309" });
      SC = P.scatter(svg, W, H, { points: pts, fe: fe, wins: wins, colour: state.colour, ref: { x: ORIG.w, y: ORIG.Mc }, sel: sel.orig ? null : { x: sel.w, y: sel.Mc } });
      SC.svg = svg;
    });
    $("scTitle").innerHTML = "All " + ROWS.length.toLocaleString("en-GB") + " sections: weight against moment estimate";
    var L = [];
    if (state.colour === "check") {
      L.push('<span><i style="background:rgba(37,99,235,0.55)"></i>within the EN 1993-1-3 limits</span>');
      L.push('<span><i style="border:1px solid #9ca3af;background:#fff"></i>outside a code limit (kept, flagged for design assisted by testing)</span>');
    } else {
      M.gauges.forEach(function (g) { L.push('<span><i style="background:' + P.TCOL[String(g)] + '"></i>t = ' + g.toFixed(1) + " mm</span>"); });
      L.push('<span><i style="border:1px solid #9ca3af;background:#fff"></i>hollow: outside a code limit (kept, flagged)</span>');
    }
    L.push('<span><i style="background:#111827"></i>original</span>');
    L.push('<span><i class="sq dia" style="background:#fff;box-shadow:inset 0 0 0 2px #111827"></i>analytical pick / optimised design</span>');
    if (state.showFe) {
      L.push('<span><i class="sq dia" style="background:' + P.FECOL.pass + '"></i>FE: holds (more than 1 % above the original)</span>');
      L.push('<span><i class="sq dia" style="background:' + P.FECOL.tie + '"></i>FE: at the limit (within 1 %)</span>');
      L.push('<span><i class="sq dia" style="background:' + P.FECOL.weak + '"></i>FE: weaker</span>');
      L.push('<span><i class="sq dia" style="background:' + P.FECOL.part + '"></i>FE: one imperfection size only</span>');
    }
    $("legend").innerHTML = L.join("");
  }
  function nearest(evt) {
    if (!SC) return null;
    var b = SC.svg.getBoundingClientRect(), s = b.width / SC.svg.viewBox.baseVal.width;
    var x = (evt.clientX - b.left) / s, y = (evt.clientY - b.top) / s, best = null, d = 100;
    SC.fe.forEach(function (p) { var dd = (p.px - x) * (p.px - x) + (p.py - y) * (p.py - y); if (dd < d) { d = dd; best = p; } });
    if (!best) SC.pts.forEach(function (p) { var dd = (p.px - x) * (p.px - x) + (p.py - y) * (p.py - y); if (dd < d) { d = dd; best = p; } });
    var dr = (SC.ref.px - x) * (SC.ref.px - x) + (SC.ref.py - y) * (SC.ref.py - y);
    if (dr < 64 && (!best || dr <= d)) return { orig: true };
    return best;
  }
  function rowTip(r, d) {
    var s = "<b>" + (r === NW ? "Optimised_UltraZED&#8482;2 170160<br>" : "") + "h " + r.h + ", b1 " + r.b1 + ", c1 " + r.c1 + ", t " + r.t.toFixed(1) + "</b><br>" + f(r.w, 3) + " kg/m (" +
      (r.w < ORIG.w ? f(-pct(r.w, ORIG.w), 1) + " % lighter" : f(pct(r.w, ORIG.w), 1) + " % heavier") + ")<br>M<sub>c,Rd</sub> estimate " + f(r.Mc, 2) + " kN m<br>" +
      (r.ok ? "Within the EN 1993-1-3 limits" : "Outside: " + r.fails.join(", "));
    if (d && d.status === "pending") s += "<br>FE checks pending";
    else if (d && d.worst4 != null) s += "<br>FE: weakest of the four imperfection cases " + f(d.worst4, 2) + " kN m<br>" + FE_TEXT[feState(d)];
    else if (d) s += "<br>FE (weaker of &#177;): " + (d.w094 != null ? f(d.w094, 2) : "n/a") + " kN m at 0.94t, " + (d.full155 ? f(d.w155, 2) + " kN m at 1.55t" : "1.55t not analysed") + "<br>" + FE_TEXT[feState(d)];
    return s;
  }
  var scBox = $("scBox");
  scBox.addEventListener("mousemove", function (e) {
    var p = nearest(e);
    if (!p) { P.hideTip(); scBox.style.cursor = ""; return; }
    scBox.style.cursor = "pointer";
    if (p.orig) P.showTip(e, "<b>UltraZED&#8482;2 170160 (original)</b><br>" + f(ORIG.w, 3) + " kg/m<br>M<sub>c,Rd</sub> estimate " + f(ORIG.Mc, 2) + " kN m");
    else P.showTip(e, rowTip(p.row, p.d || FE[p.row.key]));
  });
  scBox.addEventListener("mouseleave", function () { P.hideTip(); });
  scBox.addEventListener("click", function (e) { var p = nearest(e); if (p) select(p.orig ? ORIG : p.row); });
  $("btnSvg").addEventListener("click", function () { if (SC) P.exportSvg(SC.svg, "section-explorer-weight-vs-moment.svg"); });

  /* ---------- middle: lightest sections ---------- */
  function feCell(d) {
    if (!d) return '<span class="fe-none">not analysed</span>';
    if (d.status === "pending") return '<span class="fe-part">checks pending</span>';
    if (d.worst4 != null) return '<span class="fe-pass">' + f(d.worst4, 2) + " kN m (weakest of four)</span>";
    var st = feState(d), cls = st === "pass" ? "fe-pass" : st === "weak" ? "fe-weak" : st === "tie" ? "fe-tie" : "fe-part";
    return '<span class="' + cls + '">' + f(d.w094, 2) + " / " + (d.full155 ? f(d.w155, 2) : "&#8211;") + " kN m</span>";
  }
  var NBEST = 8;
  function renderBest() {
    var list = BEST.slice(0, NBEST);
    var html = '<tr data-k="orig"' + (state.sel.orig ? ' class="sel"' : "") + '><td class="muted">Orig.</td><td>' + f(ORIG.h, 0) + "</td><td>" + f(ORIG.b1, 2) + "</td><td>" + f(ORIG.c1, 2) +
      "</td><td>" + f(ORIG.t, 1) + "</td><td>" + f(ORIG.w, 3) + '</td><td class="muted">&#8211;</td><td>' + f(ORIG.Mc, 2) + " kN m</td><td>" +
      '<span class="muted">' + f(ORIG_FE["0.94"], 2) + " / " + f(ORIG_FE["1.55"], 2) + " kN m</span></td></tr>";
    html += list.map(function (r, i) {
      return '<tr data-k="' + r.key + '"' + (state.sel === r ? ' class="sel"' : "") + "><td>" + (i + 1) + "</td><td>" + r.h + "</td><td>" + r.b1 + "</td><td>" + r.c1 + "</td><td>" + r.t.toFixed(1) +
        "</td><td>" + f(r.w, 3) + "</td><td>" + lighterTxt(r.w) + "</td><td>" + f(r.Mc, 2) + " kN m</td><td>" + feCell(FE[r.key]) + "</td></tr>";
    }).join("");
    $("bestTable").querySelector("tbody").innerHTML = html;
    $("bestTable").querySelectorAll("tbody tr").forEach(function (tr) {
      tr.addEventListener("click", function () { select(tr.dataset.k === "orig" ? ORIG : BY[tr.dataset.k]); });
    });
    $("bestNote").textContent = "Ranked by the code estimate only; " + LIGHTER.length + " sections qualify";
  }

  /* ---------- right: results, checks, FE, sources ---------- */
  function renderResult() {
    var r = state.sel;
    $("resTitle").innerHTML = "Selected section: <span class=\"selname\">" + (r.orig ? "UltraZED&#8482;2 170160 (original)" : r === NW ? "Optimised_UltraZED&#8482;2 170160" : "h " + r.h + ", b1 " + r.b1 + ", c1 " + r.c1 + ", t " + r.t.toFixed(1)) + "</span>";
    var dM = pct(r.Mc, ORIG.Mc);
    var T = [
      ["Weight", f(r.w, 3), "kg/m", r.orig ? '<span class="muted">reference</span>' : lighterTxt(r.w)],
      ["M<sub>c,Rd</sub> estimate", f(r.Mc, 2), "kN m", r.orig ? '<span class="muted">reference</span>' : (dM >= 0 ? '<span class="lighter">+' : '<span class="fe-weak">&#8722;') + f(Math.abs(dM), 1) + " % vs original</span>"],
      ["Elastic M<sub>y</sub>", f(r.My, 2), "kN m", '<span class="muted">f<sub>y</sub> &#215; W<sub>el</sub>, gross</span>'],
      ["Reduction <span style=\"text-transform:none\">&#967;</span><sub>d</sub>", f(r.chi, 3), "", '<span class="muted">1.0 = no reduction</span>']
    ];
    $("tiles").innerHTML = T.map(function (t) {
      return '<div class="tile"><div class="lab">' + t[0] + '</div><div class="val">' + t[1] + (t[2] ? "<small>" + t[2] + "</small>" : "") + '</div><div class="dl">' + t[3] + "</div></div>";
    }).join("");
    $("ratioTxt").innerHTML = "original " + f(ORIG.Mc, 2) + " vs " + f(O.test, 2) + " kN m, ratio " + f(ORIG.Mc / O.test, 2);
  }

  function renderChecks() {
    var r = state.sel, s = full(r), t = s.t, E = FX.E, fy = FX.fy;
    var row = function (name, val, lim, ok) {
      return '<tr><td class="k" title="' + esc(name.replace(/<[^>]+>/g, "")) + '">' + name + '</td><td class="v">' + val + '</td><td class="v muted">' + lim + '</td><td class="r"><span class="badge ' + (ok ? "ok" : "bad") + '">' + (ok ? "pass" : "fail") + "</span></td></tr>";
    };
    var rmax = 0.04 * t * E / fy, lipTo = 90 + FX.lip_angle;
    var h = '<colgroup><col><col style="width:84px"><col style="width:84px"><col style="width:52px"></colgroup>' +
      '<tr class="grp"><td colspan="4">EN 1993-1-3 applicability limits</td></tr>' +
      row("Flange width b1/t", f(s.b1 / t, 1), "&#8804; 60", s.b1 / t <= 60 + 1e-9) +
      row("Flange width b2/t", f(s.b2 / t, 1), "&#8804; 60", s.b2 / t <= 60 + 1e-9) +
      row("Lip c1/t, c2/t", f(s.c1 / t, 1) + ", " + f(s.c2 / t, 1), "&#8804; 50", Math.max(s.c1, s.c2) / t <= 50) +
      row("Lip to flange c1/b1", f(s.c1 / s.b1, 3), "0.2 to 0.6", s.c1 / s.b1 >= 0.2 - 1e-9 && s.c1 / s.b1 <= 0.6) +
      row("Lip to flange c2/b2", f(s.c2 / s.b2, 3), "0.2 to 0.6", s.c2 / s.b2 >= 0.2 - 1e-9 && s.c2 / s.b2 <= 0.6) +
      row("Web depth h/t", f(s.h / t, 0), "&#8804; 500", s.h / t <= 500) +
      row("Lip angle to flange", f(lipTo, 0) + "&#176;", "45&#176; to 135&#176;", lipTo >= 45 && lipTo <= 135) +
      row("Inner radius ri", f(FX.ri, 1) + " mm", "&#8804; " + f(rmax, 1) + " mm", FX.ri <= rmax) +
      '<tr class="grp"><td colspan="4">Manufacturing <span class="badge ph">provisional limits</span></td></tr>' +
      row("Strip width (developed)", f(r.strip, 1) + " mm", "&#8804; 450 mm", r.strip <= 450) +
      row("Stock thickness", f(t, 1) + " mm", "stock list", true) +
      row("Inner radius ri / t", f(FX.ri / t, 2), "&#8805; 1.0", FX.ri / t >= 1 - 1e-9) +
      row("Shortest flat", f(r.minflat, 1) + " mm", "&#8805; " + f(Math.max(4, 2 * t), 1) + " mm", r.minflat >= Math.max(4, 2 * t) - 1e-9) +
      row("Shortest lip", f(Math.min(s.c1, s.c2), 1) + " mm", "&#8805; 10 mm", Math.min(s.c1, s.c2) >= 10) +
      row("Bends", "8", "&#8804; 12", true);
    $("chkTable").innerHTML = h;
    $("chkFoot").innerHTML = (r.ok ? '<span class="badge ok">Kept for FE</span> ' : '<span class="badge bad">Outside a limit</span> ') +
      "Manufacturing limits are provisional until agreed with Hadley.";
  }

  function renderFe() {
    var r = state.sel, d = r.orig ? null : FE[r.key], H;
    if (r.orig) {
      H = kvRows([
        ["Measured in the test (Nguyen et al. 2017)", f(O.test, 2) + " kN m"],
        ["Target, weaker of &#177;0.94t *", f(ORIG_FE["0.94"], 2) + " kN m"],
        ["Target, weaker of &#177;1.55t *", f(ORIG_FE["1.55"], 2) + " kN m"]
      ]) + '<div class="fe-verdict muted">The original sets the strength every other design must reach.</div>' +
        '<div class="small muted" style="margin-top:3px">* Original target, damping-corrected (uncorrected ' + f(O.fe094_raw, 2) + " / " + f(O.fe155_raw, 2) + " kN m).</div>";
    } else if (d && d.status === "pending") {
      H = kvRows([["Found by", d.route], ["Status", "Finer-mesh check pending"]]) + '<div class="fe-verdict fe-part">' + FE_TEXT.pending + "</div>";
    } else if (d && d.worst4 != null) {
      H = kvRows([
        ["FE, weakest of the four imperfection cases", f(d.worst4, 2) + " kN m <span class=\"muted\">(target " + f(Math.min(ORIG_FE["0.94"], ORIG_FE["1.55"]), 2) + ")</span>"],
        ["Finer 3.5 mm mesh", f(d.mesh35, 2) + " kN m"],
        ["Found by", d.route]
      ]) + '<div class="fe-verdict fe-pass">' + FE_TEXT.pass + "</div>";
    } else if (d) {
      var st = feState(d);
      H = kvRows([
        ["FE, weaker of &#177;0.94t", f(d.w094, 2) + " kN m <span class=\"muted\">(target " + f(ORIG_FE["0.94"], 2) + ")</span>"],
        ["FE, weaker of &#177;1.55t", (d.full155 ? f(d.w155, 2) + " kN m" : "not analysed") + " <span class=\"muted\">(target " + f(ORIG_FE["1.55"], 2) + ")</span>"],
        ["FE / M<sub>c,Rd</sub> estimate at 0.94t", f(d.w094 / r.Mc, 2)]
      ].concat(d.w155_local != null ? [["Desktop re-run at 1.55t", f(d.w155_local, 2) + " kN m"]] : [])
       .concat(d.mesh35 != null ? [["Finer 3.5 mm mesh, +0.94t", f(d.mesh35, 2) + " kN m"]] : [])
       .concat(d.route ? [["Found by", d.route]] : [])) + '<div class="fe-verdict ' + (st === "pass" ? "fe-pass" : st === "weak" ? "fe-weak" : st === "tie" ? "fe-tie" : "fe-part") + '">' + FE_TEXT[st] + "</div>";
    } else {
      H = '<div class="muted">Not analysed with FE. ' + D.fe.length + " sections of this design space were analysed in the UltraZED&#8482;2 170160 Gaussian-process search (Optimisation page); the diamonds on the chart mark them.</div>";
    }
    $("feBox").innerHTML = H + '<div class="small muted" style="margin-top:5px">Abaqus GMNIA shell model as validated; each imperfection size applied + and &#8722;.</div>';
  }

  function renderSources() {
    $("srcBox").innerHTML =
      '<div class="ref"><span class="rt">EN 1993-1-3:2006</span> <span class="ra">Eurocode 3, Part 1-3. Limits: 5.1, 5.2, Table 5.1; resistance: 5.5 and 6.1.4.</span></div>' +
      '<div class="ref"><span class="rt">Original section and test</span> <span class="ra">UltraZED&#8482;2 170160, modelled from the measured dimensions and yield strength of tested specimen Z-W170T1.6 (Nguyen et al. 2017, Table 2). Nguyen VB, Pham CH, Cartwright B, English MA (2017). Design of new cold rolled purlins by experimental testing and Direct Strength Method. <i>Thin-Walled Structures</i> 118:105&#8211;112.</span> <a href="https://doi.org/10.1016/j.tws.2017.05.011" target="_blank" rel="noopener">doi:10.1016/j.tws.2017.05.011</a></div>' +
      '<div class="ref"><span class="rt">Imperfection sizes</span> <span class="ra">Schafer BW, Pek&#246;z T (1998). Computational modeling of cold-formed steel: characterizing geometric imperfections and residual stresses. <i>J. Constructional Steel Research</i> 47(3):193&#8211;210.</span></div>';
  }

  /* ---------- analytical pick vs optimised design ---------- */
  var dimTxt = function (r) { return "h " + r.h + ", b1 " + r.b1 + ", c1 " + r.c1 + ", t " + r.t.toFixed(1); };
  function renderCompare() {
    var a = AW, ad = FE[a.key];
    var aFe = ad ? "FE: " + FE_TEXT[feState(ad)].toLowerCase() : "FE: not analysed";
    var col = function (w, colour, lab, r, l1, l2) {
      return '<div class="cmpcol" data-w="' + w + '"><div class="lab"><i style="background:' + colour + '"></i>' + lab + "</div>" +
        '<span class="nm">' + (r === NW ? "Optimised_UltraZED&#8482;2 170160" : dimTxt(r)) + '</span><div class="big">' + f(r.w, 3) + "<small>kg/m</small> " + lighterTxt(r.w) + "</div>" +
        '<div class="ln">' + l1 + '</div><div class="ln muted">' + l2 + "</div></div>";
    };
    var mc = function (r) { var d = pct(r.Mc, ORIG.Mc); return "M<sub>c,Rd</sub> " + f(r.Mc, 2) + " kN m (" + (d < 0 ? "&#8722;" : "+") + f(Math.abs(d), 1) + " %)"; };
    var html = col("a", "#2563eb", "Analytical pick, EN 1993-1-3", a, "M<sub>c,Rd</sub> " + f(a.Mc, 2) + " kN m (original " + f(ORIG.Mc, 2) + ")", aFe);
    var fromGp = NWD && D.fe.indexOf(NWD) >= 0;
    var tgt = "(target " + f(ORIG_FE["0.94"], 2) + " / " + f(ORIG_FE["1.55"], 2) + ")";
    var feLine = function (d) { return d.worst4 != null ? "FE " + f(d.worst4, 2) + " kN m, weakest of four (target " + f(Math.min(ORIG_FE["0.94"], ORIG_FE["1.55"]), 2) + ")" : "FE " + f(d.w094, 2) + " / " + f(d.w155, 2) + " kN m " + tgt; };
    if (NW) html += col("n", "#15803d", "Optimised design, Abaqus FE", NW, feLine(NWD),
      mc(NW) + (NWD.mesh35 ? "; 3.5 mm mesh " + f(NWD.mesh35, 2) + " kN m" : "") + (fromGp ? "; surrogate, 66 FE runs" : ""));
    if (GPW) html += col("g", "#0f766e", "Surrogate route, fewer FE runs", GPW, feLine(GPD), mc(GPW) + "; found in 66 FE runs");
    else if (PC && TIED) html += col("g", "#b45309", "Lighter, at the limit at 1.55t", PC,
      "FE " + f(PCD.w094, 2) + " / " + f(PCD.w155, 2) + " kN m" + (PCD.w155_local != null ? " (desktop " + f(PCD.w155_local, 2) + ")" : ""), mc(PC) + (PCD.mesh35 ? "; 3.5 mm mesh " + f(PCD.mesh35, 2) : ""));
    else if (PC) html += col("g", "#b45309", "Candidate, FE checks pending", PC, "Particle swarm search; mesh check pending", mc(PC));
    var same = D.fe.filter(function (d) { return Math.abs(d.t - a.t) < 1e-6; });
    var samePass = same.filter(function (d) { return feState(d) === "pass"; }).length;
    var msg = '<b class="k">EN 1993-1-3 narrows the pool; the AI-informed search chooses what to analyse; FE confirms.</b>';
    if (NW && NW.Mc < ORIG.Mc) msg += (GPW ? "Both FE designs have estimates" : "The estimate of Optimised_UltraZED&#8482;2 170160 is") + " below the original&#8217;s, so a ranking by EN 1993-1-3 alone would have missed " + (GPW ? "them. " : "it. ");
    if (NW && NW.Mc >= ORIG.Mc) { var rk = BEST.indexOf(NW); msg += "The estimate of Optimised_UltraZED&#8482;2 170160 is above the original&#8217;s, but by weight EN 1993-1-3 ranks it only " + (rk + 1) + "th of the sections whose estimate reaches the original&#8217;s. "; }
    var GPT = NWD ? D.fe.filter(function (d) { return feState(d) === "tie" && Math.abs(d.weight - NWD.weight) < 0.002; })[0] : null;
    if (GPT) msg += "The surrogate&#8217;s design at the same weight (" + dimTxt(BY[key(GPT.h, GPT.b1, GPT.c1, GPT.t)]) + ") is at the limit. ";
    if (TIED) msg += "The lighter design is at the limit at 1.55t (within 1 %), so it is shown but not chosen. ";
    else if (PC && !GPW) msg += "A lighter candidate from the particle swarm search is waiting for its finer-mesh check. ";
    if (!ad) msg += "The analytical pick has not been analysed with FE. ";
    if (NWD && NWD.route && GPW) msg += "Optimised_UltraZED&#8482;2 170160 came from the particle swarm benchmark with the four-case check; the surrogate&#8217;s route is heavier but needed fewer FE runs. ";
    msg += "Manufacturing-aware structural optimisation starts here: all " + ROWS.length.toLocaleString("en-GB") + " sections stay in the pool; the " + (ROWS.length - NOK).toLocaleString("en-GB") + " outside the code limits are flagged for design assisted by testing.";
    html += '<div class="cmpmsg">' + msg + "</div>";
    $("cmpBox").innerHTML = html;
    var pick = { a: AW, n: NW, g: ALT };
    $("cmpBox").querySelectorAll(".cmpcol").forEach(function (c) {
      c.classList.toggle("sel", state.sel === pick[c.dataset.w]);
      c.addEventListener("click", function () { select(pick[c.dataset.w]); });
    });
  }

  /* ---------- selection ---------- */
  function select(r) {
    if (!r) return;
    state.sel = r;
    syncInputs(r); renderSection(); renderResult(); renderChecks(); renderFe(); renderCompare(); renderBest(); renderScatter();
  }

  renderSources();
  select(ORIG);
  var rt = null;
  window.addEventListener("resize", function () { fit(); clearTimeout(rt); rt = setTimeout(function () { renderSection(); renderScatter(); }, 120); });
  document.addEventListener("keydown", function (e) {
    if (e.target && /input|select/i.test(e.target.tagName) && e.target.type !== "checkbox") return;
    if (e.key === "Escape") select(ORIG);
  });
})();
