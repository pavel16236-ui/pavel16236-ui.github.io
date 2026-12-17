const INTERESTS = {
  it:{label:'IT и цифра',kw:['информат','программ','информационн','кибер','искусственн','данн','радио','связ','телеком','робот','мехатрон','автоматиз','вычислител']},
  engineering:{label:'Инженерия',kw:['строител','машиностро','энерг','нефтегаз','транспорт','технолог','материал','металл','геодез','горн','авиа','самолет','ракет','корабл','техносфер','биотех','химич','машино','приборо','электро','тепло','атом','свар','дорож']},
  medicine:{label:'Медицина',kw:['лечеб','педиатр','стоматолог','фармац','медицин','сестрин','клиническ','биоинж','биоинформ']},
  economics:{label:'Экономика и право',kw:['эконом','менеджмент','финанс','бизнес','торгов','таможен','юриспрусп','юриспруд','право','управлен','государственн','социолог','политолог','международн']},
  pedagogy:{label:'Педагогика',kw:['педагог','образовани','дефектолог','логопед','учител','психолого']},
  science:{label:'Наука',kw:['математ','физик','хими','биолог','эколог','географ','геолог','статистик','геоинформ','картограф']},
  creative:{label:'Творчество и медиа',kw:['дизайн','архитектур','искусств','журналист','реклам','медиа','хореограф','музык','филолог','лингвист','график','театр']},
  sport:{label:'Спорт и сервис',kw:['физическ','спорт','туризм','сервис','гостинич','гостин']}
};
const FORMS = {any:'Любая', 'очная':'Очная', 'очно-заочная':'Очно-заочная', 'заочная':'Заочная'};
const STRAT_LABEL = {'надежно':'Надёжно','баланс':'Баланс','амбициозно':'Амбициозно'};
const state = {step:0, score:240, cities:new Set(), interests:new Set(), form:'any', strategy:'баланс', data:null, route:null};
const $ = s => document.querySelector(s);
const fmt = n => new Intl.NumberFormat('ru-RU').format(n);
const plural = (n, forms) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2]; };
const vuzTxt = n => `${n} ${plural(n, ['вуз','вуза','вузов'])}`;
const progTxt = n => `${fmt(n)} ${plural(n, ['направление','направления','направлений'])}`;

// Без вероятностей и процентов: только фактические баллы зачисленных по приказу 2026.
function statusOf(score, mn, md){
  if(score >= md){
    const d = score - md;
    return {k:'ok', t:'Выше медианы', d: d ? `+${d} к медиане` : 'на уровне медианы'};
  }
  if(score >= mn){
    return {k:'real', t:'Ниже медианы', d:`${score - md} к медиане`};
  }
  const need = mn - score;
  return {k:'dream', t:`Нужно +${need}`, d:'ниже минимума'};
}
function eligible(score, p){
  if(state.strategy === 'надежно') return score >= p.md;
  if(state.strategy === 'баланс') return score >= p.mn;
  return score >= p.mn - 15;
}
function marginTo(score, p){
  return state.strategy === 'надежно' ? score - p.md : score - p.mn;
}

function programMatches(p, vuz){
  if(state.cities.size && !state.cities.has(vuz.city)) return false;
  if(state.form !== 'any' && p.f !== state.form) return false;
  if(state.interests.size){
    const n = (p.n || '').toLowerCase();
    let ok = false;
    for(const key of state.interests){
      const arr = INTERESTS[key].kw;
      if(arr.some(k => n.includes(k))) { ok = true; break; }
    }
    if(!ok) return false;
  }
  return true;
}

