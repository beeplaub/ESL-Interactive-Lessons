# Learner Profile and CEFR Data Flow

**Status:** Design document for review

**Audience:** Product, curriculum, course creators, admins, designers, and engineers

**Purpose:** Explain how learner practice becomes evidence, how evidence becomes target-action scores, and how those scores become a language profile.

This document describes the proposed model before implementation. It does not approve a production migration, declare the current catalog final, or authorize destructive changes.

## 1. Plain-Language Summary

The learner profile is a structured report of what a learner has demonstrated.

The basic path is:

~~~text
Practice -> Response -> Evaluation -> Finalized evidence
  -> Target + action score -> Category -> Skill -> Language profile
~~~

CEFR is a separate level-alignment layer:

~~~text
Published target set for a level
  -> learner progress against that set
  -> current level and level history
  -> promotion review
~~~

A percentage is meaningful only when its numerator, denominator, evidence rules, target set, and aggregation level are clear.

## 2. What the System Is Measuring

The system is not trying to say that one quiz proves a learner is good at an entire skill.

It answers increasingly broader questions:

1. What did the learner do?
2. Was the response correct or successful?
3. What evidence did that response produce?
4. Which target and action did the evidence measure?
5. How is the learner doing on that target-action pair?
6. How do related target-action pairs form a category?
7. How do categories form a skill?
8. How do the six visible skills form the language profile?
9. How much of the learner's current level has been demonstrated?

## 3. Core Terms

### 3.1 Learner

The person whose practice, responses, evidence, scores, and profile are recorded.

The learner owns the evidence, but does not decide how an activity maps to targets. The creator defines the mapping and the catalog rules control it.

### 3.2 Creator

A teacher, course creator, or instructional designer who creates lessons, activities, outcomes, questions, and performance tasks.

The creator chooses what the activity is intended to measure. The creator should select existing canonical targets and actions instead of inventing uncontrolled labels inside each question.

### 3.3 Admin

The person who maintains the canonical learning model.

The admin manages:

- visible skills and categories;
- learning targets;
- action components;
- accepted evidence modes;
- target lifecycle and publication;
- target-set versions;
- mapping review and catalog health.

### 3.4 Skill

A broad learner-facing capability area.

The initial measured profile contains:

1. Pronunciation
2. Grammar
3. Listening
4. Speaking
5. Reading
6. Writing

Vocabulary is outside the initial measured profile because individual-word vocabulary requires a much larger and different target model. It can be added later.

### 3.5 Category

A meaningful grouping inside one skill.

A category helps people understand which part of a skill is being measured. It is not a second skill and is not merely an arbitrary tag.

Example:

~~~text
Skill: Pronunciation
Category: IPA sounds
~~~

### 3.6 Learning target

A learning target is the language object or ability domain that the learner is working with.

Examples include:

- IPA consonants;
- past perfect;
- main idea in spoken text;
- turn-taking in conversation;
- paragraph organization.

The target should be open and reusable. It should not permanently contain a fixed word list, one question, one course, one action verb, or one rigid lesson script.

The target answers:

~~~text
What language object or domain is being developed?
~~~

### 3.7 Target identity and activity content

The target is the stable catalog object. The actual symbol, word, sentence, image, recording, or passage used in an activity is activity content.

Example:

~~~text
Target: IPA consonants
Activity content: the /z/ sound in "zoo"
Action: Identify
~~~

This keeps the target reusable while allowing creators to choose appropriate content.

If the product deliberately decides that every consonant is its own target, that is also possible:

~~~text
Target: /z/ consonant
Action: Identify
~~~

However, this creates a much larger catalog. That decision must be made before the target catalog is finalized.

### 3.8 Action component

An action component describes what the learner is expected to do with the target.

It answers:

~~~text
What behavior is the learner demonstrating?
~~~

Suggested controlled actions:

| Action | Plain-language meaning |
| --- | --- |
| Identify | Select or name the correct item or feature. |
| Recognize | Show awareness when the item is encountered. |
| Distinguish | Tell similar items apart. |
| Produce | Create the sound, form, phrase, or text. |
| Use | Apply the item appropriately in a task. |
| Interpret | Derive meaning, intention, or information. |
| Organize | Structure information or language coherently. |
| Transfer | Apply the ability in a new or less controlled context. |

Action is a first-class component like Skill and Category. It is selected during activity mapping, not inferred from the activity type.

A multiple-choice activity is not automatically Identify. A recording is not automatically Produce.

### 3.9 Target-action unit

The target is the language brick. The action gives that brick a measurable direction.

Therefore:

~~~text
Target + Action = measurable ability
~~~

