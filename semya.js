(function () {
  'use strict';

  var QS = [
    'Престижный вуз важнее интересной профессии',
    'Высокий доход важнее удовольствия от работы',
    'Стоит учиться 6 лет, если профессия того требует',
    'Лучше остаться в своём городе, чем уехать ради работы',
    'Стабильность важнее риска и своих проектов',
    'Профессию стоит выбирать с одобрения родителей',
    'Можно много работать, если дело нравится',
    'Творчество важнее гарантированного места',
    'Главное в работе — помогать людям',
    'Ребёнок уже сам изучает вузы и профессии'
  ];
  var OPTS = ['Не согласен', 'Скорее нет', 'Скорее да', 'Согласен'];
  var DRAFT_KEY = 'pp_semya_v1';
  var ROLES = { parent: 'родитель', child: 'подросток' };
  var ROLES_GEN = { parent: 'родителя', child: 'подростка' };

  var state = {
    answers: { parent: new Array(10).fill(null), child: new Array(10).fill(null) },
    cur: 'parent',
    inviter: null,
    inviteMode: false,
    shareRole: null,
    result: null
  };
  var els = {};

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function other(role) { return role === 'parent' ? 'child' : 'parent'; }
  function filled(role) { return state.answers[role].filter(function (x) { return x !== null; }).length; }
  function bothComplete() { return filled('parent') === 10 && filled('child') === 10; }

  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (!d || typeof d !== 'object') return;
      ['parent', 'child'].forEach(function (role) {
        var arr = d[role];
        if (!Array.isArray(arr) || arr.length !== 10) return;
        var ok = arr.every(function (x) { return x === null || (Number.isInteger(x) && x >= 0 && x <= 3); });
        if (ok) state.answers[role] = arr.slice();
      });
    } catch (e) {}
  }
  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ parent: state.answers.parent, child: state.answers.child })); } catch (e) {}
  }
  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
  }

  function parseInvite() {
    try {
      var q = new URLSearchParams(location.search || '');
      var r = q.get('r');
      var a = q.get('a');
      if ((r === 'parent' || r === 'child') && a && /^[0-3]{10}$/.test(a)) {
        return { role: r, digits: a.split('').map(Number) };
      }
    } catch (e) {}
    return null;
  }

  function inviteUrl(role) {
    var base = (location.origin && location.origin !== 'null') ? (location.origin + '/semya.html') : 'https://pyatnapyat.ru/semya.html';
    return base + '?r=' + encodeURIComponent(role) + '&a=' + state.answers[role].join('');
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      if (ok) resolve(); else reject(new Error('copy failed'));
    });
  }

  function setStatus(el, text) { if (el) el.textContent = text || ''; }

  function updateTabs() {
    if (!els.tabs) return;
    els.tabs.hidden = state.inviteMode;
    Array.prototype.forEach.call(els.tabs.querySelectorAll('.sem-tab'), function (b) {
      var role = b.getAttribute('data-role');
      var on = role === state.cur;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      var cnt = $(role === 'parent' ? 'semyaCountParent' : 'semyaCountChild');
      if (cnt) {
        var n = filled(role);
        cnt.textContent = n === 10 ? '✓ 10/10' : n + '/10';
      }
    });
  }

  function updateProgress() {
    var n = filled(state.cur);
    if (els.progressText) els.progressText.textContent = 'Отвечено ' + n + ' из 10';
    if (els.bar) {
      els.bar.setAttribute('aria-valuenow', String(n));
      var fill = $('semyaBarFill');
      if (fill) fill.style.width = (n * 10) + '%';
    }
    if (els.save) {
      els.save.disabled = n < 10;
      if (n < 10) els.save.textContent = 'Ответьте на все 10 (' + n + '/10)';
      else if (bothComplete() || state.inviteMode) els.save.textContent = 'Показать результат';
      else els.save.textContent = state.cur === 'parent' ? 'Сохранить ответы родителя' : 'Сохранить ответы подростка';
    }
    if (els.switchBtn) {
      els.switchBtn.hidden = state.inviteMode;
      els.switchBtn.textContent = state.cur === 'parent' ? 'Ответить за подростка →' : 'Ответить за родителя →';
    }
    updateTabs();
  }

  function renderQuestions() {
    if (!els.formCard) return;
    els.formCard.hidden = false;
    els.shareCard.hidden = true;
    els.resultCard.hidden = true;
    els.invite.hidden = !state.inviteMode;
    if (els.invite && state.inviteMode) {
      els.invite.innerHTML = '<b>Вам прислали ответы ' + esc(ROLES_GEN[state.inviter]) + '.</b> Ответьте как ' +
        esc(ROLES[state.cur]) + ' на 10 утверждений — и сразу увидите совпадение. Ничего никуда не отправляется: всё считается в вашем браузере.';
    }
    if (els.title) els.title.textContent = state.cur === 'parent' ? 'Вопросы для родителя' : 'Вопросы для подростка';
    if (els.hint) els.hint.textContent = state.cur === 'parent'
      ? 'Отвечайте за себя: что для вас важно при выборе профессии ребёнка.'
      : 'Отвечайте за себя: что важно лично вам, а не родителям.';
    els.questions.innerHTML = QS.map(function (q, i) {
      var v = state.answers[state.cur][i];
      return '<div class="sem-q"><p class="sem-q-title sem-q-' + i + '">' + (i + 1) + '. ' + esc(q) + '</p>' +
        '<div class="sem-opts" role="radiogroup" aria-label="Утверждение ' + (i + 1) + '">' +
        OPTS.map(function (o, j) {
          return '<label class="sem-opt"><input type="radio" name="semq' + i + '" value="' + j + '"' + (v === j ? ' checked' : '') + '><span>' + esc(o) + '</span></label>';
        }).join('') + '</div></div>';
    }).join('');
    setStatus(els.copyStatus, '');
    updateProgress();
  }

  function showShare() {
    state.shareRole = state.cur;
    var url = inviteUrl(state.shareRole);
    els.inviteLink.value = url;
    els.formCard.hidden = true;
    els.resultCard.hidden = true;
    els.shareCard.hidden = false;
    els.invite.hidden = true;
    setStatus(els.copyStatus, 'Ссылка готова. В ней только ответы 0–3 — без имён.');
    try { els.shareCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }

  function scoreData() {
    var diffs = [], sum = 0, strong = 0, mid = 0, ok = 0;
    for (var i = 0; i < 10; i++) {
      var d = Math.abs(state.answers.parent[i] - state.answers.child[i]);
      diffs.push({ i: i, d: d });
      sum += Math.max(0, 1 - d / 3);
      if (d >= 3) strong++; else if (d >= 1) mid++; else ok++;
    }
    var pct = Math.round(sum / 10 * 100);
    var sorted = diffs.slice().sort(function (a, b) { return b.d - a.d || a.i - b.i; });
    return { pct: pct, strong: strong, mid: mid, ok: ok, diffs: sorted };
  }

  function scoreHint(pct) {
    if (pct >= 75) return 'Вы смотрите на выбор почти одинаково — можно спокойно обсуждать детали.';
    if (pct >= 45) return 'Половина тем совпадает, половина — нет. Это нормально: просто проговорите различия.';
    return 'Вы видите выбор очень по-разному. Начните с 1–2 тем ниже — без спора, просто чтобы услышать друг друга.';
  }

  function buildAiSummary(data) {
    var top = data.diffs.filter(function (x) { return x.d > 0; }).slice(0, 5);
    var topics = top.map(function (x) {
      return QS[x.i] + ' — родитель: ' + OPTS[state.answers.parent[x.i]] + ', подросток: ' + OPTS[state.answers.child[x.i]] + ' (расхождение ' + x.d + ' из 3)';
    }).join('; ');
    return 'Семейный тест «Родитель и ребёнок» (10 утверждений, ответы в браузере). Совпадение ответов: ' + data.pct + '%. ' +
      'Сильных расхождений: ' + data.strong + ', небольших: ' + data.mid + ', совпало: ' + data.ok + ' из 10. ' +
      (topics ? 'Темы для разговора: ' + topics + '. ' : 'Все 10 ответов совпали. ') +
      'Это не тест на профессию и не оценка отношений; используйте как повод спокойно обсудить ожидания.';
  }

  function buildResultText(data) {
    var lines = [];
    lines.push('Семейный тест «Родитель и ребёнок»');
    lines.push('Совпадение ответов: ' + data.pct + '%');
    lines.push('Сильных расхождений: ' + data.strong + ' · небольших: ' + data.mid + ' · совпало: ' + data.ok + ' из 10');
    lines.push('');
    data.diffs.forEach(function (x) {
      var label = x.d >= 3 ? 'сильное расхождение' : (x.d >= 1 ? 'небольшое расхождение' : 'совпало');
      lines.push((x.i + 1) + '. ' + QS[x.i] + ' — ' + label);
      lines.push('   родитель: ' + OPTS[state.answers.parent[x.i]] + ' · подросток: ' + OPTS[state.answers.child[x.i]]);
    });
    lines.push('');
    lines.push('Это не тест на профессию и не гарантия поступления. Повод спокойно обсудить ожидания.');
    return lines.join('\n');
  }

  function showResult() {
    if (!bothComplete()) return;
    var data = scoreData();
    state.result = data;
    state.shareRole = null;
    els.formCard.hidden = true;
    els.shareCard.hidden = true;
    els.invite.hidden = true;
    els.resultCard.hidden = false;
    els.score.textContent = data.pct + '%';
    els.scoreHint.textContent = scoreHint(data.pct);
    els.summary.innerHTML =
      '<span class="sem-chip"><b>' + data.strong + '</b> сильных расхождений</span>' +
      '<span class="sem-chip"><b>' + data.mid + '</b> небольших</span>' +
      '<span class="sem-chip"><b>' + data.ok + '</b> совпало</span>';
    els.rows.innerHTML = data.diffs.map(function (x) {
      var d = x.d;
      var cls = d >= 3 ? 'sem-badge-strong' : (d >= 1 ? 'sem-badge-mid' : 'sem-badge-ok');
      var label = d >= 3 ? 'сильное расхождение' : (d >= 1 ? 'небольшое' : 'совпало');
      return '<div class="sem-row"><span class="sem-badge ' + cls + '">' + label + '</span>' +
        '<div class="sem-row-body"><p class="sem-row-q">' + (x.i + 1) + '. ' + esc(QS[x.i]) + '</p>' +
        '<p class="sem-row-ans">родитель: <b>' + esc(OPTS[state.answers.parent[x.i]]) + '</b> · подросток: <b>' + esc(OPTS[state.answers.child[x.i]]) + '</b></p></div></div>';
    }).join('');
    if (els.aiSelection) els.aiSelection.value = buildAiSummary(data);
    setStatus(els.resultStatus, '');
    saveDraft();
    try { document.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetAll(clearUrl) {
    state.answers = { parent: new Array(10).fill(null), child: new Array(10).fill(null) };
    state.cur = 'parent';
    state.inviter = null;
    state.inviteMode = false;
    state.shareRole = null;
    state.result = null;
    if (els.aiSelection) els.aiSelection.value = '';
    clearDraft();
    if (clearUrl) {
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
    }
    setStatus(els.copyStatus, '');
    setStatus(els.resultStatus, '');
    try { document.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    renderQuestions();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function askAi() {
    var summary = els.aiSelection ? els.aiSelection.value : '';
    if (!summary && state.result) summary = buildAiSummary(state.result);
    if (els.aiSelection) els.aiSelection.value = summary;
    var fab = $('ppAiFab');
    setTimeout(function () {
      if (fab && $('ppAiPanel')) {
        var panel = $('ppAiPanel');
        if (panel.hidden) fab.click();
        else {
          try { document.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
        }
      } else {
        try {
          sessionStorage.setItem('pp_ai_context_v1', JSON.stringify({
            created_at: Date.now(),
            source: 'semya',
            context: summary,
            question: 'Как спокойно обсудить наши расхождения в семейном тесте и что делать дальше?'
          }));
        } catch (e) {}
        window.location.href = '/ai.html';
      }
    }, 0);
  }

  function init() {
    els = {
      formCard: $('semyaFormCard'), shareCard: $('semyaShareCard'), resultCard: $('semyaResultCard'),
      invite: $('semyaInvite'), tabs: $('semyaTabs'), title: $('semyaFormTitle'), hint: $('semyaFormHint'),
      questions: $('semyaQuestions'), save: $('semyaSave'), switchBtn: $('semyaSwitch'), resetForm: $('semyaResetForm'),
      shareBtn: $('semyaCopyLink'), inviteLink: $('semyaInviteLink'), copyStatus: $('semyaCopyStatus'), sameDevice: $('semyaSameDevice'),
      score: $('semyaScore'), scoreHint: $('semyaScoreHint'), summary: $('semyaSummary'), rows: $('semyaRows'),
      askAi: $('semyaAskAi'), copyResult: $('semyaCopyResult'), reset: $('semyaReset'), resultStatus: $('semyaResultStatus'),
      progressText: $('semyaProgressText'), bar: $('semyaBar'), aiSelection: $('semyaAiSelection')
    };
    if (!els.formCard) return;

    loadDraft();
    var invite = parseInvite();
    if (invite) {
      state.inviteMode = true;
      state.inviter = invite.role;
      state.answers[invite.role] = invite.digits.slice();
      state.cur = other(invite.role);
      saveDraft();
      if (bothComplete()) showResult(); else renderQuestions();
    } else {
      if (bothComplete()) showResult();
      else {
        state.cur = filled('parent') < 10 ? 'parent' : 'child';
        renderQuestions();
      }
    }

    els.tabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.sem-tab') : null;
      if (!b || state.inviteMode) return;
      var role = b.getAttribute('data-role');
      if (!role || role === state.cur) return;
      state.cur = role;
      els.resultCard.hidden = true;
      els.shareCard.hidden = true;
      renderQuestions();
    });
    els.questions.addEventListener('change', function (e) {
      var inp = e.target;
      if (!inp || inp.type !== 'radio') return;
      var m = /^semq(\d)$/.exec(inp.name || '');
      if (!m) return;
      var idx = Number(m[1]);
      var val = Number(inp.value);
      if (isNaN(idx) || isNaN(val) || val < 0 || val > 3) return;
      state.answers[state.cur][idx] = val;
      saveDraft();
      updateProgress();
    });
    els.save.addEventListener('click', function () {
      if (filled(state.cur) < 10) return;
      saveDraft();
      if (bothComplete()) { showResult(); return; }
      if (state.inviteMode) { showResult(); return; }
      showShare();
    });
    els.switchBtn.addEventListener('click', function () {
      if (state.inviteMode) return;
      state.cur = other(state.cur);
      els.shareCard.hidden = true;
      renderQuestions();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    els.resetForm.addEventListener('click', function () { resetAll(true); });
    els.shareBtn.addEventListener('click', function () {
      var url = els.inviteLink.value;
      if (!url) return;
      copyText(url).then(function () {
        setStatus(els.copyStatus, 'Ссылка скопирована. Отправьте её второму участнику.');
      }).catch(function () {
        try { els.inviteLink.focus(); els.inviteLink.select(); } catch (e) {}
        setStatus(els.copyStatus, 'Не удалось скопировать автоматически — ссылка выделена, скопируйте её вручную.');
      });
    });
    els.sameDevice.addEventListener('click', function () {
      var role = state.shareRole ? other(state.shareRole) : (filled('parent') < 10 ? 'parent' : 'child');
      state.cur = role;
      els.shareCard.hidden = true;
      renderQuestions();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    els.askAi.addEventListener('click', askAi);
    els.copyResult.addEventListener('click', function () {
      if (!state.result) return;
      var text = buildResultText(state.result);
      copyText(text).then(function () {
        setStatus(els.resultStatus, 'Разбор скопирован.');
      }).catch(function () {
        setStatus(els.resultStatus, 'Не удалось скопировать автоматически — скопируйте результат вручную.');
      });
    });
    els.reset.addEventListener('click', function () { resetAll(true); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
