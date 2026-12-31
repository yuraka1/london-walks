# Any Walks: Guide Content, Audio Tours, Ratings and Creator Rights

## Purpose

This document captures the product requirements for guide-created places, exclusive content, audio-guide synchronisation, indoor navigation without venue infrastructure, duration-aware itinerary planning, content ownership, ratings and future creator monetisation.

Incorporate these requirements into the Any Walks product architecture and implementation roadmap. They must not delay delivery of the core usable trial.

## 1. Core content model

Use four independent concepts:

- **Place**: the physical geographical or indoor location.
- **Content**: an individual creator-owned story, audio fragment, description, photo set, video or interactive task associated with a place.
- **Tour**: an ordered curated experience containing places and content fragments.
- **Creator**: the author or rights-holder responsible for submitted content.

A single Place may have multiple Content items from different creators. A Tour may combine content from multiple creators without transferring ownership to the tour creator or Any Walks.

Each content item should retain its own creator attribution, rights/licence metadata, language, duration, access rules, moderation state and rating.

## 2. Guide-created places and exclusive content

Guides should be able to create and manage their own points of interest and content.

Support:
- Place name and description.
- Geographic coordinates where applicable.
- Venue, floor, room or area for indoor locations.
- Text, photos, audio and interactive tasks.
- Human-readable directions and visual landmarks.
- Recommended visit duration and content duration.
- Sequence within one or more tours.
- Optional or mandatory status.
- Draft, review and publication workflow.

Visibility/access levels:
- Public content.
- Guide-exclusive content available only through a specified tour.
- Tour-restricted content available to users with access to that tour.
- Future premium content, reserved for later monetisation.

Exclusive content must not leak into public maps, search, standard itineraries, unauthorised API responses or public previews. Public previews may describe a tour without exposing protected content itself.

Several guides must be able to publish different content about the same physical Place without duplicating the geographical entity.

## 3. Audio-guide synchronisation

Audio must be linked to a specific Place, Tour Stop and Content item, not merely placed in a standalone playlist.

When a user opens a place card, associated audio should be visible and playable.

Core playback:
- Play, pause, resume and seek.
- Playback progress.
- Manual navigation between fragments.
- Suggestion of the next fragment.
- Background playback and mobile audio controls where supported.
- Clear indication of the current place and fragment.
- User-controlled playback; do not start audio unexpectedly.

A guide may attach multiple audio fragments to one place. Different guides may publish different audio experiences about the same place.

Associate audio with descriptions, images, observation tasks, questions and next-stop instructions.

## 4. Indoor navigation without maps or physical infrastructure

Indoor maps and floor plans must be optional. The product must work when no indoor map, reliable indoor GPS or venue navigation data exists.

Do not depend on installing or placing QR codes, Bluetooth beacons, NFC tags, stickers or other physical equipment inside third-party venues. Assume Any Walks has no permission to modify the venue.

Support three navigation modes:

1. **Outdoor map navigation**: map-based routes where reliable.
2. **Indoor sequential navigation**: guide-defined ordered stops with human-readable directions.
3. **Manual discovery**: users find an object using descriptions, photos and visual landmarks.

For each indoor stop, support:
- Venue, floor and area/room name where known.
- Human-readable location description.
- Directions from the entrance or previous stop.
- Visual landmarks and what to look for.
- Optional reference photographs.
- Estimated transition time from the previous stop.
- Linked place content and audio fragments.
- Sequence order.

The user experience should show the current stop, what to look for, how to find it, associated content/audio, estimated time and instructions for the next stop.

GPS may be an optional outdoor convenience, but must not be presented as reliable for distinguishing nearby indoor objects. Location permissions must not be required for the tour to work.

## 5. Duration-aware content and itinerary planning

Every content fragment and tour stop must expose timing metadata.

Recommended fields:
- `content_duration`: expected time to listen to audio or read the content.
- `visit_duration`: recommended physical exploration time.
- `transition_duration`: estimated time to move from the previous stop, where known.
- `is_optional`: whether the fragment/stop may be skipped.
- `sequence_order`: intended order within the tour.
- `duration_overlap_mode`: whether content is consumed during the physical visit or adds separate time.

