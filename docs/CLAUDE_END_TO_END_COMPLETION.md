# Any Walks - End-to-End Functional Completion

Autonomous Engineering Brief for Claude

Repository: yuraka1/london-walks
Target branch: develop
Scope: Complete all core user journeys and functionality using deterministic mocks and stubs.
Payments: Explicitly excluded. No real payments, purchases, bookings or financial transactions.
Execution mode: Autonomous implementation, testing and verification within the boundaries below.

---

1. Mission

Complete the Any Walks application so that a family can use it from the first idea about a day out to the end of a walk and the next visit.

The application must feel like one coherent product, not a collection of separate features.

A user should be able to:

1. Discover an idea for a walk or a place to visit.
2. Choose a destination.
3. Explore places, attractions and stories.
4. Create a plan using the planning flow.
5. Refine and modify the plan.
6. Choose a guide, tour or themed experience.
7. Understand opening hours, estimated travel times, ticket information and the family budget.
8. Save, reopen and share a walk.
9. Invite family or friends to a trip using the appropriate permissions.
10. Start the walk.
11. Follow the route with clear next steps and useful contextual information.
12. Read or listen to stories at individual locations.
13. Allow children to participate through their own roles and devices.
14. Finish the walk and reuse or adapt the experience.

The objective is not merely to make every screen accessible. The objective is to make every important journey work from beginning to end.

Work autonomously. Do not stop after producing a gap analysis or implementation plan. Continue through implementation, testing, fixing and regression verification until the Definition of Done is met, unless a stop condition in this brief applies.

2. Non-negotiable boundaries

2.1 Payments and money

There must be no real payment functionality in this scope.

Do not implement or activate:

* Payment providers or payment SDKs.
* Checkout or payment authorisation.
* Subscriptions or recurring billing.
* Real credit purchases or deductions.
* Creator payouts, royalties or commissions.
* Webhooks for financial transactions.
* Real ticket purchases or booking transactions.

Where a future payment action needs to appear in the UI, either:

* Show a clearly labelled demo state: Demo only - no payment will be taken.
* Or show Coming later and keep the action disabled.

Do not make a demo button look like a successful real purchase.

Mock balances, demo credits and sample income may be used only where needed to demonstrate a flow. They must be clearly identified as demo data and must not trigger real financial operations.

2.2 External services

Use deterministic local mocks or stubs for:

* AI planning and recommendations.
* Maps and route calculations.
* Opening hours and availability.
* Ticket information and prices.
* Guide and tour catalogues.
* Audio and story delivery.
* Sharing and invitations where a real external operation is not required.
* Any other service that would otherwise create a real-world transaction or dependency.

Do not call live AI models during automated tests.

Every mock must have a clear interface so that a real provider can be connected later without rewriting the application.

2.3 Production protection

* Work only on develop.
* Do not merge into main.
* Do not deploy or publish.
* Do not create a production release or tag.
* Do not change production databases, credentials, secrets, authentication settings or hosting configuration.
* Do not perform destructive Git operations, rewrite history or force-push.
* Do not change live feature flags.
* Do not introduce real external transactions.
* Do not change approved product behaviour without asking.

The existing rule remains: legacy_manual_ai is OFF by default for everybody and admin-only when explicitly enabled.

3. First step: understand the current application

Before editing code:

1. Read docs/QUESTIONS.md, especially the Whose turn it is section.
2. Follow the repository handover protocol. If it is not Claude’s turn, do not modify the repository.
3. Read docs/CLAUDE_IMPLEMENTATION_PROMPT.md.
4. Read the current product and engineering documentation, including:
    * docs/STATUS.md
    * docs/HOME.md
    * docs/ROADMAP.md
    * docs/GUIDE_DISCOVERY.md
    * docs/CHILD_LINKS.md
    * docs/AUDIO_STEPS_0_1.md
    * docs/AI_TASKS.md
    * docs/GUEST_FIRST_PLANNING.md
    * docs/PLAN_Q1_Q2.md
    * docs/DESIGN_INVITES.md
    * Relevant release and trial documentation.
