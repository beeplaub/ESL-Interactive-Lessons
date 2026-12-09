# Learning Target Catalog Draft

> **Version 0.3 - atomic target model**

## Purpose

This is an editorial draft for the canonical learning-target repository. It is not a database seed and it does not create course mappings. The target catalog is the development-level source from which course creators will later choose targets when mapping questions and performance tasks.

The current canonical skill set is:

1. Pronunciation
2. Grammar
3. Listening
4. Speaking
5. Reading
6. Writing

The catalog is intentionally detailed. A skill may eventually contain dozens or hundreds of targets. The atomic appendix is now the authoritative candidate inventory; the earlier family tables are navigation sketches and must not be inserted as target rows when an atomic child already exists.

## Core Definition: The Smallest Useful Unit of a Skill

The learning target is the **smallest useful, reusable language object within a skill that can receive its own evidence**.

For Pronunciation, that object may be:

- one phoneme or sound target, such as `/p/` or `/theta/`;
- one vowel or diphthong target, such as `/ae/` or `/aI/`;
- one syllable feature, such as a stressed syllable or an unstressed schwa syllable;
- one prosodic pattern, such as a falling contour in a completed statement;
- one connected-speech feature, such as consonant-to-vowel linking.

The target itself remains verb-free. The measurable ability is formed later by attaching an Action Component:

```text
Skill: Pronunciation
Category: IPA Sounds
Learning target: /theta/ consonant sound
Action: Identify
```

The same target can later be paired with `Identify`, `Distinguish`, `Produce`, or `Transfer`. Those are different target-action abilities, not different learning targets.

### Sound inventory rule

The phrase `44 English sounds` is shorthand for a collection of separate phoneme targets. It is never stored as one learning target.

For example:

```text
Skill: Pronunciation
Category: IPA Sounds
Learning target: Voiceless dental fricative /θ/
Accent inventory: GENERAL_BRITISH_V1
```

The following are separate target rows:

- Voiceless dental fricative `/θ/`
- Voiced dental fricative `/ð/`
- Voiceless alveolar fricative `/s/`
- Voiced alveolar fricative `/z/`
- Long close front vowel `/iː/`
- Short near-close front vowel `/ɪ/`

The target row identifies the sound. Word position, exemplar words, and phonetic context are optional scope data. `Produce /θ/ in word-initial position` is not a new target; it is the existing `/θ/` target paired with the `Produce` action and a word-initial scope.

### British English reference collection

This is a conventional 44-item teaching inventory: 24 consonant targets and 20 vowel or diphthong targets. Each row is a separate target candidate.

| Group | IPA target |
| --- | --- |
| Consonant | `/p/` |
| Consonant | `/b/` |
| Consonant | `/t/` |
| Consonant | `/d/` |
| Consonant | `/k/` |
| Consonant | `/g/` |
| Consonant | `/tʃ/` |
| Consonant | `/dʒ/` |
| Consonant | `/f/` |
| Consonant | `/v/` |
| Consonant | `/θ/` |
| Consonant | `/ð/` |
| Consonant | `/s/` |
| Consonant | `/z/` |
| Consonant | `/ʃ/` |
| Consonant | `/ʒ/` |
| Consonant | `/h/` |
| Consonant | `/m/` |
| Consonant | `/n/` |
| Consonant | `/ŋ/` |
| Consonant | `/l/` |
| Consonant | `/r/` |
| Consonant | `/w/` |
| Consonant | `/j/` |
| Vowel | `/iː/` |
| Vowel | `/ɪ/` |
| Vowel | `/e/` |
| Vowel | `/æ/` |
| Vowel | `/ɑː/` |
| Vowel | `/ɒ/` |
| Vowel | `/ɔː/` |
| Vowel | `/ʊ/` |
| Vowel | `/uː/` |
| Vowel | `/ʌ/` |
| Vowel | `/ɜː/` |
| Vowel | `/ə/` |
| Diphthong | `/eɪ/` |
| Diphthong | `/aɪ/` |
| Diphthong | `/ɔɪ/` |
| Diphthong | `/əʊ/` |
| Diphthong | `/aʊ/` |
| Diphthong | `/ɪə/` |
| Diphthong | `/eə/` |
| Diphthong | `/ʊə/` |

### General American reference collection

The American collection must be versioned separately. The 24 consonants overlap substantially with the British collection, so the same canonical sound target can belong to both inventory versions. The vowel system varies by accent and merger pattern; this reference collection is therefore a catalog proposal, not a claim that every American speaker uses one identical inventory.

| Group | IPA target |
| --- | --- |
| Shared consonant | `/p/` |
| Shared consonant | `/b/` |
| Shared consonant | `/t/` |
| Shared consonant | `/d/` |
| Shared consonant | `/k/` |
| Shared consonant | `/g/` |
| Shared consonant | `/tʃ/` |
| Shared consonant | `/dʒ/` |
| Shared consonant | `/f/` |
| Shared consonant | `/v/` |
| Shared consonant | `/θ/` |
| Shared consonant | `/ð/` |
| Shared consonant | `/s/` |
| Shared consonant | `/z/` |
| Shared consonant | `/ʃ/` |
| Shared consonant | `/ʒ/` |
| Shared consonant | `/h/` |
| Shared consonant | `/m/` |
| Shared consonant | `/n/` |
| Shared consonant | `/ŋ/` |
| Shared consonant | `/l/` |
| Shared consonant | `/ɹ/` |
| Shared consonant | `/w/` |
| Shared consonant | `/j/` |
| American vowel | `/i/` |
| American vowel | `/ɪ/` |
| American vowel | `/ɛ/` |
| American vowel | `/æ/` |
| American vowel | `/ɑ/` |
| American vowel | `/ɔ/` |
| American vowel | `/ʊ/` |
| American vowel | `/u/` |
| American vowel | `/ʌ/` |
| American vowel | `/ə/` |
| American vowel | `/ɝ/` |
| American vowel | `/ɚ/` |
| American diphthong | `/eɪ/` |
| American diphthong | `/aɪ/` |
| American diphthong | `/ɔɪ/` |
| American diphthong | `/aʊ/` |
| American diphthong | `/oʊ/` |

The implementation should represent these as `learning_target` rows plus inventory membership rows. It should not create a new target every time the same sound appears in a different word or a different question.

### Atomic does not mean universally indivisible

