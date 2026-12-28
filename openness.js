(function(){
  var META = {"checked_at": "17.12.2026", "vuzs": 1104, "programs": 27465, "programs_y26": 17786, "programs_with_source_url": 18136, "categories": {"A": 68, "B": 697, "C": 339, "D": 0}, "programs_by_category": {"A": 5775, "B": 19738, "C": 1952, "D": 0}, "verified_vuzs_matched": 68, "verified_vuzs_unmapped": [], "verified_programs_total": 2981, "verified_programs_full": 2981, "weights": {"verified_order_cover": 40, "y26_cover": 25, "source_url_cover": 15, "order_number": 10, "bvi_or_verified_extra": 10}};
  var items = [], shown = 100, cat = 'all', q = '', sort = 'score';
  var rows = document.getElementById('openRows'), cnt = document.getElementById('openCount'), more = document.getElementById('openMore');
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];});}
  function filtered(){
    var out = items.filter(function(x){
      if(cat !== 'all' && x.category !== cat) return false;
      if(q && (x.vuz + ' ' + (x.city||'')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    out.sort(function(a,b){
      if(sort === 'low') return a.score - b.score || b.programs_total - a.programs_total;
      if(sort === 'programs') return b.programs_total - a.programs_total || b.score - a.score;
      if(sort === 'y26') return (b.y26_share||0) - (a.y26_share||0) || b.score - a.score;
      return b.score - a.score || b.programs_total - a.programs_total || a.vuz.localeCompare(b.vuz,'ru');
    });
    return out;
  }
  function render(reset){
    var arr = filtered();
    if(reset) shown = 100;
    cnt.textContent = 'Найдено: ' + arr.length + ' вузов · показано: ' + Math.min(shown, arr.length);
    var part = arr.slice(0, shown);
    if(!part.length){ rows.innerHTML = '<tr><td colspan="6">Ничего не найдено. Сбросьте фильтры.</td></tr>'; more.hidden = true; return; }
    rows.innerHTML = part.map(function(x){
      var slug = x.slug || '';
      var name = slug ? '<a href="/vuz/' + esc(slug) + '.html">' + esc(x.vuz) + '</a>' : '<b>' + esc(x.vuz) + '</b>';
      var order = x.order_no ? ('№ ' + esc(x.order_no) + (x.order_date ? ' от ' + esc(x.order_date) : '')) : (x.category === 'A' ? 'приказ есть, № не указан' : '—');
      var has = [];
      if(x.programs_y26) has.push('проходной 2026: ' + x.programs_y26);
      if(x.category === 'A') has.push('приказ: ' + x.verified_programs + ' напр.');
      if(x.has_bvi_or_verified_extra) has.push('БВИ/квоты или планы');
      var rowsId = slug ? ('vuz-' + slug) : '';
      return '<tr id="' + (rowsId ? esc(rowsId) : '') + '" data-slug="' + esc(slug) + '">' +
        '<td class="vname">' + name + (x.city ? '<small>' + esc(x.city) + '</small>' : '') + '</td>' +
        '<td><span class="cat-pill cat-' + esc(x.category) + '">' + esc(x.category) + '</span></td>' +
        '<td><span class="score-cell">' + x.score + '</span><div class="score-bar"><i style="width:' + Math.max(0, Math.min(100, x.score)) + '%"></i></div></td>' +
        '<td>' + (x.programs_y26 || 0) + ' из ' + x.programs_total + '<div class="muted">' + (x.y26_share || 0) + '% · ссылка ' + (x.src_url_share || 0) + '%</div></td>' +
        '<td>' + order + (x.category === 'A' && x.verified_coverage_pct != null ? '<div class="muted">покрытие ' + x.verified_coverage_pct + '% программ 2026</div>' : '') + '</td>' +
        '<td>' + esc(has.join(' · ')) + '</td>' +
      '</tr>';
    }).join('');
    more.hidden = arr.length <= shown;
  }
  document.getElementById('openSearch').addEventListener('input', function(e){ q = e.target.value.trim().toLowerCase(); render(true); });
  document.getElementById('openSort').addEventListener('change', function(e){ sort = e.target.value; render(true); });
  document.getElementById('openChips').addEventListener('click', function(e){
    var b = e.target.closest('.open-chip'); if(!b) return;
    cat = b.getAttribute('data-cat');
    document.querySelectorAll('.open-chip').forEach(function(x){ x.classList.toggle('on', x === b); });
    render(true);
  });
  more.addEventListener('click', function(){ shown += 100; render(false); });
  fetch('/openness.json').then(function(r){ return r.json(); }).then(function(d){
    items = d.vuzs || [];
    var hash = decodeURIComponent((location.hash || '').replace(/^#/, ''));
    if(hash.indexOf('vuz-') === 0){
      var slug = hash.slice(4);
      var hit = items.filter(function(x){ return x.slug === slug; })[0];
      if(hit){ cat = 'all'; q = hit.vuz.toLowerCase(); document.getElementById('openSearch').value = hit.vuz; }
    }
    render(true);
    if(hash.indexOf('vuz-') === 0){
      var tr = document.getElementById(hash);
      if(tr){ setTimeout(function(){ tr.scrollIntoView({behavior:'smooth', block:'center'}); }, 80); }
    }
  }).catch(function(){ rows.innerHTML = '<tr><td colspan="6">Не удалось загрузить openness.json — обновите страницу.</td></tr>'; });
})();
