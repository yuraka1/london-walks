# Requirements: guide discovery, recommendations and creator earnings

Given by the product owner on 31 December 2026. **The words below are theirs and are not changed.** What is built, what waits and why: [GUIDE_DISCOVERY.md](GUIDE_DISCOVERY.md) and [CREATOR_EARNINGS.md](CREATOR_EARNINGS.md).

A second message of the same day asks for the same with an order of work: finding guides first, then who owns what and who may see it, then the demo of earnings. It names a file `ANY_WALKS_GUIDE_CONTENT_AUDIO_RATINGS.md` that did not arrive; nothing here is taken from it.

---

**Any Walks - Guide Discovery, Recommendations & Creator Earnings**

### 1. Product objective

Extend Any Walks with two connected capabilities:

1. Guide Discovery: users can discover guides, explore their content, see places they recommend, and find additional experiences beyond their current itinerary.
2. Creator Earnings: establish the architecture for creator compensation, qualifying revenue events, revenue allocation, earnings tracking and future payouts.

The goal is to make each guide more than a content supplier. A guide should have an identifiable profile, a portfolio of authored content, personal recommendations and the ability to build an audience.

The product should support discovery in both directions:

- Users start with a destination or place and discover relevant guides and their content.
- Users start with a guide and discover their tours, stories, recommendations and other places worth visiting.

This should integrate with the existing Any Walks architecture. Do not create parallel versions of Place, Creator, Content, Tour or Rating entities.

---

## PART A. GUIDE DISCOVERY

### 2. Guide profile

Every creator/guide should have a public-facing profile.

The profile should include, where available:

- Display name.
- Profile photograph or avatar.
- Short biography.
- Languages.
- Areas of expertise.
- Cities and regions covered.
- Main content categories.
- Published tours and collections.
- Individual stories and audio experiences.
- Places personally recommended by the guide.
- User ratings and reviews.
- Number of published experiences.
- Other relevant engagement indicators.

Do not expose private creator information.

The profile should distinguish between:

- Verified or approved guide status, if this is supported by the product’s verification process.
- Ordinary creator status.
- Draft or unpublished creator content.

Do not display misleading verification badges or performance statistics.

### 3. Guide profile as a discovery page

The profile should not be just a biography.

Users should be able to explore the guide’s work through separate sections:

#### 3.1 About the guide

Biography, expertise, languages, cities and storytelling style.

#### 3.2 Tours and experiences

All published tours and experiences created by the guide.

Each item should display:

- Title.
- Main image.
- Short description.
- City or location.
- Estimated duration.
- Language.
- Content type.
- Rating, where available.
- Price or free status, where applicable in the future.

#### 3.3 Stories and audio content

Individual stories, places, audio fragments and other content created by the guide.

A user should be able to open a story, see its associated Place and understand whether it is:

- Public/free.
- Exclusive to a specific guide.
- Included in a particular tour.
- Restricted to a future premium experience.

Access restrictions must be enforced by the backend, not only hidden in the UI.

#### 3.4 Guide recommendations

A dedicated section showing places personally recommended by the guide.

For every recommendation, support:

- Existing Place reference.
- Guide/Creator reference.
- Short recommendation title.
- Personal explanation: why the guide recommends this place.
- Optional photograph.
- Optional suggested visit duration.
- Optional recommended time of day or season.
- Optional category or tags.
- Display order.
- Publication status.

A guide should be able to recommend a Place that already exists in the Any Walks database.

Do not create duplicate Place records simply because another guide recommends the same location.

Multiple guides must be able to recommend the same Place independently, each with their own explanation and attribution.

A recommendation is not automatically a new tour or a new content item. Model the relationship explicitly.

### 4. Recommendation discovery and itinerary integration

Users should be able to discover recommendations in several contexts.

#### 4.1 From a guide profile

The user opens a guide’s profile and browses their recommended places.

#### 4.2 From a Place page

Show guides who recommend this place, where appropriate.

#### 4.3 From the current itinerary

Suggest relevant places recommended by guides associated with the destination or nearby area.

#### 4.4 From the current location or selected destination

Show relevant guide recommendations for the area.

#### 4.5 From another piece of guide content

After viewing or listening to a story, offer other content by the same guide and related recommendations.

Users should be able to:

- Open a recommended Place.
- View its details.
- Add it to the current itinerary.
- Save it for later.
- Explore other content by the recommending guide.

Adding a recommendation to an itinerary must use the existing itinerary and planning logic.

The recommendation must not silently override the user’s existing itinerary, booked activities, time constraints or other choices.

