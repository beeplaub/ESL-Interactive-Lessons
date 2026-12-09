# Language Profile Master Map

**Status:** Master design baseline — consolidated from the current product decisions

**Purpose:** Define the complete language-profile model before production implementation resumes. This document is the authoritative design source for the hierarchy, creator workflow, learner data flow, evidence model, scoring rules, course reporting, level progress, and future CEFR alignment.

**Implementation boundary:** This document describes the agreed model. It does not by itself authorize destructive migration, legacy deletion, production cutover, or automatic CEFR promotion.

## 1. The Model in One Sentence

A creator selects an open language target and a reusable action while mapping an activity; the learner's response is evaluated into finalized evidence; that evidence is grouped by target and action, rolled up through category and skill, and shown in the language profile using clearly labeled denominators.

The complete learner path is:

```text
Practice source
  -> Activity and assessment item
  -> Learner attempt and response
  -> Evaluation
  -> Finalized evidence
  -> Target-action score
  -> Category rollup
  -> Skill rollup
  -> Language profile
```

CEFR is a separate alignment and history layer:

```text
Published target or target-action unit
  -> Structured CEFR descriptor
  -> Published versioned target set
  -> Learner level denominator
  -> Level progress and history
  -> Promotion eligibility and review
```

## 2. What This System Is Measuring

The profile measures demonstrated language ability, not merely course completion or raw quiz totals.

The system answers four different questions:

1. **What does the course cover?** This is course design coverage.
2. **How did the learner perform on the part of the course they attempted?** This is learner course performance.
3. **How much of the learner's current published level set has qualifying evidence?** This is current-level progress.
4. **How strong is the learner's demonstrated ability in each skill?** This is the language profile.

These questions must not be represented by one unlabeled percentage.

## 3. Canonical Skills

The initial learner-facing profile contains six visible skills:

1. Pronunciation
2. Grammar
3. Listening
4. Speaking
5. Reading
6. Writing

Vocabulary is intentionally outside the initial measured profile. Individual-word vocabulary would require a different and much larger target model. It can be added later as a separate catalog without changing the six-skill profile contract.

Functional language is not a separate visible skill. Functional language targets belong under Speaking when the target represents communicative use.

Sentence structure, spelling, and reading comprehension are not separate visible skills in this model. They are represented through the appropriate target categories under Grammar, Writing, or Reading.

## 4. Canonical Conceptual Hierarchy

The hierarchy has three connected views: creator authoring, learner runtime measurement, and reporting/alignment.

### 4.1 Creator authoring hierarchy

```text
Skill
  -> Category
    -> Learning target
      -> Optional target scope or content tag
      -> Action component
        -> Lesson outcome
          -> Activity
            -> Assessment item or performance task
```

### 4.2 Learner runtime evidence flow

```text
Practice
  -> Attempt
    -> Response
      -> Evaluation
        -> Finalized evidence
          -> Target-action score
            -> Category
              -> Skill
                -> Language profile
```

### 4.3 Reporting and future alignment branches

```text
Lesson outcome -> Course outcome alignment -> course reporting only

Published target-action set -> course coverage and level progress

Target descriptor -> versioned CEFR set -> level history and promotion review
```

### 4.4 The same model as a visual flow

```mermaid
flowchart LR
  subgraph A[Creator authoring]
    S[Skill] --> C[Category]
    C --> T[Learning target\nopen language object]
    T --> TS[Optional scope or\ncontent tag]
    T --> AC[Action component\nreusable behavior]
    AC --> LO[Lesson outcome\naction + target + context]
    LO --> ACT[Activity]
    ACT --> ITEM[Assessment item or\nperformance task]
  end

  subgraph R[Learner runtime]
    PRACTICE[Practice source] --> ATTEMPT[Attempt and response]
    ATTEMPT --> EVAL[Evaluation\npoints or rubric]
    EVAL --> EVIDENCE[Finalized evidence\nwith provenance]
    EVIDENCE --> TA[Target-action score\nmeasurable ability]
    TA --> CAT[Category rollup]
    CAT --> SKILL[Skill rollup]
    SKILL --> PROFILE[Language profile]
  end

  ITEM -. mapped opportunity .-> PRACTICE
  LO -. curriculum reporting only .-> CO[Course outcome alignment]
  TA --> METRICS[Separate metric views\ncoverage, performance, progress]
  METRICS --> SET[Published versioned\ntarget-action set]
  SET --> CEFR[CEFR alignment and\nlevel history / review]
```

