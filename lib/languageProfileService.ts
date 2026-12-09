import { createAdminClient } from "@/lib/supabase/admin";
import {
  buildLanguageProfile,
  scoreEligibleSkillMappings,
  type ProfileCategory,
  type ProfileResponse,
  type ProfileSkill,
  type ProfileTag,
  type ProfileTarget,
  type TargetCategoryMapping,
  type TargetSkillMapping,
  type TargetTagMapping,
} from "@/lib/languageProfileCalculations";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";

type Row = Record<string, any>;

const profileSkillDefinitions = [
  { key: "PRONUNCIATION", name: "Pronunciation", matches: ["pronunciation"] },
  { key: "GRAMMAR", name: "Grammar", matches: ["grammar"] },
  { key: "LISTENING", name: "Listening", matches: ["listening"] },
  { key: "SPEAKING", name: "Speaking", matches: ["speaking", "functional language"] },
  { key: "READING", name: "Reading", matches: ["reading", "reading comprehension"] },
  { key: "WRITING", name: "Writing", matches: ["writing"] },
] as const;

function normalizedSkillName(value: unknown) {
  return String(value ?? "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function profileSkillKey(skill: Row) {
  const name = normalizedSkillName(skill.name);
  return profileSkillDefinitions.find((definition) => definition.matches.includes(name as never))?.key ?? null;
}

function list(value: unknown): Row[] {
  return Array.isArray(value) ? value as Row[] : [];
}

function dedupeMappings<T extends { targetId: string }>(mappings: T[]) {
  return Array.from(new Map(mappings.map((mapping) => [`${mapping.targetId}:${JSON.stringify(mapping)}`, mapping])).values());
}

async function fetchInChunks<T>(ids: string[], fetchChunk: (chunk: string[]) => PromiseLike<{ data: T[] | null; error: any | null }>, chunkSize = 100) {
  const rows: T[] = [];
  for (let index = 0; index < ids.length; index += chunkSize) {
    const result = await fetchChunk(ids.slice(index, index + chunkSize));
    if (result.error) throw new Error(result.error.message);
    rows.push(...(result.data ?? []));
  }
  return rows;
}

function isMissingRelation(error: Row | null) {
  return Boolean(error && (error.code === "42P01" || /relation .* does not exist|could not find the table/i.test(String(error.message ?? ""))));
}

function topSkillId(skill: Row, skillsById: Map<string, Row>) {
  return skill.parent_id ? skillsById.get(skill.parent_id)?.parent_id ?? skill.parent_id : skill.id;
}

export async function getLanguageProfileSummary(userId: string) {
  const admin = createAdminClient();
  const attemptsResult = await fetchAllRows((from, to) => admin
    .from("assessment_attempts")
    .select("id,user_id,course_item_id,status,completed_at,source_type")
    .eq("user_id", userId)
    .order("completed_at", { ascending: false })
    .range(from, to));
  if (attemptsResult.error) throw new Error(`Could not load assessment attempts: ${attemptsResult.error.message}`);

  const attempts = list(attemptsResult.data);
  const attemptIds = attempts.map((attempt) => attempt.id);
  const responses = attemptIds.length
    ? await fetchInChunks(attemptIds, (chunk) => admin
        .from("assessment_responses")
        .select("id,attempt_id,assessment_item_id,earned_points,maximum_points,grading_status,submitted_at")
        .in("attempt_id", chunk)
        .order("submitted_at", { ascending: false }))
    : [];

  const responseItemIds = Array.from(new Set(responses.map((response) => response.assessment_item_id)));
  const activeItemsResult = await fetchAllRows((from, to) => admin.from("assessment_items").select("id,status").eq("status", "ACTIVE").range(from, to));
  if (activeItemsResult.error) throw new Error(`Could not load active assessment items: ${activeItemsResult.error.message}`);
  const activeItemIds = list(activeItemsResult.data).map((item) => item.id);
  const [skillsResult, targetsResult, itemTargets, canonicalSkillsResult, taxonomyResult, targetTaxonomyResult, tagsResult, targetTagsResult] = await Promise.all([
    admin.from("learning_skills").select("id,name,parent_id,status").eq("status", "ACTIVE").order("position"),
    admin.from("learning_targets").select("id,label,status,review_state").eq("status", "ACTIVE").eq("review_state", "PUBLISHED").order("label"),
    activeItemIds.length ? fetchInChunks(activeItemIds, (chunk) => admin.from("assessment_item_targets").select("assessment_item_id,learning_target_id,mapping_status").eq("mapping_status", "PUBLISHED").in("assessment_item_id", chunk)) : Promise.resolve([]),
    admin.from("learning_target_skill_mappings").select("learning_target_id,skill_id,weight_percent,is_primary,mapping_source"),
    admin.from("learning_taxonomy_nodes").select("id,skill_id,name,status").eq("status", "ACTIVE"),
    admin.from("learning_target_taxonomy").select("learning_target_id,taxonomy_node_id,mapping_source"),
    admin.from("learning_taxonomy_tags").select("id,facet,label,status").eq("status", "ACTIVE"),
    admin.from("learning_target_tags").select("learning_target_id,tag_id"),
  ]);

  if (skillsResult.error) throw new Error(`Could not load language profile skills: ${skillsResult.error.message}`);
  if (targetsResult.error) throw new Error(`Could not load language profile targets: ${targetsResult.error.message}`);
  const canonicalTablesAvailable = !isMissingRelation(canonicalSkillsResult.error) && !isMissingRelation(taxonomyResult.error) && !isMissingRelation(targetTaxonomyResult.error);
  if (!canonicalTablesAvailable) throw new Error("The canonical language-profile taxonomy migration must be applied before the learner profile can load.");
  if (canonicalSkillsResult.error && !isMissingRelation(canonicalSkillsResult.error)) throw new Error(`Could not load canonical target mappings: ${canonicalSkillsResult.error.message}`);
  if (taxonomyResult.error && !isMissingRelation(taxonomyResult.error)) throw new Error(`Could not load taxonomy categories: ${taxonomyResult.error.message}`);
  if (targetTaxonomyResult.error && !isMissingRelation(targetTaxonomyResult.error)) throw new Error(`Could not load target categories: ${targetTaxonomyResult.error.message}`);
  if (tagsResult.error && !isMissingRelation(tagsResult.error)) throw new Error(`Could not load taxonomy tags: ${tagsResult.error.message}`);
  if (targetTagsResult.error && !isMissingRelation(targetTagsResult.error)) throw new Error(`Could not load target tags: ${targetTagsResult.error.message}`);

  const skills = list(skillsResult.data);
  const targets = list(targetsResult.data);
  const itemsById = new Map(list(activeItemsResult.data).map((item) => [item.id, item]));
  const skillsById = new Map(skills.map((skill) => [skill.id, skill]));
  const rootSkills = skills.filter((skill) => !skill.parent_id);
  const canonicalRootByKey = new Map(profileSkillDefinitions.map((definition) => {
    const source = rootSkills.find((skill) => profileSkillKey(skill) === definition.key);
    return [definition.key, source] as const;
  }));
  const profileSkillIdBySourceId = new Map<string, string>();
  for (const skill of skills) {
    const root = skillsById.get(topSkillId(skill, skillsById));
    const key = root ? profileSkillKey(root) : null;
    const canonicalRoot = key ? canonicalRootByKey.get(key) : undefined;
    if (canonicalRoot) profileSkillIdBySourceId.set(skill.id, canonicalRoot.id);
  }
  const profileSkills: ProfileSkill[] = profileSkillDefinitions.flatMap((definition) => {
    const source = canonicalRootByKey.get(definition.key);
    return source ? [{ id: source.id, name: definition.name, active: true }] : [];
  });
  const targetIdsByItem = new Map<string, string[]>();
  for (const mapping of itemTargets) {
    const current = targetIdsByItem.get(mapping.assessment_item_id) ?? [];
    current.push(mapping.learning_target_id);
    targetIdsByItem.set(mapping.assessment_item_id, current);
  }

  const attemptById = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  const profileResponses: ProfileResponse[] = responses
    .filter((response) => responseItemIds.includes(response.assessment_item_id))
    .filter((response) => itemsById.get(response.assessment_item_id)?.status === "ACTIVE")
    .map((response) => ({
      id: response.id,
      attemptStatus: attemptById.get(response.attempt_id)?.status ?? null,
      gradingStatus: response.grading_status ?? null,
      voided: attemptById.get(response.attempt_id)?.status === "VOID" || response.grading_status === "VOID",
      targetIds: targetIdsByItem.get(response.assessment_item_id) ?? [],
      earnedPoints: Number(response.earned_points ?? 0),
      maximumPoints: Number(response.maximum_points ?? 0),
      submittedAt: response.submitted_at,
      sourceType: attemptById.get(response.attempt_id)?.source_type,
    }));

  const canonicalSkillMappings: TargetSkillMapping[] = scoreEligibleSkillMappings(list(canonicalSkillsResult.data).flatMap((mapping) => {
    const skillId = profileSkillIdBySourceId.get(mapping.skill_id);
    return skillId ? [{
      targetId: mapping.learning_target_id,
      skillId,
      weight: Number(mapping.weight_percent ?? 100) / 100,
      isPrimary: Boolean(mapping.is_primary),
      source: mapping.mapping_source,
    }] : [];
  }));
  const targetSkillMappings = dedupeMappings(canonicalSkillMappings);

  const canonicalCategories: ProfileCategory[] = list(taxonomyResult.data).flatMap((category) => {
    const skillId = profileSkillIdBySourceId.get(category.skill_id);
    return skillId ? [{
      id: category.id,
      skillId,
      name: category.name,
      active: category.status === "ACTIVE",
    }] : [];
  });
  const categories = canonicalCategories;
  const categoryById = new Map(canonicalCategories.map((category) => [category.id, category]));
  const targetSkillIds = new Map<string, Set<string>>();
  for (const mapping of targetSkillMappings) {
    const skillIds = targetSkillIds.get(mapping.targetId) ?? new Set<string>();
    skillIds.add(mapping.skillId);
    targetSkillIds.set(mapping.targetId, skillIds);
  }

  const canonicalCategoryMappings: TargetCategoryMapping[] = list(targetTaxonomyResult.data)
    .filter((mapping) => {
      const category = categoryById.get(mapping.taxonomy_node_id);
      return Boolean(category && targetSkillIds.get(mapping.learning_target_id)?.has(category.skillId));
    })
    .map((mapping) => ({
      targetId: mapping.learning_target_id,
      categoryId: mapping.taxonomy_node_id,
      source: mapping.mapping_source,
    }));
  const tagTablesAvailable = !isMissingRelation(tagsResult.error) && !isMissingRelation(targetTagsResult.error);
  const profileTags: ProfileTag[] = tagTablesAvailable ? list(tagsResult.data).map((tag) => ({
    id: tag.id,
    facet: tag.facet,
    label: tag.label,
    active: tag.status === "ACTIVE",
  })) : [];
  const targetTagMappings: TargetTagMapping[] = tagTablesAvailable ? list(targetTagsResult.data).map((mapping) => ({
    targetId: mapping.learning_target_id,
    tagId: mapping.tag_id,
  })) : [];
  const profile = buildLanguageProfile({
    skills: profileSkills,
    targets: targets.map((target): ProfileTarget => ({ id: target.id, label: target.label, active: target.status === "ACTIVE" })),
    responses: profileResponses,
    targetSkillMappings,
    categories,
    targetCategoryMappings: dedupeMappings(canonicalCategoryMappings),
    tags: profileTags,
    targetTagMappings,
  });

  return {
    profile,
    audit: {
      attempts: attempts.length,
      responses: profileResponses.length,
      activeItems: itemsById.size,
      mappedTargets: new Set(targetSkillMappings.map((mapping) => mapping.targetId)).size,
      mappedSkills: new Set(targetSkillMappings.map((mapping) => mapping.skillId)).size,
    },
  };
}
