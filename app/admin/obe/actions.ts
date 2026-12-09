"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireCourseAccess, requireLessonAccess, requireQuizAccess } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { recalculateCourseAssessment } from "@/lib/courseAssessmentService";

export type ObeActionResult = { success: boolean; error?: string };

function message(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) return String((error as { message?: unknown }).message ?? "The change could not be saved.");
  return "The change could not be saved.";
}

function text(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

type TargetActionMappingInput = { targetId: string; actionId: string; scopeText: string };

function parseTargetActionMappings(value: FormDataEntryValue | null): TargetActionMappingInput[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(value));
  } catch {
    throw new Error("The target-action mapping could not be read.");
  }
  if (!Array.isArray(parsed)) throw new Error("The target-action mapping could not be read.");
  const unique = new Map<string, TargetActionMappingInput>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const targetId = typeof row.targetId === "string" ? row.targetId.trim() : "";
    const actionId = typeof row.actionId === "string" ? row.actionId.trim() : "";
    const scopeText = typeof row.scopeText === "string" ? row.scopeText.trim() : "";
    if (!targetId || !actionId) continue;
    const scopeKey = scopeText.toLocaleLowerCase();
    unique.set(`${targetId}:${actionId}:${scopeKey}`, { targetId, actionId, scopeText });
  }
  return [...unique.values()];
}

async function refreshCourseEvidence(courseId: string) {
  const admin = createAdminClient();
  const { data: enrollments } = await admin.from("course_enrollments").select("user_id").eq("course_id", courseId).in("status", ["ACTIVE", "COMPLETED"]);
  await Promise.all(Array.from(new Set((enrollments ?? []).map((enrollment) => enrollment.user_id))).map((userId) => recalculateCourseAssessment(userId, courseId)));
}

export async function saveCourseAssessmentPolicy(courseId: string, formData: FormData): Promise<ObeActionResult> {
  try {
    await requireCourseAccess(courseId, "manage_curriculum");
    const admin = createAdminClient();
    const masteryThreshold = Number(formData.get("masteryThreshold"));
    const minimumCoverage = Number(formData.get("minimumEvidenceCoverage"));
    const evidenceSelection = text(formData.get("evidenceSelection"));
    if (!["LATEST", "BEST", "FIRST"].includes(evidenceSelection)) throw new Error("Choose a valid evidence rule.");
    if (masteryThreshold < 0 || masteryThreshold > 100 || minimumCoverage < 0 || minimumCoverage > 100) {
      throw new Error("Thresholds must be between 0 and 100.");
    }
    const { error } = await admin.from("courses").update({
      mastery_threshold: masteryThreshold,
      minimum_evidence_coverage: minimumCoverage,
      evidence_selection: evidenceSelection,
    }).eq("id", courseId);
    if (error) throw error;
    revalidatePath(`/admin/courses/${courseId}/builder`);
    return { success: true };
  } catch (error) {
    console.error("saveCourseAssessmentPolicy failed", error);
    return { success: false, error: message(error) };
  }
}

export async function addLessonOutcome(lessonId: string, formData: FormData): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const outcome = text(formData.get("outcome"));
    if (!outcome) throw new Error("Write an outcome first.");
    const admin = createAdminClient();
    const { data: existing, error: readError } = await admin
      .from("lesson_outcomes")
      .select("position")
      .eq("lesson_id", lessonId)
      .order("position", { ascending: false })
      .limit(1);
    if (readError) throw readError;
    const position = Number(existing?.[0]?.position ?? 0) + 1;
    const code = text(formData.get("code")) || `LO${position}`;
    const { error } = await admin.from("lesson_outcomes").insert({
      lesson_id: lessonId,
      code,
      outcome,
      position,
    });
    if (error) throw error;
    revalidateLessonBuilder(lessonId);
    return { success: true };
  } catch (error) {
    console.error("addLessonOutcome failed", error);
    return { success: false, error: message(error) };
  }
}

export async function updateLessonOutcome(
  lessonId: string,
  outcomeId: string,
  formData: FormData,
): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const code = text(formData.get("code"));
    const outcome = text(formData.get("outcome"));
    if (!code || !outcome) throw new Error("Outcome code and statement are required.");
    const admin = createAdminClient();
    const { error } = await admin.from("lesson_outcomes").update({
      code,
      outcome,
      status: text(formData.get("status")) === "ARCHIVED" ? "ARCHIVED" : "ACTIVE",
      updated_at: new Date().toISOString(),
    }).eq("id", outcomeId).eq("lesson_id", lessonId);
    if (error) throw error;
    revalidateLessonBuilder(lessonId);
    return { success: true };
  } catch (error) {
    console.error("updateLessonOutcome failed", error);
    return { success: false, error: message(error) };
  }
}

