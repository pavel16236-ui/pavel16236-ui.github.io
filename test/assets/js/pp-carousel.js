/* 5×5 · две независимые карусели (как на apple.com): у каждой свои карточки,
   точки, пауза/плей, свайп и стрелки; автопрокрутка у рядов разная и не синхронная. */
(function () {
  'use strict';
  var root = document.getElementById('ppcar');
  if (!root) return;

  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function offsetFor(index, act, len) {
    var off = index - act;
    var half = len / 2;
    while (off > half) off -= len;
    while (off <= -half) off += len;
    return off;
  }

  function setupRow(rowEl, idx) {
    var cards = Array.prototype.slice.call(rowEl.querySelectorAll('.ppcar-card'));
    var dots = Array.prototype.slice.call(rowEl.querySelectorAll('.ppcar__dot'));
    var dotItems = Array.prototype.slice.call(rowEl.querySelectorAll('.ppcar__dot-item'));
    var toggle = rowEl.querySelector('.ppcar__toggle');
    var stage = rowEl.querySelector('.ppcar__stage');
    var live = rowEl.querySelector('.ppcar__live');
    if (!live) { live = document.createElement('div'); live.className = 'ppcar__live sr-only'; live.setAttribute('aria-live', 'polite'); rowEl.appendChild(live); }
    var lastAnnounced = '';
    var total = cards.length;
    var autoMs = parseInt(rowEl.getAttribute('data-interval'), 10) || 5000;
    var initialDelay = parseInt(rowEl.getAttribute('data-delay'), 10);
    if (!total) return null;

    var state = {
      cards: cards, dots: dots, dotItems: dotItems, toggle: toggle, stage: stage,
      total: total, active: 0, playing: !reduced, timer: null, autoMs: autoMs, delay: initialDelay || 0, swiped: false
    };

    function renderTrack() {
      for (var i = 0; i < total; i++) {
        var card = cards[i];
        var off = offsetFor(i, state.active, total);
        card.style.setProperty('--offset', String(off));
        card.classList.toggle('is-current', i === state.active);
        var hidden = Math.abs(off) > 2;
        card.setAttribute('aria-hidden', hidden ? 'true' : 'false');
        var f = card.querySelectorAll('a,button');
        for (var k = 0; k < f.length; k++) f[k].setAttribute('tabindex', i === state.active ? '0' : '-1');
      }
      for (var d = 0; d < dots.length; d++) {
        var on = d === state.active % dots.length;
        dots[d].setAttribute('aria-selected', on ? 'true' : 'false');
        if (dotItems[d]) dotItems[d].classList.toggle('is-active', on);
      }
      if (toggle) {
        toggle.classList.toggle('is-paused', !state.playing);
        toggle.setAttribute('aria-label', state.playing ? 'Поставить карусель на паузу' : 'Запустить карусель');
      }
      var cur = cards[state.active];
      var ttl = cur ? cur.querySelector('.ppcar-card__title') : null;
      var label = ((rowEl.getAttribute('data-ppcar-row') === 'upper') ? 'Верхняя карусель' : 'Нижняя карусель') + ': слайд ' + (state.active + 1) + ' из ' + total + (ttl ? ', ' + ttl.textContent.trim() : '');
      if (label !== lastAnnounced) { lastAnnounced = label; if (live) live.textContent = label; }
    }

    function stop() { if (state.timer) { window.clearTimeout(state.timer); state.timer = null; } }
    function schedule(wait) {
      stop();
      if (!state.playing || reduced) return;
      var ms = typeof wait === 'number' ? wait : (state.delay || state.autoMs);
      state.delay = 0;
      state.timer = window.setTimeout(function () {
        state.timer = null;
        state.active = (state.active + 1) % total;
        renderTrack();
        schedule(state.autoMs);
      }, ms);
    }
    function goTo(index, fromUser) {
      state.active = ((index % total) + total) % total;
      renderTrack();
      if (fromUser) schedule(state.autoMs);
    }

    for (var d2 = 0; d2 < dots.length; d2++) {
      (function (i) {
        dots[i].addEventListener('click', function () { goTo(i, true); });
      })(d2);
    }
    if (toggle) toggle.addEventListener('click', function () {
      state.playing = !state.playing;
      renderTrack();
      if (state.playing) schedule(state.autoMs); else stop();
    });

    // Клик по соседней карточке — прокрутить её в центр; по центральной — перейти по ссылке
    for (var c = 0; c < total; c++) {
      (function (card, i) {
        card.addEventListener('click', function (e) {
          if (state.swiped) { e.preventDefault(); state.swiped = false; return; }
          if (i !== state.active) {
            var t = e.target && e.target.closest ? e.target.closest('a,button') : null;
            if (t) { e.preventDefault(); e.stopPropagation(); goTo(i, true); }
          }
        }, true);
      })(cards[c], c);
    }

    // Свайп / перетаскивание
    if (stage) {
      var startX = 0, startY = 0, down = false, moved = false;
      stage.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        down = true; moved = false; startX = e.clientX; startY = e.clientY;
      });
      stage.addEventListener('pointermove', function (e) {
        if (!down) return;
        if (Math.abs(e.clientX - startX) > 8 && Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY)) moved = true;
      });
      stage.addEventListener('pointerup', function (e) {
        if (!down) return;
        down = false;
        var dx = e.clientX - startX;
        if (moved && Math.abs(dx) > 38) {
          state.swiped = true;
          goTo(state.active + (dx < 0 ? 1 : -1), true);
          window.setTimeout(function () { state.swiped = false; }, 60);
        }
      });
      stage.addEventListener('pointercancel', function () { down = false; });
    }

    // Стрелки клавиатуры — только для той карусели, в которой фокус
    rowEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(state.active - 1, true); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(state.active + 1, true); }
    });

    state.render = renderTrack;
    state.start = function () { schedule(); };
    state.stop = stop;
    state.goTo = goTo;
    return state;
  }

  var rowEls = Array.prototype.slice.call(root.querySelectorAll('.ppcar__row'));
  var rows = [];
  for (var i = 0; i < rowEls.length; i++) {
    var st = setupRow(rowEls[i], i);
    if (st) rows.push(st);
  }
  if (!rows.length) return;

  for (var r = 0; r < rows.length; r++) {
    rows[r].render();
    if (rows[r].playing) rows[r].start();
  }

  document.addEventListener('visibilitychange', function () {
    for (var j = 0; j < rows.length; j++) {
      if (document.hidden) rows[j].stop();
      else if (rows[j].playing) rows[j].start();
    }
  });
})();
