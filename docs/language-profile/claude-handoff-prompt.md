# Claude Handoff Prompt: Language Profile A-to-Z

Copy the full prompt below into Claude when handing over the Language Profile work. It is intentionally explicit. Do not shorten the constraints, because the project contains live learner data, Supabase migrations, legacy taxonomy, and a large uncommitted worktree.

---

## Prompt

You are taking over the Language Profile project inside the BrenUp ESL platform. Your job is to understand the existing design and implementation, preserve the existing application, and complete the Language Profile system from the current state to a safe production-ready state.

Do not treat this as a greenfield feature. It is a partially implemented canonical measurement system inside an existing Next.js, TypeScript, Supabase, R2, and Tailwind application. Existing learner flows, creator permissions, lesson IDs, quiz IDs, course placements, media URLs, authentication, RLS, and content rendering must remain compatible.

## 1. Mission

Build and finish a defensible Language Profile system that can answer:

1. What language ability is being measured?
2. Which language object is being measured?
3. Which learner behavior or action is being measured?
4. Which activity or assessment item produced the evidence?
5. How does evidence roll up into a target-action score?
6. How does that score roll up into category, skill, and overall profile views?
7. How much of a course is covered by the catalog?
8. How much of the covered course content has the learner attempted?
9. How well did the learner perform on the evidence they produced?
10. How much of a published CEFR level target set has the learner demonstrated?
11. Which evidence, mappings, and versioned rules explain every displayed percentage?

The final system must be explainable, auditable, version-aware, safe for existing data, and usable by both administrators/course creators and learners.

## 2. Repository and safety rules

Repository:

`/Volumes/Transcend/ESL App`

Read and obey the repository `AGENTS.md` before editing anything.

Important rules:

- Never read, print, expose, commit, or send `.env.local`, service-role keys, R2 secrets, or private learner data.
- Never modify live Supabase data without explicit confirmation and a clearly scoped, reversible operation.
- Never delete learner evidence, attempts, responses, courses, lessons, activities, questions, accounts, or media as part of ordinary implementation.
- Do not hand-edit production database records as a substitute for an admin workflow.
- Preserve RLS and authorization boundaries.
- Server actions and API routes must perform fresh authorization checks.
- Do not let AI-generated output change permissions, publication state, RLS, or unrelated records.
- Existing AI generation must continue through the existing `callGemini` path. Do not create a second AI pipeline.
- Use existing semantic design tokens and existing component patterns.
- Keep changes small and reviewable.
- Use `apply_patch` for manual code edits.
- Do not reset, checkout, or revert unrelated user changes.
- Do not amend commits unless explicitly requested.
- Do not push or deploy unless explicitly requested.
- Before claiming a change is complete, run:
  - `npm run typecheck`
  - `npm run lint`
  - `npm run build`
  - relevant unit/integration tests

If a destructive operation is proposed, stop and explain the exact scope, affected tables, rollback plan, and whether it is local or live. Do not execute it silently.

## 3. Source-of-truth documents

Read these documents first, in this order:

1. `docs/language-profile/language-profile-master-map.md`
2. `docs/language-profile/canonical-obe-cefr-implementation-plan.md`
3. `docs/language-profile/language-profile-implementation-plan.md`
4. `docs/language-profile/learner-profile-and-cefr-data-flow.md`
5. `docs/language-profile/language-profile-taxonomy-plan.md`
6. `docs/language-profile/learning-target-catalog-draft.md`
7. `docs/language-profile/pronunciation-learning-target-catalog.md`

The Master Map is the authoritative product/design baseline. Supporting documents must be reconciled against it before implementation continues.

The Master Map explicitly says that it does not itself authorize destructive migration, legacy deletion, production cutover, or automatic CEFR promotion.

## 4. Canonical product model

The canonical hierarchy is:

```text
Skill
  -> Category
    -> Learning target
      -> Optional scope/content tag
        -> Action component
          -> Lesson outcome
            -> Activity
              -> Assessment item or performance task
```

The learner runtime flow is:

```text
Practice source
  -> Activity and assessment item
  -> Attempt and response
  -> Evaluation
  -> Finalized evidence
  -> Target-action score
  -> Category rollup
  -> Skill rollup
  -> Language Profile
```

CEFR is a separate alignment and history layer:

```text
Published target or target-action unit
  -> Structured CEFR descriptor
  -> Versioned published target set
  -> Learner level denominator
  -> Level progress and history
  -> Promotion eligibility and review
```

## 5. Definitions that must not be conflated

### Skill

