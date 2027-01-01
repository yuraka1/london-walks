// The page of the trial, from the first look without an account to a saved walk that is opened again and taken away.
// The page is the one scripts/build_trial.mjs makes, the server is in app-server.mjs. Run: node --experimental-strip-types planner-page.mjs
import { appServer, ok } from './app-server.mjs';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildTrial, TRIAL } from '../scripts/build_trial.mjs';
const out = fileURLToPath(new URL('out/trial/', import.meta.url)), root = fileURLToPath(new URL('..', import.meta.url));

// ---- what is built ----
buildTrial(out);
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]), files = walk(out).filter(f => /\.(js|html|css|webmanifest)$/.test(f) && !f.includes('/lib/'));
ok('the trial never names the live project', !files.some(f => readFileSync(f, 'utf8').includes('mvszvfehmexshvolvwnk')));
ok('no key of a provider or of the server is in it', !files.some(f => /gsk_|sk-or-|service_role|sb_secret_/.test(readFileSync(f, 'utf8'))));
const config = readFileSync(join(root, 'assets/js/app/config.js'), 'utf8');
ok('the live app opens for guests too', /guests:true/.test(config) && /store:''/.test(config));
ok('the trial has a store of its own and is kept from search engines', readFileSync(join(out, 'sw.js'), 'utf8').includes("'any-walks-trial-v") && readFileSync(join(out, 'index.html'), 'utf8').includes('noindex'));
let refused = ''; try { buildTrial(root) } catch (e) { refused = e.message } ok('it is never built over the app itself', /app itself/.test(refused));

const { S, outside, bodies, errs, people, as, service, phone, close } = await appServer({ base: 'https://yuraka1.github.io/any-walks-trial/', dir: out, url: TRIAL.url, key: TRIAL.key });
S.form = true;
const until = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 15000 }), names = pg => pg.evaluate(() => stops.map(s => s.name)), store = (pg, k) => pg.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k), counted = pg => until(pg, () => !planBusy && JSON.parse(localStorage.getItem('lw-plan') || '{}').sign === planSign());
const see = pg => pg.evaluate(() => document.body.innerText), change = async (pg, text) => { await pg.fill('#planChange', text); await pg.click('.plan-change button'); await until(pg, () => !planBusy && planSaid) };

