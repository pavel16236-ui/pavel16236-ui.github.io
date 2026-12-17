/* Ползунок баллов на карточке вуза: 100–310, синхронизирован с полем «Мои баллы»,
   подставляет балл из URL / кабинета / маршрута, сохраняет в браузере и URL,
   сразу пересчитывает статусы направлений и блок «Где ты теряешь баллы». */
(function () {
  'use strict';
  var mys = document.getElementById('mys');
  if (!mys) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function plural(n, forms) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2]; }
  function clampScore(v) { v = Math.round(Number(v)); if (!isFinite(v)) return null; return Math.max(100, Math.min(310, v)); }
  function getData() {
    try { if (typeof DATA !== 'undefined' && Array.isArray(DATA)) return DATA; } catch (e) {}
    var scripts = $$('script');
    for (var i = 0; i < scripts.length; i++) {
      var t = scripts[i].textContent || '';
      var m = t.match(/const\s+DATA\s*=\s*(\[[\s\S]*?\]);/);
      if (m) { try { return JSON.parse(m[1]); } catch (e) {} }
    }
    return [];
  }
  var DATA = getData();

  /* Если поле ввода уже есть — не дублируем разметку. */
  if (document.getElementById('mysRange')) return;

  var wrap = document.createElement('div');
  wrap.className = 'vsl-wrap';
  wrap.innerHTML =
    '<div class="vsl-head">' +
      '<span class="vsl-label">Ползунок баллов <span>100–310</span></span>' +
      '<span class="vsl-val" id="mysRangeVal" aria-hidden="true">—</span>' +
    '</div>' +
    '<input type="range" id="mysRange" class="vsl-range" min="100" max="310" step="1" value="240" aria-label="Ползунок баллов ЕГЭ, от 100 до 310">' +
    '<div class="vsl-summary is-empty" id="mysSummary" aria-live="polite">Двигай ползунок или введи балл</div>';
  mys.parentNode.insertBefore(wrap, mys.nextSibling);

  var range = document.getElementById('mysRange');
  var valEl = document.getElementById('mysRangeVal');
  var sumEl = document.getElementById('mysSummary');

  function persistScore(sc) {
    var p = load('pp_profile_v1', {}) || {};
    if (typeof p !== 'object' || Array.isArray(p)) p = {};
    p.score = sc == null ? '' : sc;
    save('pp_profile_v1', p);
  }

  function summaryFor(sc) {
    var arr = DATA || [], total = 0, above = 0, minGap = Infinity;
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      if (!p || p.min == null && p.med == null) continue;
      var med = p.med != null ? p.med : p.min;
      if (med == null) continue;
      total++;
      if (sc >= med) above++;
      else if (med - sc < minGap) minGap = med - sc;
    }
    if (!total) return 'Твой балл: ' + sc + ' · медиан нет в данных';
    if (above === total) return 'Твой балл: ' + sc + ' · выше медианы во всех ' + total + ' ' + plural(total, ['направлении', 'направлениях', 'направлениях']);
    return 'Твой балл: ' + sc + ' · до медианы не хватает ' + minGap;
  }

  function updateSummary(sc) {
    if (sc == null || !isFinite(sc)) {
      valEl.textContent = '—';
      sumEl.textContent = 'Двигай ползунок или введи балл';
      sumEl.classList.add('is-empty');
      return;
    }
    valEl.textContent = String(sc);
    sumEl.textContent = summaryFor(sc);
    sumEl.classList.remove('is-empty');
  }

  function syncRangeFromInput() {
    var raw = mys.value.trim();
    if (raw === '') { updateSummary(null); return; }
    var n = Number(raw);
    if (!isFinite(n)) { updateSummary(null); return; }
    range.value = String(clampScore(n));
    updateSummary(Math.round(n));
  }

  mys.addEventListener('input', function () {
    var raw = mys.value.trim();
    if (raw === '') { persistScore(null); syncRangeFromInput(); return; }
    var n = Number(raw);
    if (!isFinite(n)) return;
    persistScore(Math.round(n));
    syncRangeFromInput();
  });

  range.addEventListener('input', function () {
    var v = String(range.value);
    if (mys.value !== v) mys.value = v;
    /* Обновляем балл, статусы направлений, «Где ты теряешь баллы» и URL */
    try { mys.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    syncRangeFromInput();
  });

  /* Подстановка при открытии: URL → профиль/кабинет → маршрут (vuz-loss уже мог заполнить поле). */
  var sp = new URLSearchParams(location.search);
  var urlScore = sp.get('score');
  var initial = null;
  if (urlScore && /^\d+$/.test(urlScore)) {
    initial = clampScore(urlScore);
  } else {
    var prof = load('pp_profile_v1', null);
    if (prof && prof.score !== '' && prof.score != null && isFinite(Number(prof.score))) {
      initial = clampScore(prof.score);
    } else if (mys.value.trim() !== '' && isFinite(Number(mys.value))) {
      initial = clampScore(mys.value);
    } else {
      var rt = load('pp_route_v1', null);
      if (rt && rt.score && isFinite(Number(rt.score))) initial = clampScore(rt.score);
    }
  }

  if (initial !== null) {
    var cur = mys.value.trim();
    var apply = String(initial) !== cur;
    if (apply) mys.value = String(initial);
    try {
      if (apply || typeof score === 'undefined' || score === null) {
        mys.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } catch (e) {}
    range.value = String(initial);
    updateSummary(initial);
  } else {
    syncRangeFromInput();
  }

  $$('.score-panel .vnote').forEach(function (el) {
    el.textContent = 'Двигай ползунок или введи баллы в поле «Мои баллы» — категории пересчитаются во всех карточках направлений.';
  });
})();
