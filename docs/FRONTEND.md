# How the page is put together

`index.html` holds the page itself. The styles and the scripts lie in `assets/`, without a framework and without a build: the browser gets the files as they are here.

## Styles: `assets/css/`

`base` → `screens` → `trips` → `plan` → `walk` → `walks` → `planner` → `home`. The order matters: a later file overrules an earlier one.

## Scripts: `assets/js/`

They are ordinary scripts that share one set of names, so their order in `index.html` matters too.

| Folder | What is in it |
|---|---|
| `core/` | Pure helpers: time, kinds of places, tickets, reading the answers of ChatGPT |
| `features/` | One screen or one job in each file: the days, the way there, tickets, food, weather, panels |
| `services/` | Everything that talks to a server: Supabase, the walking routes, updates |
| `app/start.js` | The data of the walk, read first |
| `app/run.js` | Everything that starts by itself: listeners, observers, timers. It comes last of the features, because between two files the page may already react to a finger |

`services/supabase.js` holds the address, the public key and the connection. `services/cloud.js` holds signing in, the family, saved walks, shared trips and the reminders (`askPush`). It is still one large piece whose parts share private names. Private invitations stand in `later/invites.js`, outside the page, and borrow from it what they need. It can be split further, one job at a time, and only together with the tests of that job.

## The number of the version

One number stands in four places: `APP_VERSION` in `index.html`, every `?v=` in `index.html`, `CACHE` in `sw.js`, and the expected number in `tests/t9.js`. `python3 scripts/check_project.py` fails when they differ, when a file is missing, or when `PARTS` in `sw.js` does not name the same files as the page.

The service worker installs a version only when the page it was given has the same number. So the old page never meets the new files.

## Before and after a change that should not be seen

`tests/shots.js` takes nine screens in three sizes and compares the pictures and all computed styles:

```
cd tests
node shots.js before      # on the old code
node shots.js after       # on the new code
node shots.js before after
```