`/theta/` may be the smallest useful target for one catalog. A phonetics researcher could split it into finer articulatory features, but that would not automatically create useful learner evidence. The catalog therefore uses the smallest **useful and independently assessable** unit, not the smallest possible physical feature.

### The 44-sound question

The familiar classroom phrase `44 English sounds` is a teaching convention, not a universal phoneme count. General American descriptions commonly agree on 24 consonants, while the vowel count varies with the reference accent, merger assumptions, and transcription system. The catalog must therefore store an explicit `accent_variant` and `inventory_version` instead of treating 44 as a permanent universal constant.

The first pronunciation inventory will use a reviewed General American reference set, with other accent inventories added as separate variants. A sound target must never be duplicated merely because the learner encounters it in a different word; word position and exemplar words are scope data.

## Target Rules

### A learning target is a language object

A target names the language content, feature, form, text type, or communicative resource being tracked. It does not contain an assessment verb.

Good examples:

- `English consonant sounds`
- `Past simple`
- `Main idea in short informational texts`
- `Turn-taking conventions`

Avoid embedding an action in the target:

- `Identify consonant sounds`
- `Produce the past simple`
- `Infer the main idea`

Those behaviors belong to the separate Action Component catalog and are attached later during course-level mapping.

### A target may have several level alignments

Do not duplicate the same target merely because it appears at more than one CEFR level. Keep one reusable target and attach level-specific alignment records. The alignment record can describe what changes at each level: range, complexity, independence, accuracy, context, or degree of nuance.

### A target may have controlled scope

Use an optional scope or tag when a creator needs a narrower instance without creating a new canonical target. Examples include word-initial position, an exemplar word, a specific inflectional ending, formal email, or reduced speech. Do not use scope to hide a genuinely different atomic object: `/p/` and `/b/` are separate phoneme targets; word-initial `/p/` and word-final `/p/` are usually scope variants of the same target.

### Category is a grouping layer

Categories help admins browse and maintain a large repository. They are not actions and they do not directly produce learner scores. The development hierarchy is:

```text
CEFR alignment
  -> Skill
    -> Category
      -> Learning target
        -> later: Target + Action mapping in a course activity
```

## CEFR Editorial Anchors

These are internal drafting anchors, not copied CEFR descriptors. The final alignment record should point to an approved CEFR descriptor and a target-set version.

| Level | Internal drafting anchor |
| --- | --- |
| A1 | Very familiar language, short formulaic forms, strong support, immediate context. |
| A2 | Routine everyday language, short connected stretches, predictable context, limited independence. |
| B1 | Familiar topics, connected language, ordinary interaction, some independence and repair. |
| B2 | More complex texts and interaction, clearer control, explanation and argument, less support. |
| C1 | Flexible, extended, well-organized language with nuance and register control. |
| C2 | Fine distinctions, high precision, broad range, idiomatic and context-sensitive control. |

The Council of Europe Companion Volume is the reference source for the final descriptor alignment. It includes revised phonological-control scales and detailed competence descriptors: [CEFR Companion Volume and language versions](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-companion-volume-and-its-language-versions) and [CEFR descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors).

## Catalog Record Shape

Each target should eventually have these editorial fields:

| Field | Meaning |
| --- | --- |
| Skill | One of the six canonical skills. |
| Category | A stable grouping within the skill. |
| Target label | A concise, verb-free language object. |
| Description | What the object includes and what it excludes. |
| Suggested first level | The earliest level where the object is introduced. |
| CEFR alignments | One or more level-specific descriptors and roles. |
| Scope options | Controlled narrower instances, if needed. |
| Allowed actions | Relevant actions from the action catalog, not embedded in the label. |
| Status | Draft, reviewed, published, or archived. |

## Family Navigation Sketches

The following skill sections are useful for browsing and category planning. They are not the final atomic rows. The detailed atomic appendix later in this file is the source to review for unique target objects.

## Pronunciation Target Families

### IPA and segmental sounds

| Suggested level | Target |
| --- | --- |
| A1 | English consonant sounds |
| A1 | English short vowel sounds |
| A1 | English long vowel sounds |
| A1 | Basic sound-to-symbol relationships |
| A1 | Initial consonants in familiar words |
| A1 | Final consonants in familiar words |
| A2 | English diphthongs |
| A2 | Consonant voicing contrasts |
| A2 | Place-of-articulation contrasts |
| A2 | Manner-of-articulation contrasts |
| A2 | Consonant clusters in familiar words |
| A2 | Syllable structure in common words |
| B1 | Vowel length contrasts |
| B1 | Minimal-pair sound contrasts |
| B1 | Consonant clusters across word boundaries |
| B1 | Reduced vowel schwa |
| B1 | Pronunciation of regular inflectional endings |
| B1 | Pronunciation of common irregular word forms |
| B2 | Less familiar vowel contrasts |
| B2 | Complex consonant clusters |
| B2 | Accent-sensitive sound variation |
| C1 | Fine-grained vowel quality distinctions |
| C1 | Fine-grained consonant quality distinctions |
| C1 | Intelligibility across accent variation |
| C2 | Context-sensitive phonological variation |

### Word stress and syllable prominence

| Suggested level | Target |
| --- | --- |
| A1 | Syllable boundaries in familiar words |
| A1 | Primary stress in common two-syllable words |
| A2 | Stress patterns in common multisyllabic words |
| A2 | Stress-related vowel reduction |
| B1 | Stress patterns in derived words |
| B1 | Stress changes across common word families |
| B1 | Compound-word stress |
| B2 | Contrastive word stress |
| B2 | Stress patterns in less familiar multisyllabic words |
| C1 | Stress variation for register and emphasis |
| C2 | Fine control of prominence in extended speech |

### Sentence stress, rhythm, and intonation

| Suggested level | Target |
| --- | --- |
| A1 | Prominence in short statements |
| A1 | Basic rising and falling pitch movement |
| A2 | Content-word and function-word prominence |
| A2 | Question and statement intonation |
| A2 | Rhythm in short familiar phrases |
| B1 | Sentence stress in connected speech |
| B1 | Rising intonation for continuation and checking |
| B1 | Falling intonation for completion and certainty |
| B1 | Contrastive prominence in familiar contexts |
| B2 | Intonation for attitude and stance |
| B2 | Rhythm across longer turns |
| C1 | Intonation for subtle discourse meaning |
| C1 | Prosodic organization of extended speech |
| C2 | Flexible prosodic control for nuance and rhetorical effect |

