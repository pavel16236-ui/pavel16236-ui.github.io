/* Product 2027 · Fluid — слой движения для всех страниц pyatnapyat.ru.
   Vanilla, без зависимостей. Философия Apple (WWDC «Designing Fluid Interfaces»):
   отклик в первый кадр, пружины вместо таймингов, прерываемость, инерция,
   вход и выход по одному пути. Уважает prefers-reduced-motion. */
(function () {
  'use strict';
  var win = window, doc = document;
  if (win.PP && win.PP.spring) return;

  var mq = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(mq && mq.matches); }
  var raf = win.requestAnimationFrame ? win.requestAnimationFrame.bind(win) : function (f) { return win.setTimeout(function () { f(Date.now()); }, 16); };

  /* ---------- пружинный движок ----------
     Одна анимация на элемент. Новая цель продолжает движение от текущего экранного
     значения с текущей скоростью, поэтому любое движение можно прервать и развернуть
     без «кирпичной стены». Параметры — как у Apple: response (сек) и damping (1 = без отскока). */
  var IDENTITY = { x: 0, y: 0, scale: 1, rotate: 0, rotateY: 0 };
  var EPS = { x: 0.1, y: 0.1, scale: 0.0015, rotate: 0.05, rotateY: 0.05, opacity: 0.002 };
  var VEPS = { x: 12, y: 12, scale: 0.03, rotate: 8, rotateY: 8, opacity: 0.03 };
  var live = new WeakMap();
  var active = [];
  var running = false;
  var last = 0;

  function readCurrent(el) {
    var out = {};
    try {
      var cs = getComputedStyle(el);
      out.opacity = parseFloat(cs.opacity);
      var t = cs.transform;
      if (t && t !== 'none' && win.DOMMatrixReadOnly) {
        var m = new DOMMatrixReadOnly(t);
        out.x = m.m41 || 0;
        out.y = m.m42 || 0;
        var s = (Math.hypot(m.m11, m.m12) + Math.hypot(m.m21, m.m22)) / 2;
        if (Math.abs(s - 1) > 1e-4) out.scale = s;
        if (Math.abs(m.m13) > 1e-4 || Math.abs(m.m31) > 1e-4 || m.m33 < 0) out.rotateY = Math.atan2(-m.m13, m.m11) * 180 / Math.PI;
        else if (Math.abs(m.m12) > 1e-4 || Math.abs(m.m21) > 1e-4) out.rotate = Math.atan2(m.m12, m.m11) * 180 / Math.PI;
      }
    } catch (e) {}
    return out;
  }

  function fmt(el, st) {
    var c = st.cur, t = '';
    if (c.x != null || c.y != null) t += 'translate3d(' + (c.x || 0).toFixed(2) + 'px,' + (c.y || 0).toFixed(2) + 'px,0) ';
    if (c.scale != null && Math.abs(c.scale - 1) > 1e-4) t += 'scale(' + c.scale.toFixed(4) + ') ';
    if (c.rotate) t += 'rotate(' + c.rotate.toFixed(2) + 'deg) ';
    if (c.rotateY) t += 'rotateY(' + c.rotateY.toFixed(2) + 'deg) ';
    if (st.map) t = st.map(c, t);
    el.style.transform = t;
    el.style.opacity = c.opacity != null ? c.opacity.toFixed(3) : '';
  }

  function finish(el, st) {
    var n;
    for (n in st.tgt) st.cur[n] = st.tgt[n];
    fmt(el, st);
    if (!st.keep) {
      el.style.transform = '';
      el.style.willChange = '';
    }
    if (st.cur.opacity == null || st.cur.opacity >= 0.999) el.style.opacity = '';
    if (st.prevTransition != null) el.style.transition = st.prevTransition;
    live.delete(el);
    var i = active.indexOf(el);
    if (i >= 0) active.splice(i, 1);
    for (i = 0; i < st.done.length; i++) { try { st.done[i](el); } catch (e) {} }
  }

  function loop(t) {
    var dt = Math.min(0.032, Math.max(0, (t - last) / 1000)) || 0.016;
    last = t;
    var idle = true, n, d;
    for (var i = active.length - 1; i >= 0; i--) {
      var el = active[i], st = live.get(el);
      if (!st) { active.splice(i, 1); continue; }
      if (t < st.wait) { idle = false; continue; }
      var h = dt / 4;
      for (var s = 0; s < 4; s++) {
        for (n in st.cur) {
          if (!(n in st.tgt)) continue;
          var a = -st.k * (st.cur[n] - st.tgt[n]) - st.c * st.vel[n];
          st.vel[n] += a * h;
          st.cur[n] += st.vel[n] * h;
        }
      }
      var settled = true;
      for (n in st.tgt) {
        d = st.cur[n] - st.tgt[n];
        if (Math.abs(d) > (EPS[n] || 0.01) || Math.abs(st.vel[n]) > (VEPS[n] || 1)) settled = false;
      }
      if (settled) { finish(el, st); continue; }
      fmt(el, st);
      idle = false;
    }
    if (!idle) raf(loop); else running = false;
  }

  function spring(el, to, opts) {
    opts = opts || {};
    if (!el || !to) return;
    var names = Object.keys(to), i, n;
    if (!names.length) return;
    if (reduced()) { /* мягкий режим: без движения, сразу целевое состояние */
      var st0 = live.get(el);
      if (st0) finish(el, st0);
      el.style.transform = '';
      el.style.willChange = '';
      if (to.opacity != null) el.style.opacity = to.opacity >= 0.999 ? '' : to.opacity;
      if (opts.done) opts.done(el);
      return;
    }
    var st = live.get(el), fresh = !st;
    if (!st) {
      st = { cur: readCurrent(el), vel: {}, tgt: {}, done: [], map: null, wait: 0, k: 0, c: 0, keep: !!opts.keep, prevTransition: el.style.transition };
      live.set(el, st);
      el.style.transition = 'none';
      el.style.willChange = 'transform, opacity';
    }
    var w = 2 * Math.PI / (opts.response || 0.35);
    st.k = w * w;
    st.c = 2 * w * (opts.damping == null ? 1 : opts.damping);
    for (i = 0; i < names.length; i++) {
      n = names[i];
      /* новая анимация: явное from (вход) важнее экранного значения; продолжение в полёту — всегда от экранного значения */
      if (fresh && opts.from && opts.from[n] != null) st.cur[n] = opts.from[n];
      else if (st.cur[n] == null) st.cur[n] = (n === 'opacity' ? 1 : IDENTITY[n]);
      if (typeof st.vel[n] !== 'number') st.vel[n] = (opts.velocity && typeof opts.velocity[n] === 'number') ? opts.velocity[n] : 0;
      st.tgt[n] = to[n];
    }
    if (opts.map) st.map = opts.map;
    if (opts.done) st.done.push(opts.done);
    st.wait = opts.delay ? performance.now() + opts.delay : 0;
    fmt(el, st);
    if (active.indexOf(el) < 0) active.push(el);
    if (!running) { running = true; last = performance.now(); raf(loop); }
  }

  /* Остановить пружину на элементе, сохранив текущее экранное значение, — когда жест забирает элемент себе. */
  function stop(el) {
    var st = el && live.get(el);
    if (!st) return;
    live.delete(el);
    var i = active.indexOf(el);
    if (i >= 0) active.splice(i, 1);
    el.style.willChange = '';
    if (st.prevTransition != null) el.style.transition = st.prevTransition;
    st.done = [];
  }

  var PP = win.PP = { spring: spring, stop: stop, reduced: reduced, isMoving: function (el) { return !!(el && live.has(el)); } };

  /* Поочерёдный вход: подъём + проявление. Шаг — не задержка перед стартом, а сдвиг фазы. */
  PP.stagger = function (nodes, opts) {
    opts = opts || {};
    var step = opts.step == null ? 38 : opts.step, cap = opts.cap == null ? 320 : opts.cap;
    var y = opts.y == null ? 8 : opts.y, s = opts.scale;
    for (var i = 0, j = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || el.ppRevealed) continue;
      el.ppRevealed = true;
      el.classList.remove('pp-rv');
      var to = { opacity: 1, y: 0 }, from = { opacity: 0, y: y };
      if (s != null) { to.scale = 1; from.scale = s; }
      spring(el, to, { from: from, response: opts.response || 0.42, delay: Math.min(cap, j * step) });
      j++;
    }
  };

  /* Вход при появлении в viewport (IntersectionObserver). Скрывает только те элементы,
     которые точно будут показаны; без IO или с reduced motion ничего не трогает. */
  PP.reveal = function (root, sel, opts) {
    if (reduced() || !('IntersectionObserver' in win)) return;
    var io = PP.reveal.io;
    if (!io) {
      io = PP.reveal.io = new IntersectionObserver(function (entries) {
        var batch = [];
        for (var i = 0; i < entries.length; i++) {
          if (!entries[i].isIntersecting) continue;
          io.unobserve(entries[i].target);
          batch.push(entries[i].target);
        }
        if (batch.length) PP.stagger(batch, PP.reveal.opts);
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });
    }
    PP.reveal.opts = opts;
    var nodes = (root && root.querySelectorAll) ? root.querySelectorAll(sel) : [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.ppSeen || el.ppRevealed) continue;
      if (el.parentElement && el.parentElement.closest(sel)) continue; /* вложенные — вместе с родителем */
      el.ppSeen = true;
      el.classList.add('pp-rv');
      io.observe(el);
    }
  };

  /* Переворот карточки: rotateY пружиной с лёгким «сжатием» на 90°, как у карты в Wallet.
     Клик по летящей карточке разворачивает её из текущего угла с текущей скоростью. */
  PP.flipY = function (inner, deg, opts) {
    opts = opts || {};
    var from = null;
    if (!live.get(inner)) {
      var c = readCurrent(inner).rotateY;
      if (typeof c === 'number') {
        if (deg >= 170 && c < -90) c += 360; else if (deg <= 10 && c > 90) c -= 360;
        if (c) from = { rotateY: c };
      }
    }
    spring(inner, { rotateY: deg }, {
      from: from, response: opts.response || 0.5, damping: opts.damping == null ? 0.75 : opts.damping,
      map: function (c, t) {
        var s = 1 - 0.055 * Math.sin(Math.abs(c.rotateY) * Math.PI / 180);
        if (s < 0.94) s = 0.94; if (s > 1.02) s = 1.02;
        return 'scale(' + s.toFixed(4) + ') ' + t;
      },
      done: opts.done
    });
  };

  /* Переход внутри страницы (вкладки, смена вида) через View Transitions; без поддержки — сразу. */
  PP.vt = function (fn) {
    if (!doc.startViewTransition || reduced()) { fn(); return; }
    doc.startViewTransition(fn);
  };

  /* ---------- отклик на нажатие: подсветка и сжатие в момент pointerdown ---------- */
  var PRESS = 'button,[role="button"],summary,a.btn,.gbtn,a.card,.linkcard,.gcard,a[class$="-cta"],a[class*="-btn"],a[class*="-cta"],.chip,.reg-qchip,.pp-aiw-chip,a.cab-btn,.cab-link-btn,.flipcard,.rgflip';
  var CARD = 'a.card,.linkcard,.gcard,.cab-card';
  var pressed = null;
  function pressStart(el) {
    if (!el || el.disabled || el.classList.contains('pp-press')) return;
    if (!el.ppT) { /* гарантируем пружинный возврат после отпускания */
      var cs = getComputedStyle(el);
      var has = cs.transitionProperty && cs.transitionProperty.indexOf('transform') >= 0 && parseFloat(cs.transitionDuration) > 0;
      if (!has) el.style.transition = (cs.transition && cs.transition !== 'none' ? cs.transition + ', ' : '') + 'transform .34s cubic-bezier(.34,1.42,.64,1)';
      el.ppT = 1;
    }
    el.style.setProperty('--pp-press', el.matches(CARD) ? '.985' : '.97');
    el.classList.add('pp-press');
    pressed = el;
  }
  function pressEnd() { if (pressed) { pressed.classList.remove('pp-press'); pressed = null; } }
  function pressFind(e) { var t = e.target; return (t && t.closest) ? t.closest(PRESS) : null; }
  doc.addEventListener('pointerdown', function (e) { if (e.button && e.button !== 0) return; pressStart(pressFind(e)); }, true);
  doc.addEventListener('pointerup', pressEnd, true);
  doc.addEventListener('pointercancel', pressEnd, true);
  doc.addEventListener('pointerleave', function (e) { if (pressed && e.target === pressed) pressEnd(); }, true);
  doc.addEventListener('touchstart', function () {}, { passive: true, capture: true }); /* включает :active в iOS */

  /* ---------- мягкий край липкой шапки: вместо жёсткой линии — тень, нарастающая при скролле ---------- */
  var edges = [], edgeTick = false;
  function edgeUpdate() {
    edgeTick = false;
    var v = Math.min(1, (win.scrollY || doc.documentElement.scrollTop || 0) / 24).toFixed(3);
    for (var i = 0; i < edges.length; i++) edges[i].style.setProperty('--pp-edge', v);
  }
  win.addEventListener('scroll', function () {
    if (edgeTick || !edges.length) return;
    edgeTick = true;
    raf(edgeUpdate);
  }, { passive: true });

  var style = doc.createElement('style');
  style.id = 'pp-motion-style';
  style.textContent =
    '.pp-rv{opacity:0}' +
    '.pp-press{transform:scale(var(--pp-press,.97))!important;transition-duration:.07s!important}' +
    '.pp-edge::after{content:"";position:absolute;left:0;right:0;top:100%;height:18px;pointer-events:none;opacity:var(--pp-edge,0);background:linear-gradient(rgba(9,9,11,.08),rgba(9,9,11,0))}' +
    /* переходы между страницами: старая страница гаснет, новая мягко подъезжает; логотип — общий якорь */
    '@view-transition{navigation:auto}' +
    '::view-transition-old(root){animation:pp-vt-out .14s ease-in both}' +
    '::view-transition-new(root){animation:pp-vt-in .3s cubic-bezier(.2,.8,.2,1) both}' +
    '@keyframes pp-vt-out{to{opacity:0}}' +
    '@keyframes pp-vt-in{from{opacity:0;transform:translateY(6px)}}' +
    '/* стартовая карточка → первый шаг кабинета */' +
    '::view-transition-group(pp-entry-11),::view-transition-group(pp-entry-9),::view-transition-group(pp-entry-parents){animation-duration:.45s;animation-timing-function:cubic-bezier(.2,.9,.25,1)}' +
    '::view-transition-old(pp-entry-11),::view-transition-old(pp-entry-9),::view-transition-old(pp-entry-parents){animation:pp-vt-card-out .3s ease-out both}' +
    '::view-transition-new(pp-entry-11),::view-transition-new(pp-entry-9),::view-transition-new(pp-entry-parents){animation:pp-vt-card-in .3s .08s ease-in both}' +
    '@keyframes pp-vt-card-out{to{opacity:0}}' +
    '@keyframes pp-vt-card-in{from{opacity:0}}' +
    '::view-transition-group(pp-logo){animation-duration:.36s;animation-timing-function:cubic-bezier(.3,1.18,.5,1)}' +
    '::view-transition-old(pp-logo),::view-transition-new(pp-logo){animation-duration:.2s}' +
    '/* горизонтальные ленты: нативная прокрутка с мягкой доводкой к элементам */' +
    '.cab-path,.newtop .nlinks,.pp-head .pp-nav,.pill nav{scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch}' +
    '.cab-path .cab-path-step,.newtop .nlinks a,.pp-head .pp-nav a,.pill nav a{scroll-snap-align:start}' +
    '@media print{.pp-rv{opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.pp-rv{opacity:1}.pp-press{transform:none!important}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}';
  (doc.head || doc.documentElement).appendChild(style);

  /* Переход между страницами браузер может отменить (например, страница ещё не готова).
     Обещания такого перехода обязаны быть обработаны, иначе отмена всплывает как ошибка страницы. */
  function guardVT(e) {
    var vt = e && e.viewTransition;
    if (!vt) return;
    ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { if (vt[k] && vt[k].catch) vt[k].catch(function () {}); });
  }
  win.addEventListener('pageswap', guardVT);
  win.addEventListener('pagereveal', guardVT);
  /* Браузер иногда отменяет межстраничный переход до события pagereveal (состояние страницы ещё не готово)
     и сообщает об этом необработанным отказом обещания. Переход по ссылке при этом работает как обычно,
     просто без анимации. Гасим именно этот отказ, остальные ошибки не трогаем. */
  win.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    if (r && r.name === 'InvalidStateError' && /ViewTransition|view transition/i.test(String(r.message || ''))) e.preventDefault();
  });

  function init() {
    var list = doc.querySelectorAll('.newtop,.pillwrap,[class$="-top"]');
    for (var i = 0; i < list.length; i++) {
      var p = getComputedStyle(list[i]).position;
      if ((p === 'sticky' || p === 'fixed') && edges.indexOf(list[i]) < 0) { list[i].classList.add('pp-edge'); edges.push(list[i]); }
    }
    if (edges.length) edgeUpdate();
    /* Карточки входят поочерёдно при появлении — на всех страницах */
    /* кабинет не трогаем: у его карточек собственный вход (cabCardIn) */
    if (doc.documentElement.getAttribute('data-pp-reveal') !== 'off' && !(doc.body && doc.body.classList.contains('legacy-cabinet'))) {
      PP.reveal(doc.body, 'main .card, main .linkcard, main [class$="-tile"], main [class$="-card"], .bento > .gcard');
    }
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
