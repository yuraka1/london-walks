-- DEMO of how the earnings of guides could be counted. SIMULATED. NOT PAYABLE. docs/CREATOR_EARNINGS.md
-- It is a file of the trial and not a migration, so it cannot go live with a release. The rules in it are real and tested; the money is not:
--   the currency is XTS, the code that ISO keeps for tests; the only source of events is "mock"; every row is marked as a demo by a constraint
--   there is no bank account, no tax number, no document and no payout here: not a table, not a column, not a function
-- Built on what is there: guides, their terms, tours, stories and recommendations. Amounts are whole millionths, so nothing is lost in rounding.
-- Safe to run again.
begin;

create table if not exists public.demo_settings (
  one boolean primary key default true check (one),
  now timestamptz not null,                                      -- the clock of the demo stands still, so the same data give the same answer
  wait_days integer not null default 30 check (wait_days between 0 and 365), -- an assumption: how long a refund may still come
  most_an_hour integer not null default 5 check (most_an_hour > 0)          -- an assumption: more paid listening by one person in an hour is looked at
);
-- Which guides are of the demo. With a person only this person sees the page; without one it is a made-up guide, open to who tries the trial.
create table if not exists public.demo_guides (
  creator_id uuid primary key references public.creators(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  listeners text[] not null default '{}'                         -- the made-up names under which the guide listens too
);

-- What was agreed about one tour, story or recommendation. A change is a new version from a day on; the old one stays as it was.
create table if not exists public.demo_agreements (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid references public.guide_tours(id) on delete restrict,
  content_id uuid references public.guide_content(id) on delete restrict,
  rec_id uuid references public.guide_recommendations(id) on delete restrict,
  version integer not null check (version > 0),
  words text not null check (char_length(words) between 1 and 1000),
  starts_at timestamptz not null,
  ends_at timestamptz check (ends_at > starts_at),
  made_at timestamptz not null default now(),
  demo boolean not null default true check (demo),
  check (num_nonnulls(tour_id, content_id, rec_id) = 1)
);
create unique index if not exists demo_agreements_version_idx on public.demo_agreements(coalesce(tour_id, content_id, rec_id), version);
create table if not exists public.demo_parties (
  agreement_id uuid not null references public.demo_agreements(id) on delete restrict,
  creator_id uuid not null references public.demo_guides(creator_id) on delete restrict,
  agreed_at timestamptz,
  primary key (agreement_id, creator_id)
);
create table if not exists public.demo_lines (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null,
  creator_id uuid not null,
  what text not null check (what in ('fee', 'listen', 'affiliate')),
  content_id uuid references public.guide_content(id) on delete restrict, -- only for listening to this one part
  amount bigint check (amount >= 0),
  share integer check (share between 0 and 10000),               -- hundredths of a percent of what is left after tax
  after_costs boolean not null default false,                    -- costs are taken off only when the agreement says so
  foreign key (agreement_id, creator_id) references public.demo_parties(agreement_id, creator_id) on delete restrict,
  check (num_nonnulls(amount, share) = 1),
  check (what <> 'fee' or amount is not null),
  check (content_id is null or what = 'listen')
);
create unique index if not exists demo_lines_once_idx on public.demo_lines(agreement_id, creator_id, what, content_id) nulls not distinct;

-- What happened, as it was told. One key is one event for ever.
create table if not exists public.demo_events (
  id bigint generated always as identity primary key,
  source text not null default 'mock' check (source = 'mock'),
  key text not null check (char_length(key) between 1 and 80),
  kind text not null check (kind in ('submitted', 'returned', 'accepted', 'listen', 'click', 'bought', 'confirmed', 'refund', 'chargeback', 'cancelled', 'reversed', 'adjusted')),
  at timestamptz not null,
  tour_id uuid references public.guide_tours(id) on delete restrict,
  content_id uuid references public.guide_content(id) on delete restrict,
  rec_id uuid references public.guide_recommendations(id) on delete restrict,
  creator_id uuid references public.demo_guides(creator_id) on delete restrict, -- only for an adjustment
  listener text check (char_length(listener) between 1 and 40),  -- a made-up name, never an account
  funded text check (funded in ('purchase', 'free', 'preview', 'test', 'gift', 'promo', 'internal')),
  captured boolean not null default false,
  gross bigint check (gross >= 0 or kind = 'adjusted'),
  tax bigint not null default 0 check (tax >= 0),
  costs bigint not null default 0 check (costs >= 0),
  currency text not null default 'XTS' check (currency = 'XTS'),
  order_ref text check (char_length(order_ref) between 1 and 80),
  of_key text,                                                   -- the event it takes back, or the click a purchase came from
  note text check (char_length(note) <= 300),
  told jsonb not null,
  outcome text not null default 'new' check (outcome in ('new', 'noted', 'counted', 'waiting', 'held', 'refused')),
  reason text not null default '',
  agreement_id uuid references public.demo_agreements(id) on delete restrict,
  demo boolean not null default true check (demo),
  unique (source, key)
);
create index if not exists demo_events_of_idx on public.demo_events(of_key);
create index if not exists demo_events_listener_idx on public.demo_events(listener, at);

-- The book. A row is written once and never changed. Something taken back is another row, with a minus and the row it belongs to.
create table if not exists public.demo_entries (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.demo_events(id) on delete restrict,
  line_id uuid references public.demo_lines(id) on delete restrict,
  creator_id uuid not null references public.demo_guides(creator_id) on delete restrict,
  amount bigint not null check (amount <> 0),
  of_entry bigint references public.demo_entries(id) on delete restrict,
  demo boolean not null default true check (demo)
);
create unique index if not exists demo_entries_once_idx on public.demo_entries(event_id, line_id, of_entry) nulls not distinct;
create index if not exists demo_entries_creator_idx on public.demo_entries(creator_id);
create index if not exists demo_entries_of_idx on public.demo_entries(of_entry);

-- Who looked at what, and what they decided.
create table if not exists public.demo_checks (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.demo_events(id) on delete restrict,
  what text not null check (what in ('hold', 'release', 'refuse')),
  who text not null check (char_length(who) between 1 and 60),
  why text not null check (char_length(why) between 1 and 300),
  at timestamptz not null
);
-- A month that is closed. What is in it stays in it; what comes later is in the next one.
create table if not exists public.demo_statements (
  id bigint generated always as identity primary key,
  creator_id uuid not null references public.demo_guides(creator_id) on delete restrict,
  month date not null check (extract(day from month) = 1),
  opening bigint not null,
  added bigint not null,
  closing bigint not null,
  demo boolean not null default true check (demo),
  unique (creator_id, month),
  check (closing = opening + added)
);
create table if not exists public.demo_statement_entries (
  entry_id bigint primary key references public.demo_entries(id) on delete restrict,
  statement_id bigint not null references public.demo_statements(id) on delete restrict
);

create or replace function public.demo_stays()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and tg_table_name = 'demo_agreements' and to_jsonb(old)->>'ends_at' is null and to_jsonb(new)->>'ends_at' is not null and to_jsonb(new) - 'ends_at' = to_jsonb(old) - 'ends_at' then return new; end if;
  if tg_op = 'UPDATE' and tg_table_name = 'demo_parties' and to_jsonb(old)->>'agreed_at' is null and to_jsonb(new) - 'agreed_at' = to_jsonb(old) - 'agreed_at' then return new; end if;
  if tg_op = 'UPDATE' and tg_table_name = 'demo_events' and to_jsonb(old)->>'outcome' in ('new', 'waiting', 'held')
     and to_jsonb(new) - 'outcome' - 'reason' - 'agreement_id' = to_jsonb(old) - 'outcome' - 'reason' - 'agreement_id' then return new; end if;
  raise exception 'This is history and stays as it is. Add what corrects it';
end;
$$;
do $$
declare v text;
begin
  foreach v in array array['demo_agreements', 'demo_parties', 'demo_lines', 'demo_events', 'demo_entries', 'demo_checks', 'demo_statements', 'demo_statement_entries'] loop
    execute format('drop trigger if exists demo_stays on public.%I', v);
    execute format('create trigger demo_stays before update or delete on public.%I for each row execute function public.demo_stays()', v);
  end loop;
  foreach v in array array['demo_settings', 'demo_guides', 'demo_agreements', 'demo_parties', 'demo_lines', 'demo_events', 'demo_entries', 'demo_checks', 'demo_statements', 'demo_statement_entries'] loop
    execute format('alter table public.%I enable row level security', v);
    execute format('revoke all on public.%I from public, anon, authenticated', v);
  end loop;
end;
$$;

-- Everybody whose work is in it. All of them stand in the agreement, also with nothing.
create or replace function public.demo_makers(p_tour uuid, p_content uuid, p_rec uuid)
returns uuid[] language sql stable set search_path = '' as $$
  select array_agg(distinct e.creator_id) from public.creator_terms e where e.id in (
    select t.terms_id from public.guide_tours t where t.id = p_tour
    union select c.terms_id from public.guide_content c where c.id = p_content or c.id in (select p.content_id from public.guide_tour_parts p where p.tour_id = p_tour)
    union select r.terms_id from public.guide_recommendations r where r.id = p_rec or r.id in (select p.rec_id from public.guide_tour_parts p where p.tour_id = p_tour)
    union select i.terms_id from public.guide_tours i where i.id in (select p.inner_tour from public.guide_tour_parts p where p.tour_id = p_tour)
    union select c.terms_id from public.guide_content c join public.guide_tour_parts q on q.content_id = c.id where q.tour_id in (select p.inner_tour from public.guide_tour_parts p where p.tour_id = p_tour));
$$;

-- A new agreement, or the next version of one. {tour|content|rec, starts, words, parties: [{creator, agreed}], lines: [{creator, what, content?, amount|share, after_costs?}]}
create or replace function public.demo_agree(p jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare v_subject uuid := coalesce(p->>'tour', p->>'content', p->>'rec')::uuid; v_last public.demo_agreements%rowtype; v_id uuid; v_starts timestamptz := (p->>'starts')::timestamptz; v_much integer;
begin
  perform pg_advisory_xact_lock(7340001);
  select * into v_last from public.demo_agreements a where coalesce(a.tour_id, a.content_id, a.rec_id) = v_subject order by a.version desc limit 1;
  if v_last.id is not null then
    if v_starts <= v_last.starts_at then raise exception 'A new version starts after the one before'; end if;
    if exists (select 1 from public.demo_events e where e.agreement_id = v_last.id and e.outcome = 'counted' and e.kind in ('accepted', 'listen', 'confirmed') and e.at >= v_starts) then
      raise exception 'Something after this day is already counted. A new version does not change what was'; end if;
    if v_last.ends_at is null then update public.demo_agreements set ends_at = v_starts where id = v_last.id; end if;
  end if;
  insert into public.demo_agreements(tour_id, content_id, rec_id, version, words, starts_at) values ((p->>'tour')::uuid, (p->>'content')::uuid, (p->>'rec')::uuid, coalesce(v_last.version, 0) + 1, p->>'words', v_starts) returning id into v_id;
  insert into public.demo_parties(agreement_id, creator_id, agreed_at) select v_id, (x->>'creator')::uuid, (x->>'agreed')::timestamptz from jsonb_array_elements(p->'parties') x;
  insert into public.demo_lines(agreement_id, creator_id, what, content_id, amount, share, after_costs)
    select v_id, (x->>'creator')::uuid, x->>'what', (x->>'content')::uuid, (x->>'amount')::bigint, (x->>'share')::integer, coalesce((x->>'after_costs')::boolean, false) from jsonb_array_elements(coalesce(p->'lines', '[]'::jsonb)) x;
  select max(s) into v_much from (select sum(l.share) s from public.demo_lines l where l.agreement_id = v_id group by l.what, l.content_id) z;
  if v_much > 10000 then raise exception 'The shares are more than everything'; end if;
  return v_id;
end;
$$;

-- What an event means. Called when it comes, when what it waited for comes, and when somebody has looked at it.
create or replace function public.demo_count(p_event bigint, p_looked boolean default false)
returns text language plpgsql set search_path = '' as $$
declare e public.demo_events%rowtype; o public.demo_events%rowtype; a public.demo_agreements%rowtype; x record; s public.demo_settings%rowtype;
  v_out text := 'counted'; v_why text := ''; v_subject uuid; v_makers uuid[]; v_what text; v_net bigint; v_done bigint; v_amount bigint; v_sum bigint := 0; v_had bigint; v_should bigint;
begin
  select * into e from public.demo_events where id = p_event; select * into s from public.demo_settings;
  if e.kind in ('submitted', 'returned', 'click', 'bought') then
    v_out := 'noted'; v_why := case e.kind when 'submitted' then 'Handed in. Nothing is earned before it is accepted' when 'returned' then 'Sent back for changes' when 'click' then 'A click is not a sale' else 'A sale that the shop has not confirmed' end;

  elsif e.kind = 'adjusted' then
    if e.creator_id is null or coalesce(e.gross, 0) = 0 or coalesce(btrim(e.note), '') = '' then raise exception 'A correction needs a guide, an amount and a reason'; end if;
    insert into public.demo_entries(event_id, creator_id, amount) values (e.id, e.creator_id, e.gross);

  elsif e.kind in ('refund', 'chargeback', 'cancelled', 'reversed') then
    select * into o from public.demo_events where source = e.source and key = e.of_key;
    if o.id is null then v_out := 'waiting'; v_why := 'What it takes back has not come yet';
    elsif o.kind not in ('accepted', 'listen', 'confirmed') then v_out := 'refused'; v_why := 'There is nothing to take back from this';
    elsif o.outcome in ('held', 'waiting') then v_out := 'waiting'; v_why := 'What it takes back is still being looked at';
    elsif o.outcome <> 'counted' then v_out := 'noted'; v_why := 'Nothing was earned, so nothing is taken back';
    else
      select coalesce(sum(coalesce(r.gross, o.gross, 0)), 0) into v_done from public.demo_events r where r.source = e.source and r.of_key = o.key and r.kind in ('refund', 'chargeback', 'cancelled', 'reversed') and r.outcome = 'counted';
      v_amount := coalesce(e.gross, greatest(coalesce(o.gross, 0) - v_done, 0)); -- without an amount: all that is left
      if exists (select 1 from public.demo_events r where r.source = e.source and r.of_key = o.key and r.kind in ('refund', 'chargeback', 'cancelled', 'reversed') and r.outcome = 'counted') and v_done >= coalesce(o.gross, 0) then v_out := 'refused'; v_why := 'It was taken back completely before';
      elsif coalesce(o.gross, 0) > 0 and v_done + v_amount > o.gross then v_out := 'held'; v_why := 'More would be taken back than was paid';
      elsif coalesce(o.gross, 0) > 0 and v_amount = 0 then v_out := 'refused'; v_why := 'It takes nothing back';
      else
        for x in select * from public.demo_entries n where n.event_id = o.id order by n.id loop
          v_should := case when coalesce(o.gross, 0) = 0 then x.amount else round(x.amount::numeric * (v_done + v_amount) / o.gross)::bigint end;
          select coalesce(-sum(n.amount), 0) into v_had from public.demo_entries n where n.of_entry = x.id;
          if v_should <> v_had then insert into public.demo_entries(event_id, line_id, creator_id, amount, of_entry) values (e.id, x.line_id, x.creator_id, v_had - v_should, x.id); end if;
        end loop;
        a.id := o.agreement_id;
      end if;
    end if;

  else
    v_what := case e.kind when 'accepted' then 'fee' when 'listen' then 'listen' else 'affiliate' end; v_net := coalesce(e.gross, 0) - e.tax;
    if e.kind = 'confirmed' then
      select * into o from public.demo_events where source = e.source and key = e.of_key and kind = 'click';
      -- What it was for is what was clicked, whatever the shop says.
      if o.id is not null and (o.tour_id, o.content_id, o.rec_id) is distinct from (e.tour_id, e.content_id, e.rec_id) then v_out := 'held'; v_why := 'The sale is told for something else than the click'; end if;
    end if;
    v_makers := public.demo_makers(e.tour_id, e.content_id, e.rec_id);
    -- Of a tour with an agreement, this one counts, and the one of the part does not count as well.
    select coalesce((select g.tour_id from public.demo_agreements g where g.tour_id = e.tour_id limit 1), e.content_id, e.rec_id, e.tour_id) into v_subject;
    select * into a from public.demo_agreements g where coalesce(g.tour_id, g.content_id, g.rec_id) = v_subject and g.starts_at <= e.at and (g.ends_at is null or e.at < g.ends_at);

    if v_out <> 'counted' then null;
    elsif e.kind = 'listen' and e.funded is distinct from 'purchase' then v_out := 'refused';
      v_why := case e.funded when 'free' then 'Free listening earns nothing' when 'preview' then 'A free sample earns nothing' when 'test' then 'Test credits earn nothing' when 'gift' then 'Credits that were a present earn nothing' when 'promo' then 'Credits of a promotion earn nothing' when 'internal' then 'Listening by the team earns nothing' else 'It is not known how it was paid' end;
    elsif e.kind = 'listen' and not e.captured then v_out := 'refused'; v_why := 'The payment did not go through';
    elsif e.kind = 'listen' and e.listener is null then v_out := 'held'; v_why := 'It is not known who listened';
    elsif e.kind = 'listen' and exists (select 1 from public.demo_guides g where e.listener = any(g.listeners) and (g.creator_id = any(v_makers) or g.creator_id in (select q.creator_id from public.demo_parties q where q.agreement_id = a.id))) then
      v_out := 'refused'; v_why := 'Listening to one''s own work earns nothing';
    elsif e.kind = 'confirmed' and exists (select 1 from public.demo_guides g where coalesce(o.listener, e.listener) = any(g.listeners) and (g.creator_id = any(v_makers) or g.creator_id in (select q.creator_id from public.demo_parties q where q.agreement_id = a.id))) then
      v_out := 'refused'; v_why := 'Buying over one''s own link earns nothing';
    elsif e.kind = 'listen' and exists (select 1 from public.demo_events p where p.id <> e.id and p.kind = 'listen' and p.listener = e.listener and p.content_id is not distinct from e.content_id and p.outcome = 'counted'
        and (select coalesce(sum(n.amount), 0) from public.demo_entries n where n.event_id = p.id or n.of_entry in (select m.id from public.demo_entries m where m.event_id = p.id)) <> 0) then
      v_out := 'refused'; v_why := 'This person has paid for it before';
    elsif e.kind = 'accepted' and exists (select 1 from public.demo_events p where p.id <> e.id and p.kind = 'accepted' and p.outcome = 'counted' and (p.tour_id, p.content_id, p.rec_id) is not distinct from (e.tour_id, e.content_id, e.rec_id)) then
      v_out := 'refused'; v_why := 'It was accepted before';
    elsif e.kind = 'confirmed' and o.id is null then v_out := 'held'; v_why := 'No click is known for this sale';
    elsif e.kind = 'confirmed' and e.order_ref is null then v_out := 'held'; v_why := 'The sale has no number';
    elsif e.kind = 'confirmed' and exists (select 1 from public.demo_events p where p.id <> e.id and p.kind = 'confirmed' and p.order_ref = e.order_ref and p.outcome = 'counted') then v_out := 'refused'; v_why := 'This sale is counted already';
    elsif e.kind <> 'accepted' and v_net <= 0 then v_out := 'refused'; v_why := 'Nothing is left after tax';
    elsif not p_looked and e.kind = 'listen' and (select count(*) from public.demo_events p where p.kind = 'listen' and p.listener = e.listener and p.funded = 'purchase' and p.at > e.at - interval '1 hour' and p.at <= e.at) > s.most_an_hour then
      v_out := 'held'; v_why := 'Unusually much by one person in an hour';
    elsif a.id is null then v_out := 'held'; v_why := 'No agreement was in force on this day';
    elsif exists (select 1 from public.demo_parties q where q.agreement_id = a.id and (q.agreed_at is null or q.agreed_at > e.at)) then v_out := 'held'; v_why := 'Not everybody had agreed on this day';
    elsif exists (select 1 from unnest(v_makers) m where not exists (select 1 from public.demo_parties q where q.agreement_id = a.id and q.creator_id = m)) then v_out := 'held'; v_why := 'Somebody whose work is in it is missing in the agreement';
    else
      -- A part with lines of its own is counted by these, everything else by the lines without a part.
      for x in select l.*, case when l.amount is not null then l.amount else floor((v_net - case when l.after_costs then e.costs else 0 end)::numeric * l.share / 10000)::bigint end earned
          from public.demo_lines l where l.agreement_id = a.id and l.what = v_what
            and l.content_id is not distinct from (select z.content_id from public.demo_lines z where z.agreement_id = a.id and z.what = v_what and z.content_id = e.content_id limit 1) order by l.id loop
        v_sum := v_sum + greatest(x.earned, 0);
      end loop;
      if v_what <> 'fee' and v_sum > v_net then v_out := 'held'; v_why := 'The shares are more than what came in';
      else
        insert into public.demo_entries(event_id, line_id, creator_id, amount)
          select e.id, l.id, l.creator_id, z.earned from public.demo_lines l, lateral (select case when l.amount is not null then l.amount else floor((v_net - case when l.after_costs then e.costs else 0 end)::numeric * l.share / 10000)::bigint end earned) z
            where l.agreement_id = a.id and l.what = v_what and z.earned > 0
              and l.content_id is not distinct from (select y.content_id from public.demo_lines y where y.agreement_id = a.id and y.what = v_what and y.content_id = e.content_id limit 1) order by l.creator_id;
        if not found then v_why := 'The agreement gives nothing for this'; end if;
      end if;
    end if;
  end if;
  update public.demo_events set outcome = v_out, reason = v_why, agreement_id = a.id where id = e.id;
  return v_out;
end;
$$;

-- The door for events. The same one told again changes nothing; another one under the same key is an error and not a second earning.
create or replace function public.demo_event(p jsonb)
returns jsonb language plpgsql set search_path = '' as $$
declare v_id bigint; v public.demo_events%rowtype; r record;
begin
  perform pg_advisory_xact_lock(7340001); -- one after the other: two refunds of the same sale never see the same rest
  if p - array['key', 'kind', 'at', 'tour', 'content', 'rec', 'creator', 'listener', 'funded', 'captured', 'gross', 'tax', 'costs', 'currency', 'order', 'of', 'note', 'source'] <> '{}'::jsonb then raise exception 'There is a field that is not taken here'; end if;
  insert into public.demo_events(source, key, kind, at, tour_id, content_id, rec_id, creator_id, listener, funded, captured, gross, tax, costs, currency, order_ref, of_key, note, told)
    values (coalesce(p->>'source', 'mock'), p->>'key', p->>'kind', (p->>'at')::timestamptz, (p->>'tour')::uuid, (p->>'content')::uuid, (p->>'rec')::uuid, (p->>'creator')::uuid, p->>'listener', p->>'funded', coalesce((p->>'captured')::boolean, false),
      (p->>'gross')::bigint, coalesce((p->>'tax')::bigint, 0), coalesce((p->>'costs')::bigint, 0), coalesce(p->>'currency', 'XTS'), p->>'order', p->>'of', p->>'note', p)
    on conflict (source, key) do nothing returning id into v_id;
  if v_id is null then
    select * into v from public.demo_events where source = coalesce(p->>'source', 'mock') and key = p->>'key';
    if v.told <> p then raise exception 'Something else has come under this key before'; end if;
    return jsonb_build_object('id', v.id, 'outcome', v.outcome, 'reason', v.reason, 'again', true);
  end if;
  perform public.demo_count(v_id);
  for r in select w.id from public.demo_events w where w.of_key = p->>'key' and w.outcome = 'waiting' order by w.at, w.id loop perform public.demo_count(r.id); end loop;
  select * into v from public.demo_events where id = v_id;
  return jsonb_build_object('id', v.id, 'outcome', v.outcome, 'reason', v.reason, 'again', false);
end;
$$;

-- Somebody looks at an event. What is counted is only stopped and let go; to take it back needs an event of its own.
create or replace function public.demo_look(p_event bigint, p_what text, p_who text, p_why text, p_at timestamptz)
returns text language plpgsql set search_path = '' as $$
declare v public.demo_events%rowtype; r record;
begin
  perform pg_advisory_xact_lock(7340001);
  select * into v from public.demo_events where id = p_event;
  if v.id is null or v.outcome not in ('held', 'counted') then raise exception 'There is nothing to decide here'; end if;
  if v.outcome = 'counted' and p_what = 'refuse' then raise exception 'It is counted. Take it back with an event'; end if;
  if v.outcome = 'held' and p_what = 'hold' then raise exception 'It is stopped already'; end if;
  insert into public.demo_checks(event_id, what, who, why, at) values (p_event, p_what, p_who, p_why, p_at);
  if v.outcome = 'held' and p_what = 'release' then perform public.demo_count(p_event, true); elsif v.outcome = 'held' then update public.demo_events set outcome = 'refused', reason = p_why where id = p_event; end if;
  for r in select w.id from public.demo_events w where w.of_key = v.key and w.outcome = 'waiting' order by w.at, w.id loop perform public.demo_count(r.id); end loop;
  return (select outcome from public.demo_events where id = p_event);
end;
$$;

-- Where a row of the book stands today. Something taken back stands where the row stands it belongs to, or, when that one is in a closed month, goes into the next.
create or replace view public.demo_book with (security_invoker = true) as
  select n.*, e.kind, e.at, root.tour_id, root.content_id, root.rec_id, e.agreement_id, root.event_at + make_interval(days => s.wait_days) ready_at, t.statement_id,
    case when coalesce(c.what = 'hold', false) then 'held' when t.statement_id is not null then 'available' when root.event_at + make_interval(days => s.wait_days) > s.now then 'pending' else 'approved' end status
  from public.demo_entries n join public.demo_events e on e.id = n.event_id cross join public.demo_settings s
    join lateral (select f.id event_id, f.at event_at, f.tour_id, f.content_id, f.rec_id from public.demo_entries m join public.demo_events f on f.id = m.event_id where m.id = coalesce(n.of_entry, n.id)) root on true
    left join lateral (select k.what from public.demo_checks k where k.event_id = root.event_id order by k.id desc limit 1) c on true
    left join public.demo_statement_entries t on t.entry_id = n.id;
revoke all on public.demo_book from public, anon, authenticated;

-- Closes a month for everybody. It takes what is free by the end of the month and is in no month yet. The rest, also a minus, goes on.
create or replace function public.demo_close(p_month date)
returns integer language plpgsql set search_path = '' as $$
declare g record; v_open bigint; v_id bigint; v_added bigint; v_end timestamptz := (p_month + interval '1 month')::timestamp at time zone 'UTC'; v_n integer := 0;
begin
  perform pg_advisory_xact_lock(7340001);
  if v_end > (select now from public.demo_settings) then raise exception 'This month is not over'; end if;
  if exists (select 1 from public.demo_statements where month >= p_month) then raise exception 'This month is closed'; end if;
  for g in select creator_id from public.demo_guides order by creator_id loop
    v_open := coalesce((select closing from public.demo_statements where creator_id = g.creator_id order by month desc limit 1), 0);
    select coalesce(sum(b.amount), 0) into v_added from public.demo_book b where b.creator_id = g.creator_id and b.status = 'approved' and b.ready_at < v_end and b.at < v_end;
    insert into public.demo_statements(creator_id, month, opening, added, closing) values (g.creator_id, p_month, v_open, v_added, v_open + v_added) returning id into v_id;
    insert into public.demo_statement_entries(entry_id, statement_id) select b.id, v_id from public.demo_book b where b.creator_id = g.creator_id and b.status = 'approved' and b.ready_at < v_end and b.at < v_end;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- The page of one guide. Every answer says that it is a demo. Who listened is never in it, only that somebody did.
create or replace function public.demo_earnings(p_creator uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select g.creator_id id, c.name from public.demo_guides g join public.creators c on c.id = g.creator_id where g.creator_id = p_creator and (g.user_id is null or g.user_id = auth.uid()) and public.feature_on(auth.uid(), 'creator_earnings')),
  title as (select t.id, t.title from public.guide_tours t union all select c.id, c.title from public.guide_content c union all select r.id, r.title from public.guide_recommendations r),
  book as (select b.*, l.what, l.share, l.amount fixed, e.gross, e.tax, e.costs, e.funded, e.key, e.note, a.version, coalesce((select title from title where id = b.content_id), (select title from title where id = coalesce(b.tour_id, b.rec_id)), 'Correction') title
    from me join public.demo_book b on b.creator_id = me.id join public.demo_events e on e.id = b.event_id left join public.demo_lines l on l.id = b.line_id left join public.demo_agreements a on a.id = b.agreement_id),
  agreed as (select a.* from me join public.demo_parties q on q.creator_id = me.id join public.demo_agreements a on a.id = q.agreement_id),
  other as (select distinct e.id, e.kind, e.at, e.outcome, e.reason, coalesce((select title from title where id = e.content_id), (select title from title where id = coalesce(e.tour_id, e.rec_id)), (select title from title t join public.demo_events o on t.id = coalesce(o.content_id, o.tour_id, o.rec_id) where o.key = e.of_key limit 1), '') title
    from me join public.demo_events e on e.outcome <> 'counted' left join public.demo_events o on o.key = e.of_key
      where me.id = any(public.demo_makers(coalesce(e.tour_id, case when e.content_id is null and e.rec_id is null then o.tour_id end), coalesce(e.content_id, case when e.tour_id is null then o.content_id end), coalesce(e.rec_id, o.rec_id))))
  select jsonb_build_object('demo', true, 'label', 'DEMO · SIMULATED · NOT PAYABLE', 'currency', 'XTS', 'canPay', false, 'id', me.id, 'name', me.name, 'now', s.now, 'waitDays', s.wait_days,
    'overview', (select jsonb_build_object('total', coalesce(sum(amount), 0), 'pending', coalesce(sum(amount) filter (where status = 'pending'), 0), 'held', coalesce(sum(amount) filter (where status = 'held'), 0),
        'approved', coalesce(sum(amount) filter (where status = 'approved'), 0), 'available', coalesce(sum(amount) filter (where status = 'available'), 0), 'paid', 0) from book),
    'bySource', (select coalesce(jsonb_agg(z order by z->>'what'), '[]'::jsonb) from (select jsonb_build_object('what', coalesce(what, 'correction'), 'earned', sum(amount) filter (where amount > 0), 'back', coalesce(sum(amount) filter (where amount < 0), 0), 'sum', sum(amount)) z from book group by what) y),
    'byContent', (select coalesce(jsonb_agg(z order by (z->>'sum')::bigint desc, z->>'title'), '[]'::jsonb) from (select jsonb_build_object('title', title, 'sum', sum(amount), 'events', count(distinct event_id)) z from book group by title) y),
    'transactions', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'event', b.key, 'kind', b.kind, 'what', coalesce(b.what, 'correction'), 'at', b.at, 'title', b.title, 'gross', b.gross, 'tax', b.tax, 'costs', b.costs, 'share', b.share, 'fixed', b.fixed, 'amount', b.amount, 'status', b.status, 'free', b.ready_at, 'version', b.version, 'of', b.of_entry, 'note', b.note) order by b.at desc, b.id desc), '[]'::jsonb) from book b),
    'notCounted', (select coalesce(jsonb_agg(jsonb_build_object('kind', o.kind, 'at', o.at, 'outcome', o.outcome, 'reason', o.reason, 'title', o.title) order by o.at desc, o.id desc), '[]'::jsonb) from other o),
    'agreements', (select coalesce(jsonb_agg(jsonb_build_object('title', (select title from title where id = coalesce(a.tour_id, a.content_id, a.rec_id)), 'version', a.version, 'words', a.words, 'starts', a.starts_at, 'ends', a.ends_at, 'with', (select jsonb_agg(c.name order by c.name) from public.demo_parties q join public.creators c on c.id = q.creator_id where q.agreement_id = a.id and c.id <> me.id),
          'lines', (select coalesce(jsonb_agg(jsonb_build_object('who', c.name, 'mine', l.creator_id = me.id, 'what', l.what, 'part', (select title from title where id = l.content_id), 'amount', l.amount, 'share', l.share, 'afterCosts', l.after_costs) order by l.what, l.content_id nulls first, c.name), '[]'::jsonb) from public.demo_lines l join public.creators c on c.id = l.creator_id where l.agreement_id = a.id))
        order by (select title from title where id = coalesce(a.tour_id, a.content_id, a.rec_id)), a.version desc), '[]'::jsonb) from agreed a),
    'statements', (select coalesce(jsonb_agg(jsonb_build_object('month', to_char(t.month, 'YYYY-MM'), 'opening', t.opening, 'added', t.added, 'closing', t.closing) order by t.month desc), '[]'::jsonb) from public.demo_statements t where t.creator_id = me.id),
    'payouts', '[]'::jsonb)
  from me cross join public.demo_settings s;
$$;

revoke execute on function public.demo_stays(), public.demo_makers(uuid, uuid, uuid), public.demo_agree(jsonb), public.demo_count(bigint, boolean), public.demo_event(jsonb), public.demo_look(bigint, text, text, text, timestamptz), public.demo_close(date) from public, anon, authenticated;
revoke execute on function public.demo_earnings(uuid) from public;
grant execute on function public.demo_earnings(uuid) to anon, authenticated;
commit;
