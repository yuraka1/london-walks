# Release 134, 2 January 2027

Asked by the owner in the chat on 2 January 2027: “one page of its own, with its own way in, where the statistics are too. An admin page”, then “bring it to the end, deploy from your session and from the second one”.

## What is in it

[`admin.html`](ADMIN_PAGE.md): a page of its own with its own way in. Stories and sounds that wait for an age, and the statistics that stood on `numbers.html`. In the menu “Admin” for accounts in `app_admins`, now in the main app too, where the numbers say that nothing is counted there. The old address `numbers.html` leads to the new page. From the second session: everything that was on `develop`, which is [133](RELEASE_133.md), out since this morning.

**Not in it, because it has its own questions:** the private invitations with migrations A and B ([gate](INVITES_EVIDENCE.md#8-misuse-and-the-gate-before-the-launch)), and deleting an account (design R, not built).

## Order

1. All tests green.
2. `20270118100000_admin_page.sql` into the test project, then into the live one. It only adds five functions and one policy for loading sounds; no table, no row is changed. Before it in the live project: a copy of the functions and policies that are there, `before_134`.
3. `main` forward to the same commit, the test app built from it.

## Way back

The page: a new commit with the files of 133 and the number 135. The database: `supabase/rollback/20270118_admin_page.sql`; the ages that were confirmed stay.

## Checked

`JOBS=3 node all.mjs` on 2 January 2027, with the accessibility check on: 4888 checks in 134 runs, one failed: axe on the plan in `tours-page` (contrast of small words, size of a mark on the map). The same one fails on the code of 133, so it is not from this version; it is written down as open. No live AI asked. `tests/admin-page.mjs` also in the dark look, 59 checks.

**Not checked:** a real iPhone; a real sign-in with Google on the new page.

## Done

On 2 January 2027: `20270118100000_admin_page.sql` in the test project, then in the live one (11:08 UTC, the text compared by its sha256; the functions and policies of before are in the closed schema `before_134`). `main` and the test app carry 134 from commit `f1eb0d3`. Looked at with a browser without signing in: both apps, both Admin pages, the old address. Asked as the owner's account inside both databases: Admin and reviewer, 3 waiting and 16 confirmed in the test project, nothing in the live one, where there are no stories yet. Somebody not signed in may not call the new functions.