Example:

~~~text
Target: /z/ consonant
Action: Identify
Measurable ability: identify the /z/ consonant correctly
~~~

The same target can create different abilities:

~~~text
/z/ + Identify  = recognize the sound or symbol
/z/ + Produce   = produce the sound accurately
/z/ + Transfer  = use the sound successfully in a new context
~~~

These scores must not be silently mixed. Identification evidence does not automatically prove production ability.

### 3.10 Lesson outcome

A lesson outcome is the creator's natural-language statement of what the learner should be able to do.

It combines an action, a target, and an appropriate context.

Example:

~~~text
Identify IPA consonant symbols and match them to their corresponding sounds.
~~~

The system should store both the free-text outcome and the normalized action and target selected for analytics.

### 3.11 Course outcome

A course outcome is a broader curriculum statement.

Example:

~~~text
Learners will communicate clearly in common academic and workplace situations.
~~~

Course outcomes can be aligned to lesson outcomes and targets for curriculum reporting. They should not directly create a learner profile score.

### 3.12 Activity

An activity is the learning experience in which the learner practices or demonstrates something.

Examples include quizzes, matching tasks, listening tasks, recordings, read-alouds, roleplays, writing tasks, and teacher-reviewed performance tasks.

An activity is not evidence by itself. It produces responses or observations that may become evidence after evaluation.

### 3.13 Assessment item

An assessment item is a scored opportunity inside an activity.

Examples include one multiple-choice question, one matching decision, one sentence to produce, one rubric dimension, or one pronunciation opportunity in a recording.

Each item should be traceable to its course, lesson, activity, outcome, target, action, and scoring method.

### 3.14 Attempt

An attempt is one learner's run through an activity or task.

It connects the learner, activity, course, lesson, session or submission, timestamp, and response state.

An attempt is not automatically evidence. It becomes evidence only after evaluation and finalization.

### 3.15 Response

A response is what the learner actually submitted or performed.

Examples include a selected answer, typed answer, audio recording, written paragraph, spoken response, or teacher-observed performance.

### 3.16 Evaluation

Evaluation is the process of deciding how successful the response was.

It may be automatic correct/incorrect scoring, points-based scoring, rubric scoring, teacher review, or validated machine-assisted scoring.

Evaluation produces earned points and available points. Those values become learner evidence only when the record is finalized.

### 3.17 Evidence

Evidence is a finalized record showing what the learner demonstrated and how it was scored.

Evidence is not created from a score alone. It is created from:

~~~text
Response or performance
  + evaluation
  + target/action mapping
  + provenance
  + finalized status
  = evidence record
~~~

An evidence record should contain:

- learner identity;
- attempt identity;
- activity and item identity;
- course and lesson identity;
- target identity;
- action identity;
- evidence mode;
- earned points;
- available points or rubric maximum;
- final score;
- finalization status;
- timestamp and provenance.

### 3.18 Evidence mode

Evidence mode describes how the ability was demonstrated.

Examples include selected response, matching, listening discrimination, controlled production, recording, writing rubric, teacher observation, and transfer task.

Evidence mode prevents invalid conclusions. Identify evidence must not automatically be treated as Produce evidence.

### 3.19 Score

A score is a numeric representation of performance for a defined denominator.

The score is never meaningful without saying what it measures.

Examples include an activity score, a target-action score, course performance, or current-level progress.

### 3.20 Coverage

Coverage answers:

~~~text
How much of the defined target set has qualifying curriculum mapping or learner evidence?
~~~

Coverage is not mastery.

### 3.21 Mastery

Mastery answers:

~~~text
Has the learner demonstrated the target-action ability strongly and consistently enough under the configured rule?
~~~

Mastery may require a minimum threshold, finalized evidence, minimum evidence depth, an appropriate evidence mode, and repeated or independent evidence.

### 3.22 Current level

The current level is the CEFR level whose published target set is used for the learner's current level-progress view.

It is not the same as a raw percentage. It must be stored and displayed separately.

### 3.23 CEFR alignment

CEFR alignment attaches a CEFR descriptor to a published target or target-action definition.

CEFR should be structured alignment, not an uncontrolled tag:

~~~text
Target
  -> target-level descriptor
    -> published versioned target set
      -> learner level denominator
~~~

### 3.24 Published target-set version

A published target-set version is the stable set of targets and target-action definitions used as a denominator at a particular point in time.

Draft or unpublished targets must not silently change learner percentages.

## 4. The Two Complete Flows

### 4.1 Curriculum and creator flow

~~~text
Skill
  -> Category
    -> Learning target
      -> Creator selects action
        -> Lesson outcome
          -> Activity
            -> Assessment item or performance task
              -> Mapping is saved
