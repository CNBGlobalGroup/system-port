<script>
/* Runs once, after the app has its first figures. */
window.CNBGLASS = function () {
/* Liquid glass controls: the lens that slides over a row of choices, and the sun / eclipse / moon theme switch. */
(function () {
  var root = document.documentElement, REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- lens ----------
     Follows the chosen button on a spring, stretches with speed, lifts under the finger and can be dragged along the row. */
  function lens(box, sel, kind) {
    if (!box) return;
    var wrap = document.createElement('div'); wrap.className = 'lz lz-' + kind;
    box.parentNode.insertBefore(wrap, box); wrap.appendChild(box); box.classList.add('lz-row');
    var L = document.createElement('div'); L.className = 'lens glass'; L.setAttribute('aria-hidden', 'true'); L.inert = true;
    var IN = document.createElement('div'); IN.className = 'lens-in';
    var copy = box.cloneNode(true); copy.classList.remove('lz-row', 'is-n');
    [copy].concat($$('*', copy)).forEach(function (n) { ['id', 'aria-pressed', 'aria-current', 'aria-label', 'role', 'data-who', 'data-days', 'data-view'].forEach(function (a) { n.removeAttribute(a); }); if (n.tagName === 'BUTTON') n.tabIndex = -1; });
    IN.appendChild(copy); L.appendChild(IN); wrap.appendChild(L);
    var btns = $$('button', box).filter(function (b) { return !b.hidden; }), s = { x: 0, vx: 0, w: 0, vw: 0, up: 0, vu: 0 }, goal = null, down = false, drag = null, running = false, last = 0, ready = false;
    function geo(b) { return { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; }
    function cur() { return box.querySelector(sel); }
    function paint() {
      var g = goal, sp = clamp(Math.abs(s.vx) / 2600, 0, .2), sx = (1 + sp) * (1 + .07 * s.up), sy = (1 - sp * .75) * (1 + .12 * s.up), z = 1.07 + .07 * s.up + sp * .4, mid = s.x + s.w / 2;
      L.style.width = s.w + 'px'; L.style.height = g.h + 'px';
      L.style.transform = 'translate(' + s.x + 'px,' + g.y + 'px) scale(' + sx + ',' + sy + ')';
      copy.style.width = box.offsetWidth + 'px'; copy.style.height = box.offsetHeight + 'px';
      copy.style.transformOrigin = mid + 'px ' + (g.y + g.h / 2) + 'px';
      copy.style.transform = 'translate(' + -s.x + 'px,' + -g.y + 'px) scale(' + z + ')';
      var ex = s.w * (sx - 1) / 2; box.style.setProperty('--a', (s.x - ex) + 'px'); box.style.setProperty('--b', (s.x + s.w + ex) + 'px');
      L.style.setProperty('--la', ((mid / (box.offsetWidth || 1) - .5) * -50) + 'deg');
    }
    function step(now) {
      var dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
      for (var i = 0; i < 2; i++) {
        var h = dt / 2, k = drag ? 900 : 260, c = drag ? 52 : 23, tu = down || drag ? 1 : clamp(Math.abs(goal.x - s.x) / 60, 0, .7);
        s.vx += (k * (goal.x - s.x) - c * s.vx) * h; s.x += s.vx * h;
        s.vw += (260 * (goal.w - s.w) - 26 * s.vw) * h; s.w += s.vw * h;
        s.vu += (320 * (tu - s.up) - 24 * s.vu) * h; s.up += s.vu * h;
      }
      var still = !down && !drag && Math.abs(goal.x - s.x) < .15 && Math.abs(s.vx) < 4 && Math.abs(s.up) < .004 && Math.abs(s.vu) < .05;
      if (still) { s.x = goal.x; s.w = goal.w; s.vx = s.vw = s.vu = s.up = 0; running = false; paint(); return; }
      paint(); requestAnimationFrame(step);
    }
    function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }
    function place(now) {
      var b = cur(); if (!b || !b.offsetWidth) return;
      goal = geo(b);
      if (now || !ready || REDUCE) { ready = true; s.x = goal.x; s.w = goal.w; s.vx = s.vw = 0; paint(); } else wake();
    }
    function near(x) { var bst = null, bd = 1e9; btns.forEach(function (b) { var g = geo(b), d = Math.abs(g.x + g.w / 2 - x); if (d < bd) { bd = d; bst = b; } }); return bst; }
    var px = 0, moved = false;
    box.addEventListener('pointerdown', function (e) { if (REDUCE || !goal) return; px = e.clientX; moved = false; var g = goal, x = e.clientX - box.getBoundingClientRect().left; down = x > g.x - 6 && x < g.x + g.w + 6 ? 'on' : 'off'; if (down === 'on') wake(); else down = false; });
    box.addEventListener('pointermove', function (e) {
      if (!e.buttons || REDUCE || !goal) return;
      if (!moved && Math.abs(e.clientX - px) > 7 && down) { moved = true; try { box.setPointerCapture(e.pointerId); } catch (x) {} }
      if (!moved) return;
      var f = geo(btns[0]), l = geo(btns[btns.length - 1]), x = e.clientX - box.getBoundingClientRect().left, n = geo(near(x));
      drag = true; goal = { x: clamp(x - n.w / 2, f.x - 5, l.x + l.w - n.w + 5), y: n.y, w: n.w, h: n.h }; wake();
    });
    function up(e) {
      var was = moved; down = false; drag = null;
      if (was) { var t = near(e.clientX - box.getBoundingClientRect().left), c = cur(); if (e.type === 'pointerup' && t && t !== c) t.click(); else place(false); setTimeout(function () { moved = false; }, 0); }
      if (goal) wake();
    }
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    box.addEventListener('click', function (e) { if (moved && e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);
    new MutationObserver(function () { place(false); }).observe(box, { attributes: true, subtree: true, attributeFilter: ['aria-pressed', 'aria-current'] });
    if (window.ResizeObserver) new ResizeObserver(function () { place(true); }).observe(box); else window.addEventListener('resize', function () { place(true); });
    place(true);
  }
  lens(document.querySelector('.tabbar .in'), '[aria-current="page"]', 'tabs');
  lens(document.querySelector('.range'), '[aria-pressed="true"]', 'range');
  lens(document.querySelector('.seg'), '[aria-pressed="true"]', 'seg');

  /* ---------- glyph: drawn from one number per shape, so any in-between moment is a real picture ----------
     q = 1 is the full sun / moon / candles, q = 0 is the eclipse ring they all pass through. */
  var KEY = ['light', 'dark', 'modern'], NS = 'http://www.w3.org/2000/svg';
  function sv(p, tag, at) { var n = document.createElementNS(NS, tag); for (var k in at) n.setAttribute(k, at[k]); p.appendChild(n); return n; }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function rgb(a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(mix(v, b[i], t)); }).join() + ')'; }
  function makeGlyph(svg) {
    var id = 'g' + Math.random().toString(36).slice(2, 7), d = sv(svg, 'defs', {});
    var h = sv(d, 'radialGradient', { id: id + 'h' }); [[0, 0], [.40, 0], [.47, .8], [.58, .26], [1, 0]].forEach(function (s) { sv(h, 'stop', { offset: s[0], 'stop-color': '#ffc873', 'stop-opacity': s[1] }); });
    var r = sv(d, 'linearGradient', { id: id + 'r', x1: .9, y1: .05, x2: .15, y2: .95 }); [[0, '#fff8dc'], [.4, '#ffe08e'], [1, '#ffa654']].forEach(function (s) { sv(r, 'stop', { offset: s[0], 'stop-color': s[1] }); });
    var f = sv(d, 'radialGradient', { id: id + 'f' }); [[0, 1], [.16, .85], [.4, .24], [1, 0]].forEach(function (s) { sv(f, 'stop', { offset: s[0], 'stop-color': '#fffbe6', 'stop-opacity': s[1] }); });
    var m = sv(d, 'mask', { id: id + 'm', maskUnits: 'userSpaceOnUse', x: -30, y: -30, width: 60, height: 60 }); sv(m, 'rect', { x: -30, y: -30, width: 60, height: 60, fill: '#fff' }); var cut = sv(m, 'circle', { r: 12, fill: '#000' });
    var halo = sv(svg, 'circle', { r: 27, fill: 'url(#' + id + 'h)' }), rays = sv(svg, 'g', { 'stroke-width': 2.5, 'stroke-linecap': 'round' }), ray = [];
    for (var i = 0; i < 8; i++) ray.push(sv(rays, 'line', { transform: 'rotate(' + i * 45 + ')', x1: 0, x2: 0 }));
    var disc = sv(svg, 'circle', { r: 7 }), moon = sv(svg, 'circle', { r: 12, fill: '#fffdf8', mask: 'url(#' + id + 'm)' });
    var cg = sv(svg, 'g', {}), cd = [[-8, -3, 10, '#ff5c66', -8, 11], [0, -8, 11, '#1fcf8b', -12, 7], [8, -13, 14, '#1fcf8b', -17, 5]].map(function (c) { return { c: c, w: sv(cg, 'line', { x1: c[0], x2: c[0], stroke: c[3], 'stroke-width': 1.5, 'stroke-linecap': 'round' }), b: sv(cg, 'rect', { x: c[0] - 2.6, width: 5.2, rx: 1.6, fill: c[3] }) }; });
    var ring = sv(svg, 'circle', { r: 12.2, fill: 'none', stroke: 'url(#' + id + 'r)', 'stroke-width': 1.3 }), flare = sv(svg, 'circle', { cx: 9.4, cy: -7.6, r: 12, fill: 'url(#' + id + 'f)' });
    return function (kind, q) {
      var e = smooth(q), R = 1 - e, glow = smooth((1 - q) * 1.5 - .3), sun = kind === 0, mn = kind === 1, cn = kind === 2;
      ring.setAttribute('opacity', cn || sun ? glow : smooth((1 - q) * 1.9 - .5)); ring.setAttribute('stroke-width', 1.2 + .5 * glow);
      halo.setAttribute('opacity', glow); var fl = smooth(1 - q / .34); flare.setAttribute('opacity', fl); flare.setAttribute('r', 5 + 11 * fl);
      rays.style.display = disc.style.display = sun ? '' : 'none'; moon.style.display = mn ? '' : 'none'; cg.style.display = cn ? '' : 'none';
      if (sun) {
        disc.setAttribute('r', mix(12, 7.2, e)); disc.setAttribute('fill', rgb([10, 9, 8], [27, 23, 16], e));
        var a = mix(12.2, 11, e), b = mix(12.4, 15.6, e); ray.forEach(function (l) { l.setAttribute('y1', -a); l.setAttribute('y2', -b); });
        rays.setAttribute('stroke', rgb([255, 226, 150], [27, 23, 16], smooth(q * 2.2 - .9))); rays.setAttribute('opacity', smooth(q * 4));
      }
      if (mn) { cut.setAttribute('cx', mix(0, 6.4, e)); cut.setAttribute('cy', mix(0, -5.4, e)); cut.setAttribute('r', mix(12.05, 10.6, e)); }
      if (cn) cd.forEach(function (o, i) { var c = o.c, k = smooth(e * 1.5 - i * .22), m0 = c[1] + c[2] / 2 + 1; cg.setAttribute('opacity', smooth(q * 2.4 - .5)); o.b.setAttribute('y', mix(m0, c[1] + 1, k)); o.b.setAttribute('height', Math.max(.01, c[2] * k)); o.w.setAttribute('y1', mix(m0, c[4] + 1, k)); o.w.setAttribute('y2', mix(m0, c[5] + 1, k)); });
    };
  }

  /* ---------- the switch ---------- */
  var sheet = $('skin'), panel = sheet.querySelector('.panel'), sw = $('sw'), knob = $('knob'), slots = $$('[data-pick]', sw), lab = $$('.sw-l span', sheet), idle = $$('.slots svg', sw);
  var draw = makeGlyph(knob.querySelector('.glyph')), bg = $$('.scene i', panel).filter(function (n) { return !knob.contains(n); }), kb = $$('.scene i', knob), dim = knob.querySelector('.sc-dim');
  kb = kb.filter(function (n) { return n !== dim; });
  var pos = 0, geo = null, anim = 0, hb = $('skin-b').querySelector('svg');
  function skin() { return root.getAttribute('data-skin') || 'dark'; }
  function idx() { return Math.max(0, KEY.indexOf(skin())); }
  // the button in the header wears the current theme's own sign
  var hdraw = null; hb.innerHTML = ''; hb.setAttribute('viewBox', '-19 -19 38 38'); hdraw = makeGlyph(hb);
  function sign() { hdraw(idx(), 1); }
  sign();
  function measure() {
    var p = panel.getBoundingClientRect(), t = sw.getBoundingClientRect(), slot = (t.width - 12) / 3, kw = Math.min(slot + 6, 118), k = Math.max(panel.offsetWidth / 960, panel.offsetHeight / 620);
    geo = { slot: slot, kw: kw, pw: panel.offsetWidth, ph: panel.offsetHeight, iw: 960 * k, ih: 620 * k, tx: sw.offsetLeft, ty: sw.offsetTop };
    geo.ox = (geo.pw - geo.iw) / 2; geo.oy = (geo.ph - geo.ih) / 2;
    bg.forEach(function (n) { n.style.width = geo.iw + 'px'; n.style.height = geo.ih + 'px'; n.style.transform = 'translate(' + geo.ox + 'px,' + geo.oy + 'px)'; });
    kb.forEach(function (n) { n.style.width = geo.iw * 1.5 + 'px'; n.style.height = geo.ih * 1.5 + 'px'; });
    knob.style.width = kw + 'px';
  }
  /* everything on the panel is a function of where the knob is: 0 day, 1 night, 2 modern */
  function render(p, press) {
    pos = p; if (!geo) return;
    var n = clamp(Math.round(p), 0, 2), q = clamp(1 - 2 * Math.abs(p - n), 0, 1), cx = 6 + geo.slot * (p + .5), x = cx - geo.kw / 2, u = press || 0;
    knob.style.transform = 'translate(' + x + 'px,0) scale(' + (1 + .035 * u + .02 * (1 - q)) + ',' + (1 + .05 * u - .012 * (1 - q)) + ')';
    knob.style.setProperty('--la', (1 - p) * 26 + 'deg'); sw.style.setProperty('--la', (1 - p) * 14 + 'deg');
    draw(n, q);
    // light level: day dies away before the ring closes and night holds until it has opened again
    var night = smooth((p - .08) / .36), mod = smooth((p - 1.28) / .44), O = [1, night, mod];
    bg.forEach(function (b, i) { b.style.opacity = O[i]; });
    var z = 1.5, X = geo.kw / 2 - (geo.tx + cx - geo.ox) * z, Y = 45 - (geo.ty + 52 - geo.oy) * z;
    kb.forEach(function (b, i) { b.style.transform = 'translate(' + X + 'px,' + Y + 'px)'; b.style.opacity = O[i]; });
    dim.style.opacity = (1 - q) * .9 * night + .28 * night * q;
    panel.classList.toggle('pt-l', night < .5); panel.classList.toggle('pt-d', night >= .5);
    idle.forEach(function (s, i) { s.style.opacity = clamp((Math.abs(p - i) - .55) * 2.6, 0, .8); });
    lab.forEach(function (s, i) { s.classList.toggle('on', i === n); });
  }
  function store(k) {
    try { localStorage.setItem('cnb-skin', k); } catch (e) {}
    try { if (window.top !== window) window.top.postMessage('cnb:skin:' + k, '*'); } catch (e) {}
    slots.forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-pick') === k)); });
  }
  function apply(k, sweep) {
    if (k === skin()) return;
    function go() { root.setAttribute('data-skin', k); sign(); }
    store(k);
    if (REDUCE) { go(); return; }
    if (!sweep || !document.startViewTransition) { root.classList.add('soften'); go(); setTimeout(function () { root.classList.remove('soften'); }, 500); return; }
    var r = knob.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, D = 2.9 * Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    root.classList.add('skinning');
    var vt = document.startViewTransition(go), ps = '::view-transition-new(root)';
    // a soft-edged pool of the new light spreads out from the eclipse
    vt.ready.then(function () {
      var m = 'radial-gradient(closest-side, #000 62%, transparent)';
      root.animate({ maskImage: [m, m], webkitMaskImage: [m, m], maskRepeat: ['no-repeat', 'no-repeat'], webkitMaskRepeat: ['no-repeat', 'no-repeat'], maskSize: ['0px 0px', D + 'px ' + D + 'px'], webkitMaskSize: ['0px 0px', D + 'px ' + D + 'px'],
        maskPosition: [cx + 'px ' + cy + 'px', (cx - D / 2) + 'px ' + (cy - D / 2) + 'px'], webkitMaskPosition: [cx + 'px ' + cy + 'px', (cx - D / 2) + 'px ' + (cy - D / 2) + 'px'] }, { duration: 900, easing: 'cubic-bezier(.35,0,.25,1)', pseudoElement: ps, fill: 'both' });
    }).catch(function () {});
    vt.finished.then(function () { root.classList.remove('skinning'); }, function () { root.classList.remove('skinning'); });
  }
  /* travel: ease to the half-way point, hold for the eclipse, then open on the other side */
  function travel(to, from) {
    var id = ++anim, a = from == null ? pos : from, d = to - a, k = KEY[to];
    if (REDUCE || Math.abs(d) < .001) { apply(k, false); render(to); return; }
    var full = Math.abs(d) > .6, ms = Math.abs(d) > 1.2 ? 2100 : full ? 1500 : 420, t0 = null, flipped = k === skin();
    function E(t) { if (!full) return 1 - Math.pow(1 - t, 3); return t < .4 ? .5 * smooth(t / .4) : t < .56 ? .5 : .5 + .5 * smooth((t - .56) / .44); }
    function tick(now) {
      if (id !== anim) return; if (t0 == null) t0 = now;
      var t = Math.min(1, (now - t0) / ms); render(a + d * E(t));
      if (!flipped && (t >= (full ? .36 : .1))) { flipped = true; apply(k, full); }
      if (t < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  slots.forEach(function (b, i) { b.addEventListener('click', function () { if (!swiped) travel(i); }); });
  lab.forEach(function (s, i) { s.addEventListener('click', function () { travel(i); }); });
  /* drag: the eclipse is under the finger, and lets go to the nearest theme */
  var sx = 0, sp = 0, held = false, swiped = false;
  sw.addEventListener('pointerdown', function (e) { if (REDUCE) return; swiped = false; held = true; sx = e.clientX; sp = pos; });
  sw.addEventListener('pointermove', function (e) {
    if (!held || !e.buttons) return; var dx = e.clientX - sx;
    if (!swiped && Math.abs(dx) > 8) { var x = sx - sw.getBoundingClientRect().left; if (Math.abs(x - (6 + geo.slot * (sp + .5))) > geo.kw * .7) { held = false; return; } swiped = true; anim++; try { sw.setPointerCapture(e.pointerId); } catch (x) {} }
    if (swiped) { var p = clamp(sp + dx / geo.slot, -.04, 2.04); render(p, 1); var k = KEY[clamp(Math.round(p), 0, 2)]; if (k !== skin()) apply(k, false); }
  });
  function let_(e) { if (!held) return; held = false; if (swiped) { travel(clamp(Math.round(pos), 0, 2)); setTimeout(function () { swiped = false; }, 0); } }
  sw.addEventListener('pointerup', let_); sw.addEventListener('pointercancel', let_);

  function open() { sheet.classList.remove('out'); sheet.hidden = false; anim++; measure(); render(idx()); store(skin()); slots[idx()].focus({ preventScroll: true }); }
  function close() { if (sheet.hidden || sheet.classList.contains('out')) return; sheet.classList.add('out'); setTimeout(function () { sheet.hidden = true; sheet.classList.remove('out'); $('skin-b').focus({ preventScroll: true }); }, 210); }
  $('skin-b').addEventListener('click', open); $('skin-ok').addEventListener('click', close); $('skin-x').addEventListener('click', close);
  window.addEventListener('resize', function () { if (!sheet.hidden) { measure(); render(pos); } });
  sheet.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { close(); return; }
    var i = slots.indexOf(document.activeElement);
    if (i >= 0 && /^Arrow/.test(e.key)) { e.preventDefault(); i = clamp(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1), 0, 2); slots[i].focus(); travel(i); }
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === $('skin-ok') ? slots[idx()] : $('skin-ok')).focus(); }
  });
  // fetch the light backdrops while the page is idle, so the first opening is complete
  setTimeout(function () { ['day', 'night', 'modern'].forEach(function (n) { var m = /url\(["']?([^"')]+)/.exec(getComputedStyle(root).getPropertyValue('--silk-' + n)); if (m) new Image().src = m[1]; }); }, 1800);
})();
};
</script>