A broad learner-facing capability, such as Pronunciation, Grammar, Listening, Speaking, Reading, or Writing.

The initial visible profile contains six measured skills:

1. Pronunciation
2. Grammar
3. Listening
4. Speaking
5. Reading
6. Writing

Vocabulary may remain in the database for future work but is intentionally outside the initial visible measured profile unless the product owner changes that decision.

### Category

A grouping layer inside a skill. Examples for Pronunciation may include segmental sounds, vowels, consonants, stress, rhythm, intonation, connected speech, and intelligibility.

Categories organize targets. They are not themselves learner evidence units unless the product explicitly defines a category-level assessment.

### Learning target

The smallest useful reusable language object being tracked.

A target names what the learner is learning or demonstrating. It must be verb-free and reusable across multiple courses and assessment items.

Examples:

- Voiceless dental fricative `/theta/`
- Word-initial consonant cluster `/str/`
- Primary stress on the first syllable of a multisyllabic word
- Rising intonation in a yes/no question
- Past-tense `-ed` ending realized as `/t/`

A target must not permanently contain a specific question, a fixed course, a lesson script, or an action verb.

### Scope or content tag

An optional refinement of a target, such as `/t/`, `/theta/`, word-initial, word-final, stressed syllable, weak form, or a specific contrast.

Scope is not a replacement for the target. It makes a target more precise without embedding an assessment behavior in it.

### Action component

The learner behavior being measured against the target.

Examples:

- Identify
- Distinguish
- Recognize
- Locate
- Produce
- Form
- Use
- Correct
- Transform
- Interpret
- Infer
- Summarize
- Evaluate
- Interact
- Organize
- Clarify
- Plan
- Revise
- Edit
- Transfer

The same target with different actions represents different measurable abilities:

```text
/theta/ + Identify
/theta/ + Distinguish
/theta/ + Produce
/theta/ + Transfer
```

Actions are reusable catalog objects. They are not generated from a score. They are selected by the creator during activity/question mapping.

The action catalog is global, but skill applicability is filtered. For example:

- Pronunciation: Identify, Distinguish, Produce, Transfer
- Grammar: Recognize, Form, Use, Correct, Transform, Transfer
- Listening: Identify, Distinguish, Interpret, Infer, Summarize
- Speaking: Produce, Interact, Organize, Clarify, Transfer
- Reading: Identify, Locate, Interpret, Infer, Evaluate
- Writing: Plan, Organize, Produce, Revise, Edit, Transfer

### Lesson outcome

A contextual statement of the intended result, combining target, action, and context. It supports curriculum reporting and lesson design but must not automatically score the learner profile.

### Activity

An opportunity for practice or assessment. The activity type alone must never infer the language target.

### Assessment item

A question or performance task inside an activity. The creator explicitly maps it to one or more target-action units.

### Evidence

Evidence is not simply a score. The system should create a finalized evidence record after the response has been evaluated.

Minimum evidence context includes:

- learner
- attempt
- response
- assessment item
- earned points
- available/max points
- evaluation or rubric result
- target
- action
- scope, when applicable
- provenance/source
- timestamps
- lifecycle status

Unmapped, pending, invalid, or voided evidence must be retained for audit but excluded from profile denominators and score rollups.

## 6. Creator mapping workflow

The creator workflow should happen in the Lesson Builder/activity/question mapping surface, not in the learner profile.

Expected flow:

1. Creator opens a lesson or activity.
2. Creator opens the Outcomes or outcome-and-scoring mapping surface.
3. If no assessment items/questions exist, show a clear empty state such as `No items yet`. Do not show misleading target dropdowns.
4. Once questions/items exist, show one mapper per item.
5. Creator selects a skill.
6. Category options filter to that skill.
7. Learning targets filter to that skill and optionally category.
8. Action options filter to actions applicable to that skill.
9. Creator selects target and action.
10. Creator may add optional scope/content text.
11. Creator saves the target-action mapping.
12. Server validates that:
    - target is active and published;
    - target has a primary canonical skill;
    - action is active and published;
    - action is applicable to the target's canonical skill;
    - scope is normalized safely;
    - creator is authorized to edit the relevant course/lesson/activity.

The mapping must not be inferred from course title, activity type, question format, or historical legacy metadata.

## 7. Scoring and percentage rules

Keep these metrics separate.

### Course coverage

How much of the relevant published target or target-action catalog the course designer covers.

```text
course coverage = targets or target-action units included by the course
                  / relevant published catalog denominator
```

This is a course-design metric, not a learner score.

