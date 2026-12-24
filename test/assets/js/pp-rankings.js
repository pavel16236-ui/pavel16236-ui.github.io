/* 5×5 · рейтинги вузов по официальным данным приёма-2026 */
(function () {
  'use strict';
  var root = document.getElementById('ppdRankApp');
  if (!root) return;
  var qEl = document.getElementById('ppdSearch');
  var regEl = document.getElementById('ppdRegFilter');
  var sortEl = document.getElementById('ppdSort');
  var onlyEl = document.getElementById('ppdOnlyScored');
  var countEl = document.getElementById('ppdCount');
  var bodyEl = document.getElementById('ppdRankBody');
  var nf = new Intl.NumberFormat('ru-RU');
  var state = { query: '', region: '', sort: 'avg', only: false, expanded: {}, limit: 100 };
  var data = null;

  function fmt(n) { return n === null || n === undefined ? '—' : nf.format(n); }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  fetch('assets/data/pp-rankings.json').then(function (r) { if (!r.ok) throw new Error('rank'); return r.json(); }).then(function (d) {
    data = d;
    var regions = {};
    d.vuz.forEach(function (v) { regions[v.region || '—'] = true; });
    Object.keys(regions).sort(function (a, b) { return a.localeCompare(b, 'ru'); }).forEach(function (rg) {
      var o = document.createElement('option'); o.value = rg; o.textContent = rg === '—' ? 'Регион не указан' : rg; regEl.appendChild(o);
    });
    qEl.addEventListener('input', function () { state.query = qEl.value.trim().toLowerCase(); state.limit = 100; render(); });
    regEl.addEventListener('change', function () { state.region = regEl.value; state.limit = 100; render(); });
    sortEl.addEventListener('change', function () { state.sort = sortEl.value; state.limit = 100; render(); });
    onlyEl.addEventListener('change', function () { state.only = onlyEl.checked; state.limit = 100; render(); });
    var moreBtn = document.getElementById('ppdMore');
    if (moreBtn) moreBtn.addEventListener('click', function () { state.limit += 100; render(); });
    bodyEl.addEventListener('click', function (e) {
      var row = e.target.closest('tr.ppd-row');
      if (!row) return;
      var name = row.getAttribute('data-name');
      state.expanded[name] = !state.expanded[name];
      render();
    });
    bodyEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var row = e.target.closest('tr.ppd-row');
      if (!row) return;
      e.preventDefault();
      state.expanded[row.getAttribute('data-name')] = !state.expanded[row.getAttribute('data-name')];
      render();
    });
    render();
  }).catch(function () {
    countEl.textContent = 'Не удалось загрузить рейтинг — обнови страницу';
  });

  function sorted(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      if (key === 'name') return a.name.localeCompare(b.name, 'ru');
      var av = a[key], bv = b[key];
      if (av === null || av === undefined) av = -Infinity;
      if (bv === null || bv === undefined) bv = -Infinity;
      if (av === bv) return a.name.localeCompare(b.name, 'ru');
      return bv - av;
    });
  }

  function render() {
    if (!data) return;
    var list = data.vuz.filter(function (v) {
      if (state.region && (v.region || '—') !== state.region) return false;
      if (state.only && v.avg === null) return false;
      if (state.query && (v.name + ' ' + (v.city || '') + ' ' + (v.region || '')).toLowerCase().indexOf(state.query) < 0) return false;
      return true;
    });
    list = sorted(list);
    var shown = list.slice(0, state.limit);
    var moreCount = list.length - shown.length;
    countEl.innerHTML = 'Показано <b>' + nf.format(shown.length) + '</b> из <b>' + nf.format(list.length) + '</b> вузов (всего в базе ' + nf.format(data.vuz.length) + ', с баллами 2026 — ' + nf.format(data.meta.with_scores) + ')';
    if (!list.length) {
      bodyEl.innerHTML = '<tr><td colspan="8"><div class="ppd-empty">Ничего не найдено — измени запрос или фильтр региона.</div></td></tr>';
      return;
    }
    var html = '';
    shown.forEach(function (v, i) {
      var open = !!state.expanded[v.name];
      var covCls = v.avg === null ? ' is-none' : (v.coverage < 50 ? ' is-low' : '');
      html += '<tr class="ppd-row' + (open ? ' is-open' : '') + '" tabindex="0" data-name="' + esc(v.name) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<td><div class="ppd-vuz"><span class="ppd-vuz__num">' + (i + 1) + '</span><span><span class="ppd-vuz__name">' + esc(v.name) + '</span><span class="ppd-vuz__city">' + esc(v.city || '—') + '</span></span></div></td>' +
        '<td>' + esc(v.region && v.region !== '—' ? v.region : '—') + '</td>' +
        '<td class="num">' + fmt(v.programs) + '</td>' +
        '<td class="num">' + fmt(v.places) + '</td>' +
        '<td class="num">' + fmt(v.paid) + '</td>' +
        '<td class="num"><span class="ppd-score">' + (v.avg === null ? '—' : String(v.avg).replace('.', ',') + ' ' + (v.max ? '· макс. ' + String(v.max).replace('.', ',') : '')) + '</span></td>' +
        '<td class="num"><span class="ppd-cov' + covCls + '">' + (v.avg === null ? 'нет' : v.coverage + '%') + '</span></td>' +
        '</tr>';
      html += '<tr class="ppd-detail" data-detail="' + esc(v.name) + '"' + (open ? '' : ' hidden') + '><td colspan="8">' + detailHtml(v) + '</td></tr>';
    });
    bodyEl.innerHTML = html;
    var more = document.getElementById('ppdMore');
    if (more) {
      more.hidden = moreCount <= 0;
      more.textContent = 'Показать ещё ' + Math.min(100, moreCount) + ' из ' + nf.format(moreCount);
    }
  }

  function detailHtml(v) {
    var progs = '';
    (v.top || []).forEach(function (p) {
      progs += '<div class="ppd-prog"><b>' + esc(p.n) + '</b><span>' + esc(p.code || '') + '</span><span>ср. балл ' + String(p.y26).replace('.', ',') + '</span>' +
        '<small>бюджетных мест: ' + esc(p.places || '—') + '</small></div>';
    });
    if (!progs) progs = '<div class="ppd-prog"><span>Нет опубликованных баллов 2026 по программам этого вуза.</span></div>';
    return '<div class="ppd-detail__box">' +
      '<div style="font:600 12px/1.3 \'Google Sans\',Arial,sans-serif;color:#5f6368">Топ-3 программы по среднему баллу 2026 · ' + esc(v.region || '—') + '</div>' + progs +
      '<div style="font:400 11.5px/1.45 \'Google Sans\',Arial,sans-serif;color:#80868b">Средний балл по вузу — ' + (v.avg === null ? 'нет данных' : String(v.avg).replace('.', ',')) + ' по ' + (v.programs ? Math.round(v.programs * v.coverage / 100) + ' из ' + v.programs + ' программ' : '0 программ') + '. Бюджетных мест: ' + fmt(v.places) + ', платных: ' + fmt(v.paid) + '.</div>' +
      '</div>';
  }
})();
