// One code, two projects: the page for the test project is the app itself with another block of settings (docs/ARCHITECTURE_DECISIONS.md, docs/FEATURE_FLAGS.md).
// What differs between the two is counted here line by line, and neither of them knows the address or the key of the other. Nothing is asked of anybody.
import { readdirSync, readFileSync, rmSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildTrial, TRIAL } from '../scripts/build_trial.mjs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1200))); if (!c) process.exitCode = 1 };
const app = fileURLToPath(new URL('../', import.meta.url)), out = fileURLToPath(new URL('out/one-code/', import.meta.url)); rmSync(out, { recursive: true, force: true }); buildTrial(out);
const walk = (d, at = '') => readdirSync(d + at).flatMap(f => statSync(d + at + f).isDirectory() ? walk(d, at + f + '/') : [at + f]), made = walk(out), bytes = (d, f) => readFileSync(d + f), text = (d, f) => bytes(d, f).toString('utf8');
const page = ['index.html', 'admin.html', 'numbers.html', 'earnings.html', 'child.html', 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...walk(app, 'lib/'), ...walk(app, 'assets/'), ...walk(app, 'routes/')];

ok('every file of the app is in the test page', page.every(f => made.includes(f)), page.filter(f => !made.includes(f)));
ok('and only a mark for the host comes on top', made.filter(f => !page.includes(f)).sort().join() === '.nojekyll', made.filter(f => !page.includes(f)));
const differ = page.filter(f => !bytes(app, f).equals(bytes(out, f))).sort(); ok('five files differ, by their settings and names', differ.join() === 'assets/js/app/config.js,assets/js/services/updates.js,index.html,manifest.webmanifest,sw.js', differ);
const lines = f => { const a = text(app, f).split('\n'), b = text(out, f).split('\n'); return [a.filter(l => !b.includes(l)), b.filter(l => !a.includes(l))] }, few = Object.fromEntries(differ.map(f => [f, lines(f)]));
ok('no line of behaviour is among them', few['sw.js'].every(l => l.length === 1 && /^const CACHE=/.test(l[0])) && few['assets/js/services/updates.js'].every(l => l.length === 1) && few['manifest.webmanifest'].every(l => l.every(x => /"(short_)?name"/.test(x))) && few['index.html'].flat().every(l => /<title>|<meta name="(robots|apple-mobile-web-app-title)"/.test(l)) && few['assets/js/app/config.js'][1].length === 1 && /^const LW_CONFIG=/.test(few['assets/js/app/config.js'][1][0]), few);
const config = d => new Function(text(d, 'assets/js/app/config.js').match(/const LW_CONFIG=\{[\s\S]*?\};/)[0] + 'return LW_CONFIG')(), live = config(app), test = config(out);
ok('both have the same settings, with other values', Object.keys(live).sort().join() === Object.keys(test).sort().join() && live.url !== test.url && live.key !== test.key && live.store !== test.store && test.url === TRIAL.url, [Object.keys(live), Object.keys(test)]);

ok('only the test page says in the menu what it is', live.mark === '' && test.mark === 'Test app');

// ---- neither knows the other ----
const code = f => /\.(js|html|css|webmanifest)$/.test(f), ref = u => new URL(u).hostname.split('.')[0], names = (d, list, what) => list.filter(f => code(f) && text(d, f).includes(what));
ok('the live app names only its own project and key, in one file', names(app, page, ref(test.url)).length === 0 && names(app, page, test.key).length === 0 && names(app, page, ref(live.url)).join() === 'assets/js/app/config.js', names(app, page, ref(live.url)));
ok('the test page names only its own, in one file', names(out, made, ref(live.url)).length === 0 && names(out, made, live.key).length === 0 && names(out, made, ref(test.url)).join() === 'assets/js/app/config.js', names(out, made, ref(test.url)));
ok('no other project anywhere', [...page.map(f => [app, f]), ...made.map(f => [out, f])].filter(([, f]) => code(f)).every(([d, f]) => (text(d, f).match(/[a-z]{20}(?=\.supabase\.(co|in))/g) || []).every(x => [ref(live.url), ref(test.url)].includes(x))));
const functions = walk(app, 'supabase/functions/').filter(f => /\.ts$/.test(f)); ok('the functions of the server take their project from where they run', functions.length > 8 && !functions.some(f => text(app, f).includes(ref(live.url)) || text(app, f).includes(ref(test.url))), functions.filter(f => /supabase\.co/.test(text(app, f))));
const old = ['20261228212146_leave_reminder.sql', '20261230143945_push_scheduler_secret.sql'], listed = text(app, 'supabase/trial/install.sql'), sql = readdirSync(app + 'supabase/migrations').filter(f => text(app, 'supabase/migrations/' + f).includes(ref(live.url)));
ok('two old migrations name the live project, for its clock: one is not installed in the test project, and the clock of the other is taken away there', sql.join() === old.join() && !listed.includes(old[1]) && /cron\.unschedule/.test(listed) && /speaks to another address/.test(listed), sql);
ok('no secret key in anything the phone gets', ![...page.map(f => [app, f]), ...made.map(f => [out, f])].filter(([, f]) => code(f) && !f.startsWith('lib/')).some(([d, f]) => /sb_secret_|service_role|gsk_[A-Za-z0-9]{10}|sk-or-|sk-ant-|BEGIN [A-Z ]*PRIVATE KEY/.test(text(d, f))));
// What this copy is allowed to know about itself: where it asks, where it stands, and under which name it keeps things. What it does is decided by the switches of its database.
const PLACE = ['count', 'guests', 'key', 'mark', 'page', 'site', 'store', 'url'], uses = page.filter(f => code(f) && !f.startsWith('lib/')).flatMap(f => [...text(app, f).matchAll(/LW_CONFIG(?:\?\.|\.)(\w+)/g)].map(m => m[1] + ' in ' + f));
ok('no part of the app asks which copy it is', Object.keys(live).sort().join() === PLACE.join() && live.guests === test.guests && uses.length > 10 && uses.every(u => PLACE.includes(u.split(' ')[0])) && uses.filter(u => u.startsWith('mark ')).every(u => u.endsWith('services/updates.js')) && !page.some(f => code(f) && !f.startsWith('lib/') && /any-walks-trial|classList\.\w+\('trial'/.test(text(app, f))), [Object.keys(live), uses.filter(u => !PLACE.includes(u.split(' ')[0]))]);
// A phone that has the test page keeps its parts under the number of the version: the next copy has to have another one, also while the app itself has the same.
{ const n = f => text(out, f), first = n('sw.js').match(/-v(\d+)/)[1]; buildTrial(out); const second = n('sw.js').match(/-v(\d+)/)[1]; buildTrial(out); const third = n('sw.js').match(/-v(\d+)/)[1];
  ok('built again into the same folder: a higher number every time, everywhere the same', Number(second) > Number(first) && Number(third) > Number(second) && n('index.html').includes('const APP_VERSION=' + third + ';') && !n('index.html').includes('?v=' + first + '"') && n('index.html').split('?v=' + third + '"').length > 30, [first, second, third]); }
rmSync(out, { recursive: true, force: true });
