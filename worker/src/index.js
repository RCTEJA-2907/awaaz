// Awaaz API: turns report photos into a draft complaint using Claude.
// POST /analyse  {images:[{mime,data}], lang, gps:{lat,lng}, area, city}
//   -> {category, title, statement, area_guess}
import Anthropic from '@anthropic-ai/sdk';
import { submit, image, admin, refreshToken, igToken, igWhoami } from './instagram.js';

const CATS = ['road', 'waste', 'water', 'light', 'noise', 'traffic', 'footpath', 'tree', 'other'];
const LANGS = { en: 'English', kn: 'Kannada', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', mr: 'Marathi', bn: 'Bengali' };
const MAX_IMAGES = 4;
const MAX_B64 = 2_000_000; // per image, about 1.5 MB of JPEG
// Models that accept server-side refusal fallbacks (Haiku does not)
const FALLBACK_MODELS = /^claude-(opus-5|fable-5|sonnet-5-5)/;

const SCHEMA = {
  type: 'object',
  properties: {
    category: { type: 'string', enum: CATS },
    title: { type: 'string', description: 'Factual title, at most 8 words' },
    statement: { type: 'string', description: '2 to 3 plain sentences' },
    area_guess: { type: 'string', description: 'Street or area name only if clearly readable on a sign, else empty' }
  },
  required: ['category', 'title', 'statement', 'area_guess'],
  additionalProperties: false
};

function cors(origin, env) {
  const ok = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(origin);
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : null;
}
const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

function prompt({ lang, gps, area, city }) {
  return `You help a resident of ${city || 'an Indian city'}, India report a civic problem to the city. Look at the attached photo(s) and fill in the JSON fields.
- category: the best match from the allowed values.
- title: a factual title of at most 8 words.
- statement: 2 to 3 plain sentences describing only what is visible, why it is a problem for residents (safety, health, access) and the fix requested.
- area_guess: a street or area name only if clearly readable on a sign in a photo, otherwise "".
Write title and statement in ${LANGS[lang] || 'English'}. Do not invent details, names or numbers. If the photos show no civic problem, use category "other" and say so plainly.${gps ? `\nPhoto GPS: ${gps.lat}, ${gps.lng}.` : ''}${area ? `\nResident says the area is: ${String(area).slice(0, 120)}.` : ''}`;
}

async function draft(env, req) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const model = env.CLAUDE_MODEL || 'claude-haiku-5-5';
  const params = {
    model,
    max_tokens: 2000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        ...req.images.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.mime, data: i.data } })),
        { type: 'text', text: prompt(req) }
      ]
    }]
  };
  const res = FALLBACK_MODELS.test(model)
    ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    : await client.messages.create(params);
  if (res.stop_reason === 'refusal') throw Object.assign(new Error('ai_refused'), { status: 422 });
  const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
  return JSON.parse(text);
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshToken(env));
  },
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin') || '';
    const h = cors(origin, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: h ? 204 : 403, headers: h || {} });
    if (url.pathname === '/health') {
      const out = { ok: true, ai: !!env.ANTHROPIC_API_KEY, model: env.CLAUDE_MODEL, instagram: !!(env.STORE && await igToken(env)), review: env.AUTO_PUBLISH !== 'true' };
      if (out.instagram && url.searchParams.get('deep') === '1') out.instagram_account = await igWhoami(env);
      return json(out, 200, h || {});
    }
    if (url.pathname.startsWith('/img/') && request.method === 'GET') return image(env, url.pathname.slice(5));
    if (url.pathname === '/admin') return admin(env, url.origin, request);
    if (url.pathname === '/post' && request.method === 'POST') {
      if (!h) return json({ error: 'origin_not_allowed' }, 403, {});
      if (!env.STORE) return json({ error: 'storage_not_configured' }, 503, h);
      if (env.RL) { const { success } = await env.RL.limit({ key: 'post:' + (request.headers.get('CF-Connecting-IP') || 'anon') }); if (!success) return json({ error: 'rate_limited' }, 429, h); }
      let body; try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400, h); }
      const [status, out] = await submit(env, url.origin, body);
      return json(out, status, h);
    }
    if (url.pathname !== '/analyse' || request.method !== 'POST') return json({ error: 'not_found' }, 404, h || {});
    if (!h) return json({ error: 'origin_not_allowed' }, 403, {});
    if (!env.ANTHROPIC_API_KEY) return json({ error: 'ai_not_configured' }, 503, h);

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
      const r = await draft(env, { images, lang: LANGS[body.lang] ? body.lang : 'en', gps, area: body.area, city: typeof body.city === 'string' ? body.city.slice(0, 40) : '' });
      return json({
        category: CATS.includes(r?.category) ? r.category : 'other',
        title: String(r?.title || '').slice(0, 120),
        statement: String(r?.statement || '').slice(0, 1200),
        area_guess: String(r?.area_guess || '').slice(0, 120)
      }, 200, h);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json({ error: 'ai_busy' }, 429, h);
      if (e instanceof Anthropic.AuthenticationError) return json({ error: 'ai_key_invalid' }, 502, h);
      if (e instanceof Anthropic.APIError) return json({ error: 'ai_upstream' }, 502, h);
      return json({ error: e.message === 'ai_refused' ? 'ai_refused' : 'ai_bad_output' }, e.status || 502, h);
    }
  }
};