If adding a place changes the itinerary, recalculate duration and timing and explain any relevant consequences.

### 5. Recommendations versus AI suggestions

This distinction is important.

The product must clearly differentiate:

Guide recommendation

- Explicitly created or approved by a named guide.
- Attributed to that guide.
- Includes the guide’s own explanation.
- Remains associated with the guide.

AI suggestion

- Generated by the Any Walks planning system.
- Not attributed to a guide unless the guide explicitly created or approved it.
- Clearly labelled as an AI-generated suggestion where necessary.

AI may use guide recommendations as input when building an itinerary, but must not rewrite them as if the guide personally said something they did not say.

Do not generate fake guide endorsements.

### 6. Guide content collections and series

Take inspiration from the way iFIT organises content around trainers and structured series.

Guides should eventually be able to create themed collections and sequential experiences.

Examples:

- Hidden places in Prague.
- Medieval London.
- Architecture of Gdańsk.
- Family-friendly Kyiv.
- An evening walk through historic Cambridge.

A collection may contain:

- Places.
- Stories.
- Audio fragments.
- Tours.
- Content from more than one creator, where permitted.

Support ordering and sequencing.

The user should understand whether the collection is:

- A simple list of recommendations.
- A suggested route.
- A sequential audio experience.
- A complete guided tour.

Do not imply that a simple collection is a fully navigable route.

Where several creators contribute, preserve attribution for every individual item.

### 7. Guide discovery recommendations

The product may recommend further content based on:

- Current destination.
- Current itinerary.
- Places already visited or saved, where this data is available and permitted.
- Languages.
- Interests.
- Family-friendly preferences.
- Available time.
- Previously opened or completed content.

Potential recommendation groups:

- More from this guide.
- Recommended near your itinerary.
- Other places worth visiting.
- Continue this series.
- Similar experiences.
- Recommended by guides you follow or have previously explored.

Do not build an overly complex recommendation engine for the initial trial.

Start with deterministic, explainable rules and synthetic demo content. The architecture should allow a more advanced recommendation system later.

Do not invent user activity or present synthetic recommendations as real personalised results.

---

## PART B. CREATOR EARNINGS

### 8. Commercial principles

Creator compensation must be designed as a separate but integrated part of the product.

The architecture should support different commercial agreements without hard-coding one universal payment formula.

Potential compensation models:

1. Fixed fee for accepted content.
2. Usage-based royalties for qualifying paid listening.
3. Affiliate commission for qualifying purchases.
4. Hybrid agreements combining multiple models.

The agreement applicable to a creator and a particular piece of content must determine how compensation is calculated.

Do not assume that every creator receives royalties or that every piece of content is eligible for payment.

Do not promise guaranteed income.

All commercial terms must be explicitly agreed before the relevant content is used commercially.

### 9. Compensation model 1: Fixed fee

A creator may receive an agreed fixed amount for creating and delivering a piece of content.

Possible workflow:

1. Content is commissioned.
2. Commercial terms are agreed.
3. Creator produces content.
4. Content is submitted.
5. Content is reviewed.
6. Content is accepted or returned for revision.
7. Acceptance creates a contractual payment obligation, according to the agreed terms.
8. Payment is recorded and eventually processed through the future payout system.

The system should distinguish:

- Proposed fee.
- Agreed fee.
- Accepted deliverable.
- Amount payable.
- Amount paid.
- Cancelled or disputed payment.

Do not treat content submission or publication as automatic acceptance.

### 10. Compensation model 2: Usage-based royalties

This model is intended for qualifying paid audio experiences or other explicitly commercial creator content.

The system must define a qualifying event precisely.

Potential qualifying event:

- A customer makes a qualifying payment for access to content.
- The payment is successfully captured.
- The relevant content is eligible under the creator’s agreement.
- The listening event meets the agreed qualifying criteria.
- The event is not refunded, reversed, fraudulent or otherwise excluded.

The exact commercial rule must be configurable through the agreement and must not be silently assumed.

#### 10.1 Events that do not automatically qualify

The following should not generate royalties under the initial proposed model:

- Free listening.
- Preview listening.
- Test or demo listening.
- Gifted credits.
- Promotional credits.
- Creator’s own listening.
- Internal QA or moderation playback.
- Repeated or duplicated events.
- Invalid or fraudulent listening events.

Previously established Any Walks direction:

A qualifying paid listening must be associated with a customer payment for the relevant paid experience. Free listening and the creator’s own listening do not count. Test and gifted credits must not generate royalties.

Do not change this principle without explicit approval.

#### 10.2 Royalty calculation

Support an agreement-defined calculation model.