5. Inspect the actual current code, not just the documents.
6. Check the current branch, worktree, recent commits and existing tests.
7. Identify what is implemented, partially implemented, missing, broken or only described in documentation.

Do not assume that a feature is complete because a document says it was implemented.

Do not assume that a feature is missing because an older document says it was not implemented. Verify the current code.

Produce a short initial gap analysis, then continue working.

4. Required end-to-end journeys

Flow A - Discovery and inspiration

A family should be able to find an idea without already knowing exactly what they want.

Verify:

* Discover screen has a clear purpose.
* Destinations and suggested experiences are understandable.
* Users can explore places and themed ideas.
* Each item has a meaningful next action.
* The user can move from inspiration into planning without losing context.
* Empty, loading and error states are handled.
* No dead-end cards or buttons exist.

Acceptance criteria:

* A user can start from an idea and reach a destination or planning flow in no more than two meaningful actions.
* Every suggested item opens the correct detail or next step.
* The user can return without losing their previous context.

Flow B - Destination and place discovery

Verify:

* Destination selection.
* Place details.
* Attractions and points of interest.
* Stories associated with places.
* Relevant photos and descriptions.
* Place selection and removal.
* Navigation from a place into planning.

Acceptance criteria:

* A place can be selected and added to a plan.
* A user can understand why the place is included.
* The application never presents mock opening hours, prices or ratings as verified live facts.

Flow C - Planning and Smart Form

Verify the complete planning flow:

* Destination.
* Date or intended day.
* Available time.
* Family composition.
* Interests.
* Preferred pace.
* Selected places.
* Budget preferences where relevant.
* Other existing planning inputs.

The AI planner must use a deterministic mock service.

The mock should return realistic, structured and repeatable responses for the same input.

Test:

* Valid input.
* Missing optional input.
* Invalid input.
* Empty response.
* Simulated timeout.
* Simulated service error.
* Retry.
* Editing the request.
* Re-running the plan.

Acceptance criteria:

* A user can complete planning without a live AI service.
* The resulting plan is usable, not merely a text response.
* The user can modify the result.
* Errors do not destroy previously entered information.

Flow D - Plan refinement

Verify that users can:

* Add a place.
* Remove a place.
* Change the order.
* Replace a place.
* Adjust time spent at a location.
* Change the overall pace.
* Recalculate the plan.
* Undo or recover from an accidental change where appropriate.

Acceptance criteria:

* Changes are reflected consistently across the plan.
* The user can distinguish saved changes from unsaved changes.
* No operation silently loses the rest of the plan.

Flow E - Guides, tours and themed experiences

Verify:

* Guide discovery.
* Guide profiles.
* Tour details.
* Themed collections and series.
* Recommendations.
* Selection and addition to a walk.
* Preview of content.
* Empty and unavailable states.

Use mock catalogue data.

Do not invent real creator endorsements, ratings, prices or availability.

Acceptance criteria:

* A user can discover a guide or tour, understand what it contains and add it to a plan.
* The user can return to the original plan.
* Demo content is clearly distinguishable from published real content.

Flow F - Opening hours, tickets and budget

Verify:

* Opening-hours display.
* Time conflicts.
* Estimated time at each place.
* Ticket information.
* Family ticket scenarios.
* City pass and savings calculations where already supported.
* Budget summaries.
* Warnings when a plan is not feasible.

Use clearly labelled mock data.

Do not perform ticket purchases or reservations.

Important: the application must not present straight-line distance calculations as actual pedestrian navigation. If the current route calculation is an estimate, label it clearly as an estimate.

Acceptance criteria:

* The family can understand the expected structure of the day.
* Conflicts and assumptions are visible.
* Demo prices and hours are clearly labelled.
* The user can continue without making a purchase.

Flow G - Save, reopen and share

Verify:

