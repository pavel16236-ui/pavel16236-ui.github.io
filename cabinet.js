const $ = s => document.querySelector(s);
const fmt = n => new Intl.NumberFormat('ru-RU').format(n);
const plural = (n, forms) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? forms[2] : b > 1 && b < 5 ? forms[1] : b === 1 ? forms[0] : forms[2]; };
const vuzTxt = n => `${n} ${plural(n, ['вуз','вуза','вузов'])}`;
const progTxt = n => `${fmt(n)} ${plural(n, ['направление','направления','направлений'])}`;
const FORMS = {any:'Любая', 'очная':'Очная', 'очно-заочная':'Очно-заочная', 'заочная':'Заочная'};
const STRAT = {'надежно':'Надёжно','баланс':'Баланс','амбициозно':'Амбициозно'};
const INTERESTS = {it:'IT и цифра',engineering:'Инженерия',medicine:'Медицина',economics:'Экономика и право',pedagogy:'Педагогика',science:'Наука',creative:'Творчество и медиа',sport:'Спорт и сервис'};
const EGE_SUBJECTS = [
  ['russian','Русский язык'],['math','Математика (профиль)'],['physics','Физика'],['chemistry','Химия'],['biology','Биология'],['informatics','Информатика'],['history','История'],['social','Обществознание'],['foreign','Иностранный язык'],['literature','Литература'],['geography','География']
];
const OLYMPIADS = [
  ['vsosh','ВсОШ'],['vysshaya-proba','Высшая проба'],['lomonosov','Ломоносов'],['fizteh','Физтех'],['itmo','Олимпиада ИТМО'],['kutafina','Кутафинская'],['vsevolimp','Всесибирская'],['other','Другая / своя']
];
const QUESTS = [
  {id:'profile', t:'Кто я', s:'класс, город, цель'},
  {id:'scores', t:'ЕГЭ и баллы', s:'сумма баллов'},
  {id:'route', t:'Маршрут', s:'5 вузов и направления'},
  {id:'calc', t:'Калькулятор', s:'первичные → тестовые'},
  {id:'id', t:'Достижения', s:'калькулятор ИД'},
  {id:'done', t:'Первый шаг', s:'сохранить маршрут'}
];
function load(k, def){ try{ return JSON.parse(localStorage.getItem(k)) ?? def; }catch(e){ return def; } }
function save(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function esc(s){ return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function statusFor(score, mn, md){
  if(score >= md) return {label:'Выше медианы', cls:'good', delta: score - md ? `+${score - md} к медиане` : 'на уровне медианы'};
  if(score >= mn) return {label:'Ниже медианы', cls:'mid', delta:`${score - md} к медиане`};
  return {label:`Нужно +${mn - score}`, cls:'risk', delta:'ниже минимума'};
}
function topStatus(g){
  const p = g.programs && g.programs[0];
  return p ? statusFor(route.score, p.mn, p.md) : {label:'Нет данных', cls:'', delta:''};
}

const route = load('pp_route_v1', null);
let profile = Object.assign({name:'', cls:'', score:'', city:'', goal:'бюджет', egeSubjects:[], olympiads:[]}, load('pp_profile_v1', {}) || {});
let quest = load('pp_quest_v1', {});
if(route && !profile.score) profile.score = route.score || '';

function renderQuest(){
  const done = {
    profile: !!(profile.cls || profile.city),
    scores: !!profile.score,
    route: !!(route && route.top5 && route.top5.length),
    calc: !!quest.calc,
    id: !!quest.id,
    done: !!quest.done || !!(route && route.top5 && route.top5.length)
  };
  $('#questSteps').innerHTML = QUESTS.map(q => `
    <button type="button" class="step ${done[q.id]?'done':''}" data-quest="${q.id}" style="text-align:left;cursor:pointer;font:inherit;color:inherit;border:1px solid ${done[q.id]?'transparent':'var(--line)'};${done[q.id]?'background:var(--ok)':''}">
      <b>${done[q.id]?'✓ ':''}${q.t}</b><small>${q.s}</small>
    </button>`).join('');
  document.querySelectorAll('[data-quest]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.quest;
      if(['calc','id'].includes(id)){ quest[id] = !quest[id]; save('pp_quest_v1', quest); renderQuest(); }
      else if(id === 'profile'){ showPanel('profile'); }
      else if(id === 'scores'){ showPanel('profile'); $('#pScore').focus(); }
      else if(id === 'route'){ showPanel('route'); }
    };
  });
  const n = Object.values(done).filter(Boolean).length;
  const pct = Math.round(n / QUESTS.length * 100);
  const todo = !done.profile ? 'Заполни профиль: класс и город — это займёт минуту.' : !done.scores ? 'Укажи сумму баллов ЕГЭ — маршрут станет точнее.' : !done.route ? 'Собери маршрут из 5 вузов: баллы уже есть.' : 'Маршрут сохранён. Следующий шаг — выбрать 1–3 приоритетных вуза и следить за сроками подачи.';
  $('#todoNote').textContent = todo;
  return pct;
}

