# Release 131, 1 January 2027

Asked: version 131 to the main app, together with the age rule in the live database and the owner's account in the list of reviewers? The owner in the chat on 1 January 2027: “Yes, release 131 to the main app.”

**State: live since 1 January 2027.**

## What was done

1. All tests on `190e004`: green.
2. A copy inside the live database, schema `before_131`, closed to everybody: the text and rights of all functions, the triggers of the three tables, `guide_content` and `audio_fragments` (both empty).
3. `20270117100000_story_ages.sql` in the same transaction as the copy, the file compared with the tested one by its sha256. Its four functions are the same as in the test project.
4. The owner's account is the one reviewer in `age_reviewers`.
5. `main` moved forward from `f864d06` to `190e004`. The live page answers as version 131, by day and in the dark look, without errors. Documents, tests, the page for creators and the words of the site stay out.

## What came with it

- Clearer words on the page of a child: [CHILD_LINKS.md](CHILD_LINKS.md).
- A story goes to a child only with an age that a reviewer has confirmed. There are no stories in the live database, so nobody sees a difference yet.
- No switch changed. The Privacy Notice was not part of it: the draft is only on the hidden site.

## Not checked

- The page of a child with a real link on the live project, and a real iPhone. The live database cannot be reached from where the tests run; its functions were asked directly instead.

## Way back

- App: a new commit on `main` with the files of `f864d06` and a higher cache number.
- Database: `supabase/rollback/20270117_story_ages.sql`. The older texts are in `before_131.functions`. The copy can go after 8 January 2027, together with `before_r1` and `before_129`.
