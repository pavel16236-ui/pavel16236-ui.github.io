(function () {
  'use strict';

  var ROUTE_DATA_URL = '/route_data.json?v=20261220';
  var EGE_SUBJECTS = [
    ['russian', 'Русский язык'],
    ['math', 'Математика (профиль)'],
    ['informatics', 'Информатика'],
    ['physics', 'Физика'],
    ['chemistry', 'Химия'],
    ['biology', 'Биология'],
    ['social', 'Обществознание'],
    ['history', 'История'],
    ['literature', 'Литература'],
    ['geography', 'География'],
    ['foreign', 'Иностранный язык'],
    ['chinese', 'Китайский язык']
  ];
  var INTERESTS = {
    it: { label: 'IT и цифра', kw: ['информат', 'программ', 'информационн', 'кибер', 'искусственн', 'данн', 'радио', 'связ', 'телеком', 'робот', 'мехатрон', 'автоматиз', 'вычислител'] },
    engineering: { label: 'Инженерия', kw: ['строител', 'машиностро', 'энерг', 'нефтегаз', 'транспорт', 'технолог', 'материал', 'металл', 'геодез', 'горн', 'авиа', 'самолет', 'ракет', 'корабл', 'техносфер', 'биотех', 'химич', 'машино', 'приборо', 'электро', 'тепло', 'атом', 'свар', 'дорож'] },
    medicine: { label: 'Медицина', kw: ['лечеб', 'педиатр', 'стоматолог', 'фармац', 'медицин', 'сестрин', 'клиническ', 'биоинж', 'биоинформ'] },
    economics: { label: 'Экономика и право', kw: ['эконом', 'менеджмент', 'финанс', 'бизнес', 'торгов', 'таможен', 'юриспрусп', 'юриспруд', 'право', 'управлен', 'государственн', 'социолог', 'политолог', 'международн'] },
    pedagogy: { label: 'Педагогика', kw: ['педагог', 'образовани', 'дефектолог', 'логопед', 'учител', 'психолого'] },
    science: { label: 'Наука', kw: ['математ', 'физик', 'хими', 'биолог', 'эколог', 'географ', 'геолог', 'статистик', 'геоинформ', 'картограф'] },
    creative: { label: 'Творчество и медиа', kw: ['дизайн', 'архитектур', 'искусств', 'журналист', 'реклам', 'медиа', 'хореограф', 'музык', 'филолог', 'лингвист', 'график', 'театр'] },
    sport: { label: 'Спорт и сервис', kw: ['физическ', 'спорт', 'туризм', 'сервис', 'гостинич', 'гостин'] }
  };
  var FORMS = { any: 'Любая', 'очная': 'Очная', 'очно-заочная': 'Очно-заочная', 'заочная': 'Заочная' };
  var SUBJ_CODE = { russian: 'ru', math: 'ma', informatics: 'cs', physics: 'ph', chemistry: 'ch', biology: 'bi', social: 'so', history: 'hi', literature: 'li', geography: 'ge', foreign: 'fl', chinese: 'fl' };
  var BASIS = { 'бюджет': 'Бюджет', 'целевое': 'Целевое', 'платное': 'Платное' };
  var STRAT_LABEL = { 'надежно': 'Надёжно', 'баланс': 'Баланс', 'амбициозно': 'Амбициозно' };
  var STEP_ORDER = ['profile', 'exams', 'cities', 'interests', 'route'];
  var STEP_SECTION = { profile: 'cabSectionProfile', exams: 'cabSectionExams', cities: 'cabSectionCities', interests: 'cabSectionInterests', route: 'cabBuildBtn' };
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n) { return new Intl.NumberFormat('ru-RU').format(n); };
  var plural = function (n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2];
  };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function remove(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function parsePlanKey(key) {
    var p = String(key || '').split('|');
    return { vuz: p[0] || '', program: p[1] || '', city: p[2] || '' };
  }
  function readPlanItems() {
    var plans = load('pp_plan', []);
    if (!Array.isArray(plans)) plans = [];
    var favs = load('pp_fav', []);
    if (!Array.isArray(favs)) favs = [];
    var prio = load('pp_prio', {});
    var order = (prio && prio.order && typeof prio.order === 'object') ? prio.order : {};
    var out = [], seen = {};
    plans.forEach(function (k) {
      if (typeof k !== 'string' || k.indexOf('|') === -1 || seen[k]) return;
      seen[k] = true;
      var pr = 0;
      Object.keys(order).forEach(function (vuz) {
        var arr = order[vuz];
        if (Array.isArray(arr) && arr.indexOf(k) !== -1) pr = arr.indexOf(k) + 1;
      });
      out.push({ key: k, fav: false, prio: pr });
    });
    favs.forEach(function (k) {
      if (typeof k !== 'string' || k.indexOf('|') === -1 || seen[k]) return;
      seen[k] = true;
      out.push({ key: k, fav: true, prio: 0 });
    });
    return out;
  }
  function removePlanItem(key) {
    var plans = load('pp_plan', []);
    if (Array.isArray(plans)) save('pp_plan', plans.filter(function (k) { return k !== key; }));
    var favs = load('pp_fav', []);
    if (Array.isArray(favs)) save('pp_fav', favs.filter(function (k) { return k !== key; }));
    var prio = load('pp_prio', {});
    if (prio && prio.order && typeof prio.order === 'object') {
      Object.keys(prio.order).forEach(function (vuz) {
        if (Array.isArray(prio.order[vuz])) prio.order[vuz] = prio.order[vuz].filter(function (k) { return k !== key; });
      });
      save('pp_prio', prio);
    }
    renderStatuses();
  }

  // --- восстановление кабинета из ссылки #state=... ---
  (function restoreShare() {
    try {
      var h = location.hash || '';
      if (h.indexOf('#state=') !== 0) return;
      var raw = decodeURIComponent(h.slice(7));
      var json = decodeURIComponent(escape(atob(raw)));
      var d = JSON.parse(json);
      if (!d || typeof d !== 'object') return;
      var prof = load('pp_profile_v1', {}) || {};
      prof.cls = d.cls || '';
      prof.goal = d.goal || 'бюджет';
      prof.score = (d.score === '' || d.score === null || d.score === undefined) ? '' : Number(d.score);
      prof.egeSubjects = Array.isArray(d.ege) ? d.ege : [];
      prof.extra = Number(d.id) || 0;
      prof.city = (Array.isArray(d.cities) && d.cities[0]) || '';
      save('pp_profile_v1', prof);
      save('pp_cab_subject_scores_v1', (d.scores && typeof d.scores === 'object') ? d.scores : {});
      save('pp_cab_prefs_v1', {
        cities: Array.isArray(d.cities) ? d.cities : [],
        interests: Array.isArray(d.interests) ? d.interests : [],
        form: d.form || 'any',
        strategy: d.strategy || 'баланс',
        basis: (Array.isArray(d.basis) && d.basis.length) ? d.basis : ['бюджет'],
        onlyDorm: !!d.onlyDorm,
        preset: d.preset || 80,
        after9: d.after9 || '',
        after9Track: d.after9Track || ''
      });
      if (d.checks && typeof d.checks === 'object') save('5x5_cab_steps_checklist_v1', d.checks);
      try { localStorage.removeItem('pp_route_v1'); } catch (e) {}
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      window.__cabRestoredFromLink = true;
    } catch (e) {}
  })();

  var savedRoute = load('pp_route_v1', null);
  var profile = Object.assign({ name: '', cls: '', score: '', city: '', goal: 'бюджет', egeSubjects: [], olympiads: [], extra: 0 }, load('pp_profile_v1', {}) || {});
  var prefs = load('pp_cab_prefs_v1', {}) || {};
  var savedScores = load('pp_cab_subject_scores_v1', {}) || {};

  var state = {
    data: null,
    route: (savedRoute && Array.isArray(savedRoute.top5)) ? savedRoute : null,
    klass: profile.cls || '',
    goal: profile.goal || 'бюджет',
    score: '',
    id: Number.isFinite(Number(profile.extra)) ? Math.max(0, Math.min(10, Number(profile.extra))) : 0,
    subjects: new Set(),
    subjectScores: {},
    cities: new Set(),
    interests: new Set(),
    form: 'any',
    strategy: 'баланс',
    preset: 80,
    basis: new Set(['бюджет']),
    onlyDorm: false,
    after9: prefs.after9 || '',
    after9Track: prefs.after9Track || '',
    parentMode: load('pp_cab_parent_v1', '') === '1',
    featureMap: null,
    focusStep: null,
    loading: true
  };

  if (Array.isArray(profile.egeSubjects)) {
    profile.egeSubjects.forEach(function (k) { if (EGE_SUBJECTS.some(function (x) { return x[0] === k; })) state.subjects.add(k); });
  }
  EGE_SUBJECTS.forEach(function (pair) {
    var v = savedScores[pair[0]];
    if (v !== null && v !== undefined && v !== '') {
      var n = Number(v);
      if (isFinite(n)) state.subjectScores[pair[0]] = Math.max(0, Math.min(100, n));
    }
  });

  if (state.route) {
    state.score = Number(state.route.score) || Number(profile.score) || '';
    state.cities = new Set(Array.isArray(state.route.cities) ? state.route.cities : []);
    state.interests = new Set((Array.isArray(state.route.interests) ? state.route.interests : []).filter(function (k) { return INTERESTS[k]; }));
    state.form = state.route.form || 'any';
    state.strategy = state.route.strategy || 'баланс';
  } else {
    state.score = profile.score ? Number(profile.score) : '';
    state.cities = new Set(Array.isArray(prefs.cities) ? prefs.cities : (profile.city ? [profile.city] : []));
    state.interests = new Set((Array.isArray(prefs.interests) ? prefs.interests : []).filter(function (k) { return INTERESTS[k]; }));
    state.form = FORMS[prefs.form] ? prefs.form : 'any';
    state.strategy = STRAT_LABEL[prefs.strategy] ? prefs.strategy : 'баланс';
    if (Array.isArray(prefs.basis)) {
      prefs.basis.forEach(function (b) { if (BASIS[b]) state.basis.add(b); });
      if (!state.basis.size) state.basis.add('бюджет');
    }
    state.onlyDorm = !!prefs.onlyDorm;
    if (prefs.preset === 55 || prefs.preset === 65 || prefs.preset === 75 || prefs.preset === 80) state.preset = prefs.preset;
  }

  function subjectName(key) {
    var f = EGE_SUBJECTS.filter(function (x) { return x[0] === key; })[0];
    return f ? f[1] : key;
  }
  function selectedSubjects() {
    return EGE_SUBJECTS.filter(function (x) { return state.subjects.has(x[0]); });
  }
  function subjectSum() {
    var vals = [];
    state.subjects.forEach(function (k) {
      var v = state.subjectScores[k];
      if (typeof v === 'number' && isFinite(v) && v > 0) vals.push(v);
    });
    vals.sort(function (a, b) { return b - a; });
    var top = vals.slice(0, 3);
    return { sum: top.reduce(function (a, b) { return a + b; }, 0), any: top.length > 0, count: top.length };
  }
  function normVuz(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, ''); }
  function cityList() {
    if (!state.data || !Array.isArray(state.data.vuzs)) return [];
    var set = {};
    state.data.vuzs.forEach(function (v) { if (v && v.city) set[v.city] = true; });
    return Object.keys(set).sort(function (a, b) { return a.localeCompare(b, 'ru'); });
  }

  // --- логика маршрута (совместима с /route.html и pp_route_v1) ---
  function eligible(score, p) {
    if (state.strategy === 'надежно') return score >= p.md;
    if (state.strategy === 'баланс') return score >= p.mn;
    return score >= p.mn - 15;
  }
  function marginTo(score, p) {
    return state.strategy === 'надежно' ? score - p.md : score - p.mn;
  }
  function programMatches(p, vuz) {
    if (state.subjects.size >= 3) {
      var sel = {};
      state.subjects.forEach(function (k) { var c = SUBJ_CODE[k]; if (c) sel[c] = true; });
      if (!p.e || !p.e.length) return false;
      var okSub = false;
      for (var i = 0; i < p.e.length; i++) {
        var set = p.e[i], all = true;
        for (var j = 0; j < set.length; j++) { if (!sel[set[j]]) { all = false; break; } }
        if (all) { okSub = true; break; }
      }
      if (!okSub) return false;
    }
    if (state.cities.size && !state.cities.has(vuz.city)) return false;
    if (state.form !== 'any' && p.f !== state.form) return false;
    if (state.interests.size) {
      var n = String(p.n || '').toLowerCase();
      var ok = false;
      state.interests.forEach(function (key) {
        if (!ok && INTERESTS[key].kw.some(function (k) { return n.indexOf(k) !== -1; })) ok = true;
      });
      if (!ok) return false;
    }
    if (state.onlyDorm) {
      var feat = state.featureMap ? state.featureMap[normVuz(vuz.vuz)] : null;
      if (!feat || feat.hostel !== true) return false;
    }
    return true;
  }
  function basePool() {
    var pool = [];
    if (!state.data || !Array.isArray(state.data.vuzs)) return pool;
    state.data.vuzs.forEach(function (v) {
      (v.programs || []).forEach(function (p) {
        if (programMatches(p, v)) pool.push({ vuz: v, p: p });
      });
    });
    return pool;
  }
  function countEligibleAt(score) {
    return basePool().filter(function (x) { return eligible(score, x.p); }).length;
  }
  function buildRouteData(limit) {
    var score = Number(state.score) || 0;
    var pool = basePool();
    var lim = Number(limit) > 0 ? Math.max(5, Number(limit)) : pool.length;
    var unknownSub = 0;
    if (state.subjects.size >= 3) { state.data.vuzs.forEach(function (v) { (v.programs || []).forEach(function (p) { if (!p.e || !p.e.length) unknownSub++; }); }); }
    var passing = pool.filter(function (x) { return eligible(score, x.p); });
    var byVuz = new Map();
    passing.forEach(function (x) {
      var k = x.vuz.slug;
      if (!byVuz.has(k)) byVuz.set(k, { vuz: x.vuz, items: [] });
      byVuz.get(k).items.push(x);
    });
    var order = [];
    byVuz.forEach(function (g) {
      g.items.sort(function (a, b) { return marginTo(score, b.p) - marginTo(score, a.p) || b.p.md - a.p.md; });
      g.best = marginTo(score, g.items[0].p);
      g.top = g.items[0].p.md;
      order.push(g);
    });
    order.sort(function (a, b) { return b.best - a.best || b.top - a.top; });
    var top5 = order.slice(0, lim).map(function (g) {
      return {
        vuz: g.vuz,
        programs: g.items.slice(0, 5).map(function (x) {
          return { code: x.p.c, name: x.p.n, form: x.p.f, mn: x.p.mn, md: x.p.md, mx: x.p.mx, k: x.p.k };
        })
      };
    });
    var n = top5.reduce(function (s, g) { return s + g.programs.length; }, 0);
    var now = countEligibleAt(score);
    return {
      score: score,
      cities: Array.from(state.cities),
      interests: Array.from(state.interests),
      form: state.form,
      strategy: state.strategy,
      top5: top5,
      vuzCount: order.length,
      unknownSubjects: unknownSub,
      limit: lim,
      n: n,
      gain10: Math.max(0, countEligibleAt(score + 10) - now),
      gain15: Math.max(0, countEligibleAt(score + 15) - now),
      now: now,
      matching: pool.length,
      savedAt: Date.now()
    };
  }
  function statusOf(score, mn, md) {
    if (score >= md) {
      var d = score - md;
      return { k: 'ok', t: 'Выше медианы', d: d ? '+' + d + ' к медиане' : 'на уровне медианы' };
    }
    if (score >= mn) return { k: 'real', t: 'Ниже медианы', d: (score - md) + ' к медиане' };
    return { k: 'dream', t: 'Нужно +' + (mn - score), d: 'ниже минимума' };
  }

  // --- сохранение ---
  function saveDraft() {
    var p = load('pp_profile_v1', {}) || {};
    p.cls = state.klass;
    p.goal = state.goal;
    p.score = state.score === '' ? '' : Number(state.score);
    p.egeSubjects = Array.from(state.subjects);
    p.extra = Number(state.id) || 0;
    if (state.cities.size) p.city = Array.from(state.cities)[0];
    save('pp_profile_v1', p);
    save('pp_cab_subject_scores_v1', state.subjectScores);
    save('pp_cab_prefs_v1', {
      cities: Array.from(state.cities),
      interests: Array.from(state.interests),
      form: state.form,
      strategy: state.strategy,
      basis: Array.from(state.basis),
      onlyDorm: state.onlyDorm,
      preset: state.preset,
      after9: state.after9,
      after9Track: state.after9Track
    });
  }

  // --- шаги и верхняя линия ---
  function isAfter9() { return state.klass === '8' || state.klass === '9'; }
  function stepDone(step) {
    if (step === 'profile') return !!state.klass;
    if (step === 'exams') {
      if (isAfter9()) return state.after9 !== '' && Number(state.after9) >= 3 && !!state.after9Track;
      return state.score !== '' && Number(state.score) >= 100;
    }
    if (step === 'cities') return state.cities.size > 0 || state.form !== 'any';
    if (step === 'interests') return state.interests.size > 0 || state.strategy !== 'баланс';
    if (step === 'route') return !!(state.route && state.route.top5 && state.route.top5.length);
    return false;
  }
  function activeStep() {
    if (state.focusStep) return state.focusStep;
    for (var i = 0; i < STEP_ORDER.length; i++) if (!stepDone(STEP_ORDER[i])) return STEP_ORDER[i];
    return 'route';
  }
  // --- левый аккордеон «Твой путь» ---
  var ACC_KEY = '5x5_cab_steps_checklist_v1';
  var accState = load(ACC_KEY, {});
  if (!accState || typeof accState !== 'object' || Array.isArray(accState)) accState = {};
  var accOpen = 'profile';
  var accAnim = null;
  var ACC_STEPS = [
    { id: 'profile', num: '1', title: 'Профиль и цель', target: 'profile', tasks: [
      { id: 't_cls', label: 'Выбрать класс (8–11)', auto: function () { return !!state.klass; } },
      { id: 't_goal', label: 'Определить цель: бюджет или платное', auto: function () { return !!state.goal; } }
    ] },
    { id: 'exams', num: '2', title: 'Экзамены и баллы', target: 'exams', tasks: [
      { id: 't_ege3', label: function () { return isAfter9() ? 'Указать средний балл аттестата (3.0–5.0)' : 'Отметить 3+ предмета ЕГЭ'; }, auto: function () { return isAfter9() ? (state.after9 !== '' && Number(state.after9) >= 3) : state.subjects.size >= 3; } },
      { id: 't_score', label: function () { return isAfter9() ? 'Выбрать трек: 10–11 класс или колледж' : 'Вписать баллы или ориентир'; }, auto: function () { return isAfter9() ? !!state.after9Track : (state.score !== '' && Number(state.score) >= 100); } },
      { id: 't_id', label: function () { return isAfter9() ? 'Учесть индивидуальные достижения' : 'Учесть доп. баллы (ИД)'; }, auto: function () { return !isAfter9() && Number(state.id) > 0; } },
      { id: 't_combo', label: function () { return isAfter9() ? 'Посмотреть колледжи и программы СПО' : 'Проверить комбинации в каталоге'; } }
    ], links: [{ text: 'Калькулятор ИД (+10) →', href: '/id.html' }, { text: 'Подбор направлений →', href: '/catalog.html' }] },
    { id: 'cities', num: '3', title: 'Города и форма', target: 'cities', tasks: [
      { id: 't_city', label: 'Выбрать города поступления', auto: function () { return state.cities.size > 0; } },
      { id: 't_form', label: 'Отметить форму и основу обучения', auto: function () { return state.form !== 'any' || state.basis.size > 1; } },
      { id: 't_dorm', label: 'Проверить необходимость общежития', auto: function () { return !!state.onlyDorm; } }
    ], links: [{ text: 'Чек-лист общежития →', href: '/obshchezhitie.html' }] },
    { id: 'interests', num: '4', title: 'Интересы и стратегия', target: 'interests', tasks: [
      { id: 't_int', label: 'Выбрать сферы интересов', auto: function () { return state.interests.size > 0; } },
      { id: 't_strat', label: 'Задать стратегию: Надёжно / Баланс / Риск', auto: function () { return state.strategy !== 'баланс'; } }
    ], links: [{ text: 'Навигатор 5 вопросов →', href: '/strategiya.html' }] },
    { id: 'route', num: '5', title: 'Маршрут 5×5', target: 'route', tasks: [
      { id: 't_build', label: 'Собрать маршрут из 5 вузов', auto: function () { return !!(state.route && state.route.top5 && state.route.top5.length); } },
      { id: 't_plan', label: 'Добавить программы в «Мой выбор»', auto: function () { return readPlanItems().length > 0; } },
      { id: 't_prio', label: 'Расставить приоритеты внутри вузов', auto: function () { return readPlanItems().some(function (it) { return it.prio > 0; }); } }
    ], links: [{ text: 'Открыть каталог →', href: '/catalog.html' }, { text: 'Конкурсные списки →', href: '/spiski.html' }] },
    { id: 'step6', num: '6', title: 'Олимпиады', tasks: [
      { id: 't_okso', label: 'Сверить предметы в справочнике ОКСО' },
      { id: 't_bvi', label: 'Проверить условия БВИ и порог 75+ ЕГЭ' }
    ], links: [{ text: 'Справочник олимпиад →', href: '/olimpiady.html' }, { text: 'Проверка права БВИ →', href: '/bvi-check.html' }] },
    { id: 'step7', num: '7', title: 'Документы', tasks: [
      { id: 't_docs', label: 'Подготовить паспорт, аттестат и подтверждения ИД' },
      { id: 't_send', label: 'Подать заявления в выбранные вузы до 25 июля' },
      { id: 't_check', label: 'Проверить себя в списках подавших' }
    ], links: [{ text: 'Правила приёма-2027 →', href: '/rules-2027.html' }] },
    { id: 'step8', num: '8', title: 'Зачисление', season: true, tasks: [
      { id: 't_ovp', label: 'Отслеживать ОВП и ВПП с 27 июля' },
      { id: 't_cons', label: 'Подать согласие до 12:00 мск (1 / 5 августа)' }
    ], links: [{ text: 'Тренажёр ОВП / ВВП →', href: '/ovp-vpp.html' }, { text: 'Чек-лист согласия →', href: '/soglasie.html' }, { text: 'Конкурсные списки →', href: '/spiski.html' }] }
  ];
  function accAuto(t) { return !!(t.auto && t.auto()); }
  function accTaskDone(t) { return accAuto(t) || !!accState[t.id]; }
  function accStepStats(st) {
    var done = 0;
    st.tasks.forEach(function (t) { if (accTaskDone(t)) done++; });
    return { done: done, total: st.tasks.length };
  }
  function accTotals() {
    var d = 0, n = 0;
    ACC_STEPS.forEach(function (st) {
      if (st.season) return;
      var x = accStepStats(st); d += x.done; n += x.total;
    });
    return { done: d, total: n, pct: n ? Math.round(d / n * 100) : 0 };
  }
  function renderAccordion() {
    var box = $('cabAccordion');
    if (!box) return;
    var html = ACC_STEPS.map(function (st) {
      var stats = accStepStats(st);
      var isDone = !st.season && stats.done === stats.total && stats.total > 0;
      var isOpen = accOpen === st.id;
      var badge = st.season ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' : (isDone ? '✓' : st.num);
      var meta = st.season
        ? '<span class="cab-acc-season">сезон</span>'
        : '<span class="cab-acc-count">' + stats.done + '/' + stats.total + '</span>';
      var tasks = st.tasks.map(function (t) {
        var auto = accAuto(t);
        var checked = auto || !!accState[t.id];
        var dis = st.season || auto;
        var lbl = typeof t.label === 'function' ? t.label() : t.label;
        return '<label class="cab-acc-task' + (checked ? ' checked' : '') + (st.season ? ' locked' : '') + '">' +
          '<input type="checkbox" data-acc-task="' + esc(t.id) + '"' + (checked ? ' checked' : '') + (dis ? ' disabled' : '') + '>' +
          '<span>' + esc(lbl) + '</span></label>';
      }).join('');
      var links = (st.links || []).map(function (l) {
        return '<a class="cab-acc-link" href="' + esc(l.href) + '">' + esc(l.text) + '</a>';
      }).join('');
      var note = st.season ? '<p class="cab-hint" style="margin:0">Откроется с 27 июля — пока можно посмотреть инструменты:</p>' : '';
      return '<div class="cab-acc-item' + (isOpen ? ' open' : '') + (isDone ? ' done' : '') + (st.season ? ' season' : '') + '">' +
        '<button type="button" class="cab-acc-head" data-acc-step="' + esc(st.id) + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
        '<span class="cab-acc-badge">' + badge + '</span><span class="cab-acc-title">' + esc(st.title) + '</span>' +
        '<span class="cab-acc-meta">' + meta + '<span class="cab-acc-arrow">' + (isOpen ? '▴' : '▾') + '</span></span></button>' +
        '<div class="cab-acc-body' + (isOpen && accAnim === st.id ? ' anim' : '') + '"' + (isOpen ? '' : ' hidden') + '>' + note + tasks + (links ? '<div class="cab-acc-links">' + links + '</div>' : '') + '</div></div>';
    }).join('');
    box.innerHTML = html;
  }
  function accStepById(id) {
    for (var i = 0; i < ACC_STEPS.length; i++) if (ACC_STEPS[i].id === id) return ACC_STEPS[i];
    return null;
  }

  function renderPath() {
    var active = activeStep();
    var doneCount = STEP_ORDER.filter(stepDone).length;
    var pct = accTotals().pct;
    var label = $('cabProgressLabel'), fill = $('cabProgressFill');
    if (label) label.textContent = pct + '%';
    if (fill) fill.style.width = pct + '%';
    var pathFill = $('cabPathFill');
    if (pathFill) pathFill.style.width = (doneCount <= 1 ? 0 : Math.min(100, (doneCount - 1) / (STEP_ORDER.length - 1) * 100)) + '%';
    document.querySelectorAll('.cab-path-step, .cab-step').forEach(function (b) {
      var step = b.getAttribute('data-step');
      var done = stepDone(step);
      b.classList.toggle('done', done);
      b.classList.toggle('active', step === active);
      if (b.classList.contains('cab-path-step')) {
        b.setAttribute('aria-current', step === active ? 'step' : 'false');
        var num = b.querySelector('.cab-path-num');
        if (num) num.textContent = done ? '' : String(STEP_ORDER.indexOf(step) + 1);
      } else {
        var sn = b.querySelector('.cab-step-num');
        if (sn) sn.textContent = done ? '' : String(STEP_ORDER.indexOf(step) + 1);
      }
    });
  }
  function scrollToStep(step) {
    state.focusStep = step;
    renderPath();
    var id = STEP_SECTION[step];
    var el = id ? $(id) : null;
    if (el && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
  }

  // --- рендер экзаменов ---
  function renderSubjects() {
    var box = $('cabSubjects');
    if (!box) return;
    box.innerHTML = EGE_SUBJECTS.map(function (pair) {
      var key = pair[0], name = pair[1];
      var on = state.subjects.has(key);
      var v = state.subjectScores[key];
      return '<div class="cab-subject' + (on ? ' on' : '') + '" data-subject="' + key + '">' +
        '<label class="cab-subject-check"><input type="checkbox" data-subject-check="' + key + '"' + (on ? ' checked' : '') + '><span class="cab-subject-box" aria-hidden="true"></span><b>' + esc(name) + '</b></label>' +
        '<input class="cab-subject-score" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="—" value="' + (typeof v === 'number' ? esc(v) : '') + '" data-subject-score="' + key + '" aria-label="Балл: ' + esc(name) + '">' +
        '</div>';
    }).join('');
    var scoreEl = $('cabScore');
    if (scoreEl) scoreEl.value = state.score === '' ? '' : state.score;
    var idEl = $('cabId');
    if (idEl) idEl.value = state.id || '';
    var st = $('cabExamsStatus');
    if (st) {
      if (isAfter9()) {
        var hasA = state.after9 !== '' && Number(state.after9) >= 3;
        st.textContent = hasA ? 'ср. ' + state.after9 : 'после 9 класса';
        st.className = 'cab-status ' + (hasA ? 'good' : 'muted');
      } else {
        var has = state.score !== '' && Number(state.score) >= 100;
        st.textContent = has ? state.score + ' баллов' : 'баллы не указаны';
        st.className = 'cab-status ' + (has ? 'good' : 'muted');
      }
    }
    renderLevelPills();
  }
  function renderLevelPills() {
    document.querySelectorAll('#cabLevelPills .cab-level-pill').forEach(function (b) {
      b.classList.toggle('active', Number(b.getAttribute('data-preset')) === state.preset);
    });
  }
  function updateSubjectClasses() {
    document.querySelectorAll('.cab-subject').forEach(function (row) {
      var key = row.getAttribute('data-subject');
      row.classList.toggle('on', state.subjects.has(key));
    });
  }
  function syncScoreFromSubjects() {
    var s = subjectSum();
    if (s.any) {
      state.score = Math.min(400, Math.round(s.sum + (Number(state.id) || 0)));
      var el = $('cabScore');
      if (el) el.value = state.score;
    }
    saveDraft();
    renderStatuses();
  }

  // --- города, форма, интересы, стратегия ---
  function renderCities() {
    var selBox = $('cabSelectedCities'), chipsBox = $('cabCityChips');
    if (!selBox || !chipsBox) return;
    var selected = Array.from(state.cities);
    selBox.innerHTML = selected.length
      ? selected.map(function (c) {
          return '<span class="cab-sel-chip">' + esc(c) + '<button type="button" data-remove-city="' + esc(c) + '" aria-label="Убрать город ' + esc(c) + '">×</button></span>';
        }).join('')
      : '<span>Вся Россия — город можно не выбирать</span>';
    var all = cityList();
    if (!state.data) {
      chipsBox.innerHTML = '<span class="cab-hint" style="margin:0">Загружаем города…</span>';
      return;
    }
    var q = String(($('cabCitySearch') || {}).value || '').trim().toLowerCase().replace(/ё/g, 'е');
    var filtered = q ? all.filter(function (c) { return c.toLowerCase().replace(/ё/g, 'е').indexOf(q) !== -1; }) : all;
    if (!filtered.length) {
      chipsBox.innerHTML = '<span class="cab-hint" style="margin:0">Город не найден — попробуй другое название.</span>';
      return;
    }
    chipsBox.innerHTML = filtered.map(function (c) {
      return '<button type="button" class="cab-chip' + (state.cities.has(c) ? ' on' : '') + '" data-city="' + esc(c) + '" aria-pressed="' + (state.cities.has(c) ? 'true' : 'false') + '">' + esc(c) + '</button>';
    }).join('');
    var st = $('cabCitiesStatus');
    if (st) {
      var txt = state.cities.size ? (state.cities.size + ' ' + plural(state.cities.size, ['город', 'города', 'городов'])) : 'вся Россия';
      if (state.form !== 'any') txt += ' · ' + FORMS[state.form];
      st.textContent = txt;
      st.className = 'cab-status ' + ((state.cities.size || state.form !== 'any') ? 'good' : 'muted');
    }
  }
  function renderBasis() {
    var box = $('cabBasisChips');
    if (!box) return;
    box.innerHTML = Object.keys(BASIS).map(function (k) {
      var on = state.basis.has(k);
      return '<button type="button" class="cab-chip' + (on ? ' on' : '') + '" data-basis="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(BASIS[k]) + '</button>';
    }).join('');
    var dorm = $('cabOnlyDorm');
    if (dorm) dorm.checked = !!state.onlyDorm;
  }
  function renderForm() {
    var box = $('cabFormChips');
    if (!box) return;
    box.innerHTML = Object.keys(FORMS).map(function (k) {
      return '<button type="button" class="cab-chip' + (state.form === k ? ' on' : '') + '" data-form="' + esc(k) + '" aria-pressed="' + (state.form === k ? 'true' : 'false') + '">' + esc(FORMS[k]) + '</button>';
    }).join('');
  }
  function renderInterests() {
    var box = $('cabInterestChips');
    if (!box) return;
    box.innerHTML = Object.keys(INTERESTS).map(function (k) {
      var on = state.interests.has(k);
      return '<button type="button" class="cab-chip' + (on ? ' on' : '') + '" data-interest="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(INTERESTS[k].label) + '</button>';
    }).join('');
    var st = $('cabInterestsStatus');
    if (st) {
      var txt = state.interests.size ? state.interests.size + ' ' + plural(state.interests.size, ['сфера', 'сферы', 'сфер']) : 'любые интересы';
      st.textContent = txt + ' · ' + STRAT_LABEL[state.strategy];
      st.className = 'cab-status ' + ((state.interests.size || state.strategy !== 'баланс') ? 'good' : 'muted');
    }
  }
  function renderStrategy() {
    document.querySelectorAll('#cabStrategy button').forEach(function (b) {
      var on = b.getAttribute('data-v') === state.strategy;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  // --- правый столбец ---
  function renderChoice() {
    var box = $('cabChoiceSummary');
    if (!box) return;
    var subj = selectedSubjects().map(function (p) {
      var v = state.subjectScores[p[0]];
      return p[1] + (typeof v === 'number' ? ' — ' + v : '');
    });
    var cities = Array.from(state.cities);
    var ints = Array.from(state.interests).map(function (k) { return INTERESTS[k].label; });
    function row(label, value, empty) {
      return '<div class="cab-choice-row"><span>' + esc(label) + '</span><b' + (empty ? ' class="empty-val"' : '') + '>' + esc(value) + '</b></div>';
    }
    var rows = [];
    rows.push(row('Класс', state.klass ? state.klass + ' класс' : 'не указан', !state.klass));
    rows.push(row('Цель', state.goal === 'бюджет' ? 'Бюджет' : (state.goal === 'платно' ? 'Платное' : 'Бюджет / платно')));
    rows.push(row('Баллы', state.score !== '' ? state.score + ' (ИД ' + (state.id || 0) + ')' : 'не указаны', state.score === ''));
    rows.push(row('Экзамены', subj.length ? subj.join(', ') : 'не выбраны', !subj.length));
    rows.push(row('Города', cities.length ? cities.join(', ') : 'Вся Россия', !cities.length));
    rows.push(row('Форма', FORMS[state.form] || 'Любая'));
    rows.push(row('Основа', Array.from(state.basis).map(function (k) { return BASIS[k]; }).join(', ') || 'не выбрана', !state.basis.size));
    rows.push(row('Общежитие', state.onlyDorm ? 'только с общежитием' : 'не обязательно'));
    rows.push(row('Интересы', ints.length ? ints.join(', ') : 'любые', !ints.length));
    rows.push(row('Стратегия', STRAT_LABEL[state.strategy] || 'Баланс'));
    box.innerHTML = rows.join('');
    var st = $('cabChoiceStatus');
    if (st) {
      var hasRoute = !!(state.route && state.route.top5 && state.route.top5.length);
      var any = state.klass || state.score !== '' || state.subjects.size || state.cities.size || state.interests.size || state.form !== 'any' || state.strategy !== 'баланс';
      st.textContent = hasRoute ? 'маршрут собран' : (any ? 'черновик' : 'пусто');
      st.className = 'cab-status ' + (hasRoute ? 'good' : (any ? '' : 'muted'));
    }
    var ai = $('cabAiSelection');
    if (ai) ai.value = buildAiSummary();
  }
  function renderRoute() {
    var box = $('cabRouteContent'), st = $('cabRouteStatus');
    if (!box) return;
    var r = state.route;
    if (!r) {
      if (st) { st.textContent = 'не собран'; st.className = 'cab-status muted'; }
      box.innerHTML = '<div class="cab-route-empty">Пока маршрут не собран. Заполни шаги слева и нажми «Собрать маршрут» — здесь появятся подходящие вузы и направления.</div>';
      return;
    }
    if (!r.top5 || !r.top5.length) {
      if (st) { st.textContent = 'ничего не подошло'; st.className = 'cab-status'; }
      var emptyMsg = 'Под эти условия направлений не нашлось. Попробуй другую стратегию, добавь города или выбери форму «Любая».';
      if (r.unknownSubjects) emptyMsg += ' У ' + r.unknownSubjects + ' направлений в базе не указаны предметы ЕГЭ — их можно проверить в каталоге.';
      box.innerHTML = '<div class="cab-route-empty">' + esc(emptyMsg) + '</div>';
      return;
    }
    if (st) { st.textContent = 'собран'; st.className = 'cab-status good'; }
    var vuzTotal = Number(r.vuzCount) || r.top5.length;
    var summary = '<div class="cab-route-summary">' +
      '<span class="cab-mini-tag">' + esc(r.score) + ' баллов</span>' +
      '<span class="cab-mini-tag">' + esc(STRAT_LABEL[r.strategy] || 'Баланс') + '</span>' +
      '<span class="cab-mini-tag">' + esc((r.cities || []).length ? r.cities.join(', ') : 'Вся Россия') + '</span>' +
      '<span class="cab-mini-tag">' + esc(FORMS[r.form] || 'Любая') + '</span>' +
      '<span class="cab-mini-tag">' + esc(r.n || 0) + ' ' + plural(r.n || 0, ['направление', 'направления', 'направлений']) + '</span>' +
      '<span class="cab-mini-tag">подходит ' + esc(vuzTotal) + ' ' + plural(vuzTotal, ['вуз', 'вуза', 'вузов']) + ' · показаны ' + esc(r.top5.length) + '</span>' +
      (r.unknownSubjects ? '<span class="cab-mini-tag">предметы не указаны: ' + esc(r.unknownSubjects) + '</span>' : '') +
      '</div>';
    var planKeys = {};
    readPlanItems().forEach(function (it) { planKeys[it.key] = true; });
    var list = r.top5.map(function (g, i) {
      var first = g.programs && g.programs[0];
      if (!first) return '';
      var s0 = statusOf(Number(r.score) || 0, first.mn, first.md);
      var cls0 = s0.k === 'ok' ? 'good' : (s0.k === 'real' ? 'mid' : 'risk');
      var progs = (g.programs || []).map(function (p) {
        var key = g.vuz.vuz + '|' + p.name + '|' + (g.vuz.city || '');
        var inPlan = !!planKeys[key];
        var s = statusOf(Number(r.score) || 0, p.mn, p.md);
        return '<div class="cab-route-prog-row">' +
          '<div class="cab-route-prog-main"><p class="cab-route-prog">' + esc(p.name) + '</p>' +
          '<p class="cab-route-meta">' + (p.code ? esc(p.code) + ' · ' : '') + esc(p.form || '') + ' · мин ' + esc(p.mn) + ' · медиана ' + esc(p.md) + (p.k ? ' · зачислено ' + esc(p.k) : '') + ' · ' + esc(s.d) + '</p></div>' +
          '<button type="button" class="cab-plan-add' + (inPlan ? ' in' : '') + '" data-plan-key="' + esc(key) + '">' + (inPlan ? '✓ В плане' : '+ В план') + '</button>' +
          '</div>';
      }).join('');
      return '<article class="cab-route-vuz">' +
        '<div class="cab-route-vuz-head"><span class="cab-route-num">' + (i + 1) + '</span><div><b>' + esc(g.vuz.vuz) + '</b><small>' + esc(g.vuz.city || '—') + ' · направлений: ' + ((g.programs || []).length) + '</small></div>' +
        '<span class="cab-route-pill ' + cls0 + '">' + esc(s0.t) + '</span></div>' + progs + '</article>';
    }).join('');
    var more = '';
    if (vuzTotal > r.top5.length) {
      more = '<div class="cab-route-more"><button type="button" class="cab-btn cab-btn-light" id="cabRouteMore">Показать ещё 5 вузов</button><span>Показано ' + esc(r.top5.length) + ' из ' + esc(vuzTotal) + '</span></div>';
    } else if (r.top5.length > 5) {
      more = '<div class="cab-route-more"><span>Показаны все ' + esc(vuzTotal) + ' ' + plural(vuzTotal, ['вуз', 'вуза', 'вузов']) + '</span></div>';
    }
    box.innerHTML = summary + list + more;
  }

  function renderTip() {
    var el = $('cabTipText');
    if (!el) return;
    var tip;
    if (state.loading) tip = 'Загружаем данные приказов 2026…';
    else if (!state.data) tip = 'Не удалось загрузить данные приказов. Проверь соединение и обнови страницу — сохранённый маршрут останется.';
    else if (!state.klass) tip = 'Начни с класса и цели — затем добавь баллы и города.';
    else if (state.score === '' || Number(state.score) < 100) tip = 'Добавь сумму баллов ЕГЭ + ИД (минимум 100) — без неё маршрут не собрать.';
    else if (!state.cities.size) tip = 'Города не выбраны — покажем всю Россию. Можно выбрать 1–2 города, чтобы сузить подбор.';
    else if (!state.interests.size) tip = 'Интересы не выбраны — покажем любые направления. Отметь 1–2 сферы, если хочешь точнее.';
    else if (state.route && state.route.top5 && state.route.top5.length) tip = 'Маршрут сохранён в браузере. Открой подробный маршрут или собери личный план 5×5.';
    else tip = 'Всё готово — нажми «Собрать маршрут», и справа появятся 5 вузов с приоритетами.';
    el.textContent = tip;
  }
  function renderLive() {
    var countEl = $('cabLiveCount'), hint = $('cabBuildHint'), btn = $('cabBuildBtn');
    if (btn) btn.disabled = !state.data;
    if (!countEl) return;
    if (state.loading) {
      countEl.textContent = 'Загружаем данные приказов…';
      if (hint) hint.textContent = 'Это займёт пару секунд.';
      return;
    }
    if (!state.data) {
      countEl.textContent = 'Данные приказов не загрузились';
      if (hint) hint.textContent = 'Проверь соединение и обнови страницу.';
      return;
    }
    var score = Number(state.score) || 0;
    var n = score > 0 ? countEligibleAt(score) : 0;
    countEl.textContent = 'Подходит направлений: ' + fmt(n);
    if (hint) {
      var rule = state.strategy === 'надежно' ? 'балл не ниже медианы' : (state.strategy === 'баланс' ? 'балл не ниже минимума' : 'можно ниже минимума на 15');
      hint.textContent = 'Стратегия «' + STRAT_LABEL[state.strategy] + '»: ' + rule + '. Это сравнение с баллами зачисленных 2026, а не гарантия поступления.';
    }
  }
  function renderProfileStatus() {
    var st = $('cabProfileStatus');
    if (!st) return;
    st.textContent = state.klass ? 'заполнен' : 'не заполнен';
    st.className = 'cab-status ' + (state.klass ? 'good' : 'muted');
  }
  function togglePlanKey(key) {
    var plans = load('pp_plan', []);
    if (!Array.isArray(plans)) plans = [];
    var i = plans.indexOf(key);
    if (i >= 0) {
      plans.splice(i, 1);
      save('pp_plan', plans);
      renderRoute(); renderStatuses();
      showToast('Программа убрана из плана');
      return;
    }
    var parts = String(key).split('|');
    var vuz = parts[0] || '';
    var vuzs = {}, vuzProgs = 0;
    plans.forEach(function (k) {
      var p = String(k).split('|');
      vuzs[p[0]] = true;
      if (p[0] === vuz) vuzProgs++;
    });
    if (!vuzs[vuz] && Object.keys(vuzs).length >= 5) { showToast('В плане уже 5 вузов — убери лишний'); return; }
    if (vuzs[vuz] && vuzProgs >= 5) { showToast('У этого вуза уже 5 направлений'); return; }
    plans.push(key);
    save('pp_plan', plans);
    renderRoute(); renderStatuses();
    showToast('Добавлено в план 5×5');
  }
  function renderPlanCard() {
    var box = $('cabPlanContent'), st = $('cabPlanStatus');
    if (!box) return;
    var items = readPlanItems();
    if (!items.length) {
      if (st) { st.textContent = 'пусто'; st.className = 'cab-status muted'; }
      box.innerHTML = '<div class="cab-route-empty">Пока в кабинете нет сохранённых программ. Добавь их в <a href="/catalog.html">каталоге</a> или собери маршрут — они появятся здесь.</div>';
      return;
    }
    if (st) {
      var vuzSet = {};
      items.forEach(function (it) { vuzSet[parsePlanKey(it.key).vuz] = true; });
      var vc = Object.keys(vuzSet).length;
      st.textContent = vc + '/5 вузов · ' + items.length + ' ' + plural(items.length, ['программа', 'программы', 'программ']);
      st.className = 'cab-status good';
    }
    var shown = items.slice(0, 12);
    var html = '<div class="cab-plan-list">' + shown.map(function (it) {
      var p = parsePlanKey(it.key);
      var tags = '';
      if (it.prio) tags += '<span class="cab-plan-tag prio">приоритет ' + it.prio + '</span>';
      if (it.fav) tags += '<span class="cab-plan-tag fav">избранное</span>';
      if (p.city) tags += '<span class="cab-plan-tag">' + esc(p.city) + '</span>';
      return '<div class="cab-plan-item"><button type="button" class="cab-plan-remove" data-remove-key="' + esc(it.key) + '" aria-label="Убрать программу">×</button><b>' + esc(p.program || p.vuz || 'Программа') + '</b><small>' + esc(p.vuz || '—') + '</small>' +
        (tags ? '<div class="cab-plan-tags">' + tags + '</div>' : '') + '</div>';
    }).join('') + '</div>';
    if (items.length > shown.length) html += '<p class="cab-hint" style="margin:7px 0 0">Ещё ' + (items.length - shown.length) + ' ' + plural(items.length - shown.length, ['программа', 'программы', 'программ']) + ' — в «Моём плане 5×5».</p>';
    box.innerHTML = html;
  }

  function renderPlanInsights() {
    var box = $('cabPlanInsights');
    if (!box) return;
    var items = readPlanItems();
    var tips = [];
    if (!items.length) {
      tips.push('Добавь программы из маршрута кнопкой «+ В план» — проверю баланс и подскажу, что поправить.');
      tips.push('В 2026 пик согласий пришёлся на 4 августа (28 409 за день) — не откладывай согласие на последний день.');
      box.innerHTML = tips.map(function (t) { return '<div class="cab-insight"><span>◆</span><p>' + esc(t) + '</p></div>'; }).join('');
      return;
    }
    var vuzMap = {};
    if (state.data && state.data.vuzs) state.data.vuzs.forEach(function (v) { vuzMap[normVuz(v.vuz)] = v; });
    var score = Number(state.score) || 0;
    var vuzSet = {}, ok = 0, real = 0, risk = 0, known = 0, noHostel = [], matched = [];
    items.forEach(function (it) {
      var k = parsePlanKey(it.key);
      vuzSet[k.vuz] = true;
      var v = vuzMap[normVuz(k.vuz)];
      if (!v) return;
      var p = null;
      for (var i = 0; i < (v.programs || []).length; i++) { if (v.programs[i].n === k.program) { p = v.programs[i]; break; } }
      if (p && score >= 100) {
        known++;
        matched.push({ vuz: k.vuz, p: p, d: score - p.md });
        if (score >= p.md) ok++; else if (score >= p.mn) real++; else risk++;
      }
      if (state.featureMap && v) {
        var f = state.featureMap[normVuz(k.vuz)];
        if (!f || f.hostel !== true) noHostel.push(k.vuz);
      }
    });
    var vc = Object.keys(vuzSet).length;
    tips.push('В плане ' + vc + ' из 5 вузов и ' + items.length + ' ' + plural(items.length, ['программа', 'программы', 'программ']) + '. ' + (vc >= 5 ? '5 вузов выбраны — можно переходить к спискам и согласию.' : 'Добавь ещё ' + (5 - vc) + ' ' + plural(5 - vc, ['вуз', 'вуза', 'вузов']) + ', чтобы собрать план 5×5.'));
    if (score >= 100 && known) {
      tips.push('По баллам 2026: выше медианы — ' + ok + ', между минимумом и медианой — ' + real + ', ниже минимума — ' + risk + '.');
      if (!ok) tips.push('Добавь хотя бы один вуз, где твой балл выше медианы 2026, — это запасной вариант.');
      else if (risk && !real) tips.push('Есть рискованные программы — добавь сбалансированный вариант между минимумом и медианой.');
      else if (!risk && vc >= 5) tips.push('Все программы выше минимума — можно добавить один амбициозный вуз для роста.');
    } else if (score < 100) {
      tips.push('Укажи сумму баллов ЕГЭ + ИД — покажу, где ты выше медианы 2026, а где нужен запас.');
    }
    if (noHostel.length) {
      var uniq = noHostel.filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 2);
      tips.push('По данным Госуслуг, общежитие не подтверждено: ' + uniq.join(', ') + '. Уточни в приёмной комиссии.');
    }
    tips.push('В 2026 пик согласий пришёлся на 4 августа (28 409 за день) — не откладывай согласие на последний день.');
    box.innerHTML = tips.slice(0, 4).map(function (t) { return '<div class="cab-insight"><span>◆</span><p>' + esc(t) + '</p></div>'; }).join('');
  }

  function renderNextStep() {
    var titleEl = $('cabNextTitle'), descEl = $('cabNextDesc'), linkEl = $('cabNextLink');
    if (!titleEl || !descEl || !linkEl) return;
    var items = readPlanItems();
    var after9 = isAfter9();
    var hasExams = after9 ? (state.after9 !== '' && Number(state.after9) >= 3) : state.subjects.size >= 3;
    var hasScore = after9 ? !!state.after9Track : Number(state.score) >= 100;
    var hasRoute = !!(state.route && state.route.top5 && state.route.top5.length);
    var info;
    if (!state.klass || !hasExams || !hasScore) {
      info = after9 ? {
        title: 'Укажи средний балл аттестата и выбери трек',
        desc: 'После 9 класса можно остаться в 10–11 и сдавать ЕГЭ или поступать в колледж по среднему баллу аттестата.',
        cta: 'Открыть каталог →', href: '/catalog.html'
      } : {
        title: 'Зафиксируй баллы ЕГЭ и индивидуальные достижения',
        desc: 'Если ЕГЭ ещё не сданы, введи ориентир пробников и проверь, сколько дополнительных баллов (до +10) дадут аттестат, ГТО или волонтёрство.',
        cta: 'Открыть калькулятор ИД →', href: '/id.html'
      };
    } else if (!hasRoute) {
      info = {
        title: 'Подбери 5 вузов под свой набор ЕГЭ',
        desc: 'Проверь ориентиры проходных баллов 2026 года и распредели программы на надёжные, сбалансированные и амбициозные.',
        cta: 'Открыть каталог →', href: '/catalog.html'
      };
    } else if (!items.length) {
      info = {
        title: 'Добавь программы в личный план 5×5',
        desc: 'Сохрани выбранные направления в «Мой план 5×5», чтобы видеть их в кабинете, расставлять приоритеты и проверять стратегию.',
        cta: 'Открыть каталог →', href: '/catalog.html'
      };
    } else {
      var planVuzs = {};
      items.forEach(function (it) { planVuzs[parsePlanKey(it.key).vuz] = true; });
      var pvc = Object.keys(planVuzs).length;
      if (pvc >= 5) {
        info = {
          title: 'План 5×5 собран — проверь списки и согласие',
          desc: '5 вузов в плане. Сверь отметки ОВП/ВВП в конкурсных списках и пройди чек-лист согласия до 12:00 мск.',
          cta: 'Проверить ОВП/ВВП →', href: '/ovp-vpp.html'
        };
      } else {
        info = {
          title: 'Добавь ещё вузы в план 5×5',
          desc: 'В плане ' + pvc + ' из 5 вузов. Выбирай направления в маршруте или каталоге — счётчик и подсказки обновятся.',
          cta: 'Открыть каталог →', href: '/catalog.html'
        };
      }
    }
    if (accOpen === 'step6') info = { title: 'Проверь олимпиады и право БВИ', desc: 'Сверь дипломы с перечнем ОКСО и проверь, хватает ли баллов и условий для БВИ.', cta: 'Проверить право БВИ →', href: '/bvi-check.html' };
    else if (accOpen === 'step7') info = { title: 'Подготовь документы и подай заявления', desc: 'Собери аттестат, паспорт и подтверждения ИД, подай заявления в выбранные вузы и расставь приоритеты.', cta: 'Правила приёма-2027 →', href: '/rules-2027.html' };
    else if (accOpen === 'step8') info = { title: 'Контролируй списки, ОВП/ВВП и согласие', desc: 'С 27 июля следи за конкурсными списками и отметками ОВП/ВВП, подай согласие до 12:00 мск.', cta: 'Тренажёр ОВП / ВВП →', href: '/ovp-vpp.html' };
    titleEl.textContent = info.title;
    descEl.textContent = info.desc;
    linkEl.textContent = info.cta;
    linkEl.href = info.href;
  }

  function renderReadiness() {
    var pctEl = $('cabReadyPct'), ring = $('cabReadyRing'), list = $('cabReadyList');
    if (!pctEl || !ring || !list) return;
    var items = readPlanItems();
    var checks = [
      [state.subjects.size >= 3, 'Выбраны 3+ предмета ЕГЭ'],
      [Number(state.score) >= 100, 'Указана сумма баллов ЕГЭ + ИД'],
      [state.cities.size > 0, 'Выбран город поступления'],
      [items.length > 0 || !!(state.route && state.route.top5 && state.route.top5.length), 'Добавлены программы в план 5×5']
    ];
    var pct = checks.filter(function (x) { return x[0]; }).length * 25;
    pctEl.textContent = pct + '%';
    ring.style.setProperty('--p', pct + '%');
    list.innerHTML = checks.map(function (x) {
      return '<li class="' + (x[0] ? 'ok' : '') + '"><span class="cab-ready-mark">' + (x[0] ? '✓' : '') + '</span><span>' + esc(x[1]) + '</span></li>';
    }).join('');
  }

  function syncGradeMode() {
    var after9 = isAfter9();
    var ege = $('cabEgeBlock'), alt = $('cabAfter9');
    if (ege) ege.hidden = after9;
    if (alt) alt.hidden = !after9;
    var a9 = $('cabAfter9Score');
    if (a9 && document.activeElement !== a9) a9.value = state.after9 === '' ? '' : state.after9;
    var tr = $('cabAfter9Track');
    if (tr) tr.value = state.after9Track || '';
    var kicker = $('cabExamsKicker');
    if (kicker) kicker.textContent = after9 ? 'Шаг 2 · после 9 класса' : 'Шаг 2';
    var st = $('cabExamsStatus');
    if (st) {
      if (after9) {
        var hasA = state.after9 !== '' && Number(state.after9) >= 3;
        st.textContent = hasA ? 'ср. ' + state.after9 : 'после 9 класса';
        st.className = 'cab-status ' + (hasA ? 'good' : 'muted');
      } else {
        var hasS = state.score !== '' && Number(state.score) >= 100;
        st.textContent = hasS ? state.score + ' баллов' : 'баллы не указаны';
        st.className = 'cab-status ' + (hasS ? 'good' : 'muted');
      }
    }
  }
  function renderScoreMatch() {
    var box = $('cabScoreMatch'), st = $('cabScoreMatchStatus');
    if (!box) return;
    if (!state.data || !Array.isArray(state.data.vuzs)) {
      if (st) { st.textContent = 'загрузка'; st.className = 'cab-status muted'; }
      box.innerHTML = '<p class="cab-hint" style="margin:0">Загружаем данные приказов 2026…</p>';
      return;
    }
    var score = Number(state.score) || 0;
    if (score < 100) {
      if (st) { st.textContent = 'нет баллов'; st.className = 'cab-status muted'; }
      box.innerHTML = '<p class="cab-hint" style="margin:0">Укажи сумму баллов ЕГЭ + ИД — покажем, по каким направлениям в 2026 году зачисляли с похожим баллом.</p>';
      return;
    }
    var pool = basePool();
    if (!pool.length) {
      if (st) { st.textContent = 'нет направлений'; st.className = 'cab-status muted'; }
      box.innerHTML = '<p class="cab-hint" style="margin:0">Под выбранные фильтры направлений нет — попробуй снять часть фильтров.</p>';
      return;
    }
    var aboveMin = pool.filter(function (x) { return score >= x.p.mn; });
    var aboveMed = pool.filter(function (x) { return score >= x.p.md; });
    if (st) {
      st.textContent = 'выше минимума: ' + fmt(aboveMin.length) + ' из ' + fmt(pool.length);
      st.className = 'cab-status ' + (aboveMin.length ? 'good' : 'muted');
    }
    if (!aboveMin.length) {
      box.innerHTML = '<p class="cab-hint" style="margin:0">С суммой <b>' + score + '</b> пока ни одна программа из ' + fmt(pool.length) + ' не попадает даже в минимум зачисленных 2026. Попробуй другую стратегию или города.</p>';
      return;
    }
    function dirOf(p) { return String(p.n || '').split(',')[0].trim() || 'Направление'; }
    var groups = {};
    aboveMin.forEach(function (x) {
      var k = dirOf(x.p);
      if (!groups[k]) groups[k] = { name: k, n: 0, md: 0, vuzs: {} };
      groups[k].n++;
      if (score >= x.p.md) groups[k].md++;
      groups[k].vuzs[x.vuz.vuz] = 1;
    });
    var list = Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.md - a.md || b.n - a.n; }).slice(0, 4);
    var rows = list.map(function (g) {
      return '<div class="cab-match-row"><b>' + esc(g.name) + '</b><small>' + g.n + ' ' + plural(g.n, ['программа', 'программы', 'программ']) + ' · выше медианы: ' + g.md + ' · вузов: ' + Object.keys(g.vuzs).length + '</small></div>';
    }).join('');
    box.innerHTML = '<p class="cab-score-lead">С суммой <b>' + score + '</b> выше минимума зачисленных 2026 — <b>' + fmt(aboveMin.length) + '</b> из ' + fmt(pool.length) + ' направлений, выше медианы — <b>' + fmt(aboveMed.length) + '</b>.</p>' +
      '<div class="cab-match-list">' + rows + '</div>' +
      '<p class="cab-hint" style="margin:7px 0 0">Сравнение с баллами зачисленных 2026 по данным приказов. Это ориентир, а не гарантия поступления.</p>';
  }
  function stampSaved() {
    var el = $('cabSavedTime');
    if (!el) return;
    if (window.__cabRestoredFromLink) {
      window.__cabRestoredFromLink = false;
      el.textContent = 'Кабинет загружен по ссылке';
      showToast('Кабинет загружен по ссылке');
      setTimeout(function () { if (el) stampSaved(); }, 4000);
      return;
    }
    var d = new Date();
    var hh = ('0' + d.getHours()).slice(-2), mm = ('0' + d.getMinutes()).slice(-2);
    el.textContent = 'Сохранено в ' + hh + ':' + mm;
  }
  function renderQuickNav() {
    var planCount = readPlanItems().length;
    var planEl = $('cabNavPlan');
    if (planEl) planEl.textContent = planCount + ' ' + plural(planCount, ['программа', 'программы', 'программ']);
    var profEl = $('cabNavProfile');
    if (profEl) {
      if (isAfter9()) {
        profEl.textContent = state.after9 ? (state.klass + ' кл. · ср. ' + state.after9) : (state.klass + ' класс');
      } else {
        var parts = [];
        if (state.subjects.size) parts.push(state.subjects.size + ' предм.');
        if (state.score !== '' && Number(state.score) > 0) parts.push(String(state.score));
        profEl.textContent = parts.length ? parts.join(' · ') : 'не заполнено';
      }
    }
    var catEl = $('cabNavCatalog');
    if (catEl) catEl.textContent = (state.score !== '' && Number(state.score) > 0) ? ('по баллам ' + state.score) : 'каталог';
    var hs = $('cabStatScore');
    if (hs) hs.textContent = (state.score !== '' && Number(state.score) > 0) ? String(state.score) : '—';
    var hsub = $('cabStatSubjects');
    if (hsub) hsub.textContent = String(state.subjects.size);
    var hcls = $('cabStatClass');
    if (hcls) hcls.textContent = state.klass ? String(state.klass) : '—';
    stampSaved();
  }
  function cabShareUrl() {
    var payload = {
      v: 1,
      cls: state.klass,
      goal: state.goal,
      ege: Array.from(state.subjects),
      scores: state.subjectScores,
      id: state.id,
      score: state.score,
      cities: Array.from(state.cities),
      form: state.form,
      strategy: state.strategy,
      basis: Array.from(state.basis),
      onlyDorm: state.onlyDorm,
      preset: state.preset,
      interests: Array.from(state.interests),
      after9: state.after9,
      after9Track: state.after9Track,
      checks: accState
    };
    var b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    return location.origin + location.pathname + '#state=' + encodeURIComponent(b64);
  }
  function showToast(text) {
    var el = document.getElementById('cabToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cabToast';
      el.className = 'cab-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function copyShareLink() {
    var url = cabShareUrl();
    var btn = $('cabCopyLink');
    function ok() {
      if (!btn) return;
      btn.textContent = '✓ Ссылка скопирована';
      btn.classList.add('copied');
      showToast('Ссылка на кабинет скопирована');
      setTimeout(function () { btn.textContent = 'Скопировать ссылку'; btn.classList.remove('copied'); }, 2200);
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
        ok();
      } catch (e) {
        if (window.prompt) window.prompt('Скопируй ссылку:', url);
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(ok, fallback);
    } else fallback();
  }

  var genLoading = false;
  var genCards = null;
  var genSummaryText = '';
  var genError = '';
  var GENUI_API = 'https://pp-ai-api.pavel16236.workers.dev/api/genui';
  function buildGenUiProfile() {
    var top = [];
    if (state.route && state.route.top5) {
      state.route.top5.forEach(function (g) { if (g && g.vuz) top.push(g.vuz.vuz); });
    }
    return {
      class: state.klass || '',
      goal: state.goal || '',
      score: state.score === '' ? null : Number(state.score),
      after9: state.after9 || '',
      after9Track: state.after9Track || '',
      subjects: selectedSubjects().map(function (p) { return p[1]; }),
      cities: Array.from(state.cities),
      form: FORMS[state.form] || 'Любая',
      basis: Array.from(state.basis).map(function (k) { return BASIS[k]; }),
      onlyDorm: !!state.onlyDorm,
      interests: Array.from(state.interests).map(function (k) { return INTERESTS[k].label; }),
      strategy: STRAT_LABEL[state.strategy] || 'Баланс',
      hasRoute: !!(state.route && state.route.top5 && state.route.top5.length),
      routeVuzs: top,
      planCount: readPlanItems().length
    };
  }
  function renderGenPanel() {
    var box = $('cabGenPanel');
    if (!box) return;
    var st = $('cabGenStatus');
    var sumEl = $('cabGenSummary');
    if (genLoading) {
      if (st) st.textContent = 'ИИ собирает…';
      if (sumEl) sumEl.hidden = true;
      if (!box.dataset.genSkel) { box.dataset.genSkel = '1'; delete box.dataset.genHtml; box.innerHTML = genSkeletonHtml(); }
      return;
    }
    if (genCards && genCards.length) {
      if (st) st.textContent = 'ИИ · персонально';
      if (sumEl) {
        sumEl.hidden = false;
        sumEl.innerHTML = '<span>' + esc(genSummaryText || 'Персональная панель собрана по твоему запросу.') + '</span><button type="button" class="cab-gen-reset" id="cabGenReset">Авто</button>';
      }
      genRender(box, genCards);
      return;
    }
    if (genError) {
      if (sumEl) { sumEl.hidden = false; sumEl.innerHTML = '<span>' + esc(genError) + '</span><button type="button" class="cab-gen-reset" id="cabGenReset">Сбросить</button>'; }
    } else if (sumEl) sumEl.hidden = true;
    renderAutoGenPanel();
  }
  /* GenUI · Fluid: четыре типа карточек — ссылка, показатель (stat), действие (action) и чек-лист.
     Действия выполняются на месте существующими функциями кабинета; числа — только из профиля. */
  var GEN_ACTIONS = { build_route: 'Собрать маршрут', open_route: 'Открыть маршрут', open_plan: 'Открыть план', parent_mode: 'Я родитель' };
  function genCardHtml(c) {
    var kind = c.kind || (c.action ? 'action' : 'link');
    var cls = 'cab-gen-item' + (c.tone === 'accent' ? ' accent' : (c.tone === 'warn' ? ' warn' : '')) + ' kind-' + kind;
    var body = '<span class="cab-gen-body"><b>' + esc(c.title) + '</b>';
    if (kind === 'stat' && c.value) body += '<em class="cab-gen-value">' + esc(String(c.value).slice(0, 40)) + '</em>';
    if (c.text) body += '<small>' + esc(c.text) + '</small>';
    if (kind === 'table' && Array.isArray(c.columns) && c.columns.length && Array.isArray(c.rows)) {
      var cols = c.columns.slice(0, 3).map(function (x) { return esc(String(x).slice(0, 24)); });
      var rows = c.rows.slice(0, 4).filter(function (r) { return Array.isArray(r) && r.length; }).map(function (r) {
        return '<tr>' + cols.map(function (_, i) { return '<td>' + esc(String(r[i] == null ? '—' : r[i]).slice(0, 28)) + '</td>'; }).join('') + '</tr>';
      });
      body += '<span class="cab-gen-tablewrap"><table class="cab-gen-table"><thead><tr>' + cols.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></span>';
    }
    if (Array.isArray(c.items) && c.items.length) body += '<span class="cab-gen-checks">' + c.items.slice(0, 4).map(function (it) { return '<span><i aria-hidden="true"></i>' + esc(String(it).slice(0, 90)) + '</span>'; }).join('') + '</span>';
    if (c.meta) body += '<em class="cab-gen-meta">' + esc(c.meta) + '</em>';
    body += '</span>';
    if (kind === 'action' && GEN_ACTIONS[c.action]) return '<div class="' + cls + '" data-gen-action="' + c.action + '">' + body + '<button type="button" class="cab-gen-act">' + esc(GEN_ACTIONS[c.action]) + '</button></div>';
    return c.href ? '<a class="' + cls + '" href="' + esc(c.href) + '">' + body + '<span class="cab-gen-go">→</span></a>' : '<div class="' + cls + '">' + body + '</div>';
  }
  function genRender(box, cards) {
    var html = '<div class="cab-gen-list">' + cards.map(genCardHtml).join('') + '</div>';
    if (box.dataset.genHtml === html) return; /* состояние не изменилось — не перезапускаем вход */
    box.dataset.genHtml = html; delete box.dataset.genSkel;
    box.innerHTML = html;
    if (window.PP && PP.stagger && !PP.reduced()) PP.stagger(box.querySelectorAll('.cab-gen-item'), { step: 45, y: 8, scale: 0.98 }); /* поочерёдный вход */
  }
  function genSkeletonHtml() {
    return '<div class="cab-gen-list" aria-busy="true">' + [92, 100, 74].map(function (w) {
      return '<div class="cab-gen-item cab-gen-skel"><span class="cab-gen-skel-line" style="width:' + w + '%"></span><span class="cab-gen-skel-line short" style="width:' + Math.round(w * 0.58) + '%"></span></div>';
    }).join('') + '</div>';
  }
  function runGenAction(name) {
    if (name === 'build_route') { var b = $('cabBuildBtn'); if (b) b.click(); scrollToStep('route'); }
    else if (name === 'parent_mode') { var pb = $('cabParentToggle'); if (pb) pb.click(); }
    else if (name === 'open_route' || name === 'open_plan') {
      var target = $(name === 'open_route' ? 'cabRouteCard' : 'cabPlanCard');
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: (window.PP && !PP.reduced()) ? 'smooth' : 'auto', block: 'start' });
    }
  }
  function renderAutoGenPanel() {
    var box = $('cabGenPanel');
    if (!box) return;
    var cards = [];
    if (!state.klass) cards.push({ title: 'Выбери класс и цель', text: 'Подсказки и сроки зависят от класса и цели поступления.', href: '#cabSectionProfile' });
    if (isAfter9()) {
      if (!(state.after9 !== '' && Number(state.after9) >= 3) || !state.after9Track) cards.push({ title: 'Укажи средний балл и трек', text: 'После 9 класса: 10–11 класс или колледж (СПО).', href: '#cabSectionExams' });
    } else if (state.klass && (state.subjects.size < 3 || !(Number(state.score) >= 100))) {
      cards.push({ title: 'Собери ЕГЭ и баллы', text: 'Нужно 3+ предмета и сумма 100+, чтобы считать маршрут.', href: '#cabSectionExams' });
    }
    var score = Number(state.score) || 0;
    if (!isAfter9() && score >= 100 && state.data && state.data.vuzs) {
      var n = countEligibleAt(score);
      cards.push({ kind: 'stat', title: 'Выше минимума зачисленных 2026', value: fmt(n) + ' ' + plural(n, ['направление', 'направления', 'направлений']), text: 'Сравнение с баллами зачисленных 2026 по твоим фильтрам.', href: '#cabScoreCard' });
    }
    if (state.route && state.route.top5 && state.route.top5.length) cards.push({ kind: 'action', action: 'open_route', title: 'Маршрут собран: ' + state.route.top5.length + ' вузов', text: 'Проверь списки, ОВП/ВПП и срок согласия.' });
    else if (state.klass && (isAfter9() || score >= 100)) cards.push({ kind: 'action', action: 'build_route', title: 'Собери маршрут 5×5', text: '5 вузов с приоритетами под твой профиль.' });
    var planCount = readPlanItems().length;
    if (planCount) cards.push({ title: 'В плане ' + planCount + ' ' + plural(planCount, ['программа', 'программы', 'программ']), text: 'Проверь приоритеты и добавь ещё направления.', href: '#cabPlanCard' });
    else if (state.klass) cards.push({ title: 'Добавь программы в «Мой выбор»', text: 'Сохрани направления из каталога — они появятся в кабинете.', href: '/catalog.html' });
    cards.push({ kind: 'checklist', title: 'Дедлайны приёма-2027', items: ['25 июля — заявления', '1 и 5 августа — согласие до 12:00 мск'], href: '/rules-2027.html' });
    var shown = cards.slice(0, 3);
    genRender(box, shown);
    var st = $('cabGenStatus');
    if (st) st.textContent = 'персонально · ' + shown.length;
  }
  function runGenUi() {
    var input = $('cabGenQuery');
    var q = input ? input.value.trim() : '';
    if (!q) { genCards = null; genError = ''; genSummaryText = ''; genLoading = false; renderGenPanel(); return; }
    genLoading = true; genError = ''; genCards = null; genSummaryText = '';
    var gbox = $('cabGenPanel'); if (gbox) delete gbox.dataset.genSkel;
    renderGenPanel();
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 25000) : null;
    fetch(GENUI_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: q, profile: buildGenUiProfile() }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (res.ok && res.d && res.d.ok && Array.isArray(res.d.cards) && res.d.cards.length) {
          genCards = res.d.cards; genSummaryText = res.d.summary || ''; genError = '';
        } else {
          genError = 'ИИ-панель сейчас недоступна — показываю авто-подбор.';
        }
        genLoading = false; renderGenPanel();
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        genLoading = false; genError = 'ИИ-панель не ответила — показываю авто-подбор.'; renderGenPanel();
      });
  }
  function renderAiTip() {
    var el = $('cabAiTipText');
    if (!el) return;
    var text;
    if (state.loading) text = 'Загружаю данные приказов 2026 — подсказка появится через пару секунд.';
    else if (!state.klass) text = 'Выбери класс — подскажу, какие шаги важны именно сейчас.';
    else if (isAfter9()) text = state.after9 && state.after9Track ? ('После 9 класса: средний балл ' + state.after9 + '. Подскажу, какие колледжи и программы СПО имеют смысл.') : 'После 9 класса укажи средний балл аттестата и выбери трек: 10–11 класс или колледж.';
    else if (state.subjects.size < 3 || !(Number(state.score) >= 100)) text = 'Отметь 3 предмета ЕГЭ и баллы — подберу направления, где ты выше минимума зачисленных 2026.';
    else if (!state.route) text = 'С суммой ' + state.score + ' могу собрать маршрут 5×5: 5 вузов с приоритетами под твой набор ЕГЭ.';
    else text = 'Маршрут собран. Следи за конкурсными списками и не пропусти согласие до 12:00 мск.';
    el.textContent = text;
  }
  var LIVE_CONSENTS = [['18',8264],['19',5394],['20',15136],['21',13744],['22',14745],['23',14985],['24',17191],['25',13274],['26',6883],['27',20467],['28',21818],['29',16088],['30',14402],['31',14391],['01',9432],['02',7322],['03',11037],['04',28409],['05',15851],['06',2175]];
  function renderLiveChart() {
    var box = $('cabLiveChart');
    if (!box) return;
    var max = 28409;
    box.innerHTML = '<div class="cab-live-bars">' + LIVE_CONSENTS.map(function (d) {
      var h = Math.max(4, Math.round(d[1] / max * 100));
      var cls = d[1] >= 10000 ? ' peak' : (d[0] === '5' ? ' deadline' : '');
      return '<i class="' + cls.trim() + '" style="height:' + h + '%" title="' + d[0] + ' августа 2026: ' + d[1] + ' согласий"></i>';
    }).join('') + '</div>';
  }
  function renderStatuses() {
    syncGradeMode();
    renderPath();
    renderAccordion();
    renderQuickNav();
    renderScoreMatch();
    renderChoice();
    renderProfileStatus();
    renderCities();
    renderInterests();
    renderLive();
    renderTip();
    renderAiTip();
    renderGenPanel();
    renderPlanCard();
    renderPlanInsights();
    renderNextStep();
    renderReadiness();
  }
  function buildAiSummary() {
    var subj = selectedSubjects().map(function (p) {
      var v = state.subjectScores[p[0]];
      return p[1] + (typeof v === 'number' ? ' ' + v : '');
    });
    var r = state.route;
    var planItems = readPlanItems();
    var planTxt = planItems.length ? (' В плане 5×5 сохранено программ: ' + planItems.length + ' (' + planItems.slice(0, 5).map(function (x) { var p = parsePlanKey(x.key); return p.vuz + ' — ' + p.program; }).join('; ') + ').') : ' В плане 5×5 пока нет сохранённых программ.';
    var routeTxt = '';
    if (r && r.top5 && r.top5.length) {
      routeTxt = ' Маршрут: ' + r.top5.length + ' ' + plural(r.top5.length, ['вуз', 'вуза', 'вузов']) + ', ' + (r.n || 0) + ' ' + plural(r.n || 0, ['направление', 'направления', 'направлений']) +
        '. Вузы по приоритетам: ' + r.top5.map(function (g, i) { return (i + 1) + ') ' + g.vuz.vuz + ' (' + (g.vuz.city || '') + ')'; }).join('; ') + '.';
    }
    return 'Личный кабинет «Пять на пять». Класс: ' + (state.klass || 'не указан') + '; цель: ' + state.goal +
      '; баллы ЕГЭ + ИД: ' + (state.score === '' ? 'не указаны' : state.score) + ' (ИД ' + (state.id || 0) + ')' +
      '; предметы: ' + (subj.length ? subj.join(', ') : 'не выбраны') +
      '; города: ' + (state.cities.size ? Array.from(state.cities).join(', ') : 'вся Россия') +
      '; форма: ' + (FORMS[state.form] || 'Любая') +
      '; основа: ' + (Array.from(state.basis).map(function (k) { return BASIS[k]; }).join(', ') || 'не выбрана') +
      '; общежитие: ' + (state.onlyDorm ? 'только вузы с общежитием' : 'не обязательно') +
      '; интересы: ' + (state.interests.size ? Array.from(state.interests).map(function (k) { return INTERESTS[k].label; }).join(', ') : 'любые') +
      '; стратегия: ' + (STRAT_LABEL[state.strategy] || 'Баланс') + '.' + planTxt + routeTxt +
      ' Данные приказов и списков 2026 — ориентир, не гарантия поступления.';
  }

  function renderAll() {
    renderSubjects();
    renderForm();
    renderBasis();
    renderInterests();
    renderStrategy();
    renderRoute();
    renderStatuses();
  }

  // --- события ---
  function bind() {
    var clsSel = $('cabClass');
    if (clsSel) clsSel.addEventListener('change', function () { state.klass = this.value; saveDraft(); renderStatuses(); });
    var goalSel = $('cabGoal');
    if (goalSel) goalSel.addEventListener('change', function () { state.goal = this.value; saveDraft(); renderStatuses(); });

    var subjBox = $('cabSubjects');
    if (subjBox) {
      function applySubjectScore(inp) {
        if (!inp || inp.getAttribute('data-subject-score') == null) return;
        var key = inp.getAttribute('data-subject-score');
        if (inp.value === '') {
          delete state.subjectScores[key];
        } else {
          var n = Math.max(0, Math.min(100, Number(inp.value)));
          if (isFinite(n)) {
            state.subjectScores[key] = n;
            if (n > 0 && !state.subjects.has(key)) {
              state.subjects.add(key);
              var cb = subjBox.querySelector('input[data-subject-check="' + key + '"]');
              if (cb) cb.checked = true;
            }
          }
        }
        updateSubjectClasses();
        saveDraft();
        syncScoreFromSubjects();
        renderStatuses();
      }
      subjBox.addEventListener('change', function (e) {
        var t = e.target;
        if (t && t.getAttribute && t.getAttribute('data-subject-score') != null) { applySubjectScore(t); return; }
        var cb = t;
        if (!cb || cb.getAttribute('data-subject-check') == null) return;
        var key = cb.getAttribute('data-subject-check');
        if (cb.checked) state.subjects.add(key); else state.subjects.delete(key);
        updateSubjectClasses();
        saveDraft();
        syncScoreFromSubjects();
        renderStatuses();
      });
      subjBox.addEventListener('input', function (e) { applySubjectScore(e.target); });
      subjBox.addEventListener('focusout', function (e) {
        if (e.target && e.target.getAttribute && e.target.getAttribute('data-subject-score') != null) applySubjectScore(e.target);
      });
    }
    var scoreEl = $('cabScore');
    if (scoreEl) scoreEl.addEventListener('input', function () {
      if (this.value === '') state.score = '';
      else {
        var n = Number(this.value);
        state.score = isFinite(n) ? Math.max(0, Math.min(400, Math.round(n))) : '';
      }
      saveDraft();
      renderStatuses();
    });
    var idEl = $('cabId');
    if (idEl) idEl.addEventListener('input', function () {
      var n = this.value === '' ? 0 : Math.max(0, Math.min(10, Math.round(Number(this.value) || 0)));
      state.id = n;
      saveDraft();
      if (subjectSum().any) syncScoreFromSubjects();
      renderStatuses();
    });

    var levelPills = $('cabLevelPills');
    if (levelPills) levelPills.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-preset]') : null;
      if (!b) return;
      var p = Number(b.getAttribute('data-preset')) || 80;
      state.preset = p;
      if (!state.subjects.size) {
        state.subjects.add('russian'); state.subjects.add('math'); state.subjects.add('informatics');
      }
      state.subjects.forEach(function (k) { state.subjectScores[k] = p; });
      saveDraft();
      renderSubjects();
      syncScoreFromSubjects();
      renderStatuses();
    });
    var basisBox = $('cabBasisChips');
    if (basisBox) basisBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-basis]') : null;
      if (!b) return;
      var k = b.getAttribute('data-basis');
      if (state.basis.has(k)) state.basis.delete(k); else state.basis.add(k);
      if (!state.basis.size) state.basis.add('бюджет');
      saveDraft(); renderBasis(); renderStatuses();
    });
    var dormCheck = $('cabOnlyDorm');
    if (dormCheck) dormCheck.addEventListener('change', function () {
      state.onlyDorm = !!this.checked;
      saveDraft(); renderStatuses();
    });
    var citySearch = $('cabCitySearch');
    if (citySearch) citySearch.addEventListener('input', renderCities);
    var cityBox = $('cabCityChips');
    if (cityBox) cityBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-city]') : null;
      if (!b) return;
      var c = b.getAttribute('data-city');
      if (state.cities.has(c)) state.cities.delete(c); else state.cities.add(c);
      saveDraft(); renderCities(); renderStatuses();
    });
    var selCityBox = $('cabSelectedCities');
    if (selCityBox) selCityBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-remove-city]') : null;
      if (!b) return;
      state.cities.delete(b.getAttribute('data-remove-city'));
      saveDraft(); renderCities(); renderStatuses();
    });
    var formBox = $('cabFormChips');
    if (formBox) formBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-form]') : null;
      if (!b) return;
      state.form = b.getAttribute('data-form');
      saveDraft(); renderForm(); renderStatuses();
    });
    var intBox = $('cabInterestChips');
    if (intBox) intBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-interest]') : null;
      if (!b) return;
      var k = b.getAttribute('data-interest');
      if (state.interests.has(k)) state.interests.delete(k); else state.interests.add(k);
      saveDraft(); renderInterests(); renderStatuses();
    });
    var strat = $('cabStrategy');
    if (strat) strat.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-v]') : null;
      if (!b) return;
      state.strategy = b.getAttribute('data-v');
      saveDraft(); renderStrategy(); renderStatuses();
    });

    document.querySelectorAll('.cab-path-step, .cab-step').forEach(function (b) {
      b.addEventListener('click', function () { scrollToStep(b.getAttribute('data-step')); });
    });

    var a9 = $('cabAfter9Score');
    if (a9) a9.addEventListener('input', function () {
      var v = this.value === '' ? '' : Math.max(3, Math.min(5, Number(this.value)));
      state.after9 = (v === '' || !isFinite(v)) ? '' : Math.round(v * 100) / 100;
      saveDraft(); renderStatuses();
    });
    var tr9 = $('cabAfter9Track');
    if (tr9) tr9.addEventListener('change', function () {
      state.after9Track = this.value; saveDraft(); renderStatuses();
    });
    var rebuildPlan = $('cabRebuildPlan');
    if (rebuildPlan) rebuildPlan.addEventListener('click', function () {
      if (window.confirm && !window.confirm('Очистить план 5×5 и собрать заново?')) return;
      save('pp_plan', []);
      remove('pp_route_v1');
      state.route = null;
      renderRoute(); renderStatuses();
      scrollToStep('profile');
      showToast('План 5×5 очищен — собери заново');
    });
    var rebuildRoute = $('cabRebuildRoute');
    if (rebuildRoute) rebuildRoute.addEventListener('click', function () {
      if (!state.data) return;
      state.route = buildRouteData();
      save('pp_route_v1', state.route);
      renderRoute(); renderStatuses();
      showToast('Маршрут пересобран по текущим параметрам');
    });
    var routeBox = $('cabRouteContent');
    if (routeBox) routeBox.addEventListener('click', function (e) {
      var add = e.target.closest ? e.target.closest('[data-plan-key]') : null;
      if (add) { togglePlanKey(add.getAttribute('data-plan-key')); return; }
      var b = e.target.closest ? e.target.closest('#cabRouteMore') : null;
      if (!b) return;
      var cur = (state.route && state.route.top5) ? state.route.top5.length : 5;
      state.route = buildRouteData(cur + 5);
      save('pp_route_v1', state.route);
      renderRoute();
      renderStatuses();
    });
    var genForm = $('cabGenForm');
    if (genForm) genForm.addEventListener('submit', function (e) { e.preventDefault(); runGenUi(); });
    var genBox = $('cabGenPanel');
    if (genBox) genBox.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('.cab-gen-act') : null;
      if (!btn) return;
      var item = btn.closest('[data-gen-action]');
      if (item) runGenAction(item.getAttribute('data-gen-action'));
    });
    var genBox = $('cabGenCard');
    if (genBox) genBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('#cabGenReset') : null;
      if (!b) return;
      genCards = null; genError = ''; genSummaryText = ''; genLoading = false;
      var qi = $('cabGenQuery'); if (qi) qi.value = '';
      renderGenPanel();
    });
    var parentBtn = $('cabParentToggle');
    function applyParentMode() {
      document.body.classList.toggle('cab-parent-mode', !!state.parentMode);
      if (parentBtn) parentBtn.textContent = state.parentMode ? 'Режим ученика' : 'Я родитель';
      var lead = document.querySelector('.cab-lead');
      if (lead) lead.textContent = state.parentMode ? 'Вид для родителя: прогресс, выбранные вузы, стоимость и сроки. Поля ввода скрыты — переключитесь в режим ученика, чтобы изменить баллы.' : 'Слева — шаги пути, в центре — экзамены, баллы, города и форма обучения, справа — твой выбор и маршрут из 5 вузов. Всё сохраняется в этом браузере.';
    }
    if (parentBtn) parentBtn.addEventListener('click', function () {
      state.parentMode = !state.parentMode;
      save('pp_cab_parent_v1', state.parentMode ? '1' : '');
      applyParentMode();
    });
    applyParentMode();
    var copyBtn = $('cabCopyLink');
    if (copyBtn) copyBtn.addEventListener('click', copyShareLink);
    var navAi = $('cabNavAi');
    if (navAi) navAi.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var fab = document.getElementById('ppAiFab');
      if (fab) fab.click(); else window.location.href = '/ai.html';
    });
    var aiTip = $('cabAiTipBtn');
    if (aiTip) aiTip.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var fab2 = document.getElementById('ppAiFab');
      if (fab2) fab2.click(); else window.location.href = '/ai.html';
    });
    var accBox = $('cabAccordion');
    if (accBox) {
      accBox.addEventListener('click', function (e) {
        var head = e.target.closest ? e.target.closest('[data-acc-step]') : null;
        if (!head) return;
        var id = head.getAttribute('data-acc-step');
        accOpen = (accOpen === id) ? null : id;
        accAnim = accOpen;
        setTimeout(function () { accAnim = null; }, 240);
        var st = accStepById(id);
        if (st && st.target) scrollToStep(st.target);
        renderAccordion();
        renderNextStep();
      });
      accBox.addEventListener('change', function (e) {
        var cb = e.target;
        if (!cb || cb.getAttribute('data-acc-task') == null) return;
        accState[cb.getAttribute('data-acc-task')] = !!cb.checked;
        save(ACC_KEY, accState);
        stampSaved();
        renderAccordion();
        renderNextStep();
      });
    }
    var buildBtn = $('cabBuildBtn');
    if (buildBtn) buildBtn.addEventListener('click', function () {
      if (!state.data) return;
      var score = Number(state.score);
      if (!isFinite(score) || score < 100) {
        var hint = $('cabBuildHint');
        if (hint) hint.textContent = 'Сначала укажи сумму баллов ЕГЭ + ИД (минимум 100).';
        scrollToStep('exams');
        var el = $('cabScore');
        if (el) { try { el.focus(); } catch (e) {} }
        return;
      }
      var route = buildRouteData();
      state.route = route;
      save('pp_route_v1', route);
      saveDraft();
      state.focusStep = null;
      renderAll();
      var hint2 = $('cabBuildHint');
      if (hint2) hint2.textContent = route.top5.length ? 'Маршрут сохранён — смотри правую колонку.' : 'Под эти условия ничего не подошло — попробуй изменить стратегию или города.';
      var rc = $('cabRouteContent');
      if (rc && rc.scrollIntoView && window.innerWidth <= 1120) {
        try { rc.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      }
    });
    var planBox = $('cabPlanContent');
    if (planBox) planBox.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-remove-key]') : null;
      if (!b) return;
      removePlanItem(b.getAttribute('data-remove-key'));
    });
    window.addEventListener('storage', function (e) {
      if (!e.key || e.key === 'pp_plan' || e.key === 'pp_fav' || e.key === 'pp_prio') {
        renderPlanCard();
        renderNextStep();
        renderReadiness();
        renderChoice();
      }
    });
    var resetBtn = $('cabResetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      var hasAnything = state.route || state.score !== '' || state.subjects.size || state.cities.size || state.interests.size || state.klass;
      if (hasAnything && !window.confirm('Сбросить выбранные параметры и маршрут?')) return;
      state.klass = ''; state.goal = 'бюджет'; state.score = ''; state.id = 0;
      state.subjects = new Set(); state.subjectScores = {};
      state.cities = new Set(); state.interests = new Set();
      state.form = 'any'; state.strategy = 'баланс'; state.preset = 80; state.basis = new Set(['бюджет']); state.onlyDorm = false; state.route = null; state.focusStep = null;
      remove('pp_route_v1'); remove('pp_cab_subject_scores_v1'); remove('pp_cab_prefs_v1');
      var p = load('pp_profile_v1', {}) || {};
      p.cls = ''; p.goal = 'бюджет'; p.score = ''; p.egeSubjects = []; p.extra = 0; p.city = '';
      save('pp_profile_v1', p);
      if (clsSel) clsSel.value = '';
      if (goalSel) goalSel.value = 'бюджет';
      if (scoreEl) scoreEl.value = '';
      if (idEl) idEl.value = '';
      if (citySearch) citySearch.value = '';
      state.focusStep = null;
      renderAll();
      var hint = $('cabBuildHint');
      if (hint) hint.textContent = 'Правки сброшены. Начни с класса и цели.';
    });
  }

  function init() {
    try {
      var sp = new URLSearchParams(location.search);
      if (sp.get('entry')) { sp.delete('entry'); var qs0 = sp.toString(); history.replaceState(null, '', location.pathname + (qs0 ? '?' + qs0 : '') + (location.hash || '')); }
      var g = sp.get('grade');
      if (g && ['8', '9', '10', '11'].indexOf(g) !== -1) {
        state.klass = g;
        state.focusStep = null;
        saveDraft();
        sp.delete('grade');
        var qs = sp.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + (location.hash || ''));
      }
    } catch (e) {}
    var clsSel = $('cabClass'), goalSel = $('cabGoal');
    if (clsSel) clsSel.value = state.klass;
    if (goalSel) goalSel.value = state.goal;
    renderAll();
    renderCities();
    renderLiveChart();
    bind();
    fetch(ROUTE_DATA_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        state.data = data;
        state.loading = false;
        window.PP_ROUTE_DATA = data;
        renderCities();
        renderStatuses();
        renderRoute();
        fetch('/vuz_features.json?v=20261220', { cache: 'no-cache' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (fd) {
            if (!fd || !fd.items) return;
            var map = {};
            Object.keys(fd.items).forEach(function (name) { map[normVuz(name)] = fd.items[name]; });
            state.featureMap = map;
            renderStatuses();
            renderRoute();
          })
          .catch(function () {});
      })
      .catch(function () {
        state.loading = false;
        state.data = null;
        renderStatuses();
        renderRoute();
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
