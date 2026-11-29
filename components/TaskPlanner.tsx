"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, CheckCircle2, Circle, Clock3, Play, Plus, Trash2 } from "lucide-react";
import { createPersonalTask, deletePersonalTask, updatePracticeTaskStatus } from "@/app/tasks/actions";
import { BrenDateTimeField } from "@/components/BrenDateTimeField";
import { GlassDropdown, type GlassDropdownOption } from "@/components/GlassDropdown";

export type PracticeTask = {
  id: string;
  title: string;
  description: string | null;
  task_type: string;
  priority: string;
  status: string;
  due_at: string | null;
  estimated_minutes: number | null;
  created_by: string | null;
  class_id: string | null;
  classes?: { name?: string | null } | null;
};

type TaskStatus = "TODO" | "IN_PROGRESS" | "COMPLETED";
type StatusFilter = "ALL" | TaskStatus;

const statusOptions: Array<{ value: TaskStatus; label: string; icon: typeof Circle; className: string }> = [
  { value: "TODO", label: "To do", icon: Circle, className: "border-[var(--br-border-strong)] bg-[var(--br-surface)] text-[var(--br-text-muted)]" },
  { value: "IN_PROGRESS", label: "In progress", icon: Play, className: "border-[color-mix(in_srgb,var(--br-chart-primary)_26%,var(--br-border))] bg-[color-mix(in_srgb,var(--br-chart-primary)_9%,var(--br-surface))] text-[var(--br-chart-primary)]" },
  { value: "COMPLETED", label: "Completed", icon: CheckCircle2, className: "border-[color-mix(in_srgb,var(--br-success)_28%,var(--br-border))] bg-[color-mix(in_srgb,var(--br-success)_10%,var(--br-surface))] text-[var(--br-chart-secondary)]" },
];

const typeOptions: GlassDropdownOption[] = [
  { value: "SELF_STUDY", label: "Self study" },
  { value: "PRACTICE", label: "Practice" },
  { value: "REMINDER", label: "Reminder" },
];
const priorityOptions: GlassDropdownOption[] = [
  { value: "LOW", label: "Low priority" },
  { value: "NORMAL", label: "Normal priority" },
  { value: "HIGH", label: "High priority" },
];

function taskStatus(status: string) {
  return statusOptions.find((option) => option.value === status) ?? statusOptions[0];
}

function taskTypeLabel(type: string) {
  if (type === "SELF_STUDY") return "Self study";
  if (type === "REMINDER") return "Reminder";
  if (type === "HOMEWORK") return "Homework";
  return "Practice";
}

function dueLabel(value: string | null, status: string) {
  if (!value) return "No due date";
  const dueDate = new Date(value);
  const label = dueDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (status !== "COMPLETED" && dueDate.getTime() < Date.now()) return `Overdue · ${label}`;
  return `Due ${label}`;
}

function nextStatus(status: string): TaskStatus {
  if (status === "TODO") return "IN_PROGRESS";
  if (status === "IN_PROGRESS") return "COMPLETED";
  return "TODO";
}

