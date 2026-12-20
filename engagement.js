/* «Пять на пять»: серия «5 шагов до приказа» и шаримая карточка маршрута 5×5. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var STRAT = { 'надежно': 'Надёжно', 'баланс': 'Баланс', 'амбициозно': 'Амбициозно' };
  function plural(n, f) { var a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; }
  function fmt(n) { return new Intl.NumberFormat('ru-RU').format(n); }
  function toast(msg, type) { if (window.PPUI) PPUI.toast(msg, type); }

  function readRoute() {
    if (window.PP_LAST_ROUTE && window.PP_LAST_ROUTE.top5 && window.PP_LAST_ROUTE.top5.length) return window.PP_LAST_ROUTE;
    try { return JSON.parse(localStorage.getItem('pp_route_v1') || 'null'); } catch (e) { return null; }
  }
  function hasRoute(r) { return !!(r && Array.isArray(r.top5) && r.top5.length); }

  function statusFor(score, mn, md) {
    if (score >= md) { var d = score - md; return { label: 'Выше медианы', cls: 'good', delta: d ? '+' + d + ' к медиане' : 'на уровне медианы' }; }
    if (score >= mn) return { label: 'Ниже медианы', cls: 'mid', delta: (score - md) + ' к медиане' };
    return { label: 'Нужно +' + (mn - score), cls: 'risk', delta: 'ниже минимума' };
  }
  function topStatus(route, g) {
    var p = g.programs && g.programs[0];
    return p ? statusFor(Number(route.score) || 0, p.mn, p.md) : { label: 'Нет данных', cls: 'mid', delta: '' };
  }

  // ================= ШАРИМАЯ КАРТОЧКА 5×5 =================
  var shareDialog = null, shareBlob = null, shareFile = null, shareUrl = null;

  function fitText(ctx, text, maxWidth) {
    text = String(text || '');
    if (ctx.measureText(text).width <= maxWidth) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxWidth) text = text.slice(0, -1);
    return text.replace(/[\s,.;:·-]+$/, '') + '…';
  }
  function box(ctx, x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else {
      ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 3; ctx.stroke(); }
  }

  async function buildCardBlob(route) {
    try { await document.fonts.ready; } catch (e) {}
    var W = 1080, H = 1350;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = '#f4ecd9'; x.fillRect(0, 0, W, H);
    var g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(243,210,207,.75)'); g.addColorStop(.48, 'rgba(244,236,217,0)'); g.addColorStop(1, 'rgba(230,220,255,.8)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.globalAlpha = .55;
    x.fillStyle = '#f3e3a4'; x.beginPath(); x.arc(920, 150, 170, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#e7e0f6'; x.beginPath(); x.arc(1020, 1180, 220, 0, Math.PI * 2); x.fill();
    x.globalAlpha = 1;

    // шапка
    x.font = '900 30px Unbounded, sans-serif'; x.textBaseline = 'middle';
    var brand = '5×5 · От пробников до приказа';
    var bw = x.measureText(brand).width + 56;
    box(x, 64, 64, bw, 68, 34, '#120d0c');
    x.fillStyle = '#fffdf6'; x.fillText(brand, 64 + 28, 99);
    x.font = "700 20px 'PT Mono', monospace"; x.textAlign = 'right'; x.fillStyle = '#120d0c';
    x.fillText('ПРИЁМ 2026', W - 64, 99); x.textAlign = 'left';

    // заголовок
    x.font = '900 72px Unbounded, sans-serif'; x.fillStyle = '#120d0c';
    x.fillText(fitText(x, 'МОЙ МАРШРУТ 5×5', W - 128), 64, 222);
    var sub = (Number(route.score) || 0) + ' ' + plural(Number(route.score) || 0, ['балл', 'балла', 'баллов']) +
      ' · ' + (STRAT[route.strategy] || 'Баланс') + ' · ' + route.top5.length + ' ' + plural(route.top5.length, ['вуз', 'вуза', 'вузов']);
    x.font = '600 30px Onest, system-ui, sans-serif'; x.fillStyle = '#3a332d';
    x.fillText(fitText(x, sub, W - 128), 64, 296);

    // 5 вузов
    var startY = 350, cardH = 148, gap = 16;
    route.top5.slice(0, 5).forEach(function (v, i) {
      var y = startY + i * (cardH + gap);
      box(x, 64, y, 952, cardH, 24, '#fffdf6', '#120d0c', 3);
      x.beginPath(); x.arc(112, y + 74, 30, 0, Math.PI * 2); x.fillStyle = '#f3e3a4'; x.fill(); x.strokeStyle = '#120d0c'; x.lineWidth = 3; x.stroke();
      x.font = '800 28px Unbounded, sans-serif'; x.fillStyle = '#120d0c'; x.textAlign = 'center'; x.fillText(String(i + 1), 112, y + 76); x.textAlign = 'left';
      var p = v.programs && v.programs[0];
      x.font = '800 31px Unbounded, sans-serif'; x.fillStyle = '#120d0c';
      x.fillText(fitText(x, v.vuz.vuz, 560), 162, y + 52);
      var desc = p ? ((v.vuz.city ? v.vuz.city + ' · ' : '') + p.name) : (v.vuz.city || '');
      x.font = '500 22px Onest, system-ui, sans-serif'; x.fillStyle = '#6f6259';
      x.fillText(fitText(x, desc, 570), 162, y + 96);
      var st = topStatus(route, v);
      var fills = { good: '#dcefe0', mid: '#f7e6c4', risk: '#f7d7d7' };
      x.font = '700 21px Onest, system-ui, sans-serif';
      var tw = x.measureText(st.label).width, pw = Math.max(180, tw + 36), px = W - 64 - pw - 24;
      box(x, px, y + 32, pw, 46, 23, fills[st.cls] || fills.mid, '#120d0c', 2);
      x.fillStyle = '#120d0c'; x.textAlign = 'center'; x.fillText(st.label, px + pw / 2, y + 56); x.textAlign = 'right';
      x.font = '600 20px Onest, system-ui, sans-serif'; x.fillStyle = '#6f6259';
      x.fillText(fitText(x, st.delta, pw + 24), W - 64 - 24, y + 104); x.textAlign = 'left';
    });

    // подвал
    x.font = '700 24px Onest, system-ui, sans-serif'; x.fillStyle = '#120d0c';
    x.fillText('Сравнение с баллами зачисленных 2026', 64, 1230);
    x.font = '500 22px Onest, system-ui, sans-serif'; x.fillStyle = '#6f6259';
    x.fillText('Это не вероятность поступления и не гарантия', 64, 1268);
    x.font = "700 22px 'PT Mono', monospace"; x.fillStyle = '#120d0c'; x.textAlign = 'right';
    x.fillText('pyatnapyat.ru', W - 64, 1268); x.textAlign = 'left';

    return new Promise(function (resolve) { c.toBlob(function (b) { resolve(b); }, 'image/png'); });
  }

  function ensureShareDialog() {
    if (shareDialog) return shareDialog;
    shareDialog = document.createElement('dialog');
    shareDialog.className = 'share-dialog';
    shareDialog.id = 'shareDialog';
    shareDialog.innerHTML = '<div class="share-head"><h2 id="shareTitle">Карточка «Мой маршрут 5×5»</h2><button type="button" class="share-close" aria-label="Закрыть">' +
      (window.PPUI ? PPUI.icon('x') : '×') + '</button></div>' +
      '<img class="share-preview" id="sharePreview" alt="Карточка с пятью вузами твоего маршрута">' +
      '<div class="share-actions"><button type="button" class="btn dark" id="shareDownload">Скачать PNG</button>' +
      '<button type="button" class="btn light" id="shareNative" hidden>Поделиться</button>' +
      '<button type="button" class="btn light" id="shareClose2">Закрыть</button></div>' +
      '<p class="hint">PNG 1080×1350 — удобно отправить родителям или сохранить в заметки. Персональные данные на карточку не попадают.</p>';
    document.body.appendChild(shareDialog);
    $('#shareClose2', shareDialog).onclick = function () { shareDialog.close(); };
    $('.share-close', shareDialog).onclick = function () { shareDialog.close(); };
    shareDialog.addEventListener('click', function (e) { if (e.target === shareDialog) shareDialog.close(); });
    $('#shareDownload', shareDialog).onclick = function () {
      if (!shareUrl) return;
      var a = document.createElement('a'); a.href = shareUrl; a.download = 'pyatnapyat-route-5x5.png'; document.body.appendChild(a); a.click(); a.remove();
      toast('Карточка сохраняется в загрузки');
    };
    $('#shareNative', shareDialog).onclick = function () {
      if (!shareFile || !navigator.share) return;
      navigator.share({ files: [shareFile], title: 'Мой маршрут 5×5', text: 'Мой маршрут поступления 5×5 — Пять на пять' }).catch(function () {});
    };
    return shareDialog;
  }

  async function openShareCard() {
    var route = readRoute();
    if (!hasRoute(route)) { toast('Сначала собери маршрут — тогда сделаем карточку', 'error'); return; }
    var btn = document.getElementById('shareCardBtn');
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }
    try {
      var blob = await buildCardBlob(route);
      if (!blob) throw new Error('Не удалось нарисовать карточку');
      if (shareUrl) URL.revokeObjectURL(shareUrl);
      shareBlob = blob;
      shareFile = new File([blob], 'pyatnapyat-route-5x5.png', { type: 'image/png' });
      shareUrl = URL.createObjectURL(blob);
      var d = ensureShareDialog();
      $('#sharePreview', d).src = shareUrl;
      var nativeBtn = $('#shareNative', d);
      nativeBtn.hidden = !(navigator.canShare && navigator.share && navigator.canShare({ files: [shareFile] }));
      if (!d.open) d.showModal();
    } catch (e) {
      toast('Не получилось сделать карточку', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }
    }
  }

  function ensureShareButtons() {
    if (document.getElementById('shareCardBtn')) return;
    var btns = null;
    if (document.getElementById('result')) btns = $('#result .btns');
    else if (document.getElementById('routeFull')) btns = $('#routeFull .row .row');
    if (!btns) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'shareCardBtn'; b.className = 'btn light';
    b.textContent = 'Карточка 5×5';
    b.addEventListener('click', openShareCard);
    var pdf = $('#pdfBtn', btns) || btns.querySelector('button');
    if (pdf && pdf.parentNode === btns) pdf.insertAdjacentElement('afterend', b); else btns.appendChild(b);
  }

  // ================= СЕРИЯ «5 ШАГОВ ДО ПРИКАЗА» =================
  var STREAK_KEY = 'pp_streak_v1';
  var TASKS = [
    { title: 'Заполни профиль: класс, баллы и город', hint: 'Так подсказки и маршрут станут точнее.', link: 'Заполнить профиль →', gotoPanel: 'profile' },
    { title: 'Собери маршрут 5×5', hint: '5 вузов и направления по твоим баллам — за пару минут.', link: 'Собрать маршрут →', href: '/cabinet.html' },
    { title: 'Изучи первый вуз маршрута', hint: 'Открой карточку и посмотри 2 направления, куда проходишь.', link: 'Открыть вуз →', task: 'vuz' },
    { title: 'Спроси подсказку: что подтянуть?', hint: '7 коротких ответов по твоим баллам и приказам 2026.', link: 'Открыть подсказки →', gotoPanel: 'hints', hintOpen: 'improve' },
    { title: 'Сохрани карточку 5×5 или PDF', hint: 'Поделись маршрутом с родителями или сохрани в заметки.', link: 'Открыть карточку 5×5 →', action: 'share' }
  ];

  function ymd(d) {
    var y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function loadStreak() {
    var st = null;
    try { st = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null'); } catch (e) {}
    st = st && typeof st === 'object' ? st : {};
    return { streak: Number(st.streak) || 0, best: Number(st.best) || 0, total: Number(st.total) || 0, lastDay: st.lastDay || '' };
  }
  function saveStreak(st) { try { localStorage.setItem(STREAK_KEY, JSON.stringify(st)); } catch (e) {} }

  function addStreakCard() {
    if (!document.getElementById('panel-plan') || document.getElementById('ppStreakCard')) return;
    var anchor = $('#panel-plan .card.hero') || $('#panel-plan');
    var card = document.createElement('section');
    card.className = 'card streak-card';
    card.id = 'ppStreakCard';
    card.setAttribute('aria-labelledby', 'streakTitle');
    card.innerHTML = '<div class="streak-top"><div><span class="streak-kicker">5 шагов до приказа</span>' +
      '<h2 id="streakTitle">Серия: <span id="streakCount">0 дней</span></h2></div>' +
      '<span class="streak-flame" aria-hidden="true">' + (window.PPUI ? PPUI.icon('flame') : '') + '</span></div>' +
      '<div class="streak-step"><span class="streak-day" id="streakDay">Шаг 1 из 5</span><b id="streakTask"></b><p id="streakHint"></p></div>' +
      '<div class="row"><button type="button" class="btn dark" id="streakDone">Я сделал(а) шаг</button>' +
      '<button type="button" class="btn light" id="streakLink">Перейти →</button></div>' +
      '<div class="streak-dots" id="streakDots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<p class="hint" id="streakBest" style="margin:8px 0 0"></p>';
    anchor.insertAdjacentElement('afterend', card);
    $('#streakDone').addEventListener('click', markStepDone);
    $('#streakLink').addEventListener('click', runStreakTask);
    renderStreak();
    // при возврате на вкладку обновить дату
    document.addEventListener('visibilitychange', function () { if (!document.hidden) renderStreak(); });
  }

  var streakCurrent = { task: TASKS[0], doneToday: false };
  function renderStreak() {
    var card = document.getElementById('ppStreakCard');
    if (!card) return;
    var st = loadStreak();
    var now = new Date(), today = ymd(now), yest = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    var active = st.lastDay === today || st.lastDay === yest;
    var shown = active ? st.streak : 0;
    var doneToday = st.lastDay === today;
    var total = st.total || 0;
    var cycleDone, stepIdx, task, dayLabel, hint;
    if (doneToday) {
      cycleDone = ((total - 1) % 5) + 1;
      stepIdx = (total - 1) % 5;
      task = TASKS[stepIdx];
      if (total % 5 === 0) { dayLabel = 'Круг из 5 шагов пройден'; hint = 'Завтра откроется новый круг. Серия уже ' + shown + ' ' + plural(shown, ['день', 'дня', 'дней']) + '.'; }
      else { dayLabel = 'Шаг ' + (stepIdx + 1) + ' из 5 выполнен'; hint = 'Возвращайся завтра — откроется шаг ' + (stepIdx + 2) + ' из 5.'; }
    } else {
      cycleDone = total % 5;
      stepIdx = cycleDone;
      task = TASKS[stepIdx];
      dayLabel = 'Шаг ' + (stepIdx + 1) + ' из 5';
      hint = task.hint;
      if (st.lastDay && st.lastDay !== today && st.lastDay !== yest) hint = 'Серия прервалась — начни новый день сегодня. ' + hint;
    }
    streakCurrent = { task: task, doneToday: doneToday };
    $('#streakCount').textContent = shown + ' ' + plural(shown, ['день', 'дня', 'дней']);
    $('#streakDay').textContent = dayLabel;
    $('#streakTask').textContent = task.title;
    $('#streakHint').textContent = hint;
    $('#streakBest').textContent = 'Лучшая серия: ' + (st.best || 0) + ' ' + plural(st.best || 0, ['день', 'дня', 'дней']) + ' · шагов всего: ' + total;
    var doneBtn = $('#streakDone');
    doneBtn.disabled = doneToday;
    doneBtn.textContent = doneToday ? 'Готово на сегодня' : 'Я сделал(а) шаг';
    var linkBtn = $('#streakLink');
    linkBtn.textContent = task.link || 'Перейти →';
    $$('#streakDots i').forEach(function (d, i) {
      d.classList.toggle('done', i < cycleDone);
      d.classList.toggle('active', !doneToday && i === stepIdx);
    });
  }

  function runStreakTask() {
    var t = streakCurrent.task;
    if (!t) return;
    if (t.gotoPanel) {
      var menuLink = document.querySelector('aside.menu a[data-panel="' + t.gotoPanel + '"]');
      if (menuLink) menuLink.click();
      if (t.hintOpen) setTimeout(function () {
        var chip = $$('#hintChips .chip').find(function (c) { return (c.textContent || '').indexOf('подтянуть') !== -1; });
        if (chip) chip.click();
      }, 120);
      return;
    }
    if (t.action === 'share') { openShareCard(); return; }
    if (t.task === 'vuz') {
      var route = readRoute();
      if (hasRoute(route) && route.top5[0].vuz && route.top5[0].vuz.slug) { location.href = '/vuz-card/' + route.top5[0].vuz.slug + '.html'; return; }
      location.href = '/catalog.html'; return;
    }
    if (t.href) location.href = t.href;
  }

  function markStepDone() {
    var st = loadStreak();
    var now = new Date(), today = ymd(now), yest = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
    if (st.lastDay === today) return;
    if (st.lastDay === yest) st.streak = (st.streak || 0) + 1; else st.streak = 1;
    st.lastDay = today;
    st.total = (st.total || 0) + 1;
    st.best = Math.max(st.best || 0, st.streak);
    saveStreak(st);
    var stepNo = ((st.total - 1) % 5) + 1;
    toast('Шаг ' + stepNo + ' из 5 засчитан · серия ' + st.streak + ' ' + plural(st.streak, ['день', 'дня', 'дней']));
    renderStreak();
  }

  function init() {
    if (document.getElementById('panel-plan')) { addStreakCard(); ensureShareButtons(); }
    else if (document.getElementById('result')) { ensureShareButtons(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
