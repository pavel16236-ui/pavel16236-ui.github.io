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

  const scores = body && body.scores ? String(body.scores).slice(0, 2000) : '';
  const top = body && body.top ? String(body.top).slice(0, 40) : '';
  const klim = body && body.klim ? String(body.klim).slice(0, 300) : '';
  const klass = body && body.klass ? String(body.klass).slice(0, 10) : '9';
  const interest = body && body.interest ? String(body.interest).slice(0, 300) : '';
  if (!scores) return json({ error: 'empty' }, 400);

  const key = env.AI_API_KEY;
  if (!key) return json({ error: 'no_key' }, 500);

  const models = (env.AI_MODELS || 'nvidia/nemotron-3-super-120b-a12b:free').split(',').map(s => s.trim()).filter(Boolean);

  const system = [
    'Ты — спокойный российский профориентолог. Пишешь по-русски, для школьника и родителя.',
    'Тебе дают результаты скрининга RIASEC (Холланд) и типа Климова. Нужно дать разбор.',
    'Правила: не выдумывай цифры и не гарантируй поступление; не ставь диагнозы; не обещай "идеальную профессию".',
    'Структура ответа: 1) 2–3 предложения о сильных сторонах. 2) 3 направления (код РФ + название) с одной фразой почему.',
    '3) 3 конкретных шага на 30 дней для 9-классника. 4) одно честное предупреждение о том, чего скрининг не видит.',
    'Объём: до 200 слов. Без списков с решётками, без markdown-таблиц.'
  ].join(' ');

  const user = `Класс: ${klass}. Коды RIASEC (топ): ${top}. Баллы: ${scores}. Климов: ${klim}. Интересы/хобби: ${interest || 'не указаны'}.`;

  let lastErr = null;
  const ask = async (model) => {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://pyatnapyat.ru',
        'X-Title': 'Pyat na pyat prof test'
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.4,
        max_tokens: 500
      })
    });
    if (!r.ok) throw new Error(`${model}: ${r.status}`);
    const data = await r.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text || text.trim().length < 40) throw new Error(`${model}: empty`);
    return { text: text.trim(), model };
  };

  for (const model of models) {
    try {
      const winner = await ask(model);
      return json(winner);
    } catch (e) {
      lastErr = String(e).slice(0, 200);
    }
  }
  return json({ error: 'upstream', detail: lastErr }, 502);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}
