/* Small SVG helpers for the Buckling and DSM explorer (no external libraries). */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, attrs) {
    var a = { x: x, y: y, "font-size": 11, fill: "#6b7280" };
    if (attrs) for (var k in attrs) a[k] = attrs[k];
    var t = el("text", a, parent); t.textContent = s; return t;
  }
  function clear(box) { while (box.firstChild) box.removeChild(box.firstChild); }
  function newSvg(box) {
    clear(box);
    var W = Math.max(50, box.clientWidth), H = Math.max(40, box.clientHeight);
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, xmlns: NS }, box);
    return { svg: svg, W: W, H: H };
  }
  function niceStep(span, n) {
    var raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  }

  function tipEl() { return document.getElementById("tip"); }
  function showTip(evt, html) {
    var t = tipEl(); if (!t) return;
    t.innerHTML = html; t.style.display = "block";
    var x = evt.clientX + 14, y = evt.clientY + 12, w = t.offsetWidth, h = t.offsetHeight;
    if (x + w > window.innerWidth - 6) x = evt.clientX - w - 14;
    if (y + h > window.innerHeight - 6) y = evt.clientY - h - 12;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  function hideTip() { var t = tipEl(); if (t) t.style.display = "none"; }

  /* Section outline: elements as thick lines, optional overlay outline. */
  function sectionSvg(box, sec, opt) {
    opt = opt || {};
    var g = newSvg(box), svg = g.svg, W = g.W, H = g.H;
    var all = sec.nodes.slice();
    if (opt.overlay) all = all.concat(opt.overlay.nodes);
    var xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var pad = 34, s = Math.min((W - 2 * pad - 40) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
    var ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = (H + (y1 - y0) * s) / 2 + y0 * s;
    function X(x) { return ox + x * s; }
    function Y(y) { return oy - y * s; }
    function draw(sc, color, widthMm, dash, stiffColor, op) {
      var z = sc.zone, Hh = z.H;
      sc.elements.forEach(function (e) {
        var a = sc.nodes[e[0]], b = sc.nodes[e[1]], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        var inZone = Math.abs(mx) < z.A + 1.2 && ((my > 0.6 && my < z.Zd + 0.6) || (my < Hh - 0.6 && my > Hh - z.Zd - 0.6));
        el("line", { x1: X(a[0]), y1: Y(a[1]), x2: X(b[0]), y2: Y(b[1]), stroke: inZone && stiffColor ? stiffColor : color,
          "stroke-width": Math.max(1.6, widthMm * s), "stroke-linecap": "round", "stroke-dasharray": dash || null, opacity: op || 1 }, svg);
      });
    }
    if (opt.overlay) draw(opt.overlay, opt.overlayColor || "#7c3aed", 0.0, "5 4", null, 0.9);
    draw(sec, "#334155", sec.dims.t, null, "#d97706");
    /* centroid axis and compression marker */
    var cy = sec.props.cy;
    el("line", { x1: X(x0) - 18, x2: X(x1) + 18, y1: Y(cy), y2: Y(cy), stroke: "#94a3b8", "stroke-width": 1, "stroke-dasharray": "6 3 1 3" }, svg);
    txt(svg, X(x1) + 20, Y(cy) + 4, "x", { "font-size": 11, "font-style": "italic" });
    var top = Y(y1) - 12;
    txt(svg, X(x0), top - 2, "compression", { "font-size": 10.5, fill: "#2563eb", "font-weight": "700" });
    el("line", { x1: X(x0), x2: X(x1), y1: top + 3, y2: top + 3, stroke: "#2563eb", "stroke-width": 1.2, "marker-end": null }, svg);
    /* height dimension on the left */
    var hx = X(x0) - 16, h = sec.dims.h;
    el("line", { x1: hx, x2: hx, y1: Y(y1) - (sec.dims.t / 2) * s, y2: Y(y0 > -1 ? 0 : 0) + (sec.dims.t / 2) * s, stroke: "#6b7280", "stroke-width": 1 }, svg);
    var ht = txt(svg, hx - 5, (Y(y1) + Y(0)) / 2, "h " + h, { "text-anchor": "middle", "font-size": 11, fill: "#374151",
      transform: "rotate(-90 " + (hx - 5) + " " + (Y(y1) + Y(0)) / 2 + ")" });
    return svg;
  }

  /* Signature curve on a log half-wavelength axis. */
  function signatureSvg(box, o) {
    var g = newSvg(box), svg = g.svg, W = g.W, H = g.H;
    var m = { l: 58, r: 16, t: 10, b: 38 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var lx0 = Math.log10(o.xmin), lx1 = Math.log10(o.xmax);
    function X(L) { return m.l + (Math.log10(L) - lx0) / (lx1 - lx0) * pw; }
    function Y(v) { return m.t + ph - v / o.ymax * ph; }
    var gr = el("g", null, svg);
    var step = niceStep(o.ymax, 6);
    for (var v = 0; v <= o.ymax + 1e-9; v += step) {
      el("line", { x1: m.l, x2: m.l + pw, y1: Y(v), y2: Y(v), stroke: v === 0 ? "#9ca3af" : "#eef0f4", "stroke-width": 1 }, gr);
      txt(gr, m.l - 7, Y(v) + 4, (+v.toFixed(3)).toString(), { "text-anchor": "end" });
    }
    var dec = [1, 2, 5];
    for (var p = Math.floor(lx0); p <= Math.ceil(lx1); p++) {
      dec.forEach(function (d) {
        var L = d * Math.pow(10, p);
        if (L < o.xmin * 0.999 || L > o.xmax * 1.001) return;
        el("line", { x1: X(L), x2: X(L), y1: m.t, y2: m.t + ph, stroke: d === 1 ? "#e5e7eb" : "#f3f4f6", "stroke-width": 1 }, gr);
        txt(gr, X(L), m.t + ph + 15, L >= 1000 ? (L / 1000) + "k" : String(L), { "text-anchor": "middle" });
      });
    }
    txt(gr, m.l + pw / 2, H - 4, "Half-wavelength (mm, log scale)", { "text-anchor": "middle", fill: "#374151" });
    txt(gr, 14, m.t + ph / 2, o.ylabel || "Elastic critical moment Mcr (kN m)", { "text-anchor": "middle", fill: "#374151",
      transform: "rotate(-90 14 " + (m.t + ph / 2) + ")" });
    el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "none", stroke: "#e5e7eb" }, gr);

    var clip = el("clipPath", { id: "sigclip" }, el("defs", null, svg));
    el("rect", { x: m.l, y: m.t, width: pw, height: ph }, clip);
    var plot = el("g", { "clip-path": "url(#sigclip)" }, svg);

    function path(L, V, attrs) {
      var d = "", pen = false;
      for (var i = 0; i < L.length; i++) {
        if (V[i] == null || !isFinite(V[i]) || L[i] < o.xmin * 0.98 || L[i] > o.xmax * 1.02) { pen = false; continue; }
        var y = Math.max(-50, Math.min(H + 50, Y(V[i])));
        d += (pen ? "L" : "M") + X(L[i]).toFixed(1) + " " + y.toFixed(1); pen = true;
      }
      var a = { d: d, fill: "none" }; for (var k in attrs) a[k] = attrs[k];
      return el("path", a, plot);
    }
    (o.bands || []).forEach(function (b) {
      el("rect", { x: X(b.x0), y: m.t, width: Math.max(0, X(b.x1) - X(b.x0)), height: ph, fill: b.fill }, plot);
    });
    o.series.forEach(function (s) { path(s.L, s.V, { stroke: s.color, "stroke-width": s.width || 2, "stroke-dasharray": s.dash || null, opacity: s.op || 1 }); });
    (o.hlines || []).forEach(function (h) {
      el("line", { x1: m.l, x2: m.l + pw, y1: Y(h.V), y2: Y(h.V), stroke: h.color, "stroke-width": 1.2, "stroke-dasharray": h.dash || null }, plot);
      if (h.label) txt(plot, m.l + pw - 6, Y(h.V) - 5, h.label, { "text-anchor": "end", fill: h.color, "font-size": 11 });
    });
    (o.vlines || []).forEach(function (v) {
      if (v.L < o.xmin || v.L > o.xmax) return;
      el("line", { x1: X(v.L), x2: X(v.L), y1: m.t, y2: m.t + ph, stroke: v.color, "stroke-width": v.width || 1.2, "stroke-dasharray": v.dash || null }, plot);
      if (v.label) txt(plot, X(v.L) + 5, m.t + 13, v.label, { fill: v.color, "font-size": 11, "font-weight": "700" });
    });
    (o.marks || []).forEach(function (k) {
      var x = X(k.L), y = Y(k.V);
      if (k.shape === "diamond") el("path", { d: "M" + x + " " + (y - 6.5) + "L" + (x + 6.5) + " " + y + "L" + x + " " + (y + 6.5) + "L" + (x - 6.5) + " " + y + "Z", fill: "#fff", stroke: k.color, "stroke-width": 2.2 }, plot);
      else if (k.shape === "square") el("rect", { x: x - 5, y: y - 5, width: 10, height: 10, fill: k.color, stroke: "#fff", "stroke-width": 1.5 }, plot);
      else el("circle", { cx: x, cy: y, r: 5.5, fill: "#fff", stroke: k.color, "stroke-width": 2.2 }, plot);
      if (k.label) txt(plot, x + (k.dx || 9), y + (k.dy || -8), k.label, { fill: k.color, "font-size": 11.5, "font-weight": "700", "text-anchor": k.anchor || "start" });
    });
    /* hover and click layer */
    var hov = el("line", { y1: m.t, y2: m.t + ph, stroke: "#111827", "stroke-width": 1, opacity: 0, "pointer-events": "none" }, svg);
    var hit = el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "transparent", style: "cursor:crosshair" }, svg);
    function idxAt(evt) {
      var r = svg.getBoundingClientRect(), sx = W / r.width;
      var px = (evt.clientX - r.left) * sx, L = Math.pow(10, lx0 + (px - m.l) / pw * (lx1 - lx0));
      var best = 0, bd = 1e9;
      o.L.forEach(function (Li, i) { var d = Math.abs(Math.log(Li / L)); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    hit.addEventListener("mousemove", function (evt) {
      var i = idxAt(evt); hov.setAttribute("x1", X(o.L[i])); hov.setAttribute("x2", X(o.L[i])); hov.setAttribute("opacity", 0.35);
      if (o.onHover) showTip(evt, o.onHover(i));
    });
    hit.addEventListener("mouseleave", function () { hov.setAttribute("opacity", 0); hideTip(); });
    hit.addEventListener("click", function (evt) { if (o.onClick) o.onClick(idxAt(evt)); });
    return { svg: svg, X: X, m: m, pw: pw };
  }

  /* Participation strip: stacked G, D, L, O per half-wavelength on the same x axis. */
  function participationSvg(box, o) {
    var g = newSvg(box), svg = g.svg, W = g.W, H = g.H;
    var lx0 = Math.log10(o.xmin), lx1 = Math.log10(o.xmax);
    var x0 = 58, x1 = W - 16;
    txt(svg, x0 - 7, H / 2 + 4, "Modes", { "text-anchor": "end", "font-size": 10.5 });
    function X(L) { return x0 + (Math.log10(L) - lx0) / (lx1 - lx0) * (x1 - x0); }
    var ord = [[0, o.colors.G], [1, o.colors.D], [2, o.colors.L], [3, o.colors.O]];
    for (var i = 0; i < o.L.length; i++) {
      if (o.L[i] < o.xmin * 0.98 || o.L[i] > o.xmax * 1.02) continue;
      var xa = i === 0 ? X(o.L[0]) : X(Math.sqrt(o.L[i - 1] * o.L[i]));
      var xb = i === o.L.length - 1 ? X(o.L[i]) : X(Math.sqrt(o.L[i] * o.L[i + 1]));
      xa = Math.max(x0, xa); xb = Math.min(x1, xb); if (xb <= xa) continue;
      var y = 2, tot = 0, row = o.P[i];
      ord.forEach(function (q) { tot += row[q[0]]; });
      ord.forEach(function (q) {
        var h = row[q[0]] / (tot || 100) * (H - 4);
        el("rect", { x: xa, y: y, width: xb - xa + 0.4, height: h, fill: q[1] }, svg); y += h;
      });
    }
    el("rect", { x: x0, y: 2, width: x1 - x0, height: H - 4, fill: "none", stroke: "#e5e7eb" }, svg);
    if (o.selL) el("line", { x1: X(o.selL), x2: X(o.selL), y1: 0, y2: H, stroke: "#111827", "stroke-width": 1.5 }, svg);
    return svg;
  }

  /* Buckled shape of the cross-section (2D, mid half-wave). */
  function modeSvg(box, sec, shape, color) {
    var g = newSvg(box), svg = g.svg, W = g.W, H = g.H;
    var N = sec.nodes, xs = N.map(function (p) { return p[0]; }), ys = N.map(function (p) { return p[1]; });
    var span = Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys));
    var a = 0.16 * span, u = shape[0], w = shape[1];
    var D = N.map(function (p, k) { return [p[0] + a * u[k], p[1] + a * w[k]]; });
    var allx = xs.concat(D.map(function (p) { return p[0]; })), ally = ys.concat(D.map(function (p) { return p[1]; }));
    var x0 = Math.min.apply(null, allx), x1 = Math.max.apply(null, allx), y0 = Math.min.apply(null, ally), y1 = Math.max.apply(null, ally);
    var pad = 10, s = Math.min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (y1 - y0));
    var ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = (H + (y1 - y0) * s) / 2 + y0 * s;
    function seg(P, stroke, wdt) {
      var d = "";
      sec.elements.forEach(function (e) { d += "M" + (ox + P[e[0]][0] * s).toFixed(1) + " " + (oy - P[e[0]][1] * s).toFixed(1) + "L" + (ox + P[e[1]][0] * s).toFixed(1) + " " + (oy - P[e[1]][1] * s).toFixed(1); });
      el("path", { d: d, stroke: stroke, "stroke-width": wdt, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    }
    seg(N, "#cbd5e1", 3);
    seg(D, color, 2.2);
    return svg;
  }

  function exportSvg(svg, name) {
    var s = new XMLSerializer().serializeToString(svg);
    var blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + s], { type: "image/svg+xml" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 200);
  }

  window.PLOT = { el: el, txt: txt, sectionSvg: sectionSvg, signatureSvg: signatureSvg, participationSvg: participationSvg,
    modeSvg: modeSvg, exportSvg: exportSvg, showTip: showTip, hideTip: hideTip };
})();
