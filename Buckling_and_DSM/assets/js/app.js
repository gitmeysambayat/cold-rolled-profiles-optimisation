/* Buckling and DSM explorer: page logic. Data: window.BDSM (data/sections.js). Works from file://. */
(function () {
  "use strict";
  var D = window.BDSM, P = window.PLOT;
  function $(id) { return document.getElementById(id); }
  var COL = { main: "#2563eb", cmp: "#7c3aed", L: "#0891b2", D: "#db2777", G: "#64748b", O: "#e2e8f0", brace: "#16a34a" };
  var GROUPS = D.groups, SECS = D.sections;
  var byId = {}; SECS.forEach(function (s) { byId[s.id] = s; });
  function groupOf(id) { return GROUPS.filter(function (g) { return g.id === id; })[0]; }
  function inGroup(gid) { return SECS.filter(function (s) { return s.group === gid; }); }

  var state = { g: GROUPS[0].id, s: SECS[0].id, c: "", Lm: 0, fy: null, sel: null, pure: true };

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

  /* ---------- number formatting ---------- */
  function f(v, n) { if (v == null || !isFinite(v)) return "–"; return Number(v).toFixed(n == null ? 2 : n); }
  function pct(a, b) { return (a / b - 1) * 100; }
  function sgn(v, n) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(n == null ? 1 : n) + " %"; }

  /* ---------- DSM, AISI S100-16 flexure, laterally braced member (Mne = My) ---------- */
  function interpLog(L, V, x) {
    for (var i = 0; i < L.length - 1; i++) {
      if (x >= L[i] && x <= L[i + 1]) {
        var t = Math.log(x / L[i]) / Math.log(L[i + 1] / L[i]);
        return Math.exp(Math.log(V[i]) + t * (Math.log(V[i + 1]) - Math.log(V[i])));
      }
    }
    return null;
  }
  function dsm(sec, fy, Lm) {
    var Sx = Math.min(sec.props.Sx_top, sec.props.Sx_bot);
    var My = Sx * fy / 1e6, Mne = My;
    var Mcrl = sec.crit.L.M, LcrL = sec.crit.L.L;
    var Mcrd = sec.crit.D.M, LcrD = sec.crit.D.L, braced = false;
    if (Lm > 0 && Lm < LcrD) { Mcrd = interpLog(sec.Lh, sec.M, Lm); LcrD = Lm; braced = true; }
    var lamL = Math.sqrt(Mne / Mcrl), Mnl = lamL <= 0.776 ? Mne : (1 - 0.15 * Math.pow(Mcrl / Mne, 0.4)) * Math.pow(Mcrl / Mne, 0.4) * Mne;
    var lamD = Math.sqrt(My / Mcrd), Mnd = lamD <= 0.673 ? My : (1 - 0.22 * Math.pow(Mcrd / My, 0.5)) * Math.pow(Mcrd / My, 0.5) * My;
    var gov = Mnd < Mnl ? "distortional" : (Mnl < My * (1 - 1e-9) ? "local" : "yielding");
    var Mn = Math.min(Mnl, Mnd);
    return { My: My, Mne: Mne, Mcrl: Mcrl, LcrL: LcrL, Mcrd: Mcrd, LcrD: LcrD, braced: braced, lamL: lamL, Mnl: Mnl,
      lamD: lamD, Mnd: Mnd, Mn: Mn, gov: gov, phiMn: 0.9 * Mn, Mn_ASD: Mn / 1.67, Sx: Sx };
  }

  /* ---------- inputs ---------- */
  function opt(sel, value, text) { var o = document.createElement("option"); o.value = value; o.textContent = text; sel.appendChild(o); }
  function secLabel(s) {
    if (s.role === "original") return s.name + " (tested original)";
    /* one rule on every page: holds = more than 1 % above the original at both sizes, within 1 % = at the limit */
    var o = (window.BDSM.sections || []).filter(function (x) { return x.group === s.group && x.role === "original"; })[0];
    var atLimit = o && o.fe && s.fe && ["0.94", "1.55"].some(function (k) { return s.fe[k] <= o.fe[k] * 1.01; });
    var lab = { lead: "Optimised, lead design", holds: "Candidate, lighter, at the limit", gp: "Candidate, Gaussian-process pick, at the limit", both: atLimit ? "Candidate, at the limit" : "Optimised, holds at both sizes" }[s.role];
    if (s.name !== s.spec) return s.name + ", " + lab.replace(/^(Optimised|Candidate), /, "");   /* product-style name */
    return lab + ": " + s.name;
  }
  function fillGroups() {
    var g = $("grpSel"); g.innerHTML = "";
    GROUPS.forEach(function (x) { opt(g, x.id, x.name + (x.status === "provisional" ? " (provisional)" : x.status === "none" ? " (no lighter section)" : "")); });
  }
  function fillSections() {
    var s = $("secSel"); s.innerHTML = "";
    inGroup(state.g).forEach(function (x) { opt(s, x.id, secLabel(x)); });
    s.value = state.s;
    var c = $("cmpSel"); c.innerHTML = ""; opt(c, "", "None");
    SECS.forEach(function (x) { if (x.id !== state.s) opt(c, x.id, x.role === "original" ? x.name + " (tested original)" : (x.name !== x.spec ? x.name : "Candidate from " + groupOf(x.group).name + ": " + x.name)); });
    c.value = state.c;
  }
  function defaultCompare(s) {
    var grp = inGroup(s.group);
    if (s.role === "original") { var o = grp.filter(function (x) { return x.role === "lead" || x.role === "both"; })[0]; return o ? o.id : ""; }
    return grp.filter(function (x) { return x.role === "original"; })[0].id;
  }
  function setSection(id, keepCmp) {
    var s = byId[id]; state.s = id; state.g = s.group;
    if (!keepCmp) state.c = defaultCompare(s);
    if (state.c === id) state.c = "";
    state.fy = s.fy; state.sel = null;
    $("grpSel").value = state.g; fillSections();
    $("fyRange").value = state.fy;
    render();
  }
  function bind() {
    $("grpSel").addEventListener("change", function () { setSection(inGroup(this.value)[0].id); });
    $("secSel").addEventListener("change", function () { setSection(this.value); });
    $("cmpSel").addEventListener("change", function () { state.c = this.value; render(); });
    $("lmRange").addEventListener("input", function () { state.Lm = +this.value; render(); });
    $("fyRange").addEventListener("input", function () { state.fy = +this.value; render(); });
    $("btnReset").addEventListener("click", function () { state.Lm = 0; $("lmRange").value = 0; setSection(state.s, true); });
    function step(d) { var i = SECS.indexOf(byId[state.s]); setSection(SECS[(i + d + SECS.length) % SECS.length].id); }
    $("btnPrev").addEventListener("click", function () { step(-1); });
    $("btnNext").addEventListener("click", function () { step(1); });
    document.addEventListener("keydown", function (e) {
      if (e.target && /select|input/i.test(e.target.tagName)) return;
      if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1);
    });
    $("btnPure").addEventListener("click", function () { state.pure = !state.pure; this.classList.toggle("on", state.pure); renderSignature(); });
    $("btnExport").addEventListener("click", function () { var svg = $("sigBox").querySelector("svg"); if (svg) P.exportSvg(svg, "signature-curve.svg"); });
    var rt; window.addEventListener("resize", function () { fit(); clearTimeout(rt); rt = setTimeout(render, 80); });
  }

  /* ---------- header chips ---------- */
  function renderKpis() {
    $("kpis").innerHTML = '<span class="kchip"><b>' + SECS.length + "</b> sections</span>" +
      '<span class="kchip" title="AISI S100-16 Direct Strength Method, not EN 1993-1-3"><b>AISI S100-16</b> DSM</span>';
  }

  /* ---------- left column ---------- */
  function kv(rows) {
    return '<div class="kv">' + rows.map(function (r) { return '<div class="k' + (r[2] ? " st" : "") + '" title="' + r[0].replace(/<[^>]+>/g, "") + '">' + r[0] + '</div><div class="v' + (r[2] ? " st" : "") + '">' + r[1] + "</div>"; }).join("") + "</div>";
  }
  function renderLeft(s, c) {
    var d = s.dims, g = groupOf(s.group);
    $("secTitle").textContent = s.name;
    P.sectionSvg($("secBox"), s, c ? { overlay: c, overlayColor: COL.cmp } : null);
    $("secDims").innerHTML = kv([["Height h", f(d.h, 1)], ["Thickness t", f(d.t, 2)], ["Inside radius", f(d.ri, 2)]]) +
      kv([["Top flange b", f(d.b1, 1)], ["Bottom flange b", f(d.b2, 1)], ["Top lip c", f(d.c1, 1)], ["Bottom lip c", f(d.c2, 1)]]);
    $("secStiff").innerHTML = '<div class="sub">Web stiffeners (two, one near each flange)</div>' +
      '<div class="dims">' + kv([["depth, out of the web plane", f(d.A, 1), 1]]) + kv([["height, along the web", f(d.D, 1), 1]]) + "</div>";
    var p = s.props, r = dsm(s, state.fy, state.Lm);
    $("propRows").innerHTML = kv([["Area A (mm²)", f(p.A, 0)], ["Weight (kg/m)", f(s.weight, 3)], ["I<sub>x</sub> (10⁶ mm⁴)", f(p.Ixx / 1e6, 3)],
      ["Developed width (mm)", f(p.devw, 1)]]) +
      kv([["W top (10³ mm³)", f(p.Sx_top / 1e3, 2)], ["W bottom (10³ mm³)", f(p.Sx_bot / 1e3, 2)], ["J (mm⁴)", f(p.J, 0)],
      ["First yield M<sub>y</sub> (kN m)", f(r.My, 2)]]);
    var gl = inGroup(s.group), i = SECS.indexOf(s);
    $("posText").textContent = (i + 1) + " / " + SECS.length;
    $("roleNote").textContent = s.roleText + (s.saving != null ? ". " + s.saving.toFixed(1) + " % lighter than the original." : ".") + (s.note ? " " + s.note : "");
    var lmv = $("lmVal"); lmv.textContent = state.Lm > 0 ? state.Lm + " mm" : "none"; lmv.classList.toggle("off", !(state.Lm > 0));
    var fv = $("fyVal"); fv.textContent = state.fy + " MPa"; fv.title = "Measured value for this campaign: " + g.fy + " MPa";
    fv.classList.toggle("off", false);
  }

  /* ---------- signature curve ---------- */
  var sigGeom = null;
  function renderSignature() {
    var s = byId[state.s], c = state.c ? byId[state.c] : null, r = dsm(s, state.fy, state.Lm);
    var rc = c ? dsm(c, state.fy * (c.group === s.group ? 1 : c.fy / s.fy), state.Lm) : null;
    var xmin = 10, xmax = 10000;
    /* Plotted as Mcr / My (each section divided by its own first-yield moment), so 1.0 = first yield. */
    var ky = 1 / r.My, kc = c ? 1 / rc.My : 1;
    function nz(V, k) { return V.map(function (v) { return v == null ? v : v * k; }); }
    /* Fit the whole curve: the top covers every point beyond the local minimum (incl. the humps), and the
       x axis starts where the curve has come down into view. Pure modes rise without limit, so they leave the top. */
    function peakAfter(sec, Lmin, k) { var mx = 0; for (var i = 0; i < sec.Lh.length; i++) if (sec.Lh[i] >= Lmin && isFinite(sec.M[i])) mx = Math.max(mx, sec.M[i] * k); return mx; }
    var top = peakAfter(s, r.LcrL, ky); if (c) top = Math.max(top, peakAfter(c, rc.LcrL, kc));
    var ymax = Math.max(2, Math.ceil(top * 1.08 * 2) / 2);
    function enters(sec, k) { for (var i = 0; i < sec.Lh.length; i++) if (sec.M[i] * k <= ymax) return sec.Lh[i]; return 10; }
    var Lin = enters(s, ky); if (c) Lin = Math.min(Lin, enters(c, kc));
    var NICE = [10, 15, 20, 25, 30, 40, 50]; xmin = 10; NICE.forEach(function (v) { if (v <= Lin * 0.9) xmin = v; });
    var series = [];
    if (state.pure) {
      ["G", "D", "L"].forEach(function (k) { if (s.pure[k]) series.push({ L: s.Lh, V: nz(s.pure[k], ky), color: COL[k], width: 1.5, dash: "5 4", op: 0.9 }); });
    }
    if (c) series.push({ L: c.Lh, V: nz(c.M, kc), color: COL.cmp, width: 2.2, op: 0.95 });
    series.push({ L: s.Lh, V: nz(s.M, ky), color: COL.main, width: 2.8 });
    var marks = [
      { L: r.LcrL, V: r.Mcrl * ky, color: COL.L, label: "Local " + f(r.Mcrl * ky, 2) + " (" + f(r.Mcrl, 2) + " kN m)", dy: -10 },
      { L: s.crit.D.L, V: s.crit.D.M * ky, color: COL.D, shape: "diamond", label: "Distortional " + f(s.crit.D.M * ky, 2) + " (" + f(s.crit.D.M, 2) + " kN m)", dy: 18, dx: -8, anchor: "end" }
    ];
    if (r.braced) marks.push({ L: r.LcrD, V: r.Mcrd * ky, color: COL.brace, shape: "square", label: "At brace " + f(r.Mcrd * ky, 2) + " (" + f(r.Mcrd, 2) + " kN m)", dx: -9, dy: -10, anchor: "end" });
    if (c) {
      marks.push({ L: rc.LcrL, V: rc.Mcrl * kc, color: COL.cmp });
      marks.push({ L: c.crit.D.L, V: c.crit.D.M * kc, color: COL.cmp, shape: "diamond" });
      if (rc.braced) marks.push({ L: rc.LcrD, V: rc.Mcrd * kc, color: COL.cmp, shape: "square" });
    }
    var vl = [];
    if (state.Lm > 0) vl.push({ L: state.Lm, color: COL.brace, dash: "6 4", label: "Brace spacing Lₘ = " + state.Lm + " mm" });
    if (state.sel != null) vl.push({ L: s.Lh[state.sel], color: "#111827", width: 1, dash: "2 3" });
    sigGeom = P.signatureSvg($("sigBox"), {
      xmin: xmin, xmax: xmax, ymax: ymax, ylabel: "Mcr / My (1.0 = first yield)", series: series, marks: marks, vlines: vl, L: s.Lh,
      hlines: [{ V: 1, color: "#6b7280", dash: "2 4", label: "First yield, My = " + f(r.My, 2) + " kN m" }],
      onHover: function (i) {
        var pp = s.part[i];
        var h = "<b>L = " + f(s.Lh[i], 0) + " mm</b><br>M<sub>cr</sub> = " + f(s.M[i], 2) + " kN m (" + f(s.M[i] / r.My, 2) + " M<sub>y</sub>)" +
          "<br>Global " + f(pp[0], 0) + " %, distortional " + f(pp[1], 0) + " %, local " + f(pp[2], 0) + " %, other " + f(pp[3], 0) + " %";
        if (c) { var mc = interpLog(c.Lh, c.M, s.Lh[i]); if (mc) h += '<br><span style="color:#c4b5fd">Compared: ' + f(mc, 2) + " kN m (" + f(mc * kc, 2) + " M<sub>y</sub>)</span>"; }
        return h + '<br><span style="color:#9ca3af">Click to show the buckled shape</span>';
      },
      onClick: function (i) { state.sel = i; renderSignature(); renderModes(); }
    });
    P.participationSvg($("partBox"), { L: s.Lh, P: s.part, xmin: xmin, xmax: xmax, colors: COL, selL: state.sel != null ? s.Lh[state.sel] : null });
    var leg = [
      '<span class="it"><span class="sw" style="border-color:' + COL.main + '"></span>' + "This section</span>"
    ];
    if (c) leg.push('<span class="it"><span class="sw" style="border-color:' + COL.cmp + '"></span>Compared: ' + c.name + "</span>");
    if (state.pure) leg.push('<span class="it"><span class="sw dash" style="border-color:' + COL.L + '"></span>Pure local</span>',
      '<span class="it"><span class="sw dash" style="border-color:' + COL.D + '"></span>Pure distortional</span>',
      '<span class="it"><span class="sw dash" style="border-color:' + COL.G + '"></span>Pure global</span>');
    leg.push('<span class="it" style="margin-left:auto">Modes:</span>',
      '<span class="it"><span class="blk" style="background:' + COL.G + '"></span>G</span>',
      '<span class="it"><span class="blk" style="background:' + COL.D + '"></span>D</span>',
      '<span class="it"><span class="blk" style="background:' + COL.L + '"></span>L</span>',
      '<span class="it"><span class="blk" style="background:' + COL.O + ';border:1px solid #cbd5e1"></span>O</span>');
    $("sigLegend").innerHTML = leg.join("");
  }

  /* ---------- buckled shapes ---------- */
  function nearest(s, L) {
    var b = 0, bd = 1e9; s.Lh.forEach(function (x, i) { var d = Math.abs(Math.log(x / L)); if (d < bd) { bd = d; b = i; } }); return b;
  }
  function renderModes() {
    var s = byId[state.s], r = dsm(s, state.fy, state.Lm);
    var iL = nearest(s, s.crit.L.L), iD = nearest(s, r.braced ? r.LcrD : s.crit.D.L);
    var iS = state.sel != null ? state.sel : nearest(s, 3000);
    var pp = function (i) { var p = s.part[i]; return "G " + f(p[0], 0) + " | D " + f(p[1], 0) + " | L " + f(p[2], 0) + " | O " + f(p[3], 0) + " %"; };
    var panels = [
      { cap: "Local, L = " + f(s.Lh[iL], 0) + " mm", i: iL, color: COL.L },
      { cap: (r.braced ? "Distortional at the brace, L = " : "Distortional, L = ") + f(s.Lh[iD], 0) + " mm", i: iD, color: COL.D },
      { cap: (state.sel != null ? "Selected, L = " : "Global (long wave), L = ") + f(s.Lh[iS], 0) + " mm", i: iS, color: state.sel != null ? "#111827" : COL.G, sel: state.sel != null }
    ];
    $("modeTitle").textContent = s.name + ", mid half-wave, displacements scaled";
    var box = $("modePanels"); box.innerHTML = "";
    panels.forEach(function (q) {
      var pn = document.createElement("div"); pn.className = "panel" + (q.sel ? " sel" : "");
      pn.innerHTML = '<div class="cap">' + q.cap + '</div><div class="mbox"></div><div class="mfoot">M<sub>cr</sub> ' + f(s.M[q.i], 2) + " kN m · " + pp(q.i) + "</div>";
      box.appendChild(pn); q.el = pn;
    });
    panels.forEach(function (q) { P.modeSvg(q.el.querySelector(".mbox"), s, s.shapes[q.i], q.color); });
  }

  /* ---------- DSM card ---------- */
  function renderDsm() {
    var s = byId[state.s], r = dsm(s, state.fy, state.Lm);
    var govTxt = { distortional: "Distortional", local: "Local", yielding: "Yielding" }[r.gov];
    $("dsmTiles").className = "tiles t4";
    $("dsmTiles").innerHTML =
      '<div class="tile"><div class="lab">Nominal strength M<sub>n</sub></div><div class="val">' + f(r.Mn, 2) + "<small>kN m</small></div></div>" +
      '<div class="tile"><div class="lab">Governing mode</div><div class="val sm">' + govTxt + "</div></div>" +
      '<div class="tile"><div class="lab">M<sub>n</sub> / M<sub>y</sub></div><div class="val sm">' + f(r.Mn / r.My, 3) + "</div></div>" +
      '<div class="tile"><div class="lab">Design φM<sub>n</sub> (LRFD)</div><div class="val sm">' + f(r.phiMn, 2) + "<small>kN m</small></div></div>";
    var rows = [
      ["First yield", "M<sub>y</sub> = W<sub>min</sub> f<sub>y</sub>", f(r.My, 3), "F2.1", false],
      ["Global (braced)", "M<sub>ne</sub> = M<sub>y</sub>", f(r.Mne, 3), "F2.1", false],
      ["Local buckling", "M<sub>crℓ</sub> at L = " + f(r.LcrL, 0) + " mm", f(r.Mcrl, 3), "App. 2", false],
      ["Local strength", "λ<sub>ℓ</sub> = " + f(r.lamL, 3) + (r.lamL <= 0.776 ? " ≤ 0.776, so M<sub>nℓ</sub> = M<sub>ne</sub>" : " > 0.776, so reduced (Eq. F3.2-2)"), f(r.Mnl, 3), "F3.2", r.gov !== "distortional"],
      ["Distortional buckling", "M<sub>crd</sub> at L = " + f(r.LcrD, 0) + " mm" + (r.braced ? " (brace spacing)" : " (free)"), f(r.Mcrd, 3), r.braced ? "App. 2, 2.3.3.3" : "App. 2", false],
      ["Distortional strength", "λ<sub>d</sub> = " + f(r.lamD, 3) + (r.lamD <= 0.673 ? " ≤ 0.673, so M<sub>nd</sub> = M<sub>y</sub>" : " > 0.673, so reduced (Eq. F4.1-2)"), f(r.Mnd, 3), "F4.1", r.gov === "distortional"],
      ["Nominal strength", "M<sub>n</sub> = min(M<sub>nℓ</sub>, M<sub>nd</sub>)", f(r.Mn, 3), "F1", false]
    ];
    $("dsmSteps").innerHTML = '<table class="steps"><colgroup><col style="width:128px"><col><col style="width:62px"><col style="width:78px"></colgroup>' +
      "<thead><tr><th>Step</th><th>Expression</th><th class=\"n\">kN m</th><th>Clause</th></tr></thead><tbody>" +
      rows.map(function (q) { return '<tr class="' + (q[4] ? "gov" : "") + '"><td>' + q[0] + '</td><td class="eq">' + q[1] + '</td><td class="n">' + q[2] + '</td><td class="cl">' + q[3] + "</td></tr>"; }).join("") +
      "</tbody></table>";
    $("dsmNote").innerHTML = "f<sub>y</sub> = " + state.fy + " MPa" + (state.fy !== s.fy ? " (measured " + s.fy + " MPa)" : " (measured)") +
      ", E = 205 GPa. ASD M<sub>n</sub>/Ω = " + f(r.Mn_ASD, 2) + " kN m. " + (state.Lm > 0 && !r.braced ? "Brace spacing longer than the free distortional half-wavelength: no effect." : "");
  }

  /* ---------- comparison card ---------- */
  function renderCompare() {
    var s = byId[state.s], c = state.c ? byId[state.c] : null;
    if (!c) {
      $("cmpTable").innerHTML = '<div class="muted" style="padding:10px 2px">Choose a section under <b>Compare</b> to set this section against another one.</div>';
      $("cmpFoot").innerHTML = ""; return;
    }
    var o = s.role === "original" || c.role !== "original" ? s : c, n = o === s ? c : s;
    var fyO = o.group === state.g ? state.fy : o.fy, fyN = n.group === state.g ? state.fy : n.fy;
    var ro = dsm(o, fyO, state.Lm), rn = dsm(n, fyN, state.Lm);
    function row(lab, a, b, dec, unit, better) {
      var d = pct(b, a), cls = Math.abs(d) < 0.05 ? "" : ((d > 0) === (better === "up") ? "up" : "dn");
      return "<tr><td>" + lab + "</td><td>" + f(a, dec) + "</td><td>" + f(b, dec) + '</td><td class="' + cls + '">' + sgn(d) + "</td></tr>";
    }
    var h = '<table class="cmp"><colgroup><col style="width:36%"><col><col><col style="width:13%"></colgroup><thead><tr><th>Quantity</th>' +
      '<th title="' + o.name + '"><span class="swatch" style="background:' + (o === s ? COL.main : COL.cmp) + '"></span>' + o.name + "</th>" +
      '<th title="' + n.name + '"><span class="swatch" style="background:' + (n === s ? COL.main : COL.cmp) + '"></span>' + n.name + "</th><th>Change</th></tr></thead><tbody>" +
      row("Weight (kg/m)", o.weight, n.weight, 3, "", "dn") +
      row("Local M<sub>crℓ</sub> (kN m)", ro.Mcrl, rn.Mcrl, 2, "", "up") +
      row("Distortional M<sub>crd</sub> (kN m)", ro.Mcrd, rn.Mcrd, 2, "", "up") +
      row("First yield M<sub>y</sub> (kN m)", ro.My, rn.My, 2, "", "up") +
      row("<b>DSM M<sub>n</sub> (kN m)</b>", ro.Mn, rn.Mn, 2, "", "up") +
      row("DSM M<sub>n</sub> per kg/m", ro.Mn / o.weight, rn.Mn / n.weight, 3, "", "up");
    if (o.fe && n.fe) {
      h += row("FE moment at 0.94t (kN m)", o.fe["0.94"], n.fe["0.94"], 2, "", "up");
      h += row("FE moment at 1.55t (kN m)", o.fe["1.55"], n.fe["1.55"], 2, "", "up");
    }
    if (o.ec3 != null && n.ec3 != null && o.group === n.group) h += row("EN 1993-1-3 M<sub>c,Rd</sub> (kN m)", o.ec3, n.ec3, 2, "", "up");
    h += "</tbody></table>";
    var dMn = pct(rn.Mn, ro.Mn), dW = pct(n.weight, o.weight);
    var ok = dMn >= -0.05;
    var bracetxt = state.Lm > 0 ? "with distortional braces at " + state.Lm + " mm" : "with no distortional brace";
    h += '<div class="verdict ' + (ok ? "good" : "warn") + '">' + (ok
      ? "The DSM agrees with the FE ranking " + bracetxt + ": " + sgn(dMn) + " nominal strength for " + sgn(dW) + " weight."
      : "The DSM gives " + sgn(dMn) + " nominal strength " + bracetxt + " (" + sgn(dW) + " weight). Try a brace spacing: the beneficial restraint effects of sheeting systems limit distortion in practice (not yet tested here).") + "</div>";
    $("cmpTable").innerHTML = h;
    $("cmpFoot").innerHTML = o.group !== n.group ? "Different campaigns: each section uses its own measured yield strength." :
      (n.role === "holds" ? "At 1.55t this design is at the limit: within 1 % of the original (desktop 11.72, cluster 11.92, against 11.80). " : n.role === "lead" ? "Finer mesh: 13.29 kN m at 3.5 mm (+0.94t); at +1.55t, 2 to 4 mm meshes keep +1.1 % to +1.8 % (14 Dec re-runs). " : "") + "FE: Abaqus GMNIA, weaker sign, damping-corrected" + (n.group === "z170" ? " (original uncorrected 12.01 / 11.80)" : "") + ". Compare changes, not levels.";
  }

  /* ---------- method card ---------- */
  function renderMethod() {
    $("methodText").innerHTML =
      "<p><b>Buckling.</b> Finite strip method on the section centreline (within 1 mm of the FE model), uniform major-axis moment as for a sheeted purlin; pure modes from the constrained method.</p>" +
      "<p><b>Strength.</b> A Direct Strength Method-based approach (AISI S100-16, braced member, no inelastic reserve): a second design methodology beside the FE. A brace spacing L<sub>m</sub> shorter than the free distortional half-wavelength sets M<sub>crd</sub> (Appendix 2, 2.3.3.3). " +
      "Not an EN 1993-1-3 resistance.</p>" +
      '<div class="refs">' +
      "<div>Schafer, \u00c1d\u00e1ny (2006), CUFSM: conventional and constrained finite strip methods, 18th CCFSS, Orlando.</div>" +
      '<div>Schafer (2008), Review: the Direct Strength Method, J. Constr. Steel Res. 64:766-778, <a href="https://doi.org/10.1016/j.jcsr.2008.01.022" target="_blank" rel="noopener">doi</a>.</div>' +
      '<div>Original sections: Nguyen, Pham, Cartwright, English (2017), Thin-Walled Struct. 118:105-112, <a href="https://doi.org/10.1016/j.tws.2017.05.011" target="_blank" rel="noopener">doi</a>.</div>' +
      "<div>AISI S100-16 (reaffirmed 2020) North American Specification. Solver: pyCUFSM (LGPL-3.0).</div>" +
      "</div>";
  }

  function render() {
    var s = byId[state.s], c = state.c ? byId[state.c] : null;
    renderLeft(s, c); renderSignature(); renderModes(); renderDsm(); renderCompare();
  }

  fit(); renderKpis(); fillGroups(); bind(); renderMethod();
  setSection(SECS[0].id);
  window.addEventListener("load", function () { fit(); render(); });
  window.__BDSM_DSM = dsm;
})();
