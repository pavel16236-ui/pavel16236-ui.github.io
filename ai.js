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
    [/(шанс|проходн|проверить|балл)/i, '/route.html', 'Проверить шанс'],
    [/(мой план|кабинет|сохран)/i, '/path.html', 'Мой план 5×5']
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
      bubble.innerHTML = '<span class="dots">•••</span> думаю…';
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

  function showContext() {
    if (!contextEl) return;
    if (!aiContext || !aiContext.context) {
      contextEl.hidden = true;
      contextEl.innerHTML = '';
      return;
    }
    contextEl.hidden = false;
    contextEl.innerHTML = '<div><b>Контекст из инструмента</b><span>' + escHtml(aiContext.context) + '</span></div>' +
      '<button type="button" id="ai-context-remove">Убрать</button>';
    var rm = document.getElementById('ai-context-remove');
    if (rm) rm.addEventListener('click', function () {
      aiContext = null;
      try { sessionStorage.removeItem(CONTEXT_KEY); } catch (e) {}
      showContext();
    });
  }

  function setAiContext(data) {
    if (!data || typeof data !== 'object' || !data.context) {
      aiContext = null;
      showContext();
      return;
    }
    aiContext = {
      source: String(data.source || ''),
      context: String(data.context).slice(0, 700),
      question: String(data.question || '').slice(0, 280)
    };
    showContext();
    if (input && aiContext.question) {
      input.value = aiContext.question;
      updateCount();
      try { input.focus(); } catch (e) {}
    }
  }

  function loadHandoff() {
    try {
      var raw = sessionStorage.getItem(CONTEXT_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && data.context) setAiContext(data);
    } catch (e) {}
  }

  function clearAiContextStorage() {
    aiContext = null;
    try { sessionStorage.removeItem(CONTEXT_KEY); } catch (e) {}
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
    var pending = addMessage('assistant', '', { typing: true });
    var controller = window.AbortController ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { try { controller.abort(); } catch (e) {} }, 65000) : null;
    var outgoing = text;
    if (aiContext && aiContext.context) {
      var room = 1650 - text.length;
      if (room > 80) {
        var ctx = aiContext.context.slice(0, room);
        outgoing = 'Контекст из инструмента сайта (обезличенный): ' + ctx +
          '\n\nВопрос пользователя: ' + text +
          '\n\nИспользуй контекст как факты о расчёте; не придумывай новые цифры, сроки и гарантии. Если вопрос не про этот контекст — ответь по общим правилам сайта.';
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
        else if (res.status >= 500) msg = 'ИИ-помощник временно недоступен. Попробуй через пару минут.';
        addMessage('assistant', msg, { error: true });
      }
    }).catch(function (err) {
      if (pending && pending.wrap && pending.wrap.parentNode) pending.wrap.parentNode.removeChild(pending.wrap);
      if (timer) clearTimeout(timer);
      var msg = (err && err.name === 'AbortError')
        ? 'Ответ занимает слишком много времени. Попробуй переформулировать вопрос короче.'
        : 'Нет связи с ИИ-помощником. Проверь интернет и попробуй снова.';
      addMessage('assistant', msg, { error: true });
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
