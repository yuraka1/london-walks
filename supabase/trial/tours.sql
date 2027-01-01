-- The demonstration of what guides make, for the test project only: an open tour of Prague, one that is given to people, and a premium one that stays closed.
-- The stories are short, free and written for the trial. The hours are examples. No real guide has made them. Safe to run again.
begin;
insert into public.creators(id, name) values ('e0000000-0000-4000-8000-000000000900', 'Demo guide') on conflict (id) do nothing;
insert into public.creator_terms(id, creator_id, terms, terms_sha256, licence, accepted_at) values ('e0000000-0000-4000-8000-000000000901', 'e0000000-0000-4000-8000-000000000900', 'Demo guide terms', '0000000000000000000000000000000000000000000000000000000000000000', 'Written for the trial. Free. Deleted after the trial.', now()) on conflict (id) do nothing;
insert into public.guide_places(id, osm, creator_id, name, address, city, lat, lon, kind, about, visit_minutes, hours, visibility, published_at) values
  ('e0000000-0000-4000-8000-000000000001', null, 'e0000000-0000-4000-8000-000000000900', 'Old Town Square', 'Old Town Square, Prague, Czechia', 'Prague', 50.0875, 14.4213, 'outside', 'The square in the middle of the old town.', 20, null, 'public', now()),
  ('e0000000-0000-4000-8000-000000000002', null, 'e0000000-0000-4000-8000-000000000900', 'Old Town Hall with the Astronomical Clock', 'Old Town Hall, Prague, Czechia', 'Prague', 50.087, 14.4207, 'sight', 'The clock on the wall of the old town hall.', 15, null, 'public', now()),
  ('e0000000-0000-4000-8000-000000000003', null, 'e0000000-0000-4000-8000-000000000900', 'Klementinum', 'Klementinum, Prague, Czechia', 'Prague', 50.0867, 14.4163, 'museum', 'An old library and a tower with a view.', 50, '{"0": ["10:00", "18:00"], "1": ["10:00", "18:00"], "2": ["10:00", "18:00"], "3": ["10:00", "18:00"], "4": ["10:00", "18:00"], "5": ["10:00", "18:00"], "6": ["10:00", "18:00"]}', 'public', now()),
  ('e0000000-0000-4000-8000-000000000004', 'N90000000000002', 'e0000000-0000-4000-8000-000000000900', 'Charles Bridge', 'Charles Bridge, Prague, Czechia', 'Prague', 50.0865, 14.4114, 'outside', 'The old stone bridge over the Vltava.', 25, null, 'public', now()),
  ('e0000000-0000-4000-8000-000000000005', null, 'e0000000-0000-4000-8000-000000000900', 'Wallenstein Garden', 'Wallenstein Garden, Prague, Czechia', 'Prague', 50.09, 14.406, 'park', 'A quiet garden behind a wall.', 25, '{"0": ["10:00", "18:00"], "1": ["10:00", "18:00"], "2": ["10:00", "18:00"], "3": ["10:00", "18:00"], "4": ["10:00", "18:00"], "5": ["10:00", "18:00"], "6": ["10:00", "18:00"]}', 'public', now()),
  ('e0000000-0000-4000-8000-000000000006', 'N90000000000001', 'e0000000-0000-4000-8000-000000000900', 'Prague Castle', 'Prague Castle, Prague, Czechia', 'Prague', 50.0909, 14.4005, 'castle', 'A castle as big as a small town.', 90, '{"0": ["09:00", "17:00"], "1": ["09:00", "17:00"], "2": ["09:00", "17:00"], "3": ["09:00", "17:00"], "4": ["09:00", "17:00"], "5": ["09:00", "17:00"], "6": ["09:00", "17:00"]}', 'public', now()),
  ('e0000000-0000-4000-8000-000000000007', null, 'e0000000-0000-4000-8000-000000000900', 'Example courtyard', 'Lesser Town, Prague, Czechia', 'Prague', 50.0884, 14.4042, 'outside', 'A made-up place of the trial, for people who have the tour.', 10, null, 'exclusive', now())
