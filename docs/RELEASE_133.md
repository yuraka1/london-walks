# Release 133, 2 January 2027

Asked by the owner in the chat on 2 January 2027: the task of [MAIN_MENU_UI_TASK.md](MAIN_MENU_UI_TASK.md), then "make some animation for opening and closing the menu, choose something modern", then "this button is strange, the words are shifted, and where it leads does not look like Home", and "we check all of it together and deploy". The older line "do not publish" in the task is replaced by that word.

**State: published on 2 January 2027, in the test app and in the main app, by the word of the owner.**

## What is in it

| | |
|---|---|
| **My family** | A button like This walk, My walks and My ideas, beside My ideas, with a sign of its own. Does what it did |
| **Messages about meeting** | A button in the same look across the whole width, with a bell. Does what it did; "Turn off messages about meeting" stays on one line from 375 wide |
| **Home in My family** | In place of "‹ This walk": a house and "Home". It opens the main menu, with the first screen behind it, from everywhere, also while a walk is on. The walk goes on and is one tap away |
| **The man at the top** | While the menu is open he holds the pose that was there already, in which he looks down at it (`.looking`, version 116). Nothing on him moves: no step, no jump, no weather, no nod of the headphones. Nothing was drawn new. With the menu closed he lives as before |
| **First button of the menu** | It was "Home", without a sign, so its two lines stood side by side and crooked. Now it is called as the page it opens: **Plan your day**, "A new walk, or places near you", with a sun, in line with the others |
| **Opening and closing** | The card grows out of the menu button with a small spring (0.46 s) and goes back into it, quicker (0.22 s). The three lines turn into a cross and back. Who asked the phone for less motion gets a short fade. An older phone opens and closes at once |

Changed files: `index.html`, `sw.js`, `assets/css/walks.css`, `assets/css/base.css`, `assets/css/dark.css` (made by the script), `assets/js/features/new-walk.js`, `assets/js/services/cloud.js`; tests `menu.mjs` (new), `t53.js`, `t62.js`, `t67.js`, `t83.js`, `all.mjs`. No database, no function of the server, no switch, no secret.

## Checked

`JOBS=3 node all.mjs` on 2 January 2027: 4745 checks in 132 runs, no live AI asked. In the full run three of them, in `t53` and `t83`, still said the old names of the menu or looked before the animation was over; both files were put right and run again, all green.

`tests/menu.mjs`, 38 checks: both buttons against the look of My walks; 320, 375, 390, 393 and 430 wide, light and dark, nothing cut off, nothing wider than the phone; the man for eight seconds before a start, during a walk, and with sun, wind, snow and a story; Home from the walk, from My walks, from the first screen and during a walk; the ways back of My ideas unchanged; opening, closing, less motion.

Older tests that said the old words say the new ones now: the way back of My family (`t62`) and the names in the menu (`t67`, `t53`). Two wait for the animation (`t53`, `t83`). Nothing was taken out.

**Not checked:** a real iPhone. To look at there: how the spring feels, and whether it is smooth while the page behind the menu gets blurred.

## Way back

A new commit on `main` with the files of version 132 and the number 134.
