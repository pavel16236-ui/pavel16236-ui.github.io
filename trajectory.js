/* Карточка «Твоя траектория 8→11 класс» — шапка «Паспорта абитуриента» в кабинете. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function asArray(v) { return Array.isArray(v) ? v : []; }
  function profileNow() {
    var p = load('pp_profile_v1', {}) || {};
    return {
      cls: String(p.cls || '').trim(),
      city: p.city || '',
      name: p.name || '',
      score: p.score || '',
      goal: p.goal || '',
      egeSubjects: asArray(p.egeSubjects),
      olympiads: asArray(p.olympiads)
    };
  }
  function stageFor(cls) {
    if (cls === '8' || cls === '9') return 0;
    if (cls === '10') return 1;
    if (cls === '11') return 2;
    return -1;
  }
  function scanDone() {
    var s = load('vuz_scan', {});
    return !!(s && typeof s === 'object' && Object.keys(s).length > 0);
  }
  function routePlan() {
    var r = load('pp_route_v1', null);
    var routeCount = r && Array.isArray(r.top5) ? r.top5.length : 0;
    var plan = load('pp_plan', []);
    var planCount = Array.isArray(plan) ? plan.length : 0;
    return { routeCount: routeCount, planCount: planCount, route: r };
  }
  function cardHTML(p) {
    var active = stageFor(p.cls);
    var testOk = scanDone();
    var profileFilled = !!(p.cls && (p.city || p.name || p.score || p.goal));
    var step1Done = testOk || profileFilled;
    var subjects = p.egeSubjects.length ? p.egeSubjects : asArray(load('pp_subjects_v1', []));
    var olympiads = p.olympiads;
    var step2Done = subjects.length > 0 || !!p.score;
    var rp = routePlan();
    var step3Done = rp.routeCount > 0 || rp.planCount > 0;

    var s1 = [];
    s1.push(testOk ? '✓ тест пройден' : 'тест не пройден');
    s1.push(profileFilled ? '✓ профиль заполнен' : 'профиль не заполнен');
    var s2 = [];
    s2.push(subjects.length ? 'выбраны предметы: ' + subjects.length : 'предметы не выбраны');
    if (p.score) s2.push('есть баллы: ' + p.score);
    else s2.push('баллов пока нет');
    if (olympiads.length) s2.push('олимпиады: ' + olympiads.length);
    var s3 = [];
    s3.push(rp.routeCount ? '✓ маршрут собран: ' + rp.routeCount + ' вузов' : 'маршрут не собран');
    if (rp.planCount) s3.push('✓ в плане: ' + rp.planCount);

    var steps = [
      {
        cls: '8–9 класс', title: '1 · Определиться', desc: 'тест, сферы, предметы, олимпиады',
        status: s1.join(' · '), done: step1Done,
        action: '<a class="btn dark traj-btn" href="/navigator.html?tab=scan">Пройти тест</a>'
      },
      {
        cls: '10 класс', title: '2 · Подготовиться', desc: 'выбрать предметы ЕГЭ, пробники, следить за баллами',
        status: s2.join(' · '), done: step2Done,
        action: '<button type="button" class="btn dark traj-btn" data-traj-action="profile">Добавить предметы и баллы</button>'
      },
      {
        cls: '11 класс', title: '3 · Поступить', desc: 'маршрут 5×5, сроки, документы, приказ',
        status: s3.join(' · '), done: step3Done,
        action: '<a class="btn dark traj-btn" href="/cabinet.html">Собрать маршрут</a>'
      }
    ];
    var clsLabel = p.cls ? (p.cls + ' класс') : '';
    var clsBtns = ['8', '9', '10', '11'].map(function (c) {
      return '<button type="button" class="traj-class-btn' + (p.cls === c ? ' on' : '') + '" data-traj-class="' + c + '" aria-pressed="' + (p.cls === c ? 'true' : 'false') + '">' + c + '</button>';
    }).join('');
    return '<div class="traj-head">' +
      '<div><div class="traj-kicker">паспорт абитуриента · 8 → 11 класс</div>' +
      '<h2 id="trajTitle">Твоя траектория 8→11 класс</h2>' +
      '<p class="traj-sub">Три шага до приказа. Карточка живёт с 8 по 11 класс и подсвечивает, где ты сейчас.</p></div>' +
      '<div class="traj-now">' + (active >= 0 ? 'Сейчас: <b>' + esc(clsLabel) + '</b> · шаг ' + (active + 1) + ' из 3' : 'Класс не указан') + '</div>' +
      '</div>' +
      '<div class="traj-ask' + (p.cls ? ' set' : '') + '">' +
      (p.cls ? '<span class="traj-ask-label">Твой класс:</span>' : '<b>В каком ты классе?</b><span>Выбери — сразу подсветим нужный шаг:</span>') +
      '<div class="traj-class-opts" role="group" aria-label="Класс">' + clsBtns + '</div>' +
      '</div>' +
      '<div class="traj-steps">' + steps.map(function (s, i) {
        var isActive = i === active;
        return '<article class="traj-step' + (isActive ? ' active' : '') + (s.done ? ' done' : '') + '"' + (isActive ? ' aria-current="step"' : '') + '>' +
          '<div class="traj-step-top"><span class="traj-step-cls">' + esc(s.cls) + '</span>' +
          (s.done ? '<span class="traj-done">✓ сделано</span>' : (isActive ? '<span class="traj-here">ты здесь</span>' : '<span class="traj-todo">впереди</span>')) + '</div>' +
          '<h3>' + esc(s.title) + '</h3>' +
          '<p class="traj-desc">' + esc(s.desc) + '</p>' +
          '<p class="traj-status">' + esc(s.status) + '</p>' +
          '<div class="traj-action">' + s.action + '</div>' +
          '</article>';
      }).join('') + '</div>' +
      '<p class="traj-note">Это шапка будущего «Паспорта абитуриента»: профиль, предметы ЕГЭ, олимпиады, баллы и маршрут сохраняются в этом браузере с 8 по 11 класс. ' +
      '<a href="/plan-9.html">Календарь 9-классника</a> · <a href="/cabinet.html">Мой план</a></p>';
  }
  function ensureCard() {
    var host = $('#panel-plan');
    if (!host) return null;
    var card = $('#ppTrajectory');
    if (!card) {
      card = document.createElement('section');
      card.className = 'card traj-card';
      card.id = 'ppTrajectory';
      card.setAttribute('aria-labelledby', 'trajTitle');
      host.insertBefore(card, host.firstChild);
    }
    return card;
  }
  function render() {
    var card = ensureCard();
    if (!card) return;
    card.innerHTML = cardHTML(profileNow());
  }
  function setClass(cls) {
    var p = load('pp_profile_v1', {}) || {};
    p.cls = String(cls);
    save('pp_profile_v1', p);
    var sel = $('#pClass');
    if (sel) sel.value = String(cls);
    window.dispatchEvent(new CustomEvent('pp:profile-updated'));
    render();
  }
  function init() {
    if (!$('#panel-plan')) return;
    render();
    var card = $('#ppTrajectory');
    if (!card) return;
    card.addEventListener('click', function (e) {
      var cb = e.target.closest('[data-traj-class]');
      if (cb) { setClass(cb.getAttribute('data-traj-class')); return; }
      var act = e.target.closest('[data-traj-action="profile"]');
      if (act) {
        var link = $('aside.menu a[data-panel="profile"]');
        if (link) link.click(); else if (typeof window.showPanel === 'function') window.showPanel('profile');
        setTimeout(function () {
          var target = $('#pEgeSubjects') || $('#pScore');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if ($('#pScore')) $('#pScore').focus();
        }, 180);
      }
    });
    window.addEventListener('pp:profile-updated', function () { render(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