~~~

### 4.2 Learner and profile flow

~~~text
Learner practice
  -> Attempt
    -> Response
      -> Evaluation
        -> Finalized evidence
          -> Target + action aggregation
            -> Category rollup
              -> Skill rollup
                -> Language profile
                  -> Course, level, trend, and history views
~~~

The creator flow defines the meaning of an activity. The learner flow records what actually happened.

## 5. Creator Workflow: Pronunciation Example

Suppose a creator makes a lesson with five multiple-choice questions.

### Step 1: Create the activity

The creator creates a pronunciation activity inside a lesson.

### Step 2: Choose the catalog path

~~~text
Skill: Pronunciation
Category: IPA sounds
Target: IPA consonants
~~~

If the catalog allows a specific consonant as a target, the creator may instead select:

~~~text
Target: /z/ consonant
~~~

### Step 3: Choose the action

~~~text
Action: Identify
~~~

This means the activity measures whether the learner can identify the sound or symbol.

### Step 4: Choose activity content

~~~text
Select the IPA consonant that represents the initial sound in "zoo".
~~~

The word "zoo" is activity content. It does not need to become a permanent target label.

### Step 5: Configure scoring

~~~text
Available points: 1
Correct response: 1 point
Incorrect response: 0 points
~~~

### Step 6: Save the mapping

The system stores:

~~~text
Assessment item
  -> target_id
  -> action_id
  -> evidence_mode
  -> available_points
  -> lesson outcome
  -> course and lesson provenance
~~~

The action is selected during mapping. It is not guessed later from the question text.

## 6. Learner Runtime Example

The learner answers five questions.

~~~text
Question 1: correct
Question 2: correct
Question 3: incorrect
Question 4: correct
Question 5: correct
Total: 4 out of 5
Activity score: 80%
~~~

The activity score is:

~~~text
4 / 5 * 100 = 80%
~~~

If all five questions map to the same target-action pair:

~~~text
Target: IPA consonants
Action: Identify
Evidence: 4 earned out of 5 available
Target-action score: 80%
~~~

If the questions map to five different targets, the system stores five target-action contributions:

~~~text
Target A + Identify: 1/1
Target B + Identify: 1/1
Target C + Identify: 0/1
Target D + Identify: 1/1
Target E + Identify: 1/1
~~~

The activity score remains 4/5, but the profile can show exactly which target was missed.

## 7. Evidence and Target-Action Calculation

For a learner who answers 6 of 10 questions correctly, the evidence is not just "60%".

Conceptually, the record contains:

~~~text
Learner: learner-123
Course: pronunciation course
Activity: IPA identification quiz
Attempt: attempt-456
Item group: 10 scored questions
Target: IPA consonants
Action: Identify
Evidence mode: selected response
Earned points: 6
Available points: 10
Score: 60%
Status: finalized
~~~

The score is one field inside the evidence record. Evidence also preserves what was attempted, how it was scored, and what it was mapped to.

The target-action key is:

~~~text
(target_id, action_id)
~~~

If the same target-action has three evidence records:

~~~text
Evidence 1: 1/1
Evidence 2: 1/1
Evidence 3: 0/1
~~~

Then:

~~~text
Target-action score = 2 / 3 * 100 = 66.7%
~~~

The same target with a different action is a different measurement:

~~~text
/p/ + Identify: 66.7%
/p/ + Produce: not yet measured
~~~

## 8. Percentage Rules

### 8.1 Activity score

~~~text
Activity score =
total earned points / total available points * 100
~~~

For a rubric:

~~~text
Activity score =
total rubric points earned / total rubric points available * 100
~~~

### 8.2 Target-action score

~~~text
Target-action score =
sum(earned points * attribution weight)
/
sum(available points * attribution weight)
* 100
~~~

If no attribution weight is needed, the weight is 1.

### 8.3 Course target coverage

Course target coverage describes course design, not learner performance:

~~~text
Course target coverage =
unique published target-action units mapped by the course
/
published target-action units in the selected level or skill set
* 100
~~~

If a course maps 14 of 20 B1 Pronunciation target-action units:

~~~text
Course coverage = 14 / 20 = 70%
~~~

### 8.4 Learner attempt coverage

~~~text
Learner attempt coverage =
target-action units with qualifying finalized evidence
/
published target-action units in the selected denominator
* 100
~~~

The UI should distinguish coverage of the selected course, the current level, and the full platform catalog.

### 8.5 Performance among attempted units

~~~text
Performance among attempted units =
earned points on qualifying evidence
/
available points for those attempted units
* 100
~~~

