(function () {
  'use strict';

  var DATA_URL = '/olimpiady-data.json?v=20261220';
  var PAGE_SIZE = 20;
  var nf = new Intl.NumberFormat('ru-RU');
  var D = null;
  var state = { subject: '', level: '', vuz: '', search: '', limit: PAGE_SIZE, selected: null };
  var hayCache = [];
  var vuzIndex = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }
  function domainOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return String(url).slice(0, 48); }
  }
  function levelLabel(l) {
    return (D.meta.level_labels && D.meta.level_labels[String(l)]) || (l ? 'Уровень ' + l : 'Уровень не указан');
  }
  function egeNames(mask) {
    var out = [];
    var arr = D.ege_subjects || [];
    for (var i = 0; i < arr.length; i++) {
      if (mask & (1 << i)) out.push(arr[i]);
    }
    return out;
  }
  function shortList(names, max) {
    var shown = names.slice(0, max);
    var text = esc(shown.join(' · '));
    if (names.length > max) text += ' <span class="oly-inline-sep">· ещё ' + nf.format(names.length - max) + '</span>';
    return text;
  }

  function showError(text) {
    var list = $('oly-list');
    if (list) list.innerHTML = '<div class="oly-empty">' + esc(text) + '</div>';
    var c = $('oly-counter');
    if (c) c.textContent = '';
  }

  function setup(data) {
    D = data;
    var m = D.meta;
    $('olyStatCards').textContent = nf.format(m.cards_total);
    $('olyStatVuz').textContent = nf.format(m.universities_total);
    $('olyStatOkso').textContent = nf.format(m.okso_total);
    $('olyStatUrls').textContent = nf.format(m.urls_count);

    // Предметы
    var subjSel = $('oly-subject');
    subjSel.innerHTML = '<option value="">Все предметы (' + D.subjects.length + ')</option>' + D.subjects.map(function (name, i) {
      var cnt = (m.subjects_counts && m.subjects_counts[name]) || 0;
      return '<option value="' + i + '">' + esc(name) + ' · ' + nf.format(cnt) + '</option>';
    }).join('');

    // Уровни
    var levelSel = $('oly-level');
    var levelKeys = Object.keys(m.level_labels || {}).filter(function (k) { return m.levels && m.levels[k] != null; });
    levelSel.innerHTML = '<option value="">Любой уровень</option>' + levelKeys.map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(m.level_labels[k]) + ' · ' + nf.format(m.levels[k]) + '</option>';
    }).join('');

    // Вузы
    var vuzSel = $('oly-vuz');
    D.universities.forEach(function (name, i) { vuzIndex[name] = i; });
    vuzSel.innerHTML = '<option value="">Все вузы (' + nf.format(D.universities.length) + ')</option>' + D.universities.map(function (name, i) {
      return '<option value="' + i + '">' + esc(name) + '</option>';
    }).join('');

    var searchTimer = null;
    $('oly-search').addEventListener('input', function () {
      var v = this.value;
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.search = v; state.limit = PAGE_SIZE; clearSelection(); render();
      }, 180);
    });
    subjSel.addEventListener('change', function () { state.subject = this.value; state.limit = PAGE_SIZE; clearSelection(); render(); });
    levelSel.addEventListener('change', function () { state.level = this.value; state.limit = PAGE_SIZE; clearSelection(); render(); });
    vuzSel.addEventListener('change', function () { state.vuz = this.value; state.limit = PAGE_SIZE; clearSelection(); render(); });
    $('oly-reset').addEventListener('click', function () {
      state.subject = ''; state.level = ''; state.vuz = ''; state.search = ''; state.limit = PAGE_SIZE;
      subjSel.value = ''; levelSel.value = ''; vuzSel.value = ''; $('oly-search').value = '';
      clearSelection(); render();
    });
    $('oly-more').addEventListener('click', function () {
      state.limit += PAGE_SIZE; render();
    });
    $('oly-list').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.oly-btn-ai') : null;
      if (!btn) return;
      var idx = Number(btn.getAttribute('data-idx'));
      if (!D.items[idx]) return;
      selectForAi(idx);
    });
    // Ленивая отрисовка длинных списков вузов/ссылок внутри <details>
    $('oly-list').addEventListener('toggle', function (e) {
      var d = e.target;
      if (!d || !d.classList || !d.classList.contains('oly-details') || !d.open) return;
      var body = d.querySelector('.oly-details-body');
      if (!body || body.getAttribute('data-filled') === '1') return;
      var idx = Number(d.getAttribute('data-idx'));
      var kind = d.getAttribute('data-kind');
      var it = D.items[idx];
      if (!it) return;
      if (kind === 'vuz') {
        body.innerHTML = it.v.map(function (vi, k) {
          return (k ? '<span class="oly-inline-sep"> · </span>' : '') + esc(D.universities[vi] || '');
        }).join('');
      } else {
        body.innerHTML = '<div class="oly-doc-links">' + it.u.map(function (ui) {
          var url = D.urls[ui];
          return '<a class="oly-doc-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(url) + '">' +
            esc(domainOf(url)) + ' <span class="oly-doc-domain">↗</span></a>';
        }).join('') + '</div>';
      }
      body.setAttribute('data-filled', '1');
    }, true);

    $('olyMeta').textContent = 'Срез собран ' + String(m.generated_at || '').slice(0, 10) +
      ' · записей «вуз × ОКСО × уровень»: ' + nf.format(m.records) +
      ' · позиций «предмет → положение»: ' + nf.format(m.items_total) +
      ' · карточек: ' + nf.format(m.cards_total) +
      ' · валидных ссылок: ' + nf.format(m.urls_count) +
      ' (без ссылки: ' + nf.format(m.links_missing) + ', битых: ' + nf.format(m.links_invalid) + '). ' +
      m.source + '.';

    render();
  }

  function getHay(idx) {
    if (hayCache[idx]) return hayCache[idx];
    var it = D.items[idx];
    var o = D.okso[it.o] || {};
    var parts = [o.c, o.n, levelLabel(it.l), D.subjects[it.s] || ''];
    var ege = egeNames(it.e);
    if (ege.length) parts.push(ege.join(' '));
    var names = [];
    for (var i = 0; i < it.v.length; i++) names.push(D.universities[it.v[i]] || '');
    parts.push(names.join(' '));
    var hay = norm(parts.join(' '));
    hayCache[idx] = hay;
    return hay;
  }

  function filteredItems() {
    var out = [];
    var q = norm(state.search);
    var words = q ? q.split(' ').filter(Boolean) : [];
    var subj = state.subject === '' ? null : Number(state.subject);
    var lvl = state.level === '' ? null : Number(state.level);
    var vuz = state.vuz === '' ? null : Number(state.vuz);
    for (var i = 0; i < D.items.length; i++) {
      var it = D.items[i];
      if (subj !== null && it.s !== subj) continue;
      if (lvl !== null && it.l !== lvl) continue;
      if (vuz !== null && it.v.indexOf(vuz) === -1) continue;
      if (words.length) {
        var hay = getHay(i);
        var ok = true;
        for (var w = 0; w < words.length; w++) {
          if (hay.indexOf(words[w]) === -1) { ok = false; break; }
        }
        if (!ok) continue;
      }
      out.push(i);
    }
    return out;
  }

  function render() {
    if (!D) return;
    var found = filteredItems();
    var total = found.length;
    var shown = found.slice(0, state.limit);
    var counter = $('oly-counter');
    if (counter) {
      var f = '';
      if (state.subject !== '') f += ' · предмет: ' + esc(D.subjects[Number(state.subject)]);
      if (state.level !== '') f += ' · ' + esc(levelLabel(Number(state.level)));
      if (state.vuz !== '') f += ' · вуз: ' + esc(D.universities[Number(state.vuz)]);
      if (state.search.trim()) f += ' · поиск: «' + state.search.trim().slice(0, 40) + '»';
      counter.textContent = total
        ? 'Найдено: ' + nf.format(total) + ' из ' + nf.format(D.meta.cards_total) + ' карточек' + f
        : 'Ничего не найдено' + (f ? ' (' + f.replace(/^ · /, '') + ')' : '');
    }
    var list = $('oly-list');
    if (!total) {
      list.innerHTML = '<div class="oly-empty">Ничего не нашлось. Попробуй другой код ОКСО, предмет или вуз — или сбрось фильтры. В справочнике 289 кодов ОКСО и 946 вузов.</div>';
      $('oly-more').hidden = true;
      return;
    }
    list.innerHTML = shown.map(function (idx) { return cardHtml(idx); }).join('');
    $('oly-more').hidden = total <= state.limit;
    $('oly-more').textContent = 'Показать ещё (' + nf.format(Math.min(PAGE_SIZE, total - state.limit)) + ' из ' + nf.format(total - state.limit) + ')';
  }

  function docPreview(urls) {
    if (!urls.length) {
      return '<div class="oly-block"><b>Официальное положение:</b> в выгрузке для этой связки ссылки нет — уточните документ на сайте вуза или в приёмной комиссии.</div>';
    }
    var first = urls.slice(0, 2).map(function (ui) {
      var url = D.urls[ui];
      return '<a class="oly-doc-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" title="' + esc(url) + '">' +
        esc(domainOf(url)) + ' <span class="oly-doc-domain">↗</span></a>';
    }).join('');
    var html = '<div class="oly-block"><b>Официальные положения (' + nf.format(urls.length) + '):</b>' +
      '<div class="oly-doc-links">' + first + '</div>';
    if (urls.length > 2) {
      html += '<details class="oly-details" data-kind="docs" data-idx="__IDX__"><summary>Все ссылки (' + nf.format(urls.length) + ')</summary><div class="oly-details-body"></div></details>';
    }
    html += '</div>';
    return html;
  }

  function cardHtml(idx) {
    var it = D.items[idx];
    var o = D.okso[it.o] || { c: '', n: '' };
    var lvl = levelLabel(it.l);
    var subj = D.subjects[it.s] || '';
    var ege = egeNames(it.e);
    var vuzNames = it.v.map(function (vi) { return D.universities[vi] || ''; });
    var vuzPreview = shortList(vuzNames, 4);
    var vuzMore = '';
    if (vuzNames.length > 4) {
      vuzMore = '<details class="oly-details" data-kind="vuz" data-idx="' + idx + '"><summary>Все вузы (' + nf.format(vuzNames.length) + ')</summary><div class="oly-details-body"></div></details>';
    }
    var docs = docPreview(it.u).replace(/__IDX__/g, String(idx));
    return '<article class="oly-card' + (state.selected === idx ? ' is-selected' : '') + '" data-idx="' + idx + '">' +
      '<div class="oly-card-top">' +
        '<span class="oly-tag oly-tag-code">' + esc(o.c || 'ОКСО') + '</span>' +
        '<span class="oly-tag oly-tag-lvl">' + esc(lvl) + '</span>' +
        '<span class="oly-tag oly-tag-subj">' + esc(subj) + '</span>' +
      '</div>' +
      '<h3 class="oly-title">' + esc(o.n || 'Направление ' + (o.c || '')) + '</h3>' +
      '<p class="oly-dir">ОКСО ' + esc(o.c || '—') + ' · предмет «' + esc(subj) + '»</p>' +
      (ege.length ? '<p class="oly-ege"><b>Связанные ЕГЭ:</b> ' + shortList(ege, 5) + '</p>' : '') +
      '<div class="oly-block"><b>Вузы (' + nf.format(vuzNames.length) + '):</b> <span class="oly-vuz-preview">' + vuzPreview + '</span>' + vuzMore + '</div>' +
      docs +
      '<div class="oly-card-foot">' +
        '<span class="oly-counts">вузов: ' + nf.format(vuzNames.length) + ' · положений: ' + nf.format(it.u.length) + '</span>' +
        '<div class="oly-actions">' +
          '<a class="oly-btn-check" href="/bvi-check.html" title="Уровень РСОШ в справочнике не указан — проверьте право БВИ по своему диплому">Проверить право БВИ →</a>' +
          '<button type="button" class="oly-btn-ai" data-idx="' + idx + '">✦ Спросить ИИ</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function clearSelection() {
    state.selected = null;
    var sel = $('olyAiSelection');
    if (sel) sel.value = '';
    Array.prototype.forEach.call(document.querySelectorAll('.oly-card.is-selected'), function (c) { c.classList.remove('is-selected'); });
  }

  function selectionText(idx) {
    var it = D.items[idx];
    var o = D.okso[it.o] || { c: '', n: '' };
    var ege = egeNames(it.e);
    var vuzNames = it.v.map(function (vi) { return D.universities[vi] || ''; }).filter(Boolean);
    var docs = it.u.slice(0, 3).map(function (ui) { return D.urls[ui]; });
    return 'Справочник олимпиад по ОКСО: код ' + (o.c || '—') + ' «' + (o.n || '') + '», уровень образования: ' + levelLabel(it.l) +
      ', предмет: «' + (D.subjects[it.s] || '') + '». Вузов с такой связкой: ' + vuzNames.length + '.' +
      (ege.length ? ' Связанные ЕГЭ: ' + ege.slice(0, 10).join(', ') + '.' : '') +
      ' Вузы (первые ' + Math.min(8, vuzNames.length) + '): ' + vuzNames.slice(0, 8).join('; ') + '.' +
      ' Официальных ссылок на положения: ' + it.u.length + '.' +
      (docs.length ? ' Ссылки: ' + docs.join(' ; ') + '.' : '') +
      ' В исходной выгрузке нет названий конкретных олимпиад, уровней РСОШ I–III и явных льгот БВИ/100: наличие этой связи не гарантирует БВИ, вид льготы и минимальный балл ЕГЭ определяет вуз в своих правилах приёма.';
  }

  function selectForAi(idx) {
    var sel = $('olyAiSelection');
    if (sel) sel.value = selectionText(idx);
    state.selected = idx;
    Array.prototype.forEach.call(document.querySelectorAll('.oly-card'), function (c) {
      c.classList.toggle('is-selected', Number(c.getAttribute('data-idx')) === idx);
    });
    var fab = $('ppAiFab');
    setTimeout(function () {
      if (fab && $('ppAiPanel')) {
        var panel = $('ppAiPanel');
        if (panel.hidden) fab.click();
        else {
          var ev = new Event('input', { bubbles: true });
          document.dispatchEvent(ev);
        }
      } else {
        try {
          sessionStorage.setItem('pp_ai_context_v1', JSON.stringify({
            created_at: Date.now(),
            source: 'olimpiady_okso',
            context: selectionText(idx),
            question: 'Что значит эта связь олимпиады с направлением и что проверить в правилах вуза?'
          }));
        } catch (e) {}
        window.location.href = '/ai.html';
      }
    }, 0);
  }

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(setup)
    .catch(function () {
      showError('Не удалось загрузить olimpiady-data.json. Обнови страницу чуть позже.');
    });
})();
