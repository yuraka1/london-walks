# Plan for Q1 (sharing and inviting) and Q2 (page for creators)

30 December 2026, by Claude, after the answers of commit `9a72719`. **For review. Nothing here is built, applied or live.** The decisions are in [QUESTIONS.md](QUESTIONS.md); this file does not change them. **Later the same day:** answers F to I are worked into [DESIGN_INVITES.md](DESIGN_INVITES.md), which replaces sections 2, 3 and 6. Step 1 is done in the branch of pull request #4. Version 127 is live.

## 1. What the answers change in the earlier plan

| Subject | Earlier plan | Now |
|---|---|---|
| Kind of invitation | Suggested | Kept with the invitation: "join my crew" or "start a new crew". The recipient cannot choose the other one |
| Yes to somebody joining a crew | Today that crew says yes | Only the organiser. The crew sees that a request is waiting, nothing to press |
| Who may invite | Every grown-up of a crew | Captain of the crew, or a member the captain has allowed. The organiser sees and turns off all |
| Time zone | Phone of the organiser | **Dropped.** Zone of the destination, stored with the trip, asked when it is not certain |
| Declined | State shown | Also kept as history; a new invitation is needed |
| Old invitation links | Old page could still ask to join | **Dropped.** They end. Section 5 says why that is safe |
| Limit | 30 wrong tokens in 10 minutes | Same start values, but changeable without a new version, and false alarms are watched |
| Page for creators | Live before or together with 127 | 127 first and alone, then the page. Section 7 has the test behind it |

## 2. Database

Live today, read only: 0 trips, 0 crews, 0 invitation links, 1 shared walk. The end date of links is **not** live either.

Order: `links_expire`, `least_access`, `search_limit_per_person` (written, tested, not applied), then three new ones. Each can be run twice and has a way back that puts the old functions in place and keeps the data.

**A. `trip_place_and_captain`**

- `trips`: `city`, `time_zone` (checked against the list of the database), `preview_title`, `preview_city` (both off; only the organiser sets them).
- `trip_crews.captain`: whoever made the crew. For a family crew the owner and admins of the family are the captains, as in the rest of the app.
- `trip_people.can_invite`: off. Only the captain sets it.
- `trips.needs_ok` stays as a column, always true, and nothing reads it any more.

**B. `trip_invites`**

| Column | For |
|---|---|
| `token_hash`, unique | SHA-256 of the token. The token itself is not stored |
| `trip_id`, `crew_id`, `created_by` | Who invites. Gone with the trip |
| `kind` | `crew` or `new` |
| `label` | "For whom", at most 60 letters. Only for the issuing crew and the organiser |
| `show_name`, `shown_name` | Name of the inviter in the preview, off |
| `created_at`, `revoked_at`, `used_at`, `used_by` | One use, one owner |
| `request_crew`, `state` | `open`, `pending`, `approved`, `declined`, `withdrawn` |

- **End of an invitation** is worked out when it is opened, so new dates count at once: the earlier of one year after creation and 24 hours after the end of the last day in the zone of the trip. Without dates: one year.
- Tried in PostgreSQL: with the change to summer time on 28 March 2027 in Prague, "24 hours after midnight" and "the next midnight" differ by an hour. The rule says 24 hours, so 24 hours it is.
- **Expired** is not stored, it is worked out. A request nobody has answered by the end of the trip shows as expired.
- Declined requests leave `trip_crews` and `trip_people`, as today, and stay only in `trip_invites`. So the other functions of a trip cannot take them for members.
- Deleting a trip deletes its invitations and requests. A crew that leaves or is removed: its open invitations are turned off.
- At most 20 open invitations per crew.
- Shared walks: `shown_name` (off) and `created_at`. The end is one year after creation; "Update the link" no longer moves it. The one live link counts from its last change, because its creation was not recorded.

**C. `link_guard`**

- `link_tries`: keyed hash of the address, ten-minute window, number. Deleted after a day; the key changes daily. No address is stored.
- `link_guard_settings`: on or off, number, window, length of the pause. `link_totals`: hourly numbers of wrong tokens and pauses, without addresses, kept 90 days.
- Only wrong tokens count. During a pause every token from that address gets the general answer.
- An error in the database takes back what was counted before it. So these functions answer with a value and never with an error.

## 3. Functions and rights

All in the database (`security definer`, fixed `search_path`, tables closed). **No Edge Function is needed**: the page already talks to the database directly, and a function in front would not protect the entrance behind it.

