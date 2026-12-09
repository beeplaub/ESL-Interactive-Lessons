export type ProfileBand = "Building" | "Developing" | "Secure" | "Strong";

export type ProfileResponse = {
  id: string;
  attemptStatus: string | null;
  gradingStatus: string | null;
  voided?: boolean;
  targetIds: string[];
  earnedPoints: number;
  maximumPoints: number;
  submittedAt: string;
  sourceType?: string | null;
};

export type ProfileTarget = {
  id: string;
  label: string;
  active?: boolean;
  weight?: number;
};

export type ProfileSkill = {
  id: string;
  name: string;
  active?: boolean;
};

export type TargetSkillMapping = {
  targetId: string;
  skillId: string;
  weight?: number;
  isPrimary?: boolean;
  source?: "LEGACY_BACKFILL" | "MANUAL";
};

export type ProfileCategory = {
  id: string;
  skillId: string;
  name: string;
  active?: boolean;
};

export type TargetCategoryMapping = {
  targetId: string;
  categoryId: string;
  source?: "LEGACY_BACKFILL" | "MANUAL";
};

export type ProfileTag = {
  id: string;
  facet: string;
  label: string;
  active?: boolean;
};

export type TargetTagMapping = {
  targetId: string;
  tagId: string;
};

export type TargetSummary = {
  target: ProfileTarget;
  skillIds: string[];
  categoryIds: string[];
  tagIds: string[];
  evidenceCount: number;
  confidence: number | null;
  coveragePercent: number;
  band: ProfileBand | "No evidence";
};

export type AggregateSummary = {
  confidence: number | null;
  coveragePercent: number;
  targetCount: number;
  coveredTargetCount: number;
  evidenceCount: number;
  band: ProfileBand | "No evidence";
};

export type ProfileTrendPoint = {
  period: string;
  confidence: number | null;
  coveragePercent: number;
  evidenceCount: number;
};

export type EvidenceMixSummary = {
  sourceType: string;
  evidenceCount: number;
  percentage: number;
};

export type LanguageProfileResult = {
  overall: AggregateSummary;
  targets: TargetSummary[];
  skills: Array<AggregateSummary & { skill: ProfileSkill; trend: ProfileTrendPoint[]; evidenceMix: EvidenceMixSummary[] }>;
  categories: Array<AggregateSummary & { category: ProfileCategory }>;
  tags: Array<AggregateSummary & { tag: ProfileTag; skillIds: string[] }>;
  trend: ProfileTrendPoint[];
  evidenceMix: EvidenceMixSummary[];
};

const recentWeights = [1, 0.75, 0.56, 0.42, 0.32];

export function isUsableProfileResponse(response: ProfileResponse) {
  if (response.voided) return false;
  if (response.attemptStatus !== "FINALIZED" || response.gradingStatus !== "FINALIZED") return false;
  if (!Number.isFinite(new Date(response.submittedAt).getTime())) return false;
  return response.maximumPoints > 0 && Number.isFinite(response.earnedPoints);
}

export function profileBand(value: number): ProfileBand {
  if (value >= 85) return "Strong";
  if (value >= 70) return "Secure";
  if (value >= 45) return "Developing";
  return "Building";
}

export function scoreEligibleSkillMappings(mappings: TargetSkillMapping[]) {
  return mappings.filter((mapping) => !mapping.source || mapping.isPrimary || mapping.source === "MANUAL");
}

function roundPercent(value: number) {
  return Math.round(Math.max(0, Math.min(100, value)) * 10) / 10;
}

function responseConfidence(responses: ProfileResponse[]) {
  const recent = [...responses]
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
    .slice(0, recentWeights.length);
  if (!recent.length) return null;

  let weightedRatio = 0;
  let totalWeight = 0;
  recent.forEach((response, index) => {
    const ratio = Math.max(0, Math.min(1, response.earnedPoints / response.maximumPoints));
    const weight = recentWeights[index];
    weightedRatio += ratio * weight;
    totalWeight += weight;
  });

  const depthFactor = 0.6 + 0.4 * Math.min(1, recent.length / 3);
  return roundPercent((weightedRatio / totalWeight) * depthFactor * 100);
}

function aggregateSummaries(summaries: TargetSummary[], weights = new Map<string, number>()): AggregateSummary {
  const covered = summaries.filter((summary) => summary.confidence !== null);
  const totalWeight = covered.reduce((sum, summary) => sum + (weights.get(summary.target.id) ?? summary.target.weight ?? 1), 0);
  const weightedConfidence = covered.reduce((sum, summary) => sum + (summary.confidence ?? 0) * (weights.get(summary.target.id) ?? summary.target.weight ?? 1), 0);
  const evidenceCount = covered.reduce((sum, summary) => sum + summary.evidenceCount, 0);
  const confidence = totalWeight ? roundPercent(weightedConfidence / totalWeight) : null;
  return {
    confidence,
    coveragePercent: summaries.length ? roundPercent((covered.length / summaries.length) * 100) : 0,
    targetCount: summaries.length,
    coveredTargetCount: covered.length,
    evidenceCount,
    band: confidence === null ? "No evidence" : profileBand(confidence),
  };
}