Possible parameters:

- Fixed amount per qualifying listening.
- Percentage of net qualifying revenue.
- Revenue share after defined deductions.
- Other explicitly agreed contractual formula.

Do not invent a universal percentage or monetary rate.

The calculation should be reproducible from the underlying events and agreement version.

Record:

- Gross customer payment.
- Applicable taxes, refunds and other contractually permitted deductions.
- Net qualifying revenue.
- Creator’s contractual share.
- Currency.
- Calculation timestamp.
- Applicable agreement version.
- Qualifying event reference.

Do not deduct platform costs or other expenses unless the agreement explicitly permits it.

### 11. Compensation model 3: Affiliate commission

Creators may recommend external tickets, excursions, attractions or other services.

A qualifying affiliate event may occur when:

- A user follows an attributed referral link or other approved attribution mechanism.
- A qualifying purchase is completed.
- The provider confirms the purchase.
- The transaction meets the affiliate programme’s terms.

Support:

- Creator attribution.
- Affiliate provider.
- External product or experience.
- Referral/click reference where available.
- Confirmed transaction reference.
- Commission rate or fixed amount.
- Commission status.
- Reversal/refund status.

Important:

A click is not a confirmed commission.

A purchase must not be treated as payable until the affiliate provider confirms it according to the relevant programme terms.

Do not assume every provider supports creator-level attribution.

Affiliate commission is distinct from royalties for listening to Any Walks audio.

### 12. Hybrid agreements

A creator may have a combination of compensation types.

Example:

- Fixed fee for creating a tour.
- Royalties for qualifying paid audio listening.
- Affiliate commission for qualifying ticket purchases.

The system must calculate each component independently.

One event must not accidentally generate the same compensation twice.

The agreement must define which compensation models apply to which content and commercial events.

### 13. Multiple creators and revenue allocation

Any Walks must support tours, collections and experiences containing content from multiple creators.

Examples:

- One creator writes historical stories.
- Another provides local recommendations.
- Another records audio.
- A lead guide assembles the final tour.

Content ownership and compensation rights must remain attributable to the relevant creator.

The platform must support explicit revenue allocation.

Possible allocation methods:

- Fixed percentage shares.
- Fixed amount per qualifying event.
- Different rates for different content components.
- Separate fixed fees plus usage-based royalties.

Do not assume equal shares.

#### 13.1 Agreement versioning

Every commercial allocation must reference an explicit agreement version.

If the allocation changes:

- Create a new agreement version.
- Preserve the previous version.
- Apply the correct version to the relevant events according to the agreed effective date and terms.
- Do not retroactively change already accrued earnings without an authorised adjustment and audit record.

#### 13.2 Auditability

It must be possible to answer:

- Which creators contributed?
- Which content was used?
- Which agreement applied?
- What event generated the revenue?
- How was the amount calculated?
- How was it allocated?
- Was it reversed or adjusted?
- Has it been paid?

All adjustments must have a reason and an audit trail.

### 14. Creator earnings dashboard

Design a future creator dashboard.

Potential sections:

#### 14.1 Overview

- Total earnings.
- Pending earnings.
- Approved earnings.
- Available balance.
- Paid amount.
- Currency.

#### 14.2 Earnings by source

- Fixed content fees.
- Audio royalties.
- Affiliate commissions.
- Other agreed compensation.

#### 14.3 Earnings by content

Show which tours, stories, audio experiences or collections generated earnings.

#### 14.4 Transaction history

Each record should include:

- Date.
- Transaction type.
- Content or experience.
- Source event.
- Amount.
- Currency.
- Status.
- Any adjustment or reversal.

#### 14.5 Payout history

Show:

- Payout reference.
- Amount.
- Currency.
- Date initiated.
- Current status.
- Date completed, where applicable.

For the trial, all figures and transactions must be clearly marked as DEMO / SIMULATED / NOT PAYABLE.

Do not present simulated balances as real money owed to a creator.

### 15. Earnings and payout lifecycle

Design the complete future lifecycle, even though real payouts are out of trial scope.

Suggested lifecycle:

1. Qualifying commercial event occurs.
2. Event is recorded with a unique idempotency key.
3. Event is validated.
4. Applicable creator agreement is identified.
5. Earnings are calculated.
6. Earnings ledger entry is created.
7. Entry becomes pending, if confirmation is required.
8. Refund, chargeback, provider confirmation or other relevant event is processed.
9. Earnings become approved or are reversed.
10. Approved balance becomes eligible for payout under the agreed rules.
11. Payout is initiated through an approved future payment provider.
12. Provider confirmation is received.
13. Payout status is updated.
14. Creator can see the final transaction in payout history.

