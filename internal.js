(function () {
  var path = location.pathname;
  var body = document.body;
  ['catalog', 'path', 'bvi', 'prikazy'].forEach(function (name) {
    if (path.indexOf(name) !== -1) body.classList.add('legacy-' + name);
  });

  var links = [
    ['/catalog.html', 'Подбор'],
    ['/route.html', 'Маршрут'],
    ['/cabinet.html', 'Кабинет'],
    ['/path.html', 'Мой план'],
    ['/prikazy/dvgups.html', 'Приказы'],
    ['/bvi.html', 'БВИ']
  ];
  var nav = links.map(function (item) {
    var current = (item[0] === '/catalog.html' && path.indexOf('catalog') !== -1) ||
      (item[0] === '/path.html' && path.indexOf('path') !== -1) ||
      (item[0] === '/bvi.html' && path.indexOf('bvi') !== -1) ||
      (item[0] === '/prikazy/dvgups.html' && path.indexOf('prikazy') !== -1);
    return '<a href="' + item[0] + '"' + (current ? ' aria-current="page"' : '') + '>' + item[1] + '</a>';
  }).join('');

  var top = document.createElement('header');
  top.className = 'newtop';
  top.innerHTML = '<div class="newtop-in">' +
    '<a class="nlogo" href="/">5×5 · Пять на пять</a>' +
    '<nav class="nlinks" aria-label="Разделы сайта">' + nav + '</nav>' +
    '<a class="ncta" href="/catalog.html">Подобрать вуз</a>' +
    '</div>';
  body.insertBefore(top, body.firstChild);

  if (body.classList.contains('legacy-prikazy')) {
    Array.prototype.forEach.call(document.querySelectorAll('table'), function (table) {
      if (table.parentElement && table.parentElement.classList.contains('table-scroll')) return;
      var wrap = document.createElement('div');
      wrap.className = 'table-scroll';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });
  }
})();