export function buildLanguageProfile({
  skills,
  targets,
  responses,
  targetSkillMappings,
  categories = [],
  targetCategoryMappings = [],
  tags = [],
  targetTagMappings = [],
}: {
  skills: ProfileSkill[];
  targets: ProfileTarget[];
  responses: ProfileResponse[];
  targetSkillMappings: TargetSkillMapping[];
  categories?: ProfileCategory[];
  targetCategoryMappings?: TargetCategoryMapping[];
  tags?: ProfileTag[];
  targetTagMappings?: TargetTagMapping[];
}): LanguageProfileResult {
  const activeSkills = skills.filter((skill) => skill.active !== false);
  const activeTags = tags.filter((tag) => tag.active !== false);
  const activeSkillIds = new Set(activeSkills.map((skill) => skill.id));
  const mappedTargetIds = new Set(targetSkillMappings
    .filter((mapping) => activeSkillIds.has(mapping.skillId))
    .map((mapping) => mapping.targetId));
  const activeTargets = targets.filter((target) => target.active !== false && mappedTargetIds.has(target.id));
  const usableResponses = responses.filter(isUsableProfileResponse);
  const makeTargetSummaries = (candidateResponses: ProfileResponse[]) => activeTargets.map((target) => {
    const evidence = candidateResponses.filter((response) => response.targetIds.includes(target.id));
    const confidence = responseConfidence(evidence);
    const skillIds = [...new Set(targetSkillMappings.filter((mapping) => mapping.targetId === target.id).map((mapping) => mapping.skillId))];
    const categoryIds = [...new Set(targetCategoryMappings.filter((mapping) => mapping.targetId === target.id).map((mapping) => mapping.categoryId))];
    const tagIds = [...new Set(targetTagMappings.filter((mapping) => mapping.targetId === target.id).map((mapping) => mapping.tagId))];
    return {
      target,
      skillIds,
      categoryIds,
      tagIds,
      evidenceCount: evidence.length,
      confidence,
      coveragePercent: confidence === null ? 0 : 100,
      band: confidence === null ? "No evidence" : profileBand(confidence),
    } satisfies TargetSummary;
  });
  const targetSummaries = makeTargetSummaries(usableResponses);
  const targetById = new Map(targetSummaries.map((summary) => [summary.target.id, summary]));
  const activeTargetIds = new Set(activeTargets.map((target) => target.id));
  const profileEvidenceResponses = usableResponses.filter((response) => response.targetIds.some((targetId) => activeTargetIds.has(targetId)));

  const summariesForTargetIds = (targetIds: string[]) => targetIds.map((id) => targetById.get(id)).filter((summary): summary is TargetSummary => Boolean(summary));
  const summariesForTargetIdsFrom = (summaries: TargetSummary[], targetIds: string[]) => {
    const targetIdSet = new Set(targetIds);
    return summaries.filter((summary) => targetIdSet.has(summary.target.id));
  };
  const buildTrend = (candidateResponses: ProfileResponse[], targetIds: string[]) => {
    const periods = [...new Set(candidateResponses.map((response) => response.submittedAt.slice(0, 7)))].sort();
    return periods.map((period) => {
      const throughPeriod = candidateResponses.filter((response) => response.submittedAt.slice(0, 7) <= period);
      const summary = aggregateSummaries(summariesForTargetIdsFrom(makeTargetSummaries(throughPeriod), targetIds));
      return {
        period,
        confidence: summary.confidence,
        coveragePercent: summary.coveragePercent,
        evidenceCount: throughPeriod.length,
      };
    });
  };
  const buildEvidenceMix = (candidateResponses: ProfileResponse[]) => {
    const mixCounts = new Map<string, number>();
    for (const response of candidateResponses) {
      const sourceType = response.sourceType?.trim() || "OTHER";
      mixCounts.set(sourceType, (mixCounts.get(sourceType) ?? 0) + 1);
    }
    return [...mixCounts.entries()]
      .sort(([, left], [, right]) => right - left)
      .map(([sourceType, evidenceCount]) => ({
        sourceType,
        evidenceCount,
        percentage: roundPercent(candidateResponses.length ? (evidenceCount / candidateResponses.length) * 100 : 0),
      }));
  };
  const skillsResult = activeSkills.map((skill) => {
    const mappings = targetSkillMappings.filter((mapping) => mapping.skillId === skill.id);
    const targetIds = [...new Set(mappings.map((mapping) => mapping.targetId))];
    const weights = new Map(mappings.map((mapping) => [mapping.targetId, mapping.weight ?? 1]));
    const targetIdSet = new Set(targetIds);
    const skillResponses = profileEvidenceResponses.filter((response) => response.targetIds.some((targetId) => targetIdSet.has(targetId)));
    return {
      skill,
      ...aggregateSummaries(summariesForTargetIds(targetIds), weights),
      trend: buildTrend(skillResponses, targetIds),
      evidenceMix: buildEvidenceMix(skillResponses),
    };
  });
  const categoriesResult = categories.filter((category) => category.active !== false).map((category) => {
    const targetIds = targetCategoryMappings.filter((mapping) => mapping.categoryId === category.id).map((mapping) => mapping.targetId);
    return { category, ...aggregateSummaries(summariesForTargetIds([...new Set(targetIds)])) };
  }).filter((summary) => summary.targetCount > 0);
  const tagsResult = activeTags.map((tag) => {
    const targetIds = targetTagMappings.filter((mapping) => mapping.tagId === tag.id).map((mapping) => mapping.targetId);
    const summaries = summariesForTargetIds([...new Set(targetIds)]);
    return { tag, skillIds: [...new Set(summaries.flatMap((summary) => summary.skillIds))], ...aggregateSummaries(summaries) };
  }).filter((summary) => summary.targetCount > 0);

  const trend = buildTrend(profileEvidenceResponses, [...activeTargetIds]);
  const evidenceMix = buildEvidenceMix(profileEvidenceResponses);

  return {
    overall: aggregateSummaries(targetSummaries),
    targets: targetSummaries,
    skills: skillsResult,
    categories: categoriesResult,
    tags: tagsResult,
    trend,
    evidenceMix,
  };
}
