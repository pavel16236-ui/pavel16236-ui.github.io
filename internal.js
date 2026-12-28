(function () {
  var path = location.pathname;
  var body = document.body;
  var page = 'catalog';
  if (path.indexOf('path') !== -1) page = 'path';
  else if (path.indexOf('bvi') !== -1) page = 'bvi';
  else if (path.indexOf('prikazy') !== -1) page = 'prikazy';
  body.classList.add('legacy-' + page);

  /* Baseline-версия сайта: если на странице есть хром дизайн-системы (#chrome),
     старую шапку .newtop и обёртку .pagehero не создаём — они дублировали бы
     хром и выносили h1 из .pg-head. Обёртку приказных таблиц сохраняем. */
  if (document.getElementById('chrome')) {
    if (page === 'prikazy') {
      Array.prototype.forEach.call(document.querySelectorAll('table'), function (table) {
        if (table.parentElement && table.parentElement.classList.contains('table-scroll')) return;
        var wrap = document.createElement('div');
        wrap.className = 'table-scroll';
        table.parentNode.insertBefore(wrap, table);
        wrap.appendChild(table);
      });
    }
    return;
  }

  var links = [
    ['/catalog.html', 'Подбор'],
    ['/cabinet.html', 'Кабинет'],
    ['/prikazy/dvgups.html', 'Приказы'],
    ['/bvi.html', 'БВИ'],
    ['/bvi-check.html', 'Проверка БВИ']
  ];
  var nav = links.map(function (item) {
    var current = (page === 'catalog' && item[1] === 'Подбор') ||
      (page === 'path' && item[1] === 'Мой план') ||
      (page === 'bvi' && item[1] === 'БВИ' && path.indexOf('bvi-check') === -1) ||
      (path.indexOf('bvi-check') !== -1 && item[1] === 'Проверка БВИ') ||
      (page === 'prikazy' && item[1] === 'Приказы');
    return '<a href="' + item[0] + '"' + (current ? ' aria-current="page"' : '') + '>' + item[1] + '</a>';
  }).join('');

  var top = document.createElement('header');
  top.className = 'newtop';
  top.innerHTML = '<div class="newtop-in">' +
    '<a class="nlogo" href="/" aria-label="5×5 · От пробников до приказа"><span class="pp-logo-mark">5×5</span><span class="pp-logo-ext">От пробников до приказа</span><span class="pp-logo-mob">5×5 · От пробников до приказа</span></a>' +
    '<nav class="nlinks" aria-label="Разделы сайта">' + nav + '</nav>' +
    '<a class="ncta" href="/catalog.html">Подобрать вуз</a>' +
    '</div>';
  body.insertBefore(top, body.firstChild);

  // Бенто-шапка страницы в стиле главной
  var labels = {
    catalog: 'Каталог · приём 2026',
    path: 'План 5×5 · личный маршрут',
    bvi: 'Олимпиады · БВИ 2026',
    prikazy: 'Приказы · зачисление 2026'
  };
  var h1 = body.querySelector('h1');
  if (h1) {
    var sub = h1.nextElementSibling;
    var isSub = sub && sub.tagName === 'P' && (sub.classList.contains('sub') || sub.classList.contains('lead') || sub.className === '');
    var hero = document.createElement('section');
    hero.className = 'pagehero pagehero-' + page;
    hero.innerHTML = '<span class="pagehero-orb" aria-hidden="true"></span>' +
      '<span class="pagehero-label">' + labels[page] + '</span>';
    h1.parentNode.insertBefore(hero, h1);
    hero.appendChild(h1);
    if (isSub) hero.appendChild(sub);
  }

  if (page === 'prikazy') {
    Array.prototype.forEach.call(document.querySelectorAll('table'), function (table) {
      if (table.parentElement && table.parentElement.classList.contains('table-scroll')) return;
      var wrap = document.createElement('div');
      wrap.className = 'table-scroll';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });
  }
})();