function basePool(){
  const pool = [];
  if(!state.data) return pool;
  for(const v of state.data.vuzs){
    for(const p of v.programs){
      if(programMatches(p, v)) pool.push({vuz:v, p});
    }
  }
  return pool;
}
function countEligibleAt(score){
  return basePool().filter(x => eligible(score, x.p)).length;
}
function buildRoute(){
  const score = state.score;
  const pool = basePool();
  const passing = pool.filter(x => eligible(score, x.p));
  const byVuz = new Map();
  for(const x of passing){
    const k = x.vuz.slug;
    if(!byVuz.has(k)) byVuz.set(k, {vuz:x.vuz, items:[]});
    byVuz.get(k).items.push(x);
  }
  const vuzOrder = [...byVuz.values()].map(g => {
    g.items.sort((a,b) => marginTo(score, b.p) - marginTo(score, a.p) || b.p.md - a.p.md);
    g.best = marginTo(score, g.items[0].p);
    g.top = g.items[0].p.md;
    return g;
  }).sort((a,b) => b.best - a.best || b.top - a.top);
  const top5 = vuzOrder.slice(0,5).map(g => ({
    vuz: g.vuz,
    programs: g.items.slice(0,5).map(x => ({
      code: x.p.c, name: x.p.n, form: x.p.f, mn: x.p.mn, md: x.p.md, mx: x.p.mx, k: x.p.k
    }))
  }));
  const n = top5.reduce((s,g) => s + g.programs.length, 0);
  const now = countEligibleAt(score);
  const route = {score, cities:[...state.cities], interests:[...state.interests], form:state.form, strategy:state.strategy,
    top5, n, gain10: Math.max(0, countEligibleAt(score + 10) - now), gain15: Math.max(0, countEligibleAt(score + 15) - now),
    now, matching: pool.length, savedAt: Date.now()};
  state.route = route;
  window.PP_LAST_ROUTE = route;
  return route;
}