The planner must account for:
- Walking or transport time between places.
- Audio and reading time.
- Physical visit time.
- Indoor transition estimates.
- Verified opening hours and time restrictions.
- Breaks and user-defined free time.
- User's available time.
- Mandatory and optional guide content.

Avoid double-counting audio and physical visit time when they overlap. Show walking, content, visit and total duration separately.

When the time budget is insufficient:
- Preserve mandatory tour sequences.
- Exclude optional fragments only with a clear explanation.
- Never silently remove paid or exclusive content.
- Offer alternative itineraries.
- Recalculate schedule and budget after relevant changes.

## 6. Content ownership, licensing and creator rights

Treat guide-submitted materials as creator-owned unless a separate agreement explicitly says otherwise. Any Walks must not automatically claim copyright ownership over creator submissions.

Create a clear licence model that defines:
- Permissions granted to Any Walks to host, display, reproduce and distribute content according to access settings.
- Whether the licence is exclusive or non-exclusive.
- Duration and territorial scope.
- What happens when content is edited, withdrawn or deleted.
- How existing user access rights are handled.
- Creator warranties that they have the necessary rights for submitted material.
- Copyright reporting and takedown process.

Distinguish creator-owned, third-party licensed, public-domain and platform-provided materials.

Define separate permissions for AI processing, translation, summarisation, transcription and derivative works. Permission to publish content must not automatically be treated as permission for every type of AI reuse.

Do not make legal claims of ownership on behalf of Any Walks. Final licence, creator terms and takedown process require appropriate legal review before commercial launch.

## 7. Ratings and reviews in the app

Ratings must be visible and actionable in the user-facing application, not merely stored in the database.

Provide three independent rating levels:
1. Individual content fragment (audio, story, place content).
2. Complete tour.
3. Creator profile.

User experience:
- Display average rating and number of ratings on content cards, tour details and creator profiles.
- Allow a 1–5 star rating.
- Allow optional written feedback.
- Allow users to edit their own rating.
- Make rating quick and unobtrusive.
- Offer a rating prompt after meaningful engagement or completion, without interrupting the experience.
- Distinguish verified engagement where applicable.

Integrity and moderation:
- Prevent duplicate ratings for the same user and entity; allow editing rather than creating duplicates.
- Apply eligibility rules, such as meaningful engagement or tour completion.
- Detect and mitigate abuse and manipulation.
- Allow users to report inappropriate or misleading reviews.
- Do not allow creators to remove legitimate negative feedback.
- Keep aggregate calculations consistent when content is unpublished or removed.
- Do not display synthetic/demo ratings as real user feedback.

Optional rating dimensions may include interestingness, clarity, accuracy/relevance to the place and value relative to time required. Keep the basic rating flow simple.

## 8. Creator analytics and content quality

Provide creators with privacy-conscious content analytics:
- Views and opens.
- Audio starts and completion rate.
- Skip rate.
- Average rating and rating count.
- User feedback.
- Language performance.
- Tour engagement and conversion.

Use analytics to help creators improve content. Do not expose personal user information unnecessarily.

Support content states:
- Draft.
- Submitted for review.
- Published.
- Needs revision.
- Unpublished.
- Removed.

Maintain content versioning and an audit trail for important changes.

Provide reporting/moderation for copyright infringement, factual inaccuracies, outdated information, unsafe or inaccessible directions, inappropriate content and misleading descriptions.

## 9. Multi-creator tours and future monetisation

Design tours so they can include content from multiple creators. Every fragment retains its own creator identity, rights, access permissions, language, duration, rating and publication status.

Future commercial models to evaluate:
- Individual paid tours.
- Premium stories and audio.
- Themed collections and bundles.
- Family-friendly experiences.
- Platform commission and creator revenue allocation.