### Connected speech

| Suggested level | Target |
| --- | --- |
| A2 | Linking between common words |
| A2 | Weak forms in common function words |
| B1 | Vowel-to-consonant linking |
| B1 | Consonant-to-consonant linking |
| B1 | Common reductions in everyday speech |
| B1 | Rhythm across common word groups |
| B2 | Assimilation in familiar connected speech |
| B2 | Elision in common expressions |
| B2 | Boundary effects across phrases |
| C1 | Connected-speech variation by register |
| C2 | Flexible connected-speech control for natural interaction |

## Grammar Target Families

### Sentence foundations

| Suggested level | Target |
| --- | --- |
| A1 | Basic word order |
| A1 | Subject and object position |
| A1 | Statements and basic questions |
| A1 | Basic negation |
| A1 | Imperatives |
| A2 | Coordinated clauses |
| A2 | Basic subordinate clauses |
| B1 | Clause combining for explanation |
| B1 | Clause combining for contrast and cause |
| B2 | Complex sentence organization |
| C1 | Flexible sentence architecture |
| C2 | Fine control of sentence structure for effect |

### Nouns, determiners, and reference

| Suggested level | Target |
| --- | --- |
| A1 | Singular and plural nouns |
| A1 | Personal pronouns |
| A1 | Basic possessives |
| A1 | Basic articles |
| A2 | Count and non-count nouns |
| A2 | Quantifiers for everyday quantities |
| A2 | Demonstratives and basic reference |
| B1 | Article choice with general and specific reference |
| B1 | Complex noun phrases |
| B1 | Indefinite pronouns and reference chains |
| B2 | Abstract and mass-noun reference |
| B2 | Determiner choice in formal and informational language |
| C1 | Dense noun phrases in academic and professional language |
| C2 | Precise reference across extended discourse |

### Tense, aspect, and time

| Suggested level | Target |
| --- | --- |
| A1 | Present simple |
| A1 | Basic past forms |
| A1 | Basic future expressions |
| A2 | Present continuous |
| A2 | Past continuous |
| A2 | Present perfect for experience and recent events |
| B1 | Present perfect and past simple contrast |
| B1 | Past perfect |
| B1 | Future forms and future meaning |
| B1 | Used-to patterns |
| B2 | Perfect and continuous aspect combinations |
| B2 | Narrative tense organization |
| C1 | Subtle temporal relationships across discourse |
| C2 | Flexible tense and aspect choices for discourse effect |

### Modality, condition, and stance

| Suggested level | Target |
| --- | --- |
| A1 | Can and cannot |
| A2 | Requests and permission with modal forms |
| A2 | Obligation and prohibition |
| A2 | Basic possibility and prediction |
| B1 | Advice and recommendation |
| B1 | Zero and first conditionals |
| B1 | Second conditional |
| B1 | Reported possibility and certainty |
| B2 | Third conditional |
| B2 | Mixed conditional patterns |
| B2 | Modal perfect forms |
| C1 | Hedging and degrees of certainty |
| C1 | Formal stance and evaluation |
| C2 | Fine-grained modality and authorial stance |

### Clauses and discourse grammar

| Suggested level | Target |
| --- | --- |
| A2 | Relative clauses with common pronouns |
| B1 | Defining and non-defining relative clauses |
| B1 | Reported speech |
| B1 | Basic passive forms |
| B2 | Passive voice across complex tenses |
| B2 | Causative structures |
| B2 | Participial clauses |
| B2 | Inversion for emphasis |
| C1 | Cleft and pseudo-cleft structures |
| C1 | Nominalization |
| C1 | Fronting and marked word order |
| C2 | Stylistic variation in clause structure |

### Prepositions, adverbs, and grammatical patterns

| Suggested level | Target |
| --- | --- |
| A1 | Place and time prepositions |
| A2 | Movement and direction prepositions |
| A2 | Adverb position |
| B1 | Preposition patterns after common verbs |
| B1 | Adjective and adverb comparison |
| B2 | Preposition choice in formal combinations |
| B2 | Adverbial clauses |
| C1 | Discourse adverbials and stance adverbials |
| C2 | Register-sensitive grammatical pattern choice |

## Listening Target Families

### Sound and word recognition

| Suggested level | Target |
| --- | --- |
| A1 | Familiar word forms in clear speech |
| A1 | Basic numbers, names, and dates |
| A2 | Common reduced forms |
| A2 | Word boundaries in short phrases |
| B1 | Connected-speech word boundaries |
| B1 | Common pronunciation variation |
| B2 | Less familiar accent features |
| C1 | Rapid and reduced speech features |
| C2 | Fine-grained phonological and pragmatic cues |

### Meaning, organization, and inference

| Suggested level | Target |
| --- | --- |
| A1 | Main information in short familiar messages |
| A1 | Specific details in routine speech |
| A2 | Main idea in short everyday conversations |
| A2 | Sequence and time relations |
| B1 | Main points in extended familiar speech |
| B1 | Supporting details |
| B1 | Speaker intention in routine contexts |
| B2 | Organization of extended speech |
| B2 | Implied meaning and attitude |
| B2 | Argument structure in spoken language |
| C1 | Nuance, stance, and rhetorical organization |
| C1 | Specialized spoken discourse |
| C2 | Subtle implication, irony, and layered meaning |

### Interactional listening

| Suggested level | Target |
| --- | --- |
| A1 | Routine instructions and requests |
| A2 | Offers, invitations, and refusals |
| B1 | Turn purpose and response relevance |
| B1 | Repair and clarification cues |
| B2 | Turn-taking and stance in group discussion |
| C1 | Implicit negotiation and interpersonal positioning |
| C2 | Rapid interactional shifts and subtle cues |

## Speaking Target Families

### Interaction and participation

| Suggested level | Target |
| --- | --- |
| A1 | Personal information exchanges |
| A1 | Basic greetings and social routines |
| A2 | Requests and offers |
| A2 | Invitations and arrangements |
| B1 | Opinions on familiar topics |
| B1 | Reasons and explanations |
| B1 | Turn-taking in ordinary conversation |
| B2 | Discussion of abstract and practical issues |
| B2 | Negotiation and collaborative problem-solving |
| C1 | Flexible participation in complex discussion |
| C1 | Register-sensitive interaction |
| C2 | Precise and nuanced interpersonal positioning |

