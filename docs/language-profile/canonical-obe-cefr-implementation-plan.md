# Canonical OBE and CEFR Implementation Plan

## Objective

Move the OBE and Language Profile system from the legacy parallel skill mappings to a canonical, target-first taxonomy, then add CEFR as a structured target-level alignment.

The final learner flow should be:

```text
Course activity
  -> assessment item
  -> canonical learning target
  -> category
  -> canonical skill
  -> evidence and mastery
  -> published target-set progress
  -> CEFR level history and promotion state
```

The initial visible profile excludes Vocabulary. Vocabulary data, Wordverse content, and existing database rows are preserved but remain outside the measured profile until a separate word-level model is approved.

## Non-Negotiable Decisions

1. `learning_targets` are the smallest measurable ability units.
2. A course activity does not create a new skill or target. It maps to an existing canonical target.
3. Categories organize targets under a skill. They are not free-form tags.
4. Tags are controlled, optional, cross-cutting metadata.
5. CEFR is a structured target-level relationship, not a free-form tag.
6. Percentage denominators use published, versioned target sets.
7. Target coverage and target mastery are separate measures.
8. The learner profile reads canonical mappings only after the cutover gate passes.
9. Legacy mappings are frozen before they are removed; they are not silently deleted before parity is proven.
10. A mapped response must not be duplicated across targets without an explicit attribution weight.

## Current State and Known Risks

### Current canonical pieces

The repository already contains:

- `learning_skills` with legacy parent/child hierarchy.
- `learning_targets` as a global target catalog.
- `assessment_items`, `assessment_attempts`, and `assessment_responses`.
- `assessment_item_skills` and `assessment_item_targets` as legacy item mappings.
- `learning_target_skill_mappings` as canonical target-to-skill ownership.
- `learning_taxonomy_nodes` as canonical category nodes.
- `learning_target_taxonomy` as target-to-category mapping.
- `learning_taxonomy_tags` and `learning_target_tags` as controlled tag data.
- Target-first profile aggregation and provenance-aware backfill.
- An admin review queue for finalized evidence items with incomplete legacy mappings.

### Current gaps

- Legacy item-to-skill and item-to-target mappings are still writable.
- The profile service still contains a legacy fallback path.
- The canonical OBE page is primarily create/classify oriented, not a full lifecycle manager.
- Target editing, archiving, merging, and dependency-aware removal are incomplete.
- The canonical target catalog has no CEFR alignment relationship.
- The current profile has no learner current-level state or level history.
- Progress is not calculated against a published, versioned level target set.
- Promotion readiness and learner acceptance are not modeled.
- Some current canonical rows originated from legacy backfill and need review provenance.
- Vocabulary remains in the database but is intentionally hidden from the visible profile and current skill selectors.

## Target Canonical Model

### Main skills

The initial visible profile has six measured skills:

1. Pronunciation
2. Grammar
3. Listening
4. Speaking
5. Reading
6. Writing

Vocabulary remains archived or hidden, not physically deleted, until a separate individual-word learning model is approved.

### Categories

Categories are reusable nodes owned by a main skill. They may be hierarchical, but the first release should keep depth shallow and intentional.

Example:

```text
Pronunciation
  -> IPA Sounds
  -> Word Stress
  -> Sentence Stress
  -> Intonation
  -> Connected Speech
  -> Accent and Intelligibility
```

### Learning targets

Every target must be:

- Atomic enough to assess independently.
- Learner-facing and observable.
- Mapped to exactly one primary skill.
- Optionally mapped to additional weighted skills only when the ability genuinely spans skills.
- Optionally mapped to one or more categories belonging to its selected skill.
- Uniquely named within the target type and normalized label.
- Lifecycle-managed as `DRAFT`, `ACTIVE`, or `ARCHIVED`.

Example:

```text
Target: Produce the /theta/ sound accurately in initial word position.
Primary skill: Pronunciation
Category: IPA Sounds
Tags: consonant, fricative, production, initial-position
```

### Tags

Tags must be controlled values grouped by facet. Recommended facets include:

- `mode`: recognition, perception, controlled production, transfer.
- `sound_class`: vowel, consonant, diphthong, fricative.
- `position`: initial, medial, final.
- `domain`: academic, workplace, everyday, social.
- `register`: formal, neutral, informal.
- `accent`: general, British, American.
- `activity_family`: quiz, dictation, shadowing, read-aloud, roleplay.

Tags must not be used to encode parent-child hierarchy or replace CEFR.

## Data Contract

### Canonical item mapping