### Learner attempt coverage

How many relevant target-action units have at least one qualifying evidence record.

```text
attempt coverage = target-action units with qualifying evidence
                   / relevant denominator
```

### Performance or mastery

How well the learner performed on evidence that exists. Missing evidence must not silently become zero mastery.

### Confidence

The current implementation uses a recency/depth-aware confidence model. Keep this distinct from the future CEFR mastery score until the product owner approves a final mastery contract.

### Skill health

The future skill-health display should explain at least:

- evidence coverage
- performance/mastery
- evidence depth
- confidence
- missing target-action units
- CEFR level and denominator, when applicable

Do not collapse all of these into one unexplained percentage.

## 8. CEFR requirements

CEFR must be implemented as structured data, not as an uncontrolled text tag.

The intended model includes:

### Target-level alignment

`learning_target_cefr_alignments`

Expected concepts:

- learning target
- CEFR level A1 through C2
- descriptor
- alignment role: introduced, practised, expected, extended
- mastery threshold
- minimum evidence
- target-set version
- status
- reviewer/provenance

### Published target-set versions

`cefr_target_set_versions`

Expected concepts:

- CEFR level
- version label
- DRAFT, PUBLISHED, RETIRED status
- published timestamp
- publisher

### Target-set members

`cefr_target_set_members`

Expected concepts:

- target-set version
- learning target or target-action unit
- skill weight
- target weight
- promotion-critical flag

### Learner state and history

Expected concepts:

- current CEFR level
- active target-set version
- start date
- completion date
- promotion review state
- immutable historical snapshots

Adding a draft target must not silently change an existing learner's denominator.

Do not implement automatic promotion from one percentage alone. Promotion should be a configurable review gate using coverage, mastery, skill minimums, required targets, evidence sufficiency, and human review where appropriate.

## 9. Current implementation inventory

Important current files:

- `app/language-profile/page.tsx`
  - learner-facing route
- `components/LanguageProfileDashboard.tsx`
  - current learner profile UI
- `lib/languageProfileCalculations.ts`
  - pure calculation and rollup logic
- `lib/languageProfileService.ts`
  - server-side Supabase reads and profile DTO construction
- `lib/languageProfileTaxonomy.ts`
  - taxonomy helpers
- `app/admin/obe/page.tsx`
  - admin OBE review/catalog page
- `app/admin/obe/actions.ts`
  - admin target, category, tag, classification, and assessment mapping actions
- `components/AssessmentMetadataEditor.tsx`
  - creator-side skill/category/target/action mapper
- `components/LearningTargetCatalog.tsx`
  - admin target catalog and lifecycle controls
- `components/LearningTargetClassificationForm.tsx`
  - target skill/category/tag classification
- `components/AssessmentMappingQuickForm.tsx`
  - admin review queue mapping surface
- `supabase/migrations/20261201071637_language_profile_taxonomy_foundation.sql`
  - taxonomy foundation
- `supabase/migrations/20261201073856_language_profile_mapping_provenance.sql`
  - mapping provenance
- `supabase/migrations/20261201082309_language_profile_category_mapping_provenance.sql`
  - category provenance
- `supabase/migrations/20261201085022_language_profile_atomic_classification.sql`
  - atomic classification
- `supabase/migrations/20261201092204_lock_language_profile_classification_rpc.sql`
  - RPC privilege lockdown
- `supabase/migrations/20261202130000_action_catalog_and_target_action_mapping.sql`
  - action catalog and target-action mapping
- `tests/language-profile-calculations.test.mjs`
  - calculation regression tests

## 10. Current implementation status

Already implemented or substantially implemented:

- Master design map and rendered visual map.
- Canonical six-skill profile definitions.
- Target-first taxonomy foundation.
- Category and controlled tag support.
- Target lifecycle/review states.
- Mapping provenance.
- Action catalog and skill-specific action applicability.
- Creator target-action mapper in the lesson builder path.
- Admin mapping review queue.
- Paginated/chunked reads to avoid PostgREST row-cap truncation.
- Finalized lifecycle filtering.
- Target/category/skill/overall rollups.
- Coverage separate from confidence.
- Progress trend.
- Evidence-source mix.
- Learner-facing raw evidence hidden from the initial profile view.
- Calculation regression tests.
- Typecheck, lint, and production build currently pass.

## 11. Known gaps and risks

### A. Action data is ahead of action-aware scoring