| Function | Who | What |
|---|---|---|
| `open_invite(token)` | everybody | Signed out: general sentence plus what was allowed. Signed in: title, city, dates, who invites, kind. The person who used it: their own state. Anything wrong: nothing |
| `ask_to_join(token, who, name)` | signed in | Uses the token and makes the request in one step. Two people at once: one wins, the other gets the general answer |
| `make_invites(crew, kind, list)` | captain, allowed member | Returns each token once |
| `trip_invites_of(trip)` | captain, allowed member: own crew. Organiser: all | Label, state, end. Never the token |
| `revoke_invite(id)`, `revoke_all_invites(trip)` | issuing crew for its own; organiser for all | |
| `set_trip_place`, `set_trip_preview` | organiser | City, zone; title and city in the preview |
| `set_can_invite(crew, person, yes)` | captain | |
| `my_requests()` | signed in | Own requests: pending, declined, expired |
| `answer_trip_crew`, `answer_trip_person` | **organiser only** | Yes or no; also writes the state of the invitation |
| `share_route`, `new_share_link`, `open_shared_walk` | as today; new link: who may edit the walk | Name if wanted; new link ends the old one |

The organiser is, as today, the person who made the trip, or the owner and admins of the family it was made for. That is also the "authorised trip admin".

Turning off a used invitation does not take back the request. The organiser says no to it.

## 4. Screens

- **Walk:** "Share walk", with "Share a walk for inspiration". Optional "Show a name" (empty, off). End date. "Send", "Update", "Make a new link", "Turn off".
- **Trip:** "Invite to trip", with "Invite someone to join your trip". First time: destination, and the zone if the country has several. Then: "Join my crew" or "Start a new crew", "For whom (only you see it)", "Show my name". "Add another" makes several at once. Each has its own "Send"; after leaving the screen the link cannot be shown again, only replaced.
- **List of invitations:** open, asked, in, declined, ended, with "Turn off" and, for the organiser, "Turn off all".
- **Opened link, signed out:** "You've been invited to join a trip." and "Sign in to answer".
- **Opened link, signed in:** title, city, dates, who invites, what joining lets you see and do, "Ask to join". Then waiting, in, declined, ended.
- **Everything that does not work:** one sentence for wrong, used, turned off, ended and deleted: "This invitation can't be used. Ask the person who sent it for a new one."
- Message sent along with a link: only what the preview may show. The "anyone with the link joins at once" tick goes away.
- The person asking is told that the organiser also sees the name of their Google account.

**Zone from the destination.** The place search the app already uses gives the country. One zone in the country: taken and shown, "Times are for Prague". Several, as in Spain, Portugal or the USA: the organiser chooses. The zone of the phone is never used.

## 5. Old links and old pages

| Case | After the change |
|---|---|
| The one live shared walk | Goes on working |
| Old invitation links | End. They are for many people and cannot be made single-use. Today there are none; the check is repeated right before applying |
| Page still open from version 127 or earlier | `open_trip_invite` finds nothing, `join_trip` answers "Open the link again to update the app", `update_trip` ignores the tick, `new_trip_link` gives none. Nobody gets in without the organiser |
| New page, old database | Invitations are not offered |

Order: database first, then the page. If a trip with crews has appeared by then, crews and people stay; only links have to be made again, and the trip screen says so.

## 6. Tests

| Acceptance criteria | Where |
|---|---|
| 1, 3 words, name off by default | new `t87.js`, `t26`, `t27` |
| 2, 5 nothing private in either preview | new `invites.mjs`: the full answer is compared, not single fields |
| 4 copy is independent | `t26`. The part about creators waits for creator content (decision D) and blocks paid creator content until then |
| 6, 7 request only, organiser only | `invites.mjs`, `access.mjs`: stranger, member, captain, organiser, other trip, child |
| 8 reuse, forwarding, two at once, turning off one and all, second invitation after a no | `invites.mjs` |
| 9 end, summer and winter time, New Zealand, Los Angeles, new dates, no dates, deleted trip, crew gone | `invites.mjs` |
| 10 guests read a walk, account for the rest | `t26`, `access.mjs` |
| 11, 12 same answer for every wrong token, counting, pause, right tokens not counted, another address not blocked, deletion after a day | `invites.mjs` |
| 13 nothing live | Git and the list of migrations |
| Old pages | `t87.js`: old calls against the new database |

Joining also happens inside `t35`, `t37`, `t39`, `t41`, `t46`, `t72`, `t76`, `t77`, `t78`, `t79`: they change with it. PGlite has one connection, so "two at once" is also tried on a real PostgreSQL. Not possible here: a real iPhone and the real gateway.

## 7. Page for creators: exact changes

**Where it is:** since the search work of 30 December `creators/index.html` is in this branch, `feature/backend-ai-modularisation-plan`, as the owner asked. Pull request #4 keeps the version before it and was not touched. So merging *this* branch into `main` would also put the page on the site.

