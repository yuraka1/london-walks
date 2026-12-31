# Putting the page for creators live

30 December 2026, by Claude. **The page is ready in the branch as far as the code can make it. It is not published and stays hidden from search engines.** What is missing comes from the owner: a Privacy Notice, a form, and a yes.

## What the owner has to supply

| | What | Suggested |
|---|---|---|
| 1 | **Yes to the words** below | Read the page once |
| 2 | **Address** for now | `https://yuraka1.github.io/london-walks/creators/`, the address of today. An own domain can follow later; the page then moves with a new address line |
| 3 | **Privacy Notice**: the blanks of the draft, and a yes to the text | Claude puts it on the site as `https://yuraka1.github.io/london-walks/privacy/`, together with the page |
| 4 | **Form**, made in the owner's Google account | Settings below; then send Claude its public link (`https://docs.google.com/forms/…/viewform` or `https://forms.gle/…`), never the link for editing |
| 5 | **iPhone check** of version 127 | [IPHONE_CHECK_127.md](IPHONE_CHECK_127.md), 15 minutes |
| 6 | **Yes to publish** | After everything below is ticked |

## Words changed on 30 December

From paid tours to paid listening to single pieces, by [answer I](QUESTIONS.md#answers-q3) and the owner's order. Nothing else on the page changed.

| Where | Now |
|---|---|
| First screen, step 3, earnings | If your content is selected for a paid audio experience and a customer completes a qualifying paid listening, you may earn royalties under the creator terms. |
| Under the button | Publishing and paid listening are still being prepared. |
| Step 3, heading | You may earn when people pay to listen |
| Earnings | *Each piece counts for itself.* A walk can hold pieces by several creators. A paid listening will count for the creator of the piece that was heard. |
| Earnings | What you earn depends on whether people pay to listen to your pieces. Free listening and your own listening don’t count. We can’t guarantee an amount. |
| Earnings | Paid listening and the creator terms are still being prepared. … |
| Example | If this walk were offered with paid audio, each creator could receive a royalty under the creator terms when a customer pays to listen to their piece. It is an example: this walk does not exist yet. |

**Does the page sound as if publishing, payment or royalties worked already? No.** It says "is building", "How it will work", "How earnings will work", "still being prepared" twice, "may", "can’t guarantee", "does not exist yet". `t86.js` refuses words that would say otherwise.

Two small doubts, no reason to wait:

- "**Completes** a qualifying paid listening" can be read as listening to the end, which is not the rule. Clearer: "and a customer **pays to listen to it**".
- "Write a story" in step 1: only audio is planned to earn.

## The form

Google Forms, exactly this. Nobody else gets access to it or its answers.

| | |
|---|---|
| Title | Any Walks creator programme |
| Description | Four short questions about the place and the story you would like to share. We are preparing the programme; sending this is not a contract, and nothing is published. Please don’t include sensitive personal information. Privacy Notice: *its address* |
| 1, paragraph, required | Which place or area do you know well? |
| 2, paragraph, required | What story or detail would you like to share there? |
| 3, short answer, required | In which language or dialect could you create the content? |
| 4, short answer, required | How can we contact you? |
| Settings | Collect email addresses: **do not collect**. Limit to 1 response: **off**. Edit after submitting, summary of results: **off**. No file uploads |
| After sending | Thank you. We read every answer. If your idea fits the early programme, we will contact you. |

**In the page:** two addresses, `data-form` and `data-privacy`. Tested: with only one of them, or one that is not https, there is no button and the page says that applications are not open. With both, the buttons change by themselves and the approved note stands beside the last one.

### The whole way, tried once with the real form

1. Claude puts both addresses into a copy on this computer and checks page, button and links.
2. The owner opens the form on a phone where **no** Google account is signed in: it must open without asking for one.
3. Send a test answer. It has to appear in the owner's form, and nowhere else.
4. Open the link in the form to the Privacy Notice.
5. Delete the test answer. It has to be gone from the form and from a linked sheet.
6. Put a monthly reminder into the calendar: delete answers older than six months.
7. After publishing: once more from the public page.

**State: not possible yet, there is no form.**

## Privacy Notice: draft

**Draft, not approved for publication.** For the owner to complete, not legal advice. **`[…]` cannot be filled in by Claude.** It covers the form only. The app itself keeps far more and needs a notice of its own; until then this one must not claim to cover it.

> **Privacy Notice: Any Walks creator programme**
> Last updated: [date]
>
> **Who we are.** Any Walks is run by [Data Controller name / legal entity - to be confirmed before official launch] in [country]. For anything about your data write to anywalks.uk@gmail.com. [Company number, if there is one.]
>
> **What we collect.** Only what you write in the application form: the place you know, your story idea, your language or dialect, and the contact you give us. Please don’t send sensitive information, or personal details of other people.
>
> **Why, and on what legal ground.** To assess your interest in the creator programme and, where it fits, to contact you about taking part. [Legal ground: legitimate interests in answering people who apply, *or* consent, *or* steps before a contract at your request.] You don’t have to give us anything; without a contact we can’t answer. No decision is made automatically. We don’t use your answers for advertising and don’t sell them.
>
> **Who gets it.** The form is a Google Form: Google stores your answers for us and handles technical data of your visit under [its own privacy policy](https://policies.google.com/privacy). Only [who has access] can read them. We don’t publish them. Google may keep data in other countries, [safeguards that apply].
>
> **How long.** If you don’t join, we delete your answers within six months, sooner if you ask, longer only if a law requires it. If you join, the creator terms will say what we keep.
>
> **Your rights.** You can ask to see, correct or delete your data, to limit or object to its use, to receive a copy, [and to withdraw your consent]. Write to the address above; we answer within one month. You can also complain to [data protection authority, in the UK the Information Commissioner’s Office, ico.org.uk].
>
> **Changes.** If this notice changes, the new version stands here with its date.

**Given by the owner on 31 December:** the contact address. **To be decided for it:** the name that becomes public (the page would show it to everybody); the country; the legal ground; who reads the answers; and whether the owner has to register with an authority, for example pay the data protection fee in the UK.

## Checklist

| | Condition | State |
|---|---|---|
| 1 | Words fit the audio model, nothing sounds finished | **Done in the branch**, the owner's look is open |
| 2 | Phone and computer: six widths from 320 to 1920, links, keyboard, slow line | **Done** in Chrome. iPhone: open |
| 3 | Form and Privacy Notice together or no button | **Done**, tested |
| 4 | Privacy Notice public | **Open**, owner |
| 5 | Form | **Open**, owner |
| 6 | The whole way tried | **Open**, after 4 and 5 |
| 7 | Address | **Open**, owner |
| 8 | Version 127 live | **Done** |
| 9 | 127 on an iPhone, first and returning visit | **Open**, owner |
| 10 | Some days since 127, because of phones that still have 123 | **Running**: suggested not before 3 January |
| 11 | Address lines in and `noindex` away, in the same change as the two addresses | **Last.** `t86.js` refuses any half of it |
| 12 | Yes to publish | **Open**, owner |

The creator terms do not have to exist for this: the page says that they are being prepared, and nobody publishes anything yet. "Become a creator" in the app comes afterwards, with the next version of the app ([approved](QUESTIONS.md#answers-d-to-f)).