export async function moveLessonOutcome(
  lessonId: string,
  outcomeId: string,
  direction: "up" | "down",
): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("lesson_outcomes")
      .select("id,position")
      .eq("lesson_id", lessonId)
      .order("position");
    if (error) throw error;
    const index = (data ?? []).findIndex((item) => item.id === outcomeId);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= (data ?? []).length) return { success: true };
    const current = data![index];
    const target = data![targetIndex];
    const [first, second] = await Promise.all([
      admin.from("lesson_outcomes").update({ position: target.position }).eq("id", current.id),
      admin.from("lesson_outcomes").update({ position: current.position }).eq("id", target.id),
    ]);
    if (first.error) throw first.error;
    if (second.error) throw second.error;
    revalidateLessonBuilder(lessonId);
    return { success: true };
  } catch (error) {
    console.error("moveLessonOutcome failed", error);
    return { success: false, error: message(error) };
  }
}

export async function deleteLessonOutcome(lessonId: string, outcomeId: string): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const admin = createAdminClient();
    const { error } = await admin.from("lesson_outcomes").delete().eq("id", outcomeId).eq("lesson_id", lessonId);
    if (error) throw error;
    revalidateLessonBuilder(lessonId);
    return { success: true };
  } catch (error) {
    console.error("deleteLessonOutcome failed", error);
    return { success: false, error: message(error) };
  }
}

export async function placeLessonInCourse(lessonId: string, formData: FormData): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const courseId = text(formData.get("courseId"));
    if (!courseId) throw new Error("Choose a course and section.");
    await requireCourseAccess(courseId, "manage_curriculum");
    const sectionId = text(formData.get("sectionId"));
    const requestedPosition = Number(formData.get("position"));
    if (!sectionId) throw new Error("Choose a course and section.");
    const admin = createAdminClient();
    const { data: moduleLesson } = await (admin as any).from("lessons").select("practice_module_id").eq("id", lessonId).maybeSingle();
    if (moduleLesson?.practice_module_id) throw new Error("Practice modules cannot be added to courses.");
    const { data: section } = await admin.from("course_sections").select("id,course_id").eq("id", sectionId).maybeSingle();
    if (!section || section.course_id !== courseId) throw new Error("That section does not belong to the selected course.");
    const { data: existing } = await admin
      .from("course_items")
      .select("id")
      .eq("course_id", courseId)
      .eq("section_id", sectionId)
      .eq("lesson_id", lessonId)
      .maybeSingle();
    if (existing) throw new Error("This lesson is already in that section.");
    const { count } = await admin
      .from("course_items")
      .select("id", { count: "exact", head: true })
      .eq("section_id", sectionId);
    const position = Number.isInteger(requestedPosition) && requestedPosition > 0
      ? Math.min(requestedPosition, (count ?? 0) + 1)
      : (count ?? 0) + 1;
    const { error } = await admin.from("course_items").insert({
      course_id: courseId,
      section_id: sectionId,
      item_type: "LESSON",
      lesson_id: lessonId,
      position,
    });
    if (error) throw error;
    revalidateLessonBuilder(lessonId);
    revalidatePath(`/admin/courses/${courseId}/builder`);
    return { success: true };
  } catch (error) {
    console.error("placeLessonInCourse failed", error);
    return { success: false, error: message(error) };
  }
}

export async function removeLessonPlacement(lessonId: string, courseItemId: string): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const admin = createAdminClient();
    const { data: item } = await admin.from("course_items").select("course_id").eq("id", courseItemId).eq("lesson_id", lessonId).maybeSingle();
    if (item?.course_id) await requireCourseAccess(item.course_id, "manage_curriculum");
    const { error } = await admin.from("course_items").delete().eq("id", courseItemId).eq("lesson_id", lessonId);
    if (error) throw error;
    revalidateLessonBuilder(lessonId);
    if (item?.course_id) revalidatePath(`/admin/courses/${item.course_id}/builder`);
    return { success: true };
  } catch (error) {
    console.error("removeLessonPlacement failed", error);
    return { success: false, error: message(error) };
  }
}

