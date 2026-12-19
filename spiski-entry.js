(function () {
  'use strict';
  function mount() {
    if (document.querySelector('.pp-code-entry')) return;
    var h1 = document.querySelector('main h1, .wrap h1, h1');
    if (!h1) return;
    var anchor = h1.nextElementSibling;
    while (anchor && anchor.tagName !== 'P') anchor = anchor.nextElementSibling;
    var after = anchor || h1;
    var sec = document.createElement('section');
    sec.className = 'pp-code-entry';
    sec.setAttribute('aria-labelledby', 'ppCodeEntryTitle');
    sec.innerHTML =
      '<div class="ppe-head">' +
        '<span class="ppe-kicker">для тех, кто уже в маршруте</span>' +
        '<h2 id="ppCodeEntryTitle">Найди свой код в конкурсном списке</h2>' +
        '<p>Введи код заявления из конкурсного списка вуза — покажем, в каких группах он есть, баллы, согласие, ОВП и ВВП. Пилот: 7 вузов.</p>' +
      '</div>' +
      '<form class="ppe-form" id="ppeForm" autocomplete="off" novalidate>' +
        '<label class="ppe-sr" for="ppeCode">Код из списка</label>' +
        '<input id="ppeCode" type="text" inputmode="numeric" maxlength="32" placeholder="Например, 1035754" autocapitalize="off" spellcheck="false">' +
        '<button type="submit">Проверить код →</button>' +
      '</form>' +
      '<div class="ppe-foot">Пока MVP — поиск открыт всем. После запуска оплаты входит в платный доступ: 1 выбор — бесплатно, остальные 4 — 990 ₽.</div>';
    after.parentNode.insertBefore(sec, after.nextSibling);
    var form = sec.querySelector('#ppeForm');
    var input = sec.querySelector('#ppeCode');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var code = String(input.value || '').replace(/\s+/g, '').trim();
      if (!code) { input.focus(); return; }
      window.location.href = '/spiski.html?code=' + encodeURIComponent(code);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
