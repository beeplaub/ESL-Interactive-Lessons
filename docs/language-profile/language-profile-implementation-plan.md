# Language Profile Implementation Plan

## Goal

Build a learner-facing language profile whose scores are derived from learning-target evidence, then aggregated into categories, skills, and the overall profile. Raw response detail remains available in the data layer but is hidden from the learner-facing profile for the first release.

## Audit Summary

The repository already has the core evidence pipeline:

```text
quiz question / lesson activity
  -> assessment_item
  -> assessment_attempt
  -> assessment_response
```

Assessment items currently have parallel mappings to skills and learning targets:

```text
assessment_item -> assessment_item_skills -> learning_skills
assessment_item -> assessment_item_targets -> learning_targets
```

The main gaps are:

- Skill confidence is calculated directly from recent responses rather than from target confidence.
- Learning targets have no canonical target-to-skill relationship.
- Canonical category and controlled-tag tables now exist, but target-tag attachments and the review workflow are not complete.
- The learner route includes course Can-Do and recent-answer detail even though the initial profile scope is summary-only.
- Response status and grading status are not filtered before profile aggregation.
- Overall score and skill confidence use different calculation models.
- The repository's generated database types are older than the live OBE schema, so the new taxonomy tables need an explicit typed boundary until the full generated file is refreshed.

### Live data snapshot (2026-12-01)

The configured Supabase project currently reports:

| Dataset | Count |
|---|---:|
| Active skills | 43 |
| Top-level skills | 10 |
| Active learning targets | 119 |
| Assessment items | 4,641 |
| Active assessment items | 4,528 |
| Assessment attempts | 384 |
| Finalized attempts | 371 |
| Assessment responses | 1,941 |
| Finalized responses | 1,921 |

Mapping quality is intentionally partial for the first rollout; only the two priority courses are complete:

- `30 Days to Confident English Pronunciation` and `English for University and Career Success` are fully mapped at the course-linked assessment-item and evidence-item level.
- Across the remaining data, 1,053 active assessment items have an incomplete target/skill mapping: 997 have neither mapping, 10 have only a target, and 46 have only a skill.
- 685 distinct finalized evidence-bearing items remain incomplete: 677 have neither mapping and 8 are partially mapped. Of these, 155 are course-linked outside the priority courses and 530 have no current course placement.
- The original 730-item evidence backlog was the pre-priority baseline; it is no longer the current count after the two-course rollout.
- 116 of 119 active targets currently have canonical skill mappings. The remaining three active targets have no mapped assessment items and no learner evidence, so they are review-only catalog rows rather than missing learner data.
- The taxonomy migration is now applied: 33 category nodes, 302 target-to-skill rows, 322 target-to-category rows, and six active controlled taxonomy tags. Target-tag attachments currently contain 28 rows. Category mappings now carry `LEGACY_BACKFILL` or `MANUAL` provenance; legacy rows that do not match a score-eligible skill remain preserved for audit but are excluded from rollups.
- 116 targets currently have canonical skill mappings. The remaining three active targets have no item mappings and no learner evidence, so they are review-only catalog rows rather than missing learner data.
- Legacy backfill mappings are marked separately from admin-confirmed mappings; only the primary legacy mapping and explicitly confirmed secondary mappings feed learner skill rollups.
- The live mapping provenance audit currently has 116 primary skill mappings and 186 withheld legacy secondary rows; no manual secondary mappings exist yet. Category provenance contains 312 legacy rows and 10 manual rows.

Lifecycle values were also verified against the live database:

- 371 attempts are `FINALIZED`; 13 are `PENDING_REVIEW`.
- 1,921 responses are `FINALIZED`; 20 are `PENDING_REVIEW`.
- Finalized responses have no non-positive `maximum_points` rows.
- The stricter scoring slice contains 1,914 finalized responses with positive maximum points; 315 distinct evidence-bearing items currently have a score-eligible canonical mapping, covering 10 learners.
- Current attempt sources are `LESSON_ACTIVITY` and `QUIZ`.

