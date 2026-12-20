/* «Один институт бесплатно + 990 ₽ до приказа».
   Бесплатно: один вуз из маршрута целиком. Остальные 4 вуза, PDF и «что если» — 990 ₽.
   Для 9–10 класса — 990 ₽ в год до приказа года поступления (9 → 2029, 10 → 2028),
   для 11 класса — 990 ₽ разово до приказа-2027.
   Пока оплата не подключена, ничего не блокируем и честно показываем «оплата скоро». */
(function () {
  'use strict';
  var PRICE = 990;
  var LOCK_SVG = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" focusable="false"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5A1.5 1.5 0 0 1 20 11.5v8A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-8A1.5 1.5 0 0 1 5.5 10H7Zm2 0h6V7a3 3 0 0 0-6 0v3Z" fill="currentColor"/></svg>';
  var modal = null, lastActive = null, scrollLock = '';
  var YEAR_BY_CLASS = { '8': 2030, '9': 2029, '10': 2028, '11': 2027 };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function plural(n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2];
  }

  function getRoute() {
    try {
      var r = JSON.parse(localStorage.getItem('pp_route_v1') || 'null');
      return r && Array.isArray(r.top5) ? r : null;
    } catch (e) { return null; }
  }

  function getCls() {
    try {
      var p = JSON.parse(localStorage.getItem('pp_profile_v1') || '{}') || {};
      var c = String(p.cls || '').trim();
      return YEAR_BY_CLASS[c] ? c : '';
    } catch (e) { return ''; }
  }

  function term() {
    var clsRaw = getCls();
    var known = !!clsRaw;
    var cls = clsRaw || '11';
    var year = YEAR_BY_CLASS[cls] || 2027;
    var years = Math.max(1, year - 2026);
    var perYear = years > 1;
    var yearsTxt = years + ' ' + plural(years, ['год', 'года', 'лет']);
    var totalTxt = String(PRICE * years).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return {
      cls: cls, known: known, year: year, years: years, perYear: perYear, price: PRICE, total: PRICE * years,
      yearsTxt: yearsTxt,
      shortPrice: perYear ? '990 ₽ в год' : '990 ₽',
      until: 'до приказа-' + year,
      title: perYear ? ('До приказа-' + year + ' — 990 ₽ в год') : 'До приказа — 990 ₽',
      planTag: perYear ? ('До приказа-' + year + ' · 990 ₽ в год') : 'До приказа · 990 ₽ разово',
      badgePro: perYear ? ('Все 5 вузов — 990 ₽ в год до приказа-' + year) : 'Все 5 вузов — 990 ₽ до приказа',
      cta: perYear ? ('Открыть все 5 вузов — 990 ₽ в год до приказа-' + year) : 'Открыть все 5 вузов — 990 ₽ до приказа',
      payLine: perYear
        ? ('990 ₽ в год · доступ до приказа-' + year + ' (' + yearsTxt + ', ' + totalTxt + ' ₽ при оплате ежегодно)')
        : '990 ₽ разово · доступ до приказа-2027 (1 год)'
    };
  }

  function normSlug(slug) {
    return slug === 'hse-light' ? 'hse' : String(slug || '');
  }

  function routeIndex(slug) {
    var r = getRoute();
    if (!r) return { route: null, index: -1 };
    var s = normSlug(slug);
    for (var i = 0; i < r.top5.length; i++) {
      var g = r.top5[i];
      if (g && g.vuz && normSlug(g.vuz.slug) === s) return { route: r, index: i };
    }
    return { route: r, index: -1 };
  }

  function planCardHtml() {
    var r = getRoute();
    var n = r && r.top5 ? r.top5.length : 5;
    var rest = Math.max(1, n - 1);
    var restTxt = rest === 1 ? 'Остальной 1 вуз маршрута' : (rest < 5 ? 'Остальные ' + rest + ' вуза маршрута' : 'Остальные 4 вуза маршрута');
    var t = term();
    var proPriceTxt = t.perYear ? ('990 ₽ в год до приказа-' + t.year) : '990 ₽ разово до приказа-2027';
    var payBtn = t.perYear ? 'Оплатить 990 ₽ за год' : 'Оплатить 990 ₽';
    return '' +
      '<div class="pw-modal-head">' +
        '<span class="pw-tag">оплата скоро · пока всё открыто</span>' +
        '<button type="button" class="pw-modal-close" data-pw-close aria-label="Закрыть">×</button>' +
      '</div>' +
      '<h3 id="pwModalTitle">' + t.title + '</h3>' +
      '<p class="pw-modal-sub">Один вуз из маршрута — бесплатно целиком. Все 5 вузов, все направления, PDF и «что если» — ' + proPriceTxt + '.</p>' +
      '<div class="pw-plans">' +
        '<div class="pw-plan pw-plan-free">' +
          '<div class="pw-plan-tag">Бесплатно · 0 ₽</div>' +
          '<b>Один институт целиком</b>' +
          '<ul>' +
            '<li>1 вуз из твоего маршрута — полностью</li>' +
            '<li>Все его направления и баллы зачисленных 2026</li>' +
            '<li>Сравнение с твоими баллами</li>' +
          '</ul>' +
        '</div>' +
        '<div class="pw-plan pw-plan-pro">' +
          '<div class="pw-plan-tag">' + t.planTag + '</div>' +
          '<b>Все 5 вузов маршрута</b>' +
          '<ul>' +
            '<li>' + restTxt + ' — все направления</li>' +
            '<li>PDF и полная карта поступления</li>' +
            '<li>Сравнение «что если»: +10 / +15 баллов</li>' +
            '<li>' + (t.perYear
              ? ('Доступ до приказа-' + t.year + ' — ' + t.yearsTxt + ', оплата раз в год')
              : 'Доступ до приказа-2027 — 1 год, оплата разово') + '</li>' +
          '</ul>' +
        '</div>' +
      '</div>' +
      '<div class="pw-modal-note"><b>Оплата ещё не подключена.</b> Мы ничего не блокируем: все 5 вузов и функции доступны сейчас бесплатно. Когда оплата появится, здесь будет кнопка «' + payBtn + '».' +
        (t.perYear ? ' Тариф годовой: 990 ₽ за учебный год, доступ до приказа-' + t.year + ' (' + t.yearsTxt + ').' : '') +
        (t.known ? '' : ' Класс не указан — показываем условия для 11 класса; укажи класс в кабинете, и срок пересчитается.') +
      '</div>' +
      '<div class="pw-modal-actions"><button type="button" class="pw-btn-dark" data-pw-close>Продолжить бесплатно</button></div>';
  }

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'pw-modal-backdrop';
    modal.id = 'pwOfferModal';
    modal.hidden = true;
    modal.innerHTML = '<div class="pw-modal" role="dialog" aria-modal="true" aria-labelledby="pwModalTitle" tabindex="-1">' + planCardHtml() + '</div>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('[data-pw-close]')) closeOffer();
    });
    return modal;
  }

  function openOffer() {
    ensureModal();
    var box = modal.querySelector('.pw-modal');
    if (box) box.innerHTML = planCardHtml();
    lastActive = document.activeElement;
    scrollLock = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    modal.hidden = false;
    document.body.classList.add('pw-modal-open');
    var btn = modal.querySelector('[data-pw-close]');
    if (btn) setTimeout(function () { try { btn.focus(); } catch (e) {} }, 20);
  }

  function closeOffer() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.documentElement.style.overflow = scrollLock || '';
    document.body.classList.remove('pw-modal-open');
    if (lastActive && lastActive.focus) { try { lastActive.focus(); } catch (e) {} }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOffer();
    if (e.key === 'Tab' && modal && !modal.hidden) {
      var f = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  document.addEventListener('click', function (e) {
    var opener = e.target.closest && e.target.closest('[data-pw-open]');
    if (opener) { e.preventDefault(); openOffer(); return; }
    var expand = e.target.closest && e.target.closest('[data-pw-expand]');
    if (expand) {
      e.preventDefault();
      var wrap = expand.closest('.pw-free-wrap') || expand.closest('.vuz') || expand.closest('.card');
      if (!wrap) return;
      var extras = wrap.querySelectorAll('.pw-extra');
      var opened = expand.getAttribute('aria-expanded') === 'true';
      extras.forEach(function (el) { el.hidden = opened; });
      expand.setAttribute('aria-expanded', opened ? 'false' : 'true');
      expand.textContent = opened ? (expand.dataset.more || 'Показать все направления') : 'Свернуть список';
    }
  });

  /* Плашка на карточке вуза: если вуз входит в сохранённый маршрут. */
  function mountCardBanner() {
    var m = location.pathname.match(/\/vuz-card\/([^\/]+)\.html$/);
    if (!m) return;
    var slug = normSlug(decodeURIComponent(m[1]));
    var info = routeIndex(slug);
    if (!info.route || info.index < 0) return;
    var root = document.getElementById('vuzContent') || document.querySelector('.vwrap') || document.querySelector('main');
    if (!root) return;
    if (root.querySelector('.pw-banner')) return;
    var n = info.route.top5.length;
    var total = (info.route.top5[info.index].vuz && Array.isArray(info.route.top5[info.index].vuz.programs)) ? info.route.top5[info.index].vuz.programs.length : 0;
    var t = term();
    var html;
    if (info.index === 0) {
      html = '' +
        '<div class="pw-banner pw-banner-free" role="note">' +
          '<div class="pw-banner-main">' +
            '<span class="pw-badge pw-badge-free">Бесплатно · 1 вуз из маршрута</span>' +
            '<b>Этот вуз открыт целиком — полный разбор бесплатно</b>' +
            '<p>Все направления вуза, баллы зачисленных 2026 и сравнение с твоими баллами доступны без оплаты.</p>' +
          '</div>' +
          '<a class="pw-banner-link" href="/cabinet.html">Открыть кабинет →</a>' +
        '</div>';
    } else {
      html = '' +
        '<div class="pw-banner pw-banner-lock" role="note">' +
          '<div class="pw-banner-main">' +
            '<span class="pw-badge pw-badge-lock">' + LOCK_SVG + ' Платно · ' + (info.index + 1) + '-й вуз из ' + n + ' в маршруте</span>' +
            '<b>Этот вуз — из платной части маршрута</b>' +
            '<p>Бесплатно открыт один вуз из маршрута целиком' + (total ? ' (в нём ' + total + ' направлений)' : '') + '. Остальные вузы, все направления, PDF и «что если» — ' + (t.perYear ? '990 ₽ в год до приказа-' + t.year : '990 ₽ до приказа') + '.</p>' +
            '<span class="pw-note">Оплата скоро — пока доступ открыт, смотри карточку ниже без ограничений.' + (t.perYear ? ' Для ' + t.cls + ' класса: 990 ₽ в год, доступ до приказа-' + t.year + ' (' + t.yearsTxt + ').' : '') + '</span>' +
          '</div>' +
          '<div class="pw-banner-actions"><button type="button" class="pw-btn-dark" data-pw-open="card">' + t.cta + '</button></div>' +
        '</div>';
    }
    root.insertAdjacentHTML('afterbegin', html);
  }

  /* Динамические подписи в кабинете (класс → срок и «в год / разово»). */
  function hydrateStatic() {
    var t = term();
    var set = function (sel, html) {
      document.querySelectorAll(sel).forEach(function (el) { if (el.innerHTML !== html) el.innerHTML = html; });
    };
    set('[data-pw-plan-name]', t.perYear ? ('До приказа-' + t.year) : 'До приказа');
    set('[data-pw-price]', '990 ₽');
    set('[data-pw-price-unit]', t.perYear ? 'в год' : 'разово');
    set('[data-pw-sidebar-note]', '1 вуз маршрута — бесплатно целиком. Все 5 вузов — ' + (t.perYear ? '990 ₽ в год до приказа-' + t.year : '990 ₽ до приказа-2027') + '. Оплата скоро — доступ открыт.');
    set('[data-pw-access-text]', 'Бесплатно — полный разбор одного вуза из маршрута: все его направления, баллы зачисленных и сравнение с твоими баллами. Остальные 4 вуза, PDF и «что если» — ' + (t.perYear ? '990 ₽ в год до приказа-' + t.year + ' (' + t.yearsTxt + ')' : '990 ₽ разово до приказа-2027') + '. Сейчас оплата не подключена, поэтому доступ открыт без ограничений.');
    set('[data-pw-class-note]', t.known
      ? ('Твой класс: ' + t.cls + ' · приём-' + t.year + ' · ' + t.payLine + '.')
      : 'Класс не указан — показываем условия для 11 класса (приём-2027). Укажи класс в профиле — срок пересчитается.');
  }

  function init() {
    mountCardBanner();
    hydrateStatic();
  }

  window.PPPaywall = { price: PRICE, openOffer: openOffer, closeOffer: closeOffer, getRoute: getRoute, routeIndex: routeIndex, term: term, hydrateStatic: hydrateStatic };
  window.addEventListener('pp:profile-updated', hydrateStatic);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
