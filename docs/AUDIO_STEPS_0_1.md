# Audio, steps 0 and 1: what is built, and what is proposed for the database

30 December 2026, by Claude. Follows the [answers to Q3](QUESTIONS.md#answers-q3) and the order in [AUDIO_AND_CREDITS.md](AUDIO_AND_CREDITS.md#10-order-of-work-r). **In the branch only: nothing is applied, published or on a phone.** Steps 2 and 3 (wallet, credits, charges) are not started: there is no table, function, text or button for them.

| Step | State |
|---|---|
| 0: does an iPhone play with a locked screen? | The test page is built and tested in Chrome. **The step itself is not done:** only a real iPhone can answer it, and nobody has tried yet |
| 1: creators, terms, fragments, versions, list and player for free fragments | Built and tested in the branch. **For review:** the schema and the two functions below. Not tried with a real Supabase Storage, not on an iPhone, no content exists |

## Step 0: the sound test

Folder `audio-test/`. Two sounds of a computer voice that counts aloud, so one hears where it is. No account, no server, no charge; the page sends nothing. It keeps a list of what happened on the phone, with a button to copy it. Hidden from search engines, linked from nowhere.

**How it gets to a phone:** an iPhone needs an https address, and GitHub Pages shows only `main`. So the folder has to be put on `main` alone, **which is a publication and needs its own yes**. Nothing of the app changes with it, also not its version. After the test the folder goes away again.

**What to do on the iPhone** (10 minutes): open the address in Safari, Share, "Add to Home Screen", open it from there.

| | Do | Look at |
|---|---|---|
| 1 | "Start test 1", lock at once | Does part one go on? Does part two begin by itself? |
| 2 | "Start test 2", lock; after part one open, "Keep listening", lock | Does part two play two seconds after the tap? |
| 3 | "Start test 1", let somebody call | Does it go on after the call, or after "Go on", at the same place? |
| 4 | "Start test 1", open another app | Does it go on? |

| Result | Consequence |
|---|---|
| Locked screen plays, part two begins by itself | Step 1 as built. For paid audio both ways are possible; the approved one stays the tap |
| Locked screen plays, part two does not begin | Step 1 as built: one fragment is one file. The tap of answer A is needed anyway |
| "Keep listening" does not play two seconds after the tap | The second file has to be fetched before the tap. Changes the design of step 2, not step 1 |
| Locked screen stops the sound | **Stop and decide** before step 1 goes anywhere: listening with the screen on, or an app from the App Store |

Results, to be filled in: iPhone and iOS: … · 1: … · 2: … · 3: … · 4: …

## Step 1: proposed schema

`supabase/migrations/20270102100000_audio_fragments.sql`. Four new tables; no table of today changes. All closed: row level security on, no rights for anybody, only two functions read.

| Table | Holds | Rule in the database |
|---|---|---|
| `creators` | Public name | No account, address or payment detail |
| `creator_terms` | Creator, name and SHA-256 of the text agreed to, licence, when | Never changed. New terms are a new row |
| `audio_fragments` | `places.osm`, language, audience (children, adults, general), topic, title | Many for a place. Once something is published, place, language and audience stay; title and topic may be corrected |
| `audio_versions` | Fragment, number, terms, seconds, file, SHA-256, published, withdrawn and why | Once published never changed or deleted, only withdrawn, once |

- **Who made it** is read through the terms of the version, so nothing can be published without accepted terms, and a new owner does not change what was before (answers C and J). One creator for a version. More contributors later: one more table beside `audio_versions`, no change of old rows. The same `creators` and `creator_terms` can serve AR or live tours; nothing is built for them.
- **No price column.** Everything in step 1 is free. A price comes with step 2, and then the rule for files **has to change in the same migration**, because today it hands out everything that is published.
- **Nothing about listeners** is written down: no plays, no names, no family.
- **Withdrawn** means nobody hears it from then on; an address already given works for an hour at most. Those who paid (answer O) come with step 2.

### Functions and files

| | For | Answer |
|---|---|---|
| `audio_here(p_places jsonb)` | Signed-in people, up to 60 places: the number of the place, or its point and name when the phone does not know the number | Newest published fragments: at which place, title, creator, language, audience, topic, seconds, file. The places asked for are not kept |
| `audio_may_hear(p_file text)` | The rule of the storage | Yes for a published file that is not withdrawn |
| Bucket `audio`, private, mp3 and m4a, 20 MB at most | Signed-in people read what `audio_may_hear` allows | Nobody can put in, change or delete from the app. Addresses live for one hour |

No Edge Function. The bucket and its rule are made by the migration where Supabase Storage exists.

**Changed on 1 January 2027** ([CLOSED_CONTENT.md](CLOSED_CONTENT.md), S3): files cannot be listed, and no address is made any more. The app fetches the file with the account at each start. Sound of no open story is closed unless `audio_fragments.free` is set.

**Way back:** `supabase/rollback/20270102_audio.sql` closes both functions and the rule for files. Tables and content stay. The page then shows no audio.

## Step 1: on the phone

New file `assets/js/features/audio.js`; the page becomes version 128 **in the branch**.

- A stop with something to hear has "Listen"; the list stands on top of its guide. Also in the simple view, where the ones for children come first.
- Title, creator, for whom, topic, length, language. Choosing by audience, language, creator and topic appears only where these really differ.
- Play, pause, a bar, back 15 seconds. One sound at a time. It remembers where it stopped, on this phone only.
- **Each phone for itself:** nothing is sent to the family and nothing comes from it. Since 31 December the sound goes on when the place is closed: [Q5](QUESTIONS.md#q5-audio-and-the-button-of-the-walk).
- Only with a connection (answer N); no sound is stored.
- **With a database that has no audio** the page asks once, shows nothing and works as today. So page and migration can come in any order.

## Tests

| Test | Shows | Result |
|---|---|---|
| `audio.mjs` | Schema, rights, versions, withdrawing, finding the place, the rule for files, way back. **The storage is played by two small tables** | 36 passed |
| `t87.js` | List, choosing, player, two phones at the same time, withdrawn, refused file, no connection, a database without audio. **Chrome; the storage is played** | 32 passed |
| `t88.js` | The page of step 0, in Chrome | 13 passed |
| `access.mjs` | New tables and functions in the lists; a stranger, a member, a friend | 73 passed |
| `rollback.mjs` | The way back of the invitations is not changed by this | 16 passed |
| All tests | Whole project | 100 runs: 97 passed, `t35`, `t37`, `t39` had one failed check each. These three use an older database on purpose and complained that it has no audio. They now expect just that, and pass. The page for creators was changed after this run; its test passes, 58 |

## Known limits

1. **Never tried on a real Supabase Storage**, nor on an iPhone. The first needs a test project.
2. Content is put in by hand: a file, then rows, by the owner in Supabase. No screen for it (step 6).
3. **Guests without an account hear nothing yet.** Answer M allows free fragments to them, but the app has no part that works without signing in. When it has: one grant and one line in the rule.
4. A stop whose place nobody has looked up before is not in `places` and cannot carry audio until it is.
5. A phone that does not know the number of a place gets the known place with the same name within 150 m, or the nearest within 25 m. Under another name it says "About …".
6. The player ends when the place is closed. Listening on while looking at the map is a wish for later, not a decision of ours.
