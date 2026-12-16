// Weekly contact check: opens each page in data/cities/<city>/watch.json with a
// real browser, confirms every expected value still appears, and lists new
// email addresses the page shows that our data doesn't have.
// Usage: node tools/check-contacts.mjs [city]   (writes contact-check.md and contact-check.json)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const city = process.argv[2] || 'bengaluru';
const watch = JSON.parse(readFileSync(`data/cities/${city}/watch.json`, 'utf8'));
const data = readFileSync(`data/cities/${city}.json`, 'utf8').toLowerCase();
const today = new Date().toISOString().slice(0, 10);

const norm = s => s.toLowerCase().replace(/[\s\-()]/g, '');
const emailRe = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'en-IN', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AwaazContactCheck/1.0' });
const results = [];

for (const p of watch.pages) {
  const r = { id: p.id, url: p.url, dataPath: p.dataPath, status: 'ok', missing: [], newEmails: [] };
  const page = await ctx.newPage();
  try {
    const res = await page.goto(p.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    if (p.waitFor) await page.getByText(p.waitFor).first().waitFor({ timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const text = await page.evaluate(() => document.body.innerText + '\n' +
      [...document.querySelectorAll('a[href]')].map(a => a.href).join('\n'));
    if (!res || res.status() >= 400) r.status = `http ${res ? res.status() : 'none'}`;
    const flat = norm(text);
    r.missing = p.expect.filter(v => !flat.includes(norm(v)));
    const found = [...new Set((text.match(emailRe) || []).map(e => e.toLowerCase().replace(/\.+$/, '')))];
    r.newEmails = found.filter(e => !data.includes(e));
    if (r.status === 'ok' && r.missing.length) r.status = 'changed';
    if (r.status === 'ok' && r.newEmails.length) r.status = 'new-info';
  } catch (e) {
    r.status = 'unreachable';
    r.error = String(e.message || e).split('\n')[0];
  }
  await page.close();
  results.push(r);
  console.log(`${r.status.padEnd(12)} ${p.id}${r.missing.length ? '  missing: ' + r.missing.join(', ') : ''}${r.newEmails.length ? '  new: ' + r.newEmails.join(', ') : ''}`);
}
await browser.close();

const flagged = results.filter(r => r.status === 'changed' || r.status === 'new-info');
const unreachable = results.filter(r => r.status === 'unreachable' || r.status.startsWith('http'));
const lines = [`Contact check for **${city}** on ${today}: ${flagged.length} page(s) changed, ${unreachable.length} could not be opened from this machine.`, ''];
for (const r of flagged) {
  lines.push(`### ${r.id}: ${r.status}`, `Page: ${r.url}  `, `Data: \`${r.dataPath}\``);
  if (r.missing.length) lines.push(`- No longer shown on the page: ${r.missing.map(v => `\`${v}\``).join(', ')}`);
  if (r.newEmails.length) lines.push(`- On the page but not in our data: ${r.newEmails.map(v => `\`${v}\``).join(', ')}`);
  if (r.error) lines.push(`- Error: ${r.error}`);
  lines.push('');
}
if (unreachable.length) lines.push(`Not checked (unreachable, often because Karnataka government sites refuse connections from outside India): ${unreachable.map(r => r.id).join(', ')}`, '');
lines.push('When a value is confirmed, update the JSON, bump its `checked` date, add a `changelog` entry and regenerate `watch.json`.');
writeFileSync('contact-check.md', lines.join('\n'));
writeFileSync('contact-check.json', JSON.stringify({ city, date: today, results }, null, 2));
console.log(`\n${flagged.length} page(s) changed, ${unreachable.length} unreachable`);
