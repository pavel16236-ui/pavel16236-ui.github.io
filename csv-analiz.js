(function () {
  'use strict';

  var LOCAL_FILE_LIMIT = 5 * 1024 * 1024;
  var state = { text: '', fileName: '', last: null };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(v) {
    return String(v == null ? '' : v)
      .toLowerCase().replace(/ё/g, 'е').replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function formatInt(n) {
    return Number(n).toLocaleString('ru-RU');
  }
  function formatNum(n, digits) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Number(n).toFixed(digits == null ? 1 : digits).replace('.', ',');
  }

  function parseCSV(text, delimiter) {
    var rows = [], cur = [], val = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { val += '"'; i++; } else { q = false; }
        } else { val += ch; }
      } else if (ch === '"') { q = true; }
      else if (ch === delimiter) { cur.push(val); val = ''; }
      else if (ch === '\n') { cur.push(val); rows.push(cur); cur = []; val = ''; }
      else if (ch !== '\r') { val += ch; }
    }
    if (val.length || cur.length) { cur.push(val); rows.push(cur); }
    return rows.filter(function (r) {
      return r.some(function (x) { return String(x).trim() !== ''; });
    });
  }

  function detectDelimiter(text) {
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim() !== ''; }).slice(0, 20);
    if (!lines.length) return ';';
    var best = ';', bestScore = -1;
    [';', ',', '\t'].forEach(function (d) {
      var counts = lines.map(function (l) { return l.split(d).length - 1; });
      var nonZero = counts.filter(function (c) { return c > 0; }).length;
      var avg = counts.reduce(function (a, b) { return a + b; }, 0) / lines.length;
      var score = nonZero * 10 + avg;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }

  function decodeBuffer(buf) {
    var bytes = new Uint8Array(buf);
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
    var utf8 = new TextDecoder('utf-8').decode(bytes);
    var bad = (utf8.match(/\uFFFD/g) || []).length;
    if (bad > 3) {
      try { return new TextDecoder('windows-1251').decode(bytes); } catch (e) {}
    }
    if (!/[А-Яа-яЁё]/.test(utf8) && /[\u0080-\u00ff]/.test(utf8)) {
      try {
        var cp = new TextDecoder('windows-1251').decode(bytes);
        if (/[А-Яа-яЁё]/.test(cp)) return cp;
      } catch (e) {}
    }
    return utf8.replace(/^\uFEFF/, '');
  }

  function findCol(headers, patterns, excludes) {
    for (var p = 0; p < patterns.length; p++) {
      for (var i = 0; i < headers.length; i++) {
        if (patterns[p].test(headers[i]) && !(excludes && excludes.test(headers[i]))) return i;
      }
    }
    return -1;
  }

  function findHeaderRow(rows) {
    var bestI = -1, bestScore = 0;
    for (var i = 0; i < Math.min(rows.length, 40); i++) {
      var joined = norm(rows[i].join(' '));
      var score = 0;
      if (/балл|сумма/.test(joined)) score += 2;
      if (/соглас/.test(joined)) score += 3;
      if (/статус|участ|приоритет|номер|№|фио|фамилия/.test(joined)) score += 1;
      if (score > bestScore) { bestScore = score; bestI = i; }
    }
    return bestI >= 0 ? bestI : 0;
  }

  function parseScore(raw) {
    var m = String(raw == null ? '' : raw).replace(/\u00a0/g, ' ').match(/-?\d+/);
    return m ? parseInt(m[0], 10) : null;
  }

  function consentState(raw) {
    var v = norm(raw);
    if (!v) return false;
    if (/^(—|–|-|нет|0|не подано|отсутствует|без согласия|нет согласия|не требуется)$/.test(v)) return false;
    if (/не\s+подано|нет\s+соглас|без\s+соглас|отсутств|отозв|не\s+заключ/.test(v)) return false;
    if (/соглас\w*\s+не\s+подано/.test(v)) return false;
    if (/^(да|1|true|есть|подано|согласие|согласен|согласна|✓|✔)$/.test(v)) return true;
    if (/соглас/.test(v) || /подано/.test(v) || /^\d{2}[.\/]\d{2}[.\/]\d{2,4}/.test(v)) return true;
    if (/^(false|no)$/.test(v)) return false;
    return false;
  }

  function isExcludedStatus(raw) {
    return /(исключ|отозв|аннулир|не\s+участв|не\s+допущ|снят\s+с\s+конкурса)/.test(norm(raw));
  }

  function analyzeText(text, opts) {
    var delimiter = detectDelimiter(text);
    var rawRows = parseCSV(text, delimiter);
    if (rawRows.length < 2) throw new Error('В файле меньше двух строк — нечего разбирать.');
    var hi = findHeaderRow(rawRows);
    var headers = rawRows[hi].map(norm);
    var iScore = findCol(headers, [/сумма\s*балл/, /итог.*балл/, /конкурс.*балл/, /общ.*балл/, /^балл/, /баллы?/, /сумма/]);
    if (iScore < 0) throw new Error('Не нашлась колонка с суммой баллов. Проверьте, что это CSV конкурсного списка с Госуслуг.');
    var iConsent = findCol(headers, [/соглас/]);
    var iStatus = findCol(headers, [/статус/, /состояни/]);
    var iNum = findCol(headers, [/^№/, /номер/, /п\s*\/\s*п/, /порядк/]);
    var hasConsentCol = iConsent >= 0;

    var dataRows = rawRows.slice(hi + 1);
    var rawCount = 0, excludedCount = 0, missingScore = 0;
    var clean = [];
    var key = norm(opts.key || '');
    var keyMatches = 0, match = null;
    var seq = 0;

    dataRows.forEach(function (row) {
      if (!row.some(function (x) { return String(x).trim() !== ''; })) return;
      rawCount++;
      seq++;
      var joinedLower = norm(row.join(' '));
      var isMatch = false;
      if (key && joinedLower.indexOf(key) !== -1) { keyMatches++; isMatch = true; }
      var pos = seq;
      if (iNum >= 0) {
        var pn = parseScore(row[iNum]);
        if (pn && pn > 0) pos = pn;
      }
      var statusRaw = iStatus >= 0 ? row[iStatus] : '';
      var excluded = isExcludedStatus(statusRaw);
      var score = parseScore(row[iScore]);
      var consent = hasConsentCol ? consentState(row[iConsent]) : null;

      if (excluded) {
        excludedCount++;
        if (isMatch && !match) match = { pos: pos, score: score, consent: consent, excluded: true };
        return;
      }
      if (score === null || !isFinite(score)) {
        missingScore++;
        if (isMatch && !match) match = { pos: pos, score: null, consent: consent, excluded: false, noScore: true };
        return;
      }
      var item = { pos: pos, score: score, consent: consent };
      clean.push(item);
      if (isMatch && !match) match = { pos: pos, score: score, consent: consent, excluded: false };
    });

    if (!clean.length) throw new Error('В файле не нашлось строк с числовой суммой баллов.');

    var myScore = match && match.score !== null ? match.score : (opts.myScore > 0 ? opts.myScore : null);
    var above = myScore !== null ? clean.filter(function (r) { return r.score > myScore; }) : [];
    var aboveWithConsent = hasConsentCol && myScore !== null ? above.filter(function (r) { return r.consent === true; }) : null;
    var below = myScore !== null ? clean.filter(function (r) { return r.score < myScore; }) : [];
    var equal = myScore !== null ? clean.filter(function (r) { return r.score === myScore; }) : [];
    var consentRows = hasConsentCol ? clean.filter(function (r) { return r.consent === true; }) : null;
    var consentCount = consentRows ? consentRows.length : null;

    var myPosEstimate = match && match.score !== null ? match.pos : (myScore !== null ? above.length + 1 : null);
    var myConsentPlace = myScore !== null && hasConsentCol ? aboveWithConsent.length + 1 : null;

    var k = opts.k > 0 ? Math.floor(opts.k) : null;
    var nextK = opts.nextK > 0 ? Math.floor(opts.nextK) : null;
    var kpData = null;
    if (hasConsentCol && k && consentRows.length) {
      var positions = consentRows.map(function (r) { return r.pos; }).sort(function (a, b) { return a - b; });
      var lastPos = positions[positions.length - 1];
      var medPos = positions[Math.floor((positions.length - 1) / 2)];
      var kp = lastPos / k;
      var medianKp = medPos / k;
      var forecast = nextK ? Math.round(nextK * kp) : null;
      var gap = myPosEstimate !== null ? lastPos - myPosEstimate : null;
      var zone = null;
      if (gap !== null) {
        if (gap >= k) zone = { cls: 'ok', label: 'хороший запас', text: 'выше границы согласия на ' + formatInt(gap) + ' позиций при ' + formatInt(k) + ' местах' };
        else if (gap >= 0) zone = { cls: 'mid', label: 'на границе', text: 'выше последнего согласия на ' + formatInt(gap) + ' позиций' };
        else zone = { cls: 'low', label: 'пока за границей', text: 'ниже последнего согласия на ' + formatInt(-gap) + ' позиций' };
      }
      kpData = {
        places: k, nextPlaces: nextK, lastPos: lastPos, medPos: medPos,
        kp: kp, medianKp: medianKp, forecast: forecast, gap: gap, zone: zone,
        consentCount: consentRows.length
      };
    }

    var topScores = clean.slice().sort(function (a, b) {
      return b.score - a.score || a.pos - b.pos;
    }).slice(0, 12);

    return {
      delimiter: delimiter === '\t' ? 'табуляция' : delimiter,
      headersFound: hi + 1,
      hasConsentCol: hasConsentCol,
      hasScoreCol: true,
      rawCount: rawCount,
      excludedCount: excludedCount,
      missingScore: missingScore,
      cleanCount: clean.length,
      consentCount: consentCount,
      consentShare: hasConsentCol && clean.length ? Math.round(consentCount / clean.length * 1000) / 10 : null,
      myScore: myScore,
      myScoreSource: match && match.score !== null ? 'key' : (opts.myScore > 0 ? 'input' : null),
      match: match,
      keyMatches: keyMatches,
      keyProvided: !!key,
      aboveCount: myScore !== null ? above.length : null,
      aboveWithConsent: aboveWithConsent === null ? null : aboveWithConsent.length,
      belowCount: myScore !== null ? below.length : null,
      equalCount: myScore !== null ? equal.length : null,
      myPosEstimate: myPosEstimate,
      myConsentPlace: myConsentPlace,
      kp: kpData,
      topScores: topScores
    };
  }

  function render(data, fileName) {
    state.last = data;
    var out = $('csv-result-body');
    var parts = [];
    var warn = [];
    if (!data.hasConsentCol) warn.push('В файле не нашлась колонка «Согласие» — число согласий и КП не считаются, показываем только баллы и строки.');
    if (data.keyProvided && data.keyMatches === 0) warn.push('Строка с указанной фамилией/кодом не найдена. Проверьте раскладку или введите только свою сумму баллов.');
    if (data.keyMatches > 1) warn.push('По вашему запросу найдено несколько строк (' + data.keyMatches + '). Для точного поиска укажите код из списка или фамилию с инициалами.');
    if (data.match && data.match.excluded) warn.push('Ваша строка в файле помечена как исключённая/отозванная — она не учитывается в расчёте.');
    if (data.missingScore) warn.push('Строк без числовой суммы баллов: ' + formatInt(data.missingScore) + ' — они не учтены.');
    if (fileName) parts.push('<p class="csv-file-note">Файл: <b>' + esc(fileName) + '</b> · прочитан локально в браузере, никуда не отправлен.</p>');
    if (warn.length) parts.push('<div class="csv-warn" role="status"><b>Что важно знать:</b><ul><li>' + warn.map(esc).join('</li><li>') + '</li></ul></div>');

    var tiles = [
      ['Строк в файле', formatInt(data.rawCount)],
      ['Исключённых / без балла', formatInt(data.excludedCount) + (data.missingScore ? ' / ' + formatInt(data.missingScore) : '')],
      ['Реальных участников', formatInt(data.cleanCount)],
      ['С согласием', data.hasConsentCol ? formatInt(data.consentCount) + (data.consentShare !== null ? ' · ' + formatNum(data.consentShare, 1) + '%' : '') : '—']
    ];
    parts.push('<div class="csv-tiles">' + tiles.map(function (t) {
      return '<div class="csv-tile"><span>' + esc(t[0]) + '</span><b>' + esc(t[1]) + '</b></div>';
    }).join('') + '</div>');

    if (data.myScore !== null) {
      var sourceNote = data.myScoreSource === 'key'
        ? 'найдено по вашей строке' + (data.match ? ' (строка №' + formatInt(data.match.pos) + ', согласие: ' + (data.hasConsentCol ? (data.match.consent ? 'есть' : 'нет') : 'колонка не найдена') + ')' : '')
        : 'введено вручную';
      var myLines = [
        ['Ваша сумма баллов', formatInt(data.myScore) + ' · ' + sourceNote],
        ['Выше по баллу', formatInt(data.aboveCount) + (data.hasConsentCol ? ' · из них с согласием: ' + formatInt(data.aboveWithConsent) : '')],
        ['Ниже по баллу', formatInt(data.belowCount)],
        ['С таким же баллом', formatInt(data.equalCount)]
      ];
      if (data.myPosEstimate !== null) myLines.push(['Оценка позиции в списке', '≈ ' + formatInt(data.myPosEstimate) + ' (по баллу и позиции в файле)']);
      if (data.myConsentPlace !== null) myLines.push(['Оценка позиции среди согласий', '≈ ' + formatInt(data.myConsentPlace)]);
      parts.push('<div class="csv-card"><h3>Ваша позиция по загруженному списку</h3><div class="csv-kv">' +
        myLines.map(function (x) { return '<div><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></div>'; }).join('') +
        '</div><p class="csv-foot">Это расчёт по вашему файлу, а не официальное место из Госуслуг: часть абитуриентов ещё не подала согласие или отзовёт его.</p></div>');
    } else {
      parts.push('<div class="csv-card"><h3>Как узнать своё место</h3><p class="csv-muted">Введите свою сумму баллов или фамилию/код из списка в форме выше — покажем, сколько человек выше и ниже, и оценку позиции. Пока считаем только общую сводку по файлу.</p></div>');
    }

    if (data.kp) {
      var kp = data.kp;
      var zoneHtml = kp.zone ? '<p class="csv-zone ' + kp.zone.cls + '"><b>' + esc(kp.zone.label) + ':</b> ' + esc(kp.zone.text) + '.</p>' : '';
      parts.push('<div class="csv-card"><h3>Калькулятор КП (коэффициент прокрутки списка)</h3>' +
        '<div class="csv-kv">' +
        '<div><span>Мест на бюджете (K)</span><b>' + formatInt(kp.places) + '</b></div>' +
        '<div><span>Последняя позиция с согласием</span><b>' + formatInt(kp.lastPos) + '</b></div>' +
        '<div><span>Медианная позиция согласия</span><b>' + formatInt(kp.medPos) + '</b></div>' +
        '<div><span>КП = последняя позиция ÷ места</span><b>' + formatNum(kp.kp, 2) + '</b></div>' +
        '<div><span>КП по медиане</span><b>' + formatNum(kp.medianKp, 2) + '</b></div>' +
        (kp.forecast !== null ? '<div><span>Прогноз при ' + formatInt(kp.nextPlaces) + ' местах</span><b>до ' + formatInt(kp.forecast) + '-й позиции</b></div>' : '') +
        '</div>' + zoneHtml +
        '<p class="csv-foot">КП показывает, сколько позиций списка приходится на одно место к текущему числу согласий. Расчёт по загруженному файлу; вуз обновляет списки ежедневно, а даты согласий смотри в календаре приёма.</p></div>');
    } else if (data.hasConsentCol) {
      parts.push('<div class="csv-card"><h3>Калькулятор КП</h3><p class="csv-muted">Укажите число бюджетных мест (K) в форме выше — посчитаем КП, медианную позицию согласий и запас до границы.</p></div>');
    }

    parts.push('<div class="csv-card"><h3>Верх списка по баллам (без имён)</h3><div class="csv-table-wrap"><table class="csv-table"><thead><tr><th>Позиция в файле</th><th>Сумма баллов</th><th>Согласие</th></tr></thead><tbody>' +
      data.topScores.map(function (r) {
        var consentText = !data.hasConsentCol ? '—' : (r.consent ? 'есть' : 'нет');
        return '<tr><td>' + formatInt(r.pos) + '</td><td><b>' + formatInt(r.score) + '</b></td><td>' + consentText + '</td></tr>';
      }).join('') +
      '</tbody></table></div><p class="csv-foot">Имена и коды поступающих не показываем и не сохраняем.</p></div>');

    out.innerHTML = parts.join('');
    $('csv-result').hidden = false;
    var actions = $('csv-actions');
    if (actions) actions.hidden = false;
  }

  function buildAiContext(data) {
    var lines = [
      'Инструмент: анализ конкурсного списка с Госуслуг (CSV), файл обработан локально в браузере; исходный файл и имена не передаются.',
      'Строк в файле: ' + data.rawCount + '; исключённых: ' + data.excludedCount + '; без балла: ' + data.missingScore + '; реальных участников: ' + data.cleanCount + '.',
      'Участников с согласием: ' + (data.hasConsentCol ? data.consentCount + (data.consentShare !== null ? ' (' + formatNum(data.consentShare, 1) + '%)' : '') : 'колонка согласия не найдена') + '.'
    ];
    if (data.myScore !== null) {
      lines.push('Моя сумма баллов: ' + data.myScore + ' (' + (data.myScoreSource === 'key' ? 'строка найдена по фамилии/коду' : 'введена вручную') + ').');
      lines.push('Выше по баллу: ' + data.aboveCount + (data.hasConsentCol ? ', из них с согласием: ' + data.aboveWithConsent : '') + '; ниже: ' + data.belowCount + '; с таким же баллом: ' + data.equalCount + '.');
      if (data.myPosEstimate !== null) lines.push('Оценка позиции в списке: примерно ' + data.myPosEstimate + '.');
      if (data.myConsentPlace !== null) lines.push('Оценка позиции среди согласий: примерно ' + data.myConsentPlace + '.');
    } else {
      lines.push('Моя сумма баллов не указана.');
    }
    if (data.kp) {
      lines.push('Мест на бюджете (K): ' + data.kp.places + '; последняя позиция с согласием: ' + data.kp.lastPos + '; медианная позиция согласия: ' + data.kp.medPos + '.');
      lines.push('КП: ' + formatNum(data.kp.kp, 2) + '; КП по медиане: ' + formatNum(data.kp.medianKp, 2) + (data.kp.forecast !== null ? '; прогноз при ' + data.kp.nextPlaces + ' местах: до ' + data.kp.forecast + '-й позиции' : '') + '.');
      if (data.kp.gap !== null) lines.push('Запас относительно последнего согласия: ' + (data.kp.gap >= 0 ? '+' : '') + data.kp.gap + ' позиций; зона: ' + (data.kp.zone ? data.kp.zone.label : 'не определена') + '.');
    }
    lines.push('Ограничение: это расчёт по загруженному пользователем CSV, а не официальное место из Госуслуг; списки обновляются, согласия подаются и отзываются.');
    return lines.join('\n').slice(0, 2300);
  }

  function buildAiQuestion() {
    var hasScore = !!(state.last && state.last.myScore !== null);
    var hasKp = !!(state.last && state.last.kp);
    if (hasScore && hasKp) return 'Разбери мой конкурсный список и КП: что это значит для шансов, какие риски и что проверить в следующие дни?';
    if (hasScore) return 'Разбери мой конкурсный список: что говорят баллы, число согласий и моя позиция, что проверить дальше?';
    if (hasKp) return 'Объясни, что означает этот КП и прогноз позиций, какие риски и что проверить в следующие дни?';
    return 'Что можно понять по этому конкурсному списку и какие данные стоит добавить для расчёта места и КП?';
  }

  function askAi() {
    if (!state.last) return;
    var question = buildAiQuestion();
    var payload = {
      source: 'csv_analyzer',
      created_at: Date.now(),
      context: buildAiContext(state.last),
      question: question,
      default_prompt: question
    };
    try {
      var raw = JSON.stringify(payload);
      sessionStorage.setItem('pp_ai_context_v1', raw);
      sessionStorage.setItem('5x5_ai_context', raw);
    } catch (e) {}
    window.location.href = '/ai.html';
  }

  function buildPlainSummary(data) {
    var lines = [
      'Сводка по конкурсному списку (CSV, обработан локально)',
      'Строк: ' + data.rawCount + '; исключённых: ' + data.excludedCount + '; без балла: ' + data.missingScore + '; реальных участников: ' + data.cleanCount,
      'С согласием: ' + (data.hasConsentCol ? data.consentCount : 'колонка не найдена')
    ];
    if (data.myScore !== null) {
      lines.push('Моя сумма: ' + data.myScore + '; выше: ' + data.aboveCount + (data.hasConsentCol ? ' (с согласием: ' + data.aboveWithConsent + ')' : '') + '; ниже: ' + data.belowCount + '; с таким же: ' + data.equalCount);
      if (data.myPosEstimate !== null) lines.push('Оценка позиции: примерно ' + data.myPosEstimate);
    }
    if (data.kp) {
      lines.push('Мест: ' + data.kp.places + '; КП: ' + formatNum(data.kp.kp, 2) + '; КП по медиане: ' + formatNum(data.kp.medianKp, 2) + '; последняя позиция с согласием: ' + data.kp.lastPos);
      if (data.kp.forecast !== null) lines.push('Прогноз при ' + data.kp.nextPlaces + ' местах: до ' + data.kp.forecast + '-й позиции');
      if (data.kp.zone) lines.push('Зона: ' + data.kp.zone.label + ' (' + data.kp.zone.text + ')');
    }
    lines.push('Расчёт по загруженному файлу, не официальное место из Госуслуг.');
    return lines.join('\n');
  }

  function copySummary() {
    if (!state.last) return;
    var text = buildPlainSummary(state.last);
    var done = function () { setStatus('Сводка скопирована — в ней только обезличенные числа.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy');
      document.body.removeChild(ta); done();
    } catch (e) { setStatus('Не удалось скопировать автоматически — выделите текст вручную.'); }
  }

  function setStatus(text) { var el = $('csv-status'); if (el) el.textContent = text || ''; }
  function clearError() { var el = $('csv-error'); if (el) { el.hidden = true; el.textContent = ''; } }
  function showError(text) { var el = $('csv-error'); if (el) { el.hidden = false; el.textContent = text; } }

  function readOptions() {
    return {
      myScore: parseInt($('csv-my').value, 10) || 0,
      key: ($('csv-key').value || '').trim(),
      k: parseInt($('csv-k').value, 10) || 0,
      nextK: parseInt($('csv-next').value, 10) || 0
    };
  }

  function runAnalysis() {
    if (!state.text) return;
    clearError();
    var opts = readOptions();
    try {
      var data = analyzeText(state.text, opts);
      render(data, state.fileName);
      setStatus('Готово: файл разобран локально.');
    } catch (e) {
      $('csv-result').hidden = true;
      if ($('csv-actions')) $('csv-actions').hidden = true;
      state.last = null;
      showError(e && e.message ? e.message : 'Не получилось разобрать файл. Проверьте, что это CSV-выгрузка конкурсного списка.');
      setStatus('');
    }
  }

  async function handleFile(file) {
    clearError();
    if (!file) return;
    if (file.size > LOCAL_FILE_LIMIT) {
      showError('Файл больше 5 МБ. Для локального разбора в браузере обрежьте или сохраните CSV до 5 МБ.');
      return;
    }
    setStatus('Читаем файл локально…');
    try {
      var buf = await file.arrayBuffer();
      state.text = decodeBuffer(buf);
      state.fileName = file.name || 'CSV';
      var probe = parseCSV(state.text, detectDelimiter(state.text));
      if (probe.length < 2) throw new Error('Файл пустой или не похож на CSV-таблицу.');
      runAnalysis();
    } catch (e) {
      state.text = '';
      state.last = null;
      $('csv-result').hidden = true;
      if ($('csv-actions')) $('csv-actions').hidden = true;
      showError(e && e.message ? e.message : 'Не удалось прочитать файл. Убедитесь, что это CSV в кодировке UTF-8 или Windows-1251.');
      setStatus('');
    }
  }

  function resetAll() {
    state.text = ''; state.fileName = ''; state.last = null;
    var f = $('csv-file'); if (f) f.value = '';
    ['csv-my', 'csv-key', 'csv-k', 'csv-next'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
    var out = $('csv-result'); if (out) out.hidden = true;
    var body = $('csv-result-body'); if (body) body.innerHTML = '';
    var actions = $('csv-actions'); if (actions) actions.hidden = true;
    clearError(); setStatus('Данные очищены.');
  }

  function init() {
    var file = $('csv-file');
    if (!file) return;
    file.addEventListener('change', function () {
      if (file.files && file.files[0]) handleFile(file.files[0]);
    });
    var inputTimer = null;
    function scheduleAnalysis() {
      if (!state.text) return;
      if (inputTimer) clearTimeout(inputTimer);
      inputTimer = setTimeout(runAnalysis, 250);
    }
    ['csv-my', 'csv-key', 'csv-k', 'csv-next'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', scheduleAnalysis);
    });
    var reset = $('csv-reset');
    if (reset) reset.addEventListener('click', resetAll);
    var ask = $('csv-ask-ai');
    if (ask) ask.addEventListener('click', askAi);
    var copy = $('csv-copy');
    if (copy) copy.addEventListener('click', copySummary);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
