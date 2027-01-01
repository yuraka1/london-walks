// Makes the public site: node scripts/build_site.mjs <folder> --site=https://…/ --app=https://…/ [--search=shown] [--creators=here] [--count=trial]
// Plain pages, without scripts unless visits are counted (docs/COUNTING.md), for any folder of any host. Hidden from search engines until --search=shown. Nothing here publishes anything. docs/WEBSITE.md
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { around, counter, frame, tools } from '../site/layout.mjs';
import { LOST, PAGES as ALL } from '../site/pages.mjs';
import { TRIAL } from './build_trial.mjs';

// The page for creators to look at: applications closed, without the address of the form, without the notice (a draft) and hidden from search engines.
// The one that may take applications is made by scripts/release_creators.mjs, which asks for more. docs/CREATOR_DEPLOYMENT.md
// Its words and pictures stay; the bar on top and the foot are those of the site.
function creatorsPage(page, o, css) {
  const cut = (from, to) => { if (page.split(from).length !== 2) throw Error('creators/index.html has changed: ' + String(from).slice(0, 40)); page = page.replace(from, () => to) }, { top, foot } = around('creators/', o);
  page = page.replace(/<!-- NOT FOR THE SITE[\s\S]*?-->\n/, '').replace(/<!-- ADDRESS\n[\s\S]*?-->\n/, '').replace(/ <!-- data-applications[\s\S]*?-->\n/, '').replace(/<script>[\s\S]*?<\/script>\n?/, '');
  cut(/data-form="[^"]*" data-privacy="[^"]*"/, 'data-form="" data-privacy=""');
  const app = /trial/.test(o.app) ? 'test app' : 'app', into = text => cut(`href="../">${text} the app</a>`, `href="${o.app}">${text} the ${app}</a>`);
  into('Have a look at'); into('Find your town in'); cut('href="../?town=', `href="${o.app}?town=`);
  page = page.replaceAll('../lib/fonts/overpass-latin.woff2', '../overpass.woff2');
  cut('</header>\n<main id="main">\n', '</div>\n'); cut(/<header class="top">\n <div class="wrap bar">[\s\S]*?<\/nav><\/div>\n/, top + '\n<main id="main">\n<div class="top">\n'); cut(/<footer>[\s\S]*?<\/footer>/, foot);
  page = page.replace(/<style>[\s\S]*?<\/style>/, s => s.replace(/^\s?(\.bar|\.logo|footer)[^\n]*\n/gm, '').replace(/^@media\(max-width:380px\)\{\.bar[^\n]*\n/m, '').replace('</style>', () => css + '</style>'));
  if (/forms\.gle|PRODUCTION-ADDRESS|<script|privacy\/|data-applications="open"/.test(page) || !page.includes('content="noindex"')) throw Error('creators/index.html has something that may not go out.');
  return page.replace('</body>', () => counter('creators/', o) + '</body>');
}

export function buildSite(to, { site, app, search = 'hidden', creators = '', count = null } = {}) {
  const root = fileURLToPath(new URL('..', import.meta.url)), at = f => join(root, f), address = u => /^https:\/\/[^\s"'<>?#]+\/$/.test(u || '');
  if (resolve(to) === resolve(root) || existsSync(join(to, 'sw.js'))) throw Error('This folder is the app itself.');
  if (!address(site) || !address(app)) throw Error('Give the address of the site and of the app: https://…/ with a slash at the end.');
  if (creators && creators !== 'here' && !address(creators)) throw Error('The address of the page for creators has to be https://…/, or "here".');
  // Only the test project can be named here. The live one is another decision, and a counter there needs its own yes.
  if (count && count !== 'trial') throw Error('Visits can be counted only in the test project: --count=trial');
  if (count && app !== TRIAL.page) throw Error('Counting in the test project goes only with the test page of the app.');
  mkdirSync(to, { recursive: true });
  const PAGES = ALL.filter(p => (count || !p.counts) && (search !== 'shown' || !p.draft)); // the guide to counting only where something is counted, a draft never where it may be found
  const edge = readFileSync(at('site/frame.css'), 'utf8'), css = readFileSync(at('site/site.css'), 'utf8') + edge, o = { site, app, creators: creators === 'here' ? 'creators/' : creators, count: count ? { ...TRIAL.count, url: TRIAL.url, key: TRIAL.key, card: TRIAL.store + 'lw-flags' } : null, hidden: search !== 'shown', stamp: createHash('sha256').update(css + (count ? readFileSync(at('assets/js/services/count.js'), 'utf8') : '')).digest('hex').slice(0, 8) };
  const put = (f, text) => { mkdirSync(join(to, f, '..'), { recursive: true }); writeFileSync(join(to, f), text) };
  for (const p of PAGES) put(p.at + 'index.html', frame(p, p.body(tools(p.at, o)), o));
  // A wrong address can be of any depth, so this page names everything in full.
  const lost = frame(LOST, LOST.body(tools('', o)), o).replace(/((?:href|src)=")(?!https?:|#)(?:\.\/)?/g, '$1' + site); put('404.html', lost);
  put('site.css', css); cpSync(at('site/share.jpg'), join(to, 'share.jpg')); cpSync(at('creators/mark.svg'), join(to, 'mark.svg')); cpSync(at('creators/icon.png'), join(to, 'icon.png')); cpSync(at('lib/fonts/overpass-latin.woff2'), join(to, 'overpass.woff2'));
  cpSync(at('site/shots'), join(to, 'shots'), { recursive: true });
  if (creators === 'here') { put('creators/index.html', creatorsPage(readFileSync(at('creators/index.html'), 'utf8'), o, edge)); for (const f of ['share.jpg', 'mark.svg', 'icon.png']) cpSync(at('creators/' + f), join(to, 'creators', f)) }
  if (count) cpSync(at('assets/js/services/count.js'), join(to, 'count.js'));
  put('.nojekyll', '');
  if (o.hidden) return PAGES.length;
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(p => ` <url><loc>${site}${p.at}</loc></url>`).join('\n')}\n</urlset>\n`);
  put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`); // read by search engines only at the root of a host
  return PAGES.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const to = process.argv.slice(2).find(a => !a.startsWith('--')), o = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => a.slice(2).split(/=(.*)/s)));
  if (!to) { console.error('Say where to: node scripts/build_site.mjs <folder> --site=https://…/ --app=https://…/'); process.exit(1) }
  try { console.log(buildSite(to, o) + ' pages in ' + to + (o.search === 'shown' ? '' : ', hidden from search engines') + '. Nothing is published.') } catch (e) { console.error(e.message); process.exit(1) }
}
