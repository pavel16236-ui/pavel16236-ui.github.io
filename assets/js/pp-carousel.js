/* 5×5 · карусели как на apple.com: большая и малая синхронно, автопрокрутка 5 с,
   точки, пауза/плей, свайп и стрелки клавиатуры. */
(function () {
  'use strict';
  var root = document.getElementById('ppcar');
  if (!root) return;

  var large = Array.prototype.slice.call(root.querySelectorAll('.ppcar__track--large .ppcar-card'));
  var small = Array.prototype.slice.call(root.querySelectorAll('.ppcar__track--small .ppcar-card'));
  var dots = Array.prototype.slice.call(root.querySelectorAll('.ppcar__dot'));
  var dotsItems = Array.prototype.slice.call(root.querySelectorAll('.ppcar__dot-item'));
  var toggle = root.querySelector('.ppcar__toggle');
  var total = large.length || small.length;
  if (!total) return;
  var AUTOPLAY_MS = 5000;
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var active = 0;
  var playing = !reduced;
  var timer = null;

  function offsetFor(index, act, len) {
    var off = index - act;
    var half = len / 2;
    while (off > half) off -= len;
    while (off <= -half) off += len;
    return off;
  }

  function renderTrack(list, act) {
    for (var i = 0; i < list.length; i++) {
      var card = list[i];
      var off = offsetFor(i, act, list.length);
      card.style.setProperty('--offset', String(off));
      card.classList.toggle('is-current', i === act);
      var hidden = Math.abs(off) > 2;
      card.setAttribute('aria-hidden', hidden ? 'true' : 'false');
      var link = card.querySelector('.ppcar-card__link');
      if (link) link.setAttribute('tabindex', i === act ? '0' : '-1');
    }
  }

  function renderDots(act) {
    for (var i = 0; i < dots.length; i++) {
      var on = i === act % dots.length;
      dots[i].setAttribute('aria-selected', on ? 'true' : 'false');
      if (dotsItems[i]) dotsItems[i].classList.toggle('is-active', on);
    }
  }

  function render() {
    renderTrack(large, active);
    renderTrack(small, active);
    renderDots(active);
    if (toggle) {
      toggle.classList.toggle('is-paused', !playing);
      toggle.setAttribute('aria-label', playing ? 'Поставить карусель на паузу' : 'Запустить карусель');
    }
  }

  function stop() {
    if (timer) { window.clearInterval(timer); timer = null; }
  }
  function start() {
    stop();
    if (playing && !reduced) timer = window.setInterval(function () { goTo(active + 1); }, AUTOPLAY_MS);
  }
  function goTo(index, fromUser) {
    active = ((index % total) + total) % total;
    render();
    if (fromUser) start();
  }

  for (var d = 0; d < dots.length; d++) {
    (function (idx) {
      dots[idx].addEventListener('click', function () { goTo(idx, true); });
    })(d);
  }
  if (toggle) toggle.addEventListener('click', function () {
    playing = !playing;
    render();
    start();
  });

  // Клик по соседней карточке — прокрутить её в центр, а не уходить по ссылке
  function bindCards(list) {
    for (var i = 0; i < list.length; i++) {
      (function (card, idx) {
        var link = card.querySelector('.ppcar-card__link');
        if (!link) return;
        link.addEventListener('click', function (e) {
          if (swiped) { e.preventDefault(); swiped = false; return; }
          if (idx !== active) { e.preventDefault(); goTo(idx, true); }
        });
      })(list[i], i);
    }
  }
  bindCards(large);
  bindCards(small);

  // Свайп / перетаскивание
  var swiped = false;
  function bindSwipe(stage) {
    if (!stage) return;
    var startX = 0, startY = 0, down = false, moved = false;
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; moved = false; startX = e.clientX; startY = e.clientY;
    });
    stage.addEventListener('pointermove', function (e) {
      if (!down) return;
      if (Math.abs(e.clientX - startX) > 8 && Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY)) moved = true;
    });
    function end(e) {
      if (!down) return;
      down = false;
      var dx = e.clientX - startX;
      if (moved && Math.abs(dx) > 38) {
        swiped = true;
        goTo(active + (dx < 0 ? 1 : -1), true);
        window.setTimeout(function () { swiped = false; }, 60);
      }
    }
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', function () { down = false; });
  }
  bindSwipe(root.querySelector('.ppcar__stage--large'));
  bindSwipe(root.querySelector('.ppcar__stage--small'));

  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1, true); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1, true); }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else start();
  });

  render();
  start();
})();
