import { createAdminClient } from "@/lib/supabase/admin";
import { userCanOpenLesson } from "@/lib/practiceAccess";
import { transcriptContainsTarget } from "@/lib/speechRecognition";

export const MASTERY_SCORE = 90;
export const PASSAGE_KEY = "__passage__";
/** Backstop per learner per day, across every activity and quiz. */
export const DAILY_TOTAL_LIMIT = 100;
const TOTAL_ID = "00000000-0000-0000-0000-000000000000";
const TOTAL_KEY = "__daily_total__";
const CREATOR_ROLES = ["ADMIN", "TEACHER", "SCHOOL_ADMIN"];

export type QuotaStatus = { mastered: boolean; used: number; limit: number };

type Unit = { key: string; referenceText: string; locale: string; words: string[] };
export type QuotaActivity = { id: string; mode: "until_mastered" | "fixed"; level: "word" | "sentence"; firstDayLimit: number; dailyLimit: number; units: Unit[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function limit(value: unknown, fallback: number) {
  const number = Math.floor(Number(value ?? fallback));
  return Number.isFinite(number) ? Math.max(1, Math.min(100, number)) : fallback;
}

/** Days follow Bangladesh time, where the learners are. */
function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

// The key holds the text itself, so a word the creator changes starts fresh.
function storageKey(activity: QuotaActivity, unit: Unit) {
  const text = unit.referenceText.toLowerCase().replace(/\s+/g, " ").trim();
  return activity.mode === "fixed" ? `fixed:${text}` : text;
}

function fromConfig(id: string, raw: unknown, allowMastery: boolean): QuotaActivity {
  const config = record(raw);
  const level = config.level === "sentence" || config.level === "paragraph" ? "sentence" : "word";
  const targets = (Array.isArray(config.targets) ? config.targets : []).map((item, index) => {
    const row = record(item);
    return { id: String(row.id ?? index + 1), text: String(row.text ?? "").trim(), locale: row.accent === "en-GB" ? "en-GB" : "en-US" };
  }).filter((target) => target.text);
  const passage = String(config.passage ?? "").trim();
  const units: Unit[] = level === "word"
    ? targets.map((target) => ({ key: target.id, referenceText: target.text, locale: target.locale, words: [target.text] }))
    : passage ? [{ key: PASSAGE_KEY, referenceText: passage, locale: targets[0]?.locale ?? "en-US", words: targets.map((target) => target.text) }] : [];

  if (allowMastery && config.quota_mode === "until_mastered") {
    return { id, mode: "until_mastered", level, firstDayLimit: limit(config.first_day_attempts, 3), dailyLimit: limit(config.daily_attempts, 1), units };
  }
  // Fixed attempts are also enforced per day, so a retake or a hand-made request cannot go past them.
  const attempts = limit(config.max_attempts, 3);
  return { id, mode: "fixed", level, firstDayLimit: attempts, dailyLimit: attempts, units };
}

export async function isCreator(userId: string) {
  const { data } = await (createAdminClient() as any).from("profiles").select("role").eq("id", userId).maybeSingle();
  return CREATOR_ROLES.includes(data?.role);
}

/** A lesson activity the learner may open. */
export async function loadQuotaActivity(userId: string, activityId: string): Promise<QuotaActivity | "forbidden"> {
  if (!UUID.test(activityId)) return "forbidden";
  const admin = createAdminClient() as any;
  const { data, error } = await admin.from("lesson_slide_activities").select("id,lesson_id,activity_type,activity_data").eq("id", activityId).maybeSingle();
  if (error) throw new Error("Could not load the pronunciation activity.");
  if (!data || data.activity_type !== "PRONUNCIATION") return "forbidden";
  if (!(await userCanOpenLesson(userId, data.lesson_id))) return "forbidden";
  return fromConfig(data.id, data.activity_data, true);
}

/** A quiz question from a published quiz (creators may also try drafts). */
export async function loadQuizQuestion(userId: string, questionId: string): Promise<QuotaActivity | "forbidden"> {
  if (!UUID.test(questionId)) return "forbidden";
  const admin = createAdminClient() as any;
  const { data, error } = await admin.from("quiz_questions").select("id,question_type,options,quizzes(status,deleted_at)").eq("id", questionId).maybeSingle();
  if (error) throw new Error("Could not load the pronunciation question.");
  if (!data || data.question_type !== "PRONUNCIATION") return "forbidden";
  if ((data.quizzes?.status !== "PUBLISHED" || data.quizzes?.deleted_at) && !(await isCreator(userId))) return "forbidden";
  return fromConfig(data.id, data.options, false);
}

export async function quotaStatuses(userId: string, activity: QuotaActivity): Promise<Record<string, QuotaStatus>> {
  const admin = createAdminClient();
  const { data, error } = await (admin as any).from("pronunciation_mastery")
    .select("target_key,first_day,last_day,day_count,mastered_at").eq("user_id", userId).eq("activity_id", activity.id);
  if (error) throw new Error("Could not load the pronunciation quota.");
  const rows = new Map<string, any>((data ?? []).map((row: any) => [row.target_key, row]));
  const day = today();
  return Object.fromEntries(activity.units.map((unit) => {
    const row = rows.get(storageKey(activity, unit));
    return [unit.key, {
      mastered: Boolean(row?.mastered_at),
      used: row?.last_day === day ? row.day_count : 0,
      limit: !row || row.first_day === day ? activity.firstDayLimit : activity.dailyLimit,
    }];
  }));
}

async function reserve(userId: string, id: string, key: string, day: string, firstLimit: number, dailyLimit: number) {
  const { data, error } = await (createAdminClient() as any).rpc("claim_pronunciation_check", {
    p_user: userId, p_activity: id, p_key: key, p_day: day, p_first_limit: firstLimit, p_daily_limit: dailyLimit,
  });
  const row = data?.[0];
  // Fail closed: without a reservation no paid check is made.
  if (error || !row) throw new Error("Could not reserve a pronunciation check.");
  return { allowed: Boolean(row.allowed), status: { mastered: Boolean(row.mastered), used: Number(row.used), limit: Number(row.day_limit) } satisfies QuotaStatus };
}

async function release(userId: string, id: string, key: string, day: string) {
  const { error } = await (createAdminClient() as any).rpc("release_pronunciation_check", { p_user: userId, p_activity: id, p_key: key, p_day: day });
  if (error) console.error("Could not release a pronunciation check");
}

export async function claimDailyTotal(userId: string) {
  const day = today();
  const { allowed } = await reserve(userId, TOTAL_ID, TOTAL_KEY, day, DAILY_TOTAL_LIMIT, DAILY_TOTAL_LIMIT);
  return { day, allowed };
}

export async function releaseDailyTotal(userId: string, day: string) {
  await release(userId, TOTAL_ID, TOTAL_KEY, day);
}

export async function claimCheck(userId: string, activity: QuotaActivity, unit: Unit) {
  const day = today();
  return { day, ...await reserve(userId, activity.id, storageKey(activity, unit), day, activity.firstDayLimit, activity.dailyLimit) };
}

export async function releaseCheck(userId: string, activity: QuotaActivity, unit: Unit, day: string) {
  await release(userId, activity.id, storageKey(activity, unit), day);
}

/** Same "green" rule the player shows: every target word at 90 or above. */
export async function saveScore(userId: string, activity: QuotaActivity, unit: Unit, transcript: string, words: Array<{ text: string; score: number }>) {
  const normalize = (value: string) => value.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
  const scores = unit.words.map((target) => {
    const match = words.find((word) => normalize(word.text) === normalize(target));
    if (!match || (activity.level === "word" && !transcriptContainsTarget(transcript, target))) return 0;
    return match.score;
  });
  const lowest = scores.length ? Math.min(...scores) : 0;
  const admin = createAdminClient() as any;
  const key = storageKey(activity, unit);
  const { error } = await admin.from("pronunciation_mastery")
    .update(lowest >= MASTERY_SCORE ? { best_score: lowest, mastered_at: new Date().toISOString() } : { best_score: lowest })
    .eq("user_id", userId).eq("activity_id", activity.id).eq("target_key", key).lte("best_score", lowest);
  if (error) console.error("Could not save the pronunciation mastery state");
  return lowest >= MASTERY_SCORE;
}