The existing `assessment_item_targets` table can be retained during migration, but its meaning must become canonical:

```text
assessment_item
  -> one or more canonical learning targets
```

Each mapping should eventually support:

- target id
- attribution weight
- evidence mode
- mapping status
- mapping source
- created/updated by

If multiple targets are allowed, their attribution weights must sum to 100%. Otherwise the item must be restricted to one target.

### Canonical target ownership

```text
learning_target
  -> primary skill
  -> optional secondary skills with explicit weights
  -> category nodes
  -> controlled tags
```

The profile must not infer canonical ownership from an activity type, course name, or question format.

### CEFR alignment

Add a structured target-level alignment instead of a CEFR tag:

```text
learning_target_cefr_alignments
- learning_target_id
- cefr_level: A1, A2, B1, B2, C1, C2
- descriptor
- alignment_role: introduced, practised, expected, extended
- mastery_threshold
- minimum_evidence
- target_set_version
- status
- created_by
- reviewed_by
```

A single ability may have different descriptors at different levels:

```text
Target: Use /theta/ accurately

A2: Produce it in familiar words.
B1: Produce it consistently in connected speech.
B2: Maintain intelligibility during spontaneous speaking.
```

### Published target sets

CEFR percentages require a stable denominator. Add a publishable target-set concept:

```text
cefr_target_set_versions
- id
- cefr_level
- version_label
- status: DRAFT, PUBLISHED, RETIRED
- published_at
- published_by

cefr_target_set_members
- target_set_version_id
- learning_target_id
- skill_weight
- target_weight
- required_for_promotion
```

The learner's percentage must use the published set that was active when the level was started, or a formally migrated version. Adding a target to a draft set must not silently change a learner's denominator.

### Learner level state

Add explicit learner-level state:

```text
learner_cefr_states
- learner_id
- current_level
- target_set_version_id
- started_at
- status: ACTIVE, PROMOTION_REVIEW, COMPLETED

learner_cefr_history
- learner_id
- cefr_level
- target_set_version_id
- started_at
- completed_at
- completion_percentage
- promotion_decision
- snapshot_payload
```

The history snapshot must remain stable even if the taxonomy changes later.

## Phase 0: Freeze and Safety Gate

### Purpose

Stop the legacy model from changing while the canonical catalog is being finalized.

### Work

- Add a feature flag or server-side policy that prevents new writes to `assessment_item_skills` from ordinary creator flows.
- Keep existing legacy rows readable for audit only.
- Keep item-to-target writes available only through the canonical target picker.
- Disable automatic legacy backfill for new mappings.
- Preserve existing evidence and assessment item records.
- Create a migration ledger with counts before any destructive operation.
- Add an explicit admin-only escape hatch for audited repair work.

### Exit criteria

- No ordinary course creator action can create a new legacy skill mapping.
- All new assessment mappings require a canonical learning target.
- Existing legacy rows remain queryable and unchanged.
- A baseline export or database snapshot is available through the approved backup process.

### Rollback

Remove the write-freeze flag. No data deletion occurs in this phase.

## Phase 1: Canonical Skill and Category Inventory

### Purpose

Make the canonical hierarchy finite, explicit, and maintainable before target creation is expanded.

### Work

- Confirm the six visible skills.
- Keep Vocabulary hidden/archived without deleting its database rows.
- Remove legacy child skills from canonical selectors.
- Create only approved canonical category nodes.
- Add parent category support to the admin UI if nested categories are required.
- Add category lifecycle actions: edit, reorder, archive, dependency count.
- Prevent duplicate category slugs within one skill.
- Prevent assigning a category to a different skill without an explicit migration action.

### Exit criteria

- The OBE page shows only canonical visible skills.
- No new legacy subskills can be created through the canonical workflow.
- Every active category belongs to one visible main skill.
- Empty categories are visible only to admins as maintenance warnings, not in the learner profile.

## Phase 2: Learning Target Catalog

### Purpose

Create the finite, reviewed target catalog that defines what each skill measures.

### Work

- Add target create, edit, archive, restore, and merge workflows.
- Show target dependency counts before archive or merge.
- Require a learner-facing ability statement.
- Require a primary skill.
- Allow category selection only from the primary skill's categories.
- Add controlled tags through a searchable facet picker.
- Add target status and review state.
- Add duplicate detection using normalized label, target type, and semantic review warning.
- Keep target deletion disabled when evidence or item mappings exist; use archive or merge instead.
- Add bulk import/export only after validation and preview are available.

### Exit criteria