The product should sell access to an authored experience, not merely hidden coordinates. Exclusive places, stories and audio should form part of a coherent tour.

Do not implement real payments, subscriptions, credits, royalties or creator payouts in the current trial. Prepare an extensible architecture and, if useful, synthetic demo content clearly labelled as demo.

## 10. Trial scope and priorities

Prioritise the core Any Walks user journey and AI Planner first. Do not let the future creator marketplace delay the first usable release.

For the current trial, implement where practical:
- Core Place, Content, Tour, Tour Stop and Creator data model.
- Creator attribution and basic licence metadata.
- Public/exclusive access controls and tests for data leakage.
- Guide-defined indoor sequential navigation without maps.
- Card-to-audio linking and playback controls.
- Content and visit duration fields.
- Duration aggregation and itinerary integration.
- User-facing ratings for fragments, tours and creators, with permissions and aggregate calculations.
- Synthetic demo content clearly labelled as demo.

Defer complex creator onboarding, commercial settlement, payments and payouts until demand is validated.

## 11. Testing requirements

Use deterministic mocks and synthetic fixtures. Do not use live AI providers for routine development, unit, integration, end-to-end or CI tests.

Test:
- Content ownership and access permissions.
- Exclusive content leakage prevention.
- Multiple creators contributing to one Place or Tour.
- Audio-to-place and audio-to-tour-stop linking.
- Playback progress using mocked playback events.
- Indoor sequential navigation without maps or location permissions.
- Duration aggregation and no double-counting.
- Mandatory sequence preservation and optional fragment exclusion.
- Itinerary recalculation.
- Rating creation, editing, duplicate prevention, eligibility, permissions and aggregate calculations.
- Content moderation and lifecycle transitions.

Live AI tests require explicit owner approval. Automated tests must fail if they unexpectedly attempt a live AI request.

## 12. Expected Claude deliverables

- Update the product gap analysis, architecture assessment and implementation roadmap.
- Identify which requirements are in current trial scope and which are deferred.
- Recommend data structures, access-control rules and API contracts.
- Implement the agreed trial-scope items and tests.
- Provide commit SHAs, branch names, test evidence and known limitations.
- Identify legal or product decisions requiring owner approval.

Do not merge or deploy the main application, apply production database migrations or change production Supabase settings, secrets or policies without explicit owner approval. Creator Programme remains a separate release under its previously agreed conditions.

## 13. Guide profile and discovery recommendations

### 13.1 Product objective

A guide should be more than a content supplier. Each guide should have an identifiable profile, a portfolio of authored content, personal recommendations and the ability to build an audience.

Discovery must work in both directions:

- Users start with a destination or Place and discover relevant guides and their content.
- Users start with a guide and discover their tours, stories, recommendations and other places worth visiting.

This must integrate with the existing Creator, Place, Content, Tour and Rating architecture. Do not create parallel versions of these entities.

### 13.2 Guide profile

Every creator/guide should have a public-facing profile, with fields where available:

- Display name and profile photograph/avatar.
- Short biography.
- Languages.
- Areas of expertise.
- Cities and regions covered.
- Main content categories and storytelling style.
- Published tours and collections.
- Individual stories and audio experiences.
- Places personally recommended by the guide.
- User ratings and reviews.
- Number of published experiences and other relevant engagement indicators.

Do not expose private creator information.

Distinguish approved/verified guide status from ordinary creator status and from draft or unpublished creator content. Do not display misleading verification badges or performance statistics.

### 13.3 Guide profile as a discovery page

The profile should not be just a biography. Users should be able to explore:

**About the guide:** biography, expertise, languages, cities and storytelling style.

**Tours and experiences:** published tours and experiences created by the guide. Each item may show title, image, short description, city/location, estimated duration, language, content type, rating where available, and price/free status where applicable in the future.

**Stories and audio content:** individual stories, places, audio fragments and other content created by the guide. Clearly indicate whether each item is public/free, exclusive to a guide, included in a particular tour, or reserved for future premium access.

Access restrictions must be enforced by the backend, not merely hidden in the UI.

