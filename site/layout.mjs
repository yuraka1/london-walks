// The frame of every page of the public site: head, menu, foot, and the pieces that pages are made of. docs/WEBSITE.md
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// What the menu of a phone already has is left out of the foot there, to keep the page short.
const again = to => MENU.some(m => m[0] === to) ? ' class="again"' : '';
export const MENU = [['how-it-works/', 'How it works'], ['city-walks/', 'City walks'], ['destinations/', 'Destinations'], ['guides-and-stories/', 'Guides and stories']];
const FOOT = [['Plan', [['plan-a-trip/', 'Plan a trip itinerary'], ['discover-places/', 'Discover places'], ['city-walks/', 'City walks'], ['family-city-trips/', 'Family city trips']]], ['Cities', [['destinations/', 'All destinations'], ['destinations/london/', 'London'], ['destinations/prague/', 'Prague']]], ['Money', [['save-money/', 'Save money'], ['tickets-and-attractions/', 'Tickets and attractions']]]], US = [['how-it-works/', 'How it works'], ['the-app/', 'The app'], ['guides-and-stories/', 'Guides and stories']];

// What a page may use. up: the way from this page to the first one, so the site works in any folder.
export function tools(at, { app, creators: makers = '', count = null, hidden = false }) {
  const up = '../'.repeat(at.split('/').length - 1) || './', creators = makers && !/^https:/.test(makers) ? (up === './' ? '' : up) + makers : makers;
  const a = (to, text) => `<a href="${up === './' && !to ? './' : (up === './' ? '' : up) + to}">${text}</a>`;
  const into = (q = {}) => esc(app + (Object.keys(q).length ? '?' + new URLSearchParams(q) : ''));
  const open = /trial/.test(app) ? 'Open the test app' : 'Open the app'; // while the buttons lead to the test page, they say so
  return { up, a, into, creators, open, count, draft: hidden, go: (text, q, cls = 'button') => `<a class="${cls}" href="${into(q)}">${text}</a>`, out: (href, text) => `<a href="${href}" rel="noopener">${text}</a>`,
    find: (id, label = 'Where are you going?') => `<form class="find" action="${esc(app)}" method="get"><label for="${id}">${label}</label><div><input id="${id}" name="find" type="search" placeholder="City or town" maxlength="80" required autocomplete="off" enterkeyhint="search"><button class="button"${id === 'homeFind' ? ' data-try="home-button"' : ''}>${id === 'homeFind' ? 'Plan your day' : 'Plan your trip'}</button></div></form>` };
}

// A walk drawn from where its stops really are; north is up. The list beside it says the same in words.
const RAD = Math.PI / 180, metres = (a, b) => { const x = Math.sin((b.lat - a.lat) * RAD / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin((b.lon - a.lon) * RAD / 2) ** 2; return 12742000 * Math.asin(Math.sqrt(x)) };
// Streets are longer than straight lines: about a third.
export const walkKm = stops => Math.max(1, Math.round(stops.slice(1).reduce((n, s, i) => n + metres(stops[i], s), 0) * 1.3 / 500) / 2);
export function walkMap(stops) {
  const cos = Math.cos(stops[0].lat * RAD), pts = stops.map(s => [s.lon * cos, -s.lat]), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), W = 600, H = 300, pad = 46;
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), k = Math.min((W - 2 * pad) / (w || 1), (H - 2 * pad) / (h || 1)), dx = (W - w * k) / 2 - Math.min(...xs) * k, dy = (H - h * k) / 2 - Math.min(...ys) * k;
  const at = pts.map(([x, y]) => [Math.round(x * k + dx), Math.round(y * k + dy)]);
  return `<svg class="walk-map" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false"><path d="M${at.map(p => p.join(' ')).join('L')}"/>${at.map(([x, y], i) => `<g><circle cx="${x}" cy="${y}" r="19"/><text x="${x}" y="${y + 7}">${i + 1}</text></g>`).join('')}</svg>`;
}
export const walkCard = (t, r, town, level = 3) => `<article class="walk-card"><div class="paper">${walkMap(r.stops)}</div><div class="walk-words"><h${level}>${esc(r.title)}</h${level}><p>${esc(r.about)}</p><p class="small">${r.stops.length} places, roughly ${String(walkKm(r.stops))} km on foot</p><ol>${r.stops.map(s => `<li>${esc(s.name)}</li>`).join('')}</ol>${t.go('Open this walk', { town, walk: r.id }, 'button quiet')}</div></article>`;

