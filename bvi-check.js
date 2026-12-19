(function () {
  'use strict';

  var LOCAL_KEY = '5x5_bvi_state';
  var CONTEXT_KEY = 'pp_ai_context_v1';
  var ALT_CONTEXT_KEY = '5x5_ai_context';
  var DEFAULTS = { type: 'vsosh', grade: '11', ege: 'high', scope: 'one' };
  var ALLOWED = {
    type: ['vsosh', 'rsosh12', 'rsosh3', 'other'],
    grade: ['11', '10', '89'],
    ege: ['high', 'border', 'low'],
    scope: ['one', 'multi']
  };

  var LABELS = {
    type: {
      vsosh: 'Заключительный этап ВсОШ',
      rsosh12: 'Перечневая олимпиада РСОШ (I или II уровень)',
      rsosh3: 'Перечневая олимпиада РСОШ (III уровень)',
      other: 'Вузовская или не входит в Перечень РСОШ'
    },
    grade: {
      '11': 'за 11 класс',
      '10': 'за 10 класс',
      '89': 'за 8–9 класс'
    },
    ege: {
      high: '80+ баллов (или подтверждение не требуется для ВсОШ)',
      border: '75–79 баллов (на границе федерального минимума)',
      low: 'ниже 75 баллов / ещё не сдан(а)'
    },
    scope: {
      one: '1 вуз и 1 программа/конкурс (в остальные — по ЕГЭ / 100 баллов)',
      multi: 'подача БВИ сразу в несколько вузов'
    }
  };

  var state = { type: DEFAULTS.type, grade: DEFAULTS.grade, ege: DEFAULTS.ege, scope: DEFAULTS.scope };

  try {
    var saved = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      Object.keys(ALLOWED).forEach(function (key) {
        if (ALLOWED[key].indexOf(saved[key]) !== -1) state[key] = saved[key];
      });
    }
  } catch (e) {}

  var root = document.getElementById('bvi-checker');
  if (!root) return;
  var resultBox = document.getElementById('bvi-result');
  var statusEl = document.getElementById('bvi-res-status');
  var textEl = document.getElementById('bvi-res-text');
  var checksEl = document.getElementById('bvi-res-checks');

  function saveState() {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function syncUI() {
    root.querySelectorAll('.bvi-group').forEach(function (group) {
      var key = group.getAttribute('data-key');
      group.querySelectorAll('.bvi-btn').forEach(function (btn) {
        var on = btn.getAttribute('data-val') === state[key];
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  }

  root.querySelectorAll('.bvi-group').forEach(function (group) {
    var key = group.getAttribute('data-key');
    group.querySelectorAll('.bvi-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state[key] = btn.getAttribute('data-val');
        saveState();
        syncUI();
        if (resultBox) resultBox.hidden = true;
      });
    });
  });

  function evaluateBVI() {
    var color = '#2563eb';
    var status = '';
    var summary = '';
    var notes = [];

    if (state.type === 'other') {
      color = '#64748b';
      status = '⚪️ Права БВИ нет — олимпиада не входит в Перечень РСОШ / ВсОШ';
      summary = 'Поступление без вступительных испытаний дают только заключительный этап ВсОШ и олимпиады из утверждённого Перечня РСОШ. Ваша олимпиада может дать до +10 баллов за индивидуальные достижения (ИД) в конкретном вузе.';
      notes.push('• Проверьте таблицу индивидуальных достижений в правилах приёма выбранного вуза.');
    } else if (state.type !== 'vsosh' && state.scope === 'multi') {
      color = '#dc2626';
      status = '🔴 Есть риск: БВИ по олимпиаде РСОШ используется однократно';
      summary = 'По Порядку приёма право на приём без вступительных испытаний по перечневой олимпиаде РСОШ используется однократно: только в одной организации высшего образования и только на одной образовательной программе (или в пределах укрупнённой группы, если так установлено вузом). В остальных вузах олимпиада может использоваться как 100 баллов за профильный предмет, если вуз предоставляет такую льготу.';
      notes.push('• Выберите один главный вуз для БВИ, а в остальные подавайте документы по ЕГЭ или как 100 баллов за профильный предмет.');
      notes.push('• Уточните в правилах приёма вуза, разрешено ли заявлять БВИ в пределах укрупнённой группы.');
    } else if (state.type !== 'vsosh' && state.ege === 'low') {
      color = '#dc2626';
      status = '🔴 Без подтверждения ЕГЭ от 75 баллов льгота РСОШ не сработает';
      summary = 'Для использования БВИ или 100 баллов по олимпиаде РСОШ необходим результат ЕГЭ по профильному предмету не ниже порога, установленного вузом (по закону — минимум 75 баллов, но многие вузы ставят 80–85).';
      notes.push('• Сделайте профильный предмет главным приоритетом при подготовке к ЕГЭ.');
      notes.push('• Если балл уже ниже 75 — вы можете участвовать в общем конкурсе по сумме ЕГЭ + ИД.');
    } else if (state.type === 'vsosh') {
      color = '#16a34a';
      status = '🟢 Право на БВИ есть (заключительный этап ВсОШ)';
      summary = 'Диплом победителя или призёра заключительного этапа ВсОШ действует 4 года, не требует подтверждения баллами ЕГЭ и даёт право на БВИ по профильным направлениям.';
      notes.push('• Проверьте таблицу соответствия профиля олимпиады направлению в правилах конкретного вуза.');
      if (state.grade !== '11') {
        notes.push('• Многие ведущие вузы дают БВИ только по дипломам за 11 класс, а за 8–10 класс засчитывают 100 баллов или ИД — уточните это в правилах вуза.');
      }
      if (state.scope === 'multi') {
        notes.push('• Уточните в правилах вуза, можно ли использовать БВИ по ВсОШ при подаче в несколько вузов.');
      }
      notes.push('• Подайте согласие на зачисление на приоритетном этапе: ориентир для приёма-2027 — до 1 августа 12:00 мск; точные даты и время сверьте в календаре приёма и правилах вуза.');
    } else {
      color = '#ca8a04';
      status = '🟡 Право на БВИ или 100 баллов есть — сверьте 3 условия вуза';
      summary = 'По олимпиадам РСОШ каждый вуз сам определяет перечень направлений, уровень диплома и класс, за которые даётся БВИ или 100 баллов за профильный ЕГЭ.';
      if (state.type === 'rsosh3') {
        notes.push('• Олимпиады III уровня чаще дают 100 баллов за предмет, чем полное БВИ — проверьте таблицу льгот вуза.');
      }
      if (state.grade !== '11') {
        notes.push('• Многие ведущие вузы дают БВИ только по дипломам за 11 класс, а за 8–10 класс засчитывают 100 баллов или ИД.');
      }
      if (state.ege === 'border') {
        notes.push('• Балл 75–79 проходит по федеральному минимуму, но проверьте, не установил ли ваш вуз планку 80 или 85 баллов.');
      }
      notes.push('• Подайте согласие на зачисление на приоритетном этапе: ориентир для приёма-2027 — до 1 августа 12:00 мск; точные даты и время сверьте в календаре приёма и правилах вуза.');
    }

    if (resultBox) resultBox.style.borderLeftColor = color;
    if (statusEl) statusEl.textContent = status;
    if (textEl) textEl.textContent = summary;
    if (checksEl) {
      checksEl.innerHTML = '';
      notes.forEach(function (noteText) {
        var div = document.createElement('div');
        div.textContent = noteText;
        checksEl.appendChild(div);
      });
    }
    if (resultBox) resultBox.hidden = false;
    return { status: status, summary: summary, notes: notes, color: color };
  }

  var runBtn = document.getElementById('bvi-run');
  if (runBtn) runBtn.addEventListener('click', evaluateBVI);

  var resetBtn = document.getElementById('bvi-reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      Object.keys(DEFAULTS).forEach(function (key) { state[key] = DEFAULTS[key]; });
      try { localStorage.removeItem(LOCAL_KEY); } catch (e) {}
      syncUI();
      if (resultBox) resultBox.hidden = true;
    });
  }

  var askBtn = document.getElementById('bvi-ask-ai');
  if (askBtn) {
    askBtn.addEventListener('click', function () {
      var result = evaluateBVI();
      var readableContext = [
        'Инструмент: «Проверка права БВИ и льгот по олимпиаде» (приём-2027; ориентир по Порядку приёма — приказ № 821 в редакции приказа № 1088).',
        'Олимпиада: ' + LABELS.type[state.type],
        'Класс диплома: ' + LABELS.grade[state.grade],
        'Балл ЕГЭ по профильному предмету: ' + LABELS.ege[state.ege],
        'План подачи БВИ: ' + LABELS.scope[state.scope],
        'Результат проверки: ' + result.status,
        'Кратко: ' + result.summary
      ].concat(result.notes).join('\n').slice(0, 2300);

      var question = 'Разбери мой расклад по олимпиаде и БВИ: какие условия в правилах приёма вуза нужно перепроверить, чтобы не потерять льготу?';
      var payload = {
        created_at: Date.now(),
        source: 'bvi_checker',
        context: readableContext,
        question: question,
        default_prompt: question,
        bvi_params: {
          type: state.type,
          grade: state.grade,
          ege: state.ege,
          scope: state.scope
        }
      };
      try {
        var raw = JSON.stringify(payload);
        sessionStorage.setItem(CONTEXT_KEY, raw);
        sessionStorage.setItem(ALT_CONTEXT_KEY, raw);
      } catch (e) {}
      window.location.href = '/ai.html';
    });
  }

  syncUI();
})();