### Fluency, organization, and repair

| Suggested level | Target |
| --- | --- |
| A1 | Short memorized speech sequences |
| A2 | Short connected descriptions |
| B1 | Connected narrative structure |
| B1 | Basic discourse markers |
| B1 | Self-correction and clarification resources |
| B2 | Extended explanation and argument |
| B2 | Coherent presentation structure |
| B2 | Flexible repair during interaction |
| C1 | Extended spontaneous discourse |
| C1 | Fine control of emphasis and framing |
| C2 | Flexible rhetorical organization and repair |

### Functional language

| Suggested level | Target |
| --- | --- |
| A1 | Basic requests and needs |
| A2 | Suggestions and advice |
| A2 | Agreement and disagreement |
| B1 | Complaints and explanations |
| B1 | Clarification and confirmation |
| B2 | Persuasion and negotiation |
| B2 | Diplomatic disagreement |
| C1 | Formal presentation language |
| C1 | Nuanced evaluation and qualification |
| C2 | Context-sensitive rhetorical and interpersonal language |

## Reading Target Families

### Word and sentence processing

| Suggested level | Target |
| --- | --- |
| A1 | High-frequency written words |
| A1 | Basic signs, labels, and notices |
| A2 | Common spelling patterns |
| A2 | Sentence-level reference |
| B1 | Word formation clues in context |
| B1 | Complex sentence relationships |
| B2 | Dense noun phrases |
| B2 | Specialized vocabulary in context |
| C1 | Syntactic compression and nominalization |
| C2 | Stylistically marked written language |

### Meaning and text organization

| Suggested level | Target |
| --- | --- |
| A1 | Main information in short practical texts |
| A1 | Specific information in simple texts |
| A2 | Main idea in short descriptive texts |
| A2 | Chronology and simple cause |
| B1 | Main points in connected texts |
| B1 | Supporting evidence and examples |
| B1 | Text organization and paragraph purpose |
| B2 | Argument and counterargument |
| B2 | Writer attitude and stance |
| B2 | Inference across paragraphs |
| C1 | Implicit meaning and rhetorical structure |
| C1 | Specialized and academic text organization |
| C2 | Fine distinctions in tone, implication, and style |

### Text types and critical reading

| Suggested level | Target |
| --- | --- |
| A2 | Everyday transactional texts |
| B1 | Informational and narrative texts |
| B1 | Personal and professional correspondence |
| B2 | Reports and opinion texts |
| B2 | Evidence and source relationships |
| C1 | Academic and professional argument |
| C1 | Bias, framing, and rhetorical positioning |
| C2 | Intertextuality and stylistic nuance |

## Writing Target Families

### Word, sentence, and accuracy resources

| Suggested level | Target |
| --- | --- |
| A1 | Basic personal information sentences |
| A1 | Common spelling patterns |
| A1 | Basic punctuation |
| A2 | Connected sentences about familiar topics |
| A2 | Basic paragraph structure |
| B1 | Tense and reference consistency in connected writing |
| B1 | Sentence combining |
| B1 | Common cohesion devices |
| B2 | Complex sentence control |
| B2 | Formal punctuation and paragraphing |
| C1 | Syntactic variety and compression |
| C2 | Precise stylistic and grammatical control |

### Text organization and genre

| Suggested level | Target |
| --- | --- |
| A1 | Short messages and forms |
| A2 | Descriptions and simple narratives |
| A2 | Short emails and notes |
| B1 | Structured personal and professional emails |
| B1 | Descriptive and narrative paragraphs |
| B1 | Simple opinion writing |
| B2 | Formal correspondence |
| B2 | Reports and structured arguments |
| B2 | Introduction, development, and conclusion patterns |
| C1 | Academic and professional genres |
| C1 | Counterargument and qualification |
| C1 | Register and audience adaptation |
| C2 | Flexible genre control and rhetorical effect |

### Cohesion, revision, and source use

| Suggested level | Target |
| --- | --- |
| A2 | Basic linking words |
| B1 | Reference and substitution across a text |
| B1 | Paragraph-level cohesion |
| B2 | Logical connectors and discourse relations |
| B2 | Revision of organization and clarity |
| C1 | Cohesion across extended argument |
| C1 | Synthesis of multiple source ideas |
| C2 | Precise control of voice, stance, and rhetorical cohesion |

## What This Draft Does Not Decide Yet

The following decisions remain editorial and should be made before bulk insertion:

1. Whether a target such as `English consonant sounds` stays broad with controlled scope tags, or is split into separate targets for every sound.
2. Whether a target may align to multiple skills or must have one primary skill.
3. Which targets are introduced, practised, expected, or extended at each CEFR level.
4. The minimum evidence depth and mastery threshold for each level alignment.
5. Whether categories remain flat or allow one additional subcategory.
6. Whether the catalog uses Pre-A1 in addition to the current app's A1-C2 level set.

## Recommended Editorial Sequence

1. Review the category names and remove categories that do not help browsing.
2. Finalize Pronunciation at a useful level of detail.
3. Finalize Grammar because it will have the largest target inventory.
4. Expand Listening, Speaking, Reading, and Writing using the same record shape.
5. Add CEFR alignment records and publish versioned level sets.
6. Only then map real course questions and performance tasks.

This draft is intentionally unpublished. It is a discussion artifact for the development-level catalog design.

## Expanded Atomic Candidate Inventory

The rows below are a larger development-level inventory. They are deliberately written as individual language objects rather than activities or action statements. The IDs are editorial IDs for review only; they are not database IDs.

The broader examples in the earlier sections should be treated as target families until this atomic appendix is reviewed. A family must not be published alongside its own atomic children unless the admin explicitly decides that both levels are needed for reporting.