function renderRoute(){
  const r = state.route, res = $('#result');
  res.hidden = false;
  $('#planTitle').textContent = 'План на бюджет';
  const citiesTxt = r.cities.length ? r.cities.join(', ') : 'Вся Россия';
  const intsTxt = r.interests.length ? r.interests.map(k => INTERESTS[k].label).join(', ') : 'Любые';
  $('#planSub').textContent = `${r.score} баллов · ${citiesTxt} · ${intsTxt} · ${FORMS[r.form]} · ${STRAT_LABEL[r.strategy]}`;
  $('#routeBig').textContent = r.top5.length ? `${vuzTxt(r.top5.length)} · ${progTxt(r.n)}` : 'Пока пусто';
  $('#routeHint').textContent = r.top5.length ? `В маршруте ${r.top5.length} вузов. Первый вуз открыт целиком бесплатно, остальные — в тарифе «До приказа». Ниже — сравнение балла ${r.score} с минимумом и медианой зачисленных 2026.` : 'Пока не хватает вариантов — попробуй другую стратегию или расширь города/интересы.';
  const rule = r.strategy === 'надежно'
    ? `балл не ниже медианы зачисленных 2026`
    : r.strategy === 'баланс'
      ? `балл не ниже минимума зачисленных 2026`
      : `балл не ниже минимума зачисленных минус 15 (рискованный вариант)`;
  $('#routeMeaning').innerHTML = r.top5.length
    ? `Карточки ниже — реальные направления из приказов 2026. Стратегия «${STRAT_LABEL[r.strategy]}»: ${rule}. Это <b>не вероятность поступления</b>: конкурс, квоты и число мест в 2027 могут измениться.`
    : `При стратегии «${STRAT_LABEL[r.strategy]}» (${rule}) и балле ${r.score} подходящих направлений не нашлось. Попробуй «Амбициозно», добавь города или выбери «Любая» форма.`;
  const gains = $('#gains');
  if(r.top5.length){
    let g = '';
    if(r.gain10) g += `<div class="gain"><b>+10 баллов</b><span>→ ещё ${fmt(r.gain10)} ${plural(r.gain10, ['направление','направления','направлений'])}, которые подойдут под стратегию «${STRAT_LABEL[r.strategy]}»</span></div>`;
    if(r.gain15) g += `<div class="gain"><b>+15 баллов</b><span>→ ещё ${fmt(r.gain15)} ${plural(r.gain15, ['направление','направления','направлений'])}, которые подойдут под стратегию «${STRAT_LABEL[r.strategy]}»</span></div>`;
    if(!g) g = `<div class="gain"><span>По выбранной стратегии подходит ${progTxt(r.n)} в ${vuzTxt(r.top5.length)} — выбери приоритеты и следи за сроками подачи.</span></div>`;
    gains.innerHTML = g;
  } else gains.innerHTML = '';
  const list = $('#vuzList');
  if(!r.top5.length){
    list.innerHTML = `<div class="empty-state"><div class="state-icon" aria-hidden="true">${window.PPUI ? PPUI.icon('info') : ''}</div><strong>Под эти условия ничего не подошло</strong><span>Попробуй стратегию «Амбициозно», добавь города или выбери форму «Любая».</span><button type="button" class="btn dark" onclick="document.getElementById('editBtn').click()">Изменить условия</button><div id="routeAlternatives"></div></div>`;
    try { window.dispatchEvent(new CustomEvent('pp:route-empty', {detail:{score:r.score, route:r}})); } catch(e) {}
    window.dispatchEvent(new CustomEvent('pp:route-rendered', {detail:{route:r}}));
    res.scrollIntoView({behavior:'smooth',block:'start'});
    return;
  }
  const LOCK_ICON = '<svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true" focusable="false" style="vertical-align:-1px"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5A1.5 1.5 0 0 1 20 11.5v8A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-8A1.5 1.5 0 0 1 5.5 10H7Zm2 0h6V7a3 3 0 0 0-6 0v3Z" fill="currentColor"/></svg>';
  const pw = (window.PPPaywall && window.PPPaywall.term) ? window.PPPaywall.term() : { cls:'11', known:true, year:2027, years:1, perYear:false, yearsTxt:'1 год', planTag:'До приказа · 990 ₽ разово', badgePro:'Все 5 вузов — 990 ₽ до приказа', cta:'Открыть все 5 вузов — 990 ₽ до приказа', shortPrice:'990 ₽' };
  const offerHtml = `<div class="pw-offer" role="note">
    <div class="pw-offer-main">
      <span class="pw-badge pw-badge-free">1 вуз бесплатно целиком</span>
      <span class="pw-badge pw-badge-lock">${LOCK_ICON} ${pw.badgePro}</span>
      <p>Первый вуз маршрута — полный разбор: все направления, баллы зачисленных 2026 и сравнение с твоим баллом. Остальные 4 вуза, PDF, «что если» и полная карта — в тарифе «До приказа».${pw.perYear ? ' Для ' + pw.cls + ' класса: 990 ₽ в год, доступ до приказа-' + pw.year + ' (' + pw.yearsTxt + ').' : ''}</p>
      <span class="pw-note">Оплата скоро — пока доступ открыт без ограничений.</span>
    </div>
    <button type="button" class="pw-btn-dark" data-pw-open="offer">Что входит</button>
  </div>`;
  const progRow = (p, hidden) => {
    const pname = p.name || p.n || '';
    const pcode = p.code || p.c || '';
    const pform = p.form || p.f || '';
    const hasMN = p.mn !== null && p.mn !== undefined;
    const st = hasMN ? statusOf(r.score, p.mn, p.md) : {k:'', t:'Нет данных', d:'медиана не указана'};
    const detail = `${pcode ? escapeHtml(pcode) + ' · ' : ''}${escapeHtml(pform || '—')} · минимум ${hasMN ? p.mn : '—'} · медиана ${p.md != null ? p.md : '—'} · максимум ${p.mx != null ? p.mx : '—'}${p.k ? ' · зачислено ' + p.k : ''}`;
    return `<div class="prog${hidden ? ' pw-extra' : ''}"${hidden ? ' hidden' : ''}>
      <div><div class="n">${escapeHtml(pname)}</div>
        <div class="d">${detail}</div></div>
      <div class="r"><span class="pill ${st.k}">${st.t}</span><div class="meta" style="margin-top:4px">${st.d}</div></div>
    </div>`;
  };
  const cards = r.top5.map((g, i) => {
    const top = statusOf(r.score, g.programs[0].mn, g.programs[0].md);
    if(i === 0){
      const totalAtVuz = (g.vuz.programs || []).length;
      const all = (g.vuz.programs || []).filter(p => programMatches(p, g.vuz));
      const freeItems = (all.length ? all : g.programs).slice().sort((a,b) => marginTo(r.score, b) - marginTo(r.score, a) || (b.md || 0) - (a.md || 0));
      const scopeTxt = freeItems.length === totalAtVuz ? 'Все направления вуза' : 'Направления под выбранные условия';
      const previewN = 12;
      const moreBtn = freeItems.length > previewN
        ? `<button type="button" class="pw-expand" data-pw-expand="free" aria-expanded="false" data-more="Показать все ${freeItems.length} ${plural(freeItems.length, ['направление','направления','направлений'])}">Показать все ${freeItems.length} ${plural(freeItems.length, ['направление','направления','направлений'])}</button>`
        : '';
      return `<article class="vuz pw-free-wrap">
        <div class="vh">
          <div style="display:flex;gap:10px;align-items:flex-start">
            <div class="pr">1</div>
            <div>
              <h3>${escapeHtml(g.vuz.vuz)}</h3>
              <div class="meta">${escapeHtml(g.vuz.city || '—')} · приоритет 1 · лучший выбор</div>
              <div class="pw-free-head"><span class="pw-badge pw-badge-free">Бесплатно · полный разбор</span><span class="pw-free-count">${scopeTxt}: ${freeItems.length} · сравнение с баллом ${r.score}</span></div>
            </div>
          </div>
          <div style="text-align:right"><span class="pill ${top.k}">${top.t}</span><div class="meta" style="margin-top:4px">${top.d}</div></div>
        </div>
        ${freeItems.map((p, idx) => progRow(p, idx >= previewN)).join('')}
        ${moreBtn}
      </article>`;
    }
    const matchingCount = (g.vuz.programs || []).filter(p => programMatches(p, g.vuz)).length;
    const restCount = Math.max(0, matchingCount - g.programs.length);
    return `<article class="vuz pw-locked-wrap">
      <div class="vh">
        <div style="display:flex;gap:10px;align-items:flex-start">
          <div class="pr">${i+1}</div>
          <div>
            <h3>${escapeHtml(g.vuz.vuz)}</h3>
            <div class="meta">${escapeHtml(g.vuz.city || '—')} · приоритет ${i+1}</div>
            <div class="pw-free-head" style="background:#fdf7e4"><span class="pw-badge pw-badge-lock">${LOCK_ICON} Платно · ${pw.planTag}</span><span class="pw-free-count">Бесплатно — только первый вуз маршрута</span></div>
          </div>
        </div>
        <div style="text-align:right"><span class="pill ${top.k}">${top.t}</span><div class="meta" style="margin-top:4px">${top.d}</div></div>
      </div>
      ${g.programs.map(p => progRow(p, false)).join('')}
      <div class="pw-lockbar">
        <div>
          <b>${restCount ? 'Ещё ' + restCount + ' ' + plural(restCount, ['направление','направления','направлений']) + ' и полный разбор этого вуза' : 'Полный разбор этого вуза'}</b>
          <span>Остальные 4 вуза маршрута, все направления, PDF и «что если» — в тарифе «До приказа».</span>
          <em>Оплата скоро — пока доступ открыт, смотри карточку ниже без ограничений.${pw.perYear ? ' Для ' + pw.cls + ' класса: 990 ₽ в год до приказа-' + pw.year + ' (' + pw.yearsTxt + ').' : ''}</em>
        </div>
        <button type="button" class="pw-btn-dark" data-pw-open="lockbar">${pw.cta}</button>
      </div>
    </article>`;
  }).join('');
  list.innerHTML = offerHtml + cards;
  window.dispatchEvent(new CustomEvent('pp:route-rendered', {detail:{route:r}}));
  res.scrollIntoView({behavior:'smooth',block:'start'});
}

