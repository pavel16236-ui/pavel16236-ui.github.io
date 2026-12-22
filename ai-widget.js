(function () {
  'use strict';

  if (location.pathname === '/ai.html' || document.getElementById('ppAiWidget')) return;

  var API = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname))
    ? '/api/chat'
    : 'https://pp-ai-api.pavel16236.workers.dev/api/chat';
  var CONTEXT_KEY = 'pp_ai_context_v1';
  var ALT_CONTEXT_KEY = '5x5_ai_context';
  var MAX_LEN = 600;
  var HISTORY_LIMIT = 6;
  var MAX_STORED_MESSAGES = 20;
  var CATALOG_KEYS = [
    'row_id', 'university', 'campus_or_faculty', 'code', 'program_name',
    'budget_places_2026', 'budget_pass_score_2026', 'targeted_places_2026', 'targeted_pass_score_2026',
    'paid_places_2026', 'paid_pass_score_2026', 'tuition_per_year',
    'has_dormitory', 'has_military_center', 'has_scholarships', 'has_employment_support',
    'has_scientific_laboratories', 'is_pilot_4th_ege'
  ];

  var PAGES = {
    'index.html': {
      topic: 'главная: какие инструменты есть и с чего начать',
      questions: [
        ['С чего начать?', 'С чего начать на сайте «Пять на пять» и какие инструменты тут есть?'],
        ['Что бесплатно?', 'Что на сайте бесплатно, а что входит в тариф «До приказа»?'],
        ['Где проверить шансы?', 'Как на сайте проверить шансы по баллам и подобрать вузы?']
      ]
    },
    'route.html': {
      topic: 'маршрут поступления: 5 вузов и сравнение с баллами',
      questions: [
        ['Как работает маршрут?', 'Как работает маршрут поступления и как сравнить баллы с ориентирами?'],
        ['Что значат зоны?', 'Что значат зоны «резерв», «борьба» и «амбиция» в маршруте?'],
        ['Что учесть в баллах?', 'Какие баллы и предметы учесть при построении маршрута?']
      ]
    },
    'catalog.html': {
      topic: 'каталог вузов и программ: подбор по ЕГЭ, фильтры и проходные',
      questions: [
        ['Как подобрать программу?', 'Как подобрать программу в каталоге по предметам ЕГЭ и баллам?'],
        ['Что значат бейджи?', 'Что значат бейджи «Общежитие», «ВУЦ», «Спецстипендии», «Трудоустройство» и «Лаборатории» у вуза?'],
        ['Как сравнить программы?', 'Как сравнить несколько программ в каталоге и на что смотреть?'],
        ['Что с целевым?', 'Как в каталоге найти программы с целевым обучением?']
      ]
    },
    'puls.html': {
      topic: 'пульс конкурса-2026: график согласий и горячие программы',
      questions: [
        ['Почему пик в последний день?', 'Почему пик подачи согласий приходится на последние дни перед дедлайном?'],
        ['Заявления vs согласия', 'Как читать конкурс заявлений и реальные согласия в «Пульсе конкурса 2026»?'],
        ['Что значит доля БВИ?', 'Что значит высокая доля БВИ (withoutTests) в горячей программе?'],
        ['Как использовать в 2027?', 'Как использовать график согласий 2026 года для своего плана поступления в 2027 году?']
      ]
    },
    'path.html': {
      topic: 'личный план 5×5: матрица вузов, приоритеты и проверка',
      questions: [
        ['Как собрать план 5×5?', 'Как собрать личный план 5×5 и расставить приоритеты?'],
        ['Сколько запасных?', 'Сколько запасных вариантов заложить в матрицу 5×5 и как их проверить?'],
        ['Проверка стратегии', 'Как работает автопроверка стратегии и что она проверяет?'],
        ['Как объяснить родителям?', 'Как кратко объяснить родителям логику моего плана поступления?']
      ]
    },
    'cabinet.html': {
      topic: 'личный кабинет: шаги маршрута, экзамены, города, форма и выбор 5 вузов',
      questions: [
        ['Как собрать маршрут?', 'Как собрать маршрут 5×5 в личном кабинете?'],
        ['Что значат стратегии?', 'Что значат стратегии «Надёжно», «Баланс» и «Амбициозно» в маршруте?'],
        ['Как выбрать города и форму?', 'Как выбрать города и форму обучения, чтобы не потерять подходящие варианты?'],
        ['Где хранятся данные?', 'Где хранятся мои данные в личном кабинете и как их очистить?']
      ]
    },
    'bvi.html': {
      topic: 'БВИ-2026: какие места забрали олимпиадники',
      questions: [
        ['Что такое БВИ?', 'Что такое БВИ и как олимпиадники занимают бюджетные места?'],
        ['Как читать статистику?', 'Как читать статистику БВИ по вузам и что она показывает?'],
        ['Где проверить льготу?', 'Где проверить своё право на БВИ и льготу по олимпиаде?']
      ]
    },
    'bvi-check.html': {
      topic: 'проверка права БВИ и льгот по олимпиаде',
      questions: [
        ['Какие условия БВИ?', 'Какие условия нужно выполнить, чтобы сработало БВИ или 100 баллов по олимпиаде?'],
        ['Сколько вузов для БВИ?', 'В сколько вузов можно подать БВИ по олимпиаде РСОШ?'],
        ['Какой нужен ЕГЭ?', 'Сколько баллов ЕГЭ нужно для подтверждения диплома РСОШ и нужно ли оно для ВсОШ?'],
        ['Когда согласие по БВИ?', 'До какого числа подаётся согласие на зачисление по БВИ в 2027 году?']
      ]
    },
    'kalkulyator.html': {
      topic: 'калькулятор: бюджет, целевое или платное',
      questions: [
        ['Как считаются шансы?', 'Как калькулятор считает ориентиры на бюджет, целевое и платное?'],
        ['Когда платное заранее?', 'Когда стоит рассматривать договор на платное заранее и что проверить?'],
        ['Как работает целевое?', 'Как работает целевой конкурс в приёме-2027 и когда подавать согласие?'],
        ['Не хватает баллов', 'Что делать, если баллов не хватает на бюджет?']
      ]
    },
    'ovp-vpp.html': {
      topic: 'конкурсные списки: ОВП, ВПП, согласие и приоритеты',
      questions: [
        ['Что такое ОВП и ВПП?', 'В чём разница между ОВП и ВПП простыми словами?'],
        ['ВПП на 2-м приоритете', 'У меня стоит ВПП на 2-м приоритете — что это значит и что делать?'],
        ['Почему ВПП не гарантия?', 'Почему отметка ВПП не даёт 100% гарантии до дедлайна?'],
        ['Что делать до 12:00?', 'Что проверить в своей строке до дедлайна согласия?']
      ]
    },
    'soglasie.html': {
      topic: 'согласие на зачисление: дедлайны, этапы и чек-лист',
      questions: [
        ['Когда подавать согласие?', 'Когда крайний срок подачи согласия на зачисление в 2027 году?'],
        ['Можно ли в последний день?', 'Безопасно ли откладывать согласие на последний день и почему?'],
        ['Что проверить до подачи?', 'Что проверить перед подачей согласия на Госуслугах или в вузе?'],
        ['Что после подачи?', 'Что проверить после подачи согласия и когда его не отзывать?']
      ]
    },
    'rules-2027.html': {
      topic: 'правила приёма-2027: сроки, баллы, квоты и изменения',
      questions: [
        ['Что изменилось в 2027?', 'Что главное изменилось в правилах приёма-2027?'],
        ['Сроки этапов', 'Какие сроки согласия и этапов зачисления в приёме-2027?'],
        ['Минимальные баллы', 'Какие минимальные баллы ЕГЭ действуют в 2027 году?'],
        ['Что с целевой квотой?', 'Когда зачисляют целевую квоту в приёме-2027 и когда подавать согласие?']
      ]
    },
    'calendar.html': {
      topic: 'календарь приёмной кампании: подача, списки, согласия, приказы',
      questions: [
        ['Ключевые даты', 'Какие ключевые даты приёмной кампании-2027?'],
        ['Когда списки?', 'Когда публикуют конкурсные списки и приказы о зачислении?'],
        ['Когда согласие?', 'Какие сроки согласия на приоритетном и основном этапах?']
      ]
    },
    'spiski.html': {
      topic: 'конкурсные списки: поиск кода, ОВП/ВВП, согласие и КП',
      questions: [
        ['Как найти код?', 'Как найти свой код в конкурсном списке и что значат колонки?'],
        ['Что такое ОВП и ВПП?', 'Что значат ОВП и ВПП в конкурсном списке?'],
        ['Когда подавать согласие?', 'Когда подавать согласие на зачисление в приёме-2027?'],
        ['CSV с Госуслуг', 'Как разобрать CSV-выгрузку с Госуслуг и посчитать КП?']
      ]
    },
    'kak-chitat-spiski.html': {
      topic: 'как читать конкурсные списки: колонки, позиции и статусы',
      questions: [
        ['Как читать список?', 'Как читать конкурсный список и что означают колонки?'],
        ['Рекомендован к зачислению', 'Что значит статус «рекомендован к зачислению»?'],
        ['Что важно в строке?', 'На что смотреть в своей строке конкурсного списка?']
      ]
    },
    'csv-analiz.html': {
      topic: 'анализ CSV с Госуслуг и калькулятор КП в браузере',
      questions: [
        ['Как загрузить CSV?', 'Как загрузить CSV с Госуслуг и что посчитает инструмент?'],
        ['Что такое КП?', 'Что такое КП и как его считать по конкурсному списку?'],
        ['Как читать прогноз?', 'Что показывает прогноз по КП и почему это не гарантия?']
      ]
    },
    'obshchezhitie.html': {
      topic: 'общежитие: 10 вопросов в приёмную комиссию',
      questions: [
        ['Дают ли общежитие платникам?', 'Дают ли общежитие платникам на 1 курсе и как это узнать?'],
        ['Какие платежи проверить?', 'Какие скрытые платежи и расходы бывают при заселении в общежитие?'],
        ['Что спросить в вузе?', 'Какие вопросы задать приёмной комиссии про общежитие?'],
        ['Если мест не хватит?', 'Что делать, если места в общежитии не хватит?']
      ]
    },
    'id.html': {
      topic: 'калькулятор индивидуальных достижений: медаль, ГТО, волонтёрство',
      questions: [
        ['Что даёт медаль?', 'Сколько баллов ИД даёт медаль «За особые успехи в учении»?'],
        ['Как посчитать ИД?', 'Как посчитать индивидуальные достижения и что учитывает вуз?'],
        ['Что учитывает вуз?', 'Какие индивидуальные достижения вуз может не засчитать?']
      ]
    },
    'preread.html': {
      topic: 'взгляд приёмной комиссии: оценка профиля и слабых мест',
      questions: [
        ['Как считается скор?', 'Как считается профиль-скор в pre-read и что он означает?'],
        ['Что подтянуть?', 'Что подтянуть первым по моему профилю?'],
        ['Это официально?', 'Является ли pre-read официальной оценкой приёмной комиссии?']
      ]
    },
    'tselevoe.html': {
      topic: 'целевое обучение: заказчики, целевые места и договоры',
      questions: [
        ['Как выбрать программу?', 'Как выбрать целевую программу и что проверить в договоре?'],
        ['Что проверить у заказчика?', 'Что проверить у заказчика целевого обучения перед подачей?'],
        ['Когда согласие по целевой?', 'Когда зачисляют целевую квоту и когда подавать согласие в приёме-2027?'],
        ['Чем полезны договоры?', 'Что значит число плановых договоров у заказчика?']
      ]
    },
    'olimpiady.html': {
      topic: 'справочник олимпиад по ОКСО: предметы, вузы и официальные положения',
      questions: [
        ['Даёт ли олимпиада БВИ?', 'Даёт ли эта олимпиада БВИ или 100 баллов за ЕГЭ?'],
        ['Сколько нужно ЕГЭ?', 'Сколько баллов ЕГЭ нужно для подтверждения диплома РСОШ?'],
        ['Как проверить профиль?', 'Как проверить соответствие профиля олимпиады и направления в вузе?'],
        ['Когда согласие по олимпиаде?', 'Когда подавать согласие на зачисление по олимпиаде в 2027 году?']
      ]
    },
    'olimpiady-vuzy.html': {
      topic: 'олимпиадные вузы и льготы: кто засчитывает олимпиады и сколько мест отдал БВИ',
      questions: [
        ['Какие олимпиады дают льготы?', 'Какие олимпиады дают БВИ или 100 баллов?'],
        ['Как проверить льготу?', 'Как проверить, действует ли льгота в моём вузе?'],
        ['БВИ или 100 баллов?', 'Чем БВИ отличается от 100 баллов за профильный ЕГЭ?']
      ]
    },
    'combinations.html': {
      topic: 'направления по комбинациям ЕГЭ',
      questions: [
        ['Какие предметы выбрать?', 'Какие комбинации ЕГЭ подходят для каких направлений?'],
        ['Как выбрать набор?', 'Как выбрать набор ЕГЭ под направление?'],
        ['Куда с профилем?', 'Как по комбинации ЕГЭ понять, какие направления доступны?']
      ]
    },
    'regions.html': {
      topic: 'вузы и приём по регионам',
      questions: [
        ['Как выбрать регион?', 'Как выбрать вуз по региону и городу?'],
        ['Как сравнивать регионы?', 'Как сравнивать регионы по числу бюджетных мест и конкурсу?'],
        ['Что смотреть кроме города?', 'Что смотреть, кроме города, при выборе региона для поступления?']
      ]
    },
    'porogi.html': {
      topic: 'пороги ЕГЭ: минимальные баллы для подачи',
      questions: [
        ['Минимальные баллы', 'Какие минимальные баллы ЕГЭ действуют в 2027 году?'],
        ['Порог и проходной', 'Чем минимальный порог отличается от проходного балла?'],
        ['Что если ниже порога?', 'Что делать, если балл ниже минимального порога?']
      ]
    },
    'rating.html': {
      topic: 'рейтинг вузов по среднему баллу ЕГЭ',
      questions: [
        ['Как считается рейтинг?', 'Как считается рейтинг вузов по среднему баллу?'],
        ['Что показывает средний балл?', 'Что показывает средний балл ЕГЭ вуза и можно ли по нему выбирать?'],
        ['Можно ли верить рейтингу?', 'Какие ограничения у рейтинга по среднему баллу?']
      ]
    },
    'market.html': {
      topic: 'рынок услуг по поступлению: цены и на что смотреть',
      questions: [
        ['Как не переплатить?', 'На что смотреть, чтобы не переплатить за помощь при поступлении?'],
        ['Почему цены разные?', 'Почему цены на помощь при поступлении так сильно различаются?'],
        ['Что входит в тариф?', 'Что входит в тариф «До приказа» и что на сайте бесплатно?']
      ]
    },
    'methodology.html': {
      topic: 'методология и источники данных сайта',
      questions: [
        ['Откуда данные?', 'Откуда взяты цифры и проходные баллы на сайте?'],
        ['Что значит «уточнить»?', 'Что значит «уточнить условия» в каталоге?'],
        ['Какие источники официальные?', 'Какие источники на сайте официальные, а какие справочные?']
      ]
    },
    'strategiya.html': {
      topic: 'стратегия подачи: платное, целевое или бюджет',
      questions: [
        ['Как выбрать стратегию?', 'Как выбрать стратегию подачи в 5 вузов?'],
        ['Приоритеты', 'Как распределить приоритеты и запасные варианты?'],
        ['Когда платное как план Б?', 'Когда рассматривать платное как запасной вариант?']
      ]
    },
    'semya.html': {
      topic: 'семейный тест «Родитель и ребёнок»: совпадение ожиданий',
      questions: [
        ['Как обсудить расхождения?', 'Как спокойно обсудить с родителями или подростком расхождения в тесте «Родитель и ребёнок»?'],
        ['Что значит совпадение?', 'Что значит процент совпадения в тесте «Родитель и ребёнок»?'],
        ['Это тест на профессию?', 'Является ли тест «Родитель и ребёнок» тестом на профессию или профориентацией?'],
        ['Что делать дальше?', 'Что делать дальше после теста «Родитель и ребёнок» и как вместе выбрать вуз?']
      ]
    },
    'plan-9.html': {
      topic: 'план 9-классника: ОГЭ, профиль и подготовка',
      questions: [
        ['Что делать в 9 классе?', 'Что делать в 9 классе и какие сроки ОГЭ?'],
        ['Когда выбирать профиль?', 'Когда и как выбирать профиль в 10–11 классах?'],
        ['Как готовиться заранее?', 'Как готовиться к поступлению, начиная с 9 класса?']
      ]
    },
    'plan-b.html': {
      topic: 'план Б: платные места и альтернативы бюджету',
      questions: [
        ['Как поступить на платное?', 'Как поступить на платное и чем отличается план Б?'],
        ['Когда включать план Б?', 'Когда включать платное как запасной вариант?'],
        ['Что проверить по договору?', 'Что проверить в договоре на платное обучение?']
      ]
    },
    '7-dney.html': {
      topic: '7 дней до подачи: чек-лист и что успеть',
      questions: [
        ['Что успеть за 7 дней?', 'Что успеть сделать за 7 дней до подачи документов?'],
        ['Какие документы?', 'Какие документы и данные проверить перед подачей?'],
        ['Что с согласием?', 'Что важно помнить про согласие на зачисление перед дедлайном?']
      ]
    },
    'openness.html': {
      topic: 'индекс открытости приёма-2026',
      questions: [
        ['Что показывает индекс?', 'Что показывает индекс открытости приёма-2026?'],
        ['Как его читать?', 'Как читать индекс открытости по вузам?'],
        ['Откуда данные?', 'Откуда данные для индекса открытости?']
      ]
    },
    'training.html': {
      topic: 'план поступления с 9 класса до приказа',
      questions: [
        ['С чего начать?', 'С чего начать план поступления с 9 класса?'],
        ['Как составить план?', 'Как составить план поступления с 9 класса до приказа?'],
        ['Где проверить шансы?', 'Где на сайте проверить шансы и подобрать вузы?']
      ]
    }
  };

  var state = {
    history: [],
    messages: [],
    busy: false,
    pendingQuestion: '',
    autoContextOff: false,
    open: false
  };
  var wrap, fabEl, panelEl, backdropEl, msgsEl, ctxEl, inputEl, sendBtn, badgeTimer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  }

  function pageFile() {
    var p = String(location.pathname || '/').toLowerCase();
    var f = p.split('/').pop() || 'index.html';
    if (!f) f = 'index.html';
    if (f.indexOf('.') === -1) f += '.html';
    return f;
  }

  function metaDescription() {
    try {
      var m = document.querySelector('meta[name="description"]');
      return m ? String(m.getAttribute('content') || '').replace(/\s+/g, ' ').trim().slice(0, 240) : '';
    } catch (e) { return ''; }
  }

  function pageData() {
    var f = pageFile();
    var p = PAGES[f] || {};
    var topic = p.topic || String(document.title || 'страница сайта «Пять на пять»').replace(/\s*[—|·].*$/, '').trim();
    var questions = p.questions || [
      ['Что проверить перед подачей?', 'Что проверить перед подачей документов в приёме-2027?'],
      ['Правила-2027', 'Что важно знать по правилам приёма-2027?'],
      ['Где смотреть списки?', 'Где искать себя в конкурсных списках?']
    ];
    var title = String(document.title || 'Пять на пять').replace(/\s*[—|·].*$/, '').trim();
    return {
      file: f,
      topic: topic,
      questions: questions,
      title: title.slice(0, 120),
      description: metaDescription()
    };
  }

  function getStoredContext() {
    try {
      var raw = sessionStorage.getItem(CONTEXT_KEY) || sessionStorage.getItem(ALT_CONTEXT_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      var created = Number(data.created_at || 0);
      if (created && Date.now() - created > 3 * 60 * 60 * 1000) {
        try {
          sessionStorage.removeItem(CONTEXT_KEY);
          sessionStorage.removeItem(ALT_CONTEXT_KEY);
        } catch (e) {}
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
        if (key === 'is_pilot_4th_ege') {
          if (v === true) o[key] = true;
          continue;
        }
        o[key] = v;
      }
      out.push(o);
      if (JSON.stringify(out).length > 4200) { out.pop(); break; }
    }
    return out;
  }

  function txt(sel, limit) {
    try {
      var el = document.querySelector(sel);
      if (!el) return '';
      return String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, limit || 240);
    } catch (e) { return ''; }
  }

  function val(sel) {
    try {
      var el = document.querySelector(sel);
      return el && typeof el.value === 'string' ? el.value.replace(/\s+/g, ' ').trim() : '';
    } catch (e) { return ''; }
  }

  function selectedText(sel) {
    try {
      var el = document.querySelector(sel);
      if (!el || !el.options || el.selectedIndex < 0) return '';
      var o = el.options[el.selectedIndex];
      if (!o || !o.value) return '';
      return String(o.textContent || o.value).replace(/\s+/g, ' ').trim().slice(0, 120);
    } catch (e) { return ''; }
  }

  function checkedLabel(name) {
    try {
      var el = document.querySelector('input[name="' + name + '"]:checked');
      if (!el) return '';
      var lab = el.closest ? el.closest('label') : null;
      var span = lab ? lab.querySelector('span') : null;
      return String((span ? span.textContent : el.value) || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    } catch (e) { return ''; }
  }

  function lsJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function isVisible(id) {
    try {
      var el = document.getElementById(id);
      return !!(el && !el.hidden);
    } catch (e) { return false; }
  }

  function collectPageContext() {
    var f = pageFile();
    var parts = [];
    try {
      if (f === 'kalkulyator.html') {
        var chosen = txt('#klChosen', 240);
        var score = val('#klScore');
        var readyTarget = checkedLabel('readyTarget');
        var readyPay = checkedLabel('readyPay');
        var verdict = txt('#klResult .kl-verdict', 460);
        if (!chosen && !score && !readyTarget && !readyPay && !verdict) return '';
        parts.push('Инструмент: калькулятор «Платное, целевое или бюджет?»');
        if (chosen) parts.push('Выбранная программа: ' + chosen);
        if (score) parts.push('Сумма баллов ЕГЭ + ИД: ' + score);
        if (readyTarget) parts.push('Готовность к целевому договору: ' + readyTarget);
        if (readyPay) parts.push('Готовность платить за обучение: ' + readyPay);
        if (verdict) parts.push('Результат калькулятора: ' + verdict);
      } else if (f === 'ovp-vpp.html') {
        var mark = checkedLabel('mark');
        var consent = checkedLabel('consent');
        var prio = checkedLabel('prio');
        var simResult = isVisible('simResult') ? txt('#simResult', 520) : '';
        if (!mark && !consent && !prio && !simResult) return '';
        parts.push('Инструмент: тренажёр «ОВП или ВПП? Проверь свою строку»');
        if (mark) parts.push('Отметка в строке: ' + mark);
        if (consent) parts.push('Согласие: ' + consent);
        if (prio) parts.push('Приоритет: ' + prio);
        if (simResult) parts.push('Расшифровка тренажёра: ' + simResult);
      } else if (f === 'soglasie.html') {
        var boxes = document.querySelectorAll('.sg-chk');
        var total = boxes.length || 5;
        var n = 0;
        for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) n++;
        var st = '';
        try { st = localStorage.getItem('pp_consent_state_v1') || ''; } catch (e) {}
        var stLabels = {
          submitted: 'уже подал(а) согласие',
          lastday: 'буду подавать в последний день',
          move: 'думаю переложить согласие'
        };
        if (!n && !stLabels[st]) return '';
        parts.push('Инструмент: чек-лист «Согласие: 5 ошибок за 48 часов до дедлайна»');
        parts.push('Отмечено пунктов чек-листа: ' + n + ' из ' + total);
        if (stLabels[st]) parts.push('Статус пользователя: ' + stLabels[st]);
      } else if (f === 'obshchezhitie.html') {
        var qBoxes = document.querySelectorAll('#dormQuestions .sg-chk');
        var qTotal = qBoxes.length || 10;
        var qN = 0;
        for (var qi = 0; qi < qBoxes.length; qi++) if (qBoxes[qi].checked) qN++;
        var self = lsJson('pp_dorm_selfcheck_v1', {});
        if (!self || typeof self !== 'object' || Array.isArray(self)) self = {};
        var selfLabels = { room: 'жить с соседями', cost: 'цена и дорога приемлемы', quiet: 'важна тишина', rules: 'готов(а) соблюдать правила' };
        var selfParts = [];
        ['room', 'cost', 'quiet', 'rules'].forEach(function (k) {
          if (self[k] === 'yes' || self[k] === 'no') selfParts.push(selfLabels[k] + ' — ' + (self[k] === 'yes' ? 'да' : 'нет'));
        });
        if (!qN && !selfParts.length) return '';
        parts.push('Инструмент: страница «Общежитие: 10 вопросов в приёмную комиссию»');
        parts.push('Отмечено вопросов: ' + qN + ' из ' + qTotal);
        if (selfParts.length) parts.push('Самопроверка: ' + selfParts.join('; '));
      } else if (f === 'bvi-check.html') {
        var bvi = lsJson('5x5_bvi_state', null);
        if (!bvi || typeof bvi !== 'object') return '';
        var typeLabels = {
          vsosh: 'заключительный этап ВсОШ',
          rsosh12: 'перечневая РСОШ I–II уровня',
          rsosh3: 'перечневая РСОШ III уровня',
          other: 'вузовская или не входит в Перечень РСОШ'
        };
        var gradeLabels = { '11': 'за 11 класс', '10': 'за 10 класс', '89': 'за 8–9 класс' };
        var egeLabels = {
          high: '80+ баллов (или подтверждение не требуется для ВсОШ)',
          border: '75–79 баллов',
          low: 'ниже 75 баллов / ещё не сдан(а)'
        };
        var scopeLabels = {
          one: '1 вуз и 1 программа (в остальные — по ЕГЭ / 100 баллов)',
          multi: 'подача БВИ сразу в несколько вузов'
        };
        parts.push('Инструмент: «Проверка права БВИ и льгот по олимпиаде»');
        if (typeLabels[bvi.type]) parts.push('Олимпиада: ' + typeLabels[bvi.type]);
        if (gradeLabels[bvi.grade]) parts.push('Класс диплома: ' + gradeLabels[bvi.grade]);
        if (egeLabels[bvi.ege]) parts.push('Балл ЕГЭ по профильному предмету: ' + egeLabels[bvi.ege]);
        if (scopeLabels[bvi.scope]) parts.push('План подачи БВИ: ' + scopeLabels[bvi.scope]);
        if (isVisible('bvi-result')) {
          var bviStatus = txt('#bvi-res-status', 220);
          if (bviStatus) parts.push('Результат проверки: ' + bviStatus);
        }
      } else if (f === 'path.html') {
        var pathState = lsJson('pp_path_v1', {});
        if (!pathState || typeof pathState !== 'object' || Array.isArray(pathState)) pathState = {};
        var plans = lsJson('pp_plan', []);
        var favs = lsJson('pp_fav', []);
        var prioStore = lsJson('pp_prio', {});
        var checks = lsJson('pp_check', {});
        var plansN = Array.isArray(plans) ? plans.length : 0;
        var favsN = Array.isArray(favs) ? favs.length : 0;
        var matrixN = 0;
        if (prioStore && prioStore.order && typeof prioStore.order === 'object') matrixN = Object.keys(prioStore.order).length;
        var checksDone = 0;
        if (checks && typeof checks === 'object') {
          Object.keys(checks).forEach(function (k) { if (checks[k]) checksDone++; });
        }
        var hasPath = pathState.klass || typeof pathState.score === 'number' || typeof pathState.extra === 'number' ||
          (Array.isArray(pathState.subjects) && pathState.subjects.length) || plansN || favsN || matrixN || checksDone;
        if (!hasPath) return '';
        parts.push('Инструмент: личный план 5×5');
        if (pathState.klass) parts.push('Класс: ' + String(pathState.klass).slice(0, 20));
        if (typeof pathState.score === 'number') parts.push('Баллы ЕГЭ: ' + pathState.score);
        if (typeof pathState.extra === 'number') parts.push('ИД: ' + pathState.extra);
        if (Array.isArray(pathState.subjects) && pathState.subjects.length) {
          parts.push('Предметы: ' + pathState.subjects.slice(0, 6).map(function (x) { return String(x).slice(0, 40); }).join(', '));
        }
        parts.push('В матрице вузов: ' + (matrixN || 0) + '; программ в плане: ' + plansN + '; в избранном: ' + favsN);
        if (checksDone) parts.push('Отмечено пунктов чек-листа: ' + checksDone);
      } else if (f === 'catalog.html') {
        var q = val('#q');
        var catScore = val('#score') || val('#simScore');
        var city = selectedText('#city');
        var dir = selectedText('#dir');
        var basis = selectedText('#basis');
        var onlyTop = false;
        try {
          var ot = document.getElementById('onlyTop');
          onlyTop = !!(ot && ot.checked);
        } catch (e) {}
        var picks = lsJson('pp_catalog_ai_picks_v1', []);
        var picksN = Array.isArray(picks) ? picks.length : 0;
        if (!q && !catScore && !city && !dir && !basis && !onlyTop && !picksN) return '';
        parts.push('Инструмент: каталог вузов и программ');
        if (q) parts.push('Поисковый запрос: «' + q.slice(0, 100) + '»');
        if (catScore) parts.push('Балл пользователя: ' + catScore);
        if (city) parts.push('Город: ' + city);
        if (dir) parts.push('Направление: ' + dir);
        if (basis) parts.push('Основа обучения: ' + basis);
        if (onlyTop) parts.push('Фильтр: только топ-вузы');
        if (picksN) parts.push('Выбрано программ для ИИ-сравнения: ' + picksN);
      } else if (f === 'tselevoe.html') {
        var tq = val('#tQuery');
        var tr = selectedText('#tRegion');
        var tc = selectedText('#tCustomer');
        var tl = selectedText('#tLevel');
        var tcount = txt('#tCount', 120);
        if (!tq && !tr && !tc && !tl && !tcount) return '';
        parts.push('Инструмент: страница «Целевое обучение: заказчики и целевые места»');
        if (tq) parts.push('Поиск: «' + tq.slice(0, 100) + '»');
        if (tr) parts.push('Регион: ' + tr);
        if (tc) parts.push('Заказчик: ' + tc.slice(0, 160));
        if (tl) parts.push('Уровень: ' + tl);
        if (tcount) parts.push('Результат фильтра: ' + tcount);
      } else if (f === 'cabinet.html') {
        var cabSel = val('#cabAiSelection');
        if (!cabSel) return '';
        parts.push('Инструмент: страница «Личный кабинет» (маршрут 5×5: экзамены, баллы, города, форма, интересы, стратегия и выбранные вузы; данные в браузере)');
        parts.push(cabSel.slice(0, 1200));
      } else if (f === 'semya.html') {
        var semSel = val('#semyaAiSelection');
        if (!semSel) return '';
        parts.push('Инструмент: страница «Семейный тест Родитель и ребёнок» (10 утверждений, ответы считаются в браузере)');
        parts.push(semSel.slice(0, 1200));
      } else if (f === 'olimpiady.html') {
        var oSearch = val('#oly-search');
        var oSubj = selectedText('#oly-subject');
        var oLevel = selectedText('#oly-level');
        var oVuz = selectedText('#oly-vuz');
        var oSel = val('#olyAiSelection');
        var oMeaning = !!(oSel || oSearch || oSubj || oLevel || oVuz);
        if (!oMeaning) return '';
        parts.push('Инструмент: страница «Олимпиады по направлениям (ОКСО)» (справочник связей ОКСО × предмет × вуз × официальное положение, 2026)');
        if (oSearch) parts.push('Поиск: «' + oSearch.slice(0, 80) + '»');
        if (oSubj) parts.push('Фильтр предмета: ' + oSubj);
        if (oLevel) parts.push('Фильтр уровня: ' + oLevel);
        if (oVuz) parts.push('Фильтр вуза: ' + oVuz);
        if (oSel) parts.push(oSel.slice(0, 1000));
      } else if (f === 'puls.html') {
        var pChart = txt('#pulsLevelTabs .puls-tab.active', 40) || 'Все';
        var pRank = txt('#pulsTabLabel', 120);
        var pLevel = selectedText('#pulsLevel');
        var pRegion = selectedText('#pulsRegion');
        var pVuz = selectedText('#pulsVuz');
        var pSearch = val('#pulsSearch');
        var pSel = val('#pulsAiSelection');
        var meaningful = !!(pSel || pLevel || pRegion || pVuz || pSearch || (pChart && pChart !== 'Все') || (pRank && pRank.indexOf('по заявлениям') === -1));
        if (!meaningful) return '';
        parts.push('Инструмент: страница «Пульс конкурса 2026» (официальные конкурсные списки Госуслуг, 2026)');
        if (pChart) parts.push('График согласий: уровень «' + pChart.slice(0, 40) + '»');
        if (pRank) parts.push(pRank);
        if (pLevel) parts.push('Фильтр уровня: ' + pLevel);
        if (pRegion) parts.push('Фильтр региона: ' + pRegion);
        if (pVuz) parts.push('Фильтр вуза: ' + pVuz);
        if (pSearch) parts.push('Поиск: «' + pSearch.slice(0, 80) + '»');
        if (pSel) parts.push(pSel.slice(0, 900));
      } else if (f === 'route.html') {
        var route = lsJson('pp_route_v1', null);
        var scoreInput = val('#score');
        if (!route && !scoreInput) return '';
        parts.push('Инструмент: маршрут поступления');
        if (route && typeof route === 'object') {
          if (typeof route.score === 'number') parts.push('Баллы маршрута: ' + route.score);
          if (Array.isArray(route.cities) && route.cities.length) parts.push('Города: ' + route.cities.slice(0, 5).map(function (x) { return String(x).slice(0, 40); }).join(', '));
          if (Array.isArray(route.interests) && route.interests.length) parts.push('Интересы: ' + route.interests.slice(0, 5).map(function (x) { return String(x).slice(0, 40); }).join(', '));
          if (Array.isArray(route.top5)) parts.push('В маршруте вузов: ' + route.top5.length);
        } else if (scoreInput) {
          parts.push('Введённый балл: ' + scoreInput);
        }
      } else {
        return '';
      }
    } catch (e) { return ''; }
    return parts.length > 1 ? (parts.join('. ') + '.').slice(0, 900) : '';
  }

  function linkify(text) {
    return esc(text).replace(/\[([^\]\n]{1,80})\]\((\/[a-z0-9][a-z0-9-]*\.html(?:#[a-z0-9-]+)?)\)/gi, function (m, label, url) {
      return '<a href="' + url + '">' + label + '</a>';
    });
  }

  function buildOutgoing(text) {
    var pd = pageData();
    var pageBlock = '[СТРАНИЦА]\nСтраница: ' + pd.title + '\nТема страницы: ' + pd.topic + '\nАдрес: ' + location.pathname;
    if (pd.description) pageBlock += '\nОписание страницы: ' + pd.description;

    var autoBlock = '';
    if (!state.autoContextOff) {
      var auto = collectPageContext();
      if (auto) autoBlock = '[КОНТЕКСТ СТРАНИЦЫ]\n' + auto.slice(0, 900);
    }

    var storedBlock = '';
    var catalogRaw = '';
    var ctx = getStoredContext();
    if (ctx) {
      if (ctx.context) storedBlock = '[КОНТЕКСТ ИНСТРУМЕНТА]\n' + String(ctx.context).trim().slice(0, 1500);
      var rows = normalizeRows(ctx.catalog_rows);
      if (rows.length) {
        var cat = {
          source: String(ctx.source || 'catalog_search'),
          user_score: (typeof ctx.user_score === 'number' && isFinite(ctx.user_score)) ? ctx.user_score : null,
          catalog_rows: rows
        };
        if (typeof ctx.total_found_before_limit === 'number' && isFinite(ctx.total_found_before_limit)) cat.total_found_before_limit = ctx.total_found_before_limit;
        catalogRaw = JSON.stringify(cat);
      }
    }

    var strict = '\n\nПравила: отвечай строго по теме этой страницы; если вопрос не по теме страницы, вежливо скажи, что помощник на этой странице помогает только по её теме, и предложи открыть полный чат /ai.html. Используй только факты из переданных блоков; если поля нет или null — так и скажи.';
    var tail = '\n\nВопрос пользователя: ' + text + strict;
    var budget = Math.max(800, 5900 - tail.length);
    var blocks = [];
    var used = 0;

    function addBlock(block) {
      block = String(block || '').trim();
      if (!block) return false;
      var rem = budget - used;
      if (rem < 60) return false;
      if (block.length > rem) block = block.slice(0, Math.max(0, rem - 1)) + '…';
      blocks.push(block);
      used += block.length + 2;
      return true;
    }

    addBlock(pageBlock);

    if (catalogRaw) {
      // Каталог добавляем только валидным JSON; если не хватает места — уменьшаем число строк.
      var reserve = (autoBlock || storedBlock) ? 650 : 0;
      var fitBudget = budget - used - reserve;
      var catalogBlock = '[КОНТЕКСТ КАТАЛОГА]\n' + catalogRaw;
      if (catalogBlock.length > fitBudget) {
        try {
          var parsed = JSON.parse(catalogRaw);
          var rowsArr = parsed.catalog_rows || [];
          catalogBlock = '';
          while (rowsArr.length > 1) {
            rowsArr.pop();
            var testBlock = '[КОНТЕКСТ КАТАЛОГА]\n' + JSON.stringify(parsed);
            if (testBlock.length <= fitBudget) { catalogBlock = testBlock; break; }
          }
          if (!catalogBlock) {
            var one = '[КОНТЕКСТ КАТАЛОГА]\n' + JSON.stringify(parsed);
            if (one.length <= budget - used - ((autoBlock || storedBlock) ? 500 : 0)) catalogBlock = one;
          }
        } catch (e) { catalogBlock = ''; }
      }
      if (catalogBlock) addBlock(catalogBlock);
    }

    addBlock(autoBlock);
    addBlock(storedBlock);
    return blocks.join('\n\n') + tail;
  }

  function scrollBottom() {
    if (msgsEl) msgsEl.scrollTop = msgsEl.scrollHeight;
  }

  function addMsg(role, text, opts) {
    opts = opts || {};
    var row = document.createElement('div');
    row.className = 'pp-aiw-row ' + role + (opts.error ? ' error' : '');
    var bubble = document.createElement('div');
    bubble.className = 'pp-aiw-msg';
    if (opts.typing) bubble.innerHTML = '<span class="pp-aiw-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="pp-aiw-sr">' + esc(opts.typing || 'думаю…') + '</span>';
    else if (role === 'assistant') renderRich(bubble, text);
    else bubble.textContent = text;
    row.appendChild(bubble);
    msgsEl.appendChild(row);
    scrollBottom();
    /* пузырь появляется пружиной из своего угла */
    if (window.PP && !PP.reduced()) PP.spring(bubble, { y: 0, scale: 1, opacity: 1 }, { from: { y: 6, scale: 0.96, opacity: 0 }, response: 0.36 });
    return row;
  }

  /* Генеративный рендер ответа: не сплошной текст, а структура — абзацы, списки, акценты, ссылки. */
  function renderRich(bubble, text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    var list = null;
    function inline(s) {
      return linkify(s).replace(/\*\*([^*\n]{1,120})\*\*/g, '<b>$1</b>').replace(/`([^`\n]{1,80})`/g, '<code>$1</code>');
    }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) { list = null; continue; }
      var m = line.match(/^(?:[-*•—]|\d+[.)])\s+(.*)$/);
      if (m) {
        var tag = /^\d/.test(line) ? 'OL' : 'UL';
        if (!list || list.tagName !== tag) { list = document.createElement(tag); bubble.appendChild(list); }
        var li = document.createElement('li'); li.innerHTML = inline(m[1]); list.appendChild(li);
        continue;
      }
      list = null;
      var hm = line.match(/^#{1,4}\s+(.+)$/), bm = line.match(/^\*\*([^*\n]{1,80})\*\*[.!]?$/);
      if (hm || bm) { var h = document.createElement('h4'); h.textContent = hm ? hm[1] : bm[1]; bubble.appendChild(h); continue; }
      var p = document.createElement('p');
      p.className = (line.length <= 90 && /:$/.test(line)) ? 'pp-aiw-lead' : '';
      p.innerHTML = inline(line);
      bubble.appendChild(p);
    }
      if (bubble.childNodes.length) {
        var links = bubble.querySelectorAll('a[href^="/"]');
        if (links.length) {
          var actRow = document.createElement('div');
          actRow.className = 'pp-aiw-genacts';
          var seenHref = {};
          for (var li2 = 0; li2 < links.length && actRow.childNodes.length < 3; li2++) {
            var hr = links[li2].getAttribute('href');
            if (!hr || seenHref[hr]) continue;
            seenHref[hr] = true;
            var pill = document.createElement('a');
            pill.className = 'pp-aiw-genpill';
            pill.href = hr;
            pill.textContent = (links[li2].textContent || hr).replace(/\s*→\s*$/, '') + ' →';
            actRow.appendChild(pill);
          }
          if (actRow.childNodes.length) bubble.appendChild(actRow);
        }
      }
      if (!bubble.childNodes.length) bubble.textContent = text;
  }

  function currentContextText() {
    var parts = [];
    var ctx = getStoredContext();
    if (ctx) {
      if (ctx.context) parts.push(String(ctx.context).replace(/\s+/g, ' ').trim());
      else if (ctx.catalog_rows && ctx.catalog_rows.length) parts.push('Передано строк каталога: ' + ctx.catalog_rows.length);
    }
    if (!state.autoContextOff) {
      var auto = collectPageContext();
      if (auto) parts.push(auto);
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  function updateContextBadge() {
    if (!ctxEl) return;
    var text = currentContextText();
    if (!text) {
      ctxEl.hidden = true;
      ctxEl.innerHTML = '';
      return;
    }
    ctxEl.hidden = false;
    var cleanText = text.replace(/Инструмент:\s*/gi, '');
    ctxEl.innerHTML = '<span><b>Учтено:</b> ' + esc(cleanText.slice(0, 130)) + (cleanText.length > 130 ? '…' : '') + '</span>' +
      '<button type="button" class="pp-aiw-ctx-clear" id="ppAiCtxClear">Убрать</button>';
    var btn = ctxEl.querySelector('#ppAiCtxClear');
    if (btn) btn.addEventListener('click', function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      state.autoContextOff = true;
      try {
        sessionStorage.removeItem(CONTEXT_KEY);
        sessionStorage.removeItem(ALT_CONTEXT_KEY);
      } catch (e) {}
      updateContextBadge();
    });
  }

  function openPanel() {
    if (!panelEl.hidden) return;
    panelEl.hidden = false;
    fabEl.hidden = true;
    if (backdropEl) backdropEl.hidden = false;
    fabEl.setAttribute('aria-expanded', 'true');
    state.open = true;
    updateContextBadge();
    scrollBottom();
    animatePanelIn();
    try { inputEl.focus(); } catch (e) {}
  }

  var sheetMq = window.matchMedia ? window.matchMedia('(max-width:600px)') : null;
  function isSheet() { return !!(sheetMq && sheetMq.matches); }
  var motion = function () { return !!(window.PP && !PP.reduced()); };

  /* Вход: на десктопе панель вырастает из кнопки (правый нижний угол), на телефоне — шторка снизу. */
  function animatePanelIn() {
    if (!motion()) return;
    if (isSheet()) PP.spring(panelEl, { y: 0, opacity: 1 }, { from: { y: panelEl.offsetHeight || 480, opacity: 1 }, response: 0.42, damping: 0.86 });
    else PP.spring(panelEl, { x: 0, y: 0, scale: 1, opacity: 1 }, { from: { x: 8, y: 8, scale: 0.96, opacity: 0 }, response: 0.38 });
    if (backdropEl) PP.spring(backdropEl, { opacity: 1 }, { from: { opacity: 0 }, response: 0.3 });
  }

  /* Выход — тем же путём, что вход. Если закрыли жестом, продолжаем с текущей позиции и скорости пальца. */
  function closePanel() {
    if (panelEl.hidden) return;
    fabEl.setAttribute('aria-expanded', 'false');
    state.open = false;
    var y0 = drag.y, v0 = drag.v;
    drag.y = 0; drag.v = 0;
    if (!motion()) { hidePanel(); try { fabEl.focus(); } catch (e) {} return; }
    var H = panelEl.offsetHeight || 480;
    if (isSheet()) PP.spring(panelEl, { y: H, opacity: 1 }, { from: { y: y0 }, velocity: { y: v0 }, response: 0.38, done: hidePanel });
    else PP.spring(panelEl, { x: 8, y: 8, scale: 0.96, opacity: 0 }, { from: { y: y0 }, velocity: { y: v0 }, response: 0.26, done: hidePanel });
    if (backdropEl && !backdropEl.hidden) PP.spring(backdropEl, { opacity: 0 }, { response: 0.22, done: function () { backdropEl.hidden = true; backdropEl.style.opacity = ''; } });
  }

  function hidePanel() {
    panelEl.hidden = true;
    panelEl.style.opacity = ''; panelEl.style.transform = '';
    if (backdropEl) { backdropEl.hidden = true; backdropEl.style.opacity = ''; }
    fabEl.hidden = false;
    if (motion()) PP.spring(fabEl, { scale: 1, opacity: 1 }, { from: { scale: 0.8, opacity: 0 }, response: 0.4, damping: 0.8 });
    try { fabEl.focus({ preventScroll: true }); } catch (e) {} /* фокус возвращается на кнопку после закрытия */
  }

  /* Шторка: тянется за пальцем 1:1, вверх — резинка, отпускание — проекция по инерции. */
  var drag = { id: 0, y: 0, v: 0, x0: 0, y0: 0, hist: [], active: false };
  function rubber(over, dim) { var c = 0.55; return over * dim * c / (dim + c * Math.abs(over)); }
  function dragStart(e) {
    if (!isSheet() || !state.open || (e.button && e.button !== 0)) return;
    if (!e.target.closest || !e.target.closest('.pp-aiw-head') || e.target.closest('a,button')) return;
    drag.active = true; drag.id = e.pointerId; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.y = 0; drag.v = 0;
    drag.hist = [{ y: e.clientY, t: performance.now() }]; /* короткая история жеста — для устойчивой скорости */
    try { panelEl.setPointerCapture(e.pointerId); } catch (err) {}
    if (window.PP && PP.stop) PP.stop(panelEl); /* жест забирает шторку у пружины */
    panelEl.style.transition = 'none';
    e.preventDefault();
  }
  function dragMove(e) {
    if (!drag.active || e.pointerId !== drag.id) return;
    var dy = e.clientY - drag.y0, dx = e.clientX - drag.x0;
    if (Math.abs(dx) > Math.abs(dy) + 24) return;
    var H = panelEl.offsetHeight || 480;
    drag.y = dy > 0 ? dy : rubber(dy, H);
    var t = performance.now(), h = drag.hist;
    h.push({ y: e.clientY, t: t });
    while (h.length > 2 && t - h[0].t > 120) h.shift(); /* окно ~120 мс, как у Apple: скорость не дёргается на одном событии */
    var a = h[0], z = h[h.length - 1];
    if (z.t - a.t > 4) drag.v = (z.y - a.y) / ((z.t - a.t) / 1000);
    panelEl.style.transform = 'translate3d(0,' + drag.y.toFixed(1) + 'px,0)';
    panelEl.style.opacity = (1 - Math.max(0, drag.y) / H * 0.45).toFixed(3);
  }
  function dragEnd(e) {
    if (!drag.active || (e && e.pointerId != null && e.pointerId !== drag.id)) return;
    drag.active = false;
    try { panelEl.releasePointerCapture(drag.id); } catch (err) {}
    var H = panelEl.offsetHeight || 480;
    var projected = drag.y + drag.v / 1000 * 0.998 / (1 - 0.998);
    if (drag.y > H * 0.32 || projected > H * 0.55 || drag.v > 520) closePanel();
    else if (motion()) PP.spring(panelEl, { y: 0, opacity: 1 }, { response: 0.4, damping: 0.8 });
    else { panelEl.style.transform = ''; panelEl.style.opacity = ''; }
    drag.y = 0; drag.v = 0;
  }

  function togglePanel() {
    if (panelEl.hidden) openPanel(); else closePanel();
  }

  function saveHandoff() {
    var ctx = getStoredContext();
    var pd = pageData();
    var auto = state.autoContextOff ? '' : collectPageContext();
    var contextParts = [];
    if (auto) contextParts.push('Данные страницы (сняты автоматически): ' + auto);
    if (ctx && ctx.context) contextParts.push(String(ctx.context).trim());
    var contextText = contextParts.join('\n').slice(0, 2400);

    var messages = state.messages.slice();
    var pending = state.pendingQuestion || (inputEl ? inputEl.value.trim() : '');
    if (pending && messages.length) {
      var last = messages[messages.length - 1];
      if (last && last.role === 'user' && last.text === pending) messages.pop();
    }
    if (!pending && !messages.length && ctx && (ctx.question || ctx.default_prompt)) {
      pending = String(ctx.question || ctx.default_prompt || '').slice(0, 280);
    }
    messages = messages.slice(-MAX_STORED_MESSAGES).map(function (m) {
      return { role: m.role, text: String(m.text || '').slice(0, 2000) };
    });
    var hist = state.history.slice(-HISTORY_LIMIT).map(function (h) {
      return { role: h.role, content: String(h.content || '').slice(0, 2000) };
    });

    var rows = ctx ? normalizeRows(ctx.catalog_rows) : [];
    var payload = {
      created_at: Date.now(),
      source: (ctx && ctx.source) || ('widget_' + pd.file.replace('.html', '')),
      context: contextText,
      question: String(pending || '').slice(0, 280),
      default_prompt: String(pending || '').slice(0, 280),
      messages: messages,
      history: hist,
      catalog_rows: rows.length ? rows : null,
      user_score: (ctx && typeof ctx.user_score === 'number' && isFinite(ctx.user_score)) ? ctx.user_score : null,
      total_found_before_limit: (ctx && typeof ctx.total_found_before_limit === 'number' && isFinite(ctx.total_found_before_limit)) ? ctx.total_found_before_limit : null,
      page: { file: pd.file, title: pd.title, topic: pd.topic, url: location.pathname }
    };
    try {
      var raw = JSON.stringify(payload);
      sessionStorage.setItem(CONTEXT_KEY, raw);
      sessionStorage.setItem(ALT_CONTEXT_KEY, raw);
    } catch (e) {}
  }

  function openFullChat() {
    saveHandoff();
    window.location.href = '/ai.html';
  }

  function send(text) {
    text = String(text || '').trim();
    if (!text || state.busy) return;
    if (text.length > MAX_LEN) {
      addMsg('assistant', 'Слишком длинный вопрос — сократи до ' + MAX_LEN + ' символов.', { error: true });
      return;
    }
    addMsg('user', text);
    state.messages.push({ role: 'user', text: text });
    state.pendingQuestion = text;
    if (inputEl) inputEl.value = '';
    state.busy = true;
    sendBtn.disabled = true;
    var typing = addMsg('assistant', '', { typing: 'думаю…' });
    var outgoing = buildOutgoing(text);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 75000) : null;
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: outgoing, history: state.history.slice(-HISTORY_LIMIT) }),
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
        state.messages.push({ role: 'assistant', text: answer });
        state.history.push({ role: 'user', content: text });
        state.history.push({ role: 'assistant', content: answer });
        if (state.history.length > HISTORY_LIMIT) state.history = state.history.slice(-HISTORY_LIMIT);
        state.pendingQuestion = '';
      } else {
        var msg = 'Не получилось получить ответ. Вопрос сохранён — попробуй ещё раз чуть позже или [открой полный чат →](/ai.html).';
        if (res.status === 429) {
          var errCode = (res.data && res.data.error) || '';
          msg = (errCode === 'too fast'
            ? 'Не так быстро — подожди пару секунд и отправь вопрос снова.'
            : 'Слишком много вопросов подряд. Подожди немного и попробуй снова.') +
            ' Вопрос сохранён: [открыть полный чат →](/ai.html).';
        } else if (res.status === 403) {
          msg = 'Запрос отклонён. Открой страницу на pyatnapyat.ru и попробуй снова. Вопрос сохранён: [открыть полный чат →](/ai.html).';
        } else if (res.status >= 500) {
          msg = 'ИИ-помощник временно недоступен. Попробуй через пару минут. Вопрос сохранён: [открыть полный чат →](/ai.html).';
        }
        addMsg('assistant', msg, { error: true });
      }
      state.busy = false;
      sendBtn.disabled = false;
      updateContextBadge();
      try { inputEl.focus(); } catch (e) {}
    }).catch(function () {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      if (timer) clearTimeout(timer);
      state.busy = false;
      sendBtn.disabled = false;
      addMsg('assistant', 'Не удалось связаться с ИИ. Проверь соединение и попробуй ещё раз. Вопрос сохранён: [открыть полный чат →](/ai.html).', { error: true });
      updateContextBadge();
    });
  }

  function mount() {
    // Убираем старые плавающие ссылки, чтобы не было двух кнопок
    Array.prototype.forEach.call(document.querySelectorAll('.pp-ai-fab'), function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
    });

    var pd = pageData();
    var style = document.createElement('style');
    style.id = 'pp-aiw-style';
    style.textContent = '' +
      '.pp-aiw{position:fixed;right:20px;bottom:20px;z-index:2600;font-family:"Onest",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f8fafc}' +
      '.pp-aiw *{box-sizing:border-box}' +
      '.pp-aiw-fab{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:11px 18px;border-radius:999px;background:#0f172a;color:#fff;border:1px solid #334155;box-shadow:0 10px 25px rgba(15,23,42,.32);font:600 13.5px/1 "Onest",system-ui,sans-serif;cursor:pointer;white-space:nowrap;transition:transform .15s,background .15s}' +
      '.pp-aiw-fab:hover{background:#1e293b;transform:translateY(-2px)}' +
      '.pp-aiw-fab[hidden]{display:none}' +
      '.pp-aiw-spark{color:#38bdf8;font-size:15px;line-height:1}' +
      '.pp-aiw-fab:focus-visible,.pp-aiw-panel button:focus-visible,.pp-aiw-panel input:focus-visible,.pp-aiw-panel a:focus-visible{outline:none;box-shadow:0 0 0 3px #38bdf8,0 0 0 5px #0f172a}' +
      '.pp-aiw-backdrop{display:none}' +
      '.pp-aiw-panel{position:fixed;right:20px;bottom:20px;width:364px;height:500px;max-width:calc(100vw - 32px);max-height:calc(100vh - 40px);display:flex;flex-direction:column;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:18px;box-shadow:0 22px 50px rgba(2,6,23,.45);overflow:hidden;animation:ppAiPop .18s ease-out}' +
      '.pp-aiw-panel[hidden]{display:none}' +
      '.pp-aiw-head{flex-shrink:0;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;padding:12px 13px 11px;background:#1e293b;border-bottom:1px solid #334155}' +
      '.pp-aiw-head-text{min-width:0;flex:1 1 auto}' +
      '.pp-aiw-title{font:700 13px/1.25 "Onest",system-ui,sans-serif;color:#fff;letter-spacing:-.01em}' +
      '.pp-aiw-badge{margin-top:3px;font:500 10.5px/1.35 "Onest",system-ui,sans-serif;color:#94a3b8;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
      '.pp-aiw-head-actions{flex-shrink:0;display:flex;gap:6px}' +
      '.pp-aiw-icon{width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;background:#334155;color:#e2e8f0;border:0;border-radius:7px;font:600 14px/1 "Onest",system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
      '.pp-aiw-icon:hover{background:#475569;color:#fff}' +
      '.pp-aiw-ctx{flex-shrink:0;display:flex;gap:8px;align-items:flex-start;justify-content:space-between;padding:7px 12px;border-bottom:1px solid #1e293b;background:#172033;font-size:10.5px;line-height:1.4;color:#cbd5e1}' +
      '.pp-aiw-ctx[hidden]{display:none}' +
      '.pp-aiw-ctx b{color:#e2e8f0;font-weight:700}' +
      '.pp-aiw-ctx-clear{flex-shrink:0;border:0;background:none;padding:0;color:#7dd3fc;font:700 10.5px/1.4 "Onest",system-ui,sans-serif;text-decoration:underline;cursor:pointer}' +
      '.pp-aiw-chips{flex-shrink:0;display:flex;flex-direction:column;gap:5px;max-height:146px;overflow-y:auto;padding:9px 11px;background:#0f172a;border-bottom:1px solid #1e293b}' +
      '.pp-aiw-chip{width:100%;text-align:left;padding:6px 9px;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:8px;font:500 11.5px/1.35 "Onest",system-ui,sans-serif;cursor:pointer;transition:border-color .15s,background .15s,color .15s}' +
      '.pp-aiw-chip:hover{border-color:#38bdf8;background:#1e3a8a;color:#fff}' +
      '.pp-aiw-chip:disabled{opacity:.55;cursor:not-allowed}' +
      '.pp-aiw-msgs{flex:1 1 auto;min-height:110px;overflow-y:auto;padding:11px;display:flex;flex-direction:column;gap:8px;background:#0f172a}' +
      '.pp-aiw-row{display:flex}' +
      '.pp-aiw-row.user{justify-content:flex-end}' +
      '.pp-aiw-row.assistant{justify-content:flex-start}' +
      '.pp-aiw-msg{max-width:90%;padding:8px 10px;border-radius:12px;font-size:12px;line-height:1.45;overflow-wrap:anywhere}' +
      '.pp-aiw-row.user .pp-aiw-msg{background:#2563eb;color:#fff;border-bottom-right-radius:4px}' +
      '.pp-aiw-row.assistant .pp-aiw-msg{background:#1e293b;color:#e2e8f0;border-bottom-left-radius:4px}' +
      '.pp-aiw-row.error .pp-aiw-msg{background:#3b1d24;color:#fecaca;border:1px solid #7f1d1d}' +
      '.pp-aiw-msg a{color:#7dd3fc;font-weight:700;text-decoration:underline;text-underline-offset:2px}' +
      '.pp-aiw-dots{letter-spacing:2px;font-weight:700;color:#7dd3fc}' +
      '.pp-aiw-form{flex-shrink:0;display:flex;gap:7px;padding:9px 11px;background:#1e293b;border-top:1px solid #334155}' +
      '.pp-aiw-input{flex:1;min-width:0;min-height:38px;padding:8px 10px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:8px;font:500 12.5px/1.35 "Onest",system-ui,sans-serif;outline:none}' +
      '.pp-aiw-input::placeholder{color:#64748b}' +
      '.pp-aiw-input:focus{border-color:#38bdf8}' +
      '.pp-aiw-send{flex-shrink:0;width:40px;min-height:38px;padding:0;border:0;border-radius:8px;background:#2563eb;color:#fff;font:700 16px/1 "Onest",system-ui,sans-serif;cursor:pointer}' +
      '.pp-aiw-send:hover{background:#1d4ed8}' +
      '.pp-aiw-send:disabled{opacity:.5;cursor:not-allowed}' +
      '.pp-aiw-foot{flex-shrink:0;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:0 12px 9px;background:#1e293b;font-size:10px;line-height:1.35;color:#94a3b8}' +
      '.pp-aiw-foot a{color:#7dd3fc;font-weight:700;text-decoration:none;white-space:nowrap}' +
      '.pp-aiw-foot a:hover{text-decoration:underline}' +
      '@keyframes ppAiPop{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}' +
      '@keyframes ppAiSheetUp{from{transform:translateY(100%);opacity:.7}to{transform:translateY(0);opacity:1}}' +
      '@media(max-width:600px){' +
        '.pp-aiw{right:12px;bottom:12px}' +
        '.pp-aiw-fab{min-height:44px;padding:10px 15px;font-size:13px}' +
        '.pp-aiw-backdrop:not([hidden]){display:block;position:fixed;inset:0;z-index:0;background:rgba(2,6,23,.55)}' +
        '.pp-aiw-panel{left:0;right:0;bottom:0;width:auto;max-width:none;height:min(82vh,620px);max-height:82vh;border-radius:20px 20px 0 0;border-left:0;border-right:0;border-bottom:0;padding-bottom:env(safe-area-inset-bottom,0px);z-index:1;animation:none!important;will-change:transform}' +
        '.pp-aiw-head{padding:15px 13px 11px;position:relative;touch-action:none}' +
        '.pp-aiw-head::before{content:"";position:absolute;top:6px;left:50%;width:38px;height:4px;margin-left:-19px;border-radius:999px;background:#475569}' +
        '.pp-aiw-chips{max-height:140px}' +
        '.pp-aiw-msgs{min-height:100px}' +
      '}' +
      '@media(max-width:360px){.pp-aiw-fab-label{display:none}.pp-aiw-fab{padding:12px 14px}}' +
      '@media(prefers-reduced-motion:reduce){.pp-aiw-panel,.pp-aiw-fab{animation:none!important;transition:none!important}}'

      /* Product 2027: светлая панель, индиго-акцент, Inter */
      + '.pp-aiw{font-family:"Inter",system-ui,sans-serif!important;color:#09090B!important}'
      + '.pp-aiw .pp-aiw-fab{background:#09090B!important;color:#fff!important;border:0!important;border-radius:12px!important;box-shadow:0 8px 24px rgba(9,9,11,.18)!important;font:600 13px/1 "Inter",sans-serif!important;min-height:44px!important;padding:11px 16px!important}'
      + '.pp-aiw .pp-aiw-fab:hover{background:#27272A!important;transform:translateY(-1px)!important}'
      + '.pp-aiw .pp-aiw-fab .pp-aiw-spark{color:#C7D2FE!important}'
      + '.pp-aiw .pp-aiw-panel{background:#fff!important;color:#09090B!important;border:1px solid #E4E4E7!important;border-radius:16px!important;box-shadow:0 1px 0 rgba(255,255,255,.9) inset,0 24px 60px rgba(9,9,11,.18)!important;-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);animation:none!important;transform-origin:100% 100%}'
      + '.pp-aiw .pp-aiw-head{background:transparent!important;border-bottom:1px solid rgba(9,9,11,.06)!important;padding:13px 14px 12px!important}'
      + '.pp-aiw .pp-aiw-title{color:#09090B!important;font:650 13.5px/1.25 "Inter",sans-serif!important;display:flex;align-items:center;gap:6px}'
      + '.pp-aiw .pp-aiw-title .pp-aiw-spark{color:#4F46E5!important;display:inline-flex}'
      + '.pp-aiw .pp-aiw-badge{color:#71717A!important;font:500 10.5px/1.4 "Inter",sans-serif!important}'
      + '.pp-aiw .pp-aiw-icon{background:#F4F4F5!important;color:#52525B!important;border-radius:8px!important;width:28px!important;height:28px!important}'
      + '.pp-aiw .pp-aiw-icon:hover{background:#E4E4E7!important;color:#09090B!important}'
      + '.pp-aiw .pp-aiw-ctx{background:rgba(9,9,11,.03)!important;border-bottom:1px solid rgba(9,9,11,.06)!important;color:#52525B!important}'
      + '.pp-aiw .pp-aiw-ctx b{color:#09090B!important}'
      + '.pp-aiw .pp-aiw-ctx-clear{color:#4F46E5!important}'
      + '.pp-aiw .pp-aiw-chips{background:transparent!important;border-bottom:1px solid rgba(9,9,11,.06)!important}'
      + '.pp-aiw .pp-aiw-chip{background:#FAFAFA!important;border:1px solid #E4E4E7!important;color:#3F3F46!important;border-radius:9px!important;font:500 11.5px/1.35 "Inter",sans-serif!important}'
      + '.pp-aiw .pp-aiw-chip:hover{border-color:#C7D2FE!important;background:#EEF2FF!important;color:#3730A3!important}'
      + '.pp-aiw .pp-aiw-msgs{background:transparent!important}'
      + '.pp-aiw .pp-aiw-row.user .pp-aiw-msg{background:#09090B!important;color:#fff!important;border-radius:12px 12px 4px 12px!important}'
      + '.pp-aiw .pp-aiw-row.assistant .pp-aiw-msg{background:#EEF2FF!important;color:#1E1B4B!important;border:1px solid #C7D2FE!important;border-radius:12px 12px 12px 4px!important}'
      + '.pp-aiw .pp-aiw-row.error .pp-aiw-msg{background:#FEF2F2!important;color:#991B1B!important;border:1px solid #FECACA!important}'
      + '.pp-aiw .pp-aiw-msg a{color:#4F46E5!important}'
      + '.pp-aiw .pp-aiw-dots{display:inline-flex;align-items:center;gap:3px;height:14px}'
      + '.pp-aiw .pp-aiw-dots i{width:6px;height:6px;border-radius:50%;background:#4F46E5;animation:ppDot 1.2s ease-in-out infinite}'
      + '.pp-aiw .pp-aiw-dots i:nth-child(2){animation-delay:.15s}.pp-aiw .pp-aiw-dots i:nth-child(3){animation-delay:.3s}'
      + '@keyframes ppDot{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-4px);opacity:1}}'
      + '.pp-aiw-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}'
      + '.pp-aiw .pp-aiw-msg p{margin:0}.pp-aiw .pp-aiw-msg p+p{margin-top:6px}.pp-aiw .pp-aiw-msg p.pp-aiw-lead{font-weight:600;color:#1E1B4B}'
      + '.pp-aiw .pp-aiw-msg h4{margin:6px 0 2px;font:650 12px/1.3 "Inter",sans-serif;color:#312E81}.pp-aiw .pp-aiw-msg h4:first-child{margin-top:0}'
      + '.pp-aiw .pp-aiw-msg ul,.pp-aiw .pp-aiw-msg ol{margin:4px 0 0;padding-left:16px;display:grid;gap:3px}.pp-aiw .pp-aiw-msg li{font-size:12px;line-height:1.45}'
      + '.pp-aiw .pp-aiw-msg b{color:#312E81;font-weight:650}.pp-aiw .pp-aiw-msg code{font:600 11px/1.3 "JetBrains Mono",ui-monospace,monospace;background:rgba(79,70,229,.08);padding:1px 4px;border-radius:4px}'
      + '.pp-aiw .pp-aiw-genacts{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;padding-top:7px;border-top:1px solid rgba(79,70,229,.14)}'
      + '.pp-aiw .pp-aiw-genpill{display:inline-flex;align-items:center;height:25px;padding:0 9px;border-radius:999px;background:#fff;border:1px solid #C7D2FE;color:#4338CA!important;font:600 10.5px/1 "Inter",sans-serif;text-decoration:none!important;transition:background .15s,transform .16s ease}'
      + '.pp-aiw .pp-aiw-genpill:hover{background:#4F46E5;border-color:#4F46E5;color:#fff!important}'
      + '.pp-aiw .pp-aiw-row.user .pp-aiw-msg{transform-origin:100% 100%}.pp-aiw .pp-aiw-row.assistant .pp-aiw-msg{transform-origin:0 100%}'
      + '.pp-aiw .pp-aiw-backdrop{will-change:opacity}'
      + '@media (prefers-reduced-motion:reduce){.pp-aiw .pp-aiw-dots i{animation:none!important}.pp-aiw .pp-aiw-dots i:nth-child(2){opacity:.2}.pp-aiw .pp-aiw-dots i:nth-child(3){opacity:.1}}'
      + '@media (prefers-reduced-transparency:reduce){.pp-aiw .pp-aiw-panel{background:#fff!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;border-color:#E4E4E7!important}}'
      + '.pp-aiw .pp-aiw-form{background:rgba(9,9,11,.03)!important;border-top:1px solid rgba(9,9,11,.06)!important}'
      + '.pp-aiw .pp-aiw-input{background:#fff!important;color:#09090B!important;border:1px solid #E4E4E7!important;border-radius:9px!important;font:500 12.5px/1.35 "Inter",sans-serif!important}'
      + '.pp-aiw .pp-aiw-input:focus{border-color:#4F46E5!important;box-shadow:0 0 0 3px rgba(79,70,229,.14)!important}'
      + '.pp-aiw .pp-aiw-input::placeholder{color:#A1A1AA!important}'
      + '.pp-aiw .pp-aiw-send{background:#4F46E5!important;border-radius:9px!important}'
      + '.pp-aiw .pp-aiw-send:hover{background:#4338CA!important}'
      + '.pp-aiw .pp-aiw-foot{background:rgba(9,9,11,.03)!important;color:#71717A!important;padding:0 12px 11px!important}'
      + '.pp-aiw .pp-aiw-foot a{color:#4F46E5!important}'
      + '@media(max-width:600px){.pp-aiw .pp-aiw-panel{border-radius:18px 18px 0 0!important;left:0;right:0;bottom:0}.pp-aiw .pp-aiw-backdrop:not([hidden]){background:rgba(9,9,11,.35)!important}.pp-aiw .pp-aiw-head::before{background:#D4D4D8!important}}'
      + '.pp-aiw button:focus-visible,.pp-aiw input:focus-visible,.pp-aiw a:focus-visible{outline:none!important;box-shadow:0 0 0 3px rgba(79,70,229,.25)!important}';

    document.head.appendChild(style);

    wrap = document.createElement('div');
    wrap.id = 'ppAiWidget';
    wrap.className = 'pp-aiw';
    wrap.innerHTML =
      '<div class="pp-aiw-backdrop" id="ppAiBackdrop" hidden></div>' +
      '<button type="button" class="pp-aiw-fab" id="ppAiFab" aria-expanded="false" aria-controls="ppAiPanel"><span class="pp-aiw-spark" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/></svg></span><span class="pp-aiw-fab-label">Спросить ИИ</span></button>' +
      '<section class="pp-aiw-panel" id="ppAiPanel" role="dialog" aria-modal="false" aria-label="ИИ-помощник по странице" hidden>' +
        '<div class="pp-aiw-head">' +
          '<div class="pp-aiw-head-text">' +
            '<div class="pp-aiw-title"><span class="pp-aiw-spark" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/></svg></span> ИИ-помощник «Пять на пять»</div>' +
            '<div class="pp-aiw-badge" id="ppAiBadge">Тема: ' + esc(pd.topic.replace(/:\s+/g, ' — ')) + '</div>' +
          '</div>' +
          '<div class="pp-aiw-head-actions">' +
            '<a href="/ai.html" id="ppAiExpand" class="pp-aiw-icon" title="Открыть полный чат" aria-label="Открыть полный чат">↗</a>' +
            '<button type="button" id="ppAiClose" class="pp-aiw-icon" title="Свернуть" aria-label="Свернуть">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="pp-aiw-ctx" id="ppAiCtx" hidden></div>' +
        '<div class="pp-aiw-chips" id="ppAiChips" aria-label="Быстрые вопросы по теме страницы"></div>' +
        '<div class="pp-aiw-msgs" id="ppAiMsgs" aria-live="polite">' +
          '<div class="pp-aiw-row assistant"><div class="pp-aiw-msg">Привет! Я вижу, на какой странице ты сейчас. Выбери быстрый вопрос выше или напиши свой по этой теме — отвечу кратко и по делу.</div></div>' +
        '</div>' +
        '<form class="pp-aiw-form" id="ppAiForm" autocomplete="off">' +
          '<input class="pp-aiw-input" id="ppAiInput" type="text" maxlength="600" placeholder="Задай вопрос по этой теме…" aria-label="Вопрос ИИ-помощнику">' +
          '<button class="pp-aiw-send" id="ppAiSend" type="submit" aria-label="Отправить вопрос">→</button>' +
        '</form>' +
        '<div class="pp-aiw-foot"><span>Ответ справочный, не гарантия поступления</span><a href="/ai.html" id="ppAiOpenFull">Открыть полный чат →</a></div>' +
      '</section>';
    document.body.appendChild(wrap);

    panelEl = wrap.querySelector('#ppAiPanel');
    fabEl = wrap.querySelector('#ppAiFab');
    backdropEl = wrap.querySelector('#ppAiBackdrop');
    msgsEl = wrap.querySelector('#ppAiMsgs');
    ctxEl = wrap.querySelector('#ppAiCtx');
    inputEl = wrap.querySelector('#ppAiInput');
    sendBtn = wrap.querySelector('#ppAiSend');

    var chips = wrap.querySelector('#ppAiChips');
    pd.questions.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pp-aiw-chip';
      b.textContent = item[0];
      b.title = item[1];
      b.addEventListener('click', function () {
        if (state.busy) return;
        openPanel();
        send(item[1]);
      });
      chips.appendChild(b);
    });

    panelEl.addEventListener('pointerdown', dragStart);
    panelEl.addEventListener('pointermove', dragMove);
    panelEl.addEventListener('pointerup', dragEnd);
    panelEl.addEventListener('pointercancel', dragEnd);
    fabEl.addEventListener('click', togglePanel);
    wrap.querySelector('#ppAiClose').addEventListener('click', closePanel);
    if (backdropEl) backdropEl.addEventListener('click', closePanel);
    wrap.querySelector('#ppAiForm').addEventListener('submit', function (e) {
      e.preventDefault();
      send(inputEl.value);
    });
    var openFull = wrap.querySelector('#ppAiOpenFull');
    if (openFull) openFull.addEventListener('click', function (e) {
      e.preventDefault();
      openFullChat();
    });
    var expand = wrap.querySelector('#ppAiExpand');
    if (expand) expand.addEventListener('click', function (e) {
      e.preventDefault();
      openFullChat();
    });
    msgsEl.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href="/ai.html"]') : null;
      if (!a) return;
      e.preventDefault();
      openFullChat();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.open) closePanel();
    });
    document.addEventListener('click', function (e) {
      if (!state.open) return;
      var path = e.composedPath ? e.composedPath() : [];
      if (wrap.contains(e.target) || path.indexOf(wrap) !== -1) return;
      closePanel();
    });
    document.addEventListener('change', function (e) {
      if (state.open && !wrap.contains(e.target)) updateContextBadge();
    });
    document.addEventListener('input', function (e) {
      if (!state.open || wrap.contains(e.target)) return;
      if (badgeTimer) clearTimeout(badgeTimer);
      badgeTimer = setTimeout(updateContextBadge, 350);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