export function TaskPlanner({
  tasks,
  editable = false,
  showStatusFilters = false,
}: {
  tasks: PracticeTask[];
  editable?: boolean;
  showStatusFilters?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const visibleTasks = useMemo(() => statusFilter === "ALL" ? tasks : tasks.filter((task) => task.status === statusFilter), [statusFilter, tasks]);

  function update(id: string, status: TaskStatus) {
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        const result = await updatePracticeTaskStatus(id, status);
        if (!result.success) {
          setError(result.error ?? "The task could not be updated. Please try again.");
          return;
        }
        setNotice(`Task moved to ${taskStatus(status).label.toLowerCase()}.`);
        router.refresh();
      } catch {
        setError("The task could not be updated. Check your connection and try again.");
      }
    });
  }

  function remove(id: string) {
    setError("");
    setNotice("");
    startTransition(async () => {
      try {
        const result = await deletePersonalTask(id);
        if (!result.success) {
          setError(result.error ?? "The task could not be deleted. Please try again.");
          return;
        }
        setNotice("Task deleted.");
        router.refresh();
      } catch {
        setError("The task could not be deleted. Check your connection and try again.");
      }
    });
  }

  const counts = {
    ALL: tasks.length,
    TODO: tasks.filter((task) => task.status === "TODO").length,
    IN_PROGRESS: tasks.filter((task) => task.status === "IN_PROGRESS").length,
    COMPLETED: tasks.filter((task) => task.status === "COMPLETED").length,
  };

  return (
    <div className="min-w-0">
      {showStatusFilters ? (
        <div className="mb-4 grid min-w-0 grid-cols-4 gap-1 pb-1 sm:flex sm:gap-2" aria-label="Filter tasks by status">
          {([
            ["ALL", "All tasks"],
            ["TODO", "To do"],
            ["IN_PROGRESS", "In progress"],
            ["COMPLETED", "Completed"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={statusFilter === value}
              onClick={() => setStatusFilter(value)}
              aria-label={`${label}, ${counts[value]} ${counts[value] === 1 ? "task" : "tasks"}`}
              className={`inline-flex h-8 min-w-0 w-full items-center justify-center gap-1 whitespace-nowrap rounded-full border px-1 text-[10px] font-bold transition max-[360px]:text-[9px] sm:h-9 sm:w-auto sm:shrink-0 sm:gap-2 sm:px-3 sm:text-xs ${statusFilter === value ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)] text-on-dark" : "border-[var(--br-border)] bg-[var(--br-surface)] text-[var(--br-text-muted)] hover:border-[var(--br-chart-primary)] hover:text-[var(--br-chart-primary)]"}`}
            >
              <span className="min-w-0 whitespace-nowrap">{label}</span><span className={`hidden min-w-5 place-items-center rounded-full px-1 py-0.5 text-[10px] sm:grid ${statusFilter === value ? "bg-white/20 text-white" : "bg-[var(--br-surface-muted)] text-[var(--br-text-muted)]"}`}>{counts[value]}</span>
            </button>
          ))}
        </div>
      ) : null}

      {error ? <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-[var(--br-danger)]/20 bg-[var(--br-danger-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--br-danger)]"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</p> : null}
      {notice ? <p role="status" className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--br-chart-secondary)]"><Check size={15} />{notice}</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        {visibleTasks.map((task) => {
          const currentStatus = taskStatus(task.status);
          const StatusIcon = currentStatus.icon;
          const action = nextStatus(task.status);
          const actionLabel = task.status === "TODO" ? "Start task" : task.status === "IN_PROGRESS" ? "Finish task" : "Reopen";
          const overdue = task.status !== "COMPLETED" && task.due_at && new Date(task.due_at).getTime() < Date.now();

          return (
            <article id={`task-${task.id}`} key={task.id} className={`scroll-mt-24 flex min-w-0 flex-col gap-3 rounded-[18px] border bg-[var(--br-surface)] p-4 shadow-[var(--br-shadow)] ${overdue ? "border-[color-mix(in_srgb,var(--br-danger)_35%,var(--br-border))]" : "border-[var(--br-border)]"}`}>
              <div className="flex min-w-0 items-start gap-3">
                <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl ${task.status === "COMPLETED" ? "bg-[color-mix(in_srgb,var(--br-success)_12%,var(--br-surface))] text-[var(--br-chart-secondary)]" : task.status === "IN_PROGRESS" ? "bg-[color-mix(in_srgb,var(--br-chart-primary)_10%,var(--br-surface))] text-[var(--br-chart-primary)]" : "bg-[var(--br-surface-muted)] text-[var(--br-text-muted)]"}`} aria-hidden="true">
                  <StatusIcon size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className={`break-words text-sm font-extrabold leading-5 ${task.status === "COMPLETED" ? "text-[var(--br-text-muted)] line-through" : "text-[var(--br-text)]"}`}>{task.title}</h3>
                  {task.description ? <p className="mt-1 line-clamp-3 text-sm leading-5 text-[var(--br-text-muted)]">{task.description}</p> : null}
                </div>
                {editable && task.status === "TODO" && task.created_by && !task.class_id ? (
                  <button type="button" disabled={pending} onClick={() => setConfirmDeleteId((id) => id === task.id ? null : task.id)} className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--br-text-muted)] transition hover:bg-[var(--br-danger-soft)] hover:text-[var(--br-danger)] disabled:opacity-50" aria-label={`${confirmDeleteId === task.id ? "Cancel delete for" : "Delete"} ${task.title}`} title={confirmDeleteId === task.id ? "Cancel delete" : "Delete task"}><Trash2 size={15} /></button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${currentStatus.className}`}><StatusIcon size={12} />{currentStatus.label}</span>
                <span className="rounded-full border border-[var(--br-border)] bg-[var(--br-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--br-text-muted)]">{taskTypeLabel(task.task_type)}</span>
                <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${task.priority === "HIGH" ? "border-[color-mix(in_srgb,var(--br-danger)_24%,var(--br-border))] bg-[var(--br-danger-soft)] text-[var(--br-danger)]" : task.priority === "LOW" ? "border-[var(--br-border)] bg-[var(--br-surface)] text-[var(--br-text-muted)]" : "border-[color-mix(in_srgb,var(--br-chart-primary)_18%,var(--br-border))] bg-[color-mix(in_srgb,var(--br-chart-primary)_6%,var(--br-surface))] text-[var(--br-chart-primary)]"}`}>{task.priority === "HIGH" ? "High priority" : task.priority === "LOW" ? "Low priority" : "Normal priority"}</span>
              </div>

              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--br-border)] pt-3 text-xs font-semibold text-[var(--br-text-muted)]">
                <span className={overdue ? "text-[var(--br-danger)]" : ""}>{dueLabel(task.due_at, task.status)}</span>
                {task.estimated_minutes ? <span>{task.estimated_minutes} min</span> : null}
                {task.classes?.name ? <span className="min-w-0 truncate">{task.classes.name}</span> : null}
              </div>

              {confirmDeleteId === task.id ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[color-mix(in_srgb,var(--br-danger)_22%,var(--br-border))] bg-[var(--br-danger-soft)] px-3 py-2.5">
                  <p className="text-xs font-semibold text-[var(--br-danger)]">Delete this task from your plan?</p>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-[var(--br-text-muted)] hover:bg-white/70">Keep task</button>
                    <button type="button" disabled={pending} onClick={() => { setConfirmDeleteId(null); remove(task.id); }} className="rounded-lg bg-[var(--br-danger)] px-2.5 py-1.5 text-xs font-bold text-on-dark disabled:opacity-50">{pending ? "Deleting…" : "Delete task"}</button>
                  </div>
                </div>
              ) : null}

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs font-semibold text-[var(--br-text-muted)]">Update status</span>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <GlassDropdown
                    value={statusOptions.some((option) => option.value === task.status) ? task.status : "TODO"}
                    options={statusOptions.map(({ value, label }) => ({ value, label }))}
                    onChange={(value) => update(task.id, value as TaskStatus)}
                    ariaLabel={`Status for ${task.title}`}
                    portal
                    bottomInset={88}
                    triggerClassName="h-9 min-w-[128px] px-3 text-xs shadow-none"
                  />
                  <button type="button" disabled={pending} onClick={() => update(task.id, action)} className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition disabled:cursor-wait disabled:opacity-50 ${task.status === "COMPLETED" ? "border border-[var(--br-border)] bg-[var(--br-surface)] text-[var(--br-chart-primary)] hover:bg-[var(--br-surface-muted)]" : task.status === "IN_PROGRESS" ? "bg-[var(--br-action)] text-on-dark hover:bg-[var(--br-action-strong)]" : "bg-[var(--br-chart-primary)] text-on-dark hover:opacity-90"}`}>
                    {task.status === "TODO" ? <Play size={13} fill="currentColor" /> : task.status === "IN_PROGRESS" ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}{actionLabel}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
        {!visibleTasks.length ? (
          <div className="grid min-h-40 place-items-center rounded-[18px] border border-dashed border-[var(--br-border-strong)] px-4 text-center text-sm text-[var(--br-text-muted)] md:col-span-2">
            {tasks.length ? "No tasks match this status yet." : "Your plan is clear. Add a small task when you are ready."}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function NewTaskForm() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formVersion, setFormVersion] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  return (
    <form
      ref={formRef}
      action={(formData) => startTransition(async () => {
        setError("");
        setNotice("");
        try {
          const result = await createPersonalTask(formData);
          if (!result.success) {
            setError(result.error ?? "The task could not be added. Please try again.");
            return;
          }
          formRef.current?.reset();
          setFormVersion((version) => version + 1);
          setNotice("Your task has been added to the plan.");
          router.refresh();
        } catch {
          setError("The task could not be added. Check your connection and try again.");
        }
      })}
      className="rounded-[20px] border border-[var(--br-border)] bg-[var(--br-surface)] p-4 shadow-[var(--br-shadow)] sm:p-5"
    >
      <div className="flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-xl bg-[var(--br-brand-soft)] text-[var(--br-brand)]"><Plus size={18} /></span>
        <div><h2 className="font-extrabold">Plan a practice task</h2><p className="mt-0.5 text-xs text-[var(--br-text-muted)]">Set a small goal, then track it from start to done.</p></div>
      </div>

      {error ? <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--br-danger)]/20 bg-[var(--br-danger-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--br-danger)]"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</p> : null}
      {notice ? <p role="status" className="mt-4 flex items-center gap-2 text-sm font-semibold text-[var(--br-chart-secondary)]"><Check size={15} />{notice}</p> : null}

      <div key={formVersion} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-bold text-[var(--br-text)] sm:col-span-2">Task title
          <input name="title" required maxLength={180} placeholder="e.g. Review phrasal verbs" className="field mt-1.5" />
        </label>
        <label className="block text-xs font-bold text-[var(--br-text)] sm:col-span-2">Note <span className="font-medium text-[var(--br-text-muted)]">(optional)</span>
          <textarea name="description" rows={2} maxLength={1000} placeholder="What do you want to practise?" className="field mt-1.5 min-h-20 resize-y" />
        </label>
        <label className="block min-w-0 text-xs font-bold text-[var(--br-text)]">Task type
          <div className="mt-1.5"><TaskTypePicker /></div>
        </label>
        <label className="block min-w-0 text-xs font-bold text-[var(--br-text)]">Priority
          <div className="mt-1.5"><PriorityPicker /></div>
        </label>
        <label className="block text-xs font-bold text-[var(--br-text)]">Estimated time <span className="font-medium text-[var(--br-text-muted)]">(optional)</span>
          <div className="relative mt-1.5"><input name="estimatedMinutes" type="number" min="1" max="1440" inputMode="numeric" placeholder="Minutes" className="field pr-16" /><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[var(--br-text-muted)]">minutes</span></div>
        </label>
        <div className="text-xs font-bold text-[var(--br-text)]">Due date <span className="font-medium text-[var(--br-text-muted)]">(optional)</span>
          <div className="mt-1.5"><BrenDateTimeField name="dueAt" label="Choose date and time" /></div>
        </div>
        <button disabled={pending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--br-chart-primary)] px-4 py-2.5 text-sm font-extrabold text-on-dark transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60 sm:col-span-2">
          <Plus size={16} />{pending ? "Adding task…" : "Add to my plan"}
        </button>
      </div>
      <p className="mt-3 text-xs leading-5 text-[var(--br-text-muted)]">No reminders are sent. You can update the task status whenever you work on it.</p>
    </form>
  );
}

function TaskTypePicker() {
  const [value, setValue] = useState("SELF_STUDY");
  return <>
    <input type="hidden" name="taskType" value={value} />
    <GlassDropdown value={value} options={typeOptions} onChange={setValue} ariaLabel="Task type" portal bottomInset={88} triggerClassName="w-full shadow-none" />
  </>;
}

function PriorityPicker() {
  const [value, setValue] = useState("NORMAL");
  return <>
    <input type="hidden" name="priority" value={value} />
    <GlassDropdown value={value} options={priorityOptions} onChange={setValue} ariaLabel="Task priority" portal bottomInset={88} triggerClassName="w-full shadow-none" />
  </>;
}