- Every active target has one primary canonical skill.
- Every target with a category has a category belonging to its skill.
- No learner denominator includes a draft or archived target.
- Admin can understand where a target is used before changing it.

## Phase 3: Assessment Activity Mapping

### Purpose

Make course activities consume the canonical catalog without allowing them to mutate it.

### Work

- Replace skill/subskill selectors in lesson and quiz editors with target search.
- Display target skill and category context in the picker.
- Allow one target by default.
- Allow multiple targets only with explicit weights and an explanation.
- Add an evidence-mode selector where the activity actually supports it.
- Keep course creator permissions limited to mapping items in content they can edit.
- Allow admins to review mappings globally.
- Add mapping status: `DRAFT`, `REVIEWED`, `PUBLISHED`, `RETIRED`.
- Remove automatic target classification from the item mapping save path.

### Exit criteria

- Every scored item intended for profile measurement has a canonical target mapping.
- No new item mapping depends on `assessment_item_skills`.
- A creator cannot create a shared target inline unless an explicit admin-approved workflow is added.
- Multi-target attribution is mathematically bounded and tested.

## Phase 4: Canonical-Only Profile Calculation

### Purpose

Stop profile scores from mixing legacy and canonical interpretations.

### Work

- Remove the legacy skill fallback from the learner profile service.
- Read only active canonical target-to-skill mappings.
- Read only active target-to-category mappings for visible skills.
- Exclude Vocabulary from the measured profile while preserving its data.
- Keep finalized lifecycle filtering.
- Keep target confidence, coverage, category, skill, and overall aggregation on one calculation path.
- Exclude unmapped evidence from the denominator and show the gap only in admin audit.
- Add canonical mapping provenance to internal diagnostics.

### Exit criteria

- A response cannot affect the profile without a canonical target mapping.
- A legacy-only item does not appear as measured learner ability.
- Target, category, skill, and overall totals reconcile.
- Refreshing the profile after a canonical mapping change updates the result deterministically.

## Phase 5: OBE Admin Rebuild

### Purpose

Turn `/admin/obe` into a real taxonomy and mapping maintenance console.

### Admin sections

1. **Skills**
   - six visible skills
   - status
   - target count
   - category count
   - evidence count

2. **Categories**
   - skill filter
   - nested category display
   - create/edit/reorder/archive
   - dependency preview

3. **Learning targets**
   - search and filters
   - skill/category/status filters
   - edit/archive/merge
   - target dependency counts
   - mapping provenance

4. **Activity mappings**
   - unmapped item queue
   - source preview
   - target picker
   - evidence mode
   - review status

5. **Mapping health**
   - active targets without a skill
   - active targets without a category where category is required
   - scored items without canonical targets
   - legacy mappings still used
   - orphan categories and tags

### Exit criteria

- Admin can maintain the entire canonical catalog without direct database edits.
- Every destructive-looking operation explains its dependencies and offers archive/reassign instead.
- The page distinguishes catalog maintenance from activity mapping.
- Creator and admin permissions are clear in the UI and enforced server-side.

## Phase 6: Data Migration and Parity Audit

### Purpose

Move existing supported course mappings to canonical targets and prove no learner evidence is lost.

### Work

- Produce a per-course item inventory.
- For each legacy item mapping, identify its canonical target mapping.
- Auto-migrate only unambiguous mappings.
- Send ambiguous items to the admin review queue.
- Compare pre-migration and post-migration evidence counts.
- Compare per-course, per-skill, and per-target counts.
- Confirm no finalized response was deleted or reassigned silently.
- Record every migration action and source.
- Keep the two priority courses as the first validation cohort.
- Leave other courses incomplete rather than guessing mappings.

### Exit criteria

- Priority courses have canonical item-to-target mappings.
- Every mapped response has a traceable canonical target.
- Legacy-only rows are either intentionally deferred or explicitly retired.
- The parity report has zero unexplained evidence loss.

## Phase 7: Legacy Decommission

### Purpose

Remove dependence on the old hierarchy only after the canonical cutover is proven.

### Work

- Confirm no application write path uses `assessment_item_skills` for profile mapping.
- Confirm no learner profile query falls back to legacy mappings.
- Change legacy tables to audit/read-only access if operationally possible.
- Archive incompatible legacy child skills.
- Remove legacy subskill selectors from all creator/admin flows.
- Preserve legacy rows in an audit archive or migration history.
- Drop legacy tables only in a separately approved destructive migration after backup and a defined recovery window.

### Exit criteria

- Canonical mapping health is green.
- No production route depends on legacy skill ownership.
- The rollback procedure is documented and tested before table removal.