function pwTerm(){
  if (window.PPPaywall && window.PPPaywall.term) return window.PPPaywall.term();
  return { cls:'11', known:true, year:2027, years:1, perYear:false, yearsTxt:'1 год', planTag:'До приказа · 990 ₽ разово', badgePro:'Все 5 вузов — 990 ₽ до приказа', cta:'Открыть все 5 вузов — 990 ₽ до приказа' };
}

function renderPlan(){
  const has = !!(route && route.top5 && route.top5.length);
  $('#planStatus').textContent = has ? 'Маршрут собран' : 'Маршрут не собран';
  $('#planStatus').className = 'status ' + (has ? 'good' : '');
  $('#nextTitle').textContent = has ? 'Маршрут готов' : (!profile.cls ? 'Расскажи о себе' : 'Собери маршрут');
  $('#nextText').textContent = has ? `${vuzTxt(route.top5.length)} · ${progTxt(route.n)} · ${route.score} баллов · стратегия «${STRAT[route.strategy] || 'Баланс'}»` : 'Укажи класс, баллы и город — соберём маршрут из 5 вузов.';
  $('#nextBtn').textContent = has ? 'Пересобрать маршрут →' : 'Найти направление →';
  const pct = has ? 100 : (profile.cls || profile.city ? 35 : 0);
  $('#routeProgress').style.width = pct + '%';
  $('#routeProgressLabel').textContent = pct + '%';
  $('#routeSummary').textContent = has ? `Балл ${route.score} · ${(route.cities||[]).length ? route.cities.join(', ') : 'Вся Россия'} · ${STRAT[route.strategy]||'Баланс'}` : 'Маршрут ещё не собран. Это займёт пару минут: баллы, города, интересы, форма и стратегия.';
  $('#planActions').hidden = !has;
  const pwt = pwTerm();
  const planPwLock = `<span class="pw-badge pw-badge-lock">${pwt.planTag}</span>`;
  const planNote = `Оплата скоро — пока доступ открыт. Остальные 4 вуза, PDF и «что если» войдут в тариф «До приказа»${pwt.perYear ? ': 990 ₽ в год до приказа-' + pwt.year + ' (' + pwt.yearsTxt + ')' : ''}.`;
  $('#planVuzList').innerHTML = has ? route.top5.map((g,i) => { const st = topStatus(g); const pw = i===0 ? '<span class="pw-badge pw-badge-free">Бесплатно · открыт целиком</span>' : planPwLock; return `<div class="prog"><div><div class="n">${i+1}. ${esc(g.vuz.vuz)}</div><div class="d">${esc(g.vuz.city||'—')} · направлений: ${g.programs.length}</div><div style="margin-top:5px">${pw}</div></div><div style="text-align:right"><span class="status ${st.cls}">${st.label}</span><div class="meta" style="margin-top:3px">${st.delta}</div></div></div>`; }).join('') + `<div class="pw-cab-note"><span class="pw-badge pw-badge-free">1 вуз бесплатно</span><span class="pw-badge pw-badge-lock">${pwt.badgePro}</span><span class="pw-note" style="margin:0;flex:1 1 100%">${planNote}</span><button type="button" class="pw-link-btn" data-pw-open="cabinet">Что входит →</button></div>` : '';
}

function renderRoute(){
  const has = !!(route && route.top5 && route.top5.length);
  $('#routeEmpty').hidden = has;
  $('#routeFull').hidden = !has;
  if(!has) return;
  $('#routeBig').textContent = `${vuzTxt(route.top5.length)} · ${progTxt(route.n)}`;
  $('#routeSub').textContent = `${route.score} баллов · ${(route.cities||[]).length ? route.cities.join(', ') : 'Вся Россия'} · ${FORMS[route.form]||'Любая'} · ${STRAT[route.strategy]||'Баланс'}`;
  const ints = (route.interests||[]).map(k => INTERESTS[k] || k);
  $('#routeChips').innerHTML = (ints.length ? ints : ['Любые интересы']).map(x => `<span class="chip on">${esc(x)}</span>`).join('');
  const pwt = pwTerm();
  const lockedBadge = `<span class="pw-badge pw-badge-lock">Платно · ${pwt.planTag}</span>`;
  const freeBadge = '<div class="pw-free-head"><span class="pw-badge pw-badge-free">Бесплатно · полный разбор</span><span class="pw-free-count">все направления — на странице маршрута</span></div>';
  const lockedHead = `<div class="pw-free-head" style="background:#fdf7e4">${lockedBadge}<span class="pw-free-count">бесплатно — только первый вуз</span></div>`;
  const lockEm = `Оплата скоро — пока доступ открыт${pwt.perYear ? ' · для ' + pwt.cls + ' класса 990 ₽ в год до приказа-' + pwt.year + ' (' + pwt.yearsTxt + ')' : ''}.`;
  $('#vuzList').innerHTML = route.top5.map((g,i) => {
    const top = topStatus(g);
    const pwHead = i===0 ? freeBadge : lockedHead;
    const pwFoot = i===0 ? '' : `<div class="pw-lockbar"><div><b>Полный разбор этого вуза — в «До приказа»</b><span>Остальные 4 вуза маршрута, все направления, PDF и «что если».</span><em>${lockEm}</em></div><button type="button" class="pw-btn-dark" data-pw-open="cabinet">${pwt.cta}</button></div>`;
    return `
    <article class="vuz">
      <div class="vh">
        <div><h4>${i+1}. ${esc(g.vuz.vuz)}</h4><div class="meta">${esc(g.vuz.city||'—')} · приоритет ${i+1}${i===0?' · лучший выбор':''}</div>${pwHead}</div>
        <div style="text-align:right"><span class="status ${top.cls}">${top.label}</span><div class="meta" style="margin-top:3px">${top.delta}</div></div>
      </div>
      ${(g.programs||[]).map(p => { const st = statusFor(route.score, p.mn, p.md); return `<div class="prog"><div><div class="n">${esc(p.name)}</div><div class="d">${p.code ? esc(p.code) + ' · ' : ''}${esc(p.form)} · минимум ${p.mn} · медиана ${p.md}${p.k ? ' · зачислено ' + p.k : ''}</div></div><div style="text-align:right"><span class="status ${st.cls}">${st.label}</span><div class="meta" style="margin-top:3px">${st.delta}</div></div></div>`; }).join('')}
      ${pwFoot}
    </article>`;
  }).join('');
}

