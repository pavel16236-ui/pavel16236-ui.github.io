(function () {
  'use strict';
  var LIMIT_STEP = 30;
  var state = { meta: null, rows: [], top: [], q: '', region: '', level: '', customer: '', orgId: '', vuzName: '', limit: LIMIT_STEP, ready: false };
  var nf = new Intl.NumberFormat('ru-RU');
  function plural(n, one, few, many) {
    n = Math.abs(Number(n) || 0) % 100;
    var n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 === 1) return one;
    if (n1 >= 2 && n1 <= 4) return few;
    return many;
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return n == null ? '—' : nf.format(n); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); }

  function customerNames(r) {
    var offers = Array.isArray(r.offers) ? r.offers : [];
    if (offers.length) return offers.map(function (o) { return o.name; });
    return Array.isArray(r.targets) ? r.targets : [];
  }
  function rowSearchText(r) {
    return norm([r.v, r.c, r.r, r.code, r.p, customerNames(r).join(' '), (r.prof || []).join(' ')].join(' '));
  }

  function filteredRows() {
    var q = norm(state.q);
    return state.rows.filter(function (r) {
      if (state.orgId && String(r.orgId) !== String(state.orgId)) return false;
      if (state.region && r.r !== state.region) return false;
      if (state.level && r.lvl !== state.level) return false;
      if (state.customer && customerNames(r).indexOf(state.customer) === -1) return false;
      if (q && rowSearchText(r).indexOf(q) === -1) return false;
      return true;
    });
  }

  function renderEmpty(text) {
    $('tList').innerHTML = '<div class="t-empty">' + esc(text) + '</div>';
    $('tMoreWrap').hidden = true;
  }

  function render() {
    if (!state.ready) return;
    var rows = filteredRows();
    var shown = rows.slice(0, state.limit);
    var placesSum = 0;
    rows.forEach(function (r) { if (typeof r.places === 'number') placesSum += r.places; });
    $('tCount').textContent = 'Найдено ' + nf.format(rows.length) + ' из ' + nf.format(state.rows.length) +
      ' конкурсов · целевых мест: ' + nf.format(placesSum);
    if (!rows.length) {
      renderEmpty('По этим условиям целевых конкурсов не найдено. Сбросьте фильтры или измените запрос.');
      return;
    }
    $('tList').innerHTML = shown.map(function (r) {
      var meta = [r.v, r.c, r.code, r.lvl, r.form].filter(Boolean).map(esc).join(' · ');
      var offers = Array.isArray(r.offers) ? r.offers : [];
      var items = [];
      if (offers.length) {
        offers.forEach(function (o) { items.push({ name: o.name, agreements: o.agreements, link: o.link }); });
      } else if (r.targets && r.targets.length) {
        r.targets.forEach(function (n) { items.push({ name: n }); });
      }
      var unresolved = typeof r.unresolved_targets === 'number' ? r.unresolved_targets : 0;
      var targets = '';
      if (items.length) {
        targets = '<div class="t-custs">' + items.map(function (it) {
          var label = it.name;
          if (typeof it.agreements === 'number') label += ' · ' + nf.format(it.agreements) + ' ' + plural(it.agreements, 'договор', 'договора', 'договоров') + ' по плану';
          var linkHtml = it.link ? '<a class="t-cust t-cust-link" href="' + esc(it.link) + '" target="_blank" rel="noopener noreferrer" title="Открыть предложение на Работе России">Работа России ↗</a>' : '';
          return '<span class="t-cust-wrap"><span class="t-cust">' + esc(label) + '</span>' + linkHtml +
            '<button type="button" class="t-offer-ai" data-row="' + esc(String(r.id)) + '" data-cust="' + esc(it.name) + '">Спросить ИИ →</button></span>';
        }).join('') + '</div>';
        if (unresolved > 0) {
          targets += '<div class="t-cust-none">Ещё ' + nf.format(unresolved) + ' ' + plural(unresolved, 'заказчик', 'заказчика', 'заказчиков') + ' не распознано из-за ошибки выгрузки Госуслуг — места по ним сохранены в статистике.</div>';
        }
      } else if (unresolved > 0) {
        targets = '<div class="t-cust-none">Заказчик не распознан из-за ошибки выгрузки Госуслуг — целевые места сохранены в статистике, уточните заказчика в правилах вуза.</div>';
      } else {
        targets = '<div class="t-cust-none">Заказчик не указан в данных Госуслуг — уточните в правилах вуза.</div>';
      }
      var placesText = (typeof r.places === 'number')
        ? '<b>' + nf.format(r.places) + '</b> ' + (r.places === 1 ? 'целевое место' : (r.places >= 2 && r.places <= 4 ? 'целевых места' : 'целевых мест'))
        : 'Число целевых мест не указано';
      var offersCount = offers.length;
      var agrSum = 0; var hasAgr = false;
      offers.forEach(function (o) {
        if (typeof o.agreements === 'number') { agrSum += o.agreements; hasAgr = true; }
      });
      var metrics = '<div class="t-metrics" aria-label="Места в конкурсе и предложения заказчиков">' +
        '<div class="t-metric"><span>целевых мест в конкурсе</span><b>' + (typeof r.places === 'number' ? nf.format(r.places) : '—') + '</b></div>' +
        '<div class="t-metric"><span>предложений от заказчиков</span><b>' + nf.format(offersCount) + '</b></div>' +
        '<div class="t-metric"><span>плановых договоров</span><b>' + (hasAgr ? nf.format(agrSum) : '—') + '</b></div>' +
        '</div>';
      return '<article class="t-card">' +
        '<h3>' + esc(r.p || 'Программа') + '</h3>' +
        '<p class="t-meta">' + meta + '</p>' +
        '<p class="t-places">' + placesText + '</p>' +
        metrics +
        '<p class="t-cust-label">Заказчики</p>' + targets +
        '</article>';
    }).join('');
    var more = $('tMoreWrap');
    if (rows.length > state.limit) {
      more.hidden = false;
      $('tMore').textContent = 'Показать ещё (' + nf.format(rows.length - state.limit) + ')';
    } else {
      more.hidden = true;
    }
  }

  function populateFilters() {
    var regions = Array.from(new Set(state.rows.map(function (r) { return r.r; }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    var levels = Array.from(new Set(state.rows.map(function (r) { return r.lvl; }).filter(Boolean)));
    var lvlOrder = ['Бакалавриат', 'Специалитет', 'Магистратура', 'Базовое высшее образование', 'Аспирантура'];
    levels.sort(function (a, b) {
      var ia = lvlOrder.indexOf(a), ib = lvlOrder.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    $('tRegion').innerHTML = '<option value="">Все регионы</option>' + regions.map(function (r) {
      return '<option value="' + esc(r) + '">' + esc(r) + '</option>';
    }).join('');
    $('tLevel').innerHTML = '<option value="">Все уровни</option>' + levels.map(function (l) {
      return '<option value="' + esc(l) + '">' + esc(l) + '</option>';
    }).join('');
    var customers = [], seenCust = {};
    state.rows.forEach(function (r) {
      customerNames(r).forEach(function (n) {
        if (n && !seenCust[n]) { seenCust[n] = true; customers.push(n); }
      });
    });
    customers.sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    var custSel = $('tCustomer');
    if (custSel) {
      custSel.innerHTML = '<option value="">Все заказчики</option>' + customers.map(function (c) {
        var label = c.length > 110 ? c.slice(0, 109) + '…' : c;
        return '<option value="' + esc(c) + '">' + esc(label) + '</option>';
      }).join('');
    }
  }

  function renderTop() {
    var top = (state.top || []).slice(0, 8);
    if (!top.length) { $('tTopChips').innerHTML = ''; return; }
    $('tTopChips').innerHTML = top.map(function (t) {
      return '<button type="button" class="t-top-chip" data-cust="' + esc(t.name) + '" title="Показать целевые конкурсы с этим заказчиком">' +
        esc(t.name) + ' <small>' + nf.format(t.competitions) + '</small></button>';
    }).join('');
  }

  function renderStats(meta) {
    $('tStatComps').textContent = fmt(meta.total_target_competitions);
    $('tStatPlaces').textContent = fmt(meta.total_target_places);
    $('tStatVuz').textContent = fmt(meta.universities);
    $('tStatCust').textContent = fmt(meta.unique_customers);
  }

  function askAi() {
    var rows = filteredRows();
    var places = 0;
    rows.forEach(function (r) { if (typeof r.places === 'number') places += r.places; });
    var examples = rows.slice(0, 5).map(function (r) {
      var offers = Array.isArray(r.offers) ? r.offers : [];
      var names = offers.length ? offers.map(function (o) { return o.name; }) : (r.targets || []);
      var agr = 0; var hasAgr = false; var link = '';
      offers.forEach(function (o) {
        if (typeof o.agreements === 'number') { agr += o.agreements; hasAgr = true; }
        if (!link && o.link) link = o.link;
      });
      return r.v + ' — ' + (r.p || '') + ' (целевых мест: ' + (r.places == null ? 'не указано' : r.places) +
        '; заказчики: ' + (names.length ? names.join(', ') : (r.unresolved_targets ? 'не распознаны (ошибка выгрузки)' : 'не указаны')) +
        (offers.length ? '; целевых предложений: ' + offers.length : '') +
        (hasAgr ? '; плановых договоров: ' + agr : '') +
        (link ? '; ссылка: ' + link : '') + ')';
    }).join('\n');
    var ctx = [
      'Инструмент: страница «Целевое обучение: заказчики и целевые места» (данные публичного API Госуслуг, приём-2026).',
      'Фильтры пользователя: запрос «' + (state.q || '') + '»; регион: ' + (state.region || 'любой') + '; уровень: ' + (state.level || 'любой') + '; заказчик: ' + (state.customer || 'любой') + '.',
      'Найдено целевых конкурсов: ' + rows.length + '; сумма целевых мест: ' + places +
        '; с предложениями заказчиков (customers): ' + rows.filter(function (r) { return Array.isArray(r.offers) && r.offers.length; }).length +
        '; конкурсов с нераспознанными заказчиками (ошибка выгрузки): ' + rows.filter(function (r) { return r.unresolved_targets; }).length + '.',
      examples ? ('Примеры из выдачи:\n' + examples) : 'По фильтрам ничего не найдено.',
      'Ограничение: данные 2026 года по уже скачанному срезу; число мест суммарное по целевой квоте, заказчик в выгрузке может быть не указан. Это не гарантия заключения договора и не замена правилам вуза. В приёме-2027 целевая квота зачисляется на основном этапе; согласие по целевой квоте — до 5 августа 12:00 мск.'
    ].join('\n').slice(0, 2300);
    var question = 'Как выбрать целевую программу и что проверить перед подачей?';
    var payload = {
      source: 'target_education',
      created_at: Date.now(),
      context: ctx,
      question: question,
      default_prompt: question
    };
    try {
      var raw = JSON.stringify(payload);
      sessionStorage.setItem('pp_ai_context_v1', raw);
      sessionStorage.setItem('5x5_ai_context', raw);
    } catch (e) {}
    window.location.href = '/ai.html';
  }

  function askAiOffer(row, custName) {
    if (!row) return;
    var offers = Array.isArray(row.offers) ? row.offers : [];
    var off = null;
    offers.forEach(function (o) { if (!off && o.name === custName) off = o; });
    var lines = [
      'Инструмент: страница «Целевое обучение: заказчики и целевые места» (данные публичного API Госуслуг, приём-2026).',
      'Выбранное предложение: ' + row.v + ' — ' + (row.p || '') +
        (row.c ? ', ' + row.c : '') + (row.code ? ', код ' + row.code : '') +
        (row.lvl ? ', ' + row.lvl : '') + (row.form ? ', ' + row.form : '') + '.',
      'Целевых мест по конкурсу: ' + (typeof row.places === 'number' ? row.places : 'не указано') + '.',
      'Заказчик: ' + custName + '.' + (off && typeof off.agreements === 'number' ? ' Плановых договоров: ' + off.agreements + '.' : ''),
      off && off.link ? 'Ссылка на предложение: ' + off.link + '.' : '',
      offers.length ? 'Всего предложений по конкурсу: ' + offers.length + '.' : '',
      'Ограничение: данные 2026 года; это не гарантия заключения договора. В приёме-2027 целевой конкурс идёт на основном этапе вместе с общим, согласие по целевой квоте — до 5 августа 12:00 мск. Условия договора, отработку и места сверяйте у заказчика и в правилах вуза.'
    ].filter(Boolean).join('\n').slice(0, 2300);
    var question = 'Что проверить по этому целевому предложению перед подачей и какие риски?';
    var payload = { source: 'target_education', created_at: Date.now(), context: lines, question: question, default_prompt: question };
    try {
      var raw = JSON.stringify(payload);
      sessionStorage.setItem('pp_ai_context_v1', raw);
      sessionStorage.setItem('5x5_ai_context', raw);
    } catch (e) {}
    window.location.href = '/ai.html';
  }

  function showOrgNotice() {
    var host = $('tList'); if (!host) return;
    var old = document.getElementById('tOrgNotice'); if (old && old.parentNode) old.parentNode.removeChild(old);
    if (!state.orgId) return;
    var note = document.createElement('div');
    note.id = 'tOrgNotice';
    note.className = 't-org-notice';
    note.innerHTML = 'Вуз: <b>' + esc(state.vuzName || ('ID ' + state.orgId)) + '</b><button type="button" id="tOrgClear">Показать все вузы</button>';
    host.parentNode.insertBefore(note, host);
    var btn = note.querySelector('#tOrgClear');
    if (btn) btn.addEventListener('click', function () {
      state.orgId = ''; state.vuzName = ''; state.limit = LIMIT_STEP;
      try {
        var u = new URL(location.href);
        u.searchParams.delete('orgId'); u.searchParams.delete('vuz');
        history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
      } catch (e) {}
      if (note.parentNode) note.parentNode.removeChild(note);
      render();
    });
  }
  function applyOrgFromUrl() {
    try {
      var sp = new URLSearchParams(location.search);
      var oid = (sp.get('orgId') || '').trim();
      var vn = (sp.get('vuz') || '').trim();
      if (oid) { state.orgId = oid; state.vuzName = vn; }
    } catch (e) {}
  }

  function init() {
    $('tList').innerHTML = '<div class="t-empty">Загружаем целевые конкурсы…</div>';
    fetch('/target-data.json?v=20261220').then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    }).then(function (d) {
      state.meta = d.meta || {};
      state.rows = Array.isArray(d.rows) ? d.rows : [];
      state.top = Array.isArray(d.top_customers) ? d.top_customers : [];
      state.ready = true;
      renderStats(state.meta);
      populateFilters();
      renderTop();
      applyOrgFromUrl();
      showOrgNotice();
      render();
    }).catch(function () {
      state.ready = false;
      $('tList').innerHTML = '<div class="t-empty">Не удалось загрузить данные целевого обучения. Обновите страницу чуть позже.</div>';
      $('tCount').textContent = 'Данные недоступны';
    });

    $('tQuery').addEventListener('input', function () {
      state.q = this.value; state.limit = LIMIT_STEP; render();
    });
    $('tRegion').addEventListener('change', function () {
      state.region = this.value; state.limit = LIMIT_STEP; render();
    });
    $('tLevel').addEventListener('change', function () {
      state.level = this.value; state.limit = LIMIT_STEP; render();
    });
    var custSelect = $('tCustomer');
    if (custSelect) custSelect.addEventListener('change', function () {
      state.customer = this.value; state.limit = LIMIT_STEP; render();
    });
    $('tList').addEventListener('click', function (e) {
      var b = e.target.closest('.t-offer-ai'); if (!b) return;
      var rid = b.getAttribute('data-row'), cust = b.getAttribute('data-cust');
      var row = state.rows.find(function (r) { return String(r.id) === String(rid); });
      askAiOffer(row, cust);
    });
    $('tReset').addEventListener('click', function () {
      state.q = ''; state.region = ''; state.level = ''; state.customer = ''; state.orgId = ''; state.vuzName = ''; state.limit = LIMIT_STEP;
      var on = document.getElementById('tOrgNotice'); if (on && on.parentNode) on.parentNode.removeChild(on);
      try { var u = new URL(location.href); u.searchParams.delete('orgId'); u.searchParams.delete('vuz'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } catch (e) {}
      $('tQuery').value = ''; $('tRegion').value = ''; $('tLevel').value = '';
      if ($('tCustomer')) $('tCustomer').value = '';
      render();
    });
    $('tTopChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cust]'); if (!b) return;
      var name = b.getAttribute('data-cust');
      state.region = ''; $('tRegion').value = '';
      state.level = ''; $('tLevel').value = '';
      var cs = $('tCustomer'), hasOpt = false;
      if (cs) { for (var i = 0; i < cs.options.length; i++) { if (cs.options[i].value === name) { hasOpt = true; break; } } }
      if (hasOpt) { state.customer = name; cs.value = name; state.q = ''; $('tQuery').value = ''; }
      else { state.customer = ''; if (cs) cs.value = ''; state.q = name; $('tQuery').value = name; }
      state.limit = LIMIT_STEP;
      render();
      $('tList').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('tMore').addEventListener('click', function () {
      state.limit += LIMIT_STEP; render();
    });
    $('tAskAi').addEventListener('click', askAi);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
