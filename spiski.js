(function () {
  'use strict';

  var state = {
    index: null,
    search: null,
    indexPromise: null,
    searchPromise: null,
    vuzCache: new Map(),
    currentCode: null,
    currentVuz: null,
    matches: [],
    matchLimit: 60,
    searchSeq: 0
  };

  var NUM_FMT = new Intl.NumberFormat('ru-RU');

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function safeUrl(url) {
    return (typeof url === 'string' && /^https?:\/\//i.test(url)) ? url : '#';
  }

  function fmtNum(value) {
    if (value === null || value === undefined || isNaN(Number(value))) return '—';
    return NUM_FMT.format(Number(value));
  }

  function fmtScore(value) {
    if (value === null || value === undefined || value === '') return '—';
    var n = Number(value);
    if (isNaN(n)) return String(value);
    if (Math.round(n) === n) return String(Math.round(n));
    return String(n).replace('.', ',');
  }

  function plural(n, forms) {
    n = Math.abs(Number(n) || 0) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 === 1) return forms[0];
    if (n1 >= 2 && n1 <= 4) return forms[1];
    return forms[2];
  }

  function fmtDateTime(value) {
    if (!value) return '';
    var m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) return String(value);
    return m[3] + '.' + m[2] + '.' + m[1] + (m[4] ? ', ' + m[4] + ':' + m[5] : '');
  }

  function fmtCollected(value) {
    if (!value) return '—';
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    try {
      return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return String(value);
    }
  }

  function boolLabel(v) {
    if (v === true) return 'да';
    if (v === false) return 'нет';
    return '—';
  }

  function boolClass(v) {
    if (v === true) return 'yes';
    if (v === false) return 'no';
    return 'muted';
  }

  function boolFlagClass(v) {
    if (v === true) return 'yes';
    return 'muted';
  }

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function fetchJson(url) {
    return fetch(url, { headers: { 'Accept': 'application/json' }, cache: 'no-cache' }).then(function (resp) {
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      return resp.json();
    });
  }

  function getQuery() {
    return new URLSearchParams(window.location.search);
  }

  function setUrlParam(key, value, push) {
    var url = new URL(window.location.href);
    if (key) {
      url.searchParams.set(key, value);
      if (key === 'code') url.searchParams.delete('vuz');
      if (key === 'vuz') url.searchParams.delete('code');
    } else {
      url.searchParams.delete('code');
      url.searchParams.delete('vuz');
    }
    url.hash = '';
    var method = push ? 'pushState' : 'replaceState';
    window.history[method]({ ppSpiski: true }, '', url.toString());
  }

  /* ---------- загрузка данных ---------- */

  function loadIndex() {
    if (!state.indexPromise) {
      state.indexPromise = fetchJson('/spiski/index.json').then(function (data) {
        state.index = data;
        renderIndex(data);
        return data;
      }).catch(function (err) {
        state.indexPromise = null;
        showIndexError(err);
        throw err;
      });
    }
    return state.indexPromise;
  }

  function getSearch() {
    if (!state.searchPromise) {
      state.searchPromise = fetchJson('/spiski/search-index.json').then(function (data) {
        state.search = data;
        return data;
      }).catch(function (err) {
        state.searchPromise = null;
        throw err;
      });
    }
    return state.searchPromise;
  }

  function loadVuz(slug) {
    if (state.vuzCache.has(slug)) return state.vuzCache.get(slug);
    var p = fetchJson('/spiski/vuz/' + encodeURIComponent(slug) + '.json').catch(function (err) {
      state.vuzCache.delete(slug);
      throw err;
    });
    state.vuzCache.set(slug, p);
    return p;
  }

  /* ---------- рендер главной статистики и списка вузов ---------- */

  function showIndexError(err) {
    var box = $('#sp-stats');
    if (box) {
      box.innerHTML = '<div class="sp-error" style="grid-column:1/-1"><h3>Не удалось загрузить данные пилота</h3><p>Проверь соединение и обнови страницу. Файл данных: <a class="sp-src-link" href="/spiski/index.json">/spiski/index.json</a>.</p></div>';
    }
    var list = $('#sp-vuz-list');
    if (list) list.innerHTML = '<div class="sp-error"><h3>Список вузов временно недоступен</h3><p>Обнови страницу чуть позже.</p></div>';
    var meta = $('#sp-universities-meta');
    if (meta) meta.textContent = 'нет связи с данными';
    var status = $('#sp-result-status');
    if (status) status.textContent = 'Не удалось загрузить данные пилота. Обнови страницу.';
    console.error('spiski: index error', err);
  }

  function renderIndex(data) {
    var t = data.totals || {};
    var unis = data.universities || [];
    var countEl = $('#sp-uni-count');
    if (countEl) countEl.textContent = fmtNum(t.universities || unis.length) + ' ' + plural(t.universities || unis.length, ['вуз', 'вуза', 'вузов']);
    var count2 = $('#sp-uni-count-2');
    if (count2) count2.textContent = fmtNum(t.universities || unis.length) + ' ' + plural(t.universities || unis.length, ['вузу', 'вузам', 'вузам']);

    var stats = [
      { num: t.universities || unis.length, lbl: 'вузов в пилоте' },
      { num: t.groups || 0, lbl: 'конкурсных групп' },
      { num: t.rows || 0, lbl: 'строк в списках' },
      { num: t.groups_with_places || 0, lbl: 'групп с местами' }
    ];
    var statsBox = $('#sp-stats');
    if (statsBox) {
      statsBox.innerHTML = stats.map(function (s, i) {
        return '<div class="sp-stat"><span class="num">' + esc(fmtNum(s.num)) + '</span><span class="lbl">' + esc(s.lbl) + '</span></div>';
      }).join('');
    }
    renderVuzList(unis);
    var meta = $('#sp-universities-meta');
    if (meta) {
      meta.textContent = (t.groups || 0) ? (fmtNum(t.groups) + ' ' + plural(t.groups, ['группа', 'группы', 'групп']) + ' · ' + fmtNum(t.rows) + ' ' + plural(t.rows, ['строка', 'строки', 'строк'])) : 'данные загружены';
    }
  }

  function renderVuzList(unis) {
    var list = $('#sp-vuz-list');
    if (!list) return;
    if (!unis.length) {
      list.innerHTML = '<div class="sp-empty"><h3>Пока нет вузов</h3><p>Пилот ещё не собрал данные.</p></div>';
      return;
    }
    list.innerHTML = unis.map(function (u) {
      var st = u.stats || {};
      var tags = '<span class="sp-tag vuz">' + esc(u.campaign_year || 2026) + ' · приём</span>';
      if (u.status === 'partial') tags += '<span class="sp-tag warn">собрано частично</span>';
      if (st.ovp_rows && st.vpp_rows) tags += '<span class="sp-tag good">ОВП / ВПП</span>';
      else if (st.ovp_rows) tags += '<span class="sp-tag good">ОВП</span>';
      else if (st.vpp_rows) tags += '<span class="sp-tag good">ВПП</span>';
      if (st.groups_with_cutoff) tags += '<span class="sp-tag">граница мест</span>';
      if (!st.groups_with_places) tags += '<span class="sp-tag muted">места не публикуются</span>';
      var bits = [];
      bits.push('<span>' + esc(fmtNum(st.groups || 0)) + ' ' + plural(st.groups || 0, ['группа', 'группы', 'групп']) + '</span>');
      bits.push('<span>' + esc(fmtNum(st.rows || 0)) + ' ' + plural(st.rows || 0, ['строка', 'строки', 'строк']) + '</span>');
      bits.push('<span>' + esc(fmtNum(st.codes || 0)) + ' ' + plural(st.codes || 0, ['код', 'кода', 'кодов']) + '</span>');
      if (st.ovp_rows && st.vpp_rows) bits.push('<span>ОВП: ' + fmtNum(st.ovp_rows) + ' · ВПП: ' + fmtNum(st.vpp_rows) + '</span>');
      else if (st.ovp_rows) bits.push('<span>ОВП: ' + fmtNum(st.ovp_rows) + '</span>');
      else if (st.vpp_rows) bits.push('<span>ВПП: ' + fmtNum(st.vpp_rows) + '</span>');
      var formed = fmtDateTime(u.source_formed_at);
      return '<article class="sp-vuz-card">' +
        '<div class="sp-vuz-card-top">' + tags + '</div>' +
        '<h3>' + esc(u.name) + '</h3>' +
        '<p class="sub">' + esc(u.city) + (u.short_name && u.short_name !== u.name ? ' · ' + esc(u.short_name) : '') + '</p>' +
        '<div class="sp-vuz-mini">' + bits.join('') + '</div>' +
        (formed ? '<p class="sp-vuz-note">Последнее обновление среза: ' + esc(formed) + '</p>' : '') +
        (u.status === 'partial' && u.status_note ? '<p class="sp-vuz-note">' + esc(u.status_note) + '</p>' : '') +
        '<div class="sp-vuz-foot">' +
          '<button type="button" class="sp-btn sp-btn-dark" data-open-vuz="' + esc(u.slug) + '">Открыть группы →</button>' +
          '<a class="sp-src-link" href="' + esc(safeUrl(u.source_url)) + '" target="_blank" rel="noopener noreferrer">Первоисточник ↗</a>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  /* ---------- поиск по коду ---------- */

  function clearResultView() {
    setAiBox(false);
    var sec = $('#sp-result-section');
    if (sec) sec.hidden = true;
    var res = $('#sp-results');
    if (res) res.innerHTML = '';
    var status = $('#sp-result-status');
    if (status) status.textContent = '';
    state.matches = [];
  }

  function setStatus(html) {
    var el = $('#sp-result-status');
    if (el) el.innerHTML = html;
  }

  function renderNotFound(code, index) {
    setAiBox(false);
    var unis = (index && index.universities) || [];
    var names = unis.slice(0, 14).map(function (u) { return u.short_name || u.name; });
    var more = unis.length > names.length ? ' и ещё ' + (unis.length - names.length) : '';
    var list = names.length ? '<li>Вуз ещё не в пилоте. Сейчас собраны: ' + esc(names.join(', ')) + esc(more) + '.</li>' : '';
    setStatus('Код <b>' + esc(code) + '</b> не найден в пилоте.');
    var res = $('#sp-results');
    if (res) {
      res.innerHTML = '<div class="sp-empty">' +
        '<h3>Что проверить</h3>' +
        '<ul>' +
          list +
          '<li>Код мог попасть из другой колонки: нужен именно код из списка («Уникальный код» / «ID поступающего»), а не СНИЛС или паспорт.</li>' +
          '<li>Вуз мог обновить список после нашего сбора — открой официальный список вуза по ссылке в карточке и сверься там.</li>' +
          '<li>Один код заявления может встречаться в нескольких вузах и группах — проверь все совпадения в выдаче.</li>' +
        '</ul>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
          '<button type="button" class="sp-btn sp-btn-light" data-action="clear-search">Попробовать другой код</button>' +
          '<a class="sp-btn sp-btn-light" href="#sp-universities">Вузы пилота ↓</a>' +
        '</div>' +
      '</div>';
    }
  }

  function groupHas(group, key) {
    var rows = group.rows || [];
    for (var i = 0; i < rows.length; i++) {
      if (rows[i][key] !== null && rows[i][key] !== undefined) return true;
    }
    return false;
  }

  function boolMetric(label, value, flagMode) {
    var cls = flagMode ? boolFlagClass(value) : (value === true ? 'yes' : value === false ? 'no' : 'muted');
    if (!flagMode && value === null) cls = 'muted';
    return '<div class="sp-metric flag-' + cls + '"><span class="k">' + esc(label) + '</span><span class="v">' + esc(boolLabel(value)) + '</span></div>';
  }

  function cutoffHtml(group) {
    var places = group.places_total;
    var rows = group.rows_count || (group.rows || []).length;
    if (group.cutoff) {
      var c = group.cutoff;
      return '<div class="sp-cutoff"><b>Граница по числу мест:</b> ' + esc(fmtScore(c.score)) + ' ' +
        plural(c.score, ['балл', 'балла', 'баллов']) + ' — строка №' + esc(c.rank) + ' из ' + esc(fmtNum(rows)) +
        ', мест: ' + esc(fmtNum(c.places)) + '. <span class="sub">Это ориентир по опубликованному списку, а не официальный проходной балл: вуз может учитывать согласия, приоритеты и право на зачисление.</span></div>';
    }
    if (typeof places === 'number' && places > 0) {
      if (rows <= places) {
        return '<div class="sp-cutoff">Мест: ' + esc(fmtNum(places)) + ', строк: ' + esc(fmtNum(rows)) +
          '. Мест не меньше, чем строк, — границу по баллам не считаем. <span class="sub">Это не гарантия: решение по согласиям и приоритетам остаётся за вузом.</span></div>';
      }
      return '<div class="sp-cutoff">Число мест: ' + esc(fmtNum(places)) + '. Границу по баллам не считаем: вуз не дал балл строки на этой границе. <span class="sub">Смотри официальный список.</span></div>';
    }
    return '<div class="sp-cutoff">Число мест в этом списке не указано — границу не считаем. <span class="sub">Смотри статусы и пометки в строке и официальный список.</span></div>';
  }

  function resultCardHtml(vuz, group, row, code) {
    var hasConsent = groupHas(group, 'consent');
    var hasPriority = groupHas(group, 'priority');
    var hasOvp = groupHas(group, 'ovp');
    var hasVpp = groupHas(group, 'vpp');
    var hasRecommended = groupHas(group, 'recommended');
    var hasBvi = groupHas(group, 'bvi');
    var hasStatus = groupHas(group, 'status');
    var rowsCount = group.rows_count || (group.rows || []).length;

    var metrics = '';
    metrics += '<div class="sp-metric main"><span class="k">Сумма баллов</span><span class="v">' + esc(fmtScore(row.score)) + '</span></div>';
    metrics += '<div class="sp-metric"><span class="k">Место в списке</span><span class="v">' +
      (row.rank === null || row.rank === undefined ? '—' : '№ ' + esc(row.rank)) +
      (row.rank === null || row.rank === undefined ? '' : ' <small>из ' + esc(fmtNum(rowsCount)) + '</small>') + '</span></div>';
    if (hasConsent) metrics += boolMetric('Согласие', row.consent, false);
    if (hasPriority) metrics += '<div class="sp-metric"><span class="k">Приоритет</span><span class="v">' + (row.priority === null || row.priority === undefined ? '—' : esc(row.priority)) + '</span></div>';
    if (hasOvp) metrics += boolMetric('ОВП', row.ovp, true);
    if (hasVpp) metrics += boolMetric('ВПП', row.vpp, true);
    if (hasRecommended) metrics += boolMetric('Рекомендован сейчас', row.recommended, true);
    if (hasBvi) metrics += boolMetric('БВИ', row.bvi, true);
    if (hasStatus) metrics += '<div class="sp-metric"><span class="k">Статус в списке</span><span class="v" style="font-size:13px">' + esc(row.status || '—') + '</span></div>';

    var badges = [];
    badges.push('<span class="sp-tag">' + esc(vuz.campaign_year || 2026) + ' · приём</span>');
    if (group.level) badges.push('<span class="sp-tag">' + esc(group.level) + '</span>');
    if (group.form) badges.push('<span class="sp-tag">' + esc(group.form) + '</span>');
    if (group.basis) badges.push('<span class="sp-tag warn">' + esc(group.basis) + '</span>');
    if (typeof group.places_total === 'number') badges.push('<span class="sp-tag good">мест: ' + esc(fmtNum(group.places_total)) + '</span>');
    if (group.program_code) badges.push('<span class="sp-tag">' + esc(group.program_code) + '</span>');

    var formed = fmtDateTime(group.formed_at || vuz.source_formed_at);
    var sourceUrl = safeUrl(group.source_url || vuz.source_url);
    var officialUrl = safeUrl(vuz.source_url || '');
    var sourceHost = hostOf(sourceUrl) || hostOf(vuz.source_url) || 'источник';

    return '<article class="sp-result-card">' +
      '<div class="sp-result-head">' +
        '<div class="sp-result-vuz"><span class="sp-tag vuz">' + esc(vuz.short_name || 'Вуз в пилоте') + '</span>' +
          '<h3>' + esc(vuz.name) + '</h3>' +
          '<span class="city">' + esc(vuz.city) + ' · ' + esc(sourceHost) + '</span>' +
        '</div>' +
        '<span class="sp-code-pill">Код ' + esc(code) + '</span>' +
      '</div>' +
      '<div class="sp-group-title">' + esc(group.title) + '</div>' +
      '<div class="sp-badges">' + badges.join('') + '</div>' +
      '<div class="sp-metrics">' + metrics + '</div>' +
      (hasOvp || hasVpp ? '<div class="sp-result-extra">ОВП и ВПП — пометки из рейтинга Госуслуг, а не твой итоговый статус. <a class="sp-src-link" href="/ovp-vpp.html">Что они значат →</a></div>' : '') +
      cutoffHtml(group) +
      '<div class="sp-result-foot">' +
        '<div class="sp-dates">Обновлено в Госуслугах: ' + esc(formed || 'не указано') + '<br>Собрано: ' + esc(fmtCollected(vuz.fetched_at)) +
          (officialUrl && officialUrl !== '#' ? ' · <a class="sp-src-link" href="' + esc(officialUrl) + '" target="_blank" rel="noopener noreferrer">Официальный список вуза ↗</a>' : '') +
        '</div>' +
        '<div class="sp-actions">' +
          '<button type="button" class="sp-btn sp-btn-light" data-open-vuz="' + esc(vuz.slug) + '">Все группы вуза →</button>' +
          '<a class="sp-btn sp-btn-dark" href="' + esc(sourceUrl) + '" target="_blank" rel="noopener noreferrer">Источник (API Госуслуг) ↗</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function setAiBox(visible) {
    var box = $('#sp-ai-box');
    if (box) box.hidden = !visible;
  }

  function spiskiAiClean(value, max) {
    var t = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
    if (!t) return '';
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  function spiskiAiBool(value) {
    if (value === true) return 'да';
    if (value === false) return 'нет';
    return 'нет данных';
  }

  function spiskiAiLine(m, idx) {
    var v = m.vuz || {}, g = m.group || {}, r = m.row || {};
    var parts = [];
    parts.push('вуз: ' + (spiskiAiClean(v.name || v.short_name || 'не указан', 70)));
    if (v.city) parts.push('город: ' + spiskiAiClean(v.city, 30));
    parts.push('группа: ' + (spiskiAiClean(g.title || 'не указана', 105)));
    if (g.program_code) parts.push('код направления: ' + spiskiAiClean(g.program_code, 20));
    if (g.basis) parts.push('основа: ' + spiskiAiClean(g.basis, 40));
    if (g.places_total !== null && g.places_total !== undefined) parts.push('мест: ' + g.places_total);
    if (r.rank !== null && r.rank !== undefined) parts.push('место: ' + r.rank + (g.rows_count ? ' из ' + g.rows_count : ''));
    if (r.score !== null && r.score !== undefined) parts.push('сумма баллов: ' + fmtScore(r.score));
    parts.push('согласие: ' + spiskiAiBool(r.consent));
    if (r.priority !== null && r.priority !== undefined) parts.push('приоритет: ' + r.priority);
    parts.push('ОВП: ' + spiskiAiBool(r.ovp));
    parts.push('ВПП: ' + spiskiAiBool(r.vpp));
    if (r.recommended !== null && r.recommended !== undefined) parts.push('рекомендован сейчас: ' + spiskiAiBool(r.recommended));
    if (r.bvi !== null && r.bvi !== undefined) parts.push('БВИ: ' + spiskiAiBool(r.bvi));
    if (r.status) parts.push('статус: ' + spiskiAiClean(r.status, 50));
    return (idx + 1) + ') ' + parts.join('; ') + '.';
  }

  function buildSpiskiAiContext(matches) {
    if (!matches || !matches.length) return '';
    var vuzSet = {};
    matches.forEach(function (m) {
      var v = m.vuz || {};
      var k = v.slug || v.name || v.short_name || '';
      if (k) vuzSet[k] = true;
    });
    var total = matches.length;
    var vuzCount = Object.keys(vuzSet).length;
    var sorted = matches.slice().sort(function (a, b) {
      var aActive = a.row && (a.row.ovp === true || a.row.vpp === true || a.row.recommended === true) ? 0 : 1;
      var bActive = b.row && (b.row.ovp === true || b.row.vpp === true || b.row.recommended === true) ? 0 : 1;
      return aActive - bActive;
    });
    var year = (matches[0].vuz && matches[0].vuz.campaign_year) || 2026;
    var header = 'Инструмент: поиск по конкурсным спискам (пилот «Пять на пять», официальные данные Госуслуг за ' + year + ' год). ' +
      'Найдено строк: ' + total + '; вузов: ' + vuzCount + '. Уникальный код и персональные данные в контекст не передаются.';
    var rows = [];
    var used = header.length;
    for (var i = 0; i < sorted.length && rows.length < 10; i++) {
      var line = spiskiAiLine(sorted[i], rows.length);
      if (line.length > 400) line = line.slice(0, 397) + '…';
      if (used + 1 + line.length > 2240) break;
      rows.push(line);
      used += 1 + line.length;
    }
    var missing = total - rows.length;
    var note = missing > 0 ? '\nВ контекст включены ' + rows.length + ' ключевых строк из ' + total + ' (сначала строки с ОВП/ВПП или рекомендацией, затем остальные по порядку выдачи).' : '';
    return (header + '\n' + rows.join('\n') + note).slice(0, 2390);
  }

  function renderMatches(matches, totalCount) {
    var res = $('#sp-results');
    if (!res) return;
    setAiBox(false);
    if (!matches.length) {
      res.innerHTML = '<div class="sp-empty"><h3>Совпадений нет</h3><p>Похоже, данные обновились между загрузкой индекса и карточки. Обнови страницу и попробуй ещё раз.</p></div>';
      return;
    }
    var shown = matches.slice(0, state.matchLimit);
    res.innerHTML = shown.map(function (m) { return resultCardHtml(m.vuz, m.group, m.row, m.code); }).join('');
    if (totalCount > shown.length) {
      var more = document.createElement('div');
      more.style.display = 'flex';
      more.style.justifyContent = 'center';
      more.innerHTML = '<button type="button" class="sp-btn sp-btn-light" data-action="show-more-matches">Показать ещё (' + esc(totalCount - shown.length) + ')</button>';
      res.appendChild(more);
    }
    setAiBox(true);
  }

  function runSearch(rawCode, opts) {
    opts = opts || {};
    var code = String(rawCode || '').replace(/\s+/g, '').trim();
    var sec = $('#sp-result-section');
    var input = $('#sp-code');
    if (input && input.value !== code) input.value = code;
    if (!code) {
      if (input) input.focus();
      return;
    }
    state.currentCode = code;
    state.matchLimit = 60;
    state.matches = [];
    if (state.currentVuz) {
      state.currentVuz = null;
      var vuzSec = $('#sp-vuz-detail');
      if (vuzSec) vuzSec.hidden = true;
      var vuzBody = $('#sp-vuz-body');
      if (vuzBody) vuzBody.innerHTML = '';
    }
    var seq = ++state.searchSeq;
    if (sec) sec.hidden = false;
    setAiBox(false);
    if (opts.push !== false) setUrlParam('code', code, opts.push === true);
    setStatus('Ищем код <b>' + esc(code) + '</b> в официальных списках…');
    var res = $('#sp-results');
    if (res) res.innerHTML = '<div class="sp-empty"><h3>Загружаем данные…</h3><p>Первый поиск подгружает поисковый индекс пилота.</p></div>';
    var submitBtn = $('#sp-submit');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Ищем…'; }
    if (opts.scroll !== false) {
      if (sec && sec.scrollIntoView) {
        try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      }
    }

    Promise.all([loadIndex(), getSearch()]).then(function (vals) {
      if (seq !== state.searchSeq) return;
      var index = vals[0];
      var search = vals[1];
      var refs = null;
      if (search.codes && Object.prototype.hasOwnProperty.call(search.codes, code)) {
        refs = search.codes[code];
      } else if (search.codes) {
        var lower = code.toLowerCase();
        var key = Object.keys(search.codes).find(function (k) { return k.toLowerCase() === lower; });
        if (key) refs = search.codes[key];
      }
      if (!refs || !refs.length) {
        renderNotFound(code, index);
        return;
      }
      var slugs = [];
      var seen = {};
      refs.forEach(function (ref) {
        if (!seen[ref[0]]) { seen[ref[0]] = true; slugs.push(ref[0]); }
      });
      return Promise.all(slugs.map(function (slug) {
        return loadVuz(slug).then(function (vuz) { return { ok: true, slug: slug, vuz: vuz }; })
          .catch(function (err) { return { ok: false, slug: slug, err: err }; });
      })).then(function (loaded) {
        if (seq !== state.searchSeq) return;
        var vuzMap = {};
        var failedSlugs = [];
        loaded.forEach(function (item) {
          if (item.ok) vuzMap[item.slug] = item.vuz;
          else failedSlugs.push(item.slug);
        });
        var matches = [];
        refs.forEach(function (ref) {
          var vuz = vuzMap[ref[0]];
          if (!vuz || !vuz.groups) return;
          var group = vuz.groups[ref[1]];
          if (!group || !group.rows) return;
          var row = group.rows[ref[2]];
          if (!row) return;
          if (String(row.code).toLowerCase() !== code.toLowerCase()) return;
          matches.push({ vuz: vuz, group: group, row: row, code: code });
        });
        state.matches = matches;
        if (!matches.length) {
          setStatus('Код <b>' + esc(code) + '</b> найден в индексе, но карточки не совпали. Обнови страницу.');
          renderMatches([], 0);
          return;
        }
        var vuzCount = Object.keys(matches.reduce(function (acc, m) { acc[m.vuz.slug] = true; return acc; }, {})).length;
        var extraFail = failedSlugs.length ? ' Не удалось загрузить ' + failedSlugs.length + ' ' + plural(failedSlugs.length, ['вуз', 'вуза', 'вузов']) + '.' : '';
        setStatus('Найдено <b>' + fmtNum(matches.length) + '</b> ' + plural(matches.length, ['совпадение', 'совпадения', 'совпадений']) +
          ' в <b>' + fmtNum(vuzCount) + '</b> ' + plural(vuzCount, ['вузе', 'вузах', 'вузах']) + '.' + extraFail +
          ' Проверь официальный список по ссылке в карточке.');
        renderMatches(matches, matches.length);
      });
    }).catch(function (err) {
      if (seq !== state.searchSeq) return;
      console.error('spiski: search error', err);
      setAiBox(false);
      setStatus('Не удалось выполнить поиск.');
      if (res) {
        res.innerHTML = '<div class="sp-error"><h3>Ошибка загрузки</h3><p>Не получилось загрузить данные поиска. Проверь соединение и обнови страницу.</p></div>';
      }
    }).then(function () {
      if (seq === state.searchSeq && submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Найти';
      }
    });
  }

  function clearSearch(opts) {
    opts = opts || {};
    state.currentCode = null;
    state.matches = [];
    state.searchSeq++;
    var input = $('#sp-code');
    if (input) input.value = '';
    clearResultView();
    if (opts.url !== false) {
      if (state.currentVuz) setUrlParam('vuz', state.currentVuz, opts.push === true);
      else setUrlParam(null, null, opts.push === true);
    }
    if (opts.focus !== false && input) input.focus();
  }

  /* ---------- карточка вуза и группы ---------- */

  function groupTableHtml(group, gi) {
    var hasConsent = groupHas(group, 'consent');
    var hasPriority = groupHas(group, 'priority');
    var hasOvp = groupHas(group, 'ovp');
    var hasVpp = groupHas(group, 'vpp');
    var hasRecommended = groupHas(group, 'recommended');
    var hasBvi = groupHas(group, 'bvi');
    var hasStatus = groupHas(group, 'status');
    var cols = [
      { key: 'rank', label: '№', cls: 'num' },
      { key: 'code', label: 'Уникальный код', cls: 'code' },
      { key: 'score', label: 'Сумма баллов', cls: 'num' }
    ];
    if (hasConsent) cols.push({ key: 'consent', label: 'Согласие' });
    if (hasPriority) cols.push({ key: 'priority', label: 'Приоритет', cls: 'num' });
    if (hasOvp) cols.push({ key: 'ovp', label: 'ОВП' });
    if (hasVpp) cols.push({ key: 'vpp', label: 'ВПП' });
    if (hasRecommended) cols.push({ key: 'recommended', label: 'Рекомендован сейчас' });
    if (hasBvi) cols.push({ key: 'bvi', label: 'БВИ' });
    if (hasStatus) cols.push({ key: 'status', label: 'Статус' });

    var rows = group.rows || [];
    var hitCode = state.currentCode ? String(state.currentCode).toLowerCase() : null;

    function cell(col, r) {
      var val;
      var cls = col.cls || '';
      switch (col.key) {
        case 'rank': val = r.rank === null || r.rank === undefined ? '—' : String(r.rank); break;
        case 'score': val = fmtScore(r.score); break;
        case 'priority': val = r.priority === null || r.priority === undefined ? '—' : String(r.priority); break;
        case 'consent': val = boolLabel(r.consent); cls = boolClass(r.consent); break;
        case 'ovp': val = boolLabel(r.ovp); cls = boolFlagClass(r.ovp); break;
        case 'vpp': val = boolLabel(r.vpp); cls = boolFlagClass(r.vpp); break;
        case 'recommended': val = boolLabel(r.recommended); cls = boolFlagClass(r.recommended); break;
        case 'bvi': val = boolLabel(r.bvi); cls = boolFlagClass(r.bvi); break;
        case 'status': val = r.status || '—'; break;
        default: val = r[col.key];
      }
      return '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(val) + '</td>';
    }

    function rowHtml(r) {
      var hit = hitCode && String(r.code).toLowerCase() === hitCode;
      return '<tr' + (hit ? ' class="hit"' : '') + '>' + cols.map(function (c) { return cell(c, r); }).join('') + '</tr>';
    }

    var thead = '<thead><tr>' + cols.map(function (c) { return '<th' + (c.cls === 'num' ? ' class="num"' : '') + '>' + esc(c.label) + '</th>'; }).join('') + '</tr></thead>';
    return {
      colsCount: cols.length,
      shellHtml: '<div class="sp-table-wrap"><table class="sp-table"><caption style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">' + esc(group.title) + '</caption>' + thead + '<tbody></tbody></table></div>',
      rowHtml: rowHtml,
      rows: rows
    };
  }

  function renderGroupBody(detailsEl, group, gi) {
    if (detailsEl.dataset.rendered === '1') return;
    detailsEl.dataset.rendered = '1';
    var body = detailsEl.querySelector('.sp-acc-body');
    if (!body) return;
    body.innerHTML = cutoffHtml(group) + '<div class="sp-table-host"></div><div class="sp-table-more"></div>';
    var host = body.querySelector('.sp-table-host');
    var more = body.querySelector('.sp-table-more');
    var table = groupTableHtml(group, gi);
    host.innerHTML = table.shellHtml;
    var tbody = host.querySelector('tbody');
    var rows = table.rows;
    var shown = 0;
    var CHUNK = 200;

    function appendChunk(n) {
      var end = Math.min(rows.length, shown + n);
      var html = '';
      for (var i = shown; i < end; i++) html += table.rowHtml(rows[i]);
      tbody.insertAdjacentHTML('beforeend', html);
      shown = end;
      updateMore();
    }

    function updateMore() {
      if (!more) return;
      if (shown < rows.length) {
        more.innerHTML = '<span class="sp-meta">Показано ' + esc(fmtNum(shown)) + ' из ' + esc(fmtNum(rows.length)) + ' ' +
          plural(rows.length, ['строки', 'строк', 'строк']) + '</span>' +
          '<button type="button" class="sp-btn sp-btn-light" data-more="chunk">Показать ещё ' + Math.min(CHUNK, rows.length - shown) + '</button>' +
          (rows.length - shown > CHUNK ? '<button type="button" class="sp-btn sp-btn-light" data-more="all">Показать все</button>' : '');
        var chunkBtn = more.querySelector('[data-more="chunk"]');
        var allBtn = more.querySelector('[data-more="all"]');
        if (chunkBtn) chunkBtn.addEventListener('click', function () { appendChunk(CHUNK); });
        if (allBtn) allBtn.addEventListener('click', function () { appendChunk(rows.length - shown); });
      } else {
        more.innerHTML = rows.length > CHUNK ? '<span class="sp-meta">Показаны все ' + esc(fmtNum(rows.length)) + ' ' + plural(rows.length, ['строка', 'строки', 'строк']) + '</span>' : '';
      }
    }

    appendChunk(CHUNK);
  }

  function renderVuzDetail(vuz, uni) {
    var body = $('#sp-vuz-body');
    if (!body) return;
    var st = vuz.stats || {};
    var formed = fmtDateTime(vuz.source_formed_at);
    var sourceHost = hostOf(vuz.source_url) || '';
    var statItems = [
      { n: st.groups || 0, l: 'конкурсных групп' },
      { n: st.rows || 0, l: 'строк в списках' },
      { n: st.codes || 0, l: 'кодов внутри вуза' },
      { n: st.groups_with_cutoff || 0, l: 'групп с границей мест' }
    ];
    var html = '<div class="sp-vuz-detail-head">' +
      '<span class="sp-kicker">Вуз в пилоте · ' + esc(vuz.campaign_year || 2026) + ' · ' + esc(vuz.city) + '</span>' +
      '<h3>' + esc(vuz.name) + '</h3>' +
      '<p>' + (vuz.campaign_note ? esc(vuz.campaign_note) + '. ' : '') +
        'Официальный список вуза: <a class="sp-src-link" href="' + esc(safeUrl(vuz.source_url)) + '" target="_blank" rel="noopener noreferrer">' + esc(sourceHost || 'сайт вуза') + ' ↗</a></p>' +
      (vuz.status_note ? '<p><b>Об источнике:</b> ' + esc(vuz.status_note) + '</p>' : '') +
      '<div class="sp-vuz-stats">' + statItems.map(function (s) {
        return '<div class="sp-vuz-stat"><b>' + esc(fmtNum(s.n)) + '</b><span>' + esc(s.l) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="sp-dates">Последнее обновление среза: ' + esc(formed || 'не указано') + ' · Собрано: ' + esc(fmtCollected(vuz.fetched_at)) +
        (st.groups_with_places ? ' · групп с числом мест: ' + esc(fmtNum(st.groups_with_places)) : '') + '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
        '<a class="sp-btn sp-btn-light" href="/spiski/vuz/' + encodeURIComponent(vuz.slug) + '.json" download>Скачать JSON вуза</a>' +
      '</div>' +
    '</div>';

    if (!vuz.groups || !vuz.groups.length) {
      html += '<div class="sp-empty"><h3>В этом вузе пока нет групп</h3><p>Данные не собрались. Проверь первоисточник.</p></div>';
    } else {
      html += '<div class="sp-acc-list">' + vuz.groups.map(function (g, gi) {
        var tags = [];
        if (g.level) tags.push('<span class="sp-tag">' + esc(g.level) + '</span>');
        if (g.form) tags.push('<span class="sp-tag">' + esc(g.form) + '</span>');
        if (g.basis) tags.push('<span class="sp-tag warn">' + esc(g.basis) + '</span>');
        if (g.program_code) tags.push('<span class="sp-tag">' + esc(g.program_code) + '</span>');
        if (typeof g.places_total === 'number') tags.push('<span class="sp-tag good">мест: ' + esc(fmtNum(g.places_total)) + '</span>');
        if (g.cutoff) tags.push('<span class="sp-tag">граница: ' + esc(fmtScore(g.cutoff.score)) + '</span>');
        var meta = esc(fmtNum(g.rows_count || (g.rows || []).length)) + ' ' + plural(g.rows_count || (g.rows || []).length, ['строка', 'строки', 'строк']);
        return '<details class="sp-group-acc" data-group-index="' + gi + '">' +
          '<summary><span class="gtitle">' + esc(g.title) + '</span>' +
          '<span class="gmeta">' + meta + '</span>' +
          '<span class="gtags">' + tags.join('') + '</span></summary>' +
          '<div class="sp-acc-body"></div>' +
        '</details>';
      }).join('') + '</div>';
    }
    body.innerHTML = html;

    $all('details.sp-group-acc', body).forEach(function (details) {
      var gi = Number(details.getAttribute('data-group-index'));
      details.addEventListener('toggle', function () {
        if (details.open) {
          var g = vuz.groups[gi];
          if (g) renderGroupBody(details, g, gi);
        }
      });
    });
  }

  function openVuz(slug, opts) {
    opts = opts || {};
    slug = String(slug || '').trim();
    if (!slug) return;
    state.currentVuz = slug;
    var sec = $('#sp-vuz-detail');
    var body = $('#sp-vuz-body');
    var title = $('#sp-vuz-title');
    if (sec) sec.hidden = false;
    if (body) body.innerHTML = '<div class="sp-empty"><h3>Загружаем группы вуза…</h3><p>Это может занять пару секунд.</p></div>';
    if (title) title.textContent = 'Группы вуза';
    if (opts.push === true) setUrlParam('vuz', slug, true);
    return loadIndex().then(function (index) {
      var uni = (index.universities || []).find(function (u) { return u.slug === slug; });
      if (!uni) {
        if (title) title.textContent = 'Вуз не найден';
        if (body) body.innerHTML = '<div class="sp-empty"><h3>Этого вуза нет в пилоте</h3><p>Проверь список вузов на странице.</p><div style="margin-top:10px"><button type="button" class="sp-btn sp-btn-light" data-action="close-vuz">К списку вузов</button></div></div>';
        return;
      }
      if (title) title.textContent = 'Группы: ' + (uni.short_name || uni.name);
      return loadVuz(slug).then(function (vuz) {
        if (state.currentVuz !== slug) return;
        renderVuzDetail(vuz, uni);
        if (opts.scroll !== false && sec && sec.scrollIntoView) {
          try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
        }
      }).catch(function (err) {
        console.error('spiski: vuz load error', err);
        if (body) body.innerHTML = '<div class="sp-error"><h3>Не удалось загрузить группы</h3><p>Файл вуза не скачался. Обнови страницу или открой <a class="sp-src-link" href="/spiski/vuz/' + encodeURIComponent(slug) + '.json">JSON напрямую</a>.</p></div>';
      });
    }).catch(function (err) {
      console.error('spiski: openVuz error', err);
    });
  }

  function closeVuz(opts) {
    opts = opts || {};
    state.currentVuz = null;
    var sec = $('#sp-vuz-detail');
    if (sec) sec.hidden = true;
    var body = $('#sp-vuz-body');
    if (body) body.innerHTML = '';
    if (opts.url !== false) {
      if (state.currentCode) setUrlParam('code', state.currentCode, opts.push === true);
      else setUrlParam(null, null, opts.push === true);
    }
    var list = $('#sp-universities');
    if (opts.scroll !== false && list && list.scrollIntoView) {
      try { list.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
  }

  /* ---------- маршрутизация и события ---------- */

  function routeFromUrl(opts) {
    opts = opts || {};
    var params = getQuery();
    var code = params.get('code');
    var vuz = params.get('vuz');
    if (code) {
      var input = $('#sp-code');
      if (input) input.value = code;
      runSearch(code, { push: false, scroll: opts.scroll !== false });
    } else {
      if (state.currentCode) clearSearch({ url: false, focus: false });
    }
    if (vuz) {
      openVuz(vuz, { push: false, scroll: opts.scroll !== false });
    } else if (state.currentVuz) {
      closeVuz({ url: false, scroll: false });
    }
  }

  function init() {
    var form = $('#sp-search-form');
    var input = $('#sp-code');
    if (form && input) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var code = input.value.replace(/\s+/g, '').trim();
        if (!code) {
          input.focus();
          return;
        }
        runSearch(code, { push: true, scroll: true });
      });
      input.addEventListener('focus', function () {
        getSearch().catch(function () {});
      }, { once: true });
      input.addEventListener('input', function () {
        getSearch().catch(function () {});
      }, { once: true });
    }
    var clearBtn = $('#sp-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () { clearSearch({ push: false }); });
    var aiBtn = $('#sp-ask-ai');
    if (aiBtn) {
      aiBtn.addEventListener('click', function () {
        if (!state.matches || !state.matches.length) return;
        var ctx = buildSpiskiAiContext(state.matches);
        if (!ctx) return;
        try {
          sessionStorage.setItem('pp_ai_context_v1', JSON.stringify({
            created_at: Date.now(),
            source: 'spiski',
            context: ctx,
            question: 'Разбери найденные строки конкурсных списков: куда именно я прохожу сейчас, что значат ОВП и ВПП в этих строках и где нужно согласие?'
          }));
        } catch (e) {}
        window.location.href = '/ai.html';
      });
    }
    var vuzClose = $('#sp-vuz-close');
    if (vuzClose) vuzClose.addEventListener('click', function () { closeVuz({ push: false }); });

    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!(target instanceof Element)) return;
      var openVuzBtn = target.closest('[data-open-vuz]');
      if (openVuzBtn) {
        e.preventDefault();
        openVuz(openVuzBtn.getAttribute('data-open-vuz'), { push: true, scroll: true });
        return;
      }
      var actionEl = target.closest('[data-action]');
      if (actionEl) {
        var action = actionEl.getAttribute('data-action');
        if (action === 'clear-search') {
          e.preventDefault();
          clearSearch({ push: false, focus: true });
        } else if (action === 'close-vuz') {
          e.preventDefault();
          closeVuz({ push: false });
        } else if (action === 'show-more-matches') {
          e.preventDefault();
          state.matchLimit += 60;
          renderMatches(state.matches, state.matches.length);
        }
      }
    });

    window.addEventListener('popstate', function () { routeFromUrl({ scroll: false }); });

    // Первичная загрузка: сначала индекс, потом маршрут из URL.
    loadIndex().then(function () {
      routeFromUrl({ scroll: false });
    }).catch(function () {});
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
