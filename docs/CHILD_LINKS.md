# A child's own phone, without an account

A grown-up of the family makes a link. The child scans it and sees the walk. There is no account, no password and no email address.

**Decided by the owner (1 January 2027):** under 18 a child may use a link from a parent. An account of their own is possible from 13, and not needed. Content follows the age the parent gives. Only grown-ups change a walk.

**State:** live since 1 January 2027 with version 129, for everybody ([RELEASE_129.md](RELEASE_129.md)). The switch `child_links` turns it off.

## How it goes

1. Family page → *Add a child*: a name or nickname, and an age: under 8, 8 to 12, 13 to 17.
2. A code appears. The child's phone scans it. *Copy the link instead* is for sending it.
3. `child.html#<link>` opens: the next place, the way there, the day, other coming walks, stories, and a field for ideas.
4. Ideas come to *Ideas → Somewhere new* with the name of the child. The child sees when one came into a walk.
5. *New code* stops the old link at once: for a lost phone or a link that went too far. *Remove* deletes the child with their ideas.

## What the link gives, and what not

| The child's phone gets | It never gets |
|---|---|
| Titles and dates of up to ten coming walks | Old or deleted walks, walks of other families |
| Names, times and positions of the places | Notes, tickets, prices, opening-hours notes |
| “Where you’re staying” and “The car” | Their name, address or position |
| Their own ideas | Ideas of others, names or email addresses of the family |
| Stories for their age that are open to everybody | Paid, closed or exclusive content, not even a title |

Whoever has the link sees this too. That is why it is said next to the code, why a link can be stopped with one button, and why it ends after a year.

Whether a place is where the family stays is read from its name (`child_base`), as in the app. A flat saved under the name of its street is not recognised and is shown as a place.

## What is kept

- In `child_links`: the name the grown-up typed, the age group, when it was made and by whom, and the SHA-256 print of the link. The link itself is shown once and not kept.
- In `family_ideas`: the ideas, with `child_id` instead of `proposed_by`.
- On the child's phone: the link and the last copy of the walk, for when there is no connection. *Take this off my phone* deletes both.

Not kept: a date of birth, an email address, where the phone is, or a history of when it was used. The technical logs of the companies behind it do hold the time and the network address of each request: Supabase for [one day on the free plan](https://supabase.com/docs/guides/telemetry/logs) we have now (7 days on the next one), GitHub for a time it does not say. The page does not ask for the position, counts nothing and loads nothing of the app: no map, no sign-in. *Show the way* opens Google Maps in the phone, which then follows its own rules.

`remove_child` works with the switch off too.

## Stories by age

**Decided by the owner (1 January 2027), in `20270117100000_story_ages.sql`, test project only:** the author proposes an age (`age_proposed`), a reviewer of Any Walks confirms it (`from_age`, with `age_by` and `age_at`), and a link of a child shows nothing that is not confirmed. The ages are 0, 8, 13, 16 and 18.

| | made for children or for everybody | made for adults |
|---|---|---|
| under 8 | confirmed 0 | never |
| 8 to 12 | confirmed 0 or 8 | never |
| 13 to 17 | confirmed 0, 8 or 13 | never |
| any | not confirmed: never | never |

- Only somebody in the closed list `age_reviewers` can confirm; the database refuses everybody else. The owner is the reviewer, named by themself on 1 January 2027, and in the list of the test project. There is no screen for it yet: the owner reads the story and says the age in the chat, Claude writes it down with `guide_as`. A screen comes with the first real authors.
- An age is confirmed for exactly these words and this recording. When the title, the text, the audience or the sound changes, it has to be confirmed again.
- 16 and 18 are never shown by a link, because the oldest group begins at 13. Stories also need `guide_discovery`, and sound needs `audio`, for the grown-up who made the link.
- **The live database still has the older rule**, in which an unrated story for children is shown to every child, and an unrated one for everybody from 13. There are no stories in it, so nobody sees a difference. The new rule needs an own yes of the owner, and has to be there before the first story is.

## On the server

Migration `20270116100000_child_links.sql`, way back `supabase/rollback/20270116_child_links.sql` (deletes the children and their ideas). To only stop it, empty the switch.

Age rule `20270117100000_story_ages.sql`, way back `supabase/rollback/20270117_story_ages.sql`, which goes first. Whoever runs the first file again runs the second one after it.

- For grown-ups who run the family: `add_child`, `new_child_link`, `set_child_age`, `remove_child`. Ten children at most.
- For whoever has a link: `open_child_link`, `add_child_idea` (thirty waiting at most), `drop_child_idea`. A wrong link, a stopped one and an ended one all get the same answer: nothing.
- For the sound: the page sends the link in the header `x-child`, and the rule of the storage asks `child_may_fetch`.

## Tests

`tests/child.mjs` (database), `tests/child-page.mjs` (both phones, the code is read back by a reader), `tests/access.mjs` (rights).

## Open

- An iPhone: scanning, adding to the Home Screen, the sound. Not tried yet.
- The Privacy Notice has to say all this before it is offered to families. The draft waits for the owner.
- Legal review of the link for under 13s (UK GDPR, Children's Code).