### 4.5 Rendered visual master map

The complete bird's-eye diagram is embedded below so that the master document shows the actual visual flow, not only the text and Mermaid source.

![Language Profile Master Map](./language-profile-master-map.png)

## 5. Definitions

### 5.1 Skill

A broad learner-facing capability area, such as Pronunciation or Reading. A skill is a reporting and aggregation layer. It is not itself a single question or activity.

### 5.2 Category

An organized area inside a skill. Categories make the target catalog understandable and allow a skill to be represented by multiple kinds of ability.

Examples under Pronunciation may include:

- IPA sounds
- Word stress
- Intonation
- Connected speech
- Voice, airflow, or articulation

### 5.3 Learning target

The smallest reusable language object that the catalog intends to measure. The target names **what language content or object is involved**; it does not contain the learner action.

Examples:

- IPA consonants
- Word stress
- Sentence word order
- Main idea in a short text
- Paragraph organization

A learning target remains open and reusable. It should not contain a fixed question, one course's wording, or an embedded verb such as “identify” or “produce.”

### 5.4 Target scope or content tag

An optional refinement that tells the creator which part of an open target is being used in a particular activity.

For example:

```text
Category: IPA sounds
Learning target: IPA consonants
Optional scope/tag: /z/ consonant as in “zoo”
```

A scope or tag is not automatically a new learning target and is not automatically a new denominator unit. It becomes a separate measurable unit only when the approved target catalog explicitly defines that granularity.

This keeps the catalog open while allowing a creator to specify the actual content used in an activity.

### 5.5 Action component

A reusable behavior that describes what the learner is expected to do with the target. Action is a first-class catalog component, like Skill and Category, but it remains separate from the target.

Initial action examples:

| Action | Plain meaning |
| --- | --- |
| Identify | Select or name the correct item. |
| Recognize | Show awareness of the item when encountered. |
| Distinguish | Tell related items apart. |
| Produce | Create the sound, form, or language output. |
| Use | Apply the target appropriately in a task. |
| Interpret | Derive meaning from the target or input. |
| Organize | Structure information or language. |
| Transfer | Apply the ability in a new context. |

The action catalog should be controlled and reusable. The creator chooses an action while mapping an activity; the creator does not need to invent a new action label for every question.

### 5.6 Target-action unit

The target and action together form the smallest meaningful measurement unit:

```text
Target + Action = measurable ability
```

For example:

```text
Target: /z/ consonant
Action: Identify
Ability: identify the /z/ consonant correctly
```

The same target with Produce is a different ability. Identification evidence must not silently become production evidence.

### 5.7 Lesson outcome

A creator-written statement that combines the selected action, target, and learning context. The action verb belongs here as part of the creator's instructional intention, while the controlled action component preserves the system's measurement meaning.

Example:

```text
The learner will identify the /z/ consonant when it is presented in a set of IPA symbols.
```

The lesson outcome explains what the lesson is trying to achieve. It does not replace the target-action mapping.

### 5.8 Activity

An instructional experience, such as a quiz, matching task, recording, read-aloud, role-play, or other practice task. Activity type alone does not determine the action being measured.

A multiple-choice question is not automatically recognition. A recording is not automatically production. The creator must map the intended target and action explicitly.

### 5.9 Assessment item or performance task

The specific scored opportunity inside an activity. A five-question quiz may contain five different target-action mappings. Each item can preserve its own target, optional scope/tag, action, evidence mode, and scoring rule.

### 5.10 Attempt and response

An attempt records that the learner engaged with an activity or item. A response records what the learner submitted or performed. An attempt alone is not evidence of achievement.