export async function saveLessonOutcomeMapping(
  lessonId: string,
  courseItemId: string,
  lessonOutcomeId: string,
  formData: FormData,
): Promise<ObeActionResult> {
  try {
    await requireLessonAccess(lessonId);
    const admin = createAdminClient();
    const { data: courseItem } = await admin.from("course_items").select("course_id").eq("id", courseItemId).maybeSingle();
    if (!courseItem) throw new Error("That course placement no longer exists.");
    await requireCourseAccess(courseItem.course_id, "manage_curriculum");
    const courseOutcomeId = text(formData.get("courseOutcomeId"));
    const contributionWeight = Number(formData.get("contributionWeight") || 1);
    if (!courseOutcomeId) {
      const { error } = await admin
        .from("course_lesson_outcome_mappings")
        .delete()
        .eq("course_item_id", courseItemId)
        .eq("lesson_outcome_id", lessonOutcomeId);
      if (error) throw error;
    } else {
      const { error } = await admin.from("course_lesson_outcome_mappings").upsert({
        course_item_id: courseItemId,
        lesson_outcome_id: lessonOutcomeId,
        course_outcome_id: courseOutcomeId,
        contribution_weight: contributionWeight > 0 ? contributionWeight : 1,
        updated_at: new Date().toISOString(),
      }, { onConflict: "course_item_id,lesson_outcome_id" });
      if (error) throw error;
    }
    revalidateLessonBuilder(lessonId);
    await refreshCourseEvidence(courseItem.course_id);
    return { success: true };
  } catch (error) {
    console.error("saveLessonOutcomeMapping failed", error);
    return { success: false, error: message(error) };
  }
}