The first round of changes:

| Line | Now | Then |
|---|---|---|
| 126 | Any Walks chooses pieces that fit a tour or experience. | Any Walks curates content for each tour or experience, choosing pieces that fit the place and the story. |
| 146 | You will read the terms before anything of yours is published. | You’ll be shown the creator terms and asked to agree before any of your content is published or used in a paid experience. |
| 170 | What would you tell people there? | What story or detail would you like to share there? |
| 170 | In which language or dialect? | In which language or dialect could you create the content? |
| 170 | How can we reach you? | How can we contact you? |
| 167 | `data-form` | `data-form` and `data-privacy`. The button appears only with **both** as https addresses |
| 180 | "Four short questions:" | The same, and beside the button the approved privacy note word for word, with "Privacy Notice" as a link |

The note stays hidden without a form, so the six months are not promised before anybody can keep them. The sentences about no guaranteed income and the example that does not exist stay. `t86.js`: the approved sentences word for word, no button with only one address, the note and its link.

**Tried on a local copy:** a phone that still has version 123, after the site has 127 and the page.

| Connection | First visit to `/creators/` | Later |
|---|---|---|
| Normal | The page | Right |
| Page takes longer than 4 seconds | **The broken app with the `dayPlan` error** | Right after opening it again, by then the phone has 127 |

The old service worker on the phone answers that first visit, so nothing on the site can prevent it. Therefore: 127 first, some days pause, then the page. A phone that has not opened the app in those days can still meet it once.

**Done, 30 December:** the changes of the table, and by the later review: the first screen says that Any Walks *is building* a way to publish, the line under the button adds "Publishing", and the heading is "How it will work", because "How it works" sounded as if it did already.

### Search

