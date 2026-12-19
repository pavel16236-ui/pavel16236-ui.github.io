(function () {
  'use strict';

  var STORAGE_KEY = 'pp_preread_v1';
  var PR_STRONG = {
    '38': 270,
    '01 / 09': 280,
    '13': 255,
    '40': 265,
    '06/19': 265,
    '45': 260,
    '44': 245,
    'комб': 265
  };
  var DIR_NAMES = {
    '38': 'Экономика, финансы, менеджмент',
    '01 / 09': 'Математика и IT',
    '13': 'Инженерия',
    '40': 'Юриспруденция',
    '06/19': 'Биология, биотехнологии, экология',
    '45': 'Лингвистика, филология, перевод',
    '44': 'Педагогика и психология',
    'комб': 'Междисциплинарные направления'
  };
  var PROF_NAMES = { no: 'профиль не выбран / обычный', se: 'социально-экономический', tech: 'физмат / ИТ' };
  var state = { dir: '38', prof: 'no', olimp: '0', r: 0, m: 0, s: 0, id: 0 };
  var lastResult = null;

  function $(id) { return document.getElementById(id); }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function num(v, min, max) {
    var n = parseInt(String(v == null ? '' : v).replace(/[^\d-]/g, ''), 10);
    if (!isFinite(n)) n = 0;
    return clamp(n, min, max);
  }

  function loadSaved() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return;
      if (PR_STRONG.hasOwnProperty(raw.dir)) state.dir = raw.dir;
      if (PROF_NAMES.hasOwnProperty(raw.prof)) state.prof = raw.prof;
      state.olimp = raw.olimp === '1' ? '1' : '0';
      state.r = num(raw.r, 0, 100);
      state.m = num(raw.m, 0, 100);
      state.s = num(raw.s, 0, 100);
      state.id = num(raw.id, 0, 10);
    } catch (e) {}
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function syncForm() {
    $('pr-dir').value = state.dir;
    $('pr-prof').value = state.prof;
    $('pr-olimp').value = state.olimp;
    $('pr-r').value = state.r;
    $('pr-m').value = state.m;
    $('pr-s').value = state.s;
    $('pr-id').value = state.id;
  }

  function readForm() {
    state.dir = PR_STRONG.hasOwnProperty($('pr-dir').value) ? $('pr-dir').value : '38';
    state.prof = PROF_NAMES.hasOwnProperty($('pr-prof').value) ? $('pr-prof').value : 'no';
    state.olimp = $('pr-olimp').value === '1' ? '1' : '0';
    state.r = num($('pr-r').value, 0, 100);
    state.m = num($('pr-m').value, 0, 100);
    state.s = num($('pr-s').value, 0, 100);
    state.id = num($('pr-id').value, 0, 10);
  }

  function evaluate() {
    readForm();
    saveState();
    var strong = PR_STRONG[state.dir] || 265;
    var total = state.r + state.m + state.s + state.id;
    var rMet = state.r >= 75, mMet = state.m >= 75, sMet = state.s >= 70;
    var metCount = (rMet ? 1 : 0) + (mMet ? 1 : 0) + (sMet ? 1 : 0);
    var olimp = state.olimp === '1';

    var score = 40 * clamp(total / (strong + 10), 0, 1);
    score += 25 * clamp(state.id / 8, 0, 1);
    score += 20 * (metCount / 3);
    score += 15 * ((state.prof !== 'no' ? 1 : 0.4) + (olimp ? 1 : 0.4)) / 2;
    score = clamp(Math.round(score), 5, 97);

    var lines = [];
    if (total >= strong + 15) lines.push({ cls: 'ok', text: '🟢 Сумма ' + total + ' — зона резервов: по баллам слабых мест нет' });
    else if (total >= strong - 15) lines.push({ cls: 'mid', text: '🟡 Сумма ' + total + ' — реальная зона: контест возможен, решают ИД, предметные минимумы и стабильность' });
    else lines.push({ cls: 'low', text: '🔴 Сумма ' + total + ' — ниже сильных позиций: первое слабое место по баллам. Чаще пробники — см. план подготовки' });

    if (!mMet) lines.push({ cls: 'warn', text: '⚠️ Математика ' + state.m + ': для экономики, управления и IT топ-вузов обычно нужен 75+. Темы: алгебра, текстовые задачи, функции' });
    else lines.push({ cls: 'ok', text: '✓ Математика ' + state.m + ' — на уровне сильных позиций' });

    if (!rMet) lines.push({ cls: 'warn', text: '⚠️ Русский ' + state.r + ': ниже 75 ставит под риск сумму даже при сильных третьих предметах' });
    else lines.push({ cls: 'ok', text: '✓ Русский ' + state.r + ' — минимум 75+ закрыт' });

    if (!sMet) lines.push({ cls: 'warn', text: '⚠️ Третий предмет ' + state.s + ': ориентир 70+; у сильных абитуриентов на 38.00.00 обществознание обычно 80+' });
    else lines.push({ cls: 'ok', text: '✓ Третий предмет ' + state.s + ' — ориентир 70+ закрыт' });

    if (state.id < 3) lines.push({ cls: 'warn', text: '⚠️ Нет подушки ИД (' + state.id + '): до конца 9–10 класса — ГТО, волонтёрство, медаль, олимпиады (обычно до +10 суммарно)' });
    else lines.push({ cls: 'ok', text: '✓ Подушка ИД ' + state.id + ' баллов — плюс к конкурентности, итоговый учёт — в правилах вуза' });

    if (!olimp) lines.push({ cls: 'muted', text: 'ℹ️ Олимпиад нет: путь в топ — по баллам. С 10 класса — перечневые олимпиады (ноябрь–февраль) могут дать БВИ или +10; условия сверяйте с вузом' });
    else lines.push({ cls: 'ok', text: '✓ Олимпиадный путь есть — но право БВИ или 100 баллов зависит от уровня, профиля, класса диплома и порога ЕГЭ вуза. Проверьте отдельно' });

    if (state.prof === 'no') lines.push({ cls: 'warn', text: '⚠️ Профиль школы не выбран: для 38.00.00 соц-эк профиль даёт подготовку и иногда до +3 ИД в отдельных вузах' });
    else lines.push({ cls: 'ok', text: '✓ Профиль школы: ' + PROF_NAMES[state.prof] + ' — подтверждает направление' });

    lastResult = {
      dir: state.dir,
      dirName: DIR_NAMES[state.dir] || state.dir,
      strong: strong,
      prof: state.prof,
      olimp: olimp,
      r: state.r, m: state.m, s: state.s, id: state.id,
      total: total, score: score, lines: lines
    };
    renderResult(lastResult);
    return lastResult;
  }

  function renderResult(result) {
    var box = $('pr-result');
    if (!box) return;
    var scoreEl = $('pr-score');
    if (scoreEl) scoreEl.textContent = String(result.score);
    var breakdown = $('pr-breakdown');
    if (breakdown) {
      breakdown.textContent = 'Направление: ' + result.dirName + ' · ориентир сильной суммы для расчёта: ' + result.strong +
        ' · ваша сумма: ' + result.total + ' (русский ' + result.r + ' + математика ' + result.m + ' + третий предмет ' + result.s + ' + ИД ' + result.id + ').';
    }
    var checks = $('pr-checks');
    if (checks) {
      checks.innerHTML = '';
      result.lines.forEach(function (line) {
        var div = document.createElement('div');
        div.className = 'pr-check ' + line.cls;
        div.textContent = line.text;
        checks.appendChild(div);
      });
    }
    box.hidden = false;
  }

  function buildContext(result) {
    var lines = [
      'Инструмент: «Взгляд приёмной комиссии» (pre-read, прозрачный учебный калькулятор).',
      'Направление: ' + result.dirName + ' (' + result.dir + '); ориентир сильной суммы: ' + result.strong + '.',
      'Пробные баллы: русский ' + result.r + ', математика (профиль) ' + result.m + ', третий предмет ' + result.s + '; ИД: ' + result.id + '. Сумма с ИД: ' + result.total + '.',
      'Профиль школы: ' + PROF_NAMES[result.prof] + '; олимпиада: ' + (result.olimp ? 'есть победа/призёрство' : 'нет') + '.',
      'Профиль-скор: ' + result.score + ' из 100 (верх ограничен 97).',
      'Чек-лист:',
      result.lines.map(function (l) { return '- ' + l.text.replace(/^[^\wА-Яа-яЁё]+\s*/, ''); }).join('\n'),
      'Важно: это не официальная оценка приёмной комиссии и не гарантия зачисления; баллы пробные, условия вуза нужно сверять в правилах приёма.'
    ];
    return lines.join('\n').slice(0, 2300);
  }

  function askAi() {
    var result = lastResult || evaluate();
    var question = 'Разбери мой профиль глазами приёмной комиссии: что подтянуть в первую очередь и какие условия вуза проверить?';
    var payload = {
      source: 'preread',
      created_at: Date.now(),
      context: buildContext(result),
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

  function resetAll() {
    state = { dir: '38', prof: 'no', olimp: '0', r: 0, m: 0, s: 0, id: 0 };
    lastResult = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    syncForm();
    var box = $('pr-result');
    if (box) box.hidden = true;
  }

  function init() {
    if (!$('pr-run')) return;
    loadSaved();
    syncForm();
    if (state.r || state.m || state.s || state.id) evaluate();
    $('pr-run').addEventListener('click', evaluate);
    $('pr-reset').addEventListener('click', resetAll);
    var ask = $('pr-ask-ai');
    if (ask) ask.addEventListener('click', askAi);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