export async function saveAssessmentItemMetadata(formData: FormData): Promise<ObeActionResult> {
  try {
    const sourceType = text(formData.get("sourceType"));
    const sourceId = text(formData.get("sourceId"));
    const adminReview = text(formData.get("adminReview")) === "true";
    if (!["QUIZ_QUESTION", "LESSON_ACTIVITY_QUESTION"].includes(sourceType)) throw new Error("Invalid assessment source.");
    if (!sourceId) throw new Error("Complete the scoring fields.");

    const admin = createAdminClient();
    if (adminReview) {
      await requireAdmin();
    } else if (sourceType === "LESSON_ACTIVITY_QUESTION") {
      const { data: activity } = await admin.from("lesson_slide_activities").select("lesson_id").eq("id", sourceId).maybeSingle();
      if (!activity) throw new Error("That activity no longer exists.");
      await requireLessonAccess(activity.lesson_id);
    } else {
      const { data: question } = await admin.from("quiz_questions").select("quiz_id").eq("id", sourceId).maybeSingle();
      if (!question) throw new Error("That question no longer exists.");
      await requireQuizAccess(question.quiz_id);
    }

    const sourceItemKey = text(formData.get("sourceItemKey"));
    const promptSnapshot = text(formData.get("promptSnapshot")) || null;
    const lessonOutcomeId = text(formData.get("lessonOutcomeId")) || null;
    const maxPoints = Number(formData.get("maxPoints") || 1);
    const analyticalWeight = Number(formData.get("analyticalWeight") || 1);
    if (!sourceItemKey || maxPoints <= 0 || analyticalWeight <= 0) throw new Error("Complete the scoring fields.");

    const targetActionFlow = formData.has("targetActionMappings");
    const targetActionMappings = parseTargetActionMappings(formData.get("targetActionMappings"));
    if (targetActionFlow && !targetActionMappings.length) {
      throw new Error("Choose a learning target and an action before saving this question.");
    }
    const targetIds = targetActionFlow
      ? [...new Set(targetActionMappings.map((mapping) => mapping.targetId))]
      : [...new Set(formData.getAll("targetIds").map(String).filter(Boolean))];
    let canonicalMappings: Array<{ learning_target_id: string; skill_id: string; is_primary: boolean }> = [];
    if (adminReview) {
      if (!targetIds.length) throw new Error("Choose at least one learning target.");
      const [{ data: targets }, { data: loadedCanonicalMappings }] = await Promise.all([
        admin.from("learning_targets").select("id,status,review_state").in("id", targetIds),
        admin.from("learning_target_skill_mappings").select("learning_target_id,skill_id,is_primary").in("learning_target_id", targetIds),
      ]);
      canonicalMappings = loadedCanonicalMappings ?? [];
      if ((targets ?? []).length !== targetIds.length || (targets ?? []).some((target) => target.status !== "ACTIVE" || target.review_state !== "PUBLISHED")) throw new Error("Choose only active, published learning targets.");
      const targetIdsWithPrimarySkill = new Set((canonicalMappings ?? []).filter((mapping) => mapping.is_primary).map((mapping) => mapping.learning_target_id));
      if (targetIds.some((targetId) => !targetIdsWithPrimarySkill.has(targetId))) throw new Error("Choose only targets with a primary canonical skill.");
    } else if (targetIds.length) {
      const [{ data: targets, error: targetError }, { data: loadedCanonicalMappings, error: mappingError }] = await Promise.all([
        admin.from("learning_targets").select("id,status,review_state").in("id", targetIds),
        admin.from("learning_target_skill_mappings").select("learning_target_id,skill_id,is_primary").in("learning_target_id", targetIds),
      ]);
      if (targetError) throw targetError;
      if (mappingError) throw mappingError;
      canonicalMappings = loadedCanonicalMappings ?? [];
      const publishedTargetIds = new Set((targets ?? []).filter((target) => target.status === "ACTIVE" && target.review_state === "PUBLISHED").map((target) => target.id));
      const mappedTargetIds = new Set((canonicalMappings ?? []).filter((mapping) => mapping.is_primary).map((mapping) => mapping.learning_target_id));
      if (targetIds.some((targetId) => !publishedTargetIds.has(targetId) || !mappedTargetIds.has(targetId))) throw new Error("Choose only active, published targets with a primary canonical skill.");
    }

    if (targetActionFlow) {
      const actionIds = [...new Set(targetActionMappings.map((mapping) => mapping.actionId))];
      const [{ data: actions, error: actionError }, { data: actionSkillMappings, error: actionSkillError }] = await Promise.all([
        (admin as any).from("learning_action_components").select("id,status,review_state").in("id", actionIds),
        (admin as any).from("learning_action_skill_mappings").select("action_id,skill_id").in("action_id", actionIds),
      ]);
      if (actionError) throw actionError;
      if (actionSkillError) throw actionSkillError;
      if ((actions ?? []).length !== actionIds.length || (actions ?? []).some((action: { status: string; review_state: string }) => action.status !== "ACTIVE" || action.review_state !== "PUBLISHED")) {
        throw new Error("Choose only active, published actions.");
      }
      const primarySkillByTarget = new Map(canonicalMappings.filter((mapping) => mapping.is_primary).map((mapping) => [mapping.learning_target_id, mapping.skill_id]));
      const applicableActions = new Set((actionSkillMappings ?? []).map((mapping: { action_id: string; skill_id: string }) => `${mapping.action_id}:${mapping.skill_id}`));
      for (const mapping of targetActionMappings) {
        const skillId = primarySkillByTarget.get(mapping.targetId);
        if (!skillId || !applicableActions.has(`${mapping.actionId}:${skillId}`)) {
          throw new Error("Choose an action that is available for the target's canonical skill.");
        }
      }
    }

    const query = admin.from("assessment_items").select("id");
    const { data: existing, error: readError } = sourceType === "QUIZ_QUESTION"
      ? await query.eq("quiz_question_id", sourceId).maybeSingle()
      : await query.eq("lesson_activity_id", sourceId).eq("source_item_key", sourceItemKey).maybeSingle();
    if (readError) throw readError;

    const values = {
      source_type: sourceType,
      source_item_key: sourceItemKey,
      quiz_question_id: sourceType === "QUIZ_QUESTION" ? sourceId : null,
      lesson_activity_id: sourceType === "LESSON_ACTIVITY_QUESTION" ? sourceId : null,
      lesson_outcome_id: lessonOutcomeId,
      prompt_snapshot: promptSnapshot,
      max_points: maxPoints,
      analytical_weight: analyticalWeight,
      updated_at: new Date().toISOString(),
    };
    const { data: saved, error } = existing
      ? await admin.from("assessment_items").update(values).eq("id", existing.id).select("id").single()
      : await admin.from("assessment_items").insert(values).select("id").single();
    if (error || !saved) throw error ?? new Error("Assessment item was not saved.");

    const { error: clearTargetError } = await admin.from("assessment_item_targets").delete().eq("assessment_item_id", saved.id);
    if (clearTargetError) throw clearTargetError;
    if (targetIds.length) {
      const { error: targetError } = await admin.from("assessment_item_targets").insert(
        targetIds.map((learningTargetId) => ({
          assessment_item_id: saved.id,
          learning_target_id: learningTargetId,
          mapping_status: "PUBLISHED",
          mapping_source: adminReview ? "ADMIN_REVIEW" : "CREATOR",
          updated_at: new Date().toISOString(),
        })),
      );
      if (targetError) throw targetError;
    }
    if (targetActionFlow) {
      const { error: clearTargetActionError } = await (admin as any).from("assessment_item_target_actions").delete().eq("assessment_item_id", saved.id);
      if (clearTargetActionError) throw clearTargetActionError;
      const now = new Date().toISOString();
      const { error: targetActionError } = await (admin as any).from("assessment_item_target_actions").insert(
        targetActionMappings.map((mapping) => ({
          assessment_item_id: saved.id,
          learning_target_id: mapping.targetId,
          action_id: mapping.actionId,
          scope_key: mapping.scopeText.toLocaleLowerCase(),
          scope_text: mapping.scopeText || null,
          mapping_status: "PUBLISHED",
          mapping_source: adminReview ? "ADMIN_REVIEW" : "CREATOR",
          updated_at: now,
        })),
      );
      if (targetActionError) throw targetActionError;
    }
    const { error: ledgerError } = await admin.from("assessment_item_target_migration_ledger").upsert({
      assessment_item_id: saved.id,
      decision_status: targetIds.length ? "MIGRATED" : "PENDING",
      target_snapshot: targetIds,
      notes: targetIds.length ? null : "Awaiting canonical target selection.",
      updated_at: new Date().toISOString(),
    }, { onConflict: "assessment_item_id" });
    if (ledgerError) throw ledgerError;
    const contentColumn = sourceType === "QUIZ_QUESTION" ? "quiz_id" : "lesson_id";
    const contentTable = sourceType === "QUIZ_QUESTION" ? "quiz_questions" : "lesson_slide_activities";
    const { data: source } = await admin.from(contentTable).select(contentColumn).eq("id", sourceId).maybeSingle();
    const contentId = source ? (source as Record<string, unknown>)[contentColumn] as string | undefined : undefined;
    if (contentId) {
      if (sourceType === "LESSON_ACTIVITY_QUESTION") revalidateLessonBuilder(contentId);
      const { data: placements } = await admin.from("course_items").select("course_id").eq(contentColumn, contentId);
      await Promise.all(Array.from(new Set((placements ?? []).map((placement) => placement.course_id))).map((courseId) => refreshCourseEvidence(courseId)));
    }
    revalidatePath("/admin/obe");
    return { success: true };
  } catch (error) {
    console.error("saveAssessmentItemMetadata failed", error);
    return { success: false, error: message(error) };
  }
}

