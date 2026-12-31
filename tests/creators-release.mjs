// The pages for creators as they would go to the site: made with made-up values, refused while something is open, looked at in both states.
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, readFileSync, rmSync, mkdirSync, cpSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseCreators } from '../scripts/release_creators.mjs';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 900))); if (!c) process.exitCode = 1 };
const root = fileURLToPath(new URL('..', import.meta.url)), out = fileURLToPath(new URL('out/creators/', import.meta.url)), shots = process.argv[2];
const ALL = { CREATORS_ADDRESS: 'https://walks.example/creators/', NOTICE_CONTROLLER: 'Example <Person> & Co', NOTICE_DATE: '5 January 2027', NOTICE_TRANSFER: 'Example sentence about what protects the data there.', CREATORS_CONFIRMED: 'lia deletion access adults links words' };
rmSync(out, { recursive: true, force: true });
const refused = env => { try { releaseCreators(out, env); return null } catch (e) { return e.open || [e.message] } };

ok('nothing given: refused, and everything is named', refused({}).length === 10, refused({}));
for (const k of ['CREATORS_ADDRESS', 'NOTICE_CONTROLLER', 'NOTICE_DATE', 'NOTICE_TRANSFER']) ok(`without ${k}: refused`, refused({ ...ALL, [k]: '' })?.length === 1);
for (const g of ALL.CREATORS_CONFIRMED.split(' ')) ok(`"${g}" not confirmed: refused`, refused({ ...ALL, CREATORS_CONFIRMED: ALL.CREATORS_CONFIRMED.replace(g, '') })?.length === 1);
ok('a placeholder as the name: refused', !!refused({ ...ALL, NOTICE_CONTROLLER: '[Data Controller name / legal entity - to be confirmed before official launch]' }) && !!refused({ ...ALL, NOTICE_CONTROLLER: 'to be confirmed' }));
ok('opening the form needs a word of its own', refused({ ...ALL, CREATORS_APPLICATIONS: 'open' })?.length === 1); ok('a state nobody knows: refused', !!refused({ ...ALL, CREATORS_APPLICATIONS: 'maybe' }) && !!refused({ ...ALL, CREATORS_SEARCH: 'yes' }));
ok('an address that does not fit: refused', ['http://walks.example/creators/', 'https://walks.example/', 'https://PRODUCTION/creators/'].every(a => refused({ ...ALL, CREATORS_ADDRESS: a }))); ok('refused means that nothing was written', !existsSync(out));

const type = { '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = createServer((q, r) => { let p = q.url.split('?')[0].slice(1); if (!p || p.endsWith('/')) p += 'index.html'; const f = join(out, p); if (!existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': type[extname(f)] || 'text/plain' }).end(readFileSync(f)) });
await new Promise(d => server.listen(0, d)); const O = `http://localhost:${server.address().port}/`;
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const make = env => { rmSync(out, { recursive: true, force: true }); releaseCreators(out, { ...ALL, ...env }); mkdirSync(join(out, 'lib/fonts'), { recursive: true }); for (const f of ['lib/fonts/overpass-latin.woff2', 'icon-192.png']) cpSync(join(root, f), join(out, f)) };
const read = f => readFileSync(join(out, 'creators', f), 'utf8');
const look = async (path, w, h) => { const pg = await br.newPage({ viewport: { width: w, height: h } }), bad = []; pg.on('pageerror', e => bad.push(e.message)); pg.on('response', r => r.status() >= 400 && bad.push(r.url())); pg.on('request', r => r.url().startsWith(O) || bad.push(r.url())); await pg.goto(O + path, { waitUntil: 'networkidle' }); return { pg, bad } };