**Guide recommendations:** a dedicated section containing places personally recommended by the guide.

Each recommendation should support:
- Existing Place reference.
- Guide/Creator reference.
- Short recommendation title.
- Personal explanation of why the guide recommends the place.
- Optional photograph.
- Optional suggested visit duration.
- Optional recommended time of day or season.
- Optional category/tags.
- Display order.
- Publication status.

A guide should be able to recommend an existing Place. Do not create duplicate Place records simply because another guide recommends the same location.

Multiple guides must be able to recommend the same Place independently, each with their own explanation and attribution.

A recommendation is not automatically a new Tour or Content item. Model the relationship explicitly.

### 13.4 Recommendation discovery and itinerary integration

Users should be able to discover recommendations:

- From a guide profile.
- From a Place page, including guides who recommend that Place.
- From the current itinerary, where guide recommendations are relevant to the destination or nearby area.
- From a selected destination or current location.
- From another piece of guide content, with suggestions for more content by the same guide and related recommendations.

Users should be able to open a recommended Place, view its details, add it to the current itinerary, save it for later and explore other content by the recommending guide.

Adding a recommendation must use the existing itinerary and planning logic. It must not silently override existing itinerary items, booked activities, time constraints or other user choices.

If adding a Place changes the itinerary, recalculate duration and timing and explain relevant consequences.

### 13.5 Guide recommendations versus AI suggestions

Clearly distinguish:

**Guide recommendation**
- Explicitly created or approved by a named guide.
- Attributed to that guide.
- Includes the guide's own explanation.
- Remains associated with that guide.

**AI suggestion**
- Generated by the Any Walks planning system.
- Not attributed to a guide unless the guide explicitly created or approved it.
- Clearly labelled as an AI-generated suggestion where appropriate.

AI may use guide recommendations as input when building an itinerary, but must not rewrite them as if the guide personally said something they did not say. Do not generate fake guide endorsements.

### 13.6 Guide content collections and series

Take inspiration from content platforms that organise content around recognisable trainers/creators and structured series.

Guides should eventually be able to create themed collections and sequential experiences, for example:
- Hidden places in Prague.
- Medieval London.
- Architecture of Gdańsk.
- Family-friendly Kyiv.
- An evening walk through historic Cambridge.

A collection may contain Places, stories, audio fragments, tours and content from more than one creator where permitted.

Support ordering and sequencing. Users must understand whether a collection is:
- A simple list of recommendations.
- A suggested route.
- A sequential audio experience.
- A complete guided tour.

Do not imply that a simple collection is a fully navigable route. Where several creators contribute, preserve attribution for every individual item.

### 13.7 Discovery recommendations

The product may recommend further content based on available and permitted signals:
- Current destination.
- Current itinerary.
- Places already visited or saved, where this data is available and permitted.
- Languages and interests.
- Family-friendly preferences.
- Available time.
- Previously opened or completed content.

Potential recommendation groups:
- More from this guide.
- Recommended near your itinerary.
- Other places worth visiting.
- Continue this series.
- Similar experiences.
- Recommended by guides the user follows or has previously explored.

Do not build an overly complex recommendation engine for the initial trial. Start with deterministic, explainable rules and synthetic demo content. The architecture should allow a more advanced recommendation system later.

Do not invent user activity or present synthetic recommendations as real personalised results.

### 13.8 Trial acceptance criteria

The trial should include a functional basic version:
- Guide profiles using synthetic demo creators.
- Published tours and content shown on each profile.
- Guide-authored Place recommendations.
- Multiple creators independently recommending the same Place.
- Guide content collections or simple series.
- Opening a recommendation and viewing the associated Place.
- Adding a recommended Place to the existing itinerary.
- Clear distinction between guide recommendations and AI suggestions.
- Basic discovery of other content by the same guide.
- Ratings and attribution integrated with the existing architecture where already supported.

Use clearly labelled synthetic demo content. Do not represent demo guides, recommendations, ratings or engagement as real.

---

