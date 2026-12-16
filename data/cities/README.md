# City data

One JSON file per city: `bengaluru.json` (pilot), `hyderabad.json` and `mumbai.json` (beta). `index.json` lists the cities, their languages and a bounding box; the site uses it for the city picker and to switch city when a photo's or phone's location falls in another city.

Newer keys, used by Hyderabad and Mumbai: `langs` (languages offered for the city), `routes` (filing steps per issue type, overriding the site's defaults), `text` (city-specific UI strings per language, such as the portal and WhatsApp step descriptions) and `boundaries`. Emails with `status: unverified` are never used by the site.

The top-level keys `name`, `sahaaya`, `wasteWa`, `trafficX`, `police`, `igPage` and `acs` use the same shape as the `CITY` object in `web/index.html`, so the site can load the file in place of the inline object. Everything else (`gba`, `corporations`, `agencies`, `mlas`, `routingSuggestion`) is extra detail the site doesn't read yet.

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

## Hyderabad: what was checked (16 Dec 2026)

GHMC was split on 11 Feb 2026 into three corporations: **GHMC** (core city, 6 zones, 150 wards), **Cyberabad** (CMC, 3 zones, 76 wards) and **Malkajgiri** (MMC, 3 zones, 74 wards). There are no corporators: council terms ended in Feb 2026 and elections aren't scheduled.

- **Sources:** news reports (Deccan Chronicle, Telangana Today) and Wikipedia. ghmc.gov.in and cmc.telangana.gov.in could not be opened from our servers, so nothing here is confirmed on an official site yet.
- **WhatsApp (sanitation):** GHMC 81259 66586, Cyberabad 90634 21347, Malkajgiri 90634 21300. The waste step uses the number of the corporation found from the location.
- **Complaints app:** GHMC's MyCURE app (replaced MyGHMC in Feb 2026); call centre 040-2111 1111. No official store link found.
- **Emails:** only GHMC. Zonal commissioner emails come from an independent directory; the three that match old official GHMC zone mailboxes are `likely`, the rest `unverified` (not used). Cyberabad and Malkajgiri have published none, so their checklists skip email.
- **Water:** HMWSSB 155313. **Police:** Hyderabad City Police WhatsApp 94906 16555, X @HYDTP, 100.
- **MLAs:** 26 constituencies that overlap the three corporations. Khairatabad is vacant (MLA disqualified Sep 2026). Each MLA entry carries the likely corporation(s) and GHMC zone.
- **Boundaries:** `hyderabad/acs.geojson` (DataMeet, CC BY 2.5 India). There is no ward map for the 2025 delimitation, so the corporation and zone come from the constituency, which is approximate where a constituency spans two corporations.

## Mumbai: what was checked (16 Dec 2026)

- **Sources:** BMC's official Civic Diary 2026 (commissioner, additional and deputy commissioners, all 26 ward assistant commissioners with emails), BMC's ward office email list and BMC's WhatsApp chatbot notice.
- **Complaints:** MyBMC MARG app and website (marg.mcgm.gov.in), helpline 1916, MyBMC Assist WhatsApp 89992 28999, sewer helpline 93245 00600.
- **Emails:** the checklist emails the assistant commissioner of the ward office found from the location. K-North (split from K-East) and P-East (split from P-North) are separated using constituency lines, which is approximate, so those emails also copy the neighbouring ward office. The diary prints the P-North address for P-East too.
- **Zones:** the 7 deputy commissioners are listed; which wards belong to which zone is inferred, not confirmed.
- **Traffic:** Mumbai Traffic Police 84549 99999, X @MTPHereToHelp (long-standing; not re-checked on the official site).
- **MLAs:** 36 constituencies (Nov 2024 election). **Corporators:** 227 elected in Jan 2026, not added yet because the 2026 electoral ward map isn't available.
- **Boundaries:** `mumbai/wards.geojson` (DataMeet ward offices, CC BY-SA 2.5 India, with K-North and P-East added) and `mumbai/acs.geojson` (DataMeet).

**Still missing for both cities:** Instagram handles for corporations and MLAs (only @mumbaipolice is tagged so far). They need checking from a browser in India.
