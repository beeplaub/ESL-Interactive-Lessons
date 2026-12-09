"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Target, X } from "lucide-react";
import { createLearningTarget, saveAssessmentItemMetadata } from "@/app/admin/obe/actions";
import { ObeActionForm } from "@/components/ObeActionForm";
import type { Json } from "@/types/database.types";

type Descriptor = { key: string; prompt: string; suggestedPoints: number };

type Metadata = {
  id: string;
  lesson_activity_id: string | null;
  source_item_key: string;
  lesson_outcome_id: string | null;
  max_points: number;
  analytical_weight: number;
};

type Skill = { id: string; parent_id: string | null; name: string; slug: string };
type Target = { id: string; target_type: string; label: string; review_state?: string };
type Category = { id: string; skill_id: string; name: string; slug: string; status: string };
type TargetSkillMapping = { learning_target_id: string; skill_id: string; is_primary: boolean };
type TargetCategoryMapping = { learning_target_id: string; taxonomy_node_id: string };
type Action = { id: string; slug: string; name: string; definition: string; evidence_mode: string; status: string; review_state: string };
type ActionSkillMapping = { action_id: string; skill_id: string };
type TargetActionMapping = { assessment_item_id: string; learning_target_id: string; action_id: string; scope_key: string; scope_text: string | null; mapping_status: string };

export function LessonAssessmentMetadataEditor({
  activity,
  lessonOutcomes,
  skills,
  targets,
  targetSkillMappings,
  targetCategoryMappings,
  categories,
  actions,
  actionSkillMappings,
  metadata,
  metadataTargets,
  metadataTargetActions,
}: {
  activity: { id: string; activity_type: string; activity_data: Json | null };
  lessonOutcomes: Array<{ id: string; code: string; outcome: string; status: string }>;
  skills: Skill[];
  targets: Target[];
  targetSkillMappings: TargetSkillMapping[];
  targetCategoryMappings: TargetCategoryMapping[];
  categories: Category[];
  actions: Action[];
  actionSkillMappings: ActionSkillMapping[];
  metadata: Metadata[];
  metadataTargets: Array<{ assessment_item_id: string; learning_target_id: string }>;
  metadataTargetActions: TargetActionMapping[];
}) {
  const descriptors = descriptorsFromActivity(activity.activity_data, activity.activity_type);

  return (
    <section className="mt-3 rounded-xl border border-[var(--br-chart-primary)]/20 bg-[var(--br-surface-muted)] p-3">
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]"><Target size={16} /></span>
        <div>
          <h4 className="text-sm font-extrabold">Outcome and scoring map</h4>
          <p className="text-xs text-[var(--br-text-muted)]">Connect each question to a measurable target and action.</p>
        </div>
      </div>
      {!descriptors.length ? (
        <div className="mt-3 rounded-lg border border-dashed border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-4 text-center">
          <p className="text-sm font-bold text-ink">No question items yet</p>
          <p className="mt-1 text-xs text-[var(--br-text-muted)]">Add a question or performance item to this activity first. The mapping controls will appear here afterward.</p>
        </div>
      ) : (
        <div className="mt-3 grid gap-3">
          {descriptors.map((descriptor, index) => {
            const saved = metadata.find((item) => item.lesson_activity_id === activity.id && item.source_item_key === descriptor.key);
            const savedMappings = saved ? metadataTargetActions.filter((item) => item.assessment_item_id === saved.id) : [];
            const legacyTargetIds = saved ? metadataTargets.filter((item) => item.assessment_item_id === saved.id).map((item) => item.learning_target_id) : [];
            return (
              <QuestionMappingForm
                key={descriptor.key}
                activity={activity}
                descriptor={descriptor}
                index={index}
                saved={saved}
                savedMappings={savedMappings}
                legacyTargetIds={legacyTargetIds}
                lessonOutcomes={lessonOutcomes}
                skills={skills}
                targets={targets}
                targetSkillMappings={targetSkillMappings}
                targetCategoryMappings={targetCategoryMappings}
                categories={categories}
                actions={actions}
                actionSkillMappings={actionSkillMappings}
              />
            );
          })}
        </div>
      )}
      <NewLearningTarget />
    </section>
  );
}

