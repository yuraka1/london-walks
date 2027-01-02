# Release 132, 2 January 2027

Asked: put version 132 into the test app? The owner in the chat on 2 January 2027: “We publish all versions at once, they are the same. For now there is no point in keeping them apart, because there are no live users.”

**State: published on 2 January 2027, in the test app and in the main app.** The check on a real iPhone comes after it and not before, as the owner decided.

## What is in it

| | |
|---|---|
| **Replace** | At every stop that is still ahead. The new place takes the turn, the day, the time and the length of the old one. Only when one cannot be there by then the time is worked out again, and that is said. Undo |
| **End the walk** | A button at the last stop, then one line: day, times, number of places. No distance: it is not known |
| **Walk it again** | After the end, and as "Again" in My walks. A walk of its own called "… (again)" |
| Goes along | Places, order, lengths, notes, hotel or car, how they come, where the day ends, the answers of the form with the budget |
| Does not | Marks, the day, the place where the phone was, set times, opening hours, prices of that day, the link to a trip |
| Notes | It is said that they came along. Each can be read and taken out |
| One walk for a guest | The question before it is replaced now says that a phone keeps one walk, and that keeping the old one needs signing in. Cancel stays |
| My walks | A walk that is done says "Done" |
| A link that ended | "This link does not work any more", where it said "turned off" |
| Practice mode | Understands "replace … with …", "slower", "faster" |

## What is not in it

The private invitations. Their screens lie in `later/`, outside the page, the store of the phone and the site (`_config.yml`). The page asks the server nothing about them. Shown by the part `release` of `tests/journeys.mjs` and by `scripts/check_project.py`, which fails when anything of `later/` comes into the page.

Not needed for 132: a change of the database, a new function of the server, a switch, a secret. `ai-task` has two more sentences in practice mode; without deploying it again "Replace" by hand works all the same, and only those words in practice mode do not.

## Checked

`JOBS=2 node all.mjs` on 2 January 2027: 4707 checks in 131 runs, none failed, no live AI asked. Chrome in the sizes of phones. What is new: `tests/journeys.mjs`, the parts `family`, `walk`, `release` and `trouble`. What was changed in older tests: the words of a link that ended in `t26`.

**Not checked:** a real iPhone. The list: [IPHONE_CHECK_132.md](IPHONE_CHECK_132.md). The live project was only read.

## What was done

1. All tests green on `43bfa2f`, here and on GitHub. After it only documents changed.
2. `main` forward from `190e004` to the commit of this page. The screens of the invitations, documents and tests stay out of the site.
3. The test app built from the same commit with `scripts/build_trial.mjs`: version 13201.
4. No migration, no function of the server, no switch, no secret was touched.

## Way back

A new commit on `main` with the files of version 131 and the number 133. Nothing in the database changes. A walk that was made with "Again" is an ordinary walk for the old page.
