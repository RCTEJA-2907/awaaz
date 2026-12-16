# Awaaz

Raise civic concerns with photos. Anyone can report a local problem (bad roads, garbage, noise, traffic and more). Awaaz drafts the complaint from the photos, walks the reporter through filing it from their own email, WhatsApp and the city's grievance portal, and ends with a public Instagram post that tags the area's officials.

Pilot city: Bengaluru. Languages: English, Kannada, Hindi.

## Layout

- `web/index.html`: the website, a single static page (no build step yet). Home is a feed of reported issues with category filters; "Raise a concern" opens the reporting flow in an overlay.
  - `CITY` and `ROUTES` near the top of the script hold the city's channels and which filing steps each issue type gets. New cities should become data files.
  - `T` holds the UI strings per language.

## Status

Prototype. Not yet real:
- AI drafting uses the Claude artifact `sample` capability, so it only works when the page runs inside claude.ai. A public launch needs its own AI endpoint.
- Instagram posting is simulated. The issues feed uses the artifact `db` capability inside claude.ai and shows sample issues elsewhere; production needs a database (e.g. Cloudflare D1 free tier). Production needs a small backend using the Instagram Graph API.
- Zone engineer emails, the Sahaaya link and MLA Instagram handles are unverified placeholders.

## Run locally

Open `web/index.html` in a browser, or serve the folder: `npx serve web`.
