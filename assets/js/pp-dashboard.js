/* 5×5 · дашборд «Данные приёма»: карта регионов + панель сравнения + график «Пульса» */
(function () {
  'use strict';
  var COLORS = ['#eef2ff', '#c7d2fe', '#818cf8', '#4f46e5', '#312e81'];
  var svgNS = 'http://www.w3.org/2000/svg';
  var map = document.getElementById('ppdMap');
  var tip = document.getElementById('ppdTip');
  var tabsEl = document.getElementById('ppdTabs');
  var selEl = document.getElementById('ppdRegionSelect');
  var nameEl = document.getElementById('ppdRegionName');
  var subEl = document.getElementById('ppdRegionSub');
  var statsEl = document.getElementById('ppdStats');
  var legendBar = document.getElementById('ppdLegendBar');
  var legendMin = document.getElementById('ppdLegendMin');
  var legendMax = document.getElementById('ppdLegendMax');
  var legendNote = document.getElementById('ppdLegendNote');
  var kpisEl = document.getElementById('ppdKpis');
  var pulseEl = document.getElementById('ppdPulse');
  var levelsEl = document.getElementById('ppdLevels');
  if (!map || !tabsEl || !selEl) return;

  var nf = new Intl.NumberFormat('ru-RU');
  function fmt(v) { return v === null || v === undefined ? '—' : nf.format(Math.round(v)); }
  function fmtDate(s) { var p = s.split('-'); return p[2] + '.' + p[1]; }

  Promise.all([
    fetch('assets/data/pp-dashboard.json').then(function (r) { if (!r.ok) throw new Error('dashboard'); return r.json(); }),
    fetch('assets/data/russia-map-geo.json').then(function (r) { if (!r.ok) throw new Error('geo'); return r.json(); })
  ]).then(function (res) {
    init(res[0], res[1]);
  }).catch(function () {
    var l = document.getElementById('ppdLoading');
    if (l) l.textContent = 'Не удалось загрузить данные — обнови страницу';
  });

  function init(data, geo) {
    var regionsByName = {};
    data.regions.forEach(function (r) { regionsByName[r.name] = r; });
    var metrics = data.metrics;
    var metricByKey = {};
    metrics.forEach(function (m) { metricByKey[m.key] = m; });
    var state = { metric: 'places', region: null };
    var geoPaths = [];
    var pathList = [];
    var thresholds = [0, 0, 0, 0, 0];

    /* ---------- KPI сверху ---------- */
    if (kpisEl) {
      var kpas = [
        [data.national.vuz, 'вуза и филиала'],
        [data.national.colleges, 'колледжей и техникумов'],
        [data.national.places, 'бюджетных мест, приём-2026'],
        [data.national.consents, 'уникальных согласий, приём-2026']
      ];
      kpisEl.innerHTML = kpas.map(function (k) { return '<div class="ppd-kpi"><b>' + fmt(k[0]) + '</b><span>' + k[1] + '</span></div>'; }).join('');
    }

    /* ---------- проекция и SVG-карта ---------- */
    function project(lon, lat) {
      return [lon * Math.PI / 180, -Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * Math.PI / 360))];
    }
    function normalizeRings(rings) {
      var out = [];
      function walk(x) {
        if (!Array.isArray(x) || !x.length) return;
        if (Array.isArray(x[0]) && typeof x[0][0] === 'number') {
          var ring = [];
          for (var i = 0; i < x.length; i++) {
            var lon = Number(x[i][0]), lat = Number(x[i][1]);
            if (isFinite(lon) && isFinite(lat)) ring.push([lon, lat]);
          }
          if (ring.length > 2) out.push(ring);
        } else {
          for (var j = 0; j < x.length; j++) walk(x[j]);
        }
      }
      walk(rings);
      return out;
    }
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    geo.regions.forEach(function (r) {
      r.rings = normalizeRings(r.rings);
      r.rings.forEach(function (ring) {
        for (var i = 0; i < ring.length; i++) {
          var p = project(ring[i][0], ring[i][1]);
          if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0];
          if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1];
        }
      });
    });
    var pad = 0.035;
    var W = 1000;
    var scale = (W - 24) / (maxx - minx + pad * 2);
    var H = Math.round((maxy - miny + pad * 2) * scale + 12);
    map.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    map.setAttribute('role', 'img');
    map.setAttribute('aria-label', 'Карта регионов России с показателями приёма');
    function sx(x) { return 12 + (x - minx + pad) * scale; }
    function sy(y) { return 6 + (y - miny + pad) * scale; }

    var geoUnique = [];
    geo.regions.forEach(function (r) {
      if (geoUnique.indexOf(r.name) < 0) geoUnique.push(r.name);
      var d = '';
      r.rings.forEach(function (ring) {
        for (var i = 0; i < ring.length; i++) {
          var q = project(ring[i][0], ring[i][1]);
          d += (i === 0 ? 'M' : 'L') + sx(q[0]).toFixed(1) + ' ' + sy(q[1]).toFixed(1);
        }
        d += 'Z';
      });
      if (!d) return;
      var path = document.createElementNS(svgNS, 'path');
      path.setAttribute('class', 'reg');
      path.setAttribute('d', d);
      path.setAttribute('fill-rule', 'evenodd');
      path.setAttribute('fill', '#f1f3f4');
      path.setAttribute('data-name', r.name);
      map.appendChild(path);
      pathList.push(path);
    });

    function allUniqueGeo() { return geoUnique.slice().sort(function (a, b) { return a.localeCompare(b, 'ru'); }); }
    geoUnique.sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    geoUnique.forEach(function (n) {
      var o = document.createElement('option');
      o.value = n; o.textContent = n;
      selEl.appendChild(o);
    });

    function metricValue(name, key) {
      var r = regionsByName[name];
      return r && typeof r[key] === 'number' ? r[key] : null;
    }
    function quantiles(key) {
      var vals = geoUnique.map(function (n) { return metricValue(n, key); }).filter(function (v) { return v !== null && v > 0; }).sort(function (a, b) { return a - b; });
      if (!vals.length) return [0, 0, 0, 0, 0];
      function q(f) { return vals[Math.min(vals.length - 1, Math.max(0, Math.floor((vals.length - 1) * f)))]; }
      return [q(0.2), q(0.4), q(0.6), q(0.8), vals[vals.length - 1]];
    }
    function colorFor(v, q) {
      if (v === null) return '#f1f3f4';
      if (v <= 0) return COLORS[0];
      for (var i = 0; i < 4; i++) if (v <= q[i]) return COLORS[i];
      return COLORS[4];
    }

    /* ---------- вкладки показателей ---------- */
    metrics.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = m.label; b.setAttribute('data-key', m.key);
      b.addEventListener('click', function () { state.metric = m.key; render(); });
      tabsEl.appendChild(b);
    });
    legendBar.innerHTML = COLORS.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('');

    /* ---------- события карты ---------- */
    function showTip(evt, name) {
      var r = map.parentNode.getBoundingClientRect();
      var x = evt.clientX - r.left, y = evt.clientY - r.top;
      var m = metricByKey[state.metric];
      var val = metricValue(name, state.metric);
      tip.innerHTML = '<b>' + name + '</b>' + m.label + ': ' + fmt(val) + (m.unit ? ' ' + m.unit : '');
      tip.hidden = false;
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(6, Math.min(r.width - tw - 6, x + 12)) + 'px';
      tip.style.top = Math.max(6, Math.min(r.height - th - 6, y + 12)) + 'px';
    }
    pathList.forEach(function (p) {
      var nm = p.getAttribute('data-name');
      p.addEventListener('mousemove', function (e) { showTip(e, nm); });
      p.addEventListener('mouseleave', function () { tip.hidden = true; });
      p.addEventListener('click', function () { selectRegion(nm); });
    });
    selEl.addEventListener('change', function () { selectRegion(selEl.value); });

    function selectRegion(name) {
      state.region = name;
      selEl.value = name;
      pathList.forEach(function (p) {
        p.classList.toggle('is-selected', p.getAttribute('data-name') === name);
        if (p.getAttribute('data-name') === name && p.parentNode) p.parentNode.appendChild(p);
      });
      renderPanel();
    }

    function renderMap() {
      var q = quantiles(state.metric);
      thresholds = q;
      pathList.forEach(function (p) {
        var nm = p.getAttribute('data-name');
        p.setAttribute('fill', colorFor(metricValue(nm, state.metric), q));
        p.classList.toggle('is-selected', nm === state.region);
      });
      var vals = geoUnique.map(function (n) { return metricValue(n, state.metric); }).filter(function (v) { return v !== null && v > 0; }).sort(function (a, b) { return a - b; });
      legendMin.textContent = vals.length ? 'мин. ' + fmt(vals[0]) : '';
      legendMax.textContent = vals.length ? 'макс. ' + fmt(vals[vals.length - 1]) : '';
      var m = metricByKey[state.metric];
      legendNote.textContent = m ? m.hint : '';
      var current = tabsEl.querySelectorAll('button');
      for (var i = 0; i < current.length; i++) current[i].classList.toggle('is-active', current[i].getAttribute('data-key') === state.metric);
    }

    function renderPanel() {
      var r = regionsByName[state.region] || {};
      nameEl.textContent = state.region;
      var m = metricByKey[state.metric];
      subEl.textContent = m ? m.label + ' · ' + m.source : '';
      var nat = data.national;
      var html = '';
      metrics.forEach(function (mm) {
        var val = r[mm.key] === undefined ? null : r[mm.key];
        var total = nat[mm.key];
        var pct = total && val ? Math.min(100, (val / total) * 100) : 0;
        html += '<div class="ppd-stat' + (mm.key === state.metric ? ' is-active' : '') + '" data-key="' + mm.key + '">' +
          '<span class="ppd-stat__label">' + mm.label + '</span>' +
          '<span class="ppd-stat__val">' + fmt(val) + '</span>' +
          '<span class="ppd-stat__ru">РФ: ' + fmt(total) + '</span>' +
          '<span class="ppd-stat__bar"><i style="width:' + pct.toFixed(2) + '%"></i></span>' +
          '</div>';
      });
      statsEl.innerHTML = html;
    }

    function render() {
      renderMap();
      renderPanel();
    }

    /* ---------- график «Пульс конкурса» ---------- */
    function renderPulse() {
      if (!pulseEl || !data.puls) return;
      var p = data.puls;
      var dates = p.dates, online = p.online, offline = p.offline;
      var n = dates.length;
      var maxV = 0;
      for (var i = 0; i < n; i++) maxV = Math.max(maxV, (online[i] || 0) + (offline[i] || 0));
      var Wc = 1000, Hc = 280, L = 58, R = 22, T = 28, Bt = 34;
      var plotW = Wc - L - R, plotH = Hc - T - Bt;
      var niceMax = Math.ceil(maxV / 5000) * 5000;
      function x(i) { return L + (n <= 1 ? 0 : (i / (n - 1)) * plotW); }
      function y(v) { return T + plotH - (v / niceMax) * plotH; }
      var dOff = '', dOn = '';
      for (i = 0; i < n; i++) dOff += (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(offline[i] || 0).toFixed(1);
      dOff += 'L' + x(n - 1).toFixed(1) + ' ' + y(0) + 'L' + x(0).toFixed(1) + ' ' + y(0) + 'Z';
      var totalArr = [];
      for (i = 0; i < n; i++) totalArr.push((online[i] || 0) + (offline[i] || 0));
      for (i = 0; i < n; i++) dOn += (i === 0 ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(totalArr[i]).toFixed(1);
      dOn += 'L' + x(n - 1).toFixed(1) + ' ' + y(offline[n - 1] || 0) + 'L' + x(0).toFixed(1) + ' ' + y(offline[0] || 0) + 'Z';
      var grid = '';
      for (var g = 0; g <= 4; g++) {
        var gv = (niceMax / 4) * g, gy = y(gv);
        grid += '<line x1="' + L + '" x2="' + (Wc - R) + '" y1="' + gy.toFixed(1) + '" y2="' + gy.toFixed(1) + '" stroke="#f1f3f4" stroke-width="1"/>';
        grid += '<text x="' + (L - 8) + '" y="' + (gy + 4).toFixed(1) + '" text-anchor="end" font-family="Google Sans,Arial,sans-serif" font-size="11" fill="#80868b">' + fmt(gv) + '</text>';
      }
      // weekly x labels
      var xlabels = '';
      for (i = 0; i < n; i += 7) {
        xlabels += '<text x="' + x(i).toFixed(1) + '" y="' + (Hc - 10) + '" text-anchor="middle" font-family="Google Sans,Arial,sans-serif" font-size="11" fill="#80868b">' + fmtDate(dates[i]) + '</text>';
      }
      // peaks
      var peaks = '';
      var peaksArr = p.peaks || [];
      peaksArr.forEach(function (pk) {
        var idx = dates.indexOf(pk.date);
        if (idx < 0) return;
        var px = x(idx), py = y(totalArr[idx] || pk.value || 0);
        peaks += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4" fill="#fff" stroke="#1a73e8" stroke-width="2"/>';
        peaks += '<text x="' + Math.min(Wc - R - 8, px + 8).toFixed(1) + '" y="' + Math.max(T + 12, py - 8).toFixed(1) + '" text-anchor="' + (px > Wc * 0.72 ? 'end' : 'start') + '" font-family="Google Sans,Arial,sans-serif" font-size="11" font-weight="600" fill="#1d1d1f">' + fmtDate(pk.date) + ' · ' + fmt(pk.value) + '</text>';
      });
      // hover points: transparent circles
      var hits = '';
      for (i = 0; i < n; i += 3) {
        hits += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(totalArr[i]).toFixed(1) + '" r="6" fill="transparent"><title>' + fmtDate(dates[i]) + ': ' + fmt(totalArr[i]) + ' согласий (онлайн ' + fmt(online[i] || 0) + ', офлайн ' + fmt(offline[i] || 0) + ')</title></circle>';
      }
      pulseEl.innerHTML =
        '<defs><linearGradient id="ppdOnGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1a73e8" stop-opacity=".85"/><stop offset="100%" stop-color="#1a73e8" stop-opacity=".35"/></linearGradient>' +
        '<linearGradient id="ppdOffGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a8c7fa" stop-opacity=".9"/><stop offset="100%" stop-color="#a8c7fa" stop-opacity=".45"/></linearGradient></defs>' +
        grid + '<path d="' + dOff + '" fill="url(#ppdOffGrad)"/><path d="' + dOn + '" fill="url(#ppdOnGrad)"/>' +
        xlabels + peaks + hits;
      if (levelsEl && p.levels) {
        levelsEl.innerHTML = p.levels.map(function (lv) {
          return '<div class="ppd-level"><b>' + lv.label + '</b><span>Программ: <strong>' + fmt(lv.programs) + '</strong></span><span>Мест: <strong>' + fmt(lv.places) + '</strong> · заявлений: <strong>' + fmt(lv.applications) + '</strong></span><span>Согласий: <strong>' + fmt(lv.consents) + '</strong></span></div>';
        }).join('');
      }
    }

    state.region = regionsByName['Москва'] ? 'Москва' : (geoUnique[0] || '');
    selEl.value = state.region;
    render();
    renderPulse();
    selectRegion(state.region);
  }
})();
