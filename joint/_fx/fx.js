<script>
/* FX: motion layer. Runs after the dashboard has rendered; it only animates what is already on the page. */
(function () {
  var root = document.documentElement;
  root.classList.add('fx-js');
  var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EMBED = root.classList.contains('embedded');
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function later(fn, ms) { return setTimeout(fn, ms); }
  try { if (window.top !== window) window.top.postMessage('cnb:ready', '*'); } catch (e) {}
  if (REDUCE) return;

  /* ---------- numbers count up to their value ---------- */
  var NUM_SEL = '.hero-v, .tile .v, .row .val, .al-h .p, .chip b, .mini3 .v, .perf .v';
  function digitsNode(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (/\d/.test(n.nodeValue)) return n;
    return null;
  }
  function countUp(el, ms) {
    var node = digitsNode(el); if (!node) return;
    var m = /^([^\d]*?)([\d,]*\d)(\.\d+)?([^\d]*)$/.exec(node.nodeValue); if (!m) return;
    var commas = m[2].indexOf(',') >= 0, dec = m[3] ? m[3].length - 1 : 0;
    var to = parseFloat((m[2] + (m[3] || '')).replace(/,/g, ''));
    var from = el._fxv != null && el._fxv !== to ? el._fxv : 0;
    el._fxv = to;
    if (from === to) return;
    var host = node.parentNode, keep = host.style.minWidth;
    host.style.minWidth = host.getBoundingClientRect().width + 'px';
    function fmt(v) {
      var s = v.toFixed(dec), p = s.split('.');
      if (commas) p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return m[1] + p.join('.') + m[4];
    }
    var t0 = performance.now(), id = (el._fxid || 0) + 1; el._fxid = id;
    (function step(now) {
      if (el._fxid !== id) return;
      var t = Math.min(1, (now - t0) / ms), e = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      node.nodeValue = fmt(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(step); else host.style.minWidth = keep;
    })(t0);
  }
  function countWithin(box, ms) {
    (box.matches && box.matches(NUM_SEL) ? [box] : []).concat($$(NUM_SEL, box)).forEach(function (el) {
      countUp(el, el.classList.contains('hero-v') ? 1500 : ms || 1100);
      if (el.classList.contains('hero-v')) later(function () { shine(el); }, 1350);
    });
  }
  function shine(el) { el.classList.remove('fx-shine'); void el.offsetWidth; el.classList.add('fx-shine'); }

  /* ---------- staggered reveal ---------- */
  var ITEMS = '.hero-l, .hero-v, .chips, .chart, .chart-foot, .tile, .sec-h, .row, .glass.pad, .note, .go, .seg, .card, .mini3, .info, .kv, .txl, .mast, .perf, .tblw, .foot, #r-annual > *';
  var queue = [], qTimer = null, io = null;
  function flush() {
    qTimer = null;
    queue.sort(function (a, b) { return a.getBoundingClientRect().top - b.getBoundingClientRect().top; });
    queue.forEach(function (el, i) {
      var d = Math.min(i, 9) * 0.06 + (el._fxBase || 0);
      el.style.setProperty('--d', d + 's');
      el.classList.add('in');
      later(function () { countWithin(el); }, d * 1000 + 120);
      later(function () { el.classList.remove('rv', 'in'); el.style.removeProperty('--d'); el.style.removeProperty('--dx'); }, d * 1000 + 1500);
    });
    queue = [];
  }
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target); queue.push(en.target);
      });
      if (queue.length && !qTimer) qTimer = later(flush, 16);
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
  }
  function reveal(scope, base, dx) {
    $$(ITEMS, scope).forEach(function (el) {
      if (el.offsetParent === null && !el.closest('.tabbar')) return;
      el.classList.remove('in'); el.classList.add('rv'); el._fxBase = base || 0;
      if (dx) el.style.setProperty('--dx', dx + 'px');
      if (io) io.observe(el); else { queue.push(el); }
    });
    if (!io) flush();
  }

  /* ---------- page switches: the new page slides in from the side of its tab ---------- */
  var ORDER = { 'v-home': 0, 'v-mine': 1, 'v-report': 2 }, curView = 'v-home';
  var mo = new MutationObserver(function (recs) {
    recs.forEach(function (r) {
      var v = r.target;
      if (v.hidden || v.id === curView) return;
      var dir = (ORDER[v.id] || 0) > (ORDER[curView] || 0) ? 1 : -1;
      curView = v.id;
      reveal(v, 0, dir * 22);
    });
  });
  $$('.view').forEach(function (v) { mo.observe(v, { attributes: true, attributeFilter: ['hidden'] }); });

  /* ---------- sliding selection pills ---------- */
  function pillGroup(box, sel) {
    if (!box) return;
    box.classList.add('fx-track');
    var pill = document.createElement('span'); pill.className = 'fx-pill'; pill.setAttribute('aria-hidden', 'true');
    box.insertBefore(pill, box.firstChild);
    function place(now) {
      var b = box.querySelector(sel); if (!b) { pill.style.opacity = 0; return; }
      pill.style.opacity = 1;
      if (!b.offsetWidth) return;
      if (!pill._w) now = true;
      pill._w = b.offsetWidth;
      if (now) pill.classList.add('now');
      pill.style.width = b.offsetWidth + 'px'; pill.style.height = b.offsetHeight + 'px';
      pill.style.transform = 'translate(' + b.offsetLeft + 'px,' + b.offsetTop + 'px)';
      if (now) { void pill.offsetWidth; pill.classList.remove('now'); }
    }
    place(true);
    new MutationObserver(function () { place(false); }).observe(box, { attributes: true, subtree: true, attributeFilter: ['aria-pressed', 'aria-current'] });
    window.addEventListener('resize', function () { place(true); });
    box._fxPlace = place;
  }
  pillGroup(document.querySelector('.tabbar .in'), '[aria-current="page"]');
  $$('.range, .seg').forEach(function (g) { pillGroup(g, '[aria-pressed="true"]'); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { $$('.fx-track').forEach(function (g) { g._fxPlace && g._fxPlace(true); }); });

  /* ---------- tap feedback ---------- */
  var PRESS = '.row, .go, .tab, .range button, .seg button', pressed = null;
  function release() { if (pressed) { pressed.classList.remove('fx-press'); pressed = null; } }
  document.addEventListener('pointerdown', function (e) {
    var t = e.target.closest && e.target.closest(PRESS); if (!t) return;
    var r = t.getBoundingClientRect();
    t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px');
    release(); pressed = t; t.classList.add('fx-press');
  }, { passive: true });
  ['pointerup', 'pointercancel', 'dragstart'].forEach(function (n) { document.addEventListener(n, function () { later(release, 60); }, { passive: true }); });
  document.addEventListener('pointermove', function (e) {
    var t = e.target.closest && e.target.closest('.row, .go');
    if (t && e.pointerType === 'mouse') { var r = t.getBoundingClientRect(); t.style.setProperty('--mx', (e.clientX - r.left) + 'px'); t.style.setProperty('--my', (e.clientY - r.top) + 'px'); }
    if (pressed && e.pointerType !== 'mouse') { var p = pressed.getBoundingClientRect(); if (e.clientX < p.left || e.clientX > p.right || e.clientY < p.top || e.clientY > p.bottom) release(); }
  }, { passive: true });
  document.addEventListener('touchstart', function () {}, { passive: true });
  $$('.tab').forEach(function (t) {
    t.addEventListener('click', function () { var s = t.querySelector('svg'); if (s) { s.classList.remove('fx-pop'); void s.getBoundingClientRect(); s.classList.add('fx-pop'); } });
  });
  /* the chart sweeps in again when the range changes */
  $$('.range button').forEach(function (b) {
    b.addEventListener('click', function () { var s = document.querySelector('#c-nav svg'); if (s) s.classList.add('fx-wipe'); });
  });
  /* switching C / N: the numbers roll from one person to the other and the page re-settles */
  $$('.seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = document.querySelector('#c-mine svg'); if (s) s.classList.add('fx-wipe');
      countWithin(document.querySelector('.mini3'), 800);
      $$('#v-mine .info, #v-mine .kv, #v-mine .txl').forEach(function (el, i) {
        el.animate && el.animate([{ opacity: .35, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: i * 40, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
      });
    });
  });
  /* tap the headline number: gold light passes over it again */
  var hv = document.querySelector('.hero-v');
  if (hv) hv.addEventListener('click', function () { shine(hv); });

  /* ---------- scroll: the watermark drifts behind the headline ---------- */
  var hero = document.querySelector('.hero'), ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { ticking = false; if (hero) hero.style.setProperty('--sy', Math.min(600, window.scrollY)); });
  }, { passive: true });

  /* ---------- opening: the CNB mark flies from the centre into the header, then the page rises in ---------- */
  var home = document.getElementById('v-home'), brand = document.querySelector('.brand img'), bar = document.querySelector('.tabbar');
  root.classList.add('fx-intro', 'fx-line');
  var ov = document.createElement('div'); ov.id = 'fx-intro';
  var mk = document.createElement('div'); mk.className = 'm';
  var src = brand ? brand.currentSrc || brand.src : '';
  if (src) {
    var im = document.createElement('img'); im.src = src; im.alt = ''; mk.appendChild(im);
    var gl = document.createElement('i'); mk.style.setProperty('--fx-mask', 'url("' + src + '")'); mk.appendChild(gl);
  }
  ov.appendChild(mk); document.body.appendChild(ov);
  var ratio = brand && brand.naturalWidth ? brand.naturalHeight / brand.naturalWidth : 283 / 360;
  var mw = 120, mh = mw * ratio;
  mk.style.transform = 'translate(' + (-mw / 2) + 'px,' + (-mh / 2) + 'px)';
  // hide everything that will rise in, before the curtain lifts
  $$('.brand > div, .asof').forEach(function (el) { el.classList.add('rv'); el._fxBase = 0; });
  reveal(home, 0.12);
  if (bar) { bar.classList.add('rv'); }
  var HOLD = EMBED ? 520 : 380, FLY = 760;
  later(function () {
    var cx = window.innerWidth / 2 - mw / 2, cy = window.innerHeight / 2 - mh / 2;
    var tr = brand ? brand.getBoundingClientRect() : { left: 18, top: 20, width: 46 };
    var s = tr.width / mw;
    mk.animate([
      { transform: 'translate(' + (-mw / 2) + 'px,' + (-mh / 2) + 'px)' },
      { transform: 'translate(' + (tr.left - cx - mw / 2) + 'px,' + (tr.top - cy - mh / 2) + 'px) scale(' + s + ')' }
    ], { duration: FLY, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
    ov.animate([{ backgroundColor: 'rgba(0,0,0,1)' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 520, delay: 200, easing: 'ease-out', fill: 'forwards' });
    later(function () {
      $$('.brand > div, .asof').forEach(function (el, i) { el.style.setProperty('--d', (i * 0.07) + 's'); el.classList.add('in'); later(function () { el.classList.remove('rv', 'in'); }, 1400); });
      root.classList.remove('fx-line');   // header hairline starts drawing
    }, 260);
    later(function () { if (bar) { bar.classList.add('in'); later(function () { bar.classList.remove('rv', 'in'); }, 1200); } }, 520);
    later(function () {
      root.classList.remove('fx-intro');
      ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = function () { ov.remove(); };
    }, FLY + 10);
  }, HOLD);
  // the hidden items start rising as the curtain thins
  if (io) $$('.rv', home).forEach(function (el) { io.unobserve(el); });
  later(function () { $$('.rv', home).forEach(function (el) { if (io) io.observe(el); else queue.push(el); }); if (!io) flush(); }, HOLD + 260);
})();
</script>