### Pronunciation atomic candidates

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| PRON-001 | A1 | Consonants | Voiceless bilabial plosive /p/ |
| PRON-002 | A1 | Consonants | Voiced bilabial plosive /b/ |
| PRON-003 | A1 | Consonants | Voiceless alveolar plosive /t/ |
| PRON-004 | A1 | Consonants | Voiced alveolar plosive /d/ |
| PRON-005 | A1 | Consonants | Voiceless velar plosive /k/ |
| PRON-006 | A1 | Consonants | Voiced velar plosive /g/ |
| PRON-007 | A1 | Consonants | Voiceless labiodental fricative /f/ |
| PRON-008 | A1 | Consonants | Voiced labiodental fricative /v/ |
| PRON-009 | A1 | Consonants | Voiceless dental fricative /theta/ |
| PRON-010 | A1 | Consonants | Voiced dental fricative /eth/ |
| PRON-011 | A1 | Consonants | Voiceless alveolar fricative /s/ |
| PRON-012 | A1 | Consonants | Voiced alveolar fricative /z/ |
| PRON-013 | A1 | Consonants | Voiceless postalveolar fricative /sh/ |
| PRON-014 | A1 | Consonants | Voiced postalveolar fricative /zh/ |
| PRON-015 | A1 | Consonants | Glottal fricative /h/ |
| PRON-016 | A1 | Consonants | Bilabial nasal /m/ |
| PRON-017 | A1 | Consonants | Alveolar nasal /n/ |
| PRON-018 | A1 | Consonants | Velar nasal /ng/ |
| PRON-019 | A1 | Consonants | Alveolar lateral approximant /l/ |
| PRON-020 | A1 | Consonants | Alveolar approximant /r/ |
| PRON-021 | A1 | Consonants | Labial-velar approximant /w/ |
| PRON-022 | A1 | Consonants | Palatal approximant /y/ |
| PRON-023 | A1 | Consonants | Voiceless postalveolar affricate /ch/ |
| PRON-024 | A1 | Consonants | Voiced postalveolar affricate /j/ |
| PRON-025 | A1 | General American vowels | High front vowel /i/ |
| PRON-026 | A1 | General American vowels | High lax front vowel /ɪ/ |
| PRON-027 | A1 | General American vowels | Mid front vowel /ɛ/ |
| PRON-028 | A1 | General American vowels | Low front vowel /æ/ |
| PRON-029 | A1 | General American vowels | Low back vowel /ɑ/ |
| PRON-030 | A1 | General American vowels | Mid back vowel /ɔ/ |
| PRON-031 | A1 | General American vowels | High lax back vowel /ʊ/ |
| PRON-032 | A1 | General American vowels | High back vowel /u/ |
| PRON-033 | A1 | General American vowels | Central vowel /ʌ/ |
| PRON-034 | A1 | General American vowels | Schwa /ə/ |
| PRON-035 | A2 | General American vowels | Rhotic stressed vowel /ɝ/ |
| PRON-036 | A2 | General American vowels | Rhotic unstressed vowel /ɚ/ |
| PRON-037 | A2 | General American diphthongs | Diphthong /eɪ/ |
| PRON-038 | A2 | General American diphthongs | Diphthong /aɪ/ |
| PRON-039 | A2 | General American diphthongs | Diphthong /ɔɪ/ |
| PRON-040 | A2 | General American diphthongs | Diphthong /aʊ/ |
| PRON-041 | A2 | General American diphthongs | Diphthong /oʊ/ |
| PRON-042 | A2 | Syllables | Open syllable structure |
| PRON-043 | A2 | Syllables | Closed syllable structure |
| PRON-044 | A2 | Syllables | Initial consonant cluster structure |
| PRON-045 | A2 | Syllables | Final consonant cluster structure |
| PRON-046 | A2 | Stress | Primary stress in two-syllable nouns |
| PRON-047 | A2 | Stress | Primary stress in two-syllable verbs |
| PRON-048 | A2 | Stress | Stress-related schwa in unstressed syllables |
| PRON-049 | B1 | Prosody | Contrastive sentence prominence |
| PRON-050 | B1 | Prosody | Falling contour in completed statements |
| PRON-051 | B1 | Prosody | Rising contour in yes-no questions |
| PRON-052 | B1 | Prosody | Rising contour for continuation |
| PRON-053 | B1 | Prosody | List intonation pattern |
| PRON-054 | B1 | Rhythm | Content-word prominence in short utterances |
| PRON-055 | B1 | Rhythm | Function-word reduction in short utterances |
| PRON-056 | B1 | Connected speech | Vowel-to-consonant linking |
| PRON-057 | B1 | Connected speech | Consonant-to-vowel linking |
| PRON-058 | B2 | Connected speech | Consonant assimilation at word boundaries |
| PRON-059 | B2 | Connected speech | Consonant deletion in common clusters |
| PRON-060 | B2 | Connected speech | Register-sensitive connected-speech variation |

### Pronunciation syllable and prosody additions

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| PRON-061 | A1 | Syllables | Stressed syllable in a two-syllable word |
| PRON-062 | A1 | Syllables | Unstressed syllable in a two-syllable word |
| PRON-063 | A2 | Syllables | Stressed syllable in a multisyllabic word |
| PRON-064 | A2 | Syllables | Unstressed schwa syllable in a multisyllabic word |
| PRON-065 | B1 | Syllables | Primary stress in a derived word |
| PRON-066 | B1 | Syllables | Secondary stress in a longer word |
| PRON-067 | B1 | Word stress | Stress shift across a related noun-verb pair |
| PRON-068 | B1 | Word stress | Stress pattern in a compound noun |
| PRON-069 | B1 | Word stress | Stress pattern in a phrasal verb |
| PRON-070 | B2 | Word stress | Contrastive stress for correction |
| PRON-071 | B2 | Sentence stress | Prominent content word in a short clause |
| PRON-072 | B2 | Sentence stress | Reduced function word in a short clause |
| PRON-073 | B2 | Rhythm | Stress-timed grouping in a short utterance |
| PRON-074 | C1 | Prosody | Secondary prominence in extended speech |
| PRON-075 | C1 | Prosody | Prosodic boundary between discourse units |
| PRON-076 | C2 | Prosody | Prosodic prominence for rhetorical nuance |
| PRON-077 | B1 | Rhotic vowels | R-colored vowel in `-ar` patterns |
| PRON-078 | B1 | Rhotic vowels | R-colored vowel in `-er` patterns |
| PRON-079 | B1 | Rhotic vowels | R-colored vowel in `-or` patterns |

### Accent-specific inventory policy

The phoneme rows above should be published with an explicit accent inventory rather than presented as accent-free facts. The initial catalog should create at least these controlled values:

| Inventory | Use |
| --- | --- |
| `GENERAL_AMERICAN_V1` | The first American English reference inventory for the platform. |
| `GENERAL_BRITISH_V1` | A separate British reference inventory when editorially approved. |
| `ACCENT_NEUTRAL_FEATURE_V1` | Cross-accent targets such as syllable stress, prominence, and intelligibility. |

