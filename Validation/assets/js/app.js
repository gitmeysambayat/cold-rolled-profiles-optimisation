/* Page logic of the FE validation explorer. Data: window.VALIDATION_FAMILIES, window.VALIDATION_TESTS. */
(function () {
  "use strict";
  var P = window.PLOT;
  var $ = function (id) { return document.getElementById(id); };
  var META = Array.isArray(window.VALIDATION_FAMILIES) ? window.VALIDATION_FAMILIES : [];
  var RAW = window.VALIDATION_TESTS && typeof window.VALIDATION_TESTS === "object" ? window.VALIDATION_TESTS : {};
  var LO = 0.9, HI = 1.1;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v) { return typeof v === "number" && isFinite(v) ? v : (typeof v === "string" && v.trim() !== "" && isFinite(+v) ? +v : null); }
  function mean(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : null; }
  function f3(v) { return v == null ? "n/a" : v.toFixed(3); }
  /* mean error as the record states it: mean FE/test minus 1, in per cent */
  function pct(r) { if (r == null) return "n/a"; var d = (r - 1) * 100; return (d >= 0 ? "+" : "\u2212") + Math.abs(d).toFixed(1) + " %"; }
  /* show a value with the decimals it was stored with (at least 1 or 2, at most 3) */
  function val(v) {
    if (v == null) return "n/a";
    var a = Math.abs(v), s = String(v), dot = s.indexOf(".");
    var have = dot < 0 || /e/i.test(s) ? 0 : s.length - dot - 1;
    var lo = a >= 100 ? 1 : a >= 10 ? 1 : 2;
    return v.toFixed(Math.max(lo, Math.min(3, have)));
  }
  function pretty(key) { var s = String(key).replace(/[-_]+/g, " "); return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- normalise the data (any number of families/tests, missing fields allowed) ---------- */
  var FAMS = [];
  var seen = {};
  function addFamily(meta, list) {
    var tests = (Array.isArray(list) ? list : []).filter(function (t) { return t && t.label != null; }).map(function (t) {
      var test = num(t.test), fe = num(t.fe);
      return Object.assign({}, t, { label: String(t.label), test: test, fe: fe, ratio: test && fe != null ? fe / test : null });
    });
    if (!tests.length) return;
    var ratios = tests.map(function (t) { return t.ratio; }).filter(function (r) { return r != null; });
    FAMS.push({ key: meta.key, name: meta.name || pretty(meta.key), short: meta.short || meta.name || pretty(meta.key), meta: meta, tests: tests, mean: mean(ratios), nr: ratios.length });
  }
  META.forEach(function (m) { if (m && m.key && !seen[m.key]) { seen[m.key] = 1; addFamily(m, RAW[m.key]); } });
  Object.keys(RAW).forEach(function (k) { if (!seen[k]) { seen[k] = 1; addFamily({ key: k }, RAW[k]); } });

  var ALL = [];
  FAMS.forEach(function (f, fi) { f.tests.forEach(function (t, ti) { ALL.push({ f: fi, t: ti, test: t }); }); });
  var ALLR = ALL.map(function (a) { return a.test.ratio; }).filter(function (r) { return r != null; });

  var state = { f: 0, t: 0, pinned: [] };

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

  /* ---------- header ---------- */
  function renderKpis() {
    /* the family count and mean error are in the line under the title, so the chips keep the
       test count and the +-10 % check, which leaves room for every link of the page switch */
    var html = '<span class="kchip"><b>' + ALL.length + "</b> validated test" + (ALL.length === 1 ? "" : "s") + "</span>";
    var allIn = ALLR.length && ALLR.length === ALL.length && ALLR.every(function (r) { return r >= LO - 1e-9 && r <= HI + 1e-9; });
    if (allIn) html += '<span class="kchip good">All within &#177;10 %</span>';
    $("kpis").innerHTML = html;
    /* family count and mean error in the line under the title */
    if ($("subFam")) $("subFam").textContent = FAMS.length;
    if ($("subMean")) {
      $("subMean").textContent = pct(mean(ALLR)).replace(" ", "\u00a0");
      $("subMean").title = "Mean FE/test of all validated tests minus 1 (FE/test " + f3(mean(ALLR)) + ")";
    }
  }

  /* ---------- inputs ---------- */
  function fillFamilySelect() {
    $("famSel").innerHTML = FAMS.map(function (f, i) {
      return '<option value="' + i + '">' + (i + 1) + ". " + esc(f.name) + " (" + f.tests.length + ")</option>";
    }).join("");
  }
  function fillTestSelect() {
    var f = FAMS[state.f];
    $("testSel").innerHTML = f.tests.map(function (t, i) {
      return '<option value="' + i + '">' + esc(nm(t)) + (t.ratio != null ? " (FE/test " + t.ratio.toFixed(3) + ")" : "") + "</option>";
    }).join("");
  }

  function cur() { return FAMS[state.f].tests[state.t]; }
  /* the name shown on screen: Hadley's product name where the data gives one, else the published specimen label */
  function nm(t) { return t.name || t.label; }
  function nameOf(f, lab) { var x = f.tests.filter(function (t) { return t.label === lab; })[0]; return x ? nm(x) : lab; }
  function withFam(t, f) { var n = nm(t); return n.indexOf(f.short) >= 0 ? n : n + " (" + f.short + ")"; }

  function select(fi, ti, opts) {
    opts = opts || {};
    if (!FAMS.length) return;
    fi = Math.max(0, Math.min(FAMS.length - 1, fi | 0));
    ti = Math.max(0, Math.min(FAMS[fi].tests.length - 1, ti | 0));
    var famChanged = fi !== state.f || !$("testSel").options.length;
    state.f = fi; state.t = ti;
    if (famChanged) fillTestSelect();
    $("famSel").value = String(fi); $("testSel").value = String(ti);
    var g = ALL.findIndex(function (a) { return a.f === fi && a.t === ti; });
    $("btnPrev").disabled = g <= 0; $("btnNext").disabled = g >= ALL.length - 1;
    $("posText").textContent = "Test " + (ti + 1) + " of " + FAMS[fi].tests.length + " in this family";
    if (!opts.noHash) {
      var h = "#" + FAMS[fi].key + "/" + encodeURIComponent(cur().label);
      if (location.hash !== h) history.replaceState(null, "", h);
    }
    renderAll();
  }
  function step(d) {
    var g = ALL.findIndex(function (a) { return a.f === state.f && a.t === state.t; }) + d;
    if (g >= 0 && g < ALL.length) select(ALL[g].f, ALL[g].t);
  }
  function stepFamily(d) {
    var fi = state.f + d;
    if (fi >= 0 && fi < FAMS.length) select(fi, 0);
  }

  /* ---------- left column ---------- */
  function kvRows(rows, mark) {
    if (!Array.isArray(rows) || !rows.length) return "";
    return '<div class="kv">' + rows.filter(function (r) { return Array.isArray(r) && r.length >= 2; }).map(function (r) {
      var c = mark && mark(r) ? " st" : "";
      return '<div class="k' + c + '" title="' + esc(r[0]) + '">' + esc(r[0]) + '</div><div class="v' + c + '" title="' + esc(r[1]) + '">' + esc(r[1]) + "</div>";
    }).join("") + "</div>";
  }
  var isStiffRow = function (r) { return /stiffener/i.test(String(r[0])); };
  function renderSection() {
    var t = cur(), sec = t.section || null;
    drawBox("secBox", function (svg, W, H) { P.sectionSvg(svg, W, H, sec); });
    var all = sec && Array.isArray(sec.dims) ? sec.dims.filter(function (r) { return Array.isArray(r) && r.length >= 2; }) : [];
    var dims = all.filter(function (r) { return !isStiffRow(r); }), sdims = all.filter(isStiffRow);
    /* two columns when every row is short, else one column so nothing is cut */
    var one = dims.some(function (r) { return (String(r[0]) + String(r[1])).length > 29; });
    var half = one ? dims.length : Math.ceil(dims.length / 2);
    $("secDims").classList.toggle("one", one);
    $("secDims").innerHTML = dims.length ? kvRows(dims.slice(0, half)) + (one ? "" : kvRows(dims.slice(half))) : "";
    $("secDims").style.display = dims.length ? "" : "none";
    /* stiffener dimensions get their own full-width rows in the stiffener colour */
    $("secStiff").innerHTML = sdims.length ? kvRows(sdims, function () { return true; }) : "";
    $("secStiff").style.display = sdims.length ? "" : "none";
    $("secNote").textContent = sec && sec.note ? "Dimensions: " + sec.note : "";
    $("secNote").style.display = sec && sec.note ? "" : "none";
  }
  function renderSetup() {
    var t = cur();
    var nSt = t.section && Array.isArray(t.section.stiff) ? t.section.stiff.length : 0;
    $("rigBox").classList.toggle("tall", nSt > 0);
    drawFixed("rigBox", function (svg, W, H) { P.rigSvg(svg, W, H, t.rig, { stiff: nSt }); });
    var m = FAMS[state.f].meta || {}, rows = Array.isArray(t.setup) ? t.setup.slice() : [];
    /* every specimen states whether it has web stiffeners (highlighted in the cross-section) */
    var stRow = ["Web stiffeners", m.stiffeners || "None"], at = rows.length && /^test$/i.test(String(rows[0][0])) ? 1 : 0;
    rows.splice(at, 0, stRow);
    var h = kvRows(rows, function (r) { return r === stRow && !!m.stiffeners; });
    if (Array.isArray(t.material) && t.material.length) h += '<div class="sub">Material</div>' + kvRows(t.material);
    $("setupRows").innerHTML = h || '<div class="muted small">No set-up details stored.</div>';
    var an = Array.isArray(t.analysis) ? t.analysis.filter(function (r) { return Array.isArray(r) && r.length >= 2; }) : [];
    $("feModel").innerHTML = an.map(function (r) { return '<span class="it"><span class="k">' + esc(r[0]) + ':</span> ' + esc(r[1]) + "</span>"; }).join("");
    $("feModel").style.display = an.length ? "" : "none";
  }

  /* ---------- SVG boxes that follow their container size ---------- */
  var boxes = {};
  function drawBox(id, fn) {
    var box = $(id);
    boxes[id] = fn;
    var holder = box.querySelector(".svgbox");
    if (!holder) {
      box.innerHTML = '<div class="svgbox"><svg></svg></div>';
      holder = box.querySelector(".svgbox");
      observe(id);
    }
    redraw(id);
  }
  var observed = {};
  function observe(id) {
    if (observed[id] || !window.ResizeObserver) return;
    observed[id] = true;
    new ResizeObserver(function () { redraw(id); }).observe($(id));
  }
  function drawFixed(id, fn) {
    var box = $(id);
    boxes[id] = fn;
    if (!box.querySelector("svg")) {
      box.innerHTML = "<svg></svg>";
      observe(id);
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

  /* ---------- response plot ---------- */
  function curveOf(t) {
    var c = t && t.curve;
    if (!c || !Array.isArray(c.x) || !Array.isArray(c.y)) return null;
    var n = Math.min(c.x.length, c.y.length), x = [], y = [];
    for (var i = 0; i < n; i++) { var a = num(c.x[i]), b = num(c.y[i]); if (a != null && b != null) { x.push(a); y.push(b); } }
    return x.length > 1 ? { x: x, y: y } : null;
  }
  function renderPlot() {
    var f = FAMS[state.f], t = cur();
    $("respTitle").innerHTML = 'Structural response: <span class="lab">' + esc(nm(t)) + "</span>";
    var series = [], c = curveOf(t), hidden = 0;
    if (c) series.push({ name: "FEM " + nm(t), x: c.x, y: c.y, color: P.PALETTE[0], width: 2.2 });
    state.pinned.forEach(function (p) {
      if (p.f === state.f && p.t === state.t) return;
      var pt = FAMS[p.f].tests[p.t], pc = curveOf(pt);
      if (!pc) return;
      if ((pt.unit || "") !== (t.unit || "")) { hidden++; return; }
      series.push({ name: "FEM " + (p.f !== state.f ? withFam(pt, FAMS[p.f]) : nm(pt)), x: pc.x, y: pc.y, color: p.color, width: 1.8 });
    });
    $("plotNote").textContent = hidden ? hidden + " added curve" + (hidden > 1 ? "s" : "") + " hidden (other quantity)" : "";
    $("curveNote").textContent = t.curve_note || "";
    $("curveNote").style.display = t.curve_note ? "" : "none";
    var unit = t.unit || "";
    var feP = null;
    if (c) {
      var k = 0; for (var i = 1; i < c.y.length; i++) if (c.y[i] > c.y[k]) k = i;
      var fe = t.fe != null ? t.fe : c.y[k];
      feP = { x: c.x[k], y: c.y[k], label: "FEM peak " + val(fe) + " " + unit, color: P.PALETTE[0] };
    }
    var xl = (t.curve && t.curve.x_label) || (t.kind === "column" ? "Axial shortening (mm)" : "Load-point displacement (mm)");
    var yl = (t.curve && t.curve.y_label) || ((t.quantity || "Load") + (unit ? " (" + unit + ")" : ""));
    var box = $("plotBox");
    if (!series.length) {
      boxes.plotBox = null;
      box.innerHTML = '<div class="empty">No response curve stored for this test.<br>Reported in the experiment ' + val(t.test) + " " + esc(unit) + ", FEM peak " + val(t.fe) + " " + esc(unit) + ".</div>";
      $("btnSvg").disabled = true; $("btnAdd").disabled = true;
      return;
    }
    $("btnSvg").disabled = false; $("btnAdd").disabled = false;
    if (box.querySelector(".empty")) box.innerHTML = "";
    drawBox("plotBox", function (svg, W, H) {
      P.linePlot(svg, W, H, series, {
        xlabel: xl, ylabel: yl, unit: unit,
        test: t.test != null ? { y: t.test, label: "Experiment " + val(t.test) + " " + unit, legend: "Reported value in the experiment" } : null,
        fe: feP
      });
    });
  }

  /* ---------- contour pictures ---------- */
  var KINDS = [["mode", "Elastic buckling mode (imperfection shape)"], ["mises", "von Mises stress at peak load (MPa)"], ["peeq", "Equivalent plastic strain (PEEQ) after collapse"]];
  function renderFigures() {
    var t = cur(), figs = t.figures || {};
    var list = KINDS.filter(function (k) { return typeof figs[k[0]] === "string" && figs[k[0]]; });
    var box = $("figBox"), note = $("figNote");
    function none() {
      box.innerHTML = '<div class="empty">Contour pictures were not kept for this family\u2019s models</div>';
      note.textContent = ""; note.style.display = "none";
    }
    if (!list.length) { none(); return; }
    box.innerHTML = '<div class="panels">' + list.map(function (k) {
      return '<div class="panel" data-kind="' + k[0] + '"><div class="cap" title="' + esc(k[1]) + '">' + esc(k[1]) + '</div>' +
        '<div class="imgwrap"><img src="' + esc(figs[k[0]]) + '" alt="' + esc(k[1] + ", " + nm(t)) + '"></div></div>';
    }).join("") + "</div>";
    var when = (figs.mises && figs.peeq) ? "von Mises is at peak load and PEEQ shows the failure mode after collapse, so their deformed shapes differ; both are drawn with deformations \u00d75."
      : figs.peeq ? "PEEQ shows the failure mode after collapse, drawn with deformations \u00d75." : "";
    var from = t.figures_from ? "Pictures from the model of " + nameOf(FAMS[state.f], t.figures_from) + " (same family). " : "";
    note.textContent = from + when; note.style.display = (from || when) ? "" : "none";
    box.querySelectorAll(".panel").forEach(function (p) {
      var img = p.querySelector("img"), cap = p.querySelector(".cap").textContent;
      img.addEventListener("error", function () {
        p.remove();
        if (!box.querySelector(".panel")) none();
      });
      var wrap = p.querySelector(".imgwrap");
      wrap.tabIndex = 0; wrap.setAttribute("role", "button"); wrap.setAttribute("aria-label", "Enlarge: " + cap);
      wrap.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); wrap.click(); } });
      wrap.addEventListener("click", function () {
        $("lbImg").src = img.src; $("lbImg").alt = img.alt;
        $("lbCap").textContent = cap + (t.figures_from ? " (model of " + nameOf(FAMS[state.f], t.figures_from) + ")" : " (" + nm(t) + ")");
        $("lightbox").classList.add("on");
      });
    });
  }

  /* ---------- result ---------- */
  function renderResult() {
    var f = FAMS[state.f], t = cur(), u = t.unit ? "<small>" + esc(t.unit) + "</small>" : "";
    $("resTitle").innerHTML = 'Benchmarking results: <span class="lab">' + esc(nm(t)) + "</span>";
    var r = t.ratio, d = r != null ? (r - 1) * 100 : null, ok = r != null && r >= LO - 1e-9 && r <= HI + 1e-9;
    $("tiles").innerHTML =
      '<div class="tile"><div class="lab">Reported in the experiment</div><div class="val">' + val(t.test) + u + "</div></div>" +
      '<div class="tile"><div class="lab">FEM peak</div><div class="val">' + val(t.fe) + u + "</div></div>" +
      '<div class="tile"><div class="lab">FE/test</div><div class="val">' + f3(r) + "</div></div>" +
      '<div class="tile ' + (d == null ? "" : ok ? "ok" : "off") + '"><div class="lab">Difference</div><div class="val">' +
      (d == null ? "n/a" : (d >= 0 ? "+" : "−") + Math.abs(d).toFixed(1) + " %") + "</div></div>";
    var m = f.meta || {};
    function doiLink(d) { return '<a href="https://doi.org/' + esc(d) + '" target="_blank" rel="noopener">doi:' + esc(d) + "</a>"; }
    var refs = Array.isArray(m.ref) ? m.ref : [];
    var src = refs.map(function (r) {
      return '<div class="ref"><div class="rt">' + esc(r.title) + '</div><div class="ra">' + esc(r.authors) + " (" + esc(r.year) + ")</div>" +
        '<div class="rv"><i>' + esc(r.venue) + "</i>" + (r.doi ? ". " + doiLink(r.doi) : (r.note ? '. <span class="muted">' + esc(r.note) + "</span>" : "")) + "</div></div>";
    }).join("");
    if (m.also) src += '<div class="also"><span class="lbl">Journal version</span>' + esc(m.also.authors) + " (" + esc(m.also.year) + "), <i>" + esc(m.also.venue) + "</i>" +
      (m.also.doi ? ". " + doiLink(m.also.doi) : "") + "</div>";
    if (!src) {
      var who = ((m.authors || "") + (m.year ? " (" + m.year + ")" : "")).trim();
      src = esc(who) + (m.venue ? (who ? ", " : "") + "<i>" + esc(m.venue) + "</i>" : "") + (m.doi ? ". " + doiLink(m.doi) : "");
    }
    $("resNote").innerHTML = (t.quantity ? esc(t.quantity) + (t.unit ? " (" + esc(t.unit) + ")" : "") + ". " : "") + esc(f.name) + ": " + f.nr +
      " validated test" + (f.nr === 1 ? "" : "s") + ", mean error " + pct(f.mean).replace(" ", "\u00a0") + ".";
    $("resSrc").innerHTML = src ? '<div class="lbl">' + (refs.length > 1 ? "Sources" : "Source") + "</div>" + src : "";
    $("resSrc").style.display = src ? "" : "none";
    /* family and specimen footnotes from the families data (for example what the UltraZED™2 specimens are);
       where a Hadley product name is shown, the paper's specimen label is given here */
    var fn = [m.note || "", t.name && t.name !== t.label ? "Specimen " + t.label + " in the paper." : "",
      (m.test_notes && m.test_notes[t.label]) || ""].filter(Boolean).join(" ");
    var rf = $("resFoot");
    if (rf) { rf.textContent = fn; rf.style.display = fn ? "" : "none"; }
  }

  /* ---------- strip chart ---------- */
  function renderStrip() {
    var rows = FAMS.map(function (f, fi) {
      return {
        name: f.short, sel: fi === state.f,
        pts: f.tests.map(function (t, ti) {
          return { ratio: t.ratio, label: withFam(t, f), sel: fi === state.f && ti === state.t, onClick: function () { select(fi, ti); } };
        }).filter(function (p) { return p.ratio != null; })
      };
    });
    drawBox("stripBox", function (svg, W, H) { P.stripChart(svg, W, H, rows); });
  }

  /* ---------- families table ---------- */
  function renderFamilyTable() {
    var rows = FAMS.map(function (f, i) {
      var m = f.meta, cite = [];
      var who = (m.authors || "") + (m.year ? " (" + m.year + ")" : "");
      if (who.trim()) cite.push(who.trim());
      if (m.venue) cite.push(String(m.venue).replace(/,\s*\d+\s*[-\u2013]\s*\d+\s*$/, ""));
      var doi = m.doi ? '<a class="doi" href="https://doi.org/' + esc(m.doi) + '" target="_blank" rel="noopener" title="doi:' + esc(m.doi) + '">DOI</a>'
        : '<span class="doi" title="' + esc(m.doi_note || "No DOI") + '">No DOI</span>';
      var full = cite.join(", ");
      var refLine = function (r) {
        return (r.authors || "") + (r.year ? " (" + r.year + ")" : "") + (r.venue ? ", " + r.venue : "") + (r.doi ? ", doi:" + r.doi : "");
      };
      var tip = [f.name];
      (m.ref && m.ref.length ? m.ref : []).forEach(function (r) { if (r.title) tip.push(r.title); tip.push(refLine(r)); });
      if (tip.length === 1) tip.push(full);
      if (m.also) tip.push("Journal version: " + refLine(m.also));
      return '<tr data-f="' + i + '"><td class="idx">' + (i + 1) + "</td><td>" +
        '<div class="fline" title="' + esc(tip.join("\n")) + '"><b>' + esc(f.name) + "</b>" + doi + '<span class="cite">' + esc(full) + "</span></div>" +
        '</td><td class="n">' + f.tests.length + '</td><td class="n err" title="Mean FE/test ' + f3(f.mean) + '">' + pct(f.mean) + "</td></tr>";
    }).join("");
    $("famScroll").innerHTML = '<table class="fam"><colgroup><col style="width:22px"><col><col style="width:40px"><col style="width:70px"></colgroup>' +
      '<thead><tr><th class="idx">#</th><th>Family and source</th><th class="n">Tests</th><th class="n">Mean error</th></tr></thead>' +
      "<tbody>" + rows + "</tbody>" +
      '<tfoot><tr><td></td><td>All families</td><td class="n">' + ALL.length + '</td><td class="n" title="Mean FE/test ' + f3(mean(ALLR)) + '">' + pct(mean(ALLR)) + "</td></tr></tfoot></table>";
    $("famScroll").querySelectorAll("tbody tr").forEach(function (tr) {
      tr.addEventListener("click", function (ev) {
        if (ev.target.closest("a")) return;
        var fi = +tr.getAttribute("data-f");
        if (fi !== state.f) select(fi, 0);
      });
    });
  }
  function markFamilyRow() {
    $("famScroll").querySelectorAll("tbody tr").forEach(function (tr) {
      var on = +tr.getAttribute("data-f") === state.f;
      tr.classList.toggle("sel", on);
      if (on) {
        var sc = $("famScroll"), top = tr.offsetTop, bot = top + tr.offsetHeight;
        if (top < sc.scrollTop + 24 || bot > sc.scrollTop + sc.clientHeight - 24) sc.scrollTop = Math.max(0, top - sc.clientHeight / 2);
      }
    });
  }

  function renderAll() {
    renderSection(); renderSetup(); renderPlot(); renderFigures(); renderResult(); renderStrip(); markFamilyRow();
  }

  /* ---------- events ---------- */
  $("famSel").addEventListener("change", function () { select(+this.value, 0); });
  $("testSel").addEventListener("change", function () { select(state.f, +this.value); });
  $("btnPrev").addEventListener("click", function () { step(-1); });
  $("btnNext").addEventListener("click", function () { step(1); });
  $("btnPlot").addEventListener("click", function () { state.pinned = []; renderPlot(); });
  $("btnClear").addEventListener("click", function () { state.pinned = []; renderPlot(); });
  $("btnAdd").addEventListener("click", function () {
    var has = state.pinned.some(function (p) { return p.f === state.f && p.t === state.t; });
    if (!has) {
      var used = state.pinned.map(function (p) { return p.color; });
      var color = P.PALETTE.slice(1).find(function (c) { return used.indexOf(c) < 0; }) || P.PALETTE[1 + state.pinned.length % (P.PALETTE.length - 1)];
      state.pinned.push({ f: state.f, t: state.t, color: color });
    }
    renderPlot();
  });
  $("btnSvg").addEventListener("click", function () {
    var svg = $("plotBox").querySelector("svg");
    if (!svg) return;
    var name = (FAMS[state.f].key + "-" + nm(cur())).replace(/[^A-Za-z0-9._-]+/g, "_") + ".svg";
    P.exportSvg(svg, name);
  });
  $("lightbox").addEventListener("click", function () { $("lightbox").classList.remove("on"); });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { $("lightbox").classList.remove("on"); return; }
    var a = document.activeElement;
    if (a && (a.tagName === "SELECT" || a.tagName === "INPUT" || a.tagName === "TEXTAREA")) return;
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.key === "ArrowLeft") { step(-1); ev.preventDefault(); }
    else if (ev.key === "ArrowRight") { step(1); ev.preventDefault(); }
    else if (ev.key === "ArrowUp") { stepFamily(-1); ev.preventDefault(); }
    else if (ev.key === "ArrowDown") { stepFamily(1); ev.preventDefault(); }
  });

  function fromHash() {
    var h = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (!h) return false;
    var i = h.indexOf("/"), key = i < 0 ? h : h.slice(0, i), lab = i < 0 ? "" : h.slice(i + 1);
    var fi = FAMS.findIndex(function (f) { return f.key === key; });
    if (fi < 0) return false;
    var ti = Math.max(0, FAMS[fi].tests.findIndex(function (t) { return t.label === lab; }));
    select(fi, ti, { noHash: !!lab });
    return true;
  }
  window.addEventListener("hashchange", fromHash);

  /* ---------- start ---------- */
  renderKpis();
  if (!FAMS.length) {
    document.querySelector(".main").innerHTML = '<div class="card" style="grid-column:1/-1"><div class="empty">No validated tests in the data file.</div></div>';
    return;
  }
  fillFamilySelect();
  renderFamilyTable();
  /* default: UltraZED™2 170160 (specimen Z-W170T1.6), the tested original that the optimisation pages start from */
  if (!fromHash()) {
    var dfi = 0, dti = 0;
    FAMS.forEach(function (fa, i) { fa.tests.forEach(function (t, j) { if (t.label === "Z-W170T1.6" && !dfi && !dti) { dfi = i; dti = j; } }); });
    select(dfi, dti);
  }
})();