export async function deferAssessmentItemMapping(formData: FormData): Promise<ObeActionResult> {
  try {
    const { user } = await requireAdmin();
    const assessmentItemId = text(formData.get("assessmentItemId"));
    const notes = text(formData.get("notes"));
    if (!assessmentItemId || !notes) throw new Error("Add a reason before deferring this mapping.");
    const admin = createAdminClient();
    const { data: item, error: itemError } = await admin.from("assessment_items").select("id,status").eq("id", assessmentItemId).maybeSingle();
    if (itemError) throw itemError;
    if (!item || item.status !== "ACTIVE") throw new Error("That assessment item is no longer active.");
    const { error } = await admin.from("assessment_item_target_migration_ledger").upsert({
      assessment_item_id: assessmentItemId,
      decision_status: "DEFERRED",
      notes,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "assessment_item_id" });
    if (error) throw error;
    revalidatePath("/admin/obe");
    return { success: true };
  } catch (error) {
    console.error("deferAssessmentItemMapping failed", error);
    return { success: false, error: message(error) };
  }
}

export async function reopenAssessmentItemMapping(formData: FormData): Promise<ObeActionResult> {
  try {
    const { user } = await requireAdmin();
    const assessmentItemId = text(formData.get("assessmentItemId"));
    if (!assessmentItemId) throw new Error("That assessment item could not be identified.");
    const admin = createAdminClient();
    const { error } = await admin.from("assessment_item_target_migration_ledger").upsert({
      assessment_item_id: assessmentItemId,
      decision_status: "PENDING",
      notes: null,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "assessment_item_id" });
    if (error) throw error;
    revalidatePath("/admin/obe");
    return { success: true };
  } catch (error) {
    console.error("reopenAssessmentItemMapping failed", error);
    return { success: false, error: message(error) };
  }
}

