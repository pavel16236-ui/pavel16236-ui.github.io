/* Карточка вуза: «Где ты теряешь баллы» — сравнение балла с минимумом/медианой приказа 2026 и проверка предметов ЕГЭ. */
(function () {
  'use strict';
  var scoreInput = document.getElementById('mys');
  if (!scoreInput) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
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
  if (!DATA.length) return;
  var slugMatch = location.pathname.match(/\/vuz-card\/([^\/]+)\.html/);
  var slug = slugMatch ? slugMatch[1] : '';
  var SUBJ_LABELS = { ru: 'Русский', ma: 'Математика', cs: 'Информатика', fl: 'Иностранный', so: 'Обществознание', hi: 'История', ph: 'Физика', ch: 'Химия', bi: 'Биология', ge: 'География', li: 'Литература' };
  var SUBJ_ORDER = ['ru', 'ma', 'cs', 'so', 'hi', 'ph', 'ch', 'bi', 'ge', 'li', 'fl'];
  var subjectsMap = null, subjectsLoaded = false;

  // балл из маршрута, если поле «Мои баллы» ещё пустое
  var savedRoute = load('pp_route_v1', null);
  if (savedRoute && savedRoute.score && !scoreInput.value) {
    scoreInput.value = savedRoute.score;
    try { scoreInput.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
  }
  function getScore() {
    var v = parseFloat(scoreInput.value);
    if (isFinite(v) && v >= 100) return Math.round(v);
    if (savedRoute && savedRoute.score) return Math.round(Number(savedRoute.score));
    return null;
  }
  function shortName(n) {
    n = String(n || '');
    // убираем факультет в начале, если он есть: «Финансовый факультет, Экономика, ...»
    var parts = n.split(',');
    if (parts.length > 2 && /факультет|институт|кафедра|отделени/i.test(parts[0])) return parts.slice(1).join(',').trim();
    return n;
  }
  function statusClass(score, min, med) {
    if (score < min) return 'bad';
    if (score < med) return 'mid';
    return 'ok';
  }
  function checkSubjects(combos, set) {
    var best = null;
    for (var i = 0; i < combos.length; i++) {
      var c = combos[i] || [];
      var missing = c.filter(function (x) { return !set[x]; });
      if (!missing.length) return { ok: true, missing: [] };
      if (!best || missing.length < best.length) best = missing;
    }
    return { ok: false, missing: best || [] };
  }
  function renderSubjectPart(userSubs) {
    var set = {}; userSubs.forEach(function (x) { set[x] = true; });
    var picks = SUBJ_ORDER.map(function (code) {
      return '<button type="button" data-sub="' + code + '" class="' + (set[code] ? 'on' : '') + '">' + esc(SUBJ_LABELS[code]) + '</button>';
    }).join('');
    var res;
    if (!subjectsLoaded) {
      res = '<div style="color:#9b9bb4;font-size:12px">Загружаем наборы ЕГЭ…</div>';
    } else if (!subjectsMap) {
      res = '<div style="color:#9b9bb4;font-size:12px">Для этого вуза наборы ЕГЭ пока не сопоставлены с приказом. Смотри предметы в <a href="/catalog.html" style="color:#c6f36b;text-decoration:underline">каталоге</a>.</div>';
    } else if (userSubs.length < 2) {
      res = '<div style="color:#9b9bb4;font-size:12px">Отметь свои предметы ЕГЭ — проверим, какие направления не подходят по набору.</div>';
    } else {
      var okN = 0, missN = 0, unknown = 0, missExamples = [];
      DATA.forEach(function (d, i) {
        var combos = subjectsMap[i];
        if (!combos || !combos.length) { unknown++; return; }
        var chk = checkSubjects(combos, set);
        if (chk.ok) { okN++; }
        else {
          missN++;
          missExamples.push({ name: shortName(d.n), missing: chk.missing });
        }
      });
      var sortedMiss = missExamples.sort(function (a, b) { return a.missing.length - b.missing.length; }).slice(0, 3);
      res = '<div class="vloss-subres">По предметам совпадает <b>' + okN + '</b> ' + plural(okN, ['направление', 'направления', 'направлений']) + ' · не хватает предметов в <b>' + missN + '</b>.</div>' +
        (sortedMiss.length ? '<ul>' + sortedMiss.map(function (x) {
          return '<li><b>' + esc(x.name) + '</b> — не хватает: ' + esc(x.missing.map(function (c) { return SUBJ_LABELS[c] || c; }).join(', ')) + '</li>';
        }).join('') + '</ul>' : '') +
        (unknown ? '<div style="color:#9b9bb4;font-size:11px;margin-top:5px">Ещё ' + unknown + ' программ без сопоставленного набора ЕГЭ — смотри в каталоге.</div>' : '');
    }
    return '<details class="vloss-subj"' + (userSubs.length ? ' open' : '') + '><summary>Предметы ЕГЭ: совпадают ли с направлениями? <small>отметь свои — проверим</small></summary>' +
      '<div class="vloss-subjbody"><div class="vloss-subpick">' + picks + '</div>' + res + '</div></details>';
  }
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; }

  var block = null;
  function ensureBlock() {
    if (block) return block;
    block = document.createElement('section');
    block.className = 'vloss'; block.id = 'vuzLoss';
    block.setAttribute('aria-labelledby', 'vuzLossTitle');
    block.innerHTML = '<div class="vloss-head"><div><div class="vloss-kicker">твой балл и приказ 2026</div><h3 id="vuzLossTitle">Где ты теряешь баллы</h3></div><div class="vloss-score" id="vlossScore">Балл не указан</div></div><div id="vlossBody"></div>';
    var allTitle = $$('.sec-title').filter(function (e) { return /Все\s+\d/.test(e.textContent || ''); })[0];
    if (allTitle && allTitle.parentNode) allTitle.parentNode.insertBefore(block, allTitle);
    else if ($('#cnt') && $('#cnt').parentNode) $('#cnt').parentNode.insertBefore(block, $('#cnt'));
    else if ($('#list') && $('#list').parentNode) $('#list').parentNode.insertBefore(block, $('#list'));
    block.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-sub]');
      if (!chip) return;
      var code = chip.getAttribute('data-sub');
      var subs = load('pp_subjects_v1', []) || [];
      var i = subs.indexOf(code);
      if (i >= 0) subs.splice(i, 1); else subs.push(code);
      save('pp_subjects_v1', subs);
      render();
    });
    return block;
  }

  function render() {
    ensureBlock();
    var score = getScore();
    var scoreEl = $('#vlossScore');
    var body = $('#vlossBody');
    if (!body) return;
    if (score === null) {
      scoreEl.textContent = 'Балл не указан';
      body.innerHTML = '<div class="vloss-empty">Введи баллы в поле «Мои баллы» выше или собери маршрут — покажем, где не хватает до минимума и медианы, и какие предметы ЕГЭ не совпадают. <a href="/cabinet.html">Собрать маршрут →</a></div>';
      return;
    }
    scoreEl.textContent = 'Твой балл: ' + score;
    var below = [], between = [], above = [], noData = 0;
    DATA.forEach(function (d, i) {
      if (d.min == null) { noData++; return; }
      var med = d.med != null ? d.med : d.min;
      if (score < d.min) below.push({ d: d, i: i, needMin: d.min - score, needMed: med - score, med: med });
      else if (score < med) between.push({ d: d, i: i, needMed: med - score, med: med });
      else above.push({ d: d, i: i, med: med });
    });
    below.sort(function (a, b) { return a.needMin - b.needMin; });
    between.sort(function (a, b) { return a.needMed - b.needMed; });
    var tiles = '<div class="vloss-grid"><div class="vloss-tile bad"><b>' + below.length + '</b><span>ниже минимума</span></div><div class="vloss-tile mid"><b>' + between.length + '</b><span>между минимумом и медианой</span></div><div class="vloss-tile ok"><b>' + above.length + '</b><span>выше медианы</span></div></div>';
    var lead = '', rows = '';
    if (below.length) {
      var f = below[0];
      lead = 'Ближе всего к минимуму: <b>' + esc(shortName(f.d.n)) + '</b> — не хватает <b>+' + f.needMin + '</b> до минимума и <b>+' + f.needMed + '</b> до медианы.';
      rows = below.slice(0, 4).map(function (x) {
        return '<div class="vloss-row"><div class="vn">' + esc(shortName(x.d.n)) + '<small>минимум ' + x.d.min + ' · медиана ' + x.med + '</small></div><div class="vg">+' + x.needMin + '<small>до минимума</small></div></div>';
      }).join('');
    } else if (between.length) {
      var m = between[0];
      lead = 'Минимум ты проходишь. До медианы ближе всего: <b>' + esc(shortName(m.d.n)) + '</b> — не хватает <b>+' + m.needMed + '</b>.';
      rows = between.slice(0, 4).map(function (x) {
        return '<div class="vloss-row"><div class="vn">' + esc(shortName(x.d.n)) + '<small>минимум ' + x.d.min + ' · медиана ' + x.med + '</small></div><div class="vg">+' + x.needMed + '<small>до медианы</small></div></div>';
      }).join('');
    } else if (above.length) {
      lead = 'Ты выше медианы в <b>' + above.length + '</b> ' + plural(above.length, ['программе', 'программах', 'программах']) + ' — выбирай, куда подавать.';
    } else {
      lead = 'В приказе по этому вузу нет программ с баллами для сравнения.';
    }
    var userSubs = load('pp_subjects_v1', []) || [];
    body.innerHTML = tiles + (lead ? '<p class="vloss-lead">' + lead + '</p>' : '') +
      (rows ? '<div class="vloss-list">' + rows + '</div>' : '') +
      renderSubjectPart(userSubs) +
      '<p class="vloss-note">Сравнение с баллами зачисленных по приказам 2026 · не вероятность и не гарантия поступления.' + (noData ? ' Без баллов в приказе: ' + noData + ' программ.' : '') + '</p>';
  }
  scoreInput.addEventListener('input', render);
  scoreInput.addEventListener('change', render);
  fetch('/vuz-subjects.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    subjectsLoaded = true;
    subjectsMap = d && slug && d[slug] ? d[slug] : null;
    render();
  }).catch(function () { subjectsLoaded = true; subjectsMap = null; render(); });
  render();
})();