For `GENERAL_AMERICAN_V1`, the consonant target set contains the 24 commonly used consonant phonemes: `/p, b, t, d, k, g, tʃ, dʒ, f, v, θ, ð, s, z, ʃ, ʒ, h, m, n, ŋ, l, ɹ, w, j/`. The exact IPA rendering should be stored in the target record, while the displayed label can use a readable name.

The American vowel inventory must be versioned separately because analyses differ in the number of monophthongs, r-colored vowels, mergers, and diphthongs. The catalog should not silently promise that every American speaker has exactly the same 20-vowel inventory. The target rows can still be individual and detailed; the inventory version explains which rows are active for a selected reference accent.

### Grammar atomic candidates

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| GRAM-001 | A1 | Sentence structure | Basic declarative word order |
| GRAM-002 | A1 | Sentence structure | Basic subject pronouns |
| GRAM-003 | A1 | Sentence structure | Basic object pronouns |
| GRAM-004 | A1 | Sentence structure | Basic yes-no question order |
| GRAM-005 | A1 | Sentence structure | Basic wh-question order |
| GRAM-006 | A1 | Sentence structure | Basic negative sentence order |
| GRAM-007 | A1 | Nouns | Singular noun forms |
| GRAM-008 | A1 | Nouns | Regular plural noun forms |
| GRAM-009 | A1 | Nouns | Irregular plural noun forms |
| GRAM-010 | A1 | Determiners | Definite article |
| GRAM-011 | A1 | Determiners | Indefinite articles |
| GRAM-012 | A1 | Determiners | Basic demonstratives |
| GRAM-013 | A1 | Possession | Possessive determiners |
| GRAM-014 | A1 | Possession | Possessive pronouns |
| GRAM-015 | A1 | Verbs | Be in the present |
| GRAM-016 | A1 | Verbs | Have in the present |
| GRAM-017 | A1 | Verbs | Present simple affirmative form |
| GRAM-018 | A1 | Verbs | Present simple negative form |
| GRAM-019 | A1 | Verbs | Present simple question form |
| GRAM-020 | A1 | Time | Basic time prepositions |
| GRAM-021 | A1 | Place | Basic place prepositions |
| GRAM-022 | A1 | Adjectives | Basic adjective position |
| GRAM-023 | A1 | Adverbs | Basic frequency adverbs |
| GRAM-024 | A1 | Modality | Can for ability |
| GRAM-025 | A1 | Modality | Can for permission |
| GRAM-026 | A2 | Time and aspect | Present continuous affirmative form |
| GRAM-027 | A2 | Time and aspect | Present continuous negative form |
| GRAM-028 | A2 | Time and aspect | Present continuous question form |
| GRAM-029 | A2 | Time and aspect | Past simple regular form |
| GRAM-030 | A2 | Time and aspect | Past simple irregular form |
| GRAM-031 | A2 | Time and aspect | Past simple negative form |
| GRAM-032 | A2 | Time and aspect | Past simple question form |
| GRAM-033 | A2 | Time and aspect | Past continuous form |
| GRAM-034 | A2 | Time and aspect | Going-to future form |
| GRAM-035 | A2 | Time and aspect | Will future form |
| GRAM-036 | A2 | Nouns | Count and non-count noun distinction |
| GRAM-037 | A2 | Determiners | Quantifiers for count nouns |
| GRAM-038 | A2 | Determiners | Quantifiers for non-count nouns |
| GRAM-039 | A2 | Reference | Indefinite pronouns |
| GRAM-040 | A2 | Comparison | Comparative adjective forms |
| GRAM-041 | A2 | Comparison | Superlative adjective forms |
| GRAM-042 | A2 | Modality | Must for obligation |
| GRAM-043 | A2 | Modality | Have to for obligation |
| GRAM-044 | A2 | Modality | Should for advice |
| GRAM-045 | A2 | Clauses | Basic coordinating conjunctions |
| GRAM-046 | B1 | Time and aspect | Present perfect for experience |
| GRAM-047 | B1 | Time and aspect | Present perfect for unfinished time |
| GRAM-048 | B1 | Time and aspect | Present perfect and past simple contrast |
| GRAM-049 | B1 | Time and aspect | Past perfect form |
| GRAM-050 | B1 | Time and aspect | Used-to form |
| GRAM-051 | B1 | Clauses | Defining relative clauses |
| GRAM-052 | B1 | Clauses | Reported statements |
| GRAM-053 | B1 | Clauses | Basic passive voice |
| GRAM-054 | B1 | Condition | Zero conditional |
| GRAM-055 | B1 | Condition | First conditional |
| GRAM-056 | B1 | Modality | May and might for possibility |
| GRAM-057 | B1 | Modality | Need to for necessity |
| GRAM-058 | B1 | Prepositions | Verb-preposition combinations |
| GRAM-059 | B1 | Prepositions | Adjective-preposition combinations |
| GRAM-060 | B1 | Adverbs | Adverb position in clauses |
| GRAM-061 | B1 | Cohesion | Basic pronoun reference chains |
| GRAM-062 | B1 | Cohesion | Basic substitution with one and ones |
| GRAM-063 | B1 | Word formation | Common noun suffixes |
| GRAM-064 | B1 | Word formation | Common adjective suffixes |
| GRAM-065 | B1 | Word formation | Common adverb suffixes |
| GRAM-066 | B2 | Time and aspect | Present perfect continuous form |
| GRAM-067 | B2 | Time and aspect | Past perfect continuous form |
| GRAM-068 | B2 | Time and aspect | Future continuous form |
| GRAM-069 | B2 | Time and aspect | Future perfect form |
| GRAM-070 | B2 | Condition | Second conditional |
| GRAM-071 | B2 | Condition | Third conditional |
| GRAM-072 | B2 | Condition | Mixed conditional patterns |
| GRAM-073 | B2 | Modality | Modal perfect forms |
| GRAM-074 | B2 | Clauses | Non-defining relative clauses |
| GRAM-075 | B2 | Clauses | Passive reporting structures |
| GRAM-076 | B2 | Clauses | Causative have and get |
| GRAM-077 | B2 | Clauses | Participial clauses |
| GRAM-078 | B2 | Clauses | Basic inversion for emphasis |
| GRAM-079 | B2 | Cohesion | Logical subordinating conjunctions |
| GRAM-080 | B2 | Noun phrases | Complex premodification |
| GRAM-081 | C1 | Clause structure | Cleft sentences |
| GRAM-082 | C1 | Clause structure | Pseudo-cleft sentences |
| GRAM-083 | C1 | Clause structure | Fronted adverbial structures |
| GRAM-084 | C1 | Clause structure | Negative inversion |
| GRAM-085 | C1 | Noun phrases | Nominalization patterns |
| GRAM-086 | C1 | Noun phrases | Dense postmodified noun phrases |
| GRAM-087 | C1 | Modality | Formal hedging structures |
| GRAM-088 | C1 | Modality | Concession and qualification structures |
| GRAM-089 | C1 | Cohesion | Lexical reference across paragraphs |
| GRAM-090 | C1 | Register | Formal and informal grammatical alternation |
| GRAM-091 | C2 | Clause structure | Stylistic word-order variation |
| GRAM-092 | C2 | Clause structure | Ellipsis across coordinated clauses |
| GRAM-093 | C2 | Modality | Fine-grained epistemic stance |
| GRAM-094 | C2 | Register | Genre-sensitive grammatical choices |
| GRAM-095 | C2 | Cohesion | Long-range grammatical reference |

