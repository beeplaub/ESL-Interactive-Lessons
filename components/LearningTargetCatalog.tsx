"use client";

import { useState } from "react";
import { Archive, CheckCircle2, Pencil, RotateCcw, Search } from "lucide-react";
import { setLearningTargetReviewState, updateLearningTarget } from "@/app/admin/obe/actions";
import { ObeActionForm } from "@/components/ObeActionForm";

type Target = {
  id: string;
  label: string;
  target_type: string;
  description: string | null;
  review_state: string;
  status: string;
  skillMapped: boolean;
  categoryMapped: boolean;
};

const targetTypes = ["VOCABULARY", "IDIOM", "GRAMMAR", "FUNCTIONAL_LANGUAGE", "PRONUNCIATION", "OTHER"];

export function LearningTargetCatalog({ targets }: { targets: Target[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"ALL" | "ACTIVE" | "ARCHIVED">("ACTIVE");
  const [reviewState, setReviewState] = useState<"ALL" | "DRAFT" | "REVIEWED" | "PUBLISHED">("ALL");
  const [type, setType] = useState("ALL");
  const [selectedId, setSelectedId] = useState(targets.find((target) => target.status === "ACTIVE")?.id ?? targets[0]?.id ?? "");

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filteredTargets = targets.filter((target) => {
    const matchesStatus = status === "ALL" || target.status === status;
    const matchesReviewState = reviewState === "ALL" || target.review_state === reviewState;
    const matchesType = type === "ALL" || target.target_type === type;
    const haystack = `${target.label} ${target.description ?? ""}`.toLocaleLowerCase();
    return matchesStatus && matchesReviewState && matchesType && (!normalizedQuery || haystack.includes(normalizedQuery));
  });
  const selected = targets.find((target) => target.id === selectedId) ?? filteredTargets[0] ?? null;
  const visibleTargets = filteredTargets.slice(0, 40);

  function selectStatus(nextStatus: "ALL" | "ACTIVE" | "ARCHIVED") {
    setStatus(nextStatus);
    const next = targets.find((target) => (nextStatus === "ALL" || target.status === nextStatus));
    if (next) setSelectedId(next.id);
  }

  function selectReviewState(nextState: "ALL" | "DRAFT" | "REVIEWED" | "PUBLISHED") {
    setReviewState(nextState);
    const next = targets.find((target) => nextState === "ALL" || target.review_state === nextState);
    if (next) setSelectedId(next.id);
  }

  return (
    <section className="rounded-2xl border border-[var(--br-border)] bg-surface p-5 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-moss">Canonical catalog</p>
          <h2 className="mt-1 text-lg font-semibold text-ink">Learning targets</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[var(--br-text-muted)]">Maintain reusable targets here. Archive instead of deleting so existing evidence and mappings remain auditable.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 rounded-xl bg-moss/10 px-3 py-2 text-xs font-semibold text-moss">
          <CheckCircle2 className="size-4" /> {targets.filter((target) => target.status === "ACTIVE").length} active targets
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="min-w-0">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--br-text-muted)]" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search targets" className="w-full rounded-xl border border-[var(--br-border)] bg-surface-muted py-2.5 pl-9 pr-3 text-sm text-ink outline-none focus:border-moss" />
            </label>
            <select value={type} onChange={(event) => setType(event.target.value)} className="rounded-xl border border-[var(--br-border)] bg-surface-muted px-3 py-2.5 text-xs font-semibold text-ink outline-none focus:border-moss">
              <option value="ALL">All types</option>
              {targetTypes.map((targetType) => <option key={targetType} value={targetType}>{targetType.replaceAll("_", " ")}</option>)}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["ACTIVE", "ARCHIVED", "ALL"] as const).map((nextStatus) => <button key={nextStatus} type="button" onClick={() => selectStatus(nextStatus)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${status === nextStatus ? "border-moss bg-moss text-on-dark" : "border-[var(--br-border)] text-[var(--br-text-muted)] hover:border-moss hover:text-moss"}`}>{nextStatus === "ALL" ? "All" : nextStatus === "ACTIVE" ? "Active" : "Archived"}</button>)}
            <span className="self-center text-xs text-[var(--br-text-muted)]">{filteredTargets.length} matching</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {(["ALL", "DRAFT", "REVIEWED", "PUBLISHED"] as const).map((nextState) => <button key={nextState} type="button" onClick={() => selectReviewState(nextState)} className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide transition ${reviewState === nextState ? "border-moss bg-moss/10 text-moss" : "border-[var(--br-border)] text-[var(--br-text-muted)] hover:border-moss hover:text-moss"}`}>{nextState === "ALL" ? "All review states" : nextState}</button>)}
          </div>
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {visibleTargets.map((target) => <button key={target.id} type="button" onClick={() => setSelectedId(target.id)} className={`w-full rounded-xl border p-3 text-left transition ${selected?.id === target.id ? "border-moss bg-moss/5 shadow-sm" : "border-[var(--br-border)] bg-surface-muted hover:border-moss/50"}`}>
              <div className="flex items-start justify-between gap-3"><span className="min-w-0 truncate text-sm font-semibold text-ink">{target.label}</span><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${target.review_state === "PUBLISHED" ? "bg-emerald-50 text-emerald-700" : target.review_state === "REVIEWED" ? "bg-sky-50 text-sky-700" : "bg-amber-50 text-amber-800"}`}>{target.review_state}</span></div>
              <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--br-text-muted)]"><span>{target.target_type.replaceAll("_", " ")}</span><span>{target.skillMapped ? "Skill mapped" : "Needs skill"}</span><span>{target.categoryMapped ? "Category mapped" : "Needs category"}</span></div>
            </button>)}
            {!visibleTargets.length ? <p className="rounded-xl bg-surface-muted p-4 text-sm text-[var(--br-text-muted)]">No targets match this view.</p> : null}
            {filteredTargets.length > visibleTargets.length ? <p className="px-1 text-xs text-[var(--br-text-muted)]">Showing the first 40 results. Search to narrow the catalog.</p> : null}
          </div>
        </div>

        {selected ? <div className="rounded-2xl border border-[var(--br-border)] bg-surface-muted p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-moss"><Pencil className="size-3.5" /> Edit target</p><h3 className="mt-1 text-base font-semibold text-ink">{selected.label}</h3></div><div className="flex flex-wrap justify-end gap-2"><span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">{selected.status}</span><span className="rounded-full bg-moss/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-moss">{selected.review_state}</span></div></div>
          <ObeActionForm key={selected.id} action={updateLearningTarget} successMessage="Target updated." className="mt-4 grid gap-3">
            <input type="hidden" name="targetId" value={selected.id} />
            <input type="hidden" name="status" value={selected.status} />
            <label className="text-xs font-semibold text-[var(--br-text-muted)]">Label<input name="label" required defaultValue={selected.label} className="mt-1 w-full rounded-xl border border-[var(--br-border)] bg-surface px-3 py-2.5 text-sm text-ink" /></label>
            <label className="text-xs font-semibold text-[var(--br-text-muted)]">Type<select name="targetType" defaultValue={selected.target_type} className="mt-1 w-full rounded-xl border border-[var(--br-border)] bg-surface px-3 py-2.5 text-sm text-ink">{targetTypes.map((targetType) => <option key={targetType} value={targetType}>{targetType.replaceAll("_", " ")}</option>)}</select></label>
            <label className="text-xs font-semibold text-[var(--br-text-muted)]">Description<span className="mt-1 block text-[10px] font-normal">Optional author-facing context</span><textarea name="description" defaultValue={selected.description ?? ""} rows={3} className="mt-1 w-full resize-y rounded-xl border border-[var(--br-border)] bg-surface px-3 py-2.5 text-sm text-ink" /></label>
            <button className="rounded-xl bg-dark px-4 py-2.5 text-sm font-semibold text-on-dark hover:bg-moss">Save changes</button>
          </ObeActionForm>
          {selected.status === "ACTIVE" && selected.review_state === "PUBLISHED" ? <div className="mt-4 border-t border-[var(--br-border)] pt-4">
            <ObeActionForm action={setLearningTargetReviewState} successMessage="Target returned to draft." confirmMessage="This removes the target from new activity mapping and profile calculations until it is reviewed and published again." confirmTitle="Return target to draft?" confirmActionLabel="Return to draft" className="flex items-center justify-between gap-3">
              <input type="hidden" name="targetId" value={selected.id} /><input type="hidden" name="reviewState" value="DRAFT" />
              <p className="text-xs leading-5 text-[var(--br-text-muted)]">Published target is locked. Return it to draft before changing its meaning.</p>
              <button className="inline-flex shrink-0 rounded-xl border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-50">Return to draft</button>
            </ObeActionForm>
          </div> : null}
          <div className="mt-4 border-t border-[var(--br-border)] pt-4">
            <ObeActionForm action={updateLearningTarget} successMessage={selected.status === "ACTIVE" ? "Target archived." : "Target restored."} confirmMessage={selected.status === "ACTIVE" ? "This target will stop contributing to new profile calculations, but its existing mappings and history will remain available." : "This target will become available for classification and profile calculations again."} confirmTitle={selected.status === "ACTIVE" ? "Archive learning target?" : "Restore learning target?"} confirmIsSoftDelete={selected.status === "ACTIVE"} confirmActionLabel={selected.status === "ACTIVE" ? "Archive target" : "Restore target"} className="flex items-center justify-between gap-3">
              <input type="hidden" name="targetId" value={selected.id} /><input type="hidden" name="label" value={selected.label} /><input type="hidden" name="targetType" value={selected.target_type} /><input type="hidden" name="description" value={selected.description ?? ""} /><input type="hidden" name="status" value={selected.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE"} />
              <p className="text-xs leading-5 text-[var(--br-text-muted)]">{selected.status === "ACTIVE" ? "Hide this target from new profile calculations without deleting its history." : "Make this target available again for classification and profile calculations."}</p>
              <button className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${selected.status === "ACTIVE" ? "border-amber-200 text-amber-800 hover:bg-amber-50" : "border-moss/30 text-moss hover:bg-moss/10"}`}>{selected.status === "ACTIVE" ? <Archive className="size-3.5" /> : <RotateCcw className="size-3.5" />}{selected.status === "ACTIVE" ? "Archive" : "Restore"}</button>
            </ObeActionForm>
          </div>
          {selected.status === "ACTIVE" && selected.review_state !== "PUBLISHED" ? <div className="mt-4 border-t border-[var(--br-border)] pt-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-ink">Review workflow</p>
                <p className="mt-1 text-xs leading-5 text-[var(--br-text-muted)]">A target needs a learner-facing description and primary skill before it can enter review or affect mapping and profile scoring.</p>
              </div>
              <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-800">Not published</span>
            </div>
            <ObeActionForm action={setLearningTargetReviewState} successMessage={selected.review_state === "DRAFT" ? "Target sent for review." : "Target published."} confirmMessage={selected.review_state === "REVIEWED" ? "Publishing makes this target eligible for activity mapping and learner profile calculations." : undefined} confirmTitle={selected.review_state === "REVIEWED" ? "Publish learning target?" : undefined} confirmActionLabel={selected.review_state === "REVIEWED" ? "Publish target" : undefined} className="mt-3 flex items-center justify-between gap-3">
              <input type="hidden" name="targetId" value={selected.id} />
              <input type="hidden" name="reviewState" value={selected.review_state === "DRAFT" ? "REVIEWED" : "PUBLISHED"} />
              <span className="text-xs text-[var(--br-text-muted)]">Next step: <strong className="text-ink">{selected.review_state === "DRAFT" ? "Reviewed" : "Published"}</strong></span>
              <button className="rounded-xl bg-dark px-3 py-2 text-xs font-semibold text-on-dark hover:bg-moss">{selected.review_state === "DRAFT" ? "Mark reviewed" : "Publish target"}</button>
            </ObeActionForm>
          </div> : null}
        </div> : <div className="grid min-h-[260px] place-items-center rounded-2xl border border-dashed border-[var(--br-border)] bg-surface-muted p-5 text-center text-sm text-[var(--br-text-muted)]">Select a target to manage it.</div>}
      </div>
    </section>
  );
}
