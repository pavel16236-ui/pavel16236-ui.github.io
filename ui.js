/* Общие UI-мелочи «Пять на пять»: иконки Lucide-стиля, тосты, фокус и обратная связь. */
(function () {
  'use strict';
  var ICONS = {
    'graduation-cap': '<path d="M21.42 10.92a1 1 0 0 0-.02-1.84L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.83l8.57 3.91a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
    'landmark': '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 3 7h18z"/>',
    'clipboard-list': '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    'chart': '<path d="M3 3v18h18"/><path d="M8 17v-5"/><path d="M13 17V7"/><path d="M18 17v-8"/>',
    'map-pin': '<path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    'book-open': '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
    'calendar': '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h8"/><path d="M8 9h2"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'alert': '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    'flame': '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    'share': '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98"/><path d="m15.41 6.51-6.82 3.98"/>',
    'image': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'rotate': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONS[name] || ICONS.info) + '</svg>';
  }
  window.PPICONS = ICONS;
  function icon(name) { return svg(name); }

  var toastWrap = null;
  function getToastWrap() {
    if (!toastWrap) {
      toastWrap = document.createElement('div');
      toastWrap.className = 'pp-toasts';
      toastWrap.setAttribute('aria-live', 'polite');
      toastWrap.setAttribute('aria-atomic', 'false');
      document.body.appendChild(toastWrap);
    }
    return toastWrap;
  }
  function toast(message, type) {
    if (!message || !document.body) return;
    var w = getToastWrap();
    var t = document.createElement('div');
    t.className = 'pp-toast' + (type === 'error' ? ' is-error' : '');
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.innerHTML = svg(type === 'error' ? 'alert' : 'check');
    var span = document.createElement('span');
    span.textContent = message;
    t.appendChild(span);
    w.appendChild(t);
    setTimeout(function () {
      t.classList.add('is-leaving');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 190);
    }, type === 'error' ? 4200 : 2600);
  }

  function setBusy(el, busy, busyText, idleText) {
    if (!el) return;
    if (busy) {
      if (!el.dataset.idleText) el.dataset.idleText = idleText || el.textContent;
      el.disabled = true;
      el.classList.add('is-busy');
      el.setAttribute('aria-busy', 'true');
      if (busyText) el.textContent = busyText;
    } else {
      el.disabled = false;
      el.classList.remove('is-busy');
      el.removeAttribute('aria-busy');
      if (el.dataset.idleText) el.textContent = el.dataset.idleText;
    }
  }

  function init() {
    if (!document.body) return;
    // Ссылка «к содержанию» для клавиатуры
    var main = document.querySelector('main') || document.querySelector('.grid') || document.querySelector('.wrap.hero') || document.querySelector('.wrap') || document.querySelector('section.wrap');
    var mainId = 'ppMain';
    if (main) {
      if (main.tagName !== 'MAIN' && !document.querySelector('main')) main.setAttribute('role', 'main');
      if (main.id) mainId = main.id;
      else if (!document.getElementById('ppMain')) main.id = 'ppMain';
    }
    var skip = document.createElement('a');
    skip.className = 'skip-link';
    skip.href = '#' + mainId;
    skip.textContent = 'К содержанию';
    document.body.insertBefore(skip, document.body.firstChild);

    // Единая шапка: Подбор / Маршрут / Кабинет / Мой план / Приказы / БВИ + «Подобрать вуз»
    var here = location.pathname.replace(/\.html$/, '') || '/';
    var topNav = document.querySelector('.top nav');
    if (topNav) {
      var isHome = location.pathname === '/' || /\/index\.html$/.test(location.pathname);
      var topLinks = [
        ['/catalog.html', 'Подбор'], ['/route.html', 'Маршрут'], ['/cabinet.html', 'Кабинет'],
        ['/path.html', 'Мой план'], ['/prikazy/dvgups.html', 'Приказы'], ['/bvi.html', 'БВИ'],
        ['/bvi-check.html', 'Проверка БВИ'],
        ['/ovp-vpp.html', 'ОВП/ВВП'], ['/soglasie.html', 'Согласие'], ['/ai.html', 'ИИ-помощник']
      ];
      if (isHome) topLinks = topLinks.filter(function (it) { return it[0] !== '/catalog.html'; });
      topNav.innerHTML = topLinks.map(function (it) {
        var href = it[0].replace(/\.html$/, '');
        var current = it[0] !== '/catalog.html' && (here === href || here.indexOf(href) === 0);
        return '<a href="' + it[0] + '"' + (current ? ' aria-current="page"' : '') + '>' + it[1] + '</a>';
      }).join('');
      var topCta = document.querySelector('.top .cta');
      if (topCta) { topCta.setAttribute('href', '/catalog.html'); topCta.textContent = 'Подобрать вуз'; }
    }

    // Плавающая кнопка «Спросить ИИ» на всех страницах, кроме самого чата
    if (location.pathname !== '/ai.html' && !document.querySelector('.pp-ai-fab')) {
      var fab = document.createElement('a');
      fab.href = '/ai.html';
      fab.className = 'pp-ai-fab';
      fab.setAttribute('aria-label', 'Спросить ИИ-помощника');
      fab.innerHTML = '<span aria-hidden="true" style="font-size:15px;line-height:1">✦</span> Спросить ИИ';
      fab.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:2500;display:inline-flex;align-items:center;gap:7px;padding:12px 16px;border-radius:999px;background:#120d0c;color:#fffdf6!important;border:1.5px solid #120d0c;box-shadow:0 8px 22px rgba(18,13,12,.28);font:700 13px/1 Onest,system-ui,sans-serif;text-decoration:none;white-space:nowrap;';
      fab.addEventListener('mouseenter', function () { fab.style.background = '#2c211e'; });
      fab.addEventListener('mouseleave', function () { fab.style.background = '#120d0c'; });
      document.body.appendChild(fab);
    }

    // Подписи для полей без видимого <label>
    var range = document.getElementById('scoreRange');
    if (range && !range.getAttribute('aria-label')) range.setAttribute('aria-label', 'Сумма баллов ЕГЭ');
    [['city', 'Город'], ['dir', 'Направление'], ['basis', 'Основа обучения']].forEach(function (x) {
      var el = document.getElementById(x[0]);
      if (el && !el.getAttribute('aria-label')) el.setAttribute('aria-label', x[1]);
    });

    // Сеть: понятная обратная связь
    window.addEventListener('offline', function () { toast('Нет соединения с интернетом', 'error'); });
    window.addEventListener('online', function () { toast('Соединение восстановлено'); });

    // Каталог: пока данные считаются, не показываем ложный «0 программ»
    var countEl = document.getElementById('count');
    if (countEl && /^\s*0\b/.test(countEl.textContent || '')) {
      countEl.textContent = 'Загружаем каталог…';
      countEl.classList.add('is-loading');
      setTimeout(function () { countEl.classList.remove('is-loading'); }, 1500);
    }

    // Сохранение профиля в кабинете
    var saveProfile = document.getElementById('saveProfile');
    if (saveProfile) {
      saveProfile.addEventListener('click', function () {
        var msg = document.getElementById('profileMsg');
        if (msg) msg.textContent = '';
        toast('Профиль сохранён');
      });
    }

    // Скачивание файлов (каталог, план)
    Array.prototype.forEach.call(document.querySelectorAll('a[download]'), function (a) {
      a.addEventListener('click', function () { toast('Файл сохраняется в загрузки'); });
    });

    // Сброс фильтров каталога
    var reset = document.getElementById('reset');
    if (reset) reset.addEventListener('click', function () { setTimeout(function () { toast('Фильтры сброшены'); }, 80); });

    document.documentElement.classList.add('pp-ready');
  }

  window.PPUI = { icon: icon, toast: toast, setBusy: setBusy };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