## 14. Creator discovery, commercial content and earnings

### 14.1 Commercial principles

Creator compensation must be designed as a separate but integrated part of the product. The architecture should support different commercial agreements without hard-coding one universal payment formula.

Potential compensation models:
1. Fixed fee for accepted content.
2. Usage-based royalties for qualifying paid listening.
3. Affiliate commission for qualifying purchases.
4. Hybrid agreements combining multiple models.

The agreement applicable to a creator and a particular piece of content must determine how compensation is calculated.

Do not assume every creator receives royalties or every content item is eligible for payment. Do not promise guaranteed income. All commercial terms must be explicitly agreed before the relevant content is used commercially.

### 14.2 Fixed fee

A creator may receive an agreed fixed amount for creating and delivering a piece of content.

Possible workflow:
1. Content is commissioned.
2. Commercial terms are agreed.
3. Creator produces content.
4. Content is submitted.
5. Content is reviewed.
6. Content is accepted or returned for revision.
7. Acceptance creates a contractual payment obligation according to the agreed terms.
8. Payment is recorded and eventually processed through the future payout system.

Distinguish proposed fee, agreed fee, accepted deliverable, amount payable, amount paid, and cancelled or disputed payment.

Do not treat content submission or publication as automatic acceptance.

### 14.3 Usage-based royalties

This model is intended for qualifying paid audio experiences or other explicitly commercial creator content.

A qualifying event must be defined precisely. A potential qualifying event requires:
- A customer makes a qualifying payment for access to the content.
- The payment is successfully captured.
- The relevant content is eligible under the creator's agreement.
- Listening meets the agreed qualifying criteria.
- The event is not refunded, reversed, fraudulent or otherwise excluded.

The exact commercial rule must be configurable through the agreement and must not be silently assumed.

The following do not generate royalties under the established proposed model:
- Free listening.
- Preview listening.
- Test or demo listening.
- Gifted credits.
- Promotional credits.
- Creator's own listening.
- Internal QA or moderation playback.
- Repeated or duplicated events.
- Invalid or fraudulent listening events.

Previously established Any Walks direction: qualifying paid listening must be associated with a customer payment for the relevant paid experience. Free listening and the creator's own listening do not count. Test and gifted credits must not generate royalties. Do not change this principle without explicit owner approval.

Support agreement-defined calculation models:
- Fixed amount per qualifying listening.
- Percentage of net qualifying revenue.
- Revenue share after defined deductions.
- Another explicitly agreed contractual formula.

Do not invent a universal percentage or monetary rate.

Each calculation must be reproducible from the underlying events and agreement version. Record:
- Gross customer payment.
- Applicable taxes, refunds and other contractually permitted deductions.
- Net qualifying revenue.
- Creator's contractual share.
- Currency.
- Calculation timestamp.
- Applicable agreement version.
- Qualifying event reference.

Do not deduct platform costs or other expenses unless the agreement explicitly permits it.

### 14.4 Affiliate commission

Creators may recommend external tickets, excursions, attractions or other services.

A qualifying affiliate event may occur when:
- A user follows an attributed referral link or another approved attribution mechanism.
- A qualifying purchase is completed.
- The provider confirms the purchase.
- The transaction meets the affiliate programme's terms.

Support creator attribution, affiliate provider, external product/experience, referral or click reference where available, confirmed transaction reference, commission rate or fixed amount, commission status and reversal/refund status.

A click is not a confirmed commission. A purchase must not be treated as payable until the affiliate provider confirms it according to the relevant programme terms.

Do not assume every provider supports creator-level attribution.

Affiliate commission is distinct from royalties for listening to Any Walks audio.

### 14.5 Hybrid agreements

A creator may have a combination of compensation types, for example:
- Fixed fee for creating a tour.
- Royalties for qualifying paid audio listening.
- Affiliate commission for qualifying ticket purchases.

Calculate each component independently. One event must not accidentally generate the same compensation twice.

The agreement must define which compensation models apply to which content and commercial events.

