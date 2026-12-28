/* 5×5 · preview based on baseline.agency design language */
(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- fixed chrome: theme, scrolled state, clock ---------- */
  const chrome = $("#chrome");
  const sections = $$("[data-theme]").filter((el) => el !== document.body);
  const footer = $("#footer");
  const clockEl = $("#clock");
  let ticking = false;
  const sectionBg = new WeakMap();
  function bgOf(s) {
    let c = sectionBg.get(s);
    if (c === undefined) { c = getComputedStyle(s).backgroundColor || ""; sectionBg.set(s, c); }
    return c;
  }

  function updateChrome() {
    ticking = false;
    const y = window.scrollY || 0;
    let probe = 92;
    if (!document.body.classList.contains("is-inner")) {
      const ctasEl = document.querySelector(".chrome__ctas");
      if (ctasEl) {
        const cr = ctasEl.getBoundingClientRect();
        if (cr.height > 0 && cr.top > 92) probe = Math.round(cr.top) + 2;
      }
    }
    let theme = "light", bg = "", heroBg = "";
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) {
        const isHero = s.id === "top" || s.classList.contains("hero");
        const c = bgOf(s);
        const usable = c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent";
        if (isHero) { if (usable) heroBg = c; continue; }
        theme = s.dataset.theme || "light";
        if (usable) bg = c;
        break;
      }
    }
    if (!bg && heroBg) bg = heroBg;
    if (!bg) bg = theme === "dark" ? "#131313" : "#f4f4f2";
    chrome.style.setProperty("--chrome-bg", bg);
    chrome.classList.toggle("is-dark", theme === "dark");
    chrome.classList.toggle("is-scrolled", y > 80);
    if (footer) {
      const fTop = footer.getBoundingClientRect().top;
      chrome.classList.toggle("is-footer", fTop <= 96 && y > 0);
    }
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(updateChrome); }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updateChrome();

  function tickClock() {
    if (!clockEl) return;
    try {
      const now = new Date();
      const time = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Moscow" }).format(now);
      const date = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" }).format(now);
      clockEl.textContent = `Москва, Россия, ${time}\n${date.charAt(0).toUpperCase() + date.slice(1)} (GMT +03)`;
    } catch {
      clockEl.textContent = "Москва, Россия";
    }
  }
  tickClock();
  window.setInterval(tickClock, 1000);

  /* ---------- mobile drawer ---------- */
  const menuBtn = $("#menuBtn");
  const drawer = $("#drawer");
  function setMenu(open) {
    if (!drawer || !menuBtn) return;
    drawer.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    document.body.classList.toggle("menu-open", open);
    if (open) chrome.classList.add("is-dark");
    else { updateChrome(); const first = drawer.querySelector("a"); if (first) first.blur(); }
    if (open) { const first = drawer.querySelector("a"); if (first) first.focus({ preventScroll: true }); }
  }
  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", () => setMenu(drawer.hidden));
    drawer.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !drawer.hidden) { setMenu(false); menuBtn.focus(); } });
    window.addEventListener("resize", () => { if (window.innerWidth > 900 && !drawer.hidden) setMenu(false); });
  }

  /* ---------- reveal on scroll ---------- */
  const reveals = $$(".reveal");
  if (reduce.matches || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  }

  /* ---------- dark story manifest: highlight current line ---------- */
  const manifestLines = $$("#manifest p");
  if (manifestLines.length) {
    let raf = false;
    const updateManifest = () => {
      raf = false;
      const line = window.innerHeight * 0.68;
      let idx = 0;
      manifestLines.forEach((p, i) => { if (p.getBoundingClientRect().top < line) idx = i; });
      manifestLines.forEach((p, i) => p.classList.toggle("is-on", i === idx));
    };
    window.addEventListener("scroll", () => { if (!raf) { raf = true; requestAnimationFrame(updateManifest); } }, { passive: true });
    window.addEventListener("resize", updateManifest);
    updateManifest();
  }

  /* ---------- FAQ category tabs ---------- */
  const tabs = $$(".faq__tabs button[data-filter]");
  const faqItems = $$(".faq-item");
  const faqStatus = $("#faqStatus");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const filter = tab.dataset.filter;
      tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      let shown = 0;
      faqItems.forEach((item) => {
        const show = filter === "all" || item.dataset.cat === filter;
        item.hidden = !show;
        if (show) shown++;
      });
      if (faqStatus) faqStatus.textContent = `Показано вопросов: ${shown}`;
    });
  });

  /* ---------- hero subtle scroll-out ---------- */
  const heroInner = $("#heroInner");
  if (heroInner && !reduce.matches) {
    let raf = false;
    const updateHero = () => {
      raf = false;
      const y = window.scrollY || 0;
      const h = window.innerHeight || 1;
      const p = clamp(y / h, 0, 1);
      heroInner.style.transform = `translate3d(0,${(-p * 42).toFixed(1)}px,0)`;
      heroInner.style.opacity = String(1 - p * 0.5);
    };
    window.addEventListener("scroll", () => { if (!raf) { raf = true; requestAnimationFrame(updateHero); } }, { passive: true });
    updateHero();
  }

  /* ---------- standout scrollytelling ---------- */
  const standout = $("#standout");
  const standoutSticky = standout && $(".standout__sticky", standout);
  const canvas = $("#asciiField");
  let standoutP = 0;
  let standoutVisible = false;
  const glyphs = "5×5001101×·+".split("");
  let ctx = null, cols = 0, rows = 0, dpr = 1, W = 0, H = 0, lastFrame = 0, fieldRaf = 0;

  function sizeCanvas() {
    if (!canvas || !standoutSticky) return;
    const r = standoutSticky.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cell = W < 700 ? 22 : 26;
    cols = Math.ceil(W / cell) + 1;
    rows = Math.ceil(H / cell) + 1;
    canvas._cell = cell;
  }
  function drawField(t) {
    if (!ctx || !canvas) return;
    const cell = canvas._cell || 26;
    ctx.clearRect(0, 0, W, H);
    ctx.font = `${W < 700 ? 10 : 11}px "JetBrains Mono","SF Mono",monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const cx = cols / 2, cy = rows / 2;
    const time = t * 0.00035;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const dx = i - cx, dy = j - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const wave = Math.sin(dist * 0.42 - time * 2.2) * 0.5 + 0.5;
        const beam = Math.max(0, 1 - Math.abs(dy * 0.9 + Math.sin(i * 0.22 + time) * 2) / 6);
        const a = 0.07 + wave * 0.16 + beam * 0.3 + standoutP * 0.18;
        const idx = (i * 3 + j * 5 + Math.floor(Math.abs(Math.sin(dist * 0.31 + time)) * 4)) % glyphs.length;
        ctx.fillStyle = `rgba(${idx % 4 === 0 ? "126,149,255" : "255,255,255"},${clamp(a, 0.05, 0.72).toFixed(3)})`;
        ctx.fillText(glyphs[idx], i * cell + cell / 2, j * cell + cell / 2);
      }
    }
  }
  function frame(now) {
    fieldRaf = 0;
    if (!standoutVisible || !ctx) return;
    if (now - lastFrame > 42) { lastFrame = now; drawField(now); }
    if (!reduce.matches && standoutVisible) fieldRaf = requestAnimationFrame(frame);
  }
  function updateStandout() {
    if (!standout || !standoutSticky) return;
    const r = standout.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    const total = r.height - vh;
    standoutP = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
    standoutSticky.style.setProperty("--p", standoutP.toFixed(4));
    if (reduce.matches && ctx) drawField(0);
  }
  if (standout && standoutSticky) {
    sizeCanvas();
    updateStandout();
    if ("IntersectionObserver" in window) {
      const sio = new IntersectionObserver((entries) => {
        standoutVisible = entries[0].isIntersecting;
        if (standoutVisible && !fieldRaf) fieldRaf = requestAnimationFrame(frame);
      }, { rootMargin: "10% 0px" });
      sio.observe(standout);
    } else { standoutVisible = true; fieldRaf = requestAnimationFrame(frame); }
    window.addEventListener("scroll", () => { updateStandout(); }, { passive: true });
    window.addEventListener("resize", () => { sizeCanvas(); updateStandout(); if (reduce.matches && ctx) drawField(0); });
  }
})();

/* ---------- custom cursor-dot (как на baseline.agency) ---------- */
(() => {
  if (!window.matchMedia("(pointer:fine)").matches || !window.matchMedia("(hover:hover)").matches) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.createElement("div");
  root.className = "ppcur";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = '<div class="ppcur__dot">' +
    '<span class="ppcur__ic ppcur__ic--arrow"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg></span>' +
    '<span class="ppcur__ic ppcur__ic--details">details</span>' +
    '</div>';
  document.body.appendChild(root);
  document.documentElement.classList.add("pp-cursor");

  const arrow = root.querySelector(".ppcur__ic--arrow");
  const details = root.querySelector(".ppcur__ic--details");
  let shown = false;

  function place(x, y) {
    root.style.transform = "translate3d(" + x + "px," + y + "px,0)";
  }
  function onMove(e) {
    place(e.clientX, e.clientY);
    if (!shown) { shown = true; root.classList.add("is-on"); }
  }
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerdown", () => root.classList.add("is-down"));
  document.addEventListener("pointerup", () => root.classList.remove("is-down"));
  document.documentElement.addEventListener("pointerleave", () => root.classList.remove("is-on"));
  document.documentElement.addEventListener("pointerenter", () => { if (shown) root.classList.add("is-on"); });

  const HOVER_SEL = 'a,button,summary,[role="button"],label,select,.btn,.chip,.tag,.faq-item summary,.faq__tabs button,.aud-card,.source-tile';
  document.addEventListener("pointerover", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const hit = t.closest(HOVER_SEL);
    const det = t.closest("details > summary, summary");
    root.classList.toggle("is-hover", !!hit);
    arrow.style.opacity = hit && !det ? "1" : "0";
    details.style.opacity = det ? "1" : "0";
  }, { passive: true });
  document.addEventListener("pointerout", (e) => {
    if (e.relatedTarget) return;
    root.classList.remove("is-hover");
    arrow.style.opacity = "0";
    details.style.opacity = "0";
  }, { passive: true });
})();
