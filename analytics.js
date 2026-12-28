(function () {
  'use strict';

  var DATA_URL = '/analytics-data.json?v=20261228';
  var PAGE = 12;
  var D = null;
  var cards = [];
  var lists = [];
  var byId = {};
  var state = {
    score: null,
    q: '',
    level: '',
    sort: 'cleaned',
    onlyCleaned: false,
    onlyQuota: false,
    shown: PAGE,
    listScope: 'scores',
    openCard: null,
    openLists: {}
  };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nf(n) { return n === null || n === undefined || n === '' ? '—' : new Intl.NumberFormat('ru-RU').format(n); }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); }
  function validScore(v) {
    var n = parseInt(v, 10);
    return (isFinite(n) && n >= 0 && n <= 400) ? n : null;
  }
  function levelLabel(l) {
    if (l === 'Бакалавр' || l === 'Бакалавриат/специалитет') return l === 'Бакалавр' ? 'Бакалавриат' : 'Уровень не указан';
    if (l === 'Специалист') return 'Специалитет';
    if (l === 'Магистр') return 'Магистратура';
    return l || 'Уровень не указан';
  }
  function quotaText(kv) {
    if (!kv) return '';
    var map = { осо: 'особая', отд: 'отдельная', цел: 'целевая' };
    var out = [];
    var re = /(осо|отд|цел)(\d+)/g, m;
    while ((m = re.exec(kv))) out.push(map[m[1]] + ' ' + m[2]);
    return out.join(' · ');
  }
  function cleanLabel(c) {
    if (c.cleaned !== null && c.cleaned !== undefined) return nf(c.cleaned);
    if (c.clean_quota !== null && c.clean_quota !== undefined) return nf(c.clean_quota);
    return '—';
  }
  function cleanSub(c) {
    if (c.cleaned !== null && c.cleaned !== undefined) return 'после квот и БВИ';
    if (c.clean_quota !== null && c.clean_quota !== undefined) return 'после квот; БВИ н/д';
    return 'нет данных';
  }
  function deltaText(val, score) {
    if (!val || !score) return '';
    var d = score - val;
    return d >= 0 ? '+' + d + ' к ' + val : '−' + (-d) + ' от ' + val;
  }
  function deltaClass(val, score) {
    if (!val || !score) return '';
    return score >= val ? 'an-chip--good' : 'an-chip--bad';
  }

  function loadData() {
    fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (data) {
      D = data;
      var vuzs = data.vuzs || [];
      var srcs = data.srcs || [];
      (data.cards || []).forEach(function (row, i) {
        var v = vuzs[row[0]] || ['', ''];
        var src = srcs[row[17]];
        var c = {
          id: i, v: v[0] || '', c: v[1] || '', p: row[1] || '', code: row[2] || '', lvl: row[3] || '',
          places: row[4], quota_total: row[5], kv: row[6] || '', clean_quota: row[7], bvi: row[8], cleaned: row[9],
          podano: row[10], soglasny: row[11], porog: row[12],
          y23: row[13], y24: row[14], y25: row[15], y26: row[16], src: src || ''
        };
        c.hay = norm(c.v + ' ' + c.c + ' ' + c.p + ' ' + c.code + ' ' + levelLabel(c.lvl));
        cards.push(c);
        byId[c.id] = c;
      });
      lists = data.lists || [];
      initFromUrl();
      bind();
      renderAll();
    }).catch(function () {
      var el = $('anCards');
      if (el) el.innerHTML = '<div class="an-empty">Не удалось загрузить данные аналитики. Обнови страницу.</div>';
    });
  }

  function filtered() {
    var q = norm(state.q);
    var tokens = q ? q.split(' ').filter(Boolean) : [];
    var out = cards.filter(function (c) {
      if (state.level && c.lvl !== state.level) return false;
      if (state.onlyCleaned && (c.cleaned === null || c.cleaned === undefined)) return false;
      if (state.onlyQuota && !(c.quota_total > 0)) return false;
      for (var i = 0; i < tokens.length; i++) if (c.hay.indexOf(tokens[i]) === -1) return false;
      return true;
    });
    out.sort(function (a, b) {
      if (state.sort === 'y26') return (b.y26 || -1) - (a.y26 || -1) || (b.cleaned || -1) - (a.cleaned || -1) || a.v.localeCompare(b.v, 'ru');
      if (state.sort === 'podano') return (b.podano || -1) - (a.podano || -1) || (b.y26 || -1) - (a.y26 || -1);
      if (state.sort === 'name') return a.v.localeCompare(b.v, 'ru') || a.p.localeCompare(b.p, 'ru');
      return (b.cleaned === null ? -1 : b.cleaned) - (a.cleaned === null ? -1 : a.cleaned) ||
        (b.clean_quota === null ? -1 : b.clean_quota) - (a.clean_quota === null ? -1 : a.clean_quota) ||
        (b.y26 || -1) - (a.y26 || -1) || a.v.localeCompare(b.v, 'ru');
    });
    return out;
  }

  function cardHTML(c) {
    var chips = '<span class="an-chip an-chip--level">' + esc(levelLabel(c.lvl)) + '</span>';
    if (c.y26) chips += '<span class="an-chip ' + deltaClass(c.y26, state.score) + '">2026: ' + nf(c.y26) + (state.score ? ' · ' + esc(deltaText(c.y26, state.score)) : '') + '</span>';
    if (c.y25) chips += '<span class="an-chip">2025: ' + nf(c.y25) + '</span>';
    if (c.cleaned !== null && c.cleaned !== undefined) chips += '<span class="an-chip an-chip--good">БВИ вычтены</span>';
    else if (c.quota_total > 0) chips += '<span class="an-chip">БВИ н/д</span>';
    var facts = [];
    if (c.podano !== null && c.podano !== undefined) facts.push('подано <b>' + nf(c.podano) + '</b>');
    if (c.soglasny !== null && c.soglasny !== undefined) facts.push('согласий <b>' + nf(c.soglasny) + '</b>');
    if (c.porog !== null && c.porog !== undefined) facts.push('порог подачи <b>' + nf(c.porog) + '</b>');
    var qtext = quotaText(c.kv);
    return '<article class="an-card" tabindex="0" role="button" data-card="' + c.id + '" aria-label="Открыть карточку: ' + esc(c.v + ', ' + c.p) + '">' +
      '<div class="an-card-top"><div><div class="an-card-vuz">' + esc(c.v) + '</div><div class="an-card-city">' + esc(c.c) + '</div></div><span class="an-card-code">' + esc(c.code || '—') + '</span></div>' +
      '<p class="an-card-prog">' + esc(c.p) + '</p>' +
      '<div class="an-card-chips">' + chips + '</div>' +
      '<div class="an-card-metrics">' +
        '<div class="an-metric"><span>Мест (план)</span><b>' + nf(c.places) + '</b></div>' +
        '<div class="an-metric"><span>Квоты</span><b>' + (c.quota_total ? nf(c.quota_total) : '—') + '</b></div>' +
        '<div class="an-metric"><span>После квот</span><b>' + (c.clean_quota !== null && c.clean_quota !== undefined ? nf(c.clean_quota) : '—') + '</b></div>' +
        '<div class="an-metric ' + (c.cleaned !== null && c.cleaned !== undefined ? 'an-metric--accent' : 'an-metric--muted') + '"><span>Очищенный конкурс</span><b>' + esc(cleanLabel(c)) + ' <small>' + esc(cleanSub(c)) + '</small></b></div>' +
        '<div class="an-metric"><span>БВИ</span><b>' + (c.bvi !== null && c.bvi !== undefined ? nf(c.bvi) : 'н/д') + '</b></div>' +
        '<div class="an-metric"><span>2026 балл</span><b>' + nf(c.y26) + '</b></div>' +
      '</div>' +
      (facts.length ? '<div class="an-card-facts">' + facts.join(' · ') + '</div>' : '') +
      '<div class="an-card-more"><span>' + (qtext ? 'квоты: ' + esc(qtext) : 'квоты не указаны') + '</span><span>подробнее →</span></div>' +
      '</article>';
  }

  function renderCards() {
    var res = filtered();
    var box = $('anCards');
    if (!box) return;
    var slice = res.slice(0, state.shown);
    box.innerHTML = slice.map(cardHTML).join('');
    var cnt = $('anCount');
    if (cnt) cnt.textContent = res.length ? ('найдено ' + nf(res.length) + ' · показано ' + nf(slice.length)) : 'ничего не найдено';
    var empty = $('anEmpty');
    if (empty) empty.hidden = res.length > 0;
    var mw = $('anMoreWrap');
    if (mw) mw.hidden = res.length <= state.shown;
  }

  function openCard(id, fromUrl) {
    var c = byId[id];
    if (!c) return;
    state.openCard = id;
    var body = $('anModalBody');
    var qtext = quotaText(c.kv);
    var score = state.score;
    var rel26 = c.y26 ? deltaText(c.y26, score) : '';
    var rel25 = c.y25 ? deltaText(c.y25, score) : '';
    var chips = '<span class="an-chip an-chip--level">' + esc(levelLabel(c.lvl)) + '</span>' +
      '<span class="an-chip">код ' + esc(c.code || '—') + '</span>' +
      (c.y26 ? '<span class="an-chip ' + deltaClass(c.y26, score) + '">2026: ' + nf(c.y26) + (rel26 ? ' (' + esc(rel26) + ')' : '') + '</span>' : '') +
      (c.y25 ? '<span class="an-chip">2025: ' + nf(c.y25) + (rel25 ? ' (' + esc(rel25) + ')' : '') + '</span>' : '');
    var years = '<div class="an-detail-years">' +
      [['2023', c.y23], ['2024', c.y24], ['2025', c.y25], ['2026', c.y26]].map(function (x) {
        return '<div class="an-year' + (x[0] === '2026' ? ' is-now' : '') + '"><span>' + x[0] + '</span><b>' + nf(x[1]) + '</b></div>';
      }).join('') + '</div>';
    var srcHtml = '';
    if (c.src) {
      var urls = String(c.src).split(/\s*;\s*/).filter(Boolean);
      srcHtml = '<div class="an-detail-src"><b>Источник:</b> ' + urls.map(function (u) {
        if (/^https?:\/\//i.test(u)) return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(u.replace(/^https?:\/\//, '').slice(0, 90)) + '</a>';
        return esc(u);
      }).join(' · ') + '</div>';
    }
    var bviNote = (c.bvi === null || c.bvi === undefined)
      ? 'БВИ по этой программе нет в открытых данных — поэтому очищенный конкурс показан только после вычитания квот. Не считай это числом мест для общего конкурса.'
      : 'Очищенный конкурс = места плана − квоты (' + (qtext || '0') + ') − БВИ (' + nf(c.bvi) + '). БВИ: ' + esc(c.bvi_src || c.bvi_src_dummy || 'открытые данные');
    if (c.bvi !== null && c.bvi !== undefined && c.bvi_src) bviNote = 'Очищенный конкурс = места плана − квоты (' + (qtext || '0') + ') − БВИ (' + nf(c.bvi) + '). Источник БВИ: ' + c.bvi_src + '.';
    body.innerHTML =
      '<p class="an-detail-vuz">' + esc(c.v) + (c.c ? ' · ' + esc(c.c) : '') + '</p>' +
      '<p class="an-detail-prog">' + esc(c.p) + '</p>' +
      '<div class="an-detail-chips">' + chips + '</div>' +
      '<div class="an-detail-grid">' +
        '<div class="an-detail-block"><h4>Мест (план)</h4><p><b>' + nf(c.places) + '</b></p></div>' +
        '<div class="an-detail-block"><h4>Квоты</h4><p><b>' + (c.quota_total ? nf(c.quota_total) : '—') + '</b>' + (qtext ? '<br>' + esc(qtext) : '') + '</p></div>' +
        '<div class="an-detail-block"><h4>После квот</h4><p><b>' + (c.clean_quota !== null && c.clean_quota !== undefined ? nf(c.clean_quota) : '—') + '</b></p></div>' +
        '<div class="an-detail-block"><h4>БВИ</h4><p><b>' + (c.bvi !== null && c.bvi !== undefined ? nf(c.bvi) : 'нет данных') + '</b></p></div>' +
        '<div class="an-detail-block"><h4>Очищенный конкурс</h4><p><b>' + esc(cleanLabel(c)) + '</b><br>' + esc(cleanSub(c)) + '</p></div>' +
        '<div class="an-detail-block"><h4>Подано / согласий</h4><p><b>' + nf(c.podano) + ' / ' + nf(c.soglasny) + '</b></p></div>' +
        '<div class="an-detail-block"><h4>Порог подачи</h4><p><b>' + nf(c.porog) + '</b></p></div>' +
        '<div class="an-detail-block"><h4>Уровень</h4><p><b>' + esc(levelLabel(c.lvl)) + '</b><br>код ' + esc(c.code || '—') + '</p></div>' +
      '</div>' +
      '<div class="an-detail-block" style="margin-bottom:14px"><h4>Проходные баллы по годам</h4>' + years + '</div>' +
      '<div class="an-detail-note">' + esc(bviNote) + (score ? ' Твой балл: <b>' + nf(score) + '</b>' + (c.y26 ? ' — ' + (score >= c.y26 ? 'выше' : 'ниже') + ' балла 2026 на ' + nf(Math.abs(score - c.y26)) + '.' : ' — балла 2026 нет для сравнения.') : ' Введи балл в фильтре, чтобы сравнить с проходными.') + '</div>' +
      srcHtml +
      '<div class="an-detail-actions"><button type="button" class="an-copy" id="anCopyCard">Скопировать ссылку на карточку</button>' +
      '<a class="an-copy" href="/catalog.html?q=' + encodeURIComponent(c.code || c.v) + '">Найти в каталоге ↗</a>' +
      '<a class="an-copy" href="/ai-podbor.html?q=' + encodeURIComponent(c.p + ' ' + c.v) + '">Спросить ИИ-подбор ↗</a></div>';
    var modal = $('anModal');
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    var cp = $('anCopyCard');
    if (cp) cp.addEventListener('click', function () { copyText(shareCardUrl(c), cp); });
    if (!fromUrl) updateUrl({ card: String(id) });
    setTimeout(function () { var close = $('anModalClose'); if (close) close.focus(); }, 20);
  }

  function closeCard() {
    var modal = $('anModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    state.openCard = null;
    updateUrl({ card: null });
  }

  function shareCardUrl(c) {
    var u = new URL('/analytics.html', location.origin);
    u.searchParams.set('card', String(c.id));
    if (state.score) u.searchParams.set('score', String(state.score));
    return u.toString();
  }
  function shareListUrl(l) {
    var u = new URL('/analytics.html', location.origin);
    u.searchParams.set('list', String(l.id));
    if (state.score) u.searchParams.set('score', String(state.score));
    return u.toString();
  }
  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = 'Ссылка скопирована';
      setTimeout(function () { btn.textContent = old; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    } catch (e) {}
  }
  function updateUrl(patch) {
    try {
      var u = new URL(location.href);
      Object.keys(patch).forEach(function (k) {
        var v = patch[k];
        if (v === null || v === undefined || v === '') u.searchParams.delete(k); else u.searchParams.set(k, v);
      });
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }

  function listFiltered() {
    var q = norm(state.q);
    var tokens = q ? q.split(' ').filter(Boolean) : [];
    return lists.filter(function (l) {
      if (state.listScope === 'scores' && !(l.scores && l.scores.length)) return false;
      if (state.level && state.level !== 'Бакалавр' && state.level !== 'Специалист' && state.level !== 'Магистр' && state.level !== 'Бакалавриат/специалитет') return true;
      if (tokens.length) {
        var hay = norm(l.v + ' ' + l.dir + ' ' + l.profile + ' ' + l.code);
        for (var i = 0; i < tokens.length; i++) if (hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
  }

  function histogram(scores) {
    if (!scores || !scores.length) return '';
    var buckets = {};
    scores.forEach(function (s) { var b = Math.floor(s / 20) * 20; buckets[b] = (buckets[b] || 0) + 1; });
    var keys = Object.keys(buckets).map(Number).sort(function (a, b) { return a - b; });
    var minB = keys[0], maxB = keys[keys.length - 1];
    var arr = [];
    for (var b = minB; b <= maxB; b += 20) arr.push([b, buckets[b] || 0]);
    var maxC = Math.max.apply(null, arr.map(function (x) { return x[1]; })) || 1;
    return '<div class="an-hist" role="img" aria-label="Распределение баллов в списке">' +
      arr.map(function (x) {
        var h = Math.max(2, Math.round(x[1] / maxC * 74));
        return '<div class="an-hist-bar" data-bucket="' + x[0] + '" style="height:' + h + 'px" title="' + x[0] + '–' + (x[0] + 19) + ' баллов: ' + x[1] + ' чел."></div>';
      }).join('') +
      '</div><div class="an-hist-axis"><span>' + minB + '</span><span>баллы (шаг 20)</span><span>' + maxB + '+</span></div>';
  }

  function listScoreText(l) {
    var scores = l.scores || [];
    var score = state.score;
    if (!scores.length) return '<div class="an-score-result is-empty">Список баллов по этой группе не опубликован — доступны только счётчики.</div>';
    if (!score) return '<div class="an-score-result is-empty">Введи свой балл в фильтре выше — покажем, сколько человек в этом списке выше и ниже тебя. Мин. ' + nf(l.scores_min) + ' · медиана ' + nf(l.scores_median) + ' · макс. ' + nf(l.scores_max) + '</div>';
    var above = 0, below = 0;
    scores.forEach(function (s) { if (s > score) above++; else if (s < score) below++; });
    var pos = above + 1;
    var clean = (l.places !== null && l.places !== undefined && l.bvi !== null && l.bvi !== undefined) ? Math.max(0, l.places - l.bvi) : null;
    return '<div class="an-score-result">Твой балл <b>' + nf(score) + '</b>: выше тебя <b>' + nf(above) + '</b> из ' + nf(scores.length) + ', ниже — <b>' + nf(below) + '</b>. Позиция в списке по сумме баллов — <b>' + nf(pos) + ' из ' + nf(scores.length) + '</b>' +
      (clean !== null ? '; мест после БВИ (без квот) — <b>' + nf(clean) + '</b>' : '') + '. Это позиция в опубликованном списке, а не вероятность зачисления: учитываются ещё приоритеты, согласия и квоты.</div>';
  }

  function renderLists() {
    var box = $('anLists');
    if (!box) return;
    var res = listFiltered();
    var cnt = $('anListCount');
    if (cnt) cnt.textContent = 'показано ' + nf(res.length) + ' из ' + nf(lists.length);
    box.innerHTML = res.map(function (l) {
      var title = l.v + ' · ' + (l.dir || l.profile || '—');
      var kind = l.prohodnoy_kind === 'приказ' ? 'приказ' : (l.prohodnoy_kind ? 'порог по заявлениям' : '');
      var badges = '<span class="an-chip an-chip--level">' + esc(levelLabel(l.level === 'Бакалавриат' || l.level === 'Специалитет' || l.level === 'Магистратура' ? l.level : (l.level || ''))) + '</span>' +
        '<span class="an-chip">' + esc(l.funding || '—') + '</span>' +
        (l.prohodnoy !== null && l.prohodnoy !== undefined ? '<span class="an-chip">проходной ' + nf(l.prohodnoy) + (kind ? ' · ' + esc(kind) : '') + '</span>' : '') +
        (l.scores && l.scores.length ? '<span class="an-chip an-chip--good">список: ' + nf(l.scores.length) + '</span>' : '');
      var places = l.places !== null && l.places !== undefined ? nf(l.places) : '—';
      var clean = (l.places !== null && l.places !== undefined && l.bvi !== null && l.bvi !== undefined) ? Math.max(0, l.places - l.bvi) : null;
      var links = '';
      (l.official_sources || []).slice(0, 3).forEach(function (s) {
        if (s && s.url) links += '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">Источник вуза ↗</a>';
      });
      if (l.list_url) links += '<a href="' + esc(l.list_url) + '" target="_blank" rel="noopener noreferrer">Список на Поступашкине ↗</a>';
      links += '<button type="button" class="an-copy" data-copy-list="' + l.id + '">Скопировать ссылку</button>';
      var isOpen = !!state.openLists[l.id];
      return '<details class="an-group" data-list="' + l.id + '"' + (isOpen ? ' open' : '') + '>' +
        '<summary><div class="an-group-title">' + esc(title) + '<small>' + esc(l.code || '—') + ' · ' + esc(l.form || 'форма не указана') + (l.profile ? ' · ' + esc(l.profile) : '') + '</small></div><div class="an-group-badges">' + badges + '</div></summary>' +
        '<div class="an-group-body">' +
          '<div class="an-group-metrics">' +
            '<div class="an-metric"><span>Мест</span><b>' + places + '</b></div>' +
            '<div class="an-metric"><span>БВИ</span><b>' + (l.bvi !== null && l.bvi !== undefined ? nf(l.bvi) : 'н/д') + '</b></div>' +
            '<div class="an-metric ' + (clean !== null ? 'an-metric--accent' : 'an-metric--muted') + '"><span>После БВИ</span><b>' + (clean !== null ? nf(clean) : '—') + '</b></div>' +
            '<div class="an-metric"><span>Подано</span><b>' + nf(l.podano) + '</b></div>' +
            '<div class="an-metric"><span>Согласий</span><b>' + nf(l.soglasny) + '</b></div>' +
            '<div class="an-metric"><span>Проходной</span><b>' + nf(l.prohodnoy) + (kind ? ' <small>' + esc(kind) + '</small>' : '') + '</b></div>' +
          '</div>' +
          listScoreText(l) +
          (l.scores && l.scores.length ? histogram(l.scores) : '') +
          '<div class="an-group-links">' + links + '</div>' +
          (l.prohodnoy_kind === 'порог_по_заявлениям' ? '<div class="an-detail-note" style="margin-top:10px">Проходной с пометкой «порог по заявлениям» — это нижняя граница по списку подавших, а не фактические баллы зачисленных по приказу.</div>' : '') +
        '</div></details>';
    }).join('');
    updateListHighlights();
  }

  function updateListHighlights() {
    var box = $('anLists');
    if (!box) return;
    var score = state.score;
    var groups = box.querySelectorAll('.an-group');
    Array.prototype.forEach.call(groups, function (el) {
      var l = lists[Number(el.getAttribute('data-list'))];
      if (!l) return;
      var res = el.querySelector('.an-score-result');
      if (res) res.outerHTML = listScoreText(l);
      var bars = el.querySelectorAll('.an-hist-bar');
      Array.prototype.forEach.call(bars, function (bar) {
        var b = Number(bar.getAttribute('data-bucket'));
        bar.classList.remove('is-top', 'is-me');
        if (score) {
          if (score >= b && score <= b + 19) bar.classList.add('is-me');
          else if (b > score) bar.classList.add('is-top');
        }
      });
    });
  }

  function applyPlanOpen() {
    var m = $('anPlanModal');
    if (m) m.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closePlan() {
    var m = $('anPlanModal');
    if (m) m.hidden = true;
    if (!state.openCard && !$('anModal') || $('anModal').hidden) document.body.style.overflow = '';
  }

  function bind() {
    var scoreEl = $('anScore'), qEl = $('anQuery'), lvlEl = $('anLevel'), sortEl = $('anSort');
    var onlyC = $('anOnlyCleaned'), onlyQ = $('anOnlyQuota');
    var timer = null;
    scoreEl.addEventListener('input', function () {
      state.score = validScore(this.value);
      state.shown = PAGE;
      renderCards();
      updateListHighlights();
      if (state.openCard !== null) openCard(state.openCard, true);
      updateUrl({ score: state.score ? String(state.score) : null });
    });
    qEl.addEventListener('input', function () {
      var v = this.value;
      clearTimeout(timer);
      timer = setTimeout(function () {
        state.q = v; state.shown = PAGE; renderCards(); renderLists(); updateUrl({ q: state.q || null });
      }, 130);
    });
    lvlEl.addEventListener('change', function () { state.level = this.value; state.shown = PAGE; renderCards(); renderLists(); updateUrl({ level: state.level || null }); });
    sortEl.addEventListener('change', function () { state.sort = this.value; state.shown = PAGE; renderCards(); updateUrl({ sort: this.value !== 'cleaned' ? this.value : null }); });
    onlyC.addEventListener('change', function () { state.onlyCleaned = this.checked; state.shown = PAGE; renderCards(); updateUrl({ only_cleaned: this.checked ? '1' : null }); });
    onlyQ.addEventListener('change', function () { state.onlyQuota = this.checked; state.shown = PAGE; renderCards(); updateUrl({ only_quota: this.checked ? '1' : null }); });
    $('anReset').addEventListener('click', function () {
      state.score = null; state.q = ''; state.level = ''; state.sort = 'cleaned'; state.onlyCleaned = false; state.onlyQuota = false; state.shown = PAGE; state.listScope = 'scores';
      scoreEl.value = ''; qEl.value = ''; lvlEl.value = ''; sortEl.value = 'cleaned'; onlyC.checked = false; onlyQ.checked = false; $('anListScope').value = 'scores';
      renderCards(); renderLists(); updateUrl({ score: null, q: null, level: null, sort: null, only_cleaned: null, only_quota: null, list: null });
    });
    $('anListScope').addEventListener('change', function () { state.listScope = this.value; renderLists(); updateUrl({ list_scope: this.value === 'all' ? 'all' : null }); });
    $('anMore').addEventListener('click', function () { state.shown += PAGE; renderCards(); });
    $('anCards').addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('[data-card]') : null;
      if (card) openCard(Number(card.getAttribute('data-card')), false);
    });
    $('anCards').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest ? e.target.closest('[data-card]') : null;
      if (card) { e.preventDefault(); openCard(Number(card.getAttribute('data-card')), false); }
    });
    $('anLists').addEventListener('toggle', function (e) {
      var d = e.target;
      if (d && d.matches && d.matches('.an-group')) {
        var id = Number(d.getAttribute('data-list'));
        if (d.open) state.openLists[id] = true; else delete state.openLists[id];
      }
    }, true);
    $('anLists').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-copy-list]') : null;
      if (!b) return;
      var l = lists[Number(b.getAttribute('data-copy-list'))];
      if (l) copyText(shareListUrl(l), b);
    });
    $('anModalClose').addEventListener('click', closeCard);
    $('anModal').addEventListener('click', function (e) { if (e.target === this) closeCard(); });
    $('anPlanClose').addEventListener('click', closePlan);
    $('anPlanClose2').addEventListener('click', closePlan);
    $('anPlanModal').addEventListener('click', function (e) { if (e.target === this) closePlan(); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-an-plan-open]') : null;
      if (b) { e.preventDefault(); applyPlanOpen(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('anModal').hidden) closeCard();
        else if (!$('anPlanModal').hidden) closePlan();
      }
    });
  }

  function initFromUrl() {
    var u = new URL(location.href);
    var p = u.searchParams;
    if (p.get('score')) state.score = validScore(p.get('score'));
    if (state.score !== null && $('anScore')) $('anScore').value = state.score;
    if (p.get('q')) { state.q = p.get('q'); if ($('anQuery')) $('anQuery').value = state.q; }
    if (p.get('level')) { state.level = p.get('level'); if ($('anLevel')) $('anLevel').value = state.level; }
    if (p.get('sort')) { state.sort = p.get('sort'); if ($('anSort')) $('anSort').value = state.sort; }
    if (p.get('only_cleaned') === '1') { state.onlyCleaned = true; if ($('anOnlyCleaned')) $('anOnlyCleaned').checked = true; }
    if (p.get('only_quota') === '1') { state.onlyQuota = true; if ($('anOnlyQuota')) $('anOnlyQuota').checked = true; }
    if (p.get('list_scope') === 'all') { state.listScope = 'all'; if ($('anListScope')) $('anListScope').value = 'all'; }
    state.urlCard = p.get('card') ? Number(p.get('card')) : null;
    state.urlList = p.get('list') !== null && p.get('list') !== '' ? Number(p.get('list')) : null;
    state.urlVuz = p.get('vuz') || ''; state.urlCode = p.get('code') || ''; state.urlProgram = p.get('program') || '';
  }

  function renderAll() {
    renderCards();
    renderLists();
    if (state.urlCard !== null && byId[state.urlCard]) {
      openCard(state.urlCard, true);
    } else if (state.urlVuz) {
      var nv = norm(state.urlVuz), nc = norm(state.urlCode), np = norm(state.urlProgram);
      var found = cards.filter(function (c) {
        return norm(c.v) === nv && (!nc || norm(c.code) === nc) && (!np || norm(c.p).indexOf(np) !== -1 || np.indexOf(norm(c.p)) !== -1);
      })[0] || cards.filter(function (c) { return norm(c.v) === nv && norm(c.p) === np; })[0];
      if (found) openCard(found.id, true);
    }
    if (state.urlList !== null) {
      var l = lists.filter(function (x) { return x.id === state.urlList; })[0];
      if (l) {
        if (!(l.scores && l.scores.length) && state.listScope === 'scores') { state.listScope = 'all'; if ($('anListScope')) $('anListScope').value = 'all'; renderLists(); }
        state.openLists[l.id] = true;
        var el = document.querySelector('.an-group[data-list="' + l.id + '"]');
        if (el) { el.open = true; setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); }
      }
    }
  }

  document.addEventListener('DOMContentLoaded', loadData);
})();