Possible statuses:

- Pending.
- Under review.
- Approved.
- Available.
- Payout scheduled.
- Processing.
- Paid.
- Failed.
- Reversed.
- Disputed.
- Cancelled.

Use only statuses that have a defined business meaning and transition.

Do not mark a payout as paid simply because a request was submitted.

### 16. Refunds, reversals and abuse prevention

The architecture must account for:

- Full and partial refunds.
- Chargebacks.
- Cancelled purchases.
- Affiliate provider reversals.
- Duplicate events.
- Replayed webhooks.
- Fraudulent listening.
- Artificial engagement.
- Self-referrals.
- Creator listening to their own content.
- Disputed attribution.
- Incorrect revenue allocation.

Use idempotent event processing.

A repeated webhook or repeated event must not create duplicate earnings.

Where an earning is reversed, preserve the original record and create a linked reversal or adjustment entry. Do not silently delete financial history.

Support manual review for suspicious or disputed events in the future.

Do not implement invasive tracking that is unnecessary for the commercial purpose.

---

## PART C. DATA, OWNERSHIP AND LEGAL REQUIREMENTS

### 17. Integration with existing data architecture

Review and extend the current architecture.

Relevant existing concepts:

- Creator.
- Place.
- Content.
- Tour.
- Rating.
- Guide Profile.
- Audio content.
- Itinerary.

Potential additional concepts, only where genuinely needed:

- GuideRecommendation.
- ContentCollection.
- CollectionItem.
- CreatorAgreement.
- AgreementVersion.
- CompensationRule.
- QualifyingRevenueEvent.
- CreatorEarning.
- RevenueAllocation.
- EarningsAdjustment.
- Payout.
- PayoutTransaction.

These are conceptual entities, not mandatory table names.

Inspect the current schema before deciding whether to add, extend or reuse tables.

Avoid duplicated data and unnecessary abstractions.

#### 17.1 Content ownership

Creator-authored content remains attributable to its creator.

For each content item, retain:

- Creator identity.
- Ownership metadata.
- Licence/permission basis.
- Applicable agreement reference.
- Exclusivity, if any.
- Effective dates.
- Publication and withdrawal status.

Do not assume that inclusion in a tour transfers ownership.

#### 17.2 Licence and usage permissions

The future architecture should distinguish permissions for:

- Displaying content.
- Distributing content.
- Audio playback.
- Inclusion in a tour.
- Inclusion in a collection.
- Translation.
- Transcription.
- Summarisation.
- AI processing.
- Derivative works.
- Commercial use.
- Exclusive use.

Do not assume that a general content licence automatically authorises every AI or commercial use.

Withdrawal, deletion, existing customer access and contractual obligations must be addressed in the creator agreement.

Any real commercial launch requires appropriate legal review of creator terms, licensing, consumer terms, tax treatment and payment arrangements.

---

## PART D. TRIAL IMPLEMENTATION

### 18. What should be implemented in the current trial

Implement a useful functional version of Guide Discovery.

The trial should include:

1. Guide profiles using synthetic demo creators.
2. Published tours and content shown on each profile.
3. Guide-authored Place recommendations.
4. Multiple creators independently recommending the same Place.
5. Guide content collections or simple series.
6. Opening a recommendation and viewing the associated Place.
7. Adding a recommended Place to the existing itinerary.
8. Clearly differentiated guide recommendations and AI suggestions.
9. Basic discovery of other content by the same guide.
10. Ratings and attribution integrated with the existing architecture, where already supported.

Implement a demo earnings experience using synthetic data:

1. Demo creator earnings dashboard.
2. Demo earnings by source.
3. Demo earnings by content.
4. Demo transaction history.
5. Simulated qualifying events.
6. Simulated refunds and reversals.
7. Simulated revenue allocation between creators.
8. Clear DEMO / NOT PAYABLE labels.

The demo must demonstrate the intended business logic rather than simply displaying hard-coded decorative numbers.

Use deterministic fixtures and mocked events so the same test input always produces the same output.

### 19. Explicitly out of scope for the trial

Do not implement or activate:

- Real creator payments.
- Real royalties.
- Real payout processing.
- Real bank account collection.
- Bank details or tax identifier collection.
- Identity document collection.
- Real payment provider integration.
- Real affiliate settlement.
- Real creator contracts or acceptance of binding commercial terms.
- Real credit sales.
- Production financial ledger.
- Production payout jobs.

Do not make any claim that a demo balance is payable.

Do not create a live financial obligation from a demo event.

