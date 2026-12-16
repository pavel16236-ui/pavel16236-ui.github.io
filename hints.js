/* Подсказки «Пять на пять»: без LLM, API-ключей и свободного чата.
   Все ответы считаются в браузере по сохранённому маршруту и проверенным данным приказов 2026. */
(function (global) {
  'use strict';

  var NOTE = 'Источник: приказы и конкурсные списки 2026. Это сравнение с баллами зачисленных, а не вероятность поступления и не гарантия.';

  var LIST = [
    { id: 'where', label: 'Куда я прохожу?' },
    { id: 'why', label: 'Почему первый вуз?' },
    { id: 'improve', label: 'Что подтянуть?' },
    { id: 'plus10', label: 'Что даст +10 баллов?' },
    { id: 'week', label: 'Что делать на этой неделе?' },
    { id: 'order', label: 'Как читать приказ?' },
    { id: 'honesty', label: 'Насколько это надёжно?' }
  ];

  var STRAT = { 'надежно': 'Надёжно', 'баланс': 'Баланс', 'амбициозно': 'Амбициозно' };

  function fmt(n) {
    return new Intl.NumberFormat('ru-RU').format(n);
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2];
  }

  function vuzTxt(n) {
    return n + ' ' + plural(n, ['вуз', 'вуза', 'вузов']);
  }

  function progTxt(n) {
    return fmt(n) + ' ' + plural(n, ['направление', 'направления', 'направлений']);
  }

  function stratLabel(strategy) {
    return STRAT[strategy] || 'Баланс';
  }

  function hasRoute(route) {
    return !!(route && Array.isArray(route.top5) && route.top5.length && route.top5[0].programs && route.top5[0].programs.length);
  }

  function statusFor(score, mn, md) {
    if (score >= md) {
      var d = score - md;
      return { label: 'Выше медианы', cls: 'good', delta: d ? '+' + d + ' к медиане' : 'на уровне медианы' };
    }
    if (score >= mn) {
      return { label: 'Ниже медианы', cls: 'mid', delta: (score - md) + ' к медиане' };
    }
    return { label: 'Нужно +' + (mn - score), cls: 'risk', delta: 'ниже минимума' };
  }

  function topProgram(g) {
    return g.programs && g.programs.length ? g.programs[0] : null;
  }

  function topStatus(route, g) {
    var p = topProgram(g);
    return p ? statusFor(Number(route.score) || 0, p.mn, p.md) : { label: 'Нет данных', cls: '', delta: '' };
  }

  function ruleText(strategy) {
    if (strategy === 'надежно') return 'балл не ниже медианы зачисленных 2026';
    if (strategy === 'амбициозно') return 'балл не ниже минимума зачисленных минус 15 баллов — это рискованный вариант';
    return 'балл не ниже минимума зачисленных 2026';
  }

  function routeCounts(route) {
    var now = typeof route.now === 'number' ? route.now : null;
    return {
      now: now,
      gain10: Math.max(0, Number(route.gain10) || 0),
      gain15: Math.max(0, Number(route.gain15) || 0)
    };
  }

  function allPrograms(route) {
    var out = [];
    route.top5.forEach(function (g) {
      (g.programs || []).forEach(function (p) {
        out.push({ vuz: g.vuz, p: p });
      });
    });
    return out;
  }

  var ANSWERS = {
    where: function (route) {
      var score = Number(route.score) || 0;
      var strat = stratLabel(route.strategy);
      var counts = routeCounts(route);
      var top = route.top5[0];
      var st = topStatus(route, top);
      var text = 'С баллом ' + score + ' по стратегии «' + strat + '»' +
        (counts.now === null ? '. ' : ': подходит ' + progTxt(counts.now) + '. ') +
        'Первый приоритет — ' + top.vuz.vuz + (top.vuz.city ? ' (' + top.vuz.city + ')' : '') + ': ' +
        st.label.toLowerCase() + ', ' + st.delta + '.';
      return {
        title: 'Куда ты проходишь',
        text: text,
        bullets: route.top5.map(function (g, i) {
          var s = topStatus(route, g);
          return (i + 1) + '. ' + g.vuz.vuz + (g.vuz.city ? ' (' + g.vuz.city + ')' : '') + ' — ' + s.label.toLowerCase() + ', ' + s.delta;
        }),
        note: 'Стратегия «' + strat + '»: ' + ruleText(route.strategy) + '. ' + NOTE
      };
    },

    why: function (route) {
      var score = Number(route.score) || 0;
      var strat = stratLabel(route.strategy);
      var top = route.top5[0];
      var p = topProgram(top);
      var st = statusFor(score, p.mn, p.md);
      return {
        title: 'Почему ' + top.vuz.vuz + '?',
        text: 'В этом вузе лучше всего с твоим баллом выглядит направление «' + p.name + '»' +
          (p.code ? ' (' + p.code + ')' : '') + ': балл ' + score + ' — ' + st.label.toLowerCase() + ', ' + st.delta + '.',
        bullets: [
          'Минимум зачисленных 2026: ' + p.mn,
          'Медиана зачисленных: ' + p.md,
          'Максимум зачисленных: ' + (p.mx != null ? p.mx : '—'),
          'Зачислено человек: ' + (p.k || '—'),
          'Форма обучения: ' + (p.form || '—')
        ],
        note: 'Стратегия «' + strat + '»: ' + ruleText(route.strategy) + '. Вуз занимает первое место по запасу балла среди направлений, прошедших фильтры. ' + NOTE
      };
    },

    improve: function (route) {
      var score = Number(route.score) || 0;
      var counts = routeCounts(route);
      var text;
      if (counts.gain10 || counts.gain15) {
        text = 'Главный рычаг — баллы. Прибавка к ЕГЭ расширяет выбор сильнее, чем смена фильтров.';
      } else {
        text = 'В текущих фильтрах прибавка баллов не добавляет подходящих направлений. Попробуй расширить города или интересы либо сменить стратегию.';
      }
      var bullets = [];
      var needs = allPrograms(route).filter(function (x) { return score < x.p.mn; });
      if (needs.length) {
        needs.sort(function (a, b) { return a.p.mn - b.p.mn; });
        var n = needs[0].p.mn - score;
        bullets.push('Минимально добрать: +' + n + ' ' + plural(n, ['балл', 'балла', 'баллов']) + ' — ' +
          needs[0].vuz.vuz + ', «' + needs[0].p.name + '».');
      }
      if (counts.gain10) bullets.push('+10 баллов → ещё ' + fmt(counts.gain10) + ' ' + plural(counts.gain10, ['направление', 'направления', 'направлений']) + ' по твоей стратегии.');
      if (counts.gain15) bullets.push('+15 баллов → ещё ' + fmt(counts.gain15) + ' ' + plural(counts.gain15, ['направление', 'направления', 'направлений']) + ' по твоей стратегии.');
      if (!bullets.length) bullets.push('Все направления в маршруте уже не ниже минимума зачисленных — можно расширять список городов и интересов.');
      bullets.push('Проверь, какие предметы ЕГЭ дают наибольший прирост, и пересчитай маршрут.');
      return { title: 'Что подтянуть', text: text, bullets: bullets, note: NOTE };
    },

    plus10: function (route) {
      var score = Number(route.score) || 0;
      var counts = routeCounts(route);
      var strat = stratLabel(route.strategy);
      var text;
      if (counts.gain10) {
        text = 'С баллом ' + (score + 10) + ' по стратегии «' + strat + '» подойдёт на ' + fmt(counts.gain10) + ' ' +
          plural(counts.gain10, ['направление', 'направления', 'направлений']) + ' больше' +
          (counts.now !== null ? ': всего ' + progTxt(counts.now + counts.gain10) : '') + '.';
      } else {
        text = 'Прибавка 10 баллов в текущих фильтрах не добавляет направлений по стратегии «' + strat + '».';
      }
      var bullets = [];
      if (counts.gain15) bullets.push('Если прибавить 15 баллов, прирост составит ' + fmt(counts.gain15) + ' ' + plural(counts.gain15, ['направление', 'направления', 'направлений']) + '.');
      bullets.push('Точный пересчёт — кнопкой «Изменить баллы» на странице маршрута.');
      return { title: 'Что даст +10 баллов', text: text, bullets: bullets, note: 'Считаем, сколько направлений в текущих фильтрах перестанут быть ниже границы стратегии. ' + NOTE };
    },

    week: function (route) {
      return {
        title: 'Что делать на этой неделе',
        text: 'План на неделю по твоему маршруту:',
        bullets: [
          '1. Открой карточки 5 вузов и выбери 1–3 приоритетных — куда подавать в первую очередь.',
          '2. Выпиши сроки подачи документов, вступительных испытаний и дни открытых дверей.',
          '3. Сверь предметы ЕГЭ по выбранным направлениям: все ли предметы ты сдаёшь.',
          '4. Если есть олимпиады, ГТО или аттестат с отличием — прикинь доп. баллы в калькуляторе ИД.'
        ],
        note: NOTE
      };
    },

    order: function (route) {
      var bullets = [
        'Минимум — самый низкий балл среди зачисленных в 2026 году.',
        'Медиана — середина списка: половина зачисленных выше, половина ниже.',
        'Максимум — верхняя граница списка зачисленных.',
        'Балл выше медианы — ты был бы в верхней половине зачисленных 2026 года. Ниже минимума — нужно добрать баллы.'
      ];
      var p = topProgram(route.top5[0]);
      if (p) {
        bullets.push('Пример из маршрута: «' + p.name + '» — минимум ' + p.mn + ', медиана ' + p.md + ', максимум ' + (p.mx != null ? p.mx : '—') + '.');
      }
      return { title: 'Как читать приказ', text: 'В приказе о зачислении смотри на баллы зачисленных по выбранной программе:', bullets: bullets, note: NOTE };
    },

    honesty: function (route) {
      return {
        title: 'Насколько это надёжно',
        text: 'Это сравнение с баллами зачисленных в 2026 году, а не вероятность поступления.',
        bullets: [
          'В 2027 году изменятся число мест, конкурс, квоты и баллы — цифры 2026 года остаются ориентиром, а не гарантией.',
          'Мы не показываем проценты «шанса поступить»: их нельзя честно посчитать по прошлогоднему приказу.',
          'Если проверенных данных по направлению нет, мы пишем об этом прямо, а не подставляем оценку.'
        ],
        note: NOTE
      };
    }
  };

  function emptyAnswer() {
    return {
      title: 'Маршрут не собран',
      text: 'Сначала собери маршрут из 5 вузов — после этого подсказки посчитаются по твоим баллам и выбранным направлениям.',
      bullets: [],
      note: ''
    };
  }

  function answer(id, route) {
    if (!hasRoute(route)) return emptyAnswer();
    return ANSWERS[id] ? ANSWERS[id](route) : {
      title: 'Нет такой подсказки',
      text: 'Выбери один из вопросов выше.',
      bullets: [],
      note: ''
    };
  }

  function render(container, a) {
    if (!container) return;
    container.textContent = '';
    var wrap = document.createElement('div');
    wrap.className = 'hint-result';
    var title = document.createElement('strong');
    title.className = 'hint-title';
    title.textContent = a.title;
    wrap.appendChild(title);
    if (a.text) {
      var p = document.createElement('p');
      p.className = 'hint-text';
      p.textContent = a.text;
      wrap.appendChild(p);
    }
    if (a.bullets && a.bullets.length) {
      var ul = document.createElement('ul');
      ul.className = 'hint-list';
      a.bullets.forEach(function (line) {
        var li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
    }
    if (a.note) {
      var note = document.createElement('div');
      note.className = 'hint-note';
      note.textContent = a.note;
      wrap.appendChild(note);
    }
    container.appendChild(wrap);
  }

  function bind(chipsContainer, answerContainer, getRoute) {
    if (!chipsContainer || !answerContainer) return;
    chipsContainer.textContent = '';
    LIST.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.dataset.hint = item.id;
      b.textContent = item.label;
      b.addEventListener('click', function () {
        chipsContainer.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('on', x === b); });
        render(answerContainer, answer(item.id, getRoute()));
      });
      chipsContainer.appendChild(b);
    });
    answerContainer.textContent = 'Выбери вопрос — ответ появится здесь.';
  }

  global.PPHints = {
    list: LIST,
    answer: answer,
    render: render,
    bind: bind,
    statusFor: statusFor,
    topStatus: topStatus
  };
})(window);