### Listening atomic candidates

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| LIST-001 | A1 | Routine language | Personal names in clear speech |
| LIST-002 | A1 | Routine language | Numbers and prices |
| LIST-003 | A1 | Routine language | Dates and times |
| LIST-004 | A1 | Routine language | Greeting tokens in spoken input |
| LIST-005 | A1 | Instructions | One-step classroom instructions |
| LIST-006 | A1 | Details | Personal-detail information in spoken input |
| LIST-007 | A2 | Routine language | Everyday requests |
| LIST-008 | A2 | Routine language | Invitations and arrangements |
| LIST-009 | A2 | Details | Shopping details |
| LIST-010 | A2 | Details | Travel information |
| LIST-011 | A2 | Sequence | Time sequence in short narratives |
| LIST-012 | A2 | Interaction | Agreement and disagreement cues |
| LIST-013 | B1 | Gist | Main points in familiar conversations |
| LIST-014 | B1 | Gist | Main points in short presentations |
| LIST-015 | B1 | Details | Supporting details in familiar topics |
| LIST-016 | B1 | Organization | Signposting in short talks |
| LIST-017 | B1 | Interaction | Clarification requests |
| LIST-018 | B1 | Interaction | Repair sequences |
| LIST-019 | B1 | Stance | Basic speaker attitude |
| LIST-020 | B1 | Connected speech | Word boundaries in ordinary speech |
| LIST-021 | B1 | Connected speech | Common weak forms |
| LIST-022 | B2 | Gist | Main argument in extended speech |
| LIST-023 | B2 | Organization | Supporting argument structure |
| LIST-024 | B2 | Organization | Contrast and concession in speech |
| LIST-025 | B2 | Stance | Speaker certainty and doubt |
| LIST-026 | B2 | Stance | Speaker evaluation |
| LIST-027 | B2 | Interaction | Group-discussion turn shifts |
| LIST-028 | B2 | Inference | Implied meaning in familiar topics |
| LIST-029 | B2 | Accent variation | Common accent features |
| LIST-030 | C1 | Organization | Rhetorical organization in lectures |
| LIST-031 | C1 | Stance | Subtle interpersonal stance |
| LIST-032 | C1 | Inference | Implicit assumptions in spoken discourse |
| LIST-033 | C1 | Specialized language | Professional spoken terminology |
| LIST-034 | C1 | Interaction | Rapid overlapping interaction |
| LIST-035 | C2 | Inference | Irony and layered implication |
| LIST-036 | C2 | Stance | Fine distinctions of attitude |
| LIST-037 | C2 | Organization | Complex rhetorical shifts |

### Speaking atomic candidates

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| SPEAK-001 | A1 | Social interaction | Greeting routines in live interaction |
| SPEAK-002 | A1 | Social interaction | Personal introductions |
| SPEAK-003 | A1 | Information exchange | Personal-detail exchanges in live interaction |
| SPEAK-004 | A1 | Information exchange | Basic likes and dislikes |
| SPEAK-005 | A1 | Transactional language | Simple requests |
| SPEAK-006 | A1 | Transactional language | Basic thanks and apologies |
| SPEAK-007 | A2 | Transactional language | Offers and invitations |
| SPEAK-008 | A2 | Transactional language | Arrangements and appointments |
| SPEAK-009 | A2 | Description | Familiar people and places |
| SPEAK-010 | A2 | Narration | Short past events |
| SPEAK-011 | A2 | Opinion | Simple preferences and reasons |
| SPEAK-012 | A2 | Repair | Basic repetition requests |
| SPEAK-013 | B1 | Description | Connected description of familiar topics |
| SPEAK-014 | B1 | Narration | Chronological personal narrative |
| SPEAK-015 | B1 | Explanation | Reasons and consequences |
| SPEAK-016 | B1 | Opinion | Opinion with supporting reasons |
| SPEAK-017 | B1 | Interaction | Turn entry in ordinary conversation |
| SPEAK-018 | B1 | Interaction | Turn exit in ordinary conversation |
| SPEAK-019 | B1 | Repair | Clarification and confirmation |
| SPEAK-020 | B1 | Fluency | Discourse markers in connected speech |
| SPEAK-021 | B2 | Discussion | Abstract topic discussion |
| SPEAK-022 | B2 | Argument | Claim and supporting evidence |
| SPEAK-023 | B2 | Argument | Counterargument structure |
| SPEAK-024 | B2 | Negotiation | Collaborative problem-solving |
| SPEAK-025 | B2 | Interaction | Diplomatic disagreement |
| SPEAK-026 | B2 | Presentation | Structured extended presentation |
| SPEAK-027 | B2 | Register | Formal and informal interaction |
| SPEAK-028 | C1 | Argument | Qualified position-taking |
| SPEAK-029 | C1 | Presentation | Extended professional presentation |
| SPEAK-030 | C1 | Interaction | Nuanced interpersonal positioning |
| SPEAK-031 | C1 | Repair | Flexible repair during rapid interaction |
| SPEAK-032 | C1 | Register | Audience-sensitive language choices |
| SPEAK-033 | C1 | Fluency | Spontaneous extended discourse |
| SPEAK-034 | C2 | Argument | Multi-perspective argument organization |
| SPEAK-035 | C2 | Register | Fine-grained rhetorical register |
| SPEAK-036 | C2 | Interaction | Subtle interpersonal framing |
| SPEAK-037 | C2 | Fluency | Flexible rhetorical control |