### 5.11 Evaluation

The process that determines earned points, available points, rubric dimensions, correctness, or performance judgment from a response. Evaluation may be automatic, rubric-based, or reviewed by an authorized assessor.

### 5.12 Evidence

Evidence is a finalized record showing what the learner demonstrated. Evidence is not created from a score alone. It combines the response, evaluation, target-action mapping, evidence mode, and provenance.

An evidence record should preserve:

- learner, course, lesson, activity, item, and attempt identity;
- target, optional scope/tag, and action identity;
- evidence mode;
- earned points and available points;
- final score or rubric result;
- finalization status;
- timestamp and provenance.

If a learner answers 6 of 10 questions correctly, the activity score is 6/10, or 60%. The evidence record must additionally say which target and action that result supports.

### 5.13 Evidence mode

Evidence mode describes how the action was observed or scored, such as selected answer, symbol matching, audio recording, read-aloud, rubric, or reviewed performance. Evidence mode helps explain the result but must not replace the explicit action mapping.

### 5.14 Coverage

Coverage answers whether a published target-action unit has qualifying evidence. Coverage is not the same as mastery and is not the same as performance quality.

### 5.15 Mastery

Mastery is a configured judgment that requires the relevant threshold and enough evidence depth. A learner may have evidence for a target-action unit without meeting the mastery threshold.

### 5.16 Current CEFR level

The learner's current level is the level whose published versioned target-action set supplies the current-level denominator. The current level is not inferred from one activity or one skill score.

### 5.17 CEFR alignment

CEFR alignment is a structured relationship between a published target or target-action unit and a CEFR descriptor. It is not an uncontrolled tag.

## 6. Creator Workflow

The creator's job is to define the intended learning experience and map its measurable opportunities.

### Step 1: Create the activity

The creator builds a lesson, quiz, recording task, or other activity using the existing content system.

### Step 2: Map each assessment opportunity

For each question or performance task, the creator selects:

1. Skill
2. Category
3. Learning target
4. Optional target scope or content tag
5. Action component
6. Evidence mode or rubric, when needed

This mapping happens at activity or item level, depending on the activity structure.

### Step 3: Write the lesson outcome

The creator writes a learner-facing or lesson-facing outcome using the selected action and target in the intended context.

### Step 4: Define the scoring opportunity

The creator or course workflow defines how the learner response will produce earned and available points, or how a rubric will be applied.

### Step 5: Align to a course outcome when needed

Course outcomes support curriculum reporting. They may be supported by multiple lesson outcomes and targets, but they do not directly create learner profile scores.

### Step 6: Save or publish

Generated or edited content remains draft until the creator explicitly saves or publishes it. Unpublished targets and mappings must not silently change learner denominators.

## 7. Admin Workflow

The admin maintains the controlled catalog and protects the meaning of the measurements.

### Admin manages

- six visible skills;
- categories under each skill;
- reusable learning targets;
- optional target scopes or tags;
- reusable action components;
- evidence modes and rubric conventions;
- target lifecycle and publication state;
- published target-set versions;
- review history and mapping provenance.

### Target lifecycle

```text
Draft -> Reviewed -> Published -> Archived
```

- Draft targets can be edited without changing published profile calculations.
- Reviewed targets are ready for publication approval.
- Published targets can be used in new mappings and denominators.
- Archived targets remain traceable but do not enter new calculations.

Archive and restore must be reversible and must not silently delete mapping history.

### Admin review questions

Before publishing a target, the admin should verify:

1. Is the target understandable without an embedded action?
2. Does it belong to exactly one canonical skill and category for the current catalog?
3. Are the allowed actions appropriate for it?
4. Is the target broad enough to be reusable but specific enough to measure?
5. Is the optional scope/tag being mistaken for a new target?
6. Can qualifying evidence be identified and scored?
7. Should it belong to a published CEFR target set later?

## 8. Pronunciation Pilot

Pronunciation is the first useful pilot because the same language object can be used with different actions.

### 8.1 Catalog structure

