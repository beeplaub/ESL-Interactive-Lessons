import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, Plus, Target } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";
import { createLearningTarget, createLearningTaxonomyCategory, createLearningTaxonomyTag, deferAssessmentItemMapping, reopenAssessmentItemMapping } from "@/app/admin/obe/actions";
import { ObeActionForm } from "@/components/ObeActionForm";
import { LearningTargetClassificationForm } from "@/components/LearningTargetClassificationForm";
import { AssessmentMappingQuickForm } from "@/components/AssessmentMappingQuickForm";
import { LearningTargetCatalog } from "@/components/LearningTargetCatalog";

const targetTypes = [
  "VOCABULARY",
  "IDIOM",
  "GRAMMAR",
  "FUNCTIONAL_LANGUAGE",
  "PRONUNCIATION",
  "OTHER",
];

type ObeSearchParams = Promise<{ reviewPage?: string; reviewSource?: string; reviewGroup?: string }>;

function usableSnapshot(value: string | null | undefined) {
  const snapshot = value?.trim();
  return snapshot && snapshot.toLowerCase() !== "undefined" && snapshot.toLowerCase() !== "null" ? snapshot : null;
}

function activityPreview(activity: { activity_type: string; slide_number: number; raw_text: string | null; activity_data: unknown }) {
  const data = activity.activity_data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;
    for (const key of ["prompt", "question", "instruction", "instructions", "text", "title"]) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return usableSnapshot(activity.raw_text) ?? `${activity.activity_type} · slide ${activity.slide_number}`;
}

