(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PPExamCombos = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SUBJECT_ALIASES = {
    'информатика и икт': 'Информатика',
    'информатика': 'Информатика',
    'математика (профильная)': 'Математика',
    'математика': 'Математика',
    'русский язык': 'Русский язык',
    'английский язык': 'Иностранный язык',
    'немецкий язык': 'Иностранный язык',
    'французский язык': 'Иностранный язык',
    'испанский язык': 'Иностранный язык',
    'китайский язык': 'Иностранный язык',
    'иностранный язык': 'Иностранный язык',
    'обществознание': 'Обществознание',
    'история': 'История',
    'физика': 'Физика',
    'биология': 'Биология',
    'химия': 'Химия',
    'география': 'География',
    'литература': 'Литература'
  };

  /**
   * Приводит сырую строку или массив предметов к чистому отсортированному ключу.
   * Возвращает null для пустых/битых наборов вроде «не указано».
   */
  function normalizeExamCombo(rawInput) {
    var parts = Array.isArray(rawInput)
      ? rawInput
      : String(rawInput || '').split('+');

    var cleanSet = new Set();

    for (var i = 0; i < parts.length; i++) {
      var rawPart = String(parts[i] == null ? '' : parts[i]).trim();
      if (!rawPart) continue;
      var key = rawPart.toLowerCase().replace(/ё/g, 'е');
      if (!key || key === 'не указано' || key === 'нет') continue;

      var canonical = SUBJECT_ALIASES[key] || (rawPart.charAt(0).toUpperCase() + rawPart.slice(1));
      cleanSet.add(canonical);
    }

    if (cleanSet.size === 0) return null;

    // Если осталось ровно 2 предмета и среди них нет русского языка,
    // восстанавливаем его (частый артефакт парсинга при дублировании иностранного языка).
    if (cleanSet.size === 2 && !cleanSet.has('Русский язык')) {
      cleanSet.add('Русский язык');
    }

    // Сортируем по алфавиту, чтобы одинаковые наборы всегда склеивались в одну карточку.
    return Array.from(cleanSet).sort(function (a, b) {
      return a.localeCompare(b, 'ru');
    }).join(' + ');
  }

  /**
   * Склонение слова «программа» для подзаголовка карточки.
   */
  function formatProgramsCount(n) {
    n = Math.abs(Number(n) || 0);
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return n + ' программа в каталоге';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return n + ' программы в каталоге';
    return n + ' программ в каталоге';
  }

  return {
    SUBJECT_ALIASES: SUBJECT_ALIASES,
    normalizeExamCombo: normalizeExamCombo,
    formatProgramsCount: formatProgramsCount
  };
});