try {
  let pg = await phone(); await pg.waitForSelector('#planCities button');
  await pg.evaluate(() => lwToggleAccountMenu(true)); ok('the foot of the menu says that this is the test app, and which version', /Test app, version \d{3}(\.\d+)?\s*$/.test(await pg.innerText('#accountMenu')), await pg.innerText('#accountMenu')); await pg.evaluate(() => lwToggleAccountMenu(false));
  ok('without an account the form is open at once', await pg.isVisible('#planButton') && await pg.isHidden('#loginScreen'));
  ok('the way through ChatGPT is not offered', !/chatgpt|copy and open/i.test(await see(pg)) && await pg.isHidden('#pasteButton'));
  ok('it says that the plan is made by AI and what not to write', /made by AI/.test(await see(pg)) && /home addresses/.test(await see(pg)));
  ok('a guest has no switch of the old way', await pg.evaluate(() => !document.getElementById('manualAI') && !manualAI()));
  ok('nothing is wider than the phone', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await pg.click('#planButton'); ok('without a place it asks for one', /where/.test(await pg.innerText('#plannerStatus')));
  // ---- the form ----
  await pg.click('#planCities button:has-text("Prague")'); await pg.click('#planForm button[aria-label="More: Children"]'); await pg.fill('#planBudget', '9000'); await pg.press('#planBudget', 'Tab'); await pg.click('#planLikes button:has-text("Views")'); await pg.click('#walkAsk button:has-text("Whole day")'); await pg.fill('#tripRequest', 'my son loves trains');
  S.trouble = '503'; await pg.click('#planButton'); await until(pg, () => !planBusy && document.getElementById('plannerStatus').textContent);
  ok('the server is down: a plain word, no walk, and an example day instead', /busy/.test(await pg.innerText('#plannerStatus')) && !(await names(pg)).length && await pg.isVisible('#planExample'));
  await pg.reload(); await pg.waitForSelector('#planCities button[aria-pressed=true]'); S.trouble = '';
  ok('the answers are still there after opening the app again', await pg.inputValue('#askPlace') === 'Prague' && await pg.inputValue('#planBudget') === '9000' && await pg.inputValue('#tripRequest') === 'my son loves trains' && await pg.getAttribute('#planLikes button:has-text("Views")', 'aria-pressed') === 'true');
  await pg.click('#planButton'); await until(pg, () => stops.length > 1); await pg.waitForTimeout(700); let list = await names(pg);
  ok('the form becomes a walk in the app', list.length > 2 && await pg.isVisible('#screen-route'), list);
  ok('every stop has a time, a length and a place', await pg.evaluate(() => stops.every(s => /^\d\d:\d\d$/.test(s.arrivalTime) && s.visitMinutes > 0 && Number.isFinite(s.lat))));
  let onMap = await pg.evaluate(() => { const m = []; map.eachLayer(l => { if (l.getLatLng) m.push(l.getLatLng()) }); return [m.length, m.every(x => map.getBounds().contains(x))] });
  ok('and all of them are on the map', onMap[0] === list.length && onMap[1], onMap);
  const sent = bodies.filter(b => b.task === 'route').at(-1); ok('the form went to our server as fields, never as a question of its own', sent.where === 'Prague' && sent.group.adults === 2 && sent.group.children.join() === '10' && sent.interests.join() === 'views' && sent.budget.amount === 9000 && sent.likes === 'my son loves trains' && !/Reply with|JSON/.test(JSON.stringify(sent)), sent);
  ok('nothing is called checked that nobody has checked', /Prices are not checked yet/.test(await pg.innerText('#planBox')) && await pg.evaluate(() => stops.every(s => !s.openingHours)));
  // ---- changes ----
  await pg.evaluate(() => { stops[0].notes = 'my own note'; save() }); await change(pg, 'take out the last one');
  let now = await names(pg); ok('a change in words changes the walk and says what it did', now.length === list.length - 1 && /Taken out: /.test(await pg.innerText('#planSaid')) && await pg.evaluate(() => stops[0].notes) === 'my own note', [list, now]);
  await pg.click('#planUndo'); await pg.waitForTimeout(200); ok('Undo brings everything back', JSON.stringify(await names(pg)) === JSON.stringify(list));
  for (const t of ['503', 'lost']) { S.trouble = t; await change(pg, 'take out the last one'); ok('the server ' + (t === 'lost' ? 'does not answer' : 'is down') + ': the plan and the wish stay', JSON.stringify(await names(pg)) === JSON.stringify(list) && /as it was/.test(await pg.innerText('#planSaid')) && await pg.inputValue('#planChange') === 'take out the last one') } S.trouble = '';
  ok('a question that got lost was asked again with the same number, and then given up', (l => l.length === 3 && new Set(l.map(b => b.ask)).size === 1)(bodies.filter(b => b.task === 'change').slice(-3)));
  S.lostNames = ['new place']; await pg.evaluate(() => { stops[1].fixed = true; stops[1].arrivalTime = '13:00'; save() }); await change(pg, 'add lunch'); let added = await names(pg); S.lostNames = [];
  ok('a new place comes between the others, a set time stays', added.length === list.length + 1 && /Added: Test new place/.test(await pg.innerText('#planSaid')) && await pg.evaluate(() => stops.find(s => s.fixed)?.arrivalTime) === '13:00', [added, await pg.innerText('#planSaid')]);
  ok('a place the map does not know is named', /does not know Test new place by name/.test(await pg.innerText('#planSaid')) && await pg.evaluate(() => stops.filter(isUnsure).length) === 1);
  // ---- prices and the budget ----
  await pg.click('#planPrices'); await until(pg, () => !pricesBusy && ticketSets().length); await pg.waitForTimeout(300); let box = await pg.innerText('#planBox'), first = await pg.evaluate(() => planCosts().sum);
  ok('prices are asked with one tap, and the budget is counted from them', first > 0 && /for 3/.test(box) && /left of your budget|over your budget|Your budget/.test(box) && /Food is not in it/.test(box), box);
  ok('people go out as ages, not as names', bodies.filter(b => b.task === 'prices').at(-1).people.join() === 'adult,child 10', bodies.at(-1));
  await change(pg, 'take out the last one'); await pg.waitForTimeout(200); const less = await pg.evaluate(() => planCosts().sum); ok('a place taken out: the sum is less', less < first, [first, less]);
  await pg.click('#planUndo'); await pg.waitForTimeout(200); await pg.evaluate(() => { stops.push({ name: 'Castle by hand', address: 'x', lat: 50.09, lon: 14.4, arrivalTime: '17:00', visitMinutes: 60, kind: 'castle' }); save() }); await pg.waitForTimeout(200); box = await pg.innerText('#planBox');
  ok('a new place has no price yet: it is said, and the sum is "at least"', /No prices yet for Castle by hand/.test(box) && /At least/.test(box), box);
  const before = await pg.evaluate(() => planCosts().sum); await pg.click('#planPrices'); await until(pg, () => !pricesBusy); await pg.waitForTimeout(200); const last = bodies.filter(b => b.task === 'prices').at(-1);
  ok('only the new place is asked about, and the sum grows', last.places.length === 1 && last.places[0].name === 'Castle by hand' && await pg.evaluate(() => planCosts().sum) > before && !/No prices yet/.test(await pg.innerText('#planBox')), [last.places, before]);
  await pg.click('#planSum'); await pg.fill('#planLimit', '5'); await pg.press('#planLimit', 'Tab'); await pg.waitForTimeout(200); box = await pg.innerText('#planBox'); ok('another budget is compared at once', /over your budget/.test(box), box);
  await pg.evaluate(() => openTickets()); await pg.waitForTimeout(300); let panel = await see(pg); ok('the tickets say who is to buy what, with links, and nothing of ChatGPT', /Buy/.test(panel) && /AI found these prices/.test(panel) && !/ChatGPT/.test(panel), panel.slice(0, 900));
  ok('nothing can be paid', !/checkout|pay now|credit card|subscribe/i.test(panel)); await pg.evaluate(() => { closeDrop(); lwShowScreen('route') });
  // ---- hours and guides ----
  await pg.evaluate(() => { openWhen('hours'); writeCheck({ date: routeMeta().date }); showWhen() }); await pg.click('#hoursAsk'); await until(pg, () => !hoursBusy && stops.some(s => /:/.test(s.openingHours || ''))); ok('opening hours: one button, and they stand under the stops with their page', await pg.evaluate(() => stops.some(s => /10:00/.test(s.openingHours) && /^https:/.test(s.hoursSource))) && !/ChatGPT/.test(await see(pg)));
  await pg.evaluate(() => { closeDrop(); openGuide(stops.find(s => !isMeal(s))) }); ok('a guide: one button', await pg.isVisible('#guideMake') && !await pg.locator('#guideAsk').count()); await pg.click('#guideMake'); await pg.waitForSelector('.guide-item'); ok('and it is there, with its sources', /AI wrote this/.test(await see(pg)) && !/ChatGPT/.test(await see(pg)) && await pg.evaluate(() => !!guideOf(guideStop)?.rooms[0].items[0].source)); await pg.evaluate(() => closeGuide()); list = await names(pg);
  // ---- saving: after signing in, once ----
  const form = await pg.evaluate(() => localStorage.getItem('lw-plan-form')); await pg.click('#saveNote .link'); await pg.waitForSelector('#signInBox[open]'); await pg.click('#signInBox button:has-text("Not now")'); ok('"Not now": nothing is lost and nothing is sent', JSON.stringify(await names(pg)) === JSON.stringify(list) && !S.saves);
  await pg.click('#saveNote .link'); await pg.fill('#signInName', 'An'); await pg.fill('#signInPassword', 'short'); await pg.click('#signInMake'); ok('a name or a password that is too short is explained', /3 to 30/.test(await pg.innerText('.sign-said')));
  await pg.fill('#signInName', 'Anna-1'); await pg.fill('#signInPassword', 'walks-and-parks'); S.loseAnswer = true; await pg.click('#signInMake'); await until(pg, () => /Could not save/.test(document.getElementById('cloudActionFeedback').textContent));
  ok('the answer to the save is lost: the walk stays on the phone', JSON.stringify(await names(pg)) === JSON.stringify(list) && !await store(pg, 'lw-cloud-route-id').catch(() => 'x'));
  S.holdSave = 400; await pg.evaluate(() => { void lwSaveCloud(); void lwSaveCloud() }); await until(pg, () => localStorage.getItem('lw-cloud-route-id')); await pg.waitForTimeout(1200); S.holdSave = 0;
  const saved = await service('select id,title,(select count(*)::int from route_stops s where s.route_id=r.id) n from routes r'); ok('saved again, tapped twice: one walk with all its stops', saved.length === 1 && saved[0].n === list.length, [saved, S.saves]);
  ok('the walk, its plan and the form are as before signing in', JSON.stringify(await names(pg)) === JSON.stringify(list) && await pg.evaluate(() => localStorage.getItem('lw-plan-form')) === form && await pg.isVisible('#planBox') && await pg.isHidden('#saveNote'));
  // ---- change, save, open again ----
  await change(pg, 'take out the last one'); now = await names(pg); ok('changed after saving: it says that this is not saved yet', now.length === list.length - 1 && await pg.isVisible('#saveNote')); await pg.click('#saveNote .link'); await until(pg, () => document.getElementById('saveNote').hidden);
  ok('saved into the same walk', (await service('select (select count(*)::int from route_stops s where s.route_id=r.id) n from routes r')).map(r => r.n).join() === String(now.length));
  const id = await pg.evaluate(() => localStorage.getItem('lw-cloud-route-id')), token = (await as(people.get('anna-1').id, "select share_route($1,(select array_agg(id) from route_stops where route_id=$1),'x') v", [id]))[0].v;
  await pg.evaluate(() => lwSignOut()); await pg.waitForSelector('#planCities button', { state: 'attached' }); await until(pg, () => document.body.classList.contains('guest')); ok('signed out: nothing of the walk stays on the phone', !(await names(pg)).length && !await store(pg, 'lw-plan') && !await store(pg, 'lw-plan-form'));
  await pg.evaluate(() => lwShowScreen('library')); ok('signed out: the walks of the account are gone from the list', !(await pg.evaluate(() => familyRouteCards.querySelectorAll('.route-card').length)), await pg.innerText('#familyRouteCards'));
  await pg.evaluate(() => lwShowScreen('library')); await pg.click('#guestWalks button'); await pg.fill('#signInName', 'anna-1'); await pg.fill('#signInPassword', 'not-the-password'); await pg.click('#signInKnown'); await until(pg, () => document.querySelector('.sign-said').textContent); ok('a wrong password says no more than that', /do not fit/.test(await pg.innerText('.sign-said')));
  await pg.fill('#signInPassword', 'walks-and-parks'); await pg.click('#signInKnown'); await pg.waitForSelector('.route-card-title'); await pg.click('.route-card-title'); await until(pg, () => stops.length); await pg.waitForTimeout(700);
  ok('signed in again, the walk opens with its stops and its budget', JSON.stringify(await names(pg)) === JSON.stringify(now) && (await store(pg, 'lw-plan')).ask.budget.amount === 5 && /budget/.test(await pg.innerText('#planBox')), [await names(pg), await pg.innerText('#planBox')]);
  // ---- somebody with the link ----
  let g = await phone('#walk=' + token); await g.waitForSelector('#sharedPlaces button'); const shown = await see(g); ok('the link shows the places and nothing of the plan or the money', shown.includes(now[0]) && !/budget|CZK|anna/i.test(shown), shown);
  await g.click('#sharedPlaces button:has-text("Save a copy")'); await until(g, () => stops.length); ok('a copy opens without an account and is not the walk of the other', !await g.evaluate(() => localStorage.getItem('lw-cloud-route-id')) && (await names(g)).length === now.length); await g.context().close();
  await as(people.get('anna-1').id, 'delete from route_shares'); for (const [w, t] of [['a link that was taken back', token], ['a made-up link', '0'.repeat(32)]]) { g = await phone('#walk=' + t); await until(g, () => /turned off/.test(document.getElementById('sharedWalk').textContent)); ok(w + ' opens nothing', !(await see(g)).includes(now[0])); await g.context().close() }
  // ---- the example day, for when the models are down ----
  await pg.evaluate(() => { lwShowScreen('create'); setAsk({ where: 'Prague', near: null }) }); await pg.click('#planExample'); await until(pg, () => demoPlan()); await counted(pg); await pg.waitForTimeout(300); box = await pg.innerText('#planBox'); ok('an example day says that its hours and prices are examples', /Example prices/.test(box) && await pg.evaluate(() => stops.every(s => !s.openingHours || /example/.test(s.openingHours))), box);
  await until(pg, () => audioFound.size); ok('the demo sound of a place is there for who is signed in', await pg.evaluate(() => [...audioFound.values()].flat().every(r => /^Demo: /.test(r.title) && r.by === 'Demo voice')));
  await pg.evaluate(() => openTickets()); await pg.click('#ticketsAsk'); await until(pg, () => ticketSets()[0]?.demo); await pg.waitForTimeout(300); panel = await see(pg); ok('and so do its tickets', /Example prices/.test(panel) && !/ChatGPT/.test(panel)); await pg.evaluate(() => { closeDrop(); lwShowScreen('route') });
  // ---- My walks before anything was saved: never an empty page ----
  { const n = await phone(), library = () => n.evaluate(() => lwShowScreen('library')), cards = () => n.evaluate(() => [...document.querySelectorAll('#familyRouteCards .route-card')].filter(c => c.checkVisibility()).map(c => c.innerText.replace(/\s+/g, ' '))), fine = () => n.evaluate(() => document.getElementById('newRouteButton').checkVisibility());
    await n.waitForSelector('#planCities button'); await library(); ok('a guest without a walk: told so, and a way to begin', /No walks yet/.test(await n.innerText('#screen-library')) && await fine(), await n.innerText('#screen-library'));
    await n.evaluate(() => { lwShowScreen('create'); setAsk({ where: 'Prague', near: null }) }); await n.click('#planExample'); await until(n, () => demoPlan() && stops.length); await counted(n); await library(); const guest = await cards(); ok('a guest sees the walk of this phone in the list', guest.length === 1 && /Only on this phone/.test(guest[0]), guest);
    await n.click('#guestWalks button'); await n.fill('#signInName', 'nova-1'); await n.fill('#signInPassword', 'walks-and-parks'); await n.click('#signInMake'); await until(n, () => !document.body.classList.contains('guest')); await n.waitForTimeout(700); await library(); const mine = await cards();
    ok('signed in, nothing saved yet: the walk of this phone is in the list, with New walk above it', mine.length === 1 && /Only on this phone/.test(mine[0]) && await fine() && !(await service("select 1 from family_members m join auth.users u on u.id=m.user_id where u.email like 'nova-1@%'")).length, [mine, await n.innerText('#screen-library')]);
    ok('and there is nothing to refresh', await n.isHidden('#refreshCloudButton')); await n.click('#familyRouteCards .route-card'); ok('a tap opens it', await n.isVisible('#screen-route')); await n.context().close() }
  // ---- two apps on one site ----
  const kept = await pg.evaluate(() => Object.keys(localStorage)); ok('everything it keeps on the phone has its own name, away from the live app', kept.length > 3 && kept.filter(k => /^(lw|sb)-/.test(k)).length === 0, kept);
  ok('the live project was never asked', !outside.some(u => /supabase\.co/.test(u)) && !outside.some(u => /groq|openrouter|openai|chatgpt/.test(u)), outside); ok('no errors on the page', !errs.length, errs);
} catch (e) { ok('the test came to its end', false, e.message + e.stack.split('\n').slice(1, 5)) }
await close(); process.exit();
