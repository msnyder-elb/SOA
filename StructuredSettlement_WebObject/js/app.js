// Structured settlement web object: scenario explorer + "how bad can it get?" prediction.
// All figures are the workbook's stored values (data/workbook_values.js); only averages and
// percentiles are taken over them, using the workbook's definitions (js/stats.js).
(function () {
  'use strict';

  var W = window.SOA_WORKBOOK, Stats = window.SOAStats, Relay = window.StorylineRelay;
  var NS = 'http://www.w3.org/2000/svg';
  // Chart colours, from the soa.org palette (validated for colour-blind separation on white)
  var C = { blue: '#00538e', red: '#c71d28', ink: '#0d1c27', mute: '#566068', zero: '#868d93', yellow: '#ffd84e' };
  var $ = function (id) { return document.getElementById(id); };
  var S = Stats.summarize(W.pv);
  var Y_MIN = -40, Y_MAX = 45; // $ millions, chart and estimate range
  var RMAX = Math.ceil(Math.max.apply(null, [].concat.apply([], W.rates)) * 50) / 50;

  var state = { sc: 18, guess: 0, submitted: false, tail: 10 };
  var rankOf = {};
  S.ranked.forEach(function (r, i) { rankOf[r.id] = i + 1; });

  var m2 = function (v) { return Math.round(v * 100) / 100; };          // round to cents of a million
  var money = function (dollars) { return fmtM(dollars / 1e6); };
  function fmtM(m) { return (m < 0 ? '\u2212' : '') + '$' + Math.abs(m).toFixed(2) + 'M'; }
  var pct = function (r) { return (r * 100).toFixed(1) + '%'; };

  function el(parent, tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function size(svg) {
    var b = svg.parentNode.getBoundingClientRect();
    svg.setAttribute('viewBox', '0 0 ' + b.width + ' ' + b.height);
    svg.innerHTML = '';
    return { w: b.width, h: b.height, fs: Math.max(13, parseFloat(getComputedStyle(document.body).fontSize) * 0.8) };
  }
  function tailSet() {
    var s = {};
    S.ranked.slice(100 - state.tail).forEach(function (r) { s[r.id] = 1; });
    return s;
  }

  // ---------------- rate paths ----------------
  var fanGeo = null;
  function drawFan() {
    var svg = $('fan'), d = size(svg), fs = d.fs;
    var L = fs * 2.6, R = 6, T = 6, B = fs * 1.6;
    var x = function (t) { return L + (t - 1) / 29 * (d.w - L - R); };
    var y = function (r) { return T + (1 - r / RMAX) * (d.h - T - B); };
    fanGeo = { x: x, y: y, L: L, R: R, w: d.w };
    for (var r = 0; r <= RMAX + 1e-9; r += 0.04) {
      el(svg, 'line', { x1: L, x2: d.w - R, y1: y(r), y2: y(r), stroke: 'var(--line)' });
      el(svg, 'text', { x: L - 5, y: y(r) + fs * 0.35, 'text-anchor': 'end', 'font-size': fs }, Math.round(r * 100) + '%');
    }
    [1, 10, 20, 30].forEach(function (t) {
      el(svg, 'text', { x: x(t), y: d.h - 2, 'text-anchor': t === 1 ? 'start' : t === 30 ? 'end' : 'middle', 'font-size': fs }, t === 1 ? 'Year 1' : t);
    });
    var tail = state.submitted ? tailSet() : {};
    var g = el(svg, 'g', { fill: 'none', 'stroke-linejoin': 'round' });
    var path = function (i) { return W.rates[i].map(function (r, k) { return (k ? 'L' : 'M') + x(k + 1).toFixed(1) + ' ' + y(r).toFixed(1); }).join(''); };
    W.rates.forEach(function (_, i) {
      if (tail[i + 1]) return;
      el(g, 'path', { d: path(i), stroke: C.blue, 'stroke-opacity': 0.16, 'stroke-width': 1 });
    });
    W.rates.forEach(function (_, i) {
      if (tail[i + 1]) el(g, 'path', { d: path(i), stroke: C.red, 'stroke-opacity': 0.7, 'stroke-width': 1.2 });
    });
    el(svg, 'line', { x1: x(1), x2: x(30), y1: y(0.045), y2: y(0.045), stroke: C.mute, 'stroke-dasharray': '3 4' });
    el(svg, 'text', { x: d.w - R, y: y(0.045) - 5, 'text-anchor': 'end', class: 'lbl halo', 'font-size': fs }, 'Level 4.5%');
    el(svg, 'path', { d: path(state.sc - 1), stroke: C.ink, 'stroke-width': 2.6, fill: 'none' });
  }
  $('fan').addEventListener('click', function (e) {
    if (!fanGeo) return;
    var b = e.currentTarget.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
    var t = Math.max(1, Math.min(30, Math.round(1 + (px - fanGeo.L) / (fanGeo.w - fanGeo.L - fanGeo.R) * 29)));
    var best = 0, bd = Infinity;
    W.rates.forEach(function (row, i) { var dd = Math.abs(fanGeo.y(row[t - 1]) - py); if (dd < bd) { bd = dd; best = i; } });
    setScenario(best + 1);
  });

  // ---------------- ranked results ----------------
  var rankGeo = null, dragging = false;
  function drawRank() {
    var svg = $('rank'), d = size(svg), fs = d.fs;
    var L = fs * 3.4, R = 6, T = fs * 0.6, B = fs * 1.6;
    var bw = (d.w - L - R) / 100;
    var y = function (m) { return T + (Y_MAX - m) / (Y_MAX - Y_MIN) * (d.h - T - B); };
    rankGeo = { y: y, T: T, B: B, h: d.h, L: L, bw: bw };
    [-40, -20, 0, 20, 40].forEach(function (m) {
      el(svg, 'line', { x1: L, x2: d.w - R, y1: y(m), y2: y(m), stroke: m === 0 ? C.zero : 'var(--line)' });
      el(svg, 'text', { x: L - 5, y: y(m) + fs * 0.35, 'text-anchor': 'end', 'font-size': fs }, (m < 0 ? '\u2212' : '') + '$' + Math.abs(m) + 'M');
    });
    el(svg, 'text', { x: L, y: d.h - 2, 'font-size': fs }, 'Best');
    el(svg, 'text', { x: d.w - R, y: d.h - 2, 'text-anchor': 'end', 'font-size': fs }, 'Worst');
    var tail = tailSet();
    S.ranked.forEach(function (r, i) {
      var m = r.pv / 1e6, top = y(Math.max(0, m)), hh = Math.max(1, Math.abs(y(m) - y(0)));
      var sel = r.id === state.sc;
      var bar = el(svg, 'rect', { x: L + i * bw + 0.5, y: top, width: Math.max(1, bw - 1), height: hh, rx: Math.min(2, bw / 3),
        fill: sel ? C.yellow : tail[r.id] ? C.red : C.blue, 'fill-opacity': tail[r.id] || sel ? 1 : 0.85 });
      if (sel) { bar.setAttribute('stroke', C.ink); bar.setAttribute('stroke-width', 1.5); }
    });
    var lab = function (txt, xx, yy, anchor, cls) { el(svg, 'text', { x: xx, y: yy, 'text-anchor': anchor, class: (cls || 'lbl') + ' halo', 'font-size': fs }, txt); };
    var ref = function (m, stroke, dash, width) { el(svg, 'line', { x1: L, x2: d.w - R, y1: y(m), y2: y(m), stroke: stroke, 'stroke-dasharray': dash || '', 'stroke-width': width || 1.5 }); };
    var lv = W.level / 1e6, md = S.median / 1e6;
    ref(lv, C.mute, '2 3'); ref(md, C.ink, '6 4', 1.2);
    lab('Level scenario ' + fmtM(m2(lv)), d.w - R - 4, y(lv) - 5, 'end');
    lab('Median ' + fmtM(m2(md)), d.w - R - 4, y(md) + fs + 2, 'end');
    el(svg, 'text', { x: L + 95 * bw, y: y(Y_MIN) - 4, 'text-anchor': 'middle', class: 'red halo', 'font-size': fs }, 'Worst ' + state.tail);
    if (state.submitted) {
      var tv = Stats.tailAverage(S.ranked, state.tail) / 1e6;
      ref(tv, C.red, '', 2.5);
      lab((state.tail === 10 ? 'CTE(90) ' : 'Worst ' + state.tail + ' average ') + fmtM(m2(tv)), L + 6, y(tv) + fs + 3, 'start', 'red');
    }
    // learner's estimate
    var gy = y(state.guess);
    el(svg, 'line', { x1: L, x2: d.w - R, y1: gy, y2: gy, stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '8 5' });
    if (!state.submitted) el(svg, 'circle', { cx: L + 12, cy: gy, r: 9, fill: C.yellow, stroke: C.ink, 'stroke-width': 2, style: 'cursor:ns-resize' });
    lab('Your estimate ' + fmtM(state.guess), L + 26, gy - 6, 'start');
  }
  function guessFromY(clientY) {
    var b = $('rank').getBoundingClientRect(), g = rankGeo;
    var m = Y_MAX - (clientY - b.top - g.T) / (g.h - g.T - g.B) * (Y_MAX - Y_MIN);
    return Math.max(Y_MIN, Math.min(Y_MAX, Math.round(m * 10) / 10));
  }
  var rankSvg = $('rank');
  rankSvg.addEventListener('pointerdown', function (e) {
    if (!rankGeo) return;
    var b = rankSvg.getBoundingClientRect();
    var nearLine = Math.abs(e.clientY - b.top - rankGeo.y(state.guess)) < 14;
    if (!state.submitted && nearLine) {
      dragging = true; rankSvg.setPointerCapture(e.pointerId); e.preventDefault();
      return;
    }
    var i = Math.floor((e.clientX - b.left - rankGeo.L) / rankGeo.bw);
    if (i >= 0 && i < 100) setScenario(S.ranked[i].id);
  });
  rankSvg.addEventListener('pointermove', function (e) {
    if (!rankGeo) return;
    var b = rankSvg.getBoundingClientRect();
    if (dragging) { setGuess(guessFromY(e.clientY)); return; }
    rankSvg.style.cursor = !state.submitted && Math.abs(e.clientY - b.top - rankGeo.y(state.guess)) < 14 ? 'ns-resize' : 'pointer';
  });
  var stopDrag = function () { dragging = false; };
  rankSvg.addEventListener('pointerup', stopDrag);
  rankSvg.addEventListener('pointercancel', stopDrag);

  // ---------------- text for readers ----------------
  // One wrapper span, so #scOut can centre the text vertically in its reserved height.
  function readoutHtml(sc, worstN) {
    var pv = W.pv[sc - 1];
    return '<span>Scenario <b>' + sc + '</b>: PV of profits <b class="' + (pv < 0 ? 'neg' : '') + '">' + money(pv) +
      '</b>, rank ' + rankOf[sc] + ' of 100' + (worstN ? ', in the worst ' + worstN : '') + '</span>';
  }
  // Reserve the height of the tallest readout any scenario can produce at the current width,
  // so the text wrapping onto more lines never shifts the layout.
  var reservedWidth = -1;
  function reserveReadout() {
    var o = $('scOut'), w = o.clientWidth;
    if (w === reservedWidth) return;
    reservedWidth = w;
    var keep = o.innerHTML, max = 0;
    o.style.minHeight = '0';
    for (var sc = 1; sc <= 100; sc++) {
      o.innerHTML = readoutHtml(sc, 20); // longest suffix, whatever the tail setting
      max = Math.max(max, o.firstChild.getBoundingClientRect().height);
    }
    o.innerHTML = keep;
    o.style.minHeight = Math.ceil(max) + 'px';
  }
  function describe() {
    var sc = state.sc, pv = W.pv[sc - 1], rk = rankOf[sc];
    $('scOut').innerHTML = readoutHtml(sc, rk > 100 - state.tail ? state.tail : 0);
    var lo = Math.min.apply(null, W.rates[sc - 1]), hi = Math.max.apply(null, W.rates[sc - 1]);
    $('fanDesc').textContent = 'Line chart of 100 annual Treasury-rate paths over 30 years, all starting near 4.5%. Scenario ' + sc +
      ' is highlighted; its rate ranges from ' + pct(lo) + ' to ' + pct(hi) + '.';
    var losses = W.pv.filter(function (v) { return v < 0; }).length;
    var txt = 'Bar chart of present value of profits for 100 scenarios, ranked from highest ' + money(S.highest) + ' to lowest ' + money(S.lowest) +
      '. ' + losses + ' scenarios show a loss. Level 4.5% scenario ' + money(W.level) + '; median ' + money(S.median) + '; 10th percentile ' + money(S.p10) + '. ' +
      'Your estimate is ' + fmtM(state.guess) + '.';
    if (state.submitted) txt += ' Average of the worst ' + state.tail + ': ' + money(Stats.tailAverage(S.ranked, state.tail)) + '.';
    $('rankDesc').textContent = txt;
  }

  // ---------------- interactions ----------------
  function setScenario(n) {
    state.sc = Math.max(1, Math.min(100, Math.round(+n) || 1));
    $('sc').value = state.sc;
    drawFan(); drawRank(); describe(); snap();
  }
  function setGuess(v) {
    if (state.submitted || isNaN(v)) return;
    state.guess = Math.max(Y_MIN, Math.min(Y_MAX, Math.round(v * 10) / 10));
    if (document.activeElement !== $('guessN')) $('guessN').value = state.guess;
    $('guess').value = state.guess;
    drawRank(); describe(); snap();
  }
  $('sc').addEventListener('change', function () { setScenario($('sc').value); });
  $('prev').addEventListener('click', function () { setScenario(state.sc - 1); });
  $('next').addEventListener('click', function () { setScenario(state.sc + 1); });
  $('guess').addEventListener('input', function () { setGuess(+$('guess').value); });
  $('guessN').addEventListener('input', function () { if ($('guessN').value !== '') setGuess(+$('guessN').value); });
  $('guessN').addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });

  function showResult() {
    var ans = m2(S.cte90 / 1e6), diff = m2(state.guess - ans), tol = Relay.env.toleranceMillions, within = Math.abs(diff) <= tol + 1e-9;
    $('ask').hidden = true; $('res').hidden = false;
    $('verdict').innerHTML = 'The average of the 10 worst results, <b>CTE(90), is ' + fmtM(ans) + '</b>. Your estimate of <b>' + fmtM(state.guess) + '</b> is ' +
      (diff === 0 ? 'exactly right' : '$' + Math.abs(diff).toFixed(2) + 'M ' + (diff > 0 ? 'more optimistic' : 'more pessimistic')) +
      ': <span class="' + (within ? 'ok' : 'no') + '">' + (within ? 'within' : 'outside') + ' the <span style="white-space:nowrap">\u00b1$' + tol + 'M</span> tolerance.</span> ' +
      'The 10th-percentile result is ' + money(S.p10) + '. A single cut-off shows a profit, but averaging the tail shows a loss.';
    return { ans: ans, diff: diff, within: within };
  }
  function submit() {
    if (state.submitted) return;
    state.submitted = true;
    var r = showResult();
    var via = Relay.report({ estimate: state.guess, answer: r.ans, difference: r.diff, withinTolerance: r.within, complete: true });
    $('status').textContent = via === 'player' ? 'Result sent to Storyline.' : via === 'message' ? 'Result posted to the host page.' : 'Preview: not running inside Storyline.';
    $('guess').disabled = $('guessN').disabled = true;
    drawFan(); drawRank(); describe(); snap();
    $('verdict').focus();
  }
  $('submit').addEventListener('click', submit);
  $('tail').addEventListener('change', function (e) {
    state.tail = +e.target.value; drawFan(); drawRank(); describe(); snap();
  });

  // Keep the learner's place if the hosted copy reloads (claude.ai hot reload); harmless elsewhere.
  function snap() { try { window.claude && window.claude.hot && window.claude.hot.snapshot(function () { return state; }); } catch (e) {} }

  function start(saved) {
    if (saved && typeof saved.sc === 'number') state = Object.assign(state, saved);
    $('sc').value = state.sc; $('guess').value = state.guess; $('guessN').value = state.guess;
    $('t' + state.tail).checked = true;
    if (state.submitted) { showResult(); $('guess').disabled = $('guessN').disabled = true; }
    describe(); reserveReadout(); drawFan(); drawRank();
    var ro = new ResizeObserver(function () { reserveReadout(); drawFan(); drawRank(); });
    ro.observe($('fan').parentNode);
    ro.observe($('rank').parentNode);
    ro.observe($('scOut'));
    // Figtree may arrive after first paint and wrap differently: measure again once it's in.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { reservedWidth = -1; reserveReadout(); });
  }

  Relay.init().then(function (env) {
    if (env.title) document.title = env.title;
    var hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
  });
})();