The action catalog, skill mappings, UI, validation, and persistence exist. However, verify whether the profile service and calculation engine read `assessment_item_target_actions` and calculate by target-action unit. If they only read `assessment_item_targets`, finish the action-aware evidence contract before claiming the canonical model is complete.

### B. CEFR is still mainly planned

Do not claim the CEFR learner-level system is complete until the structured alignment tables, versioned target sets, learner state/history, denominator logic, and tests exist.

### C. Catalog is not final

The pronunciation catalog has many atomic rows, and the broader catalog draft contains candidates across skills, but they are editorial drafts. They are not automatically publishable database seeds.

The pronunciation course-derived section currently documents extraction from eight available narration scripts, not a verified complete extraction of every slide/narration script in the full course. If the full course has hundreds of slides, inspect every available source and record traceability. Do not claim full coverage without evidence.

### D. Legacy migration is incomplete

The implementation plan records that only two priority courses were mapped in the first rollout and that many assessment/evidence items remain unmapped or partially mapped. Do not infer targets from activity type. Review ambiguous items manually.

Legacy fallback and legacy mappings must be frozen, audited, and only then retired. Do not delete legacy rows simply to make dashboard counts look clean.

### E. OBE lifecycle is incomplete

The OBE page has create/classify/review/publish/archive foundations, but full dependency-aware edit, merge, replacement, versioning, impact preview, and CEFR target-set management remain to be completed.

### F. Catalog display is bounded

The current target catalog intentionally displays the first 40 matching results and asks the admin to search to narrow the list. Replace this with robust pagination or virtualization before calling the catalog production-ready for hundreds of targets.

### G. Worktree is not clean

The repository currently contains many unrelated modified and untracked files. Treat the existing worktree as user-owned. Do not revert unrelated files. Before release, isolate Language Profile changes into a clean reviewable change set.

## 12. Data snapshot caveat

The implementation plan contains a documented Supabase snapshot dated 2026-12-01, including counts such as active skills, active targets, assessment items, attempts, responses, and incomplete mappings.

Treat those counts as a historical documentation snapshot, not as guaranteed current live truth. If current counts are needed:

1. Ask for permission to inspect live data if the operation could expose sensitive information.
2. Use read-only, bounded, aggregate queries only.
3. Never print learner private data or service-role credentials.
4. Report query time and scope.
5. Do not mutate live data as part of an audit.

## 13. Required implementation sequence

Follow this order unless a dependency proves otherwise:

### Phase 0: Audit and boundary lock

- Read `AGENTS.md`.
- Inspect current git status without changing unrelated work.
- Read all Language Profile docs.
- Inspect current schema/migrations and actual code paths.
- Identify exactly which changes already exist and which are only documented.
- Establish a clean implementation boundary.

### Phase 1: Freeze the canonical contract

- Confirm the six visible skills.
- Confirm target/category/action definitions.
- Confirm target lifecycle states.
- Confirm evidence eligibility rules.
- Confirm coverage/performance/mastery terminology.
- Confirm whether the scoring unit is target or target-action. The intended canonical unit is target-action.

### Phase 2: Finish the catalog editorial pass

- Review pronunciation atomic targets.
- Review the full course source material available on disk.
- Extract teachable atomic topics without duplicates.
- Preserve category, target, suggested level, source traceability, and boundary notes.
- Keep British/American accent metadata separate from duplicate target rows.
- Do not publish catalog rows until reviewed.

### Phase 3: Finish action-aware mapping

- Ensure creator UI supports skill -> category -> target -> action.
- Ensure empty activity/question states are correct.
- Ensure server validation is authoritative.
- Ensure target-action mappings are persisted transactionally.
- Ensure existing mappings load and can be removed safely.
- Add unit/integration tests for target-action validity.

### Phase 4: Finish action-aware evidence and scoring

- Define how evaluation attaches to action evidence.
- Define evidence mode per action: selection, discrimination, production, correction, transfer, and so on.
- Decide whether an item can map to multiple target-action units.
- If yes, add explicit weights before enabling multi-target scoring.
- Update profile calculations to consume target-action evidence.
- Keep coverage, confidence, mastery, and CEFR progress separate.

### Phase 5: Harden OBE

- Add robust pagination/virtualization.
- Add dependency-aware edit/archive/merge behavior.
- Add impact preview before changing published targets.
- Add clear status/review/publish lifecycle.
- Add action catalog management by skill.
- Add audit/provenance views.

### Phase 6: Add CEFR data model

- Add structured target-level alignment.
- Add reviewed descriptors.
- Add versioned published target sets.
- Add stable denominator logic.
- Add target weights and promotion-critical flags.
- Add learner current-level state/history.
- Add immutable level snapshots.

