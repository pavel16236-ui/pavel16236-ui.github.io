/* «Проверка шанса»: если вуз не подходит на бюджет — три честных пути без paywall и курсов.
   Альтернативы — по всем 1165 вузам каталога (из них 823 с проверенными баллами 2026). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; }
  function shortName(n) {
    n = String(n || ''); var p = n.split(',');
    if (p.length > 2 && /факультет|институт|кафедра|отделени/i.test(p[0])) return p.slice(1).join(',').trim();
    return n;
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim(); }
  function statusFor(score, mn, md) {
    if (score >= md) { var d = score - md; return { label: 'Выше медианы', cls: 'ok', delta: d ? '+' + d + ' к медиане' : 'на уровне медианы' }; }
    if (score >= mn) return { label: 'Между минимумом и медианой', cls: 'mid', delta: (score - md) + ' к медиане' };
    return { label: 'Нужно +' + (mn - score), cls: 'bad', delta: 'до минимума' };
  }
  function getAllData() {
    if (window.__ppAllPromise) return window.__ppAllPromise;
    window.__ppAllPromise = fetch('/chance-all.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(function () { window.__ppAllPromise = null; throw new Error('all data'); });
    return window.__ppAllPromise;
  }
  function getPaidData() {
    if (window.__ppPaidPromise) return window.__ppPaidPromise;
    window.__ppPaidPromise = fetch('/vuz-paid.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(function () { window.__ppPaidPromise = null; throw new Error('paid data'); });
    return window.__ppPaidPromise;
  }
  var bviStore = null;
  function getBviData() {
    if (bviStore) return Promise.resolve(bviStore);
    if (window.__ppBviPromise) return window.__ppBviPromise;
    window.__ppBviPromise = fetch('/vuz-bvi.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { bviStore = d || { cards: {}, vuzs: {} }; return bviStore; })
      .catch(function () { bviStore = { cards: {}, vuzs: {} }; return bviStore; });
    return window.__ppBviPromise;
  }
  function infoForCard(slug) {
    if (!bviStore || !slug) return null;
    var key = bviStore.cards && bviStore.cards[slug];
    return key && bviStore.vuzs ? (bviStore.vuzs[key] || null) : null;
  }
  function infoForVuzName(name) {
    if (!bviStore || !bviStore.vuzs) return null;
    var want = norm(name), hit = null;
    Object.keys(bviStore.vuzs).forEach(function (k) {
      var info = bviStore.vuzs[k];
      if (!info) return;
      var iv = norm(info.vuz);
      if (iv === want || iv.split(' ').indexOf(want) !== -1) hit = info;
    });
    return hit;
  }
  function bviForProgram(info, name) {
    if (!info || !info.programs) return null;
    if (!info.__map) {
      info.__map = {};
      info.programs.forEach(function (p) { info.__map[norm(p.n)] = p; });
    }
    return info.__map[norm(name)] || null;
  }
  function bviLabel(obj) {
    if (!obj) return '';
    var b = Number(obj.bvi) || 0, k = Number(obj.kv) || 0;
    if (!b && !k) return '';
    var parts = [];
    if (b) parts.push('БВИ ' + b);
    if (k) parts.push('квоты ' + k);
    return parts.join(' · ');
  }
  function findVuz(all, name) {
    var want = norm(name);
    if (!want || !all || !all.vuzs) return null;
    var best = null;
    all.vuzs.forEach(function (v) {
      var n = norm(v[0]);
      if (!n) return;
      var score = 0;
      if (n === want) score = 100;
      else if (n.indexOf(want) !== -1 || want.indexOf(n) !== -1) score = 50 + Math.min(n.length, want.length) / 100;
      if (score && (!best || score > best.score)) best = { v: v, score: score };
    });
    return best ? best.v : null;
  }
  // бюджетные альтернативы среди всех вузов каталога; pass — проходной 2026
  function budgetAlternatives(all, score, excludeName) {
    var out = [], ex = norm(excludeName);
    (all && all.vuzs || []).forEach(function (v) {
      if (ex && norm(v[0]) === ex) return;
      var ok = (v[2] || []).filter(function (p) { return p[1] != null && score >= p[1]; });
      if (!ok.length) return;
      ok.sort(function (a, b) { return b[1] - a[1]; });
      out.push({ name: v[0], city: v[1] || '', p: { n: ok[0][0], mn: ok[0][1], code: ok[0][4] || '' } });
    });
    out.sort(function (a, b) { return b.p.mn - a.p.mn; });
    return out.slice(0, 3);
  }
  function paidAlternativesFromAll(all, score, excludeName) {
    var out = [], ex = norm(excludeName);
    (all && all.vuzs || []).forEach(function (v) {
      if (ex && norm(v[0]) === ex) return;
      var fit = (v[2] || []).filter(function (p) { return p[2] != null && score >= p[2]; });
      if (!fit.length) return;
      fit.sort(function (a, b) { return b[2] - a[2]; });
      var p = fit[0];
      out.push({ name: v[0], city: v[1] || '', p: [p[0], p[2], p[3], p[4]] });
    });
    out.sort(function (a, b) { return (b.p[1] || 0) - (a.p[1] || 0); });
    return out.slice(0, 3);
  }
  function paidRowsForVuz(paid, slug, score) {
    var v = paid && slug && paid[slug];
    if (!v) return null;
    var fit = (v.programs || []).filter(function (p) { return p[1] != null && score >= p[1]; });
    if (!fit.length) return { html: '<div class="chance-note">С этими баллами платных программ с проходным 2026 в этом вузе не нашлось. Стоимость и места уточняй в приёмной комиссии.</div>' };
    fit.sort(function (a, b) { return b[1] - a[1]; });
    return { html: '<div class="chance-list">' + fit.slice(0, 3).map(function (p) {
      return '<div class="chance-row"><div class="cn">' + esc(shortName(p[0])) + (p[3] ? ' <small>' + esc(p[3]) + '</small>' : '') + '<small>' + (p[2] ? 'платных мест: ' + p[2] : 'места уточняй в вузе') + '</small></div><div class="cg ok">≤ ' + p[1] + '<small>платный проходной 2026</small></div></div>';
    }).join('') + '</div><div class="chance-note">Стоимость обучения в каталоге не хранится — уточняй в вузе. Это проходной балл платного приёма 2026, а не гарантия.</div>' };
  }
  function paidRowsForCurrent(all, paid, slug, vuzName, score) {
    var byPaid = paidRowsForVuz(paid, slug, score);
    if (byPaid) return byPaid;
    var v = findVuz(all, vuzName);
    if (!v) return { html: '<div class="chance-note">По платным местам этого вуза нет проверенных данных в каталоге — уточняй в приёмной комиссии.</div>' };
    var fit = (v[2] || []).filter(function (p) { return p[2] != null && score >= p[2]; });
    if (!fit.length) return { html: '<div class="chance-note">С этими баллами платных программ с проходным 2026 не нашлось. Стоимость и места уточняй в приёмной комиссии.</div>' };
    fit.sort(function (a, b) { return b[2] - a[2]; });
    return { html: '<div class="chance-list">' + fit.slice(0, 3).map(function (p) {
      return '<div class="chance-row"><div class="cn">' + esc(shortName(p[0])) + (p[4] ? ' <small>' + esc(p[4]) + '</small>' : '') + '<small>' + (p[3] ? 'платных мест: ' + p[3] : 'места уточняй в вузе') + '</small></div><div class="cg ok">≤ ' + p[2] + '<small>платный проходной 2026</small></div></div>';
    }).join('') + '</div><div class="chance-note">Стоимость обучения уточняй в вузе; это проходной платного приёма 2026, а не гарантия.</div>' };
  }

  function renderChanceHtml(score, opts) {
    var budget = opts.budget || [], paidOther = opts.paidOther || [];
    var budgetHtml;
    if (budget.length) {
      budgetHtml = '<div class="chance-list">' + budget.map(function (x) {
        var d = score - x.p.mn;
        var info = infoForVuzName(x.name);
        var bvi = info && info.totals ? bviLabel(info.totals) : '';
        return '<div class="chance-row"><div class="cn"><b>' + esc(x.name) + '</b>' + (x.city && x.name.indexOf(x.city) === -1 ? ' · ' + esc(x.city) : '') + '<small>' + esc(shortName(x.p.n)) + ' · проходной 2026: ' + x.p.mn + '</small>' + (bvi ? '<small class="chance-bvi">В вузе: ' + esc(bvi) + '</small>' : '') + '</div><div class="cg ok">' + (d > 0 ? '+' + d : 'на уровне') + '<small>к проходному 2026</small></div></div>';
      }).join('') + '</div>';
    } else {
      budgetHtml = '<div class="chance-note">Среди 823 вузов с проверенными баллами 2026 бюджетных направлений для этого балла не нашлось. Можно подтянуть баллы или посмотреть платные варианты ниже.</div>';
    }
    var paidOtherHtml = paidOther.length ? '<div class="chance-list">' + paidOther.map(function (x) {
      return '<div class="chance-row"><div class="cn"><b>' + esc(x.name) + '</b>' + (x.city && x.name.indexOf(x.city) === -1 ? ' · ' + esc(x.city) : '') + '<small>' + esc(shortName(x.p[0])) + (x.p[3] ? ' · ' + esc(x.p[3]) : '') + '</small></div><div class="cg ok">≤ ' + x.p[1] + '<small>платный проходной 2026</small></div></div>';
    }).join('') + '</div><div class="chance-note">Стоимость уточняй в вузе; платных мест: ' + paidOther.map(function (x) { return x.p[2] ? x.p[2] : '—'; }).join(' / ') + '.</div>' : '<div class="chance-note">С этими баллами платных программ с проверенным проходным 2026 не нашлось — уточняй в приёмной комиссии.</div>';
    var sameVuzHtml = opts.mode === 'vuz' ? opts.sameVuzHtml : '<div class="chance-note">Если нужен конкретный вуз — открой его карточку и проверь платные программы по своим баллам.</div><a class="btn light" style="margin-top:8px" href="/catalog.html">Выбрать вуз →</a>';
    return '<div class="chance-paths">' +
      '<div class="chance-path"><h4>Другие вузы на бюджет</h4>' + budgetHtml + '</div>' +
      '<div class="chance-path"><h4>Этот же вуз, платно</h4>' + sameVuzHtml + '</div>' +
      '<div class="chance-path"><h4>Другие вузы, платно</h4>' + paidOtherHtml + '</div>' +
      '</div><p class="chance-note">Проверили 1 165 вузов каталога; баллы 2026 есть у 823. БВИ и квоты показаны там, где есть проверенные данные. Это не продажа курса и не paywall: сравнение с приказами 2026 — ориентир, а не гарантия.</p>';
  }

  async function renderVuzChance() {
    var block = ensureVuzBlock();
    if (!block) return;
    if (!bviStore && !block.__bviWait) { block.__bviWait = true; getBviData().then(function () { renderVuzChance(); }); }
    var scoreInput = document.getElementById('mys');
    var score = parseFloat(scoreInput && scoreInput.value);
    if (!isFinite(score) || score < 100) {
      var r = load('pp_route_v1', null);
      score = r && r.score ? Number(r.score) : NaN;
    }
    var verdict = $('#chanceVerdict', block), body = $('#chanceBody', block);
    var token = (block.__token = (block.__token || 0) + 1);
    if (!isFinite(score) || score < 100) {
      verdict.textContent = 'Балл не указан'; verdict.className = 'chance-badge';
      body.innerHTML = '<div class="chance-note">Введи баллы в поле «Мои баллы» выше или собери маршрут — проверим бюджет и честно покажем альтернативы: другие вузы, этот вуз платно, другие платно.</div>';
      return;
    }
    var data = getVuzData();
    var fit = [], below = [];
    data.forEach(function (d) { if (d.min == null) return; (score >= d.min ? fit : below).push(d); });
    fit.sort(function (a, b) { return (b.med || b.min) - (a.med || a.min); });
    below.sort(function (a, b) { return (a.min - score) - (b.min - score); });
    var bviInfo = infoForCard(block.dataset.slug);
    function bviFor(d) {
      var local = (d.bvi || d.kv) ? { bvi: d.bvi, kv: d.kv } : null;
      return local || bviForProgram(bviInfo, d.n);
    }
    if (fit.length) {
      verdict.textContent = 'На бюджет: есть варианты'; verdict.className = 'chance-badge ok';
      var fitBvi = 0;
      var fitHtml = fit.slice(0, 3).map(function (d) {
        var med = d.med != null ? d.med : d.min, st = statusFor(score, d.min, med);
        var bv = bviFor(d), bviTxt = bviLabel(bv);
        if (bviTxt) fitBvi++;
        return '<div class="chance-row"><div class="cn">' + esc(shortName(d.n)) + '<small>минимум ' + d.min + ' · медиана ' + med + '</small>' + (bviTxt ? '<small class="chance-bvi">' + esc(bviTxt) + ' · общий конкурс: ' + (d.cnt != null ? d.cnt : '—') + '</small>' : '') + '</div><div class="cg ' + st.cls + '">' + esc(st.label) + '<small>' + esc(st.delta) + '</small></div></div>';
      }).join('');
      var fitBviAll = fit.filter(function (d) { return !!bviLabel(bviFor(d)); }).length;
      var totalsTxt = bviInfo && bviInfo.totals ? bviLabel(bviInfo.totals) : '';
      body.innerHTML = '<div class="chance-lead">С баллом <b>' + score + '</b> на бюджет 2026: <b>' + fit.length + '</b> ' + plural(fit.length, ['направление', 'направления', 'направлений']) + ' с баллом не ниже минимума зачисленных.' + (below.length ? ' Ещё ' + below.length + ' — ниже минимума.' : '') + (totalsTxt ? ' В вузе по нашим приказам: <b>' + esc(totalsTxt) + '</b>.' : '') + (fitBviAll ? ' У <b>' + fitBviAll + '</b> ' + plural(fitBviAll, ['программы', 'программ', 'программ']) + ' есть зачисленные по БВИ или квотам — смотри пометки.' : '') + '</div><div class="chance-list">' + fitHtml + '</div>' + (fit.length > 3 ? '<div class="chance-note">Показаны 3 из ' + fit.length + ' — все направления на странице ниже.</div>' : '') + '<div class="chance-note">Сравнение с приказом 2026, не гарантия поступления. БВИ и квоты занимают места внутри бюджета; проходной и медиана — по общему конкурсу. Без paywall и без курсов.</div>';
      return;
    }
    verdict.textContent = 'На бюджет пока не проходишь'; verdict.className = 'chance-badge bad';
    var near = below[0];
    var lead = 'С баллом <b>' + score + '</b> на бюджет этого вуза по приказу 2026 пока не проходишь.' + (near ? ' До минимума ближайшего направления не хватает <b>+' + (near.min - score) + '</b> — «' + esc(shortName(near.n)) + '».' : '');
    body.innerHTML = '<div class="chance-lead">' + lead + '</div><div class="chance-loading" role="status"><span class="spinner" aria-hidden="true"></span> Проверяем альтернативы по 1 104 вузам…</div>';
    var paid = null, all = null;
    try { paid = await getPaidData(); } catch (e) {}
    try { all = await getAllData(); } catch (e) {}
    try { await getBviData(); } catch (e) {}
    if (block.__token !== token) return;
    var vuzName = document.title.split(' — ')[0].trim();
    var budget = all ? budgetAlternatives(all, score, vuzName) : [];
    var paidOther = all ? paidAlternativesFromAll(all, score, vuzName) : [];
    var sameHtml = paidRowsForCurrent(all, paid || {}, block.dataset.slug, vuzName, score).html;
    body.innerHTML = '<div class="chance-lead">' + lead + '</div>' + renderChanceHtml(score, { mode: 'vuz', budget: budget, paidOther: paidOther, sameVuzHtml: sameHtml });
    if (!all) body.innerHTML += '<div class="chance-note">Альтернативы по каталогу сейчас не загрузились — проверь соединение и обнови страницу.</div>';
  }

  function getVuzData() {
    try { if (typeof DATA !== 'undefined' && Array.isArray(DATA)) return DATA; } catch (e) {}
    var scripts = $$('script');
    for (var i = 0; i < scripts.length; i++) {
      var m = (scripts[i].textContent || '').match(/const\s+DATA\s*=\s*(\[[\s\S]*?\]);/);
      if (m) { try { return JSON.parse(m[1]); } catch (e) {} }
    }
    return [];
  }
  var vuzBlock = null;
  function ensureVuzBlock() {
    if (vuzBlock) return vuzBlock;
    var scoreInput = document.getElementById('mys');
    if (!scoreInput) return null;
    vuzBlock = document.createElement('section');
    vuzBlock.className = 'chance vuz-chance'; vuzBlock.id = 'vuzChance'; vuzBlock.setAttribute('aria-labelledby', 'vuzChanceTitle');
    var slug = (location.pathname.match(/\/vuz-card\/([^\/]+)\.html/) || [])[1] || '';
    vuzBlock.dataset.slug = slug;
    vuzBlock.innerHTML = '<div class="chance-head"><div><div class="chance-kicker">проверка шанса · приказ 2026</div><h3 id="vuzChanceTitle">Проверка шанса</h3></div><div class="chance-badge" id="chanceVerdict">Балл не указан</div></div><div id="chanceBody"></div>';
    var loss = document.getElementById('vuzLoss');
    var allTitle = $$('.sec-title').filter(function (e) { return /Все\s+\d/.test(e.textContent || ''); })[0];
    if (loss && loss.parentNode) loss.parentNode.insertBefore(vuzBlock, loss);
    else if (allTitle && allTitle.parentNode) allTitle.parentNode.insertBefore(vuzBlock, allTitle);
    scoreInput.addEventListener('input', renderVuzChance);
    scoreInput.addEventListener('change', renderVuzChance);
    return vuzBlock;
  }

  function renderRouteAlternatives(slot, detail) {
    if (!slot) return;
    var score = Number(detail && detail.score) || 0;
    if (!score) { slot.innerHTML = ''; return; }
    slot.innerHTML = '<div class="chance route-chance"><div class="chance-loading" role="status"><span class="spinner" aria-hidden="true"></span> Подбираем честные альтернативы по 1 104 вузам…</div></div>';
    Promise.all([
      getAllData().catch(function () { return null; }),
      getPaidData().catch(function () { return null; }),
      getBviData().catch(function () { return {}; })
    ]).then(function (res) {
      var all = res[0];
      if (!all) {
        slot.innerHTML = '<div class="chance route-chance"><div class="chance-note">Не удалось загрузить альтернативы — проверь соединение и обнови страницу.</div></div>';
        return;
      }
      var budget = budgetAlternatives(all, score, '');
      var paidOther = paidAlternativesFromAll(all, score, '');
      slot.innerHTML = '<div class="chance route-chance"><div class="chance-head"><div><div class="chance-kicker">альтернативы без paywall</div><h3>Куда ещё можно подать с баллом ' + score + '</h3></div></div>' +
        renderChanceHtml(score, { mode: 'route', budget: budget, paidOther: paidOther }) + '</div>';
    });
  }

  function init() {
    if (document.getElementById('mys') && !document.getElementById('result')) {
      ensureVuzBlock(); renderVuzChance();
    }
    window.addEventListener('pp:route-empty', function (e) {
      var slot = document.getElementById('routeAlternatives');
      if (slot) renderRouteAlternatives(slot, e.detail || {});
    });
    var slot = document.getElementById('routeAlternatives');
    if (slot && window.PP_LAST_ROUTE && window.PP_LAST_ROUTE.score && !window.PP_LAST_ROUTE.top5.length) {
      renderRouteAlternatives(slot, { score: window.PP_LAST_ROUTE.score });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
