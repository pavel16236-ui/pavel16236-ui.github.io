/* Модель доступа «Пять на пять»: 1 выбор бесплатно, остальные 4 — платно (990 ₽).
   Сейчас MVP: доступ открыт всем, пометка только информирует.
   Позже, когда подключим оплату, здесь/на сервере появится проверка доступа. */
(function () {
  'use strict';
  var CONFIG = window.PP_MVP_CONFIG = {
    MVP_FREE: true,
    FREE_CHOICES: 1,
    PAID_CHOICES: 4,
    PRICE_RUB: 990,
    PAYMENT_CONNECTED: false
  };

  function addNote() {
    if (!document.body || document.querySelector('.mvp-note')) return;
    var main = document.querySelector('main') || document.querySelector('.wrap') || document.body;
    if (!main) return;
    var note = document.createElement('div');
    note.className = 'mvp-note';
    note.setAttribute('role', 'note');
    note.innerHTML = '<b>MVP:</b> пока всё открыто бесплатно. После запуска оплаты: <b>1 выбор — бесплатно</b>, остальные 4 — в платном доступе (' +
      CONFIG.PRICE_RUB + ' ₽).' +
      '<span>Оплата скоро — сейчас доступ открыт' + (CONFIG.MVP_FREE ? ' · MVP' : '') + '</span>';
    var foot = main.querySelector('footer');
    if (foot && foot.parentNode === main) main.insertBefore(note, foot);
    else main.appendChild(note);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addNote);
  else addNote();
})();