This is not full-level completion.

### 8.6 Full-level progress

For a learner whose current level is B1:

~~~text
Full-level progress =
qualifying achievement across the published B1 target-action set
/
all published B1 target-action units
* 100
~~~

The product must decide whether an unattempted unit is represented as zero achievement or not yet measured. The safest learner-facing UI shows both full-level progress and performance on attempted units.

## 9. Course, Level, Skill, and Platform Views

### 9.1 Course coverage

This answers:

~~~text
What portion of the defined target set does this course teach or assess?
~~~

This is a course-design metric, not a learner score.

### 9.2 Learner course performance

This answers:

~~~text
How well did this learner perform on the target-action units mapped by this course?
~~~

The result must preserve course and activity identity.

### 9.3 Current-level progress

This answers:

~~~text
How much of the learner's current CEFR level has been demonstrated?
~~~

If the learner is B1, the denominator is the published B1 target-action set.

### 9.4 Skill score

This answers:

~~~text
How is the learner performing across target-action units owned by one skill?
~~~

Coverage and evidence depth should be visible beside the score.

### 9.5 Overall language profile

This answers:

~~~text
What is the learner's overall measured profile across the six visible skills?
~~~

The product must choose an explicit skill-weighting policy. It must not be a hidden average of arbitrary question counts.

## 10. Worked Course and Level Example

Assume:

~~~text
Current learner level: B1
B1 Pronunciation target-action units: 20
Course A maps: 14 of those 20 units
Learner has evidence for: 10 of Course A's 14 units
Learner earns: 8 equivalent points on those 10 units
~~~

| Metric | Calculation | Meaning |
| --- | --- | --- |
| Course coverage | 14 / 20 = 70% | Course A covers 70% of the B1 Pronunciation set. |
| Learner course attempt coverage | 10 / 14 = 71.4% | Learner has evidence for 71.4% of the units offered by Course A. |
| Course performance | 8 / 10 = 80% | Learner's performance on attempted Course A units is 80%. |
| Full B1 progress | 8 / 20 = 40% | Learner has achieved 40% of the full B1 set under this simplified point model. |

These numbers must not be collapsed into one unexplained percentage.

## 11. CEFR and Level Progress

### 11.1 Why CEFR needs published target sets

If CEFR is only a tag, the system cannot reliably answer which targets count for B1, which version was used, what changed, why a percentage changed, or whether all required target-action units were covered.

The safe model is:

~~~text
Target
  -> target-level descriptor
    -> published versioned target set
      -> learner level denominator
~~~

### 11.2 Current level and history

The learner record should distinguish:

- starting or placement level;
- current level;
- previous levels;
- date or reason for a level change;
- target-set version used for each level view.

The learner should be able to inspect current and previous level profiles.

### 11.3 Promotion

Promotion should not be an unreviewed side effect of a single percentage.

A promotion rule may require:

- completion threshold;
- minimum target-action coverage;
- minimum mastery evidence;
- required actions for important skills;
- review or learner acceptance.

The exact rule remains open until the measurement model is approved.

## 12. Rubric Placement

Rubrics belong to the evaluation and evidence layer, not inside the learning target.

The target says what language object is measured. The action says what behavior is expected. The rubric says how the performance is judged.

Example:

~~~text
Target: IPA consonants
Action: Produce
Task: Record target consonants in words and connected speech
Rubric dimensions: sound accuracy, intelligibility, consistency
Evidence result: earned rubric points / available rubric points
~~~

## 13. Data Traceability

Every profile number should be traceable through:

~~~text
Profile score
  -> skill rollup
    -> category rollup
      -> target-action score
        -> evidence records
          -> evaluated response
            -> assessment item
              -> activity
                -> lesson
                  -> course
~~~

Each evidence contribution should preserve:

- learner, course, lesson, activity, item, and attempt identity;
- target and action identity;
- skill and category ownership;
- CEFR target-set version when applicable;
- earned and available points;
- evidence mode;
- finalization status;
- timestamp and provenance.

## 14. Unmapped and Legacy Data

### 14.1 Unmapped evidence

Evidence with no canonical target-action mapping stays visible to admins as pending review.

It is not deleted, but it must not silently affect learner profile percentages. Once it is mapped and finalized, a refresh can recalculate the profile.

### 14.2 Legacy mapping

Legacy mappings may remain for audit and migration history, but the canonical profile read path must use the approved published catalog.

Legacy data must not be treated as proof that the new target catalog is complete.

### 14.3 Provisional current state

The existing target and migration infrastructure remains provisional until the ground-up catalog, mapping contract, and percentage rules are approved.