export async function createLearningTarget(formData: FormData): Promise<ObeActionResult & { id?: string }> {
  try {
    const { user } = await requireAdmin();
    const label = text(formData.get("label"));
    const targetType = text(formData.get("targetType"));
    const description = text(formData.get("description")) || null;
    if (!["VOCABULARY", "IDIOM", "GRAMMAR", "FUNCTIONAL_LANGUAGE", "PRONUNCIATION", "OTHER"].includes(targetType)) {
      throw new Error("Choose a valid target type.");
    }
    if (!label) throw new Error("Write a learning target.");
    const normalizedLabel = label.toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const admin = createAdminClient();
    const { data: existing, error: existingError } = await admin
      .from("learning_targets")
      .select("id")
      .eq("target_type", targetType)
      .eq("normalized_label", normalizedLabel)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      revalidatePath("/admin/obe");
      return { success: true, id: existing.id };
    }
    const { data, error } = await admin.from("learning_targets").insert({
      target_type: targetType,
      label,
      description,
      normalized_label: normalizedLabel,
      created_by: user.id,
      status: "ACTIVE",
      review_state: "DRAFT",
      updated_at: new Date().toISOString(),
    }).select("id").single();
    if (error || !data) throw error ?? new Error("Learning target was not saved.");
    revalidatePath("/admin/obe");
    return { success: true, id: data.id };
  } catch (error) {
    console.error("createLearningTarget failed", error);
    return { success: false, error: message(error) };
  }
}

export async function setLearningTargetReviewState(formData: FormData): Promise<ObeActionResult> {
  try {
    await requireAdmin();
    const targetId = text(formData.get("targetId"));
    const nextState = text(formData.get("reviewState"));
    if (!targetId || !["DRAFT", "REVIEWED", "PUBLISHED"].includes(nextState)) {
      throw new Error("Choose a valid target review state.");
    }
    const admin = createAdminClient();
    const [{ data: target, error: targetError }, { data: skillMappings, error: mappingError }] = await Promise.all([
      admin.from("learning_targets").select("id,status,description,review_state").eq("id", targetId).maybeSingle(),
      admin.from("learning_target_skill_mappings").select("skill_id,is_primary").eq("learning_target_id", targetId),
    ]);
    if (targetError) throw targetError;
    if (mappingError) throw mappingError;
    if (!target) throw new Error("That learning target no longer exists.");
    if (target.status !== "ACTIVE") throw new Error("Restore the target before changing its review state.");
    if (nextState !== "DRAFT") {
      if (!target.description?.trim()) throw new Error("Add a learner-facing description before review or publication.");
      if (!(skillMappings ?? []).some((mapping) => mapping.is_primary)) throw new Error("Assign a primary canonical skill before review or publication.");
    }
    const { error } = await admin.from("learning_targets").update({
      review_state: nextState,
      updated_at: new Date().toISOString(),
    }).eq("id", targetId);
    if (error) throw error;
    revalidatePath("/admin/obe");
    revalidatePath("/language-profile");
    return { success: true };
  } catch (error) {
    console.error("setLearningTargetReviewState failed", error);
    return { success: false, error: message(error) };
  }
}

export async function updateLearningTarget(formData: FormData): Promise<ObeActionResult> {
  try {
    await requireAdmin();
    const targetId = text(formData.get("targetId"));
    const label = text(formData.get("label"));
    const targetType = text(formData.get("targetType"));
    const description = text(formData.get("description")) || null;
    const status = text(formData.get("status")) || "ACTIVE";
    if (!targetId || !label) throw new Error("A target and label are required.");
    if (!["VOCABULARY", "IDIOM", "GRAMMAR", "FUNCTIONAL_LANGUAGE", "PRONUNCIATION", "OTHER"].includes(targetType)) {
      throw new Error("Choose a valid target type.");
    }
    if (!["ACTIVE", "ARCHIVED"].includes(status)) throw new Error("Choose a valid target status.");
    const normalizedLabel = label.toLocaleLowerCase().replace(/\s+/g, " ").trim();
    const admin = createAdminClient();
    const { data: existing, error: existingError } = await admin
      .from("learning_targets")
      .select("id,label,target_type,description,review_state")
      .eq("id", targetId)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) throw new Error("That learning target no longer exists.");
    if (existing.review_state === "PUBLISHED" && status === "ACTIVE" && (existing.label !== label || existing.target_type !== targetType || (existing.description ?? null) !== description)) {
      throw new Error("Published targets are immutable. Return this target to draft before editing it.");
    }
    const { data: duplicate, error: duplicateError } = await admin
      .from("learning_targets")
      .select("id")
      .eq("target_type", targetType)
      .eq("normalized_label", normalizedLabel)
      .neq("id", targetId)
      .maybeSingle();
    if (duplicateError) throw duplicateError;
    if (duplicate) throw new Error("Another learning target already uses this type and label.");
    const { error } = await admin.from("learning_targets").update({
      target_type: targetType,
      label,
      normalized_label: normalizedLabel,
      description,
      status,
      updated_at: new Date().toISOString(),
    }).eq("id", targetId);
    if (error) throw error;
    revalidatePath("/admin/obe");
    revalidatePath("/language-profile");
    return { success: true };
  } catch (error) {
    console.error("updateLearningTarget failed", error);
    return { success: false, error: message(error) };
  }
}

