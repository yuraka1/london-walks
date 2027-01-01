// The app on a phone that is set to dark: the night blue on every screen, every word easy to read, and the look of the day left as it was.
// The colours are made by scripts/build_dark.mjs. Run: LW_AXE=<axe.min.js> node --experimental-strip-types dark-page.mjs [folder for screenshots]
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { appServer, ok } from './app-server.mjs';
import { colour, NIGHT } from '../scripts/build_dark.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), shots = process.argv[2]; if (shots) mkdirSync(shots, { recursive: true });

// ---- how a colour is changed ----
ok('paper becomes blue, ink becomes light, green words become mint', colour('#fff', 'paper') === NIGHT.card && colour('#12262b', 'word') === NIGHT.ink && colour('#14684e', 'word') === NIGHT.mint);
ok('orange, yellow and the evening sky stay', ['#ff8a1f', '#ffc72e', '#e7a978', '#111827', '#23344f'].every(c => colour(c, 'paper') === c));
ok('a green button stays green under white words', colour('#14684e', 'paper') === NIGHT.green && colour('#fff', 'word') === '#fff');

const { errs, people, as, service, session, phone, close } = await appServer({ base: 'https://yuraka1.github.io/london-walks/', dir: root, url: 'https://mvszvfehmexshvolvwnk.supabase.co', key: 'x' });
const wait = (pg, ms = 400) => pg.waitForTimeout(ms), ground = pg => pg.evaluate(() => (getComputedStyle(document.documentElement).backgroundImage.match(/rgb\([^)]*\)/) || [getComputedStyle(document.body).backgroundColor])[0]), blue = 'rgb(28, 40, 64)';
const STOPS = [['Prague Castle', 50.0909, 14.4005], ['Charles Bridge', 50.0865, 14.4114], ['Old Town Square', 50.0875, 14.4213]].map(([name, lat, lon], i) => ({ id: 's' + i, name, address: 'Prague, Czechia', lat, lon, visitMinutes: 40, status: 'planned' }));
const look = async (pg, n) => { await wait(pg); if (shots) await pg.screenshot({ path: `${shots}/${n}.png` }); if (!process.env.LW_AXE) return;
  await pg.addScriptTag({ path: process.env.LW_AXE }); const bad = await pg.evaluate(() => axe.run(document, { runOnly: ['color-contrast'] }).then(r => r.violations.flatMap(v => v.nodes.map(x => x.target.join(' ') + ' ' + x.any[0]?.data?.contrastRatio)))); ok('easy to read in the dark: ' + n, !bad.length, bad.slice(0, 12)) };
const part = async (n, f) => { try { await f() } catch (e) { ok(`part “${n}” went to its end`, false, String(e).slice(0, 300)) } };

await Promise.all([part('first screens', async () => {
  const pg = await phone(); await pg.waitForSelector('.home-ways'); await pg.emulateMedia({ colorScheme: 'light' }); const day = await ground(pg); await pg.emulateMedia({ colorScheme: 'dark' });
  ok('it follows the phone at once, and by day nothing has changed', day === 'rgb(245, 245, 242)' && await ground(pg) === blue, [day, await ground(pg)]); await look(pg, 'home');
  for (const s of ['library', 'ideas', 'route']) { await pg.evaluate(s => lwShowScreen(s), s); await look(pg, 'empty-' + s) } await pg.evaluate(() => lwToggleAccountMenu(true)); await look(pg, 'menu');
}), part('a walk', async () => {
  const pg = await phone('', { kept: { 'lw-stops': JSON.stringify(STOPS) } }); await pg.emulateMedia({ colorScheme: 'dark' }); await wait(pg, 800); await pg.evaluate(() => lwShowScreen('route')); await look(pg, 'plan');
  await pg.evaluate(() => document.getElementById('walkMore').click()); await look(pg, 'walk-sheet'); await pg.keyboard.press('Escape'); await pg.evaluate(() => typeof closeDrop === 'function' && closeDrop());
  await pg.evaluate(() => document.querySelector('#startWalk')?.click()); await wait(pg, 1200); await look(pg, 'walking'); await pg.evaluate(() => scrollTo(0, 700)); await look(pg, 'walking-below');
}), part('the view for children', async () => {
  const mum = { id: crypto.randomUUID(), name: 'Mum', email: 'mum@example.com', password: '-' }, FAM = crypto.randomUUID(); people.set('Mum', mum);
  await service('insert into auth.users values($1,$2)', [mum.id, mum.email]); await service("insert into families(id,name,created_by) values($1,'The Walkers',$2)", [FAM, mum.id]); await service("insert into family_members(family_id,user_id,role) values($1,$2,'owner') on conflict do nothing", [FAM, mum.id]);
  const r = (await as(mum.id, 'select create_family_route($1,$2,null,$3) v', [FAM, 'Prague', new Date().toISOString().slice(0, 10)]))[0].v; await as(mum.id, 'select replace_family_route_stops($1,$2::jsonb)', [r, JSON.stringify(STOPS.map((s, i) => ({ position: i, name: s.name, address: s.address, latitude: s.lat, longitude: s.lon, time_fixed: false, visit_minutes: 40 })))]);
  const pg = await phone(), s = session(mum); await pg.emulateMedia({ colorScheme: 'dark' }); await pg.evaluate(h => { history.replaceState({}, '', location.pathname + '#' + h); location.reload() }, `access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=172800&refresh_token=r&token_type=bearer`);
  await pg.waitForFunction(() => window.lwSession && localStorage.getItem('lw-flags')); await wait(pg, 1500); await pg.evaluate(() => lwShowScreen('library')); await look(pg, 'my-walks'); await pg.evaluate(() => lwShowScreen('family')); await look(pg, 'family');
  await pg.evaluate(() => lwSetSimpleView(true)); await wait(pg, 900); ok('the view for children is open', await pg.evaluate(() => document.body.classList.contains('simple'))); await look(pg, 'simple');
}), part('the page of a child', async () => {
  const pg = await phone('child.html'); await pg.emulateMedia({ colorScheme: 'dark' }); await wait(pg, 800); ok('the page of a child is as blue', await ground(pg) === blue, await ground(pg)); await look(pg, 'child');
})]);
ok('no errors on the pages', !errs.length, errs.slice(0, 5)); await close();
