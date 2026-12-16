const RATE = new Map();
const LIMIT = 40;
function limited(ip) {
  const day = new Date().toISOString().slice(0, 10);
  const key = ip + '|' + day;
  const n = (RATE.get(key) || 0) + 1;
  RATE.set(key, n);
  return n > LIMIT;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (limited(ip)) return json({ error: 'rate_limit', message: 'Дневной лимит ИИ-запросов исчерпан' }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }

  const r = clampInt(body.r, 0, 100), m = clampInt(body.m, 0, 100), t = clampInt(body.t, 0, 100);
  const idp = clampInt(body.id, 0, 10);
  const subj3 = String(body.subj3 || 'третий предмет').slice(0, 40);
  const dir = String(body.dir || 'не указано').slice(0, 80);
  const total = r + m + t + idp;
  if (total <= 0) return json({ error: 'empty' }, 400);

  const key = env.AI_API_KEY;
  if (!key) return json({ error: 'no_key' }, 500);
  const models = (env.AI_MODELS || 'dots-studio/dots-3-note-preview:free').split(',').map(s => s.trim()).filter(Boolean);

  const system = [
    'Ты — российский консультант по поступлению. Отвечай по-русски, спокойно и конкретно.',
    'Тебе дают сумму баллов ЕГЭ (русский + профильная математика + третий предмет + ИД) и направление.',
    'Задача: честно оценить перспективы и дать план. ЗАПРЕЩЕНО гарантировать поступление, выдумывать цифры проходных и обещать бюджет.',
    'Структура: 1) короткая оценка суммы (сильная/средняя/слабая для каких групп вузов). 2) 3 группы вузов: реалистично / борьба / амбиция — без точных проходных, только ориентирами.',
    '3) 3 шага, как поднять сумму или расширить выбор. 4) одно честное предупреждение (квоты, олимпиадники, изменения правил). До 170 слов, без markdown-таблиц.'
  ].join(' ');

  const user = `Сумма: ${total} из 310. Русский ${r}, математика ${m}, ${subj3} ${t}, ИД ${idp}. Направление: ${dir}.`;

  let lastErr = null;
  for (const model of models) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://pyatnapyat.ru', 'X-Title': 'Pyat na pyat chances' },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.4, max_tokens: 450 })
      });
      if (!res.ok) { lastErr = `${model}: ${res.status}`; continue; }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (text && text.trim().length > 40) return json({ text: text.trim(), model });
      lastErr = `${model}: empty`;
    } catch (e) { lastErr = `${model}: ${String(e).slice(0, 80)}`; }
  }
  return json({ error: 'upstream', detail: lastErr }, 502);
}

function clampInt(v, min, max) {
  const n = Number.parseInt(v, 10);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, n));
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