The unmapped evidence queue is mixed content, not a single safe auto-mapping class: the 730 items include 519 quiz questions plus 211 lesson-activity questions across MCQ, short answer, true/false, oral response, gap fill, matching, and other activity types. Content type alone must not be converted into a language target; review remains required.

This makes mapping backfill a prerequisite for complete profile coverage, not for the first learner-facing flow. Existing evidence must not be silently interpreted as measured language ability when its target mapping is missing; unmapped evidence remains outside the visible denominator until reviewed.

## Product Scope

### Initial learner-facing profile

- Overall profile confidence
- Skill overview
- Selected skill breakdown
- Category summaries
- Learning-target status
- Progress trend
- Evidence mix summary
- Evidence dimensions
- Target coverage

### Deferred from the learner-facing profile

- Raw answer detail
- Evidence drawer or evidence page
- Course-wise breakdown
- Individual response feedback

The deferred data remains queryable for future evidence detail and internal review.

## Canonical Taxonomy

```text
Skill
  -> optional category node
  -> learning target
  -> evidence records
```

Tags are orthogonal filters, not the only hierarchy:

```text
Pronunciation
  -> IPA Sounds
  -> /theta/ production
  -> tags: ipa, consonant, fricative, production
```

The model should support one target belonging to one primary skill and, when needed, additional weighted skills. A target may have multiple categories and controlled tags.

Assessment-item attribution is currently one-to-one: the live audit found 3,537 item-to-target mappings and zero items mapped to multiple learning targets. If multi-target items are introduced later, the schema and calculator must add an explicit per-target attribution weight (or reject the item from profile scoring); a response must not be silently duplicated across targets.

## Score Contract

### Valid evidence

Only responses whose attempt and grading lifecycle are valid are included:

- attempt status is `FINALIZED`
- response grading status is `FINALIZED`
- response is not void
- required lifecycle fields and a valid submission timestamp are present
- assessment item is active
- target and skill mappings are active

### Target confidence

Each valid response is normalized as:

```text
earned_points / maximum_points
```

Repeated evidence is aggregated with documented recency weighting and a maximum recent evidence window. Evidence depth affects confidence, but missing evidence is not treated as a zero score.

### Coverage

Coverage is separate from confidence:

```text
covered active, skill-mapped targets / total active, skill-mapped targets * 100
```

Targets that are still only catalog entries and have no active skill mapping are not part of the learner denominator. An unmeasured mapped target is shown as no evidence, not as a failed target.

### Category and skill confidence

```text
target confidence
  -> category weighted mean
  -> skill weighted mean
  -> overall weighted mean
```

The same normalized target result must feed every higher-level summary. Raw response totals must not be used as a second competing score model.

### Status bands

The product vocabulary is:

- `Building`: insufficient or early evidence
- `Developing`: partial or inconsistent performance
- `Secure`: consistent target attainment
- `Strong`: high and consistent performance with sufficient evidence

The codebase must use these labels consistently; `Emerging` should not appear in the learner profile unless the product explicitly adopts it.

## Phase Plan

### Phase 1: Calculation foundation

- Add pure target-first aggregation functions.
- Define valid-response filtering.
- Separate confidence from coverage.
- Add unit tests for empty, partial, repeated, invalid, and multi-mapped evidence.

### Phase 2: Taxonomy foundation

- Add canonical target-to-skill mappings.
- Add reusable category nodes.
- Seed controlled tag facets and add target-tag mappings.
- Backfill safe relationships from existing item mappings without deleting existing mappings.
- Add admin audit counts for orphan targets and unmapped items.

### Phase 3: Server profile service

- Add one server-side `getLanguageProfile(userId)` service.
- Read only finalized learner evidence.
- Return a stable DTO for the learner page.
- Add query error handling, pagination/limits, and generated database types.

### Phase 4: Learner UI integration

- Replace hardcoded profile values with the DTO.
- Hide raw evidence and course detail from the initial learner view.
- Render only categories with data.
- Make every chart use the same DTO values.
- Add loading, no-evidence, partial-coverage, and error states.

