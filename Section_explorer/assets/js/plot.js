/* SVG drawing helpers for the section explorer (no libraries, works from file://). */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";
  var FONT = "Arial, Helvetica, sans-serif";
  var STC = "#d97706";                                     /* web stiffener colour (as on the FE validation page) */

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
  function setSize(svg, W, H) {
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.setAttribute("xmlns", NS);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }
  function arrowHead(parent, x, y, dir, size, color) {
    var a = dir * Math.PI / 180, s = size || 7;
    var p1 = [x - s * Math.cos(a) + s * 0.45 * Math.sin(a), y - s * Math.sin(a) - s * 0.45 * Math.cos(a)];
    var p2 = [x - s * Math.cos(a) - s * 0.45 * Math.sin(a), y - s * Math.sin(a) + s * 0.45 * Math.cos(a)];
    el("path", { d: "M" + x + "," + y + "L" + p1[0] + "," + p1[1] + "L" + p2[0] + "," + p2[1] + "Z", fill: color }, parent);
  }

  /* tooltip (lives outside the scaled app, positioned with client coordinates) */
  function showTip(evt, html) {
    var t = document.getElementById("tip"); if (!t) return;
    t.innerHTML = html; t.style.display = "block";
    var w = t.offsetWidth, h = t.offsetHeight;
    var x = evt.clientX + 14, y = evt.clientY + 14;
    if (x + w > window.innerWidth - 6) x = evt.clientX - w - 14;
    if (y + h > window.innerHeight - 6) y = evt.clientY - h - 14;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  function hideTip() { var t = document.getElementById("tip"); if (t) t.style.display = "none"; }

  /* ---------- geometry: stiffened Z with two triangular web stiffeners ----------
     Sharp-corner centreline, the same construction as the FE model: top lip, top flange,
     upper stiffener (2 segments), web, lower stiffener (2 segments), bottom flange, bottom lip. */
  function zedPoints(p) {
    var t = p.t, hc = p.h - t, b1 = p.b1 - t, b2 = p.b2 - t, c1 = p.c1 - t / 2, c2 = p.c2 - t / 2;
    var th = p.lip * Math.PI / 180, zone = p.D - t / 2, dv1 = zone - p.ret;
    return [[b1 + c1 * Math.sin(th), hc - c1 * Math.cos(th)], [b1, hc], [0, hc],
      [p.A, hc - dv1], [0, hc - zone], [0, zone], [-p.A, dv1],
      [0, 0], [-b2, 0], [-b2 - c2 * Math.sin(th), c2 * Math.cos(th)]];
  }
  /* round every corner with centreline radius ri + t/2; returns runs of points per segment group */
  function rounded(pts, rc) {
    var out = [pts[0]], marks = [0];
    for (var i = 1; i < pts.length - 1; i++) {
      var a = pts[i - 1], b = pts[i], c = pts[i + 1];
      var u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      var lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
      u = [u[0] / lu, u[1] / lu]; v = [v[0] / lv, v[1] / lv];
      var cr = u[0] * v[1] - u[1] * v[0], dot = u[0] * v[0] + u[1] * v[1];
      var th = Math.atan2(Math.abs(cr), dot);
      var d = Math.min(rc * Math.tan(th / 2), 0.49 * lu, 0.49 * lv);
      var r = d / Math.tan(th / 2);
      var t1 = [b[0] - u[0] * d, b[1] - u[1] * d];
      var s = cr > 0 ? 1 : -1;
      var nrm = [-u[1] * s, u[0] * s], cen = [t1[0] + nrm[0] * r, t1[1] + nrm[1] * r];
      var a0 = Math.atan2(t1[1] - cen[1], t1[0] - cen[0]), n = 6;
      marks.push(out.length);
      for (var k = 0; k <= n; k++) {
        var ang = a0 + s * th * k / n;
        out.push([cen[0] + r * Math.cos(ang), cen[1] + r * Math.sin(ang)]);
      }
    }
    out.push(pts[pts.length - 1]); marks.push(out.length - 1);
    return { pts: out, marks: marks };   /* marks[i] = index where corner i starts (0 = first point) */
  }

  function pathD(pts, X, Y) {
    return pts.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(2) + "," + Y(p[1]).toFixed(2); }).join("");
  }

  function sectionSvg(svg, W, H, sec, ref) {
    setSize(svg, W, H);
    var t = sec.t, rc = sec.ri + t / 2;
    var R = rounded(zedPoints(sec), rc), pts = R.pts;
    var refR = ref ? rounded(zedPoints(ref), ref.ri + ref.t / 2) : null;
    var all = pts.concat(refR ? refR.pts : []);
    var zmin = Math.min.apply(null, all.map(function (p) { return p[0]; })) - t / 2;
    var zmax = Math.max.apply(null, all.map(function (p) { return p[0]; })) + t / 2;
    var ymin = -t / 2, ymax = Math.max.apply(null, all.map(function (p) { return p[1]; })) + t / 2;
    var m = { l: 62, r: 26, t: 58, b: 26 };
    var k = Math.min((W - m.l - m.r) / (zmax - zmin), (H - m.t - m.b) / (ymax - ymin));
    var ox = m.l + ((W - m.l - m.r) - (zmax - zmin) * k) / 2, oy = m.t + ((H - m.t - m.b) - (ymax - ymin) * k) / 2;
    var X = function (z) { return ox + (z - zmin) * k; };
    var Y = function (y) { return oy + (ymax - y) * k; };
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var title = txt(svg, W / 2, 15, "", { "text-anchor": "middle", "font-size": 12.5, "font-weight": "700", fill: "#111827" });
    el("tspan", {}, title).textContent = "Lipped Z with ";
    el("tspan", { fill: STC }, title).textContent = "two web stiffeners";

    if (refR) el("path", { d: pathD(refR.pts, X, Y), fill: "none", stroke: "#94a3b8", "stroke-width": 1.4, "stroke-dasharray": "6 4" }, svg);
    var sw = Math.max(2, t * k);
    el("path", { d: pathD(pts, X, Y), fill: "none", stroke: "#334155", "stroke-width": sw, "stroke-linejoin": "round", "stroke-linecap": "butt" }, svg);
    /* stiffener runs: from the corner before segment 2 to the corner after segment 3, and 5 to 6 */
    [[2, 4], [5, 7]].forEach(function (g) {
      var a = R.marks[g[0]], b = R.marks[g[1]] + 7;
      el("path", { d: pathD(pts.slice(a, b), X, Y), fill: "none", stroke: STC, "stroke-width": sw + 0.6, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    });

    var dimC = "#2563eb";
    var dx = X(zmin) - 24, yT = Y(sec.h - t / 2), yB = Y(-t / 2);
    var xw = X(-t / 2);
    el("line", { x1: xw - 6, x2: dx - 4, y1: yT, y2: yT, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: X(-sec.b2 + t / 2) - 4, x2: dx - 4, y1: yB, y2: yB, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: dx, x2: dx, y1: yT, y2: yB, stroke: dimC, "stroke-width": 1 }, svg);
    arrowHead(svg, dx, yT, -90, 7, dimC); arrowHead(svg, dx, yB, 90, 7, dimC);
    var hl = txt(svg, 0, 0, "h = " + sec.h.toFixed(1), { "text-anchor": "middle", "font-size": 12, fill: dimC, "font-weight": "700" });
    hl.setAttribute("transform", "translate(" + (dx - 7) + "," + ((yT + yB) / 2) + ") rotate(-90)");
    /* top flange b1 */
    var hy = Y(ymax) - 18, f0 = X(-t / 2), f1 = X(sec.b1 - t / 2);
    el("line", { x1: f0, x2: f0, y1: yT - 4, y2: hy - 4, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: f1, x2: f1, y1: yT - 4, y2: hy - 4, stroke: "#94a3b8", "stroke-width": 0.8 }, svg);
    el("line", { x1: f0, x2: f1, y1: hy, y2: hy, stroke: dimC, "stroke-width": 1 }, svg);
    arrowHead(svg, f0, hy, 180, 7, dimC); arrowHead(svg, f1, hy, 0, 7, dimC);
    txt(svg, (f0 + f1) / 2, hy - 6, "b1 = " + sec.b1.toFixed(1), { "text-anchor": "middle", "font-size": 12, fill: dimC, "font-weight": "700" });
    /* bottom flange b2 */
    var by = Y(ymin) + 16, g0 = X(-sec.b2 + t / 2), g1 = X(t / 2);
    if (by < H - 4) {
      el("line", { x1: g0, x2: g1, y1: by, y2: by, stroke: dimC, "stroke-width": 1 }, svg);
      arrowHead(svg, g0, by, 180, 6, dimC); arrowHead(svg, g1, by, 0, 6, dimC);
      txt(svg, g1 + 8, by + 4, "b2 = " + sec.b2.toFixed(1), { "font-size": 11.5, fill: dimC, "font-weight": "700" });
    }
    /* legend */
    var lgy = H - 10;
    el("line", { x1: 8, x2: 26, y1: lgy - 4, y2: lgy - 4, stroke: STC, "stroke-width": 4, "stroke-linecap": "round" }, svg);
    txt(svg, 32, lgy, "web stiffeners (2)", { "font-size": 11.5, fill: "#92400e", "font-weight": "700" });
    if (refR) {
      el("line", { x1: 150, x2: 176, y1: lgy - 4, y2: lgy - 4, stroke: "#94a3b8", "stroke-width": 1.4, "stroke-dasharray": "6 4" }, svg);
      txt(svg, 182, lgy, "original", { "font-size": 11.5, fill: "#6b7280" });
    }
    txt(svg, W - 6, lgy, "t = " + t.toFixed(2) + " mm", { "text-anchor": "end", "font-size": 12, fill: "#374151" });
  }

  /* ---------- scatter: weight against moment estimate ---------- */
  var TCOL = { "1.2": "#0891b2", "1.4": "#2563eb", "1.5": "#9333ea", "1.6": "#be185d", "1.8": "#ea580c", "2": "#4d7c0f" };
  var FECOL = { pass: "#16a34a", weak: "#dc2626", part: "#f59e0b", tie: "#7c3aed", pending: "#9ca3af" };

  function scatter(svg, W, H, o) {
    setSize(svg, W, H);
    var pts = o.points, m = { l: 62, r: 18, t: 14, b: 44 };
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y1 = Math.max.apply(null, ys);
    var xpad = (x1 - x0) * 0.03; x0 -= xpad; x1 += xpad;
    var y0 = 0; y1 = y1 * 1.09;
    var X = function (v) { return m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r); };
    var Y = function (v) { return H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b); };
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    /* zone: lighter than the original with an estimate at least the original's */
    el("rect", { x: m.l, y: Y(y1), width: X(o.ref.x) - m.l, height: Y(o.ref.y) - Y(y1), fill: "rgba(22,163,74,0.07)" }, svg);
    txt(svg, m.l + 8, Y(y1) + 15, "lighter than the original, estimate at least the original's", { "font-size": 11, fill: "#166534", "font-weight": "700" });
    var xs0 = niceStep(x1 - x0, 10), ys0 = niceStep(y1 - y0, 9);
    ticks(y0, y1, ys0).forEach(function (v) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: "#eef0f4", "stroke-width": 1 }, svg);
      txt(svg, m.l - 7, Y(v) + 4, v.toFixed(0), { "text-anchor": "end" });
    });
    ticks(x0, x1, xs0).forEach(function (v) {
      el("line", { x1: X(v), x2: X(v), y1: m.t, y2: H - m.b, stroke: "#eef0f4", "stroke-width": 1 }, svg);
      txt(svg, X(v), H - m.b + 16, v.toFixed(1), { "text-anchor": "middle" });
    });
    el("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "none", stroke: "#d1d5db" }, svg);
    txt(svg, (m.l + W - m.r) / 2, H - 8, "Weight (kg/m)", { "text-anchor": "middle", "font-size": 12.5, fill: "#111827" });
    var yl = txt(svg, 0, 0, "EN 1993-1-3 moment resistance estimate, Mc,Rd (kN m)", { "text-anchor": "middle", "font-size": 12.5, fill: "#111827" });
    yl.setAttribute("transform", "translate(18," + ((m.t + H - m.b) / 2) + ") rotate(-90)");
    el("line", { x1: m.l, x2: W - m.r, y1: Y(o.ref.y), y2: Y(o.ref.y), stroke: "#6b7280", "stroke-width": 1, "stroke-dasharray": "6 4" }, svg);
    el("line", { x1: X(o.ref.x), x2: X(o.ref.x), y1: m.t, y2: H - m.b, stroke: "#6b7280", "stroke-width": 1, "stroke-dasharray": "6 4" }, svg);
    txt(svg, W - m.r - 6, Y(o.ref.y) - 6, "Original estimate " + o.ref.y.toFixed(2) + " kN m", { "text-anchor": "end", "font-size": 11, fill: "#374151" });

    var g = el("g", {}, svg);
    pts.forEach(function (p) {
      p.px = X(p.x); p.py = Y(p.y);
      var col = o.colour === "t" ? TCOL[String(p.t)] : "#2563eb";
      if (p.ok) el("circle", { cx: p.px.toFixed(1), cy: p.py.toFixed(1), r: 2.6, fill: col, "fill-opacity": 0.42 }, g);
      else el("circle", { cx: p.px.toFixed(1), cy: p.py.toFixed(1), r: 2.3, fill: "none", stroke: o.colour === "t" ? col : "#9ca3af", "stroke-opacity": o.colour === "t" ? 0.45 : 0.8, "stroke-width": 0.8 }, g);
    });
    var fe = o.fe || [];
    fe.forEach(function (p) {
      p.px = X(p.x); p.py = Y(p.y);
      var s = 5.2;
      el("path", { d: "M" + p.px + "," + (p.py - s) + "L" + (p.px + s) + "," + p.py + "L" + p.px + "," + (p.py + s) + "L" + (p.px - s) + "," + p.py + "Z",
        fill: FECOL[p.state], stroke: "#fff", "stroke-width": 1.2 }, svg);
    });
    /* analytical pick and optimised design */
    (o.wins || []).forEach(function (w, i) {
      var wx = X(w.x), wy = Y(w.y), s = 8.5;
      el("path", { d: "M" + wx + "," + (wy - s) + "L" + (wx + s) + "," + wy + "L" + wx + "," + (wy + s) + "L" + (wx - s) + "," + wy + "Z",
        fill: w.color, stroke: "#111827", "stroke-width": 2 }, svg);
      var dx = [-40, 0, 46][i] || 0, dy = [-40, -84, 58][i] || 0, down = dy > 0;
      el("line", { x1: wx, y1: wy + (down ? s : -s), x2: wx + dx, y2: wy + dy, stroke: w.color, "stroke-width": 1.2 }, svg);
      txt(svg, wx + dx + (i === 0 ? -4 : i === 2 ? 4 : 0), wy + dy + (down ? 12 : -4), w.label, { "text-anchor": i === 0 ? "end" : i === 2 ? "start" : "middle", "font-size": 11.5, fill: w.color,
        "font-weight": "700", stroke: "#fff", "stroke-width": 3, "paint-order": "stroke" });
    });
    /* original */
    var rx = X(o.ref.x), ry = Y(o.ref.y);
    el("circle", { cx: rx, cy: ry, r: 7, fill: "#111827", stroke: "#fff", "stroke-width": 2 }, svg);
    txt(svg, rx + 11, ry + 16, "UltraZED\u21222 170160 (original)", { "font-size": 11.5, fill: "#111827", "font-weight": "700" });
    /* selected */
    if (o.sel) {
      el("circle", { cx: X(o.sel.x), cy: Y(o.sel.y), r: 9, fill: "none", stroke: "#111827", "stroke-width": 2.2 }, svg);
      el("circle", { cx: X(o.sel.x), cy: Y(o.sel.y), r: 12, fill: "none", stroke: "#fff", "stroke-width": 1.5, "stroke-opacity": 0.9 }, svg);
    }
    return { X: X, Y: Y, pts: pts, fe: fe, ref: { px: rx, py: ry } };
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

  window.PLOT = { sectionSvg: sectionSvg, scatter: scatter, exportSvg: exportSvg, showTip: showTip, hideTip: hideTip,
    TCOL: TCOL, FECOL: FECOL, el: el };
})();
