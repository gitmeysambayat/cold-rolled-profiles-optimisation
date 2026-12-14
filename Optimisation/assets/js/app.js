/* Section optimisation explorer: page logic.
   Data: window.CAMPAIGNS, window.CAMPAIGN_SUMMARY, window.SEARCH_COMPARE. */
(function () {
  "use strict";
  var C = (window.CAMPAIGNS || []).slice(), SUM = window.CAMPAIGN_SUMMARY || [], RACE = window.SEARCH_COMPARE || null, P = window.PLOT;
  var $ = function (id) { return document.getElementById(id); };
  var CASES = ["+0.94", "-0.94", "+1.55", "-1.55"];
  /* label of an imperfection case, with a true minus sign */
  function caseLab(k) { return String(k).replace("-", "\u2212") + "t"; }
  var BASES = { "0.94": ["+0.94", "-0.94"], "1.55": ["+1.55", "-1.55"] };
  var COL = { base: "#111827", both: "#16a34a", b94: "#0891b2", b155: "#7c3aed", short: "#dc2626", partial: "#9ca3af", limit: "#d97706",
    orig: "#9ca3af", sel: "#2563eb", flag: "#f59e0b", pso: "#ea580c" };
  var BCOL = { both: COL.both, "0.94": COL.b94, "1.55": COL.b155 };
  var state = { c: 0, d: 0, basis: "both", y: "ratio", resp: "bars", prog: "race", pinned: [] };

  /* ---------- text helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function f(v, n) { return v == null || !isFinite(v) ? "n/a" : (+v).toFixed(n == null ? 2 : n); }
  function pct(a, b) { return 100 * (1 - a / b); }
  /* "5.5 % lighter" in green, "+3.2 % heavier" in grey */
  function lighter(m, base, plain) {
    var p = pct(m, base);
    if (Math.abs(p) < 0.05) return plain ? "same weight" : '<span class="muted">same weight</span>';
    var t = p > 0 ? p.toFixed(1) + " % lighter" : (-p).toFixed(1) + " % heavier";
    return plain ? t : '<span class="' + (p > 0 ? "lite" : "heavy") + '">' + t + "</span>";
  }
  function r1(v) { return Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : (+v).toFixed(1); }
  function tTxt(t) { return (+t).toFixed(2).replace(/0$/, ""); }
  function dimText(d) { return "h " + r1(d.h) + " · b " + r1(d.b1) + " · c " + r1(d.c1) + " · t " + tTxt(d.t); }
  /* Hadley product names: originals by catalogue code; the optimised designs named by Hadley's rule; other candidates keep dimensions */
  var CODE = { z170: "170160", plugin: "170160", z145: "145150", z200: "200250", z255: "255250" };
  var OPTD = { z145: "160/60/18/1.4", z200: "220/64/13/2.3" };
  function prodName(c, d) {
    var code = CODE[c.id]; if (!code) return null;
    if (d.base) return "UltraZED™2 " + code;
    var k = [Math.round(d.h), Math.round(d.b1), Math.round(d.c1), +(+d.t).toFixed(2)].join("/");
    return OPTD[c.id] === k ? "Optimised_UltraZED™2 " + code : null;
  }
  function dName(c, d) { var n = prodName(c, d); return n ? n : dimText(d); }
  function basesOf(b) { return b === "both" ? ["0.94", "1.55"] : [b]; }
  function checkName(b) { return b === "both" ? "0.94t and 1.55t" : b + "t"; }
  function impName(b) { return (b === "both" ? "imperfections " : "imperfection ") + checkName(b); }
  function bcls(b) { return b === "0.94" ? "c94" : b === "1.55" ? "c155" : "cboth"; }
  function active(bb) { return state.basis === "both" || state.basis === bb; }

  /* ---------- the strength check ----------
     One rule on every page: at one imperfection size a design holds when the weaker of its + and - results
     is more than 1 % above the original's, is weaker when more than 1 % below, and is at the limit in between;
     the weaker result is compared with the
     original's weaker result at the same size. */
  function weak(d, b) {
    var v = BASES[b].map(function (k) { return d.M[k]; }).filter(function (x) { return x != null; });
    return { v: v.length ? Math.min.apply(null, v) : null, complete: v.length === 2 };
  }
  function targets(c, designs) {
    var base = (designs || c.designs)[c.base];
    return { "0.94": weak(base, "0.94").v, "1.55": weak(base, "1.55").v };
  }
  /* state per size: pass / short / partial (one sign only, not below) / none (not analysed) */
  function one(c, d, b, designs) {
    var T = targets(c, designs)[b], w = weak(d, b), r = w.v != null && T ? w.v / T : null;
    var st = r == null ? "none" : r < 0.99 ? "short" : !w.complete ? "partial" : r <= 1.01 ? "limit" : "pass";
    return { r: r, v: w.v, T: T, complete: w.complete, st: st };
  }
  function judge(c, d, basis, designs) {
    var out = { r: {}, min: null, w: null }, sts = [];
    basesOf(basis).forEach(function (b) {
      var o = one(c, d, b, designs);
      out.r[b] = o; sts.push(o.st);
      if (o.r != null && (out.min == null || o.r < out.min)) { out.min = o.r; out.w = o.v; }
    });
    if (!basis || basis === "both") { out.r["0.94"] = out.r["0.94"] || one(c, d, "0.94", designs); out.r["1.55"] = out.r["1.55"] || one(c, d, "1.55", designs); }
    out.state = d.base ? "base" : sts.indexOf("short") >= 0 ? "short" : sts.every(function (s) { return s === "pass"; }) ? "pass" : sts.every(function (s) { return s === "pass" || s === "limit"; }) ? "limit" : sts.every(function (s) { return s === "none"; }) ? "none" : "partial";
    return out;
  }
  /* category for colouring, independent of the chosen check */
  function category(c, d) {
    if (d.base) return "base";
    var a = one(c, d, "0.94").st, b = one(c, d, "1.55").st;
    if (a === "pass" && b === "pass") return "both";
    if (a === "pass" && b === "short") return "b94";
    if (b === "pass" && a === "short") return "b155";
    if (a === "short" || b === "short") return "short";
    if ((a === "pass" || a === "limit") && (b === "pass" || b === "limit")) return "limit";
    return "partial";
  }
  var CAT = {
    base: { name: "original section", color: COL.base },
    both: { name: "holds with 0.94t and with 1.55t (> 1 % above)", color: COL.both },
    b94: { name: "holds with 0.94t, weaker with 1.55t", color: COL.b94 },
    b155: { name: "holds with 1.55t, weaker with 0.94t", color: COL.b155 },
    limit: { name: "at the limit (within 1 % of the original)", color: COL.limit },
    short: { name: "weaker than the original (> 1 % below)", color: COL.short },
    partial: { name: "not all four cases analysed", color: COL.partial }
  };
  function winner(c, basis, designs) {
    designs = designs || c.designs;
    var base = designs[c.base], best = null;
    designs.forEach(function (d, i) {
      if (d.base || d.mass >= base.mass) return;
      if (judge(c, d, basis, designs).state === "pass" && (best === null || d.mass < designs[best].mass)) best = i;
    });
    return best;
  }
  /* colour category under the chosen check */
  function catFor(c, d) {
    if (state.basis === "both" || d.base) return category(c, d);
    var st = one(c, d, state.basis).st;
    return st === "pass" ? (state.basis === "0.94" ? "b94" : "b155") : st === "limit" ? "limit" : st === "short" ? "short" : "partial";
  }
  function catName(k) {
    if (state.basis === "both") return CAT[k].name;
    if (k === "b94" || k === "b155") return "holds with " + state.basis + "t imperfection";
    if (k === "partial") return "± " + state.basis + "t not both analysed";
    return CAT[k].name;
  }
  var VERDICT = { base: "Original section", pass: "Holds", limit: "At the limit", short: "Weaker than the original", partial: "Not all cases analysed", none: "No converged result" };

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
  function emptyBox(id, msg) { boxes[id] = null; $(id).innerHTML = '<div class="empty">' + esc(msg) + "</div>"; }

  /* ---------- header ---------- */
  function renderKpis() {
    var runs = C.reduce(function (s, c) { return s + c.n_runs; }, 0), best = 0;
    C.forEach(function (c) { var w = winner(c, state.basis); if (w != null) best = Math.max(best, pct(c.designs[w].mass, c.designs[c.base].mass)); });
    var h = '<span class="kchip"><b>' + runs + "</b> FE analyses</span>";
    if (state.basis === "both" && RACE) {
      /* headline chip: the lead design (from the swarm benchmark); the lighter design at the limit is in the race note */
      var L = RACE.lead, T = RACE.tie;
      h += '<span class="kchip good" title="' + esc(L.design) + ", " + esc(L.by) + "; both imperfection sizes, damping-corrected; " + esc(L.check) + '">' + esc(L.design) + ": " + pct(L.mass, RACE.base_mass).toFixed(1) + " % lighter</span>";
    } else {
      h += best > 0 ? '<span class="kchip prov" title="Finer-mesh check of these designs still to run">Up to ' + best.toFixed(1) + " % lighter at " + state.basis + "t, provisional</span>"
        : '<span class="kchip">No lighter section holds at ' + state.basis + "t</span>";
    }
    $("kpis").innerHTML = h;
  }

  /* ---------- inputs ---------- */
  function cur() { return C[state.c]; }
  function fillCampaigns() {
    $("campSel").innerHTML = C.map(function (c, i) { return '<option value="' + i + '">' + esc(c.name) + " (" + c.n_runs + " analyses)</option>"; }).join("");
  }
  function fillDesigns() {
    var c = cur(), b = c.designs[c.base];
    $("desSel").innerHTML = c.designs.map(function (d, i) {
      var j = judge(c, d, state.basis);
      var lab = d.base ? prodName(c, d) + " (original): " + dimText(d) + ", " + f(d.mass, 3) + " kg/m"
        : (prodName(c, d) ? prodName(c, d) + ": " : "") + dimText(d) + ", " + f(d.mass, 3) + " kg/m (" + lighter(d.mass, b.mass, true) + ", " + VERDICT[j.state].toLowerCase() + ")";
      return '<option value="' + i + '">' + esc(lab) + "</option>";
    }).join("");
  }
  function select(ci, di, opts) {
    opts = opts || {};
    ci = Math.max(0, Math.min(C.length - 1, ci));
    var changed = ci !== state.c;
    state.c = ci;
    if (changed || opts.fill) { state.pinned = []; fillDesigns(); }
    var c = cur();
    var w = winner(c, state.basis);
    state.d = di == null ? (w != null ? w : c.base) : Math.max(0, Math.min(c.designs.length - 1, di));
    $("campSel").value = String(state.c);
    $("desSel").value = String(state.d);
    $("posText").textContent = (state.d + 1) + " of " + c.designs.length + ", lightest first";
    var hasCurves = c.curves && Object.keys(c.curves).length > 0;
    var cb = document.querySelector('#respSeg button[data-r="curves"]');
    cb.disabled = !hasCurves;
    cb.title = hasCurves ? "" : "Curves are stored for the Abaqus/CAE campaign only";
    if (!hasCurves && state.resp === "curves") setResp("bars", true);
    if (!opts.noHash) { try { history.replaceState(null, "", "#" + c.id + "/" + state.d); } catch (e) { /* some browsers block this on file:// */ } }
    renderAll();
  }
  function setBasis(b) {
    state.basis = b;
    document.querySelectorAll("#basisSeg button").forEach(function (x) { x.classList.toggle("on", x.dataset.b === b); });
    var kb = document.querySelector('#ySeg button[data-y="kNm"]');
    kb.disabled = b === "both";
    kb.title = b === "both" ? "Choose 0.94t only or 1.55t only to plot kN m" : "";
    if (b === "both" && state.y === "kNm") setY("ratio", true);
    renderExplain();
    fillDesigns();
    select(state.c, state.d);
  }
  function renderExplain() {
    var b = state.basis;
    $("explain").innerHTML = "Geometric imperfection: buckled shape applied + and &minus;, sized in thickness <i>t</i> (0.94<i>t</i> median, 1.55<i>t</i> 75 % of measured distortional imperfections). " +
      "A design holds when its weaker of + and &minus; is more than 1 % above the original's " +
      (b === "both" ? "at <b>both</b> sizes." : 'at <b class="' + bcls(b) + '">' + b + "<i>t</i></b>.");
  }
  function setY(y, quiet) {
    state.y = y;
    document.querySelectorAll("#ySeg button").forEach(function (x) { x.classList.toggle("on", x.dataset.y === y); });
    if (!quiet) renderSpace();
  }
  function setResp(r, quiet) {
    state.resp = r;
    document.querySelectorAll("#respSeg button").forEach(function (x) { x.classList.toggle("on", x.dataset.r === r); });
    $("curveBtns").style.display = r === "curves" ? "" : "none";
    $("respTitle").textContent = r === "curves" ? "Response curves" : "Imperfection cases";
    $("respNote").textContent = r === "curves" ? "Add curve overlays another design" : "Dashed line: original's weaker sign at that size";
    if (!quiet) renderResponse();
  }
  function setProg(p) {
    state.prog = p;
    document.querySelectorAll("#progSeg button").forEach(function (x) { x.classList.toggle("on", x.dataset.p === p); });
    renderProgress();
    renderSources();
  }

  /* ---------- cross-section ---------- */
  function renderSection() {
    var c = cur(), d = c.designs[state.d], b = c.designs[c.base];
    $("secLab").textContent = d.base ? "original" : "original and selected";
    var list = d.base ? [{ points: b.points, t: b.t, color: "#334155" }]
      : [{ points: b.points, t: b.t, color: "#cbd5e1", minw: 3 }, { points: d.points, t: d.t, color: COL.sel, opacity: 0.9 }];
    drawBox("secBox", function (svg, W, H) {
      P.sectionOverlay(svg, W, H, list, { legend: d.base ? null : [{ name: "original", color: "#cbd5e1" }, { name: "selected", color: COL.sel }] });
    });
    var rows = [["Depth h", "h"], ["Flanges b1 / b2", "b1", "b2"], ["Lips c1 / c2", "c1", "c2"],
      ["Thickness t", "t"], ["Stiffener depth A, out of web", "A"], ["Stiffener height D, from flange face", "D"]];
    var h = '<table class="dims3"><tr><th>mm</th><th><span class="sw" style="background:#cbd5e1"></span>Original</th>' +
      (d.base ? "" : '<th><span class="sw" style="background:' + COL.sel + '"></span>Selected</th>') + "</tr>";
    rows.forEach(function (r) {
      var n = r[1] === "t" ? 2 : 1, keys = r.slice(1);
      var bv = keys.map(function (k) { return f(b[k], n); }).join(" / "), dv = keys.map(function (k) { return f(d[k], n); }).join(" / ");
      var chg = keys.some(function (k) { return Math.abs(b[k] - d[k]) > 0.05; });
      h += "<tr><td>" + r[0] + "</td><td>" + bv + "</td>" + (d.base ? "" : '<td class="' + (chg ? "chg" : "") + '">' + dv + "</td>") + "</tr>";
    });
    h += "<tr><td>Weight (kg/m)</td><td>" + f(b.mass, 3) + "</td>" + (d.base ? "" : '<td class="chg">' + f(d.mass, 3) + " " + lighter(d.mass, b.mass) + "</td>") + "</tr></table>";
    $("dimTable").innerHTML = h;
  }

  /* ---------- campaign and sources ---------- */
  var BADGE = { checked: ["good", "Checked"], provisional: ["warn", "Provisional"], none: ["grey", "No lighter section"], running: ["info", "In progress"] };
  function renderCampaign() {
    var c = cur(), b = c.designs[c.base], T = targets(c);
    var bd = BADGE[c.status] || ["grey", c.status];
    var rows = [
      ["Original section", esc(prodName(c, b)) + ", " + f(b.mass, 3) + " kg/m"],
      [c.corrected ? "Original target, damping-corrected" : "Original strength (weaker of + and −)", basesOf(state.basis).map(function (bb) { return '<span class="' + bcls(bb) + '">' + f(T[bb]) + "</span> (" + bb + "t)"; }).join(" · ") + " kN m"],
      ["FE analyses", c.n_runs + " on " + (c.designs.length - 1) + " candidates, " + esc(c.where)]
    ];
    $("campInfo").innerHTML = '<div class="kv">' + rows.map(function (r) {
      return '<div class="k">' + esc(r[0]) + '</div><div class="v">' + r[1] + "</div>";
    }).join("") + "</div>" +
      '<div class="status"><span class="badge ' + bd[0] + '">' + esc(bd[1]) + "</span>" + esc(c.status_text) + "</div>";
  }
  var REF = {
    nguyen: { text: "Nguyen VB, Pham CH, Cartwright B, English MA (2017). Design of new cold rolled purlins by experimental testing and Direct Strength Method. <i>Thin-Walled Structures</i> 118:105–112.", doi: "10.1016/j.tws.2017.05.011" },
    schafer: { text: "Schafer BW, Peköz T (1998). Computational modeling of cold-formed steel: characterizing geometric imperfections and residual stresses. <i>Journal of Constructional Steel Research</i> 47(3):193–210.", doi: "10.1016/S0143-974X(98)00007-8" },
    qadir: { text: "Qadir SJ, Nguyen VB, Hajirasouliha I, Ceranic B, Tracada E, English MA (2022). Shape optimisation of cold roll formed sections considering effects of cold working. <i>Thin-Walled Structures</i> 170:108576.", doi: "10.1016/j.tws.2021.108576" },
    ye: { text: "Ye J, Becque J, Hajirasouliha I, Mojtabaei SM, Lim JBP (2018). Development of optimum cold-formed steel sections for maximum energy dissipation in uniaxial bending. <i>Engineering Structures</i> 161:55–67.", doi: "10.1016/j.engstruct.2018.01.070" }
  };
  /* only the sources behind what is on screen: campaign, imperfection check and search-method chart */
  function renderSources() {
    var c = cur(), list = [];
    list.push({ role: "Tests", ref: "nguyen" });
    if (state.basis === "both") list.push({ role: "0.94t (50 %) and 1.55t (75 %) imperfections", ref: "schafer", cls: "cboth" });
    else list.push({ role: state.basis + "t (" + (state.basis === "0.94" ? "50 %" : "75 %") + ") imperfection", ref: "schafer", cls: bcls(state.basis) });
    if (state.basis !== "0.94") list.push({ role: "1.55t used for Hadley zed sections", ref: "qadir", cls: "c155" });
    if (state.prog === "race" && RACE) list.push({ role: "PSO set-up compared", ref: "ye" });
    $("srcList").innerHTML = list.map(function (x) {
      var r = REF[x.ref];
      return '<div class="src"><b class="' + (x.cls || "") + '">' + esc(x.role) + ":</b> " + r.text +
        ' <a href="https://doi.org/' + r.doi + '" target="_blank" rel="noopener">doi:' + r.doi + "</a></div>";
    }).join("") + '<div class="src"><b>FE model:</b> Abaqus GMNIA shell model, see <a href="../Validation/index.html">Validation</a>.</div>';
  }

  /* ---------- design space ---------- */
  function renderSpace() {
    var c = cur(), b = c.designs[c.base], T = targets(c), w = winner(c, state.basis);
    var w94 = winner(c, "0.94"), w155 = winner(c, "1.55");
    var kN = state.y === "kNm" && state.basis !== "both";
    if (state.basis !== "both") { w94 = state.basis === "0.94" ? w : null; w155 = state.basis === "1.55" ? w : null; }
    $("spaceLab").innerHTML = '<span class="' + bcls(state.basis) + '">' + impName(state.basis) + "</span>";
    var pts = [], used = {};
    c.designs.forEach(function (d, i) {
      var j = judge(c, d, state.basis);
      var y = d.base ? (kN ? T[state.basis] : 1) : (kN ? j.w : j.min);
      if (y == null) return;
      var cat = catFor(c, d);
      used[cat] = 1;
      var isW = i === w, isW94 = i === w94, isW155 = i === w155;
      var shape = d.base ? "square" : (isW || isW94 || isW155) ? "diamond" : "circle";
      var fill = isW ? BCOL[state.basis] : isW94 ? COL.b94 : isW155 ? COL.b155 : CAT[cat].color;
      var j2 = judge(c, d, "both");
      var tip = "<b>" + (d.base ? esc(prodName(c, d)) + " (original)" : esc(dName(c, d)) + (prodName(c, d) ? "<br>" + esc(dimText(d)) : "")) + "</b><br>" + f(d.mass, 3) + " kg/m" + (d.base ? "" : ", " + lighter(d.mass, b.mass, true)) + "<br>" +
        ["0.94", "1.55"].map(function (bb) { var r = j2.r[bb]; return bb + "t: " + (r.v == null ? "not analysed" : f(r.v) + " kN m = " + f(r.r, 3) + " × original" + (r.complete ? "" : " (one sign only)")); }).join("<br>") +
        "<br>" + catName(cat) + (d.flags.length ? '<br><span style="color:#fbbf24">' + esc(d.flags.join("; ")) + "</span>" : "");
      var label = null;
      if (isW) label = "Lightest that holds " + checkName(state.basis) + ": " + f(d.mass, 3) + " kg/m, " + lighter(d.mass, b.mass, true);
      pts.push({
        x: d.mass, y: y, shape: shape, r: d.base || shape === "diamond" ? 7 : 5,
        fill: d.base ? COL.base : fill, ring: d.flags.length ? COL.flag : null, sel: i === state.d, z: shape === "diamond" ? 1 : 0,
        label: label, labelColor: isW ? "#14532d" : "#111827", tip: tip, onClick: function () { select(state.c, i); }
      });
    });
    var legend = ["base", "both", "b94", "b155", "limit", "short", "partial"].filter(function (k) { return used[k]; }).map(function (k) {
      return { name: catName(k), kind: k === "base" ? "square" : "circle", color: CAT[k].color };
    });
    legend.push({ name: state.basis === "both" ? "lightest that holds (colour = imperfection)" : "lightest that holds", kind: "diamond", color: state.basis === "both" ? "#6b7280" : BCOL[state.basis] });
    if (c.designs.some(function (d) { return d.flags.length; })) legend.push({ name: "numerical note, see tooltip", kind: "circle", color: "#fff", ring: COL.flag });
    drawBox("spaceBox", function (svg, W, H) {
      P.scatter(svg, W, H, pts, {
        xlabel: "Weight (kg/m)",
        ylabel: kN ? "FE moment, weaker of ± " + state.basis + "t (kN m)" : state.basis === "both" ? "FE moment ÷ original's (lower of 0.94t and 1.55t)" : "FE moment ÷ original's, imperfection " + state.basis + "t",
        hline: { y: kN ? T[state.basis] : 1, label: kN ? "Original: " + f(T[state.basis]) + " kN m" : "Original's strength (= 1.0)" },
        vline: { x: b.mass, label: "Original weight " + f(b.mass, 3) + " kg/m" },
        zone: { x: b.mass, y: kN ? T[state.basis] : 1 }, zoneLabel: "lighter, more efficient structural profiles",
        legend: legend, legendAt: "bottom-right"
      });
    });
  }

  /* ---------- search progress: GP against PSO, or this campaign ---------- */
  function renderProgress() {
    if (state.prog === "race" && RACE) return renderRace();
    $("raceTable").innerHTML = "";
    $("progTitle").textContent = "Search progress";
    $("progNote").textContent = "Lightest design that holds so far, " + impName(state.basis);
    var c = cur(), b = c.designs[c.base];
    var shadow = c.designs.map(function (d) { return { base: d.base, mass: d.mass, M: {} }; });
    var lines = { "0.94": [], "1.55": [], both: [] }, seen = {}, cloud = [];
    c.runs.forEach(function (r, i) {
      if (!seen[r[0]] && !c.designs[r[0]].base) { seen[r[0]] = 1; cloud.push({ x: i + 1, y: c.designs[r[0]].mass, r: 3, fill: "#d1d5db", tip: "Analysis " + (i + 1) + ": first run of " + esc(dimText(c.designs[r[0]])) + ", " + f(c.designs[r[0]].mass, 3) + " kg/m" }); }
      if (r[2] != null) { var k = (r[1] > 0 ? "+" : "") + r[1].toFixed(2); if (shadow[r[0]].M[k] == null) shadow[r[0]].M[k] = r[2]; }
      ["0.94", "1.55", "both"].forEach(function (bb) { var w = winner(c, bb, shadow); lines[bb].push([i + 1, w == null ? null : shadow[w].mass]); });
    });
    var ms = cloud.map(function (q) { return q.y; }).concat([b.mass]);
    var ylo = Math.min.apply(null, ms), yhi = Math.max.apply(null, ms), pad = (yhi - ylo) * 0.06 || 0.05;
    var show = state.basis === "both" ? ["0.94", "1.55", "both"] : [state.basis];
    var STY = { "0.94": { color: COL.b94, width: 2.2 }, "1.55": { color: COL.b155, width: 2.2, dash: "7 4" }, both: { color: COL.both, width: 2.6 } };
    var series = [{ name: "", pts: [], color: "#d1d5db", dots: cloud }].concat(show.map(function (k) {
      return { name: k, pts: lines[k], color: STY[k].color, step: true, width: STY[k].width, dash: STY[k].dash };
    }));
    var any = show.some(function (k) { return lines[k].some(function (p) { return p[1] != null; }); });
    drawBox("progBox", function (svg, W, H) {
      P.lines(svg, W, H, series, {
        xlabel: "FE analyses completed", ylabel: "Weight (kg/m)", xlim: [0, c.runs.length], ylim: [ylo - pad, yhi + pad],
        hlines: [{ y: b.mass, label: "Original " + f(b.mass, 3) + " kg/m", color: "#111827" }], legendAt: "bottom-right",
        legendItems: [{ name: "candidate (grey dot = its first analysis)", kind: "circle", color: "#d1d5db", r: 4 }].concat(show.map(function (k) {
          return { name: "lightest that holds, " + impName(k), kind: STY[k].dash ? "dash" : "line", color: STY[k].color };
        }))
      });
      if (!any) {
        var t = document.createElementNS("http://www.w3.org/2000/svg", "text");
        t.setAttribute("x", W / 2); t.setAttribute("y", H * 0.4); t.setAttribute("text-anchor", "middle"); t.setAttribute("font-size", "12.5"); t.setAttribute("fill", "#6b7280");
        t.setAttribute("paint-order", "stroke"); t.setAttribute("stroke", "#fff"); t.setAttribute("stroke-width", "4");
        t.textContent = "No lighter design has passed this check yet";
        svg.appendChild(t);
      }
    });
  }
  function renderRace() {
    var R = RACE, base = R.base_mass, COLS = { gp: COL.both, pso_pub: "#64748b", pso_wc: COL.pso };
    var NAME = { gp: "Gaussian-process surrogate", pso_pub: "PSO, published (+0.94t) + check", pso_wc: "PSO, four cases" };
    var M = {}; R.methods.forEach(function (m) { M[m.id] = m; });
    $("progTitle").textContent = "AI-informed surrogate vs swarm";
    $("progNote").textContent = "UltraZED™2 170160, same FE model";
    var series = R.methods.map(function (m) {
      var tip = esc(m.short) + "<br>" + f(m.dot[1], 3) + " kg/m, " + lighter(m.dot[1], base, true) + " after " + f(m.dot[0], 1) + " FE hours" +
        "<br>" + esc(m.design);
      return { name: m.short, pts: m.curve, color: COLS[m.id], step: true, width: m.id === "gp" ? 2.8 : 2.2, dash: m.id === "pso_pub" ? "6 4" : null,
        dots: [{ x: m.dot[0], y: m.dot[1], r: 5, fill: COLS[m.id], tip: tip }] };
    });
    var all = [base]; R.methods.forEach(function (m) { all.push(m.dot[1]); m.curve.forEach(function (p) { if (p[1] != null) all.push(p[1]); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), pad = (hi - lo) * 0.08;
    drawBox("progBox", function (svg, W, H) {
      P.lines(svg, W, H, series, {
        xlabel: "FE solver hours used", ylabel: "Lightest found (kg/m)", xlim: [0, Math.ceil(Math.max.apply(null, R.methods.map(function (m) { return m.hours; })) + 0.5)],
        ylim: [lo - pad, hi + pad], hlines: [{ y: base, label: "Original " + f(base, 3) + " kg/m", color: "#111827" }]
      });
    });
    var h = '<table class="race"><tr><th>Method (line colour)</th><th class="n">FE runs</th><th class="n">FE hours</th><th class="n">Lightest that holds, corrected</th></tr>';
    R.methods.forEach(function (m) {
      h += '<tr><td><span class="sw2" style="background:' + COLS[m.id] + '"></span>' + esc(NAME[m.id]) + '</td><td class="n">' + m.runs + (m.id === "pso_pub" ? " + checks" : "") + '</td><td class="n">' + (m.hours_text || f(m.hours, 1)) +
        '</td><td class="n">' + (m.best == null ? '<span class="muted">none holds</span>' : m.id === "gp" ? '<span class="muted">none; ' + f(m.best, 3) + " at the limit</span>" : f(m.best, 3) + " " + lighter(m.best, base)) + "</td></tr>";
    });
    var gp = M.gp, pub = M.pso_pub, wc = M.pso_wc;
    h += '</table><div class="racenote"><b>Worst case of four imperfections, damping-corrected.</b> Lead: ' + esc(RACE.lead.design) + ", " + f(wc.best, 3) + " kg/m, found by the four-case swarm at analysis " + wc.reach.runs + " (" + f(wc.reach.hours, 1) + " h); " + esc(RACE.lead.check) + ". " +
      "The surrogate (machine learning) reaches the same weight sooner, " + gp.reach.runs + " runs (" + f(gp.reach.hours, 1) + " h), but only at the limit; so does the lighter h 175 (" + f(RACE.tie.mass, 3) + "). Lines as recorded, uncorrected.</div>";
    $("raceTable").innerHTML = h;
  }

  /* ---------- response: imperfection bars or curves ---------- */
  function curveKeys(c, di) { return CASES.map(function (k) { return di + "|" + k; }).filter(function (k) { return c.curves && c.curves[k]; }); }
  function renderResponse() {
    var c = cur(), d = c.designs[state.d], b = c.designs[c.base], T = targets(c);
    if (state.resp === "curves") {
      var keys = state.pinned.length ? state.pinned : curveKeys(c, state.d);
      if (!keys.length) { emptyBox("respBox", "No curves stored for this design"); return; }
      var series = keys.map(function (k, i) {
        var p = k.split("|"), dd = c.designs[+p[0]];
        return { name: (dd.base ? "Original" : dimText(dd)) + ", " + caseLab(p[1]), pts: c.curves[k], color: P.PALETTE[i % P.PALETTE.length], width: 2 };
      });
      drawBox("respBox", function (svg, W, H) {
        P.lines(svg, W, H, series, {
          xlabel: "Vertical displacement (mm)", ylabel: "Moment (kN m)", yzero: true, legendAt: "bottom-right",
          legendItems: series.map(function (s) { return { name: s.name, color: s.color, kind: "line" }; }),
          hover: function (s, p) { return "<b>" + esc(s.name) + "</b><br>" + p[0].toFixed(1) + " mm, " + p[1].toFixed(2) + " kN m"; }
        });
      });
      return;
    }
    var groups = CASES.map(function (k) {
      var bars = [{ v: b.M[k] != null ? b.M[k] : null, color: COL.orig, tip: "Original, " + caseLab(k) + ": " + f(b.M[k]) + " kN m" }];
      if (!d.base) bars.push({ v: d.M[k] != null ? d.M[k] : null, color: COL.sel, tip: "Selected, " + caseLab(k) + ": " + f(d.M[k]) + " kN m" });
      var bb = k.indexOf("0.94") >= 0 ? "0.94" : "1.55";
      return { label: caseLab(k), bars: bars, color: active(bb) ? BCOL[bb] : "#c4c8cf" };
    });
    drawBox("respBox", function (svg, W, H) {
      P.bars(svg, W, H, groups, {
        ylabel: "FE peak moment (kN m)", xlabel: "Imperfection size and sign (t = thickness)",
        targets: [{ g0: 0, g1: 2, y: T["0.94"], color: COL.b94, on: active("0.94") }, { g0: 2, g1: 4, y: T["1.55"], color: COL.b155, on: active("1.55") }].filter(function (t) { return t.on; }),
        legendItems: (d.base ? [{ name: "Original", kind: "square", color: COL.orig }] : [{ name: "Original", kind: "square", color: COL.orig }, { name: "Selected", kind: "square", color: COL.sel }])
          .concat(basesOf(state.basis).map(function (bb) { return { name: "Original's weaker of ± " + bb + "t (target)", kind: "dash", color: BCOL[bb] }; }))
      });
    });
  }

  /* ---------- result tiles and imperfection table ---------- */
  function renderResult() {
    var c = cur(), d = c.designs[state.d], b = c.designs[c.base], jb = judge(c, d, "both");
    $("resLab").textContent = d.base ? prodName(c, d) + " (original)" : dName(c, d);
    function sizeTile(bb) {
      var r = jb.r[bb], cls = d.base ? "" : r.st === "pass" ? "good" : r.st === "limit" ? "amber" : r.st === "short" ? "bad" : "grey";
      var word = d.base ? "reference" : { pass: "holds", limit: "at the limit", short: "weaker", partial: "one sign only", none: "not analysed" }[r.st];
      if (!active(bb)) word = "not in this check";
      return '<div class="tile ' + (bb === "0.94" ? "t94" : "t155") + (active(bb) ? "" : " off") + '"><div class="lab">Imperfection <span class="nt">' + bb + "t</span>: " + esc(word) + '</div><div class="val ' + (active(bb) ? cls : "grey") + '">' +
        (r.r == null ? "n/a" : f(r.r, 3) + "<small>× original</small>") + "</div>" +
        '<div class="sub2">' + (r.v == null ? "original: " + f(r.T) + " kN m" : f(r.v) + " vs " + f(r.T) + " kN m") + "</div></div>";
    }
    var v = judge(c, d, state.basis).state, vcls = { pass: "good", limit: "amber", short: "bad", partial: "grey", none: "grey", base: "" }[v];
    $("tiles").innerHTML =
      '<div class="tile"><div class="lab">Weight</div><div class="val">' + f(d.mass, 3) + "<small>kg/m</small></div>" +
      '<div class="sub2">' + (d.base ? "original section" : lighter(d.mass, b.mass) + " than " + f(b.mass, 3) + " kg/m") + "</div></div>" +
      '<div class="tile"><div class="lab">Check, <span class="nt">' + impName(state.basis) + '</span></div><div class="val verdict ' + vcls + '">' + VERDICT[v] + "</div>" +
      '<div class="sub2">' + (d.base ? "every target is set by this section" : "found by: " + esc(d.stage)) + "</div></div>" +
      sizeTile("0.94") + sizeTile("1.55");

    var h = '<table class="imp"><tr><th>Imperfection</th><th>Original</th>' + (d.base ? "" : "<th>Selected</th><th>Selected ÷ original</th>") + "</tr>";
    CASES.forEach(function (k, i) {
      h += "<tr><td>" + caseLab(k) + "</td><td>" + (b.M[k] != null ? f(b.M[k]) : '<span class="na">not analysed</span>') + "</td>" +
        (d.base ? "" : "<td>" + (d.M[k] != null ? f(d.M[k]) : '<span class="na">not analysed</span>') + "</td><td>" + (d.M[k] != null && b.M[k] != null ? f(d.M[k] / b.M[k], 3) : '<span class="na">n/a</span>') + "</td>") + "</tr>";
      if (i % 2 === 1) {
        var bb = i === 1 ? "0.94" : "1.55", r = jb.r[bb];
        var mark = d.base ? "" : r.r == null ? '<span class="na">n/a</span>' : r.st === "pass" ? '<span class="ok">' + f(r.r, 3) + " &gt; 1.01</span>" : r.st === "limit" ? '<span class="lim">' + f(r.r, 3) + ", at the limit</span>" : r.st === "partial" ? '<span class="na">' + f(r.r, 3) + " (one sign)</span>" : '<span class="no">' + f(r.r, 3) + " &lt; 1</span>";
        h += '<tr class="basis ' + (bb === "0.94" ? "r94" : "r155") + (active(bb) ? "" : " off") + '"><td>Weaker of ±' + bb + "t</td><td>" + f(r.T) + "</td>" + (d.base ? "" : "<td>" + f(r.v) + "</td><td>" + mark + "</td>") + "</tr>";
      }
    });
    h += "<tr><td>EN 1993-1-3 M<sub>c,Rd</sub></td><td>" + f(b.ec3) + "</td>" + (d.base ? "" : "<td>" + f(d.ec3) + "</td><td>" + (d.ec3 && b.ec3 ? f(d.ec3 / b.ec3, 3) : "n/a") + "</td>") + "</tr></table>";
    if (d.flags.length) h += '<div class="flagnote">Numerical note: ' + esc(d.flags.join("; ")) + " (above the 5 % guide for artificial damping).</div>";
    $("impTable").innerHTML = h;
  }

  /* ---------- all campaigns ---------- */
  function cell(c, bb) {
    var b = c.designs[c.base], w = winner(c, bb);
    return w == null ? '<span class="muted">none</span>' : f(c.designs[w].mass, 3) + "<br>" + lighter(c.designs[w].mass, b.mass);
  }
  function psoLine() {
    var L = RACE.lead, T = RACE.tie;
    return '<div class="psoline">PSO: ' + f(L.mass, 3) + " " + lighter(L.mass, RACE.base_mass) + '</div><div class="psoline tie">' + f(T.mass, 3) + ", " + lighter(T.mass, RACE.base_mass, true) + ": at the limit at 1.55t</div>";
  }
  function renderTable() {
    var bc = bcls(state.basis);
    var h = '<thead><tr><th style="width:40%">Study</th><th class="n">Original</th><th class="n ' + bc + '">Lightest that holds,<br>' + impName(state.basis) + "</th></tr></thead><tbody>";
    C.forEach(function (c, i) {
      var b = c.designs[c.base], bd = BADGE[c.status] || ["grey", ""];
      h += '<tr data-i="' + i + '"' + (i === state.c ? ' class="sel"' : "") + '><td><div class="fname"><b>' + esc(c.short) + '</b></div><div class="cite"><span class="badge mini ' + bd[0] + '">' + esc(bd[1]) + "</span>" + (c.id === "plugin" ? " plug-in search" : "") + "</div></td>" +
        '<td class="n">' + f(b.mass, 3) + '</td><td class="n">' + cell(c, state.basis) + (c.id === "z170" && state.basis === "both" && RACE ? psoLine() : "") + "</td></tr>";
    });
    SUM.forEach(function (s) {
      var x = f(s.best_mass, 3) + "<br>" + lighter(s.best_mass, s.base_mass) + (state.basis === "both" ? "" : '<br><span class="muted">judged on both sizes</span>');
      h += '<tr class="nolink"><td><div class="fname"><b>' + esc(s.name) + '</b></div><div class="cite"><span class="badge mini warn">Provisional</span> summary only</div></td><td class="n">' + f(s.base_mass, 3) +
        '</td><td class="n">' + x + "</td></tr>";
    });
    $("allTable").innerHTML = h + "</tbody>";
    $("allTable").querySelectorAll("tbody tr[data-i]").forEach(function (tr) { tr.onclick = function () { select(+tr.dataset.i, null); }; });
    renderSavings();
    $("allFoot").innerHTML = "Weights in kg/m; Gaussian-process search unless marked PSO. Holds = more than 1 % above the original at each size. The last column follows the imperfection size chosen under Inputs" + (state.basis === "both" ? "; the bars compare the three checks." : ".") +
      " UltraZED™2 170160, 145150 and 200250 are damping-corrected (solver stabilisation removed at the peak); UltraZED™2 170160 target 11.99 / 11.80 kN m (uncorrected 12.01 / 11.80). The lead, Optimised_UltraZED™2 170160 (h 180, b 60, c 20, t 1.5, found by PSO), is confirmed by a desktop rerun and a finer mesh at +0.94t; the designs of the other studies have no finer-mesh check yet." +
      " Models use the measured dimensions and yield strength of the tested specimens Z-W170T1.6, Z-W145T1.5, Z-W200T2.5 and Z-W255T2.5 (Nguyen et al. 2017, Table 2).";
  }
  function renderSavings() {
    var ks = state.basis === "both" ? ["0.94", "1.55", "both"] : [state.basis];
    var rows = C.map(function (c, i) {
      var b = c.designs[c.base];
      return { name: c.id === "plugin" ? "Plug-in search" : (c.short || c.name), i: i, sel: i === state.c, vals: ks.map(function (bb) { var w = winner(c, bb); return w == null ? null : pct(c.designs[w].mass, b.mass); }) };
    }).concat(SUM.map(function (s) { var v = pct(s.best_mass, s.base_mass); return { name: s.short || s.name, vals: ks.map(function () { return v; }) }; }));
    drawBox("saveBox", function (svg, W, H) {
      P.groupedH(svg, W, H, rows, { ml: 128, colours: ks.map(function (k) { return BCOL[k]; }), names: ks.length > 1 ? ["0.94t", "1.55t", "0.94t and 1.55t"] : ["% lighter, " + impName(ks[0])], onClick: function (i) { select(i, null); } });
    });
  }

  function renderAll() {
    renderKpis(); renderSources(); renderSection(); renderCampaign(); renderSpace(); renderProgress(); renderResponse(); renderResult(); renderTable();
  }

  /* ---------- wiring ---------- */
  $("campSel").onchange = function () { select(+this.value, null); };
  $("desSel").onchange = function () { select(state.c, +this.value); };
  $("prevBtn").onclick = function () { select(state.c, state.d - 1); };
  $("nextBtn").onclick = function () { select(state.c, state.d + 1); };
  $("bestBtn").onclick = function () { var w = winner(cur(), state.basis); select(state.c, w == null ? cur().base : w); };
  document.querySelectorAll("#basisSeg button").forEach(function (x) { x.onclick = function () { setBasis(x.dataset.b); }; });
  document.querySelectorAll("#ySeg button").forEach(function (x) { x.onclick = function () { if (!x.disabled) setY(x.dataset.y); }; });
  document.querySelectorAll("#respSeg button").forEach(function (x) { x.onclick = function () { if (!x.disabled) setResp(x.dataset.r); }; });
  document.querySelectorAll("#progSeg button").forEach(function (x) { x.onclick = function () { setProg(x.dataset.p); }; });
  $("plotBtn").onclick = function () { state.pinned = curveKeys(cur(), state.d); renderResponse(); };
  $("addBtn").onclick = function () { if (!state.pinned.length) state.pinned = curveKeys(cur(), cur().base); curveKeys(cur(), state.d).forEach(function (k) { if (state.pinned.indexOf(k) < 0) state.pinned.push(k); }); renderResponse(); };
  $("clearBtn").onclick = function () { state.pinned = []; renderResponse(); };
  function exp(id, name) { var s = $(id).querySelector("svg"); if (s) P.exportSvg(s, cur().id + "-" + name + ".svg"); }
  $("spaceSvg").onclick = function () { exp("spaceBox", "design-space"); };
  $("progSvg").onclick = function () { exp("progBox", state.prog === "race" ? "gp-against-pso" : "search-progress"); };
  $("respSvg").onclick = function () { exp("respBox", state.resp === "curves" ? "curves" : "imperfections"); };
  document.addEventListener("keydown", function (e) {
    if (e.target && /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "ArrowLeft") { select(state.c, state.d - 1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { select(state.c, state.d + 1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { select(state.c - 1, null); e.preventDefault(); }
    else if (e.key === "ArrowDown") { select(state.c + 1, null); e.preventDefault(); }
  });
  window.addEventListener("hashchange", function () {
    var q = (location.hash || "").replace(/^#/, "").split("/"), ci = state.c, di = null;
    C.forEach(function (c, i) { if (c.id === q[0]) ci = i; });
    if (q[1] != null && q[1] !== "" && isFinite(+q[1])) di = +q[1];
    if (ci !== state.c || di !== state.d) select(ci, di, { noHash: true });
  });

  renderExplain();
  fillCampaigns();
  setResp("bars", true);
  var h = (location.hash || "").replace(/^#/, "").split("/"), ci = 0, di = null;
  C.forEach(function (c, i) { if (c.id === h[0]) ci = i; });
  if (h[1] != null && h[1] !== "" && isFinite(+h[1])) di = +h[1];
  state.c = -1;
  select(ci, di, { fill: true });
})();
