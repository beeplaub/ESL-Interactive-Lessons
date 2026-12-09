import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, any>;
type AdminClient = SupabaseClient<any, "public", any>;

function isMissingRelation(error: Row | null) {
  if (!error) return false;
  return error.code === "42P01" || /relation .* does not exist|could not find the table/i.test(String(error.message ?? ""));
}

function topSkillId(skillId: string, skillsById: Map<string, Row>) {
  let current = skillsById.get(skillId);
  const visited = new Set<string>();
  while (current?.parent_id && !visited.has(current.id)) {
    visited.add(current.id);
    current = skillsById.get(current.parent_id);
  }
  return current?.id ?? skillId;
}

/**
 * Keeps the target-first profile taxonomy aligned with the legacy item mappings.
 * It is intentionally a no-op before the additive taxonomy migration is deployed.
 */
export async function syncCanonicalTaxonomyForTargets(admin: AdminClient, targetIds: string[]) {
  const uniqueTargetIds = [...new Set(targetIds.filter(Boolean))];
  if (!uniqueTargetIds.length) return;

  const probe = await admin.from("learning_target_skill_mappings").select("learning_target_id").limit(1);
  if (probe.error) {
    if (isMissingRelation(probe.error)) return;
    throw new Error(`Could not check canonical target mappings: ${probe.error.message}`);
  }

  const existingSkillMappings = await admin
    .from("learning_target_skill_mappings")
    .select("learning_target_id")
    .in("learning_target_id", uniqueTargetIds);
  if (existingSkillMappings.error) throw new Error(`Could not read canonical target mappings: ${existingSkillMappings.error.message}`);
  const mappedTargetIds = new Set((existingSkillMappings.data ?? []).map((row) => row.learning_target_id));
  const pendingTargetIds = uniqueTargetIds.filter((targetId) => !mappedTargetIds.has(targetId));
  if (!pendingTargetIds.length) return;

  const { data: itemTargets, error: itemTargetsError } = await admin
    .from("assessment_item_targets")
    .select("assessment_item_id,learning_target_id")
    .in("learning_target_id", pendingTargetIds);
  if (itemTargetsError) throw new Error(`Could not load target mappings: ${itemTargetsError.message}`);

  const itemIds = [...new Set((itemTargets ?? []).map((row) => row.assessment_item_id))];
  const itemSkillsResult = itemIds.length
    ? await admin.from("assessment_item_skills").select("assessment_item_id,skill_id,is_primary,weight_percent").in("assessment_item_id", itemIds)
    : { data: [], error: null };
  if (itemSkillsResult.error) throw new Error(`Could not load skill mappings: ${itemSkillsResult.error.message}`);

  const skillsResult = await admin.from("learning_skills").select("id,parent_id,status,slug").eq("status", "ACTIVE");
  if (skillsResult.error) throw new Error(`Could not load mapped skills: ${skillsResult.error.message}`);

  const skillsById = new Map<string, Row>();
  for (const skill of skillsResult.data ?? []) skillsById.set(skill.id, skill);

  const targetToSkill = new Map<string, Map<string, { weight: number; primary: boolean }>>();
  const itemsById = new Map<string, string[]>();
  for (const row of itemTargets ?? []) {
    const targets = itemsById.get(row.assessment_item_id) ?? [];
    targets.push(row.learning_target_id);
    itemsById.set(row.assessment_item_id, targets);
  }
  for (const itemSkill of itemSkillsResult.data ?? []) {
    const skill = skillsById.get(itemSkill.skill_id);
    if (!skill || skill.status !== "ACTIVE") continue;
    const canonicalSkillId = topSkillId(itemSkill.skill_id, skillsById);
    for (const targetId of itemsById.get(itemSkill.assessment_item_id) ?? []) {
      const skills = targetToSkill.get(targetId) ?? new Map<string, { weight: number; primary: boolean }>();
      const previous = skills.get(canonicalSkillId);
      skills.set(canonicalSkillId, {
        weight: Math.max(previous?.weight ?? 0, Number(itemSkill.weight_percent ?? 100)),
        primary: Boolean(previous?.primary || itemSkill.is_primary),
      });
      targetToSkill.set(targetId, skills);
    }
  }

  const canonicalRows: Row[] = [];
  for (const targetId of pendingTargetIds) {
    const skills = [...(targetToSkill.get(targetId)?.entries() ?? [])];
    if (!skills.length) continue;
    const primarySkillId = skills.find(([, value]) => value.primary)?.[0] ?? skills[0][0];
    for (const [skillId, value] of skills) {
      canonicalRows.push({
        learning_target_id: targetId,
        skill_id: skillId,
        weight_percent: value.weight,
        is_primary: skillId === primarySkillId,
        mapping_source: "LEGACY_BACKFILL",
      });
    }
  }
  if (canonicalRows.length) {
    const { error } = await admin.from("learning_target_skill_mappings").insert(canonicalRows);
    if (error) throw new Error(`Could not save canonical target mappings: ${error.message}`);
  }

  const taxonomyProbe = await admin.from("learning_target_taxonomy").select("learning_target_id").limit(1);
  if (taxonomyProbe.error) {
    if (isMissingRelation(taxonomyProbe.error)) return;
    throw new Error(`Could not check target categories: ${taxonomyProbe.error.message}`);
  }
  const taxonomyResult = await admin.from("learning_taxonomy_nodes").select("id,skill_id,slug,status").eq("status", "ACTIVE");
  if (taxonomyResult.error) throw new Error(`Could not load taxonomy categories: ${taxonomyResult.error.message}`);
  const categoryRows: Row[] = [];
  for (const itemSkill of itemSkillsResult.data ?? []) {
    const child = skillsById.get(itemSkill.skill_id);
    if (!child?.parent_id) continue;
    const category = (taxonomyResult.data ?? []).find((node) => node.skill_id === topSkillId(itemSkill.skill_id, skillsById) && node.slug === child.slug);
    if (!category) continue;
    for (const targetId of itemsById.get(itemSkill.assessment_item_id) ?? []) {
      categoryRows.push({ learning_target_id: targetId, taxonomy_node_id: category.id, mapping_source: "LEGACY_BACKFILL" });
    }
  }
  const uniqueCategoryRows = [...new Map(categoryRows.map((row) => [`${row.learning_target_id}:${row.taxonomy_node_id}`, row])).values()];
  if (uniqueCategoryRows.length) {
    const { error } = await admin.from("learning_target_taxonomy").insert(uniqueCategoryRows);
    if (error) throw new Error(`Could not save target categories: ${error.message}`);
  }
}