* Saving a walk.
* Viewing saved walks.
* Reopening a walk.
* Editing a saved walk.
* Copying a shared walk.
* Handling unavailable or expired links.
* Context preservation after authentication where applicable.

Keep the distinction between:

Share walk

* Public, read-only inspiration.
* No private trip details.
* Recipient can make an independent copy.
* Creator attribution and applicable licence provenance must remain intact.

Invite to trip

* Private invitation.
* Authentication required to request membership.
* Organiser approval always required.
* Individual invitation tokens, with the agreed revocation and expiry rules.

Do not simplify these into one generic sharing feature.

Acceptance criteria:

* A shared walk never exposes private trip information.
* A copied walk is independent from its original itinerary.
* An invitation never grants membership without approval.
* Existing approved privacy and token rules remain intact.

Flow H - Start a walk

Verify the transition from planning to an active walk.

The user should be able to:

* Review the final itinerary.
* Understand the planned sequence.
* Start the walk.
* See the first location.
* Understand what to do next.
* Return to the plan if needed.

Acceptance criteria:

* Starting a walk does not create a duplicate or lose the saved plan.
* The active walk is clearly distinguished from a draft.
* The user can resume the active walk after leaving and reopening the app.

Flow I - On-route companion

This is a key product experience.

The active walk should become a useful companion, not another itinerary list.

The screen must make the following clear:

* Where the family is in the itinerary, using available information.
* Current or selected stop.
* What is next.
* Why the next stop matters.
* Estimated time to the next stop, clearly labelled if approximate.
* Expected time at the location.
* Relevant story or guide content.
* What to do when a stop is complete.
* How to skip or return to a stop.
* How to access the full itinerary.

The most important action should be immediately visible.

Acceptance criteria:

* The user can understand the next action without searching through menus.
* Current and next stops are obvious.
* The user can complete or skip a stop.
* Progress remains consistent after reopening the app.
* No unsupported claim of real-time GPS or turn-by-turn navigation is made.

Flow J - Stories and audio

Verify:

* Story discovery.
* Story detail.
* Age restrictions.
* Content availability.
* Audio playback using a mock or local test source.
* Play, pause, resume and completion states.
* Loading and playback errors.
* Repeated listening.
* Progress and completion.

Preserve the approved family audio model:

* The family shares a family credit wallet in the future product model.
* Each family member independently chooses and listens to their own content.
* No group playback synchronisation is required.
* No real credits are charged in this implementation.
* Demo balances and demo usage must be clearly labelled.

Do not implement real payment or credit deductions.

Acceptance criteria:

* Audio can be demonstrated without a live paid service.
* A child can choose suitable content independently.
* Playback errors are understandable.
* The same user and fragment do not produce duplicate demo completion events.

Flow K - Children and family roles

Verify the complete child experience:

* Parent creates a child profile or link.
* Age group is handled correctly.
* Child opens the link.
* Child sees the appropriate upcoming family walks.
* Child can submit an idea.
* Adult can review the idea.
* Adult remains responsible for editing the walk.
* Parent can revoke access.
* Revocation prevents further access.
* Child sees only permitted content.

Preserve the approved age-rating rule:

* Authors may propose an age rating.
* A named authorised Any Walks reviewer must confirm it before publication.
* Unrated or unconfirmed content must not be shown through child links.
* Content must respect the confirmed age rating.

Acceptance criteria:

* Children cannot edit the adult itinerary.
* A child cannot access another family’s information.
* Revoked links stop working.
* Age restrictions are enforced by the actual access logic, not only by hiding UI elements.
* No child data is exposed through public sharing.

Flow L - Finish and reuse

Verify:

* Completing a walk.
* Viewing completed stops.
* Viewing the final walk summary.
* Returning to saved walks.
* Reusing a previous itinerary.
* Creating a new walk based on an old one.

Acceptance criteria:

* Completing a walk does not delete it.
* The user can start a new walk without confusing it with the previous one.
* Reuse creates an independent editable itinerary where required.

