(function () {
    if (window.PPExamCombos) {
      document.querySelectorAll('.combo-card .muted[data-count]').forEach(function (el) {
        el.textContent = window.PPExamCombos.formatProgramsCount(Number(el.getAttribute('data-count')));
      });
    }
    const filterBar = document.getElementById('subject-filter-bar');
    if (!filterBar) return;
    const chips = filterBar.querySelectorAll('.subj-chip');
    const countEl = document.getElementById('subj-filter-count');
    const emptyEl = document.getElementById('combo-empty');
    const cards = Array.from(document.querySelectorAll('.combo-card'));

    function applyFilter(selectedSubject) {
      let visibleCount = 0;
      cards.forEach(function (card) {
        const titleEl = card.querySelector('h3');
        const titleText = titleEl ? titleEl.textContent.toLowerCase() : '';
        const isMatch = selectedSubject === 'all' || titleText.includes(selectedSubject.toLowerCase());
        card.style.display = isMatch ? '' : 'none';
        if (isMatch) visibleCount++;
      });
      if (emptyEl) emptyEl.hidden = visibleCount !== 0;
      if (countEl) {
        countEl.textContent = selectedSubject === 'all'
          ? 'Показаны все комбинации (' + visibleCount + ')'
          : 'Предмет «' + selectedSubject + '»: найдено комбинаций — ' + visibleCount;
      }
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        const subj = chip.getAttribute('data-subj');
        const isAlreadyActive = chip.classList.contains('is-active');
        const nextSubject = isAlreadyActive && subj !== 'all' ? 'all' : subj;
        chips.forEach(function (c) {
          const on = c.getAttribute('data-subj') === nextSubject;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        applyFilter(nextSubject);
      });
    });

    applyFilter('all');
  })();
