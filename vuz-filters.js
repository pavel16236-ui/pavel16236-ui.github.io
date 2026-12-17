/* Фильтры на карточке вуза: Бюджет / Платно / Все · Форма · Шанс (по приказу 2026).
   Работает поверх встроенного рендера карточки, сохраняет состояние в URL. */
(function () {
  'use strict';
  var list = document.getElementById('list');
  var mys = document.getElementById('mys');
  var q = document.getElementById('q');
  var sort = document.getElementById('sort');
  if (!list || !mys || !q || !sort) return;

  var state = { type: 'budget', form: 'all', chance: 'all', paid: [], paidAvailable: false, paidLoaded: false, paidSlug: '' };
  var panel = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var fmt = function (v) { return v == null || v === '' ? '—' : Number(v).toLocaleString('ru-RU'); };
  var QUESTION = function (s) { return String(s || '').replace(/\s+/g, ' ').trim(); };

  var FORM_LABEL = { all: 'Все формы', 'очная': 'Очная', 'очно-заочная': 'Очно-заочная', 'заочная': 'Заочная' };
  var CHANCE_LABEL = { all: 'Все', above: 'Выше медианы', mid: 'Между минимумом и медианой', below: 'Ниже минимума' };

  function paidItems() {
    return state.paid.map(function (p) {
      return { kind: 'paid', n: p.n, p: p.p, places: p.places, code: p.code, f: p.f || '', src: p.src || '' };
    });
  }
  function chanceOf(p) {
    if (typeof score === 'undefined' || score === null || p.min == null) return null;
    var med = p.med != null ? p.med : p.min;
    if (score >= med) return 'above';
    if (score >= p.min) return 'mid';
    return 'below';
  }
  function paidStatus(p) {
    if (typeof score === 'undefined' || score === null) return '';
    if (p.p == null) return '';
    if (score >= p.p) {
      var d = score - p.p;
      return '<span class="fitpill fit-ok">Платно: проходишь</span><span class="fitnote">' + (d > 0 ? '+' + d + ' к платному проходному' : 'на уровне платного проходного') + '</span>';
    }
    return '<span class="fitpill fit-no">Платно: нужно +' + (p.p - score) + '</span><span class="fitnote">до платного проходного</span>';
  }
  function filterByQueryForm(arr, isPaid) {
    var query = '';
    var qq = document.getElementById('q');
    if (qq) query = String(qq.value || '').trim().toLowerCase();
    var form = state.form;
    return arr.filter(function (p) {
      if (query && !String(p.n || '').toLowerCase().includes(query)) return false;
      var f = String(p.f || '').toLowerCase();
      if (form !== 'all' && f !== form) return false;
      return true;
    });
  }
  function countsAndLists() {
    var budgetAll = (typeof DATA !== 'undefined' && Array.isArray(DATA)) ? DATA.slice() : [];
    var paidAll = paidItems();
    var bQF = filterByQueryForm(budgetAll, false);
    var pQF = filterByQueryForm(paidAll, true);
    var chanceCounts = { all: bQF.length, above: 0, mid: 0, below: 0 };
    if (typeof score !== 'undefined' && score !== null) {
      bQF.forEach(function (p) { var c = chanceOf(p); if (c) chanceCounts[c]++; });
    }
    var bFiltered = state.chance !== 'all' && typeof score !== 'undefined' && score !== null
      ? bQF.filter(function (p) { return chanceOf(p) === state.chance; })
      : bQF;
    var typeCounts = {
      budget: bFiltered.length,
      paid: state.paidAvailable ? pQF.length : 0,
      all: 0
    };
    typeCounts.all = state.chance !== 'all' ? bFiltered.length : (bFiltered.length + (state.paidAvailable ? pQF.length : 0));
    var arr;
    if (state.type === 'paid') arr = pQF.slice();
    else if (state.type === 'all' && state.chance === 'all') arr = bQF.concat(pQF);
    else arr = bFiltered.slice();
    return { arr: arr, typeCounts: typeCounts, chanceCounts: chanceCounts, paidTotal: paidAll.length };
  }
  function sortArr(arr) {
    var mode = (typeof mode !== 'undefined') ? mode : (sort ? sort.value : 'min');
    var scoreOf = function (x) { return x.kind === 'paid' ? (x.p != null ? x.p : -1) : (x.min != null ? x.min : -1); };
    var cntOf = function (x) { return x.kind === 'paid' ? (x.places != null ? x.places : -1) : (x.cnt != null ? x.cnt : -1); };
    arr.sort(function (a, b) {
      if (mode === 'cnt') return cntOf(b) - cntOf(a);
      if (mode === 'name') return String(a.n).localeCompare(String(b.n), 'ru');
      return scoreOf(b) - scoreOf(a);
    });
    return arr;
  }
  function budgetCardHtml(p) {
    var sc = (typeof score !== 'undefined') ? score : null;
    var ref = (typeof refusePct !== 'undefined') ? refusePct : 0;
    var step = (p.max && p.cnt > 1) ? (p.max - p.min) / (p.cnt - 1) : 0;
    var refN = (ref > 0 && (p.cnt || 0) >= 5) ? Math.max(1, Math.round((p.cnt || 0) * ref / 100)) : 0;
    var eff = p.min - refN * step;
    var f = (typeof flag === 'function') ? flag(eff, p.max) : null;
    var cellsK = 1;
    if (sc !== null && p.max && p.min !== null) {
      var rel = (sc - eff) / ((p.max - eff) || 1);
      cellsK = Math.max(1, Math.min(10, Math.ceil(1 + 9 * rel)));
    }
    var srcUrl = (typeof SRC_URL !== 'undefined') ? SRC_URL : '';
    var srcLabel = (typeof SRC_LABEL !== 'undefined') ? SRC_LABEL : 'первоисточник';
    return '<article class="prog"><div class="head"><span class="name">' + p.n + '</span>' +
      (f ? '<span class="fitpill ' + f[1] + '">' + f[0] + '</span><span class="fitnote">' + f[2] + '</span>' : '') + '</div>' +
      '<div class="meta">' +
      '<div class="m"><span>' + (refN > 0 ? 'закрытие при ' + refN + ' отказах (оценка)' : 'закрытие 2026 (проходной)') + '</span><b>' + fmt(Math.round(eff)) + '</b></div>' +
      '<div class="m"><span>открытие 2026 (лучший)</span><b>' + fmt(p.max) + '</b></div>' +
      '<div class="m"><span>зачислено · медиана</span><b>' + fmt(p.cnt) + '</b> <small>· ' + fmt(p.med) + '</small></div>' +
      ((p.bvi || p.kv) ? '<div class="m"><span>кто уйдёт из конкурса</span><b>' + [(p.bvi ? 'БВИ ' + p.bvi : ''), (p.kv ? 'квоты ' + p.kv : '')].filter(Boolean).join(' · ') + '</b></div>' : '') +
      '<div class="m"><span>форма</span><b style="font-size:12px;font-family:Onest">' + (p.f || '—') + '</b></div>' +
      '</div>' +
      (sc !== null && p.max ?
        '<div class="kscale" aria-hidden="true">' + Array.from({ length: 10 }, function (_, i) { return '<i class="' + (i < cellsK ? 'f' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="klab">Устойчивость: ' + cellsK + ' из 10' + (cellsK === 10 ? ' — выше лучшего зачисленного' : '') + '</div>' : '') +
      '<button class="sim-btn" data-pn="' + esc(p.n) + '" data-f="' + esc(p.f) + '">Похожие по шансам</button>' +
      '<a class="src" href="' + srcUrl + '" target="_blank" rel="noopener noreferrer">первоисточник: ' + srcLabel + ' ↗</a>' +
      (sc !== null && p.min !== null ?
        '<div class="pband" aria-hidden="true">' +
        '<div class="pz" style="width:' + Math.max(0, Math.min(100, (p.min - 100) / 210 * 100)) + '%"></div>' +
        '<div class="pz inr" style="width:' + Math.max(0, Math.min(100, ((p.max || p.min + 40) - p.min) / 210 * 100)) + '%"></div>' +
        '<div class="pz" style="flex:1"></div>' +
        '<span class="pm" style="left:' + Math.max(0, Math.min(97, sc / 310 * 100)) + '%"></span>' +
        '</div>' +
        '<div class="plab">' + (sc >= (p.max || p.min + 40) ? 'Выше лучшего зачисленного — уверенно' : (sc >= p.min ? 'В диапазоне зачисленных — есть шанс' : 'Ниже закрытия — риск, добрать ' + (p.min - sc) + ' б.')) + '</div>' : '') +
      '<button class="add" data-n="' + p.n.replace(/"/g, '&quot;') + '">+ В мой план</button></div></article>';
  }
  function paidCardHtml(p) {
    var sc = (typeof score !== 'undefined') ? score : null;
    var pill = paidStatus(p);
    var form = p.f || '—';
    return '<article class="prog prog-paid"><div class="head"><span class="name">' + esc(p.n) + '</span>' + pill + '</div>' +
      '<div class="meta">' +
      '<div class="m"><span>платный проходной 2026</span><b>' + fmt(p.p) + '</b></div>' +
      '<div class="m"><span>платных мест 2026</span><b>' + (p.places != null ? fmt(p.places) : '—') + '</b></div>' +
      '<div class="m"><span>форма</span><b style="font-size:12px;font-family:Onest">' + esc(form) + '</b></div>' +
      (p.code ? '<div class="m"><span>код</span><b style="font-size:12px;font-family:Onest">' + esc(p.code) + '</b></div>' : '') +
      '</div>' +
      (p.src ? '<a class="src-pay" href="' + esc(p.src) + '" target="_blank" rel="noopener noreferrer">источник: каталог 2026 ↗</a>' : '<span class="src-pay">платные данные: каталог 2026</span>') +
      '<div class="vf-paid-note">Платный проходной и места — по каталогу 2026; стоимость уточняй в вузе.</div>' +
      '<button class="add" data-n="' + esc(p.n) + '">+ В мой план</button></div></article>';
  }
  function syncURL() {
    try {
      var u = new URL(location.href);
      function setp(k, v, def) { if (!v || v === def) u.searchParams.delete(k); else u.searchParams.set(k, v); }
      setp('type', state.type, 'budget');
      setp('form', state.form, 'all');
      setp('chance', state.chance, 'all');
      var qv = q.value.trim(); setp('q', qv, '');
      var sv = mys.value.trim(); setp('score', sv, '');
      if (sort && sort.value !== 'min') u.searchParams.set('sort', sort.value); else u.searchParams.delete('sort');
      history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
    } catch (e) {}
  }
  function renderFilters() {
    if (!panel) return;
    var c = countsAndLists();
    var btns = panel.querySelectorAll('[data-vf-type]');
    btns.forEach(function (b) {
      var v = b.getAttribute('data-vf-type');
      b.classList.toggle('on', state.type === v);
      if (v === 'paid') b.disabled = !state.paidAvailable;
      var num = c.typeCounts[v];
      var label = v === 'budget' ? 'Бюджет' : v === 'paid' ? 'Платно' : 'Все';
      b.innerHTML = label + ' <b>' + (v === 'paid' && !state.paidAvailable ? 'данных нет' : num) + '</b>';
    });
    panel.querySelectorAll('[data-vf-form]').forEach(function (b) {
      var v = b.getAttribute('data-vf-form');
      b.classList.toggle('on', state.form === v);
    });
    var noScore = !(typeof score !== 'undefined' && score !== null);
    var paidMode = state.type === 'paid';
    panel.querySelectorAll('[data-vf-chance]').forEach(function (b) {
      var v = b.getAttribute('data-vf-chance');
      b.classList.toggle('on', state.chance === v);
      b.disabled = noScore;
      b.innerHTML = CHANCE_LABEL[v] + ' <b>' + (noScore ? '—' : (v === 'all' ? c.chanceCounts.all : c.chanceCounts[v])) + '</b>';
    });
    var hint = panel.querySelector('#vfHint');
    if (hint) {
      if (noScore) hint.textContent = 'Сначала укажи баллы в поле «Мои баллы» — фильтр шанса станет активен.';
      else if (paidMode) hint.textContent = 'Шанс по медиане считается только для бюджета; выбери шанс — переключим на бюджетные направления. Для платных показан платный проходной 2026.';
      else if (!state.paidAvailable) hint.textContent = 'Платных проверенных данных по этому вузу нет — фильтр «Платно» недоступен. Бюджетные направления — по проверенным приказам.';
      else hint.textContent = 'Шанс — по приказу 2026: выше медианы / между минимумом и медианой / ниже минимума. Платно — по каталогу 2026, где есть данные; форма указана там, где известна.';
    }
    return c;
  }
  function newRender() {
    if (typeof cntEl !== 'undefined' && cntEl) {
      var lbl = document.getElementById('myScoreLabel');
      if (lbl) lbl.textContent = (typeof score !== 'undefined' && score !== null) ? score + ' баллов' : 'введи баллы';
    }
    var c = renderFilters();
    var arr = sortArr(c.arr);
    var shownN = (typeof shown !== 'undefined') ? shown : 12;
    var scoreNow = (typeof score !== 'undefined') ? score : null;
    var cntElNow = document.getElementById('cnt');
    if (cntElNow) {
      cntElNow.textContent = 'Найдено: ' + arr.length + ' · показано: ' + Math.min(shownN, arr.length) +
        (scoreNow !== null ? ' · категории от баллов ' + scoreNow : ' · введи баллы, чтобы увидеть категории шанса');
    }
    if (!arr.length) {
      list.innerHTML = '<div class="vf-empty"><b>Под эти фильтры ничего не подошло</b><p>Попробуй сбросить фильтры или выбрать «Все формы» / «Все».</p><button type="button" class="btn dark" data-vf-reset>Сбросить фильтры</button></div>';
    } else {
      list.innerHTML = arr.slice(0, shownN).map(function (p) { return p.kind === 'paid' ? paidCardHtml(p) : budgetCardHtml(p); }).join('');
    }
    var moreBtn = document.getElementById('more');
    if (moreBtn) moreBtn.hidden = arr.length <= shownN;
    syncURL();
  }
  function resetFilters() {
    state.type = 'budget'; state.form = 'all'; state.chance = 'all';
    q.value = '';
    // сообщаем встроенному обработчику, что поиск очищен
    q.dispatchEvent(new Event('input', { bubbles: true }));
    try { if (typeof shown !== 'undefined') shown = 12; } catch (e) {}
    newRender();
  }
  function buildPanel() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'vuzFilters';
    panel.className = 'vf-panel';
    panel.setAttribute('aria-label', 'Фильтры направлений');
    panel.innerHTML =
      '<div class="vf-row" role="group" aria-label="Тип мест"><span class="vf-label">Места</span>' +
        '<button type="button" class="vf-chip" data-vf-type="budget">Бюджет</button>' +
        '<button type="button" class="vf-chip" data-vf-type="paid">Платно</button>' +
        '<button type="button" class="vf-chip" data-vf-type="all">Все</button></div>' +
      '<div class="vf-row" role="group" aria-label="Форма обучения"><span class="vf-label">Форма</span>' +
        '<button type="button" class="vf-chip" data-vf-form="all">Все формы</button>' +
        '<button type="button" class="vf-chip" data-vf-form="очная">Очная</button>' +
        '<button type="button" class="vf-chip" data-vf-form="очно-заочная">Очно-заочная</button>' +
        '<button type="button" class="vf-chip" data-vf-form="заочная">Заочная</button></div>' +
      '<div class="vf-row" role="group" aria-label="Шанс по приказу 2026"><span class="vf-label">Шанс</span>' +
        '<button type="button" class="vf-chip" data-vf-chance="all">Все</button>' +
        '<button type="button" class="vf-chip" data-vf-chance="above">Выше медианы</button>' +
        '<button type="button" class="vf-chip" data-vf-chance="mid">Между минимумом и медианой</button>' +
        '<button type="button" class="vf-chip" data-vf-chance="below">Ниже минимума</button></div>' +
      '<div class="vf-foot"><span class="vf-hint" id="vfHint"></span><button type="button" class="vf-reset" id="vfReset">Сбросить фильтры</button></div>';
    var anchor = document.getElementById('cnt');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(panel, anchor);
    else list.parentNode.insertBefore(panel, list);
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('.vf-chip'); if (!b || b.disabled) return;
      if (b.hasAttribute('data-vf-type')) {
        var t = b.getAttribute('data-vf-type');
        if (t === 'paid' && !state.paidAvailable) return;
        state.type = t;
        if (t !== 'budget') state.chance = 'all';
      } else if (b.hasAttribute('data-vf-form')) {
        state.form = b.getAttribute('data-vf-form');
      } else if (b.hasAttribute('data-vf-chance')) {
        state.chance = b.getAttribute('data-vf-chance');
        if (state.chance !== 'all') state.type = 'budget';
      }
      try { if (typeof shown !== 'undefined') shown = 12; } catch (e2) {}
      newRender();
    });
    panel.querySelector('#vfReset').addEventListener('click', resetFilters);
    list.addEventListener('click', function (e) {
      if (e.target.closest('[data-vf-reset]')) resetFilters();
    });
  }
  function parseURL() {
    var sp = new URLSearchParams(location.search);
    var t = sp.get('type'); if (t === 'budget' || t === 'paid' || t === 'all') state.type = t;
    var fm = sp.get('form'); if (fm === 'all' || fm === 'очная' || fm === 'очно-заочная' || fm === 'заочная') state.form = fm;
    var ch = sp.get('chance'); if (ch === 'all' || ch === 'above' || ch === 'mid' || ch === 'below') state.chance = ch;
    if (state.type !== 'budget') state.chance = 'all';
    var qv = sp.get('q'); if (qv) { q.value = qv; q.dispatchEvent(new Event('input', { bubbles: true })); }
    var sv = sp.get('score'); if (sv && /^\d+$/.test(sv)) { mys.value = sv; mys.dispatchEvent(new Event('input', { bubbles: true })); }
    var st = sp.get('sort'); if (st && ['min', 'cnt', 'name'].indexOf(st) !== -1) { sort.value = st; sort.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function init() {
    buildPanel();
    renderFilters();
    // перехватываем встроенный render: все старые обработчики теперь вызывают наш
    try { render = newRender; } catch (e) { window.render = newRender; }
    parseURL();
    // загружаем платные данные каталога для этого вуза
    var slug = (location.pathname.match(/\/vuz-card\/([^\/]+)\.html/) || [])[1] || '';
    if (slug === 'hse-light') slug = 'hse';
    state.paidSlug = slug;
    fetch('/vuz-card-paid.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var e = d && d[slug];
        state.paid = (e && Array.isArray(e.programs)) ? e.programs : [];
        state.paidAvailable = state.paid.length > 0;
        if (!state.paidAvailable && state.type === 'paid') state.type = 'budget';
        newRender();
      }).catch(function () {
        state.paid = []; state.paidAvailable = false; newRender();
      });
    newRender();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
