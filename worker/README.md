# Awaaz API (Cloudflare Worker)

Free serverless backend for the website. It holds the AI key, so nothing secret is in the site or this repo.

- `POST /analyse`: photos in, draft complaint out (`category`, `title`, `statement`, `area_guess`).
- `GET /health`: shows whether the AI key is set.

AI: Google Gemini API, free tier (`GEMINI_MODEL` in `wrangler.toml`). Free-tier requests may be used by Google to improve its products; the photos are posted publicly anyway.

Protection: only origins in `ALLOWED_ORIGINS` can call it, max 4 images per request, and 8 requests per minute per IP.

## Deploy (one time)

1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick `awaaz`, set the root directory to `worker`.
2. In the Worker's Settings → Variables and Secrets, add a secret `GEMINI_API_KEY` (from Google AI Studio → Get API key).
3. Copy the Worker URL (`https://awaaz-api.<you>.workers.dev`) into `AI_API` in `web/index.html`.

Every push to `main` that touches `worker/` redeploys it.