### Reading atomic candidates

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| READ-001 | A1 | Practical text | Signs and labels |
| READ-002 | A1 | Practical text | Simple forms |
| READ-003 | A1 | Practical text | Short notices |
| READ-004 | A1 | Details | Names, numbers, and dates |
| READ-005 | A1 | Sentence meaning | Basic sentence reference |
| READ-006 | A1 | Vocabulary | High-frequency written words |
| READ-007 | A2 | Practical text | Short messages |
| READ-008 | A2 | Practical text | Simple emails |
| READ-009 | A2 | Description | Short descriptive texts |
| READ-010 | A2 | Narrative | Simple event sequence |
| READ-011 | A2 | Details | Explicit reasons and results |
| READ-012 | A2 | Text structure | Headings and sections |
| READ-013 | B1 | Gist | Main points in connected texts |
| READ-014 | B1 | Details | Supporting examples |
| READ-015 | B1 | Organization | Paragraph purpose |
| READ-016 | B1 | Reference | Pronoun reference across paragraphs |
| READ-017 | B1 | Vocabulary | Word formation clues |
| READ-018 | B1 | Genre | Personal and professional correspondence |
| READ-019 | B1 | Inference | Straightforward implied meaning |
| READ-020 | B2 | Argument | Claim and evidence relationships |
| READ-021 | B2 | Argument | Counterargument signals |
| READ-022 | B2 | Organization | Complex paragraph relationships |
| READ-023 | B2 | Stance | Writer attitude |
| READ-024 | B2 | Inference | Cross-paragraph inference |
| READ-025 | B2 | Genre | Reports and opinion texts |
| READ-026 | B2 | Vocabulary | Specialized meaning from context |
| READ-027 | C1 | Argument | Academic argument structure |
| READ-028 | C1 | Stance | Bias and framing |
| READ-029 | C1 | Inference | Implicit assumptions in written discourse |
| READ-030 | C1 | Genre | Professional and academic text conventions |
| READ-031 | C1 | Style | Tone and register variation |
| READ-032 | C1 | Text relations | Synthesis across sources |
| READ-033 | C2 | Style | Fine stylistic distinctions |
| READ-034 | C2 | Inference | Layered implication and irony |
| READ-035 | C2 | Text relations | Intertextual relationships |
| READ-036 | C2 | Argument | Complex rhetorical positioning |
| READ-037 | C2 | Genre | Highly specialized written discourse |

### Writing atomic candidates

| ID | Level | Category | Learning target |
| --- | --- | --- | --- |
| WRIT-001 | A1 | Sentence | Basic personal-information sentences |
| WRIT-002 | A1 | Sentence | Basic present-time sentences |
| WRIT-003 | A1 | Sentence | Basic past-time sentences |
| WRIT-004 | A1 | Form | Common spelling patterns |
| WRIT-005 | A1 | Form | Basic capitalization |
| WRIT-006 | A1 | Form | Basic sentence punctuation |
| WRIT-007 | A2 | Message | Short personal messages |
| WRIT-008 | A2 | Description | Familiar-person description |
| WRIT-009 | A2 | Description | Familiar-place description |
| WRIT-010 | A2 | Narration | Short event narrative |
| WRIT-011 | A2 | Email | Short informal email |
| WRIT-012 | A2 | Cohesion | Basic sentence linking |
| WRIT-013 | B1 | Paragraph | Topic sentence structure |
| WRIT-014 | B1 | Paragraph | Supporting-detail structure |
| WRIT-015 | B1 | Narration | Ordered personal narrative |
| WRIT-016 | B1 | Description | Connected factual description |
| WRIT-017 | B1 | Email | Structured professional email |
| WRIT-018 | B1 | Opinion | Opinion with reasons |
| WRIT-019 | B1 | Cohesion | Reference across a paragraph |
| WRIT-020 | B1 | Cohesion | Common discourse connectors |
| WRIT-021 | B2 | Argument | Claim and evidence structure |
| WRIT-022 | B2 | Argument | Counterargument paragraph |
| WRIT-023 | B2 | Report | Structured report sections |
| WRIT-024 | B2 | Email | Formal complaint email |
| WRIT-025 | B2 | Register | Formal and informal register choices |
| WRIT-026 | B2 | Revision | Organization-level revision |
| WRIT-027 | B2 | Cohesion | Logical discourse relations |
| WRIT-028 | C1 | Argument | Qualified academic position |
| WRIT-029 | C1 | Report | Professional analytical report |
| WRIT-030 | C1 | Synthesis | Synthesis of multiple sources |
| WRIT-031 | C1 | Register | Audience-specific register |
| WRIT-032 | C1 | Cohesion | Extended argumentative cohesion |
| WRIT-033 | C1 | Revision | Revision for precision and economy |
| WRIT-034 | C2 | Style | Fine control of authorial voice |
| WRIT-035 | C2 | Argument | Multi-perspective written argument |
| WRIT-036 | C2 | Register | Genre-sensitive rhetorical choices |
| WRIT-037 | C2 | Cohesion | Complex long-range cohesion |

## Atomicity Review Rules

Before a candidate becomes `PUBLISHED`, review it against these tests:

1. It names one language object, not a bundle of unrelated objects.
2. It does not repeat another target with different wording.
3. It does not differ from another target only by CEFR level; level belongs in alignment data.
4. It does not differ from another target only by `/t/`, word position, accent, or task format; those belong in scope or controlled tags unless the object itself is genuinely different.
5. It does not contain `identify`, `recognize`, `distinguish`, `produce`, `use`, `interpret`, `organize`, or another action verb as its core meaning.
6. Its description makes the boundary with neighboring targets explicit.
7. It can receive evidence from more than one suitable activity type.
8. It has one primary canonical skill and one primary category in the current catalog.

The candidate inventory is intentionally not inserted into the database yet. The next editorial pass should remove near-duplicates, split bundled items, add descriptions, and assign reviewed CEFR alignments before publication.
