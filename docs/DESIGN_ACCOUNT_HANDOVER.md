# Design R: a family is handed over before an account goes

2 January 2027, by Claude. **Only a design. Nothing of it is built, no file of the database is changed.** The direction is [answer R](QUESTIONS.md#answers-q-and-r): the person who leaves chooses who takes over, that person has to accept, and nothing is given to anybody by itself.

What this rests on was tried out, not read: `tests/account-delete.mjs`, 14 checks. The links from tables to accounts were also read in the live database (reading only, 2 January): they are the same as in the files, without the invitations.

## 1. What happens today

The app has no button to delete an account. By hand in Supabase this happens:

| Who | Today |
|---|---|
| Founded a family, or sent a family invitation, or gave a right on a walk, or stands in `route_versions` | Refused by one of the four `RESTRICT` links |
| Founder, after those four are changed by hand | The account goes. **Every family walk this person made is deleted for the whole family, with its stops. Every trip the person started is deleted for all crews. The family has no owner, and nobody can become one** |
| Admin who founded nothing | **Goes at once today, and takes the same walks and trips along** |
| Somebody the owner took out of the family first | The walks stay: `remove_family_member` gives them to the owner |

So the four refusing links are not the main problem. Taking them away, or changing `created_by` and nothing else, would turn a refusal into lost walks. **They must be the last thing that changes, not the first.**

## 2. Words

- **Handover:** the role of the owner of one family goes to another person. Both keep their accounts. It can be handed back.
- **Deletion:** the account goes. It cannot be taken back.

They are two steps. A handover is useful alone, and the risky step stays small: when the deletion begins, the family already has its new owner.

## 3. Who may take over

All of these, asked by the database when the handover is offered **and again** when it is accepted:

1. is in this family, and is not the one who leaves;
2. has the role `admin` there;
3. is `member` in no family: the same rule as for captains, `trip_grown_up` ([J, O](DESIGN_INVITES.md#8-conflicts-with-the-decisions-and-resolutions));
4. has a confirmed email address, and no deletion of their own under way.

The app does not know anybody's age and will not ask. `admin` is a role the owner gave by hand to somebody they see as a grown-up; that is the signal, and no proof. A grown-up who is only `member` is made `admin` by the owner first. Nobody fits: the page says so and names the two ways out, making somebody an admin or inviting one. Nobody else in the family at all: section 6.

## 4. How it goes

| | The one who leaves | The one who takes over |
|---|---|---|
| 1 | Family, "Hand over the family": a list of those who fit | |
| 2 | Sees what goes along: how many walks, trips, children with a link, open invitations. Chooses, confirms | |
| 3 | "… has not answered yet". May take it back | A card on the Family page: who asks, what comes with it, and that children's names and ideas are among it. "Take over" or "No" |
| 4 | Is `admin` now. Sees it in the same place | Is `owner` |
| 5 | Only then "Delete my account" is open for this family | |

It waits 14 days at most. One open offer for each family. The offer ends when the recipient leaves the family, stops being `admin`, or the owner takes it back. No message goes out by email; the card is enough in the first version, and a push where the phone has one.

## 5. What becomes of each record

**When the family is handed over** (one transaction): the two roles change; nothing else. `families.created_by` stays: it says who made the family and gives no right, all rights come from `family_members.role`.

**When the account is deleted** (one transaction, after the handover of every family the person owns):

| Record | Link now | What happens | Why |
|---|---|---|---|
| `routes.owner_id`, family walk | takes along | Goes to the owner of that family, as `remove_family_member` does it | Else the family loses it |
| `routes.owner_id`, own walk without a family | takes along | Deleted | It is theirs alone |
| `trips.created_by`, trip of a family | takes along | Goes to the owner of that family | Else every crew loses it |
| `trips.created_by`, trip without a family | takes along | Deleted, as today. The summary names these trips and how many others are in them | Decided: [point 7](DESIGN_INVITES.md#8-conflicts-with-the-decisions-and-resolutions). To give it to another crew is a question of its own |
| `families.created_by` | **refuses** | Column may be empty, link becomes `SET NULL` | Who made it is history, not a right |
| `family_invites.invited_by`, open | **refuses** | Invitation is deleted | It went out in the name of somebody who is gone |
| `family_invites.invited_by`, accepted or ended | **refuses** | `SET NULL`; the address of the invited person is emptied too, 30 days after it was used or ended, for all | The address has no use then |
| `route_access.granted_by` | **refuses** | `SET NULL` | The right was given to somebody else and stays |
| `route_versions.changed_by` | **refuses** | `SET NULL` | History of a walk that stays. Nothing writes or reads this table today |
| `walk_tickets.made_by` | takes along | Tickets for others (`crew`, `all`, walks of the family) with a day ahead: to the owner of the family. The rest is deleted | Without them the others stand at the door. **Question 2** |
| `trip_crews.created_by` | forgets | As migration A: the crew is called "Family" or "Crew" | Decided, P and Q. It is **not** given to the new owner: then the old name would stay |
| `trip_people`, captain | takes along | As migration A: the next one follows | |
| `trip_invites.created_by`, `trip_requests` | forgets, takes along | As migration B: shown name off, own requests gone | |
| `family_members` | takes along | Gone, after the walks are given away | The rule `guard_route_scope` allows a new owner of a walk only then |
| `family_ideas`, `route_suggestions`, votes, `meets`, `trip_away`, `saved_walks`, devices, `ai_runs`, `route_track_sessions`, `profiles` | take along | Deleted | Personal |
| `child_links.made_by` | forgets | The child's link goes on, the new owner runs it | The child belongs to the family, not to the account |
| `route_guides`, `trip_guides`, `trip_stops`, `trip_wishes`, `route_shares` `.…_by` | forget | As today | |
| `app_admins`, `age_reviewers` | take along | Refused while the person is the last one in the list | Else nobody could confirm an age |
| `guide_content.age_by`, `audio_fragments.age_by`, `guide_access.given_by`, `revoked_by` | no link | The number stays. It leads to nobody afterwards | Empty would hide confirmed stories. To be named in the Privacy Notice |
| Accounts of creators | – | Out of scope: money and contracts need their own rule | |

`tests/account-delete.mjs` fails as soon as a new link to an account appears, so none can be forgotten here.

## 6. When it is refused, and when things go wrong

| Case | What happens |
|---|---|
| Owner of a family with others in it, no handover accepted | Deletion refused. Says which family, and what to do |
| Owner, nobody else in the family | No handover is possible. The family, its walks and children go with the account, after a list of them and a word typed by hand. **Question 1** |
| Recipient says no, or 14 days pass | Nothing changed. Somebody else can be asked |
| Recipient leaves, or becomes `member`, between offer and "Take over" | Refused at "Take over"; the offer ends |
| Both tap at once: taken back and accepted | One wins. The other gets "This offer has ended" |
| Owner of several families | One handover each. Deletion opens when all are done |
| The recipient wants to delete their account too | Refused while an offer to them is open |
| Somebody deletes an owner by hand in Supabase | Refused by the new rule of section 7, as the four links do it today |
| Deletion stops half way | Cannot be: one transaction. Everything or nothing |
| The phone has lost the connection after "Delete" | The next question to the server is refused, and the app signs out |

## 7. In the database

New migration, later than the invitations, with a number above everything that is live.

- Table `family_handovers`: `id, family_id, from_user, to_user, state` (`open, accepted, declined, withdrawn, ended`), `asked_at, answered_at, ends_at`. Closed to everybody, one open row for a family. Both people `on delete set null`, the family `on delete cascade`.
- Functions, `security definer`, empty `search_path`, only for signed-in people: `who_can_take_over(family)`, `offer_family(family, person)`, `withdraw_family_offer(offer)`, `answer_family_offer(offer, yes)`, `my_family_offers()`, `account_summary()`, `delete_my_account(word)`.
- **A family always has one owner:** a check at the end of the transaction on `family_members`, like `trip_captain_is_there`. A family may have no owner only when it has nobody at all or is deleted itself. This takes the place of the protection the four links give today by accident.
- Only after that the four links become `SET NULL`.

**`delete_my_account`** deletes the row of `auth.users` itself, so that all of section 5 and the deletion are one transaction. The other way, a function of Supabase called from outside, would be two steps with a broken state between them. **To be tried on the test project first:** whether our role may do that there. If not, the order is: prepare and mark, delete from outside, and a clock that tries again.

It asks for a sign-in of the last ten minutes, and for the word.

### Together with the invitations

This is the contract that the review of migrations A and B needs.

| | |
|---|---|
| **`trips_of_account`** | **Stays as it is.** The design brings no new column that ties an account to a trip: `family_handovers` knows families, not trips. The test of every such column in `invites.mjs` would fail if that were wrong |
| **`trip_account_goes`** | **Stays as it is,** and gets nothing new: it stands before every deletion, and an error there keeps an account. Checks belong into `delete_my_account` and into the rule about owners |
| **Order of locks** | families by number, then trips by number, then crews, then people. `delete_my_account` takes the trips of `trips_of_account` **and** all trips of the families first, with the same kind of lock. When the trigger of A runs afterwards, it finds them locked by its own transaction. One function of B touches a family after a trip: `ask_to_join` with a family, where the new crew points to it. So the families are locked with `for no key update`, which lets such a pointer through, and a family that goes altogether (section 6) is deleted last. To be shown by `race.mjs` |
| **Trips of a family** | Get the new owner **before** the account is deleted. Then `trips.created_by` takes nothing along, and the account is out of that part of `trips_of_account` |
| **Trips without a family** | Go as today, through the cascade that A locks for |
| **Names of crews** | The trigger of A does its work, because `trip_crews.created_by` is not given on |
| **The organiser** | For a trip of a family it is whoever runs the family (`trip_can_run`). So open requests can be answered by the new owner at once, and no invitation has to be made again |

**So neither A nor B has to change for R**, and they can go live before R is built. What stays true until then: an account with a family cannot be deleted, and nobody may promise it.

## 8. What is written down about it

- `family_handovers`: who, to whom, when, what was answered. After the account is gone, its side is empty.
- One line for a deletion: day, how many families were handed over, how many walks and trips went on. No number of an account, no name, no address.
- Kept: 12 months, then deleted. **Question 3.** Nothing is written into logs.
- Names are also in the backups of Supabase until they run out, and on other phones until those open the app again. Both belong into the Privacy Notice.
- **For a lawyer:** whether records about the others in a family may stay as in section 5; how long; what a child's link means when the grown-up who made it is gone.

## 9. Way back

- Before anybody has used it: take the functions away, close the table, put the four links back to `RESTRICT`. The columns may be empty from then on; that does no harm.
- After a handover: it stays. The roles are right as they are, and the new owner can hand back.
- After a deletion: there is no way back. That is why the page asks for a word, and why the handover is a step of its own.
- The rule about owners stays also on the way back: without it, and with the old links gone, a family could lose its owner.
- If only something in the page is wrong: a switch `account_deletion`, off for everybody at first, hides both buttons.

## 10. Tests it needs

1. Every line of section 5: before and after, for a family with walks, trips, children, tickets, open and used invitations.
2. Who fits and who does not, at the offer and again at the answer; each case of section 6.
3. Everybody who must not: member, admin, stranger, guest, recipient of another family, twice the same answer.
4. `race.mjs`: accepted and taken back at once; recipient leaves while accepting; two owners of different families delete at once with a trip in common; deletion while somebody is invited, asks, is answered; no deadlock.
5. `invites.mjs` and `live-order.mjs` unchanged and green.
6. After a deletion the number and the name of the account are searched for in **every** table; allowed are only the columns without a link in section 5.
7. A raw deletion of an owner is refused.
8. Way back, and forth again.
9. The pages: both sides, small phone, no connection, words read by ChatGPT.
10. On the test project: a real account, a real sign-in, the same search afterwards.

## 11. Steps, when it is approved

1. Try on the test project whether our role may delete from `auth.users`. 2. Handover alone: table, functions, page, tests. Useful at once. 3. `delete_my_account`, rule about owners, the four links. 4. Privacy Notice with the lawyer's words. Each step is reviewed, each live step has its own yes.

## 12. Product questions

1. **The last person in a family deletes the account.** Suggestion: the family, its walks and the links of its children go too, after a list and a typed word.
2. **Tickets for the others.** Suggestion: those with a day ahead go to the new owner, all others are deleted. They can carry a name on the picture, so the one who leaves sees them in the list and may take each out.
3. **How long the record of a handover is kept.** Suggestion: 12 months, to be confirmed by the lawyer.
4. **Delete at once or after a wait?** Suggestion: at once. The step that could be regretted, giving the family away, comes before and can be taken back; a wait would keep the data longer and need a clock.
