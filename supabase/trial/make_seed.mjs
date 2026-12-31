// Writes seed.sql from demo.mjs. Run it after every change of the demo data: node supabase/trial/make_seed.mjs
import { writeFileSync } from 'node:fs';
import { CITIES } from './demo.mjs';
const sql = v => "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb", out = [];
for (const { places, id, ...city } of CITIES) {
  out.push(`insert into public.demo_cities(id, data) values ('${id}', ${sql(city)});`);
  const rows = places.map(({ id: n, hours, closed, adult, child, ...p }) => {
    const [a, b] = hours.split('-'), week = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, closed.includes(d) ? null : [a, b]]));
    return `('${n}', '${id}', ${sql({ name: p.name, address: `${p.name}, ${city.name}, ${city.country}`, kind: p.kind === 'food' ? 'restaurant' : 'attraction', sort: p.kind, about: p.about, lat: p.lat, lon: p.lon, minutes: p.minutes, hours: week, price: { amount: adult, child, currency: city.currency, per: 'person' }, status: 'demo' })})`;
  });
  out.push(`insert into public.demo_places(id, city_id, data) values\n${rows.join(',\n')};`);
}
writeFileSync(new URL('./seed.sql', import.meta.url), `-- Made by make_seed.mjs from demo.mjs. Do not change it by hand. Safe to run again: it replaces the demo data and nothing else.
begin;
delete from public.demo_cities;
${out.join('\n')}
-- The switches of the test project, as decided in docs/QUESTIONS.md, Q8 and Q9: what is on is on for the accounts in app_testers, in practice mode too, and the
-- old way with ChatGPT only for those in app_admins. Both lists start empty and are written by hand. What the test project does not have (a key of Google, people
-- to invite) is off, and what only it has is on. A value that somebody has already set stays; the two that start with everyone are put off when this runs again.
insert into public.app_settings (key, value) values ('ai_planner', 'testers'), ('legacy_manual_ai', 'admins'), ('guide_discovery', 'testers'), ('audio', 'testers'), ('creator_earnings', 'testers'),
  ('name_sign_in', 'everyone'), ('example_days', 'everyone') on conflict (key) do update set value = excluded.value where btrim(app_settings.value) = '';
update public.app_settings set value = '' where key in ('places_search', 'together') and value = 'everyone';
-- Limits of the trial. What is left out has the value of the function planner_number().
update public.planner_settings set data = data || '{"person_day": 40, "guest_pass": 15, "address_day": 60, "guests_day": 200, "all_day": 400, "month": 4000, "usd_day": 1, "usd_month": 5}'::jsonb;
commit;
`);
