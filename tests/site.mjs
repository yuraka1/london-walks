// The public site: made by scripts/build_site.mjs from site/. Everything a search engine and a careful reader would notice, without a browser.
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build_site.mjs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1200))); if (!c) process.exitCode = 1 };
const root = fileURLToPath(new URL('../', import.meta.url)), out = fileURLToPath(new URL('out/site/', import.meta.url)), SITE = 'https://walks.example/', APP = 'https://walks.example/app/';
rmSync(out, { recursive: true, force: true }); buildSite(out, { site: SITE, app: APP, search: 'shown', creators: 'here' });
const walk = (d, at = '') => readdirSync(d + at).flatMap(f => statSync(d + at + f).isDirectory() ? walk(d, at + f + '/') : [at + f]), files = walk(out), read = f => readFileSync(out + f, 'utf8');
const pages = files.filter(f => f.endsWith('index.html') && f !== 'creators/index.html').map(f => ({ at: f.replace('index.html', ''), html: read(f) })), bare = h => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), main = p => p.html.match(/<main[\s\S]*<\/main>/)?.[0] || '';
const one = (p, re) => { const all = [...p.html.matchAll(re)].map(m => m[1]); return all.length === 1 ? all[0] : null }, uniq = l => new Set(l).size === l.length;

const TEN = ['', 'how-it-works/', 'city-walks/', 'family-city-trips/', 'discover-places/', 'tickets-and-attractions/', 'save-money/', 'guides-and-stories/', 'plan-a-trip/', 'destinations/'];
ok('all ten pages are there, London and Prague, and the page about the app', [...TEN, 'the-app/', 'destinations/london/', 'destinations/prague/'].every(a => pages.some(p => p.at === a)) && pages.length === 13, pages.map(p => p.at));
const titles = pages.map(p => one(p, /<title>([^<]*)<\/title>/g)), about = pages.map(p => one(p, /<meta name="description" content="([^"]*)">/g));
ok('each has its own title that fits a result of a search', uniq(titles) && titles.every(t => t && t.length >= 25 && t.length <= 65), titles.map(t => [t, t?.length]));
ok('each has its own description', uniq(about) && about.every(t => t && t.length >= 90 && t.length <= 165), about.map(t => [t, t?.length]));
ok('one H1 each, and all different', uniq(pages.map(p => one(p, /<h1[^>]*>([\s\S]*?)<\/h1>/g))) && pages.every(p => one(p, /<h1[^>]*>([\s\S]*?)<\/h1>/g)));
ok('no level of heading is skipped', pages.every(p => { let last = 0; return [...p.html.matchAll(/<h([1-6])/g)].every(m => { const n = +m[1], good = n <= last + 1; last = n; return good }) }), pages.map(p => [p.at, [...p.html.matchAll(/<h([1-6])/g)].map(m => m[1]).join('')]));
ok('the address of each is the canonical one, and the same for sharing', pages.every(p => one(p, /<link rel="canonical" href="([^"]*)">/g) === SITE + p.at && one(p, /<meta property="og:url" content="([^"]*)">/g) === SITE + p.at), pages.map(p => one(p, /<link rel="canonical" href="([^"]*)">/g)));
ok('title, words and picture for sharing', pages.every(p => ['og:title', 'og:description', 'og:image', 'og:type', 'og:site_name'].every(k => one(p, new RegExp(`<meta property="${k}" content="([^"]+)">`, 'g')))) && existsSync(out + 'share.jpg'));
ok('language, width of a phone, a way past the menu', pages.every(p => /<html lang="en-GB">/.test(p.html) && /name="viewport" content="width=device-width/.test(p.html) && /class="skip" href="#main"/.test(p.html) && /<main id="main"/.test(p.html)));

// ---- words ----
// Short on purpose (docs/WEBSITE.md): enough to answer the question of the page, and not a word more.
const words = pages.map(p => bare(main(p)).split(' ').length); ok('no thin page', words.every(n => n >= 240), pages.map((p, i) => [p.at, words[i]]));
const lines = pages.flatMap(p => [...main(p).replace(/<article class="walk-card">[\s\S]*?<\/article>/g, '').matchAll(/<p(?: [^>]*)?>([\s\S]*?)<\/p>/g)].map(m => bare(m[1])).filter(t => t.length > 90)); ok('no paragraph stands on two pages', uniq(lines), lines.filter((t, i) => lines.indexOf(t) !== i));
const all = pages.map(p => bare(p.html)).join('\n');
ok('no prices and no opening hours: they go out of date and are looked up at the place itself', !/[£€$]\s?\d|\d\s?(Kč|CZK|EUR|GBP)|\b\d{1,2}[:.]\d\d\b|\b\d{1,2}\s?(am|pm)\b/i.test(all), all.match(/.{30}([£€$]\s?\d|\d\s?(Kč|CZK|EUR|GBP)|\b\d{1,2}[:.]\d\d\b).{20}/)?.[0]);
ok('nothing invented: no ratings, praise of users, numbers of users', !/testimonial|\bstars?\b|\brated|reviews? from|trusted by|\d+ ?(users|travellers|downloads)|award|best app|guaranteed/i.test(all), all.match(/.{30}(testimonial|\bstars?\b|\brated|reviews? from|trusted by|award|best app|guaranteed).{20}/i)?.[0]);
ok('planning by AI is neither praised nor said to be off', !/switched off|artificial intelligence|\bAI\b/.test(all));
ok('no private address and no key', !/@gmail|supabase|sb_publishable|eyJ/.test(files.filter(f => /\.(html|xml|css)$/.test(f)).map(read).join()));
ok('what is still being tested is called so', ['tickets-and-attractions/', 'save-money/', 'guides-and-stories/'].every(a => /being (tested|prepared)|group is testing it|not ready|not open/i.test(bare(main(pages.find(p => p.at === a))))));

// ---- links ----
const links = pages.flatMap(p => [...p.html.matchAll(/<a\b[^>]*?href="([^"]*)"/g)].map(m => ({ from: p.at, to: m[1].replace(/&amp;/g, '&') }))), broken = links.filter(({ from, to }) => {
  const u = new URL(to, SITE + from); if (u.href.startsWith(APP)) return false; if (!u.href.startsWith(SITE)) return u.protocol !== 'https:';
  const f = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : ''); return !files.includes(f) || u.hash && !read(f).includes(`id="${u.hash.slice(1)}"`);
}); ok('no link leads nowhere', links.length > 100 && !broken.length, broken.slice(0, 8));
ok('no empty link', !links.some(l => !l.to || l.to === '#'));
ok('every page is reached from another one in the text, not only from the menu', pages.filter(p => p.at).every(p => pages.some(q => q !== p && [...main(q).matchAll(/href="([^"]*)"/g)].some(m => new URL(m[1].replace(/&amp;/g, '&'), SITE + q.at).href === SITE + p.at))));
ok('and every page leads into the app', pages.every(p => [...main(p).matchAll(/(?:href|action)="([^"]*)"/g)].some(m => m[1].startsWith(APP))), pages.filter(p => ![...main(p).matchAll(/(?:href|action)="([^"]*)"/g)].some(m => m[1].startsWith(APP))).map(p => p.at));
const home = readFileSync(root + 'assets/js/features/home.js', 'utf8'), known = new Function(home.match(/const TOWN_LINKS=\{[\s\S]*?\n\};/)?.[0] + 'return TOWN_LINKS')(), into = links.filter(l => l.to.startsWith(APP)).map(l => new URL(l.to).searchParams);
ok('towns in links are those the app knows, each with its page', into.every(q => !q.get('town') || known[q.get('town')]) && Object.keys(known).every(id => pages.some(p => p.at === `destinations/${id}/`)) && into.some(q => q.get('town')), Object.keys(known));
const ready = into.filter(q => q.get('walk')).map(q => [q.get('town'), q.get('walk')]); ok('walks in links are there, and belong to their town', new Set(ready.map(r => r[1])).size === 4 && ready.every(([t, w]) => known[t].walks.includes(w) && JSON.parse(readFileSync(root + `routes/${w}.json`)).city === known[t].name), ready);
ok('a walk on the page is the walk that opens', Object.values(known).flatMap(t => t.walks).every(w => { const r = JSON.parse(readFileSync(root + `routes/${w}.json`)); return pages.some(p => /destinations\/./.test(p.at) && bare(p.html).includes(r.title) && r.stops.every(s => bare(p.html).includes(s.name))) }));

// ---- for machines ----
const data = pages.flatMap(p => [...p.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => ({ at: p.at, d: JSON.parse(m[1]), text: bare(p.html) }))), nodes = data.flatMap(x => (x.d['@graph'] || [x.d]).map(n => ({ ...x, n })));
ok('structured data: only what a page is, no product, offer, rating or review', nodes.length >= 13 && nodes.every(x => ['Organization', 'WebSite', 'BreadcrumbList', 'TouristDestination'].includes(x.n['@type'])) && !/rating|review|offer|price/i.test(JSON.stringify(data.map(x => x.d))), nodes.map(x => x.n['@type']));
ok('and it says what can be read on the page', nodes.filter(x => x.n['@type'] === 'BreadcrumbList').every(x => x.n.itemListElement.every(i => x.text.includes(i.name))) && nodes.filter(x => x.n['@type'] === 'TouristDestination').every(x => x.text.includes(x.n.name) && x.n.includesAttraction.every(a => x.text.includes(a.name))));
const map = read('sitemap.xml'); ok('the map of the site has every page once', pages.every(p => map.split(`<loc>${SITE}${p.at}</loc>`).length === 2) && map.match(/<loc>/g).length === pages.length);
// ---- the app in pictures ----
const app = pages.find(p => p.at === 'the-app/'), pics = [...(app?.html || '').matchAll(/<img\b[^>]*src="([^"]*shots\/[^"]*)"[^>]*>/g)].map(m => m[0]);
ok('the page about the app shows it: pictures that are there, described, with their size, and small enough for a phone', pics.length >= 3 && pics.every(i => /alt="[^"]{25,}"/.test(i) && /width="\d+" height="\d+"/.test(i)) && pics.every(i => { const f = out + i.match(/shots\/[^"]*/)[0]; return existsSync(f) && statSync(f).size < 130000 }), pics);
ok('and it says how to put it on the home screen, on both kinds of phone', /iPhone/.test(bare(main(app || { html: '' }))) && /Android/.test(bare(main(app || { html: '' }))) && /home screen/i.test(bare(main(app || { html: '' }))));
// ---- the page for creators, in the same place ----
const makers = files.includes('creators/index.html') ? read('creators/index.html') : ''; ok('the page for creators is there, linked from the page of guides and from the foot', /What if they could discover your story right there, on the doorstep\?/.test(makers) && pages.filter(p => p.html.includes('creators/"')).length === pages.length && links.some(l => l.from === 'guides-and-stories/' && /creators\/$/.test(l.to)));
ok('applications are closed: no address of a form, no draft of the notice, no open place', /data-applications="closed"/.test(makers) && !/forms\.gle|docs\.google|PRODUCTION-ADDRESS|NOT FOR THE SITE|privacy\/|\[Data Controller|to be confirmed/i.test(makers) && !existsSync(out + 'creators/privacy') && !/<script/.test(makers), makers.match(/.{20}(forms\.gle|PRODUCTION|privacy\/).{20}/)?.[0]);
ok('it stays hidden from search engines even when the rest is shown', /name="robots" content="noindex"/.test(makers) && !map.includes('creators'));
const bar = h => (h.match(/<header class="bar">[\s\S]*?<\/header>/)?.[0] || '').replace(/ aria-current="page"/g, '').replace(/href="(?:\.\.\/)*(?=[^h.])/g, 'href="').replace(/(?:\.\.\/)+/g, './'), foot = h => (h.match(/<footer>[\s\S]*<\/footer>/)?.[0] || '').replace(/(?:\.\.\/)+/g, '');
ok('it is a part of the site: the same bar and menu on top, the same foot', bar(makers).length > 500 && bar(makers) === bar(read('guides-and-stories/index.html')) && foot(makers) === foot(read('guides-and-stories/index.html')) && /<a aria-current="page" href="[^"]*creators\/">For creators<\/a>/.test(makers));
ok('every page has it in the menu; the first page does not advertise it while applications are closed', pages.every(p => (bar(p.html).match(/creators\/">For creators</g) || []).length === 2) && !/creators\/"|discover your story/.test(main(pages.find(p => !p.at))));
ok('at the top it says that applications are closed', /<p class="now"[^>]*>Applications are currently closed\. We’re preparing the creator programme\.<\/p>/.test(makers) && /id="apply" hidden/.test(makers));
ok('not one word of the page itself was changed', bare(makers.match(/<main[\s\S]*<\/main>/)[0]) === bare(readFileSync(root + 'creators/index.html', 'utf8').replace(/<!--[\s\S]*?-->/g, '').match(/<div class="wrap hero">[\s\S]*<\/main>/)[0]));
ok('its links lead to the app and to the site', [...makers.matchAll(/<a\b[^>]*href="([^"#][^"]*)"/g)].map(m => m[1]).every(h => h === APP || h.startsWith(APP + '?town=') || h === '../' || files.includes(new URL(h, SITE + 'creators/').pathname.slice(1) + 'index.html')) && makers.includes(`href="${APP}"`) && makers.includes('href="../"') && [...makers.matchAll(/(?:src|url\()="?([^")]*)/g)].map(m => m[1]).every(f => /^data:/.test(f) || existsSync(out + 'creators/' + f)));
ok('robots.txt names the map, a wrong address has a page', read('robots.txt').includes(SITE + 'sitemap.xml') && /<meta name="robots" content="noindex">/.test(read('404.html')) && read('404.html').includes(`href="${SITE}"`));
ok('no script, nothing from elsewhere, no cookie', pages.every(p => !/<script(?! type="application\/ld\+json")/.test(p.html) && ![...p.html.matchAll(/(?:src|srcset)="([^"]*)"/g)].some(m => /^(https?:)?\/\//.test(m[1])) && !/<link[^>]+rel="(stylesheet|preload|icon)"[^>]+href="https?:/.test(p.html)));
ok('© and our name stand at the foot of every page', pages.every(p => /<p>© 20\d\d <span class="name"><i>Any<\/i> Walks<\/span><\/p><\/div><\/footer>/.test(p.html)));
ok('it is no app: it cannot be installed in place of Any Walks', pages.every(p => !/rel="manifest"|serviceWorker|apple-mobile-web-app/.test(p.html)));

// ---- while the buttons lead to the test page of the app, they say so ----
const buttons = h => [...h.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => [m[1], bare(m[2])]).filter(l => /\bapp\b/i.test(l[1]) && /open|look|find your/i.test(l[1]));
ok('to the app itself: “Open the app”', pages.every(p => buttons(p.html).filter(l => l[0] === APP).length >= 3) && !/test app/i.test(all + makers));
ok('one way to begin on the first page, not the same button twice', (main(pages.find(p => !p.at)).match(/Plan your trip/g) || []).length === 1);
const TRY = 'https://walks.example/any-trial/'; rmSync(out, { recursive: true, force: true }); buildSite(out, { site: SITE, app: TRY, creators: 'here' });
const tried = walk(out).filter(f => f.endsWith('index.html')).map(f => [f, buttons(read(f)).filter(l => l[0] === TRY)]); ok('to the test page: every such button says “test app”, but the short one in the head', tried.length === 14 && tried.every(([, l]) => l.length >= 3 && l.filter(x => !/test app/i.test(x[1])).length === 1 && l.every(x => /test app|^\s*Open the app\s*Open app\s*$/i.test(x[1]))), tried.map(([f, l]) => [f, l.map(x => x[1])]));

// ---- counting: only when the site is built with it, and only in the test project ----
ok('as a rule nothing is counted, and the foot says so', /count no visitors/.test(all) && !files.includes('count.js') && !/What we count/.test(all + makers));
const { TRIAL } = await import('../scripts/build_trial.mjs'), CSITE = TRIAL.count.site; rmSync(out, { recursive: true, force: true }); buildSite(out, { site: CSITE, app: TRIAL.page, creators: 'here', count: 'trial' });
const counted = walk(out).filter(f => f.endsWith('index.html')).map(f => [f, read(f)]), tag = h => h.match(/<script defer src="([^"?]*)count\.js\?[0-9a-f]+"([^>]*)><\/script>/); ok('with it every page has the one file of the app, and names itself', counted.length === 15 && counted.every(([f, h]) => tag(h) && h.match(/<script(?! type="application)/g).length === 1 && tag(h)[2].includes(`data-page="${f.replace('index.html', '')}"`) && existsSync(out + new URL(tag(h)[1] + 'count.js', SITE + f).pathname)) && readFileSync(out + 'count.js').equals(readFileSync(root + 'assets/js/services/count.js')), counted.map(([f, h]) => [f, tag(h)?.[0]]).slice(0, 3));
// The guide says what the code and the database really do. A change of either has to change the guide.
{ const g = bare(main({ html: read('privacy-and-data/index.html') })), js = readFileSync(root + 'assets/js/services/count.js', 'utf8'), sql = readFileSync(root + 'supabase/migrations/20270109100000_counting.sql', 'utf8'), says = { step: 'make a walk, start it, and finish it or stop', page: 'Pages and screens', click: 'Buttons and links', source: 'The website that sent you here', town: 'The town you choose', try: 'Which wording you saw' };
  const kinds = [...sql.matchAll(/when '([a-z]+)' then/g)].map(m => m[1]); ok('the guide names every kind of thing that is counted', kinds.length === 6 && kinds.every(k => says[k] && g.includes(says[k])), kinds.filter(k => !g.includes(says[k])));
  ok('and the true times', /HALF_YEAR=180\*86400000/.test(js) && /180 days/.test(g) && /e\.day < v_today - 90/.test(sql) && /90 days/.test(g));
  ok('and what happens without an answer', /if\(item\.k==='town'&&!visitor\(\)\)return/.test(js) && /If you don’t choose That isn’t a yes\. We don’t save a random number/.test(g.replace(/\s+/g, ' ')) && !/anonym/i.test(g));
  ok('the guide is in every foot, and is not built where nothing is counted', counted.every(([, h]) => /privacy-and-data\/">Privacy &amp; Data Guide</.test(h)) && !files.includes('privacy-and-data/index.html')) }
ok('every foot says what is counted and lets one choose', counted.every(([, h]) => /data-count-choice>What we count<\/button>/.test(h) && !/count no visitors/.test(h)) && /If you say yes, we look at/.test(read('the-app/index.html')));
for (const [n, o] of [['another project', { count: 'live', app: TRIAL.page }], ['the app itself', { count: 'trial', app: APP }]]) { let e = ''; try { buildSite(out, { site: SITE, ...o }) } catch (x) { e = x.message } ok('counting does not go with ' + n, /test/.test(e), e) }
const marks = walk(out).filter(f => f.endsWith('.html')).flatMap(f => [...read(f).matchAll(/data-try="([^"]*)"[^>]*>([^<]*)</g)].map(m => [m[1], m[2]])), places = new Function('return ' + readFileSync(root + 'assets/js/services/count.js', 'utf8').match(/const LW_PLACES=(\{[\s\S]*?\n\});/)[1])(), ofSite = Object.entries(places).filter(([, p]) => p.on === 'site'); ok('the places for experiments on the pages are those in the list, with the text that stands there', JSON.stringify(marks.sort()) === JSON.stringify(ofSite.map(([id, p]) => [id, p.now]).sort()) && Object.keys(places).every(id => /^[a-z][a-z0-9-]{1,24}$/.test(id)), [marks, ofSite]);
const calls = [...readFileSync(root + 'assets/js/features/home.js', 'utf8').matchAll(/lwCounting\.words\('([^']*)','([^']*)'\)/g)].map(m => [m[1], m[2]]); ok('and those in the app too', JSON.stringify(calls.sort()) === JSON.stringify(Object.entries(places).filter(([, p]) => p.on === 'app' && !p.other).map(([id, p]) => [id, p.now]).sort()), calls);

// ---- not for search engines until somebody says so ----
rmSync(out, { recursive: true, force: true }); buildSite(out, { site: SITE, app: APP });
const quiet = walk(out).filter(f => f.endsWith('.html')); ok('as a rule it is hidden from search engines, without a map', quiet.every(f => /<meta name="robots" content="noindex">/.test(read(f))) && !existsSync(out + 'sitemap.xml'));
ok('without a page for creators there is no link to one', !quiet.some(f => /creators\//.test(read(f))));
for (const [n, o] of [['no address', {}], ['no https', { site: 'http://x.example/', app: APP }], ['no folder', { site: 'https://x.example/a', app: APP }]]) { let e = ''; try { buildSite(out, o) } catch (x) { e = x.message } ok('it is not made with ' + n, /address/i.test(e), e) }
let e = ''; try { buildSite(root, { site: SITE, app: APP }) } catch (x) { e = x.message } ok('and never over the app', /app itself/.test(e)); rmSync(out, { recursive: true, force: true });
