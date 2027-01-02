# The page for those who run Any Walks

Asked for by the owner on 2 January 2027: one page of its own, with its own way in, with the ages of stories and the statistics on it. `admin.html` beside the app; in the menu under “Admin” for accounts in `app_admins`. `numbers.html`, where the numbers were, leads there.

| Part | Who | What |
|---|---|---|
| **Stories** | accounts in `age_reviewers` | What waits for an age, the oldest first, and what was confirmed. Read or listen, then one tap: Everyone, 8+, 13+, 16+, 18+. Undo, another age, or “Take the age back” |
| **Numbers** | `app_admins` | [How far people get](COUNTING.md). Where nothing is counted, as in the main app today, it says so |
| **Experiments** | `app_admins`, where there is counting | [One thing in two ways](COUNTING.md) |

Anybody else, signed in or not, gets no part and no data. Nothing stands in the page itself: each part is asked from the server, and the server checks each time.

**The two lists are not on the page.** Who is an admin or a reviewer is written by hand in the project, as before. So a stolen sign-in cannot add anybody.

## Ways in

- Signed in to the app on this phone: in at once. The app and the page share the sign-in.
- Google, where it is switched on. Google sends people back to the app only, that is the one address it knows. So the page leaves a note (`lw-sign-back`, for 30 minutes), and the app sends them on. No new address has to be allowed.
- A name and a password, in the test app only, for accounts that are there already.

## Ages

Rules: [CHILD_LINKS.md](CHILD_LINKS.md). What is special here:

- **What is confirmed is what was on the screen.** The list carries a print of the words or the recording. When they are others by now, nothing is confirmed, and the page shows the new ones.
- **A sound that also stands in the work of a guide** is one line here, with both titles, and gets one age for both. When one of them has lost its age, it waits again.
- **Withdrawn things** are not listed. What is not published yet is, and says so: an age can be confirmed before.
- **A reviewer hears every recording**, also before it is published and where sound is off for others. The policy “audio: for a reviewer” covers only loading a file, not lists.
- Who confirmed what and when stands in the row; a change of something published also in `guide_history`.
- 50 that wait and 50 that are done are shown. More: the page says how many there are.

## In the database

`supabase/migrations/20270118100000_admin_page.sql`: `admin_me`, `age_list`, `age_confirm`, `age_may_fetch`, and `age_things`, which nobody can call from outside. It only adds; no table is changed. Way back: `supabase/rollback/20270118_admin_page.sql`; confirmed ages stay. Where it is not applied the page says that it could not be loaded, and the rest of the app does not notice.

Tests: `tests/admin.mjs` (the server), `tests/admin-page.mjs` (the page, day and dark), `tests/count-page.mjs` (numbers and experiments).

**Not checked:** a real iPhone, and a real sign-in with Google on this page.
