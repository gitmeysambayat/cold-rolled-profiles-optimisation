/* Parametric study (numerical, Abaqus): browse every FE model of the design studies. */
(function () {
  "use strict";
  var P = window.PARAM, CURVES = window.PARAM_CURVES || {}, PL = window.PLOT;
  var IMPS = ["+0.94", "-0.94", "+1.55", "-1.55"];
  var IMP_LABEL = { "+0.94": "+0.94t", "-0.94": "−0.94t", "+1.55": "+1.55t", "-1.55": "−1.55t" };
  var COLORS = PL.PALETTE;
  var $ = function (id) { return document.getElementById(id); };
  var state = { c: 0, d: 0, imp: "+0.94", added: [], basis: "both", sortKey: "mass", sortDir: 1 };

  /* ---------- helpers ---------- */
  function f(v, n) { return v == null || !isFinite(v) ? "–" : (+v).toFixed(n == null ? 2 : n); }
  function camp() { return P.campaigns[state.c]; }
  function des(i) { var c = camp(); return c.designs[i == null ? state.d : i]; }
  function dimLabel(d) { return "h " + f(d.h, 0) + ", b " + trim(d.b1) + ", c " + trim(d.c1) + ", t " + f(d.t, 1); }
  function secName(d, full) { var c = camp(); if (d === c.designs[c.base]) return full ? c.orig_name + " (tested original)" : c.orig_name; if (d.prod) return full ? d.prod + ": " + dimLabel(d) : d.prod; return (full ? "Candidate from " + c.orig_name + ": " : "") + dimLabel(d); }
  function lab(d) { return d.prod || dimLabel(d); }
  function trim(v) { return (Math.round(v * 100) / 100).toString(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]; }); }
  function M(d, imp) { var r = d.runs && d.runs[imp]; return r && isFinite(r.M) ? r.M : null; }
  /* value used for the verdict: the lower of the cluster result and a desktop rerun, where both exist */
  function MV(d, imp) { var m = M(d, imp), r = d.runs && d.runs[imp]; if (m != null && r.local && isFinite(r.local.M)) m = Math.min(m, r.local.M); return m; }
  function weaker(d, size) {
    var a = MV(d, "+" + size), b = MV(d, "-" + size);
    if (a == null || b == null) return null;
    return Math.min(a, b);
  }
  function refs(c) { if (c.target) return c.target; var b = c.designs[c.base]; return { "0.94": weaker(b, "0.94"), "1.55": weaker(b, "1.55") }; }
  /* verdict of a design for a basis, one rule on every page: "pass" (holds: more than 1 % above the
     original's target at each size), "limit" (within 1 %), "fail" (weaker: more than 1 % below at either),
     "part" (not all cases analysed) */
  function verdict(c, d, basis) {
    var R = refs(c), sizes = basis === "both" ? ["0.94", "1.55"] : [basis], part = false, lim = false;
    for (var i = 0; i < sizes.length; i++) {
      var s = sizes[i], w = weaker(d, s);
      var anyFail = ["+" + s, "-" + s].some(function (k) { var m = MV(d, k); return m != null && R[s] != null && m < R[s] * 0.99; });
      if (anyFail) return "fail";
      if (w == null) part = true; else if (R[s] != null && w <= R[s] * 1.01) lim = true;
    }
    return part ? "part" : lim ? "limit" : "pass";
  }
  function saving(c, d) { var b = c.designs[c.base]; return (1 - d.mass / b.mass) * 100; }
  function winner(c, basis) {
    var best = -1;
    c.designs.forEach(function (d, i) {
      if (i === c.base) return;
      if (verdict(c, d, basis || "both") !== "pass") return;
      if (d.mass >= c.designs[c.base].mass) return;
      if (best < 0 || d.mass < c.designs[best].mass - 1e-6 || (Math.abs(d.mass - c.designs[best].mass) <= 1e-6 && d.lead)) best = i;
    });
    return best;
  }
  function byMass(c) { return c.designs.map(function (d, i) { return i; }).sort(function (a, b) { return c.designs[a].mass - c.designs[b].mass; }); }
  function firstImp(d) { for (var i = 0; i < IMPS.length; i++) if (M(d, IMPS[i]) != null) return IMPS[i]; return "+0.94"; }
  function curveKey(ci, di, imp) { return P.campaigns[ci].id + "|" + di + "|" + imp; }
  function hasCurve(ci, di, imp) { return !!CURVES[curveKey(ci, di, imp)]; }

  /* ---------- hash (deep link) ---------- */
  function writeHash() {
    var c = camp(), d = des();
    var h = "#" + c.id + "/" + [d.h, d.b1, d.c1, d.t].map(trim).join("-") + "/" + state.imp.replace("+", "p").replace("-", "m");
    if (location.hash !== h) history.replaceState(null, "", h);
  }
  function readHash() {
    var m = /^#([\w-]+)\/([\d.\-]+)\/([pm][\d.]+)$/.exec(location.hash || "");
    if (!m) return false;
    var ci = P.campaigns.findIndex(function (c) { return c.id === m[1]; });
    if (ci < 0) return false;
    var dims = m[2].split("-").map(Number), c = P.campaigns[ci];
    var di = c.designs.findIndex(function (d) { return Math.abs(d.h - dims[0]) < 1e-6 && Math.abs(d.b1 - dims[1]) < 1e-6 && Math.abs(d.c1 - dims[2]) < 1e-6 && Math.abs(d.t - dims[3]) < 1e-6; });
    if (di < 0) return false;
    state.c = ci; state.d = di; state.imp = (m[3][0] === "p" ? "+" : "-") + m[3].slice(1);
    return true;
  }

  /* ---------- inputs ---------- */
  function fillModels() {
    $("modelSel").innerHTML = P.campaigns.map(function (c, i) { return '<option value="' + i + '">' + esc(c.name) + "</option>"; }).join("");
  }
  function uniq(arr) { return arr.filter(function (v, i) { return arr.indexOf(v) === i; }).sort(function (a, b) { return a - b; }); }
  function fillDims() {
    var c = camp(), d = des();
    [["inH", "valH", "h"], ["inB", "valB", "b1"], ["inC", "valC", "c1"]].forEach(function (s) {
      var vals = uniq(c.designs.map(function (x) { return x[s[2]]; })), el = $(s[0]);
      el.min = 0; el.max = vals.length - 1; el.step = 1; el.value = vals.indexOf(d[s[2]]);
      el._vals = vals;
      $(s[1]).textContent = trim(d[s[2]]) + " mm";
    });
    var ts = uniq(c.designs.map(function (x) { return x.t; }));
    $("segT").innerHTML = ts.map(function (t) { return '<button data-v="' + t + '"' + (t === d.t ? ' class="on"' : "") + ">" + f(t, t * 10 % 1 ? 2 : 1) + "</button>"; }).join("");
    $("segImp").innerHTML = IMPS.map(function (k) {
      var ok = M(d, k) != null;
      return '<button data-v="' + k + '"' + (k === state.imp ? ' class="on"' : "") + (ok ? "" : " disabled") + ' title="' + (k[1] === "0" ? "0.94t: median, Schafer and Pek\u00f6z" : "1.55t: 75 %, Schafer and Pek\u00f6z") + (ok ? "" : " (not analysed for this section)") + '">' + IMP_LABEL[k] + "</button>";
    }).join("");
    var order = byMass(c), pos = order.indexOf(state.d);
    $("posText").textContent = (pos + 1) + " / " + order.length + " by weight";
    $("snapNote").textContent = state.snap || "Only analysed sections exist: a slider jumps to the nearest one.";
    state.snap = "";
  }
  /* pick the design with the chosen value of one dimension that is closest to the current one */
  function pickDim(key, v) {
    var c = camp(), d = des(), best = -1, bd = Infinity;
    var sc = { h: 50, b1: 16, c1: 8, t: 0.8 };
    c.designs.forEach(function (x, i) {
      if (x[key] !== v) return;
      var dist = 0;
      ["h", "b1", "c1", "t"].forEach(function (k) { if (k !== key) dist += Math.pow((x[k] - d[k]) / sc[k], 2); });
      if (dist < bd) { bd = dist; best = i; }
    });
    if (best >= 0) selectDesign(best);
  }
  function selectDesign(i, imp) {
    state.d = i;
    var d = des();
    if (imp) state.imp = imp;
    if (M(d, state.imp) == null) state.imp = firstImp(d);
    render();
  }

  /* ---------- header chips ---------- */
  function renderKpis() {
    var nModels = 0, nCurves = Object.keys(CURVES).length;
    P.campaigns.forEach(function (c) { c.designs.forEach(function (d) { IMPS.forEach(function (k) { if (M(d, k) != null) nModels++; }); }); });
    var c = camp(), w = winner(c, "both");
    var chips = ['<span class="kchip">FE models <b>' + nModels + "</b></span>",
      '<span class="kchip">Curves <b>' + nCurves + "</b></span>"];
    if (w >= 0) chips.push('<span class="kchip good">' + "Lighter than " + esc(c.orig_name) + " by <b>" + f(saving(c, c.designs[w]), 1) + " %</b></span>");
    $("kpis").innerHTML = chips.join("");
  }

  /* ---------- section ---------- */
  function renderSection() {
    var c = camp(), d = des(), b = c.designs[c.base];
    $("secTitle").textContent = secName(d, true);

    $("secLegend").innerHTML = state.d !== c.base ? '<span class="lg"><i class="dash"></i>original (' + esc(c.orig_name) + ")</span>" : '<span class="lg"><i class="solid"></i>original (' + esc(c.orig_name) + ")</span>";
    var rows = [["Depth h", f(d.h, 1)], ["Top flange b1", f(d.b1, 2)], ["Bottom flange b2", f(d.b2, 2)], ["Top lip c1", f(d.c1, 2)],
      ["Bottom lip c2", f(d.c2, 2)], ["Thickness t", f(d.t, 2)], ["Inner radius", f(d.ri, 1)], ["Lip angle", f(d.lip, 0) + "°"]];
    if (d.A) rows.push(["Stiffener depth", f(d.A, 0)], ["Stiffener height", f(d.D, 0)]);
    var half = Math.ceil(rows.length / 2);
    $("secDims").innerHTML = [rows.slice(0, half), rows.slice(half)].map(function (g) {
      return '<div class="kv">' + g.map(function (r) { return '<div class="k">' + r[0] + '</div><div class="v">' + r[1] + "</div>"; }).join("") + "</div>";
    }).join("");
    var box = $("secBox"), W = box.clientWidth, H = box.clientHeight;
    box.innerHTML = '<div class="svgbox"><svg></svg></div>';
    var sec = { points: d.points, t: d.t, shape: c.shape_text || "", stiff: d.stiff || null, hLab: d.h, bLab: d.b1 };
    if (state.d !== c.base) sec.ghost = b.points;
    PL.sectionSvg(box.querySelector("svg"), W, H, sec);
  }

  /* ---------- FE model rows ---------- */
  function renderModel() {
    var c = camp(), s = c.setup || {}, d = des(), r = d.runs[state.imp] || {};
    var rows = [["Analysis", "Nonlinear finite element model in Abaqus (GMNIA: geometric and material nonlinear, with imperfections)"],
      ["Rig", s.rig || "–"], ["Steel", s.steel || "–"], ["Mesh", r.mesh ? f(r.mesh, 1) + " mm S4R shells" + (r.nel ? ", " + r.nel.toLocaleString("en-GB") + " elements" : "") : (s.mesh || "–")],
      ["Imperfection", "geometric: buckled shape (mode " + (r.imp_mode || 1) + ") scaled to " + IMP_LABEL[state.imp]]];
    $("modelRows").innerHTML = '<div class="kv wide">' + rows.map(function (q) { return '<div class="k">' + q[0] + '</div><div class="v">' + esc(q[1]) + "</div>"; }).join("") + "</div>";
  }

  /* ---------- outputs ---------- */
  function tile(lab, val, unit, cls) { return '<div class="tile ' + (cls || "") + '"><div class="lab">' + lab + '</div><div class="val">' + val + (unit ? "<small>" + unit + "</small>" : "") + "</div></div>"; }
  function renderOutputs() {
    var c = camp(), d = des(), r = d.runs[state.imp] || {}, R = refs(c), isBase = state.d === c.base;
    var sv = saving(c, d), size = state.imp.slice(1), ref = R[size];
    $("outTitle").textContent = lab(d) + ", " + IMP_LABEL[state.imp];
    var v = verdict(c, d, "both");
    var vText = isBase ? "reference" : v === "pass" ? "holds" : v === "limit" ? "at the limit" : v === "fail" ? "weaker" : "incomplete";
    var vCls = isBase ? "" : v === "pass" ? "ok" : v === "fail" ? "off" : "warn";
    $("tiles").innerHTML = tile("Weight", f(d.mass, 3), "kg/m", "") +
      tile(isBase ? "Original" : "Lighter by", isBase ? "–" : f(sv, 1), isBase ? "" : "%", !isBase && sv > 0 ? "ok" : "") +
      tile("FE peak moment", f(r.M, 2), "kN m", ref != null && r.M != null && !isBase ? (r.M >= ref - 1e-9 ? "ok" : "off") : "") +
      tile("Both sizes", vText, "", vCls);
    var w094 = weaker(d, "0.94"), w155 = weaker(d, "1.55");
    var rows = [
      ["Weaker of ±0.94t", w094 == null ? "not both analysed" : f(w094, 2) + " kN m" + (isBase ? "" : " (original " + f(R["0.94"], 2) + ")")],
      ["Weaker of ±1.55t", w155 == null ? "not both analysed" : f(w155, 2) + " kN m" + (isBase ? "" : " (original " + f(R["1.55"], 2) + ")")],
      ["EN 1993-1-3 Mc,Rd", d.ec3 != null ? f(d.ec3, 2) + " kN m" : "–"],
      ["Desktop rerun", r.local ? (r.local.damp != null ? f(r.local.M, 2) + " kN m corrected (" + f(r.local.M_raw, 2) + " uncorrected)" : f(r.local.M_raw, 2) + " kN m") + "; verdict uses the lower result" : "not rerun"],
      ["Initial stiffness", r.k != null ? f(r.k, 2) + " kN/mm" : "–"],
      ["Displacement at peak", r.dp != null ? f(r.dp, 1) + " mm" : "–"],
      ["Failure mode", r.mode ? r.mode.replace("(heuristic)", "(judged from distortion at the peak)") : "–"],
      ["Solver damping at peak", r.damp != null ? f(r.damp, 1) + " % of the jack force, removed (uncorrected " + f(r.M_raw, 2) + ")" : (r.sd != null ? "not re-scored; " + f(r.sd * 100, 1) + " % of strain energy overall" : "–")],
      ["3.5 mm mesh check", d.m35 ? f(d.m35.M, 2) + " kN m at " + IMP_LABEL[d.m35.imp] + (d.m35.where ? ", " + d.m35.where : "") + (d.m35_invalid ? " (cluster value " + f(d.m35_invalid.M_raw || d.m35_invalid.M, 2) + " not valid: solver damping)" : "") : "not run"],
      ["Run on", String(r.where || c.where || "").replace("HPC cluster", "computing cluster").replace(/\bHPC\b/, "computing cluster")],
      ["Found by", (d.found || []).join("; ") || "-"],
      ["Flags", (d.flags && d.flags.length) ? d.flags.join("; ") : "none"]];
    $("outRows").innerHTML = rows.map(function (q) { return '<div class="k">' + q[0] + '</div><div class="v">' + esc(q[1]) + "</div>"; }).join("");
  }

  /* ---------- plot ---------- */
  function seriesFor(ci, di, imp, color) {
    var pts = CURVES[curveKey(ci, di, imp)];
    if (!pts) return null;
    var d = P.campaigns[ci].designs[di];
    return { key: curveKey(ci, di, imp), name: (di === P.campaigns[ci].base ? P.campaigns[ci].short + " (original)" : d.prod || "From " + P.campaigns[ci].short + ": " + dimLabel(d)) + ", " + IMP_LABEL[imp], x: pts.map(function (p) { return p[0]; }), y: pts.map(function (p) { return p[1]; }), color: color };
  }
  function renderPlot() {
    var c = camp(), d = des(), r = d.runs[state.imp] || {}, size = state.imp.slice(1), R = refs(c);
    var box = $("plotBox"), W = box.clientWidth, H = box.clientHeight;
    var series = [], main = seriesFor(state.c, state.d, state.imp, COLORS[0]);
    if (main) { main.width = 2.4; series.push(main); }
    state.added.forEach(function (a, i) {
      if (main && a.key === main.key) return;
      var s = seriesFor(a.ci, a.di, a.imp, COLORS[(i + 1) % COLORS.length]);
      if (s) series.push(s);
    });
    box.innerHTML = '<div class="svgbox"><svg id="plotSvg"></svg></div>';
    if (!series.length) {
      box.innerHTML = '<div class="empty">' + (r.M != null ? "The curve of this model is not stored here; its peak moment is " + f(r.M, 2) + " kN m. Pick a model marked with a dot in the case matrix to see a curve." : "No analysis for this imperfection.") + "</div>";
    } else {
      var o = { xlabel: "Jack displacement (mm)", ylabel: "Moment at mid-span (kN m)", unit: "kN m" };
      if (R[size] != null && state.d !== c.base) o.test = { y: R[size], label: "Original, weaker of ±" + size + "t: " + f(R[size], 2) + " kN m", legend: "Original (weaker of ±" + size + "t)" };
      if (main && r.M != null) o.fe = { x: r.dp != null ? r.dp : main.x[main.y.indexOf(Math.max.apply(null, main.y))], y: Math.max.apply(null, main.y), label: f(Math.max.apply(null, main.y), 2) + " kN m", color: COLORS[0] };
      PL.linePlot($("plotSvg"), W, H, series, o);
    }
    var rr = des().runs[state.imp] || {};
    $("plotNote").textContent = series.length > 1 ? series.length + " curves" : "";
    $("curveNote").textContent = "Moment = jack load × " + (c.setup && c.setup.lever ? c.setup.lever : "a/4") + " (one purlin of the pair). " + (c.curve_note || "") + (rr.damp > 1 ? " Curve as recorded: " + f(rr.damp, 1) + " % of its peak was solver damping (corrected peak " + f(rr.M, 2) + " kN m)." : "");
    $("respTitle").innerHTML = "Moment against displacement <span class=\"lab\">" + esc(lab(d)) + ", " + IMP_LABEL[state.imp] + "</span>";
    $("btnAdd").disabled = !main; $("btnAll4").disabled = !IMPS.some(function (k) { return hasCurve(state.c, state.d, k); });
  }

  /* ---------- pictures ---------- */
  function renderPics() {
    var c = camp(), d = des(), r = d.runs[state.imp] || {}, from = state.imp;
    function real(p) { return p && (p.mises || p.peeq || p.mode) ? p : null; }
    var pics = real(r.pics);
    if (!pics) { /* fall back to another imperfection of the same section */
      for (var i = 0; i < IMPS.length; i++) { var q = d.runs[IMPS[i]]; if (q && real(q.pics)) { pics = q.pics; from = IMPS[i]; break; } }
    }
    var box = $("figBox");
    if (!pics) {
      box.innerHTML = '<div class="empty static">' + "No Abaqus contour picture for this model: the cluster kept its results but not its model database. Pictures are shown where one exists: the originals, the desktop reruns of the leading UltraZED™2 170160 designs, the plug-in study, and the UltraZED™2 145150, 200250 and 255250 searches at +0.94t." + "</div>";
      $("picWhich").textContent = ""; $("figNote").textContent = "";
      return;
    }
    var kinds = [["mises", "von Mises stress, deformed at peak load"], ["peeq", "Plastic strain (PEEQ) at peak load"], ["mode", "Imperfection: mode applied (U2)"]];
    box.innerHTML = kinds.filter(function (k) { return pics[k[0]]; }).slice(0, 3).map(function (k) {
      return '<div class="panel"><div class="cap">' + k[1] + '</div><div class="imgwrap" tabindex="0" role="button" aria-label="Enlarge: ' + esc(k[1]) + '" data-src="' + pics[k[0]] + '" data-cap="' + esc(lab(d) + ", " + IMP_LABEL[from] + ": " + k[1]) + '"><img src="' + pics[k[0]] + '" alt="' + esc(k[1]) + '"></div></div>';
    }).join("");
    $("picWhich").textContent = secName(d) + ", " + IMP_LABEL[from] + (from !== state.imp ? " (pictures kept for this case)" : "");
    $("figNote").textContent = pics.note || "Abaqus contour plots from the model database, deformed shape at true scale, stresses in MPa. Click a picture to enlarge.";
    Array.prototype.forEach.call(box.querySelectorAll(".imgwrap"), function (w) {
      w.addEventListener("click", function () { $("lbImg").src = w.getAttribute("data-src"); $("lbCap").textContent = w.getAttribute("data-cap"); $("lightbox").classList.add("on"); });
      w.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); w.click(); } });
    });
  }

  /* ---------- case matrix ---------- */
  function cell(c, d, k, R) {
    var m = M(d, k), s = k.slice(1);
    if (m == null) return '<td class="n na">–</td>';
    var mv = MV(d, k), cls = d === c.designs[c.base] || R[s] == null ? "" : mv > R[s] * 1.01 ? "up" : mv < R[s] * 0.99 ? "dn" : "lim";
    var dot = hasCurve(state.c, c.designs.indexOf(d), k) ? '<i class="cv" title="curve stored"></i>' : "";
    var r = d.runs[k], tip = r.M_raw != null ? "Damping-corrected; uncorrected " + f(r.M_raw, 2) + ", solver damping " + f(r.damp, 1) + " % of the peak force" : "";
    if (r.local) tip += (tip ? ". " : "") + "Cluster " + f(m, 2) + ", desktop rerun " + f(r.local.M, 2) + "; the lower is shown and used";
    if (r.damp > 1) cls += " damp";
    return '<td class="n ' + cls + '" data-imp="' + k + '"' + (tip ? ' title="' + esc(tip) + '"' : "") + '>' + dot + f(mv, 2) + "</td>";
  }
  function renderMatrix() {
    var c = camp(), R = refs(c), win = winner(c, state.basis === "both" ? "both" : state.basis);
    var idx = c.designs.map(function (d, i) { return i; });
    var key = state.sortKey, dir = state.sortDir;
    idx.sort(function (a, b) {
      var A = c.designs[a], B = c.designs[b], va, vb;
      if (IMPS.indexOf(key) >= 0) { va = M(A, key); vb = M(B, key); va = va == null ? -1 : va; vb = vb == null ? -1 : vb; }
      else { va = A[key]; vb = B[key]; }
      return (va - vb) * dir || A.mass - B.mass;
    });
    var cols = [["h", "h"], ["b1", "b"], ["c1", "c"], ["t", "t"], ["mass", "kg/m"]].concat(IMPS.map(function (k) { return [k, IMP_LABEL[k]]; }));
    var th = cols.map(function (q) { return '<th class="n' + (q[0] === key ? " s" + (dir > 0 ? "a" : "d") : "") + '" data-k="' + q[0] + '">' + q[1] + "</th>"; }).join("") + "<th>Verdict</th>";
    var body = idx.map(function (i) {
      var d = c.designs[i], v = i === c.base ? "base" : verdict(c, d, state.basis);
      var vt = v === "base" ? "original" : v === "pass" ? (i === win ? "lightest that holds" : "holds") : v === "limit" ? "at the limit" : v === "fail" ? "weaker" : "not all cases";
      return '<tr title="' + esc((d.found || []).join("; ")) + '" data-i="' + i + '" class="' + (i === state.d ? "sel " : "") + (i === win ? "win " : "") + (i === c.base ? "base" : "") + '">' +
        '<td class="n">' + f(d.h, 0) + '</td><td class="n">' + trim(d.b1) + '</td><td class="n">' + trim(d.c1) + '</td><td class="n">' + f(d.t, 1) + "</td>" +
        '<td class="n">' + f(d.mass, 3) + "</td>" + IMPS.map(function (k) { return cell(c, d, k, R); }).join("") +
        '<td class="vd ' + v + '">' + vt + "</td></tr>";
    }).join("");
    $("mxWrap").innerHTML = '<table class="mx"><thead><tr>' + th + "</tr></thead><tbody>" + body + "</tbody></table>";
    var nRuns = 0; c.designs.forEach(function (d) { IMPS.forEach(function (k) { if (M(d, k) != null) nRuns++; }); });
    $("mxTitle").textContent = c.designs.length + " sections, " + nRuns + " FE models";
    $("mxFoot").innerHTML = "Each section is checked at four geometric imperfections (±0.94t, ±1.55t) and the worst case decides. Peak moments in kN m, the lower of the cluster run and a desktop repeat where both exist. Green: more than 1 % above the original's target for that imperfection size (" + f(R["0.94"], 2) + " at 0.94t, " + f(R["1.55"], 2) + " at 1.55t); amber: within 1 % (at the limit); red: more than 1 % below it; underlined: more than 1 % of the peak force was solver damping (removed). " + esc(c.target_note || "") + " " + esc(c.damp_note || "") + " <i class=\"cv\"></i> curve stored. Click a row or a value to open it; click a heading to sort. " + (c.test_tag === "Z-W170T1.6" ? c.orig_name + " is modelled from the tested specimen Z-W170T1.6, with its measured dimensions and yield strength (Nguyen et al. 2017, Table 2)." : c.orig_name + " is modelled from the tested specimen " + c.test_tag + " (Nguyen et al. 2017).");
    var sel = $("mxWrap").querySelector("tr.sel");
    if (sel) { var wrap = $("mxWrap"), top = sel.offsetTop - wrap.querySelector("thead").offsetHeight; if (top < wrap.scrollTop || top > wrap.scrollTop + wrap.clientHeight - 40) wrap.scrollTop = Math.max(0, top - wrap.clientHeight / 2); }
  }

  /* ---------- analytically / numerically ---------- */
  function renderVs() {
    var c = camp(), w = winner(c, "both"), num = w >= 0 ? c.designs[w] : null;
    $("vsBox").innerHTML = (num ? "Lightest section that holds here: <b>" + esc(lab(num)) + "</b>" + (num.prod ? " (" + esc(dimLabel(num)) + ")" : "") + ", " + f(num.mass, 3) + " kg/m (" + f(saving(c, num), 1) + " % lighter). "
      : "No lighter section holds in this study yet. ") +
      'The analytical (EN 1993-1-3) against numerical verdict is on <a href="../Confirm_and_prove/index.html#z170_pso/verdict">Confirm and prove</a>.';
  }

  /* ---------- render ---------- */
  function render() {
    $("modelSel").value = state.c;
    fillDims(); renderKpis(); renderModel(); renderOutputs(); renderPics(); renderMatrix(); renderVs();
    /* the SVG boxes take their size from the finished layout */
    renderSection(); renderPlot();
    requestAnimationFrame(function () { renderSection(); renderPlot(); });
    writeHash();
  }

  /* ---------- events ---------- */
  function bind() {
    $("modelSel").addEventListener("change", function () {
      state.c = +this.value; state.added = [];
      var c = camp(), w = winner(c, "both"); state.d = w >= 0 ? w : c.base; state.imp = firstImp(des()); render();
    });
    [["inH", "h"], ["inB", "b1"], ["inC", "c1"]].forEach(function (q) {
      $(q[0]).addEventListener("input", function () {
        var want = this._vals[+this.value], before = des();
        state.snap = "";
        var moved = ["h", "b1", "c1", "t"].filter(function (k) { return k !== q[1]; });
        var c = camp(), exact = c.designs.some(function (x) { return x[q[1]] === want && moved.every(function (k) { return x[k] === before[k]; }); });
        if (!exact) state.snap = "No analysed section with " + q[1].replace("1", "") + " " + trim(want) + " and the other values kept: nearest analysed one shown.";
        pickDim(q[1], want);
      });
    });
    $("segT").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { state.snap = ""; pickDim("t", +b.getAttribute("data-v")); } });
    $("segImp").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b && !b.disabled) { state.imp = b.getAttribute("data-v"); render(); } });
    function step(k) { var o = byMass(camp()), p = o.indexOf(state.d); selectDesign(o[(p + k + o.length) % o.length]); }
    $("btnPrev").addEventListener("click", function () { step(-1); });
    $("btnNext").addEventListener("click", function () { step(1); });
    $("btnOrig").addEventListener("click", function () { selectDesign(camp().base); });
    $("btnWin").addEventListener("click", function () { var w = winner(camp(), "both"); if (w >= 0) selectDesign(w); });
    $("btnPlot").addEventListener("click", function () { state.added = []; renderPlot(); });
    $("btnAdd").addEventListener("click", function () {
      var k = curveKey(state.c, state.d, state.imp);
      if (!state.added.some(function (a) { return a.key === k; })) state.added.push({ key: k, ci: state.c, di: state.d, imp: state.imp });
      renderPlot();
    });
    $("btnAll4").addEventListener("click", function () {
      IMPS.forEach(function (imp) {
        var k = curveKey(state.c, state.d, imp);
        if (hasCurve(state.c, state.d, imp) && !state.added.some(function (a) { return a.key === k; })) state.added.push({ key: k, ci: state.c, di: state.d, imp: imp });
      });
      renderPlot();
    });
    $("btnClear").addEventListener("click", function () { state.added = []; renderPlot(); });
    $("btnSvg").addEventListener("click", function () { var s = $("plotSvg"); if (s) PL.exportSvg(s, "moment-displacement.svg"); });
    $("mxWrap").addEventListener("click", function (e) {
      var th = e.target.closest("th[data-k]");
      if (th) { var k = th.getAttribute("data-k"); state.sortDir = state.sortKey === k ? -state.sortDir : (IMPS.indexOf(k) >= 0 ? -1 : 1); state.sortKey = k; renderMatrix(); return; }
      var tr = e.target.closest("tr[data-i]"); if (!tr) return;
      var td = e.target.closest("td[data-imp]");
      selectDesign(+tr.getAttribute("data-i"), td ? td.getAttribute("data-imp") : null);
    });
    Array.prototype.forEach.call($("mxSeg").querySelectorAll("button"), function (bt) {
      bt.addEventListener("click", function () {
        state.basis = bt.getAttribute("data-v");
        Array.prototype.forEach.call($("mxSeg").querySelectorAll("button"), function (x) { x.classList.toggle("on", x === bt); });
        renderMatrix();
      });
    });
    $("lightbox").addEventListener("click", function () { this.classList.remove("on"); });
    document.addEventListener("keydown", function (e) {
      if (e.target.tagName === "SELECT") return;
      if (e.key === "Escape") $("lightbox").classList.remove("on");
      if (e.target.tagName === "INPUT") return;   /* the arrow keys move a focused slider, not the section */
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    });
    var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { fit(); render(); }, 80); });
  }

  /* scale the 1920 x 1080 canvas down on smaller windows */
  function fit() {
    var app = $("app"), W = window.innerWidth, H = window.innerHeight;
    if (W >= 1900 && H >= 1000) { app.classList.remove("scaled"); app.style.width = app.style.height = app.style.transform = ""; return; }
    var s = Math.min(W / 1920, H / 1080);
    app.classList.add("scaled"); app.style.width = (W / s) + "px"; app.style.height = (H / s) + "px"; app.style.transform = "scale(" + s + ")";
  }

  function init() {
    fillModels();
    if (!readHash()) {
      state.c = Math.max(0, P.campaigns.findIndex(function (c) { return c.id === P.default_campaign; }));
      var w = winner(camp(), "both"); state.d = w >= 0 ? w : camp().base; state.imp = firstImp(des());
    }
    bind(); fit(); render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
