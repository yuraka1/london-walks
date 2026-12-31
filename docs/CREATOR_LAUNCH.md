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
6. Do [the test of deleting](CREATOR_DELETION_DRAFT.md#5-test-before-the-form-is-opened) and put its monthly review into the calendar.
7. After publishing: once more from the public page.

**State: not possible yet, there is no form.**

## Privacy Notice: draft

**Draft, not approved for publication.** For the owner to complete, not legal advice. **`[…]` cannot be filled in by Claude.** It covers the form only. The app itself keeps far more and needs a notice of its own; until then this one must not claim to cover it.

**Conditions inside the draft.** The lawful basis is *proposed*: it holds only when the [Legitimate Interests Assessment](CREATOR_LIA_DRAFT.md), itself a draft, has been completed and approved by the Data Controller. The six months are *proposed* until the [deletion process](CREATOR_DELETION_DRAFT.md) has been set up and tested. The marks `[Conditional: …]` stay in the text until then.

> **DRAFT, NOT APPROVED FOR PUBLICATION**
>
> **Privacy Notice: Any Walks creator programme**
> Last updated: [date]
>
> **Who we are.** Any Walks is run by [Data Controller name / legal entity - to be confirmed before official launch] in the United Kingdom. For anything about your data write to anywalks.uk@gmail.com. [Company number, if there is one.]
>
> **What we collect.** Only what you write in the application form: the place you know, your story idea, your language or dialect, and the contact you give us. Please don’t send sensitive information, or personal details of other people.
>
> **Why we use your information.** We use the answers you submit to assess your interest in the Any Walks creator programme and, where appropriate, contact you about taking part. Our lawful basis is our legitimate interests in reviewing and responding to creator-programme enquiries. We have considered the impact on applicants and use only the information needed for this purpose. You can object to this use at any time by writing to the contact address below. [Conditional: this paragraph may be published only after the Legitimate Interests Assessment has been completed and approved. It has not been.]
>
> You don’t have to give us anything; without a contact we can’t answer. No decision is made automatically. We don’t use your answers for advertising and don’t sell them.
>
> **Who gets it.** The form is a Google Form: Google stores your answers for us and handles technical data of your visit under [its own privacy policy](https://policies.google.com/privacy). Only the owner can read them. [Publish this statement only after actual Form, mailbox and Drive permissions have been verified.] We don’t publish them. Google may keep data in other countries, [safeguards that apply].
>
> **How long.** If you don’t join, we delete your answers within six months, sooner if you ask, longer only if a law requires it. Google may need longer to remove its own backup copies. If you join, the creator terms will say what we keep. [Conditional: six months is proposed. This paragraph may be published only after the deletion process has been set up and tested. It has not been.]
>
> **Your right to object.** You can object at any time to our using your information. Write to anywalks.uk@gmail.com; you don’t need a form.
>
> **Your other rights.** You can ask to see your data and get a copy, to correct or delete it, or to limit its use. Write to the same address; we answer within one month.
>
> **Complaints.** If you are unhappy with how we have used your information, please tell us first, at the same address. We will confirm that we have received your complaint within 30 days, look into it and tell you the outcome. You also have the right to complain to the ICO, the UK regulator for data protection (Information Commission’s Office, formerly Information Commissioner’s Office). Its website explains [how to make a data protection complaint](https://ico.org.uk/for-the-public/how-to-make-a-data-protection-complaint/) and how to [complain to the ICO](https://ico.org.uk/make-a-complaint/data-protection-complaints/).
>
> **Changes.** If this notice changes, the new version stands here with its date.

**Given by the owner on 31 December:** the contact address, the country (United Kingdom), the Google account for the form (`anywalks.uk@gmail.com`), and who the Data Controller is. The name is not written here: by [the owner's decision](QUESTIONS.md#4-owners-decision-data-controller-identity) the placeholder stays until the official launch. **To be decided for it:** the proposed legal ground, through the [assessment](CREATOR_LIA_DRAFT.md#7-questions-without-an-answer); who reads the answers; what protects data that Google keeps abroad; and whether the owner has to register with an authority, for example pay the [data protection fee](https://ico.org.uk/for-organisations/data-protection-fee/data-protection-fee-self-assessment/) in the UK.

The note beside the button in the page speaks of six months too. Nobody can see it while the form is closed; it is bound by the same condition.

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
| 12 | Yes to publish | **Open**, owner. Last of all, after 13 to 15 |
| 13 | [Legitimate Interests Assessment](CREATOR_LIA_DRAFT.md) completed and approved | **Open.** Draft only |
| 14 | [Deletion process](CREATOR_DELETION_DRAFT.md) set up and tested | **Open.** Draft only |
| 15 | Who can read the answers, and what protects them at Google | **Open.** Nothing checked |

The creator terms do not have to exist for this: the page says that they are being prepared, and nobody publishes anything yet. "Become a creator" in the app comes afterwards, with the next version of the app ([approved](QUESTIONS.md#answers-d-to-f)).
