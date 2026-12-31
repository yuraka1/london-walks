# Putting the pages for creators on the site

31 December 2026, by Claude. **Prepared and tried in a folder on a computer. Nothing is published.** The words and what the owner supplies: [CREATOR_LAUNCH.md](CREATOR_LAUNCH.md).

## What goes to the site

| Page | File in this branch | Address |
|---|---|---|
| Page for creators | [creators/index.html](../creators/index.html), `share.jpg`, `mark.svg`, `icon.png` beside it | `https://yuraka1.github.io/london-walks/creators/` |
| Privacy Notice | [creators/privacy/index.html](../creators/privacy/index.html) | `https://yuraka1.github.io/london-walks/creators/privacy/` |

**The files in the branch are drafts and must not go to the site as they are.** `scripts/release_creators.mjs` makes the real ones. It writes nothing while something is open and names all that is missing. Nothing of the app, its database or its functions changes, and version 127 stays.

## Settings

They are given to the script for one run. They are not secrets, but the name is not kept in this repository before the launch.

| Setting | Value | State |
|---|---|---|
| `CREATORS_ADDRESS` | `https://yuraka1.github.io/london-walks/creators/` | Assumed, the owner confirms |
| `NOTICE_CONTROLLER` | Name or legal entity, with a company number if there is one | Known to the owner, given at the launch |
| `NOTICE_DATE` | Day of the approval, e.g. `5 January 2027` | Open |
| `NOTICE_TRANSFER` | The whole sentence about data Google keeps abroad | **Open, unknown** |
| `CREATORS_CONFIRMED` | The words below | Open |
| `CREATORS_APPLICATIONS` | `closed` (as a rule) or `open` | `closed` |
| `CREATORS_SEARCH` | `hidden` (as a rule, noindex) or `shown` | `hidden` |

Words for `CREATORS_CONFIRMED`, each one only when it is true:

| Word | Means |
|---|---|
| `lia` | The assessment is completed and signed |
| `deletion` | The deletion process is set up and tested |
| `access` | Access to form, mailbox and Drive is checked |
| `adults` | The owner has said yes to 18 and over |
| `links` | Somebody has opened every link of the notice by hand |
| `words` | The owner has approved both pages |
| `form` | Only for `open`: the whole way with the real form is tried, and the owner has said to open it |

**Hosting.** GitHub Pages of `yuraka1/london-walks`, free, as today: what is in `main` is on the site a few minutes later. No own domain; with one later, only `CREATORS_ADDRESS` changes. The pages use the font and the icon that are in `main` already. No key, no database, no cookies of ours, no statistics.

## Blockers

**The Google Form is closed.** Checked from outside on 31 December, nothing was sent: the public link leads to "is no longer accepting responses". A closed form does not show its questions, so they could not be compared with [the agreed ones](CREATOR_LAUNCH.md#the-form).

| | Blocker | Who |
|---|---|---|
| 1 | The name for the notice, for the official launch | Owner |
| 2 | 18 and over: the form says it already. A last yes that page and notice say it too | Owner |
| 3 | [Assessment](CREATOR_LIA_DRAFT.md): answer section 7, sign section 8 | Owner |
| 4 | Sentence about data Google keeps abroad. First: is it an ordinary Google account? Then its terms, best with advice | Owner, ChatGPT helps |
| 5 | Access checked: form without other editors, no linked Sheet, no forwarding or delegate in the mailbox, nothing shared in Drive | Owner |
| 6 | Deletion: reminder in the calendar, test with made-up answers. The test needs the form open for a short time | Owner |
| 7 | **The real questions of the form.** Page and notice say that there are four; the form speaks of 5 to 7 minutes. If it asks for more, page, notice and assessment have to say so. Besides: address of the notice in the form, no collecting of email addresses, no sign-in needed, no summary for others | Owner; screenshots of the form are enough for Claude to compare |
| 8 | Both ICO links and the one of Google opened by hand | Owner |
| 9 | Yes to the words of both pages and to the address | Owner |
| 10 | [iPhone check of version 127](IPHONE_CHECK_127.md), and not before 3 January, because of phones that still have version 123 | Owner |
| 11 | [Data protection fee](https://ico.org.uk/for-organisations/data-protection-fee/data-protection-fee-self-assessment/): is it due? | Owner |

## Steps, each with the word of the owner

**A. Pages without applications**

1. Close the blockers. Write the answers of the owner into the settings.
2. Make a small branch **from `main`**, not from this one: `git switch -c release/creators origin/main`.
3. Run the script from this branch into it, `closed` and `hidden`. It adds five files under `creators/`.
4. Check: `git diff --stat origin/main` shows only these five files.
5. **Owner says yes.** Merge `release/creators` into `main`.
6. After a few minutes open both addresses, on an iPhone too. The page says that applications are not open.

**B. The whole way, once**

7. In the form: put in the address of the notice and the 18 and over parts. The owner opens it for a short time, sends one made-up answer from a phone without a Google account, and does [the test of deleting](CREATOR_DELETION_DRAFT.md#5-test-before-the-form-is-opened). Then the form is closed again.

**C. Opening**

8. **Owner says yes to opening.** The owner opens the form in Google Forms.
9. Steps 2 to 6 again with `CREATORS_APPLICATIONS=open` and the word `form`.
10. Search engines: the same with `CREATORS_SEARCH=shown`, together with 9 or later. The notice stays hidden from them.

Order in C: first the form, then the button. When closing: first the button, then the form.

**Way back.** Close the form in Google Forms: it works at once, without the site. Then take the last merge back with `git revert`; the pages are gone or closed again in a few minutes. Nobody's walks or data are touched.

**When this branch is merged one day,** its drafts would replace the real pages. Then the files under `creators/` of `main` win. `t86.js` fails on `main` when a draft lies there.

## What was checked

| | Result |
|---|---|
| Refusing: each setting and each word missing, a placeholder as the name, a wrong address | `creators-release.mjs` |
| Both pages at six sizes from 320 to 1920, links between them, one first heading, first key press | `t86.js`, `creators-release.mjs` |
| Made into a copy of `main` | Five files, nothing missing |
| Accessibility, by the tool axe with the rules of WCAG 2.2 AA | No problems in both pages, phone and computer. White words on the sunset were counted by hand: at least 4.9 to 1 |
| For search engines | Title, description and headings fit. Hidden: no address in the page. Shown: canonical, og:url and pictures agree |
| Not checked | A real iPhone. VoiceOver. Links to Google and the ICO by hand |
