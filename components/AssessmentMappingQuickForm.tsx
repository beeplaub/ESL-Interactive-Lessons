"use client";

import { useState } from "react";
import { Check, Search, X } from "lucide-react";
import { saveAssessmentItemMetadata } from "@/app/admin/obe/actions";
import { ObeActionForm } from "@/components/ObeActionForm";

type Target = { id: string; label: string };

export function AssessmentMappingQuickForm({
  item,
  targets,
  selectedTargetIds,
}: {
  item: {
    sourceType: "QUIZ_QUESTION" | "LESSON_ACTIVITY_QUESTION";
    sourceId: string;
    sourceItemKey: string;
    promptSnapshot: string | null;
    maxPoints: number;
    analyticalWeight: number;
    lessonOutcomeId: string | null;
  };
  targets: Target[];
  selectedTargetIds: string[];
}) {
  const [selectedIds, setSelectedIds] = useState(selectedTargetIds);
  const [targetQuery, setTargetQuery] = useState("");
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const normalizedQuery = targetQuery.trim().toLocaleLowerCase();
  const selectedTargets = targets.filter((target) => selectedIds.includes(target.id));
  const matchingTargets = targets
    .filter((target) => !normalizedQuery || target.label.toLocaleLowerCase().includes(normalizedQuery))
    .slice(0, 12);

  function toggleTarget(targetId: string) {
    setSelectedIds((current) => current.includes(targetId) ? current.filter((id) => id !== targetId) : [...current, targetId]);
  }

  return (
    <ObeActionForm action={saveAssessmentItemMetadata} successMessage="Assessment mapping saved." className="grid gap-2 border-t border-[var(--br-border)] pt-3">
      <input type="hidden" name="sourceType" value={item.sourceType} />
      <input type="hidden" name="sourceId" value={item.sourceId} />
      <input type="hidden" name="adminReview" value="true" />
      <input type="hidden" name="sourceItemKey" value={item.sourceItemKey} />
      <input type="hidden" name="promptSnapshot" value={item.promptSnapshot ?? ""} />
      <input type="hidden" name="lessonOutcomeId" value={item.lessonOutcomeId ?? ""} />
      <input type="hidden" name="maxPoints" value={item.maxPoints} />
      <input type="hidden" name="analyticalWeight" value={item.analyticalWeight} />
      <div className="text-xs font-semibold text-[var(--br-text-muted)]">
          <span>Learning target(s)</span>
          {selectedIds.length ? selectedIds.map((targetId) => <input key={targetId} type="hidden" name="targetIds" value={targetId} />) : <input type="hidden" name="targetIds" value="" required />}
          <div className="mt-1 rounded-xl border border-[var(--br-border)] bg-surface p-2">
            <div className="flex flex-wrap gap-1.5">
              {selectedTargets.map((target) => <span key={target.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-moss/10 px-2 py-1 text-[10px] font-semibold text-moss"><span className="truncate">{target.label}</span><button type="button" onClick={() => toggleTarget(target.id)} className="rounded-full p-0.5 hover:bg-moss/20" aria-label={`Remove ${target.label}`}><X className="size-3" /></button></span>)}
              {!selectedTargets.length ? <span className="px-1 py-1 text-[10px] font-normal text-[var(--br-text-muted)]">No targets selected</span> : null}
            </div>
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--br-text-muted)]" />
              <input value={targetQuery} onFocus={() => setTargetPickerOpen(true)} onChange={(event) => { setTargetQuery(event.target.value); setTargetPickerOpen(true); }} placeholder="Search the catalog" className="w-full rounded-lg border border-[var(--br-border)] bg-surface-muted py-2 pl-8 pr-2 text-[11px] font-normal text-ink outline-none focus:border-moss" />
            </div>
            {targetPickerOpen ? <div className="mt-2 max-h-44 overflow-y-auto rounded-lg border border-[var(--br-border)] bg-surface-muted p-1">
              {matchingTargets.map((target) => { const checked = selectedIds.includes(target.id); return <button key={target.id} type="button" onClick={() => toggleTarget(target.id)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[11px] font-normal text-ink hover:bg-surface"><span className={`grid size-4 shrink-0 place-items-center rounded border ${checked ? "border-moss bg-moss text-on-dark" : "border-[var(--br-border)] bg-surface"}`}>{checked ? <Check className="size-3" /> : null}</span><span className="truncate">{target.label}</span></button>; })}
              {!matchingTargets.length ? <p className="px-2 py-2 text-[11px] font-normal text-[var(--br-text-muted)]">No targets match.</p> : null}
              {targets.filter((target) => !normalizedQuery || target.label.toLocaleLowerCase().includes(normalizedQuery)).length > matchingTargets.length ? <p className="px-2 py-1.5 text-[10px] font-normal text-[var(--br-text-muted)]">Showing 12 matches. Refine the search.</p> : null}
            </div> : null}
            <button type="button" onClick={() => setTargetPickerOpen((current) => !current)} className="mt-2 text-[10px] font-semibold text-moss hover:underline">{targetPickerOpen ? "Close target search" : "Add or change targets"}</button>
          </div>
      </div>
      <p className="text-[10px] text-[var(--br-text-muted)]">Search and select one or more published canonical targets. Their canonical skill and category are derived from the target catalog.</p>
      <button className="w-fit rounded-lg bg-moss px-3 py-2 text-xs font-semibold text-on-dark">Save mapping</button>
    </ObeActionForm>
  );
}