function QuestionMappingForm({
  activity,
  descriptor,
  index,
  saved,
  savedMappings,
  legacyTargetIds,
  lessonOutcomes,
  skills,
  targets,
  targetSkillMappings,
  targetCategoryMappings,
  categories,
  actions,
  actionSkillMappings,
}: {
  activity: { id: string; activity_type: string; activity_data: Json | null };
  descriptor: Descriptor;
  index: number;
  saved?: Metadata;
  savedMappings: TargetActionMapping[];
  legacyTargetIds: string[];
  lessonOutcomes: Array<{ id: string; code: string; outcome: string; status: string }>;
  skills: Skill[];
  targets: Target[];
  targetSkillMappings: TargetSkillMapping[];
  targetCategoryMappings: TargetCategoryMapping[];
  categories: Category[];
  actions: Action[];
  actionSkillMappings: ActionSkillMapping[];
}) {
  const initialMappings = savedMappings.length
    ? savedMappings.map((mapping) => ({ targetId: mapping.learning_target_id, actionId: mapping.action_id, scopeText: mapping.scope_text ?? "" }))
    : [];
  const [mappings, setMappings] = useState(initialMappings);
  const [skillId, setSkillId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [actionId, setActionId] = useState("");
  const [scopeText, setScopeText] = useState("");

  const primarySkillByTarget = useMemo(() => new Map(targetSkillMappings.filter((mapping) => mapping.is_primary).map((mapping) => [mapping.learning_target_id, mapping.skill_id])), [targetSkillMappings]);
  const categoriesForSkill = categories.filter((category) => category.skill_id === skillId && category.status === "ACTIVE");
  const targetsForSelection = targets.filter((target) => {
    if (target.review_state && target.review_state !== "PUBLISHED") return false;
    if (skillId && primarySkillByTarget.get(target.id) !== skillId) return false;
    if (categoryId && !targetCategoryMappings.some((mapping) => mapping.learning_target_id === target.id && mapping.taxonomy_node_id === categoryId)) return false;
    return true;
  });
  const actionsForSkill = actions.filter((action) => {
    if (action.status !== "ACTIVE" || action.review_state !== "PUBLISHED") return false;
    return !skillId || actionSkillMappings.some((mapping) => mapping.action_id === action.id && mapping.skill_id === skillId);
  });
  const targetLabel = (id: string) => targets.find((target) => target.id === id)?.label ?? "Unknown target";
  const actionLabel = (id: string) => actions.find((action) => action.id === id)?.name ?? "Unknown action";

  function addMapping() {
    if (!targetId || !actionId) return;
    if (mappings.some((mapping) => mapping.targetId === targetId && mapping.actionId === actionId && mapping.scopeText.trim().toLowerCase() === scopeText.trim().toLowerCase())) return;
    setMappings((current) => [...current, { targetId, actionId, scopeText: scopeText.trim() }]);
    setTargetId("");
    setActionId("");
    setScopeText("");
  }

  function removeMapping(indexToRemove: number) {
    setMappings((current) => current.filter((_, index) => index !== indexToRemove));
  }

  return (
    <ObeActionForm
      action={saveAssessmentItemMetadata}
      successMessage={`Question ${index + 1} mapping saved.`}
      className="grid gap-3 rounded-xl border border-[var(--br-border)] bg-surface p-3"
    >
      <input type="hidden" name="sourceType" value="LESSON_ACTIVITY_QUESTION" />
      <input type="hidden" name="sourceId" value={activity.id} />
      <input type="hidden" name="sourceItemKey" value={descriptor.key} />
      <input type="hidden" name="promptSnapshot" value={descriptor.prompt} />
      <input type="hidden" name="targetActionMappings" value={JSON.stringify(mappings)} />
      {mappings.map((mapping) => <input key={`${mapping.targetId}-${mapping.actionId}-${mapping.scopeText}`} type="hidden" name="targetIds" value={mapping.targetId} />)}
      <p className="text-sm font-bold">Q{index + 1}. {descriptor.prompt || activity.activity_type.replaceAll("_", " ")}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs font-bold text-[var(--br-text-muted)]">Lesson outcome<select name="lessonOutcomeId" defaultValue={saved?.lesson_outcome_id ?? ""} className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm font-normal text-[var(--br-text-muted)]"><option value="">Not mapped</option>{lessonOutcomes.filter((outcome) => outcome.status === "ACTIVE").map((outcome) => <option key={outcome.id} value={outcome.id}>{outcome.code} · {outcome.outcome}</option>)}</select></label>
        <label className="text-xs font-bold text-[var(--br-text-muted)]">Maximum points<input name="maxPoints" type="number" min="0.01" step="0.01" defaultValue={saved?.max_points ?? descriptor.suggestedPoints} className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm font-normal text-[var(--br-text-muted)]" /></label>
        <label className="text-xs font-bold text-[var(--br-text-muted)]">Analytical weight<input name="analyticalWeight" type="number" min="0.01" step="0.01" defaultValue={saved?.analytical_weight ?? 1} className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm font-normal text-[var(--br-text-muted)]" /></label>
      </div>

      <fieldset className="rounded-lg border border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-3">
        <legend className="px-1 text-xs font-bold text-[var(--br-text-muted)]">Target and action mapping</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs font-bold text-[var(--br-text-muted)]">Skill<select value={skillId} onChange={(event) => { setSkillId(event.target.value); setCategoryId(""); setTargetId(""); setActionId(""); }} className="mt-1 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-sm font-normal"><option value="">Choose skill</option>{skills.filter((skill) => !skill.parent_id).map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
          <label className="text-xs font-bold text-[var(--br-text-muted)]">Category<select value={categoryId} onChange={(event) => { setCategoryId(event.target.value); setTargetId(""); }} disabled={!skillId} className="mt-1 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-sm font-normal disabled:opacity-50"><option value="">All categories</option>{categoriesForSkill.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label className="text-xs font-bold text-[var(--br-text-muted)]">Learning target<select value={targetId} onChange={(event) => setTargetId(event.target.value)} disabled={!skillId || !targets.length} className="mt-1 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-sm font-normal disabled:opacity-50"><option value="">Choose target</option>{targetsForSelection.map((target) => <option key={target.id} value={target.id}>{target.label}</option>)}</select></label>
          <label className="text-xs font-bold text-[var(--br-text-muted)]">Action<select value={actionId} onChange={(event) => setActionId(event.target.value)} disabled={!skillId || !actions.length} className="mt-1 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-sm font-normal disabled:opacity-50"><option value="">Choose action</option>{actionsForSkill.map((action) => <option key={action.id} value={action.id}>{action.name} · {action.evidence_mode}</option>)}</select></label>
          <label className="text-xs font-bold text-[var(--br-text-muted)] sm:col-span-2">Optional scope or content tag<input value={scopeText} onChange={(event) => setScopeText(event.target.value)} placeholder="e.g. /t/ or word-initial" className="mt-1 w-full rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-sm font-normal" /></label>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" onClick={addMapping} disabled={!targetId || !actionId} className="rounded-lg border border-[var(--br-chart-primary)] px-3 py-2 text-xs font-bold text-[var(--br-chart-primary)] disabled:opacity-40">Add target + action</button>
          <span className="text-[11px] text-[var(--br-text-muted)]">{!skillId ? "Select a skill first." : !targets.length ? "No published learning targets are available yet." : !actions.length ? "The action catalog is not available yet." : "The selected skill filters both lists."}</span>
        </div>
        {legacyTargetIds.length && !savedMappings.length ? <p className="mt-2 text-[11px] text-[var(--br-danger)]">This question has an older target-only mapping. Add an action before saving the new mapping.</p> : null}
        {mappings.length ? (
          <div className="mt-3 grid gap-2">
            {mappings.map((mapping, mappingIndex) => <div key={`${mapping.targetId}-${mapping.actionId}-${mapping.scopeText}`} className="flex items-start justify-between gap-2 rounded-lg border border-[var(--br-border)] bg-surface px-3 py-2 text-xs"><span><strong>{targetLabel(mapping.targetId)}</strong><span className="mx-1 text-[var(--br-text-muted)]">+</span><strong>{actionLabel(mapping.actionId)}</strong>{mapping.scopeText ? <span className="ml-2 text-[var(--br-text-muted)]">({mapping.scopeText})</span> : null}</span><button type="button" onClick={() => removeMapping(mappingIndex)} className="shrink-0 rounded p-1 text-[var(--br-text-muted)] hover:bg-black/5" aria-label="Remove target action mapping"><X size={13} /></button></div>)}
          </div>
        ) : <p className="mt-3 text-xs text-[var(--br-text-muted)]">No target-action mapping added for this question yet.</p>}
      </fieldset>
      <button className="w-fit rounded-lg bg-[var(--br-chart-primary)] px-3 py-2 text-xs font-bold text-on-dark">Save question mapping</button>
    </ObeActionForm>
  );
}

function NewLearningTarget() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[var(--br-chart-primary)]"><Plus size={13} /> New learning target</button>;
  }
  return (
    <form
      className="mt-3 grid gap-2 rounded-lg border border-dashed border-[var(--br-chart-primary)]/30 p-2 sm:grid-cols-[170px_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        startTransition(async () => {
          const result = await createLearningTarget(new FormData(form));
          setMessage(result.success ? "Target created." : result.error ?? "Could not create target.");
          if (result.success) {
            form.reset();
            router.refresh();
          }
        });
      }}
    >
      <select name="targetType" className="rounded-lg border border-[var(--br-border)] px-2 py-2 text-sm"><option value="VOCABULARY">Vocabulary</option><option value="IDIOM">Idiom</option><option value="GRAMMAR">Grammar</option><option value="FUNCTIONAL_LANGUAGE">Functional language</option><option value="PRONUNCIATION">Pronunciation</option><option value="OTHER">Other</option></select>
      <input name="label" required placeholder="e.g. present perfect continuous" className="min-w-0 rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm" />
      <button disabled={pending} className="rounded-lg bg-dark px-3 py-2 text-xs font-bold text-on-dark">{pending ? "Adding..." : "Add"}</button>
      {message ? <p className="text-xs text-[var(--br-text-muted)] sm:col-span-3">{message}</p> : null}
    </form>
  );
}

function descriptorsFromActivity(value: Json | null, activityType: string): Descriptor[] {
  const data = record(value);
  const source = Array.isArray(data.questions) ? data.questions : Array.isArray(data.items) ? data.items : [];
  if (source.length) {
    return source.map((item, index) => {
      const row = record(item as Json);
      const answer = row.answer ?? row.answers ?? row.correct_answer;
      const suggestedPoints = Array.isArray(answer) ? Math.max(1, answer.length) : 1;
      return {
        key: String(row.id ?? row.question_number ?? index + 1),
        prompt: String(row.question_text ?? row.text ?? row.statement ?? row.sentence ?? data.prompt ?? ""),
        suggestedPoints,
      };
    });
  }
  return [];
}

function record(value: Json | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
