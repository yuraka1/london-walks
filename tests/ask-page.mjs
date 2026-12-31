// The app itself (not the trial) with the AI on our server: a guest, somebody signed in, and the old way by hand behind its switch.
// Shows that in the new way nothing leaves for an AI service and none of the old fields can be seen, and that in the old way nothing is asked
// of the server. The server is in app-server.mjs. Run: node --experimental-strip-types ask-page.mjs
import { fileURLToPath } from 'node:url';
import { appServer, ok } from './app-server.mjs';
const URL_ = 'https://mvszvfehmexshvolvwnk.supabase.co', root = fileURLToPath(new URL('..', import.meta.url));
const { D, S, say, asked, outside, bodies, errs, people, as, service, session, phone, close } = await appServer({ base: 'https://yuraka1.github.io/london-walks/', dir: root, url: URL_, key: 'x' });
S.form = true;
const until = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 15000 }), names = pg => pg.evaluate(() => stops.map(s => s.name)), see = pg => pg.evaluate(() => document.body.innerText), wait = (pg, ms = 400) => pg.waitForTimeout(ms);
// Everything of the old way that can be seen now.
const OLD = ['#askButton', '#pasteButton', '#pasteBox', '#planHelp', '#guideAsk', '#guideAnswer', '#ticketsText', '#tripPlanText', '#fitText', 'a[href*="chatgpt.com"]'];
const old = pg => pg.evaluate(l => l.flatMap(q => [...document.querySelectorAll(q)].filter(e => e.checkVisibility()).map(() => q)), OLD), wide = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const flag = v => say({ legacy_manual_ai: v }), ai = () => asked.filter(a => /ai-task/.test(a)).length;
const person = async (name, family) => { const p = { id: crypto.randomUUID(), name, email: name + '@example.com', password: '-' }; people.set(name, p); await service('insert into auth.users values($1,$2)', [p.id, p.email]); if (family) p.family = (await as(p.id, "select create_family('Test') v"))[0].v; return p };
const signIn = async (pg, p) => { const s = session(p); await pg.evaluate(h => { history.replaceState({}, '', location.pathname + '#' + h); location.reload() }, `access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=172800&refresh_token=r&token_type=bearer`); await until(pg, () => window.lwSession && document.getElementById('loginStatus').textContent === 'Signed in.') };