The trial must not collect sensitive financial or identity information.

### 20. AI and testing requirements

Use deterministic mocks and synthetic fixtures for:

- Unit tests.
- Integration tests.
- E2E tests.
- CI.
- Development experiments.

Do not call live Groq, OpenRouter or other AI APIs during development or automated testing.

Do not silently fall back from mock mode to live AI.

Keep provider-neutral interfaces so live providers can be used later only with explicit approval.

### 21. Testing and acceptance criteria

At minimum, add tests for:

Guide Discovery

- A guide profile displays only published, accessible content.
- A guide’s recommendations retain correct attribution.
- Multiple guides can recommend the same Place.
- Recommendations open the correct Place.
- A user can add a recommendation to an itinerary.
- Existing itinerary constraints are respected.
- Guide-authored recommendations are not presented as AI-generated content.
- AI suggestions are not falsely attributed to a guide.
- Exclusive content cannot be accessed by unauthorised users.
- Unpublished and removed content is not exposed through public search or APIs.
- Multi-creator collections preserve attribution.

Earnings

- A fixed fee is recorded only after the relevant acceptance condition.
- A qualifying paid listening event generates the expected simulated earning.
- Free listening does not generate royalties.
- Test and gifted credits do not generate royalties.
- Creator self-listening does not generate royalties.
- Duplicate events do not create duplicate earnings.
- Refunds and reversals are processed correctly.
- Affiliate clicks alone do not create payable commissions.
- Affiliate confirmation is required where specified.
- Multiple creator allocations match the applicable agreement version.
- Agreement changes do not silently rewrite historical earnings.
- Demo earnings cannot trigger real payouts.
- Demo balances are always visibly non-payable.

Security

- Creator private data is not exposed publicly.
- Financial demo data is properly isolated.
- Users cannot modify another creator’s earnings.
- Backend access controls are enforced.
- No sensitive payout data is collected in the trial.
- No live payment or AI provider is called by automated tests.

---

## PART E. DELIVERABLES AND PRIORITIES

### 22. Required engineering deliverables

Please:

1. Inspect the current repository and database schema.
2. Map the new requirements against the existing implementation.
3. Identify existing reusable entities and functionality.
4. Provide a gap analysis.
5. Propose the minimal architecture changes.
6. Separate trial scope from future commercial scope.
7. Implement the agreed trial functionality.
8. Add deterministic tests and synthetic fixtures.
9. Update product and technical documentation.
10. Provide a list of changed files.
11. Provide commit SHAs and branch names.
12. Provide test commands and actual results.
13. List unresolved product, legal, technical and operational decisions.

Do not stop at writing a design document. Implement the agreed trial scope where the existing architecture supports it safely.

### 23. Priority order

Recommended order:

Priority 1 - Guide Discovery

- Guide profiles.
- Guide recommendations.
- Place relationships.
- Content collections.
- Itinerary integration.

Priority 2 - Content and creator integrity

- Ownership and attribution.
- Access control.
- Multiple creators.
- Exclusive content restrictions.

Priority 3 - Earnings simulation

- Compensation rules.
- Qualifying event model.
- Demo earnings ledger.
- Revenue allocation.
- Demo creator dashboard.
- Refund and reversal simulation.

Priority 4 - Future commercial architecture

- Agreement lifecycle.
- Real payment provider options.
- Real payout workflow.
- Tax and legal dependencies.
- Operational controls.

Do not let the future payment system delay the implementation of useful Guide Discovery functionality.

### 24. Existing project restrictions

All existing Any Walks project restrictions remain in force.

- Do not merge the main application.
- Do not deploy the main application.
- Do not apply production database migrations.
- Do not change production Supabase settings, secrets or policies.
- Do not activate real payments or payouts.
- Do not use live AI in development or automated tests.
- Keep Creator Programme deployment separate from main application changes.
- Creator Programme deployment remains authorised only subject to privacy and release-readiness checks.
- Do not publish unfinished privacy documentation or open the creator form without the required checks.
- Do not change the controller identity placeholder before the official launch.
- Do not make unapproved production changes.

### 25. Final response expected from Claude

Please return:

1. Current implementation status.
2. Existing architecture and relevant database entities.
3. Gap analysis for Sections A-E.
4. Proposed architecture and data model.
5. Exact trial features implemented.
6. Deferred commercial features.
7. Changed files and commit SHAs.
8. Tests executed and results.
9. Security and access-control findings.
10. Remaining decisions requiring product-owner approval.

Clearly distinguish implemented functionality, documented future architecture and assumptions. Do not claim that a feature is complete unless it has been implemented and tested.
