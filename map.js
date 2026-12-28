/* 5×5 — карта России на MapLibre GL JS 5.6.0 + OpenFreeMap Positron.
   Стиль Positron скачан и перекрашен под наши цвета: map/positron-light.json и map/positron-dark.json.
   Тема выбирается атрибутом data-map-theme="light|dark" на #map-sec. */
(() => {
  'use strict';

  const root = document.getElementById('map-sec');
  if (!root) return;
  const stage = document.getElementById('ppmapStage');
  const container = document.getElementById('ppmapMap');
  if (!stage || !container) return;

  const loader = document.getElementById('ppmapLoader');
  const tooltip = document.getElementById('ppmapTip');
  const hint = document.getElementById('ppmapHint');
  const selectedBox = document.getElementById('ppmapSelected');
  const selectedName = document.getElementById('ppmapSelName');
  const selectedCity = document.getElementById('ppmapSelCity');
  const selectedTypeText = document.getElementById('ppmapSelTypeText');
  const selectedDot = document.getElementById('ppmapSelDot');
  const selectedClose = document.getElementById('ppmapSelClose');
  const btnIn = document.getElementById('ppmapZoomIn');
  const btnOut = document.getElementById('ppmapZoomOut');
  const btnReset = document.getElementById('ppmapReset');
  const btnFind = document.getElementById('ppmapFindMe');
  const searchInput = document.getElementById('ppmapSearch');
  const searchList = document.getElementById('ppmapSearchList');
  const searchClear = document.getElementById('ppmapSearchClear');
  const searchEmpty = document.getElementById('ppmapSearchEmpty');

  const reduceMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  // «полёт» как на референсе: 1700 мс, curve 1.3
  const FLY = { duration: 1700, curve: 1.3, essential: true };
  const flyOpts = (extra) => Object.assign({}, FLY, reduceMotion.matches ? { duration: 0 } : {}, extra || {});

  const STYLE_LIGHT = '/map/positron-light.json';
  const STYLE_DARK = '/map/positron-dark.json';
  // Россия: Калининград 19° в.д. — Чукотка 187° в.д. (восточнее 180° нормализуем в −173°)
  const RUSSIA = { lonMin: 19, lonMax: 187, latMin: 41, latMax: 82 };

  const PALETTES = {
    light: { vuz: '#ea4335', col: '#5f6368', stroke: '#ffffff', hover: '#202124' },
    dark: { vuz: '#ff5f56', col: '#b3b8be', stroke: '#141414', hover: '#ffffff' }
  };
  let theme = 'light';
  let palette = PALETTES.light;

  let map = null;
  let loaded = false;
  let initialised = false;
  let geojson = null;
  let allPoints = [];
  let selected = null;
  let hover = null;
  let tipPoint = null;
  let userMarker = null;
  let searchIndex = [];
  let searchResults = [];
  let searchActive = -1;

  const keyOf = (p) => p.t + '|' + p.lon + '|' + p.lat + '|' + p.name;

  function setHint(t) { if (hint) hint.textContent = t; }
  function announceMap(t) {
    const live = document.getElementById('ppmapLive');
    if (live) live.textContent = t || '';
  }
  function fail(msg) {
    if (loader) { loader.hidden = false; loader.textContent = msg; }
  }

  /* ---------- данные ---------- */
  function preparePoints(data) {
    allPoints = [];
    const add = (arr, t) => {
      (arr || []).forEach((a) => {
        if (!a || !isFinite(a[0]) || !isFinite(a[1])) return;
        let lon = Number(a[1]);
        if (lon > 180) lon -= 360; // Чукотка за 180° → −173°
        allPoints.push({
          t: t,
          name: a[2] ? String(a[2]) : '—',
          city: a[3] && a[3] !== '-' ? String(a[3]) : '',
          lon: lon,
          lat: Number(a[0])
        });
      });
    };
    add(data.vuz, 0);
    add(data.colleges, 1);
    buildSearchIndex();
    if (searchInput) searchInput.disabled = false;
    geojson = {
      type: 'FeatureCollection',
      features: allPoints.map((p) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
        properties: { name: p.name, city: p.city, t: p.t }
      }))
    };
  }
  function pointFromFeature(f) {
    const c = f.geometry.coordinates;
    const pr = f.properties || {};
    return {
      t: pr.t === 1 ? 1 : 0,
      name: pr.name ? String(pr.name) : '—',
      city: pr.city ? String(pr.city) : '',
      lon: c[0],
      lat: c[1]
    };
  }

  /* ---------- камера «вся Россия» ---------- */
  function russiaCamera() {
    const w = container.clientWidth || stage.clientWidth || 628;
    const h = container.clientHeight || stage.clientHeight || 580;
    const pad = Math.max(14, Math.min(28, w * 0.03));
    const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI / 180) / 2));
    const lonSpan = (RUSSIA.lonMax - RUSSIA.lonMin) * Math.PI / 180;
    const mercTop = merc(RUSSIA.latMax);
    const mercBottom = merc(RUSSIA.latMin);
    const mercSpan = mercTop - mercBottom;
    const worldW = (w - 2 * pad) * 2 * Math.PI / lonSpan;
    const worldH = (h - 2 * pad) * 2 * Math.PI / mercSpan;
    const world = Math.min(worldW, worldH);
    const zoom = Math.log2(world / 512);
    const latCenter = (2 * Math.atan(Math.exp((mercTop + mercBottom) / 2)) - Math.PI / 2) * 180 / Math.PI;
    return { center: [(RUSSIA.lonMin + RUSSIA.lonMax) / 2, latCenter], zoom: zoom };
  }

  /* ---------- инициализация карты ---------- */
  function load() {
    if (initialised) return;
    initialised = true;
    theme = root.getAttribute('data-map-theme') === 'dark' ? 'dark' : 'light';
    palette = PALETTES[theme] || PALETTES.light;
    if (loader) { loader.hidden = false; loader.textContent = 'Загружаю карту…'; }
    if (!window.maplibregl) {
      fail('Не удалось загрузить карту — обнови страницу');
      return;
    }
    fetch('/assets/data/russia-map-points.json')
      .then((r) => { if (!r.ok) throw new Error('points'); return r.json(); })
      .then((data) => { preparePoints(data); initMap(); })
      .catch(() => { fail('Не удалось загрузить карту — обнови страницу'); });
  }

  function initMap() {
    const cam = russiaCamera();
    try {
      map = new maplibregl.Map({
        container: container,
        style: theme === 'dark' ? STYLE_DARK : STYLE_LIGHT,
        center: cam.center,
        zoom: cam.zoom,
        minZoom: 0.3,
        maxZoom: 16,
        attributionControl: false,
        renderWorldCopies: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        fadeDuration: 120
      });
    } catch (err) {
      fail('Не удалось загрузить карту — обнови страницу');
      return;
    }
    map.keyboard.disable();
    if (map.touchZoomRotate && map.touchZoomRotate.disableRotation) map.touchZoomRotate.disableRotation();

    const cv = map.getCanvas();
    cv.setAttribute('aria-hidden', 'true');

    let errorShown = false;
    map.on('error', () => {
      if (!loaded && !errorShown) {
        errorShown = true;
        if (loader) loader.textContent = 'Не удалось загрузить карту — проверь соединение';
      }
    });

    map.on('load', () => {
      addLayers();
      loaded = true;
      if (loader) loader.hidden = true;
      bindMapEvents();
    });
  }

  function addLayers() {
    const layers = (map.getStyle().layers || []);
    const firstSymbol = layers.find((l) => l.type === 'symbol');
    const before = firstSymbol ? firstSymbol.id : undefined;

    map.addSource('pp-points', { type: 'geojson', data: geojson });
    map.addSource('pp-selected', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    });

    const radiusCol = ['interpolate', ['linear'], ['zoom'], 0, 1.7, 1.3, 2.0, 3, 2.6, 5, 3.8, 8, 5.6, 11, 7.5];
    const radiusVuz = ['interpolate', ['linear'], ['zoom'], 0, 2.2, 1.3, 2.7, 3, 3.4, 5, 4.8, 8, 6.8, 11, 9];
    const strokeW = ['interpolate', ['linear'], ['zoom'], 0, 0.8, 5, 1.1, 10, 1.5];

    map.addLayer({
      id: 'pp-colleges', type: 'circle', source: 'pp-points',
      filter: ['==', ['get', 't'], 1],
      paint: {
        'circle-color': palette.col,
        'circle-radius': radiusCol,
        'circle-stroke-color': palette.stroke,
        'circle-stroke-width': strokeW
      }
    }, before);

    map.addLayer({
      id: 'pp-vuz', type: 'circle', source: 'pp-points',
      filter: ['==', ['get', 't'], 0],
      paint: {
        'circle-color': palette.vuz,
        'circle-radius': radiusVuz,
        'circle-stroke-color': palette.stroke,
        'circle-stroke-width': strokeW
      }
    }, before);

    map.addLayer({
      id: 'pp-selected-ring', type: 'circle', source: 'pp-selected',
      paint: {
        'circle-color': 'rgba(0,0,0,0)',
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 0, 6, 1.3, 7, 3, 8.5, 5, 10, 8, 12.5, 11, 15],
        'circle-stroke-color': ['match', ['get', 't'], 0, palette.vuz, palette.col],
        'circle-stroke-width': 2
      }
    }, before);
  }

  /* ---------- поиск ближайшей точки ---------- */
  function findNear(x, y, radius) {
    if (!loaded || !map) return null;
    const R = radius;
    const bbox = [[x - R, y - R], [x + R, y + R]];
    let feats = [];
    try {
      feats = map.queryRenderedFeatures(bbox, { layers: ['pp-colleges', 'pp-vuz'] });
    } catch (err) { return null; }
    if (!feats || !feats.length) return null;
    const limit = (R + 7) * (R + 7);
    let best = null, bestScore = Infinity;
    for (let i = 0; i < feats.length; i++) {
      const p = pointFromFeature(feats[i]);
      const pt = map.project([p.lon, p.lat]);
      const dx = pt.x - x, dy = pt.y - y;
      const d = dx * dx + dy * dy;
      if (d > limit) continue;
      // вузы чуть в приоритете при близком совпадении
      const score = d * (p.t === 0 ? 0.72 : 1);
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  /* ---------- подсказка и выбранная точка ---------- */
  function stagePoint(p) {
    const proj = map.project([p.lon, p.lat]);
    const sr = stage.getBoundingClientRect();
    const cr = container.getBoundingClientRect();
    return { x: proj.x + (cr.left - sr.left), y: proj.y + (cr.top - sr.top) };
  }

  function fillTip(p) {
    if (!tooltip) return;
    tooltip.textContent = '';
    const b = document.createElement('b');
    b.textContent = p.name || '—';
    const sp = document.createElement('span');
    const parts = [];
    if (p.city) parts.push(p.city);
    parts.push(p.t === 0 ? 'вуз' : 'колледж');
    sp.textContent = parts.join(' · ');
    tooltip.appendChild(b);
    tooltip.appendChild(sp);
    tooltip.dataset.key = keyOf(p);
  }

  function placeTip() {
    if (!tooltip || !map) return;
    if (!tipPoint) { tooltip.hidden = true; return; }
    const a = stagePoint(tipPoint);
    const w = stage.clientWidth, h = stage.clientHeight;
    if (a.x < -40 || a.y < -40 || a.x > w + 40 || a.y > h + 40) {
      tooltip.hidden = true;
      return;
    }
    tooltip.hidden = false;
    const tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
    let x = a.x + 14, y = a.y + 14;
    if (x + tw > w - 8) x = a.x - tw - 14;
    if (y + th > h - 8) y = a.y - th - 14;
    x = Math.max(8, Math.min(w - tw - 8, x));
    y = Math.max(8, Math.min(h - th - 8, y));
    tooltip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }

  function refreshTip() {
    const p = hover || selected;
    if (!tipPoint || keyOf(tipPoint) !== (p ? keyOf(p) : '')) {
      tipPoint = p || null;
      if (tipPoint) fillTip(tipPoint);
    }
    if (tooltip && tipPoint && tooltip.dataset.key !== keyOf(tipPoint)) fillTip(tipPoint);
    placeTip();
  }

  function updateSelectedUI(p) {
    if (!selectedBox) return;
    if (!p) { selectedBox.hidden = true; return; }
    selectedBox.hidden = false;
    if (selectedName) selectedName.textContent = p.name || '—';
    if (selectedCity) selectedCity.textContent = (p.city ? p.city + ' · ' : '') + 'Россия';
    if (selectedTypeText) selectedTypeText.textContent = p.t === 0 ? 'Вуз' : 'Колледж';
    if (selectedDot) selectedDot.style.background = p.t === 0 ? '#ea4335' : '#5f6368';
  }

  function updateRing() {
    if (!map) return;
    const src = map.getSource('pp-selected');
    if (!src) return;
    src.setData({
      type: 'FeatureCollection',
      features: selected ? [{
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [selected.lon, selected.lat] },
        properties: { t: selected.t }
      }] : []
    });
  }

  function selectPoint(p, fly) {
    selected = p || null;
    hover = null;
    updateRing();
    updateSelectedUI(selected);
    if (selected && map) {
      if (fly) {
        // «полёт» к точке: 1700 мс, curve 1.3
        map.flyTo(flyOpts({
          center: [selected.lon, selected.lat],
          zoom: Math.max(map.getZoom(), 5.6)
        }));
      }
      announceMap((selected.t === 0 ? 'Вуз: ' : 'Колледж: ') + (selected.name || '') + (selected.city ? ', ' + selected.city : ''));
    } else {
      announceMap('');
    }
    refreshTip();
  }

  function setHover(p) {
    const same = (p && hover && keyOf(p) === keyOf(hover)) || (!p && !hover);
    hover = p || null;
    const cv = map ? map.getCanvas() : null;
    if (cv) cv.style.cursor = hover ? 'pointer' : '';
    stage.classList.toggle('is-pointing', !!hover);
    if (!same) refreshTip();
    else placeTip();
  }

  /* ---------- события карты ---------- */
  function bindMapEvents() {
    let hoverRaf = 0;
    let lastHover = null;

    map.on('mousemove', (e) => {
      if (!loaded) return;
      lastHover = { x: e.point.x, y: e.point.y };
      if (!hoverRaf) {
        hoverRaf = requestAnimationFrame(() => {
          hoverRaf = 0;
          if (!lastHover) return;
          setHover(findNear(lastHover.x, lastHover.y, 10));
        });
      }
    });

    map.on('mouseout', () => {
      lastHover = null;
      setHover(null);
    });

    stage.addEventListener('mouseleave', () => {
      lastHover = null;
      setHover(null);
    });

    map.on('click', (e) => {
      if (!loaded) return;
      const p = findNear(e.point.x, e.point.y, 12);
      if (p) selectPoint(p, true);
      try { container.focus({ preventScroll: true }); } catch (err) { container.focus(); }
    });

    map.on('dragstart', () => {
      lastHover = null;
      setHover(null);
    });

    map.on('move', () => { placeTip(); });

    if (selectedClose) selectedClose.addEventListener('click', () => { selectPoint(null, false); });

    if (btnIn) btnIn.addEventListener('click', () => {
      if (!loaded) return;
      map.zoomIn({ duration: reduceMotion.matches ? 0 : 300, essential: true });
    });
    if (btnOut) btnOut.addEventListener('click', () => {
      if (!loaded) return;
      map.zoomOut({ duration: reduceMotion.matches ? 0 : 300, essential: true });
    });
    if (btnReset) btnReset.addEventListener('click', () => {
      if (!loaded) return;
      resetRussia(true);
    });

    if (btnFind) btnFind.addEventListener('click', () => {
      if (!loaded) return;
      if (!navigator.geolocation) {
        setHint('Геолокация не поддерживается этим браузером.');
        return;
      }
      setHint('Определяю местоположение…');
      navigator.geolocation.getCurrentPosition((pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const lonR = lon < 0 ? lon + 360 : lon;
        if (lonR < 15 || lonR > 195 || lat < 35 || lat > 85) {
          setHint('Ты вне карты России — показана вся страна.');
          resetRussia(true);
          return;
        }
        if (!userMarker) {
          const el = document.createElement('div');
          el.className = 'ppmap__me';
          el.setAttribute('aria-hidden', 'true');
          userMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([lon, lat])
            .addTo(map);
        } else {
          userMarker.setLngLat([lon, lat]);
        }
        map.flyTo(flyOpts({ center: [lon, lat], zoom: Math.max(map.getZoom(), 10) }));
        setHint('Твоя точка — синяя метка на карте.');
      }, () => {
        setHint('Не удалось определить местоположение — разреши доступ к геолокации.');
      }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
    });

    // клавиатура: стрелки — панорама, +/− — масштаб, Home — вся Россия, Enter — ближайшая точка
    container.addEventListener('keydown', (e) => {
      if (!loaded) return;
      const step = 90;
      let handled = true;
      if (e.key === 'ArrowLeft') map.panBy([-step, 0], { duration: 180 });
      else if (e.key === 'ArrowRight') map.panBy([step, 0], { duration: 180 });
      else if (e.key === 'ArrowUp') map.panBy([0, -step], { duration: 180 });
      else if (e.key === 'ArrowDown') map.panBy([0, step], { duration: 180 });
      else if (e.key === '+' || e.key === '=' || e.key === 'Add') map.zoomIn({ duration: 220, essential: true });
      else if (e.key === '-' || e.key === '_' || e.key === 'Subtract') map.zoomOut({ duration: 220, essential: true });
      else if (e.key === 'Home' || e.key === '0') { resetRussia(true); setHint('Показана вся Россия.'); }
      else if (e.key === 'Enter' || e.key === ' ') { selectNearest(); }
      else handled = false;
      if (handled) { e.preventDefault(); e.stopPropagation(); }
    });
  }

  function resetRussia(animate) {
    if (!loaded) return;
    const cam = russiaCamera();
    if (animate) {
      map.flyTo(flyOpts({ center: cam.center, zoom: cam.zoom }));
    } else {
      map.jumpTo(cam);
    }
  }

  function selectNearest() {
    if (!loaded) return;
    const w = container.clientWidth || stage.clientWidth;
    const h = container.clientHeight || stage.clientHeight;
    const cx = w / 2, cy = h / 2;
    let best = null, bestD = Infinity;
    for (let i = 0; i < allPoints.length; i++) {
      const p = allPoints[i];
      const pt = map.project([p.lon, p.lat]);
      if (pt.x < -20 || pt.y < -20 || pt.x > w + 20 || pt.y > h + 20) continue;
      const dx = pt.x - cx, dy = pt.y - cy;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && bestD <= 180 * 180) {
      selectPoint(best, true);
    } else {
      setHint('Рядом с центром карты нет точки — двигай карту стрелками или приблизь.');
      announceMap('Рядом с центром карты нет точки');
    }
  }

  /* ---------- поиск по карте ---------- */
  const TRANSLIT = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
  function normSearch(v) {
    return String(v || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
  }
  function translitSearch(v) {
    let out = '';
    const src = String(v || '').toLowerCase();
    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      out += (TRANSLIT[ch] !== undefined ? TRANSLIT[ch] : ch);
    }
    return normSearch(out);
  }
  const SEARCH_ALIASES = { 'Колледж Архитектуры, Дизайна и Реинжиниринга № 26': '26 КАДР КАДР 26' };
  function buildSearchIndex() {
    searchIndex = [];
    for (let i = 0; i < allPoints.length; i++) {
      const p = allPoints[i];
      searchIndex.push({
        p: p,
        n: normSearch(p.name) + (SEARCH_ALIASES[p.name] ? ' ' + normSearch(SEARCH_ALIASES[p.name]) + ' ' + translitSearch(SEARCH_ALIASES[p.name]) : ''),
        c: normSearch(p.city),
        nl: translitSearch(p.name),
        cl: translitSearch(p.city),
        tn: p.t === 0 ? 'вуз вузы институт университет академия' : 'колледж колледжи техникум училище спо'
      });
    }
  }
  function scoreSearchItem(it, tokens, q) {
    const hay = it.n + ' ' + it.c + ' ' + it.nl + ' ' + it.cl + ' ' + it.tn;
    for (let i = 0; i < tokens.length; i++) {
      if (hay.indexOf(tokens[i]) === -1) return 0;
    }
    let score = 1;
    if (it.n === q) score += 120;
    else if (it.nl === q) score += 110;
    else if (it.n.indexOf(q) === 0 || it.nl.indexOf(q) === 0) score += 70;
    else if ((' ' + it.n).indexOf(' ' + q) !== -1) score += 55;
    else if (it.n.indexOf(q) !== -1) score += 30;
    if (it.c === q || it.cl === q) score += 25;
    else if (it.c.indexOf(q) === 0 || it.cl.indexOf(q) === 0) score += 18;
    if (it.p.t === 0) score += 2;
    score -= Math.min(20, it.p.name.length / 14);
    return score;
  }
  function doSearch() {
    if (!searchInput || !searchList) return;
    const raw = searchInput.value.trim();
    if (searchClear) searchClear.hidden = !raw;
    if (!raw) { hideSearch(true); return; }
    const q = normSearch(raw);
    const tokens = q.split(' ').filter(Boolean);
    if (!tokens.length) { hideSearch(true); return; }
    const scored = [];
    for (let i = 0; i < searchIndex.length; i++) {
      const sc = scoreSearchItem(searchIndex[i], tokens, q);
      if (sc > 0) scored.push([sc, searchIndex[i].p]);
    }
    scored.sort((a, b) => (b[0] - a[0]) || (a[1].name.length - b[1].name.length) || a[1].name.localeCompare(b[1].name, 'ru'));
    searchResults = scored.slice(0, 8).map((x) => x[1]);
    renderSearchResults();
  }
  function renderSearchResults() {
    if (!searchList) return;
    searchList.textContent = '';
    searchActive = -1;
    if (searchEmpty) searchEmpty.hidden = searchResults.length > 0 || !searchInput.value.trim();
    if (!searchResults.length) {
      searchList.hidden = true;
      searchInput.setAttribute('aria-expanded', 'false');
      return;
    }
    searchResults.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = 'ppmap__sug';
      li.id = 'ppmapSug' + idx;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ppmap__sugbtn';
      btn.tabIndex = -1;
      const dot = document.createElement('span');
      dot.className = 'ppmap__sugdot ' + (p.t === 0 ? 'ppmap__sugdot--vuz' : 'ppmap__sugdot--col');
      dot.setAttribute('aria-hidden', 'true');
      const nm = document.createElement('span');
      nm.className = 'ppmap__sugname';
      nm.textContent = p.name;
      const meta = document.createElement('span');
      meta.className = 'ppmap__sugmeta';
      meta.textContent = (p.city ? p.city + ' · ' : '') + (p.t === 0 ? 'вуз' : 'колледж');
      btn.appendChild(dot); btn.appendChild(nm); btn.appendChild(meta);
      li.appendChild(btn);
      li.addEventListener('mouseenter', () => { setSearchActive(idx, true); });
      btn.addEventListener('click', (ev) => { ev.preventDefault(); chooseSearchResult(idx); });
      searchList.appendChild(li);
    });
    searchList.hidden = false;
    searchInput.setAttribute('aria-expanded', 'true');
  }
  function setSearchActive(idx, preview) {
    if (!searchResults.length) return;
    idx = (idx + searchResults.length) % searchResults.length;
    searchActive = idx;
    const items = searchList ? searchList.querySelectorAll('.ppmap__sug') : [];
    for (let i = 0; i < items.length; i++) items[i].setAttribute('aria-selected', i === idx ? 'true' : 'false');
    if (searchInput) searchInput.setAttribute('aria-activedescendant', 'ppmapSug' + idx);
    const el = items[idx];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    if (preview && map && loaded && searchResults[idx]) {
      const p = searchResults[idx];
      map.flyTo(flyOpts({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 9.5) }));
    }
  }
  function chooseSearchResult(idx) {
    const p = searchResults[idx];
    if (!p || !map || !loaded) return;
    selectPoint(p, false);
    map.flyTo(flyOpts({ center: [p.lon, p.lat], zoom: Math.max(map.getZoom(), 10.5) }));
    if (searchInput) searchInput.value = p.name;
    hideSearch(true);
    setHint('Нашли: ' + p.name + (p.city ? ' — ' + p.city : '') + '. Точка выделена на карте.');
    if (window.innerWidth < 760 && container.scrollIntoView) {
      try { container.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' }); } catch (err) { container.scrollIntoView(); }
    }
  }
  function hideSearch(keepValue) {
    if (searchList) searchList.hidden = true;
    if (searchEmpty) searchEmpty.hidden = true;
    if (searchInput) {
      searchInput.setAttribute('aria-expanded', 'false');
      searchInput.removeAttribute('aria-activedescendant');
    }
    searchActive = -1;
    if (!keepValue && searchInput) searchInput.value = '';
    if (searchClear) searchClear.hidden = !searchInput || !searchInput.value;
  }
  function bindSearch() {
    if (!searchInput || !searchList) return;
    searchInput.addEventListener('input', doSearch);
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (searchResults.length) setSearchActive(searchActive + 1, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (searchResults.length) setSearchActive(searchActive - 1, true);
      } else if (e.key === 'Enter') {
        if (searchResults.length) {
          e.preventDefault();
          chooseSearchResult(searchActive >= 0 ? searchActive : 0);
        }
      } else if (e.key === 'Escape') {
        if (!searchList.hidden) { e.preventDefault(); hideSearch(true); }
        else { hideSearch(false); }
      }
    });
    searchInput.addEventListener('focus', () => { if (searchInput.value.trim()) doSearch(); });
    if (searchClear) searchClear.addEventListener('click', () => { hideSearch(false); searchInput.focus(); });
    document.addEventListener('click', (e) => {
      const box = document.getElementById('ppmapSearchBox');
      if (box && !box.contains(e.target) && !searchList.hidden) hideSearch(true);
    });
  }

  bindSearch();

  /* ---------- ленивая загрузка ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { io.disconnect(); load(); break; }
      }
    }, { rootMargin: '600px 0px' });
    io.observe(root);
  } else {
    load();
  }
})();
