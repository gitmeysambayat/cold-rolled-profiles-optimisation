/* Surrogate model page: how the Gaussian-process surrogate learns and chooses the next FE analysis. */
(function () {
  "use strict";
  var ALL = window.SURROGATE, P = window.PLOT, C = ALL[0];
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var KNAME = { matern52: "Matérn 5/2 kernel (GP)", rbf: "Gaussian (RBF) kernel (GP)" }, KSHORT = { matern52: "Matérn 5/2", rbf: "Gaussian (RBF)" };
  var TNAME = { worst: "weakest imperfection case", nominal: "+0.94t imperfection" };
  var STAGE = {
    original: { name: "Tested original", fill: "#111827", shape: "square" },
    "initial sample": { name: "Initial space-filling sample", fill: "#94a3b8", shape: "circle" },
    "surrogate-guided": { name: "Chosen by the surrogate", fill: "#2563eb", shape: "circle" },
    "space-filling control": { name: "Control sample (not chosen by the surrogate)", fill: "#e5e7eb", shape: "circle", ring: "#9ca3af" }
  };
  var DIMS = ["h", "b", "c", "t"], DNAME = { h: "Web depth h", b: "Flange width b", c: "Lip c", t: "Thickness t" };
  var state = { c: 0, k: "matern52", t: "worst", sel: null, a: "shap" };
  var SNAME = { t: "Thickness t", h: "Web depth h", c: "Lip c", b: "Flange width b", amp: "Imperfection size", sign: "Imperfection sign" };

  function dimTxt(d) { return "h " + d.h + ", b " + Math.round(d.b) + ", c " + Math.round(d.c) + ", t " + d.t.toFixed(1); }
  function same(a, b) { return a.h === b.h && a.t === b.t && Math.round(a.b) === Math.round(b.b) && Math.round(a.c) === Math.round(b.c); }
  function isWin(d) { return C.best_idx != null && d === C.designs[C.best_idx]; }
  function pct(m) { return (1 - m / C.base_mass) * 100; }
  function BASE() { return C.designs[C.base]; }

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
  window.addEventListener("resize", fit);

  /* ---------- SVG boxes that follow their container size ---------- */
  var boxes = {}, observed = {};
  function drawBox(id, fn) {
    var box = $(id);
    boxes[id] = fn;
    if (!box.querySelector(".svgbox")) {
      box.innerHTML = '<div class="svgbox"><svg></svg></div>';
      if (window.ResizeObserver && !observed[id]) { observed[id] = true; new ResizeObserver(function () { redraw(id); }).observe(box); }
    }
    redraw(id);
  }
  function redraw(id) {
    var box = $(id), svg = box.querySelector("svg"), fn = boxes[id];
    if (!svg || !fn) return;
    var W = Math.floor(box.clientWidth), H = Math.floor(box.clientHeight);
    if (W < 20 || H < 20) return;
    fn(svg, W, H);
  }

  /* one row per design in the leave-one-out set: {i (design index), d, fe, pred, sd, mass} */
  function rows() {
    var L = C.loo[state.t], K = L[state.k];
    return L.idx.map(function (di, j) { var d = C.designs[di]; return { i: di, d: d, h: d.h, b: d.b, c: d.c, t: d.t, mass: d.mass, fe: L.fe[j], pred: K.pred[j], sd: K.sd[j] }; });
  }
  function summ(k) { return C.loo[state.t][k || state.k]; }
  function rowOf(i) { return rows().filter(function (r) { return r.i === i; })[0]; }
  function sorted() { return rows().slice().sort(function (a, b) { return a.mass - b.mass; }); }
  function err(r) { return (r.pred / r.fe - 1) * 100; }

  /* ---------- header ---------- */
  function reachRuns() { return C.gp_search ? C.gp_search.reach : C.reach; }
  function renderKpis() {
    var h = "";
    if (C.best == null) h = '<span class="kchip">' + C.n_runs + " FE analyses, no lighter section passes yet</span>";
    else h = '<span class="kchip prov" title="' + esc(C.status_text) + '">' + reachRuns() + (C.status === "recheck" ? " analyses to 5.5 %, at the limit" : " analyses to the surrogate's pick, provisional") + "</span>";
    $("kpis").innerHTML = h;
  }

  /* ---------- inputs ---------- */
  function renderInputs() {
    $("explain").innerHTML = state.t === "worst"
      ? "<i>Worst-case geometric imperfection</i>: the lowest FE moment of the cases analysed (0.94t and 1.55t, each with + and − sign; t = thickness)."
      : "<i>+0.94t only</i>: the FE moment with the 0.94t imperfection, + sign (t = thickness), analysed for every design.";
    var list = sorted(), sel = $("desSel");
    sel.innerHTML = list.map(function (r) {
      var tag = r.d.base ? "original" : isWin(r.d) ? (C.opt || "surrogate's pick") : "";
      return '<option value="' + r.i + '">' + esc(dimTxt(r)) + " · " + r.mass.toFixed(3) + " kg/m" + (tag ? " (" + tag + ")" : "") + "</option>";
    }).join("");
    if (!rowOf(state.sel)) state.sel = list[0].i;
    sel.value = state.sel;
    var pos = list.map(function (o) { return o.i; }).indexOf(state.sel);
    $("posText").textContent = (pos + 1) + " of " + list.length + ", lightest first";
    var r = rowOf(state.sel), e = err(r), in2 = Math.abs(r.pred - r.fe) <= 2 * r.sd, st = r.d.stage;
    var kv = [
      ["Section, mm", dimTxt(r)],
      ["Weight", r.mass.toFixed(3) + " kg/m" + (st === "original" ? "" : ' <span class="' + (r.mass < C.base_mass ? "good" : "muted") + '">' + (r.mass < C.base_mass ? pct(r.mass).toFixed(1) + " % lighter" : (-pct(r.mass)).toFixed(1) + " % heavier") + "</span>")],
      ["How it was chosen", STAGE[st].name + (r.d.passes ? ', <span class="good">passes</span>' + (C.status === "recheck" ? " before the damping correction" : "") : "")],
      ["FE moment, " + TNAME[state.t], "<b>" + r.fe.toFixed(2) + " kN m</b>"],
      ["Surrogate, left out", r.pred.toFixed(2) + " ± " + (2 * r.sd).toFixed(2) + " kN m (2 sd)"],
      ["Prediction error", '<span class="' + (Math.abs(e) <= 10 ? "good" : "bad") + '">' + (e >= 0 ? "+" : "") + e.toFixed(1) + " %</span>, " + (in2 ? "inside" : '<span class="bad">outside</span>') + " ± 2 sd"]
    ];
    $("desKv").innerHTML = kv.map(function (p, i) { return '<div class="k">' + esc(p[0]) + '</div><div class="v' + (i === 2 ? " wide" : "") + '">' + p[1] + "</div>"; }).join("");
  }

  var BADGE = { recheck: ["warn", "At the limit"], checked: ["good", "Checked"], provisional: ["warn", "Provisional"], none: ["grey", "No lighter section"], running: ["info", "Running"] };
  function renderStatus() {
    var b = BADGE[C.status];
    $("statusLine").innerHTML = '<span class="badge ' + b[0] + '">' + b[1] + "</span>" + esc(C.status_text) + " Run on the " + esc(C.where) + ".";
  }

  /* ---------- learning loop ---------- */
  function wrap(s, maxw, fs) {
    var words = s.split(" "), out = [], line = "", cw = fs * 0.52;
    words.forEach(function (w) {
      var t = line ? line + " " + w : w;
      if (t.length * cw > maxw && line) { out.push(line); line = w; } else line = t;
    });
    if (line) out.push(line);
    return out;
  }
  function drawLoop(svg, W, H) {
    P.setSize(svg, W, H);
    P.el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var fs = H > 330 ? 12.5 : 11.5, lh = fs + 3.5, gap = 22, top = 30, bot = 48;
    var bw = (W - gap) / 2, bh = (H - top - bot - gap) / 2;
    var steps = [
      { n: 1, t: "Fit the Gaussian process to every FE result so far", c: "#2563eb" },
      { n: 2, t: "Predict the moment and its uncertainty for every screened candidate", c: "#2563eb" },
      { n: 3, t: "Score: chance it is at least as strong as the original × weight saved (constrained expected improvement)", c: "#16a34a" },
      { n: 4, t: "Run Abaqus GMNIA on the best-scoring sections and add the results", c: "#ea580c" }
    ];
    // clockwise: 1 top-left, 2 top-right, 3 bottom-right, 4 bottom-left
    var pos = [[0, top], [bw + gap, top], [bw + gap, top + bh + gap], [0, top + bh + gap]];
    P.txt(svg, 0, 13, "Start: a Latin hypercube sample of buildable sections from the screened pool", { "font-size": 11.5, fill: "#374151", "font-style": "italic" });
    P.el("line", { x1: 26, x2: 26, y1: 18, y2: top - 2, stroke: "#6b7280", "stroke-width": 1.4 }, svg);
    P.arrowHead(svg, 26, top - 1, 90, 6, "#6b7280");
    steps.forEach(function (s, i) {
      var x = pos[i][0], y = pos[i][1];
      P.el("rect", { x: x + 0.5, y: y + 0.5, width: bw - 1, height: bh - 1, rx: 10, fill: "#fbfcfe", stroke: "#e5e7eb" }, svg);
      P.el("rect", { x: x + 0.5, y: y + 0.5, width: 4, height: bh - 1, rx: 2, fill: s.c }, svg);
      P.el("circle", { cx: x + 20, cy: y + 18, r: 9, fill: s.c }, svg);
      P.txt(svg, x + 20, y + 22, String(s.n), { "text-anchor": "middle", "font-size": 11.5, "font-weight": "700", fill: "#fff" });
      var ls = wrap(s.t, bw - 44, fs), y0 = y + Math.max(22, (bh - ls.length * lh) / 2 + 10);
      ls.forEach(function (ln, k) {
        P.txt(svg, x + 36, y0 + k * lh, ln, { "font-size": fs, fill: "#111827" });
      });
    });
    var ac = "#6b7280", aw = 1.6, my1 = top + bh / 2, my2 = top + bh + gap + bh / 2;
    // 1 -> 2
    P.el("line", { x1: bw + 4, x2: bw + gap - 4, y1: my1, y2: my1, stroke: ac, "stroke-width": aw }, svg); P.arrowHead(svg, bw + gap - 3, my1, 0, 7, ac);
    // 2 -> 3
    var cx2 = bw + gap + bw / 2;
    P.el("line", { x1: cx2, x2: cx2, y1: top + bh + 4, y2: top + bh + gap - 4, stroke: ac, "stroke-width": aw }, svg); P.arrowHead(svg, cx2, top + bh + gap - 3, 90, 7, ac);
    // 3 -> 4
    P.el("line", { x1: bw + gap - 4, x2: bw + 4, y1: my2, y2: my2, stroke: ac, "stroke-width": aw }, svg); P.arrowHead(svg, bw + 3, my2, 180, 7, ac);
    // 4 -> 1
    var cx1 = bw / 2;
    P.el("line", { x1: cx1, x2: cx1, y1: top + bh + gap - 4, y2: top + bh + 4, stroke: ac, "stroke-width": aw }, svg); P.arrowHead(svg, cx1, top + bh + 3, -90, 7, ac);
    P.halo(P.txt(svg, cx1 + 8, top + bh + gap / 2 + 4, "repeat", { "font-size": 11, fill: "#6b7280", "font-style": "italic" }));
    wrap("Stop when no lighter passing section appears in successive batches; the pick is then checked at every imperfection case (0.94t and 1.55t, both signs).", W - 4, 11).forEach(function (ln, k) {
      P.txt(svg, 0, H - bot + 14 + k * 13.5, ln, { "font-size": 11, fill: "#374151", "font-style": "italic" });
    });
  }
  function rng(k, n) {
    var v = C.designs.map(function (d) { return d[k]; });
    return Math.min.apply(null, v).toFixed(n) + "–" + Math.max.apply(null, v).toFixed(n);
  }
  function renderSetup() {
    var sr = C.search_runs, R = C.stage_runs;
    var nsec = C.designs.filter(function (d) { return d.stage !== "space-filling control"; }).length;
    var fe = sr ? sr.total + " analyses on " + sr.sections + " sections; pick at analysis " + C.gp_search.reach + " (control: " + sr.ctl_sections + " sections, " + sr.ctl_runs + " analyses)"
      : C.n_runs + " analyses on " + nsec + " sections" + (C.reach ? "; pick at analysis " + C.reach : "");
    var kv = [
      ["Dimensions", "web depth h, flange b, lip c, thickness t (stock gauges)"],
      ["Range analysed", "h " + rng("h", 0) + ", b " + rng("b", 0) + ", c " + rng("c", 0) + ", t " + rng("t", 1) + " mm"],
      ["Surrogate", "GP on FE moment ÷ yield moment, one length scale each"],
      ["Abaqus analyses", fe]
    ];
    $("setupKv").innerHTML = kv.map(function (p) { return '<div class="k">' + esc(p[0]) + '</div><div class="v">' + esc(p[1]) + "</div>"; }).join("");
  }

  /* ---------- leave-one-out chart ---------- */
  function drawLoo(svg, W, H) {
    P.setSize(svg, W, H);
    var R = rows(), lo = 1e9, hi = -1e9;
    R.forEach(function (r) { lo = Math.min(lo, r.fe, r.pred - 2 * r.sd); hi = Math.max(hi, r.fe, r.pred + 2 * r.sd); });
    lo = Math.floor(lo) - 0.5; hi = Math.ceil(hi) + 0.5;
    var F = P.axes(svg, W, H, { xlim: [lo, hi], ylim: [lo, hi], xlabel: "FE moment resistance, " + TNAME[state.t] + " (kN m)", ylabel: "Surrogate prediction, design left out (kN m)", xgap: 80, ygap: 46 });
    var g = F.plotG, a = F.x0, b = F.x1;
    P.el("path", { d: "M" + F.X(a) + "," + F.Y(a * 1.1) + "L" + F.X(b) + "," + F.Y(b * 1.1) + "L" + F.X(b) + "," + F.Y(b * 0.9) + "L" + F.X(a) + "," + F.Y(a * 0.9) + "Z", fill: "rgba(22,163,74,0.06)" }, g);
    [1.1, 0.9].forEach(function (f) { P.el("line", { x1: F.X(a), y1: F.Y(a * f), x2: F.X(b), y2: F.Y(b * f), stroke: "#16a34a", "stroke-width": 1, "stroke-dasharray": "5 4", opacity: 0.7 }, g); });
    P.el("line", { x1: F.X(a), y1: F.Y(a), x2: F.X(b), y2: F.Y(b), stroke: "#111827", "stroke-width": 1.2 }, g);
    P.halo(P.txt(svg, F.X(b) - 8, F.Y(b * 1.1) + 26, "+10 %", { "text-anchor": "end", "font-size": 11, fill: "#15803d" }));
    R.forEach(function (r) {
      P.el("line", { x1: F.X(r.fe), x2: F.X(r.fe), y1: F.Y(r.pred - 2 * r.sd), y2: F.Y(r.pred + 2 * r.sd), stroke: "#94a3b8", "stroke-width": 1, opacity: 0.8 }, g);
    });
    var order = R.map(function (r, i) { return i; }).sort(function (i, j) { return (R[i].i === state.sel) - (R[j].i === state.sel); });
    order.forEach(function (i) {
      var r = R[i], st = r.d.stage, S = STAGE[st], x = F.X(r.fe), y = F.Y(r.pred);
      var out = Math.abs(r.pred - r.fe) > 2 * r.sd;
      var shape = isWin(r.d) ? "diamond" : S.shape, fill = isWin(r.d) ? "#16a34a" : S.fill;
      if (r.i === state.sel) P.el("circle", { cx: x, cy: y, r: 12, fill: "none", stroke: "#2563eb", "stroke-width": 2 }, g);
      var m = P.marker(g, x, y, shape, fill, isWin(r.d) ? 5.5 : 5, out ? "#dc2626" : S.ring);
      m.style.cursor = "pointer";
      var e = err(r);
      var tip = "<b>" + esc(dimTxt(r)) + "</b> mm<br>" + r.mass.toFixed(3) + " kg/m · " + esc(S.name) + "<br>FE " + r.fe.toFixed(2) + " kN m · surrogate " + r.pred.toFixed(2) + " ± " + (2 * r.sd).toFixed(2) + "<br>error " + (e >= 0 ? "+" : "") + e.toFixed(1) + " %";
      m.addEventListener("mousemove", function (ev) { P.showTip(ev, tip); });
      m.addEventListener("mouseleave", P.hideTip);
      m.addEventListener("click", function () { P.hideTip(); select(r.i); });
      if (st === "original" || isWin(r.d)) {
        var orig = st === "original";
        P.halo(P.txt(svg, orig ? x - 12 : x + 16, orig ? y + 22 : y + 30, orig ? C.short : (C.opt || "Surrogate's pick"), { "text-anchor": orig ? "end" : "start", "font-size": 11.5, "font-weight": "700", fill: orig ? "#111827" : "#15803d" }));
      }
    });
    var hasCtl = C.designs.some(function (d) { return d.stage === "space-filling control"; });
    P.legend(svg, F, [
      { kind: "circle", color: STAGE["initial sample"].fill, name: "Initial sample" },
      { kind: "circle", color: STAGE["surrogate-guided"].fill, name: "Chosen by the surrogate" }]
      .concat(hasCtl ? [{ kind: "circle", color: STAGE["space-filling control"].fill, ring: "#9ca3af", name: "Control sample" }] : [])
      .concat([{ kind: "square", color: "#111827", name: C.short + " (original)" }])
      .concat(C.best_idx != null ? [{ kind: "diamond", color: "#16a34a", name: C.opt || "surrogate's pick" }] : []).concat([
      { kind: "circle", color: "#fff", ring: "#dc2626", name: "Outside ± 2 sd" },
      { kind: "line", color: "#94a3b8", name: "± 2 sd of the prediction" }
    ]), "bottom-right");
    var s = summ();
    $("looLab").textContent = C.short + ", " + KSHORT[state.k] + ", " + TNAME[state.t];
    $("looNote").textContent = "Each of the " + s.n + " analysed designs is left out in turn and predicted from the other " + (s.n - 1) +
      ", with the kernel settings fitted to all " + s.n + ". Shaded band: within ± 10 % of FE. Click a point to select it." +
      (C.loo_source === "page" ? " Computed for this page with the same method as the benchmark check; no new FE." : "");
  }

  /* ---------- how each design was chosen ---------- */
  function drawChoose(svg, W, H) {
    P.setSize(svg, W, H);
    var BS = BASE(), pts = C.designs.filter(function (d) { return d.mmin != null; });
    var xs = pts.map(function (d) { return d.mass; }), ys = pts.map(function (d) { return d.mmin; });
    var xa = Math.min.apply(null, xs), xb = Math.max.apply(null, xs), ya = Math.min.apply(null, ys), yb = Math.max.apply(null, ys);
    var F = P.axes(svg, W, H, { xlim: [xa - 0.1, xb + 0.1], ylim: [ya - 0.5, yb + 0.8], xlabel: "Weight (kg/m)", ylabel: "Lowest FE moment analysed (kN m)", xgap: 70, ygap: 40, m: { l: 52, r: 12 } });
    var g = F.plotG;
    P.el("rect", { x: F.m.l, y: F.m.t, width: Math.max(0, F.X(BS.mass) - F.m.l), height: Math.max(0, F.Y(BS.mmin) - F.m.t), fill: "rgba(22,163,74,0.06)" }, g);
    P.txt(svg, F.m.l + 8, F.m.t + 15, "lighter, and as strong in the cases run", { "font-size": 11, fill: "#15803d", "font-style": "italic" });
    P.el("line", { x1: F.m.l, x2: F.m.l + F.pw, y1: F.Y(BS.mmin), y2: F.Y(BS.mmin), stroke: "#111827", "stroke-width": 1, "stroke-dasharray": "6 4" }, g);
    P.el("line", { x1: F.X(BS.mass), x2: F.X(BS.mass), y1: F.m.t, y2: F.m.t + F.ph, stroke: "#6b7280", "stroke-width": 1, "stroke-dasharray": "4 4" }, g);
    var orderK = { "space-filling control": 0, "initial sample": 1, "surrogate-guided": 2, original: 3 };
    pts.slice().sort(function (a, b) { return orderK[a.stage] - orderK[b.stage]; }).forEach(function (d) {
      var S = STAGE[d.stage], win = isWin(d), x = F.X(d.mass), y = F.Y(d.mmin);
      var m = P.marker(g, x, y, win ? "diamond" : S.shape, win ? "#16a34a" : S.fill, win ? 5.5 : 4.5, S.ring);
      var tip = "<b>" + esc(dimTxt(d)) + "</b> mm<br>" + esc(S.name) + "<br>" + d.mass.toFixed(3) + " kg/m · lowest of " + d.ncase + " case" + (d.ncase > 1 ? "s" : "") + ": " + d.mmin.toFixed(2) + " kN m";
      m.addEventListener("mousemove", function (ev) { P.showTip(ev, tip); });
      m.addEventListener("mouseleave", P.hideTip);
      if (win) P.halo(P.txt(svg, x - 10, y - 10, C.opt || "Surrogate's pick", { "text-anchor": "end", "font-size": 11.5, "font-weight": "700", fill: "#15803d" }));
      if (d.base) P.halo(P.txt(svg, x + 9, y + 15, C.short, { "font-size": 11.5, "font-weight": "700", fill: "#111827" }));
    });
    var n = {}; C.designs.forEach(function (d) { n[d.stage] = (n[d.stage] || 0) + 1; });
    $("chooseNote").textContent = (n["surrogate-guided"] || 0) + " sections chosen by the surrogate and " + (n["initial sample"] || 0) + " in the initial sample" +
      (n["space-filling control"] ? ", plus " + n["space-filling control"] + " in a control sample run beside the search with the same budget" : "") +
      ". Partly analysed sections show the lowest case run (the search stops analysing a section once it falls short)." + (C.target_note ? " " + C.target_note : "");
  }

  /* ---------- search history (Gaussian-process search only) ---------- */
  function drawRace(svg, W, H) {
    P.setSize(svg, W, H);
    var bm = C.base_mass, curve = C.gp_search ? C.gp_search.curve : C.curve, n = curve.length;
    var series = [{ name: "Gaussian-process search", pts: curve.map(function (v, i) { return [i + 1, v]; }), color: "#2563eb", width: 2.4, step: true }];
    var lo = C.best != null ? C.best : bm * 0.96;
    var ylo = lo - (bm - lo) * 0.35 - bm * 0.005, yhi = bm + (bm - lo) * 0.25 + bm * 0.005;
    var F = P.lines(svg, W, H, series, {
      xlim: [0, n], ylim: [ylo, yhi], xlabel: "Abaqus analyses run", ylabel: "Lightest section passing all four cases (kg/m)", xgap: 70, ygap: 40, m: { l: 58, r: 14 },
      hlines: [{ y: bm, label: C.short + " (original) " + bm.toFixed(3) + " kg/m", color: "#111827" }],
      hover: function (s, p) { return "<b>After " + p[0] + " analyses</b><br>" + (p[1] != null ? p[1].toFixed(3) + " kg/m" : "no lighter section passes yet"); }
    });
    if (C.best != null) {
      var gr = reachRuns(), gx = F.X(gr), gy = F.Y(C.best);
      P.marker(svg, gx, gy, "diamond", "#2563eb", 5.5);
      P.halo(P.txt(svg, Math.min(gx, F.m.l + F.pw - 80), gy + 20, "Pick at analysis " + gr, { "text-anchor": "middle", "font-size": 11.5, "font-weight": "700", fill: "#1d4ed8" }));
    } else {
      P.halo(P.txt(svg, F.m.l + F.pw / 2, F.m.t + F.ph / 2 + 22, "No lighter section has passed all four cases", { "text-anchor": "middle", "font-size": 12, fill: "#6b7280", "font-style": "italic" }));
    }
    var sr = C.search_runs;
    $("raceTitle").textContent = "Search history: Gaussian-process search";
    $("raceNote").textContent = (sr
      ? "The " + sr.total + " analyses of the search on " + sr.sections + " sections (control sample left out). "
      : "Every analysis of this campaign (" + C.n_runs + "), in order. ") +
      (C.best != null && C.status === "recheck" ? "First design at " + pct(C.best).toFixed(1) + " % lighter (" + C.best.toFixed(3) + " kg/m) at analysis " + reachRuns() + "; after the damping correction it is at the limit (−0.07 % at 0.94t), as is the search's other 5.5 % design (h 180, b 62, c 18, t 1.5, run 70). Optimised_UltraZED™2 170160, with a margin, came from the particle swarm benchmark at run 199. "
        : C.best != null ? "Lightest passing: " + C.best.toFixed(3) + " kg/m (" + pct(C.best).toFixed(1) + " % lighter) at analysis " + reachRuns() + ". " : "") +
      "The line uses peak FE moments before the damping correction. See the Optimisation page for both searches.";
  }

  /* ---------- results ---------- */
  function renderTiles() {
    var s = summ(), o = summ(state.k === "matern52" ? "rbf" : "matern52");
    var other = KNAME[state.k === "matern52" ? "rbf" : "matern52"];
    $("resLab").textContent = C.short;
    var t = [
      { lab: "Leave-one-out R²", val: s.r2.toFixed(2), cls: "acc", sub: other + ": " + o.r2.toFixed(2) },
      { lab: "Prediction error", val: s.rmse.toFixed(2) + "<small>kN m RMSE</small>", cls: "", sub: "mean " + s.mape.toFixed(1) + " %; " + other.split(" ")[0] + " " + o.rmse.toFixed(2) + " kN m" },
      C.best != null
        ? { lab: "Analyses to the surrogate's pick", val: reachRuns() + "<small>of " + (C.search_runs ? C.search_runs.total : C.n_runs) + "</small>", cls: "warnv", sub: C.status === "recheck" ? "at the limit, corrected" : "provisional" }
        : { lab: "FE analyses so far", val: C.n_runs + "", cls: "", sub: C.status === "running" ? "campaign still running" : "search finished" },
      C.best != null
        ? { lab: "Surrogate's pick", val: C.best.toFixed(3) + "<small>kg/m</small>", cls: "warnv", sub: pct(C.best).toFixed(1) + " % lighter than " + C.base_mass.toFixed(3) + " kg/m" }
        : { lab: "Surrogate's pick", val: "none<small>yet</small>", cls: "", sub: "original " + C.base_mass.toFixed(3) + " kg/m" }
    ];
    $("tiles").innerHTML = t.map(function (x) {
      return '<div class="tile"><div class="lab">' + esc(x.lab) + '</div><div class="val ' + x.cls + '">' + x.val + '</div><div class="sub2">' + esc(x.sub) + "</div></div>";
    }).join("");
  }
  function renderKernel() {
    var S = C.loo[state.t], ks = ["matern52", "rbf"];
    $("kernLab").textContent = "(leave-one-out, " + S.matern52.n + " designs)";
    var cols = [["rmse", "RMSE<br>kN m", 2, -1], ["r2", "R²", 3, 1], ["mape", "Mean<br>error", 1, -1], ["maxerr", "Largest<br>error", 1, -1], ["in2sd", "Within<br>± 2 sd", 0, 1], ["lml", "Log<br>ML", 1, 1]];
    var best = {};
    cols.forEach(function (c) { var a = S.matern52[c[0]], b = S.rbf[c[0]]; best[c[0]] = a === b ? null : ((a - b) * c[3] > 0 ? "matern52" : "rbf"); });
    var h = "<thead><tr><th>GP kernel</th>" + cols.map(function (c) { return "<th>" + c[1] + "</th>"; }).join("") + "</tr></thead><tbody>";
    ks.forEach(function (k) {
      h += '<tr data-k="' + k + '"' + (k === state.k ? ' class="sel"' : "") + "><td title=\"" + esc(KNAME[k]) + "\">" + esc(KSHORT[k]) + "</td>" + cols.map(function (c) {
        var v = S[k][c[0]], u = c[0] === "mape" || c[0] === "maxerr" || c[0] === "in2sd" ? " %" : "";
        return '<td class="' + (best[c[0]] === k ? "best" : "") + '">' + v.toFixed(c[2]) + u + "</td>";
      }).join("") + "</tr>";
    });
    $("kernTable").innerHTML = h + "</tbody>";
    Array.prototype.forEach.call($("kernTable").querySelectorAll("tbody tr"), function (tr) {
      tr.addEventListener("click", function () { setK(tr.getAttribute("data-k")); });
    });
    var wr = worstRow();
    $("kernFoot").innerHTML = "Green: better of the two. Log ML: log marginal likelihood (higher is better). Largest error: " +
      esc(dimTxt(wr)) + " (" + (err(wr) >= 0 ? "+" : "") + err(wr).toFixed(0) + " %).";
  }
  function worstRow() { var R = rows(), w = R[0]; R.forEach(function (r) { if (Math.abs(err(r)) > Math.abs(err(w))) w = r; }); return w; }
  function drawShap(svg, W, H) {
    var Sh = C.shap, rws = Sh.rows, vmax = rws[0].share;
    var m = { l: 120, r: 92, t: 22, b: 2 }, pw = W - m.l - m.r, gap = (H - m.t - m.b) / rws.length, bh = Math.min(11, gap / 2 - 2);
    var X = function (v) { return m.l + v / vmax * pw; };
    P.el("rect", { x: m.l, y: 5, width: 10, height: 10, rx: 2, fill: "#2563eb" }, svg);
    var t1 = P.txt(svg, m.l + 14, 14, "Gaussian process", { "font-size": 11, fill: "#374151" });
    var lx = m.l + 28 + t1.getComputedTextLength();
    P.el("rect", { x: lx, y: 5, width: 10, height: 10, rx: 2, fill: "#cbd5e1" }, svg);
    P.txt(svg, lx + 14, 14, "XGBoost check", { "font-size": 11, fill: "#374151" });
    rws.forEach(function (r, j) {
      var y = m.t + gap * j + (gap - 2 * bh - 2) / 2;
      P.txt(svg, m.l - 8, y + bh + 4, SNAME[r.k], { "text-anchor": "end", "font-size": 12, fill: "#111827", "font-weight": j < 3 ? "700" : "400" });
      P.el("rect", { x: m.l, y: y, width: Math.max(1, X(r.share) - m.l), height: bh, rx: 2, fill: "#2563eb" }, svg);
      P.txt(svg, X(r.share) + 5, y + bh, Math.round(r.share * 100) + " % · " + r.kNm.toFixed(2) + " kN m", { "font-size": 11, fill: "#111827", "font-weight": "700" });
      P.el("rect", { x: m.l, y: y + bh + 2, width: Math.max(1, X(r.xgb) - m.l), height: bh, rx: 2, fill: "#cbd5e1" }, svg);
    });
  }
  function drawArd(svg, W, H) {
    P.setSize(svg, W, H);
    P.el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var useShap = state.a === "shap" && !!C.shap;
    $("ardLab").textContent = useShap ? "(" + C.shap.n + " FE results)" : "(length scales)";
    if (useShap) return drawShap(svg, W, H);
    var S = C.loo[state.t], k = state.k, ko = k === "matern52" ? "rbf" : "matern52";
    var rws = DIMS.map(function (d, i) { return { d: d, a: 1 / S[k].ls[i], b: 1 / S[ko].ls[i], la: S[k].ls[i] }; }).sort(function (p, q) { return q.a - p.a; });
    var vmax = Math.max.apply(null, rws.map(function (r) { return Math.max(r.a, r.b); }));
    var m = { l: 108, r: 70, t: 24, b: 4 }, pw = W - m.l - m.r, ph = H - m.t - m.b, gap = Math.min(ph / rws.length, 44), bh = Math.min(11, gap / 2 - 3);
    var X = function (v) { return m.l + v / vmax * pw; };
    P.el("rect", { x: m.l, y: 5, width: 10, height: 10, rx: 2, fill: "#2563eb" }, svg);
    var t1 = P.txt(svg, m.l + 14, 14, KNAME[k], { "font-size": 11, fill: "#374151" });
    var lx = m.l + 28 + t1.getComputedTextLength();
    P.el("rect", { x: lx, y: 5, width: 10, height: 10, rx: 2, fill: "#cbd5e1" }, svg);
    P.txt(svg, lx + 14, 14, KNAME[ko], { "font-size": 11, fill: "#374151" });
    rws.forEach(function (r, j) {
      var y = m.t + gap * j + (gap - 2 * bh - 3) / 2;
      P.txt(svg, m.l - 8, y + bh + 5, DNAME[r.d], { "text-anchor": "end", "font-size": 12, fill: "#111827", "font-weight": j < 2 ? "700" : "400" });
      P.el("rect", { x: m.l, y: y, width: Math.max(1, X(r.a) - m.l), height: bh, rx: 2, fill: "#2563eb" }, svg);
      P.txt(svg, X(r.a) + 5, y + bh - 2, "ℓ = " + r.la.toFixed(2), { "font-size": 11, fill: "#111827", "font-weight": "700" });
      P.el("rect", { x: m.l, y: y + bh + 3, width: Math.max(1, X(r.b) - m.l), height: bh, rx: 2, fill: "#cbd5e1" }, svg);
    });
    $("ardFoot").textContent = "Length scale ℓ on dimensions scaled to 0 to 1: the shorter ℓ, the faster the normalised strength (FE moment ÷ yield moment) changes with that dimension. The ranking is specific to this study and case. Bars show 1/ℓ.";
  }

  /* ---------- what this shows ---------- */
  function renderTake() {
    var L = C.loo, t = state.t, m = L[t].matern52, r = L[t].rbf;
    function top2(tt) { return DIMS.map(function (d, i) { return [d, L[tt][state.k].ls[i]]; }).sort(function (a, b) { return a[1] - b[1]; }).slice(0, 2).map(function (p) { return DNAME[p[0]].replace(/ [hbct]$/, "").toLowerCase(); }); }
    var mw = m.r2 > r.r2 + 0.005, rw = r.r2 > m.r2 + 0.005;
    var lmlBoth = L.worst.matern52.lml > L.worst.rbf.lml && L.nominal.matern52.lml > L.nominal.rbf.lml;
    var k1 = mw ? "<b>Matérn 5/2 kernel (GP) fits slightly better</b> than Gaussian on these " + m.n + " designs: R² " + m.r2.toFixed(2) + " against " + r.r2.toFixed(2) +
        (lmlBoth ? ", higher likelihood for both moments." : ".") + (m.r2 < 0.8 ? " Both fits are weak on this model so far." : "")
      : rw ? "<b>Here the Gaussian kernel fits slightly better:</b> R² " + r.r2.toFixed(2) + " against " + m.r2.toFixed(2) + " for the Matérn 5/2 kernel, on " + m.n + " designs."
      : "<b>Both kernels fit about equally well here:</b> R² " + m.r2.toFixed(2) + " (Matérn 5/2) and " + r.r2.toFixed(2) + " (Gaussian), on " + m.n + " designs.";
    var w = top2("worst"), n = top2("nominal"), s = L[t][state.k];
    var items = [k1,
      C.shap ? "<b>SHAP: thickness explains about half the moment</b>, then web depth and lip; flange width 4 %, although its length scale is short."
        : "<b>It learns which dimensions matter.</b> Weakest case: " + w[0] + " and " + w[1] + "; for +0.94t alone: " + n[0] + " and " + n[1] + " (" + KSHORT[state.k] + ").",
      "<b>" + s.in2sd.toFixed(0) + " % of left-out results fall within ± 2 sd</b>, where about 95 % would be ideal" + (s.in2sd < 93 ? ": slightly too narrow, so every pick is confirmed by FE." : "; every pick is still confirmed by FE.")];
    if (C.gp_search) items.push("<b>Cheaper route, not the lead:</b> 5.5 % at analysis " + C.gp_search.reach + " of " + C.gp_search.runs + " (swarm: 132), at the limit; Optimised_UltraZED™2 170160, with a margin, came from the swarm.");
    else if (m.n < 20) items.push("<b>Few designs (" + m.n + "):</b> read these fits as indicative only.");
    $("takeLab").textContent = C.short;
    $("takeList").innerHTML = items.map(function (x) { return "<li>" + x + "</li>"; }).join("");
  }

  /* ---------- sources ---------- */
  function renderSources() {
    var S = [
      ["Gaussian processes", "Rasmussen CE, Williams CKI (2006). Gaussian Processes for Machine Learning. MIT Press, Cambridge, MA.", null],
      ["Expected improvement (basis of the score)", "Jones DR, Schonlau M, Welch WJ (1998). Efficient global optimization of expensive black-box functions. Journal of Global Optimization 13:455–492.", "10.1023/A:1008306431147"],
      ["SHAP", "Lundberg SM, Lee S-I (2017), NeurIPS 30; used for cold-formed steel by Mojtabaei SM, Becque J, Hajirasouliha I, Khandan R (2023). Thin-Walled Structures 184:110518.", "10.1016/j.tws.2022.110518"],
      ["Kriging on these zeds", "Qadir SJ, Nguyen VB, Hajirasouliha I, Ceranic B, Tracada E, English MA (2022). Shape optimisation of cold roll formed sections considering effects of cold working. Thin-Walled Structures 170:108576 (kriging surrogate with Gaussian correlation, Eqs 2 to 5).", "10.1016/j.tws.2021.108576"],
    ];
    var foot = '<div class="src"><span class="role">Software:</span> surrogate, search and post-processing written in Python; every pick analysed in Abaqus (GMNIA).</div><div class="src"><span class="role">Sections:</span> UltraZED™2 170160 is modelled from the tested specimen Z-W170T1.6, with its measured dimensions and yield strength (Nguyen et al. 2017, Table 2); UltraZED™2 145150, 200250 and 255250 from specimens Z-W145T1.5, Z-W200T2.5 and Z-W255T2.5 of the same paper.</div>';
    $("srcList").innerHTML = S.map(function (s) {
      return '<div class="src"><span class="role">' + esc(s[0]) + ":</span> " + esc(s[1]) + (s[2] ? ' <a href="https://doi.org/' + s[2] + '" target="_blank" rel="noopener">doi:' + s[2] + "</a>" : "") + "</div>";
    }).join("") + foot;
  }

  /* ---------- state ---------- */
  function select(i) { state.sel = i; renderInputs(); redraw("looBox"); }
  function setC(ci) {
    state.c = ci; C = ALL[ci];
    state.sel = C.best_idx != null ? C.best_idx : C.base;
    renderStatus(); renderSetup(); renderSources(); renderAll();
    drawBox("chooseBox", drawChoose); drawBox("raceBox", drawRace);
  }
  function setA(a) { state.a = a; segOn("ardSeg", "a", a); drawBox("ardBox", drawArd); }
  function syncArdSeg() {
    var b = $("ardSeg").querySelector('[data-a="shap"]');
    b.disabled = !C.shap; b.title = C.shap ? "" : "SHAP study: UltraZED™2 170160 only";
    segOn("ardSeg", "a", C.shap ? state.a : "ard");
  }
  function setK(k) { state.k = k; segOn("kSeg", "k", k); renderAll(); }
  function setT(t) { state.t = t; segOn("tSeg", "t", t); renderAll(); }
  function segOn(id, attr, v) { Array.prototype.forEach.call($(id).querySelectorAll("button"), function (b) { b.classList.toggle("on", b.getAttribute("data-" + attr) === v); }); }
  function renderAll() {
    syncArdSeg(); renderKpis(); renderInputs(); renderTiles(); renderKernel(); renderTake();
    drawBox("looBox", drawLoo); drawBox("ardBox", drawArd);
  }
  function step(dlt) {
    var ids = sorted().map(function (o) { return o.i; }), p = ids.indexOf(state.sel);
    select(ids[Math.max(0, Math.min(ids.length - 1, p + dlt))]);
  }

  Array.prototype.forEach.call($("ardSeg").querySelectorAll("button"), function (b) { b.addEventListener("click", function () { if (!b.disabled) setA(b.getAttribute("data-a")); }); });
  Array.prototype.forEach.call($("kSeg").querySelectorAll("button"), function (b) { b.addEventListener("click", function () { setK(b.getAttribute("data-k")); }); });
  Array.prototype.forEach.call($("tSeg").querySelectorAll("button"), function (b) { b.addEventListener("click", function () { setT(b.getAttribute("data-t")); }); });
  $("desSel").addEventListener("change", function () { select(+this.value); });
  $("prevBtn").addEventListener("click", function () { step(-1); });
  $("nextBtn").addEventListener("click", function () { step(1); });
  $("worstBtn").addEventListener("click", function () { select(worstRow().i); });
  $("campSel").innerHTML = ALL.map(function (c, i) { return '<option value="' + i + '">' + esc(c.name) + "</option>"; }).join("");
  $("campSel").addEventListener("change", function () { setC(+this.value); });
  document.addEventListener("keydown", function (e) {
    if (e.target && e.target.tagName === "SELECT") return;
    if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowRight") step(1);
  });
  $("looSvg").addEventListener("click", function () { P.exportSvg($("looBox").querySelector("svg"), "surrogate-leave-one-out.svg"); });
  $("chooseSvg").addEventListener("click", function () { P.exportSvg($("chooseBox").querySelector("svg"), "how-designs-were-chosen.svg"); });
  $("raceSvg").addEventListener("click", function () { P.exportSvg($("raceBox").querySelector("svg"), "gp-search-history.svg"); });

  // start on the full benchmark (UltraZED 170160, computing cluster) and the surrogate's pick
  drawBox("loopBox", drawLoop);
  setC(0);
})();
