-- Three made-up guides for the test project: profiles, recommendations, a series and a list. Runs after tours.sql. No real person says any of this.
-- Two of them recommend the same bridge, each with a reason of their own. Safe to run again.
begin;
insert into public.creators(id, name) values
  ('e0000000-0000-4000-8000-000000000910', 'Demo storyteller'), ('e0000000-0000-4000-8000-000000000920', 'Demo local'), ('e0000000-0000-4000-8000-000000000930', 'Demo draft') on conflict (id) do nothing;
update public.creators c set about = x.about, good_at = x.good_at, regions = x.regions, langs = x.langs, published_at = coalesce(c.published_at, x.published_at) from (values
  ('e0000000-0000-4000-8000-000000000900'::uuid, 'A made-up guide of the trial. Walks slowly, stops often, and likes old streets more than long lists of years.', array['History', 'Old streets'], array['Prague'], array['en', 'cs'], now()),
  ('e0000000-0000-4000-8000-000000000910'::uuid, 'A made-up guide of the trial. Tells short stories that children like too.', array['Stories', 'Families'], array['Prague'], array['en', 'de'], now()),
  ('e0000000-0000-4000-8000-000000000920'::uuid, 'A made-up guide of the trial. Knows where it is quiet when the old town is full.', array['Quiet places', 'Gardens'], array['Prague', 'Central Bohemia'], array['en'], now()),
  ('e0000000-0000-4000-8000-000000000930'::uuid, 'Not published: nobody should see this.', array['Nothing'], array['Prague'], array['en'], null)) x(id, about, good_at, regions, langs, published_at) where c.id = x.id;
insert into public.creator_terms(id, creator_id, terms, terms_sha256, licence, accepted_at) select t.id::uuid, t.creator::uuid, 'Demo guide terms', repeat('0', 64), 'Written for the trial. Free. Demonstration only.', now() from (values
  ('e0000000-0000-4000-8000-000000000911', 'e0000000-0000-4000-8000-000000000910'), ('e0000000-0000-4000-8000-000000000921', 'e0000000-0000-4000-8000-000000000920'), ('e0000000-0000-4000-8000-000000000931', 'e0000000-0000-4000-8000-000000000930')) t(id, creator) on conflict (id) do nothing;

insert into public.guide_places(id, osm, creator_id, name, address, city, lat, lon, kind, about, visit_minutes, hours, visibility, published_at) values
  ('e0000000-0000-4000-8000-000000000008', null, 'e0000000-0000-4000-8000-000000000920', 'Vojan Gardens', 'Vojan Gardens, Prague, Czechia', 'Prague', 50.0886, 14.4098, 'park', 'A small old garden behind a wall.', 20, null, 'public', now())