## Phase 8: CEFR Target-Level Alignment

### Purpose

Add CEFR after the canonical target catalog and mapping flow are stable.

### Work

- Add controlled CEFR levels A1 through C2.
- Add target-to-CEFR alignment rows with level-specific descriptors.
- Add target-set versions and publish workflow.
- Assign target weights and promotion-critical flags.
- Validate that every published level has balanced skill coverage.
- Prevent a target from entering a published set without review.
- Keep CEFR aligned descriptors distinct from free-form tags.

### Exit criteria

- Every published level has a stable target set.
- Every published target has a reviewed descriptor.
- The denominator for a level is reproducible from its published version.
- Adding a draft target does not change existing learner percentages.

## Phase 9: Level-Aware Learner Profile

### Purpose

Connect the learner's current CEFR level to progress without destroying lifetime history.

### Work

- Add learner current-level state.
- Add level start and completion dates.
- Add selected-level profile view.
- Calculate level progress from mastered targets in the active published target set.
- Keep confidence, coverage, and mastery separate.
- Preserve previous level snapshots.
- Add a level journey timeline.
- Show current level, previous level, next level, and remaining targets.
- Keep Vocabulary outside the initial visible measured skills.

### Recommended promotion gate

Do not promote from one percentage alone. Use a configurable rule such as:

```text
overall mastered target percentage >= configured threshold
and every active skill meets its minimum floor
and required target evidence depth is satisfied
```

Promotion should initially produce a `PROMOTION_REVIEW` state. Learner acceptance can be added after the data and rule are trusted.

## Phase 10: Verification and Production Gate

### Automated checks

- Typecheck
- Lint
- Production build
- Target-first unit tests
- CEFR denominator tests
- Published target-set immutability tests
- Mapping parity tests
- Permission and RLS tests
- Migration idempotency checks

### Data checks

- No active target without a primary skill.
- No target category belonging to another skill.
- No published CEFR set with duplicate targets.
- Target weights are valid.
- Multi-target item weights sum to 100%.
- No finalized response is lost during migration.
- No legacy-only item affects learner profile after cutover.
- No empty learner category is displayed.

### UI checks

- Admin can create, edit, archive, and inspect dependencies.
- Creator can only map activities they own or can edit.
- Learner can switch levels and see the complete selected-level view.
- Empty levels show a deliberate no-data state.
- Mobile and desktop layouts remain usable.
- Screen-reader labels identify skill, level, category, and target scope.

## Rollback Strategy

Rollback must be phase-specific:

- Phase 0: disable the freeze flag.
- Phase 3: restore the previous mapping UI while canonical rows remain intact.
- Phase 4: restore legacy profile reads only behind an emergency feature flag.
- Phase 6: restore mappings from the migration ledger; never reconstruct from UI state.
- Phase 7: do not drop legacy tables until the recovery window expires.
- Phase 8: retire a CEFR target-set version without changing historical snapshots.

No rollback path should delete learner attempts or responses.

## Implementation Order Summary

```text
1. Freeze legacy writes
2. Finalize six visible skills and canonical categories
3. Build target lifecycle management
4. Switch activity mapping to canonical targets
5. Rebuild and harden `/admin/obe`
6. Migrate and audit priority-course mappings
7. Switch profile to canonical-only reads
8. Decommission legacy fallback and selectors
9. Add CEFR target alignments and published target sets
10. Add learner level view and promotion review
11. Run production and data integrity gates
```

## First Implementation Slice

The first coding slice should not add CEFR yet. It should implement the canonical foundation:

1. Freeze legacy mapping writes.
2. Add canonical skill/category/target lifecycle contracts.
3. Define the fixed target catalog schema and validation rules.
4. Rebuild the OBE admin page around canonical targets.
5. Add canonical activity mapping with provenance.
6. Add mapping-health queries and parity checks.

Only after this slice is verified should CEFR tables and level-aware progress be implemented.

## Definition of Done

The canonical migration is complete when:

- The learner profile cannot read legacy skill ownership.
- The OBE page can maintain the canonical catalog without direct database edits.
- Course creators map activities to existing canonical targets.
- Every profile score can be traced to finalized evidence and a canonical target.
- Priority-course parity has zero unexplained evidence loss.
- Legacy mappings are read-only audit data or have been safely retired.

The CEFR implementation is complete when:

- Every published target set is versioned and reproducible.
- Target-level CEFR descriptors are reviewed and active.
- Learner progress is calculated only from the selected level's published target set.
- Level history remains available after promotion.
- Promotion is a reviewable state transition, not an opaque percentage side effect.