5. Navigation and usability requirements

Important functionality must be reachable within one or two meaningful taps from the appropriate context.

Do not interpret this as a requirement to put every feature on the home screen.

Use a clear information hierarchy.

Recommended product structure:

* Explore - ideas, destinations, places and guides.
* Plan - create and refine a day.
* My walks - saved and completed walks.

When a walk is active, the active-walk experience should take priority, with clear access to:

* Now.
* Next.
* Full itinerary.
* Stories and audio.
* Progress and completion.

Verify the complete navigation graph.

For every screen, ask:

1. What is the user’s likely goal here?
2. What is the primary action?
3. Is the primary action obvious?
4. Can the user get to the next important step in one or two actions?
5. Can the user return without losing context?
6. Is there a dead end?
7. Is the same function duplicated under confusing names?
8. Does the screen work on a small phone?

Do not add navigation items simply because a feature exists.

Avoid unnecessary menus, duplicate buttons and hidden primary actions.

6. Mock architecture

Mocks must be deterministic, reusable and replaceable.

Create or improve service interfaces for the following areas:

Service	Mock behaviour
AI planning	Structured plan responses
AI refinement	Predictable plan modifications
Maps	Mock place coordinates and route estimates
Opening hours	Sample schedules and conflict scenarios
Tickets	Demo ticket information and family options
Budget	Deterministic calculations
Guides	Demo catalogue
Stories	Demo story content and age ratings
Audio	Local or deterministic playback simulation
Sharing	Predictable link and preview behaviour
Invitations	Mock invitation lifecycle where needed
Child links	Testable child access and permissions

Requirements:

* Keep service interfaces separate from UI components.
* Use consistent data structures.
* Provide predictable fixtures.
* Support success, empty, loading and error states.
* Make it easy to switch from a mock provider to a future real provider.
* Avoid embedding mock data directly into multiple unrelated screens.
* Do not make automated tests dependent on network access.

7. Autonomous working method

Claude is expected to operate independently within this brief.

Use the following loop for each feature or journey:

Inspect -> Reproduce -> Identify gap -> Implement -> Test -> Fix -> Retest -> Document.

Do not stop after identifying a problem.

Do not ask the owner to approve routine technical decisions such as:

* Component structure.
* Naming of internal functions.
* Refactoring needed to support an approved flow.
* Adding tests.
* Improving error handling.
* Making existing UI consistent.
* Adding deterministic mock fixtures.
* Fixing broken navigation.
* Fixing responsive layout issues.
* Improving accessibility within the existing product direction.

Make sensible engineering decisions and record important ones in the relevant documentation.

Do not wait for the owner after every small implementation step.

7.1 When to ask the owner

Stop and ask only when:

* Two approved product requirements conflict.
* A change would materially alter the user experience or business model.
* A technical decision requires choosing between materially different product behaviours.
* A production database, live configuration, credentials or external service would need to change.
* A real payment, booking or purchase would be required.
* A security or privacy risk cannot be resolved within the approved scope.
* The repository turn-taking protocol requires the owner to act.
* A task cannot safely proceed without a decision that is outside the approved scope.

When asking, provide:

1. The exact issue.
2. Why it blocks progress.
3. The realistic options.
4. Your recommended option.
5. What can continue independently.

Do not ask vague questions such as “What should I do next?”

8. How to test the application

Testing must cover both individual components and complete user journeys.

8.1 Automated tests

Inspect the existing test setup and extend it rather than creating a parallel testing system.

Run:

* Existing unit tests.
* Service and integration tests.
* Navigation tests.
* Feature-specific regression tests.
* End-to-end tests where supported.
* Build and static checks.
* Accessibility checks where available.

Add tests for every new behaviour.

8.2 End-to-end scenario tests

Create repeatable scenarios using mock data.

At minimum, test these journeys:

Scenario 1 - Family plans a day

