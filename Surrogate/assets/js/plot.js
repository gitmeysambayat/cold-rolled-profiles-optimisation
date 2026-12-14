/* SVG drawing helpers for the surrogate model page (no libraries, works from file://). */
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
  function halo(t) {
    t.setAttribute("paint-order", "stroke"); t.setAttribute("stroke", "#fff");
    t.setAttribute("stroke-width", 4); t.setAttribute("stroke-linejoin", "round");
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
    var a = dir * Math.PI / 180, s = size || 6, w = s * 0.55;
    var bx = x - Math.cos(a) * s, by = y - Math.sin(a) * s;
    var px = -Math.sin(a) * w, py = Math.cos(a) * w;
    el("path", { d: "M" + x + "," + y + "L" + (bx + px) + "," + (by + py) + "L" + (bx - px) + "," + (by - py) + "Z", fill: color || "#374151" }, parent);
  }

  /* axes: o = {xlim:[a,b], ylim:[a,b], xlabel, ylabel, m:{l,r,t,b}} -> {X, Y, m, pw, ph, plotG} */
  function axes(svg, W, H, o) {
    var m = Object.assign({ l: 62, r: 18, t: 14, b: 44 }, o.m || {});
    var pw = W - m.l - m.r, ph = H - m.t - m.b;
    var xs = niceStep(o.xlim[1] - o.xlim[0], Math.max(3, Math.round(pw / (o.xgap || 90))));
    var ys = niceStep(o.ylim[1] - o.ylim[0], Math.max(3, Math.round(ph / (o.ygap || 50))));
    var x0 = o.xtight ? o.xlim[0] : Math.floor(o.xlim[0] / xs) * xs, x1 = o.xtight ? o.xlim[1] : Math.ceil(o.xlim[1] / xs) * xs;
    var y0 = Math.floor(o.ylim[0] / ys) * ys, y1 = Math.ceil(o.ylim[1] / ys) * ys;
    if (!(x1 > x0)) x1 = x0 + xs; if (!(y1 > y0)) y1 = y0 + ys;
    var X = function (v) { return m.l + (v - x0) / (x1 - x0) * pw; };
    var Y = function (v) { return m.t + ph - (v - y0) / (y1 - y0) * ph; };
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var g = el("g", {}, svg);
    if (!o.noXTicks) ticks(x0, x1, xs).forEach(function (v) {
      el("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ph, stroke: "#eef0f4" }, g);
      txt(g, X(v), m.t + ph + 16, o.xfmt ? o.xfmt(v) : fmt(v, xs), { "text-anchor": "middle", fill: "#6b7280", "font-size": 11.5 });
    });
    ticks(y0, y1, ys).forEach(function (v) {
      el("line", { x1: m.l, x2: m.l + pw, y1: Y(v), y2: Y(v), stroke: "#eef0f4" }, g);
      txt(g, m.l - 8, Y(v) + 4, o.yfmt ? o.yfmt(v) : fmt(v, ys), { "text-anchor": "end", fill: "#6b7280", "font-size": 11.5 });
    });
    el("rect", { x: m.l, y: m.t, width: pw, height: ph, fill: "none", stroke: "#cbd5e1" }, g);
    txt(g, m.l + pw / 2, H - 9, o.xlabel || "", { "text-anchor": "middle", fill: "#111827", "font-size": 12.5 });
    var yl = txt(g, 0, 0, o.ylabel || "", { "text-anchor": "middle", fill: "#111827", "font-size": 12.5 });
    yl.setAttribute("transform", "translate(16," + (m.t + ph / 2) + ") rotate(-90)");
    var clipId = "clip" + Math.floor(Math.random() * 1e9);
    var cp = el("clipPath", { id: clipId }, el("defs", {}, svg));
    el("rect", { x: m.l, y: m.t, width: pw, height: ph }, cp);
    var plotG = el("g", { "clip-path": "url(#" + clipId + ")" }, svg);
    return { X: X, Y: Y, m: m, pw: pw, ph: ph, plotG: plotG, x0: x0, x1: x1, y0: y0, y1: y1 };
  }

  function legend(svg, F, items, where) {
    var lg = el("g", {}, svg), rowH = 18, wmax = 0;
    var lx0 = where === "right" ? 0 : F.m.l + 10, ly0 = F.m.t + 10;
    var bg = el("rect", { x: lx0, y: ly0, width: 10, height: items.length * rowH + 8, rx: 6, fill: "rgba(255,255,255,0.94)", stroke: "#e5e7eb" }, lg);
    items.forEach(function (it, i) {
      var cy = ly0 + 4 + rowH * i + rowH / 2;
      if (it.kind === "line" || it.kind === "dash") el("line", { x1: lx0 + 8, x2: lx0 + 30, y1: cy, y2: cy, stroke: it.color, "stroke-width": it.kind === "dash" ? 1.6 : 2.4, "stroke-dasharray": it.kind === "dash" ? "6 4" : null }, lg);
      else marker(lg, lx0 + 19, cy, it.kind, it.color, it.r || 5, it.ring);
      var t = txt(lg, lx0 + 37, cy + 4, it.name, { "font-size": 12, fill: "#111827" });
      wmax = Math.max(wmax, t.getComputedTextLength());
    });
    var w = wmax + 47;
    bg.setAttribute("width", w);
    if (where === "right") lg.setAttribute("transform", "translate(" + (F.m.l + F.pw - w - 10) + ",0)");
    if (where === "bottom-right") lg.setAttribute("transform", "translate(" + (F.pw - w - 20) + "," + (F.ph - items.length * rowH - 28) + ")");
    return lg;
  }

  function marker(g, x, y, shape, fill, r, ring) {
    var e, a = { fill: fill, stroke: ring || "#fff", "stroke-width": ring ? 2.2 : 1.2 };
    if (shape === "diamond") e = el("path", Object.assign({ d: "M" + x + "," + (y - r * 1.45) + "l" + r * 1.45 + "," + r * 1.45 + "l" + (-r * 1.45) + "," + r * 1.45 + "l" + (-r * 1.45) + "," + (-r * 1.45) + "z" }, a), g);
    else if (shape === "square") e = el("rect", Object.assign({ x: x - r, y: y - r, width: 2 * r, height: 2 * r }, a), g);
    else e = el("circle", Object.assign({ cx: x, cy: y, r: r }, a), g);
    return e;
  }

  /* scatter: pts [{x,y,fill,shape,r,ring,sel,tip,onClick}], o: {xlabel,ylabel,hline:{y,label},vline:{x,label},legend:[...]} */
  function scatter(svg, W, H, pts, o) {
    setSize(svg, W, H);
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    if (o.hline) ys.push(o.hline.y); if (o.vline) xs.push(o.vline.x);
    var xa = Math.min.apply(null, xs), xb = Math.max.apply(null, xs), ya = Math.min.apply(null, ys), yb = Math.max.apply(null, ys);
    var dx = (xb - xa) || 1, dy = (yb - ya) || 0.1;
    var F = axes(svg, W, H, Object.assign({ xlim: [xa - dx * 0.04, xb + dx * 0.04], ylim: [ya - dy * 0.06, yb + dy * 0.1] }, o));
    if (o.zone) {
      el("rect", { x: F.m.l, y: F.Y(F.y1), width: Math.max(0, F.X(o.zone.x) - F.m.l), height: Math.max(0, F.Y(o.zone.y) - F.Y(F.y1)), fill: "rgba(22,163,74,0.06)" }, F.plotG);
      if (o.zoneLabel) txt(svg, F.m.l + 8, F.m.t + 16, o.zoneLabel, { "font-size": 11.5, fill: "#15803d", "font-style": "italic" });
    }
    if (o.hline) {
      el("line", { x1: F.m.l, x2: F.m.l + F.pw, y1: F.Y(o.hline.y), y2: F.Y(o.hline.y), stroke: "#111827", "stroke-width": 1.2, "stroke-dasharray": "7 5" }, F.plotG);
      halo(txt(svg, F.m.l + 8, F.Y(o.hline.y) - 7, o.hline.label, { "text-anchor": "start", "font-size": 12, fill: "#111827", "font-weight": "700" }));
    }
    if (o.vline) {
      el("line", { x1: F.X(o.vline.x), x2: F.X(o.vline.x), y1: F.m.t, y2: F.m.t + F.ph, stroke: "#6b7280", "stroke-width": 1, "stroke-dasharray": "4 4" }, F.plotG);
      halo(txt(svg, F.X(o.vline.x) - 6, F.m.t + 14, o.vline.label, { "text-anchor": "end", "font-size": 11.5, fill: "#6b7280" }));
    }
    pts.slice().sort(function (a, b) { return (a.sel ? 2 : a.z || 0) - (b.sel ? 2 : b.z || 0); }).forEach(function (p) {
      var x = F.X(p.x), y = F.Y(p.y);
      if (p.sel) el("circle", { cx: x, cy: y, r: (p.r || 5) + 7, fill: "none", stroke: "#2563eb", "stroke-width": 2 }, F.plotG);
      var e = marker(F.plotG, x, y, p.shape, p.fill, p.r || 5, p.ring);
      if (p.onClick) e.style.cursor = "pointer";
      if (p.tip) { e.addEventListener("mousemove", function (ev) { showTip(ev, p.tip); }); e.addEventListener("mouseleave", hideTip); }
      if (p.onClick) e.addEventListener("click", function () { hideTip(); p.onClick(); });
      if (p.label) {
        var lt = halo(txt(svg, x + 12, y - 9, p.label, { "font-size": 12, "font-weight": "700", fill: p.labelColor || "#111827" }));
        if (x + 12 + lt.getComputedTextLength() > F.m.l + F.pw - 4) { lt.setAttribute("x", x - 12); lt.setAttribute("text-anchor", "end"); }
      }
    });
    if (o.legend) legend(svg, F, o.legend, o.legendAt || "right");
    return F;
  }

  /* lines: series [{name,pts:[[x,y]],color,width,step,dash}], o: {xlabel,ylabel,hline:{y,label,color},ylim,xlim,legendItems} */
  function lines(svg, W, H, series, o) {
    setSize(svg, W, H);
    var xs = [], ys = [];
    series.forEach(function (s) { s.pts.forEach(function (p) { if (p[1] != null && isFinite(p[1])) { xs.push(p[0]); ys.push(p[1]); } }); });
    (o.hlines || []).forEach(function (h) { ys.push(h.y); });
    if (!xs.length) { xs = [0, 1]; ys = [0, 1]; }
    var xa = o.xlim ? o.xlim[0] : Math.min(0, Math.min.apply(null, xs)), xb = o.xlim ? o.xlim[1] : Math.max.apply(null, xs);
    var ya = Math.min.apply(null, ys), yb = Math.max.apply(null, ys), dy = (yb - ya) || Math.abs(yb) * 0.1 || 1;
    var ylim = o.ylim || (o.yzero ? [0, yb * 1.12] : [ya - dy * 0.15, yb + dy * 0.2]);
    var F = axes(svg, W, H, Object.assign({}, o, { xlim: [xa, xb || 1], ylim: ylim }));
    (o.hlines || []).forEach(function (h) {
      el("line", { x1: F.m.l, x2: F.m.l + F.pw, y1: F.Y(h.y), y2: F.Y(h.y), stroke: h.color || "#6b7280", "stroke-width": 1.2, "stroke-dasharray": "6 4" }, F.plotG);
      halo(txt(svg, F.m.l + 8, F.Y(h.y) - 6, h.label, { "text-anchor": "start", "font-size": 11.5, fill: h.color || "#6b7280", "font-weight": "700" }));
    });
    series.forEach(function (s) {
      var d = "", prev = null;
      s.pts.forEach(function (p) {
        if (p[1] == null || !isFinite(p[1])) { prev = null; return; }
        if (s.step && prev) d += "L" + F.X(p[0]).toFixed(2) + "," + F.Y(prev[1]).toFixed(2);
        d += (prev ? "L" : "M") + F.X(p[0]).toFixed(2) + "," + F.Y(p[1]).toFixed(2);
        prev = p;
      });
      el("path", { d: d, fill: "none", stroke: s.color, "stroke-width": s.width || 2, "stroke-dasharray": s.dash || null, "stroke-linejoin": "round" }, F.plotG);
      (s.dots || []).forEach(function (q) {
        var c = el("circle", { cx: F.X(q.x), cy: F.Y(q.y), r: q.r || 4, fill: q.fill || s.color, stroke: "#fff", "stroke-width": 1.2 }, F.plotG);
        if (q.tip) { c.addEventListener("mousemove", function (ev) { showTip(ev, q.tip); }); c.addEventListener("mouseleave", hideTip); }
      });
    });
    if (o.legendItems) legend(svg, F, o.legendItems, o.legendAt || "right");
    if (o.hover) {
      var focus = el("circle", { r: 4.5, fill: "#fff", stroke: "#111827", "stroke-width": 1.5, display: "none" }, svg);
      var hit = el("rect", { x: F.m.l, y: F.m.t, width: F.pw, height: F.ph, fill: "transparent" }, svg);
      hit.addEventListener("mousemove", function (ev) {
        var r = svg.getBoundingClientRect(), sx = r.width / W, sy = r.height / H;
        var px = (ev.clientX - r.left) / sx, py = (ev.clientY - r.top) / sy, best = null;
        series.forEach(function (s) {
          s.pts.forEach(function (p) {
            if (p[1] == null) return;
            var ddx = F.X(p[0]) - px, ddy = F.Y(p[1]) - py, dd = ddx * ddx + ddy * ddy;
            if (!best || dd < best.d) best = { d: dd, s: s, p: p };
          });
        });
        if (!best || best.d > 50 * 50) { focus.setAttribute("display", "none"); hideTip(); return; }
        focus.setAttribute("cx", F.X(best.p[0])); focus.setAttribute("cy", F.Y(best.p[1]));
        focus.setAttribute("stroke", best.s.color); focus.setAttribute("display", "");
        showTip(ev, o.hover(best.s, best.p));
      });
      hit.addEventListener("mouseleave", function () { focus.setAttribute("display", "none"); hideTip(); });
    }
    return F;
  }

  /* grouped bars: groups [{label, bars:[{v, color, name}]}], o: {ylabel, targets:[{g0,g1,y,label}]} */
  function bars(svg, W, H, groups, o) {
    setSize(svg, W, H);
    var vals = [];
    groups.forEach(function (g) { g.bars.forEach(function (b) { if (b.v != null) vals.push(b.v); }); });
    (o.targets || []).forEach(function (t) { vals.push(t.y); });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), d = (hi - lo) || hi * 0.1 || 1;
    var F = axes(svg, W, H, { xlim: [0, groups.length], ylim: [0, hi * 1.55], xtight: true, noXTicks: true, ylabel: o.ylabel, xlabel: o.xlabel, m: { b: 46 } });
    var gw = F.pw / groups.length;
    groups.forEach(function (g, i) {
      var n = g.bars.length, bw = Math.min(46, gw * 0.7 / n), x0 = F.m.l + gw * i + (gw - bw * n - 4 * (n - 1)) / 2;
      txt(svg, F.m.l + gw * (i + 0.5), F.m.t + F.ph + 17, g.label, { "text-anchor": "middle", "font-size": 12, fill: g.color || "#111827", "font-weight": "700" });
      g.bars.forEach(function (b, j) {
        var x = x0 + j * (bw + 4);
        if (b.v == null) {
          txt(svg, x + bw / 2, F.m.t + F.ph - 8, "not run", { "text-anchor": "middle", "font-size": 10.5, fill: "#9ca3af" });
          return;
        }
        var y = F.Y(b.v), y0 = F.m.t + F.ph;
        var r = el("rect", { x: x, y: y, width: bw, height: Math.max(1, y0 - y), rx: 3, fill: b.color }, F.plotG);
        if (b.tip) { r.addEventListener("mousemove", function (ev) { showTip(ev, b.tip); }); r.addEventListener("mouseleave", hideTip); }
        halo(txt(svg, x + bw / 2, y - 5, b.v.toFixed(2), { "text-anchor": "middle", "font-size": 11, fill: "#374151" }));
      });
    });
    (o.targets || []).forEach(function (t) {
      var xa = F.m.l + gw * t.g0 + 6, xb = F.m.l + gw * t.g1 - 6;
      el("line", { x1: xa, x2: xb, y1: F.Y(t.y), y2: F.Y(t.y), stroke: t.color || "#111827", "stroke-width": 1.8, "stroke-dasharray": "6 4" }, svg);
      if (t.label) halo(txt(svg, (xa + xb) / 2, F.Y(t.y) + 15, t.label, { "text-anchor": "middle", "font-size": 11, fill: t.color || "#111827" }));
    });
    if (o.legendItems) legend(svg, F, o.legendItems, "right");
    return F;
  }

  /* cross-section overlay: list [{points, t, color, dash, opacity, label}] drawn at one scale; first item gets dimensions */
  function sectionOverlay(svg, W, H, list, o) {
    setSize(svg, W, H);
    o = o || {};
    var all = [];
    list.forEach(function (s) { (s.points || []).forEach(function (p) { all.push(p); }); });
    if (all.length < 2) { txt(svg, W / 2, H / 2, "No section outline stored", { "text-anchor": "middle", fill: "#6b7280", "font-size": 12 }); return; }
    var tmax = Math.max.apply(null, list.map(function (s) { return s.t || 1; }));
    var zmin = Math.min.apply(null, all.map(function (p) { return p[0]; })) - tmax / 2;
    var zmax = Math.max.apply(null, all.map(function (p) { return p[0]; })) + tmax / 2;
    var ymin = Math.min.apply(null, all.map(function (p) { return p[1]; })) - tmax / 2;
    var ymax = Math.max.apply(null, all.map(function (p) { return p[1]; })) + tmax / 2;
    var m = { l: 70, r: 70, t: 46, b: 30 };
    var k = Math.min((W - m.l - m.r) / (zmax - zmin), (H - m.t - m.b) / (ymax - ymin));
    var ox = m.l + ((W - m.l - m.r) - (zmax - zmin) * k) / 2, oy = m.t + ((H - m.t - m.b) - (ymax - ymin) * k) / 2;
    var X = function (z) { return ox + (z - zmin) * k; };
    var Y = function (y) { return oy + (ymax - y) * k; };
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    list.forEach(function (s) {
      var d = s.points.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(2) + "," + Y(p[1]).toFixed(2); }).join("");
      el("path", { d: d, fill: "none", stroke: s.color, "stroke-width": Math.max(s.minw || 2, (s.t || 1) * k), "stroke-linejoin": "round", "stroke-linecap": "butt", opacity: s.opacity || 1, "stroke-dasharray": s.dash || null }, svg);
    });
    /* dimensions of every outline: depth at the left (first) and right (second), top flange width above */
    var dimC = ["#6b7280", "#2563eb"];
    list.slice(0, 2).forEach(function (s, i) {
      var c = s.dimColor || dimC[i];
      var ys = s.points.map(function (p) { return p[1]; }), zs = s.points.map(function (p) { return p[0]; });
      var top = Math.max.apply(null, ys) + s.t / 2, bot = Math.min.apply(null, ys) - s.t / 2;
      var dx = i === 0 ? X(zmin) - 26 : X(zmax) + 26;
      el("line", { x1: dx, x2: dx, y1: Y(top), y2: Y(bot), stroke: c, "stroke-width": 1 }, svg);
      arrowHead(svg, dx, Y(top), -90, 7, c); arrowHead(svg, dx, Y(bot), 90, 7, c);
      var hl = halo(txt(svg, 0, 0, "h " + (top - bot).toFixed(0), { "text-anchor": "middle", "font-size": 12, fill: c, "font-weight": "700" }));
      hl.setAttribute("transform", "translate(" + (i === 0 ? dx - 7 : dx + 15) + "," + ((Y(top) + Y(bot)) / 2) + ") rotate(-90)");
      var near = s.points.filter(function (p) { return p[1] >= top - s.t / 2 - (2 * s.t + 3); });
      var f0 = Math.min.apply(null, near.map(function (p) { return p[0]; })) - s.t / 2, f1 = Math.max.apply(null, near.map(function (p) { return p[0]; })) + s.t / 2;
      var hy = Y(ymax) - 12 - 16 * i;
      el("line", { x1: X(f0), x2: X(f1), y1: hy, y2: hy, stroke: c, "stroke-width": 1 }, svg);
      arrowHead(svg, X(f0), hy, 180, 6, c); arrowHead(svg, X(f1), hy, 0, 6, c);
      halo(txt(svg, X(f1) + 6, hy + 4, "b " + (f1 - f0).toFixed(0), { "font-size": 12, fill: c, "font-weight": "700" }));
      void zs;
    });
    if (o.legend) {
      var lg = el("g", {}, svg), lx = 8, ly = H - 10;
      o.legend.forEach(function (it, i) {
        el("line", { x1: lx, x2: lx + 22, y1: ly - 4, y2: ly - 4, stroke: it.color, "stroke-width": 4, opacity: it.opacity || 1 }, lg);
        var t = txt(lg, lx + 28, ly, it.name, { "font-size": 11.5, fill: "#374151" });
        lx += 40 + t.getComputedTextLength();
      });
    }
    txt(svg, W - 6, H - 8, "mm, centreline", { "text-anchor": "end", "font-size": 10.5, fill: "#9ca3af" });
  }

  /* horizontal bars of saving (%): rows [{name, v, none, sel, i, st}] */
  function hbars(svg, W, H, rows, o) {
    setSize(svg, W, H);
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var m = { l: 112, r: 54, t: 4, b: 20 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    var vmax = Math.max(5, Math.max.apply(null, rows.map(function (r) { return r.v; })));
    var step = niceStep(vmax, 4), x1 = Math.ceil(vmax / step) * step;
    var X = function (v) { return m.l + v / x1 * pw; };
    ticks(0, x1, step).forEach(function (v) {
      el("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ph, stroke: "#eef0f4" }, svg);
      txt(svg, X(v), H - 5, v + " %", { "text-anchor": "middle", "font-size": 10.5, fill: "#6b7280" });
    });
    var bh = Math.min(18, ph / rows.length * 0.68), gap = ph / rows.length;
    rows.forEach(function (r, k) {
      var y = m.t + gap * k + (gap - bh) / 2, c = (o.colours || {})[r.st] || "#2563eb";
      var lab = txt(svg, m.l - 8, y + bh / 2 + 4, r.name, { "text-anchor": "end", "font-size": 11.5, fill: "#111827", "font-weight": r.sel ? "700" : "400" });
      if (r.none) txt(svg, m.l + 6, y + bh / 2 + 4, "no lighter section yet", { "font-size": 11, fill: "#9ca3af" });
      else {
        var b = el("rect", { x: m.l, y: y, width: Math.max(1, X(r.v) - m.l), height: bh, rx: 3, fill: c, opacity: r.sel ? 1 : 0.75, stroke: r.sel ? "#111827" : null, "stroke-width": r.sel ? 1.2 : null }, svg);
        txt(svg, X(r.v) + 5, y + bh / 2 + 4, r.v.toFixed(1) + " %", { "font-size": 11.5, fill: "#111827", "font-weight": "700" });
        if (r.i != null && o.onClick) { b.style.cursor = "pointer"; b.addEventListener("click", function () { o.onClick(r.i); }); }
      }
      if (r.i != null && o.onClick) { lab.style.cursor = "pointer"; lab.addEventListener("click", function () { o.onClick(r.i); }); }
    });
  }

  /* grouped horizontal bars: rows [{name, vals:[v|null...], sel, i}], o: {colours, names, onClick} */
  function groupedH(svg, W, H, rows, o) {
    setSize(svg, W, H);
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }, svg);
    var m = { l: 112, r: 52, t: 22, b: 18 }, pw = W - m.l - m.r, ph = H - m.t - m.b, n = o.colours.length;
    var vmax = 5; rows.forEach(function (r) { r.vals.forEach(function (v) { if (v != null) vmax = Math.max(vmax, v); }); });
    var step = niceStep(vmax, 4), x1 = Math.ceil(vmax / step) * step;
    var X = function (v) { return m.l + Math.max(0, v) / x1 * pw; };
    ticks(0, x1, step).forEach(function (v) {
      el("line", { x1: X(v), x2: X(v), y1: m.t, y2: m.t + ph, stroke: "#eef0f4" }, svg);
      txt(svg, X(v), H - 4, v + " %", { "text-anchor": "middle", "font-size": 10.5, fill: "#6b7280" });
    });
    var lx = m.l; o.names.forEach(function (nm, k) {
      el("rect", { x: lx, y: 5, width: 10, height: 10, rx: 2, fill: o.colours[k] }, svg);
      var t = txt(svg, lx + 14, 14, nm, { "font-size": 11, fill: "#374151" }); lx += 26 + t.getComputedTextLength();
    });
    txt(svg, W - 4, 14, "weight saving", { "text-anchor": "end", "font-size": 11, fill: "#6b7280" });
    var gap = ph / rows.length, bh = Math.min(10, (gap - 4) / n);
    rows.forEach(function (r, j) {
      var y0 = m.t + gap * j + (gap - bh * n) / 2;
      var lab = txt(svg, m.l - 8, y0 + bh * n / 2 + 4, r.name, { "text-anchor": "end", "font-size": 11.5, fill: "#111827", "font-weight": r.sel ? "700" : "400" });
      if (r.i != null && o.onClick) { lab.style.cursor = "pointer"; lab.addEventListener("click", function () { o.onClick(r.i); }); }
      if (r.vals.every(function (v) { return v == null; })) { txt(svg, m.l + 6, y0 + bh * n / 2 + 4, "no lighter section yet", { "font-size": 11, fill: "#9ca3af" }); return; }
      r.vals.forEach(function (v, k) {
        var y = y0 + k * bh;
        if (v == null) return;
        el("rect", { x: m.l, y: y, width: Math.max(1, X(v) - m.l), height: bh - 1.5, rx: 1.5, fill: o.colours[k] }, svg);
        var later = r.vals.slice(k + 1).some(function (u) { return u != null && Math.abs(u - v) < 0.05; });
        if (!later) txt(svg, X(v) + 4, y + bh / 2 + 4, v.toFixed(1) + " %", { "font-size": 10.5, fill: "#111827", "font-weight": "700" });
      });
    });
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

  window.PLOT = { scatter: scatter, hbars: hbars, groupedH: groupedH, lines: lines, bars: bars, sectionOverlay: sectionOverlay, exportSvg: exportSvg,
    PALETTE: PALETTE, fmt: fmt, showTip: showTip, hideTip: hideTip,
    el: el, txt: txt, halo: halo, axes: axes, legend: legend, marker: marker, setSize: setSize, arrowHead: arrowHead };
})();