on conflict (id) do nothing;
insert into public.guide_content(id, place_id, terms_id, kind, lang, audience, topic, title, body, seconds, heard, visibility, published_at) values
  ('e0000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'History', 'Twenty-seven white crosses', 'Find the wall of the old town hall and look down. There are twenty-seven white crosses in the stones. They stand for twenty-seven people who lost their lives here in 1621, after a war that began in this town.

Now look at the church with the two dark towers. They look the same, but they are not: one is a little wider than the other. Which one?', 90, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000012', 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'History', 'A clock from 1410', 'This clock has been here since 1410. It shows more than the hour: where the sun is, where the moon is, and which sign of the sky it is.

Coming on the hour? Watch the two small windows at the top. Twelve figures go past, and a skeleton rings a bell.', 120, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000013', 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'How it works', 'How to read the clock', 'Stand back a few steps and look for the hand with the golden hand at its end. It shows the time in the Roman numbers.

The hand with the small sun shows where the sun is. When the sun is in the blue part, it is day. When it is in the black part, it is night.

The outer ring has old numbers, from 1 to 24. They count the hours from sunset. That is how people here once told the time.', 300, 'apart', 'public', now()),
  ('e0000000-0000-4000-8000-000000000014', 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'History', 'A bridge that was started in 1357', 'King Charles IV wanted a bridge that would last. The bridge before it was taken by a flood. The work on this one began in 1357.

For hundreds of years it was the only way over the river here. Kings came over it on the way to their crown, and carts with salt and wood did too. Cars went over it as well, until people said: enough, it is for walking.', 240, 'way', 'public', now()),
  ('e0000000-0000-4000-8000-000000000015', 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'children', 'Look around', 'Thirty statues to count', 'There are thirty statues on this bridge. Fifteen on one side, fifteen on the other. Can you find one with a dog? And one with five golden stars around the head?', 120, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000016', 'e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'Look around', 'Who lives in the garden?', 'Be quiet for a moment. Do you hear a loud call? It is not a cat. Peacocks live in this garden, and some of them are white.', 60, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000017', 'e0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'History', 'A castle with a town inside', 'This is not one house but many: palaces, churches, a small street and gardens. People have been building here for more than a thousand years, and each of them in another way.

Walk into the third yard. The big church, St Vitus, was begun in 1344 and finished in 1929. Look for the place where the old part ends and the new one begins.', 480, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000018', 'e0000000-0000-4000-8000-000000000007', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'Look around', 'The door that is not on the map', 'This is an example of a story that only people with the tour can read. The place is made up.', 180, 'here', 'exclusive', now()),
  ('e0000000-0000-4000-8000-000000000019', 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000901', 'story', 'en', 'general', 'Look around', 'Lights on the river', 'This is an example of a premium story. Nobody can open it in the trial.', 240, 'here', 'premium', now())
on conflict (id) do nothing;
-- Published at the end, when its parts are there: a published tour is changed only with a word (guide_as).
insert into public.guide_tours(id, terms_id, title, about, city, lang, visibility) values
  ('e0000000-0000-4000-8000-000000000031', 'e0000000-0000-4000-8000-000000000901', 'Demo: The way of the kings', 'From the old square over the bridge up to the castle. Made for the trial.', 'Prague', 'en', 'public'),
  ('e0000000-0000-4000-8000-000000000032', 'e0000000-0000-4000-8000-000000000901', 'Demo: Behind the walls', 'A short tour for people who were given it.', 'Prague', 'en', 'exclusive'),
  ('e0000000-0000-4000-8000-000000000033', 'e0000000-0000-4000-8000-000000000901', 'Demo: The river in the evening', 'A premium tour. It cannot be opened yet.', 'Prague', 'en', 'premium')
on conflict (id) do nothing;
insert into public.guide_tour_parts(tour_id, n, place_id, content_id, needed) values
  ('e0000000-0000-4000-8000-000000000031', 1, 'e0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000011', true),
  ('e0000000-0000-4000-8000-000000000031', 2, 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000012', true),
  ('e0000000-0000-4000-8000-000000000031', 3, 'e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000013', false),
  ('e0000000-0000-4000-8000-000000000031', 4, 'e0000000-0000-4000-8000-000000000003', null, false),
  ('e0000000-0000-4000-8000-000000000031', 5, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000014', true),
  ('e0000000-0000-4000-8000-000000000031', 6, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000015', false),
  ('e0000000-0000-4000-8000-000000000031', 7, 'e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000016', false),
  ('e0000000-0000-4000-8000-000000000031', 8, 'e0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000017', true),
  ('e0000000-0000-4000-8000-000000000032', 1, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000014', true),
  ('e0000000-0000-4000-8000-000000000032', 2, 'e0000000-0000-4000-8000-000000000007', 'e0000000-0000-4000-8000-000000000018', true),
  ('e0000000-0000-4000-8000-000000000032', 3, 'e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000016', false),
  ('e0000000-0000-4000-8000-000000000033', 1, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000019', true),
  ('e0000000-0000-4000-8000-000000000033', 2, 'e0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000011', true)
on conflict do nothing;
update public.guide_tours set published_at = now() where id in ('e0000000-0000-4000-8000-000000000031', 'e0000000-0000-4000-8000-000000000032', 'e0000000-0000-4000-8000-000000000033') and published_at is null;
commit;
