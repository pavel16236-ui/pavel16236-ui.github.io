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
  let body; try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }

  const q = String(body.q || '').slice(0, 500);
  const ctx = body.ctx && typeof body.ctx === 'object' ? body.ctx : {};
  if (!q) return json({ error: 'empty' }, 400);

  const key = env.AI_API_KEY;
  if (!key) return json({ error: 'no_key' }, 500);
  const models = (env.AI_MODELS || 'dots-studio/dots-3-note-preview:free').split(',').map(s => s.trim()).filter(Boolean);

  const system = [
    'Ты — «Штурман», помощник по поступлению в российские вузы. Отвечай по-русски, кратко (до 120 слов), спокойно.',
    'Опирайся ТОЛЬКО на контекст пользователя ниже. Если данных нет — честно скажи, чего не хватает, и предложи, что внести.',
    'Не гарантируй поступление, не выдумывай проходные баллы и даты. Не давай медицинских/юридических заключений.',
    'Если вопрос про июль — напоминай: списки 27.07, согласие до 01.08 12:00 (приоритет) и до 05.08 12:00 (основной), даты сверять ежегодно.',
    'Структура: 1–2 предложения ответа, затем до 3 коротких шагов.'
  ].join(' ');

  const user = `КОНТЕКСТ (JSON): ${JSON.stringify(ctx).slice(0, 3000)}\n\nВОПРОС: ${q}`;

  let lastErr = null;
  // OpenRouter free-модели (0 ₽)
  for (const model of models) {
    try {
      const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://pyatnapyat.ru', 'X-Title': 'Pyat na pyat shturman' },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], temperature: 0.3, max_tokens: 400 })
      });
      if (!r.ok) { lastErr = `${model}: ${r.status}`; continue; }
      const data = await r.json();
      const text = data?.choices?.[0]?.message?.content;
      if (text && text.trim().length > 20) return json({ text: text.trim(), model });
      lastErr = `${model}: empty`;
    } catch (e) { lastErr = `${model}: ${String(e).slice(0, 80)}`; }
  }
  return json({ error: 'upstream', detail: lastErr }, 502);
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
