/* 5×5 — интерактивная карта России: институты (вузы) и колледжи.
   Canvas 2D, Web Mercator, pan / wheel zoom / pinch zoom / кнопки +/− / «Найти меня». */
(function () {
  'use strict';
  var root = document.getElementById('ppmap');
  if (!root) return;

  var stage = document.getElementById('ppmapStage');
  var canvas = document.getElementById('ppmapCanvas');
  var loader = document.getElementById('ppmapLoader');
  var tooltip = document.getElementById('ppmapTip');
  var hint = document.getElementById('ppmapHint');
  var selectedBox = document.getElementById('ppmapSelected');
  var selectedName = document.getElementById('ppmapSelName');
  var selectedCity = document.getElementById('ppmapSelCity');
  var selectedTypeText = document.getElementById('ppmapSelTypeText');
  var selectedDot = document.getElementById('ppmapSelDot');
  var selectedClose = document.getElementById('ppmapSelClose');
  var vuzCountEl = document.getElementById('ppmapVuzCount');
  var colCountEl = document.getElementById('ppmapColCount');
  var btnIn = document.getElementById('ppmapZoomIn');
  var btnOut = document.getElementById('ppmapZoomOut');
  var btnReset = document.getElementById('ppmapReset');
  var btnFind = document.getElementById('ppmapFindMe');
  if (!stage || !canvas) return;
  var ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var TAU = Math.PI * 2;
  var loaded = false;
  var geo = null;
  var data = null;
  var projNeighbors = [];
  var projRegions = [];
  var bounds = null;
  var markers = [];       // все точки: {x,y,type,name,city}
  var vuzMarkers = [];
  var colMarkers = [];
  var cityLabels = [
    { n: 'Москва', lat: 55.7558, lon: 37.6173, p: 0 },
    { n: 'Санкт-Петербург', lat: 59.9343, lon: 30.3351, p: 0 },
    { n: 'Новосибирск', lat: 55.0084, lon: 82.9357, p: 1 },
    { n: 'Екатеринбург', lat: 56.8389, lon: 60.6057, p: 1 },
    { n: 'Казань', lat: 55.7963, lon: 49.1088, p: 1 },
    { n: 'Нижний Новгород', lat: 56.3269, lon: 44.0059, p: 1 },
    { n: 'Самара', lat: 53.1959, lon: 50.1002, p: 1 },
    { n: 'Ростов-на-Дону', lat: 47.2357, lon: 39.7015, p: 2 },
    { n: 'Краснодар', lat: 45.0355, lon: 38.9753, p: 2 },
    { n: 'Владивосток', lat: 43.1155, lon: 131.8855, p: 2 },
    { n: 'Хабаровск', lat: 48.4827, lon: 135.0838, p: 2 },
    { n: 'Иркутск', lat: 52.2870, lon: 104.3050, p: 2 },
    { n: 'Красноярск', lat: 56.0153, lon: 92.8932, p: 2 },
    { n: 'Омск', lat: 54.9885, lon: 73.3242, p: 2 },
    { n: 'Челябинск', lat: 55.1644, lon: 61.4368, p: 2 },
    { n: 'Уфа', lat: 54.7388, lon: 55.9721, p: 2 },
    { n: 'Пермь', lat: 58.0105, lon: 56.2502, p: 2 },
    { n: 'Воронеж', lat: 51.6720, lon: 39.1843, p: 2 },
    { n: 'Волгоград', lat: 48.7080, lon: 44.5133, p: 2 },
    { n: 'Саратов', lat: 51.5336, lon: 46.0343, p: 2 },
    { n: 'Тюмень', lat: 57.1522, lon: 65.5272, p: 2 },
    { n: 'Томск', lat: 56.4846, lon: 84.9482, p: 2 },
    { n: 'Магадан', lat: 59.5638, lon: 150.8035, p: 3 },
    { n: 'Якутск', lat: 62.0281, lon: 129.7326, p: 3 },
    { n: 'Мурманск', lat: 68.9585, lon: 33.0827, p: 3 },
    { n: 'Калининград', lat: 54.7104, lon: 20.4522, p: 3 },
    { n: 'Сочи', lat: 43.5855, lon: 39.7231, p: 3 }
  ];

  var view = {
    k: 1, tx: 0, ty: 0,
    fitK: 1, fitTx: 0, fitTy: 0,
    selected: null, hover: null, userLoc: null, ready: false
  };
  var dragged = false;
  var pointers = new Map();
  var drag = null;
  var pinch = null;
  var drawRaf = 0;
  var hoverRaf = 0;
  var lastPointer = null;
  var initialised = false;

  /* ---------- проекция (Web Mercator) ---------- */
  function mercY(lat) {
    var la = Math.max(-85, Math.min(85, lat)) * Math.PI / 180;
    return Math.log(Math.tan(Math.PI / 4 + la / 2));
  }
  function projectLonLat(lon, lat) {
    return [lon * Math.PI / 180, -mercY(lat)];
  }

  /* ---------- загрузка данных ---------- */
  function load() {
    if (loaded || initialised) return;
    initialised = true;
    if (loader) { loader.hidden = false; loader.textContent = 'Загружаю карту…'; }
    Promise.all([
      fetch('assets/data/russia-map-geo.json').then(function (r) { if (!r.ok) throw new Error('geo'); return r.json(); }),
      fetch('assets/data/russia-map-points.json').then(function (r) { if (!r.ok) throw new Error('points'); return r.json(); })
    ]).then(function (res) {
      geo = res[0]; data = res[1];
      prepare();
      loaded = true;
      if (loader) loader.hidden = true;
      if (vuzCountEl) vuzCountEl.textContent = fmt(data.vuz.length);
      if (colCountEl) colCountEl.textContent = fmt(data.colleges.length);
      resize(true);
    }).catch(function () {
      if (loader) { loader.hidden = false; loader.textContent = 'Не удалось загрузить карту — обнови страницу'; }
    });
  }

  function fmt(n) { try { return new Intl.NumberFormat('ru-RU').format(n); } catch (e) { return String(n); } }

  function prepare() {
    // фон-соседи и регионы России
    projNeighbors = (geo.neighbors || []).map(function (rings) {
      return rings.map(function (ring) {
        return ring.map(function (p) { return projectLonLat(p[0], p[1]); });
      });
    });
    projRegions = (geo.regions || []).map(function (r) {
      return {
        name: r.name,
        rings: r.rings.map(function (ring) {
          return ring.map(function (p) { return projectLonLat(p[0], p[1]); });
        })
      };
    });
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    projRegions.forEach(function (r) {
      r.rings.forEach(function (ring) {
        for (var i = 0; i < ring.length; i++) {
          var x = ring[i][0], y = ring[i][1];
          if (x < minx) minx = x; if (x > maxx) maxx = x;
          if (y < miny) miny = y; if (y > maxy) maxy = y;
        }
      });
    });
    bounds = { minx: minx, miny: miny, maxx: maxx, maxy: maxy };

    // точки: [lat, lon, name, city, ...]
    vuzMarkers = [];
    colMarkers = [];
    markers = [];
    (data.vuz || []).forEach(function (a) {
      var pr = projectLonLat(a[1], a[0]);
      var m = { x: pr[0], y: pr[1], type: 0, name: a[2], city: a[3] || '' };
      vuzMarkers.push(m); markers.push(m);
    });
    (data.colleges || []).forEach(function (a) {
      var pr = projectLonLat(a[1], a[0]);
      var m = { x: pr[0], y: pr[1], type: 1, name: a[2], city: a[3] || '' };
      colMarkers.push(m); markers.push(m);
    });
    vuzMarkers.forEach(function (m) {
      if (m.x < minx) minx = m.x; if (m.x > maxx) maxx = m.x;
      if (m.y < miny) miny = m.y; if (m.y > maxy) maxy = m.y;
    });
    var fullBounds = { minx: minx, miny: miny, maxx: maxx, maxy: maxy };
    // стартовый вид — по обжитой части России (без высокоширотных арктических островов),
    // чтобы в кадре не было пустого океана; зумом можно отдалиться до полной границы.
    var cutY = -mercY(72.5);
    bounds = {
      minx: fullBounds.minx, maxx: fullBounds.maxx,
      miny: Math.max(fullBounds.miny, cutY), maxy: fullBounds.maxy
    };
    root._fullBounds = fullBounds;
    cityLabels.forEach(function (c) {
      var pr = projectLonLat(c.lon, c.lat);
      c.x = pr[0]; c.y = pr[1];
    });

  }

  /* ---------- размеры и масштаб ---------- */
  function stageSize() {
    var r = stage.getBoundingClientRect();
    return { w: Math.max(1, Math.round(r.width)), h: Math.max(1, Math.round(r.height)) };
  }
  function computeFit(w, h) {
    var padX = Math.min(34, Math.max(12, w * 0.028));
    var padY = Math.min(26, Math.max(10, h * 0.03));
    var bw = bounds.maxx - bounds.minx, bh = bounds.maxy - bounds.miny;
    var k = Math.min((w - padX * 2) / bw, (h - padY * 2) / bh);
    var tx = (w - (bounds.minx + bounds.maxx) * k) / 2;
    var ty = (h - (bounds.miny + bounds.maxy) * k) / 2;
    view.fitK = k; view.fitTx = tx; view.fitTy = ty;
  }
  function fullFitK(w, h) {
    var fb = root._fullBounds;
    if (!fb) return view.fitK;
    var padX = Math.min(34, Math.max(12, w * 0.028));
    var padY = Math.min(26, Math.max(10, h * 0.03));
    var bw = fb.maxx - fb.minx, bh = fb.maxy - fb.miny;
    return Math.min((w - padX * 2) / bw, (h - padY * 2) / bh);
  }
  function clampK(k) {
    var s = stageSize();
    var minK = Math.min(fullFitK(s.w, s.h), view.fitK);
    return Math.max(minK, Math.min(view.fitK * 50, k));
  }
  function clampPan() {
    var fb = root._fullBounds;
    if (!fb) return;
    var s = stageSize(), W = s.w, H = s.h;
    var minVis = Math.min(110, Math.max(60, W * 0.16));
    var left = fb.minx * view.k + view.tx;
    var right = fb.maxx * view.k + view.tx;
    var top = fb.miny * view.k + view.ty;
    var bottom = fb.maxy * view.k + view.ty;
    if (right < minVis) view.tx += minVis - right;
    if (left > W - minVis) view.tx -= left - (W - minVis);
    if (bottom < minVis) view.ty += minVis - bottom;
    if (top > H - minVis) view.ty -= top - (H - minVis);
  }
  function resetView(redraw) {
    if (!bounds) return;
    var s = stageSize();
    computeFit(s.w, s.h);
    view.k = view.fitK; view.tx = view.fitTx; view.ty = view.fitTy;
    hideTip();
    if (redraw !== false) scheduleDraw();
  }
  function resize(refit) {
    if (!loaded) return;
    var s = stageSize();
    canvas.width = Math.max(1, Math.round(s.w * DPR));
    canvas.height = Math.max(1, Math.round(s.h * DPR));
    if (!view.ready || refit) {
      resetView(false);
      view.ready = true;
    } else {
      // сохраняем текущий центр и относительный зум
      var oldFitK = view.fitK || 1;
      var center = worldCenterAt(s.w / 2, s.h / 2);
      var relZoom = view.k / oldFitK;
      computeFit(s.w, s.h);
      view.k = clampK(view.fitK * relZoom);
      view.tx = s.w / 2 - center.x * view.k;
      view.ty = s.h / 2 - center.y * view.k;
      clampPan();
    }
    scheduleDraw();
  }
  function worldCenterAt(sx, sy) {
    return { x: (sx - view.tx) / view.k, y: (sy - view.ty) / view.k };
  }

  /* ---------- отрисовка ---------- */
  function scheduleDraw() {
    if (drawRaf) return;
    drawRaf = requestAnimationFrame(function () { drawRaf = 0; draw(); });
  }
  function draw() {
    if (!loaded || !bounds) return;
    var s = stageSize(), W = s.w, H = s.h;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#e8eaed';
    ctx.fillRect(0, 0, W, H);

    // соседние страны
    ctx.save();
    ctx.setTransform(DPR * view.k, 0, 0, DPR * view.k, DPR * view.tx, DPR * view.ty);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = '#f5f6f7';
    ctx.strokeStyle = '#d4d8dc';
    ctx.lineWidth = 0.75 / view.k;
    ctx.beginPath();
    for (var i = 0; i < projNeighbors.length; i++) {
      var rings = projNeighbors[i];
      for (var j = 0; j < rings.length; j++) addRingPath(rings[j]);
    }
    ctx.fill();
    ctx.stroke();

    // Россия: регионы
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#c5c9ce';
    ctx.lineWidth = 0.9 / view.k;
    ctx.beginPath();
    for (var r = 0; r < projRegions.length; r++) {
      var rr = projRegions[r].rings;
      for (var q = 0; q < rr.length; q++) addRingPath(rr[q]);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawMarkers(W, H);
    drawLabels(W, H);
    drawUserLocation(W, H);
    drawSelection(W, H);
  }
  function addRingPath(ring) {
    if (!ring || !ring.length) return;
    ctx.moveTo(ring[0][0], ring[0][1]);
    for (var i = 1; i < ring.length; i++) ctx.lineTo(ring[i][0], ring[i][1]);
    ctx.closePath();
  }
  function drawMarkers(W, H) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var k = view.k, tx = view.tx, ty = view.ty;
    // колледжи
    ctx.fillStyle = '#5f6368';
    ctx.beginPath();
    var rCol = 2.0, rVuz = 2.75;
    var zoomBoost = Math.min(1.35, Math.max(1, Math.pow(k / view.fitK, 0.18)));
    rCol *= zoomBoost; rVuz *= zoomBoost;
    for (var i = 0; i < colMarkers.length; i++) {
      var p = colMarkers[i];
      var sx = p.x * k + tx, sy = p.y * k + ty;
      if (sx < -4 || sy < -4 || sx > W + 4 || sy > H + 4) continue;
      ctx.moveTo(sx + rCol, sy);
      ctx.arc(sx, sy, rCol, 0, TAU);
    }
    ctx.fill();
    // вузы
    ctx.fillStyle = '#ea4335';
    ctx.beginPath();
    for (var j = 0; j < vuzMarkers.length; j++) {
      var v = vuzMarkers[j];
      var vx = v.x * k + tx, vy = v.y * k + ty;
      if (vx < -4 || vy < -4 || vx > W + 4 || vy > H + 4) continue;
      ctx.moveTo(vx + rVuz, vy);
      ctx.arc(vx, vy, rVuz, 0, TAU);
    }
    ctx.fill();
  }
  function drawLabels(W, H) {
    var k = view.k, tx = view.tx, ty = view.ty;
    var zoomF = k / view.fitK;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    var FONT = '500 12.5px "Google Sans", Arial, Helvetica, sans-serif';
    ctx.font = FONT;
    var padX = 6, boxH = 19, gap = 7;

    // экранные координаты всех точек — чтобы подпись не ложилась на маркеры
    var pts = [];
    var all = [vuzMarkers, colMarkers];
    for (var a = 0; a < 2; a++) {
      var list = all[a];
      for (var m = 0; m < list.length; m++) {
        var px = list[m].x * k + tx, py = list[m].y * k + ty;
        if (px < -10 || py < -10 || px > W + 10 || py > H + 10) continue;
        pts.push([px, py]);
      }
    }
    function hitsMarker(x, y, w, h) {
      var n = 0;
      for (var q = 0; q < pts.length; q++) {
        var mx = pts[q][0], my = pts[q][1];
        if (mx >= x - 3 && mx <= x + w + 3 && my >= y - 3 && my <= y + h + 3) n++;
      }
      return n;
    }
    function hitsLabel(x, y, w, h) {
      for (var q = 0; q < placed.length; q++) {
        var p = placed[q];
        if (x < p[0] + p[2] + 5 && x + w + 5 > p[0] && y < p[1] + p[3] + 4 && y + h + 4 > p[1]) return true;
      }
      return false;
    }
    var placed = [];
    for (var i = 0; i < cityLabels.length; i++) {
      var c = cityLabels[i];
      if (c.p > 1 && zoomF < 1.22) continue;
      if (c.p > 2 && zoomF < 1.6) continue;
      if (c.p > 3 && zoomF < 2.1) continue;
      var sx = c.x * k + tx, sy = c.y * k + ty;
      if (sx < -40 || sy < -40 || sx > W + 40 || sy > H + 40) continue;
      var tw = ctx.measureText(c.n).width;
      var bw = Math.ceil(tw) + padX * 2;
      var bh = boxH;
      // варианты: под точкой, над точкой, справа, слева
      var cands = [
        [sx - bw / 2, sy + gap],
        [sx - bw / 2, sy - gap - bh],
        [sx + gap + 1, sy - bh / 2],
        [sx - gap - 1 - bw, sy - bh / 2]
      ];
      var best = null, bestScore = 1e9;
      for (var ci = 0; ci < cands.length; ci++) {
        var bx = cands[ci][0], by = cands[ci][1];
        if (bx < 4 || by < 4 || bx + bw > W - 4 || by + bh > H - 6) continue;
        if (hitsLabel(bx, by, bw, bh)) continue;
        var score = hitsMarker(bx, by, bw, bh) * 10 + ci;
        if (score < bestScore) { bestScore = score; best = [bx, by]; }
      }
      if (!best) continue;
      placed.push([best[0], best[1], bw, bh]);
      var hits = Math.floor(bestScore / 10);
      var x0 = best[0], y0 = best[1];
      var cx0 = x0 + bw / 2, cy0 = y0 + bh / 2 + 0.5;
      ctx.font = FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (hits > 0) {
        // под подписью есть точки — рисуем белую подложку-«пилюлю», чтобы текст читался
        var r = 6;
        ctx.beginPath();
        ctx.moveTo(x0 + r, y0);
        ctx.lineTo(x0 + bw - r, y0);
        ctx.quadraticCurveTo(x0 + bw, y0, x0 + bw, y0 + r);
        ctx.lineTo(x0 + bw, y0 + bh - r);
        ctx.quadraticCurveTo(x0 + bw, y0 + bh, x0 + bw - r, y0 + bh);
        ctx.lineTo(x0 + r, y0 + bh);
        ctx.quadraticCurveTo(x0, y0 + bh, x0, y0 + bh - r);
        ctx.lineTo(x0, y0 + r);
        ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.94)';
        ctx.fill();
        ctx.fillStyle = '#3c4043';
        ctx.fillText(c.n, cx0, cy0);
      } else {
        // вокруг свободно — хватает белой обводки
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 3.8;
        ctx.strokeText(c.n, cx0, cy0);
        ctx.fillStyle = '#3c4043';
        ctx.fillText(c.n, cx0, cy0);
      }
    }
  }

  function drawUserLocation(W, H) {
    if (!view.userLoc) return;
    var u = view.userLoc;
    var sx = u.x * view.k + view.tx, sy = u.y * view.k + view.ty;
    if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.beginPath(); ctx.arc(sx, sy, 11, 0, TAU); ctx.fillStyle = 'rgba(26,115,232,.16)'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx, sy, 5.5, 0, TAU); ctx.fillStyle = '#1a73e8'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  function drawSelection(W, H) {
    var m = view.selected;
    if (!m) return;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var sx = m.x * view.k + view.tx, sy = m.y * view.k + view.ty;
    if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) return;
    var color = m.type === 0 ? '#ea4335' : '#5f6368';
    ctx.beginPath(); ctx.arc(sx, sy, 10, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, TAU);
    ctx.fillStyle = color; ctx.fill();
  }

  /* ---------- попадание по точкам и подсказка ---------- */
  function screenOf(m) {
    return [m.x * view.k + view.tx, m.y * view.k + view.ty];
  }
  function findMarker(sx, sy) {
    if (!loaded) return null;
    var best = null, bestD = 81; // 9 px
    // вузы в приоритете при близком совпадении
    for (var pass = 0; pass < 2; pass++) {
      var list = pass === 0 ? vuzMarkers : colMarkers;
      var lim = pass === 0 ? 81 : Math.min(bestD, 49);
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        var mx = m.x * view.k + view.tx, my = m.y * view.k + view.ty;
        var dx = mx - sx, dy = my - sy, d = dx * dx + dy * dy;
        if (pass === 1 && d >= lim) continue;
        if (d < bestD && d <= 81) {
          if (pass === 1 && best && best.type === 0 && d > bestD * 0.7) continue;
          best = m; bestD = d;
        }
      }
    }
    return best;
  }
  function showTip(m, sx, sy) {
    if (!tooltip) return;
    tooltip.textContent = '';
    var b = document.createElement('b'); b.textContent = m.name || '—';
    var sp = document.createElement('span');
    var parts = [];
    if (m.city && m.city !== '-') parts.push(m.city);
    parts.push(m.type === 0 ? 'вуз' : 'колледж');
    sp.textContent = parts.join(' · ');
    tooltip.appendChild(b); tooltip.appendChild(sp);
    tooltip.hidden = false;
    // позиция: курсор + 14px, не вылезаем за stage
    var s = stageSize();
    var tw = tooltip.offsetWidth, th = tooltip.offsetHeight;
    var x = sx + 14, y = sy + 14;
    if (x + tw > s.w - 8) x = sx - tw - 14;
    if (y + th > s.h - 8) y = sy - th - 14;
    x = Math.max(8, Math.min(s.w - tw - 8, x));
    y = Math.max(8, Math.min(s.h - th - 8, y));
    tooltip.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  }
  function hideTip() {
    if (tooltip) tooltip.hidden = true;
  }
  function setHover(m) {
    if (view.hover === m) return;
    view.hover = m;
    stage.classList.toggle('is-pointing', !!m && !dragged);
  }

  function updateSelectedUI(m) {
    if (!selectedBox) return;
    if (!m) { selectedBox.hidden = true; return; }
    selectedBox.hidden = false;
    if (selectedName) selectedName.textContent = m.name || '—';
    if (selectedCity) selectedCity.textContent = (m.city && m.city !== '-' ? m.city + ' · ' : '') + 'Россия';
    if (selectedTypeText) selectedTypeText.textContent = m.type === 0 ? 'Вуз' : 'Колледж';
    if (selectedDot) selectedDot.style.background = m.type === 0 ? '#ea4335' : '#5f6368';
  }
  function announceMap(text) {
    var live = document.getElementById('ppmapLive');
    if (live) live.textContent = text || '';
  }
  function selectMarker(m) {
    view.selected = m || null;
    updateSelectedUI(m);
    scheduleDraw();
    if (m) {
      announceMap((m.type === 0 ? 'Вуз: ' : 'Колледж: ') + (m.name || '') + (m.city && m.city !== '-' ? ', ' + m.city : ''));
    }
  }
  function selectNearestMarker() {
    if (!loaded) return;
    var s = stageSize();
    var cx = s.w / 2, cy = s.h / 2, best = null, bestD = Infinity;
    for (var i = 0; i < markers.length; i++) {
      var m = markers[i];
      var sx = m.x * view.k + view.tx, sy = m.y * view.k + view.ty;
      if (sx < 0 || sy < 0 || sx > s.w || sy > s.h) continue;
      var d = (sx - cx) * (sx - cx) + (sy - cy) * (sy - cy);
      if (d < bestD) { bestD = d; best = m; }
    }
    if (best && bestD <= 180 * 180) selectMarker(best);
    else { setHint('Рядом с центром карты нет точки — двигай карту стрелками или приблизь.'); announceMap('Рядом с центром карты нет точки'); }
  }

  /* ---------- масштаб и панорама ---------- */
  function zoomAt(sx, sy, factor) {
    var nk = clampK(view.k * factor);
    if (nk === view.k) return;
    var f = nk / view.k;
    view.tx = sx - (sx - view.tx) * f;
    view.ty = sy - (sy - view.ty) * f;
    view.k = nk;
    clampPan();
    hideTip();
    scheduleDraw();
  }
  function zoomBy(factor) {
    var s = stageSize();
    zoomAt(s.w / 2, s.h / 2, factor);
  }
  function centerOnWorld(px, py, relZoom) {
    var s = stageSize();
    view.k = clampK(view.fitK * relZoom);
    view.tx = s.w / 2 - px * view.k;
    view.ty = s.h / 2 - py * view.k;
    clampPan(); scheduleDraw();
  }

  /* ---------- события ---------- */
  function localPos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  stage.addEventListener('wheel', function (e) {
    if (!loaded) return;
    if (e.target !== canvas) return;
    e.preventDefault();
    var p = localPos(e);
    var unit = e.deltaMode === 1 ? 0.05 : (e.deltaMode === 2 ? 0.7 : 0.0022);
    var f = Math.exp(-e.deltaY * unit);
    zoomAt(p.x, p.y, f);
  }, { passive: false });

  stage.addEventListener('dblclick', function (e) {
    if (!loaded) return;
    if (e.target !== canvas) return;
    e.preventDefault();
    var p = localPos(e);
    zoomAt(p.x, p.y, 2);
  });

  stage.addEventListener('pointerdown', function (e) {
    if (!loaded) return;
    if (e.target !== canvas) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      var p = localPos(e);
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty, lx: p.x, ly: p.y, moved: false };
    } else if (pointers.size === 2) {
      drag = null;
      var arr = [];
      pointers.forEach(function (v) { arr.push(v); });
      var r = canvas.getBoundingClientRect();
      pinch = {
        dist: Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) || 1,
        mx: (arr[0].x + arr[1].x) / 2 - r.left,
        my: (arr[0].y + arr[1].y) / 2 - r.top
      };
    }
    hideTip();
  });

  stage.addEventListener('pointermove', function (e) {
    if (!loaded) return;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size >= 2) {
      var arr = [];
      pointers.forEach(function (v) { arr.push(v); });
      var d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) || 1;
      var r = canvas.getBoundingClientRect();
      var mx = (arr[0].x + arr[1].x) / 2 - r.left;
      var my = (arr[0].y + arr[1].y) / 2 - r.top;
      var f = d / pinch.dist;
      if (Math.abs(f - 1) > 0.002) {
        zoomAt(mx, my, f);
        pinch.dist = d;
      }
      return;
    }
    if (drag && drag.id === e.pointerId) {
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) {
        drag.moved = true;
        stage.classList.add('is-dragging');
        setHover(null);
        hideTip();
      }
      if (drag.moved) {
        view.tx = drag.tx + dx; view.ty = drag.ty + dy;
        clampPan();
        scheduleDraw();
      }
      return;
    }
    // наведение (мышь / стилус)
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      lastPointer = localPos(e);
      if (!hoverRaf) {
        hoverRaf = requestAnimationFrame(function () {
          hoverRaf = 0;
          if (!lastPointer || dragged) return;
          var m = findMarker(lastPointer.x, lastPointer.y);
          setHover(m);
          if (m) showTip(m, lastPointer.x, lastPointer.y); else hideTip();
        });
      }
    }
  });

  function endPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (drag && drag.id === e.pointerId) {
      var wasDrag = drag.moved;
      var p = localPos(e);
      drag = null;
      stage.classList.remove('is-dragging');
      if (!wasDrag) {
        var m = findMarker(p.x, p.y);
        if (m) {
          selectMarker(m);
          hideTip();
        } else {
          selectMarker(null);
        }
      }
    }
    if (pointers.size === 1) {
      // после пинча остаётся один палец — начнём пан заново
      var remaining = null;
      pointers.forEach(function (v, id) { remaining = { id: id, x: v.x, y: v.y }; });
      if (remaining) drag = { id: remaining.id, sx: remaining.x, sy: remaining.y, tx: view.tx, ty: view.ty, moved: false };
    }
  }
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'mouse' && !drag && !pinch) { setHover(null); hideTip(); }
  });

  if (btnIn) btnIn.addEventListener('click', function () { zoomBy(2); });
  if (btnOut) btnOut.addEventListener('click', function () { zoomBy(0.5); });
  if (btnReset) btnReset.addEventListener('click', function () { resetView(true); });
  if (selectedClose) selectedClose.addEventListener('click', function () { selectMarker(null); });
  if (btnFind) btnFind.addEventListener('click', function () {
    if (!loaded) return;
    if (!navigator.geolocation) { setHint('Геолокация не поддерживается этим браузером.'); return; }
    setHint('Определяю местоположение…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lon = pos.coords.longitude;
      if (lon < 0) lon += 360;
      if (lon < 15 || lon > 195 || lat < 35 || lat > 85) { setHint('Ты вне карты России — показана вся страна.'); resetView(true); return; }
      var pr = projectLonLat(lon, lat);
      view.userLoc = { x: pr[0], y: pr[1], lat: lat, lon: lon };
      centerOnWorld(pr[0], pr[1], 4.2);
      setHint('Твоя точка — синяя метка на карте.');
    }, function () {
      setHint('Не удалось определить местоположение — разреши доступ к геолокации.');
    }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
  });
  function setHint(t) { if (hint) hint.textContent = t; }

  // клавиатура для карты: стрелки — панорама, +/- — масштаб, Enter — выбрать точку
  canvas.addEventListener('keydown', function (e) {
    if (!loaded) return;
    var s = stageSize();
    var step = Math.max(50, Math.round(Math.min(s.w, s.h) * 0.12));
    var handled = true;
    if (e.key === 'ArrowLeft') { view.tx += step; clampPan(); scheduleDraw(); }
    else if (e.key === 'ArrowRight') { view.tx -= step; clampPan(); scheduleDraw(); }
    else if (e.key === 'ArrowUp') { view.ty += step; clampPan(); scheduleDraw(); }
    else if (e.key === 'ArrowDown') { view.ty -= step; clampPan(); scheduleDraw(); }
    else if (e.key === '+' || e.key === '=' || e.key === 'Add') { zoomBy(1.4); }
    else if (e.key === '-' || e.key === '_' || e.key === 'Subtract') { zoomBy(1 / 1.4); }
    else if (e.key === 'Home' || e.key === '0') { resetView(true); setHint('Показана вся Россия.'); }
    else if (e.key === 'Enter' || e.key === ' ') { selectNearestMarker(); }
    else handled = false;
    if (handled) e.preventDefault();
  });
  // ресайз
  var rzTimer = 0;
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(function () { if (loaded) resize(false); }, 100);
    }).observe(stage);
  } else {
    window.addEventListener('resize', function () {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(function () { if (loaded) resize(false); }, 120);
    });
  }

  // ленивая загрузка, когда секция близко к экрану
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { io.disconnect(); load(); break; }
      }
    }, { rootMargin: '600px 0px' });
    io.observe(root);
  } else {
    load();
  }
})();
