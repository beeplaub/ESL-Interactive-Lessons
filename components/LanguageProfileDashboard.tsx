"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Target, TrendingUp } from "lucide-react";
import type { AggregateSummary, LanguageProfileResult, ProfileBand, TargetSummary } from "@/lib/languageProfileCalculations";

function percent(value: number | null) {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function bandClass(band: ProfileBand | "No evidence") {
  if (band === "Strong") return "bg-emerald-50 text-emerald-700";
  if (band === "Secure") return "bg-blue-50 text-blue-700";
  if (band === "Developing") return "bg-amber-50 text-amber-700";
  if (band === "Building") return "bg-rose-50 text-rose-700";
  return "bg-surface-strong text-slate-600";
}

function markerClass(value: number | null) {
  if (value === null || value < 45) return "bg-[var(--br-action)]";
  if (value < 70) return "bg-[var(--br-achievement)]";
  return "bg-[var(--br-success)]";
}

export function LanguageProfileDashboard({ profile }: { profile: LanguageProfileResult }) {
  const [selectedSkillId, setSelectedSkillId] = useState(profile.skills.find((skill) => skill.targetCount > 0)?.skill.id ?? profile.skills[0]?.skill.id ?? null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const skills = profile.skills;
  useEffect(() => {
    if (selectedSkillId && skills.some((skill) => skill.skill.id === selectedSkillId)) return;
    setSelectedSkillId(skills.find((skill) => skill.targetCount > 0)?.skill.id ?? skills[0]?.skill.id ?? null);
  }, [selectedSkillId, skills]);
  const selectedSkill = skills.find((skill) => skill.skill.id === selectedSkillId) ?? null;
  const selectedAggregate = selectedSkill ?? profile.overall;
  const selectedTrend = selectedSkill?.trend ?? profile.trend;
  const selectedEvidenceMix = selectedSkill?.evidenceMix ?? profile.evidenceMix;
  const categories = profile.categories.filter((category) => category.category.skillId === selectedSkillId && category.targetCount > 0 && category.coveredTargetCount > 0);
  const tags = profile.tags.filter((tag) => tag.skillIds.includes(selectedSkillId ?? "") && tag.targetCount > 0 && tag.coveredTargetCount > 0);
  const selectedCategory = categories.find((category) => category.category.id === selectedCategoryId) ?? null;
  const selectedTag = tags.find((tag) => tag.tag.id === selectedTagId) ?? null;
  const targets = profile.targets
    .filter((target) => target.skillIds.includes(selectedSkillId ?? ""))
    .filter((target) => !selectedCategory || target.categoryIds.includes(selectedCategory.category.id))
    .filter((target) => !selectedTag || target.tagIds.includes(selectedTag.tag.id))
    .filter((target) => target.confidence !== null)
    .sort((a, b) => (a.confidence ?? -1) - (b.confidence ?? -1));
  const measuredSkills = skills.filter((skill) => skill.confidence !== null);
  const strongest = measuredSkills.reduce((best, row) => (!best || (row.confidence ?? -1) > (best.confidence ?? -1) ? row : best), null as typeof measuredSkills[number] | null);
  const nextFocus = measuredSkills.reduce((best, row) => (!best || (row.confidence ?? 101) < (best.confidence ?? 101) ? row : best), null as typeof measuredSkills[number] | null);
  const selectSkill = (skillId: string) => {
    setSelectedSkillId(skillId);
    setSelectedCategoryId(null);
    setSelectedTagId(null);
  };

  return (
    <div className="grid min-w-0 gap-5">
      <section className="grid min-w-0 gap-3 sm:grid-cols-3">
        <SummaryCard label="Overall profile" title="Confidence" value={profile.overall.confidence} summary={`${profile.overall.coveredTargetCount}/${profile.overall.targetCount} targets with evidence`} tone="neutral" />
        <SummaryCard label="Strongest skill" title={strongest?.skill.name ?? "—"} value={strongest?.confidence ?? null} summary={strongest ? `${strongest.coveredTargetCount} targets · ${strongest.evidenceCount} evidence` : "No measured skill yet"} tone="good" />
        <SummaryCard label="Next focus" title={nextFocus?.skill.name ?? "—"} value={nextFocus?.confidence ?? null} summary={nextFocus ? `${nextFocus.coveredTargetCount} targets measured` : "Complete more evidence to identify a focus"} tone="focus" />
      </section>

      <section className="br-learner-card min-w-0 p-4 sm:p-5">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0"><h2 className="text-xl font-black text-[var(--br-dark-card)]">Skill overview</h2><p className="mt-1 text-sm text-[var(--br-text-muted)]">Select a skill; its live breakdown appears directly below.</p></div>
          <span className="shrink-0 rounded-full bg-[var(--br-canvas-elevated)] px-3 py-2 text-xs font-black text-[var(--br-text-muted)]">{skills.length} skills</span>
        </div>
        <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {skills.map((row) => <button key={row.skill.id} type="button" onClick={() => selectSkill(row.skill.id)} aria-pressed={row.skill.id === selectedSkillId} className={`min-w-0 rounded-2xl border p-4 text-left transition ${row.skill.id === selectedSkillId ? "border-[var(--br-chart-primary)] shadow-[inset_0_0_0_1px_var(--br-chart-primary)]" : "border-[var(--br-border)] hover:border-[var(--br-chart-primary)]/40"}`}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-black text-[var(--br-dark-card)]">{row.skill.name}</h3><p className="mt-1 text-xs text-[var(--br-text-muted)]">{row.targetCount} targets · {row.evidenceCount} evidence</p></div><strong className="shrink-0 text-lg font-black text-[var(--br-dark-card)]">{percent(row.confidence)}</strong></div><ScoreBar value={row.confidence} /></button>)}
        </div>
      </section>

      <section className="br-learner-card min-w-0 p-4 sm:p-5" aria-live="polite">
        <div className="flex min-w-0 items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-xl font-black text-[var(--br-dark-card)]">{selectedSkill ? `${selectedSkill.skill.name} skills` : "Select a skill"}</h2><p className="mt-1 text-sm text-[var(--br-text-muted)]">Categories and targets are shown only when the selected skill has mapped evidence.</p></div><span className="shrink-0 rounded-full bg-[var(--br-canvas-elevated)] px-3 py-2 text-xs font-black text-[var(--br-text-muted)]">{selectedSkill?.evidenceCount ?? 0} evidence</span></div>
        <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => { setSelectedCategoryId(null); setSelectedTagId(null); }} className={`rounded-full border px-3 py-1.5 text-xs font-black ${selectedCategoryId === null && selectedTagId === null ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]" : "border-[var(--br-border)] text-[var(--br-text-muted)]"}`}>All</button>{categories.map((category) => <button key={category.category.id} type="button" onClick={() => { setSelectedCategoryId(category.category.id); setSelectedTagId(null); }} className={`rounded-full border px-3 py-1.5 text-xs font-black ${selectedCategoryId === category.category.id ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]" : "border-[var(--br-border)] text-[var(--br-text-muted)]"}`}>{category.category.name}</button>)}{tags.map((tag) => <button key={tag.tag.id} type="button" onClick={() => { setSelectedTagId(tag.tag.id); setSelectedCategoryId(null); }} className={`rounded-full border px-3 py-1.5 text-xs font-black ${selectedTagId === tag.tag.id ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]" : "border-[var(--br-border)] text-[var(--br-text-muted)]"}`}>{tag.tag.label}</button>)}</div>
        {selectedCategoryId === null && selectedTagId === null ? <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">{categories.map((category) => <CategoryCard key={category.category.id} summary={category} onClick={() => { setSelectedCategoryId(category.category.id); setSelectedTagId(null); }} />)}{tags.map((tag) => <TagCard key={tag.tag.id} summary={tag} onClick={() => { setSelectedTagId(tag.tag.id); setSelectedCategoryId(null); }} />)}</div> : null}
        <div className="mt-4 grid min-w-0 gap-2">{targets.length ? targets.map((target) => <TargetRow key={target.target.id} summary={target} />) : <EmptyState text="No measured learning targets are available for this selection yet." />}</div>
      </section>

      <section className="grid min-w-0 gap-5 lg:grid-cols-2">
        <InfoCard title="How this is calculated" icon={<TrendingUp className="size-5 text-[var(--br-chart-primary)]" />}><InfoLine label="Evidence records" value={String(selectedAggregate.evidenceCount)} /><InfoLine label="Learning targets" value={String(selectedAggregate.targetCount)} /><InfoLine label="Targets with evidence" value={`${selectedAggregate.coveredTargetCount}/${selectedAggregate.targetCount}`} /><InfoLine label="Coverage" value={percent(selectedAggregate.coveragePercent)} /></InfoCard>
        <InfoCard title={selectedSkill ? `${selectedSkill.skill.name} coverage` : "Profile coverage"} icon={<Target className="size-5 text-[var(--br-chart-primary)]" />}><div className="flex items-center gap-4"><div className="grid size-20 shrink-0 place-items-center rounded-full border-[10px] border-[var(--br-surface-strong)] text-center"><span className="text-lg font-black text-[var(--br-dark-card)]">{percent(selectedAggregate.coveragePercent)}</span></div><p className="text-sm leading-6 text-[var(--br-text-muted)]">Coverage shows how much of this active target set has measurable evidence. It is separate from confidence.</p></div><div className="mt-4 rounded-xl bg-[var(--br-canvas-elevated)] p-3 text-xs font-bold text-[var(--br-text-muted)]"><CheckCircle2 className="mr-1 inline size-4 text-[var(--br-success)]" />Raw answer evidence is kept in the data layer and is not shown in this learner-facing profile.</div></InfoCard>
      </section>

      <section className="grid min-w-0 gap-5 lg:grid-cols-2">
        <InfoCard title={selectedSkill ? `${selectedSkill.skill.name} progress trend` : "Progress trend"} icon={<TrendingUp className="size-5 text-[var(--br-chart-primary)]" />}>
          {selectedTrend.length ? <div className="flex h-32 items-end gap-2 border-b border-[var(--br-surface-strong)] px-1 pb-1">
            {selectedTrend.map((point) => <div key={point.period} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${point.period}: ${percent(point.confidence)} confidence`}><div className="w-full max-w-10 rounded-t-lg bg-[var(--br-chart-primary)]/80" style={{ height: `${Math.max(8, point.confidence ?? 0)}%` }} /><span className="text-[10px] font-bold text-[var(--br-text-muted)]">{point.period.slice(5)}</span></div>)}
          </div> : <TrendEmpty />}
        </InfoCard>
        <InfoCard title={selectedSkill ? `${selectedSkill.skill.name} evidence mix` : "Evidence mix"} icon={<Target className="size-5 text-[var(--br-chart-primary)]" />}>
          {selectedEvidenceMix.length ? <div className="space-y-3">{selectedEvidenceMix.map((item) => <div key={item.sourceType}><div className="mb-1 flex items-center justify-between gap-3 text-xs font-black text-[var(--br-text-muted)]"><span>{item.sourceType.replaceAll("_", " ")}</span><span>{item.evidenceCount} · {percent(item.percentage)}</span></div><div className="h-2 rounded-full bg-[var(--br-surface-strong)]"><div className="h-2 rounded-full bg-[var(--br-action)]" style={{ width: `${item.percentage}%` }} /></div></div>)}</div> : <EmptyState text="No finalized evidence is available yet." />}
        </InfoCard>
      </section>
    </div>
  );
}

function SummaryCard({ label, title, value, summary, tone }: { label: string; title: string; value: number | null; summary: string; tone: "neutral" | "good" | "focus" }) {
  return <article className="br-learner-card flex min-h-[190px] min-w-0 flex-col p-4 sm:p-5"><p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--br-chart-primary)]">{label}</p><div className="mt-3 flex min-w-0 items-end justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-lg font-black text-[var(--br-dark-card)]">{title}</h2><p className="mt-1 text-xs text-[var(--br-text-muted)]">{summary}</p></div><strong className={`shrink-0 text-3xl font-black ${tone === "focus" ? "text-[var(--br-action)]" : "text-[var(--br-dark-card)]"}`}>{percent(value)}</strong></div><div className="mt-auto pt-5"><ScoreBar value={value} /></div></article>;
}

function CategoryCard({ summary, onClick }: { summary: AggregateSummary & { category: { id: string; name: string } }; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="min-w-0 rounded-2xl border border-[var(--br-border)] p-4 text-left transition hover:border-[var(--br-chart-primary)]/50"><div className="flex items-center justify-between gap-2"><h3 className="break-words font-black text-[var(--br-dark-card)]">{summary.category.name}</h3><strong className="text-lg font-black text-[var(--br-dark-card)]">{percent(summary.confidence)}</strong></div><p className="mt-1 text-xs text-[var(--br-text-muted)]">{summary.coveredTargetCount}/{summary.targetCount} targets · {summary.evidenceCount} evidence</p><ScoreBar value={summary.confidence} /></button>;
}

function TagCard({ summary, onClick }: { summary: AggregateSummary & { tag: { id: string; label: string }; skillIds: string[] }; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="min-w-0 rounded-2xl border border-dashed border-[var(--br-chart-primary)]/35 bg-[var(--br-chart-primary)]/[.025] p-4 text-left transition hover:border-[var(--br-chart-primary)]/70"><div className="flex items-center justify-between gap-2"><h3 className="break-words font-black text-[var(--br-dark-card)]">{summary.tag.label}</h3><strong className="text-lg font-black text-[var(--br-dark-card)]">{percent(summary.confidence)}</strong></div><p className="mt-1 text-xs text-[var(--br-text-muted)]">Facet · {summary.coveredTargetCount}/{summary.targetCount} targets · {summary.evidenceCount} evidence</p><ScoreBar value={summary.confidence} /></button>;
}

function TargetRow({ summary }: { summary: TargetSummary }) {
  return <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-[var(--br-canvas-elevated)] p-3"><div className="min-w-0"><h3 className="break-words text-sm font-bold text-[var(--br-dark-card)]">{summary.target.label}</h3><p className="mt-1 text-xs text-[var(--br-text-muted)]">{summary.evidenceCount} evidence record{summary.evidenceCount === 1 ? "" : "s"}</p></div><div className="flex shrink-0 items-center gap-2"><strong className="text-sm font-black text-[var(--br-dark-card)]">{percent(summary.confidence)}</strong><span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${bandClass(summary.band)}`}>{summary.band}</span></div></div>;
}

function ScoreBar({ value }: { value: number | null }) {
  const safe = value === null ? 0 : Math.max(0, Math.min(100, value));
  return <div className={`relative h-2 overflow-visible rounded-full ${value === null ? "bg-[var(--br-surface-strong)]" : "bg-[linear-gradient(90deg,#ff765a_0_45%,#f5b52e_45%_70%,#2bb78a_70%_100%)]"}`}>{value !== null ? <span className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ${markerClass(value)}`} style={{ left: `${safe}%` }} /> : null}</div>;
}

function InfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return <section className="br-learner-card min-w-0 p-4 sm:p-5"><div className="mb-4 flex items-center gap-2">{icon}<h2 className="text-lg font-black text-[var(--br-dark-card)]">{title}</h2></div><div className="grid gap-1">{children}</div></section>;
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-3 border-b border-[var(--br-surface-strong)] py-2.5 text-xs font-bold text-[var(--br-text-muted)] last:border-0"><span>{label}</span><strong className="font-black text-[var(--br-dark-card)]">{value}</strong></div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-xl bg-[var(--br-canvas-elevated)] px-4 py-5 text-sm font-medium text-[var(--br-text-muted)]">{text}</div>;
}

function TrendEmpty() {
  return <div className="relative flex h-32 items-center justify-center overflow-hidden rounded-xl bg-[var(--br-canvas-elevated)] px-4 text-center"><div className="absolute inset-x-4 top-1/2 border-t border-dashed border-[var(--br-text-muted)]/30" /><span className="relative rounded-full bg-[var(--br-canvas-elevated)] px-3 text-xs font-black uppercase tracking-[0.14em] text-[var(--br-text-muted)]">No trend yet</span></div>;
}