```text
Skill: Pronunciation
Category: IPA sounds
Learning target: IPA consonants
Optional scope/tag: /z/ consonant as in “zoo”
```

The catalog does not need to create a separate permanent target for every possible word or prompt. The creator can use a scope/tag when the activity focuses on a particular consonant.

### 8.2 Example creator mapping

```text
Assessment item: choose the IPA symbol that represents the initial sound in “zoo”
Target: IPA consonants
Scope/tag: /z/
Action: Identify
Evidence mode: selected answer
```

The corresponding lesson outcome could be:

```text
The learner will identify the /z/ consonant when matching a sound to its IPA symbol.
```

### 8.3 Multiple actions on one target

The same target can be used in multiple activities:

| Target | Action | Example evidence |
| --- | --- | --- |
| IPA consonants | Identify | Select the correct symbol. |
| IPA consonants | Distinguish | Tell two similar consonants apart. |
| IPA consonants | Produce | Produce the sound in a speaking task. |
| IPA consonants | Transfer | Use the sound accurately in a new context. |

These are separate target-action units and should be scored separately unless an approved aggregation policy says otherwise.

### 8.4 Five-question example

A five-question activity can contain five different target-action mappings. One learner may get four questions correct and one incorrect. The system should preserve the result per item, then group the finalized evidence by target-action pair.

If ten consonant items all measure the same target-action pair and the learner answers six correctly:

```text
IPA consonants + Identify = 6 earned / 10 available = 60%
```

If the ten items represent ten separately published target-action units, each unit receives its own evidence record and the profile aggregates those units according to the catalog. The catalog, not the quiz format, determines the denominator.

## 9. Evidence and Scoring Rules

### 9.1 Evidence is created after evaluation

The correct sequence is:

```text
Response -> Evaluation -> Finalized evidence with score
```

The score is a field inside finalized evidence. A score by itself does not identify what was measured.

### 9.2 Activity score

For point-based activities:

```text
Activity score = earned points / available points * 100
```

For a rubric:

```text
Activity score = earned rubric points / available rubric points * 100
```

### 9.3 Target-action score

Evidence is grouped by the pair:

```text
(target, action)
```

For a target-action pair:

```text
Target-action score = earned qualifying points / available qualifying points * 100
```

If three finalized records for one pair are 1/1, 1/1, and 0/1:

```text
Target-action score = 2/3 = 66.7%
```

### 9.4 Coverage

```text
Target-action coverage = published target-action units with qualifying evidence
                         / all published target-action units in the selected set
                         * 100
```

Coverage answers “how much has been demonstrated at least once?” It does not answer “how accurate or mastered is it?”

### 9.5 Mastery

Mastery requires the configured score threshold and evidence depth. The exact threshold and number of required attempts remain catalog policy decisions, but the profile must show the result as mastery rather than silently calling coverage mastery.

### 9.6 Skill score

A skill score is a rollup of the selected published target-action units belonging to that skill. The rollup must use a declared weighting policy and must not count raw question volume as a substitute for target coverage.

The skill view should show at least:

- performance or mastery score;
- target-action coverage;
- category breakdown;
- evidence depth or recency when available;
- a clear no-data state when no qualifying evidence exists.

### 9.7 Overall profile score

The overall profile score is a declared rollup of the six visible skills. It must not include Vocabulary or legacy skills in the initial model, and it must not silently average arbitrary question counts.

## 10. Course, Level, and Profile Metrics

These metrics must appear as separate views or explicitly labeled cards.

### 10.1 Course coverage

Course coverage describes the course, not the learner:

```text
Course coverage = unique published target-action units mapped by the course
                  / published target-action units in the selected skill or level set
                  * 100
```

If a course maps 14 of 20 B1 Pronunciation target-action units, course coverage is 70%.

### 10.2 Learner course performance

```text
Learner course performance = earned points from qualifying course evidence
                             / available points for attempted course units
                             * 100
```

This can be 80% even when the course covers only 70% of the selected level set.

### 10.3 Course attempt coverage

