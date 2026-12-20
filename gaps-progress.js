/* Кабинет: единый прогресс «до приказа» (7 шагов) и «Карта пробелов» по темам ФИПИ. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var STEPS = [
    { id: 'profile', title: 'Профиль', hint: 'класс, город, цель', auto: true, action: 'profile', actLabel: 'Открыть профиль' },
    { id: 'scores', title: 'Баллы', hint: 'сумма ЕГЭ', auto: true, action: 'scores', actLabel: 'Указать баллы' },
    { id: 'route', title: 'Маршрут 5×5', hint: '5 вузов и направления', auto: true, action: 'route', actLabel: 'Собрать маршрут' },
    { id: 'subjects', title: 'Предметы и пробелы', hint: 'ЕГЭ и темы ФИПИ', auto: true, action: 'gaps', actLabel: 'Открыть карту пробелов' },
    { id: 'docs', title: 'Документы', hint: 'паспорт, аттестат, согласие', action: 'calendar', actLabel: 'Сроки и документы' },
    { id: 'submit', title: 'Подача', hint: 'через Госуслуги или вуз', action: 'plan', actLabel: 'Открыть план' },
    { id: 'order', title: 'Приказ', hint: 'проверить себя в приказе', action: 'orders', actLabel: 'Пример приказа' }
  ];
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function readRoute() { return load('pp_route_v1', null); }
  function hasRoute(r) { return !!(r && Array.isArray(r.top5) && r.top5.length); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; }
  function toast(msg, type) { if (window.PPUI) PPUI.toast(msg, type); }
  function openPanel(id) {
    if (id === 'gaps') {
      var panel = $('#panel-gaps');
      if (!panel) return;
      $$('.panel').forEach(function (p) { p.classList.toggle('on', p === panel); });
      $$('aside.menu a[data-panel]').forEach(function (a) { a.classList.toggle('on', a.dataset.panel === 'gaps'); });
      loadTopics();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    var link = $('aside.menu a[data-panel="' + id + '"]');
    if (link) { link.click(); return; }
    if (typeof window.showPanel === 'function') window.showPanel(id);
  }

  // ================= ПРОГРЕСС ДО ПРИКАЗА =================
  function gapsCount() {
    var g = load('pp_gaps_v1', {}) || {}, n = 0;
    Object.keys(g).forEach(function (s) { Object.keys(g[s] || {}).forEach(function (c) { if (g[s][c]) n++; }); });
    return n;
  }
  function stepState() {
    var profile = load('pp_profile_v1', {}) || {};
    var route = readRoute();
    var manual = load('pp_progress_v1', {}) || {};
    var subs = load('pp_subjects_v1', []);
    var done = {
      profile: !!(profile.cls || profile.city || profile.name),
      scores: !!(profile.score || (route && route.score)),
      route: hasRoute(route),
      subjects: !!(manual.subjects || (Array.isArray(subs) && subs.length >= 3) || gapsCount() > 0),
      docs: !!manual.docs,
      submit: !!manual.submit,
      order: !!manual.order
    };
    return done;
  }
  function renderProgress() {
    var card = $('#ppProgressCard');
    if (!card) return;
    var done = stepState(), total = STEPS.length;
    var n = STEPS.filter(function (s) { return done[s.id]; }).length;
    var pct = Math.round(n / total * 100);
    $('#ppProgressPct').textContent = pct + '%';
    var bar = $('#ppProgressBar'); bar.style.width = pct + '%';
    bar.parentNode.setAttribute('aria-valuenow', String(pct));
    $('#ppProgressCount').textContent = n + ' из ' + total + ' шагов · ' + pct + '%';
    $('#ppProgressSteps').innerHTML = STEPS.map(function (s, i) {
      var ok = !!done[s.id];
      var auto = !!s.auto;
      return '<button type="button" class="pp-step' + (ok ? ' done' : '') + (auto ? ' auto' : '') + '" data-pp-step="' + s.id + '"' + (auto ? '' : ' aria-pressed="' + (ok ? 'true' : 'false') + '"') + '>' +
        '<span class="pp-dot" aria-hidden="true">' + (ok ? '✓' : (i + 1)) + '</span>' +
        '<span style="min-width:0"><b>' + esc(s.title) + '</b><small>' + esc(s.hint) + '</small></span></button>';
    }).join('');
    var next = STEPS.filter(function (s) { return !done[s.id]; })[0];
    var nextEl = $('#ppProgressNext');
    if (!next) {
      nextEl.innerHTML = '<span><b>Все 7 шагов пройдены.</b> Сверяйся с приказом вуза и сроками подачи.</span><a class="btn dark" href="/calendar.html">Сроки приёмной кампании →</a>';
    } else {
      nextEl.innerHTML = '<span>Следующий шаг: <b>' + esc(next.title) + '</b></span><button type="button" class="btn dark" id="ppNextBtn" data-pp-action="' + next.action + '">' + esc(next.actLabel) + ' →</button>';
    }
  }
  function addProgressCard() {
    if (!$('#panel-plan') || $('#ppProgressCard')) return;
    var anchor = $('#ppStreakCard') || $('#panel-plan .card.hero') || $('#panel-plan');
    var card = document.createElement('section');
    card.className = 'card progress-card';
    card.id = 'ppProgressCard';
    card.setAttribute('aria-labelledby', 'ppProgressTitle');
    card.innerHTML = '<div class="pp-top"><div><span class="pp-kicker">до приказа</span><h2 id="ppProgressTitle">Прогресс поступления</h2></div><div class="pp-pct" id="ppProgressPct">0%</div></div>' +
      '<div class="pp-bar" role="progressbar" aria-label="Прогресс до приказа" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="ppProgressBar"></i></div>' +
      '<div class="pp-meta"><span id="ppProgressCount">0 из 7 шагов</span><a href="/calendar.html">Сроки приёмной кампании →</a></div>' +
      '<div class="pp-steps" id="ppProgressSteps"></div>' +
      '<div class="pp-next" id="ppProgressNext"></div>';
    anchor.insertAdjacentElement('afterend', card);
    card.addEventListener('click', function (e) {
      var nextBtn = e.target.closest('[data-pp-action]');
      if (nextBtn) {
        var action = nextBtn.getAttribute('data-pp-action');
        if (action === 'profile' || action === 'scores') {
          openPanel('profile');
          if (action === 'scores') setTimeout(function () { var el = $('#pScore'); if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 150);
        } else if (action === 'route') location.href = '/cabinet.html';
        else if (action === 'gaps') openPanel('gaps');
        else if (action === 'calendar') location.href = '/calendar.html';
        else if (action === 'plan') location.href = '/cabinet.html';
        else if (action === 'orders') location.href = '/prikazy/dvgups.html';
        return;
      }
      var step = e.target.closest('[data-pp-step]');
      if (!step) return;
      var id = step.getAttribute('data-pp-step');
      var def = STEPS.filter(function (s) { return s.id === id; })[0];
      if (!def) return;
      if (def.auto) {
        if (id === 'profile' || id === 'scores') openPanel('profile');
        else if (id === 'route') location.href = '/cabinet.html';
        else if (id === 'subjects') openPanel('gaps');
        return;
      }
      var manual = load('pp_progress_v1', {}) || {};
      var now = !stepState()[id];
      manual[id] = now;
      save('pp_progress_v1', manual);
      renderProgress();
      toast(now ? 'Шаг «' + def.title + '» отмечен' : 'Отметка снята');
    });
    renderProgress();
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#saveProfile')) setTimeout(renderProgress, 60);
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) renderProgress(); });
  }

  // ================= КАРТА ПРОБЕЛОВ =================
  var topicsData = null, topicsLoading = false, topicsError = false;
  var SUBJECT_CODES = { 'Русский язык': 'ru', 'Математика (профиль)': 'ma', 'Информатика': 'cs', 'Обществознание': 'so' };
  function gapState() { return load('pp_gaps_v1', {}) || {}; }
  function gapGoalHtml() {
    var r = readRoute();
    if (!hasRoute(r)) {
      return '<div class="gaps-goal"><b>Сначала собери маршрут</b>Покажем, сколько баллов не хватает до цели, и подскажем, какие темы из кодификатора ФИПИ разобрать первыми.<span class="gaps-goal-note">Темы пока не привязаны к баллам: официальной цены темы в баллах нет, поэтому не выдумываем «+5/+10/+15».</span></div>';
    }
    var g = r.top5[0], p = g.programs && g.programs[0], score = Number(r.score) || 0;
    var text, note = 'Ориентир по приказу 2026 — не гарантия поступления. Баллы за темы не выдумываем: в кодификаторе ФИПИ нет официальной цены темы в баллах.';
    if (!p) text = 'В первом вузе маршрута пока нет программы для сравнения.';
    else if (score < p.mn) text = 'До минимума первого направления не хватает <b>+' + (p.mn - score) + '</b>, до медианы — <b>+' + (p.md - score) + '</b>.';
    else if (score < p.md) text = 'Ты уже выше минимума. До медианы первого направления не хватает <b>+' + (p.md - score) + '</b>.';
    else text = 'Ты выше медианы первого направления на <b>+' + (score - p.md) + '</b> — можно целиться выше.';
    return '<div class="gaps-goal"><b>Цель: ' + esc(g.vuz.vuz) + ' · ' + esc(p.name) + '</b>' + text + '<span class="gaps-goal-note">' + note + '</span></div>';
  }
  function renderGaps() {
    var el = $('#gapsContent');
    if (!el) return;
    if (topicsError) {
      el.innerHTML = '<div class="gaps-error"><b>Не удалось загрузить темы ФИПИ</b><span>Проверь соединение и попробуй ещё раз.</span><button type="button" class="btn light" id="gapsRetry">Повторить</button></div>';
      var rb = $('#gapsRetry'); if (rb) rb.onclick = function () { topicsError = false; loadTopics(true); };
      return;
    }
    if (!topicsData) {
      el.innerHTML = '<div class="state-line" role="status"><span class="spinner" aria-hidden="true"></span> Загружаем темы ФИПИ…</div>';
      return;
    }
    var state = gapState();
    var userSubs = load('pp_subjects_v1', []) || [];
    var subjects = topicsData.subjects || {};
    var weakList = [];
    Object.keys(state).forEach(function (subj) {
      Object.keys(state[subj] || {}).forEach(function (code) {
        if (!state[subj][code]) return;
        var info = subjects[subj];
        var it = info && (info.items || []).filter(function (x) { return String(x.code) === String(code); })[0];
        if (it) weakList.push(subj + ': ' + it.title);
      });
    });
    var openSubject = function (subj) { return userSubs.indexOf(SUBJECT_CODES[subj]) !== -1; };
    var anyOpen = Object.keys(subjects).some(openSubject);
    if (!anyOpen) anyOpen = false;
    var subjectsHtml = Object.keys(subjects).map(function (subj, idx) {
      var info = subjects[subj] || {}, items = info.items || [];
      var subWeak = items.filter(function (it) { return state[subj] && state[subj][it.code]; }).length;
      var isOpen = openSubject(subj) || (!Object.keys(subjects).some(openSubject) && (subj === 'Русский язык' || (idx === 0 && !subjects['Русский язык'])));
      var topicsHtml = items.map(function (it) {
        var on = !!(state[subj] && state[subj][it.code]);
        return '<label class="gaps-topic' + (on ? ' weak' : '') + '"><input type="checkbox" data-gap-subject="' + esc(subj) + '" data-gap-code="' + esc(it.code) + '"' + (on ? ' checked' : '') + '><code>' + esc(it.code) + '</code><span>' + esc(it.title) + '</span></label>';
      }).join('');
      return '<details class="gaps-subject"' + (isOpen ? ' open' : '') + '><summary>' + esc(subj) + '<span class="gaps-subcount">' + items.length + ' тем' + (subWeak ? ' · ' + subWeak + ' плавает' : '') + '</span><span class="gaps-arrows gaps-arrow">▾</span></summary><div class="gaps-topics">' + topicsHtml + '</div></details>';
    }).join('');
    var weakHtml = weakList.length
      ? '<div class="gaps-priority"><b>Сначала разбери эти темы</b><ul>' + weakList.slice(0, 8).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + (weakList.length > 8 ? '<div class="hint" style="margin-top:5px">и ещё ' + (weakList.length - 8) + ' — ниже в списке</div>' : '') + '</div>'
      : '<div class="gaps-priority"><b>Пока ничего не отмечено</b>Отмечай темы, где плавает или не уверен — они соберутся в список «сначала разобрать».</div>';
    el.innerHTML = gapGoalHtml() +
      '<div class="gaps-toolbar"><span class="gaps-count" id="gapsCount">Отмечено: ' + weakList.length + ' ' + plural(weakList.length, ['тема', 'темы', 'тем']) + '</span><button type="button" class="btn light" id="gapsReset"' + (weakList.length ? '' : ' disabled') + '>Сбросить отметки</button></div>' +
      weakHtml + subjectsHtml +
      '<p class="gaps-intro" style="margin-top:10px">Темы — из кодификатора ФИПИ 2027. Это самоотчёт, а не оценка: он помогает выбрать, что разобрать первым. Проверяй себя на пробнике и сверяйся с преподавателем.</p>';
    var reset = $('#gapsReset');
    if (reset) reset.onclick = function () { save('pp_gaps_v1', {}); renderGaps(); toast('Отметки пробелов сброшены'); if (window.PPProgressRefresh) PPProgressRefresh(); };
  }
  function loadTopics(force) {
    if (topicsLoading || (topicsData && !force)) { renderGaps(); return; }
    topicsLoading = true; topicsError = false; renderGaps();
    fetch('/fipi_topics.json')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { topicsData = d; topicsLoading = false; renderGaps(); })
      .catch(function () { topicsLoading = false; topicsError = true; renderGaps(); });
  }
  function addGapsPanel() {
    var firstBox = $('aside.menu .box') || $('aside.menu');
    if (firstBox && !firstBox.querySelector('a[data-panel="gaps"]')) {
      var link = document.createElement('a');
      link.href = '#gaps'; link.dataset.panel = 'gaps'; link.textContent = 'Карта пробелов';
      link.addEventListener('click', function (e) { e.preventDefault(); openPanel('gaps'); });
      var sep = firstBox.querySelector('.sep');
      if (sep) firstBox.insertBefore(link, sep); else firstBox.appendChild(link);
    }
    if (document.getElementById('panel-gaps')) return;
    var section = document.createElement('section');
    section.className = 'panel'; section.id = 'panel-gaps'; section.setAttribute('aria-labelledby', 'gapsTitle');
    section.innerHTML = '<div class="card"><div class="gaps-head"><div><span class="gaps-kicker">кодификатор ФИПИ 2027 · самоотчёт</span><h2 id="gapsTitle">Карта пробелов</h2></div></div>' +
      '<p class="gaps-intro">Отмечай темы, где плавает или не уверен. Это не тест и не оценка — просто список, с чего начать подготовку.</p>' +
      '<div id="gapsContent"></div></div>';
    var access = $('#panel-access');
    if (access && access.parentNode) access.parentNode.insertBefore(section, access);
    else (document.querySelector('main') || document.body).appendChild(section);
    section.addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-gap-subject]');
      if (!cb) return;
      var subj = cb.getAttribute('data-gap-subject'), code = cb.getAttribute('data-gap-code');
      var state = gapState();
      if (!state[subj]) state[subj] = {};
      if (cb.checked) state[subj][code] = 1; else delete state[subj][code];
      if (!Object.keys(state[subj]).length) delete state[subj];
      save('pp_gaps_v1', state);
      renderGaps();
      if (window.PPProgressRefresh) PPProgressRefresh();
    });
    renderGaps();
    if (section.classList.contains('on')) loadTopics();
  }

  function init() {
    if (!document.getElementById('panel-plan')) return;
    addProgressCard();
    addGapsPanel();
    window.PPProgressRefresh = function () { renderProgress(); if (topicsData) renderGaps(); };
    // если открыли по прямой ссылке #gaps
    if (location.hash === '#gaps') openPanel('gaps');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
