# Release 130, 1 January 2027

Asked: version 130 with the dark look to the main app, once the full run of the tests is green? The owner in the chat on 1 January 2027: “Yes.”

**State: live since 1 January 2027.**

## What was done

1. All tests: 4515 checks in 127 runs, all green. The run of `f864d06` was stopped by a commit that changed only `docs/QUESTIONS.md`; the run counted here is the one of that commit, `057d51f`, whose app is the same file for file.
2. `main` moved forward from `e5d09e0` to `f864d06`. Nothing in the database and no switch changed.
3. The live page answers as version 130, by day and in the dark look, without errors. Documents, tests and the page for creators stay out.

## What came with it

- The dark look, for phones set to dark. `assets/css/dark.css` is made from the styles of the day by `scripts/build_dark.mjs`; `scripts/check_project.py` refuses a stale one. By day nothing changed.
- The map is the same with every name, its colours turned to night by the page itself.
- The page of a child in the same colours. Its code stays white, so that a camera reads it.
- The name in the question about counting is written as the logo. Counting is off on the live project, so nobody sees it there.

## Not checked

A real iPhone: the map in the dark look, and the dark look outdoors.

## Way back

A new commit on `main` with the files of `e5d09e0` and a higher cache number. Or, for the look alone: take the line with `dark.css` out of `index.html` and `sw.js`.
