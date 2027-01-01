# Putting the page for creators live

30 December 2026, by Claude. **The page is ready in the branch as far as the code can make it. It is not published and stays hidden from search engines.** What is missing comes from the owner: a Privacy Notice, a form, and a yes.

## What the owner has to supply

| | What | Suggested |
|---|---|---|
| 1 | **Yes to the words** below | Read the page once |
| 2 | **Address** for now | `https://yuraka1.github.io/london-walks/creators/`, the address of today. An own domain can follow later; the page then moves with a new address line |
| 3 | **Privacy Notice**: the open places of the draft, and a yes to the text | It goes to the site as `https://yuraka1.github.io/london-walks/creators/privacy/`, together with the page. Under `creators/`, because it does not cover the app |
| 4 | **Form**, made in the owner's Google account | **Made on 31 December:** `https://forms.gle/EX5RvpmAUuF6AhcM6`. It stays closed until the owner opens it. Never send the link for editing |
| 5 | **iPhone check** of version 127 | [IPHONE_CHECK_127.md](IPHONE_CHECK_127.md), 15 minutes |
| 6 | **Yes to publish** | After everything below is ticked |

## Words changed on 30 December

**Replaced on 1 January 2027.** The page has new words without anything about earnings: [CREATOR_PAGE_COPY_REWRITE.md](CREATOR_PAGE_COPY_REWRITE.md). What follows is how it was.

