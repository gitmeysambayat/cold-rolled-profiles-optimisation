/* Cards open enlarged, like the pictures on the Confirm and prove page.
   Click a card (not on a button, menu, link or clickable cell) to see it larger. The enlarged card is the
   real card, moved on top of the page and scaled up, so its menus, sliders, buttons, tabs and charts keep
   working. Close with a click outside the card, the close button or Esc; the card then goes back in place. */
(function () {
  var css =
    '.cp-zoom{ cursor:zoom-in; }' +
    '.cp-zoom:focus-visible{ outline:2px solid #2563eb; outline-offset:2px; }' +
    '.cp-overlay{ position:fixed; inset:0; z-index:35; background:rgba(17,24,39,0.72); display:flex; align-items:center; justify-content:center; cursor:zoom-out; }' +
    '.cp-overlay .cp-wrap{ display:block !important; flex:none; transform-origin:center center; margin:0 !important; padding:0 !important; max-width:none !important; min-height:0 !important; cursor:auto; background:transparent !important; border:0 !important; box-shadow:none !important; }' +
    '.cp-overlay .cp-wrap .cp-in{ background:transparent !important; border:0 !important; display:block !important; margin:0 !important; padding:0 !important; width:100% !important; height:100% !important; max-width:none !important; }' +
    '.cp-overlay .cp-wrap .card{ margin:0 !important; box-sizing:border-box; box-shadow:0 10px 40px rgba(0,0,0,0.35); cursor:auto; }' +
    '.cp-ph{ visibility:hidden; }' +
    '.cp-overlay .cp-close{ position:absolute; top:16px; right:22px; width:40px; height:40px; border:0; border-radius:50%; background:rgba(255,255,255,0.15); color:#fff; font-size:28px; line-height:40px; cursor:pointer; }' +
    '.cp-overlay .cp-close:hover{ background:rgba(255,255,255,0.3); }' +
    /* cards that are links (the page cards on the overview) keep their link; a small button enlarges them */
    '.cp-link{ position:relative; }' +
    '.cp-enl{ position:absolute; top:8px; right:8px; z-index:2; width:30px; height:30px; border:1px solid rgba(17,24,39,0.15); border-radius:8px; background:rgba(255,255,255,0.92); color:#111827; font-size:17px; line-height:28px; text-align:center; cursor:zoom-in; padding:0; box-shadow:0 1px 3px rgba(0,0,0,0.12); }' +
    '.cp-enl:hover{ background:#fff; border-color:#2563eb; color:#2563eb; }' +
    '.cp-overlay .cp-enl{ display:none; }';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var CONTROL = 'button, a, select, input, textarea, label, summary, [role="tab"], [role="button"], [onclick]';
  var open_ = null; /* { card, ph, overlay, style } while a card is enlarged */

  function cards() {
    return Array.prototype.filter.call(document.querySelectorAll('.col .card, .rw .card, .hero .result, .strip .step, .pages .pcard, .lower .panel'), function (c) {
      return !(c.parentElement && c.parentElement.closest('.card'));
    });
  }
  function onControl(t, card) {
    for (var el = t; el && el !== card; el = el.parentElement) {
      if (el.matches && el.matches(CONTROL)) return true;
      if (window.getComputedStyle(el).cursor === 'pointer') return true;
    }
    return false;
  }
  function pictureViewerOpen() {
    return Array.prototype.some.call(document.querySelectorAll('.lightbox'), function (l) {
      return window.getComputedStyle(l).display !== 'none';
    });
  }
  function close() {
    if (!open_) return;
    var o = open_; open_ = null;
    o.ph.parentNode.replaceChild(o.card, o.ph);
    if (o.style) o.card.setAttribute('style', o.style); else o.card.removeAttribute('style');
    if (!o.card.matches('a')) { o.card.classList.add('cp-zoom'); o.card.setAttribute('title', 'Click to enlarge'); }
    o.overlay.remove();
    o.card.focus({ preventScroll: true });
  }
  function open(card) {
    close();
    var w = card.offsetWidth, h = card.offsetHeight;
    var style = card.getAttribute('style');
    /* a hidden stand-in keeps the page layout while the card is on top */
    var ph = document.createElement('div');
    ph.className = 'cp-ph';
    ph.style.width = w + 'px'; ph.style.height = h + 'px'; ph.style.flex = 'none';
    card.parentNode.replaceChild(ph, card);
    /* rebuild the page and column classes around the card so it keeps its own styles */
    var main = ph.closest('main');
    var wrap = document.createElement('div');
    wrap.className = ((main && main.className) || '') + ' cp-wrap';
    wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
    var inner = document.createElement('div');
    inner.className = (ph.parentElement.className || '') + ' cp-in';
    card.classList.remove('cp-zoom'); card.removeAttribute('title');
    card.style.width = w + 'px'; card.style.height = h + 'px'; card.style.flex = 'none';
    inner.appendChild(card); wrap.appendChild(inner);
    var s = Math.min(window.innerWidth * 0.92 / w, window.innerHeight * 0.9 / h, 3);
    wrap.style.transform = 'scale(' + s + ')';
    var overlay = document.createElement('div');
    overlay.className = 'cp-overlay';
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-label', 'Enlarged card');
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'cp-close'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
    x.addEventListener('click', close);
    overlay.appendChild(wrap); overlay.appendChild(x);
    /* close only on a click on the dark background; clicks inside the card work as usual
       (even when the page redraws the part that was clicked) */
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.body.appendChild(overlay);
    open_ = { card: card, ph: ph, overlay: overlay, style: style };
    x.focus({ preventScroll: true });
  }

  function setup() {
    cards().forEach(function (c) {
      if (c.dataset.cpReady) return;
      c.dataset.cpReady = '1';
      if (c.matches('a')) {
        /* a link card: a normal click still opens its page; the corner button enlarges it */
        c.classList.add('cp-link');
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'cp-enl'; b.textContent = '⤢';
        b.title = 'Enlarge'; b.setAttribute('aria-label', 'Enlarge this card');
        b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(c); });
        c.appendChild(b);
        return;
      }
      c.classList.add('cp-zoom');
      c.setAttribute('tabindex', '0');
      c.setAttribute('title', 'Click to enlarge');
      c.addEventListener('click', function (e) {
        if (open_ && open_.card === c) return;
        if (!c.contains(e.target) || onControl(e.target, c)) return;
        var sel = window.getSelection && String(window.getSelection());
        if (sel) return;
        open(c);
      }, true);
      c.addEventListener('keydown', function (e) {
        if (e.target === c && !(open_ && open_.card === c) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(c); }
      });
    });
  }
  /* Esc closes the enlarged card, unless a picture viewer is open on top of it (the page closes that first) */
  document.addEventListener('keydown', function (e) {
    if (open_ && e.key === 'Escape' && !pictureViewerOpen()) { e.stopPropagation(); close(); }
  }, true);
  window.addEventListener('resize', close);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
})();
