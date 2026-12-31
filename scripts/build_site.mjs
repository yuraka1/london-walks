// Makes the public site: node scripts/build_site.mjs <folder> --site=https://…/ --app=https://…/ [--search=shown] [--creators=https://…/creators/]
// Plain pages without scripts, for any folder of any host. Hidden from search engines until --search=shown. Nothing here publishes anything. docs/WEBSITE.md
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { frame, tools } from '../site/layout.mjs';
import { LOST, PAGES } from '../site/pages.mjs';

export function buildSite(to, { site, app, search = 'hidden', creators = '' } = {}) {
  const root = fileURLToPath(new URL('..', import.meta.url)), at = f => join(root, f), address = u => /^https:\/\/[^\s"'<>?#]+\/$/.test(u || '');
  if (resolve(to) === resolve(root) || existsSync(join(to, 'sw.js'))) throw Error('This folder is the app itself.');
  if (!address(site) || !address(app)) throw Error('Give the address of the site and of the app: https://…/ with a slash at the end.');
  if (creators && !address(creators)) throw Error('The address of the page for creators has to be https://…/');
  mkdirSync(to, { recursive: true });
  const css = readFileSync(at('site/site.css'), 'utf8'), o = { site, app, creators, hidden: search !== 'shown', stamp: createHash('sha256').update(css).digest('hex').slice(0, 8) };
  const put = (f, text) => { mkdirSync(join(to, f, '..'), { recursive: true }); writeFileSync(join(to, f), text) };
  for (const p of PAGES) put(p.at + 'index.html', frame(p, p.body(tools(p.at, o)), o));
  // A wrong address can be of any depth, so this page names everything in full.
  const lost = frame(LOST, LOST.body(tools('', o)), o).replace(/((?:href|src)=")(?!https?:|#)(?:\.\/)?/g, '$1' + site); put('404.html', lost);
  put('site.css', css); cpSync(at('site/share.jpg'), join(to, 'share.jpg')); cpSync(at('creators/mark.svg'), join(to, 'mark.svg')); cpSync(at('creators/icon.png'), join(to, 'icon.png')); cpSync(at('lib/fonts/overpass-latin.woff2'), join(to, 'overpass.woff2'));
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
