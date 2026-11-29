"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

function refreshTasks() {
  revalidatePath("/tasks");
  revalidatePath("/tasks/planner");
  revalidatePath("/assignments");
  revalidatePath("/account");
}

export async function createPersonalTask(formData: FormData) {
  const { user } = await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { success: false, error: "Give this task a title." };
  if (title.length > 180) return { success: false, error: "Keep the task title under 180 characters." };
  const description = String(formData.get("description") ?? "").trim();
  if (description.length > 1000) return { success: false, error: "Keep the note under 1,000 characters." };
  const taskType = String(formData.get("taskType") ?? "SELF_STUDY");
  if (!["SELF_STUDY", "PRACTICE", "REMINDER"].includes(taskType)) return { success: false, error: "Choose a valid task type." };
  const priority = String(formData.get("priority") ?? "NORMAL");
  if (!["LOW", "NORMAL", "HIGH"].includes(priority)) return { success: false, error: "Choose a valid priority." };
  const rawMinutes = String(formData.get("estimatedMinutes") ?? "").trim();
  const minutes = rawMinutes ? Number(rawMinutes) : null;
  if (rawMinutes && (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440)) {
    return { success: false, error: "Estimated time must be between 1 minute and 24 hours." };
  }
  const rawDueAt = String(formData.get("dueAt") ?? "").trim();
  const dueDate = rawDueAt ? new Date(rawDueAt) : null;
  if (dueDate && Number.isNaN(dueDate.getTime())) return { success: false, error: "Choose a valid due date and time." };
  const admin = createAdminClient();
  const { error } = await admin.from("practice_tasks").insert({
    learner_id: user.id,
    created_by: user.id,
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    task_type: taskType,
    priority,
    due_at: dueDate?.toISOString() ?? null,
    estimated_minutes: minutes,
  });
  if (error) return { success: false, error: "The task could not be saved. Please try again." };
  refreshTasks();
  return { success: true };
}

export async function updatePracticeTaskStatus(taskId: string, status: "TODO" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED") {
  const { user } = await requireUser();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) return { success: false, error: "This task could not be found." };
  if (!["TODO", "IN_PROGRESS", "COMPLETED"].includes(status)) return { success: false, error: "Choose a valid task status." };
  const admin = createAdminClient();
  const { data, error } = await admin.from("practice_tasks").update({ status, completed_at: status === "COMPLETED" ? new Date().toISOString() : null, updated_at: new Date().toISOString() }).eq("id", taskId).eq("learner_id", user.id).select("id").maybeSingle();
  if (error || !data) return { success: false, error: "This task could not be updated. Refresh and try again." };
  refreshTasks();
  return { success: true };
}

export async function deletePersonalTask(taskId: string) {
  const { user } = await requireUser();
  const admin = createAdminClient();
  const { data, error } = await admin.from("practice_tasks").delete().eq("id", taskId).eq("learner_id", user.id).eq("created_by", user.id).is("class_id", null).eq("status", "TODO").select("id").maybeSingle();
  if (error || !data) return { success: false, error: "Only your own To do tasks can be deleted." };
  refreshTasks();
  return { success: true };
}