Final cutover requires:

- approved target catalog;
- reviewed mappings;
- evidence parity;
- zero unexplained evidence loss;
- frozen legacy writes;
- verified rollback and audit paths.

## 15. Recommended Mock HTML Validation

Before changing production code, the mock should simulate one complete learner journey.

### 15.1 Mock inputs

Allow the user to choose:

- learner current level;
- course;
- skill;
- category;
- target;
- action;
- activity type;
- item count;
- earned points;
- available points;
- evidence mode;
- target-set version.

### 15.2 Mock data-flow view

Show each stage as a visible record:

~~~text
Activity item
  -> response
    -> evaluation
      -> evidence
        -> target-action contribution
          -> course metric
          -> level metric
          -> skill metric
          -> profile metric
~~~

### 15.3 Mock result views

Show at least four separate result cards:

1. Course target coverage
2. Learner performance in the course
3. Current CEFR level progress
4. Overall skill and profile score

Also show attempted versus unattempted units, mastered versus evidenced units, target-action details, course and level denominators, excluded unmapped evidence, refresh recalculation, history, and future CEFR alignment.

### 15.4 Required scenarios

The mock should test:

1. One target with one action and one correct response.
2. One target with multiple evidence records.
3. One activity containing different targets.
4. One activity containing different actions.
5. Six correct answers out of ten.
6. A course covering 70% of a level set.
7. Strong course performance but low full-level coverage.
8. Unmapped evidence.
9. Draft evidence that is not finalized.
10. A new published target-set version.
11. Previous-level viewing.
12. Promotion requiring review.

## 16. Critical Gaps to Resolve Before Coding

### 16.1 Target granularity

Decide whether the catalog uses broad open targets such as IPA consonants, specific targets such as /z/ consonant, activity content under a broad target, or a hybrid.

Recommendation: keep the catalog reasonably small and reusable, and keep specific symbols, words, and passages in activity content unless a specific item truly deserves target status.

### 16.2 Action catalog

Decide the final controlled action list and whether every action is available for every target.

Recommendation: use a small controlled catalog and allow free-text lesson outcomes separately.

### 16.3 Multiple actions

Decide whether every required action must be demonstrated for mastery or whether actions remain optional dimensions.

Recommendation: keep action scores separate and define which actions are required for mastery.

### 16.4 Multiple targets per item

Recommendation: use one target by default. Multiple targets require explicit attribution weights or separate scoring dimensions.

### 16.5 Unattempted units

Decide whether unattempted units count as zero in full-level progress or remain not measured.

Recommendation: show full-level progress and performance among attempted units separately.

### 16.6 Course coverage denominator

Decide whether coverage is calculated against all skill targets, the learner's current level, a published target-set version, or target-action units.

Recommendation: use the published target-action set for the selected skill and level.

### 16.7 Mastery and rubric thresholds

Decide the score threshold, evidence depth, repetition rule, and evidence modes required for mastery.

Recommendation: keep these configurable and versioned.

### 16.8 Overall profile weighting

Decide whether the six skills have equal weight or whether the published catalog defines weights.

Recommendation: choose one explicit policy and show it in the calculation explanation.

### 16.9 CEFR promotion

Recommendation: calculate an eligibility signal first and use a review or acceptance workflow before changing the learner's current level.

## 17. Recommended Implementation Order After Design Approval

Do not implement this order until the decisions above are approved.

1. Lock definitions and target granularity.
2. Lock the six skills and their categories.
3. Define and approve the action catalog.
4. Define the target-action mapping contract.
5. Define evidence fields and finalization states.
6. Define course coverage, learner coverage, performance, mastery, and profile formulas.
7. Build and review the mock HTML flow.
8. Build the ground-up published target catalog.
9. Build creator mapping and rubric workflows.
10. Validate the mock scenarios against real sample data.
11. Migrate only to approved published targets.
12. Run course, skill, level, and evidence parity checks.
13. Freeze legacy writes and complete canonical cutover.
14. Add CEFR target-level alignment and level history.
15. Add promotion review after the level rules are validated.

## 18. Final Mental Model

~~~text
The target is the language brick.
The action says what the learner does with that brick.
The activity gives the learner a chance to demonstrate it.
The response is evaluated.
The finalized evaluation becomes evidence.
Evidence is grouped by target and action.
Target-action results roll up into categories.
Categories roll up into skills.
Skills roll up into the language profile.
The current level supplies a versioned denominator.
Course coverage and learner achievement are reported separately.
~~~

The system is trustworthy only when every percentage can be traced back to the response, evidence, target-action mapping, and published denominator that produced it.