### 14.6 Multiple creators and revenue allocation

Any Walks must support tours, collections and experiences containing content from multiple creators.

For example:
- One creator writes historical stories.
- Another provides local recommendations.
- Another records audio.
- A lead guide assembles the final tour.

Content ownership and compensation rights remain attributable to the relevant creator.

Support explicit revenue allocation, such as:
- Fixed percentage shares.
- Fixed amount per qualifying event.
- Different rates for different content components.
- Separate fixed fees plus usage-based royalties.

Do not assume equal shares.

Every commercial allocation must reference an explicit agreement version. If allocation changes:
- Create a new agreement version.
- Preserve the previous version.
- Apply the correct version according to its effective date and terms.
- Do not retroactively change already accrued earnings without an authorised adjustment and audit record.

It must be possible to establish which creators contributed, which content was used, which agreement applied, what event generated revenue, how the amount was calculated and allocated, whether it was reversed or adjusted, and whether it was paid.

All adjustments require a reason and an audit trail.

### 14.7 Creator earnings dashboard

Design a future creator dashboard with:

**Overview**
- Total earnings.
- Pending earnings.
- Approved earnings.
- Available balance.
- Paid amount.
- Currency.

**Earnings by source**
- Fixed content fees.
- Audio royalties.
- Affiliate commissions.
- Other agreed compensation.

**Earnings by content**
Show which tours, stories, audio experiences or collections generated earnings.

**Transaction history**
Each record should include date, transaction type, content/experience, source event, amount, currency, status and any adjustment or reversal.

**Payout history**
Show payout reference, amount, currency, date initiated, current status and date completed where applicable.

For the trial, all figures and transactions must be clearly marked DEMO / SIMULATED / NOT PAYABLE. Do not present simulated balances as real money owed to a creator.

### 14.8 Future earnings and payout lifecycle

Design the complete future lifecycle, although real payouts are out of trial scope:

1. Qualifying commercial event occurs.
2. Event is recorded with a unique idempotency key.
3. Event is validated.
4. Applicable creator agreement is identified.
5. Earnings are calculated.
6. Earnings ledger entry is created.
7. Entry becomes pending if confirmation is required.
8. Refund, chargeback, provider confirmation or other relevant event is processed.
9. Earnings become approved or are reversed.
10. Approved balance becomes eligible for payout under the agreed rules.
11. Payout is initiated through an approved future payment provider.
12. Provider confirmation is received.
13. Payout status is updated.
14. Creator can see the final transaction in payout history.

Potential statuses:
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

Use only statuses with a defined business meaning and transition. Do not mark a payout as paid simply because a request was submitted.

### 14.9 Refunds, reversals and abuse prevention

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

Use idempotent event processing. A repeated webhook or event must not create duplicate earnings.

When an earning is reversed, preserve the original record and create a linked reversal or adjustment entry. Do not silently delete financial history.

Support manual review for suspicious or disputed events in the future. Do not implement invasive tracking that is unnecessary for the commercial purpose.

### 14.10 Data architecture

Inspect the current schema before deciding whether to add, extend or reuse tables.

Potential concepts, not mandatory table names:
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

Avoid duplicated data and unnecessary abstractions.

Creator-authored content remains attributable to its creator. Retain creator identity, ownership metadata, licence/permission basis, applicable agreement reference, exclusivity where relevant, effective dates, and publication/withdrawal status.

Distinguish permissions for displaying, distributing, audio playback, inclusion in a tour or collection, translation, transcription, summarisation, AI processing, derivative works, commercial use and exclusive use.

Do not assume that a general content licence authorises every AI or commercial use. Withdrawal, deletion, existing customer access and contractual obligations must be addressed in creator agreements.

Any real commercial launch requires appropriate legal review of creator terms, licensing, consumer terms, tax treatment and payment arrangements.

### 14.11 Trial implementation

Implement a useful functional Guide Discovery experience as described in Section 13.