export default async function ObeAdminPage({ searchParams }: { searchParams?: ObeSearchParams }) {
  // This is the shared, platform-wide skills/targets taxonomy — reused
  // across every teacher's courses. Keep it admin-managed so it doesn't
  // fragment; teachers still select from it when mapping their own
  // lesson/quiz questions inside the lesson builder.
  await requireAdmin();
  const admin = createAdminClient();
  const [skillsResult, targetsResult, assessmentItemsResult, taxonomyNodesResult, tagsResult, canonicalSkillsResult, canonicalCategoriesResult, canonicalTagsResult, attemptsResult, responsesResult] = await Promise.all([
    admin.from("learning_skills").select("id,parent_id,name,slug,status").order("position"),
    admin.from("learning_targets").select("id,target_type,label,description,status,review_state").order("label"),
    fetchAllRows((from, to) => admin.from("assessment_items").select("id,source_type,prompt_snapshot,source_item_key,max_points,analytical_weight,lesson_outcome_id,quiz_question_id,lesson_activity_id").eq("status", "ACTIVE").order("created_at", { ascending: false }).range(from, to)),
    admin.from("learning_taxonomy_nodes").select("id,skill_id,name,slug,status").eq("status", "ACTIVE").order("position"),
    admin.from("learning_taxonomy_tags").select("id,facet,label,slug,status").eq("status", "ACTIVE").order("facet").order("label"),
    admin.from("learning_target_skill_mappings").select("learning_target_id,skill_id,is_primary"),
    admin.from("learning_target_taxonomy").select("learning_target_id,taxonomy_node_id"),
    admin.from("learning_target_tags").select("learning_target_id,tag_id"),
    fetchAllRows((from, to) => admin.from("assessment_attempts").select("id").eq("status", "FINALIZED").range(from, to)),
    fetchAllRows((from, to) => admin.from("assessment_responses").select("assessment_item_id,attempt_id").eq("grading_status", "FINALIZED").gt("maximum_points", 0).range(from, to)),
  ]);
  const skills = skillsResult.data ?? [];
  const targets = targetsResult.data ?? [];
  const assessmentItems = assessmentItemsResult.data ?? [];
  const taxonomyNodes = taxonomyNodesResult.data ?? [];
  const taxonomyTags = tagsResult.data ?? [];
  const taxonomyReady = !taxonomyNodesResult.error && !tagsResult.error && !canonicalSkillsResult.error && !canonicalCategoriesResult.error && !canonicalTagsResult.error;
  const activeTargets = targets.filter((target) => target.status === "ACTIVE");
  const publishedTargets = activeTargets.filter((target) => target.review_state === "PUBLISHED");
  const canonicalSkillTargetIds = new Set((canonicalSkillsResult.data ?? []).map((row) => row.learning_target_id));
  const canonicalCategoryTargetIds = new Set((canonicalCategoriesResult.data ?? []).map((row) => row.learning_target_id));
  const canonicalSkillNames = new Set(["pronunciation", "grammar", "listening", "speaking", "writing", "reading", "reading comprehension"]);
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const visibleSkills = skills.filter((skill) => {
    const root = skill.parent_id ? skillById.get(skill.parent_id) : skill;
    return Boolean(root && canonicalSkillNames.has(root.name.trim().toLocaleLowerCase()));
  });
  const visibleSkillIds = new Set(visibleSkills.map((skill) => skill.id));
  const visibleTaxonomyNodes = taxonomyNodes.filter((node) => visibleSkillIds.has(node.skill_id));
  const topSkills = visibleSkills.filter((skill) => !skill.parent_id);
  const [{ data: mappedTargets }, { data: mappedOutcomes }] = await Promise.all([
    fetchAllRows((from, to) => admin.from("assessment_item_targets").select("assessment_item_id,learning_target_id,mapping_status").eq("mapping_status", "PUBLISHED").range(from, to)),
    fetchAllRows((from, to) => admin.from("assessment_item_course_outcomes").select("assessment_item_id").range(from, to)),
  ]);
  const { data: migrationLedger } = await fetchAllRows((from, to) => admin.from("assessment_item_target_migration_ledger").select("assessment_item_id,decision_status,notes").range(from, to));
  const migrationByItemId = new Map((migrationLedger ?? []).map((row) => [row.assessment_item_id, row]));
  const migrationAudit = {
    pending: (migrationLedger ?? []).filter((row) => row.decision_status === "PENDING").length,
    deferred: (migrationLedger ?? []).filter((row) => row.decision_status === "DEFERRED").length,
    migrated: (migrationLedger ?? []).filter((row) => row.decision_status === "MIGRATED").length,
  };
  const targetMappedIds = new Set((mappedTargets ?? []).map((row) => row.assessment_item_id));
  const targetMappingsByItem = new Map<string, string[]>();
  for (const row of mappedTargets ?? []) {
    const mappings = targetMappingsByItem.get(row.assessment_item_id) ?? [];
    mappings.push(row.learning_target_id);
    targetMappingsByItem.set(row.assessment_item_id, mappings);
  }
  const canonicalPublishedTargetIds = new Set(
    (canonicalSkillsResult.data ?? [])
      .filter((row) => row.is_primary && activeTargets.some((target) => target.id === row.learning_target_id && target.review_state === "PUBLISHED"))
      .map((row) => row.learning_target_id),
  );
  const canonicalSkillMappedIds = new Set(
    [...targetMappingsByItem.entries()]
      .filter(([, targetIds]) => targetIds.some((targetId) => canonicalPublishedTargetIds.has(targetId)))
      .map(([assessmentItemId]) => assessmentItemId),
  );
  const outcomeMappedIds = new Set((mappedOutcomes ?? []).map((row) => row.assessment_item_id));
  const audit = {
    total: assessmentItems.length,
    noSkill: assessmentItems.filter((item) => !canonicalSkillMappedIds.has(item.id)).length,
    noTarget: assessmentItems.filter((item) => !targetMappedIds.has(item.id)).length,
    noOutcome: assessmentItems.filter((item) => !outcomeMappedIds.has(item.id)).length,
  };
  const finalizedAttemptIds = new Set((attemptsResult.data ?? []).map((attempt) => attempt.id));
  const evidenceItemIds = new Set((responsesResult.data ?? [])
    .filter((response) => finalizedAttemptIds.has(response.attempt_id))
    .map((response) => response.assessment_item_id));
  const evidenceItems = assessmentItems.filter((item) => evidenceItemIds.has(item.id));
  const evidenceAudit = {
    total: evidenceItems.length,
    unmapped: evidenceItems.filter((item) => !canonicalSkillMappedIds.has(item.id) && !targetMappedIds.has(item.id)).length,
    partial: evidenceItems.filter((item) => canonicalSkillMappedIds.has(item.id) !== targetMappedIds.has(item.id)).length,
  };
  const query = searchParams ? await searchParams : {};
  const reviewSource = query.reviewSource === "QUIZ" || query.reviewSource === "LESSON" ? query.reviewSource : "ALL";
  const reviewGroup = typeof query.reviewGroup === "string" ? query.reviewGroup : "";
  const requestedPage = Number.parseInt(query.reviewPage ?? "1", 10);
  const reviewCandidates = assessmentItems.filter((item) => !canonicalSkillMappedIds.has(item.id) || !targetMappedIds.has(item.id));
  const filteredReviewCandidates = reviewCandidates.filter((item) => {
    if (reviewSource === "ALL") return true;
    return reviewSource === "QUIZ" ? item.source_type === "QUIZ_QUESTION" : item.source_type === "LESSON_ACTIVITY_QUESTION";
  });
  // Load only source links for grouping. Detailed prompts are fetched for the
  // selected group below, so the default page stays bounded as content grows.
  const [{ data: reviewQuizLinks }, { data: reviewActivityLinks }] = await Promise.all([
    fetchAllRows((from, to) => admin.from("quiz_questions").select("id,quiz_id").range(from, to)),
    fetchAllRows((from, to) => admin.from("lesson_slide_activities").select("id,lesson_id").range(from, to)),
  ]);
  const quizIdByQuestionId = new Map((reviewQuizLinks ?? []).map((row) => [row.id, row.quiz_id]));
  const lessonIdByActivityId = new Map((reviewActivityLinks ?? []).map((row) => [row.id, row.lesson_id]));
  const reviewQuizIds = [...new Set((reviewQuizLinks ?? []).map((row) => row.quiz_id).filter(Boolean))];
  const reviewLessonIds = [...new Set((reviewActivityLinks ?? []).map((row) => row.lesson_id).filter(Boolean))];
  const [{ data: reviewQuizzes }, { data: reviewLessons }] = await Promise.all([
    reviewQuizIds.length ? admin.from("quizzes").select("id,title").in("id", reviewQuizIds) : Promise.resolve({ data: [] }),
    reviewLessonIds.length ? admin.from("lessons").select("id,title").in("id", reviewLessonIds) : Promise.resolve({ data: [] }),
  ]);
  const quizTitleById = new Map((reviewQuizzes ?? []).map((row) => [row.id, row.title]));
  const lessonTitleById = new Map((reviewLessons ?? []).map((row) => [row.id, row.title]));
  function reviewGroupForItem(item: (typeof reviewCandidates)[number]) {
    const quizId = item.quiz_question_id ? quizIdByQuestionId.get(item.quiz_question_id) : null;
    if (quizId) return { key: `quiz:${quizId}`, type: "QUIZ" as const, sourceId: quizId, title: quizTitleById.get(quizId) || "Untitled quiz" };
    const lessonId = item.lesson_activity_id ? lessonIdByActivityId.get(item.lesson_activity_id) : null;
    if (lessonId) return { key: `lesson:${lessonId}`, type: "LESSON" as const, sourceId: lessonId, title: lessonTitleById.get(lessonId) || "Untitled lesson" };
    return { key: `item:${item.id}`, type: "OTHER" as const, sourceId: item.id, title: "Unlinked assessment items" };
  }
  const reviewGroupMap = new Map<string, { key: string; type: "QUIZ" | "LESSON" | "OTHER"; sourceId: string; title: string; total: number; evidence: number; missingSkill: number; missingTarget: number }>();
  for (const item of filteredReviewCandidates) {
    const group = reviewGroupForItem(item);
    const current = reviewGroupMap.get(group.key) ?? { ...group, total: 0, evidence: 0, missingSkill: 0, missingTarget: 0 };
    current.total += 1;
    if (evidenceItemIds.has(item.id)) current.evidence += 1;
    if (!canonicalSkillMappedIds.has(item.id)) current.missingSkill += 1;
    if (!targetMappedIds.has(item.id)) current.missingTarget += 1;
    reviewGroupMap.set(group.key, current);
  }
  const reviewGroups = [...reviewGroupMap.values()].sort((a, b) => b.total - a.total || a.title.localeCompare(b.title));
  const selectedReviewGroup = reviewGroups.find((group) => group.key === reviewGroup) ?? null;
  const scopedReviewCandidates = selectedReviewGroup
    ? filteredReviewCandidates.filter((item) => reviewGroupForItem(item).key === selectedReviewGroup.key)
    : [];
  const reviewPageSize = 25;
  const reviewPageCount = Math.max(1, Math.ceil(scopedReviewCandidates.length / reviewPageSize));
  const reviewPage = Number.isFinite(requestedPage) ? Math.min(Math.max(1, requestedPage), reviewPageCount) : 1;
  const reviewStart = (reviewPage - 1) * reviewPageSize;
  const reviewItems = scopedReviewCandidates.slice(reviewStart, reviewStart + reviewPageSize);
  const detailQuizQuestionIds = reviewItems.map((item) => item.quiz_question_id).filter((id): id is string => Boolean(id));
  const detailActivityIds = reviewItems.map((item) => item.lesson_activity_id).filter((id): id is string => Boolean(id));
  const [{ data: reviewQuizQuestions }, { data: reviewActivities }] = await Promise.all([
    detailQuizQuestionIds.length
      ? admin.from("quiz_questions").select("id,quiz_id,question_number,question_type,question_text,description").in("id", [...new Set(detailQuizQuestionIds)])
      : Promise.resolve({ data: [] }),
    detailActivityIds.length
      ? admin.from("lesson_slide_activities").select("id,lesson_id,slide_number,activity_type,activity_data,raw_text").in("id", [...new Set(detailActivityIds)])
      : Promise.resolve({ data: [] }),
  ]);
  const previewByItemId = new Map(reviewItems.map((item) => {
    const quizQuestion = item.quiz_question_id ? (reviewQuizQuestions ?? []).find((row) => row.id === item.quiz_question_id) : null;
    const activity = item.lesson_activity_id ? (reviewActivities ?? []).find((row) => row.id === item.lesson_activity_id) : null;
    const prompt = quizQuestion
      ? usableSnapshot(quizQuestion.question_text) ?? usableSnapshot(quizQuestion.description) ?? usableSnapshot(item.prompt_snapshot) ?? "Untitled quiz question"
      : activity
        ? activityPreview(activity)
        : usableSnapshot(item.prompt_snapshot) ?? "Untitled assessment item";
    const context = quizQuestion
      ? `Question ${quizQuestion.question_number ?? item.source_item_key} · ${quizQuestion.question_type ?? "quiz"}`
      : activity
        ? `${activity.activity_type} · slide ${activity.slide_number}`
        : item.source_item_key;
    return [item.id, { prompt, context }] as const;
  }));

  return (
    <main className="space-y-5">
      <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-moss">Outcome-Based Education</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Skills and learning targets</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--br-text-muted)]">
              These labels power learner language profiles, question measurement, and course-outcome reports.
            </p>
          </div>
          <div className="rounded-xl bg-moss/10 px-4 py-3 text-sm font-semibold text-moss">
            {(targets ?? []).length} reusable targets
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-moss">Assessment readiness</p><h2 className="mt-1 text-lg font-semibold text-ink">Evidence mapping audit</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--br-text-muted)]">This is a creator checklist, not a score change. Historical attempts stay untouched; unmapped items simply do not contribute to that dimension.</p></div>
          <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-[var(--br-text-muted)]">{audit.total} active scored items checked</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AuditMetric label="Ready" value={Math.max(0, audit.total - new Set(assessmentItems.filter((item) => !canonicalSkillMappedIds.has(item.id) || !targetMappedIds.has(item.id) || !outcomeMappedIds.has(item.id)).map((item) => item.id)).size)} tone="good" icon={<CheckCircle2 className="size-4" />} />
          <AuditMetric label="Missing canonical skill" value={audit.noSkill} tone={audit.noSkill ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
          <AuditMetric label="Missing target" value={audit.noTarget} tone={audit.noTarget ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
          <AuditMetric label="Missing outcome" value={audit.noOutcome} tone={audit.noOutcome ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <AuditMetric label="With finalized evidence" value={evidenceAudit.total} tone="good" icon={<CheckCircle2 className="size-4" />} />
          <AuditMetric label="Evidence unmapped" value={evidenceAudit.unmapped} tone={evidenceAudit.unmapped ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
          <AuditMetric label="Evidence partial" value={evidenceAudit.partial} tone={evidenceAudit.partial ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <AuditMetric label="Migration pending" value={migrationAudit.pending} tone={migrationAudit.pending ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
          <AuditMetric label="Migration deferred" value={migrationAudit.deferred} tone={migrationAudit.deferred ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} />
          <AuditMetric label="Migration recorded" value={migrationAudit.migrated} tone="good" icon={<CheckCircle2 className="size-4" />} />
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-moss">Review queue</p>
            <h2 className="mt-1 text-lg font-semibold text-ink">Assessment items needing canonical mapping</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--br-text-muted)]">
              Review source groups instead of individual questions. Items with finalized evidence are marked inside each group, but every scored item must map to a published canonical target before it can affect profile scores.
            </p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{reviewCandidates.length} items need review</span>
        </div>
        <div className="mt-4 flex flex-col gap-3 border-y border-[var(--br-border)] py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            {(["ALL", "QUIZ", "LESSON"] as const).map((source) => {
              const count = source === "ALL"
                ? reviewCandidates.length
                : reviewCandidates.filter((item) => source === "QUIZ" ? item.source_type === "QUIZ_QUESTION" : item.source_type === "LESSON_ACTIVITY_QUESTION").length;
              const active = reviewSource === source;
              return <Link key={source} href={`/admin/obe?reviewPage=1&reviewSource=${source}`} className={`rounded-full border px-3 py-1.5 ${active ? "border-moss bg-moss text-on-dark" : "border-[var(--br-border)] bg-surface text-[var(--br-text-muted)] hover:border-moss hover:text-moss"}`}>{source === "ALL" ? "All sources" : source === "QUIZ" ? "Quiz" : "Lesson activity"} · {count}</Link>;
            })}
          </div>
          <span className="text-xs text-[var(--br-text-muted)]">{reviewGroup ? (scopedReviewCandidates.length ? `Showing ${reviewStart + 1}-${Math.min(reviewStart + reviewPageSize, scopedReviewCandidates.length)} of ${scopedReviewCandidates.length} items` : "No items in this group") : `${reviewGroups.length} quizzes or activities need review`}</span>
        </div>
        {!reviewGroup ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {reviewGroups.map((group) => (
              <div key={group.key} className="rounded-2xl border border-[var(--br-border)] bg-surface-muted p-4 transition hover:-translate-y-0.5 hover:border-moss hover:shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--br-text-muted)]">
                      <span className="rounded-full bg-moss/10 px-2 py-1 text-moss">{group.type === "QUIZ" ? "Quiz" : group.type === "LESSON" ? "Lesson activity" : "Assessment"}</span>
                      <span>{group.total} items · {group.evidence} with evidence</span>
                    </div>
                    <h3 className="mt-2 truncate text-sm font-semibold text-ink" title={group.title}>{group.title}</h3>
                  </div>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-sm font-bold text-moss">{group.total}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"><span className="block text-[10px] font-semibold uppercase tracking-wide text-amber-700">Canonical skill missing</span><strong className="mt-1 block text-base">{group.missingSkill}</strong></div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"><span className="block text-[10px] font-semibold uppercase tracking-wide text-amber-700">Target missing</span><strong className="mt-1 block text-base">{group.missingTarget}</strong></div>
                </div>
                <Link href={`/admin/obe?reviewPage=1&reviewSource=${reviewSource}&reviewGroup=${encodeURIComponent(group.key)}`} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-dark px-3 py-2.5 text-xs font-semibold text-on-dark transition hover:bg-moss">
                  Review items <ExternalLink size={13} />
                </Link>
              </div>
            ))}
            {!reviewGroups.length ? <p className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800 sm:col-span-2">No finalized evidence items need mapping review.</p> : null}
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-moss/20 bg-moss/5 px-3 py-2.5">
              <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-moss">Item review</p><p className="truncate text-sm font-semibold text-ink">{selectedReviewGroup?.title ?? "Selected source"}</p></div>
              <Link href={`/admin/obe?reviewPage=1&reviewSource=${reviewSource}`} className="text-xs font-semibold text-moss hover:underline">Back to sources</Link>
            </div>
            <div className="space-y-2">
              {reviewItems.map((item) => {
            const quizId = item.quiz_question_id ? quizIdByQuestionId.get(item.quiz_question_id) : null;
            const lessonId = item.lesson_activity_id ? lessonIdByActivityId.get(item.lesson_activity_id) : null;
            const href = quizId ? `/admin/quizzes/${quizId}/edit` : lessonId ? `/admin/lessons/${lessonId}/builder` : null;
            const missingSkill = !canonicalSkillMappedIds.has(item.id);
            const missingTarget = !targetMappedIds.has(item.id);
            const sourceId = item.source_type === "QUIZ_QUESTION" ? item.quiz_question_id : item.lesson_activity_id;
            const selectedTargetIds = targetMappingsByItem.get(item.id) ?? [];
            const migration = migrationByItemId.get(item.id);
            return (
              <div key={item.id} className="flex flex-col gap-3 rounded-xl border border-[var(--br-border)] bg-surface-muted p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 sm:flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">
                    <span>{item.source_type === "QUIZ_QUESTION" ? "Quiz" : "Lesson activity"}</span>
                    {missingSkill ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Canonical skill missing</span> : null}
                    {missingTarget ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Target missing</span> : null}
                    {migration?.decision_status === "DEFERRED" ? <span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-700">Deferred</span> : null}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink">{previewByItemId.get(item.id)?.prompt ?? "Untitled assessment item"}</p>
                  <p className="mt-1 text-[11px] text-[var(--br-text-muted)]">{previewByItemId.get(item.id)?.context ?? item.source_item_key} · Item {item.id}</p>
                </div>
                <div className="w-full shrink-0 sm:max-w-[520px]">
                  {sourceId ? <AssessmentMappingQuickForm item={{ sourceType: item.source_type as "QUIZ_QUESTION" | "LESSON_ACTIVITY_QUESTION", sourceId, sourceItemKey: item.source_item_key, promptSnapshot: previewByItemId.get(item.id)?.prompt ?? item.prompt_snapshot, maxPoints: Number(item.max_points ?? 1), analyticalWeight: Number(item.analytical_weight ?? 1), lessonOutcomeId: item.lesson_outcome_id }} targets={publishedTargets.map((target) => ({ id: target.id, label: target.label }))} selectedTargetIds={selectedTargetIds} /> : null}
                  {migration?.decision_status === "DEFERRED" ? <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-2.5 py-2 text-[11px] text-slate-700"><span className="min-w-0">Deferred: {migration.notes ?? "No reason recorded."}</span><ObeActionForm action={reopenAssessmentItemMapping} successMessage="Mapping reopened."><input type="hidden" name="assessmentItemId" value={item.id} /><button className="shrink-0 font-semibold text-moss hover:underline">Reopen</button></ObeActionForm></div> : <ObeActionForm action={deferAssessmentItemMapping} successMessage="Mapping deferred." className="mt-2 flex gap-2"><input type="hidden" name="assessmentItemId" value={item.id} /><input name="notes" required placeholder="Reason to defer" className="min-w-0 flex-1 rounded-lg border border-[var(--br-border)] bg-surface px-2.5 py-2 text-[11px] text-ink" /><button className="rounded-lg border border-slate-300 px-2.5 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">Defer</button></ObeActionForm>}
                  {href ? <Link href={href} className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-moss hover:underline">Open full editor <ExternalLink size={12} /></Link> : <span className="mt-2 block text-[11px] text-[var(--br-text-muted)]">Source editor unavailable</span>}
                </div>
              </div>
            );
              })}
              {!reviewItems.length ? <p className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">No finalized evidence items need mapping review.</p> : null}
            </div>
            {reviewPageCount > 1 ? <div className="mt-4 flex items-center justify-between border-t border-[var(--br-border)] pt-3 text-xs font-semibold"><span className="text-[var(--br-text-muted)]">Page {reviewPage} of {reviewPageCount}</span><div className="flex gap-2">{reviewPage > 1 ? <Link href={`/admin/obe?reviewPage=${reviewPage - 1}&reviewSource=${reviewSource}&reviewGroup=${encodeURIComponent(reviewGroup)}`} className="rounded-lg border border-[var(--br-border)] px-3 py-1.5 text-[var(--br-text-muted)] hover:border-moss hover:text-moss">Previous</Link> : null}{reviewPage < reviewPageCount ? <Link href={`/admin/obe?reviewPage=${reviewPage + 1}&reviewSource=${reviewSource}&reviewGroup=${encodeURIComponent(reviewGroup)}`} className="rounded-lg border border-[var(--br-border)] px-3 py-1.5 text-moss hover:border-moss hover:text-moss">Next</Link> : null}</div></div> : null}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_420px]">
        <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Target size={18} className="text-moss" />
            <h2 className="text-lg font-semibold text-ink">Skill taxonomy</h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {topSkills.map((skill) => {
              const children = visibleSkills.filter((child) => child.parent_id === skill.id);
              return (
                <div key={skill.id} className="rounded-xl border border-[var(--br-border)] bg-surface-muted p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-ink">{skill.name.toLocaleLowerCase() === "reading comprehension" ? "Reading" : skill.name}</h3>
                    <span className="rounded-full bg-surface px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">{skill.status}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {children.length ? children.map((child) => (
                      <span key={child.id} className="rounded-full border border-[var(--br-border)] bg-surface px-2.5 py-1 text-xs font-medium text-[var(--br-text-muted)]">
                        {child.name}
                      </span>
                    )) : (
                      <span className="text-xs text-[var(--br-text-muted)]">General skill only</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-moss">Canonical skills</p>
            <h2 className="mt-1 text-lg font-semibold text-ink">Six profile dimensions</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--br-text-muted)]">The learner profile uses a fixed skill set. Add targets and categories under these skills instead of creating new skill roots.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {topSkills.map((skill) => <span key={skill.id} className="rounded-full border border-[var(--br-border)] bg-surface-muted px-3 py-1.5 text-xs font-semibold text-ink">{skill.name.toLocaleLowerCase() === "reading comprehension" ? "Reading" : skill.name}</span>)}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Plus size={18} className="text-moss" />
              <h2 className="text-lg font-semibold text-ink">Add learning target</h2>
            </div>
            <ObeActionForm action={createLearningTarget} successMessage="Learning target saved." className="grid gap-3">
              <label className="text-sm font-medium text-[var(--br-text-muted)]">
                Target type
                <select name="targetType" defaultValue="VOCABULARY" className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2">
                  {targetTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-[var(--br-text-muted)]">
                Label
                <input name="label" placeholder="e.g. present perfect continuous" className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2" />
              </label>
              <label className="text-sm font-medium text-[var(--br-text-muted)]">
                Description <span className="font-normal">(optional)</span>
                <textarea name="description" rows={2} placeholder="What should a learner be able to do?" className="mt-1 w-full resize-y rounded-lg border border-[var(--br-border)] px-3 py-2" />
              </label>
              <button className="rounded-lg bg-moss px-4 py-2 text-sm font-semibold text-on-dark">Save target</button>
            </ObeActionForm>
          </section>

          {taxonomyReady ? <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
            <div className="mb-4"><p className="text-xs font-semibold uppercase tracking-wide text-moss">Canonical taxonomy</p><h2 className="mt-1 text-lg font-semibold text-ink">Classify a learning target</h2><p className="mt-1 text-xs leading-5 text-[var(--br-text-muted)]">The primary skill is required. Categories and tags are optional facets.</p></div>
            <div className="mb-4 grid gap-2 sm:grid-cols-3"><AuditMetric label="Skill mapped" value={canonicalSkillTargetIds.size} tone="good" icon={<CheckCircle2 className="size-4" />} /><AuditMetric label="Needs skill" value={Math.max(0, activeTargets.length - canonicalSkillTargetIds.size)} tone={activeTargets.length - canonicalSkillTargetIds.size ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} /><AuditMetric label="Needs category" value={Math.max(0, activeTargets.length - canonicalCategoryTargetIds.size)} tone={activeTargets.length - canonicalCategoryTargetIds.size ? "warn" : "good"} icon={<AlertTriangle className="size-4" />} /></div>
            <LearningTargetClassificationForm
              targets={activeTargets.map((target) => ({ id: target.id, label: target.label }))}
              skills={topSkills.map((skill) => ({ id: skill.id, name: skill.name }))}
              categories={visibleTaxonomyNodes.map((node) => ({ id: node.id, skill_id: node.skill_id, name: node.name }))}
              tags={taxonomyTags.map((tag) => ({ id: tag.id, facet: tag.facet, label: tag.label }))}
              skillMappings={canonicalSkillsResult.data ?? []}
              categoryMappings={canonicalCategoriesResult.data ?? []}
              tagMappings={canonicalTagsResult.data ?? []}
            />
          </section> : <section className="rounded-2xl border border-dashed border-[var(--br-border)] bg-surface-muted p-5"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">Canonical taxonomy</p><p className="mt-2 text-sm leading-6 text-[var(--br-text-muted)]">Apply the language-profile taxonomy migration to enable category, tag, and target classification tools.</p></section>}

          {taxonomyReady ? <div className="grid gap-5 sm:grid-cols-2">
            <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm"><h2 className="text-lg font-semibold text-ink">Add category</h2><ObeActionForm action={createLearningTaxonomyCategory} successMessage="Category saved." className="mt-3 grid gap-3"><select name="skillId" required className="rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm"><option value="">Skill</option>{topSkills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select><input name="name" required placeholder="Category name" className="rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" /><input name="slug" placeholder="slug (optional)" className="rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" /><button className="rounded-lg bg-moss px-4 py-2 text-sm font-semibold text-on-dark">Save category</button></ObeActionForm></section>
            <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm"><h2 className="text-lg font-semibold text-ink">Add tag</h2><ObeActionForm action={createLearningTaxonomyTag} successMessage="Tag saved." className="mt-3 grid gap-3"><input name="facet" required placeholder="Facet e.g. evidence-mode" className="rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" /><input name="label" required placeholder="Tag label" className="rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" /><input name="slug" placeholder="slug (optional)" className="rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" /><button className="rounded-lg bg-moss px-4 py-2 text-sm font-semibold text-on-dark">Save tag</button></ObeActionForm></section>
          </div> : null}
        </aside>
      </div>
      <LearningTargetCatalog targets={targets.map((target) => ({
        id: target.id,
        label: target.label,
        target_type: target.target_type,
        description: target.description,
        status: target.status,
        review_state: target.review_state,
        skillMapped: canonicalSkillTargetIds.has(target.id),
        categoryMapped: canonicalCategoryTargetIds.has(target.id),
      }))} />
    </main>
  );
}

function AuditMetric({ label, value, tone, icon }: { label: string; value: number; tone: "good" | "warn"; icon: React.ReactNode }) {
  return <div className={`flex items-center justify-between rounded-xl border px-3 py-3 ${tone === "warn" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}><span className="flex items-center gap-2 text-xs font-semibold">{icon}{label}</span><strong className="text-lg">{value}</strong></div>;
}
