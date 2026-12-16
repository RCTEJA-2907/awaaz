// Instagram publishing for @awaaz_india_2026 (Instagram API with Instagram Login).
// Slides are stored in KV and served at /img/... so Instagram can fetch them by URL.

const MAX_SLIDES = 10;
const MAX_SLIDE_B64 = 2_000_000;
const DAY = 86400;

const b64ToBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function igToken(env) {
  const raw = (await env.STORE.get('ig_token')) || env.IG_TOKEN || '';
  // Tolerate copy-paste noise: whitespace, quotes, a "Bearer " prefix.
  return raw.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '').trim();
}

// Instagram Login tokens (start with "IG") use graph.instagram.com. Tokens from
// Meta's Unified login / Facebook login are Facebook tokens and use graph.facebook.com.
const isIgToken = t => /^IG/.test(t);
const apiBase = (env, t) => isIgToken(t) ? env.IG_API : (env.FB_API || 'https://graph.facebook.com/v26.0');

async function account(env) {
  const t = await igToken(env);
  if (isIgToken(t)) {
    const me = await ig(env, '/me', { fields: 'user_id,username' }, 'GET');
    return { uid: me.user_id || me.id, username: me.username };
  }
  if (!env.IG_USER_ID) throw new Error('IG_USER_ID not set');
  const a = await ig(env, '/' + env.IG_USER_ID, { fields: 'username' }, 'GET');
  return { uid: env.IG_USER_ID, username: a.username };
}