export async function createLearningSkill(formData: FormData): Promise<ObeActionResult> {
  try {
    await requireAdmin();
    const name = text(formData.get("name"));
    const parentId = text(formData.get("parentId")) || null;
    const description = text(formData.get("description")) || null;
    if (!name) throw new Error("Write a skill name.");
    const admin = createAdminClient();
    const slugBase = name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "skill";
    const slug = `${slugBase}-${Date.now().toString(36)}`;
    const positionQuery = admin
      .from("learning_skills")
      .select("position")
      .order("position", { ascending: false })
      .limit(1);
    const { data: existingPosition } = parentId
      ? await positionQuery.eq("parent_id", parentId)
      : await positionQuery.is("parent_id", null);
    const position = Number(existingPosition?.[0]?.position ?? 0) + 1;
    const { error } = await admin.from("learning_skills").insert({
      parent_id: parentId,
      slug,
      name,
      description,
      position,
      status: "ACTIVE",
    });
    if (error) throw error;
    revalidatePath("/admin/obe");
    return { success: true };
  } catch (error) {
    console.error("createLearningSkill failed", error);
    return { success: false, error: message(error) };
  }
}

export async function createLearningTaxonomyCategory(formData: FormData): Promise<ObeActionResult> {
  try {
    await requireAdmin();
    const skillId = text(formData.get("skillId"));
    const name = text(formData.get("name"));
    const slug = text(formData.get("slug")) || name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!skillId || !name || !slug) throw new Error("Choose a skill and write a category name.");
    const parentId = text(formData.get("parentId")) || null;
    const admin = createAdminClient();
    const { data: skill, error: skillError } = await admin
      .from("learning_skills")
      .select("id,parent_id,status")
      .eq("id", skillId)
      .maybeSingle();
    if (skillError) throw skillError;
    if (!skill || skill.status !== "ACTIVE" || skill.parent_id) {
      throw new Error("Categories must belong to an active top-level skill.");
    }
    if (parentId) {
      const { data: parent, error: parentError } = await admin
        .from("learning_taxonomy_nodes")
        .select("id,skill_id,status")
        .eq("id", parentId)
        .maybeSingle();
      if (parentError) throw parentError;
      if (!parent || parent.status !== "ACTIVE" || parent.skill_id !== skillId) throw new Error("The parent category must belong to the selected skill.");
    }
    const { data: duplicate, error: duplicateError } = await admin
      .from("learning_taxonomy_nodes")
      .select("id")
      .eq("skill_id", skillId)
      .eq("slug", slug)
      .maybeSingle();
    if (duplicateError) throw duplicateError;
    if (duplicate) throw new Error("That category slug already exists for this skill.");
    const { error } = await admin.from("learning_taxonomy_nodes").insert({
      skill_id: skillId,
      parent_id: parentId,
      slug,
      name,
      description: text(formData.get("description")) || null,
      position: Math.max(1, Number(formData.get("position") || 1)),
      status: "ACTIVE",
    });
    if (error) throw error;
    revalidatePath("/admin/obe");
    return { success: true };
  } catch (error) {
    console.error("createLearningTaxonomyCategory failed", error);
    return { success: false, error: message(error) };
  }
}

export async function createLearningTaxonomyTag(formData: FormData): Promise<ObeActionResult> {
  try {
    await requireAdmin();
    const facet = text(formData.get("facet"));
    const label = text(formData.get("label"));
    const slug = text(formData.get("slug")) || label.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!facet || !label || !slug) throw new Error("Facet, label, and slug are required.");
    const admin = createAdminClient();
    const { error } = await admin.from("learning_taxonomy_tags").insert({ facet, label, slug, status: "ACTIVE" });
    if (error) throw error;
    revalidatePath("/admin/obe");
    return { success: true };
  } catch (error) {
    console.error("createLearningTaxonomyTag failed", error);
    return { success: false, error: message(error) };
  }
}

