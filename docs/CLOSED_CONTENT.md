# What is closed stays closed

How the findings S1 to S7 of the audit of 31 December 2026 were closed (stage 2 of [Q9](QUESTIONS.md)). These numbers are not those of [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md), which is an older list.

In `develop` only. The live database has none of it: it has no content of guides yet.

Migrations: [`20270114100000_closed_places.sql`](../supabase/migrations/20270114100000_closed_places.sql) and, for the download of sound, [`20270115100000_audio_download.sql`](../supabase/migrations/20270115100000_audio_download.sql). Way back: [`rollback/20270114_closed_places.sql`](../supabase/rollback/20270114_closed_places.sql). Test: `tests/closed.mjs`, which asks the same questions of the database before the migration and after it. `node --experimental-strip-types tests/closed.mjs --before` prints the old answers.

## Before and after

| | Before | Now |
|---|---|---|
| S1 Shared walks | A link showed the name, address and position of a closed stop to everybody | The link, a saved copy and the walk of the family leave it out for who has no access. The sender reads "One or more places are only for people who have access to them" |
| S2 Trips of several crews | Every crew saw every stop of the plan | Each person sees the stops they have access to. Who runs the trip is told that some are not seen, not which |
| S3 Sound taken back | A file could still be listed and fetched when its story was withdrawn; sound of no story was open | Not listed, not fetched. Sound that belongs to no open story is closed unless its row says `free` |
| S4 Published work | Tours, their parts and places could be rewritten or deleted without a trace | Refused without a name and a reason (`guide_as`). Each change is a numbered version in `guide_history`, with the row before and after |
| S5 Visibility | Left out, it meant "public" | Left out, it is `unset`, and what is `unset` cannot be published. Nothing is published before the terms of its guide begin |
| S6 Access | No giver, and taking it back meant deleting the row | Who gave it, to whom, for what, when, until when, who took it back, when and why. Rows cannot be deleted |
| S7 Open tour with a closed part | The part showed its time, audience, guide and that it was there | It is not there, and the parts are numbered without a gap. Of a premium story or tour only title and length are shown (Q6 A) |

## How a stop is known to be closed

`route_stops`, `trip_stops` and `route_guides` have a mark, `guide_place`. The database sets it itself when a stop is written by somebody who has, or had, access to a place that is not public, or when it is copied from a stop with the mark. Another name for the stop does not help, and the app cannot take the mark off. The rule is asked at every reading (`guide_stop_open`), so access that ends closes old links, copies and plans at once.

When a place is closed later, links, walks and plans that have it are marked at that moment. The migration does the same with what is there already.

A person who may edit a walk but does not see a stop cannot delete it by saving: it stays in its place for those who have it.

Also closed: the guide made for such a stop, a ticket for it, the answers of the form kept with a walk (`route_plans`) and the ideas of a family.

## By hand, as the owner of the database

```sql
begin;
select guide_as('<account of an admin in app_admins>', 'Why');
insert into guide_access(user_id, tour_id, ends_at) values ('…', '…', '2027-03-01');   -- give
update guide_access set revoked_at = now() where id = '…';                              -- take back
update guide_tours set title = '…' where id = '…';                                      -- correct
commit;
```

Withdrawing needs no word: `update guide_tours set withdrawn_at = now() where id = '…';`. What is withdrawn stays withdrawn.

Insert a tour unpublished, then its parts, then set `published_at`.

## Tried on the test project, 1 January 2027

With an account made for it, straight against the storage, without the app:

- Sound that is open is fetched. No address can be made for it, no list, no copy. Without an account nothing is given.
- The first try failed: the storage asks for the facts about a file before it hands it out, and the rule refused that question, so nobody heard anything. `20270115100000_audio_download.sql` answers it. Every project needs both files.
- The same file was fetched twice, the second time from the cache of the provider, and then taken back: refused at once, also from the cache.

## What it does not do

- Somebody who may see a place can tell others about it, or type it by hand in an account that never had access. A place everybody can find is not recognised for people who never had it.
- What a phone has already loaded stays on it until it asks again, at the latest with the next opening of the walk. That covers a story on the screen and a sound that is playing.
- A family member without access can see from the positions of the other stops in the raw answer of the database that something stands between them. Not what.
- An address for a sound that was made before the migration works until its hour is over.
- Names of closed places still go to the AI provider when somebody **with** access plans with them.
- Publishing is done by hand in the database. The states of handing in and approving, with a role for it, belong to the pilot (Q6 C).
- The sound now starts after the tap has fetched the file. On an iPhone this was not tried yet.