make({}); let page = read('index.html'), notice = read('privacy/index.html');
ok('as a rule: closed, hidden, and the address of the form is not in the page', /data-applications="closed"/.test(page) && /name="robots" content="noindex"/.test(page) && !/forms\.gle|canonical|PRODUCTION-ADDRESS|NOT FOR THE SITE/.test(page));
ok('the notice has name, date and sentence, and no open place', /Example &lt;Person&gt; &amp; Co<\/|Example &lt;Person&gt; &amp; Co in the United Kingdom/.test(notice) && /Last updated: 5 January 2027/.test(notice) && /Example sentence about/.test(notice) && !/<mark|Conditional|\[|not approved/i.test(notice.replace(/<style[\s\S]*?<\/style>/, '')));
ok('the notice stays hidden from search engines', /name="robots" content="noindex"/.test(notice));
const LINKS = ['../', '../../', 'mailto:anywalks.uk@gmail.com', 'https://policies.google.com/privacy', 'https://ico.org.uk/for-the-public/how-to-make-a-data-protection-complaint/', 'https://ico.org.uk/make-a-complaint/data-protection-complaints/', '#main'];
for (const [w, h] of [[320, 568], [393, 852], [768, 1024], [844, 390], [1280, 800], [1920, 1080]]) {
  const { pg, bad } = await look('creators/privacy/', w, h), r = await pg.evaluate(() => ({ head: document.querySelector('header').getBoundingClientRect().height < 80 && document.querySelector('.mark').naturalWidth > 0, wide: document.documentElement.scrollWidth - innerWidth, out: [...document.querySelectorAll('h1,h2,p,li,a')].filter(e => { const b = e.getBoundingClientRect(); return b.right > innerWidth + .5 || b.left < 0 }).map(e => e.textContent.slice(0, 30)), small: [...document.querySelectorAll('header a,footer a')].filter(e => e.getBoundingClientRect().height < 43.5).length, links: [...new Set([...document.links].map(a => a.getAttribute('href')))], levels: [...document.querySelectorAll('h1,h2,h3')].map(e => +e.tagName[1]), lang: document.documentElement.lang }));
  ok(`the notice fits ${w} × ${h}`, r.head && r.wide <= 0 && !r.out.length && !r.small && !bad.length, { ...r, bad });
  if (w === 320) { ok('its links are the ones that were agreed', r.links.length === LINKS.length && LINKS.every(l => r.links.includes(l)), r.links); ok('one first heading, a language, nothing left out', r.lang === 'en-GB' && r.levels[0] === 1 && r.levels.slice(1).every(l => l === 2)); await pg.keyboard.press('Tab'); ok('the first key press offers to skip to the text', await pg.evaluate(() => document.activeElement.className === 'skip')) }
  await pg.close();
}
{ const { pg, bad } = await look('creators/', 393, 852); ok('closed: no button, and a link to the notice', !await pg.$('#apply .button') && await pg.getAttribute('footer a', 'href') === 'privacy/' && !bad.length, bad); await pg.click('footer a >> nth=0'); await pg.waitForURL('**/creators/privacy/'); ok('the link leads to it, and back', await pg.innerText('h1') === 'Privacy Notice: Any Walks creator programme'); await pg.click('footer a >> nth=0'); await pg.waitForURL('**/creators/'); if (shots) await pg.locator('#join').screenshot({ path: shots + '/closed.png' }); await pg.close() }

make({ CREATORS_APPLICATIONS: 'open', CREATORS_SEARCH: 'shown', CREATORS_CONFIRMED: ALL.CREATORS_CONFIRMED + ' form' }); page = read('index.html');
ok('shown: its own address everywhere, and no robots line', !/noindex/.test(page) && ['<link rel="canonical" href="https://walks.example/creators/">', 'property="og:url" content="https://walks.example/creators/"', 'property="og:image" content="https://walks.example/creators/share.jpg"', 'name="twitter:image" content="https://walks.example/creators/share.jpg"'].every(x => page.includes(x)));
{ const { pg, bad } = await look('creators/', 393, 852); ok('open: the button leads to the form of the owner', await pg.getAttribute('#apply .button', 'href') === 'https://forms.gle/EX5RvpmAUuF6AhcM6' && !bad.length, bad); ok('beside it: 18 and over, and the notice', /aged 18 and over/.test(await pg.innerText('#apply')) && await pg.getAttribute('#apply .privacy a', 'href') === O + 'creators/privacy/'); await pg.close() }
await br.close(); server.close(); process.exit();