export async function saveLearningTargetClassification(formData: FormData): Promise<ObeActionResult> {
  try {
    await requireAdmin();
    const targetId = text(formData.get("targetId"));
    const primarySkillId = text(formData.get("primarySkillId"));
    const selectedSkillIds = [...new Set(formData.getAll("skillIds").map(String).filter(Boolean))];
    const categoryIds = [...new Set(formData.getAll("categoryIds").map(String).filter(Boolean))];
    const tagIds = [...new Set(formData.getAll("tagIds").map(String).filter(Boolean))];
    const skillIds = [...new Set([primarySkillId, ...selectedSkillIds].filter(Boolean))];
    if (!targetId || !primarySkillId) throw new Error("Choose a primary skill for this target.");
    const admin = createAdminClient();
    const mappingProbe = await admin.from("learning_target_skill_mappings").select("learning_target_id").limit(1);
    if (mappingProbe.error) throw new Error("The language-profile taxonomy migration must be applied before target classification can be edited.");
    const { data: target, error: targetError } = await admin
      .from("learning_targets")
      .select("id,status")
      .eq("id", targetId)
      .maybeSingle();
    if (targetError) throw targetError;
    if (!target || target.status !== "ACTIVE") throw new Error("Choose an active learning target.");
    const { data: validSkills, error: skillsError } = await admin
      .from("learning_skills")
      .select("id,parent_id,status")
      .in("id", skillIds);
    if (skillsError) throw skillsError;
    if ((validSkills ?? []).length !== skillIds.length || (validSkills ?? []).some((skill) => skill.status !== "ACTIVE" || skill.parent_id)) {
      throw new Error("Choose active top-level skills for the canonical profile mapping.");
    }
    const { data: validCategories, error: categoriesError } = categoryIds.length
      ? await admin.from("learning_taxonomy_nodes").select("id,skill_id,status").in("id", categoryIds)
      : { data: [], error: null };
    if (categoriesError) throw categoriesError;
    if ((validCategories ?? []).length !== categoryIds.length || (validCategories ?? []).some((category) => category.status !== "ACTIVE")) {
      throw new Error("One or more selected categories are no longer active.");
    }
    if ((validCategories ?? []).some((category) => !skillIds.includes(category.skill_id))) {
      throw new Error("Each category must belong to one of the selected skills.");
    }
    const { data: validTags, error: tagsError } = tagIds.length
      ? await admin.from("learning_taxonomy_tags").select("id,status").in("id", tagIds)
      : { data: [], error: null };
    if (tagsError) throw tagsError;
    if ((validTags ?? []).length !== tagIds.length || (validTags ?? []).some((tag) => tag.status !== "ACTIVE")) {
      throw new Error("One or more selected tags are no longer active.");
    }
    const { error: saveError } = await admin.rpc("save_learning_target_classification", {
      p_target_id: targetId,
      p_primary_skill_id: primarySkillId,
      p_skill_ids: skillIds,
      p_category_ids: categoryIds,
      p_tag_ids: tagIds,
    });
    if (saveError) throw saveError;
    revalidatePath("/admin/obe");
    revalidatePath("/language-profile");
    return { success: true };
  } catch (error) {
    console.error("saveLearningTargetClassification failed", error);
    return { success: false, error: message(error) };
  }
}

export async function saveQuizQuestionCourseOutcomeMapping(
  courseId: string,
  courseItemId: string,
  assessmentItemId: string,
  formData: FormData,
): Promise<ObeActionResult> {
  try {
    await requireCourseAccess(courseId, "manage_curriculum");
    const courseOutcomeId = text(formData.get("courseOutcomeId"));
    const contributionWeight = Math.max(0.01, Number(formData.get("contributionWeight") || 1));
    const admin = createAdminClient();
    const { data: item } = await admin.from("course_items").select("id,course_id,item_type").eq("id", courseItemId).maybeSingle();
    if (!item || item.course_id !== courseId || item.item_type !== "QUIZ") throw new Error("Invalid course quiz.");
    await admin.from("assessment_item_course_outcomes").delete()
      .eq("assessment_item_id", assessmentItemId)
      .eq("course_item_id", courseItemId);
    if (courseOutcomeId) {
      const { error } = await admin.from("assessment_item_course_outcomes").insert({
        assessment_item_id: assessmentItemId,
        course_item_id: courseItemId,
        course_outcome_id: courseOutcomeId,
        contribution_weight: contributionWeight,
      });
      if (error) throw error;
    }
    revalidatePath(`/admin/courses/${courseId}/builder`);
    revalidatePath(`/admin/courses/${courseId}/outcomes`);
    await refreshCourseEvidence(courseId);
    return { success: true };
  } catch (error) {
    console.error("saveQuizQuestionCourseOutcomeMapping failed", error);
    return { success: false, error: message(error) };
  }
}

function revalidateLessonBuilder(lessonId: string) {
  revalidatePath(`/admin/lessons/${lessonId}/builder`);
  revalidatePath(`/admin/lessons/${lessonId}/edit`);
  revalidatePath(`/lessons/${lessonId}`);
}