1. Open the application.
2. Discover an idea.
3. Select a destination.
4. Create a plan.
5. Review places.
6. Refine the plan.
7. Review hours and estimated budget.
8. Save the walk.
9. Reopen it.
10. Start the walk.

Expected result: a complete, usable saved itinerary that can become an active walk.

Scenario 2 - Family uses the active walk

1. Open a saved walk.
2. Start it.
3. View the current stop.
4. Open the next stop.
5. Read a story.
6. Play demo audio.
7. Mark the stop complete.
8. Skip a stop.
9. Resume the walk after reopening the application.

Expected result: consistent progress and a clear next action.

Scenario 3 - Child participates

1. Parent creates a child link.
2. Child opens the link.
3. Child views permitted walks.
4. Child submits an idea.
5. Parent reviews it.
6. Parent revokes the link.
7. Child tries to open it again.

Expected result: the child can participate within the approved permissions, and revoked access is denied.

Scenario 4 - Sharing

1. Create a walk.
2. Share it publicly.
3. Open the link as a guest.
4. Check that private information is absent.
5. Copy the walk.
6. Verify that the copy is independent.

Expected result: public discovery without private data exposure.

Scenario 5 - Private invitation

1. Create a trip invitation.
2. Open it without authentication.
3. Check the limited preview.
4. Sign in.
5. Request to join.
6. Verify pending status.
7. Approve as organiser.
8. Verify access after approval.
9. Test revocation and expiry.

Expected result: no access to private trip data before approval.

Scenario 6 - Errors and recovery

Test:

* AI mock failure.
* Empty search results.
* Missing place data.
* Audio failure.
* Expired invitation.
* Revoked child link.
* Offline or unavailable service.
* Invalid user input.
* Refresh during planning.
* Leaving and reopening an active walk.

Expected result: clear error messages, no silent data loss and a reliable recovery path.

8.3 Manual device verification

Where a real device is available, test:

* Small phone viewport.
* Normal phone viewport.
* Portrait and landscape where supported.
* Touch targets.
* Scrolling.
* Keyboard behaviour.
* Modal and bottom-sheet behaviour.
* Dark appearance.
* Text wrapping.
* Audio controls.
* Child link opening and QR flow.
* Browser refresh and return navigation.

If a real iPhone is not available, do not claim that iPhone verification has passed.

Record the limitation and provide a precise manual checklist for the owner.

8.4 Test quality

Do not report a test as passed simply because a command completed.

For every test group, record:

* Exact command.
* Result.
* Number of tests passed and failed where available.
* Known limitations.
* Whether the test uses mocks or a real service.
* Any skipped checks and why.

Never hide failing tests by deleting them, weakening assertions or silently skipping them.

9. UX quality checks

For each screen, check:

* Clear screen title and purpose.
* One obvious primary action.
* Understandable secondary actions.
* Consistent labels.
* No misleading button text.
* No dead buttons.
* No accidental duplicate actions.
* Correct back navigation.
* Loading state.
* Empty state.
* Error state.
* Success feedback.
* Data persistence.
* Small-screen layout.
* Accessibility and readable contrast.
* Appropriate child-facing language where relevant.

Keep the experience simple. Do not introduce unnecessary settings or navigation layers.

10. Data, privacy and security

Preserve existing security and privacy requirements.

Verify:

* User data isolation.
* Family and child permissions.
* Private trip access.
* Shared walk privacy.
* Invitation token rules.
* Revocation behaviour.
* Expiry behaviour.
* Age-rating enforcement.
* No exposure of secrets or personal information.
* No access granted merely by hiding a UI element.

Use test data only.

Do not use real family information in public test fixtures or documentation.

Do not weaken authentication or permissions to make a test pass.

Do not make production schema changes.

11. Implementation sequence

Work in logical stages. The sequence may be adjusted based on actual dependencies, but all required journeys must be covered.

Stage 1 - Repository and architecture audit

