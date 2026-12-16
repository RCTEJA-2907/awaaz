// Awaaz API: turns report photos into a draft complaint.
// POST /analyse  {images:[{mime,data}], lang, gps:{lat,lng}, area, city}
//   -> {category, title, statement, area_guess}

const CATS = ['road', 'waste', 'water', 'light', 'noise', 'traffic', 'footpath', 'tree', 'other'];
const LANGS = { en: 'English', kn: 'Kannada', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', mr: 'Marathi', bn: 'Bengali' };
const MAX_IMAGES = 4;
const MAX_B64 = 2_000_000; // per image, about 1.5 MB of JPEG

function cors(origin, env) {
  const ok = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : null;
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function prompt({ lang, gps, area, city }) {
  return `You help a resident of ${city || 'an Indian city'}, India report a civic problem to the city. Look at the attached photo(s).
Return only JSON: {"category": one of ${JSON.stringify(CATS)}, "title": a factual title of at most 8 words, "statement": 2 to 3 plain sentences describing only what is visible, why it is a problem for residents (safety, health, access) and the fix requested, "area_guess": a street or area name ONLY if clearly readable on a sign in the photo, else ""}.
Write title and statement in ${LANGS[lang] || 'English'}. Do not invent details, names or numbers. If the photos show no civic problem, use category "other" and say so plainly.${gps ? ` Photo GPS: ${gps.lat}, ${gps.lng}.` : ''}${area ? ` Resident says the area is: ${String(area).slice(0, 120)}.` : ''}`;
}

async function gemini(env, req) {
  const parts = [{ text: prompt(req) }, ...req.images.map(i => ({ inline_data: { mime_type: i.mime, data: i.data } }))];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.2, maxOutputTokens: 600 } })
  });
  if (!r.ok) throw Object.assign(new Error('ai_upstream'), { status: r.status === 429 ? 429 : 502 });
  const out = await r.json();
  const text = out?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  return JSON.parse(text.replace(/^```(json)?|```$/g, '').trim());
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    const h = cors(origin, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: h ? 204 : 403, headers: h || {} });
    if (url.pathname === '/health') return json({ ok: true, ai: !!env.GEMINI_API_KEY }, 200, h || {});
    if (url.pathname !== '/analyse' || request.method !== 'POST') return json({ error: 'not_found' }, 404, h || {});
    if (!h) return json({ error: 'origin_not_allowed' }, 403, {});
    if (!env.GEMINI_API_KEY) return json({ error: 'ai_not_configured' }, 503, h);

    if (env.RL) {
      const { success } = await env.RL.limit({ key: request.headers.get('CF-Connecting-IP') || 'anon' });
      if (!success) return json({ error: 'rate_limited' }, 429, h);
    }

    let body;
    try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400, h); }
    const images = (Array.isArray(body.images) ? body.images : []).slice(0, MAX_IMAGES)
      .filter(i => i && /^image\/(jpeg|png|webp)$/.test(i.mime) && typeof i.data === 'string' && i.data.length < MAX_B64);
    if (!images.length) return json({ error: 'no_images' }, 400, h);
    const gps = body.gps && isFinite(body.gps.lat) && isFinite(body.gps.lng) ? { lat: +body.gps.lat, lng: +body.gps.lng } : null;

    try {
      const r = await gemini(env, { images, lang: LANGS[body.lang] ? body.lang : 'en', gps, area: body.area, city: typeof body.city === 'string' ? body.city.slice(0, 40) : '' });
      return json({
        category: CATS.includes(r?.category) ? r.category : 'other',
        title: String(r?.title || '').slice(0, 120),
        statement: String(r?.statement || '').slice(0, 1200),
        area_guess: String(r?.area_guess || '').slice(0, 120)
      }, 200, h);
    } catch (e) {
      return json({ error: e.message === 'ai_upstream' ? 'ai_upstream' : 'ai_bad_output' }, e.status || 502, h);
    }
  }
};