function escapeHtml(s){return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function updateSide(){
  document.querySelectorAll('#stepsList div').forEach(d => {
    const s = +d.dataset.s;
    d.classList.toggle('on', s === state.step);
    d.classList.toggle('done', s < state.step);
  });
  const c = [...state.cities]; const ints = [...state.interests];
  $('#queryBox').innerHTML = `<div style="margin-bottom:4px"><b style="color:var(--ink)">${state.score}</b> баллов</div>
    <div>${c.length ? c.map(escapeHtml).join(', ') : 'Вся Россия'}</div>
    <div>${ints.length ? ints.map(k => INTERESTS[k].label).join(', ') : 'Любые интересы'}</div>
    <div>${FORMS[state.form]}</div>
    <div>${STRAT_LABEL[state.strategy]}</div>
    <div id="liveCount" style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);color:var(--ink);font-weight:700">${state.data ? 'Подходит: ' + progTxt(countEligibleAt(state.score)) : ''}</div>`;
}

const HINTS = [
  ['Шаг 1 из 5. Баллы', 'Введи сумму баллов ЕГЭ. Если пока не знаешь точно — поставь примерную.'],
  ['Шаг 2 из 5. Города', 'Выбери города, где хочешь учиться. Можно несколько или ничего — тогда вся Россия.'],
  ['Шаг 3 из 5. Интересы', 'Отметь сферы, которые интересны. Это сузит подбор; можно пропустить.'],
  ['Шаг 4 из 5. Форма обучения', 'Обычно выбирают очную. Можно оставить «Любая» — покажем все варианты.'],
  ['Шаг 5 из 5. Стратегия', '«Надёжно» — балл не ниже медианы зачисленных. «Баланс» — не ниже минимума. «Амбициозно» — можно ниже минимума до 15 баллов.']
];
function showStep(n){
  state.step = Math.max(0, Math.min(4, n));
  document.querySelectorAll('[data-step]').forEach(el => el.hidden = +el.dataset.step !== state.step);
  $('#prevBtn').hidden = state.step === 0;
  $('#nextBtn').hidden = state.step === 4;
  $('#buildBtn').hidden = state.step !== 4;
  $('#stepTitle').textContent = HINTS[state.step][0];
  $('#stepHint').textContent = HINTS[state.step][1];
  updateSide();
}

function makeChips(container, items, onPick, isOn){
  container.innerHTML = '';
  items.forEach(it => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip' + (isOn(it.value) ? ' on' : '');
    b.textContent = it.label;
    b.onclick = () => { onPick(it.value); b.classList.toggle('on', isOn(it.value)); updateSide(); };
    container.appendChild(b);
  });
}