### Phase 5: Verification and rollout

- Validate Pronunciation with real mapped targets first.
- Compare target and skill results against hand-calculated fixtures.
- Verify Vocabulary, Grammar, Listening, Speaking, and Reading.
- Test desktop/mobile layouts and accessibility.
- Roll out behind a feature flag or controlled learner cohort.

## Exit Criteria

The profile is production-ready only when:

- every displayed score has a traceable calculation path;
- target, category, skill, and overall counts are internally consistent;
- invalid or pending evidence cannot affect scores;
- no-data categories are hidden or explicitly marked;
- learner-facing raw evidence remains hidden in the initial release;
- calculation tests and integration tests pass;
- the live route no longer depends on hardcoded profile values.

## Finalized Execution Sequence

1. **Source and migration parity**: keep the local migration history identical to the applied live Language Profile history, preserve unrelated worktree changes, and require a clean diff check.
2. **Evidence coverage gate**: review the remaining 685 finalized evidence-bearing items with incomplete mappings through the source-linked admin queue. Do not infer a target from activity type alone.
3. **Taxonomy completeness**: decide the three unused active targets, attach controlled tags only after target review, and resolve or explicitly retire incompatible legacy category rows.
4. **Calculation and UI verification**: add integration fixtures for target, category, skill, overall, trend, evidence mix, and coverage consistency; verify no-data facets stay hidden and raw evidence stays learner-hidden.
5. **Production gate**: restore or intentionally replace the deleted `next.config.mjs`, run the production build in a writable environment, smoke-test `/language-profile`, and then roll out behind a controlled learner cohort.

The next implementation action is the main learner-flow verification. The first rollout mapping scope is limited to `30 Days to Confident English Pronunciation` and `English for University and Career Success`; other course mappings remain intentionally deferred. When a deferred item receives an explicit, reviewed learning-target mapping later, the existing profile calculation will include it automatically after refresh.

## Implementation Status

### Completed in the current phase

- Added target-first confidence, coverage, and band calculations.
- Added lifecycle filtering for finalized evidence.
- Made missing lifecycle status and invalid submission timestamps ineligible for profile evidence.
- Added unit coverage for invalid evidence, no evidence, coverage, categories, and bands.
- Added and applied the taxonomy migration for canonical target-to-skill mappings, category nodes, and controlled tags.
- Added mapping provenance so broad legacy item metadata cannot silently inflate secondary skill scores.
- Added category-mapping provenance so legacy category backfills remain auditable and manual classifications are distinguishable.
- Applied the provenance migration live and verified the learner rollup now excludes unconfirmed legacy secondary skill rows.
- Added canonical target skill/category readiness metrics to the admin mapping audit.
- Added finalized-evidence mapping metrics so the unmapped review queue is visible separately from catalog readiness.
- Added a source-linked admin review queue for finalized evidence items that are missing a skill or learning-target mapping, without exposing learner responses.
- Made the review queue source-filtered and paginated so the complete unmapped set can be processed rather than only a preview slice.
- Added direct quick classification controls to each unmapped evidence item, while preserving links to the full lesson or quiz editor.
- Restricted canonical taxonomy synchronization to the admin review workflow; ordinary lesson/quiz metadata edits no longer initialize global target ownership.
- Added a server profile adapter with a legacy mapping fallback.
- Made the legacy fallback obey the same primary-only provenance rule as canonical mappings.
- Wired the learner route to the new summary dashboard and removed raw evidence/course detail from the active learner render.
- Removed the legacy learner route implementation entirely and added a profile-specific retry error state.
- Changed the admin mapping audit to use bounded pagination instead of a 2,000-item cap.
- Completed and verified the first rollout mappings for `30 Days to Confident English Pronunciation` and `English for University and Career Success`; no other course was included in this mapping migration.

### Remaining gates

