import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assessPronunciation, AzurePronunciationError } from "@/lib/azurePronunciation";
import { claimCheck, claimDailyTotal, isCreator, loadQuizQuestion, loadQuotaActivity, quotaStatuses, releaseCheck, releaseDailyTotal, saveScore, type QuotaActivity } from "@/lib/pronunciationQuota";

export const runtime = "nodejs";

// Azure's short-audio pronunciation endpoint supports assessment up to 30s.
const MAX_DURATION_SECONDS = 30;
const MAX_REFERENCE_LENGTH = 500;
// 16 kHz, 16-bit, mono: the only format the player sends.
const BYTES_PER_SECOND = 32_000;
const WAV_HEADER_BYTES = 44;

/** Length is measured from the file itself; the browser's stated duration is not trusted. */
function isAllowedWav(audio: ArrayBuffer, maxSeconds: number) {
  if (audio.byteLength <= WAV_HEADER_BYTES || audio.byteLength > WAV_HEADER_BYTES + (maxSeconds + 2) * BYTES_PER_SECOND) return false;
  const view = new DataView(audio);
  const tag = (offset: number) => String.fromCharCode(...new Uint8Array(audio, offset, 4));
  return tag(0) === "RIFF" && tag(8) === "WAVE" && view.getUint16(20, true) === 1 && view.getUint16(22, true) === 1
    && view.getUint32(24, true) === 16_000 && view.getUint16(34, true) === 16;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ code: "unauthorized", error: "Please sign in." }, { status: 401 });
  try {
    const activity = await loadQuotaActivity(user.id, new URL(request.url).searchParams.get("activityId") ?? "");
    if (activity === "forbidden") return NextResponse.json({ code: "forbidden", error: "This activity is not available." }, { status: 403 });
    if (activity.mode !== "until_mastered") return NextResponse.json({ quotas: null });
    return NextResponse.json({ quotas: await quotaStatuses(user.id, activity) });
  } catch (error) {
    console.error("Pronunciation quota lookup failed", error);
    return NextResponse.json({ code: "quota_unavailable", error: "Your practice quota could not be loaded. Please try again." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ code: "unauthorized", error: "Please sign in to assess your pronunciation." }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const activityId = String(form.get("activityId") ?? "").trim();
  const questionId = String(form.get("questionId") ?? "").trim();
  const targetKey = String(form.get("targetKey") ?? "").trim();
  let referenceText = String(form.get("referenceText") ?? "").trim();
  let locale = String(form.get("locale") ?? "en-US").trim();
  if (!(file instanceof File) || !file.size) {
    return NextResponse.json({ code: "invalid_request", error: "A recording and pronunciation target are required." }, { status: 400 });
  }

  // The text being assessed comes from saved content, never from the browser.
  // Only creators may check unsaved text (editor previews).
  let quota: { activity: QuotaActivity; unit: QuotaActivity["units"][number] } | null = null;
  try {
    const activity = activityId ? await loadQuotaActivity(user.id, activityId) : questionId ? await loadQuizQuestion(user.id, questionId) : "forbidden";
    if (activity !== "forbidden") {
      const unit = activity.units.find((item) => item.key === targetKey);
      if (!unit) return NextResponse.json({ code: "invalid_request", error: "This word is no longer part of the activity. Please refresh the page." }, { status: 400 });
      quota = { activity, unit };
      referenceText = unit.referenceText;
      locale = unit.locale;
    } else if (!(await isCreator(user.id))) {
      return NextResponse.json({ code: "forbidden", error: "This activity is not available." }, { status: 403 });
    }
  } catch (error) {
    console.error("Pronunciation quota lookup failed", error);
    return NextResponse.json({ code: "quota_unavailable", error: "Your practice quota could not be checked. Please try again." }, { status: 503 });
  }

  const audio = await file.arrayBuffer();
  const maxSeconds = quota?.activity.level === "word" ? 5 : MAX_DURATION_SECONDS;
  if (!referenceText || referenceText.length > MAX_REFERENCE_LENGTH || !isAllowedWav(audio, maxSeconds)) {
    return NextResponse.json({ code: "audio_too_large", error: "Pronunciation recordings must be 30 seconds or shorter. Please record again." }, { status: 413 });
  }
  if (!/^en-(US|GB)$/i.test(locale)) return NextResponse.json({ code: "unsupported_locale", error: "This pronunciation activity currently supports US or UK English." }, { status: 400 });

  let claim: Awaited<ReturnType<typeof claimCheck>> | null = null;
  let total: Awaited<ReturnType<typeof claimDailyTotal>> | null = null;
  try {
    if (quota) {
      claim = await claimCheck(user.id, quota.activity, quota.unit);
      if (!claim.allowed) {
        const error = claim.status.mastered ? "You have already mastered this." : "Today’s checks are used. Please try again tomorrow.";
        return NextResponse.json({ code: "quota_reached", error, quota: claim.status }, { status: 429 });
      }
    }
    total = await claimDailyTotal(user.id);
    if (!total.allowed) {
      if (quota && claim) await releaseCheck(user.id, quota.activity, quota.unit, claim.day);
      return NextResponse.json({ code: "daily_limit", error: "You have reached today’s practice limit. Please try again tomorrow." }, { status: 429 });
    }
    const assessment = await assessPronunciation(audio, referenceText, locale);
    if (!quota || !claim || quota.activity.mode !== "until_mastered") return NextResponse.json(assessment);
    const mastered = await saveScore(user.id, quota.activity, quota.unit, assessment.transcript, assessment.words);
    return NextResponse.json({ ...assessment, quota: { ...claim.status, mastered } });
  } catch (error) {
    if (quota && claim?.allowed) await releaseCheck(user.id, quota.activity, quota.unit, claim.day);
    console.error("Azure pronunciation assessment failed", error);
    if (error instanceof AzurePronunciationError) {
      // The audio was still processed (and billed), so it stays in the daily total.
      return NextResponse.json({ code: error.code, error: error.message }, { status: 422 });
    }
    if (total?.allowed) await releaseDailyTotal(user.id, total.day);
    return NextResponse.json({ code: "provider_unavailable", error: "Pronunciation feedback is temporarily unavailable. Please try again." }, { status: 503 });
  }
}