const ROUTE_DATA_URL = 'https://gist.githubusercontent.com/pavel16236-ui/0c847c24e8d4820794bda9a0c313bd75/raw/route_data.json';

async function init(){
  const qbox = $('#queryBox'), wiz = $('#wizard'), nbtn = $('#nextBtn');
  if(qbox) qbox.innerHTML = '<div class="state-line" role="status"><span class="spinner" aria-hidden="true"></span> Загружаем данные приказов…</div>';
  if(wiz) wiz.setAttribute('aria-busy', 'true');
  if(nbtn) nbtn.disabled = true;
  try {
    let data = null, lastErr = null;
    for(let attempt = 0; attempt < 2; attempt++){
      try {
        const r = await fetch(ROUTE_DATA_URL);
        if(!r.ok) throw new Error('HTTP ' + r.status);
        data = await r.json();
        lastErr = null;
        break;
      } catch(err) { lastErr = err; }
    }
    if(!data) throw lastErr || new Error('Нет данных');
    state.data = data;
    window.PP_ROUTE_DATA = data;
  } catch(e) {
    if(wiz) wiz.setAttribute('aria-busy', 'false');
    const box = $('#queryBox');
    if(box) box.innerHTML = '<div class="state-error" role="alert"><b>Не удалось загрузить данные</b><span>Проверь соединение с интернетом и попробуй ещё раз.</span><button type="button" class="btn light" id="retryData">Повторить</button></div>';
    const retry = $('#retryData');
    if(retry) retry.onclick = () => location.reload();
    if(nbtn) nbtn.disabled = true;
    $('#stepHint').textContent = 'Данные приказов не загрузились. Нажми «Повторить» слева.';
    return;
  }
  if(wiz) wiz.setAttribute('aria-busy', 'false');
  if(nbtn) nbtn.disabled = false;
  const saved = (() => { try { return JSON.parse(localStorage.getItem('pp_route_v1') || 'null'); } catch(e){ return null; } })();
  const cities = [...new Set(state.data.vuzs.map(v => v.city).filter(Boolean))].sort((a,b) => a.localeCompare(b,'ru'));
  if(saved){
    state.score = saved.score || 240;
    state.strategy = saved.strategy || 'баланс';
    state.form = saved.form || 'any';
    (saved.cities || []).forEach(c => state.cities.add(c));
    (saved.interests || []).forEach(k => { if(INTERESTS[k]) state.interests.add(k); });
  }
  $('#score').value = state.score; $('#scoreRange').value = state.score;
  const syncScore = v => {
    let n = Math.max(100, Math.min(310, Math.round(+v || 0)));
    state.score = n; $('#score').value = n; $('#scoreRange').value = n; updateSide();
  };
  $('#score').oninput = e => syncScore(e.target.value);
  $('#scoreRange').oninput = e => syncScore(e.target.value);
  makeChips($('#cityChips'), cities.map(c => ({value:c, label:c})), v => { state.cities.has(v) ? state.cities.delete(v) : state.cities.add(v); }, v => state.cities.has(v));
  makeChips($('#interestChips'), Object.keys(INTERESTS).map(k => ({value:k, label:INTERESTS[k].label})), v => { state.interests.has(v) ? state.interests.delete(v) : state.interests.add(v); }, v => state.interests.has(v));
  makeChips($('#formChips'), Object.keys(FORMS).map(k => ({value:k, label:FORMS[k]})), v => { state.form = v; }, v => state.form === v);
  document.querySelectorAll('#strategy button').forEach(b => {
    b.classList.toggle('on', b.dataset.v === state.strategy);
    b.onclick = () => { state.strategy = b.dataset.v; document.querySelectorAll('#strategy button').forEach(x => x.classList.toggle('on', x === b)); updateSide(); };
  });
  $('#prevBtn').onclick = () => showStep(state.step - 1);
  $('#nextBtn').onclick = () => showStep(state.step + 1);
  $('#buildBtn').onclick = () => {
    const b = $('#buildBtn');
    if(!b || b.classList.contains('is-busy')) return;
    b.dataset.idleText = b.textContent;
    b.disabled = true; b.classList.add('is-busy'); b.textContent = 'Собираем маршрут…';
    requestAnimationFrame(() => setTimeout(() => {
      buildRoute(); renderRoute();
      b.disabled = false; b.classList.remove('is-busy'); b.textContent = b.dataset.idleText || 'Собрать маршрут';
    }, 90));
  };
  $('#editBtn').onclick = () => { showStep(0); $('#wizard').scrollIntoView({behavior:'smooth'}); };
  $('#saveBtn').onclick = () => {
    if(!state.route) buildRoute();
    try { localStorage.setItem('pp_route_v1', JSON.stringify(state.route)); }
    catch(e) { if(window.PPUI) PPUI.toast('Не удалось сохранить в этом браузере', 'error'); return; }
    location.href = '/cabinet.html';
  };
  $('#pdfBtn').onclick = () => window.print();
  if(window.PPHints) window.PPHints.bind($('#hintChips'), $('#hintAnswer'), () => state.route);
  showStep(0);
  if(saved && saved.top5 && saved.top5.length){ buildRoute(); renderRoute(); }
}
init();
