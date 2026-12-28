(function () {
  'use strict';
  var table = document.getElementById('regionsTable');
  if (!table) return;
  var tbody = table.tBodies[0];
  var rows = Array.prototype.slice.call(tbody.rows);
  var input = document.getElementById('regFilter');
  var reset = document.getElementById('regReset');
  var count = document.getElementById('regCount');
  var headers = Array.prototype.slice.call(table.querySelectorAll('thead th[data-sort]'));
  var cols = { rank: 0, region: 1, apps: 2, accepted: 3, ratio: 4, paid: 5 };
  var firstDir = { rank: 'asc', region: 'asc', apps: 'desc', accepted: 'desc', ratio: 'asc', paid: 'desc' };
  var sortKey = 'accepted', sortDir = 'desc';
  var emptyRow = null;
  var grid = document.getElementById('regCards');
  var tableWrap = document.getElementById('regTableWrap') || table.closest('.scroll');
  var viewBtns = Array.prototype.slice.call(document.querySelectorAll('.reg-vbtn[data-view]'));
  var sortSelect = document.getElementById('regSort');
  var qChips = Array.prototype.slice.call(document.querySelectorAll('.reg-qchip[data-qfilter]'));
  var flippedRegions = new Set();
  var mode = 'cards';
  var quickFilter = 'all';
  var infoByRow = new Map();
  var infoByName = new Map();
  var REGION_META = {};
  var RF_AVG = 15.86;
  var NF = (typeof Intl !== 'undefined' && Intl.NumberFormat) ? new Intl.NumberFormat('ru-RU') : { format: function (n) { return String(n); } };

  var ICON = {
    rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/></svg>'
  };

  function norm(v) {
    return String(v || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }
  function normRegion(v) {
    return String(v || '').toLowerCase().replace(/ё/g, 'е').replace(/^г\.\s*/, '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s*[-—–]\s*(кузбасс|чувашия|югра|алания).*$/, '').replace(/\s+/g, ' ').trim();
  }
  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pluralReg(n) {
    n = Math.abs(Number(n) || 0) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return 'регионов';
    if (n1 === 1) return 'регион';
    if (n1 >= 2 && n1 <= 4) return 'региона';
    return 'регионов';
  }
  function cellRaw(row, idx) {
    var cell = row.cells[idx];
    if (!cell) return '';
    return String(cell.textContent || '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function parseNum(txt) {
    var n = parseFloat(String(txt || '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'));
    return isNaN(n) ? 0 : n;
  }
  function num(row, key) {
    var cell = row.cells[cols[key]];
    if (!cell) return 0;
    return parseNum(cell.textContent);
  }
  function value(row, key) {
    if (key === 'region') return norm(row.cells[1].textContent);
    return num(row, key);
  }
  function val(raw) { return raw ? raw : '—'; }
  function rowInfo(row) {
    var name = cellRaw(row, 1);
    return {
      rank: parseInt(cellRaw(row, 0), 10) || 0,
      name: name,
      appsRaw: cellRaw(row, 2),
      acceptedRaw: cellRaw(row, 3),
      ratioRaw: cellRaw(row, 4),
      paidRaw: cellRaw(row, 5),
      apps: parseNum(cellRaw(row, 2)),
      accepted: parseNum(cellRaw(row, 3)),
      ratio: parseNum(cellRaw(row, 4)),
      paid: parseNum(cellRaw(row, 5))
    };
  }
  rows.forEach(function (r) { var info = rowInfo(r); infoByRow.set(r, info); infoByName.set(info.name, info); });

  function ratioClass(ratio) {
    if (!ratio) return 'rg-comp-na';
    if (ratio <= 12) return 'rg-comp-low';
    if (ratio <= 20) return 'rg-comp-mid';
    return 'rg-comp-high';
  }
  function ratioCompare(info) {
    if (!info.ratio) return { cls: 'rg-cmp-na', text: 'Конкурс заявлений на место не указан' };
    var diff = Math.round(((info.ratio - RF_AVG) / RF_AVG) * 100);
    var disp = info.ratioRaw || String(info.ratio);
    if (diff <= -5) return { cls: 'rg-cmp-low', text: 'Конкурс ' + disp + ' — на ' + Math.abs(diff) + '% ниже среднего по РФ (' + RF_AVG + ')' };
    if (diff >= 5) return { cls: 'rg-cmp-high', text: 'Конкурс ' + disp + ' — на ' + diff + '% выше среднего по РФ (' + RF_AVG + ')' };
    return { cls: 'rg-cmp-mid', text: 'Конкурс ' + disp + ' — на уровне среднего по РФ (' + RF_AVG + ')' };
  }
  function shareInfo(info) {
    var total = info.accepted + info.paid;
    if (!total) return null;
    var budgetPct = Math.round((info.accepted / total) * 100);
    return { budget: budgetPct, paid: 100 - budgetPct };
  }
  function metaFor(name) {
    return REGION_META[normRegion(name)] || null;
  }
  function quickMatch(info) {
    if (quickFilter === 'hubs') return info.accepted >= 5000;
    if (quickFilter === 'calm') return info.ratio > 0 && info.ratio <= 12;
    if (quickFilter === 'budget') return info.accepted > info.paid;
    return true;
  }
  function quickCounts() {
    var all = 0, hubs = 0, calm = 0, budget = 0;
    rows.forEach(function (r) {
      var info = infoByRow.get(r); if (!info) return;
      all++;
      if (info.accepted >= 5000) hubs++;
      if (info.ratio > 0 && info.ratio <= 12) calm++;
      if (info.accepted > info.paid) budget++;
    });
    return { all: all, hubs: hubs, calm: calm, budget: budget };
  }
  function syncQuickChips() {
    var qc = quickCounts();
    qChips.forEach(function (b) {
      var k = b.getAttribute('data-qfilter');
      var on = k === quickFilter;
      var was = b.classList.contains('is-active');
      if (on && !was && window.PP && PP.spring && !PP.reduced()) PP.spring(b, { scale: 1 }, { from: { scale: 0.93 }, response: 0.34, damping: 0.7 }); /* выбор — лёгкий пружинный отклик */
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var lbl = b.querySelector('.reg-qcount');
      if (lbl && qc[k] != null) lbl.textContent = String(qc[k]);
    });
  }

  function updateHeaders() {
    headers.forEach(function (th) {
      var k = th.getAttribute('data-sort');
      var ind = th.querySelector('.sort-ind');
      if (k === sortKey) {
        th.setAttribute('aria-sort', sortDir === 'asc' ? 'ascending' : 'descending');
        if (ind) ind.textContent = sortDir === 'asc' ? '↑' : '↓';
      } else {
        th.setAttribute('aria-sort', 'none');
        if (ind) ind.textContent = '↕';
      }
    });
  }
  function syncSortSelect() {
    if (!sortSelect) return;
    var v = sortKey + '_' + sortDir;
    var opt = sortSelect.querySelector('option[value="' + v + '"]');
    sortSelect.value = opt ? v : 'custom';
  }
  function cardHtml(info) {
    var flipped = flippedRegions.has(info.name);
    var goHref = '/catalog.html?region=' + encodeURIComponent(info.name);
    var cmp = ratioCompare(info);
    var share = shareInfo(info);
    var meta = metaFor(info.name);
    var metaHtml = '';
    if (meta) {
      metaHtml = '<div class="rg-meta"><b>' + meta.vuz + '</b> ' + (meta.vuz === 1 ? 'вуз' : (meta.vuz >= 2 && meta.vuz <= 4 ? 'вуза' : 'вузов')) + ' в базе' +
        (meta.hostelPlaces ? ' · <b>' + NF.format(meta.hostelPlaces) + '</b> мест в общежитиях' : (meta.hostel ? ' · общежитие есть в ' + meta.hostel + ' вузах' : '')) + '</div>';
    }
    var ratioHtml = share ? '<div class="rg-ratio">'
      + '<div class="rg-ratio-head"><span>Бюджет <b>' + share.budget + '%</b></span><span>Платно <b>' + share.paid + '%</b></span></div>'
      + '<div class="rg-ratio-bar" role="img" aria-label="Доля бюджета ' + share.budget + ' процентов, платного ' + share.paid + ' процентов"><i style="width:' + share.budget + '%"></i></div>'
      + '</div>' : '';
    return '<article class="rgflip' + (flipped ? ' is-flipped' : '') + '" data-region="' + escHtml(info.name) + '">'
      + '<div class="rgflip-inner">'
      + '<section class="rgface rgfront" aria-hidden="' + (flipped ? 'true' : 'false') + '"' + (flipped ? ' inert' : '') + '>'
        + '<div class="rghead"><div class="rgname">' + escHtml(info.name) + '</div><span class="rgrank">#' + info.rank + '</span></div>'
        + '<div class="rgmetrics"><div><div class="rgbudget">' + escHtml(val(info.acceptedRaw)) + '</div><div class="rglabel">принято на бюджет</div></div>'
          + '<span class="rgcomp ' + ratioClass(info.ratio) + '">' + escHtml(val(info.ratioRaw)) + ' заявл./место</span></div>'
        + '<div class="rgfoot"><span>Платно: <strong>' + escHtml(val(info.paidRaw)) + '</strong></span>'
          + '<button type="button" class="rgflip-btn" data-reg-flip="open" aria-expanded="' + (flipped ? 'true' : 'false') + '">Детали и вузы ' + ICON.rotate + '</button></div>'
      + '</section>'
      + '<section class="rgface rgback" aria-hidden="' + (flipped ? 'false' : 'true') + '"' + (flipped ? '' : ' inert') + '>'
        + '<div class="rgback-head"><div class="rgback-title"><span class="rg-overline">#' + info.rank + ' · ВПО-1, 2025</span><b>' + escHtml(info.name) + '</b></div>'
          + '<button type="button" class="rg-unflip" data-reg-flip="close" aria-label="Свернуть карточку">' + ICON.arrowLeft + ' Назад</button></div>'
        + '<div class="rgback-scroll"><div class="rg-facts">'
          + '<span><i>Подано заявлений</i><b>' + escHtml(val(info.appsRaw)) + '</b></span>'
          + '<span><i>Принято на бюджет</i><b>' + escHtml(val(info.acceptedRaw)) + '</b></span>'
          + '<span><i>Принято платно</i><b>' + escHtml(val(info.paidRaw)) + '</b></span>'
        + '</div>'
        + '<div class="rg-cmp ' + cmp.cls + '">' + escHtml(cmp.text) + '</div>'
        + ratioHtml
        + metaHtml
        + '</div>'
        + '<div class="rgback-actions">'
          + '<a class="rg-btn-go" href="' + goHref + '">Вузы региона ' + ICON.arrowRight + '</a>'
          + '<a class="rg-btn-dorm" href="/obshchezhitie.html" title="10 вопросов про общежитие перед подачей документов">Общежитие: 10 вопросов</a>'
          + '<button type="button" class="rg-btn-ai" data-reg-ai="1" aria-label="Спросить ИИ об этом регионе" title="Спросить ИИ об этом регионе">' + ICON.spark + ' ИИ</button>'
        + '</div>'
      + '</section>'
      + '</div>'
      + '</article>';
  }
  function renderCards() {
    if (!grid) return;
    var visible = rows.filter(function (r) { return !r.hidden; });
    if (!visible.length) {
      grid.innerHTML = '<div class="reg-cards-empty">Регион не найден. Попробуй изменить запрос или сбросить фильтр.</div>';
      return;
    }
    grid.innerHTML = visible.map(function (r) { return cardHtml(infoByRow.get(r)); }).join('');
    if (window.PP && PP.reveal) PP.reveal(grid, '.rgflip', { step: 14, cap: 220, y: 10 }); /* поочерёдный вход */
  }
  function toggleRegCard(card, forceClose) {
    if (!card) return;
    var name = card.getAttribute('data-region') || '';
    var flipped = forceClose ? false : !card.classList.contains('is-flipped');
    card.classList.toggle('is-flipped', flipped);
    var inner = card.querySelector('.rgflip-inner');
    if (inner && window.PP && PP.flipY && !PP.reduced()) PP.flipY(inner, flipped ? 180 : 0); /* пружина: разворот из текущего угла */
    if (name) {
      if (flipped) flippedRegions.add(name);
      else flippedRegions.delete(name);
    }
    var front = card.querySelector('.rgfront');
    var back = card.querySelector('.rgback');
    var btn = card.querySelector('.rgflip-btn');
    if (front) {
      front.setAttribute('aria-hidden', flipped ? 'true' : 'false');
      if (flipped) front.setAttribute('inert', ''); else front.removeAttribute('inert');
    }
    if (back) {
      back.setAttribute('aria-hidden', flipped ? 'false' : 'true');
      if (flipped) back.removeAttribute('inert'); else back.setAttribute('inert', '');
    }
    if (btn) btn.setAttribute('aria-expanded', flipped ? 'true' : 'false');
  }
  function askAiRegion(name) {
    var info = infoByName.get(name);
    if (!info) return;
    var cmp = ratioCompare(info);
    var share = shareInfo(info);
    var meta = metaFor(name);
    var q = 'Какие сильные вузы и направления есть в регионе «' + info.name + '» и кому стоит рассматривать его как основной или запасной вариант?';
    var lines = [
      'Инструмент: страница «Приём по регионам» (ВПО-1 Минобрнауки, 2025; конкурс заявлений на бюджетное место).',
      'Регион: ' + info.name + ' (#' + info.rank + ' по числу принятых на бюджет).',
      'Подано заявлений на бюджет: ' + val(info.appsRaw) + '; принято на бюджет: ' + val(info.acceptedRaw) + '; принято платно: ' + val(info.paidRaw) + '.',
      'Конкурс: ' + val(info.ratioRaw) + ' заявл./место. ' + cmp.text + '.',
      share ? ('Доля бюджета в общем приёме: ' + share.budget + '%, платного: ' + share.paid + '%.') : '',
      meta ? ('В базе каталога: ' + meta.vuz + ' вузов, ' + meta.programs + ' программ; общежитие заявлено у ' + meta.hostel + ' вузов' + (meta.hostelPlaces ? ', суммарно ' + meta.hostelPlaces + ' мест' : '') + '; ВУЦ — ' + meta.military + ' вузов, спецстипендии — ' + meta.scholarships + ', лаборатории — ' + meta.labs + '.') : '',
      'Ограничение: это конкурс заявлений, а не проходной балл; данные 2025 года и не гарантия поступления в 2027.'
    ].filter(Boolean);
    var payload = { created_at: Date.now(), source: 'regions_card', context: lines.join('\n').slice(0, 1800), question: q, default_prompt: q };
    try {
      var raw = JSON.stringify(payload);
      sessionStorage.setItem('pp_ai_context_v1', raw);
      sessionStorage.setItem('5x5_ai_context', raw);
    } catch (e) {}
    var fab = document.getElementById('ppAiFab'), panel = document.getElementById('ppAiPanel');
    if (fab && panel) {
      if (panel.hidden) fab.click();
      var inp = document.getElementById('ppAiInput');
      if (inp) { inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); try { inp.focus(); } catch (e) {} }
      document.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      window.location.href = '/ai.html';
    }
  }
  function applyView(view, save) {
    mode = view === 'table' ? 'table' : 'cards';
    /* смена вида по нажатию — мягкий кросс-фейд (View Transitions), при загрузке — сразу */
    if (save && window.PP && PP.vt && !PP.reduced()) {
      try { localStorage.setItem('pp_regions_view_v1', mode); } catch (e) {}
      PP.vt(function () { applyView(view, false); }); return;
    }
    if (grid) grid.hidden = mode !== 'cards';
    if (tableWrap) tableWrap.hidden = mode !== 'table';
    viewBtns.forEach(function (b) {
      var on = b.getAttribute('data-view') === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (save) {
      try { localStorage.setItem('pp_regions_view_v1', mode); } catch (e) {}
    }
    if (mode === 'cards') renderCards();
  }

  function applySort() {
    rows.sort(function (a, b) {
      var va = value(a, sortKey), vb = value(b, sortKey), cmp;
      if (typeof va === 'string') cmp = va.localeCompare(vb, 'ru');
      else cmp = va - vb;
      if (cmp === 0 && sortKey !== 'rank') cmp = num(a, 'rank') - num(b, 'rank');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    rows.forEach(function (r) { tbody.appendChild(r); });
    if (emptyRow && emptyRow.parentNode === tbody) tbody.appendChild(emptyRow);
    updateHeaders();
    syncSortSelect();
    renderCards();
  }
  function applyFilter() {
    var q = norm(input ? input.value : '');
    var shown = 0;
    rows.forEach(function (r) {
      var info = infoByRow.get(r);
      var match = (!q || norm(info ? info.name : r.cells[1].textContent).indexOf(q) !== -1) && (!info || quickMatch(info));
      r.hidden = !match;
      if (match) shown++;
    });
    if (q && shown === 0) {
      if (!emptyRow) {
        emptyRow = document.createElement('tr');
        emptyRow.className = 'reg-empty';
        var td = document.createElement('td');
        td.colSpan = 6;
        td.textContent = 'Регион не найден. Попробуй изменить запрос или сбросить фильтр.';
        emptyRow.appendChild(td);
      }
      if (emptyRow.parentNode !== tbody) tbody.appendChild(emptyRow);
    } else if (emptyRow && emptyRow.parentNode) {
      emptyRow.parentNode.removeChild(emptyRow);
    }
    if (reset) reset.hidden = !q && quickFilter === 'all';
    if (count) {
      if (!q && quickFilter === 'all') count.textContent = 'Показаны все ' + rows.length + ' ' + pluralReg(rows.length);
      else if (shown) count.textContent = 'Найдено: ' + shown + ' из ' + rows.length;
      else count.textContent = 'Ничего не найдено';
    }
    renderCards();
  }

  headers.forEach(function (th) {
    function doSort() {
      var k = th.getAttribute('data-sort');
      if (!k) return;
      if (sortKey === k) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      else { sortKey = k; sortDir = firstDir[k] || 'desc'; }
      applySort();
    }
    th.addEventListener('click', doSort);
    th.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); doSort(); }
    });
  });
  if (input) {
    input.addEventListener('input', applyFilter);
    input.addEventListener('search', applyFilter);
  }
  if (reset) {
    reset.addEventListener('click', function () {
      if (input) input.value = '';
      quickFilter = 'all';
      syncQuickChips();
      applyFilter();
      if (input) input.focus();
    });
  }
  qChips.forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-qfilter') || 'all';
      quickFilter = (quickFilter === k && k !== 'all') ? 'all' : k;
      syncQuickChips();
      applyFilter();
    });
  });
  if (sortSelect) {
    sortSelect.addEventListener('change', function () {
      var v = sortSelect.value;
      if (v === 'custom') return;
      var i = v.lastIndexOf('_');
      if (i < 1) return;
      sortKey = v.slice(0, i);
      sortDir = v.slice(i + 1);
      applySort();
    });
  }
  viewBtns.forEach(function (b) {
    b.addEventListener('click', function () { applyView(b.getAttribute('data-view'), true); });
  });
  if (grid) {
    grid.addEventListener('click', function (e) {
      var flipBtn = e.target.closest('[data-reg-flip]');
      if (flipBtn) {
        e.preventDefault();
        toggleRegCard(flipBtn.closest('.rgflip'));
        return;
      }
      var aiBtn = e.target.closest('[data-reg-ai]');
      if (aiBtn) {
        e.preventDefault(); e.stopPropagation();
        var cardEl = aiBtn.closest('.rgflip');
        var rname = cardEl ? cardEl.getAttribute('data-region') : '';
        setTimeout(function () { askAiRegion(rname); }, 0);
        return;
      }
      if (e.target.closest('a,button')) return;
      var card = e.target.closest('.rgflip');
      if (!card) return;
      if (e.target.closest('.rgfront')) {
        if (window.getSelection && String(window.getSelection()).trim()) return;
        toggleRegCard(card);
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var card = grid.querySelector('.rgflip.is-flipped');
      if (card) {
        toggleRegCard(card, true);
        var btn = card.querySelector('.rgflip-btn');
        if (btn) btn.focus();
      }
    });
  }

  fetch('/regions-meta.json?v=20261220rm').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.byRegion) return;
    REGION_META = d.byRegion;
    renderCards();
  }).catch(function () {});

  var savedMode = 'cards';
  try {
    var m = localStorage.getItem('pp_regions_view_v1');
    if (m === 'table' || m === 'cards') savedMode = m;
  } catch (e) {}
  syncQuickChips();
  applySort();
  applyFilter();
  applyView(savedMode, false);
})();