async function ig(env, path, params, method = 'POST') {
  const token = await igToken(env);
  const url = new URL(apiBase(env, token) + path);
  const body = new URLSearchParams({ ...params, access_token: token });
  const r = method === 'GET'
    ? await fetch(url + '?' + body)
    : await fetch(url, { method, body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw Object.assign(new Error(j.error?.message || 'instagram_error'), { ig: j.error });
  return j;
}

// Used by /health?deep=1: proves the token works without publishing anything.
export async function igWhoami(env) {
  const kind = isIgToken(await igToken(env)) ? 'instagram' : 'facebook';
  try { const a = await account(env); return { ok: true, kind, username: a.username }; }
  catch (e) { return { ok: false, kind, error: e.message }; }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitReady(env, id) {
  for (let i = 0; i < 12; i++) {
    const { status_code } = await ig(env, '/' + id, { fields: 'status_code' }, 'GET');
    if (status_code === 'FINISHED') return;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error('container_' + status_code.toLowerCase());
    await sleep(2500);
  }
  throw new Error('container_timeout');
}

export async function publish(env, origin, sub) {
  const { uid } = await account(env);
  const urls = Array.from({ length: sub.n }, (_, i) => `${origin}/img/${sub.id}/${i}.jpg`);
  let creation;
  if (urls.length === 1) {
    creation = (await ig(env, `/${uid}/media`, { image_url: urls[0], caption: sub.caption })).id;
  } else {
    const kids = [];
    for (const u of urls) kids.push((await ig(env, `/${uid}/media`, { image_url: u, is_carousel_item: 'true' })).id);
    for (const k of kids) await waitReady(env, k);
    creation = (await ig(env, `/${uid}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption: sub.caption })).id;
  }
  await waitReady(env, creation);
  const { id } = await ig(env, `/${uid}/media_publish`, { creation_id: creation });
  const { permalink } = await ig(env, '/' + id, { fields: 'permalink' }, 'GET').catch(() => ({}));
  return { media_id: id, permalink: permalink || '' };
}

// POST /post  {slides:[base64 jpeg], caption, meta}
export async function submit(env, origin, body) {
  const slides = (Array.isArray(body.slides) ? body.slides : []).slice(0, MAX_SLIDES).filter(s => typeof s === 'string' && s.length < MAX_SLIDE_B64);
  if (!slides.length) return [400, { error: 'no_slides' }];
  const caption = String(body.caption || '').slice(0, 2200);
  const id = rid();
  await Promise.all(slides.map((s, i) => env.STORE.put(`img/${id}/${i}.jpg`, b64ToBytes(s), { expirationTtl: 3 * DAY })));
  const meta = body.meta && typeof body.meta === 'object' ? JSON.parse(JSON.stringify(body.meta).slice(0, 4000) || '{}') : {};
  const sub = { id, n: slides.length, caption, meta, ts: Date.now(), status: 'pending' };
  if (env.AUTO_PUBLISH === 'true' && (await igToken(env))) {
    try { Object.assign(sub, await publish(env, origin, sub), { status: 'published' }); }
    catch (e) { sub.status = 'pending'; sub.error = e.message; }
  }
  await env.STORE.put(`sub/${id}`, JSON.stringify(sub), { expirationTtl: 3 * DAY });
  return [200, { id, status: sub.status, permalink: sub.permalink || '' }];
}

export async function image(env, key) {
  const v = await env.STORE.get('img/' + key, 'arrayBuffer');
  return v ? new Response(v, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' } }) : new Response('not found', { status: 404 });
}

// Weekly cron: long-lived tokens last 60 days; refreshing resets the clock.
export async function refreshToken(env) {
  const token = await igToken(env);
  if (!token || !isIgToken(token)) return; // Facebook system-user tokens don't expire
  const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  const j = await r.json().catch(() => ({}));
  if (j.access_token) await env.STORE.put('ig_token', j.access_token);
}

/* ---------- review page ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function admin(env, origin, request) {
  const url = new URL(request.url);
  const f = request.method === 'POST' ? await request.formData() : null;
  // The key can come from the link (?key=) or from the sign-in form, which avoids
  // problems with symbols like + & # in a typed URL. Whitespace from pasting is ignored.
  const key = String(f?.get('key') || url.searchParams.get('key') || '').trim();
  const want = String(env.ADMIN_KEY || env.ADMIN_PASSWORD || '').trim(); // either name works
  if (!want || key !== want) {
    const msg = key ? '<p class="err">That key does not match. Check for a missing or extra character.</p>' : '';
    return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Awaaz review</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0 auto;max-width:420px;padding:32px 16px}input,button{font:inherit;padding:10px 14px;border-radius:10px;border:1px solid #ccc;width:100%;box-sizing:border-box;margin:6px 0}button{background:#ffd23f;border:0;cursor:pointer}.err{color:#c00}</style></head>
<body><h1>Awaaz review</h1>${want ? '' : '<p class="err">ADMIN_KEY is not set on the Worker yet.</p>'}${msg}<form method="post" action="/admin"><label>Admin key<input type="password" name="key" autocomplete="current-password" autofocus></label><button>Open review page</button></form></body></html>`,
      { status: want ? 401 : 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store' } });
  }
  let note = '';
  if (f && f.get('id')) {
    const id = String(f.get('id') || ''), act = String(f.get('act') || '');
    const raw = await env.STORE.get('sub/' + id);
    if (raw) {
      const sub = JSON.parse(raw);
      if (act === 'approve' && sub.status !== 'published') {
        try { Object.assign(sub, await publish(env, origin, sub), { status: 'published', error: '' }); note = 'Published.'; }
        catch (e) { sub.error = e.message; note = 'Instagram error: ' + e.message; }
      } else if (act === 'reject') { sub.status = 'rejected'; note = 'Rejected.'; }
      await env.STORE.put('sub/' + id, JSON.stringify(sub), { expirationTtl: 3 * DAY });
    }
  }
  const list = await env.STORE.list({ prefix: 'sub/' });
  const subs = (await Promise.all(list.keys.map(k => env.STORE.get(k.name)))).filter(Boolean).map(JSON.parse).sort((a, b) => b.ts - a.ts);
  const card = s => `<section><div class="imgs">${Array.from({ length: s.n }, (_, i) => `<img src="/img/${esc(s.id)}/${i}.jpg" loading="lazy" alt="">`).join('')}</div>
    <p><b>${esc(s.status)}</b> · ${esc(new Date(s.ts).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))}${s.permalink ? ` · <a href="${esc(s.permalink)}">view post</a>` : ''}${s.error ? ` · <span class="err">${esc(s.error)}</span>` : ''}</p>
    <pre>${esc(s.caption)}</pre>
    ${s.status === 'pending' ? `<form method="post" action="/admin"><input type="hidden" name="key" value="${esc(key)}"><input type="hidden" name="id" value="${esc(s.id)}"><button name="act" value="approve">Approve and post</button> <button name="act" value="reject" class="no">Reject</button></form>` : ''}</section>`;
  return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Awaaz review</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0 auto;max-width:760px;padding:16px}section{border:1px solid #ddd;border-radius:12px;padding:12px;margin:12px 0}.imgs{display:flex;gap:6px;overflow-x:auto}.imgs img{height:160px;border-radius:8px}pre{white-space:pre-wrap;background:#f5f5f5;padding:8px;border-radius:8px}button{font:inherit;padding:10px 16px;border-radius:99px;border:0;background:#ffd23f;cursor:pointer}.no{background:#eee}.err{color:#c00}.note{background:#ffd23f;padding:8px 12px;border-radius:8px}</style></head>
<body><h1>Awaaz review queue</h1>${note ? `<p class="note">${esc(note)}</p>` : ''}${subs.length ? subs.map(card).join('') : '<p>No reports in the last 3 days.</p>'}</body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' } });
}