```text
Course attempt coverage = course units with qualifying learner evidence
                          / course units mapped by the course
                          * 100
```

This says how much of the course's mapped measurement opportunity the learner has actually attempted with qualifying evidence.

### 10.4 Current-level progress

```text
Current-level progress = qualifying achievement across the current published level set
                        / all published target-action units in that level set
                        * 100
```

For a B1 learner, the published B1 target-action set is the current denominator. If B1 contains 20 units and the learner has qualifying achievement equivalent to 8 units, current B1 progress is 40%.

### 10.5 Worked example

Assume:

- B1 Pronunciation contains 20 published target-action units;
- Course A maps 14 of them;
- the learner has qualifying evidence for 10 of those 14;
- the learner earns 8 equivalent points across those 10 attempted units.

The system reports:

```text
Course coverage:          14/20 = 70%
Course attempt coverage:  10/14 = 71.4%
Course performance:        8/10 = 80%
Full B1 progress:          8/20 = 40%
```

These values answer different questions and must never be collapsed into one unlabeled percentage.

## 11. Learner Profile Views

The learner should be able to move from overview to detail without seeing thousands of raw question cards by default.

### Overview

Show:

- overall profile score;
- six visible skills;
- coverage and performance labels;
- current level and level-progress summary;
- a clear “no data yet” state when a skill has no qualifying evidence.

### Skill view

Show:

- category breakdown;
- target-action performance;
- coverage versus mastery;
- source courses and activities for traceability;
- trend only when enough dated evidence exists.

When no trend data exists, show a muted placeholder such as “No trend yet” rather than an empty chart or a misleading zero.

### Course view

Show separately:

- course target coverage;
- learner performance on the course's attempted units;
- learner attempt coverage;
- skill and CEFR-level distribution of the course's mapped target-action units.

### Level history view

Show:

- starting level;
- current level;
- previous level snapshots;
- target-set version used for each snapshot;
- progress within each level;
- promotion eligibility and review status.

## 12. CEFR Integration

CEFR is added after the canonical target and evidence model is stable.

### 12.1 What CEFR is not

CEFR is not:

- a free-form tag attached to an activity;
- a replacement for Skill, Category, Target, or Action;
- a score inferred from one course completion;
- a reason to change the target denominator silently.

### 12.2 What CEFR is

CEFR is a structured alignment layer:

```text
Published target or target-action unit
  -> CEFR descriptor
  -> published versioned target set
  -> learner level denominator
  -> progress and history
```

The system should preserve:

- aligned CEFR level;
- descriptor or alignment rationale;
- target-set version;
- publication state;
- effective date;
- learner starting and current level;
- level-change reason and review state.

### 12.3 Promotion

The safest first implementation is:

1. calculate an eligibility signal;
2. verify the configured threshold, evidence depth, coverage, and required actions;
3. present a review or acceptance step;
4. record the level change and target-set version in history.

Automatic promotion from a raw percentage alone is not safe because a high score on a narrow set does not prove complete level ability.

## 13. Data Inclusion and Exclusion Rules

### Included in profile calculations

- finalized evidence;
- evidence with a valid published target-action mapping;
- evidence whose scoring and provenance are complete;
- target-action units in the selected published set.

### Excluded from profile calculations but retained for review

- unfinalized attempts;
- responses without a valid target-action mapping;
- archived or unpublished targets;
- unsupported activity metadata;
- evidence that cannot be assigned to a published denominator.

Excluded data must remain traceable. Exclusion does not mean deletion.

## 14. Legacy, Cutover, and Migration Boundary

The existing imported catalog and legacy mappings are provisional infrastructure, not the final ground-up catalog.

The correct sequence is:

1. lock the conceptual model;
2. build and publish the fixed target catalog;
3. define the target-action mapping contract;
4. remap current activities in a controlled way;
5. verify evidence and course parity;
6. freeze legacy writes and make legacy data read-only;
7. switch profile calculations to the canonical published set;
8. confirm the canonical cutover gate;
9. only then begin CEFR alignment.

