// Both ways to sign in to the trial: a made-up name with a password, and Google. Google itself is played here: its page is a stand-in, and so is
// what it sends back. The page is the one scripts/build_trial.mjs makes. docs/TRIAL.md
// Run: node --experimental-strip-types google-page.mjs [folder for screenshots]
import { fileURLToPath } from 'node:url';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appServer, ok } from './app-server.mjs';
import { buildTrial, TRIAL } from '../scripts/build_trial.mjs';
const dir = mkdtempSync(join(tmpdir(), 'trial-')) + '/', shots = process.argv[2], B = 'https://yuraka1.github.io/any-walks-trial/'; buildTrial(dir); if (shots) mkdirSync(shots, { recursive: true });
const own = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [TRIAL.store + k, v])); // the trial keeps its things under names of its own
const { S, asked, errs, people, service, session, phone, close } = await appServer({ base: B, dir, url: TRIAL.url, key: TRIAL.key });
const until = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 15000 }), wait = (pg, ms = 300) => pg.waitForTimeout(ms), box = pg => pg.innerText('#signInBox'), here = pg => pg.evaluate(() => screenNow()), shot = async (pg, n) => { if (shots) { await wait(pg, 400); await pg.screenshot({ path: `${shots}/${n}.png` }) } };
const GOOGLE = '#signInGoogle', PLACE = { name: 'Prague, Czechia', lat: 50.0875, lon: 14.4213 }, DEST = { 'lw-new-walk': JSON.stringify({ where: PLACE.name, town: PLACE, towns: [PLACE] }) }, WALK = { 'lw-stops': JSON.stringify([['Prague Castle', 50.0909, 14.4005], ['Charles Bridge', 50.0865, 14.4114]].map(([name, lat, lon]) => ({ name, address: name, lat, lon }))), 'lw-route-meta': JSON.stringify({ title: 'Two sights', city: 'Prague, Czechia' }) };
// Google's page: it only remembers where it was asked to return to.
const toGoogle = async pg => { await pg.click(GOOGLE); await pg.waitForURL(/\/auth\/v1\/authorize/); return new URL(pg.url()) };
const person = async name => { const p = { id: crypto.randomUUID(), name, email: name + '@example.com', password: '-' }; people.set(name, p); await service('insert into auth.users values($1,$2)', [p.id, p.email]); return p };
const back = (pg, url, p) => { const s = session(p); return pg.goto(`${url.searchParams.get('redirect_to')}#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=172800&refresh_token=r&token_type=bearer`) };
const signedIn = pg => until(pg, () => window.lwSignedIn?.() && document.getElementById('loginStatus').textContent === 'Signed in.');
try {
  S.googleOn = true;
  // ---- the window has both ----
  let pg = await phone('', { kept: own(DEST) }); await pg.click('#homeSignIn'); await pg.waitForSelector('#signInBox[open]'); let t = await box(pg);
  ok('the window offers Google and a trial account', /Continue with Google/.test(t) && /Make an account/.test(t) && /I have an account/.test(t) && /Not now/.test(t), t); ok('it says what the app gets from Google', /name and (e-?mail|address)/i.test(t), t); await shot(pg, 'g1-both');
  for (const w of [320, 390]) { await pg.setViewportSize({ width: w, height: w === 320 ? 568 : 844 }); await wait(pg, 80); ok(`it fits a phone ${w} wide`, await pg.evaluate(() => { const b = document.getElementById('signInBox'), r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth && [...b.querySelectorAll('button,input')].every(x => x.getBoundingClientRect().height >= 44) })) }
  if (process.env.LW_AXE) { await pg.addScriptTag({ path: process.env.LW_AXE }); const v = await pg.evaluate(() => axe.run('#signInBox', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }).then(r => r.violations.map(x => x.id))); ok('nothing against WCAG', !v.length, v) }
  await pg.click('#signInBox button:has-text("Not now")');
  // ---- from the town to Google and back to the town ----
  await pg.click('#homeTown'); await pg.waitForSelector('#townWalk'); await pg.evaluate(() => void window.lwSignIn()); await pg.waitForSelector(GOOGLE); let url = await toGoogle(pg);
  ok('Google is asked for by the test project, and the answer comes to the page of the trial', url.origin === TRIAL.url && url.searchParams.get('provider') === 'google' && url.searchParams.get('redirect_to') === B, url.href); ok('nothing secret goes with it', !/secret|password|token/i.test(url.search), url.search);
  const gina = await person('gina'); await back(pg, url, gina); await signedIn(pg); await until(pg, () => screenNow() === 'town'); await wait(pg, 800);
  ok('back on the same page, with the same town', await here(pg) === 'town' && /Prague/.test(await pg.innerText('#townBody')) && !await pg.isVisible('#signInBox'), await here(pg)); ok('no keys stay in the address', !/token/.test(pg.url()), pg.url());
  await pg.reload(); await wait(pg, 1500); ok('still signed in after a restart, and the way back is used once', await pg.evaluate(() => !!window.lwSignedIn() && !localStorage.getItem('lw-sign-back')));
  // ---- in the middle of saving ----
  pg = await phone('', { kept: own({ ...DEST, ...WALK }) }); await wait(pg, 800); await pg.evaluate(() => void window.lwSignIn()); await pg.click('#signInBox button:has-text("Not now")'); await pg.evaluate(() => void lwSaveCloud()); await pg.waitForSelector(GOOGLE); url = await toGoogle(pg); const hans = await person('hans'); await back(pg, url, hans); await signedIn(pg); await until(pg, () => localStorage.getItem('lw-cloud-route-id'));
  ok('a save that Google interrupted is finished, once', (await service('select count(*)::int n from routes where owner_id=$1', [hans.id]))[0].n === 1);
  // ---- refused at Google, and other trouble ----
  for (const [name, query, say] of [['the person cancels', 'error=access_denied&error_code=access_denied&error_description=The+user+denied+the+request', /not finished|cancel/i], ['something breaks on the way', 'error=server_error&error_code=unexpected_failure&error_description=Unable+to+exchange+external+code', /did not work/i]]) for (const sign of ['?', '#']) {
    pg = await phone('', { kept: own(DEST) }); await pg.click('#homeTown'); await pg.waitForSelector('#townWalk'); await pg.evaluate(() => void window.lwSignIn()); await pg.waitForSelector(GOOGLE); url = await toGoogle(pg); await pg.goto(url.searchParams.get('redirect_to') + sign + query); await pg.waitForSelector('#signInBox[open]'); t = await box(pg);
    ok(`${name} (${sign}): said in plain words, both ways are offered again`, say.test(t) && !/exchange|denied/.test(t) && /Continue with Google/.test(t) && /Make an account/.test(t), t); await pg.click('#signInBox button:has-text("Not now")'); ok('and the page and the town are as before', await here(pg) === 'town' && !/error/.test(pg.url()) && /Prague/.test(await pg.innerText('#townBody')), [await here(pg), pg.url()]); if (sign === '#') await shot(pg, 'g2-after');
  }
  // ---- Google is not switched on in the project ----
  S.googleOn = false; pg = await phone('', { kept: own(DEST) }); const gone = S.google; await pg.click('#homeSignIn'); await pg.click(GOOGLE); await until(pg, () => /not switched on/i.test(document.querySelector('.sign-said').textContent)); ok('Google that is not set up is said here, not on a page of an error', pg.url() === B && S.google === gone && /name and a password/i.test(await pg.innerText('.sign-said')), await box(pg)); await shot(pg, 'g3-off');
  await pg.fill('#signInName', 'Nora-1'); await pg.fill('#signInPassword', 'walks-and-parks'); await pg.click('#signInMake'); await signedIn(pg); await until(pg, () => !document.getElementById('signInBox').open); ok('a trial account still can be made', people.has('nora-1') && !await pg.isVisible('#signInBox'));
  pg = await phone('', { kept: own(DEST) }); await pg.click('#homeSignIn'); await pg.fill('#signInName', 'Nora-1'); await pg.fill('#signInPassword', 'walks-and-parks'); await pg.click('#signInKnown'); await signedIn(pg); await until(pg, () => !document.getElementById('signInBox').open); ok('and it opens with its name and password', !await pg.isVisible('#signInBox'));
  // ---- no connection ----
  S.googleOn = 'lost'; pg = await phone('', { kept: own(DEST) }); await pg.click('#homeSignIn'); await pg.click(GOOGLE); await until(pg, () => /connection/i.test(document.querySelector('.sign-said').textContent)); ok('without an answer nobody is sent away, and one can try again', pg.url() === B && await pg.isEnabled(GOOGLE));
  // ---- what is in the files ----
  const files = ['app/config.js', 'services/cloud.js', 'services/supabase.js', 'features/planner.js'].map(f => readFileSync(dir + 'assets/js/' + f, 'utf8')).join('\n'); ok('no secret of Google in the page, and no way to the live app', !/GOCSPX|client_secret|service_role|sb_secret/.test(files) && !/london-walks\/'/.test(files));
  ok('nothing broke on the page', !errs.length, errs);
} catch (e) { ok('went to its end', false, String(e.stack).slice(0, 900)) } finally { await close(); rmSync(dir, { recursive: true, force: true }) }
