(function () {
  'use strict';
  var API = 'https://pp-ai-api.pavel16236.workers.dev/api/chat';
  var MAX_LEN = 2000;
  var HISTORY_LIMIT = 6;

  var messagesEl = document.getElementById('ai-messages');
  var form = document.getElementById('ai-form');
  var input = document.getElementById('ai-input');
  var sendBtn = document.getElementById('ai-send');
  var clearBtn = document.getElementById('ai-clear');
  var countEl = document.getElementById('ai-count');
  var chipsEl = document.getElementById('ai-chips');
  var contextEl = document.getElementById('ai-context');
  var busy = false;
  var history = [];
  var aiContext = null;
  var CONTEXT_KEY = 'pp_ai_context_v1';
  var ALT_CONTEXT_KEY = '5x5_ai_context';

  function scrollBottom() {
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function escHtml(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  // В ответах ИИ делаем кликабельными только безопасные внутренние ссылки вида [текст](/page.html)
  function renderAssistantText(text) {
    return escHtml(text).replace(/\[([^\]\n]{1,80})\]\((\/[a-z0-9][a-z0-9-]*\.html(?:#[a-z0-9-]+)?)\)/gi, function (m, label, url) {
      return '<a class="ai-inline-link" href="' + url + '">' + label + '</a>';
    });
  }

  var LINK_RULES = [
    [/(овп|впп|ввп|приоритет|согласи|рекомендован|зачислен)/i, '/ovp-vpp.html', 'ОВП и ВВП — что значат'],
    [/(конкурсн|список|код|строк|место в списке)/i, '/spiski.html', 'Найти код в списках'],
    [/(как читать|колонк|статус в списке)/i, '/kak-chitat-spiski.html', 'Как читать списки'],
    [/(правил|приказ|поступлен|документ)/i, '/rules-2027.html', 'Правила-2027'],
    [/(срок|дата|календар|когда подавать|этап)/i, '/calendar.html', 'Календарь приёма'],
    [/(подбор|подобрать|вуз|направлен|программ|специальност)/i, '/catalog.html', 'Подобрать вуз'],
    [/(егэ|экзамен|минимальн|предмет)/i, '/rules-2027.html#min-bally', 'Минимальные баллы ЕГЭ-2027'],
    [/(шанс|проходн|проверить|балл)/i, '/cabinet.html', 'Открыть кабинет'],
    [/(мой план|кабинет|сохран)/i, '/cabinet.html', 'Мой кабинет']
  ];

  function addAnswerLinks(wrap, text) {
    if (!wrap) return;
    var seen = {};
    var picked = [];
    for (var i = 0; i < LINK_RULES.length && picked.length < 4; i++) {
      var r = LINK_RULES[i];
      if (r[0].test(text) && !seen[r[1]]) {
        seen[r[1]] = true;
        picked.push(r);
      }
    }
    if (!picked.length) {
      picked = [
        [null, '/spiski.html', 'Найти код в списках'],
        [null, '/catalog.html', 'Подобрать вуз']
      ];
    }
    var box = document.createElement('div');
    box.className = 'ai-answer-links';
    picked.forEach(function (r) {
      var a = document.createElement('a');
      a.href = r[1];
      a.className = 'ai-answer-link';
      a.textContent = r[2] + ' →';
      box.appendChild(a);
    });
    wrap.appendChild(box);
    scrollBottom();
  }

  function addFallbackLinks(wrap) {
    if (!wrap) return;
    var box = document.createElement('div');
    box.className = 'ai-answer-links';
    [['/kalkulyator.html', 'Калькулятор →'], ['/spiski.html', 'Списки →']].forEach(function (pair) {
      var a = document.createElement('a');
      a.href = pair[0];
      a.className = 'ai-answer-link';
      a.textContent = pair[1];
      box.appendChild(a);
    });
    wrap.appendChild(box);
    scrollBottom();
  }

  function addMessage(role, text, opts) {
    opts = opts || {};
    if (!messagesEl) return null;
    var wrap = document.createElement('div');
    wrap.className = 'ai-msg ' + role + (opts.error ? ' error' : '');
    var who = document.createElement('div');
    who.className = 'ai-msg-role';
    who.textContent = role === 'user' ? 'Ты' : 'Помощник';
    var bubble = document.createElement('div');
    bubble.className = 'ai-bubble' + (opts.typing ? ' typing' : '');
    if (opts.typing) {
      bubble.innerHTML = '<span class="dots">•••</span> ' + escHtml(opts.typingText || 'думаю…');
    } else if (role === 'assistant' && !opts.error) {
      bubble.innerHTML = renderAssistantText(text);
    } else {
      bubble.textContent = text;
    }
    wrap.appendChild(who);
    wrap.appendChild(bubble);
    messagesEl.appendChild(wrap);
    scrollBottom();
    return { wrap: wrap, bubble: bubble };
  }

  function setBusy(value) {
    busy = value;
    if (sendBtn) {
      sendBtn.disabled = value;
      sendBtn.textContent = value ? 'Думаю…' : 'Спросить';
    }
    if (input) input.disabled = value;
    var chips = document.querySelectorAll('.ai-chip');
    for (var i = 0; i < chips.length; i++) chips[i].disabled = value;
  }

  function updateCount() {
    if (!input || !countEl) return;
    countEl.textContent = String(input.value.length);
    input.style.height = 'auto';
    input.style.height = Math.min(180, Math.max(54, input.scrollHeight)) + 'px';
  }

  var CATALOG_KEYS = ['row_id', 'university', 'campus_or_faculty', 'code', 'program_name',
    'budget_places_2026', 'budget_pass_score_2026', 'targeted_places_2026', 'targeted_pass_score_2026',
    'paid_places_2026', 'paid_pass_score_2026', 'tuition_per_year',
    'has_dormitory', 'has_military_center', 'has_scholarships', 'has_employment_support',
    'has_scientific_laboratories', 'is_pilot_4th_ege'];

  function normalizeCatalogRows(rows) {
    var out = [];
    if (!Array.isArray(rows)) return out;
    for (var i = 0; i < rows.length && out.length < 5; i++) {
      var r = rows[i];
      if (!r || typeof r !== 'object') continue;
      var o = {};
      for (var k = 0; k < CATALOG_KEYS.length; k++) {
        var key = CATALOG_KEYS[k];
        var v = Object.prototype.hasOwnProperty.call(r, key) ? r[key] : null;
        if (v === undefined) v = null;
        if (v !== null && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') v = null;
        if (typeof v === 'string' && v.length > 150) v = v.slice(0, 150);
        if (key === 'is_pilot_4th_ege') { if (v === true) o[key] = true; continue; }
        o[key] = v;
      }
      out.push(o);
      if (JSON.stringify(out).length > 4200) { out.pop(); break; }
    }
    return out;
  }

  function showContext() {
    if (!contextEl) return;
    var hasText = !!(aiContext && aiContext.context);
    var hasRows = !!(aiContext && aiContext.catalog_rows && aiContext.catalog_rows.length);
    if (!hasText && !hasRows) {
      contextEl.hidden = true;
      contextEl.innerHTML = '';
      return;
    }
    contextEl.hidden = false;
    var title = hasRows ? 'Контекст из каталога' : 'Контекст из инструмента';
    var text = hasText ? aiContext.context : ('Передано строк каталога: ' + aiContext.catalog_rows.length);
    if (text.length > 420) text = text.slice(0, 420) + '…';
    var payLine = '';
    if (hasRows && aiContext.catalog_rows.length > 1) {
      var extra = aiContext.catalog_rows.length - 1;
      payLine = '<span class="ai-context-pay">Сравнение ' + aiContext.catalog_rows.length +
        ' программ: 1 — бесплатно, ещё ' + extra + ' — платный доступ (990 ₽, оплата скоро; сейчас MVP открыт).</span>';
    }
    contextEl.innerHTML = '<div><b>' + escHtml(title) + '</b><span>' + escHtml(text) + '</span>' + payLine + '</div>' +
      '<button type="button" id="ai-context-remove">Убрать</button>';
    var rm = document.getElementById('ai-context-remove');
    if (rm) rm.addEventListener('click', function () {
      aiContext = null;
      try { sessionStorage.removeItem(CONTEXT_KEY); sessionStorage.removeItem(ALT_CONTEXT_KEY); } catch (e) {}
      showContext();
    });
  }

  function setAiContext(data) {
    if (!data || typeof data !== 'object') {
      aiContext = null;
      showContext();
      return;
    }
    var rows = normalizeCatalogRows(data.catalog_rows);
    var totalFound = (typeof data.total_found_before_limit === 'number' && isFinite(data.total_found_before_limit)) ? data.total_found_before_limit : null;
    var userScore = (typeof data.user_score === 'number' && isFinite(data.user_score)) ? data.user_score : null;
    var summary = String(data.context || '').trim().slice(0, 2400);
    if (!summary && rows.length) {
      var scoreText = userScore !== null ? ('баллы: ' + userScore) : 'баллы не указаны';
      if (rows.length === 1) {
        var r0 = rows[0];
        summary = 'Контекст из каталога: ' + [r0.university, r0.code, r0.program_name ? ('«' + r0.program_name + '»') : ''].filter(Boolean).join(' — ') + ' · ' + scoreText;
      } else {
        summary = 'Выбрано программ: ' + rows.length + (totalFound !== null && totalFound > rows.length ? ' (из ' + totalFound + ' найденных)' : '') + ' · ' + scoreText;
      }
    }
    if (!summary && !rows.length) {
      aiContext = null;
      showContext();
      var onlyQuestion = String(data.question || data.default_prompt || '').trim().slice(0, 280);
      if (onlyQuestion && input) {
        input.value = onlyQuestion;
        updateCount();
        try { input.focus(); } catch (e) {}
      }
      return;
    }
    aiContext = {
      source: String(data.source || ''),
      context: summary.slice(0, 2400),
      question: String(data.question || data.default_prompt || '').slice(0, 280),
      catalog_rows: rows,
      user_score: userScore,
      total_found_before_limit: totalFound
    };
    showContext();
    if (input && aiContext.question) {
      input.value = aiContext.question;
      updateCount();
      try { input.focus(); } catch (e) {}
    }
  }

  function normalizeHandoffHistory(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!m || typeof m !== 'object') continue;
      var role = m.role === 'user' ? 'user' : (m.role === 'assistant' ? 'assistant' : null);
      if (!role) continue;
      var content = String(m.content != null ? m.content : (m.text != null ? m.text : '')).trim();
      if (!content) continue;
      if (content.length > 2000) content = content.slice(0, 2000);
      out.push({ role: role, content: content });
    }
    return out.slice(-HISTORY_LIMIT);
  }

  function restoreHandoffConversation(data) {
    var list = Array.isArray(data.messages) ? data.messages : (Array.isArray(data.conversation) ? data.conversation : []);
    var shown = 0;
    for (var i = 0; i < list.length && shown < 20; i++) {
      var m = list[i];
      if (!m || typeof m !== 'object') continue;
      var role = m.role === 'user' ? 'user' : (m.role === 'assistant' ? 'assistant' : null);
      if (!role) continue;
      var text = String(m.text != null ? m.text : (m.content != null ? m.content : '')).trim();
      if (!text) continue;
      if (text.length > 2000) text = text.slice(0, 2000);
      addMessage(role, text);
      shown++;
    }
    var restoredHistory = normalizeHandoffHistory(data.history);
    if (restoredHistory.length) {
      history = restoredHistory;
      if (!shown) {
        restoredHistory.forEach(function (h) { addMessage(h.role, h.content); });
      }
    } else if (shown) {
      var pairs = [];
      for (var j = 0; j < list.length; j++) {
        var item = list[j];
        if (!item || typeof item !== 'object') continue;
        var r = item.role === 'user' ? 'user' : (item.role === 'assistant' ? 'assistant' : null);
        var t = String(item.text != null ? item.text : (item.content != null ? item.content : '')).trim();
        if (!r || !t) continue;
        pairs.push({ role: r, content: t.slice(0, 2000) });
      }
      history = pairs.slice(-HISTORY_LIMIT);
    }
  }

  function loadHandoff() {
    try {
      var raw = sessionStorage.getItem(CONTEXT_KEY) || sessionStorage.getItem(ALT_CONTEXT_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      var created = Number(data.created_at || 0);
      if (created && Date.now() - created > 3 * 60 * 60 * 1000) {
        try { sessionStorage.removeItem(CONTEXT_KEY); sessionStorage.removeItem(ALT_CONTEXT_KEY); } catch (e) {}
        return;
      }
      var hasRows = !!(data.catalog_rows && data.catalog_rows.length);
      var hasCtx = !!(data.context || data.question || data.default_prompt || hasRows);
      restoreHandoffConversation(data);
      if (hasCtx) setAiContext(data);
    } catch (e) {}
  }

  function clearAiContextStorage() {
    aiContext = null;
    try { sessionStorage.removeItem(CONTEXT_KEY); sessionStorage.removeItem(ALT_CONTEXT_KEY); } catch (e) {}
    showContext();
  }

  function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    if (text.length > MAX_LEN) {
      addMessage('assistant', 'Слишком длинное сообщение. Сократи, пожалуйста, до ' + MAX_LEN + ' символов.', { error: true });
      return;
    }
    addMessage('user', text);
    if (input) { input.value = ''; updateCount(); }
    setBusy(true);
    var typingText = (aiContext && aiContext.catalog_rows && aiContext.catalog_rows.length > 1) ? 'анализирую данные каталога…' : 'думаю…';
    var pending = addMessage('assistant', '', { typing: true, typingText: typingText });
    var controller = window.AbortController ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { try { controller.abort(); } catch (e) {} }, 75000) : null;
    var outgoing = text;
    if (aiContext && (aiContext.context || (aiContext.catalog_rows && aiContext.catalog_rows.length))) {
      var parts = [];
      if (aiContext.context) parts.push('[КОНТЕКСТ ИНСТРУМЕНТА]\n' + aiContext.context);
      if (aiContext.catalog_rows && aiContext.catalog_rows.length) {
        var catPayload = {
          source: aiContext.source || 'catalog_search',
          user_score: (typeof aiContext.user_score === 'number' ? aiContext.user_score : null),
          catalog_rows: aiContext.catalog_rows
        };
        if (typeof aiContext.total_found_before_limit === 'number') catPayload.total_found_before_limit = aiContext.total_found_before_limit;
        parts.push('[КОНТЕКСТ КАТАЛОГА]\n' + JSON.stringify(catPayload));
      }
      var prefix = parts.join('\n\n');
      var maxPrefix = Math.min(4200, 5400 - text.length);
      if (prefix.length > maxPrefix) prefix = prefix.slice(0, Math.max(0, maxPrefix));
      if (prefix) {
        outgoing = prefix + '\n\nВопрос пользователя: ' + text +
          '\n\nПравила: используй только факты из переданного контекста; не придумывай новые цифры, сроки и гарантии; если поля нет или null — так и скажи.';
      }
    }
    var reqBody = { message: outgoing, history: history.slice(-HISTORY_LIMIT) };

    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody),
      signal: controller ? controller.signal : undefined
    }).then(function (resp) {
      return resp.text().then(function (raw) {
        var data = null;
        try { data = JSON.parse(raw); } catch (e) {}
        return { ok: resp.ok, status: resp.status, data: data };
      });
    }).then(function (res) {
      if (pending && pending.wrap && pending.wrap.parentNode) pending.wrap.parentNode.removeChild(pending.wrap);
      if (timer) clearTimeout(timer);
      if (res.ok && res.data && res.data.ok && res.data.answer) {
        var answer = String(res.data.answer).trim();
        var ansEl = addMessage('assistant', answer);
        addAnswerLinks(ansEl && ansEl.wrap, text + ' ' + answer);
        history.push({ role: 'user', content: text });
        history.push({ role: 'assistant', content: answer });
        if (history.length > HISTORY_LIMIT) history = history.slice(-HISTORY_LIMIT);
      } else {
        var msg = 'Не получилось получить ответ. Попробуй ещё раз чуть позже.';
        if (res.status === 429) {
          var errCode = (res.data && res.data.error) || '';
          msg = errCode === 'too fast'
            ? 'Не так быстро — подожди пару секунд и отправь вопрос снова.'
            : 'Слишком много вопросов подряд. Подожди немного и попробуй снова.';
        }
        else if (res.status === 403) msg = 'Запрос отклонён. Открой страницу на pyatnapyat.ru и попробуй снова.';
        else if (res.status >= 500) msg = 'ИИ-помощник временно недоступен. Попробуй через пару минут или посмотри цифры вручную.';
        var errEl = addMessage('assistant', msg, { error: true });
        addFallbackLinks(errEl && errEl.wrap);
      }
    }).catch(function (err) {
      if (pending && pending.wrap && pending.wrap.parentNode) pending.wrap.parentNode.removeChild(pending.wrap);
      if (timer) clearTimeout(timer);
      var msg = (err && err.name === 'AbortError')
        ? 'Ответ занимает слишком много времени. Попробуй переформулировать вопрос короче или посмотри цифры вручную.'
        : 'Нет связи с ИИ-помощником. Проверь интернет и попробуй снова или открой цифры вручную.';
      var errEl = addMessage('assistant', msg, { error: true });
      addFallbackLinks(errEl && errEl.wrap);
    }).then(function () {
      setBusy(false);
      if (input) input.focus();
      scrollBottom();
    });
  }

  function clearDialog() {
    if (busy) return;
    history = [];
    clearAiContextStorage();
    if (messagesEl) messagesEl.innerHTML = '';
    addMessage('assistant', 'Диалог очищен. Спроси что-нибудь про поступление — личные данные не отправляй.');
    if (input) { input.value = ''; updateCount(); input.focus(); }
  }

  if (form && input) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      send(input.value);
    });
    input.addEventListener('input', updateCount);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        send(input.value);
      }
    });
    updateCount();
  }
  if (clearBtn) clearBtn.addEventListener('click', clearDialog);
  if (chipsEl) {
    chipsEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.ai-chip') : null;
      if (!b || busy) return;
      var q = b.getAttribute('data-q') || b.textContent;
      if (input) { input.value = q; updateCount(); }
      send(q);
    });
  }
  loadHandoff();
})();
