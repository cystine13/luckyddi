/* Lucky Ddi — all daily content is computed in the browser from the date. */
(function () {
  var D = window.LD || {};
  var SIGNS = D.signs || [], LNY = D.lny || {}, LOT = D.lotteries || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var now = new Date();
  var dkey = now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate();
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var todayText = MONTHS[now.getMonth()] + ' ' + now.getDate() + ', ' + now.getFullYear();
  $$('[data-today]').forEach(function (el) { el.textContent = todayText; });

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function cryptoRng() { return function () { var u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] / 4294967296; }; }
  function pickSet(r, n, max) { var s = []; while (s.length < n) { var x = 1 + Math.floor(r() * max); if (s.indexOf(x) < 0) s.push(x); } return s.sort(function (a, b) { return a - b; }); }
  function draw(r, lot) { return { main: pickSet(r, lot.main[0], lot.main[1]), extra: pickSet(r, lot.extra[0], lot.extra[1]) }; }
  function ballsHTML(d) {
    return d.main.map(function (n) { return '<span class="ball">' + n + '</span>'; }).join('') +
      d.extra.map(function (n) { return '<span class="ball xb">' + n + '</span>'; }).join('');
  }

  // Zodiac animal for a birth date, using Lunar New Year as the boundary.
  function signFor(y, m, d) {
    var yy = y, b = LNY[y];
    if (m && d && b && (m < b[0] || (m === b[0] && d < b[1]))) yy = y - 1;
    return { index: ((yy - 4) % 12 + 12) % 12, zodiacYear: yy, boundary: b };
  }

  function fortune(i) {
    var r = rng(hash(dkey + '|' + i)), F = D.f;
    var p = function (a) { return a[Math.floor(r() * a.length)]; };
    return { msg: p(F.A) + ' ' + p(F.B) + ' ' + p(F.C), star: 2 + Math.floor(r() * 4), col: p(F.colors), dir: p(F.dirs), tm: p(F.times), seed: hash(dkey + '|n|' + i) };
  }

  function lotTabs(box, getDraw) {
    var tabs = $('.tabs', box), out = $('.balls', box), odds = $('.odds', box);
    if (!tabs) return;
    var cur = store.get('ld-lottery') || LOT[0].id;
    box._get = getDraw;
    if (box._show) { box._show(cur); return box._show; }
    function show(id) {
      getDraw = box._get;
      var lot = LOT.filter(function (l) { return l.id === id; })[0] || LOT[0];
      cur = lot.id; store.set('ld-lottery', cur);
      $$('button', tabs).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.id === cur); });
      out.innerHTML = ballsHTML(getDraw(lot));
      if (odds) odds.textContent = lot.name + ': ' + lot.main[0] + ' numbers from 1-' + lot.main[1] + ' plus ' + lot.extra[0] + ' ' + lot.extraName + ' from 1-' + lot.extra[1] + '. Jackpot odds ' + lot.odds + '.';
    }
    tabs.innerHTML = LOT.map(function (l) { return '<button type="button" role="tab" data-id="' + l.id + '">' + l.name + '</button>'; }).join('');
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(b.dataset.id); });
    box._show = show;
    show(cur);
    return show;
  }

  function toast(t) {
    var el = $('#toast'); if (!el) return;
    el.textContent = t; el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('on'); }, 1800);
  }

  // Daily fortune card (sign pages and home)
  function renderFortune(card, i) {
    var s = SIGNS[i], f = fortune(i);
    card.hidden = false;
    $('[data-f=title]', card).textContent = s.name + ' · Today\'s Fortune';
    $('[data-f=char]', card).innerHTML = '<svg class="char" viewBox="0 0 120 120" width="64" height="64">' + s.char + '</svg>';
    $('[data-f=msg]', card).textContent = f.msg;
    var st = $('[data-f=stars]', card);
    st.textContent = '★★★★★'.slice(0, f.star) + '☆☆☆☆☆'.slice(0, 5 - f.star);
    st.setAttribute('aria-label', 'Luck score ' + f.star + ' out of 5');
    $('[data-f=col]', card).textContent = f.col;
    $('[data-f=dir]', card).textContent = f.dir;
    $('[data-f=tm]', card).textContent = f.tm;
    var link = $('[data-f=link]', card); if (link) link.href = link.dataset.base + s.slug + '/' + (D.preview ? 'index.html' : '');
    lotTabs($('.lucky', card), function (lot) { return draw(rng(f.seed + hash(lot.id)), lot); });
    var share = $('[data-f=share]', card);
    if (share) share.onclick = function () {
      var t = 'My ' + s.name + ' fortune for ' + todayText + ' ' + st.textContent + '\n' + f.msg + '\nLucky color: ' + f.col + ' · ' + f.tm + '\n' + location.href;
      if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Copied! Paste it anywhere to share.'); }, function () { toast('Could not copy. Try a screenshot.'); });
    };
  }

  $$('[data-fortune]').forEach(function (card) {
    var v = card.dataset.fortune;
    if (v === 'auto') {
      var saved = store.get('ld-sign');
      if (saved !== null && SIGNS[+saved]) renderFortune(card, +saved);
    } else {
      var i = SIGNS.map(function (s) { return s.slug; }).indexOf(v);
      if (i >= 0) { store.set('ld-sign', i); renderFortune(card, i); }
    }
  });

  // Quick year finder on home + full calculator
  function resultHTML(y, m, d) {
    var r = signFor(y, m, d), s = SIGNS[r.index], base = D.base || '';
    var note = '';
    if (r.boundary) {
      var bd = MONTHS[r.boundary[0] - 1] + ' ' + r.boundary[1] + ', ' + y;
      note = m && d ? (r.zodiacYear < y ? 'You were born before Lunar New Year (' + bd + '), so you belong to the previous year\'s animal.' : 'Lunar New Year ' + y + ' fell on ' + bd + '.')
        : 'If you were born before ' + bd + ', you belong to the ' + SIGNS[(r.index + 11) % 12].name + ' instead. Add your birthday for an exact answer.';
    }
    return '<div class="res"><svg class="char" viewBox="0 0 120 120" width="88" height="88" aria-hidden="true">' + s.char + '</svg><div><p class="res-k">Your Korean zodiac animal</p><p class="res-n">' + s.name + ' <span class="tag" lang="zh">' + s.hanja + '</span> <span lang="ko">' + s.ko + '</span></p><p class="res-note">' + note + '</p><a class="btn" href="' + base + 'korean-zodiac/' + s.slug + '/' + (D.preview ? 'index.html' : '') + '">See today\'s ' + s.name + ' fortune</a></div></div>';
  }
  $$('form[data-finder]').forEach(function (f) {
    var out = $('.finder-out', f.parentNode);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var y = +$('[name=y]', f).value, m = $('[name=m]', f) ? +$('[name=m]', f).value : 0, d = $('[name=d]', f) ? +$('[name=d]', f).value : 0;
      if (!(y >= 1920 && y <= 2045)) { out.innerHTML = '<p class="err">Please enter a year between 1920 and 2045.</p>'; return; }
      if (m && (d < 1 || d > 31)) { out.innerHTML = '<p class="err">Please enter a day between 1 and 31.</p>'; return; }
      var r = signFor(y, m, d); store.set('ld-sign', r.index);
      out.innerHTML = resultHTML(y, m, d);
      var card = $('[data-fortune=auto]'); if (card) renderFortune(card, r.index);
    });
  });

  // Lottery pages: today's numbers for every sign + next draw countdown
  function tzParts(date, tz) {
    var o = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' })
      .formatToParts(date).forEach(function (x) { o[x.type] = x.value; });
    return o;
  }
  function zoned(y, m, d, hh, mm, tz) {
    var guess = Date.UTC(y, m - 1, d, hh, mm);
    for (var k = 0; k < 2; k++) {
      var p = tzParts(new Date(guess), tz);
      var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
      guess += Date.UTC(y, m - 1, d, hh, mm) - asUtc;
    }
    return guess;
  }
  function nextDraw(lot) {
    var now = Date.now(), wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    for (var i = 0; i < 9; i++) {
      var p = tzParts(new Date(now + i * 864e5), lot.tz);
      if (lot.days.indexOf(wd.indexOf(p.weekday)) < 0) continue;
      var t = zoned(+p.year, +p.month, +p.day, lot.hh, lot.mm, lot.tz);
      if (t > now) return t;
    }
    return null;
  }
  $$('[data-lotpage]').forEach(function (box) {
    var lot = LOT.filter(function (l) { return l.id === box.dataset.lotpage; })[0]; if (!lot) return;
    var mine = store.get('ld-sign');
    var rows = SIGNS.map(function (s, i) {
      var d = draw(rng(fortune(i).seed + hash(lot.id)), lot);
      return '<tr' + (s.slug === mine ? ' class="mine"' : '') + '><td><a href="' + box.dataset.base + s.slug + '/">' + s.name + '</a> <span lang="ko">' + s.ko + '</span></td><td class="balls sm">' + ballsHTML(d) + '</td></tr>';
    });
    var tb = $('tbody', box); if (tb) tb.innerHTML = rows.join('');
    var g = $('#lotgen', box.ownerDocument);
    if (g) {
      var cr = cryptoRng(), out = $('.balls', g);
      var go = function () { out.innerHTML = ballsHTML(draw(cr, lot)); };
      go(); $('#again', g).addEventListener('click', go);
    }
  });

  $$('[data-dreamnums]').forEach(function (box) {
    var key = box.dataset.dreamnums;
    var rows = LOT.map(function (lot) {
      var d = draw(rng(hash('dream:' + key + ':' + dkey) + hash(lot.id)), lot);
      return '<tr><td><a href="' + (box.dataset.link || '').replace('LOTSLUG', lot.slug) + '">' + lot.name + '</a></td><td class="balls sm">' + ballsHTML(d) + '</td></tr>';
    });
    var tb = $('tbody', box); if (tb) tb.innerHTML = rows.join('');
  });

  $$('[data-seollal]').forEach(function (box) {
    var p = box.dataset.seollal.split('-'), e = box.dataset.end.split('-');
    var start = new Date(+p[0], +p[1] - 1, +p[2]), end = new Date(+e[0], +e[1] - 1, +e[2]);
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var c = $('[data-gbcount]', box), h = $('.gb-h', box);
    if (today >= end) { box.style.display = 'none'; return; }
    if (today >= start) { if (h) h.textContent = 'Happy Year of the Goat!'; if (c) c.textContent = 'The Fire Goat year has begun. Read your 2027 forecast below.'; return; }
    var days = Math.round((start - today) / 864e5);
    if (c) c.innerHTML = '<b>' + days + '</b> ' + (days === 1 ? 'day' : 'days') + ' to the Korean New Year';
  });

  function lotById(id) { return LOT.filter(function (l) { return l.id === id; })[0]; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  $$('[data-timer]').forEach(function (box) {
    var lot = lotById(box.dataset.timer); if (!lot) return;
    var t = nextDraw(lot), held = 0, when = $('[data-when]', box);
    var setWhen = function () { if (t && when) when.textContent = new Date(t).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' · your local time'; };
    var u = function (k, v) { var el = $('[data-u=' + k + ']', box); if (el) el.textContent = pad(v); };
    setWhen();
    var tick = function () {
      if (!t) return;
      var s = Math.floor((t - Date.now()) / 1000);
      if (s <= 0) {
        if (!held) { held = Date.now(); box.classList.add('live'); if (when) when.textContent = 'The draw is happening now. The timer will switch to the next draw shortly.'; }
        u('d', 0); u('h', 0); u('m', 0); u('s', 0);
        if (Date.now() - held > 60000) { held = 0; box.classList.remove('live'); t = nextDraw(lot); setWhen(); }
        return;
      }
      u('d', Math.floor(s / 86400)); u('h', Math.floor(s % 86400 / 3600)); u('m', Math.floor(s % 3600 / 60)); u('s', s % 60);
    };
    tick(); setInterval(tick, 1000);
  });
  $$('[data-mini]').forEach(function (el) {
    var lot = lotById(el.dataset.mini); if (!lot) return;
    var f = function () { var t = nextDraw(lot); if (!t) return; var s = Math.floor((t - Date.now()) / 1000); el.textContent = 'Next draw in ' + Math.floor(s / 86400) + 'd ' + Math.floor(s % 86400 / 3600) + 'h ' + Math.floor(s % 3600 / 60) + 'm'; };
    f(); setInterval(f, 30000);
  });

  // Lucky number generator page
  var gen = $('#generator');
  if (gen) {
    var r = cryptoRng(), lotNow = null;
    var show = lotTabs(gen, function (lot) { lotNow = lot; return draw(r, lot); });
    $('#again', gen).addEventListener('click', function () { show(lotNow.id); });
  }
})();
