import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLanguageProfile, isUsableProfileResponse, profileBand, scoreEligibleSkillMappings } from "../lib/languageProfileCalculations.ts";

const targets = [
  { id: "t1", label: "Short vowel contrast" },
  { id: "t2", label: "Word stress" },
  { id: "t3", label: "Rising questions" },
];

const skills = [{ id: "pronunciation", name: "Pronunciation" }];

test("invalid lifecycle states do not become profile evidence", () => {
  const base = { id: "r", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-01T00:00:00Z" };
  assert.equal(isUsableProfileResponse({ ...base, attemptStatus: "FINALIZED", gradingStatus: "FINALIZED" }), true);
  assert.equal(isUsableProfileResponse({ ...base, attemptStatus: null, gradingStatus: "FINALIZED" }), false);
  assert.equal(isUsableProfileResponse({ ...base, attemptStatus: "FINALIZED", gradingStatus: null }), false);
  assert.equal(isUsableProfileResponse({ ...base, submittedAt: "not-a-date", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED" }), false);
  assert.equal(isUsableProfileResponse({ ...base, attemptStatus: "PENDING_REVIEW", gradingStatus: "FINALIZED" }), false);
  assert.equal(isUsableProfileResponse({ ...base, attemptStatus: "FINALIZED", gradingStatus: "VOID" }), false);
  assert.equal(isUsableProfileResponse({ ...base, attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", voided: true }), false);
});

test("target confidence is evidence depth aware and keeps coverage separate", () => {
  const result = buildLanguageProfile({
    skills,
    targets,
    targetSkillMappings: targets.map((target) => ({ targetId: target.id, skillId: "pronunciation" })),
    responses: [
      { id: "r1", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-03T00:00:00Z", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED" },
      { id: "r2", targetIds: ["t1"], earnedPoints: 0.5, maximumPoints: 1, submittedAt: "2026-01-02T00:00:00Z", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED" },
      { id: "r3", targetIds: ["t1"], earnedPoints: 0, maximumPoints: 1, submittedAt: "2026-01-01T00:00:00Z", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED" },
    ],
  });

  const target = result.targets.find((summary) => summary.target.id === "t1");
  assert.equal(target?.evidenceCount, 3);
  assert.equal(target?.coveragePercent, 100);
  assert.equal(target?.confidence, 59.5);
  assert.equal(target?.band, "Developing");
  assert.equal(result.overall.coveragePercent, 33.3);
  assert.equal(result.skills[0].coveragePercent, 33.3);
});

test("empty targets are not treated as failed evidence", () => {
  const result = buildLanguageProfile({
    skills,
    targets,
    targetSkillMappings: targets.map((target) => ({ targetId: target.id, skillId: "pronunciation" })),
    responses: [],
  });
  assert.equal(result.overall.confidence, null);
  assert.equal(result.overall.coveragePercent, 0);
  assert.equal(result.overall.band, "No evidence");
  assert.equal(result.skills[0].band, "No evidence");
  assert.equal(result.targets.every((target) => target.band === "No evidence"), true);
});

test("unmapped catalog targets do not lower learner coverage", () => {
  const result = buildLanguageProfile({
    skills,
    targets,
    targetSkillMappings: [{ targetId: "t1", skillId: "pronunciation" }],
    responses: [{ id: "r1", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-03T00:00:00Z" }],
  });
  assert.equal(result.overall.targetCount, 1);
  assert.equal(result.overall.coveragePercent, 100);
  assert.deepEqual(result.targets.map((summary) => summary.target.id), ["t1"]);
});

test("finalized responses without a mapped target stay out of the profile", () => {
  const result = buildLanguageProfile({
    skills,
    targets: [{ id: "t1", label: "Short vowel contrast" }],
    targetSkillMappings: [{ targetId: "t1", skillId: "pronunciation" }],
    responses: [
      { id: "mapped", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-03T00:00:00Z", sourceType: "QUIZ" },
      { id: "unmapped", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["not-in-profile"], earnedPoints: 0, maximumPoints: 1, submittedAt: "2026-01-04T00:00:00Z", sourceType: "LESSON_ACTIVITY_QUESTION" },
    ],
  });

  assert.equal(result.overall.evidenceCount, 1);
  assert.equal(result.overall.confidence, 73.3);
  assert.deepEqual(result.evidenceMix, [{ sourceType: "QUIZ", evidenceCount: 1, percentage: 100 }]);
});

test("a multi-skill target is counted once overall but contributes to each mapped skill", () => {
  const result = buildLanguageProfile({
    skills: [
      { id: "s1", name: "Pronunciation" },
      { id: "s2", name: "Speaking" },
    ],
    targets: [
      { id: "t1", label: "Target sound production" },
      { id: "t2", label: "Short spoken response" },
    ],
    targetSkillMappings: [
      { targetId: "t1", skillId: "s1", weight: 0.7, isPrimary: true },
      { targetId: "t1", skillId: "s2", weight: 0.3 },
      { targetId: "t2", skillId: "s2" },
    ],
    responses: [
      { id: "r1", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-03T00:00:00Z" },
      { id: "r2", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t2"], earnedPoints: 0.5, maximumPoints: 1, submittedAt: "2026-01-02T00:00:00Z" },
    ],
  });

  assert.equal(result.overall.targetCount, 2);
  assert.equal(result.overall.evidenceCount, 2);
  assert.equal(result.overall.coveragePercent, 100);
  assert.equal(result.overall.confidence, 55);
  assert.equal(result.skills.find((summary) => summary.skill.id === "s1")?.targetCount, 1);
  assert.equal(result.skills.find((summary) => summary.skill.id === "s2")?.targetCount, 2);
});

test("categories with no mapped targets are omitted", () => {
  const result = buildLanguageProfile({
    skills,
    targets,
    targetSkillMappings: [{ targetId: "t1", skillId: "pronunciation" }],
    categories: [
      { id: "ipa", skillId: "pronunciation", name: "IPA Sounds" },
      { id: "stress", skillId: "pronunciation", name: "Stress" },
    ],
    targetCategoryMappings: [{ targetId: "t1", categoryId: "ipa" }],
    responses: [{ id: "r1", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-03T00:00:00Z" }],
  });
  assert.deepEqual(result.categories.map((summary) => summary.category.id), ["ipa"]);
});

test("controlled tags aggregate target evidence without changing the overall target set", () => {
  const result = buildLanguageProfile({
    skills,
    targets,
    targetSkillMappings: targets.map((target) => ({ targetId: target.id, skillId: "pronunciation" })),
    tags: [
      { id: "ipa", facet: "taxonomy", label: "IPA sounds" },
      { id: "stress", facet: "taxonomy", label: "Stress" },
    ],
    targetTagMappings: [
      { targetId: "t1", tagId: "ipa" },
      { targetId: "t2", tagId: "stress" },
    ],
    responses: [{ id: "r1", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-03T00:00:00Z" }],
  });
  assert.deepEqual(result.tags.map((summary) => summary.tag.id), ["ipa", "stress"]);
  assert.equal(result.tags.find((summary) => summary.tag.id === "ipa")?.confidence, 73.3);
  assert.equal(result.tags.find((summary) => summary.tag.id === "stress")?.confidence, null);
  assert.equal(result.overall.targetCount, 3);
});

test("profile bands use the learner-facing vocabulary", () => {
  assert.equal(profileBand(20), "Building");
  assert.equal(profileBand(60), "Developing");
  assert.equal(profileBand(75), "Secure");
  assert.equal(profileBand(90), "Strong");
});

test("legacy secondary mappings stay out until they are confirmed", () => {
  const eligible = scoreEligibleSkillMappings([
    { targetId: "t1", skillId: "s1", isPrimary: true, source: "LEGACY_BACKFILL" },
    { targetId: "t1", skillId: "s2", isPrimary: false, source: "LEGACY_BACKFILL" },
    { targetId: "t1", skillId: "s3", isPrimary: false, source: "MANUAL" },
  ]);
  assert.deepEqual(eligible.map((mapping) => mapping.skillId), ["s1", "s3"]);
});

test("trend is cumulative and evidence mix is sourced from finalized responses", () => {
  const result = buildLanguageProfile({
    skills: [{ id: "s1", name: "Listening" }],
    targets: [{ id: "t1", label: "Listening for gist" }],
    targetSkillMappings: [{ targetId: "t1", skillId: "s1" }],
    responses: [
      { id: "r1", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-01-10T00:00:00Z", sourceType: "QUIZ" },
      { id: "r2", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 0, maximumPoints: 1, submittedAt: "2026-02-10T00:00:00Z", sourceType: "LESSON_ACTIVITY_QUESTION" },
      { id: "r3", attemptStatus: "DRAFT", gradingStatus: "FINALIZED", targetIds: ["t1"], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-03-10T00:00:00Z", sourceType: "QUIZ" },
      { id: "r4", attemptStatus: "FINALIZED", gradingStatus: "FINALIZED", targetIds: [], earnedPoints: 1, maximumPoints: 1, submittedAt: "2026-03-10T00:00:00Z", sourceType: "QUIZ" },
    ],
  });

  assert.deepEqual(result.trend.map((point) => point.period), ["2026-01", "2026-02"]);
  assert.equal(result.trend[0].evidenceCount, 1);
  assert.equal(result.trend[1].evidenceCount, 2);
  assert.equal(result.skills[0].trend[1].evidenceCount, 2);
  assert.deepEqual(result.evidenceMix, [
    { sourceType: "QUIZ", evidenceCount: 1, percentage: 50 },
    { sourceType: "LESSON_ACTIVITY_QUESTION", evidenceCount: 1, percentage: 50 },
  ]);
  assert.deepEqual(result.skills[0].evidenceMix, result.evidenceMix);
});
