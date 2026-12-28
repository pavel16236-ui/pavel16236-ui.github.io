(function () {
  'use strict';

  var DATA_URL = '/puls-data.json?v=20261228uniq';
  var RANK_LABELS = {
    mass: 'по заявлениям',
    competition: 'по конкурсу (10+ мест)',
    consents: 'по согласиям'
  };
  var MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  var MONTHS_LONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var nf = new Intl.NumberFormat('ru-RU');
  var D = null;
  var state = {
    chartLevel: 'all',
    rank: 'mass',
    level: '',
    region: '',
    vuz: '',
    search: '',
    limit: 10,
    selectedId: null
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }
  function fmtDateShort(ds) {
    var p = String(ds).split('-');
    if (p.length !== 3) return ds;
    var m = Number(p[1]);
    return Number(p[2]) + ' ' + (MONTHS[m - 1] || p[1]);
  }
  function fmtDateLong(ds) {
    var p = String(ds).split('-');
    if (p.length !== 3) return ds;
    var m = Number(p[1]);
    return Number(p[2]) + ' ' + (MONTHS_LONG[m - 1] || p[1]);
  }
  function levelLabel(key) {
    return (D && D.meta && D.meta.level_labels && D.meta.level_labels[key]) || key;
  }
  function fmtRatio(v) {
    if (!isFinite(v)) return '—';
    return (Math.round(v * 100) / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  }
  function fmtPercent(v) {
    if (!isFinite(v)) return '—';
    return (Math.round(v * 10) / 10).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + '%';
  }
  function derive(p) {
    return {
      competition: p.places > 0 ? p.applications / p.places : 0,
      consentPerPlace: p.places > 0 ? p.consents / p.places : 0,
      consentShare: p.applications > 0 ? p.consents / p.applications * 100 : 0
    };
  }

  function showLoadError(text) {
    var list = $('pulsList');
    if (list) list.innerHTML = '<div class="puls-empty">' + esc(text) + '</div>';
    var chart = $('pulsChart');
    if (chart) chart.innerHTML = '<div class="puls-empty">' + esc(text) + '</div>';
    var count = $('pulsCount');
    if (count) count.textContent = '';
  }

  function setup(data) {
    D = data;
    var m = D.meta;
    $('psUnique').textContent = nf.format(D.totals.unique_budget_consents);
    $('psApps').textContent = nf.format(D.totals.main_budget_applications);
    $('psPlaces').textContent = nf.format(D.totals.main_budget_places);
    $('psPrograms').textContent = nf.format(D.totals.main_budget_programs);

    // Пики
    var peaksBox = $('pulsPeaks');
    peaksBox.innerHTML = (m.peaks || []).map(function (pk) {
      return '<span class="puls-peak ' + esc(pk.stage) + '"><b>' + esc(fmtDateShort(pk.date)) + '</b> ' +
        esc(pk.stage === 'priority' ? 'пик приоритетного этапа' : 'пик основного этапа') +
        ' · ' + nf.format(pk.value) + ' уник. заявлений</span>';
    }).join('') || '<span class="puls-peak">Пики по дням не рассчитаны</span>';

    // Табы графика
    var levelTabs = $('pulsLevelTabs');
    levelTabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.puls-tab') : null;
      if (!b) return;
      state.chartLevel = b.getAttribute('data-level') || 'all';
      Array.prototype.forEach.call(levelTabs.querySelectorAll('.puls-tab'), function (x) {
        var on = x === b;
        x.classList.toggle('active', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderChart();
    });

    // Селекты фильтров
    var levelSel = $('pulsLevel');
    levelSel.innerHTML = '<option value="">Все уровни</option>' + (m.level_order || []).map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(levelLabel(k)) + '</option>';
    }).join('');
    var regions = (D.regions || []).map(function (r) { return r.name; }).filter(Boolean).sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    $('pulsRegion').innerHTML = '<option value="">Все регионы</option>' + regions.map(function (r) {
      return '<option value="' + esc(r) + '">' + esc(r) + '</option>';
    }).join('');
    var vuzs = (D.universities || []).map(function (u) { return u.name; }).filter(Boolean).sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    $('pulsVuz').innerHTML = '<option value="">Все вузы (топ-60)</option>' + vuzs.map(function (u) {
      return '<option value="' + esc(u) + '">' + esc(u) + '</option>';
    }).join('');

    var rankTabs = $('pulsRankTabs');
    rankTabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.puls-tab') : null;
      if (!b) return;
      state.rank = b.getAttribute('data-rank') || 'mass';
      state.limit = 10;
      Array.prototype.forEach.call(rankTabs.querySelectorAll('.puls-tab'), function (x) {
        var on = x === b;
        x.classList.toggle('active', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      clearSelection();
      renderTop();
    });
    levelSel.addEventListener('change', function () { state.level = this.value; state.limit = 10; clearSelection(); renderTop(); });
    $('pulsRegion').addEventListener('change', function () { state.region = this.value; state.limit = 10; clearSelection(); renderTop(); });
    $('pulsVuz').addEventListener('change', function () { state.vuz = this.value; state.limit = 10; clearSelection(); renderTop(); renderVuzStat(); });
    var searchTimer = null;
    $('pulsSearch').addEventListener('input', function () {
      var v = this.value;
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.search = v;
        state.limit = 10;
        clearSelection();
        renderTop();
      }, 180);
    });
    $('pulsReset').addEventListener('click', function () {
      state.level = ''; state.region = ''; state.vuz = ''; state.search = ''; state.limit = 10;
      levelSel.value = ''; $('pulsRegion').value = ''; $('pulsVuz').value = ''; $('pulsSearch').value = '';
      clearSelection();
      renderTop();
      renderVuzStat();
    });
    $('pulsMore').addEventListener('click', function () {
      state.limit += 10;
      renderTop();
    });
    $('pulsList').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.puls-ask') : null;
      if (!btn) return;
      var idx = Number(btn.getAttribute('data-idx'));
      var rec = D.programs[idx];
      if (!rec) return;
      selectForAi(rec, idx);
    });
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderChart, 150);
    });

    renderPeaksNote();
    renderChart();
    renderTop();
    renderVuzStat();
    var gen = String(m.generated_at || '').slice(0, 10);
    $('pulsMeta').textContent = 'Срез собран ' + (gen || '—') + ' · конкурсных списков: ' + nf.format(m.ratings_files || 0) +
      ' · программ с основным бюджетным набором: ' + nf.format(D.totals.main_budget_programs) +
      ' · основных бюджетных мест: ' + nf.format(D.totals.main_budget_places) +
      ' · уникальных заявлений с согласием (бюджет): ' + nf.format(D.totals.unique_budget_consents) +
      '. Источник — публичный API Госуслуг (2026).';
  }

  function renderVuzStat() {
    var el = $('pulsVuzStat');
    if (!el || !D) return;
    if (state.vuz) {
      var u = null;
      var list = D.universities || [];
      for (var i = 0; i < list.length; i++) if (list[i].name === state.vuz) { u = list[i]; break; }
      if (u && typeof u.unique_consents === 'number') {
        el.innerHTML = 'Вуз: <b>' + esc(u.name) + '</b> · уникальных заявлений с согласием в бюджетных списках: <b>' + nf.format(u.unique_consents) + '</b>' +
          (typeof u.unique_online === 'number' ? ' (онлайн ' + nf.format(u.unique_online) + ' · офлайн ' + nf.format(u.unique_offline) + ')' : '') +
          '. Повторы одного заявления по разным программам и спискам внутри вуза не суммируются.';
      } else {
        el.textContent = 'Уникальные согласия по этому вузу есть в файле puls-consents-by-vuz.json.';
      }
      return;
    }
    var t = D.totals || {};
    var m = D.meta || {};
    var parts = [];
    if (typeof t.unique_budget_consents === 'number') {
      parts.push('Всего уникальных заявлений с согласием по всем вузам: <b>' + nf.format(t.unique_budget_consents) + '</b>' +
        (typeof t.online === 'number' ? ' (онлайн ' + nf.format(t.online) + ' · офлайн ' + nf.format(t.offline) + ')' : '') + '.');
    }
    if (typeof m.sum_over_vuz_unique_consents === 'number' && typeof m.multi_vuz_applications === 'number') {
      parts.push('По вузам в сумме — ' + nf.format(m.sum_over_vuz_unique_consents) + ': ' + nf.format(m.multi_vuz_applications) + ' заявление встречается в списках нескольких вузов или филиалов и учитывается в каждом из них.');
    }
    el.innerHTML = parts.join(' ');
  }

  function renderPeaksNote() {
    var el = $('pulsChartNote');
    if (!el) return;
    var m = D.meta;
    var dl = (m.deadlines || []).map(function (x) { return fmtDateShort(x.date) + ' — ' + (x.stage === 'priority' ? 'приоритетный этап' : 'основной этап'); }).join('; ');
    var peaks = (m.peaks || []).map(function (p) { return fmtDateShort(p.date) + ' — ' + nf.format(p.value); }).join('; ');
    el.textContent = 'Ориентиры этапов 2026 года: ' + dl + '. Фактические максимумы по дням: ' + peaks +
      '. Согласия в бюджетных списках; платные места не учитываются, повторы одного заявления не суммируются.';
  }

  function niceStep(v) {
    var steps = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000, 100000];
    for (var i = 0; i < steps.length; i++) if (steps[i] >= v) return steps[i];
    return 100000;
  }

  function fmtTick(v) {
    if (v >= 1000) {
      var k = v / 1000;
      return (Math.round(k * 10) / 10).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' тыс.';
    }
    return String(v);
  }

  function currentSeries() {
    if (state.chartLevel === 'all') return D.consents.all;
    return (D.consents.levels && D.consents.levels[state.chartLevel]) || D.consents.all;
  }

  function renderChart() {
    var box = $('pulsChart');
    if (!box || !D) return;
    var dates = D.consents.dates || [];
    var series = currentSeries();
    var n = dates.length;
    if (!n) return;
    var w = Math.max(280, Math.floor(box.clientWidth || (box.parentNode && box.parentNode.clientWidth) || 680));
    var mobile = w < 520;
    var h = mobile ? 230 : 290;
    var padL = mobile ? 48 : 56, padR = mobile ? 10 : 18, padT = 26, padB = 30;
    var plotW = w - padL - padR;
    var plotH = h - padT - padB;
    var maxV = 0;
    for (var i = 0; i < n; i++) if (series[i] > maxV) maxV = series[i];
    if (maxV <= 0) maxV = 1;
    var step = niceStep(maxV / 4);
    var yMax = Math.ceil(maxV / step) * step;
    var ticks = Math.round(yMax / step);

    function xOf(i) { return padL + plotW * (n === 1 ? 0 : i / (n - 1)); }
    function yOf(v) { return padT + plotH - (plotH * v / yMax); }

    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="График подачи согласий по датам">');
    parts.push('<defs><linearGradient id="pulsArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7e95ff" stop-opacity=".62"/><stop offset="1" stop-color="#7e95ff" stop-opacity=".06"/></linearGradient></defs>');

    // Горизонтальная сетка и подписи Y
    for (var t = 0; t <= ticks; t++) {
      var v = step * t;
      var yy = yOf(v);
      parts.push('<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="' + (t === 0 ? 'rgba(255,255,255,.30)' : 'rgba(255,255,255,.12)') + '" stroke-width="1"/>');
      parts.push('<text x="' + (padL - 6) + '" y="' + (yy + 3.5).toFixed(1) + '" text-anchor="end" font-size="' + (mobile ? 9.5 : 10.5) + '" fill="rgba(255,255,255,.55)">' + esc(fmtTick(v)) + '</text>');
    }

    // Область и линия
    var line = '';
    for (var j = 0; j < n; j++) line += (j ? 'L' : 'M') + xOf(j).toFixed(1) + ' ' + yOf(series[j]).toFixed(1) + ' ';
    var area = 'M' + xOf(0).toFixed(1) + ' ' + yOf(0).toFixed(1) + ' ' + line.replace(/^M/, 'L') + 'L' + xOf(n - 1).toFixed(1) + ' ' + yOf(0).toFixed(1) + ' Z';
    parts.push('<path d="' + area + '" fill="url(#pulsArea)"/>');
    parts.push('<path d="' + line + '" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>');

    // X-подписи
    var tickDates = mobile ? ['2026-06-20', '2026-07-15', '2026-08-31'] : ['2026-06-20', '2026-07-01', '2026-07-15', '2026-08-01', '2026-08-15', '2026-08-31'];
    tickDates.forEach(function (ds) {
      var idx = dates.indexOf(ds);
      if (idx === -1) return;
      var anchor = idx === 0 ? 'start' : (idx === n - 1 ? 'end' : 'middle');
      parts.push('<text x="' + xOf(idx).toFixed(1) + '" y="' + (h - 8) + '" text-anchor="' + anchor + '" font-size="' + (mobile ? 9.5 : 10.5) + '" fill="rgba(255,255,255,.55)">' + esc(fmtDateShort(ds)) + '</text>');
    });

    // Дедлайны этапов
    (D.meta.deadlines || []).forEach(function (dl) {
      var di = dates.indexOf(dl.date);
      if (di === -1) return;
      var dx = xOf(di);
      parts.push('<line x1="' + dx.toFixed(1) + '" x2="' + dx.toFixed(1) + '" y1="' + (padT - 4) + '" y2="' + (padT + plotH) + '" stroke="#3f5bff" stroke-width="1.3" stroke-dasharray="4 4"/>');
      parts.push('<circle cx="' + dx.toFixed(1) + '" cy="' + (padT - 5) + '" r="2.5" fill="#3f5bff"/>');
    });

    // Пики
    var peaks = D.meta.peaks || [];
    peaks.forEach(function (pk, pi) {
      var idx = dates.indexOf(pk.date);
      if (idx === -1) return;
      var px = xOf(idx), py = yOf(series[idx] != null ? series[idx] : pk.value);
      parts.push('<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4.2" fill="#ffffff" stroke="#131313" stroke-width="2"/>');
      var anchoredEnd = px > w - 95;
      var lx = anchoredEnd ? Math.min(px - 6, w - padR - 2) : Math.max(px, padL + 34);
      parts.push('<text x="' + lx.toFixed(1) + '" y="' + Math.max(12, py - 10).toFixed(1) + '" text-anchor="' + (anchoredEnd ? 'end' : 'start') + '" font-size="' + (mobile ? 9.5 : 10.5) + '" font-weight="700" fill="#ffffff" stroke="#131313" stroke-width="3" paint-order="stroke">' + esc((pi === 0 || pk.stage === 'priority' ? 'пик ' : 'пик ') + fmtDateShort(pk.date)) + '</text>');
    });

    // Hover-слой
    parts.push('<line id="pulsHoverLine" x1="0" x2="0" y1="' + padT + '" y2="' + (padT + plotH) + '" stroke="#ffffff" stroke-opacity=".35" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>');
    parts.push('<circle id="pulsHoverDot" cx="0" cy="0" r="4.2" fill="#ffffff" stroke="#131313" stroke-width="2" visibility="hidden"/>');
    parts.push('<rect id="pulsHoverRect" x="' + padL + '" y="' + padT + '" width="' + plotW + '" height="' + plotH + '" fill="transparent" style="cursor:crosshair"/>');
    parts.push('</svg>');
    box.innerHTML = parts.join('');

    var svg = box.querySelector('svg');
    var hoverLine = box.querySelector('#pulsHoverLine');
    var hoverDot = box.querySelector('#pulsHoverDot');
    var hoverRect = box.querySelector('#pulsHoverRect');
    var tip = $('pulsTip');
    var wrap = $('pulsChartWrap');

    function showAt(clientX) {
      if (!svg || !wrap) return;
      var sr = svg.getBoundingClientRect();
      var wr = wrap.getBoundingClientRect();
      if (!sr.width) return;
      var px = (clientX - sr.left) * (w / sr.width);
      var rel = (px - padL) / plotW;
      var idx = Math.max(0, Math.min(n - 1, Math.round(rel * (n - 1))));
      var hx = xOf(idx), hy = yOf(series[idx]);
      if (hoverLine) { hoverLine.setAttribute('x1', hx.toFixed(1)); hoverLine.setAttribute('x2', hx.toFixed(1)); hoverLine.setAttribute('visibility', 'visible'); }
      if (hoverDot) { hoverDot.setAttribute('cx', hx.toFixed(1)); hoverDot.setAttribute('cy', hy.toFixed(1)); hoverDot.setAttribute('visibility', 'visible'); }
      if (tip) {
        var lineLabel = state.chartLevel === 'all' ? 'все уровни' : levelLabel(state.chartLevel);
        var peak = peaks.filter(function (p) { return p.date === dates[idx]; })[0];
        var deadline = (D.meta.deadlines || []).filter(function (d) { return d.date === dates[idx]; })[0];
        var extra = '';
        if (peak) extra += '<br><b style="display:inline;font-size:11px">' + esc(peak.label) + '</b>';
        if (deadline) extra += '<br>' + esc(deadline.stage === 'priority' ? 'Дедлайн приоритетного этапа, 12:00 мск' : 'Дедлайн основного этапа, 12:00 мск');
        tip.innerHTML = '<b>' + esc(fmtDateLong(dates[idx])) + ' 2026</b>' +
          nf.format(series[idx]) + ' уник. заявлений с согласием · ' + esc(lineLabel) +
          '<br>онлайн: ' + nf.format(D.consents.online[idx]) + ' · офлайн: ' + nf.format(D.consents.offline[idx]) + extra;
        tip.hidden = false;
        var tipW = tip.offsetWidth || 180;
        var sx = (hx / w) * sr.width + (sr.left - wr.left);
        var left = sx + 12;
        if (left + tipW > wrap.clientWidth - 4) left = sx - tipW - 12;
        if (left < 4) left = 4;
        tip.style.left = Math.max(4, Math.min(wrap.clientWidth - tipW - 4, left)) + 'px';
        tip.style.top = '6px';
      }
    }
    function hideTip() {
      if (tip) tip.hidden = true;
      if (hoverLine) hoverLine.setAttribute('visibility', 'hidden');
      if (hoverDot) hoverDot.setAttribute('visibility', 'hidden');
    }
    if (hoverRect) {
      hoverRect.addEventListener('pointermove', function (ev) { showAt(ev.clientX); });
      hoverRect.addEventListener('pointerdown', function (ev) { showAt(ev.clientX); });
      hoverRect.addEventListener('pointerleave', hideTip);
      hoverRect.addEventListener('pointercancel', hideTip);
    }

    // Подпись и aria-label
    var total = 0, maxD = dates[0], maxI = 0;
    for (var k = 0; k < n; k++) {
      total += series[k];
      if (series[k] > series[maxI]) maxI = k;
    }
    var curLabel = state.chartLevel === 'all' ? 'все уровни' : levelLabel(state.chartLevel);
    var note = $('pulsChartNote');
    var baseNote = note ? note.getAttribute('data-base') : '';
    if (!baseNote && note) { baseNote = note.textContent; note.setAttribute('data-base', baseNote); }
    if (note && baseNote) {
      note.textContent = 'Показано: ' + curLabel + ' · ' + nf.format(total) + ' уникальных заявлений с согласием; максимум — ' +
        fmtDateShort(dates[maxI]) + ' (' + nf.format(series[maxI]) + '). ' + baseNote;
    }
    box.setAttribute('aria-label', 'График подачи согласий: ' + curLabel + ', всего ' + nf.format(total) + ', максимум ' + fmtDateShort(dates[maxI]) + ' — ' + nf.format(series[maxI]));
  }

  function clearSelection() {
    state.selectedId = null;
    var sel = $('pulsAiSelection');
    if (sel) sel.value = '';
    Array.prototype.forEach.call(document.querySelectorAll('.puls-card.is-selected'), function (c) {
      c.classList.remove('is-selected');
    });
  }

  function selectionText(rec) {
    var dv = derive(rec);
    return 'Пульс конкурса 2026, выбранная программа: ' + rec.name + ' (' + (rec.code || 'код не указан') + '), ' +
      rec.university + ', ' + (rec.city || rec.region || '') + ', ' + levelLabel(rec.level) + ', ' + (rec.form || '') + '. ' +
      'Основных бюджетных мест: ' + rec.places + '; заявлений в основном бюджетном списке: ' + rec.applications +
      '; согласий в этом списке: ' + rec.consents + '; заявлений на место: ' + fmtRatio(dv.competition) +
      '; согласий на место: ' + fmtRatio(dv.consentPerPlace) + '; доля согласий от заявлений: ' + fmtPercent(dv.consentShare) +
      '; заявлений с БВИ (withoutTests): ' + rec.applications_without_tests + '; согласий с БВИ: ' + rec.consents_without_tests + '. ' +
      'Данные официальных конкурсных списков 2026 года; это не гарантия поступления и не прогноз 2027 года.';
  }

  function selectForAi(rec, idx) {
    var sel = $('pulsAiSelection');
    if (sel) sel.value = selectionText(rec);
    state.selectedId = idx;
    Array.prototype.forEach.call(document.querySelectorAll('.puls-card'), function (c) {
      c.classList.toggle('is-selected', Number(c.getAttribute('data-idx')) === idx);
    });
    var fab = $('ppAiFab');
    setTimeout(function () {
      if (fab && $('ppAiPanel')) {
        var panel = $('ppAiPanel');
        var wasOpen = panel && !panel.hidden;
        if (!wasOpen) fab.click();
        else {
          // Панель уже открыта: обновляем плашку контекста, не закрывая её.
          var ev = new Event('input', { bubbles: true });
          document.dispatchEvent(ev);
        }
      } else {
        try {
          sessionStorage.setItem('pp_ai_context_v1', JSON.stringify({
            created_at: Date.now(),
            source: 'puls_2026',
            context: selectionText(rec),
            question: 'Что значит эта программа в «Пульсе конкурса 2026» и что проверить в 2027 году?'
          }));
        } catch (e) {}
        window.location.href = '/ai.html';
      }
    }, 0);
  }

  function filteredRecords() {
    var indices = (D.rankings && D.rankings[state.rank]) || [];
    var q = norm(state.search);
    var out = [];
    for (var i = 0; i < indices.length; i++) {
      var idx = indices[i];
      var p = D.programs[idx];
      if (!p) continue;
      if (state.level && p.level !== state.level) continue;
      if (state.region && p.region !== state.region) continue;
      if (state.vuz && p.university !== state.vuz) continue;
      if (q) {
        var hay = norm([p.name, p.university, p.code, p.region, p.city, levelLabel(p.level)].join(' '));
        var words = q.split(' ').filter(Boolean);
        var ok = true;
        for (var w = 0; w < words.length; w++) if (hay.indexOf(words[w]) === -1) { ok = false; break; }
        if (!ok) continue;
      }
      out.push({ idx: idx, rank: i + 1, rec: p });
    }
    return out;
  }

  function renderTop() {
    if (!D) return;
    var rankLabel = RANK_LABELS[state.rank] || 'по заявлениям';
    var tabLabel = $('pulsTabLabel');
    if (tabLabel) tabLabel.textContent = 'Рейтинг: ' + rankLabel + ' · топ-80';

    var rows = filteredRecords();
    var total = rows.length;
    var shown = rows.slice(0, state.limit);
    var count = $('pulsCount');
    if (count) {
      count.textContent = total
        ? 'Показано ' + shown.length + ' из ' + total + ' в рейтинге'
        : 'В рейтинге нет программ под выбранные фильтры';
    }
    var list = $('pulsList');
    if (!total) {
      list.innerHTML = '<div class="puls-empty">В рейтинге «' + esc(rankLabel) + '» нет программ под эти фильтры. Попробуй сбросить фильтр или открыть другой рейтинг — в каждом свои топ-80.</div>';
      $('pulsMoreWrap').hidden = true;
      return;
    }
    list.innerHTML = shown.map(function (row) {
      var p = row.rec;
      var dv = derive(p);
      var bvi = p.consents_without_tests > 0 || p.applications_without_tests > 0;
      return '<article class="puls-card' + (state.selectedId === row.idx ? ' is-selected' : '') + '" data-idx="' + row.idx + '">' +
        '<div class="puls-card-top">' +
          '<span class="puls-rank">#' + row.rank + '</span>' +
          (p.code ? '<span class="puls-code">' + esc(p.code) + '</span>' : '') +
          '<span class="puls-level-tag">' + esc(levelLabel(p.level)) + (p.form ? ' · ' + esc(p.form) : '') + '</span>' +
        '</div>' +
        '<h3>' + esc(p.name) + '</h3>' +
        '<p class="puls-vuz">' + esc(p.university) + (p.city ? ' · ' + esc(p.city) : '') + (p.region && p.region !== p.city ? ' · ' + esc(p.region) : '') + '</p>' +
        '<div class="puls-metrics">' +
          '<div class="puls-metric"><span>заявлений</span><b>' + nf.format(p.applications) + '</b></div>' +
          '<div class="puls-metric"><span>основных мест</span><b>' + nf.format(p.places) + '</b></div>' +
          '<div class="puls-metric"><span>согласий</span><b>' + nf.format(p.consents) + '</b></div>' +
          '<div class="puls-metric"><span>заявлений на место</span><b>' + esc(fmtRatio(dv.competition)) + '</b></div>' +
        '</div>' +
        '<p class="puls-bvi">' + (bvi
          ? '<span class="puls-bvi-tag">БВИ</span> согласий с БВИ (withoutTests): <b>' + nf.format(p.consents_without_tests) + '</b> из ' + nf.format(p.consents) + ' · заявлений с БВИ: <b>' + nf.format(p.applications_without_tests) + '</b>'
          : '<span class="puls-bvi-tag">БВИ</span> в основном списке нет заявлений с признаком БВИ (withoutTests)') + '</p>' +
        '<div class="puls-card-foot">' +
          '<span class="puls-share">доля согласий: ' + esc(fmtPercent(dv.consentShare)) + ' · согласий на место: ' + esc(fmtRatio(dv.consentPerPlace)) + '</span>' +
          '<button type="button" class="puls-ask" data-idx="' + row.idx + '">Спросить ИИ →</button>' +
        '</div>' +
      '</article>';
    }).join('');
    $('pulsMoreWrap').hidden = rows.length <= state.limit;
  }

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(setup)
    .catch(function () {
      showLoadError('Не удалось загрузить puls-data.json. Обнови страницу чуть позже.');
    });
})();
