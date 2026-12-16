# City data

One JSON file per city. `bengaluru.json` is the first.

The top-level keys `name`, `sahaaya`, `wasteWa`, `trafficX`, `police`, `igPage` and `acs` use the same shape as the `CITY` object in `web/index.html`, so the site can load the file in place of the inline object. Everything else (`gba`, `corporations`, `agencies`, `mlas`, `routingSuggestion`) is extra detail the site doesn't read yet.

## Boundaries (location → ward, constituency)

- `bengaluru/wards.geojson` holds the 369 GBA wards (2025 delimitation, public domain via OpenCity). Each ward's properties are `ward_no`, `ward_name`, `ward_name_kn`, `corporation` (an id in `corporations[]`), `zone` (1 or 2), `zone_name` and `ac_no`.
- `bengaluru/acs.geojson` holds the 28 assembly constituencies (DataMeet, CC BY 2.5 India). Each constituency's properties are `no` and `name`, matching `mlas[]`.
- To look up a location, find the ward that contains the point and read everything from it. Use `acs.geojson` only for points outside every ward. That file is slightly shifted: on 23 of 369 wards, the ward centre falls in a different constituency from the official one. The ward file's `ac_no` is the authoritative value.
- North City Corporation's zone numbering is unconfirmed. The joint commissioners' email names and the zone office addresses disagree on which zone is which.

## Keeping it current

- Every entry has a `checked` date. When you re-verify a value, bump the date. When a value changes, also add a `changelog` entry.
- `bengaluru/watch.json` lists the official pages to check and the values each page must still show.
- The `Weekly contact check` GitHub Action runs every Monday at 09:00 IST. It opens each page in a browser and opens (or comments on) the issue "Contact check: official pages changed" when a value disappears or a new email address appears. It closes that issue once everything matches again.
- The Karnataka government sites refuse connections from GitHub's US servers, so the weekly Action can only check the Sahaaya portal and the MLA list itself. The other 11 pages show up as "not checked" and don't open an issue. To check every page, run the same check from a computer in India: `npm i --no-save playwright && npx playwright install chromium && node tools/check-contacts.mjs`. It writes `contact-check.md`.
- Instagram can't be checked automatically. Re-check Instagram handles by hand every few months, and after the GBA corporator elections.

Every Instagram entry has a `status`:

- `verified`: the profile has Instagram's verified badge, and its bio names the role.
- `confirmed`: no badge, but the bio names the person and their constituency or office.
- `likely`: the profile name matches, but there's no badge and the bio doesn't settle it.
- `unverified`: weak match. Don't tag it until someone confirms it.

## Bengaluru: what was checked (16 Dec 2026)

**Official sources read directly:** gba.karnataka.gov.in, the five corporation sites (bengaluru{central,north,east,south,west}.karnataka.gov.in), bswml.karnataka.gov.in, btp.karnataka.gov.in, kspcb.karnataka.gov.in and bwssb.karnataka.gov.in.

**Changes the site should pick up:**

- **Grievance portal.** Citizens file complaints at **https://nammabengaluru.org.in/** ("Namma Bengaluru", which is Sahaaya 2.0). It needs a login, and there's an Android app. `site.bbmp.gov.in` (the current link in the site) is outdated. `sahaaya2.bbmp.gov.in` is the login for officials only. Sahaaya 3.0 was announced in September 2026 but isn't live yet.
- **Email recipients.** Each corporation now publishes emails for its commissioner, its two additional commissioners, and the joint and deputy commissioner of each of its two zones. Most are Gmail addresses, and all are listed on the official sites. The GBA chief commissioner's address is comm@bbmp.gov.in. GBA's Instagram bio also gives gbachiefcommissioner@gmail.com for civic issues.
- **Waste.** The BSWML WhatsApp number 94481 97197 is confirmed on BSWML's own site. It runs a chatbot, so start the message with "Hi". BSWML's Instagram is @BSWML_GBA.
- **Traffic.** @blrcitytraffic on X is confirmed. The traffic police also have a WhatsApp number, 94808 01800, and an online complaint form. There's no @blrcitytraffic on Instagram. Use @bengalurutrafficpolice (likely) or @blrcitypolice (verified).
- **Noise.** The pollution board (KSPCB) takes complaints at 080-25582559 or iccc.kspcb@gmail.com. Police on 112 remains the faster option for noise happening right now.
- **Water.** BWSSB's helpline is 1916, and 14420 is for sewers. These are a better fit than Sahaaya for water supply and drains.
- **MLAs.** All 28 constituencies are mapped. Handles were found for 27 with good confidence: 4 verified and 23 confirmed. Bangalore South (M. Krishnappa, BJP) only has a weak candidate, so it is marked `unverified`. S. T. Somashekar (Yeshwanthpur) now sits as an independent.
- **Corporation Instagram accounts:** @bscc.gba (verified), @bcccofficial, @bnccofficial and @beccupdates (likely), and @bwccofficial (unverified). Note that @beccofficial belongs to someone else.

**Still missing:**

- Emails for ward and division engineers. The corporation sites stop at the joint commissioner level. Until we have engineer emails, send engineering complaints to the zone joint commissioner, or get the engineer lists with an RTI request.
- A public API or deep links for Sahaaya.
- A ward to zone lookup. The constituency to corporation mapping comes from Wikipedia, and constituencies that are split across corporations list more than one.
