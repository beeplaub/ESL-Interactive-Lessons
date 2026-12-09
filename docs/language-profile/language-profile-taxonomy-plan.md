# Language Profile Taxonomy and Visualization Plan

## Purpose

Build a target-driven language profile that shows a learner's ability at the smallest useful level and aggregates that evidence into skills. Course context remains available for traceability but is hidden from the primary learner-facing profile.

## Core Model

```text
Learner response
  -> assessment item
  -> learning target
  -> skill
  -> profile view
```

The profile is not built from course scores first. It is built from evidence attached to learning targets. A skill is an aggregation of related target performance.

Example:

```text
Pronunciation
  - /theta/ sound production
  - /eth/ sound production
  - word stress
  - sentence intonation
  - connected-speech linking
```

## Why Tags Alone Are Not Enough

Free-form tags are flexible, but they are weak as the only taxonomy because spelling can vary, parent-child relationships are unclear, and reporting can become inconsistent. Use a hybrid model:

1. **Canonical skills**: stable top-level abilities such as Pronunciation, Vocabulary, Grammar, Listening, Speaking, Reading, and Writing.
2. **Category nodes**: optional reusable groups between a skill and a target, such as IPA Sounds, Stress, Intonation, Accent Variation, or Connected Speech.
3. **Atomic learning targets**: the smallest teachable and assessable abilities, such as /theta/ production, word stress recognition, or linking in a phrase.
4. **Tags**: orthogonal metadata used for filtering and comparison, not as the primary hierarchy.

```text
Skill
  -> Category node (optional)
  -> Learning target
  -> Evidence
```

## Taxonomy Examples

### Pronunciation

```text
Pronunciation
  Categories:
    IPA Sounds
      Targets: /theta/, /eth/, /f/, /v/, long-vowel contrast...
    Word Stress
      Targets: identify stress, produce stress in two-syllable words...
    Intonation
      Targets: falling statements, rising yes/no questions...
    Accent Variation
      Targets: rhotic /r/, flap /t/, UK-US vowel differences...
    Connected Speech
      Targets: linking, weak forms, reductions...
```

### Vocabulary

```text
Vocabulary
  Categories:
    Meaning
    Collocation
    Word Formation
    Functional Use
  Targets:
    understand target word meaning
    choose a natural collocation
    use a word in context
```

## Tagging Rules

Tags should be controlled values, not arbitrary text. Recommended facets:

| Facet | Example values |
|---|---|
| `domain` | pronunciation, vocabulary, grammar |
| `category` | ipa-sounds, stress, intonation, accent, linking |
| `mode` | knowledge, perception, production, transfer |
| `position` | initial, medial, final |
| `sound_class` | vowel, consonant, diphthong, fricative |
| `accent` | general, British, American |
| `language_level` | A1, A2, B1, B2, C1 |
| `activity_family` | quiz, sound-discrimination, read-aloud, shadowing |

The same target may have multiple tags. For example, `/theta/ production` may have `domain=pronunciation`, `category=ipa-sounds`, `mode=production`, `position=initial`, and `sound_class=fricative`.

## Data Relationships

```text
assessment_attempt
  -> assessment_response
    -> assessment_item
      -> assessment_item_target
        -> learning_target
          -> target_skill
          -> target_category
          -> target_tags

learning_target evidence
  -> target score
  -> target confidence
  -> target trend
  -> skill aggregation
  -> category aggregation
```

The current repository already has `learning_skills`, `learning_targets`, `assessment_items`, `assessment_item_skills`, and `assessment_item_targets`. The key structural improvement is to make the target-to-skill relationship canonical instead of keeping skill and target as parallel item mappings.

## Recommended Data Model Changes

### Existing structures to keep

- `learning_skills`
- `learning_targets`
- `assessment_items`
- `assessment_item_skills`
- `assessment_item_targets`
- `assessment_attempts`
- `assessment_responses`

### New or extended structures

1. `learning_target_skill_mappings`: canonical target-to-skill relationship, with primary/secondary provenance and optional weight.
2. `learning_taxonomy_nodes`: reusable category nodes with `skill_id`, `parent_id`, `slug`, `name`, and `position`.
3. `learning_target_taxonomy`: many-to-many target-to-category relationship.
4. `learning_target_tags`: controlled facet values attached to targets.
5. A future target evidence rollup or materialized view, if query-time aggregation becomes too expensive.

The first implementation can derive category summaries at query time. Rollups should be introduced after the evidence model is stable.

## Scoring and Aggregation

1. Normalize every finalized response to a target-level result between zero and one.
2. Aggregate repeated evidence with the documented recency window and evidence-depth factor.
3. Calculate target confidence only when lifecycle fields, timestamp, and maximum points are valid.
4. Aggregate targets into category summaries.
5. Aggregate category and uncategorized targets into the parent skill.
6. Use only the primary legacy mapping or admin-confirmed secondary mappings for learner skill rollups.
7. Do not count the same response twice when it is mapped to multiple reporting views.
8. Show coverage beside attainment so a high score from one item is not presented as full mastery.
9. Add perception, knowledge, production, and transfer dimensions only after reliable evidence-mode metadata exists.

## Learner-Facing Profile

Primary view:

- Skill cards: Pronunciation, Vocabulary, Grammar, Listening, Speaking, Reading, Writing.
- Each card shows overall ability, confidence, evidence depth, and a compact trend.
- Selecting a skill opens category breakdowns.
- Selecting a category opens target-level details.
- Course names remain hidden in the main view; source links can be available in evidence detail.

Pronunciation example:

```text
Pronunciation 72%
  IPA Sounds 68%
  Stress 81%
  Intonation 74%
  Accent Variation 61%
  Connected Speech 70%
```

## Visualizations

- Horizontal bars for skill and category comparison.
- Radial or donut chart for a single skill overview.
- Heatmap for target-level strengths and gaps.
- Line chart for improvement over time.
- Evidence depth indicator beside every score.
- Filter chips for category, mode, accent, sound class, and level.

Avoid presenting a single score as total language ability. Every visual should show scope, evidence count, and a path to the underlying targets.

## Rollout Plan

### Phase 1: Taxonomy foundation

- Define canonical skills.
- Add target-to-skill ownership.
- Add category nodes and controlled tags.
- Preserve existing item mappings.
- Mark legacy-derived secondary mappings as unconfirmed until an admin reviews them.

### Phase 2: Target evidence

- Ensure every scored item maps to at least one target.
- Capture evidence mode and target metadata.
- Add target-level aggregation and coverage.

### Phase 3: Profile UI

- Replace parallel skill/target summaries with target-to-skill aggregation.
- Add skill cards and category drill-down.
- Add target heatmap and trend views.
- Keep course context available only in evidence details.

### Phase 4: Validation

- Check duplicate mappings and orphan targets.
- Compare target scores with teacher review samples.
- Audit production and perception evidence separately.
- Confirm that visual claims match evidence depth.

## Current Implementation Boundary

- Canonical taxonomy tables and row-level security are live.
- Learner profile aggregation is target-first and query-time.
- Raw evidence and course detail remain hidden from learners.
- Evidence dimensions are intentionally not shown because the current response schema does not reliably identify perception, knowledge, production, or transfer.
- 730 finalized evidence-bearing items still need skill/target mapping review before they can contribute to learner scoring.

## Decision

Use a **hybrid taxonomy**: canonical hierarchy for reliable reporting, controlled tags for flexible filtering. Do not use free-form tags as the only structure, and do not force every target into a single rigid parent-child path.
