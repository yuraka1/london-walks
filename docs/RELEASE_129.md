# Release 129, 1 January 2027

Asked: version 129 to the main app, the live database with it, and the link for a child for testers only? The owner in the chat on 1 January 2027: “For everybody.”

## What was done, in this order

1. All tests on `fb74f98`: 4501 checks passed and one did not. The guard of the earnings demo had no line for the new migration, which repeats `app_flags` with the name of the switch. Only that test was changed (`e5d09e0`); it passes, and the app and the migration are the same files.
2. A copy inside the live database, schema `before_129`, closed to everybody: `family_ideas`, `app_settings`, `guide_content`, the text of all functions, all policies.
3. Migration `20270116100000_child_links.sql`. The database fetched the file itself and compared its print with the tested one. The extension for fetching was taken away again.
4. The switch `child_links` set to `everyone`. No other switch changed.
5. Counted before and after: families and ideas the same, no idea without its author.
6. `main` moved forward from `6a03f8a` to `e5d09e0`. The live page answers as version 129, `child.html` opens, and documents, tests and the page for creators stay out.

## What came with it

The link for children ([CHILD_LINKS.md](CHILD_LINKS.md)), the new words of the first screen, and My walks that is never an empty page.

## Not checked

- A real iPhone: the camera on the code, the page on the Home Screen, sound.
- A real child of a real family on the live page: no test data was written there.

## Still to do

- The part about children in the Privacy Notice, before anything is announced.
- Somebody has to say from what age each real story is. There are none in the live database yet.

## Way back

1. To stop it at once: empty the switch `child_links`. Links stop opening, nothing is deleted.
2. The page: a new commit on `main` with the files of `6a03f8a` and a higher cache number.
3. The database: `supabase/rollback/20270116_child_links.sql`. It deletes the children and their ideas, so first ask the owner.
4. The schema `before_129` can go after 8 January 2027, together with `before_r1`.