For Creator Earnings, implement a demo experience using synthetic data:
1. Demo creator earnings dashboard.
2. Demo earnings by source.
3. Demo earnings by content.
4. Demo transaction history.
5. Simulated qualifying events.
6. Simulated refunds and reversals.
7. Simulated revenue allocation between creators.
8. Clear DEMO / NOT PAYABLE labels.

The demo must demonstrate business logic rather than merely display hard-coded decorative numbers.

Use deterministic fixtures and mocked events so the same test input always produces the same output.

### 14.12 Explicitly out of scope for the trial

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

Do not claim a demo balance is payable or create a live financial obligation from a demo event.

### 14.13 Trial tests and acceptance criteria

Guide Discovery:
- A guide profile displays only published, accessible content.
- Guide recommendations retain correct attribution.
- Multiple guides can recommend the same Place.
- Recommendations open the correct Place.
- A user can add a recommendation to an itinerary.
- Existing itinerary constraints are respected.
- Guide-authored recommendations are not presented as AI-generated content.
- AI suggestions are not falsely attributed to a guide.
- Exclusive content cannot be accessed by unauthorised users.
- Unpublished and removed content is not exposed through public search or APIs.
- Multi-creator collections preserve attribution.

Earnings:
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

Security:
- Creator private data is not exposed publicly.
- Financial demo data is properly isolated.
- Users cannot modify another creator's earnings.
- Backend access controls are enforced.
- No sensitive payout data is collected in the trial.
- No live payment or AI provider is called by automated tests.

### 14.14 Priority and deliverables

Recommended priority:

**Priority 1 - Guide Discovery**
- Guide profiles.
- Guide recommendations.
- Place relationships.
- Content collections.
- Itinerary integration.

**Priority 2 - Content and creator integrity**
- Ownership and attribution.
- Access control.
- Multiple creators.
- Exclusive content restrictions.

**Priority 3 - Earnings simulation**
- Compensation rules.
- Qualifying event model.
- Demo earnings ledger.
- Revenue allocation.
- Demo creator dashboard.
- Refund and reversal simulation.

**Priority 4 - Future commercial architecture**
- Agreement lifecycle.
- Real payment provider options.
- Real payout workflow.
- Tax and legal dependencies.
- Operational controls.

Do not let the future payment system delay useful Guide Discovery functionality.

Claude should:
1. Inspect the current repository and database schema.
2. Map these requirements against existing implementation.
3. Identify reusable entities and functionality.
4. Provide a gap analysis.
5. Propose minimal architecture changes.
6. Separate trial scope from future commercial scope.
7. Implement agreed trial-scope functionality.
8. Add deterministic tests and synthetic fixtures.
9. Update product and technical documentation.
10. Provide changed files, commit SHAs, branch names, test commands and actual results.
11. List unresolved product, legal, technical and operational decisions.

Do not stop at writing a design document. Implement agreed trial scope where the existing architecture supports it safely.

### 14.15 Existing project restrictions

All existing Any Walks restrictions remain in force:
- Do not merge the main application.
- Do not deploy the main application.
- Do not apply production database migrations.
- Do not change production Supabase settings, secrets or policies.
- Do not activate real payments or payouts.
- Do not use live AI in development or automated tests.
- Keep Creator Programme deployment separate from main application changes.
- Creator Programme deployment remains authorised only subject to its previously agreed privacy and release-readiness checks.
- Do not publish unfinished privacy documentation or open the creator form without the required checks.
- Do not change the controller identity placeholder before official launch.
- Do not make unapproved production changes.

### 14.16 Final response expected from Claude

Return:
1. Current implementation status.
2. Existing architecture and relevant database entities.
3. Gap analysis for Guide Discovery and Creator Earnings.
4. Proposed architecture and data model.
5. Exact trial features implemented.
6. Deferred commercial features.
7. Changed files and commit SHAs.
8. Tests executed and results.
9. Security and access-control findings.
10. Remaining decisions requiring product-owner approval.

Clearly distinguish implemented functionality, documented future architecture and assumptions. Do not claim a feature is complete unless it has been implemented and tested.