// The bar on top and the foot. The page for creators has them too.
export function around(at, o) {
  const home = !at, t = tools(at, o), link = (to, text) => t.a(to, text).replace('<a ', to === at || to === 'destinations/' && at.startsWith('destinations/') ? '<a aria-current="page" ' : '<a '), makers = t.creators ? `<a ${at === 'creators/' ? 'aria-current="page" ' : ''}href="${esc(t.creators)}">For creators</a>` : '';
  const logo = `<a class="logo" href="${home ? './' : t.up}" aria-label="Any Walks, first page"><img src="${home ? '' : t.up}mark.svg" width="33" height="37" alt=""><span><em>&lt;</em>Any<em>&gt;</em>Walks</span></a>`;
  return { top: `<header class="bar"><div class="wrap">${logo}
 <nav class="wide" aria-label="Main">${MENU.map(([to, text]) => link(to, text)).join('')}${makers}</nav>
 <a class="open" href="${t.into()}">Plan your day</a>
 <details class="narrow"><summary aria-label="Menu"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path class="lines" d="M4 6.5h16M4 12h16M4 17.5h16"/><path class="cross" d="M6 6l12 12M18 6L6 18"/></svg></summary><nav aria-label="Main, on a phone">${MENU.map(([to, text]) => link(to, text)).join('')}${makers}<a href="${t.into()}">${t.open}</a></nav></details></div></header>`,
  foot: `<footer><div class="wrap"><div class="foot-list">${FOOT.map(([title, list]) => `<div><h2>${title}</h2><ul>${list.map(([to, text]) => `<li${again(to)}>${t.a(to, text)}</li>`).join('')}</ul></div>`).join('')}<div><h2>Any Walks</h2><ul>${US.map(([to, text]) => `<li${again(to)}>${t.a(to, text)}</li>`).join('')}${t.creators ? `<li><a href="${esc(t.creators)}">For creators</a></li>` : ''}${o.count ? `<li>${t.a('privacy-and-data/', 'Privacy &amp; Data Guide')}</li>` : ''}${o.hidden ? `<li>${t.a('privacy-notice/', 'Privacy Notice (draft)')}</li>` : ''}<li class="again"><a href="${t.into()}">${t.open}</a></li></ul></div></div>
<p class="line">Make every trip count.</p>
<p>${o.count ? 'These pages set no cookies. If you say yes, we look at which pages and buttons people use. <button type="button" class="plain" data-count-choice>What we count</button>' : 'These pages set no cookies and count no visitors.'}</p><p>Prices and opening times change, so check with the place itself before you go.</p><p>© ${new Date().getFullYear()} <span class="name"><i>Any</i> Walks</span></p></div></footer>` };
}

// The tag of the counter, when the site is built with one. The file is that of the app: assets/js/services/count.js. docs/COUNTING.md
export const counter = (at, o) => o.count ? `<script defer src="${tools(at, o).up}count.js?${o.stamp}" data-way="${esc(o.count.way)}" data-url="${esc(o.count.url)}" data-key="${esc(o.count.key)}" data-card="${esc(o.count.card)}" data-site="${esc(o.site)}" data-app="${esc(o.app)}" data-page="${esc(at)}"></script>\n` : '';

// The name inside a text is written as in the logo: <Any>Walks with the orange brackets. Only in paragraphs, never inside a link, a button or an address.
// The brackets are drawn by site.css, so search engines, screen readers and copied text keep the plain words.
const inLogo = html => html.replace(/<p[ >][\s\S]*?<\/p>/g, p => p.replace(/(<(a|button)\b[\s\S]*?<\/\2>)|(<[^>]*>)|Any Walks/g, (all, whole, _, tag) => whole || tag || '<span class="name"><i>Any</i> Walks</span>'));
export function frame(p, body, o) {
  const { at } = p, t = tools(at, o), url = o.site + at, home = !at, { top, foot } = around(at, o), crumbs = p.crumbs || [];
  const graph = [...(home ? [{ '@type': 'Organization', '@id': o.site + '#any-walks', name: 'Any Walks', url: o.site, logo: o.site + 'icon.png' }, { '@type': 'WebSite', name: 'Any Walks', url: o.site, inLanguage: 'en-GB', publisher: { '@id': o.site + '#any-walks' } }] : [{ '@type': 'BreadcrumbList', itemListElement: [['', 'Home'], ...crumbs, [at, p.name]].map(([to, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: o.site + to })) }]), ...(p.data ? [p.data(url)] : [])];
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#111827">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">${o.hidden || p.lost ? '\n<meta name="robots" content="noindex">' : ''}
${p.lost ? '' : `<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Any Walks"><meta property="og:locale" content="en_GB">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:image" content="${o.site}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Any Walks: make every trip count">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>
`}<link rel="preload" href="${home ? '' : t.up}overpass.woff2" as="font" type="font/woff2" crossorigin><link rel="icon" type="image/svg+xml" href="${home ? '' : t.up}mark.svg"><link rel="apple-touch-icon" href="${home ? '' : t.up}icon.png">
<link rel="stylesheet" href="${home ? '' : t.up}site.css?${o.stamp}">
</head>
<body${home ? ' class="home"' : ''}>
<a class="skip" href="#main">Skip to the text</a>
${top}
<main id="main">
${home ? '' : `<div class="head${p.sky ? ' sky' : ''}"><div class="wrap">${p.lost ? '' : `<nav class="crumbs" aria-label="Where you are"><ol><li>${t.a('', 'Home')}</li>${crumbs.map(([to, name]) => `<li>${t.a(to, name)}</li>`).join('')}<li aria-current="page">${esc(p.name)}</li></ol></nav>`}
<h1>${p.h1}</h1>${inLogo(`<p class="lead">${p.lead}</p>`)}${p.top || ''}</div></div>`}
${inLogo(body)}
</main>
${foot}
${p.lost ? '' : counter(at, o)}</body>
</html>
`;
}