| What | How it is |
|---|---|
| Title | Become a Local Travel Guide Creator \| Any Walks |
| Description | Any Walks is building a way for people to publish place-based stories and local knowledge for city walking tours. See how creators will take part. |
| Themes | local travel guide creator; travel content creators; local tour guides; city walking tour creators; local stories, languages and dialects. Chosen from the brief and a look at what similar programmes call themselves. **No figures for how often people search**: there was no tool for that |
| First heading | Since [Q11](QUESTIONS.md#q11-remarks-on-the-hidden-site): "For people who know a place well". Before: "Become a local travel guide creator". The old one, "Put your stories where they happened", stands under it |
| New part | "For people who know a place by heart": travel content creators, local tour guides, city walking tour creators, locals with a story. It describes people and sets no conditions |
| Royalties | The qualified sentences of the review of 30 December, word for word: "you may earn royalties under the creator terms". Step 3 follows them: "If a paid one uses yours, you may earn a royalty". Heading "How earnings will work". **Open since then:** the owner now counts each hearing of a fragment, not a paid tour: question I in [Q3](QUESTIONS.md#q3-family-audio-and-credits). The text stays until that is answered |
| Button without a form | "See what we'll ask", and "Applications are not open yet" under it. With form and Privacy Notice it becomes "Become a creator" by itself |
| Shared links | Open Graph and Twitter texts, picture `creators/share.jpg` (1200 × 630, 84 KB), drawn from the page |
| Data for search engines (JSON-LD) | None. Nothing that Google shows fits: no company details, no reviews, no events; its FAQ display ended in May 2026 |
| Search engines | `noindex` until launch. Address lines wait in a comment with `PRODUCTION-ADDRESS` |
| `robots.txt` | None, so everything may be read. On `yuraka1.github.io` it could only lie at the top of that address, outside this repository. Nothing to change; with an own domain: a short file that names the sitemap |
| `sitemap.xml` | None. One public page does not need it; with an own domain: the start page and `/creators/` |
| Links to the page | None yet, on purpose. *Suggested at launch:* "Become a creator" on the sign-in screen and in the menu. That changes the app, so it needs a yes |
| Speed, Lighthouse on a local copy | Phone and computer: 100 for speed, accessibility, good practice and search with the launch lines in; largest part after 0.6 s and 0.2 s, nothing jumps, 95 KB in all. While it is hidden, search gets 60, only because of `noindex`. Real visitors are not measured |

`tests/t86.js` (56 checks) refuses a page that may be found but has no form, no Privacy Notice, no address or different addresses.

**Newer than this section, and the one that counts:** [CREATOR_LAUNCH.md](CREATOR_LAUNCH.md), with the changed words about earnings, the form, the draft of the notice and the state of each condition.

**Before launch, in this order:** the address confirmed; 127 live (since 30 December; new visit checked in Chrome, an iPhone not yet) and some days of pause; Privacy Notice written and at a public address; form; all four lines of the note at the top of the page (form, Privacy Notice, address, `noindex` away); test answer arrives; phone and computer; approval.

**Form in Google:** exactly four questions, no files. "Collect email addresses" off, "Limit to 1 response" off, because both ask for a Google account. Nobody else has access to the answers. Deleting after six months covers the form, a linked sheet and e-mail notices.

## 8. Conflicts and risks

1. **The app has no Privacy Notice at all**, although it keeps accounts, walks, tickets and, for meetings, positions. The form needs one; the app does too before a wider public. The text and the name of the person responsible are for the owner, checked by somebody who knows the law.
2. **The wording must not imply that creator publishing already exists.** Replace "Any Walks lets people … publish" with **"Any Walks is building a way for people to publish place-based stories and local knowledge."** This is a description of the intended product, not a claim that publishing is available today. Keep the creator application CTA unavailable until the approved launch conditions in section 7 are met. The existing product answer approves the creator-page direction, not a false present-tense capability claim.
3. **Where the address of a sender comes from.** Supabase's own example takes the first value of `x-forwarded-for`. Whether its gateway replaces a value sent by the caller is not in the documents. Until that has been tried on the real gateway, C stays switched off. If the value can be faked: no block by address, only totals and the block per account, and the rest is written down as a risk before invitations are opened to a wide public.
4. **People behind one address**, such as a hotel, share the limit. Only wrong tokens count, the number can be changed.
5. **Deleting the account of a captain deletes the whole crew**, also for the others in it. That is so today. Suggested: step A hands the crew on, by the answer to point G.
6. **Any person in a crew can speak for it today** (votes, places, guides). Only inviting becomes stricter.
7. **An unused link that is passed on** shows title, dates and city to whoever signs in first. That is the approved rule; turning it off or saying no is the remedy.
8. **Pull request #4 has no fix for the service worker** in its own branch. It must go in after 127, not before.

## 9. Steps, each one reviewed and stopped after

**May start now:** steps 1 and 5, in the branch only. Step 1 is limited to the approved creator-page copy, the two-HTTPS-address gate and automated tests; it does not authorise enabling a live form, publishing the page or deploying version 127. Step 5 may update documentation to reflect approved decisions and clearly mark what is not built, applied or live.

**Blocked pending product answers F and G:** step 2 (migrations A and B and their database tests). Do not start schema or database implementation before F and G are recorded and reviewed.

**Blocked by step 2:** step 3 (screens and integration tests), until the approved database model and RPC contracts exist.

**Also blocked pending F and G and the gateway trust check:** step 4 (migration C). It may be investigated and test-designed, but no database migration should be implemented or applied yet. If the real gateway cannot provide a trustworthy client address, keep address-based blocking disabled and use only the approved fallback.

Each step remains branch-only and must be reviewed before the next begins. Live steps are separate and each needs explicit owner approval.

Live steps are separate and each needs a yes of the owner.

Files: `supabase/migrations/` (3 new), `assets/js/services/cloud.js`, `index.html`, `assets/css/screens.css`, `trips.css`, `sw.js` and version numbers, the tests above, `creators/index.html`.

## 10. Needs a decision

Product: F to I are answered in [QUESTIONS.md](QUESTIONS.md#answers-f-to-i). Owner: a test project for checking the address header; apply migrations; form, Privacy Notice and who is named in it; publish the page.

## 11. Product review of this revised plan

30 December 2026. **Approved with the corrections in this section and in section 8.2.** The plan correctly carries forward answers A to E: organiser approval remains mandatory; invitation permissions are scoped to crew captain/delegates; trip deletion cancels pending invitations; declined invitations require a new token to retry; creator attribution and royalty provenance block creator monetisation; and destination IANA time zone, generic unavailable responses, private labels and migration/backward-compatibility tests are retained.

The plan is not approval to apply migrations, change production configuration, merge or deploy. Section 9 is the controlling sequence: only steps 1 and 5 may start now; database work is blocked until F and G are answered.


## 12. Longer-term product development: creator-led experiences

30 December 2026. Added from the owner's product direction. **Strategic roadmap only: none of the capabilities below is represented as built, available, priced or approved for implementation.** They must not delay the current Q1/Q2 work or the family-audio proposal.

The long-term direction is to make Any Walks a marketplace for creator-led travel experiences, with three complementary formats:

### 12.1 Audio experiences

- A family shares one family credit balance.
- Each family member independently chooses and listens to their own content, including different fragments at the same attraction.
- Children can choose child-oriented content; adults can choose their own creators and stories.
- Playback is individual on each phone. No group playback synchronisation.
- Consumption and charging are attributed to the individual listener; the shared family wallet is debited according to the approved charging rules.
- Creator attribution must remain attached to the specific content and qualifying use.

The confirmed audio rules and the unresolved billing questions are documented in [AUDIO_AND_CREDITS.md](AUDIO_AND_CREDITS.md) and [QUESTIONS.md](QUESTIONS.md#q3-family-audio-and-credits).

### 12.2 Location-aware augmented reality (future capability)

AR should complement the creator's narration by helping a visitor see the exact feature being discussed, rather than acting as a separate collection of decorative effects.

Possible experience:
- A visitor listens to an audio fragment about a building or landmark.
- At the relevant moment, the app invites the visitor to point the phone's camera at the real place.
- The screen highlights the relevant architectural detail or object with a frame or overlay.
- Further layers may show labels, pointers, archival imagery, reconstructions or 3D content.

Potential content relationship:

`Location → Attraction → Feature → Audio Fragment → Visual Asset / AR Scene`

A future content model should be able to associate a fragment with one or more specific features and timed visual cues. Candidate technical approaches include geospatial anchors, image recognition and platform AR capabilities. The implementation approach, supported devices, authoring workflow and accuracy requirements remain open. Do not add AR tables or platform dependencies as part of the current audio work; preserve extensibility and propose the smallest compatible model when AR is prioritised.

### 12.3 Live creator-led tours

Creators may also offer experiences they personally lead in the real world. A customer discovers a specific creator, chooses a live experience and books a place on a scheduled guided tour. At the agreed date and time, Any Walks helps booked participants reach the meeting point; the creator meets the group and personally leads them along the route.

A future live experience listing may include:
- Creator / guide and profile.
- Route and meeting point.
- Date, start time, duration and destination time zone.
- Language and intended audience.
- Available places and group capacity.
- Price and booking conditions.
- Accessibility and other practical information.
- Status: draft, published, booking, confirmed, completed, cancelled.

The booking model will need to cover reservations, capacity, payment, cancellations, refunds, creator availability, participant communications and attendance/completion. Any Walks may help participants navigate to the meeting point, but must not imply that transport or escort services are included unless explicitly offered.

### 12.4 Following creators and time-limited access

Customers should be able to follow a creator they like and learn about new content and upcoming live tours.

The owner also described a time-limited subscription relationship with a particular guide, connected to arranging a personal, in-person guided experience at a chosen time. The exact commercial meaning is not yet settled. Keep these concepts distinct until decided:
- Following a creator for updates.
- A paid subscription for a defined period, if offered.
- Booking and paying for a specific live guided tour or time slot.

Do not assume that a subscription automatically includes a live tour, transport, unlimited content or any particular number of bookings. The entitlement, duration, pricing, cancellation and creator payout rules require explicit product decisions.

### 12.5 Creator marketplace and revenue opportunities

The creator profile can ultimately bring together:
- Audio fragments and stories.
- Location-aware AR experiences.
- Published routes and themed experiences.
- Scheduled live guided tours.
- Followers and, if approved, time-limited subscriptions.

Potential revenue streams include paid audio usage, premium AR content, live-tour bookings and creator subscriptions. These are opportunities, not approved prices, commission rates or payment terms. Creator ownership, licensing, usage attribution, refunds and royalty accounting must be designed for each format before monetisation is enabled.

### 12.6 Suggested sequencing

1. Complete and validate the agreed family audio and credit model.
2. Establish creator identity, content ownership, licensing, versioning and usage attribution before paid creator content.
3. Validate creator discovery and demand for live guided tours with a small, manually operated pilot before building a full marketplace booking system.
4. Design and test live-tour scheduling, capacity, booking, payment and cancellation flows.
5. Add AR as a separate product workstream, starting with a small number of accurately anchored features at a pilot attraction.
6. Consider paid creator subscriptions only after the value, entitlement and operational obligations are clearly defined.

This sequence is a recommendation, not a commitment to dates or implementation. Each workstream needs its own product brief, economics, risks, acceptance criteria and owner approval.

### 12.7 Guardrails

- Do not imply that live tours, AR, creator subscriptions or creator self-service publishing are currently available.
- Do not invent creator earnings, royalty rates, prices or guaranteed demand.
- Do not conflate following a creator with purchasing a live tour or a paid subscription.
- Do not make the family audio wallet automatically pay for live tours or subscriptions; those payment models need separate decisions.
- Keep the current audio model independent: different family members can choose different content at the same location without synchronised playback.
- Do not start implementation, migrations, deployment or production changes from this roadmap entry alone.
