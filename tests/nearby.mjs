// The search function: who may search, what a search may look like, and what is said when something goes wrong.
// Google and the database are stand-ins; no request leaves this computer. Run: node --experimental-strip-types nearby.mjs
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); if (!c) process.exitCode = 1 };
const GOOGLE = 'google-secret-key', env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', GOOGLE_MAPS_API_KEY: GOOGLE, SUPABASE_SERVICE_ROLE_KEY: 'service-key' }, logs = [];
let may = true, handler, calls = [], limit = 'ok', google = () => J({ places: [] }), auth = null;
const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
globalThis.Deno = { serve: f => { handler = f }, env: { get: k => env[k] } };
console.error = (...a) => logs.push(a.join(' '));
globalThis.fetch = async (u, o = {}) => {
  u = String(u); calls.push({ u, h: o.headers, b: o.body && JSON.parse(o.body), signal: o.signal });
  if (u === 'http://db/auth/v1/user') return auth ? auth() : o.headers.Authorization === 'Bearer good' ? J({ id: 'x' }) : J({}, 401);
  if (u.endsWith('/feature_on')) return may === null ? J({}, 500) : J(may);
  if (u.endsWith('/reserve_places_requests')) return limit === null ? J({}, 500) : J(limit);
  return google(calls.at(-1));
};
const { TYPES } = await import('../supabase/functions/nearby-places/guard.ts'); await import('../supabase/functions/nearby-places/index.ts');
const P = { latitude: 50.08, longitude: 14.42 }, GOOD = { points: [P], radius: 600, includedTypes: ['cafe'], customQuery: '' };
const ask = async (body, headers = {}) => { calls = []; const r = await handler(new Request('http://f', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer good', ...headers }, body: typeof body === 'string' || body instanceof ReadableStream ? body : JSON.stringify(body), duplex: 'half' })); const text = await r.text(); return { status: r.status, text, json: JSON.parse(text), headers: r.headers, paid: calls.filter(c => c.u.includes('googleapis')).length, reserved: calls.filter(c => c.u.includes('reserve')).length } };
const no = (r, s) => r.status === s && !r.paid && !r.reserved && !!r.json.error;
let r = await ask(GOOD); ok('a signed-in person searches', r.status === 200 && r.paid === 1 && r.reserved === 1, r);
let g = calls.at(-1); ok('by kind: only inside the circle', g.u.endsWith('places:searchNearby') && g.b.includedTypes.join() === 'cafe' && g.b.locationRestriction.circle.radius === 600 && !g.b.textQuery && g.h['X-Goog-Api-Key'] === GOOGLE && g.signal, g);
r = await ask({ points: [P], radius: 2000, includedTypes: [], customQuery: '  park and ride ' }); g = calls.at(-1); ok('by words', g.u.endsWith('places:searchText') && g.b.textQuery === 'park and ride' && g.b.locationBias.circle.radius === 2000 && !g.b.includedTypes, g);
google = c => J({ places: [{ id: 'same' }, { id: 'p' + c.b.locationRestriction.circle.center.latitude }] }); r = await ask({ ...GOOD, points: [1, 2, 3].map(latitude => ({ latitude, longitude: 0 })) });
ok('several points: one paid request each, all reserved before, no place twice', r.paid === 3 && calls.find(c => c.u.includes('reserve')).b.p_count === 3 && r.json.places.map(p => p.id).join() === 'same,p1,p2,p3', r);
r = await ask({ ...GOOD, radius: 50000 }); ok('the circle stays small', calls.at(-1).b.locationRestriction.circle.radius === 2000);
r = await ask({ points: [P], customQuery: 'x'.repeat(500) }); ok('a long phrase is cut', calls.at(-1).b.textQuery.length === 160);
// ---- who ----
ok('nobody signed in', no(await ask(GOOD, { Authorization: '' }), 401)); ok('another kind of sign-in', no(await ask(GOOD, { Authorization: 'Basic good' }), 401)); ok('an old session', no(await ask(GOOD, { Authorization: 'Bearer bad' }), 401));
auth = () => J({}, 503); r = await ask(GOOD); ok('the sign-in does not answer: nobody gets in', no(r, 503), r); auth = null;
// ---- broken searches ----
for (const [n, b] of [['not JSON', '{'], ['nothing', ''], ['a list', [1]], ['null', 'null'], ['no points', { ...GOOD, points: [] }], ['points in no list', { ...GOOD, points: P }], ['six points', { ...GOOD, points: Array(6).fill(P) }], ['one broken point among good ones', { ...GOOD, points: [P, { latitude: 'x', longitude: 1 }] }],
  ['a number written as text', { ...GOOD, points: [{ latitude: '50', longitude: '14' }] }], ['outside the world', { ...GOOD, points: [{ latitude: 91, longitude: 0 }] }], ['an empty point', { ...GOOD, points: [null] }], ['an unknown kind', { ...GOOD, includedTypes: ['cafe', 'atm'] }], ['a kind that is no word', { ...GOOD, includedTypes: [{}] }], ['kinds in no list', { ...GOOD, includedTypes: 'cafe' }],
  ['neither kind nor words', { ...GOOD, includedTypes: [], customQuery: ' ' }], ['words that are none', { ...GOOD, customQuery: {} }], ['a distance that is none', { ...GOOD, radius: 'far' }], ['a distance below nothing', { ...GOOD, radius: -5 }]]) { r = await ask(b); ok(n + ': refused, nothing is paid', no(r, 400), [n, r]) }
ok('not sent as JSON', no(await ask(JSON.stringify(GOOD), { 'Content-Type': 'text/plain' }), 415)); ok('too long', no(await ask({ ...GOOD, x: 'a'.repeat(9000) }), 413));
let read = 0; r = await ask(new ReadableStream({ pull(c) { read++; c.enqueue(new Uint8Array(1024).fill(32)) } })); ok('endless: reading stops', no(r, 413) && read < 20, [r, read]);
for (const method of ['GET', 'PUT', 'DELETE']) ok(method + ': refused', (await handler(new Request('http://f', { method }))).status === 405);
// ---- the switch places_search ----
r = await ask(GOOD, { 'cf-ipcountry': 'CZ', 'x-place': `gb.1798757285.${'a'.repeat(64)}` }); g = calls.find(c => c.u.endsWith('/feature_on')); ok('the switch is asked for this person with the ticket of their country', g?.b.p_user === 'x' && g.b.p_name === 'places_search' && g.h['x-place'] === `gb.1798757285.${'a'.repeat(64)}` && g.h.Authorization === 'Bearer service-key', g);
may = false; r = await ask(GOOD); ok('switched off: refused in words, nothing is counted or paid', no(r, 403) && /switched off/.test(r.json.error), r); may = null; ok('the switch cannot be read: nothing is paid', no(await ask(GOOD), 503)); may = true;
// ---- limits ----
for (const [word, says] of [['you', /your searches/], ['day', /daily/], ['month', /monthly/]]) { limit = word; r = await ask(GOOD); ok('limit "' + word + '": nothing is paid', r.status === 429 && !r.paid && says.test(r.json.error), r) }
for (const bad of [null, 'later', true]) { limit = bad; r = await ask(GOOD); ok('the limit is not known (' + bad + '): nothing is paid', r.status === 503 && !r.paid, r) } limit = 'ok';
// ---- trouble at Google ----
logs.length = 0; google = () => J({ error: { message: 'API key ' + GOOGLE + ' is not valid for project 12345', status: 'PERMISSION_DENIED' } }, 403); r = await ask(GOOD); const id = r.json.error?.match(/\(([0-9a-f]{8})\)$/)?.[1];
ok('its words stay inside, with a number to find them', r.status === 502 && !!id && !/12345|key|PERMISSION/i.test(r.text) && logs.length === 1 && logs[0].includes(id) && logs[0].includes('403 PERMISSION_DENIED'), [r, logs]); ok('no key, no project and no place in the log', !logs.some(l => l.includes(GOOGLE) || l.includes('12345') || l.includes('50.08')), logs);
google = () => { throw new DOMException('slow', 'TimeoutError') }; r = await ask(GOOD); ok('no answer in time', r.status === 502 && logs.at(-1).includes('TimeoutError') && !r.text.includes('slow'), r);
google = () => new Response('<html>', { status: 200 }); r = await ask(GOOD); ok('an answer that is none: no places', r.status === 200 && !r.json.places.length, r);
google = c => c.b.locationRestriction.circle.center.latitude === 2 ? J({}, 500) : J({ places: [{ id: 'a' }] }); r = await ask({ ...GOOD, points: [1, 2].map(latitude => ({ latitude, longitude: 0 })) }); ok('one of two fails: said so, no half answer', r.status === 502, r);
delete env.GOOGLE_MAPS_API_KEY; r = await ask(GOOD); ok('no key yet: nobody is told its name', r.status === 500 && !/GOOGLE/.test(r.text), r); env.GOOGLE_MAPS_API_KEY = GOOGLE; google = () => J({ places: [] });
// ---- which pages may read the answer ----
const from = async o => (await ask(GOOD, o ? { Origin: o } : {})).headers.get('access-control-allow-origin'), HOME = 'https://yuraka1.github.io';
ok('the page of the app', await from(HOME) === HOME); ok('no other page', await from('https://evil.example') === HOME && await from('null') === HOME && await from('') === HOME);
env.APP_ORIGINS = 'https://app.example, http://plain.example,*,https://x.example/path'; ok('a page from the settings', await from('https://app.example') === 'https://app.example'); ok('but nothing without https, no star and no path', (await Promise.all(['http://plain.example', '*', 'https://x.example/path', 'https://x.example'].map(from))).every(o => o === HOME));
const pre = await handler(new Request('http://f', { method: 'OPTIONS', headers: { Origin: 'https://app.example' } })); ok('asked before the request: the same', pre.status === 200 && pre.headers.get('access-control-allow-origin') === 'https://app.example' && pre.headers.get('vary') === 'Origin');
// ---- the app and the list of kinds ----
const html = createRequire(import.meta.url)('./source.js')(), part = (a, b) => { const i = html.indexOf(a); return i < 0 ? '' : html.slice(i, html.indexOf(b, i)) };
const kinds = [part('const typeMap={', '};'), part('const PLAN_B=[', '\n];'), part('const MEAL_KINDS=[', '];'), ...[...html.matchAll(/ask\((?:\{includedTypes:)?(\[[^\]]*\])/g)].map(m => m[1])].flatMap(t => [...t.matchAll(/'([a-z]+(?:_[a-z]+)*)'/g)].map(m => m[1]));
ok('every kind the app asks for is allowed', kinds.length > 40 && kinds.every(k => TYPES.has(k)), [kinds.length, [...new Set(kinds)].filter(k => !TYPES.has(k))]); ok('and nothing else is', [...TYPES].every(k => kinds.includes(k)), [...TYPES].filter(k => !kinds.includes(k)));
