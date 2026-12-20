/* «Твой тип абитуриента»: карточки в кабинете, на результате маршрута и компактно на карточке вуза.
   Считает по type-data.json (catalog_ege с наборами ЕГЭ + 68 проверенных вузов с min/median). */
(function () {
  'use strict';
  var PROFILE_TO_CODE = {
    russian: 'ru', math: 'ma', physics: 'ph', chemistry: 'ch', biology: 'bi',
    informatics: 'cs', history: 'hi', social: 'so', foreign: 'fl', literature: 'li', geography: 'ge'
  };
  var CARD_VUZ_ALIAS = {
    'НИУ ВШЭ': 'ВШЭ', 'МГТУ им. Баумана': 'МГТУ им. Н.Э. Баумана',
    'МФТИ': 'МФТИ', 'МГУ': 'МГУ', 'РТУ МИРЭА': 'РТУ МИРЭА'
  };
  var TYPE_DATA = null;
  var TYPE_PROMISE = null;
  var routeDetail = null;
  var SUBJ_LABEL = {
    ru: 'Русский язык', ma: 'Математика (профиль)', cs: 'Информатика', ph: 'Физика', ch: 'Химия',
    bi: 'Биология', hi: 'История', so: 'Обществознание', fl: 'Иностранный язык', li: 'Литература', ge: 'География'
  };
  function $(s, r) { return (r || document).querySelector(s); }
  function load(k, def) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; }
  function profile() {
    var p = load('pp_profile_v1', {}) || {};
    return p && typeof p === 'object' ? p : {};
  }
  function chosenCodes(p) {
    var arr = Array.isArray(p.egeSubjects) ? p.egeSubjects : [];
    var out = [];
    arr.forEach(function (id) {
      var c = PROFILE_TO_CODE[id] || (SUBJ_LABEL[id] ? id : null);
      if (c && out.indexOf(c) === -1) out.push(c);
    });
    if (!out.length) {
      var legacy = load('pp_subjects_v1', []);
      if (Array.isArray(legacy)) legacy.forEach(function (c) { if (SUBJ_LABEL[c] && out.indexOf(c) === -1) out.push(c); });
    }
    return out;
  }
  function ensureData(cb) {
    if (TYPE_DATA) { cb(TYPE_DATA); return; }
    if (!TYPE_PROMISE) {
      TYPE_PROMISE = fetch('/type-data.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) { TYPE_DATA = d; return d; }).catch(function () { TYPE_DATA = null; throw new Error('type data'); });
    }
    TYPE_PROMISE.then(function (d) { cb(d); }).catch(function () { cb(null); });
  }
  function bitMask(codes, subjects) {
    var idx = {};
    (subjects || []).forEach(function (s, i) { idx[s[0]] = i; });
    var m = 0;
    codes.forEach(function (c) { if (idx[c] != null) m |= 1 << idx[c]; });
    return m;
  }
  function fitCatalog(data, codes, score, vuzFilter) {
    if (!data || !data.catalog) return null;
    if (!codes.length) return { empty: true, fit: 0, fitVuzs: 0, total: data.meta.catalog_programs, totalVuzs: data.meta.catalog_vuzs };
    var chosen = bitMask(codes, data.subjects);
    if (!chosen) return null;
    var names = data.vuzs || [];
    var filterName = vuzFilter ? (CARD_VUZ_ALIAS[vuzFilter] || vuzFilter) : null;
    var fit = 0, fitVuz = {}, total = 0;
    var need4 = 0, missing = {}, paidOnly = 0, paidVuz = {};
    var allBits = 0;
    (data.subjects || []).forEach(function (_, i) { allBits |= 1 << i; });
    var missingBits = allBits & ~chosen;
    data.catalog.forEach(function (row) {
      var vi = row[0], masks = row[2] || [];
      if (filterName && names[vi] !== filterName) return;
      total++;
      var ok = false, i;
      for (i = 0; i < masks.length; i++) if ((masks[i] & ~chosen) === 0) { ok = true; break; }
      if (ok) {
        fit++;
        fitVuz[vi] = 1;
        if (score != null && row[3] != null && row[4] != null && score >= row[4] && score < row[3]) {
          paidOnly++;
          paidVuz[vi] = 1;
        }
        return;
      }
      // можно ли закрыть программу добавлением ровно одного предмета
      for (var b = 0; b < 32; b++) {
        var bit = 1 << b;
        if (!(missingBits & bit)) continue;
        var test = chosen | bit;
        for (var j = 0; j < masks.length; j++) {
          if ((masks[j] & ~test) === 0) {
            need4++;
            var code = (data.subjects[b] || [])[0];
            if (code) missing[code] = (missing[code] || 0) + 1;
            b = 32; break;
          }
        }
      }
    });
    var topMissing = null, topMissingN = 0;
    Object.keys(missing).forEach(function (c) { if (missing[c] > topMissingN) { topMissingN = missing[c]; topMissing = c; } });
    return { empty: false, fit: fit, fitVuzs: Object.keys(fitVuz).length, total: total, need4: need4, topMissing: topMissing, topMissingN: topMissingN, paidOnly: paidOnly, paidVuzs: Object.keys(paidVuz).length };
  }
  function findAlternatives(data, codes, score, cityList) {
    if (!data || !data.catalog || !codes.length || score == null) return { budget: [], paid: [], cityUsed: '', fallback: false };
    var chosen = bitMask(codes, data.subjects);
    if (!chosen) return { budget: [], paid: [], cityUsed: '', fallback: false };
    var names = data.vuzs || [], slugs = data.vuz_slugs || [], cities = data.vuz_cities || [];
    var cityWords = (cityList || []).map(function (x) { return String(x || '').trim().toLowerCase().replace(/ё/g, 'е'); }).filter(Boolean);
    var budget = [], paid = [];
    data.catalog.forEach(function (row) {
      var vi = row[0], masks = row[2] || [], ok = false;
      for (var i = 0; i < masks.length; i++) if ((masks[i] & ~chosen) === 0) { ok = true; break; }
      if (!ok) return;
      var city = String(cities[vi] || '').trim();
      var cl = city.toLowerCase().replace(/ё/g, 'е');
      var cityOk = !cityWords.length || cityWords.some(function (w) { return cl && (cl.indexOf(w) !== -1 || w.indexOf(cl) !== -1); });
      var item = { vi: vi, vuz: names[vi] || '', city: city, slug: slugs[vi] || '', prog: row[1] || '', budget: row[3], paid: row[4], cityOk: cityOk };
      if (row[3] != null && score >= row[3]) budget.push(item);
      if (row[4] != null && score >= row[4] && (row[3] == null || score < row[3])) paid.push(item);
    });
    function pick(arr) {
      var useCity = cityWords.length && arr.some(function (x) { return x.cityOk; });
      var src = useCity ? arr.filter(function (x) { return x.cityOk; }) : arr;
      var seen = {}, out = [];
      src.sort(function (a, b) {
        var da = a.budget != null ? score - a.budget : (a.paid != null ? score - a.paid : 0);
        var db = b.budget != null ? score - b.budget : (b.paid != null ? score - b.paid : 0);
        return db - da || a.vuz.localeCompare(b.vuz, 'ru');
      });
      src.forEach(function (x) {
        var key = x.slug || x.vuz;
        if (seen[key]) return;
        seen[key] = 1; out.push(x);
      });
      return { list: out.slice(0, 3), usedCity: useCity, fallback: !!(cityWords.length && !useCity && arr.length) };
    }
    var b = pick(budget), p = pick(paid);
    return { budget: b.list, paid: p.list, cityUsed: b.usedCity ? (cityList || []).join(', ') : '', fallback: !!(b.fallback || p.fallback) };
  }
  function altList(title, arr, kind) {
    if (!arr || !arr.length) return '';
    var items = arr.map(function (x) {
      var href = x.slug ? '/vuz/' + encodeURIComponent(x.slug) + '.html' : '/catalog.html';
      var price = kind === 'paid'
        ? ('платно ≤ ' + x.paid + (x.city ? ' · ' + esc(x.city) : ''))
        : ('бюджет ≥ ' + x.budget + (x.city ? ' · ' + esc(x.city) : ''));
      return '<li><a href="' + href + '">' + esc(x.vuz) + '</a><span> · ' + esc(String(x.prog).slice(0, 58)) + ' · ' + price + '</span></li>';
    }).join('');
    return '<div class="type-alts"><b>' + esc(title) + '</b><ul>' + items + '</ul></div>';
  }
  function gapStats(rows, score) {
    // rows: [[vi, name, mn, md, ...]] либо route top5 programs {mn,md,n}
    var out = { above: 0, between: 0, below: 0, idPossible: [], idFar: [], minMedianCount: 0 };
    if (score == null || !isFinite(score)) return out;
    (rows || []).forEach(function (r) {
      var mn, md, name;
      if (Array.isArray(r)) { mn = r[2]; md = r[3]; name = r[1]; }
      else { mn = r.mn; md = r.md; name = r.n; }
      if (mn == null && md == null) return;
      if (mn != null && score < mn) {
        out.below++;
        var gm = mn - score;
        if (gm <= 10) out.idPossible.push({ gap: gm, target: 'минимума', name: name });
        else out.idFar.push({ gap: gm, target: 'минимума', name: name });
        return;
      }
      if (md != null && score < md) {
        out.minMedianCount++;
        out.between++;
        var gd = Math.ceil(md - score);
        if (gd <= 10) out.idPossible.push({ gap: gd, target: 'медианы', name: name });
        else out.idFar.push({ gap: gd, target: 'медианы', name: name });
        return;
      }
      out.above++;
    });
    out.idPossible.sort(function (a, b) { return a.gap - b.gap; });
    out.idFar.sort(function (a, b) { return a.gap - b.gap; });
    return out;
  }
  function typeCardsHtml(mode, opts) {
    opts = opts || {};
    var p = profile(), codes = chosenCodes(p), score = p.score ? Number(p.score) : null;
    var data = opts.data || TYPE_DATA;
    var cat = fitCatalog(data, codes, score, opts.vuzFilter);
    var cityList = [];
    if (mode === 'route' && routeDetail && Array.isArray(routeDetail.cities)) cityList = routeDetail.cities.slice();
    if (!cityList.length && p.city) cityList = [p.city];
    var alts = findAlternatives(data, codes, score, cityList);
    function altsBlock(title) {
      if (!alts.budget.length && !alts.paid.length) return '';
      return (alts.budget.length ? altList(title + ' на бюджет' + (alts.cityUsed ? ' · ' + alts.cityUsed : ''), alts.budget, 'budget') : '') +
        (alts.paid.length ? altList(title + ' платно' + (alts.cityUsed ? ' · ' + alts.cityUsed : ''), alts.paid, 'paid') : '') +
        (alts.fallback ? '<p class="type-small">В выбранном городе подходящих не нашлось — показаны варианты по России.</p>' : '');
    }
    var cards = [];
    var scope = mode === 'route' ? 'В твоём маршруте' : 'По проверенным приказам';
    if (!codes.length) {
      cards.push({
        cls: 'prompt', title: 'Выбери предметы ЕГЭ',
        text: 'Отметь предметы в профиле — покажем, в какие направления ты проходишь по набору ЕГЭ, и твой тип абитуриента.',
        action: '<a class="btn dark type-btn" href="/cabinet.html#profile">' + (mode === 'cabinet' ? 'Открыть профиль' : 'Выбрать предметы') + '</a>'
      });
    } else if (cat && cat.total) {
      var n = codes.length;
      var title = n === 3 ? 'Тебе хватает 3 предметов' : 'Твои ' + n + ' ' + plural(n, ['предмета', 'предмета', 'предметов']) + ' открывают';
      var text;
      if (cat.fit > 0) {
        text = 'Подходит <b>' + cat.fit + '</b> ' + plural(cat.fit, ['направление', 'направления', 'направлений']) + ' в <b>' + cat.fitVuzs + '</b> ' + plural(cat.fitVuzs, ['вузе', 'вузах', 'вузах']) + ' (из ' + cat.total + ' программ с указанными наборами ЕГЭ).';
      } else {
        text = 'С такими предметами направлений с известным набором ЕГЭ не нашлось — проверь комбинации в каталоге.';
      }
      cards.push({ cls: 'fit', title: title, text: text, action: '<a class="btn dark type-btn" href="/catalog.html">Показать направления</a>' });
      if (cat.need4 > 0) {
        var missTxt = cat.topMissing ? ' Чаще всего не хватает: <b>' + esc(SUBJ_LABEL[cat.topMissing] || cat.topMissing) + '</b>.' : '';
        cards.push({
          cls: 'need4', title: 'Нужен 4-й предмет', draft: true,
          text: 'По текущим наборам ЕГЭ в каталоге дополнительный предмет открывает ещё <b>' + cat.need4 + '</b> ' + plural(cat.need4, ['направление', 'направления', 'направлений']) + '.' + missTxt + ' Важно: 4-й предмет в проекте приказа ещё не введён — это не действующее требование; проверяй правила приёма 2027 года.',
          action: '<a class="btn dark type-btn" href="/catalog.html">Посмотреть в каталоге</a>'
        });
      }
    }

    var gapRows = null, gapScope = scope;
    if (mode === 'route' && routeDetail && Array.isArray(routeDetail.top5) && routeDetail.top5.length) {
      gapRows = [];
      routeDetail.top5.forEach(function (g) { (g.programs || []).forEach(function (pr) { gapRows.push({ mn: pr.mn, md: pr.md, n: pr.name }); }); });
      gapScope = 'В твоём маршруте';
    } else if (data && data.verified) {
      gapRows = data.verified;
    }
    var gs = gapStats(gapRows, score);
    if (score == null) {
      cards.push({
        cls: 'score', title: 'Укажи баллы ЕГЭ',
        text: 'Добавь сумму баллов в профиле — покажем, где ты выше медианы, где нужен доп. балл за ИД, а где стоит посмотреть план Б.',
        action: '<a class="btn dark type-btn" href="/cabinet.html#profile">Указать баллы</a>'
      });
    } else if (gs.idPossible.length) {
      var best = gs.idPossible[0];
      var cnt = gs.idPossible.length;
      cards.push({
        cls: 'id', title: 'Нужен доп. балл за ИД',
        text: gapScope + ': до <b>' + esc(best.target) + '</b> не хватает <b>+' + best.gap + '</b> (' + (cnt > 1 ? cnt + ' ' + plural(cnt, ['направление', 'направления', 'направлений']) : '1 направление') + ' с разрывом до 10). До 10 баллов можно добрать за индивидуальные достижения, но вуз сам решает, что и сколько начисляет.',
        action: '<a class="btn dark type-btn" href="/id.html">Калькулятор ИД</a><span class="type-small">уточняй в правилах вуза</span>'
      });
    } else if (gs.idFar.length && gs.below + gs.between > 0) {
      var far = gs.idFar[0];
      cards.push({
        cls: 'id-far', title: 'ИД не закроет разрыв',
        text: gapScope + ': до <b>' + esc(far.target) + '</b> не хватает <b>+' + far.gap + '</b> — это больше 10 баллов. Нужно подтянуть ЕГЭ, ИД столько не добавит.',
        action: '<a class="btn dark type-btn" href="/cabinet.html">Пересобрать маршрут</a>'
      });
    }
    if (gs.below > 0 && cards.length < 4) {
      var altHtml = altsBlock('Подходит');
      cards.push({
        cls: 'planb', title: 'Ниже минимума — нужен план Б',
        text: gapScope + ': ниже минимума <b>' + gs.below + '</b> ' + plural(gs.below, ['направление', 'направления', 'направлений']) + '. Подобрали варианты по твоим предметам и баллу' + (alts.cityUsed ? ' в городе ' + esc(alts.cityUsed) : (alts.fallback ? ' (в выбранном городе не нашлось — по России)' : '')) + ': бюджет и платные места. Это ориентир, не гарантия.' + (altHtml ? '' : ' Подходящих альтернатив в каталоге не нашлось — попробуй изменить предметы или посмотреть другой город.'),
        extra: altHtml,
        action: '<a class="btn dark type-btn" href="/plan-b.html">План Б: платные места</a><a class="btn light type-btn" href="/catalog.html">Весь каталог</a>'
      });
    }
    if (gs.minMedianCount > 0 && cards.length < 4) {
      cards.push({
        cls: 'middle', title: 'Проходишь по минимуму, но не по медиане',
        text: gapScope + ': таких направлений <b>' + gs.minMedianCount + '</b>. Проходной — ориентир, а не гарантия; медиана показывает, где был основной поток зачисленных.',
        action: '<a class="btn dark type-btn" href="' + (mode === 'route' ? '#vuzList' : '/catalog.html') + '">' + (mode === 'route' ? 'К направлениям' : 'Смотреть каталог') + '</a>'
      });
    }
    if (cat && cat.paidOnly > 0 && cards.length < 4) {
      cards.push({
        cls: 'paid', title: 'Подходит только платно',
        text: 'По каталогу с твоими предметами и баллом <b>' + cat.paidOnly + '</b> ' + plural(cat.paidOnly, ['программа', 'программы', 'программ']) + ' в <b>' + cat.paidVuzs + '</b> ' + plural(cat.paidVuzs, ['вузе', 'вузах', 'вузах']) + ' — проходишь по платному проходному, но не по бюджету. Стоимость уточняй в вузе.',
        extra: alts.paid.length ? altList('Платные варианты' + (alts.cityUsed ? ' · ' + alts.cityUsed : ''), alts.paid, 'paid') : '',
        action: '<a class="btn dark type-btn" href="/plan-b.html">План Б</a><a class="btn light type-btn" href="/catalog.html">Платные места в каталоге</a>'
      });
    }
    if (Array.isArray(p.olympiads) && p.olympiads.length) {
      cards.push({
        cls: 'olymp', title: 'Олимпиадник → БВИ',
        text: 'В профиле отмечено олимпиад: <b>' + p.olympiads.length + '</b>. Диплом может давать БВИ или 100 баллов, но не любая олимпиада и не в любом вузе — проверь перечень и условия в правилах приёма.',
        action: '<a class="btn dark type-btn" href="/bvi.html">БВИ-2026</a><a class="btn light type-btn" href="/olimpiady.html">Олимпиады и льготы</a>'
      });
    }
    cards = cards.slice(0, 4);
    var metaNote = (data && data.meta) ? '<p class="type-note">Расчёт по каталогу «Пять на пять»: ' + data.meta.catalog_programs + ' программ с наборами ЕГЭ и ' + data.meta.verified_programs + ' направлений по проверенным приказам. Это ориентир, а не гарантия поступления; ИД и льготы уточняй в правилах вуза.</p>' : '';
    return '<div class="type-head"><div><div class="type-kicker">твой тип абитуриента · 2026</div><h2>Твой тип абитуриента</h2><p class="type-sub">Что именно следует из твоих предметов, баллов и олимпиад — без давления и без обещаний.</p></div></div>' +
      '<div class="type-grid">' + cards.map(function (c) {
        return '<article class="type-card type-' + c.cls + '"><h3>' + esc(c.title) + (c.draft ? ' <span class="type-draft">проект приказа · не введён</span>' : '') + '</h3><p>' + c.text + '</p>' + (c.extra || '') + '<div class="type-action">' + (c.action || '') + '</div></article>';
      }).join('') + '</div>' + metaNote;
  }
  function renderCabinet() {
    if (!$('#panel-plan')) return;
    ensureData(function (data) {
      if (!$('#panel-plan')) return;
      var host = $('#panel-plan');
      var block = $('#ppTypeCards');
      if (!block) {
        block = document.createElement('section');
        block.className = 'card type-block';
        block.id = 'ppTypeCards';
        var after = $('#ppTrajectory');
        if (after && after.parentNode === host) after.insertAdjacentElement('afterend', block);
        else host.insertBefore(block, host.firstChild);
      }
      block.innerHTML = typeCardsHtml('cabinet', { data: data });
    });
  }
  function renderRoute() {
    var res = $('#result');
    if (!res) return;
    ensureData(function (data) {
      var block = $('#ppTypeCards');
      if (!block) {
        block = document.createElement('section');
        block.className = 'type-block route-type';
        block.id = 'ppTypeCards';
        var ph = $('.planhead', res);
        if (ph && ph.parentNode) ph.insertAdjacentElement('afterend', block);
        else res.appendChild(block);
      }
      block.innerHTML = typeCardsHtml('route', { data: data });
    });
  }
  function getVuzData() {
    try { if (typeof DATA !== 'undefined' && Array.isArray(DATA)) return DATA; } catch (e) {}
    var scripts = Array.prototype.slice.call(document.querySelectorAll('script'));
    for (var i = 0; i < scripts.length; i++) {
      var m = (scripts[i].textContent || '').match(/const\s+DATA\s*=\s*(\[[\s\S]*?\]);/);
      if (m) { try { return JSON.parse(m[1]); } catch (e) {} }
    }
    return [];
  }
  function renderVuzCard() {
    var list = $('#list');
    if (!list || !$('#mys')) return;
    var rows = getVuzData();
    if (!rows.length) return;
    ensureData(function (data) {
      var p = profile();
      var codes = chosenCodes(p);
      var my = $('#mys') && $('#mys').value !== '' ? Number($('#mys').value) : (p.score ? Number(p.score) : null);
      var h1 = $('h1');
      var vuzName = h1 ? h1.textContent.trim() : (document.title.split(' — ')[0] || '');
      var hay = (vuzName + ' ' + (document.title.split(' — ')[0] || '')).toLowerCase();
      var matchedVuz = null;
      (data.vuzs || []).forEach(function (name) {
        var nl = name.toLowerCase();
        if (matchedVuz) return;
        if (hay.indexOf(nl) !== -1 || nl.indexOf(vuzName.toLowerCase()) !== -1 || (CARD_VUZ_ALIAS[vuzName] || '') === name) matchedVuz = name;
      });
      var cat = matchedVuz ? fitCatalog(data, codes, my, matchedVuz) : null;
      var gap = gapStats(rows.map(function (r) { return { mn: r.min, md: r.med, n: r.n }; }), my);
      var lines = [];
      if (!codes.length) {
        lines.push('Выбери предметы ЕГЭ в профиле — покажем, сколько программ этого вуза подходит по набору предметов.');
      } else if (cat && cat.total) {
        if (cat.fit) lines.push('Твоим предметам подходит <b>' + cat.fit + '</b> ' + plural(cat.fit, ['программа', 'программы', 'программ']) + ' этого вуза.');
        if (cat.need4) lines.push('Дополнительный предмет открывает ещё <b>' + cat.need4 + '</b> ' + plural(cat.need4, ['программу', 'программы', 'программ']) + (cat.topMissing ? ' — чаще <b>' + esc(SUBJ_LABEL[cat.topMissing] || cat.topMissing) + '</b>' : '') + '. <span class="type-draft-inline">4-й предмет пока только в проекте приказа — не введён</span>.');
        if (!cat.fit && !cat.need4) lines.push('С такими предметами программ этого вуза с известным набором ЕГЭ не нашлось.');
      } else {
        lines.push('Наборы ЕГЭ этого вуза в подборке не указаны — сверься с карточками направлений.');
      }
      var cardAlts = findAlternatives(data, codes, my, p.city ? [p.city] : []);
      function inlineAlts(arr, kind) {
        if (!arr.length) return '';
        return arr.slice(0, 2).map(function (x) {
          var href = x.slug ? '/vuz/' + encodeURIComponent(x.slug) + '.html' : '/catalog.html';
          return '<a class="type-inline-link" href="' + href + '">' + esc(x.vuz) + '</a>';
        }).join(' · ');
      }
      if (my != null) {
        if (gap.idPossible.length) {
          var best = gap.idPossible[0];
          lines.push('До ' + best.target + ' не хватает <b>+' + best.gap + '</b>' + (best.gap <= 10 ? ' — можно попробовать добрать за ИД (вуз сам решает, что и сколько начисляет).' : ' — ИД не закроет разрыв, нужно подтянуть ЕГЭ.'));
        } else if (gap.idFar.length) {
          var far = gap.idFar[0];
          lines.push('До ' + far.target + ' не хватает <b>+' + far.gap + '</b> — ИД не закроет разрыв, нужно подтянуть ЕГЭ.');
        } else if (gap.above) {
          lines.push('Ты выше медианы в <b>' + gap.above + '</b> ' + plural(gap.above, ['программе', 'программах', 'программах']) + ' этого вуза — это ориентир, а не гарантия.');
        }
      } else {
        lines.push('Укажи балл в поле «Мои баллы» — оценим разрыв до минимума и медианы.');
      }
      if (gap.below > 0 || gap.idFar.length) {
        var altParts = [];
        if (cardAlts.budget.length) altParts.push('другие вузы на бюджет: ' + inlineAlts(cardAlts.budget, 'budget'));
        if (cardAlts.paid.length) altParts.push('платно: ' + inlineAlts(cardAlts.paid, 'paid'));
        if (altParts.length) lines.push('Куда ещё можно подать с твоими предметами и баллом' + (cardAlts.cityUsed ? ' (' + esc(cardAlts.cityUsed) + ')' : '') + ' — ' + altParts.join('; ') + '.');
      }
      if (Array.isArray(p.olympiads) && p.olympiads.length) lines.push('Отмечены олимпиады — проверь, даёт ли диплом БВИ или 100 баллов в этом вузе.');
      var block = $('#vuzType');
      if (!block) {
        block = document.createElement('section');
        block.id = 'vuzType';
        block.className = 'type-card vtype';
        var anchor = $('#vuzChance') || $('#vuzLoss');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(block, anchor);
        else list.parentNode.insertBefore(block, list);
      }
      block.innerHTML = '<div class="type-kicker">твой тип · этот вуз</div><h3>Твой тип для этого вуза</h3>' +
        '<ul class="vtype-list">' + lines.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' +
        '<div class="type-action"><a class="btn light type-btn" href="/cabinet.html#profile">Мои предметы и баллы</a><a class="btn light type-btn" href="/openness.html">Открытость вуза</a></div>';
    });
  }
  function init() {
    if ($('#panel-plan')) {
      renderCabinet();
      window.addEventListener('pp:profile-updated', function () { renderCabinet(); if ($('#vuzType')) renderVuzCard(); });
    } else if ($('#result')) {
      renderRoute();
      window.addEventListener('pp:profile-updated', renderRoute);
      window.addEventListener('pp:route-rendered', function (e) { routeDetail = e.detail && e.detail.route ? e.detail.route : null; renderRoute(); });
    } else if ($('#list') && $('#mys')) {
      renderVuzCard();
      $('#mys').addEventListener('input', renderVuzCard);
      $('#mys').addEventListener('change', renderVuzCard);
      window.addEventListener('pp:profile-updated', renderVuzCard);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
