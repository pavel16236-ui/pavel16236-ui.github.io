/* Product 2027 · Fluid v3 — единый физический движок Apple WWDC («Designing Fluid Interfaces»)
   + микро-примитивы уровня React Bits, Aceternity UI, Motion Primitives, Cult UI, Animate UI, Libraries.dev.
   Vanilla JS, 0 внешних зависимостей. Строго уважает prefers-reduced-motion и prefers-reduced-transparency. */
(function () {
  'use strict';
  var win = window, doc = document;
  if (win.PP && win.PP.version >= 3) return;

  var mq = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var fineMq = win.matchMedia ? win.matchMedia('(hover: hover) and (pointer: fine)') : null;
  function reduced() { return !!(mq && mq.matches); }
  function isFinePointer() { return !!(fineMq && fineMq.matches); }
  var raf = win.requestAnimationFrame ? win.requestAnimationFrame.bind(win) : function (f) { return win.setTimeout(function () { f(Date.now()); }, 16); };
  var nf = typeof Intl !== 'undefined' ? new Intl.NumberFormat('ru-RU') : { format: function (n) { return String(n); } };

  /* ---------- Формулы физики Apple WWDC 2018 ---------- */
  function rubberband(overshoot, dimension, constant) {
    var d = dimension || 300, c = constant == null ? 0.55 : constant;
    var sign = overshoot < 0 ? -1 : 1, abs = Math.abs(overshoot);
    return sign * (abs * d * c) / (d + c * abs);
  }
  function project(initialVelocity, decelerationRate) {
    var d = decelerationRate == null ? 0.998 : decelerationRate;
    return (initialVelocity / 1000) * d / (1 - d);
  }

  /* ---------- Пружинный движок DOM-элементов ----------
     Одна пружина на элемент: любая новая цель стартует от текущего экранного значения
     с сохранением текущей скорости (прерываемость без «кирпичной стены»). */
  var IDENTITY = { x: 0, y: 0, scale: 1, rotate: 0, rotateY: 0, rotateX: 0 };
  var EPS = { x: 0.08, y: 0.08, scale: 0.0012, rotate: 0.04, rotateY: 0.04, rotateX: 0.04, opacity: 0.002 };
  var VEPS = { x: 10, y: 10, scale: 0.025, rotate: 6, rotateY: 6, rotateX: 6, opacity: 0.025 };
  var live = new WeakMap();
  var active = [];
  var scalars = {};
  var scalarKeys = [];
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
    if (c.rotateX) t += 'rotateX(' + c.rotateX.toFixed(2) + 'deg) ';
    if (c.rotateY) t += 'rotateY(' + c.rotateY.toFixed(2) + 'deg) ';
    if (st.map) t = st.map(c, t);
    el.style.transform = t;
    if (c.opacity != null) el.style.opacity = c.opacity.toFixed(3);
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

  function ensureLoop() {
    if (!running) { running = true; last = performance.now(); raf(loop); }
  }

  function loop(t) {
    var dt = Math.min(0.032, Math.max(0.001, (t - last) / 1000)) || 0.016;
    last = t;
    var idle = true, n, d, i, s, h = dt / 4;

    for (i = active.length - 1; i >= 0; i--) {
      var el = active[i], st = live.get(el);
      if (!st) { active.splice(i, 1); continue; }
      if (t < st.wait) { idle = false; continue; }
      for (s = 0; s < 4; s++) {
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

    for (i = scalarKeys.length - 1; i >= 0; i--) {
      var key = scalarKeys[i], sv = scalars[key];
      if (!sv) { scalarKeys.splice(i, 1); continue; }
      for (s = 0; s < 4; s++) {
        var acc = -sv.k * (sv.cur - sv.tgt) - sv.c * sv.vel;
        sv.vel += acc * h;
        sv.cur += sv.vel * h;
      }
      if (Math.abs(sv.cur - sv.tgt) <= sv.eps && Math.abs(sv.vel) <= sv.veps) {
        sv.cur = sv.tgt;
        sv.vel = 0;
        try { sv.onUpdate(sv.cur); } catch (e) {}
        var doneFn = sv.onDone;
        delete scalars[key];
        scalarKeys.splice(i, 1);
        if (doneFn) { try { doneFn(sv.cur); } catch (e) {} }
      } else {
        try { sv.onUpdate(sv.cur); } catch (e) {}
        idle = false;
      }
    }

    if (!idle) raf(loop); else running = false;
  }

  function spring(el, to, opts) {
    opts = opts || {};
    if (!el || !to) return;
    var names = Object.keys(to), i, n;
    if (!names.length) return;
    if (reduced()) {
      var st0 = live.get(el);
      if (st0) finish(el, st0);
      if (opts.keep) {
        var mock = { cur: {}, tgt: to, map: opts.map };
        for (i = 0; i < names.length; i++) mock.cur[names[i]] = to[names[i]];
        fmt(el, mock);
      } else {
        el.style.transform = '';
        el.style.willChange = '';
        if (to.opacity != null) el.style.opacity = to.opacity >= 0.999 ? '' : to.opacity;
      }
      if (opts.done) opts.done(el);
      return;
    }
    var st = live.get(el), fresh = !st;
    if (!st) {
      st = { cur: readCurrent(el), vel: {}, tgt: {}, done: [], map: null, wait: 0, k: 0, c: 0, keep: !!opts.keep, prevTransition: el.style.transition };
      live.set(el, st);
      el.style.transition = 'none';
      el.style.willChange = 'transform, opacity';
    } else if (opts.keep != null) {
      st.keep = !!opts.keep;
    }
    var w = 2 * Math.PI / (opts.response || 0.35);
    st.k = w * w;
    st.c = 2 * w * (opts.damping == null ? 1 : opts.damping);
    for (i = 0; i < names.length; i++) {
      n = names[i];
      if (fresh && opts.from && opts.from[n] != null) st.cur[n] = opts.from[n];
      else if (st.cur[n] == null || !isFinite(st.cur[n])) st.cur[n] = (n === 'opacity' ? 1 : (IDENTITY[n] != null ? IDENTITY[n] : 0));
      if (opts.velocity && typeof opts.velocity[n] === 'number' && isFinite(opts.velocity[n])) st.vel[n] = opts.velocity[n];
      else if (typeof st.vel[n] !== 'number' || !isFinite(st.vel[n])) st.vel[n] = 0;
      st.tgt[n] = to[n];
    }
    if (opts.map) st.map = opts.map;
    if (opts.done) st.done.push(opts.done);
    st.wait = opts.delay ? performance.now() + opts.delay : 0;
    fmt(el, st);
    if (active.indexOf(el) < 0) active.push(el);
    ensureLoop();
  }

  /* Скалярная пружина с сохранением скорости при перехвате (для колец готовности, скользящих пилюль, аккордеонов). */
  function springValue(key, from, to, opts, onUpdate, onDone) {
    opts = opts || {};
    if (reduced()) {
      delete scalars[key];
      if (onUpdate) onUpdate(to);
      if (onDone) onDone(to);
      return;
    }
    var sv = scalars[key];
    var w = 2 * Math.PI / (opts.response || 0.36);
    if (!sv) {
      sv = { cur: from, vel: opts.velocity || 0, tgt: to, k: w * w, c: 2 * w * (opts.damping == null ? 1 : opts.damping), eps: opts.eps || 0.08, veps: opts.veps || 2, onUpdate: onUpdate, onDone: onDone };
      scalars[key] = sv;
      scalarKeys.push(key);
    } else {
      sv.tgt = to;
      sv.k = w * w;
      sv.c = 2 * w * (opts.damping == null ? 1 : opts.damping);
      sv.onUpdate = onUpdate;
      sv.onDone = onDone;
    }
    ensureLoop();
  }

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

  var PP = win.PP = {
    version: 3,
    spring: spring,
    springValue: springValue,
    stop: stop,
    reduced: reduced,
    rubberband: rubberband,
    project: project,
    isMoving: function (el) { return !!(el && live.has(el)); }
  };

  /* ---------- Stagger & Viewport Reveal ---------- */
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
      spring(el, to, { from: from, response: opts.response || 0.42, damping: opts.damping == null ? 1 : opts.damping, delay: Math.min(cap, j * step) });
      j++;
    }
  };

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
      }, { rootMargin: '0px 0px -5% 0px', threshold: 0.01 });
    }
    PP.reveal.opts = opts;
    var nodes = (root && root.querySelectorAll) ? root.querySelectorAll(sel) : [];
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.ppSeen || el.ppRevealed) continue;
      if (el.parentElement && el.parentElement.closest(sel)) continue;
      el.ppSeen = true;
      el.classList.add('pp-rv');
      io.observe(el);
    }
  };

  /* ---------- Wallet-style 3D Flip с прерываемостью на лету ---------- */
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

  PP.vt = function (fn) {
    if (!doc.startViewTransition || reduced()) { fn(); return; }
    try {
      var vt = doc.startViewTransition(fn);
      if (vt && vt.finished && vt.finished.catch) vt.finished.catch(function () {});
    } catch (e) { fn(); }
  };

  /* ---------- React Bits: Однократный табличный Count-Up (≤ 560 мс, без зацикливания) ---------- */
  var countId = 0;
  PP.countUp = function (el, targetVal, opts) {
    if (!el) return;
    opts = opts || {};
    var num = typeof targetVal === 'number' ? targetVal : parseFloat(String(targetVal).replace(/[^\d.-]/g, ''));
    if (!isFinite(num)) { if (targetVal != null) el.textContent = String(targetVal); return; }
    var suffix = opts.suffix || '';
    var prefix = opts.prefix || '';
    var decimals = opts.decimals || 0;
    var formatFn = opts.format || function (v) {
      var rounded = decimals ? Number(v.toFixed(decimals)) : Math.round(v);
      return prefix + nf.format(rounded) + suffix;
    };
    var prev = el.ppCountVal;
    el.ppCountVal = num;
    if (reduced() || (prev === num && !opts.force)) {
      el.textContent = formatFn(num);
      return;
    }
    var start = (typeof prev === 'number' && isFinite(prev)) ? prev : (opts.from != null ? opts.from : Math.round(num * 0.42));
    if (!el.ppCountKey) el.ppCountKey = 'cnt_' + (++countId);
    el.style.fontVariantNumeric = 'tabular-nums';
    springValue(el.ppCountKey, start, num, {
      response: opts.response || 0.48,
      damping: 1,
      eps: decimals ? 0.02 : 0.45,
      veps: 2
    }, function (v) {
      el.textContent = formatFn(v);
    }, function () {
      el.textContent = formatFn(num);
    });
  };

  /* ---------- Motion Primitives: Text Morph для живого подтверждения кнопок ---------- */
  PP.morphText = function (btn, nextText, opts) {
    if (!btn) return;
    opts = opts || {};
    if (btn.textContent === nextText) return;
    if (reduced()) { btn.textContent = nextText; return; }
    var w = btn.offsetWidth;
    if (w > 0 && !opts.autoWidth) btn.style.minWidth = w + 'px';
    spring(btn, { scale: 1 }, { from: { scale: 0.95 }, response: 0.3, damping: 0.72, done: function () {
      if (!opts.keepWidth) btn.style.minWidth = '';
    } });
    btn.textContent = nextText;
  };

  /* ---------- Motion Primitives: Скользящая пружинная подложка вкладок и сегментов ---------- */
  var pillSeq = 0;
  PP.pillGroup = function (container, itemSel, isActiveFn, opts) {
    if (!container || container.ppPillInit) return;
    container.ppPillInit = true;
    opts = opts || {};
    var gid = 'pill_' + (++pillSeq);
    var cs = getComputedStyle(container);
    if (cs.position === 'static') container.style.position = 'relative';
    container.classList.add('pp-pill-host');
    if (opts.theme === 'light') container.classList.add('pp-pill-light');

    var ind = doc.createElement('span');
    ind.className = 'pp-mp-pill' + (opts.pillClass ? ' ' + opts.pillClass : '');
    ind.setAttribute('aria-hidden', 'true');
    container.insertBefore(ind, container.firstChild);

    var state = { x: 0, y: 0, w: 0, h: 0, ready: false };

    function activeEl() {
      var items = container.querySelectorAll(itemSel);
      for (var i = 0; i < items.length; i++) {
        if (isActiveFn(items[i])) return items[i];
      }
      return null;
    }

    function sync(immediate) {
      var act = activeEl();
      if (!act || act.offsetParent === null) {
        ind.style.opacity = '0';
        state.ready = false;
        return;
      }
      var x = act.offsetLeft;
      var y = act.offsetTop;
      var w = act.offsetWidth;
      var h = act.offsetHeight;
      if (w <= 0 || h <= 0) return;

      var br = getComputedStyle(act).borderRadius;
      if (br) ind.style.borderRadius = br;
      ind.style.opacity = '1';

      if (!state.ready || immediate || reduced()) {
        state.x = x; state.y = y; state.w = w; state.h = h; state.ready = true;
        ind.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
        ind.style.width = w.toFixed(1) + 'px';
        ind.style.height = h.toFixed(1) + 'px';
        if (!container.classList.contains('pp-pill-ready')) container.classList.add('pp-pill-ready');
        return;
      }

      if (!container.classList.contains('pp-pill-ready')) container.classList.add('pp-pill-ready');
      var resp = opts.response || 0.32, damp = opts.damping == null ? 0.86 : opts.damping;
      springValue(gid + '_x', state.x, x, { response: resp, damping: damp }, function (v) {
        state.x = v;
        ind.style.transform = 'translate3d(' + state.x.toFixed(2) + 'px,' + state.y.toFixed(2) + 'px,0)';
      });
      springValue(gid + '_y', state.y, y, { response: resp, damping: damp }, function (v) {
        state.y = v;
        ind.style.transform = 'translate3d(' + state.x.toFixed(2) + 'px,' + state.y.toFixed(2) + 'px,0)';
      });
      springValue(gid + '_w', state.w, w, { response: resp, damping: damp }, function (v) {
        state.w = v;
        ind.style.width = Math.max(8, v).toFixed(2) + 'px';
      });
      springValue(gid + '_h', state.h, h, { response: resp, damping: damp }, function (v) {
        state.h = v;
        ind.style.height = Math.max(8, v).toFixed(2) + 'px';
      });
    }

    raf(function () { sync(true); });
    if ('MutationObserver' in win) {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var t = muts[i].target;
          if (t !== container && t !== ind) { sync(false); break; }
        }
      });
      mo.observe(container, { attributes: true, subtree: true, childList: true, attributeFilter: ['class', 'aria-selected', 'aria-pressed'] });
    }
    win.addEventListener('resize', function () { sync(true); }, { passive: true });
    return { sync: sync };
  };

  /* ---------- Apple UIControl: Отклик в 1-й кадр + ~10px Touch Hysteresis ---------- */
  var PRESS = 'button,[role="button"],summary,a.btn,.gbtn,a.card,.linkcard,.gcard,a[class$="-cta"],a[class*="-btn"],a[class*="-cta"],.chip,.pp-chip,.reg-qchip,.pp-aiw-chip,a.cab-btn,.cab-link-btn,.flipcard,.rgflip,.puls-tab';
  var CARD = 'a.card,.linkcard,.gcard,.cab-card';
  var NO_SCALE_CARD = '.flipcard,.rgflip';
  var pressed = null, pressRect = null, pressId = null, pressInside = false;

  function applyPressVisual(el, activePress) {
    if (!el) return;
    if (activePress) {
      if (!el.ppT && !el.matches(NO_SCALE_CARD)) {
        var cs = getComputedStyle(el);
        var has = cs.transitionProperty && cs.transitionProperty.indexOf('transform') >= 0 && parseFloat(cs.transitionDuration) > 0;
        if (!has) el.style.transition = (cs.transition && cs.transition !== 'none' ? cs.transition + ', ' : '') + 'transform .32s cubic-bezier(.34,1.45,.64,1)';
        el.ppT = 1;
      }
      el.style.setProperty('--pp-press', el.matches(CARD) ? '.984' : '.968');
      el.classList.add('pp-press');
    } else {
      el.classList.remove('pp-press');
    }
  }

  function pressStart(el, e) {
    if (!el || el.disabled || (el.getAttribute && el.getAttribute('aria-disabled') === 'true')) return;
    pressed = el;
    pressId = e.pointerId;
    pressRect = el.getBoundingClientRect();
    pressInside = true;
    applyPressVisual(el, true);
  }

  function pressMove(e) {
    if (!pressed || (pressId != null && e.pointerId !== pressId) || !pressRect) return;
    var pad = 10; /* ~10px гистерезис касания по гайдлайнам Apple WWDC */
    var inside = e.clientX >= pressRect.left - pad && e.clientX <= pressRect.right + pad &&
                 e.clientY >= pressRect.top - pad && e.clientY <= pressRect.bottom + pad;
    if (inside !== pressInside) {
      pressInside = inside;
      applyPressVisual(pressed, inside);
    }
  }

  function pressEnd(e, committed) {
    if (!pressed) return;
    var el = pressed;
    var wasInside = pressInside;
    pressed = null; pressRect = null; pressId = null; pressInside = false;
    applyPressVisual(el, false);
    /* Пружинная отдача при отпускании на кнопках (если не flip-карточка и не ссылка с мгновенным уходом) */
    if (committed && wasInside && !reduced() && !el.matches(NO_SCALE_CARD) && !el.matches(CARD) && el.tagName === 'BUTTON') {
      spring(el, { scale: 1 }, { from: { scale: 0.97 }, response: 0.28, damping: 0.74 });
    }
  }

  function pressFind(e) { var t = e.target; return (t && t.closest) ? t.closest(PRESS) : null; }
  doc.addEventListener('pointerdown', function (e) { if (e.button && e.button !== 0) return; pressStart(pressFind(e), e); }, true);
  doc.addEventListener('pointermove', pressMove, { passive: true, capture: true });
  doc.addEventListener('pointerup', function (e) { pressEnd(e, true); }, true);
  doc.addEventListener('pointercancel', function (e) { pressEnd(e, false); }, true);
  doc.addEventListener('touchstart', function () {}, { passive: true, capture: true });

  /* ---------- Aceternity UI / React Bits: Specular Glass Spotlight + Micro-Magnetic ---------- */
  var spotHost = null, spotRaf = false, spotX = 0, spotY = 0;
  var SPOT_SEL = '.gcard,.cab-card,.puls-stat,.puls-info-card,.flipcard,.rgflip';
  function updateSpot() {
    spotRaf = false;
    if (!spotHost) return;
    var r = spotHost.getBoundingClientRect();
    spotHost.style.setProperty('--pp-mx', (spotX - r.left).toFixed(1) + 'px');
    spotHost.style.setProperty('--pp-my', (spotY - r.top).toFixed(1) + 'px');
  }
  doc.addEventListener('pointermove', function (e) {
    if (!isFinePointer() || reduced()) return;
    var t = e.target && e.target.closest ? e.target.closest(SPOT_SEL) : null;
    if (spotHost && spotHost !== t) spotHost.classList.remove('pp-spot-on');
    spotHost = t;
    if (!t) return;
    t.classList.add('pp-spot-on');
    spotX = e.clientX; spotY = e.clientY;
    if (!spotRaf) { spotRaf = true; raf(updateSpot); }
  }, { passive: true });

  /* Libraries.dev: Деликатное магнитное притяжение (±2.8px) логотипа 5×5 и главных CTA */
  var magEl = null;
  var MAG_SEL = '.logo-mark,.pp-logo-mark,.newtop .ncta';
  doc.addEventListener('pointermove', function (e) {
    if (!isFinePointer() || reduced() || pressed) return;
    var t = e.target && e.target.closest ? e.target.closest(MAG_SEL) : null;
    if (magEl && magEl !== t) {
      spring(magEl, { x: 0, y: 0 }, { response: 0.34, damping: 0.74 });
      magEl = null;
    }
    if (!t) return;
    magEl = t;
    var r = t.getBoundingClientRect();
    var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    spring(t, { x: Math.max(-3, Math.min(3, dx * 2.8)), y: Math.max(-2.5, Math.min(2.5, dy * 2.4)) }, { response: 0.22, damping: 0.9, keep: true });
  }, { passive: true });
  doc.addEventListener('pointerdown', function () {
    if (magEl) { spring(magEl, { x: 0, y: 0 }, { response: 0.2, damping: 1 }); magEl = null; }
  }, true);

  /* ---------- Непрерывный край липкой шапки (WWDC Scroll Edge Material) ---------- */
  var edges = [], edgeTick = false;
  function edgeUpdate() {
    edgeTick = false;
    var sy = win.scrollY || doc.documentElement.scrollTop || 0;
    var v = Math.min(1, sy / 28).toFixed(3);
    for (var i = 0; i < edges.length; i++) edges[i].style.setProperty('--pp-edge', v);
  }
  win.addEventListener('scroll', function () {
    if (edgeTick || !edges.length) return;
    edgeTick = true;
    raf(edgeUpdate);
  }, { passive: true });

  /* ---------- Cult UI: Dynamic Island — живая капсула плана 5×5 на всех страницах ---------- */
  var islandEl = null, islandOpen = false, islandTimer = null;

  function readPlanSummary() {
    var list = [], prio = {}, profile = {};
    try { list = JSON.parse(localStorage.getItem('pp_plan') || '[]'); if (!Array.isArray(list)) list = []; } catch (e) { list = []; }
    try { prio = JSON.parse(localStorage.getItem('pp_prio') || '{}') || {}; } catch (e) { prio = {}; }
    try { profile = JSON.parse(localStorage.getItem('pp_profile_v1') || '{}') || {}; } catch (e) { profile = {}; }
    var vuzSet = {};
    var parsed = list.map(function (raw, idx) {
      var s = String(raw || '');
      var parts = s.indexOf('|') >= 0 ? s.split('|') : s.split('::');
      var vuz = (parts[0] || '').trim() || 'Вуз';
      var prog = (parts[1] || '').trim() || 'Направление';
      var city = (parts[2] || '').trim();
      vuzSet[vuz] = true;
      return { key: s, vuz: vuz, prog: prog, city: city, prio: idx + 1 };
    });
    return {
      count: parsed.length,
      vuzCount: Object.keys(vuzSet).length,
      score: profile && profile.score ? Number(profile.score) : null,
      items: parsed
    };
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function mountIsland() {
    if (islandEl || !doc.body || location.pathname === '/ai.html') return;
    var sum = readPlanSummary();
    var isHome = doc.body.classList.contains('home-glass');
    islandEl = doc.createElement('aside');
    islandEl.id = 'ppIsland';
    islandEl.className = 'pp-island' + (isHome ? ' is-home' : '');
    islandEl.setAttribute('aria-label', 'Статус плана поступления 5×5');
    islandEl.hidden = (sum.count === 0);
    islandEl.innerHTML =
      '<button type="button" class="pp-island-pill" id="ppIslandBtn" aria-expanded="false" aria-controls="ppIslandDrawer">' +
        '<span class="pp-island-dot" aria-hidden="true"></span>' +
        '<span class="pp-island-txt" id="ppIslandTxt"></span>' +
        '<span class="pp-island-tag" id="ppIslandTag"></span>' +
      '</button>' +
      '<div class="pp-island-drawer" id="ppIslandDrawer" hidden></div>';
    doc.body.appendChild(islandEl);

    var btn = islandEl.querySelector('#ppIslandBtn');
    var drawer = islandEl.querySelector('#ppIslandDrawer');

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleIslandDrawer();
    });
    drawer.addEventListener('click', function (e) {
      e.stopPropagation();
      var rm = e.target.closest ? e.target.closest('[data-island-rm]') : null;
      if (rm) {
        var key = rm.getAttribute('data-island-rm');
        try {
          var arr = JSON.parse(localStorage.getItem('pp_plan') || '[]');
          arr = arr.filter(function (x) { return x !== key; });
          origSetItem.call(localStorage, 'pp_plan', JSON.stringify(arr));
          try { win.dispatchEvent(new StorageEvent('storage', { key: 'pp_plan' })); } catch (e2) {}
          win.dispatchEvent(new CustomEvent('pp:plan-updated', { detail: { action: 'remove', key: key } }));
        } catch (err) {}
        renderIsland(false);
        return;
      }
      var aiBtn = e.target.closest ? e.target.closest('#ppIslandAskAi') : null;
      if (aiBtn) {
        closeIslandDrawer();
        var s = readPlanSummary();
        var ctxPayload = {
          created_at: Date.now(),
          source: 'plan_5x5_island',
          context: 'План 5×5 пользователя: ' + s.vuzCount + ' из 5 вузов, ' + s.count + ' направлений' + (s.score ? (', баллы профиля: ' + s.score) : '') + '. Выбрано: ' + s.items.slice(0, 6).map(function (it) { return it.vuz + ' — ' + it.prog; }).join('; '),
          question: 'Проверь баланс моего плана 5×5 по ориентирам 2026 года и подскажи следующий шаг'
        };
        try {
          sessionStorage.setItem('pp_ai_context_v1', JSON.stringify(ctxPayload));
          sessionStorage.setItem('5x5_ai_context', JSON.stringify(ctxPayload));
        } catch (err) {}
        var fab = doc.getElementById('ppAiFab');
        var cabAi = doc.getElementById('cabNavAi');
        setTimeout(function () {
          if (cabAi && location.pathname.indexOf('cabinet') >= 0) cabAi.click();
          else if (fab) fab.click();
          else location.href = '/ai.html';
        }, 0);
      }
    });
    doc.addEventListener('click', function () { if (islandOpen) closeIslandDrawer(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && islandOpen) { closeIslandDrawer(); btn.focus(); } });
    renderIsland(false);
  }

  function renderIsland(pulseMsg) {
    if (!islandEl) mountIsland();
    if (!islandEl) return;
    var sum = readPlanSummary();
    var txt = islandEl.querySelector('#ppIslandTxt');
    var tag = islandEl.querySelector('#ppIslandTag');
    var drawer = islandEl.querySelector('#ppIslandDrawer');

    if (sum.count === 0 && !pulseMsg) {
      if (!islandEl.hidden) {
        closeIslandDrawer();
        islandEl.hidden = true;
      }
      return;
    }

    var wasHidden = islandEl.hidden;
    islandEl.hidden = false;
    txt.textContent = pulseMsg || ('План 5×5 · ' + sum.vuzCount + '/5 вузов');
    tag.textContent = sum.count + ' прогр.' + (sum.score ? ' · ' + sum.score + ' б.' : '');

    if (wasHidden || pulseMsg) {
      var pill = islandEl.querySelector('.pp-island-pill');
      spring(pill, { y: 0, scale: 1, opacity: 1 }, {
        from: wasHidden ? { y: -12, scale: 0.88, opacity: 0 } : { scale: 0.94 },
        response: 0.36,
        damping: 0.72
      });
    }

    if (pulseMsg) {
      if (islandTimer) clearTimeout(islandTimer);
      islandTimer = setTimeout(function () { renderIsland(false); }, 2200);
    }

    if (drawer && !drawer.hidden) fillIslandDrawer(drawer, sum);
  }

  function fillIslandDrawer(drawer, sum) {
    var rows = sum.items.slice(0, 5).map(function (it, idx) {
      return '<div class="pp-isl-row">' +
        '<span class="pp-isl-num">#' + (idx + 1) + '</span>' +
        '<span class="pp-isl-main"><b>' + escHtml(it.vuz) + '</b><small>' + escHtml(it.prog) + '</small></span>' +
        '<button type="button" class="pp-isl-rm" data-island-rm="' + escHtml(it.key) + '" aria-label="Убрать из плана">×</button>' +
      '</div>';
    }).join('');
    var more = sum.count > 5 ? '<div class="pp-isl-more">И ещё ' + (sum.count - 5) + ' в кабинете</div>' : '';
    var onCab = location.pathname.indexOf('cabinet') >= 0;
    drawer.innerHTML =
      '<div class="pp-isl-head"><b>Живой план 5×5</b><span>' + sum.vuzCount + ' из 5 вузов · лимит приёма</span></div>' +
      (rows || '<div class="pp-isl-empty">План пуст — добавь направления из каталога.</div>') +
      more +
      '<div class="pp-isl-actions">' +
        (onCab
          ? '<a class="pp-isl-btn primary" href="#cabPlanCard">К списку ↓</a>'
          : '<a class="pp-isl-btn primary" href="/cabinet.html#cabPlanCard">Открыть в кабинете →</a>') +
        '<button type="button" class="pp-isl-btn ghost" id="ppIslandAskAi">Разбор с ИИ</button>' +
      '</div>';
  }

  function toggleIslandDrawer() {
    if (islandOpen) closeIslandDrawer(); else openIslandDrawer();
  }
  function openIslandDrawer() {
    if (!islandEl) return;
    var drawer = islandEl.querySelector('#ppIslandDrawer');
    var btn = islandEl.querySelector('#ppIslandBtn');
    fillIslandDrawer(drawer, readPlanSummary());
    drawer.hidden = false;
    islandOpen = true;
    btn.setAttribute('aria-expanded', 'true');
    spring(drawer, { y: 0, scale: 1, opacity: 1 }, { from: { y: -8, scale: 0.95, opacity: 0 }, response: 0.34, damping: 0.82 });
  }
  function closeIslandDrawer() {
    if (!islandEl || !islandOpen) return;
    var drawer = islandEl.querySelector('#ppIslandDrawer');
    var btn = islandEl.querySelector('#ppIslandBtn');
    islandOpen = false;
    btn.setAttribute('aria-expanded', 'false');
    spring(drawer, { y: -6, scale: 0.96, opacity: 0 }, { response: 0.22, damping: 1, done: function () {
      if (!islandOpen) drawer.hidden = true;
    } });
  }

  PP.notifyIsland = function (msg) { renderIsland(msg || false); };

  /* Перехват изменений pp_plan в localStorage, чтобы Dynamic Island мгновенно откликался в каталоге и кабинете */
  var origSetItem = Storage.prototype.setItem;
  try {
    Storage.prototype.setItem = function (k, v) {
      var prevLen = -1;
      if (k === 'pp_plan') {
        try { prevLen = JSON.parse(this.getItem('pp_plan') || '[]').length; } catch (e) {}
      }
      origSetItem.apply(this, arguments);
      if (k === 'pp_plan') {
        var nextLen = 0;
        try { nextLen = JSON.parse(v || '[]').length; } catch (e) {}
        if (prevLen >= 0 && nextLen !== prevLen) {
          renderIsland(nextLen > prevLen ? 'Добавлено в план 5×5 ✓' : 'Обновлён план 5×5');
        } else {
          renderIsland(false);
        }
      } else if (k === 'pp_profile_v1') {
        if (islandEl && !islandEl.hidden) renderIsland(false);
      }
    };
  } catch (e) {}
  win.addEventListener('storage', function (e) {
    if (!e || e.key === 'pp_plan' || e.key === 'pp_profile_v1') renderIsland(false);
  });

  /* ---------- Инжектируемый глобальный слой стилей Fluid v3 ---------- */
  var style = doc.createElement('style');
  style.id = 'pp-motion-style';
  style.textContent =
    '.pp-rv{opacity:0}' +
    '.pp-press{transform:scale(var(--pp-press,.968))!important;transition-duration:.065s!important}' +
    '.pp-edge::after{content:"";position:absolute;left:0;right:0;top:100%;height:20px;pointer-events:none;opacity:var(--pp-edge,0);background:linear-gradient(rgba(9,9,11,.08),rgba(9,9,11,0))}' +
    /* Aceternity / React Bits: Specular Glass Spotlight */
    '.gcard,.cab-card,.puls-stat,.puls-info-card{position:relative}' +
    '.pp-spot-on::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:2;background:radial-gradient(300px circle at var(--pp-mx,50%) var(--pp-my,50%),rgba(79,70,229,.085),transparent 68%);opacity:1;transition:opacity .25s ease}' +
    '.gcard.price-free.pp-spot-on::after{background:radial-gradient(320px circle at var(--pp-mx,50%) var(--pp-my,50%),rgba(255,255,255,.16),transparent 68%)}' +
    /* Motion Primitives: Скользящая пилюля под активной вкладкой */
    '.pp-mp-pill{position:absolute;left:0;top:0;z-index:0;pointer-events:none;background:#09090B;border-radius:999px;box-shadow:0 2px 8px rgba(9,9,11,.16);opacity:0;will-change:transform,width,height}' +
    '.pp-pill-light > .pp-mp-pill{background:#EEF2FF;border:1px solid #4F46E5;box-shadow:0 2px 8px rgba(79,70,229,.12)}' +
    '.pp-pill-ready > button,.pp-pill-ready > [role="tab"]{position:relative;z-index:1}' +
    '.pp-pill-ready:not(.pp-pill-light) > .active,.pp-pill-ready:not(.pp-pill-light) > .is-active{background:transparent!important;border-color:transparent!important;box-shadow:none!important;color:#fff!important}' +
    '.pp-pill-ready.pp-pill-light > .on{background:transparent!important;border-color:transparent!important;box-shadow:none!important}' +
    /* Cult UI: Dynamic Island */
    '.pp-island{position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:2500;display:flex;flex-direction:column;align-items:center;font-family:"Inter",system-ui,-apple-system,sans-serif;pointer-events:none}' +
    '.pp-island.is-home{top:18px}' +
    '.pp-island[hidden]{display:none!important}' +
    '.pp-island-pill{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 13px 0 11px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(15,15,18,.88);-webkit-backdrop-filter:blur(22px) saturate(180%);backdrop-filter:blur(22px) saturate(180%);color:#fff;box-shadow:0 1px 0 rgba(255,255,255,.14) inset,0 14px 32px -8px rgba(9,9,11,.36);font:600 12px/1 "Inter",sans-serif;letter-spacing:-.01em;cursor:pointer;white-space:nowrap;-webkit-tap-highlight-color:transparent}' +
    '.pp-island-pill:hover{background:rgba(24,24,28,.94)}' +
    '.pp-island-pill:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(79,70,229,.45),0 14px 32px -8px rgba(9,9,11,.36)}' +
    '.pp-island-dot{width:7px;height:7px;border-radius:50%;background:#818CF8;box-shadow:0 0 0 3px rgba(129,140,248,.24)}' +
    '.pp-island-tag{padding:3px 7px;border-radius:999px;background:rgba(255,255,255,.13);color:#E0E7FF;font:600 10.5px/1 "JetBrains Mono",monospace;font-variant-numeric:tabular-nums}' +
    '.pp-island-drawer{pointer-events:auto;margin-top:8px;width:min(340px,calc(100vw - 24px));padding:13px;border-radius:18px;border:1px solid rgba(228,228,231,.9);background:rgba(255,255,255,.88);-webkit-backdrop-filter:blur(26px) saturate(190%);backdrop-filter:blur(26px) saturate(190%);box-shadow:0 1px 0 #fff inset,0 24px 54px -14px rgba(9,9,11,.24);color:#09090B;transform-origin:50% 0}' +
    '.pp-island-drawer[hidden]{display:none!important}' +
    '.pp-isl-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding-bottom:8px;margin-bottom:6px;border-bottom:1px solid rgba(9,9,11,.06)}' +
    '.pp-isl-head b{font:650 12.5px/1.2 "Inter",sans-serif;color:#09090B}' +
    '.pp-isl-head span{font:500 10px/1.2 "JetBrains Mono",monospace;color:#6E6E73}' +
    '.pp-isl-row{display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(9,9,11,.04)}' +
    '.pp-isl-num{flex-shrink:0;width:22px;height:20px;border-radius:6px;background:#EEF2FF;color:#4F46E5;display:inline-flex;align-items:center;justify-content:center;font:600 10px/1 "JetBrains Mono",monospace}' +
    '.pp-isl-main{flex:1;min-width:0}' +
    '.pp-isl-main b{display:block;font:600 11.5px/1.25 "Inter",sans-serif;color:#09090B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.pp-isl-main small{display:block;font:400 10.5px/1.25 "Inter",sans-serif;color:#6E6E73;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.pp-isl-rm{flex-shrink:0;width:22px;height:22px;border:0;border-radius:7px;background:#F4F4F5;color:#6E6E73;font:700 13px/1 "Inter",sans-serif;cursor:pointer}' +
    '.pp-isl-rm:hover{background:#FEE2E2;color:#DC2626}' +
    '.pp-isl-more,.pp-isl-empty{padding:6px 0;font:400 11px/1.4 "Inter",sans-serif;color:#6E6E73}' +
    '.pp-isl-actions{display:flex;gap:7px;margin-top:9px}' +
    '.pp-isl-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;height:32px;padding:0 10px;border-radius:9px;font:600 11.5px/1 "Inter",sans-serif;text-decoration:none;cursor:pointer;border:1px solid #E4E4E7;background:#fff;color:#09090B}' +
    '.pp-isl-btn.primary{background:#4F46E5;border-color:#4F46E5;color:#fff}' +
    '.pp-isl-btn.primary:hover{background:#4338CA;color:#fff}' +
    '.pp-isl-btn.ghost:hover{background:#EEF2FF;border-color:#C7D2FE;color:#3730A3}' +
    /* Cross-document View Transitions */
    '@view-transition{navigation:auto}' +
    '::view-transition-old(root){animation:pp-vt-out .15s ease-in both}' +
    '::view-transition-new(root){animation:pp-vt-in .32s cubic-bezier(.2,.85,.22,1) both}' +
    '@keyframes pp-vt-out{to{opacity:0;transform:scale(.992)}}' +
    '@keyframes pp-vt-in{from{opacity:0;transform:translateY(6px)}}' +
    '::view-transition-group(pp-entry-11),::view-transition-group(pp-entry-9),::view-transition-group(pp-entry-parents){animation-duration:.44s;animation-timing-function:cubic-bezier(.2,.9,.25,1)}' +
    '::view-transition-old(pp-entry-11),::view-transition-old(pp-entry-9),::view-transition-old(pp-entry-parents){animation:pp-vt-card-out .28s ease-out both}' +
    '::view-transition-new(pp-entry-11),::view-transition-new(pp-entry-9),::view-transition-new(pp-entry-parents){animation:pp-vt-card-in .3s .06s ease-in both}' +
    '@keyframes pp-vt-card-out{to{opacity:0}}' +
    '@keyframes pp-vt-card-in{from{opacity:0}}' +
    '::view-transition-group(pp-logo){animation-duration:.36s;animation-timing-function:cubic-bezier(.3,1.18,.5,1)}' +
    '::view-transition-old(pp-logo),::view-transition-new(pp-logo){animation-duration:.2s}' +
    '.cab-path,.newtop .nlinks,.pp-head .pp-nav,.pill nav,.puls-tabs,.reg-qchips{scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch}' +
    '.cab-path .cab-path-step,.newtop .nlinks a,.pp-head .pp-nav a,.pill nav a,.puls-tab,.reg-qchip{scroll-snap-align:start}' +
    '@media(max-width:640px){.pp-island{top:62px}.pp-island.is-home{top:14px}.pp-island-pill{height:33px;font-size:11.5px;padding:0 11px 0 9px}}' +
    '@media print{.pp-rv{opacity:1}.pp-island{display:none!important}}' +
    '@media (prefers-reduced-transparency:reduce){.pp-island-pill{background:#09090B;-webkit-backdrop-filter:none;backdrop-filter:none}.pp-island-drawer{background:#fff;-webkit-backdrop-filter:none;backdrop-filter:none}}' +
    '@media (prefers-reduced-motion:reduce){.pp-rv{opacity:1}.pp-press{transform:none!important}.pp-spot-on::after{display:none}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}}';
  (doc.head || doc.documentElement).appendChild(style);

  /* Защита от отмены межстраничных View Transitions */
  function guardVT(e) {
    var vt = e && e.viewTransition;
    if (!vt) return;
    ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { if (vt[k] && vt[k].catch) vt[k].catch(function () {}); });
  }
  win.addEventListener('pageswap', guardVT);
  win.addEventListener('pagereveal', guardVT);
  win.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    if (r && r.name === 'InvalidStateError' && /ViewTransition|view transition/i.test(String(r.message || ''))) e.preventDefault();
  });

  /* ---------- Авто-подключение Motion Primitives и CountUp на страницах ---------- */
  function autoWire() {
    /* Скользящие пилюли вкладок и сегментов */
    var lvl = doc.getElementById('cabLevelPills');
    if (lvl) PP.pillGroup(lvl, '.cab-level-pill', function (b) { return b.classList.contains('active'); });
    var strat = doc.getElementById('cabStrategy');
    if (strat) PP.pillGroup(strat, 'button', function (b) { return b.classList.contains('on'); }, { theme: 'light' });
    var pLvl = doc.getElementById('pulsLevelTabs');
    if (pLvl) PP.pillGroup(pLvl, '.puls-tab', function (b) { return b.classList.contains('active'); });
    var pRank = doc.getElementById('pulsRankTabs');
    if (pRank) PP.pillGroup(pRank, '.puls-tab', function (b) { return b.classList.contains('active'); });
    var rView = doc.querySelector('.reg-viewswitch');
    if (rView) PP.pillGroup(rView, '.reg-vbtn', function (b) { return b.classList.contains('is-active'); });
    var rChips = doc.querySelector('.reg-quick');
    if (rChips) PP.pillGroup(rChips, '.reg-qchip', function (b) { return b.classList.contains('is-active'); });

    /* Однократный React Bits Count-Up для KPI пульса и фактов кабинета при появлении цифр */
    ['psUnique', 'psApps', 'psPlaces', 'psPrograms'].forEach(function (id) {
      var el = doc.getElementById(id);
      if (!el || !('MutationObserver' in win)) return;
      var done = false;
      var mo = new MutationObserver(function () {
        if (done) return;
        var raw = (el.textContent || '').trim();
        var clean = raw.replace(/\s+/g, '');
        if (/^\d+$/.test(clean) && Number(clean) > 0) {
          done = true;
          mo.disconnect();
          PP.countUp(el, Number(clean), { from: Math.round(Number(clean) * 0.55) });
        }
      });
      mo.observe(el, { childList: true, characterData: true, subtree: true });
    });

    /* Однократный Count-Up статических фактов «Список живой» при входе в viewport */
    var liveFacts = doc.querySelectorAll('.cab-live-facts b');
    if (liveFacts.length && 'IntersectionObserver' in win && !reduced()) {
      var fio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          fio.unobserve(en.target);
          var clean = (en.target.textContent || '').replace(/\s+/g, '');
          if (/^\d+$/.test(clean) && Number(clean) > 10) PP.countUp(en.target, Number(clean));
        });
      }, { threshold: 0.3 });
      for (var k = 0; k < liveFacts.length; k++) fio.observe(liveFacts[k]);
    }
  }

  function init() {
    var list = doc.querySelectorAll('.newtop,.pillwrap,[class$="-top"]');
    for (var i = 0; i < list.length; i++) {
      var p = getComputedStyle(list[i]).position;
      if ((p === 'sticky' || p === 'fixed') && edges.indexOf(list[i]) < 0) { list[i].classList.add('pp-edge'); edges.push(list[i]); }
    }
    if (edges.length) edgeUpdate();
    if (doc.documentElement.getAttribute('data-pp-reveal') !== 'off' && !(doc.body && doc.body.classList.contains('legacy-cabinet'))) {
      PP.reveal(doc.body, 'main .card, main .linkcard, main [class$="-tile"], main [class$="-card"], .bento > .gcard');
    }
    mountIsland();
    autoWire();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
