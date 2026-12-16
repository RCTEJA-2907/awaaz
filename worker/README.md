# Awaaz API (Cloudflare Worker)

Free serverless backend for the website. It holds the AI key, so nothing secret is in the site or this repo.

- `POST /analyse`: photos in, draft complaint out (`category`, `title`, `statement`, `area_guess`).
- `GET /health`: shows whether the AI key is set.

AI: Claude API via the official `@anthropic-ai/sdk`, with structured JSON output. The model is `CLAUDE_MODEL` in `wrangler.toml`: `claude-haiku-5-5` (default, lowest cost) or `claude-opus-5-5` (most capable, about 40x the cost per report).

Protection: only origins in `ALLOWED_ORIGINS` can call it, max 4 images per request, and 8 requests per minute per IP.

## Deploy (one time)

1. Cloudflare dashboard → Workers & Pages → Create → Import a repository → pick `awaaz`, set the root directory to `worker`.
2. In the Worker's Settings → Variables and Secrets, add a **Secret** named `ANTHROPIC_API_KEY` (create the key at platform.claude.com → API keys). Set a monthly spend limit there too.
3. Copy the Worker URL (`https://awaaz-api.<you>.workers.dev`) into `AI_API` in `web/index.html`.

Every push to `main` that touches `worker/` redeploys it. Check it with `GET /health` (`"ai": true` once the key is set).

Local dev: put `ANTHROPIC_API_KEY=...` in `worker/.dev.vars` (git-ignored) and run `npm run dev`.
