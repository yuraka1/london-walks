-- Made-up agreements and events for the demo of earnings. SIMULATED. NOT PAYABLE. Every number here is invented to show the rules, also the shares:
-- nobody has decided a rate. Runs after earnings.sql. Everything goes in through the same door as in the tests. Safe to run again.
begin;
insert into public.demo_settings(now) values ('2026-12-15T12:00:00Z') on conflict (one) do nothing;
insert into public.demo_guides(creator_id, listeners) values
  ('e0000000-0000-4000-8000-000000000900', array['own-guide']), ('e0000000-0000-4000-8000-000000000910', array['own-teller']), ('e0000000-0000-4000-8000-000000000920', array['own-local']) on conflict (creator_id) do nothing;

do $demo$
declare
  id text := 'e0000000-0000-4000-8000-000000000'; e jsonb;
begin
  if exists (select 1 from public.demo_agreements) then return; end if;
  -- 1. A tour by one guide, all three ways together: a fee once, a share of paid listening, a share of commission
  perform public.demo_agree(jsonb_build_object('tour', id || '031', 'starts', '2026-08-01T00:00:00Z', 'words', 'Demo: a fee when the tour is accepted, a share of paid listening, a share of confirmed commission.', 'parties', jsonb_build_array(jsonb_build_object('creator', id || '900', 'agreed', '2026-07-30T09:00:00Z')),
    'lines', jsonb_build_array(jsonb_build_object('creator', id || '900', 'what', 'fee', 'amount', 60000000), jsonb_build_object('creator', id || '900', 'what', 'listen', 'share', 3000), jsonb_build_object('creator', id || '900', 'what', 'affiliate', 'share', 4000))));
  -- 2. A series by two: not the same shares, and one story with shares of its own. From November a second version
  perform public.demo_agree(jsonb_build_object('tour', id || '034', 'starts', '2026-08-01T00:00:00Z', 'words', 'Demo: who tells the series and who wrote two of its stories, with different shares.', 'parties', jsonb_build_array(jsonb_build_object('creator', id || '910', 'agreed', '2026-07-30T09:00:00Z'), jsonb_build_object('creator', id || '900', 'agreed', '2026-07-31T09:00:00Z')),
    'lines', jsonb_build_array(jsonb_build_object('creator', id || '910', 'what', 'listen', 'share', 1000), jsonb_build_object('creator', id || '900', 'what', 'listen', 'share', 2500), jsonb_build_object('creator', id || '910', 'what', 'listen', 'share', 3500, 'content', id || '021'))));
  perform public.demo_agree(jsonb_build_object('tour', id || '034', 'starts', '2026-11-01T00:00:00Z', 'words', 'Demo: version two, other shares from the first of November. What was before stays as it was.', 'parties', jsonb_build_array(jsonb_build_object('creator', id || '910', 'agreed', '2026-10-20T09:00:00Z'), jsonb_build_object('creator', id || '900', 'agreed', '2026-10-21T09:00:00Z')),
    'lines', jsonb_build_array(jsonb_build_object('creator', id || '910', 'what', 'listen', 'share', 1500), jsonb_build_object('creator', id || '900', 'what', 'listen', 'share', 2000), jsonb_build_object('creator', id || '910', 'what', 'listen', 'share', 3500, 'content', id || '021'))));
  -- 3. A recommendation with a link to a shop, and a story with a fee and a fixed amount for each listening after costs
  perform public.demo_agree(jsonb_build_object('rec', id || '043', 'starts', '2026-08-01T00:00:00Z', 'words', 'Demo: half of the commission that a shop has confirmed.', 'parties', jsonb_build_array(jsonb_build_object('creator', id || '920', 'agreed', '2026-07-30T09:00:00Z')), 'lines', jsonb_build_array(jsonb_build_object('creator', id || '920', 'what', 'affiliate', 'share', 5000))));
  perform public.demo_agree(jsonb_build_object('content', id || '022', 'starts', '2026-08-01T00:00:00Z', 'words', 'Demo: a fee when the story is accepted, and a share of paid listening after the costs of the payment.', 'parties', jsonb_build_array(jsonb_build_object('creator', id || '920', 'agreed', '2026-07-30T09:00:00Z')),
    'lines', jsonb_build_array(jsonb_build_object('creator', id || '920', 'what', 'fee', 'amount', 25000000), jsonb_build_object('creator', id || '920', 'what', 'listen', 'share', 4000, 'after_costs', true))));
  -- 4. A list by two guides, and one of them is not in the agreement: whatever comes is held
  perform public.demo_agree(jsonb_build_object('tour', id || '035', 'starts', '2026-08-01T00:00:00Z', 'words', 'Demo: an agreement that forgot somebody.', 'parties', jsonb_build_array(jsonb_build_object('creator', id || '920', 'agreed', '2026-07-30T09:00:00Z')), 'lines', jsonb_build_array(jsonb_build_object('creator', id || '920', 'what', 'listen', 'share', 3000))));

  for e in select * from jsonb_array_elements(jsonb_build_array(
    jsonb_build_object('key', 'tour-handed-in', 'kind', 'submitted', 'at', '2026-08-20T10:00:00Z', 'tour', id || '031'),
    jsonb_build_object('key', 'tour-sent-back', 'kind', 'returned', 'at', '2026-08-28T10:00:00Z', 'tour', id || '031'),
    jsonb_build_object('key', 'tour-accepted', 'kind', 'accepted', 'at', '2026-09-05T10:00:00Z', 'tour', id || '031'),
    jsonb_build_object('key', 'story-accepted', 'kind', 'accepted', 'at', '2026-09-08T10:00:00Z', 'content', id || '022'),
    jsonb_build_object('key', 'story-accepted-again', 'kind', 'accepted', 'at', '2026-09-20T10:00:00Z', 'content', id || '022'),
    -- listening: price 1.20, tax 0.20, costs of the payment 0.10
    jsonb_build_object('key', 'hear-01', 'kind', 'listen', 'at', '2026-09-12T09:10:00Z', 'tour', id || '031', 'content', id || '011', 'listener', 'visitor-a', 'funded', 'purchase', 'captured', true, 'gross', 1200000, 'tax', 200000, 'costs', 100000),
    jsonb_build_object('key', 'hear-02', 'kind', 'listen', 'at', '2026-09-12T09:40:00Z', 'tour', id || '031', 'content', id || '014', 'listener', 'visitor-a', 'funded', 'purchase', 'captured', true, 'gross', 1200000, 'tax', 200000, 'costs', 100000),
    jsonb_build_object('key', 'hear-03', 'kind', 'listen', 'at', '2026-10-03T11:00:00Z', 'tour', id || '034', 'content', id || '014', 'listener', 'visitor-b', 'funded', 'purchase', 'captured', true, 'gross', 2400000, 'tax', 400000, 'costs', 150000),
    jsonb_build_object('key', 'hear-04', 'kind', 'listen', 'at', '2026-10-03T11:15:00Z', 'tour', id || '034', 'content', id || '021', 'listener', 'visitor-b', 'funded', 'purchase', 'captured', true, 'gross', 2400000, 'tax', 400000, 'costs', 150000),
    jsonb_build_object('key', 'hear-05', 'kind', 'listen', 'at', '2026-11-07T11:00:00Z', 'tour', id || '034', 'content', id || '014', 'listener', 'visitor-c', 'funded', 'purchase', 'captured', true, 'gross', 2400000, 'tax', 400000, 'costs', 150000),
    jsonb_build_object('key', 'hear-06', 'kind', 'listen', 'at', '2026-12-02T15:00:00Z', 'tour', id || '034', 'content', id || '015', 'listener', 'visitor-d', 'funded', 'purchase', 'captured', true, 'gross', 2400000, 'tax', 400000, 'costs', 150000),
    jsonb_build_object('key', 'hear-07', 'kind', 'listen', 'at', '2026-10-18T15:00:00Z', 'content', id || '022', 'listener', 'visitor-e', 'funded', 'purchase', 'captured', true, 'gross', 1200000, 'tax', 200000, 'costs', 100000),
    -- the same one told twice is taken once: the same words again
    jsonb_build_object('key', 'hear-07', 'kind', 'listen', 'at', '2026-10-18T15:00:00Z', 'content', id || '022', 'listener', 'visitor-e', 'funded', 'purchase', 'captured', true, 'gross', 1200000, 'tax', 200000, 'costs', 100000),
    -- what earns nothing
    jsonb_build_object('key', 'hear-08', 'kind', 'listen', 'at', '2026-10-19T15:00:00Z', 'content', id || '022', 'listener', 'visitor-e', 'funded', 'purchase', 'captured', true, 'gross', 1200000, 'tax', 200000),
    jsonb_build_object('key', 'free-1', 'kind', 'listen', 'at', '2026-10-04T10:00:00Z', 'tour', id || '034', 'content', id || '014', 'listener', 'visitor-f', 'funded', 'free'),
    jsonb_build_object('key', 'sample-1', 'kind', 'listen', 'at', '2026-10-04T10:05:00Z', 'tour', id || '034', 'content', id || '021', 'listener', 'visitor-f', 'funded', 'preview'),
    jsonb_build_object('key', 'gift-1', 'kind', 'listen', 'at', '2026-10-05T10:00:00Z', 'tour', id || '034', 'content', id || '014', 'listener', 'visitor-g', 'funded', 'gift', 'captured', true, 'gross', 2400000, 'tax', 400000),
    jsonb_build_object('key', 'test-1', 'kind', 'listen', 'at', '2026-10-05T11:00:00Z', 'tour', id || '031', 'content', id || '014', 'listener', 'visitor-h', 'funded', 'test'),
    jsonb_build_object('key', 'own-1', 'kind', 'listen', 'at', '2026-10-06T11:00:00Z', 'tour', id || '034', 'content', id || '014', 'listener', 'own-guide', 'funded', 'purchase', 'captured', true, 'gross', 2400000, 'tax', 400000),
    jsonb_build_object('key', 'failed-1', 'kind', 'listen', 'at', '2026-10-06T12:00:00Z', 'tour', id || '031', 'content', id || '011', 'listener', 'visitor-i', 'funded', 'purchase', 'captured', false, 'gross', 1200000, 'tax', 200000),
    -- a list whose agreement forgot a guide
    jsonb_build_object('key', 'list-1', 'kind', 'listen', 'at', '2026-11-10T12:00:00Z', 'tour', id || '035', 'content', id || '016', 'listener', 'visitor-j', 'funded', 'purchase', 'captured', true, 'gross', 1200000, 'tax', 200000),
    -- shops: a click, a sale, the commission that is confirmed, and one that is taken back
    jsonb_build_object('key', 'click-1', 'kind', 'click', 'at', '2026-09-15T08:00:00Z', 'rec', id || '043', 'listener', 'visitor-k'),
    jsonb_build_object('key', 'sale-1', 'kind', 'bought', 'at', '2026-09-15T08:20:00Z', 'rec', id || '043', 'of', 'click-1', 'order', 'DEMO-1001'),
    jsonb_build_object('key', 'commission-1', 'kind', 'confirmed', 'at', '2026-10-01T08:00:00Z', 'rec', id || '043', 'of', 'click-1', 'order', 'DEMO-1001', 'gross', 6000000),
    jsonb_build_object('key', 'commission-1b', 'kind', 'confirmed', 'at', '2026-10-02T08:00:00Z', 'rec', id || '043', 'of', 'click-1', 'order', 'DEMO-1001', 'gross', 6000000),
    jsonb_build_object('key', 'click-2', 'kind', 'click', 'at', '2026-10-10T08:00:00Z', 'tour', id || '031', 'listener', 'visitor-l'),
    jsonb_build_object('key', 'commission-2', 'kind', 'confirmed', 'at', '2026-10-25T08:00:00Z', 'tour', id || '031', 'of', 'click-2', 'order', 'DEMO-1002', 'gross', 5000000),
    jsonb_build_object('key', 'commission-2-back', 'kind', 'reversed', 'at', '2026-12-03T08:00:00Z', 'of', 'commission-2', 'note', 'The shop took the commission back: the ticket was cancelled'),
    -- refunds: half of one, all of another, and a payment that the bank took back
    jsonb_build_object('key', 'refund-04', 'kind', 'refund', 'at', '2026-10-09T09:00:00Z', 'of', 'hear-04', 'gross', 1200000, 'note', 'Half was given back'),
    jsonb_build_object('key', 'refund-05', 'kind', 'refund', 'at', '2026-11-12T09:00:00Z', 'of', 'hear-05', 'gross', 2400000, 'note', 'All of it was given back'),
    jsonb_build_object('key', 'bank-07', 'kind', 'chargeback', 'at', '2026-12-05T09:00:00Z', 'of', 'hear-07', 'note', 'The bank took the payment back'))) loop
    perform public.demo_event(e);
  end loop;
  -- somebody is not sure about one of them
  perform public.demo_look((select x.id from public.demo_events x where x.key = 'hear-02'), 'hold', 'Demo reviewer', 'The visitor says that it did not play', '2026-10-10T10:00:00Z');
  perform public.demo_close('2026-10-01'); perform public.demo_close('2026-11-01');
end;
$demo$;
commit;
