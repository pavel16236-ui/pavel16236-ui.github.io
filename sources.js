/* Единый бейдж «Источник: приказ №…» у цифр на карточках вузов, маршруте, в кабинете и подсказках. */
(function () {
  'use strict';
  var map = {};
  var ready = fetch('/vuz-sources.json').then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) { map = d || {}; decorateAll(); }).catch(function () { map = {}; decorateAll(); });

  function route() {
    try { if (window.PP_LAST_ROUTE) return window.PP_LAST_ROUTE; } catch (e) {}
    try { return JSON.parse(localStorage.getItem('pp_route_v1') || 'null'); } catch (e) { return null; }
  }
  function shortName(n) {
    n = String(n || '');
    var p = n.split(',');
    if (p.length > 2 && /факультет|институт|кафедра|отделени/i.test(p[0])) return p.slice(1).join(',').trim();
    return n;
  }
  function orderText(meta) {
    if (!meta) return 'приказ № не указан';
    if (meta.order_no) return 'приказ № ' + meta.order_no + (meta.date ? ' от ' + meta.date : '');
    return 'приказ № не указан' + (meta.date ? ' · данные от ' + meta.date : '');
  }
  function makeBadge(meta, fallbackUrl, opts) {
    opts = opts || {};
    var href = (meta && meta.url) || fallbackUrl || '';
    var el = document.createElement(href ? 'a' : 'span');
    el.className = 'src-badge' + (opts.cls ? ' ' + opts.cls : '');
    if (href) {
      el.href = href;
      el.target = '_blank';
      el.rel = 'noopener noreferrer';
    }
    var label = orderText(meta);
    el.textContent = (opts.short ? label : 'Источник: ' + label) + (href ? ' ↗' : '');
    el.title = (meta && meta.source ? meta.source + ' · ' : '') + (href ? 'открыть первоисточник' : 'номер приказа в источнике не указан');
    el.setAttribute('aria-label', (opts.short ? 'Источник: ' : '') + label + (href ? ' — открыть первоисточник' : ''));
    return el;
  }

  // ---------- карточка вуза: бейдж к цифрам каждого направления (a.src) ----------
  var vuzMeta = null;
  function decorateVuz() {
    var list = document.getElementById('list');
    if (!list || !document.getElementById('mys')) return;
    var slug = (location.pathname.match(/\/vuz-card\/([^\/]+)\.html/) || [])[1] || '';
    var meta = vuzMeta || map[slug] || null;
    list.querySelectorAll('article.prog, .prog').forEach(function (card) {
      var srcA = card.querySelector('a.src');
      var fallback = srcA ? srcA.getAttribute('href') : '';
      var b = makeBadge(meta, fallback, { cls: 'src vuz-src-badge', short: true });
      if (srcA) {
        srcA.setAttribute('data-pp-src', '1');
        if (meta && meta.url) srcA.href = meta.url;
        srcA.textContent = b.textContent;
        srcA.title = b.title;
        srcA.setAttribute('aria-label', b.getAttribute('aria-label'));
        srcA.classList.add('src-badge', 'vuz-src-badge');
      } else if (b.tagName === 'A') {
        b.setAttribute('data-pp-src', '1');
        var metaRow = card.querySelector('.meta');
        if (metaRow && metaRow.parentNode) metaRow.parentNode.insertBefore(b, metaRow.nextSibling);
        else card.appendChild(b);
      }
    });
  }

  // ---------- маршрут: бейдж у каждого направления ----------
  function decorateRouteLists() {
    var r = route();
    var top = r && r.top5 ? r.top5 : [];
    if (!top.length) return;
    // На странице маршрута результат мог быть только что перестроен в памяти
    document.querySelectorAll('#vuzList .vuz').forEach(function (vuzEl, idx) {
      var g = top[idx];
      var slug = g && g.vuz && g.vuz.slug;
      var meta = slug ? map[slug] : null;
      vuzEl.querySelectorAll('.prog').forEach(function (prog) {
        var d = prog.querySelector('.d');
        if (!d) return;
        var old = d.querySelector('.src-badge');
        var fresh = makeBadge(meta, '', { short: true });
        if (old) {
          old.textContent = fresh.textContent;
          old.title = fresh.title;
          old.setAttribute('aria-label', fresh.getAttribute('aria-label'));
          if (fresh.href) { old.href = fresh.href; old.target = '_blank'; old.rel = 'noopener noreferrer'; }
          return;
        }
        if (prog.getAttribute('data-pp-src') === '1') return;
        prog.setAttribute('data-pp-src', '1');
        d.appendChild(document.createTextNode(' '));
        d.appendChild(fresh);
      });
    });
  }

  // ---------- ответы наставника в кабинете ----------
  function decorateHint() {
    var box = document.getElementById('hintAnswer');
    if (!box) return;
    var wrap = box.querySelector('.hint-result');
    if (!wrap) return;
    var r = route();
    var g = r && r.top5 && r.top5[0];
    var slug = g && g.vuz && g.vuz.slug;
    var meta = slug ? map[slug] : null;
    var note = wrap.querySelector('.hint-note');
    var holder = note || wrap;
    var old = wrap.querySelector('.src-badge');
    var fresh = makeBadge(meta, '', { short: true });
    if (old) {
      old.textContent = fresh.textContent;
      old.title = fresh.title;
      old.setAttribute('aria-label', fresh.getAttribute('aria-label'));
      if (fresh.href) { old.href = fresh.href; old.target = '_blank'; old.rel = 'noopener noreferrer'; }
      return;
    }
    if (wrap.getAttribute('data-pp-src') === '1') return;
    wrap.setAttribute('data-pp-src', '1');
    holder.appendChild(document.createTextNode(' '));
    holder.appendChild(fresh);
  }

  var scheduled = false;
  function decorateAll() {
    scheduled = false;
    decorateVuz();
    decorateRouteLists();
    decorateHint();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(decorateAll, 30);
  }

  function init() {
    decorateAll();
    try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    ready.then(decorateAll);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
