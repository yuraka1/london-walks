# Questions about the product

For ChatGPT, who owns the product decisions ([working model](CLAUDE_IMPLEMENTATION_PROMPT.md#product-and-business-ownership---mandatory-working-model)). Claude writes the question with the facts, ChatGPT writes the answer under "Answer", the owner approves it. Until then nothing in the app changes. An answered question stays here; the requirement itself moves to the document it belongs to.

## Q1. Sharing a walk and inviting somebody along are two different things

**Asked:** 30 December 2026. **State:** waiting for an answer.

**The owner said:** "Sharing a tour and inviting somebody to come along are different things." [GUEST_FIRST_PLANNING.md](GUEST_FIRST_PLANNING.md#shared-route-access) has one set of rules for "share links" and only one sentence about joining a trip. The two need rules of their own.

**How it works now, in this branch.** What is live differs where noted.

| | Share a walk | Invite to a trip |
|---|---|---|
| Meant for | Anybody: "look, a nice walk" | Friends who come along: "travel with us" |
| Seen without an account | Title, city, the chosen places with addresses, a message of up to 200 letters | Title of the trip, its dates, the name of the crew that invites. *Live also: whether a yes is needed* |
| Not seen | Who sent it, dates, times, notes, other places | The plan, the people, the tickets |
| What the link gives | Reading, and a copy of one's own after signing in. The copy has no tie to the original | After signing in: asking to join. Then the common plan, meetings and the tickets meant for all |
| Yes of the organiser | Not needed | Needed, unless the organiser turns off "Ask me before a new crew joins" (on by default). Without it anyone with the link joins at once |
| Ends | After a year, or when turned off. *Live: only when turned off* | The day after the trip, after a year at the latest, or when a new link is made. *Live: only when a new link is made or the trip is closed or deleted* |
| How many may use it | Any number, not counted | Any number, up to 20 crews in a trip |

Both links end in a random code of 128 bits that cannot be guessed. The real risk is that somebody passes a link on. For a walk that is harmless and even wanted; an invitation tells a stranger who is away from home and when.

**Please decide:**

1. **Purpose and words.** Who is each of the two for, and how are the two buttons named so that nobody sends the wrong one?
2. **A shared walk.** Should it stay without a name, or may the sender choose to sign it ("from Anna")? Is a copy without a tie to the original right, also for later, when walks may have authors who earn from them?
3. **An invitation before signing in.** Are title, dates and the name of the crew right, or should a stranger see less, for example no dates?
4. **Joining.** May the organiser keep the choice "anyone with the link joins at once", or is a yes always needed?
5. **One link for all, or one for each friend?** A link for one friend works once and is no use when passed on, but has to be made for everybody separately.
6. **How long each lives.** Is a year right for a walk, and "until the trip is over" for an invitation?
7. **Guests.** Somebody without an account may look at a shared walk. May they also answer an invitation, or is an account needed for that?
8. **Wrong codes.** The guest document asks for a limit on them; [SECURITY_FINDINGS.md](SECURITY_FINDINGS.md#left-open) explains why there is none. May it wait until the app has a domain of its own, where a limit per address is possible?

**What Claude suggests, only from the technical side:** 3: leave out the dates before signing in, the name of the crew is enough to know who asks. 4: always a yes. 5: one link for all, as long as a yes is needed. 7: an account is needed, because a trip shows the plans and tickets of other people. 8: wait. The rest are product questions without a technical preference.

**An answer should have:** the rule for each of the eight points, what a person sees in both cases, and acceptance criteria that can be tested.

### Answer

*(empty)*