### Phase 7: Complete mapping and cutover preparation

- Review deferred mappings course by course.
- Do not auto-map ambiguous evidence.
- Freeze legacy writes.
- Run canonical-vs-legacy audit.
- Confirm no production route depends on legacy ownership.
- Prepare rollback checkpoint.

### Phase 8: Controlled activation

- Run local tests and local browser verification.
- Verify the learner route.
- Verify admin OBE.
- Verify creator lesson/activity mapping.
- Verify one complete course-to-profile journey.
- Release only behind a controlled cohort.
- Keep legacy data read-only until the new system is proven.

## 14. Acceptance criteria

Do not call the project complete until all applicable criteria pass.

### Catalog

- Every published target has a unique boundary.
- No duplicate or overlapping target is published without an explicit reason.
- Every published target has a description.
- Every target has a canonical primary skill.
- Categories are valid for the selected skill.
- CEFR alignment is structured and reviewed.

### Mapping

- Creator can map a question to target + action.
- The action list filters by skill.
- The target list filters by skill and category.
- Invalid target/action combinations are rejected server-side.
- Published mappings remain auditable.
- Existing evidence is not silently reinterpreted by a mapping edit.

### Evidence

- Only finalized valid evidence is score-eligible.
- Pending, voided, unmapped, or invalid evidence is excluded.
- Every score has target/action provenance.
- Raw learner answers are not exposed in the learner-facing summary.

### Metrics

- Course coverage is distinct from learner performance.
- Attempt coverage is distinct from mastery.
- Confidence is distinct from CEFR progress.
- Missing evidence does not silently equal zero mastery.
- CEFR percentages use a stable published denominator.

### CEFR

- A published target set is versioned.
- A learner's denominator is reproducible.
- Draft target changes do not silently alter historical percentages.
- Level history remains stable after taxonomy changes.
- Promotion is reviewable and not based on one unexplained percentage.

### Safety

- Existing course/lesson/activity/question IDs remain valid.
- Existing learner flows continue to work.
- RLS remains enabled and tested.
- Admin-only writes remain admin-only.
- No destructive live mutation occurs without explicit approval.

## 15. Verification commands

From `/Volumes/Transcend/ESL App`, run:

```bash
npm run typecheck
npm run lint
npm run build
node --test tests/language-profile-calculations.test.mjs
```

Also perform a local browser smoke test for:

1. `/admin/obe`
2. Lesson Builder -> Practice -> Outcomes/mapping
3. A question with no mapping
4. A question with skill/category/target/action mapping
5. `/language-profile` as a learner
6. An unmapped evidence case
7. A finalized mapped evidence case
8. A multi-evidence target
9. A category with no evidence
10. A target-set/CEFR view once CEFR is implemented

## 16. Reporting format for every work session

At the start:

- State what you inspected.
- State whether you will edit code, migrations, docs, or only audit.
- State whether live Supabase is involved.

Before edits:

- List the files to be changed.
- State the behavioral change.
- State the data-safety impact.

After edits:

- List completed changes.
- List files changed.
- List checks run and their results.
- List warnings and residual risks.
- Clearly distinguish implemented behavior from documentation-only intent.
- Do not claim live deployment, migration application, or data reset unless it was actually verified.

## 17. First task after takeover

Do not immediately add more UI or run a destructive migration.

First produce a short technical audit containing:

1. Current git status and change boundary.
2. Current schema/migration state.
3. Current creator mapping path.
4. Current action-aware scoring path.
5. Current CEFR implementation state.
6. Current catalog source and editorial completeness.
7. Current learner profile output contract.
8. Tests and build status.
9. The smallest next implementation slice.

Then propose the next slice. Prefer the smallest end-to-end slice that proves:

```text
one published target
  + one applicable action
  + one creator-mapped question
  + one finalized learner response
  -> one explainable target-action evidence record
  -> one skill rollup
  -> one learner profile display
```

Only after that slice is verified should broader catalog, CEFR, migration, or cutover work proceed.

## 18. Final principle

The product is not merely a quiz score dashboard. It is an explainable measurement system.

Every displayed result must be traceable through:

```text
learner response
  -> evaluation
  -> evidence
  -> target + action
  -> category
  -> skill
  -> profile
  -> optional CEFR target-set progress
```

If a result cannot be explained through that chain, do not silently show it as learner ability. Keep it pending, unmapped, excluded, or clearly labeled for review.

---

End of handoff prompt.