- Backfill and review the remaining finalized evidence-bearing items outside the two priority rollout courses; this broader queue is intentionally deferred for the next course-by-course workstream.
- Review the three active catalog targets without canonical skill mappings. They currently have zero items and zero evidence, so they must not be auto-assigned from their labels.
- Attach the six seeded controlled tags through the admin workflow only after target-level review; tag filters remain non-scoring metadata.
- Review the 185 preserved legacy category rows that are not compatible with score-eligible target skills; they are intentionally excluded from learner rollups until explicitly corrected or retired.
- Process the deferred evidence review queue through the source editors; each reviewed item must receive a deliberate skill and learning-target mapping before it contributes to learner scores.
- Add evidence-dimension metadata before showing a dimension chart; the current schema has no reliable perception/production/listening-dimension field, so the UI must not invent one.
- Keep multi-target assessment attribution disabled until an explicit per-target weight contract is added; the current production dataset is one-target-per-item.

### Newly completed in this phase

- Added paginated/chunked profile reads so PostgREST row caps do not silently truncate active items, attempts, or responses.
- Added write-through synchronization for OBE and quiz metadata saves once the taxonomy tables exist.
- Added admin actions for creating category nodes/tags and saving a target's canonical skill/category/tag classification.
- Added migration-aware admin taxonomy controls; category/tag/classification UI is hidden behind a clear migration notice until the tables exist.
- Made legacy mapping sync initialize only unmapped targets, so canonical target ownership is not overwritten by later item edits.
- Added cumulative, target-derived progress trend and evidence-source mix to the server DTO and learner UI.
- Verified a production build in a writable temporary copy with the committed Next configuration; the built `/language-profile` route responds with `200 OK` without a server error.
- Rebuilt after the admin taxonomy UI integration; production build completed successfully again.
- Verified live lifecycle values match the calculation contract: only `FINALIZED` attempts/responses are included.
- Applied and verified the category-mapping provenance migration without deleting legacy rows.
- Seeded six controlled taxonomy tags live without auto-attaching them to learning targets.
- Made the admin target-classification form stateful: existing skill/category/tag mappings load when a target is selected, and category choices are limited to the selected skills.
- Made target classification writes atomic through a service-role-only database function, so a failed category or tag write cannot leave partial mappings.
- Added controlled tag aggregation to the canonical profile DTO and learner breakdown; tag facets reuse target evidence, remain separate from the overall score, and are hidden when they have no measured data.
- Refreshed the generated public database type contract from live Supabase schema and preserved the repository's existing `SlideType` compatibility alias.
- Added and applied an explicit privilege lockdown for the atomic classification RPC; only `service_role` can execute it, while `anon` and `authenticated` are denied.
- Made trend, evidence mix, and coverage follow the selected skill; unmapped finalized responses are excluded from profile visualizations as well as score aggregates.
- Added a regression test proving multi-skill targets contribute to each mapped skill without being counted twice in the overall profile.
- Validated admin review mappings against active skills and targets before writing item-level relationships.
- Repaired activity-to-target mapping keys for the priority courses and verified that every course-linked active assessment item and evidence response in both courses has a target and skill mapping.

### Live migration verification

The taxonomy migration is applied to the configured Supabase project. All five taxonomy tables have row-level security enabled with readable policies and admin-only write policies. The learner service now prefers canonical target mappings and falls back to legacy item mappings only when the canonical tables are unavailable. The atomic classification RPC is explicitly executable only by `service_role`.

The remaining data-quality gate is deliberate, not a runtime blocker: mappings outside the two priority rollout courses remain deferred, three active catalog targets have no item or evidence, and multi-target assessment attribution remains disabled. The two priority courses are fully mapped at the course-linked item/evidence level. Deferred rows must be reviewed or retired before they are allowed into learner scoring. Existing project-wide Supabase advisor warnings are unrelated to these new tables and should be handled as a separate security/performance cleanup stream.

The current worktree also shows `next.config.mjs` as deleted outside this implementation. The committed configuration is required for the verified App Router production build and must be restored or intentionally replaced before deployment.