try {
  // ---- a guest, the server is asked: this is the way for everybody ----
  let pg = await phone(); await pg.waitForSelector('#planButton'); await wait(pg, 700);
  ok('a new visitor starts with the form, without signing in', await pg.isVisible('#planButton') && await pg.isHidden('#loginScreen'));
  ok('nothing of the old way can be seen', !(await old(pg)).length && !/ChatGPT/.test(await see(pg)), await old(pg));
  ok('and a guest has no switch for it', await pg.evaluate(() => !document.getElementById('manualAI')));
  ok('no example day and no trial words in the app itself', await pg.isHidden('#planExample') && !/trial/i.test(await see(pg)));
  await pg.fill('#askPlace', 'York'); await pg.dispatchEvent('#askPlace', 'change'); await pg.click('#askWhen button:has-text("Tomorrow")'); await pg.click('#planForm button[aria-label="More: Children"]'); await pg.selectOption('#planForm select[aria-label="Age of child 1"]', '7'); await pg.fill('#planBudget', '120'); await pg.press('#planBudget', 'Tab');
  await pg.click('#planButton'); await until(pg, () => stops.length > 1 && !planBusy); await wait(pg, 700); const first = await names(pg), sent = bodies.at(-1);
  ok('the form becomes a plan on the map', first.length === 3 && await pg.isVisible('#screen-route') && await pg.evaluate(() => stops.every(s => s.arrivalTime && Number.isFinite(s.lat)) && !!routeMeta().title), first);
  ok('the page sent fields, the server made the question', sent.task === 'route' && sent.where === 'York' && sent.group.children.join() === '7' && !/JSON|Reply with/.test(JSON.stringify(sent)), sent);
  ok('nothing of the old way on the plan', !(await old(pg)).length && !/ChatGPT/.test(await see(pg)), [await old(pg)]);
  await pg.fill('#planChange', 'add lunch'); await pg.click('.plan-change button'); await until(pg, () => !planBusy && planSaid); ok('a change in words is done on the plan', (await names(pg)).length === 4 && /Added: Test new place/.test(await pg.innerText('#planSaid')));
  await pg.click('#planPrices'); await until(pg, () => !pricesBusy && ticketSets().length); await wait(pg, 300); ok('prices are found and the budget is counted', /for 3/.test(await pg.innerText('#planBox')), await pg.innerText('#planBox'));
  await pg.click('.plan-change button'); await wait(pg, 100); const now = await names(pg); await pg.reload(); await until(pg, () => window.stops?.length || typeof stops !== 'undefined' && stops.length); await wait(pg, 900);
  ok('after closing and opening the app everything is there', JSON.stringify(await names(pg)) === JSON.stringify(now) && /for 3/.test(await pg.innerText('#planBox')));

  // ---- saving: Google takes the page away, and the save goes on ----
  await pg.click('#saveNote .link'); await pg.waitForSelector('#signInBox[open]'); ok('saving asks to sign in with Google and says that the plan stays', /Continue with Google/.test(await pg.innerText('#signInBox')) && /stays on this phone/.test(await pg.innerText('#signInBox')));
  await pg.evaluate(() => { window.lwGoogle = async () => { } }); await pg.click('#signInBox button:has-text("Continue with Google")'); const anna = await person('anna'); await signIn(pg, anna); await until(pg, () => localStorage.getItem('lw-cloud-route-id')); await wait(pg, 700);
  const kept = await service('select r.title,(select count(*)::int from route_stops s where s.route_id=r.id) n,(select data from route_plans p where p.route_id=r.id) plan from routes r'); ok('back from Google the walk is saved by itself, once, with its plan', kept.length === 1 && kept[0].n === 4 && !!kept[0].plan?.ask, kept);
  ok('and it is still open', JSON.stringify(await names(pg)) === JSON.stringify(now) && await pg.isHidden('#saveNote'));
  await pg.fill('#planChange', 'take out the last one'); await pg.click('.plan-change button'); await until(pg, () => !planBusy && planSaid); await pg.click('#saveNote .link'); await until(pg, () => document.getElementById('saveNote').hidden);
  ok('changed in words and saved into the same walk', (await service('select (select count(*)::int from route_stops s where s.route_id=r.id) n from routes r')).map(r => r.n).join() === '3');

  // ---- wishes for a walk, ideas for new ones, a trip with friends ----
  const id = await pg.evaluate(() => localStorage.getItem('lw-cloud-route-id')); await service("update routes set travel_date=current_date+3 where id=$1", [id]);
  await as(anna.id, 'insert into route_suggestions(route_id,proposed_by,title) values($1,$2,$3),($1,$2,$4)', [id, anna.id, 'dinosaur park', 'ice cream']);
  await pg.evaluate(() => { lwShowScreen('ideas'); lwIdeaBox('walk') }); await pg.waitForSelector('#fitAll'); ok('wishes: the button does not speak of ChatGPT', await pg.innerText('#fitAll') === 'Fit both ideas in', await pg.innerText('#fitAll')); await pg.click('#fitAll'); await pg.waitForSelector('#fitAsk', { timeout: 15000 }); ok('and there is one button more, nothing to copy', !(await old(pg)).length, await old(pg)); await pg.click('#fitAsk'); await until(pg, () => !document.getElementById('fitAsk')); await wait(pg, 500);
  ok('the places for the wishes are shown to say yes to', /Test place 1/.test(await pg.innerText('#fitCard')) && !/ChatGPT/.test(await pg.innerText('#fitCard')), await pg.innerText('#fitCard')); await pg.evaluate(() => localStorage.removeItem('lw-fit'));
  const fam = (await as(anna.id, 'select family_id from family_members where user_id=$1', [anna.id]))[0].family_id; await as(anna.id, 'insert into family_ideas(family_id,proposed_by,title) values($1,$2,$3),($1,$2,$4)', [fam, anna.id, 'castles', 'trains']).catch(e => ok('ideas can be written', false, e.message));
  await pg.evaluate(() => { lwIdeaBox('new') }); await pg.waitForSelector('.idea-tick input'); for (const b of await pg.locator('.idea-tick input').all()) if (await b.isVisible() && !await b.isChecked()) await b.check(); await pg.click('#makeWalks'); await wait(pg);
  ok('ideas: their form has one button', await pg.innerText('#planButton') === 'Make walks' && !(await old(pg)).length && await pg.isHidden('#planForm'), [await old(pg), await pg.innerText('#planButton'), await pg.isVisible('#planForm'), await pg.evaluate(() => [ideaPick(), document.getElementById('plannerStatus').textContent])]); await pg.fill('#tripRequest', 'From York, one day, on Saturday'); await pg.click('#planButton'); await until(pg, () => document.getElementById('newWalk').getAttribute('aria-busy') !== 'true' && /Test walk/.test(document.body.innerText)); await wait(pg); ok('walks to choose from come back', bodies.at(-1).ideas.length === 2);
  const trip = (await as(anna.id, "select create_trip('York',current_date+20,current_date+21,true,'We') v"))[0].v; await as(anna.id, 'select add_trip_wish($1,$2)', [trip, 'Railway museum']); await as(anna.id, 'select add_trip_wish($1,$2)', [trip, 'City walls']);
  await pg.evaluate(async () => { lwShowScreen('library'); await lwLoadTrips() }); await wait(pg); await pg.click('.trip-head'); await wait(pg); await pg.click('.trip-plan button:has-text("Make the plan from both wishes")'); await wait(pg, 200); ok('a trip: one button makes the common plan', await pg.isVisible('#tripPlanAsk') && !(await old(pg)).length, await pg.innerText('#tripList')); await pg.click('#tripPlanAsk'); await until(pg, () => /Test place 1/.test(document.getElementById('tripList').innerText)); const t = bodies.at(-1); ok('groups go out as letters, without their names', t.task === 'trip' && !/We\b|anna/i.test(JSON.stringify(t)), t);

  // ---- the old way, turned on in the menu ----
  ok('somebody signed in who is no admin has no switch', await pg.evaluate(() => !document.getElementById('manualAI'))); await service('insert into app_admins(user_id) values($1)', [anna.id]); await pg.evaluate(() => loadFlags(true)); await wait(pg); ok('an admin has it, and it is off', await pg.evaluate(() => document.getElementById('manualAI')?.checked === false));
  const count = ai(), away = outside.length; await pg.evaluate(() => { localStorage.removeItem('lw-idea-pick'); setManualAI(true); lwShowScreen('create') }); await wait(pg);
  ok('turned on: the old fields are there and the new ones are gone', await pg.isVisible('#askButton') && await pg.isVisible('#pasteButton') && await pg.isHidden('#planForm') && await pg.isHidden('#planButton'), await old(pg));
  await pg.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://yuraka1.github.io' }); await pg.evaluate(() => setAsk({ where: 'Bath', near: null })); const pop = pg.context().waitForEvent('page').catch(() => null); await pg.click('#askButton'); await (await pop)?.close(); await wait(pg);
  const text = await pg.evaluate(() => navigator.clipboard.readText()); ok('the question is copied as before', /Bath/.test(text) && /Reply with ONE JSON/.test(text), text.slice(0, 200));
  await pg.evaluate(() => navigator.clipboard.writeText('```json\n' + JSON.stringify({ title: 'Bath day', city: 'Bath', date: '2027-03-05', startTime: '10:00', stops: [{ name: 'Roman Baths', address: 'Abbey Churchyard, Bath', lat: 51.381, lon: -2.3595, arrivalTime: '10:15', visitMinutes: 90 }, { name: 'Royal Crescent', address: 'Bath', lat: 51.387, lon: -2.368, arrivalTime: '12:30', visitMinutes: 30 }] }) + '\n```')); await pg.click('#pasteButton'); await until(pg, () => stops.some(s => s.name === 'Roman Baths')); ok('and the pasted answer becomes the walk', (await names(pg)).join() === 'Roman Baths,Royal Crescent', await names(pg)); await wait(pg, 500);
  ok('the card of the new way is not on it', await pg.isHidden('#planBox').catch(() => true)); await pg.evaluate(() => openTickets()); await wait(pg); ok('tickets are asked by hand too', /ChatGPT/.test(await pg.innerText('#ticketsSheet')) && await pg.locator('#ticketsSheet a[href*="chatgpt.com"]').first().isVisible()); await pg.evaluate(() => { closeDrop(); openGuide(stops[0]) }); await wait(pg); ok('and guides', await pg.isVisible('#guideAsk') && !await pg.locator('#guideMake').count()); await pg.evaluate(() => closeGuide());
  ok('nothing was asked of the server meanwhile', ai() === count, asked.slice(-5)); await pg.reload(); await wait(pg, 1500); ok('it stays on after opening the app again', await pg.evaluate(() => manualAI()));
  await pg.evaluate(() => setManualAI(false)); await wait(pg); await pg.evaluate(() => lwShowScreen('create')); await wait(pg, 200); ok('turned off: the old fields are hidden again, the walk is as it was', !(await old(pg)).length && await pg.isVisible('#planButton') && (await names(pg)).join() === 'Roman Baths,Royal Crescent', await old(pg));

  outside.splice(away); // what the old way opened: chatgpt.com, by a tap on its link

  // ---- who decides about the switch: the server ----
  await pg.evaluate(() => setManualAI(true)); await flag({ who: 'nobody', on: false }); await pg.evaluate(() => loadFlags(true)); await wait(pg); ok('closed on the server: no switch, and the new way even where it was turned on', await pg.evaluate(() => !document.getElementById('manualAI') && !manualAI()) && !(await old(pg)).length, await old(pg));
  await service('delete from app_admins'); await service('insert into app_testers(user_id) values($1)', [anna.id]); await flag({ who: 'admins', on: false }); await pg.evaluate(() => loadFlags(true)); await wait(pg); ok('a tester who is no admin does not see it', await pg.evaluate(() => !document.getElementById('manualAI')));
  await service('insert into app_admins(user_id) values($1)', [anna.id]); await pg.evaluate(() => loadFlags(true)); await wait(pg); ok('named as an admin: it is there', await pg.evaluate(() => !!document.getElementById('manualAI')));
  ok('a visitor cannot change it', /permission denied/.test(await as(anna.id, "update app_settings set value='everyone'").then(() => 'changed', e => e.message)) && /permission denied/.test(await as(anna.id, 'insert into app_admins(user_id) values($1)', [anna.id]).then(() => 'written', e => e.message)));
  await pg.context().close();

  // ---- phones of all sizes ----
  await flag({ who: 'nobody', on: false }); for (const [w, h] of [[320, 568], [375, 667], [393, 852], [430, 932], [844, 390]]) {
    const q = await phone('', { size: { width: w, height: h } }); await q.waitForSelector('#planButton'); await wait(q); const seen = [await wide(q)]; await q.fill('#askPlace', 'York'); await q.dispatchEvent('#askPlace', 'change'); await q.click('#planForm button[aria-label="More: Children"]'); await q.screenshot({ path: 'out/ask-form-' + w + '.png', fullPage: true }); seen.push(await wide(q));
    const small = await q.evaluate(() => [...document.querySelectorAll('#newWalk button,#newWalk input,#newWalk select')].filter(e => e.checkVisibility()).map(e => [e.id || e.textContent || e.type, Math.round(e.getBoundingClientRect().height), /^(INPUT|SELECT)$/.test(e.tagName) && e.type !== 'checkbox' ? parseFloat(getComputedStyle(e).fontSize) : 16]).filter(([, h, f]) => h < 32 || f < 16));
    await q.click('#planButton'); await until(q, () => stops.length > 1 && !planBusy); await wait(q, 600); seen.push(await wide(q)); await q.click('#planPrices'); await until(q, () => !pricesBusy && ticketSets().length); await wait(q, 300); await q.click('#planSum'); await q.screenshot({ path: 'out/ask-plan-' + w + '.png', fullPage: true }); seen.push(await wide(q));
    await q.evaluate(() => openTickets()); await wait(q); seen.push(await wide(q)); ok(`${w}×${h}: from the form to the tickets, nothing is wider than the screen or too small to tap`, seen.every(x => x <= 0) && !small.length, [seen, small]); await q.context().close();
  }
  ok('no question ever went to an AI service from the page', !outside.some(u => /openai|chatgpt|groq|openrouter|anthropic|googleapis.*gen/.test(u)), outside.filter(u => /openai|chatgpt/.test(u))); ok('every question was one of the known tasks', bodies.every(b => ['route', 'change', 'prices', 'fit', 'ideas', 'trip'].includes(b.task)), bodies.map(b => b.task)); ok('no errors on the page', !errs.length, errs);
} catch (e) { ok('the test came to its end', false, e.message + e.stack.split('\n').slice(1, 6)) }
await close(); process.exit();
