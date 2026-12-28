(function () {
  'use strict';
  if (!document.body.classList.contains('home')) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- переключение состояния «после hero» ---------- */
  var past = false;
  function syncPast() {
    var threshold = Math.max(220, (window.innerHeight || 700) * 0.55);
    var next = (window.scrollY || 0) > threshold;
    if (next === past) return;
    past = next;
    document.body.classList.toggle('is-past-hero', past);
  }
  syncPast();
  window.addEventListener('scroll', syncPast, { passive: true });
  window.addEventListener('resize', syncPast);

  /* ---------- шоурил в hero ---------- */
  var slides = Array.prototype.slice.call(document.querySelectorAll('.hero-show .hs-slide'));
  var counter = document.getElementById('heroShowIdx');
  var sIdx = 0, sTimer = null;
  function showSlide(i) {
    if (!slides.length) return;
    sIdx = (i + slides.length) % slides.length;
    slides.forEach(function (el, k) { el.classList.toggle('is-active', k === sIdx); });
    if (counter) counter.textContent = ('0' + (sIdx + 1)) + ' / 0' + slides.length;
  }
  function startSlides() {
    if (sTimer) clearInterval(sTimer);
    showSlide(0);
    if (reduce || slides.length < 2) return;
    sTimer = setInterval(function () { showSlide(sIdx + 1); }, 2600);
  }
  startSlides();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (sTimer) { clearInterval(sTimer); sTimer = null; } }
    else if (!sTimer) startSlides();
  });

  /* ---------- статистика в фиксированном сайдбаре ---------- */
  var STATS = [
    { big: '1 660', cap: 'вузов и филиалов на карте России' },
    { big: '4 877', cap: 'колледжей и техникумов рядом' },
    { big: '27 941', cap: 'программа в каталоге с фактами 2026' },
    { big: '18 650', cap: 'строк с баллом зачисленных 2026' },
    { big: '547 956', cap: 'уникальных согласий 2026' }
  ];
  var bigEl = document.getElementById('hrBig');
  var capEl = document.getElementById('hrCap');
  var idxEl = document.getElementById('hrIdx');
  var prevBtn = document.getElementById('hrPrev');
  var nextBtn = document.getElementById('hrNext');
  var rIdx = 0, rTimer = null, rSwap = null;
  function renderStat() {
    var s = STATS[rIdx];
    if (bigEl) bigEl.textContent = s.big;
    if (capEl) capEl.textContent = s.cap;
    if (idxEl) idxEl.textContent = (rIdx + 1) + ' / ' + STATS.length;
  }
  function goStat(i) {
    if (reduce) { rIdx = (i + STATS.length) % STATS.length; renderStat(); return; }
    rIdx = (i + STATS.length) % STATS.length;
    if (bigEl) bigEl.style.opacity = '0';
    if (capEl) capEl.style.opacity = '0';
    clearTimeout(rSwap);
    rSwap = setTimeout(function () {
      renderStat();
      if (bigEl) bigEl.style.opacity = '1';
      if (capEl) capEl.style.opacity = '1';
    }, 140);
  }
  if (bigEl) {
    bigEl.style.transition = 'opacity .14s ease';
    capEl.style.transition = 'opacity .14s ease';
  }
  if (prevBtn) prevBtn.addEventListener('click', function () { goStat(rIdx - 1); resetRailTimer(); });
  if (nextBtn) nextBtn.addEventListener('click', function () { goStat(rIdx + 1); resetRailTimer(); });
  function resetRailTimer() {
    if (rTimer) clearInterval(rTimer);
    if (reduce) return;
    rTimer = setInterval(function () { if (past) goStat(rIdx + 1); }, 4200);
  }
  renderStat();
  resetRailTimer();
})();
