(function () {
  'use strict';

  var API = 'https://pp-ai-api.pavel16236.workers.dev/api/podbor';
  var form = document.getElementById('apForm');
  var qEl = document.getElementById('apQuery');
  var scoreEl = document.getElementById('apScore');
  var cityEl = document.getElementById('apCity');
  var submitBtn = document.getElementById('apSubmit');
  var statusEl = document.getElementById('apStatus');
  var resultEl = document.getElementById('apResult');
  var answerEl = document.getElementById('apAnswer');
  var cardsEl = document.getElementById('apCards');
  var modelEl = document.getElementById('apModelTag');
  var busy = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nf(n) { return n === null || n === undefined || n === '' ? '—' : new Intl.NumberFormat('ru-RU').format(n); }
  function levelLabel(l) {
    if (l === 'Бакалавр' || l === 'Бакалавриат') return 'Бакалавриат';
    if (l === 'Специалист' || l === 'Специалитет') return 'Специалитет';
    if (l === 'Магистр' || l === 'Магистратура') return 'Магистратура';
    return l || 'Уровень не указан';
  }
  function renderAnswer(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var out = [];
    var inList = false;
    lines.forEach(function (line) {
      var t = line.trim();
      if (!t) { if (inList) { out.push('</ul>'); inList = false; } return; }
      var safe = esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      if (/^[-*]\s+/.test(t)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push('<li>' + esc(t.replace(/^[-*]\s+/, '')).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>') + '</li>');
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        out.push('<p>' + safe + '</p>');
      }
    });
    if (inList) out.push('</ul>');
    return out.join('');
  }
  function deltaText(val, score) {
    if (!val || !score) return '';
    var d = score - val;
    return d >= 0 ? '+' + d + ' к ' + val : '−' + (-d) + ' от ' + val;
  }
  function cardHTML(p, score) {
    var id = p.id !== null && p.id !== undefined ? p.id : (p.card_id !== undefined ? p.card_id : '');
    var chips = '<span class="ap-chip">' + esc(levelLabel(p.lvl)) + '</span>';
    if (p.y26) chips += '<span class="ap-chip ' + (score ? (score >= p.y26 ? 'ap-chip--good' : 'ap-chip--bad') : '') + '">2026: ' + nf(p.y26) + (score ? ' · ' + esc(deltaText(p.y26, score)) : '') + '</span>';
    if (p.y25) chips += '<span class="ap-chip">2025: ' + nf(p.y25) + '</span>';
    if (p.cleaned !== null && p.cleaned !== undefined) chips += '<span class="ap-chip ap-chip--good">БВИ вычтены</span>';
    var cleanedTxt = (p.cleaned !== null && p.cleaned !== undefined) ? nf(p.cleaned) : (p.clean_quota !== null && p.clean_quota !== undefined ? nf(p.clean_quota) : '—');
    var cleanedSub = (p.cleaned !== null && p.cleaned !== undefined) ? 'после квот и БВИ' : (p.clean_quota !== null && p.clean_quota !== undefined ? 'после квот' : 'нет данных');
    var href = '/analytics.html?card=' + encodeURIComponent(id) + (score ? '&score=' + encodeURIComponent(score) : '');
    return '<a class="ap-card" href="' + href + '" data-card="' + esc(id) + '">' +
      '<div class="ap-card-top"><div><div class="ap-card-vuz">' + esc(p.v) + '</div><div class="ap-card-city">' + esc(p.c || '') + '</div></div><span class="ap-card-code">' + esc(p.code || '—') + '</span></div>' +
      '<p class="ap-card-prog">' + esc(p.p) + '</p>' +
      '<div class="ap-card-chips">' + chips + '</div>' +
      '<div class="ap-card-metrics">' +
        '<div class="ap-metric"><span>Мест</span><b>' + nf(p.places) + '</b></div>' +
        '<div class="ap-metric"><span>Очищено</span><b>' + cleanedTxt + ' <small>' + cleanedSub + '</small></b></div>' +
        '<div class="ap-metric"><span>Подано</span><b>' + nf(p.podano) + '</b></div>' +
      '</div>' +
      '<div class="ap-card-foot">Открыть карточку в «Аналитике» →</div>' +
      '</a>';
  }

  function setBusy(b) {
    busy = b;
    submitBtn.disabled = b;
    submitBtn.innerHTML = b ? 'Ищу по каталогу…' : 'Подобрать программы <span aria-hidden="true">→</span>';
    statusEl.classList.remove('is-error');
    if (b) statusEl.textContent = 'Ищу подходящие программы в каталоге 5×5…';
  }
  function showError(msg) {
    statusEl.textContent = msg;
    statusEl.classList.add('is-error');
    resultEl.hidden = true;
  }

  function submit() {
    if (busy) return;
    var q = qEl.value.trim();
    if (!q) { showError('Напишите запрос: направление, город или баллы.'); qEl.focus(); return; }
    var score = parseInt(scoreEl.value, 10);
    if (!isFinite(score) || score < 0 || score > 400) score = null;
    var city = cityEl.value.trim();
    var payload = { query: q };
    if (score !== null) payload.score = score;
    if (city) payload.city = city;
    setBusy(true);
    resultEl.hidden = true;
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 60000) : null;
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: 'bad json' }; }).then(function (d) {
        if (!r.ok || !d.ok) throw new Error(d && d.error ? d.error : ('http ' + r.status));
        return d;
      });
    }).then(function (d) {
      if (timer) clearTimeout(timer);
      setBusy(false);
      statusEl.textContent = 'Готово: ' + (d.programs ? d.programs.length : 0) + ' программ(ы) из каталога' + (d.model ? ' · модель ' + d.model : '');
      modelEl.textContent = 'ответ ИИ' + (d.provider ? ' · ' + d.provider : '');
      answerEl.innerHTML = renderAnswer(d.answer || '');
      cardsEl.innerHTML = (d.programs || []).map(function (p) { return cardHTML(p, score); }).join('');
      resultEl.hidden = false;
      try { history.replaceState(null, '', '/ai-podbor.html?q=' + encodeURIComponent(q) + (score !== null ? '&score=' + score : '') + (city ? '&city=' + encodeURIComponent(city) : '')); } catch (e) {}
      resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      setBusy(false);
      var msg = String(err && err.message || err);
      if (msg.indexOf('abort') >= 0) msg = 'превышено время ожидания';
      showError('Не получилось получить ответ ИИ (' + msg + '). Попробуйте ещё раз через минуту или откройте каталог.');
    });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
  qEl.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
  });
  document.getElementById('apChips').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-q]') : null;
    if (!b) return;
    qEl.value = b.getAttribute('data-q') || '';
    scoreEl.value = ''; cityEl.value = '';
    submit();
  });

  var u = new URL(location.href);
  if (u.searchParams.get('q')) qEl.value = u.searchParams.get('q');
  if (u.searchParams.get('score')) scoreEl.value = u.searchParams.get('score');
  if (u.searchParams.get('city')) cityEl.value = u.searchParams.get('city');
  if (qEl.value.trim()) setTimeout(submit, 200);
})();