* Confirm current state.
* Map all screens and services.
* Identify incomplete journeys.
* Identify broken navigation.
* Identify missing mocks.
* Identify existing tests and gaps.

Stage 2 - Core navigation and discovery

* Complete Explore.
* Complete destination and place discovery.
* Ensure transitions into planning work.

Stage 3 - Planning

* Complete Smart Form.
* Complete deterministic AI planning.
* Complete refinement and plan persistence.

Stage 4 - Guides and content

* Complete guide and tour discovery.
* Complete story selection.
* Complete age-aware content access.

Stage 5 - Practical planning information

* Complete mock opening hours.
* Complete ticket information.
* Complete budget and savings calculations.
* Clearly label estimates and demo data.

Stage 6 - Saved walks and sharing

* Complete saving and reopening.
* Verify public sharing.
* Verify private invitation rules.
* Verify guest and authenticated behaviour.

Stage 7 - Active walk

* Complete start flow.
* Complete Now / Next experience.
* Complete stop progress and recovery.
* Complete story and audio integration.

Stage 8 - Family and child participation

* Complete parent and child journeys.
* Verify access restrictions.
* Verify age-rating enforcement.
* Verify revocation.

Stage 9 - End-to-end verification

* Run all automated tests.
* Run all scenario tests.
* Fix regressions.
* Repeat the full test suite.
* Perform available device checks.
* Update documentation.

Do not declare the work complete while a core journey remains broken.

12. Definition of Done

The work is complete only when all the following are true:

* All 12 journeys in this brief have been reviewed against the actual code.
* All core journeys work end-to-end using mocks.
* Important functions are reachable within one or two meaningful actions from the appropriate context.
* No core screen contains a dead primary action.
* Planning can be created, refined, saved, reopened and started.
* Active walks can be resumed.
* Now / Next is clear and functional.
* Guide and story flows work.
* Audio can be demonstrated without paid external services.
* Child participation works within approved permissions.
* Sharing and invitation behaviours remain distinct.
* Privacy and age restrictions are enforced.
* No payment or real transaction functionality has been introduced.
* Error and recovery states work.
* Automated tests pass.
* Existing regression tests pass.
* Build and static checks pass.
* Documentation reflects the actual implementation.
* Known limitations are explicitly documented.
* No production changes, deployment or merge have occurred.

If any criterion cannot be completed, report it as an open item. Do not mark it as done.

13. Documentation and reporting

Keep documentation aligned with the implementation.

Update relevant existing documents rather than creating unnecessary duplicates.

Add or update:

* Feature status.
* Architecture and mock-provider descriptions.
* User journey descriptions.
* Test instructions.
* Known limitations.
* Manual device verification checklist.
* Implementation decisions.

At the end of each meaningful stage, provide a concise report.

Final report must contain:

A. Summary

What has been completed.

B. Journey status

A table listing each journey, status and evidence.

C. Changed files

List the important changed files and why.

D. Tests

Exact commands and actual results.

E. Manual checks

What was tested on a real device and what was not.

F. Remaining gaps

Anything incomplete, uncertain or blocked.

G. Risks

Technical, privacy, security and UX risks.

H. Future integration seams

Where real AI, maps, tickets, audio and payments could be connected later.

I. Git status

Branch, commits and confirmation that no merge or deployment occurred.

14. Final operating instruction

Claude, you are responsible for completing the engineering work within this approved scope.

Do not treat this brief as a request to write another plan and wait.

Investigate the repository, identify gaps, implement the missing functionality, test the journeys, fix failures, repeat regression checks and update documentation.

Work autonomously on technical implementation.

Do not ask the owner to make routine engineering decisions.

Do not change approved product behaviour.

Do not introduce payments, real purchases or real bookings.

Do not merge, deploy or publish.

If a genuine product decision or safety boundary blocks progress, explain the issue and ask one precise question. Continue all independent work while that question is pending.

The required outcome is a coherent, demonstrable, fully navigable family-walk experience using mocks - not a collection of partially completed screens.