Cutover does not initially mean destructive deletion. Legacy records remain available for audit and rollback until parity and evidence preservation are verified.

## 15. Mock Validation Before Production Implementation

Before changing production scoring or migration behavior, the HTML mock should simulate the complete model:

1. creator selects skill, category, target, optional scope/tag, and action;
2. creator writes a lesson outcome;
3. creator maps an activity item or performance task;
4. learner attempts the activity;
5. response is evaluated;
6. finalized evidence is created with score and provenance;
7. evidence groups into target-action scores;
8. category and skill rollups are calculated;
9. course coverage and learner course performance remain separate;
10. current-level progress uses the published versioned denominator;
11. unmapped evidence remains visible in a review queue but does not score;
12. refresh recalculates the profile from finalized evidence;
13. historical level views remain stable;
14. CEFR alignment and promotion review are shown as a later layer.

Every percentage in the mock must show its numerator, denominator, and meaning.

## 16. Implementation Order

### Phase A: Decision lock

- approve the six visible skills;
- approve category boundaries;
- approve target granularity and optional scope/tag behavior;
- approve the controlled action catalog;
- approve evidence modes and rubric conventions;
- approve coverage, performance, mastery, and weighting rules.

### Phase B: Master catalog

- create the ground-up fixed target catalog;
- assign each target to a skill and category;
- define allowed actions;
- review and publish a versioned target set;
- keep draft and archived targets outside new denominators.

### Phase C: Creator mapping

- expose skill, category, target, scope/tag, action, and evidence-mode selectors;
- map activities and individual assessment items;
- support multiple targets or actions only when the mapping contract explicitly allows them;
- preserve lesson and course outcome relationships.

### Phase D: Evidence and profile calculation

- finalize response evaluation into evidence;
- aggregate by target-action;
- calculate category and skill rollups;
- expose coverage, performance, mastery, and level progress separately;
- support refresh-based recalculation.

### Phase E: Migration and parity

- create a migration ledger;
- remap current activities to published targets;
- defer ambiguous items instead of guessing;
- compare evidence counts before and after;
- produce course-wise and skill-wise parity reports.

### Phase F: Canonical cutover

- stop new legacy writes;
- make legacy mappings read-only;
- confirm canonical-only profile calculation;
- create a rollback checkpoint;
- record the cutover decision.

### Phase G: CEFR

- add structured target-level CEFR descriptors;
- publish versioned level target sets;
- calculate level progress against a stable denominator;
- show level history;
- add promotion eligibility and review.

## 17. Final Rules for Review

The master model is internally consistent only when all of these statements remain true:

- A target names the language object; it does not contain the action.
- An action names the learner behavior; it is selected through a controlled reusable component.
- A lesson outcome explains the creator's intention in context.
- An activity creates opportunities; it does not automatically define what is measured.
- A response becomes evidence only after evaluation and finalization.
- Evidence is traceable to a target-action unit.
- Coverage is different from performance and mastery.
- Course coverage is different from learner course performance.
- Current-level progress uses the learner's published versioned target-action denominator.
- Course outcomes support curriculum reporting but do not directly score the profile.
- Unmapped or unfinished evidence is retained for review and excluded from profile denominators.
- CEFR is structured target-level alignment, not an uncontrolled tag.
- Legacy data is frozen and retained for audit before any destructive retirement.

## 18. Companion Documents

This file is the authoritative master map. The following files provide focused supporting views:

- `learner-profile-and-cefr-data-flow.md` — expanded reader-friendly explanation;
- `language-profile-implementation-plan.md` — implementation audit and technical plan;
- `language-profile-taxonomy-plan.md` — taxonomy and learner-view plan;
- `canonical-obe-cefr-implementation-plan.md` — migration, cutover, and CEFR sequencing;
- `language-profile-master-map.png` — rendered visual bird's-eye map;
- `language-profile-master-map.svg` — editable source for the visual map;
- `language-profile-taxonomy-mock.html` — mock validation surface.

When a supporting document conflicts with this file, this master map is the source to review and reconcile before implementation continues.
