/* Облегчённый ползунок баллов для коротких страниц /vuz/*.html.
   Сравнивает балл с колонками «Балл 2026» / «Проходной» (и «Медиана»/«Максимум», если они есть).
   Медианы по вузу, если её нет в таблице, не выдумывает. */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function plural(n, forms) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2]; }
  function clampScore(v) { v = Math.round(Number(v)); if (!isFinite(v)) return null; return Math.max(100, Math.min(310, v)); }
  function norm(s) { return String(s || '').replace(/\u00a0/g, ' ').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function numFrom(txt) {
    var t = String(txt || '').replace(/\u00a0/g, ' ').trim();
    if (!/^\d{2,3}(?:[.,]\d+)?$/.test(t)) return null;
    var n = parseFloat(t.replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function findCol(labels, names) {
    for (var k = 0; k < names.length; k++) {
      for (var i = 0; i < labels.length; i++) if (labels[i] === names[k]) return i;
    }
    for (var k2 = 0; k2 < names.length; k2++) {
      for (var j = 0; j < labels.length; j++) if (labels[j].indexOf(names[k2]) !== -1) return j;
    }
    return -1;
  }

  function inspectTable(table) {
    var ths = $$('thead th', table);
    var allTr = $$('tr', table);
    if (!ths.length && allTr.length) {
      var headTr = allTr[0];
      ths = $$('th', headTr);
    }
    if (!ths.length) return null;
    var labels = ths.map(function (th) { return norm(th.textContent); });
    var minIdx = findCol(labels, ['балл 2026', 'проходной', 'проходной балл', 'мин. балл', 'минимальный балл']);
    if (minIdx < 0) return null;
    var medIdx = findCol(labels, ['медиана']);
    var maxIdx = findCol(labels, ['максимум']);
    var numeric = 0, rowsTotal = 0, rows = [];
    allTr.forEach(function (tr) {
      if ($$('th', tr).length) return;
      var tds = $$('td', tr);
      if (!tds.length || !tds[minIdx]) return;
      rowsTotal++;
      var minV = numFrom(tds[minIdx].textContent);
      var medV = medIdx >= 0 && tds[medIdx] ? numFrom(tds[medIdx].textContent) : null;
      var maxV = maxIdx >= 0 && tds[maxIdx] ? numFrom(tds[maxIdx].textContent) : null;
      if (minV != null) numeric++;
      rows.push({ tr: tr, minCell: tds[minIdx], min: minV, med: medV, max: maxV, tag: null });
    });
    return { table: table, minIdx: minIdx, hasMed: medIdx >= 0, hasMax: maxIdx >= 0, numeric: numeric, total: rowsTotal, rows: rows };
  }

  function mount() {
    if (document.getElementById('vssPanel')) return;
    var tables = $$('table');
    if (!tables.length) return;
    var infos = tables.map(inspectTable).filter(Boolean);
    var best = null;
    infos.forEach(function (x) {
      if (!x.numeric) return;
      var rich = x.hasMed ? 1 : 0;
      if (!best) { best = x; return; }
      var bestRich = best.hasMed ? 1 : 0;
      if (rich > bestRich || (rich === bestRich && x.numeric > best.numeric)) best = x;
    });
    if (!best && infos.length) best = infos[0]; /* таблица есть, но баллы пустые — покажем честную подсказку */
    if (!best) return;

    var panel = document.createElement('div');
    panel.className = 'vss-panel';
    panel.id = 'vssPanel';
    panel.innerHTML =
      '<div class="vss-head">' +
        '<span class="vss-title">Твой балл · сравнение с таблицей</span>' +
        '<span class="vss-val" id="vssVal" aria-hidden="true">—</span>' +
      '</div>' +
      '<div class="vss-row">' +
        '<input class="vss-num" id="vssNum" type="number" min="100" max="310" inputmode="numeric" placeholder="Балл" aria-label="Мой балл от 100 до 310">' +
        '<input class="vss-range" id="vssRange" type="range" min="100" max="310" step="1" value="240" aria-label="Ползунок баллов ЕГЭ, от 100 до 310">' +
      '</div>' +
      '<div class="vss-summary is-empty" id="vssSummary" aria-live="polite">Двигай ползунок или введи балл</div>' +
      '<div class="vss-note" id="vssNote">Сравнение только с баллом 2026 из таблицы этого вуза; медианы по программам здесь нет — это облегчённый разбор.</div>';

    var firstTable = best.table;
    var host = firstTable.closest && firstTable.closest('.scroll') ? firstTable.closest('.scroll') : firstTable;
    if (host.parentNode) host.parentNode.insertBefore(panel, host);

    var numInput = document.getElementById('vssNum');
    var range = document.getElementById('vssRange');
    var valEl = document.getElementById('vssVal');
    var sumEl = document.getElementById('vssSummary');
    var noteEl = document.getElementById('vssNote');

    if (!best.numeric) {
      noteEl.textContent = 'В таблице этого вуза баллы 2026 не указаны — сравнивать нечего. Полные разборы с медианами есть на карточках 69 вузов.';
    } else if (best.hasMed) {
      noteEl.textContent = 'Сравнение с проходным, медианой и максимумом 2026 из таблицы этого вуза — облегчённый разбор, не гарантия поступления.';
    }

    function persistScore(sc) {
      var p = load('pp_profile_v1', {}) || {};
      if (typeof p !== 'object' || Array.isArray(p)) p = {};
      p.score = sc == null ? '' : sc;
      save('pp_profile_v1', p);
    }

    function syncURL(sc) {
      try {
        var u = new URL(location.href);
        if (sc == null) u.searchParams.delete('score');
        else u.searchParams.set('score', String(sc));
        history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
      } catch (e) {}
    }

    function applyRow(x, sc) {
      var r = x.tr;
      r.classList.remove('vss-row-ok', 'vss-row-mid', 'vss-row-bad');
      if (x.min == null) return;
      if (!x.tag) {
        x.tag = document.createElement('span');
        x.tag.className = 'vss-tag';
        x.minCell.appendChild(x.tag);
      }
      x.tag.className = 'vss-tag';
      x.tag.textContent = '';
      if (sc == null) return;
      var med = x.med != null ? x.med : null;
      if (best.hasMed && med != null) {
        if (sc >= med) {
          r.classList.add('vss-row-ok');
          x.tag.classList.add('ok');
          if (x.max != null && sc >= x.max) x.tag.textContent = 'выше максимума';
          else if (sc === med) x.tag.textContent = 'на уровне медианы';
          else x.tag.textContent = 'выше медианы на +' + Math.round(sc - med);
        } else if (sc >= x.min) {
          r.classList.add('vss-row-mid');
          x.tag.classList.add('mid');
          x.tag.textContent = 'до медианы +' + Math.max(1, Math.round(med - sc));
        } else {
          r.classList.add('vss-row-bad');
          x.tag.classList.add('bad');
          x.tag.textContent = 'нужно +' + Math.round(x.min - sc);
        }
      } else {
        if (sc >= x.min) {
          r.classList.add('vss-row-ok');
          x.tag.classList.add('ok');
          x.tag.textContent = sc === x.min ? 'на уровне 2026' : 'выше на +' + Math.round(sc - x.min);
        } else {
          r.classList.add('vss-row-bad');
          x.tag.classList.add('bad');
          x.tag.textContent = 'нужно +' + Math.round(x.min - sc);
        }
      }
    }

    function update(sc) {
      if (sc == null) {
        valEl.textContent = '—';
        sumEl.textContent = 'Двигай ползунок или введи балл';
        sumEl.classList.add('is-empty');
        best.rows.forEach(function (x) { applyRow(x, null); });
        return;
      }
      valEl.textContent = String(sc);
      sumEl.classList.remove('is-empty');
      if (!best.numeric) {
        sumEl.textContent = 'Твой балл: ' + sc + ' · в таблице этого вуза баллы 2026 не указаны';
        best.rows.forEach(function (x) { applyRow(x, sc); });
        return;
      }
      var ok = 0, mid = 0, bad = 0, no = 0, badMax = 0, midMax = 0;
      best.rows.forEach(function (x) {
        applyRow(x, sc);
        if (x.min == null) { no++; return; }
        if (best.hasMed && x.med != null) {
          if (sc >= x.med) ok++;
          else if (sc >= x.min) { mid++; midMax = Math.max(midMax, Math.ceil(x.med - sc)); }
          else { bad++; badMax = Math.max(badMax, Math.ceil(x.min - sc)); }
        } else if (sc >= x.min) ok++;
        else { bad++; badMax = Math.max(badMax, Math.ceil(x.min - sc)); }
      });
      if (best.hasMed) {
        sumEl.textContent = 'Твой балл: ' + sc + ' · выше медианы: ' + ok + ' · между: ' + mid + (mid && midMax ? ' (до +' + midMax + ')' : '') + ' · ниже проходного: ' + bad + (bad && badMax ? ' (до +' + badMax + ')' : '') + (no ? ' · без балла: ' + no : '');
      } else {
        sumEl.textContent = 'Твой балл: ' + sc + ' · выше/на уровне балла 2026: ' + ok + ' · ниже: ' + bad + (bad ? ' (до +' + badMax + ')' : '') + (no ? ' · без балла: ' + no : '');
      }
    }

    function setScore(sc, fromInput) {
      if (sc == null) {
        persistScore(null);
        syncURL(null);
      } else {
        persistScore(sc);
        syncURL(sc);
      }
      if (range.value !== String(sc == null ? range.value : clampScore(sc))) {
        if (sc != null) range.value = String(clampScore(sc));
      }
      if (!fromInput && numInput.value !== (sc == null ? '' : String(sc))) numInput.value = sc == null ? '' : String(sc);
      update(sc);
    }

    numInput.addEventListener('input', function () {
      var raw = numInput.value.trim();
      if (raw === '') { range.value = String(range.value); setScore(null, true); return; }
      var n = Number(raw);
      if (!isFinite(n)) return;
      range.value = String(clampScore(n));
      setScore(Math.round(n), true);
    });
    range.addEventListener('input', function () {
      var n = Number(range.value);
      numInput.value = String(n);
      setScore(n, false);
    });

    /* Подстановка: URL → профиль/кабинет → маршрут */
    var sp = new URLSearchParams(location.search);
    var initial = null;
    if (sp.get('score') && /^\d+$/.test(sp.get('score'))) {
      initial = clampScore(sp.get('score'));
    } else {
      var prof = load('pp_profile_v1', null);
      if (prof && prof.score !== '' && prof.score != null && isFinite(Number(prof.score))) initial = clampScore(prof.score);
      else {
        var rt = load('pp_route_v1', null);
        if (rt && rt.score && isFinite(Number(rt.score))) initial = clampScore(rt.score);
      }
    }
    if (initial != null) {
      numInput.value = String(initial);
      range.value = String(initial);
      setScore(initial, false);
    } else {
      update(null);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
