window.CNB = (function () {
  var D = {};
  var TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  var SW = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
  var NM = { 'พี่': 'C', 'น้อง': 'N' };
  function nm(w) { return NM[w] || w; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) p.appendChild(arguments[i]); return p; }
  function parse(s) { return new Date(String(s).slice(0, 10) + 'T00:00:00Z'); }
  function thDate(s) { var p = String(s).slice(0, 10).split('-').map(Number); return p[2] + ' ' + TH_M[p[1] - 1] + ' ' + (p[0] + 543); }
  function thShort(d) { return d.getUTCDate() + ' ' + TH_M[d.getUTCMonth()]; }
  var f2 = d3.format(',.2f'), f0 = d3.format(',.0f'), pBig = d3.format(',.0%'), p1 = d3.format('.1%'), p2 = d3.format('.2%'), pc0 = d3.format('.0%');
  function baht0(v) { return '฿' + f0(v); }
  function pc(v) { return Math.abs(v) >= 10 ? pBig(v) : p2(v); }   // +1,046% rather than +1046.25%
  function sgn(v, fmt) { return (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v)); }
  function sgnBaht(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + '฿' + f0(Math.abs(v)); }
  function tone(v) { return v > 0 ? 'up' : v < 0 ? 'down' : ''; }

  function thYY(d) { return TH_M[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear() + 543).slice(2); }
  // a day in another year than the latest one always carries its year
  function thDay(d) { return thShort(d) + (L && d.getUTCFullYear() !== L.d.getUTCFullYear() ? ' ' + String(d.getUTCFullYear() + 543).slice(2) : ''); }

  /* ---------- the figures ----------
     Everything derived from the sheet is worked out here, so new figures can be taken in at any time without reopening. */
  var NAV = [], L, F, P, HWM = null, BY = {}, TX = [], ADDS = {}, SER = {}, NET = 0;
  var IN_TYPES = { 'ยอดตั้งต้น': 1, 'ใส่เงิน': 1, 'รับโอนหน่วย (ผู้ซื้อ)': 1 };
  var OUT_TYPES = { 'ถอนเงิน': 1, 'ถอนเงินฉุกเฉิน': 1, 'ปันผลรับเงิน': 1, 'โอนหน่วยออก (ผู้ขาย)': 1 };
  var BASE = 350000;   // clause 5.6: opening value the withdrawal test starts from
  function ingest(d) {
    D = d || {};
    NAV = (D.nav || []).map(function (r) {
      if (Array.isArray(r)) r = { date: r[0], btc: r[1], flex: r[2], cash: r[3], total: r[4], units: r[5], nav: r[6] };
      r.d = parse(r.date); return r;
    });
    L = NAV[NAV.length - 1]; F = NAV[0]; P = NAV.length > 1 ? NAV[NAV.length - 2] : null;
    HWM = D.hwm == null ? null : D.hwm;
    BY = {}; (D.holders || []).forEach(function (h) { BY[h.holder] = h; });
    TX = D.tx || []; ADDS = {}; NET = 0;
    TX.forEach(function (t) {
      if (t.type === 'ใส่เงิน') { var m = ADDS[t.who] = ADDS[t.who] || {}; m[t.date] = (m[t.date] || 0) + t.amount; NET += t.amount; }
      else if (t.type === 'ถอนเงิน' || t.type === 'ถอนเงินฉุกเฉิน' || t.type === 'ปันผลรับเงิน') NET -= t.amount;
    });
    // units that change hands without money: the manager's fee on 31 Dec, and penalties on the day of that year's last withdrawal
    var moves = [];
    (D.adj || []).forEach(function (a) {
      if (a.fee) moves.push({ date: a.year + '-12-31', p: a.fee });
      if (a.pen) {
        var by = a.pen > 0 ? 'น้อง' : 'พี่', day = a.year + '-12-31';
        TX.forEach(function (t) { if (t.who === by && t.type === 'ถอนเงิน' && t.date.slice(0, 4) === String(a.year)) day = t.date; });
        moves.push({ date: day, p: a.pen });
      }
    });
    // one pass per holder: units and money put in, day by day
    SER = {};
    ['พี่', 'น้อง'].forEach(function (who) {
      var ev = TX.filter(function (t) { return t.who === who; }).map(function (t) { return { date: t.date, u: t.units, m: IN_TYPES[t.type] ? t.amount : OUT_TYPES[t.type] ? -t.amount : 0 }; })
        .concat(moves.map(function (v) { return { date: v.date, u: who === 'พี่' ? v.p : -v.p, m: 0 }; })).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      var i = 0, u = 0, m = 0;
      SER[who] = NAV.map(function (r) { while (i < ev.length && ev[i].date <= r.date) { u += ev[i].u; m += ev[i].m; i++; } return { d: r.d, date: r.date, v: u * r.nav, put: m }; }).filter(function (r) { return r.v > 0; });
    });
  }
  function netIn(who, date) { var s = 0; TX.forEach(function (t) { if (t.who !== who || (date && t.date > date)) return; if (IN_TYPES[t.type]) s += t.amount; else if (OUT_TYPES[t.type]) s -= t.amount; }); return s; }
  function nextWindow() {
    var t = new Date(), mo = t.getMonth();
    if ([0, 3, 6, 9].indexOf(mo) >= 0 && t.getDate() <= 7) return { open: true, start: new Date(t.getFullYear(), mo, 1) };
    return { open: false, start: new Date(t.getFullYear(), Math.floor(mo / 3) * 3 + 3, 1) };
  }
  function thLocal(d) { return d.getDate() + ' ' + TH_M[d.getMonth()] + ' ' + (d.getFullYear() + 543); }

  function buildAsOf() {
    if (!L) return;
    $('asof').textContent = 'ปิดวัน ' + thShort(L.d); $('asof').appendChild(el('span', 'yr', ' ' + (L.d.getUTCFullYear() + 543)));
    $('r-asof').textContent = 'ข้อมูลปิดวัน ' + thDate(L.date) + ' ดึงจากชีต ' + String(D.generated || '').slice(11) + ' น.';
  }

  /* ---------- a line under the header, only when something needs saying ----------
     NAV of yesterday is written at 07:00; it is called late from 10:00. */
  var net = { off: false, at: 0 };
  function ago(ms) { var t = new Date(ms); return t.getDate() + ' ' + TH_M[t.getMonth()] + ' ' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ' น.'; }
  function buildNotice() {
    var n = $('notice'), msg = '', now = new Date();
    if (L) {
      var due = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - (now.getHours() >= 10 ? 1 : 2) * 864e5), late = Math.round((due - L.d) / 864e5);
      if (net.off) msg = 'ออฟไลน์อยู่ แสดงข้อมูลที่ดึงไว้ ' + (net.at ? ago(net.at) : '');
      else if (late > 0) msg = 'ยังไม่มี NAV ของ ' + thShort(due) + ' แสดงยอดปิดวัน ' + thShort(L.d) + (late > 1 ? ' ระบบหยุดบันทึกมา ' + late + ' วัน ให้ C ตรวจชีต' : '');
      else if (D.warn) msg = 'มีรายการที่ C ต้องตรวจในชีต ตัวเลขอาจเปลี่ยน';
    }
    n.hidden = !msg; n.textContent = msg; n.className = 'notice' + (net.off ? ' off' : '');
  }

  // a long history is drawn from at most `max` days, chosen so every turn of the line survives (largest-triangle thinning)
  function thin(rows, max, keep) {
    if (rows.length <= max) return rows;
    var out = [0], step = (rows.length - 2) / (max - 2), a = 0, t0 = +rows[0].d;
    for (var i = 0; i < max - 2; i++) {
      var s = Math.floor(i * step) + 1, e = Math.floor((i + 1) * step) + 1, e2 = Math.min(rows.length, Math.floor((i + 2) * step) + 1), ax = 0, ay = 0, n = Math.max(1, e2 - e), best = -1, pick = s;
      for (var k = e; k < e2; k++) { ax += rows[k].d - t0; ay += rows[k].v; } ax /= n; ay /= n;
      for (k = s; k < e; k++) { var q = Math.abs((rows[a].d - t0 - ax) * (rows[k].v - rows[a].v) - (rows[a].d - rows[k].d) * (ay - rows[a].v)); if (q > best) { best = q; pick = k; } }
      out.push(pick); a = pick;
    }
    var set = {}; out.push(rows.length - 1); out.concat(keep || []).forEach(function (k) { set[k] = 1; });
    return rows.filter(function (r, k) { return set[k]; });
  }

  /* headline number: whole baht large, satang small. Bumping _fxid stops a running count-up so scrubbing always wins */
  function setBig(box, v) {
    var parts = f2(v).split('.');
    box._fxid = (box._fxid || 0) + 1; box.style.minWidth = '';
    box.textContent = ''; add(box, el('span', 'cur', '฿'), document.createTextNode(parts[0]), el('small', null, '.' + parts[1]));
  }
  function setDeltas(box, list) {
    box.textContent = '';
    list.forEach(function (d) { var s = el('span'); if (d[2] == null) add(s, el('b', tone(d[0]), sgn(d[0], pc)), document.createTextNode(d[1])); else add(s, document.createTextNode(d[1] + ' '), el('b', null, d[2])); box.appendChild(s); });
  }

  /* ---------- line chart ----------
     A line that brightens from past to present over a soft colour fade, ending in a glowing head. All colours are theme
     variables, so switching theme needs no redraw. box._play() draws it: the head travels the line and reveals it.
     Dragging along the chart reports the day under the finger through opt.onScrub. */
  function lineChart(box, rows, opt) {
    box.classList.toggle('dn', rows.length > 1 && opt.base != null ? rows[rows.length - 1].v < opt.base : false);
    box.parentNode.classList.toggle('dn', box.classList.contains('dn'));
    box.innerHTML = ''; box._play = null; box._run = (box._run || 0) + 1;
    if (!rows.length) { box.appendChild(el('div', 'note', 'ยังไม่มีข้อมูล')); return; }
    // past a dozen, deposit marks would bury the line; dragging along the chart still names each one
    if (opt.adds && rows.filter(function (r) { return opt.adds[r.date]; }).length > 12) opt.adds = null;
    var W = Math.max(260, box.clientWidth), H = opt.h, top = 40, bot = 34, L0 = rows.length > 1 ? 0 : W / 2, R0 = W - 30, floor = H - bot;
    var svg = d3.select(box).append('svg').attr('width', '100%').attr('viewBox', '0 0 ' + W + ' ' + H).attr('role', 'img').attr('aria-label', opt.label);
    var vals = rows.map(function (r) { return r.v; }), lo = d3.min(vals), hi = d3.max(vals), iLo = vals.indexOf(lo), iHi = vals.indexOf(hi), y0 = lo, y1 = hi;
    var inv = opt.invested || null; if (inv) rows.forEach(function (r) { y1 = Math.max(y1, inv(r)); y0 = Math.min(y0, inv(r)); });
    // the HWM line is drawn only when it leaves the movement itself at least a third of the height
    var ref = opt.ref != null && (hi - lo) >= .34 * (Math.max(hi, opt.ref) - Math.min(lo, opt.ref)) ? opt.ref : null;
    if (ref != null) { y1 = Math.max(y1, ref); y0 = Math.min(y0, ref); }
    if (y1 - y0 < y1 * .004) { y1 *= 1.002; y0 *= .998; }
    var y = d3.scaleLinear([y0, y1], [floor - 62, top]);
    var x = rows.length > 1 ? d3.scaleUtc(d3.extent(rows, function (r) { return r.d; }), [L0, R0]) : function () { return L0; };
    var X = function (r) { return x(r.d); }, Y = function (r) { return y(r.v); };
    var id = Math.random().toString(36).slice(2, 7), defs = svg.append('defs');
    function grad(n, horiz, stops) {
      var g = defs.append('linearGradient').attr('id', n + id);
      if (horiz) g.attr('gradientUnits', 'userSpaceOnUse').attr('x1', L0).attr('x2', R0).attr('y1', 0).attr('y2', 0); else g.attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
      stops.forEach(function (s) { g.append('stop').attr('offset', s[0]).style('stop-color', s[1]).style('stop-opacity', s[2]); });
      return 'url(#' + n + id + ')';
    }
    var stroke = grad('s', true, [[0, 'var(--c0)', 1], [.55, 'var(--c1)', 1], [1, 'var(--c2)', 1]]);
    var wash = grad('w', false, [[0, 'var(--wash)', .44], [.35, 'var(--wash)', .23], [.7, 'var(--wash)', .07], [1, 'var(--wash)', 0]]);
    var halo = defs.append('radialGradient').attr('id', 'h' + id);
    [[0, .75], [.25, .3], [1, 0]].forEach(function (s) { halo.append('stop').attr('offset', s[0]).style('stop-color', 'var(--halo)').style('stop-opacity', s[1]); });
    var clip = defs.append('clipPath').attr('id', 'c' + id).append('rect').attr('x', -20).attr('y', -40).attr('width', W + 60).attr('height', H + 80);

    if (ref != null) {
      svg.append('line').attr('x1', 0).attr('x2', W).attr('y1', y(ref)).attr('y2', y(ref)).style('stroke', 'var(--text)').attr('stroke-opacity', .22);
      svg.append('text').attr('x', W - 20).attr('y', y(ref) - 9).attr('text-anchor', 'end').attr('font-size', 13).attr('font-family', 'Inter, sans-serif').style('fill', 'var(--muted)').text('HWM ' + ref.toFixed(2));
    }
    var steps = [iLo, iHi]; rows.forEach(function (r, k) { if (opt.adds && opt.adds[r.date]) steps.push(k); if (inv && k && inv(r) !== inv(rows[k - 1])) steps.push(k - 1, k); });
    var pts = thin(rows, 320, steps);
    var g = svg.append('g').attr('clip-path', 'url(#c' + id + ')'), path = null, curve = d3.curveMonotoneX, E0 = rows[rows.length - 1];
    if (rows.length > 1) {
      var ln = d3.line().curve(curve).x(X).y(Y);
      // the fade also dissolves towards the head, so the fill never ends in a hard edge
      var mg = defs.append('linearGradient').attr('id', 'mg' + id).attr('gradientUnits', 'userSpaceOnUse').attr('x1', L0).attr('x2', R0).attr('y1', 0).attr('y2', 0);
      [[0, 1], [.78, 1], [1, .0]].forEach(function (m) { mg.append('stop').attr('offset', m[0]).attr('stop-color', '#fff').attr('stop-opacity', m[1]); });
      defs.append('mask').attr('id', 'm' + id).attr('maskUnits', 'userSpaceOnUse').attr('x', 0).attr('y', 0).attr('width', W).attr('height', H).append('rect').attr('width', W).attr('height', H).attr('fill', 'url(#mg' + id + ')');
      if (inv) {
        // between the money put in and what it is worth now: the gap itself is what is shaded
        var gapFill = grad('g', false, [[0, 'var(--wash)', .05], [1, 'var(--wash)', .4]]), IY = function (r) { return y(inv(r)); };
        g.append('path').datum(pts).attr('mask', 'url(#m' + id + ')').attr('fill', gapFill).attr('d', d3.area().curve(curve).x(X).y0(IY).y1(Y));
        svg.append('path').datum(pts.concat([{ d: E0.d, end: 1, src: E0 }])).attr('fill', 'none').style('stroke', 'var(--text)').attr('stroke-opacity', .45).attr('stroke-dasharray', '2 5').attr('stroke-linecap', 'round').attr('stroke-width', 1.4)
          .attr('d', d3.line().curve(d3.curveStepAfter).x(function (r) { return r.end ? W : X(r); }).y(function (r) { return IY(r.end ? r.src : r); }));
        svg.append('text').attr('x', W - 20).attr('y', IY(E0) + (E0.v > inv(E0) ? 20 : -9)).attr('text-anchor', 'end').attr('font-size', 13).attr('font-family', 'Anuphan, sans-serif').style('fill', 'var(--muted)').text('เงินที่ใส่ ' + opt.fmt(inv(E0)));
      } else g.append('path').datum(pts).attr('mask', 'url(#m' + id + ')').attr('fill', wash).attr('d', d3.area().curve(curve).x(X).y0(floor).y1(Y));
      [[16, .05], [9, .09], [5, .17]].forEach(function (w) { g.append('path').datum(pts).attr('fill', 'none').attr('stroke', stroke).attr('stroke-width', w[0]).attr('stroke-opacity', w[1]).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('d', ln); });
      path = g.append('path').datum(pts).attr('fill', 'none').attr('stroke', stroke).attr('stroke-width', 2.6).attr('stroke-linejoin', 'round').attr('stroke-linecap', 'round').attr('d', ln).node();
    }
    // the highest and lowest day in view, named where they happened
    var marks = svg.append('g').attr('class', 'marks');
    if (rows.length > 6 && hi > lo) [[iHi, 'สูงสุด ', -14], [iLo, 'ต่ำสุด ', 24]].forEach(function (m) {
      var r = rows[m[0]], px = X(r), a = px < 70 ? 'start' : px > W - 80 ? 'end' : 'middle';
      var t = marks.append('text').attr('x', a === 'start' ? Math.max(20, px - 14) : a === 'end' ? Math.min(W - 20, px + 14) : px).attr('y', Y(r) + m[2]).attr('text-anchor', a).attr('font-size', 13).attr('font-family', 'Anuphan, sans-serif')
        .style('fill', 'var(--text)').style('stroke', 'var(--ink)').attr('stroke-width', 5).attr('stroke-linejoin', 'round').attr('paint-order', 'stroke');
      t.append('tspan').text(m[1]); t.append('tspan').attr('font-family', 'Inter, sans-serif').attr('font-weight', 600).text(opt.fmt(r.v));
      if (!(opt.adds && rows.some(function (q) { return opt.adds[q.date] && Math.abs(X(q) - px) < 12; }))) marks.append('circle').attr('cx', px).attr('cy', Y(r)).attr('r', 3).style('fill', 'var(--ink)').style('stroke', 'var(--c1)').attr('stroke-width', 1.8);
    });
    if (opt.adds) rows.forEach(function (r) {
      if (!opt.adds[r.date]) return;
      var q = marks.append('g').attr('transform', 'translate(' + X(r) + ',' + Y(r) + ')');
      q.append('circle').attr('r', 6).style('fill', 'var(--c1)').style('stroke', 'var(--ink)').attr('stroke-width', 2);
      q.append('path').attr('d', 'M0 -2.8V2.8M-2.8 0H2.8').style('stroke', 'var(--ink)').attr('stroke-width', 1.5).attr('stroke-linecap', 'round');
    });
    var nt = Math.min(4, rows.length), xt = [];
    for (var k = 0; k < nt; k++) xt.push(rows[nt === 1 ? 0 : Math.round(k * (rows.length - 1) / (nt - 1))]);
    svg.append('g').selectAll('text').data(xt).join('text').attr('x', function (r, i) { return i === 0 && nt > 1 ? 20 : i === nt - 1 && nt > 1 ? W - 20 : X(r); }).attr('y', H - 8).attr('font-size', 13).style('fill', 'var(--muted)')
      .attr('font-family', 'Anuphan, sans-serif').attr('text-anchor', function (r, i) { return nt === 1 ? 'middle' : i === 0 ? 'start' : i === nt - 1 ? 'end' : 'middle'; }).text(function (r) { return rows[rows.length - 1].d - rows[0].d > 300 * 864e5 ? thYY(r.d) : thDay(r.d); });

    var E = rows[rows.length - 1], head = svg.append('g').attr('class', 'head').attr('transform', 'translate(' + X(E) + ',' + Y(E) + ')');
    head.append('circle').attr('class', 'halo').attr('r', 26).attr('fill', 'url(#h' + id + ')');
    head.append('circle').attr('r', 4.6).style('fill', 'var(--head)');

    box._play = function (delay) {
      if (!path || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var run = ++box._run, len = path.getTotalLength(), t0 = null, ms = 1500;
      marks.style('opacity', 0).style('transition', 'none'); clip.attr('width', 20); head.attr('transform', 'translate(' + X(rows[0]) + ',' + Y(rows[0]) + ')');
      function tick(now) {
        if (box._run !== run) return;
        if (t0 == null) t0 = now + (delay || 0);
        var t = Math.max(0, Math.min(1, (now - t0) / ms)), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, p = path.getPointAtLength(len * e);
        clip.attr('width', t < 1 ? p.x + 20 : W + 60); head.attr('transform', 'translate(' + p.x + ',' + p.y + ')');
        if (t < 1) requestAnimationFrame(tick); else marks.style('transition', 'opacity .5s').style('opacity', 1);
      }
      requestAnimationFrame(tick);
    };

    // while scrubbing, the chosen day is marked by a beam and everything after it steps back
    var veil = svg.append('rect').attr('y', 0).attr('height', floor + 1).style('fill', 'var(--ink)').attr('fill-opacity', .72).style('display', 'none');
    var beamFill = grad('b', false, [[0, 'var(--beam)', .9], [1, 'var(--beam)', .06]]);
    var beam = svg.append('rect').attr('width', 2).attr('fill', beamFill).style('display', 'none');
    var dot = svg.append('g').style('display', 'none'); dot.append('circle').attr('r', 22).attr('fill', 'url(#h' + id + ')'); dot.append('circle').attr('r', 5.5).style('fill', 'var(--beam)');
    var bis = d3.bisector(function (r) { return r.d; }).center, cur = null;
    function move(ev) {
      if (rows.length < 2) return;
      var r = rows[bis(rows, x.invert(d3.pointer(ev, svg.node())[0]))]; if (r === cur) return; cur = r;
      var cx = X(r), cy = Y(r);
      veil.style('display', null).attr('x', cx + 1).attr('width', Math.max(0, W - cx));
      beam.style('display', null).attr('x', cx - 1).attr('y', cy).attr('height', floor - cy); dot.style('display', null).attr('transform', 'translate(' + cx + ',' + cy + ')');
      marks.style('visibility', 'hidden'); opt.onScrub(r);
    }
    function hide() { if (!cur) return; cur = null; veil.style('display', 'none'); beam.style('display', 'none'); dot.style('display', 'none'); marks.style('visibility', null); opt.onScrub(null); }
    svg.append('rect').attr('width', W).attr('height', H).attr('fill', 'transparent').on('pointermove', move).on('pointerdown', move)
      .on('pointerleave', hide).on('pointercancel', hide).on('pointerup', function (ev) { if (ev.pointerType !== 'mouse') hide(); });
  }

  /* ---------- ภาพรวม ---------- */
  var ready = false, range = 0, RN = { 7: '1 สัปดาห์', 30: '1 เดือน', 90: '3 เดือน', 365: '1 ปี' };
  function homeRows() { if (!range) return NAV; var cut = d3.utcDay.offset(L.d, -range); return NAV.filter(function (r) { return r.d >= cut; }); }
  function homeHead(r) {
    $('h-hero').classList.toggle('scrub', !!r);
    $('h-label').textContent = r ? thDate(r.date) : 'มูลค่าพอร์ตรวม';
    setBig($('h-total'), (r || L).total);
    if (r) { setDeltas($('h-chg'), [[r.nav / F.nav - 1, 'ตั้งแต่เริ่ม'], [0, 'NAV', r.nav.toFixed(4)]]); return; }
    var b = homeRows()[0], full = !range || d3.utcDay.offset(L.d, -range) < F.d, list = [];
    if (P) list.push([L.nav / P.nav - 1, 'วันล่าสุด']);
    list.push([L.nav / b.nav - 1, full ? 'ตั้งแต่เริ่ม' : RN[range]]);
    setDeltas($('h-chg'), list);
  }
  function drawHomeChart() {
    if (!L) return;
    var hr = homeRows();
    lineChart($('c-nav'), hr.map(function (r) { return { d: r.d, date: r.date, v: r.nav, nav: r.nav, total: r.total }; }), { h: 340, base: hr[0].nav, ref: HWM, fmt: function (v) { return v.toFixed(4); }, label: 'กราฟ NAV ต่อหน่วยรายวัน', onScrub: homeHead });
  }
  function buildHome() {
    if (L && !ready) { ready = true; $('b-1y').hidden = !((L.d - F.d) / 864e5 > 100); }   // decided once per opening: the lens copies this row
    if (!L) { $('h-total').textContent = 'ยังไม่มีข้อมูล'; return; }
    homeHead(null);
    $('k-nav').textContent = L.nav.toFixed(4);
    $('k-units').textContent = f0(L.units);
    $('k-hwm').textContent = HWM != null ? HWM.toFixed(4) : '—';

    var sp = $('h-split'), hb = $('h-holders'); sp.innerHTML = ''; hb.innerHTML = '';
    ['พี่', 'น้อง'].forEach(function (who) {
      var h = BY[who]; if (!h) return;
      var seg = el('i', null, who === 'พี่' ? 'C ' + pc0(h.share) : pc0(h.share) + ' N'); seg.style.width = (h.share * 100) + '%'; if (who === 'น้อง') seg.style.setProperty('--o', '100% 50%'); sp.appendChild(seg);
      var base = netIn(who), gain = h.value - base, bud = D.budget ? D.budget[who === 'พี่' ? 'p' : 'n'] : null;
      var row = el('button', 'row'); row.type = 'button'; row.setAttribute('aria-label', 'ดูรายละเอียดของ ' + nm(who));
      var l = el('div'), r = el('div', 'r');
      l.appendChild(el('div', 'nm', who === 'พี่' ? 'ผู้จัดการ' : 'ผู้ร่วมลงทุน'));
      if (bud) l.appendChild(el('div', 'sub', waiting() ? 'รอยอด 31 ธ.ค.' : frozen() && !(bud.remain > 0) ? 'ปีนี้งดถอน' : 'ถอนได้ ' + baht0(bud.remain)));
      add(r, el('div', 'val', baht0(h.value)), add(el('div', 'g ' + tone(gain)), el('span', null, sgnBaht(gain)), document.createTextNode(sgn(base ? gain / base : 0, pc))));
      add(row, el('span', 'avatar' + (who === 'น้อง' ? ' n' : ''), nm(who)), l, r);
      row.addEventListener('click', function () { who_ = who; show('mine'); });
      hb.appendChild(row);
    });

    var al = $('a-list'), TG = (D.buckets || []).length === 3 ? D.buckets.map(function (b) { return b.target; }) : [.65, .30, .05], A = [{ n: 'บิตคอยน์', v: L.btc, t: TG[0] }, { n: 'ยืดหยุ่น', v: L.flex, t: TG[1] }, { n: 'เงินสด', v: L.cash, t: TG[2] }];
    al.innerHTML = '';
    var bars = el('div', 'bars');
    [['ตอนนี้', 'stack', function (a) { return a.v / L.total; }], ['เป้าหมาย', 'stack t', function (a) { return a.t; }]].forEach(function (b) {
      var s = el('div', b[1]); A.forEach(function (a, i) { var f = el('i'); f.style.flex = b[2](a) + ' 1 0'; f.style.background = SW[i]; s.appendChild(f); });
      add(bars, el('span', null, b[0]), s);
    });
    al.appendChild(bars);
    A.forEach(function (a, i) {
      var d = el('div', 'al'), n = el('span', 'n'), sq = el('span', 'sw'); sq.style.background = SW[i];
      add(n, sq, document.createTextNode(a.n));
      add(d, n, el('span', 't', 'เป้า ' + pc0(a.t)), el('span', 'p', p1(a.v / L.total))); al.appendChild(d);
    });
    $('a-note').textContent = L.date < '2028-10-15' ? 'ช่วงเปลี่ยนผ่านถึง 15 ต.ค. 2571 ไม่ขายบิตคอยน์ เงินใหม่เติมกระเป๋าที่ยังขาด' : 'กระเป๋าที่หลุดกรอบปรับด้วยเงินใหม่ก่อน';
  }
  document.querySelectorAll('.range button').forEach(function (b) {
    b.addEventListener('click', function () {
      range = Number(b.getAttribute('data-days'));
      document.querySelectorAll('.range button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      homeHead(null); drawHomeChart(); if ($('c-nav')._play) $('c-nav')._play();
    });
  });

  /* ---------- ของฉัน ---------- */
  var who_ = 'น้อง', allTx = false;
  function kvRow(box, k, v, cls) { box.appendChild(add(el('div'), el('span', null, k), el('span', cls == null ? 'num' : cls, v))); }
  function mineHead(r) {
    var h = BY[who_], v = r ? r.v : h.value, base = r ? r.put : netIn(who_), g = v - base, add_ = r && ADDS[who_] && ADDS[who_][r.date];
    $('m-hero').classList.toggle('scrub', !!r);
    $('m-label').textContent = r ? thDate(r.date) : 'มูลค่าของ ' + nm(who_);
    setBig($('m-total'), v);
    setDeltas($('m-deltas'), [[base ? g / base : 0, 'จากเงินที่ใส่'], add_ ? [0, 'ใส่เงิน', baht0(add_)] : [0, g >= 0 ? 'กำไร' : 'ขาดทุน', baht0(Math.abs(g))]]);
  }
  function item(box, title, val, text) {
    var d = el('div'), l = el('div', 'ln'); add(l, el('b', null, title), el('span', 'rv-v', val)); d.appendChild(l);
    if (text) d.appendChild(el('p', null, text)); box.appendChild(d); return d;
  }
  function gauge(part) { var g = el('div', 'gauge'), f = el('i'); f.style.width = Math.max(0, Math.min(1, part)) * 100 + '%'; g.appendChild(f); return g; }
  function rng(d) { return '1–7 ' + TH_M[d.getMonth()] + ' ' + (d.getFullYear() + 543); }
  /* clause 5.6: a year has no common-pool budget when the portfolio on 31 Dec before it is below 350,000 plus net money put in */
  function hold() { return D.budget ? D.budget.hold : ''; }
  function frozen() { return hold() === 'งดถอน'; }
  function waiting() { return /^⚠/.test(hold()); }   // early on 1 Jan, before the 31 Dec NAV is written
  /* the next withdrawal round that can still be asked for: common-pool withdrawals need 30 days' notice */
  function nextRound() {
    var w = nextWindow(), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), missed = null, s = w.start, open = w.open;
    function by(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 30); }
    function later(d) { return new Date(d.getFullYear(), d.getMonth() + 3, 1); }
    if (open) s = later(s);
    if (frozen()) { open = false; while (s.getFullYear() === now.getFullYear()) s = later(s); }
    if (by(s) < today) { missed = s; s = later(s); }
    return { open: open && !waiting(), start: s, by: by(s), missed: missed, test: waiting() || s.getFullYear() > now.getFullYear() };
  }
  function buildMine() {
    var isC = who_ === 'พี่', view = $('v-mine');
    document.querySelectorAll('.seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-who') === who_)); });
    document.querySelector('.seg').classList.toggle('is-n', !isC); view.classList.toggle('is-n', !isC);
    view.querySelectorAll('[data-for]').forEach(function (x) { x.hidden = x.getAttribute('data-for') !== (isC ? 'c' : 'n'); });
    $('m-who3').textContent = nm(who_);
    var h = BY[who_]; if (!h || !L) return;
    $('m-av').textContent = nm(who_); $('m-av').className = 'avatar' + (isC ? '' : ' n');
    $('m-role').textContent = isC ? 'ผู้จัดการ' : 'ผู้ร่วมลงทุน'; $('m-share').textContent = 'ถือ ' + pc0(h.share); $('m-share').appendChild(el('span', null, ' ของกองกลาง'));
    var rows = SER[who_] || [];
    mineHead(null);
    lineChart($('c-mine'), rows, { h: 300, base: netIn(who_), fmt: baht0, label: 'มูลค่าของ ' + nm(who_) + ' รายวัน', onScrub: mineHead,
      adds: ADDS[who_], invested: isC ? null : function (r) { return r.put; } });
    var nAdds = Object.keys(ADDS[who_] || {}).length; $('m-key').hidden = !nAdds || nAdds > 12;

    var more = d3.sum(Object.keys(ADDS[who_] || {}), function (k) { return ADDS[who_][k]; }), st = $('m-stats'); st.innerHTML = '';
    (isC ? [['เงินใส่สุทธิ', baht0(netIn(who_))], ['ใส่เพิ่มแล้ว', baht0(more)], ['หน่วยส่วนเกิน', f2(h.excess)]]
      : [['เงินใส่สุทธิ', baht0(netIn(who_))], ['หน่วยกองกลาง', f2(h.core)], h.excess ? ['หน่วยส่วนเกิน', f2(h.excess)] : ['NAV ต่อหน่วย', L.nav.toFixed(4)]])
      .forEach(function (q) { st.appendChild(add(el('div'), el('span', 'k', q[0]), el('span', 'v', q[1]))); });

    var gainU = HWM != null ? Math.max(0, L.nav - HWM) : 0, nUnits = BY['น้อง'] ? BY['น้อง'].units : 0, fee = 0.1 * gainU * nUnits;
    var profit = gainU * L.units, divT = profit > 0 ? Math.min(0.2 * profit, 0.05 * L.total) : 0, div = divT * h.units / L.units;
    var up = HWM != null && L.nav < HWM ? HWM / L.nav - 1 : 0, R = nextRound();
    var B = D.budget ? D.budget[isC ? 'p' : 'n'] : null;
    view.querySelectorAll('.m-hold').forEach(function (x) { x.textContent = waiting() ? 'รอยอด 31 ธ.ค.' : hold(); x.className = 'status m-hold ' + (hold() === 'ถอนได้ตามงบ' ? 'up' : 'down'); });
    var yNow = new Date().getFullYear() + 543, need = BASE + NET, short = Math.max(0, need - L.total);

    if (isC) {
      var td = $('m-todo'), bk = (D.buckets || []).map(function (b, i) { return { n: b.bucket.replace(/^\d+\.\s*/, ''), g: b.gap, i: i }; }).filter(function (b) { return b.g > 0; }), sum = d3.sum(bk, function (b) { return b.g; }), mxg = d3.max(bk, function (b) { return b.g; });
      td.innerHTML = '';
      var a = item(td, 'เงินใหม่ที่ต้องเติม', baht0(sum), sum > 0 ? 'ให้ทุกกระเป๋าถึงเป้าโดยไม่ขายบิตคอยน์' : 'ทุกกระเป๋าถึงเป้าแล้ว');
      if (bk.length) { var nd = el('div', 'need'); bk.forEach(function (b) { var bar = el('i'), wr = el('div'); bar.style.width = b.g / mxg * 100 + '%'; bar.style.background = SW[b.i]; wr.appendChild(bar); add(nd, el('span', null, b.n), wr, el('span', 'num', f0(b.g))); }); a.appendChild(nd); }
      var f = item(td, 'ค่าบริหารที่จะได้รับ', '≈ ' + baht0(fee), up ? 'NAV ต้องขึ้นอีก ' + p1(up) + ' ให้ถึง HWM ก่อน จึงเริ่มได้ 10% ของกำไร N' : 'ถ้าปิดปีวันนี้ 10% ของกำไร N ส่วนที่เกิน HWM รับเป็นหน่วย');
      if (up) add(f, gauge(L.nav / HWM), add(el('div', 'ends'), el('span', 'num', 'NAV ' + L.nav.toFixed(4)), el('span', 'num', 'HWM ' + HWM.toFixed(4))));
      var cb = $('m-cbud'); cb.innerHTML = '';
      if (B) {
        kvRow(cb, 'ยังถอนได้โดยไม่เสียค่าปรับ', f2(B.remain)); kvRow(cb, 'งบ 5% ของกองกลางต้นปี', f2(B.budget)); kvRow(cb, 'ส่วนเกิน ถอนได้โดยไม่ใช้งบ', f2(B.excess));
        kvRow(cb, 'ใช้งบไปแล้ว', f2(B.used)); kvRow(cb, 'ค่าปรับที่หักแล้วปีนี้', f2(B.penalty)); kvRow(cb, 'ถอนฉุกเฉินเกินงบ ยกไปปีหน้า', f2(B.carry));
      }
      kvRow(cb, frozen() ? 'รอบแรกที่อาจถอนได้' : 'รอบถอนที่ยังแจ้งทัน', rng(R.start), '');
      if (R.test) kvRow(cb, 'พอร์ต 31 ธ.ค. ต้องถึงเกณฑ์', f0(need)); if (R.test && short) kvRow(cb, 'ตอนนี้ยังขาดอีก', f0(short), 'num down'); kvRow(cb, 'ปันผลถ้าปิดปีวันนี้', '≈ ' + baht0(div));
    } else {
      var box = $('m-budget'); box.innerHTML = '';
      if (B) {
        var cap = B.budget + B.excess;
        add(box, el('div', 'gauge-v', waiting() ? '—' : baht0(B.remain)), gauge(cap > 0 ? B.remain / cap : 0), add(el('div', 'ends'), el('span', null, 'ใช้ไปแล้ว ' + baht0(B.used)), el('span', null, 'งบปีนี้ ' + baht0(cap))));
        var ex = el('p', 'note'); ex.style.marginTop = '14px';
        ex.textContent = waiting() ? 'รอบันทึกมูลค่าพอร์ตวันที่ 31 ธ.ค. เช้าวันที่ 1 ม.ค. ก่อน จึงรู้ว่าปีนี้ถอนได้หรือไม่' : frozen() ? 'ปีนี้งดถอนจากกองกลาง เพราะมูลค่าพอร์ตวันที่ 31 ธ.ค. ' + (yNow - 1) + ' ต่ำกว่าเกณฑ์ ' + baht0(D.budget.threshold) + ' ตามสัญญาข้อ 5.6 ยกเว้นเหตุฉุกเฉิน' : 'ถอนในงบนี้ไม่เสียค่าปรับ ถอนเกินงบคิดค่าปรับ 3% เป็นการโอนหน่วยให้ C' + (B.penalty ? ' ปีนี้หักค่าปรับแล้ว ' + baht0(B.penalty) : '') + (B.carry ? ' ยอดถอนฉุกเฉินที่ยกไปหักงบปีหน้า ' + baht0(B.carry) : ''); box.appendChild(ex);
      }
      var wh = $('m-when'); wh.innerHTML = '';
      add(wh, frozen() ? el('div', 'when txt', 'งดถอนปี ' + yNow) : add(el('div', 'when', '1–7 ' + TH_M[R.start.getMonth()] + ' '), el('small', null, String(R.start.getFullYear() + 543))));
      var l2 = el('div', 'list'); l2.style.marginTop = '14px'; wh.appendChild(l2);
      if (frozen()) item(l2, 'รอบแรกที่อาจถอนได้', rng(R.start), 'ต้องแจ้ง C ภายใน ' + thLocal(R.by));
      else item(l2, 'แจ้ง C ภายใน', thLocal(R.by), R.open ? 'รอบนี้เปิดอยู่ถึงวันที่ 7 สำหรับคนที่แจ้งไว้แล้ว' : R.missed ? 'รอบ ' + rng(R.missed) + ' เลยกำหนดแจ้ง 30 วันไปแล้ว' : 'การถอนจากกองกลางต้องแจ้งล่วงหน้า 30 วัน');
      if (R.test) {
        var y1 = R.start.getFullYear() + 543, tw = item(l2, short ? 'ปี ' + y1 + ' อาจงดถอน' : 'ปี ' + y1 + ' ถอนได้ตามงบ', short ? 'ขาดอีก ' + baht0(short) : 'ถึงเกณฑ์แล้ว', 'พอร์ตวันที่ 31 ธ.ค. ' + (y1 - 1) + ' ต้องถึง ' + baht0(need) + ' ถ้าไม่ถึง งบถอนทั้งปีเป็นศูนย์ ตามสัญญาข้อ 5.6');
        if (short) tw.appendChild(gauge(L.total / need));
      }
      item(l2, 'มีเรื่องฉุกเฉิน', 'แจ้งก่อน 7 วัน', 'ถอนได้ทุกเวลา ไม่คิดค่าปรับ แต่ส่วนที่เกินงบยกไปหักงบปีถัดไป');
      var yr = $('m-year'); yr.innerHTML = '';
      item(yr, 'ค่าบริหารที่ N จ่าย', '≈ ' + baht0(fee), up ? 'ยังไม่ต้องจ่าย เพราะ NAV อยู่ต่ำกว่า HWM ' + HWM.toFixed(2) + ' คิดจริงวันที่ 31 ธ.ค.' : '10% ของกำไรส่วนที่ NAV เกิน HWM ' + (HWM != null ? HWM.toFixed(2) : '') + ' จ่ายเป็นหน่วยให้ C คิดจริงวันที่ 31 ธ.ค.');
      item(yr, 'ปันผลที่ N ได้', '≈ ' + baht0(div), 'คิดจริงจาก NAV วันที่ 31 ธ.ค. ถ้าไม่ขอรับเป็นเงิน จะลงทุนต่อในพอร์ต');
    }

    var tb = $('m-tx'); tb.innerHTML = '';
    var mineTx = TX.filter(function (t) { return t.who === who_; }).reverse(), shown = allTx ? mineTx : mineTx.slice(0, 8);
    shown.forEach(function (t) {
      var r = el('div'), a = el('div', 'ln'), b = el('p', 'ln');
      add(a, el('b', null, t.type), el('span', 'rv-v', baht0(t.amount)));
      add(b, el('span', null, thDate(t.date)), el('span', 'num', (t.units > 0 ? '+' : '') + f2(t.units) + ' หน่วย ที่ ' + t.nav.toFixed(4)));
      tb.appendChild(add(r, a, b));
    });
    if (!tb.children.length) tb.appendChild(el('p', 'note', 'ยังไม่มีรายการ'));
    if (shown.length < mineTx.length) { var mb = el('button', 'more', 'ดูทั้งหมด ' + mineTx.length + ' รายการ'); mb.type = 'button'; mb.addEventListener('click', function () { allTx = true; buildMine(); }); tb.appendChild(mb); }
  }
  document.querySelectorAll('.seg button').forEach(function (b) { b.addEventListener('click', function () { who_ = b.getAttribute('data-who'); allTx = false; buildMine(); if ($('c-mine')._play) $('c-mine')._play(); }); });

  /* ---------- รายงานกองทุน ---------- */
  function navAtOrBefore(d) { var r = null; NAV.forEach(function (x) { if (x.d <= d) r = x; }); return r; }
  function table(box, head, rows, foot) {
    box.innerHTML = '';
    var th = el('thead'), hr = el('tr'); head.forEach(function (h) { hr.appendChild(el('th', null, h)); }); th.appendChild(hr); box.appendChild(th);
    var tb = el('tbody'); rows.forEach(function (cells) { var tr = el('tr'); cells.forEach(function (c) { tr.appendChild(typeof c === 'string' ? el('td', null, c) : c); }); tb.appendChild(tr); }); box.appendChild(tb);
    if (foot) { var tf = el('tfoot'), fr = el('tr'); foot.forEach(function (c) { fr.appendChild(el('td', null, c)); }); tf.appendChild(fr); box.appendChild(tf); }
  }
  function buildReport() {
    if (!L) return;
    // returns as bars from one shared zero line, so gains and losses compare at a glance
    var age = (L.d - F.d) / 864e5;
    var R = [['1 วัน', 1], ['1 สัปดาห์', 7], ['1 เดือน', 30], ['3 เดือน', 91], ['1 ปี', 365], ['ตั้งแต่ต้นปี', 'ytd'], ['ตั้งแต่จัดตั้ง', 'inc'], ['เฉลี่ยต่อปี', 'pa']].filter(function (p) { return (p[1] !== 365 && p[1] !== 'pa') || age >= 365; }).map(function (p) {
      var base = null;
      if (p[1] === 'pa') return { k: p[0], v: Math.pow(L.nav / F.nav, 365.25 / age) - 1 };
      if (p[1] === 'inc') base = F;
      else if (p[1] === 'ytd') base = navAtOrBefore(new Date(Date.UTC(L.d.getUTCFullYear() - 1, 11, 31))) || F;
      else { var b = navAtOrBefore(d3.utcDay.offset(L.d, -p[1])); base = (b && (L.d - F.d) / 864e5 >= p[1]) ? b : null; }
      return { k: p[0], v: base ? L.nav / base.nav - 1 : null };
    });
    var mx = Math.max(0, d3.max(R, function (r) { return r.v || 0; })), mn = Math.min(0, d3.min(R, function (r) { return r.v || 0; })), span = (mx - mn) || 1, z = -mn / span * 100;
    var perf = $('r-perf'); perf.innerHTML = '';
    R.forEach(function (r) {
      var d = el('div', 'pf'), b = el('div', 'b'); b.style.setProperty('--z', z + '%');
      if (r.v) { var i = el('i'), w = Math.abs(r.v) / span * 100; i.style.width = w + '%'; i.style.left = (r.v > 0 ? z : z - w) + '%'; i.style.background = r.v > 0 ? 'var(--up)' : 'var(--down)'; i.style.setProperty('--o', r.v > 0 ? '0 50%' : '100% 50%'); b.appendChild(i); }
      perf.appendChild(add(d, el('span', 'k', r.k), b, el('span', 'v ' + (r.v == null ? 'muted' : tone(r.v)), r.v == null ? '—' : sgn(r.v, pc))));
    });

    var peak = 0, mdd = 0, hi = F, lo = F;
    NAV.forEach(function (r) { if (r.nav > peak) peak = r.nav; mdd = Math.min(mdd, r.nav / peak - 1); if (r.nav > hi.nav) hi = r; if (r.nav < lo.nav) lo = r; });
    var rk = $('r-risk'), at = hi.nav > lo.nav ? (L.nav - lo.nav) / (hi.nav - lo.nav) * 100 : 100; rk.innerHTML = '';
    var band = el('div', 'band'), bf = el('i'), bn = el('b', null, L.nav.toFixed(4)); bf.style.width = Math.max(2, at) + '%'; bn.style.left = Math.max(9, Math.min(91, at)) + '%'; add(band, bf, bn);
    var bx = el('div', 'band-x');
    [['ต่ำสุด ', lo], ['สูงสุด ', hi]].forEach(function (q) { var s = el('span', null, q[0] + thDay(q[1].d)); s.appendChild(el('span', 'num', q[1].nav.toFixed(4))); bx.appendChild(s); });
    var kr = el('div', 'kv'); add(rk, band, bx, kr);
    kvRow(kr, 'ลดลงจากจุดสูงสุดมากสุด', sgn(mdd, p2), 'num ' + tone(mdd));

    var fa = $('r-facts'); fa.innerHTML = '';
    kvRow(fa, 'วันเริ่มกองทุน', thDate(F.date), '');
    kvRow(fa, 'ทรัพย์สินสุทธิ (บาท)', f2(L.total));
    kvRow(fa, 'NAV เริ่มต้น', F.nav.toFixed(4));
    kvRow(fa, 'HWM', HWM != null ? HWM.toFixed(4) : '—');
    kvRow(fa, 'ค่าบริหาร', '10% ของกำไรเหนือ HWM', '');
    kvRow(fa, 'ปันผล', '20% ของกำไร ไม่เกิน 5% ของพอร์ต', '');
    kvRow(fa, 'ค่าใช้จ่ายพอร์ตปีนี้ (บาท)', f2(D.costs || 0));
    kvRow(fa, 'บันทึก NAV', '07:00 น. ทุกวัน', '');
    kvRow(fa, 'ราคาซื้อขายหน่วย', 'NAV ปิดวันก่อนหน้า', '');

    var gapSum = 0;
    var arows = (D.buckets || []).map(function (b, i) {
      var n = el('td'), sq = el('span', 'sw'); sq.style.background = SW[i] || SW[2]; add(n, sq, document.createTextNode(b.bucket.replace(/^\d+\.\s*/, '')));
      gapSum += b.gap;
      return [n, f0(b.value), p1(b.pct), pc0(b.target), b.gap > 0 ? f0(b.gap) : '—'];
    });
    table($('r-alloc'), ['กระเป๋า', 'มูลค่า', 'ตอนนี้', 'เป้า', 'ต้องเติม'], arows, ['รวม', f0(L.total), '100%', '100%', f0(gapSum)]);

    var tc = 0, te = 0, tu = 0;
    var hrows = ['พี่', 'น้อง'].filter(function (w) { return BY[w]; }).map(function (w) {
      var h = BY[w]; tc += h.core; te += h.excess; tu += h.units;
      return [nm(w), f2(h.core), f2(h.excess), f2(h.units), pc0(h.share)];
    });
    table($('r-hold'), ['', 'กองกลาง', 'ส่วนเกิน', 'รวม', 'สิทธิโหวต'], hrows, ['รวม', f2(tc), f2(te), f2(tu), '100%']);

    var an = $('r-annual'); an.innerHTML = '';
    if (!(D.annual || []).length) {
      an.appendChild(add(el('div', 'card list'), add(el('div'), el('b', null, 'สรุปปีแรกขึ้นเช้า 1 ม.ค. ' + (L.d.getUTCFullYear() + 544)),
        el('p', null, 'หลังระบบบันทึก NAV วันที่ 31 ธ.ค. จะแสดง NAV สิ้นปี ค่าบริหาร ปันผล และ HWM ใหม่'))));
    } else {
      var w = el('div', 'card tblw'), t3 = el('table', 'tbl');
      table(t3, ['ปี', 'NAV สิ้นปี', 'ค่าบริหาร', 'ปันผลรวม', 'HWM ใหม่'], D.annual.map(function (a) { return [String(Number(a.year) + 543), a.navEnd.toFixed(4), f0(a.fee), f0(a.divTotal), a.hwmNew.toFixed(4)]; }));
      w.appendChild(t3); an.appendChild(w);
    }
  }

  /* ---------- navigation ---------- */
  var current = 'home';
  function show(v, still) {
    current = v;
    ['home', 'mine', 'report'].forEach(function (k) { $('v-' + k).hidden = k !== v; });
    document.querySelectorAll('.tab').forEach(function (t) { if (t.getAttribute('data-view') === v) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
    if (!still) window.scrollTo(0, 0);
    if (v === 'home') drawHomeChart();
    if (v === 'mine') buildMine();
    if (v === 'report') buildReport();
  }
  document.querySelectorAll('.tab').forEach(function (t) { t.addEventListener('click', function () { show(t.getAttribute('data-view')); }); });

  var rt, lastW = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth === lastW) return; lastW = window.innerWidth; clearTimeout(rt); rt = setTimeout(function () { if (L) show(current, true); }, 150); });

  function sig(d) { var c = {}; Object.keys(d).forEach(function (k) { if (k !== 'generated') c[k] = d[k]; }); return JSON.stringify(c); }
  var last = '';
  /* take in figures. The first call draws the app; later ones redraw only when something really changed. Returns true if it did */
  function set(d) {
    var s = sig(d), changed = s !== last; last = s;
    ingest(d); buildAsOf(); buildNotice();
    if (!changed) return false;
    buildHome();
    show(current, true);
    return true;
  }
  return { set: set, net: function (off, at) { net.off = off; net.at = at || net.at; buildNotice(); }, notice: buildNotice };
})();