on conflict (id) do nothing;
insert into public.guide_content(id, place_id, terms_id, kind, lang, audience, topic, title, body, seconds, heard, visibility, published_at) values
  ('e0000000-0000-4000-8000-000000000021', 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000911', 'story', 'en', 'children', 'Stories', 'Guess the statue', 'Choose a statue, but do not say which one. The others may ask five questions, and you may only say yes or no.

Who guesses it first chooses the next one. Two rounds take you from one end of the bridge to the other.', 120, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000022', 'e0000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000921', 'story', 'en', 'general', 'Quiet places', 'Five minutes without a map', 'Put the phone away after this line. Walk until you find a bench where you hear no street, and sit down.

There is nothing you have to see here. That is why this garden is on the list.', 60, 'here', 'public', now()),
  ('e0000000-0000-4000-8000-000000000023', 'e0000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000931', 'story', 'en', 'general', 'Nothing', 'Not published', 'Nobody should see this.', 60, 'here', 'public', null)
on conflict (id) do nothing;

insert into public.guide_recommendations(id, creator_id, terms_id, osm, place_id, city, lang, title, why, visit_minutes, best, tags, sort, published_at) values
  ('e0000000-0000-4000-8000-000000000041', 'e0000000-0000-4000-8000-000000000900', 'e0000000-0000-4000-8000-000000000901', 'N90000000000002', null, 'Prague', 'en', 'Go before breakfast', 'I like this bridge most when the lamps are still on. Later it is a crowd, early it is a bridge.', 25, 'Before 8 in the morning', array['Views', 'Morning'], 1, now()),
  ('e0000000-0000-4000-8000-000000000042', 'e0000000-0000-4000-8000-000000000910', 'e0000000-0000-4000-8000-000000000911', null, 'e0000000-0000-4000-8000-000000000004', 'Prague', 'en', 'Count the statues', 'With children I never hurry here. We count statues, and whoever finds a dog wins.', 30, null, array['Families'], 1, now()),
  ('e0000000-0000-4000-8000-000000000043', 'e0000000-0000-4000-8000-000000000920', 'e0000000-0000-4000-8000-000000000921', null, 'e0000000-0000-4000-8000-000000000008', 'Prague', 'en', 'Rest your feet here', 'Everybody walks past the gate. I send people here when they are tired of being tourists.', 20, 'Any dry afternoon', array['Quiet', 'Gardens'], 1, now()),
  ('e0000000-0000-4000-8000-000000000044', 'e0000000-0000-4000-8000-000000000920', 'e0000000-0000-4000-8000-000000000921', null, 'e0000000-0000-4000-8000-000000000005', 'Prague', 'en', 'Listen for the birds', 'You hear the peacocks before you see them. Stand still at the gate for a moment.', null, null, array['Gardens', 'Families'], 2, now()),
  ('e0000000-0000-4000-8000-000000000045', 'e0000000-0000-4000-8000-000000000920', 'e0000000-0000-4000-8000-000000000921', null, 'e0000000-0000-4000-8000-000000000003', 'Prague', 'en', 'Not published', 'Nobody should see this.', null, null, '{}', 3, null),
  ('e0000000-0000-4000-8000-000000000046', 'e0000000-0000-4000-8000-000000000930', 'e0000000-0000-4000-8000-000000000931', null, 'e0000000-0000-4000-8000-000000000003', 'Prague', 'en', 'Of a profile that is not published', 'Nobody should see this.', null, null, '{}', 1, now())
on conflict (id) do nothing;

insert into public.guide_tours(id, terms_id, kind, title, about, city, lang, visibility) values
  ('e0000000-0000-4000-8000-000000000034', 'e0000000-0000-4000-8000-000000000911', 'series', 'Demo: The bridge in three stories', 'Three short stories to read one after the other on the bridge.', 'Prague', 'en', 'public'),
  ('e0000000-0000-4000-8000-000000000035', 'e0000000-0000-4000-8000-000000000921', 'list', 'Demo: Quiet Prague', 'Places to rest from the crowd, chosen by several guides.', 'Prague', 'en', 'public')
on conflict (id) do nothing;
insert into public.guide_tour_parts(tour_id, n, place_id, content_id, inner_tour, rec_id) values
  ('e0000000-0000-4000-8000-000000000034', 1, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000014', null, null),
  ('e0000000-0000-4000-8000-000000000034', 2, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000015', null, null),
  ('e0000000-0000-4000-8000-000000000034', 3, 'e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000021', null, null),
  ('e0000000-0000-4000-8000-000000000035', 1, null, null, null, 'e0000000-0000-4000-8000-000000000043'),
  ('e0000000-0000-4000-8000-000000000035', 2, 'e0000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000022', null, null),
  ('e0000000-0000-4000-8000-000000000035', 3, null, null, null, 'e0000000-0000-4000-8000-000000000041'),
  ('e0000000-0000-4000-8000-000000000035', 4, 'e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000016', null, null),
  ('e0000000-0000-4000-8000-000000000035', 5, null, null, 'e0000000-0000-4000-8000-000000000031', null)
on conflict do nothing;
update public.guide_tours set published_at = now() where id in ('e0000000-0000-4000-8000-000000000034', 'e0000000-0000-4000-8000-000000000035') and published_at is null;
commit;
