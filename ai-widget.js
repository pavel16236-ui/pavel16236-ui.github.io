(function () {
  'use strict';

  if (location.pathname === '/ai.html' || document.getElementById('ppAiWidget')) return;

  var API = 'https://pp-ai-api.pavel16236.workers.dev/api/chat';
  var CONTEXT_KEY = 'pp_ai_context_v1';
  var ALT_CONTEXT_KEY = '5x5_ai_context';
  var MAX_LEN = 600;
  var HISTORY_LIMIT = 6;
  var CATALOG_KEYS = [
    'row_id', 'university', 'campus_or_faculty', 'code', 'program_name',
    'budget_places_2026', 'budget_pass_score_2026', 'targeted_places_2026', 'targeted_pass_score_2026',
    'paid_places_2026', 'paid_pass_score_2026', 'tuition_per_year',
    'has_dormitory', 'has_military_center', 'has_scholarships', 'has_employment_support',
    'has_scientific_laboratories', 'is_pilot_4th_ege'
  ];
  var PAGES = {
    'index.html': {
      topic: 'главная страница «Пять на пять»: какие инструменты есть и с чего начать',
      questions: [
        ['С чего начать?', 'С чего начать на сайте «Пять на пять» и какие инструменты есть?'],
        ['Это бесплатно?', 'Что на сайте бесплатно, а что входит в тариф «До приказа»?']
      ]
    },
    'route.html': {
      topic: 'маршрут 5×5 и проверка шансов по баллам',
      questions: [
        ['Как работает маршрут 5×5?', 'Как работает маршрут 5×5 и как проверить шансы по баллам?'],
        ['Что значат зоны?', 'Что значат зоны «резерв», «борьба» и «амбиция» в маршруте?']
      ]
    },
    'catalog.html': {
      topic: 'каталог вузов и программ: подбор по ЕГЭ, фильтры возможностей вуза, проходные',
      questions: [
        ['Как подобрать программу?', 'Как подобрать программу в каталоге по предметам ЕГЭ и баллам?'],
        ['Что значат бейджи?', 'Что значат бейджи «Общежитие», «ВУЦ», «Спецстипендии», «Трудоустройство» и «Лаборатории» у вуза?']
      ]
    },
    'path.html': {
      topic: 'личный план 5×5: матрица вузов, приоритеты, проверка стратегии и сводка родителям',
      questions: [
        ['Как собрать план 5×5?', 'Как собрать личный план 5×5 и расставить приоритеты?'],
        ['Проверка стратегии', 'Как работает проверка стратегии и что она проверяет?']
      ]
    },
    'cabinet.html': {
      topic: 'личный кабинет и сохранение данных в браузере',
      questions: [
        ['Где хранятся данные?', 'Где хранятся мои данные в личном кабинете?'],
        ['Как очистить?', 'Как очистить сохранённые данные в браузере?']
      ]
    },
    'bvi.html': {
      topic: 'БВИ-2026: статистика зачисления олимпиадников по вузам',
      questions: [
        ['Что такое БВИ?', 'Что такое БВИ и как олимпиадники занимают бюджетные места?'],
        ['Где проверить льготу?', 'Где проверить своё право на БВИ и льготу по олимпиаде?']
      ]
    },
    'bvi-check.html': {
      topic: 'проверка права БВИ и льгот по олимпиадам: ВсОШ/РСОШ, класс диплома, ЕГЭ, согласие',
      questions: [
        ['Проверь право на БВИ', 'Какие условия нужно выполнить, чтобы сработало БВИ или 100 баллов по олимпиаде?'],
        ['Какие риски?', 'Какие риски потерять льготу по олимпиаде и что проверить в правилах вуза?']
      ]
    },
    'kalkulyator.html': {
      topic: 'калькулятор бюджет / целевое / платное: шансы и ориентиры',
      questions: [
        ['Как считать шансы?', 'Как калькулятор считает шансы на бюджет, целевое и платное?'],
        ['Не хватает баллов', 'Что делать, если баллов не хватает на бюджет?']
      ]
    },
    'ovp-vpp.html': {
      topic: 'ОВП и ВВП в конкурсных списках, приоритеты и вытеснение',
      questions: [
        ['Что такое ОВП и ВВП?', 'Что значат ОВП и ВВП в конкурсном списке?'],
        ['Как читать строку?', 'Как разобрать свою строку в списке: позиция, согласие, приоритет?']
      ]
    },
    'soglasie.html': {
      topic: 'чек-лист согласия на зачисление: дедлайны, этапы и риски',
      questions: [
        ['Когда подавать?', 'Когда подавать согласие на зачисление в приёме-2027?'],
        ['Что проверить?', 'Что проверить перед подачей согласия и после подачи?']
      ]
    },
    'rules-2027.html': {
      topic: 'правила приёма-2027: сроки, минимальные баллы, квоты и изменения',
      questions: [
        ['Что изменилось?', 'Что изменилось в правилах приёма-2027?'],
        ['Сроки этапов', 'Какие сроки согласия и этапов зачисления в приёме-2027?']
      ]
    },
    'calendar.html': {
      topic: 'календарь приёмной кампании: подача, экзамены, списки, согласия, приказы',
      questions: [
        ['Ключевые даты', 'Какие ключевые даты приёмной кампании-2027?'],
        ['Когда списки?', 'Когда публикуют конкурсные списки и приказы о зачислении?']
      ]
    },
    'spiski.html': {
      topic: 'конкурсные списки: поиск по коду, ОВП/ВВП, согласие, КП и CSV-анализ',
      questions: [
        ['Как найти код?', 'Как найти свой код в конкурсном списке и что значат колонки?'],
        ['Что такое ОВП/ВВП?', 'Что значат ОВП и ВВП в списке и зачем нужно согласие?'],
        ['CSV с Госуслуг', 'Как разобрать CSV-выгрузку с Госуслуг и посчитать КП?']
      ]
    },
    'kak-chitat-spiski.html': {
      topic: 'как читать конкурсные списки: колонки, позиции и статусы',
      questions: [
        ['Как читать список?', 'Как читать конкурсный список и что означают колонки?'],
        ['Рекомендован к зачислению', 'Что значит статус «рекомендован к зачислению»?']
      ]
    },
    'csv-analiz.html': {
      topic: 'анализ CSV-выгрузки с Госуслуг и калькулятор КП (локально в браузере)',
      questions: [
        ['Как загрузить CSV?', 'Как загрузить CSV с Госуслуг и что посчитает инструмент?'],
        ['Что такое КП?', 'Что такое КП и как его считать по конкурсному списку?']
      ]
    },
    'obshchezhitie.html': {
      topic: 'общежитие: 10 вопросов и чек-лист для родителей',
      questions: [
        ['Что спросить про общежитие?', 'Какие вопросы задать вузу про общежитие?'],
        ['Кому дают место?', 'Кому и как дают место в общежитии?']
      ]
    },
    'id.html': {
      topic: 'калькулятор индивидуальных достижений: медаль, ГТО, волонтёрство, олимпиады',
      questions: [
        ['Что даёт медаль?', 'Сколько баллов ИД даёт медаль «За особые успехи в учении»?'],
        ['Как посчитать ИД?', 'Как посчитать индивидуальные достижения и что учитывает вуз?']
      ]
    },
    'preread.html': {
      topic: 'взгляд приёмной комиссии (pre-read): оценка профиля и слабых мест',
      questions: [
        ['Как считается скор?', 'Как считается профиль-скор в pre-read?'],
        ['Что подтянуть?', 'Что подтянуть первым по моему профилю?']
      ]
    },
    'tselevoe.html': {
      topic: 'целевое обучение: заказчики, целевые места, договоры и ссылки на Работу России',
      questions: [
        ['Как выбрать целевую программу?', 'Как выбрать целевую программу и что проверить в договоре?'],
        ['Что с целевой квотой в 2027?', 'Когда зачисляют целевую квоту и когда подавать согласие в приёме-2027?']
      ]
    },
    'olimpiady.html': {
      topic: 'олимпиады и льготы при поступлении',
      questions: [
        ['Какие олимпиады дают льготы?', 'Какие олимпиады дают БВИ или 100 баллов?'],
        ['Как проверить льготу?', 'Как проверить, действует ли льгота в моём вузе?']
      ]
    },
    'combinations.html': {
      topic: 'комбинации ЕГЭ и направления подготовки',
      questions: [
        ['Какие предметы выбрать?', 'Какие комбинации ЕГЭ подходят для каких направлений?'],
        ['Как выбрать набор?', 'Как выбрать набор ЕГЭ под направление?']
      ]
    },
    'regions.html': {
      topic: 'вузы по регионам и городам',
      questions: [
        ['Как выбрать регион?', 'Как выбрать вуз по региону и городу?']
      ]
    },
    'porogi.html': {
      topic: 'пороговые и минимальные баллы ЕГЭ',
      questions: [
        ['Минимальные баллы', 'Какие минимальные баллы ЕГЭ в 2027 году?'],
        ['Порог и проходной', 'Чем минимальный порог отличается от проходного балла?']
      ]
    },
    'rating.html': {
      topic: 'рейтинг вузов по среднему баллу ЕГЭ',
      questions: [
        ['Как считается рейтинг?', 'Как считается рейтинг вузов по среднему баллу?']
      ]
    },
    'market.html': {
      topic: 'стоимость помощи при поступлении и рынок услуг',
      questions: [
        ['Сколько стоят услуги?', 'Сколько стоят услуги по поступлению на рынке?'],
        ['Почему 990 ₽?', 'Почему тариф «До приказа» стоит 990 ₽?']
      ]
    },
    'methodology.html': {
      topic: 'методология и источники данных сайта',
      questions: [
        ['Откуда данные?', 'Откуда взяты цифры и проходные баллы на сайте?'],
        ['Что значит «уточнить»?', 'Что значит «уточнить условия» в каталоге?']
      ]
    },
    'strategiya.html': {
      topic: '5 вопросов: стратегия подачи документов',
      questions: [
        ['Как выбрать стратегию?', 'Как выбрать стратегию подачи в 5 вузов?'],
        ['Приоритеты', 'Как распределить приоритеты и запасные варианты?']
      ]
    },
    'parent-child.html': {
      topic: 'тест «Родитель и ребёнок»: как говорить о выборе профессии',
      questions: [
        ['Как провести тест?', 'Как провести тест «Родитель и ребёнок»?']
      ]
    },
    'plan-9.html': {
      topic: 'план 9-классника: что делать до ОГЭ и выбора профиля',
      questions: [
        ['Что делать в 9 классе?', 'Что делать в 9 классе и какие сроки ОГЭ?']
      ]
    },
    'plan-b.html': {
      topic: 'план Б: платные места и альтернативы бюджету',
      questions: [
        ['Как поступить на платное?', 'Как поступить на платное и чем отличается план Б?']
      ]
    }
  };
  var history = [];
  var busy = false;
  var inputEl, sendBtn, panelEl, fabEl, msgsEl, ctxEl;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }
  function getContext() {
    try {
      var raw = sessionStorage.getItem(CONTEXT_KEY) || sessionStorage.getItem(ALT_CONTEXT_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      var created = Number(data.created_at || 0);
      if (created && Date.now() - created > 3 * 60 * 60 * 1000) {
        sessionStorage.removeItem(CONTEXT_KEY);
        sessionStorage.removeItem(ALT_CONTEXT_KEY);
        return null;
      }
      return data;
    } catch (e) { return null; }
  }
  function normalizeRows(rows) {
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
  function pageFile() {
    var f = location.pathname.split('/').pop() || 'index.html';
    return f.toLowerCase();
  }
  function pageData() {
    var f = pageFile();
    var p = PAGES[f] || {};
    var topic = p.topic || String(document.title || 'страница сайта «Пять на пять»').replace(/\s*[—|·].*$/, '');
    var questions = p.questions || [
      ['Что проверить перед подачей?', 'Что проверить перед подачей документов в приёме-2027?'],
      ['Правила-2027', 'Что важно знать по правилам приёма-2027?']
    ];
    return { file: f, topic: topic, questions: questions, title: String(document.title || 'Пять на пять').replace(/\s*[—|·].*$/, '').slice(0, 120) };
  }
  function buildOutgoing(text) {
    var pd = pageData();
    var pageBlock = '[СТРАНИЦА]\nСтраница: ' + pd.title + '\nТема страницы: ' + pd.topic + '\nАдрес: ' + location.pathname;
    var ctx = getContext();
    var strict = '\n\nПравила: отвечай строго по теме этой страницы; если вопрос не по теме страницы, вежливо скажи, что помощник на этой странице помогает только по её теме, и предложи открыть полный чат /ai.html.';
    if (!ctx) return pageBlock + '\n\nВопрос пользователя: ' + text + strict;
    var parts = [pageBlock];
    if (ctx.context) parts.push('[КОНТЕКСТ ИНСТРУМЕНТА]\n' + String(ctx.context).trim().slice(0, 2400));
    var rows = normalizeRows(ctx.catalog_rows);
    if (rows.length) {
      var cat = {
        source: String(ctx.source || 'catalog_search'),
        user_score: (typeof ctx.user_score === 'number' && isFinite(ctx.user_score)) ? ctx.user_score : null,
        catalog_rows: rows
      };
      if (typeof ctx.total_found_before_limit === 'number' && isFinite(ctx.total_found_before_limit)) cat.total_found_before_limit = ctx.total_found_before_limit;
      parts.push('[КОНТЕКСТ КАТАЛОГА]\n' + JSON.stringify(cat));
    }
    return parts.join('\n\n') + '\n\nВопрос пользователя: ' + text +
      '\n\nПравила: используй только факты из переданного контекста; не придумывай новые цифры, сроки и гарантии; если поля нет или null — так и скажи.' + strict;
  }
  function linkify(text) {
    return esc(text).replace(/\[([^\]\n]{1,80})\]\((\/[a-z0-9][a-z0-9-]*\.html(?:#[a-z0-9-]+)?)\)/gi, function (m, label, url) {
      return '<a href="' + url + '">' + label + '</a>';
    });
  }
  function scrollBottom() { if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight; }

  function addMsg(role, text, opts) {
    opts = opts || {};
    var row = document.createElement('div');
    row.className = 'pp-aiw-row ' + role + (opts.error ? ' error' : '');
    var bubble = document.createElement('div');
    bubble.className = 'pp-aiw-msg';
    if (opts.typing) bubble.innerHTML = '<span class="pp-aiw-dots">•••</span> ' + esc(opts.typing || 'думаю…');
    else if (role === 'assistant') bubble.innerHTML = linkify(text).replace(/\n/g, '<br>');
    else bubble.textContent = text;
    row.appendChild(bubble);
    msgsEl.appendChild(row);
    scrollBottom();
    return row;
  }

  function promptsForPage() { return pageData().questions; }
  function updateContextBadge() {
    if (!ctxEl) return;
    var ctx = getContext();
    if (!ctx || (!ctx.context && !(ctx.catalog_rows && ctx.catalog_rows.length))) {
      ctxEl.hidden = true;
      ctxEl.innerHTML = '';
      return;
    }
    var text = ctx.context ? String(ctx.context).replace(/\s+/g, ' ').slice(0, 110) : ('Передано строк каталога: ' + ctx.catalog_rows.length);
    ctxEl.hidden = false;
    ctxEl.innerHTML = '<span><b>Контекст страницы:</b> ' + esc(text) + '…</span><button type="button" class="pp-aiw-ctx-clear" id="ppAiCtxClear">Убрать</button>';
    var btn = ctxEl.querySelector('#ppAiCtxClear');
    if (btn) btn.addEventListener('click', function () {
      try { sessionStorage.removeItem(CONTEXT_KEY); sessionStorage.removeItem(ALT_CONTEXT_KEY); } catch (e) {}
      updateContextBadge();
    });
  }

  function openPanel() {
    panelEl.hidden = false;
    fabEl.setAttribute('aria-expanded', 'true');
    updateContextBadge();
    scrollBottom();
    try { inputEl.focus(); } catch (e) {}
  }
  function closePanel() {
    panelEl.hidden = true;
    fabEl.setAttribute('aria-expanded', 'false');
  }
  function togglePanel() { if (panelEl.hidden) openPanel(); else closePanel(); }

  function send(text) {
    text = String(text || '').trim();
    if (!text || busy) return;
    if (text.length > MAX_LEN) {
      addMsg('assistant', 'Слишком длинный вопрос — сократи до ' + MAX_LEN + ' символов.', { error: true });
      return;
    }
    addMsg('user', text);
    if (inputEl) inputEl.value = '';
    busy = true;
    sendBtn.disabled = true;
    var typing = addMsg('assistant', '', { typing: 'думаю…' });
    var outgoing = buildOutgoing(text);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 75000) : null;
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: outgoing, history: history.slice(-HISTORY_LIMIT) }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (resp) {
      return resp.text().then(function (raw) {
        var data = null;
        try { data = JSON.parse(raw); } catch (e) {}
        return { ok: resp.ok, status: resp.status, data: data };
      });
    }).then(function (res) {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      if (timer) clearTimeout(timer);
      if (res.ok && res.data && res.data.ok && res.data.answer) {
        var answer = String(res.data.answer).trim();
        addMsg('assistant', answer);
        history.push({ role: 'user', content: text });
        history.push({ role: 'assistant', content: answer });
        if (history.length > HISTORY_LIMIT) history = history.slice(-HISTORY_LIMIT);
      } else {
        var msg = 'Не получилось получить ответ. Попробуй ещё раз чуть позже.';
        if (res.status === 429) msg = 'Слишком много вопросов подряд — подожди пару секунд и попробуй снова.';
        else if (res.status === 502) msg = 'ИИ-помощник временно недоступен. Попробуй через пару минут.';
        addMsg('assistant', msg, { error: true });
      }
      busy = false; sendBtn.disabled = false;
      try { inputEl.focus(); } catch (e) {}
    }).catch(function () {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      if (timer) clearTimeout(timer);
      busy = false; sendBtn.disabled = false;
      addMsg('assistant', 'Не удалось связаться с ИИ. Проверь соединение и попробуй ещё раз.', { error: true });
    });
  }

  function mount() {
    // Убираем старые плавающие ссылки, чтобы не было двух кнопок
    Array.prototype.forEach.call(document.querySelectorAll('.pp-ai-fab'), function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    var style = document.createElement('style');
    style.id = 'pp-aiw-style';
    style.textContent = '' +
      '.pp-aiw{position:fixed;right:18px;bottom:18px;z-index:2600;font-family:"Onest",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#120d0c}' +
      '.pp-aiw-fab{display:inline-flex;align-items:center;gap:7px;min-height:46px;padding:11px 17px;border-radius:999px;background:#120d0c;color:#fffdf6;border:1.5px solid #120d0c;box-shadow:0 8px 22px rgba(18,13,12,.28);font:700 13px/1 "Onest",system-ui,sans-serif;cursor:pointer;white-space:nowrap}' +
      '.pp-aiw-fab:hover{background:#2c211e}' +
      '.pp-aiw-fab:focus-visible,.pp-aiw-panel button:focus-visible,.pp-aiw-panel input:focus-visible,.pp-aiw-panel a:focus-visible{outline:none;box-shadow:0 0 0 3px #cdb8f5,0 0 0 5px #120d0c}' +
      '.pp-aiw-panel{position:absolute;right:0;bottom:58px;width:min(380px,calc(100vw - 28px));max-height:min(72vh,580px);display:flex;flex-direction:column;background:#fffdf6;border:1.5px solid #120d0c;border-radius:20px;box-shadow:0 18px 50px rgba(58,32,22,.22);overflow:hidden}' +
      '.pp-aiw-panel[hidden]{display:none}' +
      '.pp-aiw-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:13px 14px 10px;border-bottom:1px dashed rgba(18,13,12,.22);background:#f7edc9}' +
      '.pp-aiw-head b{display:block;font:800 14px/1.25 "Unbounded","Onest",sans-serif}' +
      '.pp-aiw-head span{display:block;margin-top:3px;font-size:11px;line-height:1.4;color:#6f6259}' +
      '.pp-aiw-close{flex-shrink:0;width:32px;height:32px;border:1px solid rgba(18,13,12,.3);border-radius:999px;background:#fffdf6;color:#120d0c;font:700 18px/1 "Onest",sans-serif;cursor:pointer}' +
      '.pp-aiw-close:hover{background:#f3e3a4}' +
      '.pp-aiw-ctx{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;padding:8px 12px;border-bottom:1px dashed rgba(18,13,12,.2);background:#f5efff;font-size:11px;line-height:1.4;color:#3a332d}' +
      '.pp-aiw-ctx[hidden]{display:none}' +
      '.pp-aiw-ctx b{font-weight:700}' +
      '.pp-aiw-ctx-clear{flex-shrink:0;border:0;background:none;padding:0;color:#120d0c;font:700 11px/1.4 "Onest",sans-serif;text-decoration:underline;cursor:pointer}' +
      '.pp-aiw-msgs{flex:1 1 auto;min-height:150px;max-height:44vh;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#fffdf6}' +
      '.pp-aiw-intro{padding:10px 12px;border:1px dashed rgba(18,13,12,.25);border-radius:12px;background:#fffaf0;font-size:12px;line-height:1.5;color:#3a332d}' +
      '.pp-aiw-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}' +
      '.pp-aiw-chip{border:1px solid rgba(18,13,12,.3);border-radius:999px;background:#fff;color:#120d0c;padding:7px 10px;font:600 11px/1.3 "Onest",sans-serif;cursor:pointer;text-align:left}' +
      '.pp-aiw-chip:hover{background:#f3e3a4;border-color:#120d0c}' +
      '.pp-aiw-row{display:flex}' +
      '.pp-aiw-row.user{justify-content:flex-end}' +
      '.pp-aiw-row.assistant{justify-content:flex-start}' +
      '.pp-aiw-msg{max-width:88%;padding:9px 11px;border-radius:13px;font-size:12.5px;line-height:1.5;overflow-wrap:anywhere}' +
      '.pp-aiw-row.user .pp-aiw-msg{background:#120d0c;color:#fffdf6;border-bottom-right-radius:5px}' +
      '.pp-aiw-row.assistant .pp-aiw-msg{background:#f7edc9;color:#120d0c;border-bottom-left-radius:5px}' +
      '.pp-aiw-row.error .pp-aiw-msg{background:#ffe8e8;color:#7f1d1d}' +
      '.pp-aiw-msg a{color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:2px}' +
      '.pp-aiw-dots{letter-spacing:2px;font-weight:700}' +
      '.pp-aiw-form{display:flex;gap:7px;padding:10px 11px;border-top:1px solid rgba(18,13,12,.15);background:#fffdf6}' +
      '.pp-aiw-input{flex:1;min-width:0;min-height:40px;padding:8px 11px;border:1.5px solid rgba(18,13,12,.3);border-radius:11px;background:#fff;color:#120d0c;font:500 13px/1.35 "Onest",system-ui,sans-serif}' +
      '.pp-aiw-send{flex-shrink:0;min-height:40px;padding:8px 13px;border:1.5px solid #120d0c;border-radius:11px;background:#120d0c;color:#fffdf6;font:700 13px/1 "Onest",sans-serif;cursor:pointer}' +
      '.pp-aiw-send:disabled{opacity:.45;cursor:not-allowed}' +
      '.pp-aiw-foot{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:0 12px 9px;font-size:10.5px;line-height:1.35;color:#6f6259;background:#fffdf6}' +
      '.pp-aiw-foot a{color:#120d0c;font-weight:700;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}' +
      '@media(max-width:600px){.pp-aiw{right:10px;bottom:10px}.pp-aiw-fab{padding:10px 14px;font-size:12.5px}.pp-aiw-panel{right:-2px;bottom:54px;width:calc(100vw - 20px);max-height:min(74vh,600px)}.pp-aiw-msgs{max-height:40vh}}';
    document.head.appendChild(style);

    var wrap = document.createElement('div');
    wrap.id = 'ppAiWidget';
    wrap.className = 'pp-aiw';
    wrap.innerHTML =
      '<button type="button" class="pp-aiw-fab" id="ppAiFab" aria-expanded="false" aria-controls="ppAiPanel"><span aria-hidden="true">✦</span> Спросить ИИ</button>' +
      '<section class="pp-aiw-panel" id="ppAiPanel" role="dialog" aria-modal="false" aria-label="ИИ-помощник" hidden>' +
        '<div class="pp-aiw-head"><div><b>ИИ-помощник · эта страница</b><span>' + esc(pageData().topic) + '</span></div><button type="button" class="pp-aiw-close" id="ppAiClose" aria-label="Закрыть чат">×</button></div>' +
        '<div class="pp-aiw-ctx" id="ppAiCtx" hidden></div>' +
        '<div class="pp-aiw-msgs" id="ppAiMsgs" aria-live="polite"><div class="pp-aiw-intro">Помощник по теме страницы: ' + esc(pageData().topic) + '. Задай вопрос по этой теме — для других вопросов есть <a href="/ai.html">полный чат</a>. Ответ справочный, не гарантия поступления.</div></div>' +
        '<form class="pp-aiw-form" id="ppAiForm" autocomplete="off">' +
          '<input class="pp-aiw-input" id="ppAiInput" type="text" maxlength="600" placeholder="Задай вопрос…" aria-label="Вопрос ИИ-помощнику">' +
          '<button class="pp-aiw-send" id="ppAiSend" type="submit">→</button>' +
        '</form>' +
        '<div class="pp-aiw-foot"><span>Ответ справочный, не гарантия поступления</span><a href="/ai.html">Полный чат →</a></div>' +
      '</section>';
    document.body.appendChild(wrap);

    panelEl = wrap.querySelector('#ppAiPanel');
    fabEl = wrap.querySelector('#ppAiFab');
    msgsEl = wrap.querySelector('#ppAiMsgs');
    ctxEl = wrap.querySelector('#ppAiCtx');
    inputEl = wrap.querySelector('#ppAiInput');
    sendBtn = wrap.querySelector('#ppAiSend');

    var chips = document.createElement('div');
    chips.className = 'pp-aiw-chips';
    promptsForPage().forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pp-aiw-chip';
      b.textContent = item[0];
      b.addEventListener('click', function () { openPanel(); send(item[1]); });
      chips.appendChild(b);
    });
    msgsEl.appendChild(chips);

    fabEl.addEventListener('click', togglePanel);
    wrap.querySelector('#ppAiClose').addEventListener('click', closePanel);
    wrap.querySelector('#ppAiForm').addEventListener('submit', function (e) {
      e.preventDefault();
      send(inputEl.value);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panelEl.hidden) closePanel();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
