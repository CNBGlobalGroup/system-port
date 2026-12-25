/* Launcher and app in one page.
   #go=<key>  : opened from the home-screen icon -> the app
   #<key>     : opened from the shared link      -> how to add the icon
   The key never leaves the device except to ask the sheet for figures: browsers do not send what follows "#". */
(function () {
  'use strict';
  var hash = location.hash.slice(1), fromIcon = hash.indexOf('go=') === 0, id = fromIcon ? hash.slice(3) : hash;
  var valid = /^AKfyc[\w-]{20,}$/.test(id), root = document.documentElement;
  function $(k) { return document.getElementById(k); }

  // the page itself is kept on the phone, so it opens without a connection and refreshes itself in the background
  var reg = null;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (r) { reg = r; }).catch(function () {});

  if (!valid) { $('missing').hidden = false; return; }
  var target = 'https://script.google.com/macros/s/' + id + '/exec';

  if (!fromIcon) {
    // from now on this page's address is the "launch" address, so the saved icon opens the app directly
    try { history.replaceState(null, '', location.pathname + location.search + '#go=' + id); } catch (e) {}
    $('openLink').href = location.pathname + location.search + '#go=' + id;
    $('openLink').addEventListener('click', function () { setTimeout(function () { location.reload(); }, 0); });
    var ua = navigator.userAgent, isAndroid = /Android/.test(ua);
    var isIOS = !isAndroid && (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
    if (isIOS) $('android').hidden = true;
    if (isAndroid) $('ios').hidden = true;
    $('setup').hidden = false;
    return;
  }

  /* ---------- the app ---------- */
  var KEY = 'cnb-data:' + id.slice(-12), started = false, busy = null, lastOk = 0, tries = 0, timer = null;
  function good(d) { return !!(d && d.v === 2 && Array.isArray(d.nav) && d.nav.length && Array.isArray(d.holders) && d.holders.length === 2 && d.budget && Array.isArray(d.tx)); }
  function read() { try { var c = JSON.parse(localStorage.getItem(KEY)); return c && good(c.d) ? c : null; } catch (e) { return null; } }
  function keep(d) { var s = JSON.stringify({ at: Date.now(), d: d }); try { localStorage.setItem(KEY, s); } catch (e) { try { localStorage.removeItem(KEY); localStorage.setItem(KEY, s); } catch (x) {} } }
  function take(d) {
    if (!started) {
      window.CNB.set(d); started = true;
      root.classList.remove('waiting'); $('fail').hidden = true;
      window.CNBGLASS(); window.CNBFX();
      setTimeout(function () { $('splash').remove(); }, 60);
    } else if (window.CNB.set(d)) window.CNBFX.roll();
  }
  function ask() {
    if (busy) return; busy = true; clearTimeout(timer); $('asof').classList.add('busy');
    var ac = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ac) ac.abort(); }, 30000);
    fetch(target + '?api=2', { cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: ac ? ac.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) {
        if (!good(d)) throw new Error('data');
        tries = 0; lastOk = Date.now(); keep(d); window.CNB.net(false, lastOk); take(d);
      })
      .catch(function () {
        var c = read(); tries++;
        window.CNB.net(tries > 1 || navigator.onLine === false, c ? c.at : 0);
        if (!started && tries > 1) { $('fail').hidden = false; root.classList.add('failed'); }
        if (tries < 6) timer = setTimeout(ask, Math.min(60000, 1500 * Math.pow(2, tries)));
      })
      .then(function () { clearTimeout(to); busy = null; $('asof').classList.remove('busy'); });
  }
  var kept = read(); if (kept) { window.CNB.net(false, kept.at); take(kept.d); }
  ask();
  $('again').addEventListener('click', function () { $('fail').hidden = true; root.classList.remove('failed'); tries = 0; ask(); });
  $('spare').href = target;
  // back from the background: ask again, and look for a newer app
  function wake() { if (document.hidden) return; window.CNB.notice(); if (Date.now() - lastOk > 300000) { tries = 0; ask(); } if (reg) reg.update().catch(function () {}); }
  document.addEventListener('visibilitychange', wake); window.addEventListener('pageshow', wake); window.addEventListener('online', function () { tries = 0; ask(); });
  setInterval(function () { if (!document.hidden && Date.now() - lastOk > 1800000) ask(); }, 60000);
})();
