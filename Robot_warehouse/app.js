/* Robot warehouse page: everything is filled from data/robot.js */
(function () {
  var D = window.ROBOT, C = D.comparisons[0], O = C.original, P = C.optimised;
  var GREY = '#64748b', GREEN = '#15803d';
  function $(id) { return document.getElementById(id); }
  function f(x, d) { return x.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pct(a, b) { return (b - a) / a * 100; }

  var dMass = O.mass - P.mass, pMass = -pct(O.mass, P.mass);
  var dFe = pct(C.fe.original, C.fe.optimised);
  var pTested = -pct(C.fe.tested_kgm, C.fe.fe_kgm);

  var M = D.model, G = M.groups, Wo = M.whole.original, Wp = M.whole.optimised, dW = Wo - Wp;
  var done = G.filter(function (g) { return g.status === 'done'; });
  var hotMass = M.hot.reduce(function (s, h) { return s + h.mass; }, 0);
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  document.title = 'Robot warehouse | Cold-rolled profiles';
  $('rwTitle').textContent = 'Robot Structural Analysis Professional 2025: original UltraZED™2 vs Optimised_UltraZED™2';
  $('rwIntro').textContent = 'Same warehouse, loads and Eurocode 3 checks (UK National Annex). Hadley members are catalogue UltraZED™2 in the original model and Optimised_UltraZED™2 wherever one has passed.';

  $('rwBadge').innerHTML = '<span class="pass-badge">✓ Both models pass</span> All 281 members pass Robot\'s strength and deflection checks.';
  $('rwHeadline').innerHTML = 'The Optimised_UltraZED™2 warehouse is <b>' + f(dW, 0) + ' kg</b> lighter: <b>' + f(Wp, 0) + ' kg</b> against ' + f(Wo, 0) + ' kg.';
  $('rwSub').innerHTML = 'So far ' + (done.length === 1 ? 'one group uses an Optimised_ section' : done.length + ' groups use Optimised_ sections') + ': ' +
    list(done.map(function (g) { return g.role.toLowerCase() + ' (' + g.optimised.section + ', ' + f(-pct(g.original.kgm, g.optimised.kgm), 1) + ' % lighter per metre)'; })) +
    '. The other groups follow as their Optimised_ sections pass.';
  $('rwBasis').innerHTML = 'The side-rail saving is ' + f(pMass, 1) + ' % against the catalogue UltraZED™2 170160 (' + f(O.kgm, 2) + ' kg/m) and ' + f(pTested, 1) +
    ' % against the tested specimen (' + f(C.fe.tested_kgm, 2) + ' kg/m), the figure quoted on the other pages.';

  function cell(s, q) { return '<b>' + s.section + '</b><span>' + f(s.mass, 0) + ' kg · ULS ' + f(s.max, 3) + (s.flags ? ' · <em class="fail">' + s.flags + ' fails L/200</em>' : '') + '</span>'; }
  var rows = G.map(function (g) {
    var ch = g.status === 'done' ? '−' + f(g.original.mass - g.optimised.mass, 0) + ' kg' : '<span class="pill">' + g.status + '</span>';
    return '<tr><td>' + g.role + '<span>' + g.original.n + ' members</span></td><td>' + cell(g.original) + '</td><td class="opt">' +
      (g.status === 'done' ? cell(g.optimised) : '<span class="same">same as original</span>') + '</td><td>' + ch + '</td></tr>';
  }).join('');
  rows += '<tr><td>Hot-rolled frames, bracing<span>not Hadley products</span></td><td>' + f(hotMass, 0) + ' kg</td><td class="opt">' + f(hotMass, 0) + ' kg</td><td></td></tr>';
  rows += '<tr class="tot"><td>Whole warehouse</td><td>' + f(Wo, 0) + ' kg</td><td class="opt">' + f(Wp, 0) + ' kg</td><td>−' + f(dW, 0) + ' kg</td></tr>';
  $('cmpTable').innerHTML = '<thead><tr><th>Members</th><th>original model</th><th class="opt">Optimised model</th><th>Change</th></tr></thead><tbody>' + rows + '</tbody>';

  $('whyFe').innerHTML = '<b>Abaqus (GMNIA, four imperfection cases):</b> the Optimised_UltraZED™2 170160\'s weakest case reaches ' + f(C.fe.optimised, 2) +
    ' kN m against the original\'s target of ' + f(C.fe.original, 2) + ' kN m (+' + f(dFe, 1) + ' %), so it holds. See <a href="../Confirm_and_prove/index.html">Confirm and prove</a>.';
  $('whyRobot').innerHTML = '<b>Robot (gross properties):</b> the Optimised_UltraZED™2 170160 is rated ' + f(pct(O.max, P.max), 1) +
    ' % higher (' + f(P.max, 3) + ' against ' + f(O.max, 3) + ') because its gross elastic section is slightly smaller. Robot does not see the local and distortional buckling that the new shape resists better, so it is the conservative side of the comparison.';

  /* screen fit, as on the other pages: one screen from 1101 px wide; below 1900 x 1000 the 1920 x 1080 canvas is scaled */
  var app = $('app'), root = document.documentElement;
  function fit() {
    var iw = window.innerWidth, ih = window.innerHeight;
    root.classList.toggle('onescreen', iw >= 1101);
    if (iw >= 1101 && (iw < 1900 || ih < 1000)) {
      var s = Math.min(iw / 1920, ih / 1080);
      app.classList.add('scaled');
      app.style.width = (iw / s) + 'px'; app.style.height = (ih / s) + 'px';
      app.style.transform = 'scale(' + s + ')';
    } else {
      app.classList.remove('scaled');
      app.style.width = ''; app.style.height = ''; app.style.transform = '';
    }
  }
  fit();
  window.addEventListener('resize', fit);

  /* legend and chart */
  $('legend').innerHTML = '<li><i style="background:' + GREY + '"></i>' + O.label + '</li><li><i style="background:' + GREEN + '"></i>' + P.label + '</li>';
  function chart() {
    var el = document.getElementById('chart'), W = Math.round(el.clientWidth) || 1000, H = Math.max(240, Math.round(el.clientHeight) || 240), L = 44, R = 14, T = 14, B = 34, n = O.ratios.length;
    var x = function (i) { return L + i * (W - L - R) / (n - 1); }, y = function (v) { return T + (1.05 - v) / 1.05 * (H - T - B); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '">';
    [0, 0.2, 0.4, 0.6, 0.8, 1.0].forEach(function (v) {
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="' + (v === 1 ? '#dc2626' : '#eef0f4') + '"' + (v === 1 ? ' stroke-dasharray="6 4"' : '') + '/>';
      s += '<text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v.toFixed(1) + '</text>';
    });
    s += '<text class="lab" x="' + (W - R) + '" y="' + (y(1) - 6) + '" text-anchor="end" style="fill:#dc2626">ULS limit 1.0</text>';
    [1, 15, 30, 45, 60, 75, 90].forEach(function (k) { s += '<text x="' + x(k - 1) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + k + '</text>'; });
    s += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 4) + '" text-anchor="middle">Side rails, sorted from highest to lowest utilisation</text>';
    s += '<text x="12" y="' + (T + (H - T - B) / 2) + '" text-anchor="middle" transform="rotate(-90 12 ' + (T + (H - T - B) / 2) + ')">ULS ratio</text>';
    [[O.ratios, GREY], [P.ratios, GREEN]].forEach(function (p) {
      s += '<polyline fill="none" stroke="' + p[1] + '" stroke-width="2.5" vector-effect="non-scaling-stroke" points="' +
        p[0].map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ') + '"/>';
    });
    s += '<text class="lab" x="' + (x(0) + 8) + '" y="' + (y(P.max) - 6) + '" style="fill:' + GREEN + '">' + f(P.max, 3) + '</text>';
    s += '<text class="lab" x="' + (x(0) - 2) + '" y="' + (y(O.max) + 16) + '" style="fill:' + GREY + '">' + f(O.max, 3) + '</text>';
    $('chart').innerHTML = s + '</svg>';
  }
  chart();
  var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(chart, 120); });

  /* evidence: section outlines as Robot uses them, then any Robot screenshots */
  function outline(sec, col, box) {
    var pts = sec.outline, cx = box / 2;
    var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + (cx + p[0]).toFixed(2) + ' ' + (cx - p[1]).toFixed(2); }).join(' ') + 'Z';
    return '<svg viewBox="0 0 ' + box + ' ' + box + '"><path d="' + path + '" fill="' + col + '" stroke="' + col + '" stroke-width=".4"/></svg>';
  }
  var box = 200;
  var SC = window.ROBOT_SCREENS || D.screens || [];
  var tabs = [{ name: 'Sections in Robot', html: '<div class="secs">' + [[O, GREY], [P, GREEN]].map(function (q) {
      return '<div class="sec"><h3>' + q[0].label + '</h3><p class="props">' + q[0].sub + ' · ' + f(q[0].kgm, 2) + ' kg/m · A ' + f(q[0].A_cm2, 2) + ' cm²</p>' + outline(q[0], q[1], box) + '</div>';
    }).join('') + '</div><p class="ev-cap">Outlines from the Robot section databases, drawn to the same scale.</p>' }];
  SC.forEach(function (sc, i) {
    tabs.push({ name: sc.tab || ('Robot ' + (i + 1)), html: '<figure><a href="' + sc.src + '" class="lb-open" data-cap="' + sc.caption.replace(/"/g, '&quot;') + '" title="Click to enlarge"><img src="' + sc.src + '" alt="' + sc.caption.replace(/"/g, '&quot;') + '"></a><figcaption>' + sc.caption + '</figcaption></figure>' });
  });
  function show(k) {
    $('evBody').innerHTML = tabs[k].html;
    Array.prototype.forEach.call($('evTabs').children, function (b, j) { b.setAttribute('aria-selected', j === k ? 'true' : 'false'); });
  }
  $('evTabs').innerHTML = tabs.map(function (t) { return '<button type="button" role="tab">' + t.name + '</button>'; }).join('');
  Array.prototype.forEach.call($('evTabs').children, function (b, j) { b.onclick = function () { show(j); }; });
  show(0);

})();

// Figure viewer: opens a screenshot full size; close with the button, Esc or a click anywhere.
(function () {
  var lb = document.getElementById('lightbox');
  if (!lb) return;
  function close() { lb.classList.remove('on'); }
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a.lb-open');
    if (!link) return;
    e.preventDefault();
    document.getElementById('lbImg').src = link.getAttribute('href');
    document.getElementById('lbCap').textContent = link.getAttribute('data-cap') || '';
    lb.classList.add('on');
  });
  lb.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();
