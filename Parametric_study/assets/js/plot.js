/* SVG drawing helpers for the validation explorer (no libraries, works from file://). */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var PALETTE = ["#2563eb", "#ea580c", "#16a34a", "#9333ea", "#0891b2", "#be185d", "#4d7c0f", "#a16207"];
  var FONT = "Arial, Helvetica, sans-serif";

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    var a = Object.assign({ x: x, y: y, "font-size": 11, fill: "#374151", "font-family": FONT }, attrs || {});
    var t = el("text", a, parent);
    t.textContent = s;
    return t;
  }
  function niceStep(span, n) {
    var step0 = span / Math.max(1, n);
    var mag = Math.pow(10, Math.floor(Math.log10(step0)));
    var f = step0 / mag;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag;
  }
  function ticks(lo, hi, step) {
    var t = [];
    for (var v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) t.push(+v.toFixed(10));
    return t;
  }
  function fmt(v, step) {
    if (v == null || !isFinite(v)) return "n/a";
    if (step != null) {
      var d = Math.max(0, Math.min(4, -Math.floor(Math.log10(step) + 1e-9)));
      return v.toFixed(d);
    }
    var a = Math.abs(v);
    return a >= 100 ? v.toFixed(1) : a >= 10 ? v.toFixed(2) : v.toFixed(3);
  }
  function setSize(svg, W, H) {
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.setAttribute("xmlns", NS);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  /* tooltip (lives outside the scaled app, positioned with client coordinates) */
  function tipEl() { return document.getElementById("tip"); }
  function showTip(evt, html) {
    var t = tipEl(); if (!t) return;
    t.innerHTML = html; t.style.display = "block";
    var w = t.offsetWidth, h = t.offsetHeight;
    var x = evt.clientX + 14, y = evt.clientY + 14;
    if (x + w > window.innerWidth - 6) x = evt.clientX - w - 14;
    if (y + h > window.innerHeight - 6) y = evt.clientY - h - 14;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  function hideTip() { var t = tipEl(); if (t) t.style.display = "none"; }

  function arrowHead(parent, x, y, dir, size, color) {
    /* dir: angle in degrees the arrow points to (0 = +x, 90 = +y down) */
    var a = dir * Math.PI / 180, s = size || 6, w = s * 0.55;
    var bx = x - Math.cos(a) * s, by = y - Math.sin(a) * s;
    var px = -Math.sin(a) * w, py = Math.cos(a) * w;
    el("path", { d: "M" + x + "," + y + "L" + (bx + px) + "," + (by + py) + "L" + (bx - px) + "," + (by - py) + "Z", fill: color || "#374151" }, parent);
  }

  /* ---------- response plot ----------
     series: [{name, x:[], y:[], color, width}] (first = selected test)
     o: {xlabel, ylabel, unit, test:{y,label}, fe:{x,y,label,color}} */
  function linePlot(svg, W, H, series, o) {
    o = o || {};
    setSize(svg, W, H);
    var m = { l: 66, r: 20, t: 14, b: 46 };
    var xs = [], ys = [];
    series.forEach(function (s) {
      for (var i = 0; i < s.x.length; i++) if (isFinite(s.x[i]) && isFinite(s.y[i])) { xs.push(s.x[i]); ys.push(s.y[i]); }
    });
    if (o.test && isFinite(o.test.y)) ys.push(o.test.y);
    var xmax = xs.length ? Math.max.apply(null, xs) : 1, ymax = ys.length ? Math.max.apply(null, ys) : 1;
    var xmin = Math.min(0, xs.length ? Math.min.apply(null, xs) : 0), ymin = Math.min(0, ys.length ? Math.min.apply(null, ys) : 0);
    if (!(xmax > xmin)) xmax = xmin + 1;
    if (!(ymax > ymin)) ymax = ymin + 1;
    var pw = W - m.l - m.r, ph = H - m.t - m.b;
    var xStep = niceStep(xmax - xmin, Math.max(4, Math.round(pw / 95)));
    var yStep = niceStep((ymax - ymin) * 1.2, Math.max(3, Math.round(ph / 55)));
    var x1 = Math.ceil(xmax * 1.02 / xStep) * xStep, y1 = Math.ceil(ymax * 1.2 / yStep) * yStep;
    var x0 = Math.floor(xmin / xStep) * xStep, y0 = Math.floor(ymin / yStep) * yStep;
    var X = function (v) { return m.l + (v - x0) / (x1 - x0) * pw; };
    var Y = function (v) { return m.t + ph - (v - y0) / (y1 - y0) * ph; };

    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var g = el("g", {}, svg);
    ticks(x0, x1, xStep).forEach(function (v) {
      el("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ph, stroke: "#eef0f4" }, g);
      txt(g, X(v), m.t + ph + 16, fmt(v, xStep), { "text-anchor": "middle", fill: "#6b7280", "font-size": 11.5 });
    });
    ticks(y0, y1, yStep).forEach(function (v) {
      el("line", { x1: m.l, x2: m.l + pw, y1: Y(v), y2: Y(v), stroke: "#eef0f4" }, g);
      txt(g, m.l - 8, Y(v) + 4, fmt(v, yStep), { "text-anchor": "end", fill: "#6b7280", "font-size": 11.5 });
    });
    el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "none", stroke: "#cbd5e1" }, g);
    txt(g, m.l + pw / 2, H - 9, o.xlabel || "", { "text-anchor": "middle", fill: "#111827", "font-size": 12.5 });
    var yl = txt(g, 0, 0, o.ylabel || "", { "text-anchor": "middle", fill: "#111827", "font-size": 12.5 });
    yl.setAttribute("transform", "translate(17," + (m.t + ph / 2) + ") rotate(-90)");

    var clipId = "clip" + Math.floor(Math.random() * 1e9);
    var defs = el("defs", {}, svg);
    var cp = el("clipPath", { id: clipId }, defs);
    el("rect", { x: m.l, y: m.t, width: pw, height: ph }, cp);
    var plotG = el("g", { "clip-path": "url(#" + clipId + ")" }, svg);

    var testLabelBox = null;
    if (o.test && isFinite(o.test.y)) {
      var ty = Y(o.test.y);
      el("line", { x1: m.l, x2: m.l + pw, y1: ty, y2: ty, stroke: "#dc2626", "stroke-width": 1.5, "stroke-dasharray": "7 5" }, plotG);
      /* label at the right end of the line, or in the middle when the FE peak sits at the right */
      var feRight = o.fe && isFinite(o.fe.x) && X(o.fe.x) > m.l + pw * 0.6;
      var tx = feRight ? m.l + pw * 0.45 : m.l + pw - 6;
      var tl = txt(svg, tx, ty - 6, o.test.label, { "text-anchor": feRight ? "middle" : "end", fill: "#dc2626", "font-size": 12, "font-weight": "700",
        "paint-order": "stroke", stroke: "#fff", "stroke-width": 4, "stroke-linejoin": "round" });
      var tw = tl.getComputedTextLength();
      testLabelBox = feRight ? { x0: tx - tw / 2, x1: tx + tw / 2, y0: ty - 18, y1: ty - 2 } : { x0: tx - tw, x1: tx, y0: ty - 18, y1: ty - 2 };
    }
    /* draw the added curves first, the selected one on top */
    series.slice().reverse().forEach(function (s) {
      var d = "";
      for (var i = 0; i < s.x.length; i++) {
        if (!isFinite(s.x[i]) || !isFinite(s.y[i])) continue;
        d += (d ? "L" : "M") + X(s.x[i]).toFixed(2) + "," + Y(s.y[i]).toFixed(2);
      }
      el("path", { d: d, fill: "none", stroke: s.color, "stroke-width": s.width || 1.8, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: s.opacity || 1 }, plotG);
    });
    if (o.fe && isFinite(o.fe.x) && isFinite(o.fe.y)) {
      var fx = X(o.fe.x), fy = Y(o.fe.y);
      el("circle", { cx: fx, cy: fy, r: 5.5, fill: o.fe.color || "#2563eb", stroke: "#fff", "stroke-width": 2 }, svg);
      var right = fx < m.l + pw * 0.62;
      var lx = right ? fx + 10 : fx - 10;
      /* keep the label clear of the test-peak line: above the marker when the FE peak is higher, else below */
      var below = o.test && isFinite(o.test.y) ? (o.fe.y < o.test.y && Math.abs(Y(o.test.y) - fy) < 24) : false;
      var ly = below ? fy + 19 : fy - 10;
      if (!below && ly - 12 < m.t) ly = fy + 19;
      var lab = txt(svg, lx, ly, o.fe.label, { "text-anchor": right ? "start" : "end", fill: o.fe.color || "#2563eb", "font-size": 12, "font-weight": "700" });
      var w = lab.getComputedTextLength();
      var bx0 = right ? lx : lx - w, bx1 = right ? lx + w : lx;
      if (testLabelBox && !(bx1 < testLabelBox.x0 - 4 || bx0 > testLabelBox.x1 + 4) && !(ly < testLabelBox.y0 - 2 || ly - 12 > testLabelBox.y1 + 2)) {
        lab.setAttribute("y", below ? fy - 10 : fy + 19);
      }
      /* white halo so the label stays readable over grid and curves */
      lab.setAttribute("paint-order", "stroke"); lab.setAttribute("stroke", "#fff"); lab.setAttribute("stroke-width", 4); lab.setAttribute("stroke-linejoin", "round");
    }

    /* legend, top left inside the plot */
    var items = series.map(function (s) { return { name: s.name, color: s.color, kind: "line" }; });
    if (o.test && isFinite(o.test.y)) items.push({ name: o.test.legend || "Test peak", color: "#dc2626", kind: "dash" });
    var lg = el("g", {}, svg), lx0 = m.l + 10, ly0 = m.t + 10, rowH = 18, wmax = 0;
    var bg = el("rect", { x: lx0, y: ly0, width: 10, height: items.length * rowH + 8, rx: 6, fill: "rgba(255,255,255,0.92)", stroke: "#e5e7eb" }, lg);
    items.forEach(function (it, i) {
      var cy = ly0 + 4 + rowH * i + rowH / 2;
      el("line", { x1: lx0 + 8, x2: lx0 + 30, y1: cy, y2: cy, stroke: it.color, "stroke-width": it.kind === "dash" ? 1.6 : 2.4, "stroke-dasharray": it.kind === "dash" ? "6 4" : null }, lg);
      var t = txt(lg, lx0 + 37, cy + 4, it.name, { "font-size": 12, fill: "#111827" });
      wmax = Math.max(wmax, t.getComputedTextLength());
    });
    bg.setAttribute("width", wmax + 47);

    /* hover read-out */
    var focus = el("circle", { r: 4.5, fill: "#fff", stroke: "#111827", "stroke-width": 1.5, display: "none" }, svg);
    var hit = el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent" }, svg);
    hit.addEventListener("mousemove", function (ev) {
      var r = svg.getBoundingClientRect(), sx = r.width / W, sy = r.height / H;
      var px = (ev.clientX - r.left) / sx, py = (ev.clientY - r.top) / sy, best = null;
      series.forEach(function (s) {
        for (var i = 0; i < s.x.length; i++) {
          var dx = X(s.x[i]) - px, dy = Y(s.y[i]) - py, d = dx * dx + dy * dy;
          if (!best || d < best.d) best = { d: d, s: s, i: i };
        }
      });
      if (!best || best.d > 60 * 60) { focus.setAttribute("display", "none"); hideTip(); return; }
      focus.setAttribute("cx", X(best.s.x[best.i])); focus.setAttribute("cy", Y(best.s.y[best.i]));
      focus.setAttribute("stroke", best.s.color); focus.setAttribute("display", "");
      showTip(ev, "<b>" + best.s.name + "</b><br>x = " + best.s.x[best.i].toFixed(2) + " mm<br>y = " + fmt(best.s.y[best.i]) + (o.unit ? " " + o.unit : ""));
    });
    hit.addEventListener("mouseleave", function () { focus.setAttribute("display", "none"); hideTip(); });
    return { X: X, Y: Y };
  }

  /* ---------- strip chart of FE/test, one row per family ---------- */
  function stripChart(svg, W, H, rows, o) {
    o = o || {};
    setSize(svg, W, H);
    var lo = 0.88, hi = 1.12;
    var m = { l: 124, r: 14, t: 6, b: 22 };
    var pw = W - m.l - m.r, ph = H - m.t - m.b, n = Math.max(1, rows.length), rh = ph / n;
    var X = function (v) { return m.l + (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * pw; };
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    el("rect", { x: X(0.9), y: m.t, width: X(1.1) - X(0.9), height: ph, fill: "rgba(22,163,74,0.09)" }, svg);
    [0.9, 0.95, 1.0, 1.05, 1.1].forEach(function (v) {
      if (v !== 1.0) el("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ph, stroke: v === 0.9 || v === 1.1 ? "rgba(22,163,74,0.45)" : "#eef0f4", "stroke-dasharray": v === 0.9 || v === 1.1 ? "3 3" : null }, svg);
      txt(svg, X(v), m.t + ph + 15, v.toFixed(2), { "text-anchor": "middle", fill: "#6b7280", "font-size": 11.5 });
    });
    txt(svg, 6, m.t + ph + 15, "FE / test", { fill: "#111827", "font-size": 11.5, "font-weight": "700" });
    rows.forEach(function (row, r) {
      var cy = m.t + rh * (r + 0.5);
      if (row.sel) el("rect", { x: 0, y: m.t + rh * r, width: W, height: rh, fill: "rgba(37,99,235,0.06)" }, svg);
      if (r > 0) el("line", { x1: 0, x2: W, y1: m.t + rh * r, y2: m.t + rh * r, stroke: "#f1f3f7" }, svg);
      var t = txt(svg, 6, cy + 4, row.name, { "font-size": Math.min(12, Math.max(10, rh * 0.5)), fill: row.sel ? "#1d4ed8" : "#374151", "font-weight": row.sel ? "700" : "400" });
      while (t.getComputedTextLength() > m.l - 14 && t.textContent.length > 4) t.textContent = t.textContent.slice(0, -2) + "…";
    });
    el("line", { x1: X(1), x2: X(1), y1: m.t, y2: m.t + ph, stroke: "#111827", "stroke-width": 1.3 }, svg);
    el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "none", stroke: "#cbd5e1" }, svg);
    var selDot = null, dr = Math.max(2.5, Math.min(4.5, rh * 0.18));
    rows.forEach(function (row, r) {
      var cy = m.t + rh * (r + 0.5), amp = Math.min(rh * 0.22, 9);
      row.pts.forEach(function (p, i) {
        var j = ((i * 7) % 5 - 2) / 2;               /* deterministic jitter in -1..1 */
        var y = cy + j * amp, x = X(p.ratio);
        if (p.sel) { selDot = { x: x, y: y, p: p }; return; }
        var c = el("circle", { cx: x, cy: y, r: dr, fill: "#2563eb", "fill-opacity": 0.72, stroke: "#fff", "stroke-width": 1, style: "cursor:pointer" }, svg);
        c.addEventListener("mousemove", function (ev) { showTip(ev, "<b>" + p.label + "</b><br>FE/test " + p.ratio.toFixed(3)); });
        c.addEventListener("mouseleave", hideTip);
        c.addEventListener("click", function () { hideTip(); p.onClick && p.onClick(); });
      });
    });
    if (selDot) {
      el("circle", { cx: selDot.x, cy: selDot.y, r: dr + 5, fill: "none", stroke: "#1d4ed8", "stroke-width": 1.8 }, svg);
      var c = el("circle", { cx: selDot.x, cy: selDot.y, r: dr + 2, fill: "#1d4ed8", stroke: "#fff", "stroke-width": 1.5 }, svg);
      c.addEventListener("mousemove", function (ev) { showTip(ev, "<b>" + selDot.p.label + "</b> (selected)<br>FE/test " + selDot.p.ratio.toFixed(3)); });
      c.addEventListener("mouseleave", hideTip);
    }
  }

  /* ---------- cross-section drawing ---------- */
  function webLine(pts) {
    var bins = {};
    for (var i = 1; i < pts.length; i++) {
      var dz = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1];
      if (Math.abs(dz) <= 0.15 * Math.abs(dy)) {
        var k = Math.round((pts[i][0] + pts[i - 1][0]) / 2);
        bins[k] = (bins[k] || 0) + Math.abs(dy);
      }
    }
    var best = null;
    for (var b in bins) if (best === null || bins[b] > bins[best]) best = b;
    return best === null ? Math.min.apply(null, pts.map(function (p) { return p[0]; })) : +best;
  }
  function sectionSvg(svg, W, H, sec) {
    setSize(svg, W, H);
    var pts = (sec && sec.points || []).filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); });
    if (pts.length < 2) { txt(svg, W / 2, H / 2, "No section outline stored", { "text-anchor": "middle", fill: "#6b7280", "font-size": 12 }); return; }
    var t = +sec.t > 0 ? +sec.t : 1;
    var lines = [pts], orig = pts;
    if (sec.pair === "back-to-back") {
      var zw = webLine(pts), mean = 0;
      pts.forEach(function (p) { mean += p[0]; }); mean /= pts.length;
      var side = mean >= zw ? 1 : -1, off = side * (1 + t / 2);
      orig = pts.map(function (p) { return [p[0] - zw + off, p[1]]; });
      lines = [orig, orig.map(function (p) { return [-p[0], p[1]]; })];
    }
    var ghost = (sec.ghost || []).filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); });
    var all = [].concat.apply([], lines.concat(ghost.length ? [ghost] : []));
    var zmin = Math.min.apply(null, all.map(function (p) { return p[0]; })) - t / 2;
    var zmax = Math.max.apply(null, all.map(function (p) { return p[0]; })) + t / 2;
    var ymin = Math.min.apply(null, all.map(function (p) { return p[1]; })) - t / 2;
    var ymax = Math.max.apply(null, all.map(function (p) { return p[1]; })) + t / 2;
    var m = { l: 58, r: 22, t: 62, b: 26 };
    var k = Math.min((W - m.l - m.r) / (zmax - zmin), (H - m.t - m.b) / (ymax - ymin));
    var ox = m.l + ((W - m.l - m.r) - (zmax - zmin) * k) / 2, oy = m.t + ((H - m.t - m.b) - (ymax - ymin) * k) / 2;
    var X = function (z) { return ox + (z - zmin) * k; };
    var Y = function (y) { return oy + (ymax - y) * k; };
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var STC = "#d97706";                                   /* stiffener colour */
    var stiff = (Array.isArray(sec.stiff) ? sec.stiff : []).filter(function (r) {
      return Array.isArray(r) && r[0] >= 0 && r[1] >= r[0] && r[1] + 1 < pts.length;
    });
    /* title: the words naming the stiffeners in the stiffener colour */
    var title = txt(svg, W / 2, 15, "", { "text-anchor": "middle", "font-size": 12.5, "font-weight": "700", fill: "#111827" });
    var shape = String(sec.shape || ""), mm = stiff.length ? /((?:one|two|three|four|five|six) )?web[ \w-]*?stiffeners?/i.exec(shape) : null;
    var parts = mm ? [[shape.slice(0, mm.index), null], [mm[0], STC], [shape.slice(mm.index + mm[0].length), null]] : [[shape, null]];
    parts.forEach(function (pp) {
      if (!pp[0]) return;
      var ts = el("tspan", pp[1] ? { fill: pp[1] } : {}, title);
      ts.textContent = pp[0];
    });
    var sw = Math.max(2, t * k);
    /* soft rings mark each stiffener, drawn under the section */
    lines.forEach(function (L) {
      stiff.forEach(function (r) {
        var seg = L.slice(r[0], r[1] + 2), xs = seg.map(function (p) { return X(p[0]); }), ys = seg.map(function (p) { return Y(p[1]); });
        var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
        var rad = Math.max(x1 - x0, y1 - y0) / 2 + sw / 2 + 8;
        el("circle", { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: rad, fill: "rgba(217,119,6,0.10)", stroke: "rgba(217,119,6,0.65)",
          "stroke-width": 1.2, "stroke-dasharray": "4 3" }, svg);
      });
    });
    if (ghost.length > 1) {
      var gd = ghost.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(2) + "," + Y(p[1]).toFixed(2); }).join("");
      el("path", { d: gd, fill: "none", stroke: "#94a3b8", "stroke-width": 1.4, "stroke-dasharray": "5 4", "stroke-linejoin": "round" }, svg);
    }
    lines.forEach(function (L) {
      var d = L.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(2) + "," + Y(p[1]).toFixed(2); }).join("");
      el("path", { d: d, fill: "none", stroke: "#334155", "stroke-width": sw, "stroke-linejoin": "round", "stroke-linecap": "butt" }, svg);
      stiff.forEach(function (r) {
        var ds = L.slice(r[0], r[1] + 2).map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(2) + "," + Y(p[1]).toFixed(2); }).join("");
        el("path", { d: ds, fill: "none", stroke: STC, "stroke-width": sw + 0.6, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      });
    });
    if (stiff.length) {
      var lgx = W / 2 - 52, lgy = H - 12;
      el("line", { x1: lgx, x2: lgx + 20, y1: lgy, y2: lgy, stroke: STC, "stroke-width": 4, "stroke-linecap": "round" }, svg);
      txt(svg, lgx + 27, lgy + 4, stiff.length > 1 ? "web stiffeners (" + stiff.length + ")" : "web stiffener", { "font-size": 11.5, fill: "#92400e", "font-weight": "700" });
    }
    var dimC = "#2563eb";
    /* dimensions of the section itself (the ghost outline only widens the drawing) */
    var own = [].concat.apply([], lines);
    zmin = Math.min.apply(null, own.map(function (p) { return p[0]; })) - t / 2;
    ymin = Math.min.apply(null, own.map(function (p) { return p[1]; })) - t / 2;
    ymax = Math.max.apply(null, own.map(function (p) { return p[1]; })) + t / 2;
    /* overall depth */
    var dx = X(zmin) - 22, yT = Y(ymax), yB = Y(ymin);
    el("line", { x1: X(zmin) - 4, x2: dx - 4, y1: yT, y2: yT, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: X(zmin) - 4, x2: dx - 4, y1: yB, y2: yB, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: dx, x2: dx, y1: yT, y2: yB, stroke: dimC, "stroke-width": 1 }, svg);
    arrowHead(svg, dx, yT, -90, 7, dimC); arrowHead(svg, dx, yB, 90, 7, dimC);
    var hl = txt(svg, 0, 0, "h = " + (sec.hLab != null ? +(+sec.hLab).toFixed(2) : (ymax - ymin).toFixed(1)), { "text-anchor": "middle", "font-size": 12, fill: dimC, "font-weight": "700" });
    hl.setAttribute("transform", "translate(" + (dx - 7) + "," + ((yT + yB) / 2) + ") rotate(-90)");
    /* top flange width of the (first) member */
    var top = Math.max.apply(null, orig.map(function (p) { return p[1]; }));
    var near = orig.filter(function (p) { return p[1] >= top - (2 * t + 3); });
    var fz0 = Math.min.apply(null, near.map(function (p) { return p[0]; })) - t / 2;
    var fz1 = Math.max.apply(null, near.map(function (p) { return p[0]; })) + t / 2;
    var hy = Y(ymax) - 18;
    el("line", { x1: X(fz0), x2: X(fz0), y1: Y(top + t / 2) - 4, y2: hy - 4, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: X(fz1), x2: X(fz1), y1: Y(top + t / 2) - 4, y2: hy - 4, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: X(fz0), x2: X(fz1), y1: hy, y2: hy, stroke: dimC, "stroke-width": 1 }, svg);
    arrowHead(svg, X(fz0), hy, 180, 7, dimC); arrowHead(svg, X(fz1), hy, 0, 7, dimC);
    txt(svg, (X(fz0) + X(fz1)) / 2, hy - 6, "b = " + (sec.bLab != null ? +(+sec.bLab).toFixed(2) : (fz1 - fz0).toFixed(1)), { "text-anchor": "middle", "font-size": 12, fill: dimC, "font-weight": "700" });
    txt(svg, W - 6, H - 8, "t = " + t.toFixed(2) + " mm", { "text-anchor": "end", "font-size": 12, fill: "#374151" });
    txt(svg, 6, H - 8, "mm; h and b out-to-out", { "font-size": 10.5, fill: "#9ca3af" });
  }

  /* ---------- test set-up sketch ---------- */
  function rigSvg(svg, W, H, rig, opt) {
    setSize(svg, W, H);
    var ink = "#334155", load = "#dc2626", brace = "#16a34a", stc = "#d97706", stTxt = "#92400e";
    var nSt = opt && opt.stiff ? +opt.stiff : 0;
    /* stiffener extent: an orange dimension line from x0 to x1 with its label (stiffeners are part of
       the rolled section, so they run the whole member length) */
    var stDim = function (x0, x1, yy, Lmm) {
      el("line", { x1: x0, x2: x1, y1: yy, y2: yy, stroke: stc, "stroke-width": 1 }, svg);
      arrowHead(svg, x0, yy, 180, 6, stc); arrowHead(svg, x1, yy, 0, 6, stc);
      var lab = (nSt > 1 ? "web stiffeners" : "web stiffener") + ": full length, " + Math.round(Lmm) + " mm";
      var tw = txt(svg, (x0 + x1) / 2, yy + 4, lab, { "text-anchor": "middle", "font-size": 11.5, fill: stTxt, "font-weight": "700" });
      var w = tw.getComputedTextLength();
      el("rect", { x: (x0 + x1) / 2 - w / 2 - 5, y: yy - 8, width: w + 10, height: 15, fill: "#fff" }, svg);
      svg.appendChild(tw);
    };
    if (!rig || !rig.type) { txt(svg, W / 2, H / 2 + 4, "No set-up sketch stored", { "text-anchor": "middle", fill: "#6b7280", "font-size": 12 }); return; }
    var y = 36, pad = 18;
    if (rig.type === "column") {
      var L = +rig.L || 0, x0 = 54, x1 = W - 54;
      el("line", { x1: x0, x2: x1, y1: y, y2: y, stroke: ink, "stroke-width": 5, "stroke-linecap": "butt" }, svg);
      if (nSt) el("line", { x1: x0, x2: x1, y1: y, y2: y, stroke: stc, "stroke-width": 5 * 1.2, "stroke-linecap": "butt" }, svg);
      [x0, x1].forEach(function (x, i) {
        var s = i ? 1 : -1;
        if (rig.ends === "fixed") {
          var bx = i ? x1 : x0 - 10;
          el("rect", { x: bx, y: y - 16, width: 10, height: 32, fill: "#e5e7eb", stroke: ink, "stroke-width": 1 }, svg);
          for (var h = -12; h <= 12; h += 6) el("line", { x1: bx, x2: bx + 10, y1: y + h + 4, y2: y + h - 4, stroke: ink, "stroke-width": 0.8 }, svg);
        } else {
          el("circle", { cx: x, cy: y, r: 5, fill: "#fff", stroke: ink, "stroke-width": 1.6 }, svg);
        }
        var ax = x + s * (rig.ends === "fixed" ? 14 : 9), tail = ax + s * 26;
        el("line", { x1: tail, x2: ax, y1: y, y2: y, stroke: load, "stroke-width": 2 }, svg);
        arrowHead(svg, ax, y, i ? 180 : 0, 8, load);
      });
      txt(svg, W / 2, y - 12, "Axial load at the " + (rig.load_point || "centroid"), { "text-anchor": "middle", "font-size": 11, fill: "#6b7280" });
      el("line", { x1: x0, x2: x1, y1: y + 20, y2: y + 20, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
      arrowHead(svg, x0, y + 20, 180, 6, "#94a3b8"); arrowHead(svg, x1, y + 20, 0, 6, "#94a3b8");
      var lt = "L = " + (L ? Math.round(L) + " mm" : "n/a") + ", " + (rig.ends === "fixed" ? "fixed ends" : "pinned ends");
      var tw = txt(svg, W / 2, y + 33, lt, { "text-anchor": "middle", "font-size": 11.5, fill: "#374151" });
      if (nSt && L) stDim(x0, x1, y + 46, L);
      return;
    }
    var span = +rig.span || 0, Lt = +rig.L_total > span ? +rig.L_total : span;
    if (!(Lt > 0)) { txt(svg, W / 2, H / 2, "No set-up sketch stored", { "text-anchor": "middle", fill: "#6b7280", "font-size": 12 }); return; }
    var ov = (Lt - span) / 2, k = (W - 2 * pad) / Lt;
    var X = function (v) { return pad + v * k; };
    el("line", { x1: X(0), x2: X(Lt), y1: y, y2: y, stroke: ink, "stroke-width": 4, "stroke-linecap": "round" }, svg);
    if (nSt) el("line", { x1: X(0), x2: X(Lt), y1: y, y2: y, stroke: stc, "stroke-width": 4 * 1.2, "stroke-linecap": "round" }, svg);
    var sL = X(ov), sR = X(ov + span);
    /* pin (left) and roller (right) */
    el("path", { d: "M" + sL + "," + (y + 3) + "l-7,11h14z", fill: "#fff", stroke: ink, "stroke-width": 1.4 }, svg);
    el("line", { x1: sL - 11, x2: sL + 11, y1: y + 16, y2: y + 16, stroke: ink, "stroke-width": 1.2 }, svg);
    el("path", { d: "M" + sR + "," + (y + 3) + "l-7,9h14z", fill: "#fff", stroke: ink, "stroke-width": 1.4 }, svg);
    el("circle", { cx: sR - 4, cy: y + 14.5, r: 2, fill: "#fff", stroke: ink, "stroke-width": 1.1 }, svg);
    el("circle", { cx: sR + 4, cy: y + 14.5, r: 2, fill: "#fff", stroke: ink, "stroke-width": 1.1 }, svg);
    el("line", { x1: sR - 11, x2: sR + 11, y1: y + 17.5, y2: y + 17.5, stroke: ink, "stroke-width": 1.2 }, svg);
    /* braces */
    var hasBrace = Array.isArray(rig.brace_x) && rig.brace_x.length;
    if (hasBrace) rig.brace_x.forEach(function (b) {
      var bx = X(ov + (+b));
      if (!isFinite(bx)) return;
      el("line", { x1: bx, x2: bx, y1: y - 7, y2: y + 7, stroke: brace, "stroke-width": 2 }, svg);
    });
    /* loads */
    (rig.load_x || []).forEach(function (a) {
      var lx = X(ov + (+a));
      if (!isFinite(lx)) return;
      el("line", { x1: lx, x2: lx, y1: y - 26, y2: y - 7, stroke: load, "stroke-width": 2 }, svg);
      arrowHead(svg, lx, y - 3, 90, 8, load);
    });
    /* span dimension */
    var dy = y + 27;
    el("line", { x1: sL, x2: sR, y1: dy, y2: dy, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    arrowHead(svg, sL, dy, 180, 6, "#94a3b8"); arrowHead(svg, sR, dy, 0, 6, "#94a3b8");
    var lab = "span " + Math.round(span) + " mm";
    var tw = txt(svg, (sL + sR) / 2, dy + 4, lab, { "text-anchor": "middle", "font-size": 11.5, fill: "#374151" });
    var w = tw.getComputedTextLength();
    el("rect", { x: (sL + sR) / 2 - w / 2 - 5, y: dy - 8, width: w + 10, height: 15, fill: "#fff" }, svg);
    svg.appendChild(tw);
    if (nSt) stDim(X(0), X(Lt), dy + 18, Lt);
    /* legend */
    var lgx = W - 6;
    var t1 = txt(svg, lgx, 11, hasBrace ? "lateral restraints" : "", { "text-anchor": "end", "font-size": 10.5, fill: "#6b7280" });
    if (hasBrace) {
      var bx2 = lgx - t1.getComputedTextLength() - 8;
      el("line", { x1: bx2, x2: bx2, y1: 2, y2: 14, stroke: brace, "stroke-width": 2 }, svg);
    }
  }

  function exportSvg(svg, name) {
    var s = new XMLSerializer().serializeToString(svg);
    if (s.indexOf("xmlns=") < 0) s = s.replace("<svg", '<svg xmlns="' + NS + '"');
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + s], { type: "image/svg+xml" }));
    a.download = name || "plot.svg";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  window.PLOT = { linePlot: linePlot, stripChart: stripChart, sectionSvg: sectionSvg, rigSvg: rigSvg, exportSvg: exportSvg,
    PALETTE: PALETTE, fmt: fmt, showTip: showTip, hideTip: hideTip, el: el };
})();