function chipList(container, items, selected){
  if(!container) return;
  var sel = Array.isArray(selected) ? selected : [];
  container.innerHTML = items.map(function(it){
    var on = sel.indexOf(it[0]) !== -1;
    return `<button type="button" class="chip${on?' on':''}" data-chip-value="${esc(it[0])}" aria-pressed="${on?'true':'false'}">${esc(it[1])}</button>`;
  }).join('');
}
function selectedChips(container){
  return container ? Array.prototype.slice.call(container.querySelectorAll('.chip.on')).map(function(b){ return b.dataset.chipValue; }) : [];
}
function renderProfileChips(){
  chipList($('#pEgeSubjects'), EGE_SUBJECTS, profile.egeSubjects || []);
  chipList($('#pOlympiads'), OLYMPIADS, profile.olympiads || []);
  [['#pEgeSubjects'], ['#pOlympiads']].forEach(function(pair){
    var c = $(pair[0]);
    if(c && !c.dataset.bound){
      c.dataset.bound = '1';
      c.addEventListener('click', function(e){
        var b = e.target.closest('.chip'); if(!b) return;
        b.classList.toggle('on');
        b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false');
      });
    }
  });
}
function renderProfile(){
  $('#pName').value = profile.name || '';
  $('#pClass').value = profile.cls || '';
  $('#pScore').value = profile.score || '';
  $('#pCity').value = profile.city || '';
  $('#pGoal').value = profile.goal || 'бюджет';
  renderProfileChips();
}

function showPanel(id){
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === 'panel-' + id));
  document.querySelectorAll('aside.menu a[data-panel]').forEach(a => a.classList.toggle('on', a.dataset.panel === id));
  document.querySelectorAll('[data-goto]').forEach(b => { if(b.dataset.goto === id) b.classList.add('on'); });
  if(id === 'profile') renderProfile();
  window.scrollTo({top:0, behavior:'smooth'});
}

document.querySelectorAll('aside.menu a[data-panel]').forEach(a => {
  a.onclick = e => { e.preventDefault(); showPanel(a.dataset.panel); };
});
document.querySelectorAll('[data-goto]').forEach(b => {
  b.onclick = e => {
    if(b.tagName === 'A'){ e.preventDefault(); }
    showPanel(b.dataset.goto);
  };
});
$('#saveProfile').onclick = () => {
  profile = {
    name:$('#pName').value.trim(),
    cls:$('#pClass').value,
    score:$('#pScore').value ? Math.max(100, Math.min(310, +$('#pScore').value)) : '',
    city:$('#pCity').value.trim(),
    goal:$('#pGoal').value,
    egeSubjects: selectedChips($('#pEgeSubjects')),
    olympiads: selectedChips($('#pOlympiads'))
  };
  save('pp_profile_v1', profile);
  $('#profileMsg').textContent = 'Сохранено ✓';
  renderPlan(); renderQuest(); renderProfile();
  window.dispatchEvent(new CustomEvent('pp:profile-updated'));
  setTimeout(() => { $('#profileMsg').textContent = ''; }, 2500);
};
window.addEventListener('pp:profile-updated', function(){
  profile = Object.assign({name:'', cls:'', score:'', city:'', goal:'бюджет', egeSubjects:[], olympiads:[]}, load('pp_profile_v1', {}) || {});
  renderProfile(); renderPlan(); renderRoute(); renderQuest();
});
if(window.PPHints) window.PPHints.bind($('#hintChips'), $('#hintAnswer'), () => route);
renderProfile(); renderPlan(); renderRoute(); renderQuest();
if(location.hash){ const id = location.hash.slice(1); if(document.getElementById('panel-' + id)) showPanel(id); }
