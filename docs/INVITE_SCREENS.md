# Private invitations: the screens

Step 3 of [DESIGN_INVITES.md](DESIGN_INVITES.md), built on 1 January 2027 on top of the two migrations of step 2. **Not live, not published, not applied.** The migrations still wait for their review: [REVIEW_STEP2.md](REVIEW_STEP2.md).

Code: `later/invites.js`, styles `later/invites.css`. `cloud.js` lends it the connection and the small helpers of the trips, and calls it at four places: reading the trips, the card of a trip, the list, and the page of a link.

## Where it is now

In `later/`, outside the page: release 132 goes out without it. To bring it back when the database is approved: move the two files to `assets/js/features/` and into `assets/css/trips.css`, name the script in `index.html` before `app/run.js` and in `PARTS` of `sw.js`, run `scripts/build_dark.mjs`, raise the number. `cloud.js` finds it by itself. The tests put it into the page already today (`S.invites` in `tests/app-server.mjs`).

## What a person sees

| Who | Where | What |
|---|---|---|
| Organiser | My walks, the trip, Crews and invitations | First where the trip goes. One zone in the country: taken and said. Several: the organiser chooses; the clock of the phone is never used |
| Organiser, captain, allowed member | the same | "Invite someone": into my crew or as a new crew, for whom (only they see it), up to ten at once. What is shown before signing in has a tick for each: name of the trip, town, own name. Nothing is ticked at first |
| the same | after making | Each link with its own "Send". After "Done" it cannot be shown again, only turned off and replaced |
| the same | the list | Not used, asks, in, no, taken back, ended, turned off. "Turn off", and for the organiser "Turn off all" |
| Captain | the same | Who else of the crew may invite; what the captain before had allowed is confirmed again |
| Somebody with a link, not signed in | the link | "You’ve been invited to join a trip", and what was ticked. Signing in keeps the invitation |
| signed in | the link | Trip, town, days, who invites, what they will see, who reads the request. "Ask to join" |
| the one who asked | the link, My walks | Waiting, in, no, not in any more, not answered in time |
| anybody else | the link | One sentence for wrong, used, turned off and ended: "This invitation can’t be used" |

Nobody comes in without a yes of the organiser. The message beside a link says nothing that the page would not show without signing in.

## Sharing a walk

The same database also brings two things for "Share this walk": "Say who it is from" (off at first) and "Make a new link", which ends the one before. A walk that is shared and a trip one is invited to stay two things.

## An older database

`my_requests` and `open_invite` are not there, or are closed again by the [way back](RUNBOOK.md#invitations-steps-2-and-3): the page works as before, with the one link of a crew. So the page may go live before the database, but invitations need the database first. When the old way is gone for good, `openTripInvite` in `cloud.js`, `sendTripLink` and the tests t27, t35, t37, t39, t41, t46 on the older database can go.

## Tests

`tests/invites-page.mjs` (every state, several people, accessibility with `LW_AXE`), the part `invitation` of `tests/journeys.mjs`, `tests/t27.js` and `t27.js back` for the older database. The rules themselves: `tests/invites.mjs`, `access.mjs`, `race.mjs`.

## Open

- The [fresh review](INVITES_EVIDENCE.md). The [design for handing over a family](DESIGN_ACCOUNT_HANDOVER.md) is written and needs no change here.
- Counting wrong links (migration C) is only designed.
- A request that ran out still stands as "You asked to join" in the list of trips beside "Nobody answered in time", because `my_requests` does not say which trip it belongs to.
- Not seen on a real phone.