From paid tours to paid listening to single pieces, by [answer I](QUESTIONS.md#answers-q3) and the owner's order. Nothing else on the page changed.

| Where | Now |
|---|---|
| First screen, step 3, earnings | If your content is selected for a paid audio experience and a customer pays to listen to it, you may earn royalties under the creator terms. |
| Under the button | Publishing and paid listening are still being prepared. |
| Step 3, heading | You may earn when people pay to listen |
| Earnings | *Each piece counts for itself.* A walk can hold pieces by several creators. A paid listening will count for the creator of the piece that was heard. |
| Earnings | What you earn depends on whether people pay to listen to your pieces. Free listening and your own listening don’t count. We can’t guarantee an amount. |
| Earnings | Paid listening and the creator terms are still being prepared. … |
| Example | If this walk were offered with paid audio, each creator could receive a royalty under the creator terms when a customer pays to listen to their piece. It is an example: this walk does not exist yet. |

**Does the page sound as if publishing, payment or royalties worked already? No.** It says "is building", "How it will work", "How earnings will work", "still being prepared" twice, "may", "can’t guarantee", "does not exist yet". `t86.js` refuses words that would say otherwise.

**Clarified on 31 December:** "a customer pays to listen to it" instead of "completes a qualifying paid listening", which sounded like listening to the end. The words are new, [the rule is the same](QUESTIONS.md#5-earnings-sentence-clarified).

One small doubt, no reason to wait: "Write a story" in step 1, while only audio is planned to earn.

## The form

Google Forms, exactly this. The owner is the only intended person with access to the form and its answers. Verify actual Google permissions before launch.

| | |
|---|---|
| Title | **Any Walks Creator Programme - Expression of Interest.** Fixed by the owner on 31 December, as it stands in the form |
| Description | Four short questions about the place and the story you would like to share. We are preparing the programme; sending this is not a contract, and nothing is published. Please don’t include sensitive personal information. Privacy Notice: *its address* |
| 1, paragraph, required | Which place or area do you know well? |
| 2, paragraph, required | What story or detail would you like to share there? |
| 3, short answer, required | In which language or dialect could you create the content? |
| 4, short answer, required | How can we contact you? |
| Settings | Collect email addresses: **do not collect**. Limit to 1 response: **off**. Edit after submitting, summary of results: **off**. No file uploads |
| After sending | Thank you. We read every answer. If your idea fits the early programme, we will contact you. |

**In the page:** `data-applications="closed"` or `"open"`, the form in `data-form` and the notice in `data-privacy`. Only "open" together with both shows the button; then the words change by themselves and the approved note stands beside it. Everything else: no button, and the page says that applications are not open. This switch is only the page. **Whether the Google Form takes answers is decided in Google Forms.**

**What the form shows,** seen from outside on 31 December in its preview picture: the title, a welcome text and "Eligibility: You must be aged 18 or over to apply." The owner keeps its title, words and questions as they are. It says "approximately 5-7 minutes", which is long for the four questions above: **page and Privacy Notice name exactly four, so the real questions have to be compared with them before the launch.** Still to come into the form: the address of the notice.

**Logo.** By the owner's last word on 31 December only the pin changes: it is the pin with headphones from the header of the form, with the man and the colours of the app inside, beside the name with its orange brackets. One file, `creators/mark.svg`, drawn after the small picture of the form; it stands on both pages, in the tab (`creators/icon.png` for phones) and in the picture for shared links. The button of the walk and the icon of the app have the same pin since the same day, in this branch only.

### The whole way, tried once with the real form

1. Claude makes the open version in a folder on this computer and checks page, button and links. **Done on 31 December** with a made-up name.
2. The owner opens the form on a phone where **no** Google account is signed in: it must open without asking for one.
3. Send a test answer. It has to appear in the owner's form, and nowhere else.
4. Open the link in the form to the Privacy Notice.
5. Delete the test answer. It has to be gone from the form and from a linked sheet.
6. Do [the test of deleting](CREATOR_DELETION_DRAFT.md#5-test-before-the-form-is-opened) and put its monthly review into the calendar.
7. After publishing: once more from the public page.

**State: not tried. The form is there and stays closed; trying it needs the owner's word to open it for a short time.**

## Privacy Notice: draft

**Draft, not approved for publication.** For the owner to complete, not legal advice. **`[…]` cannot be filled in by Claude.** It covers the form only. The app itself keeps far more and needs a notice of its own; until then this one must not claim to cover it.

**The text now stands in one place only: [creators/privacy/index.html](../creators/privacy/index.html),** a page of its own beside the page for creators. Open places are marked there in yellow. It says **DRAFT, NOT APPROVED FOR PUBLICATION**, and [the script that makes the pages for the site](CREATOR_DEPLOYMENT.md) refuses while one of them is open.

| Open place | What closes it |
|---|---|
| `[Data Controller name / legal entity - to be confirmed before official launch]` | The owner, at the official launch |
| Date | The day the owner approves the notice |
| Lawful basis, *proposed* | The [Legitimate Interests Assessment](CREATOR_LIA_DRAFT.md) completed and signed by the Data Controller |
| Six months, *proposed* | The [deletion process](CREATOR_DELETION_DRAFT.md) set up and tested |
| "Only the owner can read them" | Access to form, mailbox and Drive checked |
| `[safeguards that apply]` | Kind of Google account, its terms, the rules for data abroad |
| 18 and over | The owner's yes to the [recommendation](QUESTIONS.md#4-owner-decisions-recommendations) |

**Changed on 31 December, when it became a page:** the 18 and over rule, what happens with sensitive details that come anyway, a line that it covers the enquiry form only, and six months counted from the day of sending. The place for a company number is gone; if there is one, it goes with the name.

**Given by the owner on 31 December:** the contact address, the country (United Kingdom), the Google account for the form (`anywalks.uk@gmail.com`), and who the Data Controller is. The name is not written here: by [the owner's decision](QUESTIONS.md#4-owners-decision-data-controller-identity) the placeholder stays until the official launch. **To be decided for it:** the proposed legal ground, through the [assessment](CREATOR_LIA_DRAFT.md#7-questions-without-an-answer); who reads the answers; what protects data that Google keeps abroad; and whether the owner has to register with an authority, for example pay the [data protection fee](https://ico.org.uk/for-organisations/data-protection-fee/data-protection-fee-self-assessment/) in the UK.

The note beside the button in the page speaks of six months too. Nobody can see it while the form is closed; it is bound by the same condition.

## Checklist

| | Condition | State |
|---|---|---|
| 1 | Words fit the audio model, nothing sounds finished | **Done in the branch**, the owner's look is open |
| 2 | Phone and computer: six widths from 320 to 1920, links, keyboard, slow line | **Done** in Chrome. iPhone: open |
| 3 | Form and Privacy Notice together or no button | **Done**, tested |
| 4 | Privacy Notice public | **Open**, owner |
| 5 | Form | Made by the owner. **Open:** 18 and over, address of the notice, the whole way |
| 6 | The whole way tried | **Open**, after 4 and 5 |
| 7 | Address | **Open**, owner |
| 8 | Version 127 live | **Done** |
| 9 | 127 on an iPhone, first and returning visit | **Open**, owner |
| 10 | Some days since 127, because of phones that still have 123 | **Running**: suggested not before 3 January |
| 11 | Address lines in and `noindex` away | **Last.** Done by [the script](CREATOR_DEPLOYMENT.md) with `CREATORS_SEARCH=shown`; `creators-release.mjs` tests it |
| 12 | Yes to publish | **Open**, owner. Last of all, after 13 to 15 |
| 13 | [Legitimate Interests Assessment](CREATOR_LIA_DRAFT.md) completed and approved | **Open.** Draft only |
| 14 | [Deletion process](CREATOR_DELETION_DRAFT.md) set up and tested | **Open.** Draft only |
| 15 | Who can read the answers, and what protects them at Google | **Open.** Nothing checked |

The creator terms do not have to exist for this: the page says that they are being prepared, and nobody publishes anything yet. "Become a creator" in the app comes afterwards, with the next version of the app ([approved](QUESTIONS.md#answers-d-to-f)).
