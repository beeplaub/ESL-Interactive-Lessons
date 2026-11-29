import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { LearnerAppShell } from "@/components/LearnerAppShell";
import { NewTaskForm, TaskPlanner, type PracticeTask } from "@/components/TaskPlanner";

export default async function PlannerPage() {
  const { user } = await requireUser(); const admin = createAdminClient();
  const { data } = await admin.from("practice_tasks").select("*, classes(name)").eq("learner_id", user.id).eq("created_by", user.id).is("class_id", null).neq("status", "CANCELLED").order("created_at", { ascending: false });
  return <LearnerAppShell active="tasks"><div className="space-y-4"><Link href="/tasks" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--br-brand)]"><ArrowLeft size={16}/> Your tasks</Link><section className="rounded-[20px] border border-[var(--br-border)] bg-[var(--br-surface)] p-4 shadow-[var(--br-shadow)] sm:p-5"><p className="text-[10px] font-bold uppercase tracking-[.1em] text-[var(--br-chart-primary)]">PERSONAL PRACTICE</p><h1 className="mt-1 text-xl font-extrabold">Your planner</h1><p className="mt-1 text-sm text-[var(--br-text-muted)]">Create small, realistic English practice goals, then move them from To do to In progress to Completed.</p></section><NewTaskForm/><section className="rounded-[20px] border border-[var(--br-border)] bg-[var(--br-surface)] p-4 shadow-[var(--br-shadow)] sm:p-5"><div className="mb-4"><h2 className="font-extrabold">My planned tasks</h2><p className="mt-1 text-xs text-[var(--br-text-muted)]">Change a task’s status from its card. Completed tasks can be reopened later.</p></div><TaskPlanner tasks={(data ?? []) as PracticeTask[]} editable showStatusFilters/></section></div></LearnerAppShell>;
}
