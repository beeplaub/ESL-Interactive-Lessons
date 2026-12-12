"use client";

import type { TouchEvent } from "react";
import { AlertCircle, ArrowRight, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Mic, MicOff, RotateCcw, Repeat2, Sparkles, TrendingUp, Loader2, XCircle, Volume2, Play, Pause, FileText, Headphones } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { motion, Reorder } from "framer-motion";
import { recordQuizAttempt } from "@/app/quizzes/actions";
import { GuestScorePopup, type PendingAttempt } from "@/components/GuestScorePopup";
import type { Json } from "@/types/database.types";
import { getSpeechRecognitionConstructor, transcriptContainsTarget } from "@/lib/speechRecognition";
import { PhonemeSoundButtons } from "@/components/PhonemeSoundButtons";
import { asRecord, isCorrect, partialCreditStats, pronunciationTargetPoints, questionScore, questionTotal } from "@/lib/quizScoring";
import { SoundToggle } from "@/components/gamification/SoundToggle";
import { PracticeActivityHeading } from "@/components/PracticeActivityHeading";
import { CELEBRATION_SCORE_THRESHOLD, fireCompletionConfetti } from "@/lib/gamification/confetti";
import { playCelebration, playCorrect, playPartial, playRecordingEnd, playRecordingStart, playWrong } from "@/lib/gamification/sounds";
import { ResultsOverview } from "@/components/gamification/ResultsOverview";
import { StreakPopup } from "@/components/gamification/StreakPopup";
import { computeBestStreak, NOTABLE_STREAK_THRESHOLD } from "@/lib/gamification/resultsOverview";
import { ActivityEvaluationModeContext, AiUnavailableDialog, EvaluationMethodDialog, WritingEvaluationInterface } from "@/components/WritingEvaluationInterface";
import { asWritingValue, evaluationQuota, isAwaitingResolution, isWritingQuestionType, modeUsesFromAttempts, resolveWritingOutcome, type EvaluationMode, type WritingAnswerValue } from "@/lib/writingGrading";
import { normalizeDisplayScore } from "@/lib/assessmentContract";
import { AudioTrackPlayer } from "@/components/AudioTrackPlayer";
import { matchShadowingPhrase, type ShadowingMatchResult } from "@/lib/shadowingMatching";
import { shadowingSentenceText, shadowingPhases } from "@/lib/shadowing";
import { shadowingWordCoverage } from "@/lib/shadowingScoring";
import { IpaPracticePlayer } from "@/components/ipa/IpaPracticePlayer";
import { SoundDiscriminationLearnerCard } from "@/components/ipa/SoundDiscriminationLearnerCard";
import { normalizeIpaAnswer, normalizeListenBuildIpaAnswer, normalizeWordAnswer } from "@/lib/ipa/practice";
import { makeIpaPracticeConfig } from "@/components/ipa/IpaPracticeSettings";
import { TongueTwisterPracticeCard } from "@/components/LessonBlockPreview";
import { ReadingPracticePlayer } from "@/components/ReadingPractice";
import { readingPaceForLevel } from "@/lib/readingPractice";

export type QuizQuestion = {
  id: string;
  /** Parent lesson activity UUID. Quiz questions leave this unset and use their own id. */
  source_activity_id?: string;
  question_number: number;
  question_type: "MCQ" | "TRUE_FALSE" | "FILL" | "TABLE_COMPLETION" | "MATCHING" | "ERROR_CORRECTION" | "REORDERING" | "MULTIPLE_SELECT" | "SHORT_ANSWER" | "DRAG_DROP" | "CATEGORIZATION" | "PRONUNCIATION" | "ORAL_RESPONSE" | "SUMMARIZATION" | "INFERENCE_DETECTION" | "HEADINGS_MATCHING" | "SKIM_CHALLENGE" | "PARAPHRASE_ID" | "DICTATION" | "LISTEN_AND_SELECT" | "SHADOWING" | "READ_ALOUD" | "NOTE_TAKING_CHALLENGE" | "SOUND_DISCRIMINATION" | "STRESS_PICKER" | "ACCENT_IDENTIFY" | "IPA_PRACTICE" | "LISTEN_AND_GAP_FILL" | "SENTENCE_COMPLETION" | "ESSAY_WRITING" | "EMAIL_LETTER_WRITING" | "TRANSLATION" | "PARAPHRASE_PRACTICE" | "SENTENCE_COMBINING" | "CREATIVE_WRITING" | "PEER_REVIEW_EDITING" | "DIALOGUE_WRITING";
  question_text: string;
  description?: string | null;
  options: Json | null;
  correct_answer: Json;
  max_points?: number | null;
};

function refreshIpaQuestionForAttempt(question: QuizQuestion, seed: string): QuizQuestion {
  if (question.question_type !== "IPA_PRACTICE") return question;
  const options = asRecord(question.options);
  if (options.refresh_each_attempt !== true) return question;
  const config = makeIpaPracticeConfig(options, seed);
  return {
    ...question,
    options: { ...options, ...config } as unknown as Json,
    correct_answer: config.correct_answer as unknown as Json,
  };
}

type PastAttempt = {
  id?: string;
  score: number;
  total: number;
  completedAt: string;
  answers?: Json | null;
  status?: string | null;
  gradingSource?: string | null;
};

type PronunciationValue = {
  results: Record<string, boolean>;
  targetScores?: Record<string, number>;
  attemptsUsed: Record<string, number>;
  transcripts?: Record<string, string>;
  assessments?: Record<string, PronunciationAssessmentSummary>;
};

type PronunciationAssessmentSummary = {
  overallScore: number;
  accuracyScore: number;
  fluencyScore?: number;
  completenessScore?: number;
  prosodyScore?: number;
  words?: Array<{ text: string; score: number; errorType?: string; phonemes: Array<{ expected: string; spoken?: string; score: number }> }>;
};

function normalizePronunciationToken(value: string): string {
  return value.toLowerCase().replace(/^[^a-zɑ-ʒθðŋɹʃʒ]+|[^a-zɑ-ʒθðŋɹʃʒ]+$/gi, "").trim();
}

function targetAssessmentWords(words: NonNullable<PronunciationAssessmentSummary["words"]>, targets: PronunciationTarget[]): NonNullable<PronunciationAssessmentSummary["words"]> {
  const targetTokens = new Set(targets.flatMap((target) => target.text.split(/\s+/).map(normalizePronunciationToken)).filter(Boolean));
  return words.filter((word) => targetTokens.has(normalizePronunciationToken(word.text)));
}

async function recordingToWav(recording: Blob): Promise<Blob> {
  const AudioContextConstructor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextConstructor) throw new Error("Audio conversion is unavailable in this browser.");
  const context = new AudioContextConstructor();
  try {
    const decoded = await context.decodeAudioData(await recording.arrayBuffer());
    const targetRate = 16_000;
    const frameCount = Math.ceil(decoded.duration * targetRate);
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const write = (offset: number, text: string) => [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
    write(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); write(8, "WAVE"); write(12, "fmt ");
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, samples.length * 2, true);
    samples.forEach((sample, index) => view.setInt16(44 + index * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true));
    return new Blob([buffer], { type: "audio/wav" });
  } finally {
    await context.close();
  }
}

async function hasSpeechLikeActivity(wav: Blob): Promise<boolean> {
  const bytes = await wav.arrayBuffer();
  if (bytes.byteLength <= 44) return false;
  const view = new DataView(bytes);
  const sampleCount = Math.floor((bytes.byteLength - 44) / 2);
  const frameSize = 320; // 20 ms at the 16 kHz assessment rate.
  let activeFrames = 0;
  for (let start = 0; start + frameSize <= sampleCount; start += frameSize) {
    let energy = 0;
    let crossings = 0;
    let previous = view.getInt16(44 + start * 2, true);
    for (let index = 0; index < frameSize; index += 1) {
      const sample = view.getInt16(44 + (start + index) * 2, true) / 32768;
      energy += sample * sample;
      if ((sample >= 0) !== (previous >= 0)) crossings += 1;
      previous = sample;
    }
    const rms = Math.sqrt(energy / frameSize);
    const zeroCrossingRate = crossings / frameSize;
    if (rms >= 0.009 && zeroCrossingRate >= 0.005 && zeroCrossingRate <= 0.45) activeFrames += 1;
  }
  return activeFrames >= 5; // Require at least 100 ms of voice-like signal; silence never reaches Azure.
}

function formatPronunciationTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export type OralResponseValue = {
  transcript: string;
  duration_seconds?: number;
  self_rating?: "needs_practice" | "getting_there" | "confident";
  mode?: "SELF_GRADED" | "AI_FEEDBACK" | "TEACHER_REVIEW";
  gradingState?: "PENDING" | "GRADED";
  score?: number | null;
  selfMarked?: boolean;
  aiFeedback?: Record<string, unknown> | null;
  teacherFeedback?: string | null;
};

type ShadowingValue = {
  transcript?: string;
  phaseId?: string;
  accuracy?: number;
  passed?: boolean;
  repetitions?: Array<{ phaseId?: string; transcript: string; match: ShadowingMatchResult }>;
  completed?: boolean;
  attempts_used?: number;
  comparison_heard?: boolean;
  word_coverage?: number | null;
};

function allowedEvaluationModes(questions: QuizQuestion[]): EvaluationMode[] {
  const subjective = questions.filter((question) => isWritingQuestionType(question.question_type));
  const rules: Array<[EvaluationMode, string]> = [
    ["AI_FEEDBACK", "allow_ai_feedback"],
    ["SELF_GRADED", "allow_self_graded"],
    ["TEACHER_REVIEW", "allow_teacher_review"],
  ];
  return rules.filter(([, key]) => subjective.every((question) => asRecord(question.options)[key] !== false)).map(([mode]) => mode);
}

export function hasAnswer(question: QuizQuestion, value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (question.question_type === "SOUND_DISCRIMINATION" && Array.isArray(asRecord(question.options).rounds) && (asRecord(question.options).rounds as Json[]).length > 1) {
    const rounds = asRecord(question.options).rounds as Json[];
    let given: Record<string, unknown> = {};
    if (typeof value === "string") {
      try {
        const parsed: unknown = JSON.parse(value);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) given = parsed as Record<string, unknown>;
      } catch {
        return false;
      }
    } else if (value && typeof value === "object" && !Array.isArray(value)) given = value as Record<string, unknown>;
    return rounds.length > 0 && rounds.every(item => {
      const round = asRecord(item);
      return String(given[String(round.id ?? round.chart_pair_id ?? "")] ?? "").trim() !== "";
    });
  }
  if (question.question_type === "FILL") return Array.isArray(value) && value.some((v) => String(v).trim() !== "");
  if (question.question_type === "IPA_PRACTICE") {
    const items = Array.isArray(asRecord(question.options).items) ? asRecord(question.options).items as Json[] : [];
    const given = asRecord(value as Json);
    return items.length > 0 && items.every(item => String(given[String(asRecord(item).id)] ?? "").trim() !== "");
  }
  if (question.question_type === "TABLE_COMPLETION") {
    const correct = asRecord(question.correct_answer);
    const given = asRecord(value as Json);
    return Object.keys(correct).length > 0 && Object.keys(correct).every((key) => String(given[key] ?? "").trim() !== "");
  }
  if (question.question_type === "MATCHING") {
    const given = asRecord(value as Json);
    if (Array.isArray(question.correct_answer)) {
      return (question.correct_answer as Array<{ a: number; b: string }>).every((pair) => Boolean(given[String(pair.a)]));
    }
    return Object.keys(asRecord(question.correct_answer)).every((key) => Boolean(given[key]));
  }
  if (question.question_type === "ERROR_CORRECTION") {
    const opts = asRecord(question.options);
    const mode = String(opts.mode ?? "rewrite");
    const given = asRecord(value as Json);
    const hasCorrection = String(given.correction ?? "").trim() !== "";
    if (mode === "spot_and_fix") return hasCorrection && String(given.selected_span ?? "").trim() !== "";
    return hasCorrection;
  }
  if (question.question_type === "REORDERING") {
    const correctOrder = Array.isArray(question.correct_answer) ? question.correct_answer : [];
    return Array.isArray(value) && value.length === correctOrder.length;
  }
  if (question.question_type === "MULTIPLE_SELECT") {
    return Array.isArray(value) && value.length > 0;
  }
  if (question.question_type === "SHORT_ANSWER") {
    const opts = asRecord(question.options);
    const given = asRecord(value as Json);
    const text = String(given.text ?? "").trim();
    if (!text) return false;
    const minWords = Number(opts.min_words ?? 0);
    if (minWords > 0 && text.split(/\s+/).filter(Boolean).length < minWords) return false;
    const showRequiredWords = opts.show_required_words !== false;
    const requiredWords = showRequiredWords && Array.isArray(opts.required_words)
      ? opts.required_words.map((w) => String(w).toLowerCase())
      : [];
    if (requiredWords.length > 0) {
      const lowerText = text.toLowerCase();
      if (!requiredWords.every((word) => lowerText.includes(word))) return false;
    }
    return true;
  }
  if (question.question_type === "ORAL_RESPONSE") {
    return String(asRecord(value as Json).transcript ?? "").trim().length > 0;
  }
  if (question.question_type === "SUMMARIZATION") {
    const opts = asRecord(question.options);
    const given = asRecord(value as Json);
    const text = String(given.text ?? "").trim();
    if (!text) return false;
    const maxWords = Number(opts.max_words ?? 0);
    if (maxWords > 0 && text.split(/\s+/).filter(Boolean).length > maxWords) return false;
    return true;
  }
  if (question.question_type === "DRAG_DROP" || question.question_type === "CATEGORIZATION" || question.question_type === "HEADINGS_MATCHING" || question.question_type === "SKIM_CHALLENGE") {
    const correct = asRecord(question.correct_answer);
    const given = asRecord(value as Json);
    const keys = Object.keys(correct);
    return keys.length > 0 && keys.every((itemId) => Boolean(given[itemId]));
  }
  if (question.question_type === "SHADOWING") {
    const rec = asRecord(value as Json);
    const options = asRecord(question.options);
    if (options.shadowing_mode === "CHUNK_AB" || options.shadowing_mode === "SENTENCE_AB") return rec.completed === true;
    const requiredRepeats = Math.max(1, Math.min(20, Number(options.repeat_count ?? 1) || 1));
    const phases = shadowingPhases(options);
    const repetitions = Array.isArray(rec.repetitions) ? rec.repetitions.map((item) => asRecord(item as Json)) : [];
    return phases.every((phase) => {
      const phaseRepetitions = repetitions.filter((item) => String(item.phaseId ?? (phases.length === 1 ? phase.id : "phase-1")) === phase.id);
      return phaseRepetitions.length >= requiredRepeats && phaseRepetitions.slice(0, requiredRepeats).every((item) => options.require_all_green === false || asRecord(item.match as Json).allGreen === true);
    });
  }
  if (question.question_type === "READ_ALOUD") return asRecord(value as Json).completed === true;
  if (question.question_type === "PRONUNCIATION") {
    const opts = asRecord(question.options) as { level?: string; targets?: unknown[]; max_attempts?: number };
    const level = opts.level === "sentence" || opts.level === "paragraph" ? "sentence" : "word";
    const targets = Array.isArray(opts.targets) ? opts.targets.map((t) => asRecord(t as Json)) : [];
    const valRecord = asRecord(value as Json);
    const results = asRecord(valRecord.results as Json);
    const attemptsUsed = asRecord(valRecord.attemptsUsed as Json);
    const assessments = asRecord(valRecord.assessments as Json);

    if (valRecord.passed === true || Number(valRecord.accuracy ?? 0) > 0) return true;

    if (targets.length === 0) {
      return Object.keys(attemptsUsed).length > 0 || Object.keys(results).length > 0;
    }

    if (level === "word") {
      return targets.every((t) => {
        const id = String(t.id ?? "");
        const used = Number(attemptsUsed[id] ?? 0);
        return used > 0 || assessments[id] !== undefined;
      });
    } else {
      const usedPassage = Number(attemptsUsed["__passage__"] ?? 0);
      return usedPassage > 0 || assessments["__passage__"] !== undefined;
    }
  }
  if (isWritingQuestionType(question.question_type)) {
    return resolveWritingOutcome(value).hasText;
  }
  if (question.question_type === "LISTEN_AND_SELECT" || question.question_type === "SOUND_DISCRIMINATION") {
    return value !== undefined && value !== null && String(value).trim() !== "";
  }
  if (question.question_type === "NOTE_TAKING_CHALLENGE") {
    const correct = asRecord(question.correct_answer);
    const given = asRecord(value as Json);
    const keys = Object.keys(correct);
    return keys.length > 0 && keys.every((k) => Boolean(given[k]));
  }
  return true;
}

function answerText(question: QuizQuestion): string {
  if (question.question_type === "IPA_PRACTICE") {
    const correct = asRecord(question.correct_answer);
    const options = asRecord(question.options);
    const items = Array.isArray(options.items) ? options.items.map(item => asRecord(item as Json)) : [];
    return items.map((item, index) => `${index + 1}. ${String(item.expected ?? correct[String(item.id)] ?? "")}`).join(" · ");
  }
  if (question.question_type === "STRESS_PICKER") {
    const opts = asRecord(question.options);
    const syllables = Array.isArray(opts.syllables) ? opts.syllables.map(item => asRecord(item as Json)) : [];
    const index = Number(question.correct_answer);
    const syllable = syllables[index];
    return `${String(opts.word ?? "Word")} · syllable ${index + 1}${syllable?.ipa ? ` (/${String(syllable.ipa)}/)` : ""}`;
  }
  if (question.question_type === "ACCENT_IDENTIFY") return question.correct_answer === "us" ? "American English" : "British English";
  if (question.question_type === "MCQ") {
    const opts = asRecord(question.options);
    const key = String(question.correct_answer);
    return `${key}. ${opts[key] ?? ""}`;
  }
  if (question.question_type === "TRUE_FALSE") return String(question.correct_answer);
  if (question.question_type === "FILL") {
    return Array.isArray(question.correct_answer) ? question.correct_answer.join(", ") : String(question.correct_answer);
  }
  if (question.question_type === "MATCHING") {
    if (Array.isArray(question.correct_answer)) {
      return (question.correct_answer as Array<{ a: number; b: string }>)
        .map((pair) => `${pair.a} → ${pair.b}`)
        .join(", ");
    }
    return Object.entries(asRecord(question.correct_answer))
      .map(([k, v]) => `${k} → ${v}`)
      .join(", ");
  }
  if (question.question_type === "ERROR_CORRECTION") {
    const opts = asRecord(question.options);
    const mode = String(opts.mode ?? "rewrite");
    const correct = asRecord(question.correct_answer);
    if (mode === "spot_and_fix") {
      return `"${correct.error_span ?? ""}" → "${correct.correction ?? ""}"`;
    }
    return String(correct.correction ?? "");
  }
  if (question.question_type === "REORDERING") {
    const opts = asRecord(question.options) as { items?: unknown[]; level?: string };
    const items = Array.isArray(opts.items) ? opts.items.map((item) => asRecord(item as Json)) : [];
    const byId = new Map(items.map((item) => [String(item.id), String(item.text ?? "")]));
    const correctOrder = Array.isArray(question.correct_answer) ? question.correct_answer.map(String) : [];
    const separator = opts.level === "word" ? " " : " → ";
    return correctOrder.map((id) => byId.get(id) ?? "").join(separator);
  }
  if (question.question_type === "MULTIPLE_SELECT") {
    const opts = asRecord(question.options);
    const correct = Array.isArray(question.correct_answer) ? question.correct_answer.map(String).sort() : [];
    return correct.map((key) => `${key}. ${opts[key] ?? ""}`).join(", ");
  }
  if (question.question_type === "DRAG_DROP") {
    const opts = asRecord(question.options) as { items?: unknown[] };
    const items = Array.isArray(opts.items) ? opts.items.map((item) => asRecord(item as Json)) : [];
    const byId = new Map(items.map((item) => [String(item.id), String(item.text ?? "")]));
    const correct = asRecord(question.correct_answer);
    return Object.entries(correct).map(([itemId, target]) => `${byId.get(itemId) ?? ""} → ${target}`).join(", ");
  }
  if (question.question_type === "PRONUNCIATION") {
    const opts = asRecord(question.options) as { targets?: unknown[] };
    const targets = Array.isArray(opts.targets) ? opts.targets.map((t) => asRecord(t as Json)) : [];
    return targets.map((t) => String(t.text ?? "")).join(", ");
  }
  if (question.question_type === "SUMMARIZATION") {
    const opts = asRecord(question.options);
    return String(opts.sample_answer ?? "A concise summary of the passage.");
  }
  if (question.question_type === "INFERENCE_DETECTION") {
    const opts = asRecord(question.options);
    const key = String(question.correct_answer);
    return `${key}. ${opts[key] ?? ""}`;
  }
  if (question.question_type === "PARAPHRASE_ID") {
    const opts = asRecord(question.options) as { choices?: Record<string, unknown> };
    const choices = asRecord(opts.choices as Json);
    const key = String(question.correct_answer);
    return `${key}. ${choices[key] ?? ""}`;
  }
  if (question.question_type === "HEADINGS_MATCHING") {
    const opts = asRecord(question.options) as { paragraphs?: unknown[]; headings?: unknown[] };
    const paragraphs = Array.isArray(opts.paragraphs) ? opts.paragraphs.map((p) => asRecord(p as Json)) : [];
    const headings = Array.isArray(opts.headings) ? opts.headings.map((h) => asRecord(h as Json)) : [];
    const hMap = new Map(headings.map((h) => [String(h.id), String(h.text ?? "")]));
    const correct = asRecord(question.correct_answer);
    return Object.entries(correct).map(([pId, hId]) => `[Paragraph ${pId}]: ${hMap.get(String(hId)) ?? hId}`).join(" | ");
  }
  if (question.question_type === "SKIM_CHALLENGE") {
    const opts = asRecord(question.options) as { questions?: unknown[] };
    const subQuestions = Array.isArray(opts.questions) ? opts.questions.map((q) => asRecord(q as Json)) : [];
    const correct = asRecord(question.correct_answer);
    return subQuestions.map((q) => {
      const qId = String(q.id);
      const qText = String(q.question_text ?? "");
      const qChoices = asRecord(q.options as Json);
      const ansKey = String(correct[qId]);
      return `Q: ${qText} → ${ansKey}. ${qChoices[ansKey] ?? ""}`;
    }).join(" | ");
  }
  if (question.question_type === "SOUND_DISCRIMINATION") {
    const opts = asRecord(question.options);
    const rounds = Array.isArray(opts.rounds) ? opts.rounds.map(item => asRecord(item as Json)) : [];
    if (rounds.length) {
      const configuredAnswer = question.correct_answer;
      const answers = configuredAnswer && typeof configuredAnswer === "object" && !Array.isArray(configuredAnswer)
        ? asRecord(configuredAnswer as Json)
        : {};
      return rounds.map((round, index) => {
        const expected = String(answers[String(round.id ?? round.chart_pair_id ?? "")] ?? round.correct_answer ?? configuredAnswer ?? "");
        const words = Array.isArray(round.pairs) ? round.pairs.map(item => asRecord(item as Json)) : [];
        const correct = words.find(word => String(word.word_id ?? word.id ?? "") === expected);
        const pairLabel = words.map(word => String(word.word ?? "")).join(" / ");
        return `${index + 1}. ${pairLabel} → ${String(correct?.word ?? expected)}${correct?.phonetic ? ` (${String(correct.phonetic)})` : ""}`;
      }).join(" · ");
    }
  }
  return "";
}

function ipaPracticeResultItems(question: QuizQuestion, value: unknown) {
  const options = asRecord(question.options);
  const answers = asRecord(value as Json);
  const expected = asRecord(question.correct_answer);
  const items = Array.isArray(options.items) ? options.items.map((item) => asRecord(item as Json)) : [];
  const mode = String(options.mode ?? "conversion");
  return items.map((item, index) => {
    const id = String(item.id ?? `item-${index + 1}`);
    const given = String(answers[id] ?? "").trim();
    const chosenAccent = String(answers[`__accent:${id}`] ?? item.accent ?? options.accent ?? "uk") === "us" ? "us" : "uk";
    const expectedByAccent = asRecord(item.expected_by_accent as Json);
    const target = String((mode === "listen-build" ? expectedByAccent[chosenAccent] : undefined) ?? item.expected ?? expected[id] ?? "").trim();
    const correct = mode === "listen-build"
      ? normalizeListenBuildIpaAnswer(given) === normalizeListenBuildIpaAnswer(target)
      : mode === "conversion" && item.direction === "word-to-ipa"
      ? normalizeIpaAnswer(given) === normalizeIpaAnswer(target)
      : mode === "conversion" || mode === "compare"
        ? normalizeWordAnswer(given) === normalizeWordAnswer(target)
        : given.toLowerCase() === target.toLowerCase();
    return { id, index: index + 1, correct };
  });
}

// ── Score history chart ──
function ScoreHistory({ attempts, total, onSelectAttempt, selectedAttemptId }: { attempts: PastAttempt[]; total: number; onSelectAttempt?: (attempt: PastAttempt) => void; selectedAttemptId?: string | null }) {
  if (!attempts.length) return null;
  const last5 = attempts.slice(-5).map((attempt) => {
    const normalized = normalizeDisplayScore(attempt.score, attempt.total, total);
    return { ...attempt, ...normalized };
  });
  const best = Math.max(...last5.map((a) => a.score));
  const latest = last5[last5.length - 1];
  const latestPercent = total ? Math.round((latest.score / total) * 100) : 0;

  return (
    <div className="mb-6 rounded-[20px] border border-[var(--br-surface-strong)] bg-surface p-5 shadow-[var(--br-shadow)]">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp size={16} className="text-[var(--br-chart-primary)]" />
          <h2 className="text-sm font-extrabold">Your score history</h2>
        </div>
        <span className="text-xs text-[var(--br-text-muted)]">{last5.length} attempt{last5.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Bar chart */}
      <div className="flex items-end gap-2 h-16">
        {last5.map((attempt, i) => {
          const percent = attempt.total ? (attempt.score / attempt.total) * 100 : 0;
          const isBest = attempt.score === best;
          const isLatest = i === last5.length - 1;
          return (
            <div key={i} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-xs font-medium text-[var(--br-text-muted)]">{attempt.score}</span>
              <div className="w-full rounded-t-sm" style={{
                height: `${Math.max(percent, 6)}%`,
                maxHeight: "100%",
                backgroundColor: isLatest ? "var(--br-chart-primary)" : isBest ? "var(--br-success)" : undefined,
                opacity: isLatest ? 1 : 0.35,
                background: isLatest
                  ? undefined
                  : "var(--br-text-muted)"
              }} />
            </div>
          );
        })}
      </div>

      {/* X-axis labels */}
      <div className="mt-1 flex gap-2">
        {last5.map((attempt, i) => (
          <div key={i} className="flex-1 text-center">
            <span className="text-xs text-[var(--br-text-muted)]">
              {new Date(attempt.completedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
            </span>
          </div>
        ))}
      </div>

      {/* Summary line */}
      <div className="mt-3 flex items-center gap-3 border-t border-[var(--br-surface-strong)] pt-3 text-xs text-[var(--br-text-muted)]">
        <span>Latest: <strong className={latestPercent >= 80 ? "text-[var(--br-chart-secondary)]" : latestPercent >= 50 ? "text-[var(--br-dark-card)]" : "text-[var(--br-danger)]"}>{latest.score}/{total} ({latestPercent}%)</strong></span>
        <span>·</span>
        <span>Best: <strong className="text-[var(--br-dark-card)]">{best}/{total}</strong></span>
        {last5.length >= 2 && last5[last5.length - 1].score > last5[last5.length - 2].score && (
          <>
            <span>·</span>
            <span className="text-[var(--br-chart-secondary)] font-medium">↑ Improving!</span>
          </>
        )}
      </div>
      {onSelectAttempt ? (
        <div className="mt-4 grid max-h-72 gap-2 overflow-y-auto border-t border-[var(--br-surface-strong)] pt-3 pr-1">
          {[...attempts].reverse().map((attempt, index) => (
            <button type="button" key={attempt.id ?? `${attempt.completedAt}-${index}`} onClick={() => onSelectAttempt(attempt)} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition hover:border-violet-300 hover:bg-violet-50 ${selectedAttemptId && attempt.id === selectedAttemptId ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white"}`}>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold text-slate-700">{new Date(attempt.completedAt).toLocaleString()}</span>
                <span className="mt-0.5 block text-[11px] text-slate-500">View answers and saved feedback</span>
              </span>
              <strong className="shrink-0 text-xs text-ink">{normalizeDisplayScore(attempt.score, attempt.total, total).score}/{total}</strong>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function QuizPlayer({
  quizId,
  questions: sourceQuestions,
  pastAttempts = [],
  isGuest = false,
  timerMinutes = null
  , courseItemId = null
}: {
  quizId: string;
  questions: QuizQuestion[];
  pastAttempts?: PastAttempt[];
  isGuest?: boolean;
  timerMinutes?: number | null;
  courseItemId?: string | null;
}) {
  const [attemptSeed, setAttemptSeed] = useState("");
  const questions = useMemo(() => attemptSeed
    ? sourceQuestions.map(question => refreshIpaQuestionForAttempt(question, `${attemptSeed}:${question.id}`))
    : sourceQuestions, [sourceQuestions, attemptSeed]);
  const draftKey = `brenup:quiz-draft:${quizId}`;
  const [answers, setAnswers] = useState<Record<string, unknown>>(() => {
    if (timerMinutes || typeof window === "undefined") return {};
    try { return JSON.parse(window.sessionStorage.getItem(draftKey) ?? "{}") as Record<string, unknown>; } catch { return {}; }
  });
  const [submitted, setSubmitted] = useState(false);
  const [allAttempts, setAllAttempts] = useState<PastAttempt[]>(pastAttempts);
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showPopup, setShowPopup] = useState(false);
  const [guestAttempt, setGuestAttempt] = useState<PendingAttempt | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [reviewMode, setReviewMode] = useState<"overview" | "detail">("overview");
  const [soundReviewRoundIndex, setSoundReviewRoundIndex] = useState<number | undefined>();
  const [ipaReviewItemIndex, setIpaReviewItemIndex] = useState<number | undefined>();
  const [evaluationMode, setEvaluationMode] = useState<EvaluationMode | null>(null);
  const [showEvaluationDialog, setShowEvaluationDialog] = useState(false);
  const [autoGradingActive, setAutoGradingActive] = useState(false);
  const [aiTemporarilyUnavailable, setAiTemporarilyUnavailable] = useState(false);
  const [showAiUnavailableDialog, setShowAiUnavailableDialog] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(() => timerMinutes ? timerMinutes * 60 : null);
  const attemptStartRef = useRef(Date.now());
  const submissionKeyRef = useRef<string | null>(null);
  const pronunciationAutoSubmitRef = useRef(false);
  const currentAttemptIdRef = useRef<string | null>(null);
  const currentAttemptDateRef = useRef<string | null>(null);
  const finalizedAttemptListedRef = useRef(false);
  const [isPending, startTransition] = useTransition();
  const [streakPopupDismissed, setStreakPopupDismissed] = useState(false);
  const celebratedRef = useRef(false);
  const handleQuestionResult = useCallback((result: "correct" | "wrong" | "partial") => {
    if (result === "correct") playCorrect();
    else if (result === "partial") playPartial();
    else playWrong();
  }, []);
  const handleAiUnavailable = useCallback(() => {
    setAiTemporarilyUnavailable(true);
    setEvaluationMode(null);
    setAutoGradingActive(false);
    setShowAiUnavailableDialog(true);
  }, []);
  const answered = questions.every((question) => hasAnswer(question, answers[question.id]));
  const isPronunciationOnly = questions.length > 0 && questions.every((question) => question.question_type === "PRONUNCIATION");
  const hasSubjectiveQuestions = questions.some((question) => isWritingQuestionType(question.question_type));
  const configuredEvaluationModes = allowedEvaluationModes(questions);
  const availableEvaluationModes = aiTemporarilyUnavailable
    ? configuredEvaluationModes.filter((mode) => mode !== "AI_FEEDBACK")
    : configuredEvaluationModes;
  const subjectiveQuestion = questions.find((question) => isWritingQuestionType(question.question_type));
  const gradingOptions = subjectiveQuestion ? asRecord(subjectiveQuestion.options) : {};
  const maxAttempts = Math.max(0, Number(gradingOptions.max_attempts ?? 0) || 0);
  const modeLimits = (Object.fromEntries(((["AI_FEEDBACK", "SELF_GRADED", "TEACHER_REVIEW"] as EvaluationMode[]).map((mode) => [mode, { limit: evaluationQuota(gradingOptions, mode), used: modeUsesFromAttempts(allAttempts, mode) }]))) as Partial<Record<EvaluationMode, { limit: number; used: number }>>);
  const historicalReviewOnly = Boolean(
    selectedAttemptId && allAttempts.some((attempt) => attempt.id === selectedAttemptId) && selectedAttemptId !== allAttempts.at(-1)?.id
  );
  const subjectiveQuestions = questions.filter((question) => isWritingQuestionType(question.question_type));
  const gradingCompletedCount = subjectiveQuestions.filter((question) => resolveWritingOutcome(answers[question.id]).hasChosenMode).length;
  const totalPoints = questions.reduce((sum, question) => sum + questionTotal(question), 0);
  const currentScore = questions.reduce((sum, question) => sum + questionScore(question, answers[question.id]), 0);
  const score = submitted ? currentScore : 0;
  // True once the quiz has been submitted but at least one writing question still hasn't
  // reached a final grading outcome (no mode chosen yet, or a teacher-review still pending).
  // While this is true, the score/percentage/confetti are not final and should not be shown/fired.
  const hasPendingWritingGrading = submitted && questions.some(
    (question) => isWritingQuestionType(question.question_type) && isAwaitingResolution(answers[question.id])
  );
  // Self-grading is a learner's own honest self-assessment, not an independent evaluation — it should
  // never, on its own, be the basis for a celebration. If literally every question in the quiz is a
  // self-graded writing question, confetti is suppressed even at 100%. A quiz mixing self-graded
  // questions with objective/AI/teacher-graded ones is unaffected — the celebration is simply not
  // "caused by" the self-graded portion.
  const isSelfGradedOnly = questions.length > 0 && questions.every((question) => {
    if (!isWritingQuestionType(question.question_type)) return false;
    return asWritingValue(answers[question.id]).mode === "SELF_GRADED";
  });
  const bestStreak = submitted ? computeBestStreak(questions, answers) : 0;
  const currentQuestion = questions[currentIndex];
  const isListenBuildActivity = questions.length === 1
    && questions[0]?.question_type === "IPA_PRACTICE"
    && asRecord(questions[0].options).mode === "listen-build";
  const currentAnswered = currentQuestion ? hasAnswer(currentQuestion, answers[currentQuestion.id]) : false;
  const answeredCount = questions.filter((question) => hasAnswer(question, answers[question.id])).length;
  const progressPercent = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
  const encouragement = submitted
      ? score >= totalPoints * 0.8
      ? "Excellent control. You’re building real accuracy."
      : score >= totalPoints * 0.5
      ? "Good effort. Review the red answers and your next attempt will be sharper."
      : "This is useful data, not failure. Learn from the corrections and try again."
    : currentIndex === 0
    ? "Start calm. One question at a time."
    : progressPercent >= 80
    ? "Final stretch. Stay precise."
    : progressPercent >= 45
    ? "Nice rhythm. Keep your attention steady."
    : "Good start. Trust what you know.";
  const timeTakenSeconds = Math.max(0, Math.round((Date.now() - attemptStartRef.current) / 1000));
  const timerUrgent = remainingSeconds !== null && remainingSeconds <= 60;

  useEffect(() => {
    if (timerMinutes || submitted) return;
    try { window.sessionStorage.setItem(draftKey, JSON.stringify(answers)); } catch { /* Storage is a convenience, never a blocker. */ }
  }, [answers, draftKey, submitted, timerMinutes]);

  useEffect(() => {
    if (!submitted) return;
    try { window.sessionStorage.removeItem(draftKey); } catch { /* no-op */ }
  }, [draftKey, submitted]);

  function formatTime(totalSeconds: number) {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${String(seconds).padStart(2, "0")}`;
  }

  function reset() {
    try { window.sessionStorage.removeItem(draftKey); } catch { /* no-op */ }
    setAnswers({});
    setAttemptSeed(crypto.randomUUID());
    setSubmitted(false);
    setShowPopup(false);
    setGuestAttempt(null);
    setCurrentIndex(0);
    setReviewMode("overview");
    setSoundReviewRoundIndex(undefined);
    setEvaluationMode(null);
    setShowEvaluationDialog(false);
    setAutoGradingActive(false);
    setAiTemporarilyUnavailable(false);
    setShowAiUnavailableDialog(false);
    pronunciationAutoSubmitRef.current = false;
    setRemainingSeconds(timerMinutes ? timerMinutes * 60 : null);
    attemptStartRef.current = Date.now();
    submissionKeyRef.current = null;
    currentAttemptIdRef.current = null;
    currentAttemptDateRef.current = null;
    setSelectedAttemptId(null);
    finalizedAttemptListedRef.current = false;
    setStreakPopupDismissed(false);
    celebratedRef.current = false;
  }

  function reviewPastAttempt(attempt: PastAttempt) {
    if (!attempt.answers || typeof attempt.answers !== "object" || Array.isArray(attempt.answers)) return;
    setAnswers(attempt.answers as Record<string, unknown>);
    setSubmitted(true);
    setCurrentIndex(0);
    setReviewMode("overview");
    setSoundReviewRoundIndex(undefined);
    setEvaluationMode(null);
    setShowEvaluationDialog(false);
    setAutoGradingActive(false);
    setShowAiUnavailableDialog(false);
    setSelectedAttemptId(attempt.id ?? null);
    currentAttemptIdRef.current = attempt.id ?? null;
    currentAttemptDateRef.current = attempt.completedAt;
    finalizedAttemptListedRef.current = true;
    setMessage(`Viewing attempt from ${new Date(attempt.completedAt).toLocaleString()}.`);
  }

  // Fire a one-time confetti + chime celebration once the final score is revealed and it's a strong
  // result. Held back entirely while any writing question is still awaiting a grading-mode choice or
  // a pending teacher grade (hasPendingWritingGrading) — the tally isn't final yet, so an early
  // confetti burst driven only by draft text or objectively-graded questions would be premature.
  // Re-armed (celebratedRef reset) whenever a question transitions out of "pending" so that an AI
  // score landing, or a teacher grade being revealed later, can still trigger the celebration the
  // first time the *complete* tally crosses the threshold — not just at the original submit click.
  const prevPendingRef = useRef(hasPendingWritingGrading);
  useEffect(() => {
    if (prevPendingRef.current && !hasPendingWritingGrading) {
      celebratedRef.current = false;
    }
    prevPendingRef.current = hasPendingWritingGrading;
  }, [hasPendingWritingGrading]);

  useEffect(() => {
    if (!submitted || hasPendingWritingGrading || isSelfGradedOnly || celebratedRef.current) return;
    if (totalPoints > 0 && score / totalPoints >= CELEBRATION_SCORE_THRESHOLD) {
      celebratedRef.current = true;
      fireCompletionConfetti();
      playCelebration();
    }
  }, [submitted, hasPendingWritingGrading, isSelfGradedOnly, score, totalPoints]);

  useEffect(() => {
    if (!submitted || !hasSubjectiveQuestions || hasPendingWritingGrading || autoGradingActive || finalizedAttemptListedRef.current) return;
    finalizedAttemptListedRef.current = true;
    setAllAttempts((current) => [
      ...current,
      { id: currentAttemptIdRef.current ?? undefined, score, total: totalPoints, completedAt: currentAttemptDateRef.current ?? new Date().toISOString(), answers: answers as Json },
    ]);
    setMessage("Quiz attempt saved.");
  }, [answers, autoGradingActive, hasPendingWritingGrading, hasSubjectiveQuestions, score, submitted, totalPoints]);

  function goToQuestion(nextIndex: number) {
    const safeIndex = Math.max(0, Math.min(questions.length - 1, nextIndex));
    setCurrentIndex(safeIndex);
    if (questions[safeIndex]?.question_type !== "SOUND_DISCRIMINATION") setSoundReviewRoundIndex(undefined);
    if (submitted) setReviewMode("detail");
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>) {
    if (questions[currentIndex]?.question_type === "SHADOWING") return;
    const start = touchStartRef.current;
    if (!start) return;
    const touch = event.touches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) > 12 && Math.abs(deltaX) > Math.abs(deltaY)) event.preventDefault();
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (questions[currentIndex]?.question_type === "SHADOWING") return;
    if (!start) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
    if (deltaX < 0) goToQuestion(currentIndex + 1);
    if (deltaX > 0) goToQuestion(currentIndex - 1);
  }

  function resumeSavedAttemptGrading(mode: EvaluationMode) {
    setEvaluationMode(mode);
    setShowEvaluationDialog(false);
    setAutoGradingActive(mode === "AI_FEEDBACK" || mode === "TEACHER_REVIEW");
    const nextIndex = questions.findIndex((question) =>
      isWritingQuestionType(question.question_type) && isAwaitingResolution(answers[question.id])
    );
    if (nextIndex >= 0) {
      setReviewMode("detail");
      setCurrentIndex(nextIndex);
    }
  }

  const submit = useCallback((modeOverride?: EvaluationMode) => {
    if (submitted) return;
    if (maxAttempts > 0 && allAttempts.length >= maxAttempts) {
      setMessage(`You have used all ${maxAttempts} attempts for this activity.`);
      return;
    }
    const selectedMode = modeOverride ?? evaluationMode;
    if (hasSubjectiveQuestions && !selectedMode) {
      setShowEvaluationDialog(true);
      return;
    }
    if (selectedMode) setEvaluationMode(selectedMode);
    setShowEvaluationDialog(false);
    const finalScore = questions.reduce((sum, question) => sum + questionScore(question, answers[question.id]), 0);
    const finalTotal = questions.reduce((sum, question) => sum + questionTotal(question), 0);
    const finalTimeTakenSeconds = Math.max(0, Math.round((Date.now() - attemptStartRef.current) / 1000));
    const beginSubmittedView = () => {
      setSubmitted(true);
      setAutoGradingActive(selectedMode === "AI_FEEDBACK" || selectedMode === "TEACHER_REVIEW");
      const firstPendingIdx = questions.findIndex(
        (q) => isWritingQuestionType(q.question_type) && isAwaitingResolution(answers[q.id])
      );
      if (firstPendingIdx !== -1) {
        setReviewMode("detail");
        setCurrentIndex(firstPendingIdx);
      } else {
        setReviewMode("overview");
      }
    };

    if (isGuest) {
      beginSubmittedView();
      setGuestAttempt({ quizId, score: finalScore, total: finalTotal, answers: answers as Record<string, unknown> });
      setShowPopup(true);
      return;
    }
    startTransition(async () => {
      try {
        if (!submissionKeyRef.current) submissionKeyRef.current = crypto.randomUUID();
        const saved = await recordQuizAttempt({ quizId, score: finalScore, total: finalTotal, answers, timeTakenSeconds: finalTimeTakenSeconds, courseItemId, submissionKey: submissionKeyRef.current });
        currentAttemptIdRef.current = saved.attemptId;
        currentAttemptDateRef.current = new Date().toISOString();
        setSelectedAttemptId(saved.attemptId);
        beginSubmittedView();
        if (saved.status === "FINALIZED") {
          finalizedAttemptListedRef.current = true;
          setAllAttempts((prev) => [
            ...prev,
            { id: saved.attemptId, score: finalScore, total: finalTotal, completedAt: currentAttemptDateRef.current ?? new Date().toISOString(), answers: answers as Json }
          ]);
          setMessage("Quiz attempt saved.");
        } else {
          setMessage("Responses saved. Your final result will appear when grading is complete.");
        }
      } catch (error) {
        pronunciationAutoSubmitRef.current = false;
        setEvaluationMode(null);
        setAutoGradingActive(false);
        setMessage(error instanceof Error ? error.message : "Could not save quiz attempt.");
      }
    });
  }, [allAttempts.length, answers, courseItemId, evaluationMode, hasSubjectiveQuestions, isGuest, maxAttempts, questions, quizId, submitted]);

  useEffect(() => {
    if (!isPronunciationOnly || !answered || submitted || pronunciationAutoSubmitRef.current) return;
    pronunciationAutoSubmitRef.current = true;
    submit();
  }, [answered, isPronunciationOnly, submitted, submit]);

  useEffect(() => {
    if (!submitted || !autoGradingActive || !evaluationMode || evaluationMode === "SELF_GRADED") return;
    const nextIndex = questions.findIndex((question) =>
      isWritingQuestionType(question.question_type) && !resolveWritingOutcome(answers[question.id]).hasChosenMode
    );
    if (nextIndex >= 0) {
      setReviewMode("detail");
      setCurrentIndex(nextIndex);
    } else {
      setAutoGradingActive(false);
      setReviewMode("overview");
    }
  }, [answers, autoGradingActive, evaluationMode, questions, submitted]);

  useEffect(() => {
    if (!timerMinutes || submitted) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((current) => {
        if (current === null) return null;
        if (current <= 1) {
          window.clearInterval(interval);
          window.setTimeout(() => submit(), 0);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerMinutes, submitted, submit]);

  return (
    <>
    <div className="space-y-4">
      {/* Score history — shown before starting if they have attempts */}
      {allAttempts.length > 0 && !submitted && (
        <ScoreHistory attempts={allAttempts} total={totalPoints} onSelectAttempt={reviewPastAttempt} selectedAttemptId={selectedAttemptId} />
      )}

      {!isListenBuildActivity ? <div className="rounded-[20px] border border-[var(--br-surface-strong)] bg-surface p-4 shadow-[var(--br-shadow)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[var(--br-chart-primary)]">Question {currentIndex + 1} of {questions.length}</p>
            <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-[var(--br-text-muted)]"><Sparkles size={15} className="text-[var(--br-chart-primary)]" /> {encouragement}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {remainingSeconds !== null ? (
              <div className={`rounded-full px-3 py-1.5 text-sm font-extrabold ${timerUrgent ? "bg-[var(--br-danger)]/10 text-[var(--br-danger)]" : "bg-[var(--br-success)]/10 text-[var(--br-chart-secondary)]"}`}>
                {formatTime(remainingSeconds)}
              </div>
            ) : null}
            {submitted && hasPendingWritingGrading ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--br-achievement)]/10 px-3 py-1.5 text-sm font-extrabold text-[var(--br-text-muted)]">
                <Loader2 size={14} className="animate-spin" /> Pending grading
              </span>
            ) : submitted ? (
              <span className="relative inline-block rounded-full bg-[var(--br-chart-primary)]/10 px-3 py-1.5 text-sm font-extrabold text-[var(--br-chart-primary)]">
                {score}/{totalPoints}
                <StreakPopup
                  streak={!streakPopupDismissed && bestStreak >= NOTABLE_STREAK_THRESHOLD ? bestStreak : 0}
                  onDismiss={() => setStreakPopupDismissed(true)}
                />
              </span>
            ) : (
              <div className="rounded-full bg-[var(--br-canvas-elevated)] px-3 py-1.5 text-sm font-extrabold text-[var(--br-dark-card)]">{answeredCount}/{questions.length} answered</div>
            )}
            <SoundToggle />
          </div>
        </div>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200 ring-1 ring-slate-300/70" role="progressbar" aria-label="Questions answered" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
          <div className="h-full rounded-full bg-[#6c3bff] shadow-[0_0_8px_rgba(108,59,255,0.45)] transition-all duration-500" style={{ width: `${progressPercent}%` }} />
        </div>
      </div> : null}

      {submitted && hasPendingWritingGrading && reviewMode === "overview" ? (
        <div className="rounded-[16px] border border-[var(--br-achievement)]/30 bg-[var(--br-achievement)]/5 p-4 text-sm font-semibold text-[var(--br-text-muted)]">
          Your responses are saved. Choose how you&apos;d like each one evaluated below — your final score
          will be ready once every question has been graded.
        </div>
      ) : null}

      {submitted && !autoGradingActive && reviewMode === "overview" ? (
        <ResultsOverview
          questions={questions}
          answers={answers}
          score={score}
          total={totalPoints}
          encouragement={encouragement}
          timeTakenSeconds={timerMinutes ? timeTakenSeconds : undefined}
          bestStreak={bestStreak}
          onSelectQuestion={(index, roundIndex, itemIndex) => { setSoundReviewRoundIndex(roundIndex); setIpaReviewItemIndex(itemIndex); goToQuestion(index); }}
          onRetake={reset}
          headerExtra={
            isGuest ? (
              <button
                type="button"
                onClick={() => setShowPopup(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-[14px] bg-[var(--br-dark-card)] px-4 py-2.5 text-sm font-extrabold text-on-dark"
              >
                Save this score →
              </button>
            ) : null
          }
        />
      ) : null}

      {submitted && !autoGradingActive && reviewMode === "detail" ? (
        <button
          type="button"
          onClick={() => setReviewMode("overview")}
          className="inline-flex items-center gap-2 rounded-[14px] border border-[var(--br-surface-strong)] bg-surface px-4 py-2 text-sm font-bold text-[var(--br-text-muted)] shadow-[var(--br-shadow)] hover:bg-[var(--br-canvas-elevated)]"
        >
          <ChevronLeft size={16} /> Back to overview ({score}/{totalPoints})
        </button>
      ) : null}

      {/* Score history — also shown after submitting, now including the new attempt */}
      {submitted && allAttempts.length > 0 && (
        <ScoreHistory attempts={allAttempts} total={totalPoints} onSelectAttempt={reviewPastAttempt} selectedAttemptId={selectedAttemptId} />
      )}

      {autoGradingActive ? (
        <div className="rounded-[20px] border border-[var(--br-chart-primary)]/20 bg-surface p-6 text-center shadow-[var(--br-shadow)]" role="status" aria-live="polite">
          <Loader2 className="mx-auto size-8 animate-spin text-[var(--br-chart-primary)]" />
          <h3 className="mt-3 text-lg font-extrabold text-ink">{evaluationMode === "AI_FEEDBACK" ? "Reviewing your responses" : "Sending your responses to your teacher"}</h3>
          <p className="mt-1 text-sm text-[var(--br-text-muted)]">{gradingCompletedCount} of {subjectiveQuestions.length} responses prepared</p>
          <div className="mx-auto mt-4 h-2.5 max-w-md overflow-hidden rounded-full bg-slate-200 ring-1 ring-slate-300/70">
            <div className="h-full rounded-full bg-[#6c3bff] transition-all duration-500" style={{ width: `${subjectiveQuestions.length ? Math.round(gradingCompletedCount / subjectiveQuestions.length * 100) : 0}%` }} />
          </div>
        </div>
      ) : null}

      {!submitted || reviewMode === "detail" ? (
      <>
      <div
        className={autoGradingActive ? "hidden" : "overflow-hidden"}
        style={{ touchAction: "pan-y" }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => { touchStartRef.current = null; }}
      >
        {currentQuestion ? (
          <ActivityEvaluationModeContext.Provider value={evaluationMode || historicalReviewOnly ? { mode: evaluationMode, reviewOnly: historicalReviewOnly, onAiUnavailable: handleAiUnavailable } : null}>
            <QuestionCard
              key={`${currentQuestion.id}:${selectedAttemptId ?? "new"}`}
              question={currentQuestion}
              value={answers[currentQuestion.id]}
              submitted={submitted}
              questionPosition={currentIndex}
              questionCount={questions.length}
              onNavigateQuestion={goToQuestion}
              soundDiscriminationReviewRoundIndex={currentQuestion.question_type === "SOUND_DISCRIMINATION" ? soundReviewRoundIndex : undefined}
              ipaReviewItemIndex={currentQuestion.question_type === "IPA_PRACTICE" ? ipaReviewItemIndex : undefined}
              onIpaReviewItemSelect={setIpaReviewItemIndex}
              onChange={(value) => setAnswers((current) => ({ ...current, [currentQuestion.id]: value }))}
              onResult={handleQuestionResult}
              quizId={quizId}
              onFinishShadowing={() => {
                if (currentIndex < questions.length - 1) setCurrentIndex((index) => Math.min(questions.length - 1, index + 1));
                else submit();
              }}
              finishPending={isPending}
            />
          </ActivityEvaluationModeContext.Provider>
        ) : null}
      </div>

      {!isListenBuildActivity && !autoGradingActive && currentQuestion?.question_type !== "STRESS_PICKER" && (submitted || currentQuestion?.question_type !== "SHADOWING") ? <div className="flex flex-nowrap items-center justify-between gap-2 rounded-[20px] border border-[var(--br-surface-strong)] bg-surface p-2.5 shadow-[var(--br-shadow)] sm:gap-3 sm:p-3">
        <button
          type="button"
          onClick={() => goToQuestion(currentIndex - 1)}
          disabled={currentIndex === 0}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-2.5 py-2 text-xs font-bold text-[var(--br-text-muted)] hover:bg-surface disabled:opacity-35 sm:gap-2 sm:px-4 sm:text-sm"
        >
          <ChevronLeft size={16} /> Previous
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-0.5 overflow-hidden sm:gap-1">
          {questions.map((question, questionIndex) => {
            const done = hasAnswer(question, answers[question.id]);
            const manyQuestions = questions.length > 14;
            return (
              <button
                key={question.id}
                type="button"
                onClick={() => goToQuestion(questionIndex)}
                aria-label={`Go to question ${questionIndex + 1}`}
                className={`${manyQuestions ? "size-1.5 sm:size-2" : "size-2 sm:size-2.5"} rounded-full transition-all ${
                  questionIndex === currentIndex
                    ? manyQuestions ? "w-4 bg-[var(--br-chart-primary)] sm:w-5" : "w-5 bg-[var(--br-chart-primary)] sm:w-7"
                    : done
                    ? "bg-[var(--br-success)]"
                    : "bg-[var(--br-border)] hover:bg-[var(--br-text-muted)]"
                }`}
              />
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => goToQuestion(currentIndex + 1)}
          disabled={currentIndex === questions.length - 1}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--br-dark-card)] px-2.5 py-2 text-xs font-extrabold text-on-dark hover:bg-[var(--br-chart-primary)] disabled:opacity-35 sm:gap-2 sm:px-4 sm:text-sm"
        >
          Next <ChevronRight size={16} />
        </button>
      </div> : null}
      </>
      ) : null}

      {(!submitted || reviewMode === "detail") && !autoGradingActive ? (
        (() => {
          return (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[var(--br-surface-strong)] bg-surface p-4 shadow-[var(--br-shadow)]">
              <p className="text-sm font-semibold text-[var(--br-text-muted)]">
                {submitted ? isGuest ? "Create a free account to save your score and track progress." : "Review each question, or head back to the overview." : isPronunciationOnly ? "Record your response to continue." : currentAnswered ? "Answered. Move on when ready." : "Answer this question, then continue."}
              </p>
              <div className="flex gap-2">
                {submitted ? (
                  <button
                    type="button"
                    onClick={reset}
                    className="inline-flex items-center gap-2 rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-4 py-2 text-sm font-bold text-[var(--br-text-muted)]"
                  >
                    <RotateCcw size={16} /> Retake
                  </button>
                ) : null}
                {!submitted && !isPronunciationOnly && (
                  <button
                    type="button"
                    disabled={!answered || submitted || (maxAttempts > 0 && allAttempts.length >= maxAttempts)}
                    onClick={() => submit()}
                    className="inline-flex items-center gap-2 rounded-[14px] bg-gradient-to-br from-[var(--br-chart-primary)] to-[var(--br-brand)] px-4 py-2 text-sm font-extrabold text-on-dark shadow-[var(--br-shadow)] disabled:opacity-45"
                  >
                    <CheckCircle2 size={16} /> {isPending ? "Saving..." : hasSubjectiveQuestions ? "Continue to grading" : "Submit"}
                  </button>
                )}
              </div>
            </div>
          );
        })()
      ) : null}
      {message ? <p className="text-center text-sm font-semibold text-[var(--br-text-muted)]">{message}</p> : null}
    </div>
    {showPopup && guestAttempt ? (
      <GuestScorePopup score={score} total={totalPoints} attempt={guestAttempt} onDismiss={() => setShowPopup(false)} />
    ) : null}
    {showEvaluationDialog ? <EvaluationMethodDialog allowedModes={availableEvaluationModes} modeLimits={modeLimits} onClose={() => setShowEvaluationDialog(false)} onChoose={(mode) => { setMessage(null); if (submitted) resumeSavedAttemptGrading(mode); else submit(mode); }} /> : null}
    {showAiUnavailableDialog ? <AiUnavailableDialog onClose={() => { setShowAiUnavailableDialog(false); setShowEvaluationDialog(true); }} /> : null}
    </>
  );
}

export function QuestionCard({
  question,
  useExternalActivityHeading = false,
  value,
  submitted,
  questionPosition,
  questionCount,
  onNavigateQuestion,
  soundDiscriminationReviewRoundIndex,
  ipaReviewItemIndex,
  onIpaReviewItemSelect,
  onChange,
  onResult,
  onFinishShadowing,
  finishPending = false,
  quizId,
  lessonId
}: {
  question: QuizQuestion;
  useExternalActivityHeading?: boolean;
  value: unknown;
  submitted: boolean;
  questionPosition?: number;
  questionCount?: number;
  onNavigateQuestion?: (index: number) => void;
  soundDiscriminationReviewRoundIndex?: number;
  ipaReviewItemIndex?: number;
  onIpaReviewItemSelect?: (index: number) => void;
  onChange: (value: unknown) => void;
  /** Fired once, the first time this question's result becomes visible (submitted flips true for it). Purely presentational (streak/sound hooks) — never affects scoring. */
  onResult?: (result: "correct" | "wrong" | "partial", questionId: string) => void;
  onFinishShadowing?: () => void;
  finishPending?: boolean;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const isPronunciationQuestion = question.question_type === "PRONUNCIATION";
  const isListenBuildActivity = question.question_type === "IPA_PRACTICE" && asRecord(question.options).mode === "listen-build";
  const isSelfChecked =
    question.question_type === "SHORT_ANSWER" ||
    question.question_type === "SENTENCE_COMPLETION" ||
    question.question_type === "ESSAY_WRITING" ||
    question.question_type === "EMAIL_LETTER_WRITING" ||
    question.question_type === "TRANSLATION" ||
    question.question_type === "PARAPHRASE_PRACTICE" ||
    question.question_type === "SENTENCE_COMBINING" ||
    question.question_type === "CREATIVE_WRITING" ||
    question.question_type === "PEER_REVIEW_EDITING" ||
    question.question_type === "DIALOGUE_WRITING" ||
    question.question_type === "ORAL_RESPONSE" ||
    question.question_type === "READ_ALOUD";
  const isPartialCredit = question.question_type === "DRAG_DROP" || question.question_type === "CATEGORIZATION" || question.question_type === "FILL" || question.question_type === "TABLE_COMPLETION" || question.question_type === "PRONUNCIATION" || question.question_type === "LISTEN_AND_GAP_FILL" || question.question_type === "IPA_PRACTICE" || (question.question_type === "SOUND_DISCRIMINATION" && Array.isArray(asRecord(question.options).rounds) && (asRecord(question.options).rounds as Json[]).length > 1);
  const stats = isPartialCredit && submitted ? partialCreditStats(question, value) : null;
  const correct = submitted && !isSelfChecked && !isPartialCredit ? isCorrect(question, value) : false;
  const wrong = submitted && !isSelfChecked && !isPartialCredit && !correct;
  const partial = Boolean(stats && stats.correctCount > 0 && stats.correctCount < stats.total);
  const allCorrect = Boolean(stats && stats.correctCount === stats.total);
  const allWrong = Boolean(stats && stats.correctCount === 0);
  const isResolved = correct || allCorrect || wrong || allWrong || partial;
  const borderClass = correct || allCorrect
    ? "border-[var(--br-success)]"
    : partial
    ? "border-[var(--br-achievement)]"
    : wrong || allWrong
    ? "border-[var(--br-danger)]"
    : "border-[var(--br-surface-strong)]";

  const reportedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!submitted || !isResolved) return;
    // Only report once per question per submission pass (guards against re-renders re-firing sound/streak effects).
    if (reportedRef.current === question.id) return;
    reportedRef.current = question.id;
    if (!onResult) return;
    if (correct || allCorrect) onResult("correct", question.id);
    else if (partial) onResult("partial", question.id);
    else onResult("wrong", question.id);
  }, [submitted, isResolved, correct, allCorrect, partial, question.id, onResult]);

  if (question.question_type === "SHADOWING" && asRecord(question.options).layered_flow === true) {
    return <ShadowingPlayer question={question} value={value as ShadowingValue | undefined} disabled={submitted} onChange={onChange} onFinish={onFinishShadowing} finishPending={finishPending} questionPosition={questionPosition} questionCount={questionCount} />;
  }

  return (
    <motion.fieldset
      animate={
        correct || allCorrect
          ? { scale: [1, 1.015, 1] }
          : wrong || allWrong
          ? { x: [0, -6, 6, -4, 4, 0] }
          : partial
          ? { scale: [1, 1.008, 1] }
          : { scale: 1, x: 0 }
      }
      transition={{ duration: 0.4, ease: "easeOut" }}
      className={`relative w-full min-w-0 max-w-full ${isPronunciationQuestion ? "overflow-visible border-0 bg-transparent p-0 shadow-none" : `overflow-hidden rounded-[20px] border bg-surface ${isListenBuildActivity ? "p-4 sm:p-5" : "p-5 sm:p-6"} shadow-[var(--br-shadow)] ${borderClass}`}`}
    >
      {isResolved ? (
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 20, delay: 0.1 }}
          className={`absolute -right-2 -top-2 grid size-8 place-items-center rounded-full shadow-md ${
            correct || allCorrect ? "bg-[var(--br-success)]" : partial ? "bg-[var(--br-achievement)]" : "bg-[var(--br-danger)]"
          }`}
        >
          {correct || allCorrect ? (
            <CheckCircle2 size={18} className="text-on-dark" />
          ) : partial ? (
            <Sparkles size={16} className="text-on-dark" />
          ) : (
            <XCircle size={18} className="text-on-dark" />
          )}
        </motion.div>
      ) : null}
      {!isListenBuildActivity && !useExternalActivityHeading ? <legend className="min-w-0 max-w-full px-2 text-lg font-extrabold leading-snug text-[var(--br-dark-card)] [overflow-wrap:anywhere] sm:text-xl">
        <span className="mr-2 inline-grid size-8 place-items-center rounded-full bg-[var(--br-chart-primary)]/10 text-sm font-black text-[var(--br-chart-primary)]">{question.question_number}</span>{question.question_text}
      </legend> : null}
      {!isListenBuildActivity && !useExternalActivityHeading && question.description?.trim() ? <p className="mt-3 rounded-[14px] bg-[var(--br-canvas-elevated)] p-3 text-sm font-semibold leading-6 text-[var(--br-text-muted)]">{question.description.trim()}</p> : null}
      <div className={isListenBuildActivity ? "mt-0" : question.question_type === "SHADOWING" ? question.description?.trim() ? "mt-4" : "mt-2" : "mt-5"}>
        {question.question_type === "MCQ" ? <Mcq question={question} value={value as string | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "TRUE_FALSE" ? <TrueFalse value={value as boolean | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "FILL" ? <Fill question={question} value={value as string[] | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "TABLE_COMPLETION" ? <TableCompletionPlayer question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "MATCHING" ? <Matching question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "ERROR_CORRECTION" ? <ErrorCorrection question={question} value={(value as { selected_span?: string; correction?: string }) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "REORDERING" ? <Reordering question={question} value={value as string[] | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "MULTIPLE_SELECT" ? <MultipleSelect question={question} value={value as string[] | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "SHORT_ANSWER" ? <ShortAnswer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "SUMMARIZATION" ? <Summarization question={question} value={value as { text?: string; selfMarked?: boolean } | undefined} submitted={submitted} onChange={onChange} /> : null}
        {question.question_type === "DRAG_DROP" || question.question_type === "CATEGORIZATION" ? <DragDrop question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "PRONUNCIATION" ? <Pronunciation question={question} value={value as PronunciationValue | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "ORAL_RESPONSE" ? <OralResponse question={question} value={value as OralResponseValue | undefined} disabled={submitted} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "INFERENCE_DETECTION" ? <InferenceDetection question={question} value={value as string | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "HEADINGS_MATCHING" ? <HeadingsMatching question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "SKIM_CHALLENGE" ? <SkimChallenge question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "PARAPHRASE_ID" ? <ParaphraseId question={question} value={value as string | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "DICTATION" ? <DictationPlayer question={question} value={value as string | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "LISTEN_AND_SELECT" ? <ListenSelectPlayer question={question} value={value as string | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "SHADOWING" ? <ShadowingPlayer question={question} value={value as ShadowingValue | undefined} disabled={submitted} onChange={onChange} onFinish={onFinishShadowing} finishPending={finishPending} questionPosition={questionPosition} questionCount={questionCount} /> : null}
      {question.question_type === "READ_ALOUD" ? <ReadingPracticePlayer config={{ title: String(asRecord(question.options).title ?? "Reading passage"), passage: String(asRecord(question.options).passage ?? ""), level: String(asRecord(question.options).level ?? "A1"), time_limit_seconds: asRecord(question.options).time_limit_seconds ? Number(asRecord(question.options).time_limit_seconds) : null, pace_wpm: readingPaceForLevel(String(asRecord(question.options).level ?? "A1"), Number(asRecord(question.options).pace_wpm ?? Number.NaN)), recording_attempt_limit: asRecord(question.options).recording_attempt_limit ? Number(asRecord(question.options).recording_attempt_limit) : null, chunking_enabled: asRecord(question.options).chunking_enabled === true, usage_key: `quiz:${quizId ?? "preview"}:${question.id}` }} disabled={submitted} onResult={(result) => onChange({ ...result, score: result.match_percent } as unknown as Json)} /> : null}
        {question.question_type === "NOTE_TAKING_CHALLENGE" ? <NoteTakingChallengePlayer question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "SOUND_DISCRIMINATION" ? <SoundDiscriminationPlayer question={question} value={value as string | undefined} disabled={submitted} reviewRoundIndex={soundDiscriminationReviewRoundIndex} onChange={onChange} /> : null}
        {question.question_type === "STRESS_PICKER" ? <StressPickerPlayer question={question} value={value as number | undefined} disabled={submitted} questionPosition={questionPosition} questionCount={questionCount} onNavigateQuestion={onNavigateQuestion} onChange={onChange} /> : null}
        {question.question_type === "ACCENT_IDENTIFY" ? <AccentIdentifierPlayer question={question} value={value as string | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "IPA_PRACTICE" ? <IpaPracticePlayer question={question} value={(value as Record<string, string>) ?? {}} disabled={submitted} onChange={onChange} reviewItemIndex={ipaReviewItemIndex} onReviewItemSelect={onIpaReviewItemSelect} useExternalHeading={useExternalActivityHeading} /> : null}
        {question.question_type === "LISTEN_AND_GAP_FILL" ? <ListenGapFillPlayer question={question} value={value as string[] | undefined} disabled={submitted} onChange={onChange} /> : null}
        {question.question_type === "SENTENCE_COMPLETION" ? <SentenceCompletionPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "ESSAY_WRITING" ? <EssayWritingPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "EMAIL_LETTER_WRITING" ? <EmailLetterWritingPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "TRANSLATION" ? <TranslationPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "PARAPHRASE_PRACTICE" ? <ParaphrasePracticePlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "SENTENCE_COMBINING" ? <SentenceCombiningPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "CREATIVE_WRITING" ? <CreativeWritingPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "PEER_REVIEW_EDITING" ? <PeerReviewEditingPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
        {question.question_type === "DIALOGUE_WRITING" ? <DialogueWritingPlayer question={question} value={value as WritingAnswerValue | undefined} submitted={submitted} onChange={onChange} quizId={quizId} lessonId={lessonId} /> : null}
      </div>
      {question.question_type === "IPA_PRACTICE" && submitted && stats ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[14px] bg-[var(--br-surface-muted)] px-3 py-2.5" aria-label={`IPA result: ${stats.correctCount} of ${stats.total} correct`}>
          <span className="text-sm font-extrabold">{stats.correctCount} of {stats.total} correct</span>
          <div className="flex flex-wrap gap-1.5">{ipaPracticeResultItems(question, value).map(item => <span key={item.id} aria-label={`Item ${item.index}: ${item.correct ? "correct" : "incorrect"}`} className={`inline-flex min-h-7 min-w-8 items-center justify-center rounded-full px-2 text-xs font-extrabold ${item.correct ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{item.index} {item.correct ? "✓" : "×"}</span>)}</div>
        </div>
      ) : null}
      {stats && stats.correctCount < stats.total ? (
        question.question_type !== "IPA_PRACTICE" && question.question_type !== "SOUND_DISCRIMINATION" ? <p className={`mt-4 rounded-[14px] p-3 text-sm font-semibold ${allWrong ? "bg-[var(--br-danger)]/10 text-[var(--br-danger)]" : "bg-[var(--br-achievement)]/10 text-amber-900"}`}>
          {stats.correctCount} of {stats.total} correct. Correct answer: {answerText(question)}
        </p> : null
      ) : null}
      {submitted && wrong && question.question_type !== "SOUND_DISCRIMINATION" ? (
        <p className="mt-4 rounded-[14px] bg-[var(--br-danger)]/10 p-3 text-sm font-semibold text-[var(--br-danger)]">
          Correct answer: {answerText(question)}
        </p>
      ) : null}
    </motion.fieldset>
  );
}

function TableCompletionPlayer({ question, value, disabled, onChange }: { question: QuizQuestion; value: Record<string, string>; disabled: boolean; onChange: (value: Record<string, string>) => void }) {
  const options = asRecord(question.options);
  const columns = Array.isArray(options.columns) ? options.columns.map((item) => asRecord(item as Json)) : [];
  const rows = Array.isArray(options.rows) ? options.rows.map((item) => asRecord(item as Json)) : [];
  const sourceType = String(options.source_type ?? "NONE");
  const sourceUrl = String(options.source_url ?? "");
  return <div className="grid gap-4">
    {sourceUrl && sourceType === "IMAGE" ? <figure className="overflow-hidden rounded-2xl border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)]"><img src={sourceUrl} alt={String(options.source_caption || "Learning source")} className="max-h-80 w-full object-contain" />{options.source_caption ? <figcaption className="px-4 py-2 text-xs font-semibold text-[var(--br-text-muted)]">{String(options.source_caption)}</figcaption> : null}</figure> : null}
    {sourceUrl && sourceType === "AUDIO" ? <div className="rounded-2xl border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] p-4"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Listen for the information</p><AudioTrackPlayer value={sourceUrl} /></div> : null}
    {sourceUrl && sourceType === "VIDEO" ? <div className="overflow-hidden rounded-2xl border border-[var(--br-surface-strong)] bg-black"><video controls playsInline className="max-h-[420px] w-full" src={sourceUrl}>Your browser does not support video.</video></div> : null}
    <div className="hidden overflow-x-auto rounded-2xl border border-[var(--br-surface-strong)] sm:block"><table className="w-full min-w-[620px] border-collapse text-left text-sm"><thead><tr className="bg-moss text-on-dark"><th className="px-4 py-3 font-extrabold">Details</th>{columns.map((column) => <th key={String(column.id)} className="px-4 py-3 font-extrabold">{String(column.label ?? "")}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => { const rowId = String(row.id ?? `row-${rowIndex + 1}`); const cells = asRecord(row.cells as Json); return <tr key={rowId} className="border-t border-[var(--br-surface-strong)] align-top odd:bg-[var(--br-canvas-elevated)]"><th className="w-36 px-4 py-3 font-bold text-[var(--br-dark-card)]">{String(row.label ?? "")}</th>{columns.map((column) => { const columnId = String(column.id); const cell = asRecord(cells[columnId] as Json); const key = `${rowId}:${columnId}`; const blank = cell.blank === true; if (!blank) return <td key={columnId} className="px-4 py-3 font-semibold text-[var(--br-dark-card)]">{String(cell.value ?? "")}</td>; const isSelect = String(cell.mode ?? "WRITE").toUpperCase() === "SELECT" || String(cell.input_type ?? "").toUpperCase() === "DROPDOWN"; const cellOptions = Array.isArray(cell.options) ? cell.options.map(String).filter(Boolean) : []; return <td key={columnId} className="bg-[var(--br-chart-primary)]/8 px-3 py-3">{isSelect ? <select aria-label={`${row.label ?? "Row"} ${column.label ?? "cell"}`} disabled={disabled} value={value[key] ?? ""} onChange={(event) => onChange({ ...value, [key]: event.target.value })} className="w-full rounded-xl border-2 border-[var(--br-chart-primary)]/45 bg-white px-3 py-2 font-semibold text-[var(--br-dark-card)] shadow-sm focus:border-[var(--br-chart-primary)] focus:outline-none"><option value="">Choose an answer…</option>{cellOptions.map((option) => <option key={option} value={option}>{option}</option>)}{cellOptions.length === 0 ? <option value={String(cell.answer ?? "")}>{String(cell.answer ?? "Add options in the editor")}</option> : null}</select> : <input aria-label={`${row.label ?? "Row"} ${column.label ?? "cell"}`} disabled={disabled} value={value[key] ?? ""} onChange={(event) => onChange({ ...value, [key]: event.target.value })} placeholder="Type answer" className="w-full rounded-xl border-2 border-[var(--br-chart-primary)]/45 bg-white px-3 py-2 font-semibold text-[var(--br-dark-card)] placeholder:text-[var(--br-text-muted)] shadow-sm focus:border-[var(--br-chart-primary)] focus:outline-none" />}</td>; })}</tr>; })}</tbody></table></div>
    <div className="grid gap-3 sm:hidden">{rows.map((row, rowIndex) => { const rowId = String(row.id ?? `row-${rowIndex + 1}`); const cells = asRecord(row.cells as Json); return <section key={rowId} className="rounded-2xl border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] p-3 shadow-sm"><h4 className="font-extrabold text-[var(--br-dark-card)]">{String(row.label ?? "")}</h4><div className="mt-2 grid gap-2">{columns.map((column) => { const columnId = String(column.id); const cell = asRecord(cells[columnId] as Json); const key = `${rowId}:${columnId}`; if (cell.blank !== true) return <div key={columnId} className="flex items-start justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm"><span className="text-xs font-bold text-[var(--br-text-muted)]">{String(column.label ?? "")}</span><span className="text-right font-semibold text-[var(--br-dark-card)]">{String(cell.value ?? "")}</span></div>; const isSelect = String(cell.mode ?? "WRITE").toUpperCase() === "SELECT" || String(cell.input_type ?? "").toUpperCase() === "DROPDOWN"; const cellOptions = Array.isArray(cell.options) ? cell.options.map(String).filter(Boolean) : []; return <label key={columnId} className="rounded-xl border-2 border-[var(--br-chart-primary)]/35 bg-[var(--br-chart-primary)]/10 p-3 text-xs font-bold text-[var(--br-dark-card)]">{String(column.label ?? "")}{isSelect ? <select disabled={disabled} value={value[key] ?? ""} onChange={(event) => onChange({ ...value, [key]: event.target.value })} className="mt-1 w-full rounded-xl border border-[var(--br-chart-primary)]/45 bg-white px-3 py-2 text-sm font-semibold"><option value="">Choose an answer…</option>{cellOptions.map((option) => <option key={option} value={option}>{option}</option>)}{cellOptions.length === 0 ? <option value={String(cell.answer ?? "")}>{String(cell.answer ?? "Add options in the editor")}</option> : null}</select> : <input disabled={disabled} value={value[key] ?? ""} onChange={(event) => onChange({ ...value, [key]: event.target.value })} placeholder="Type answer" className="mt-1 w-full rounded-xl border border-[var(--br-chart-primary)]/45 bg-white px-3 py-2 text-sm font-semibold" />}</label>; })}</div></section>; })}</div>
    <p className="text-xs font-semibold text-[var(--br-text-muted)]">Fill every highlighted cell. You can review your answers before checking them.</p>
  </div>;
}

function Mcq({ question, value, disabled, onChange }: { question: QuizQuestion; value?: string; disabled: boolean; onChange: (value: string) => void }) {
  const options = asRecord(question.options);
  return (
    <div className="grid gap-2">
      {Object.entries(options).map(([key, text]) => (
        <label key={key} className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold text-[var(--br-dark-card)] transition hover:bg-surface">
          <input type="radio" disabled={disabled} checked={value === key} onChange={() => onChange(key)} />
          <strong className="text-[var(--br-chart-primary)]">{key}.</strong> {String(text)}
        </label>
      ))}
    </div>
  );
}

function HeadingsMatching({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value: Record<string, string>;
  disabled: boolean;
  onChange: (value: Record<string, string>) => void;
}) {
  const opts = asRecord(question.options) as { paragraphs?: unknown[]; headings?: unknown[] };
  const paragraphs = Array.isArray(opts.paragraphs) ? opts.paragraphs.map((p) => asRecord(p as Json)) : [];
  const headings = Array.isArray(opts.headings) ? opts.headings.map((h) => asRecord(h as Json)) : [];
  const matched = value ?? {};

  function expectedFor(pId: string): string | null {
    const correct = asRecord(question.correct_answer);
    return correct[pId] != null ? String(correct[pId]).trim() : null;
  }

  return (
    <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_18px_60px_-36px_rgba(48,34,96,0.32)]">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">Select the correct heading for each paragraph</p>
      <div className="space-y-4">
        {paragraphs.map((p) => {
          const pId = String(p.id);
          const pText = String(p.text ?? "");
          const selectedHId = matched[pId] ?? "";
          const expected = disabled ? expectedFor(pId) : null;
          const isRowCorrect = disabled && expected ? selectedHId === expected : false;
          const isRowWrong = disabled && selectedHId && expected !== null && !isRowCorrect;

          return (
            <div
              key={pId}
              className={`rounded-[14px] border p-4 transition-colors space-y-3 bg-surface ${
                isRowCorrect
                  ? "border-[var(--br-success)] bg-[var(--br-success)]/5"
                  : isRowWrong
                  ? "border-[var(--br-danger)] bg-[var(--br-danger)]/5"
                  : "border-[var(--br-surface-strong)]"
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--br-chart-primary)]/10 text-xs font-bold text-[var(--br-chart-primary)]">
                  {pId}
                </span>
                <div className="text-sm font-semibold text-[var(--br-dark-card)] leading-relaxed whitespace-pre-wrap">{pText}</div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--br-text-muted)]">Heading:</label>
                <select
                  disabled={disabled}
                  value={selectedHId}
                  onChange={(e) => {
                    const next = { ...matched, [pId]: e.target.value };
                    if (!e.target.value) delete next[pId];
                    onChange(next);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-semibold outline-none transition bg-surface ${
                    isRowCorrect
                      ? "border-[var(--br-success)] text-[var(--br-chart-secondary)]"
                      : isRowWrong
                      ? "border-[var(--br-danger)] text-[var(--br-danger)]"
                      : "border-[var(--br-surface-strong)] focus:border-[var(--br-chart-primary)]"
                  }`}
                >
                  <option value="">-- Choose Heading --</option>
                  {headings.map((h) => (
                    <option key={String(h.id)} value={String(h.id)}>
                      Heading {String(h.id)}: {String(h.text ?? "")}
                    </option>
                  ))}
                </select>
                {disabled && expected ? (
                  <span className="text-xs font-bold text-[var(--br-text-muted)]">
                    Correct: Heading {expected}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SkimChallenge({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value: Record<string, string>;
  disabled: boolean;
  onChange: (value: Record<string, string>) => void;
}) {
  const opts = asRecord(question.options) as {
    passage?: string;
    time_limit_seconds?: number;
    allow_passage_toggle?: boolean;
    question_time_limit_seconds?: number;
    questions?: unknown[];
  };
  const passage = String(opts.passage ?? "");
  const timeLimit = Number(opts.time_limit_seconds ?? 45);
  const allowPassageToggle = opts.allow_passage_toggle !== false;
  const questionTimeLimit = Number(opts.question_time_limit_seconds ?? 0);
  const subQuestions = Array.isArray(opts.questions) ? opts.questions.map((q) => asRecord(q as Json)) : [];
  const matched = value ?? {};

  const isCompleted = disabled || Object.keys(matched).length > 0;
  const [phase, setPhase] = useState<"NOT_STARTED" | "READING" | "ANSWERING">(isCompleted ? "ANSWERING" : "NOT_STARTED");
  const [readingTimeLeft, setReadingTimeLeft] = useState(timeLimit);
  const [questionTimeLeft, setQuestionTimeLeft] = useState(questionTimeLimit);
  const [isQuestionTimeUp, setIsQuestionTimeUp] = useState(false);

  // Reading Timer
  useEffect(() => {
    if (phase !== "READING" || disabled) return;
    const timer = setInterval(() => {
      setReadingTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setPhase("ANSWERING");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, disabled]);

  // Question Timer (Optional)
  useEffect(() => {
    if (phase !== "ANSWERING" || questionTimeLimit <= 0 || disabled || isQuestionTimeUp) return;
    const timer = setInterval(() => {
      setQuestionTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsQuestionTimeUp(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, questionTimeLimit, disabled, isQuestionTimeUp]);

  // PHASE 1: Not Started yet (Learner chooses when they are ready)
  if (phase === "NOT_STARTED") {
    return (
      <div className="rounded-[16px] border border-[var(--br-surface-strong)] bg-surface p-6 shadow-sm text-center space-y-4">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[var(--br-chart-primary)]/10 text-[var(--br-chart-primary)]">
          ⏱️
        </div>
        <div>
          <h3 className="text-lg font-bold text-[var(--br-dark-card)]">Skimming Challenge</h3>
          <p className="text-sm text-[var(--br-text-muted)] mt-1 max-w-md mx-auto">
            You will have <span className="font-extrabold text-[var(--br-chart-primary)]">{timeLimit} seconds</span> to read and skim the passage.
            {questionTimeLimit > 0 ? (
              <span> You will then have <span className="font-extrabold text-[var(--br-chart-primary)]">{questionTimeLimit} seconds</span> to answer the questions.</span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setReadingTimeLeft(timeLimit);
            setPhase("READING");
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--br-chart-primary)] px-6 py-3 text-sm font-bold text-on-dark shadow-md shadow-[var(--br-shadow)]/25 hover:bg-[var(--br-brand-strong)] transition active:scale-95"
        >
          🚀 I'm Ready — Start Skimming
        </button>
      </div>
    );
  }

  // PHASE 2: Reading Passage with Timer
  if (phase === "READING") {
    return (
      <div className="grid gap-4">
        <div className="flex items-center justify-between border-b border-[var(--br-surface-strong)] pb-3">
          <div className="flex items-center gap-2">
            <span className="animate-pulse size-3 rounded-full bg-[var(--br-danger)]" />
            <span className="text-sm font-bold text-[var(--br-danger)]">Reading Time Remaining: {readingTimeLeft}s</span>
          </div>
          <button
            type="button"
            onClick={() => setPhase("ANSWERING")}
            className="rounded-lg bg-[var(--br-chart-primary)] px-4 py-1.5 text-xs font-bold text-on-dark shadow-sm hover:bg-[var(--br-brand-strong)] transition"
          >
            Finished Reading — Go to Questions
          </button>
        </div>
        <div className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] p-5 text-sm font-semibold leading-7 text-[var(--br-dark-card)] whitespace-pre-wrap">
          {passage}
        </div>
      </div>
    );
  }

  // PHASE 3: Answering Questions
  const isInputsDisabled = disabled || isQuestionTimeUp;

  return (
    <div className="grid gap-4">
      {/* Optional Question Timer Bar */}
      {questionTimeLimit > 0 && !disabled ? (
        <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-bold text-amber-900">
          <span>Answering Time:</span>
          <span className={isQuestionTimeUp ? "text-coral font-black" : "text-amber-700"}>
            {isQuestionTimeUp ? "Time's Up!" : `${questionTimeLeft}s remaining`}
          </span>
        </div>
      ) : null}

      {/* Passage Review (Only if enabled by creator OR if reviewing completed quiz) */}
      {passage && (allowPassageToggle || disabled) ? (
        <details className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] p-3 text-sm animate-fade-in" open={disabled}>
          <summary className="cursor-pointer font-bold text-[var(--br-text-muted)] select-none">Show/Hide Passage</summary>
          <div className="mt-3 leading-7 text-[var(--br-dark-card)] whitespace-pre-wrap font-semibold border-t border-[var(--br-surface-strong)] pt-3">{passage}</div>
        </details>
      ) : passage && !allowPassageToggle && !disabled ? (
        <div className="rounded-[12px] border border-slate-200 bg-surface-muted p-2.5 text-xs font-semibold text-slate-500 text-center">
          🔒 Passage re-view is disabled for this challenge.
        </div>
      ) : null}

      <div className="space-y-4">
        {subQuestions.map((q) => {
          const qId = String(q.id);
          const qText = String(q.question_text ?? "");
          const choices = asRecord(q.options as Json);
          const selectedVal = matched[qId] ?? "";
          const correctAns = asRecord(question.correct_answer)[qId];

          return (
            <div key={qId} className="space-y-2 rounded-[14px] border border-[var(--br-surface-strong)] p-4 bg-surface">
              <p className="text-sm font-bold text-[var(--br-dark-card)]">{qText}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(choices).map(([key, text]) => {
                  const isSelected = selectedVal === key;
                  const isCorrectChoice = disabled && correctAns === key;
                  const isWrongChoice = disabled && isSelected && correctAns !== key;

                  return (
                    <label
                      key={key}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-xs font-bold transition ${
                        isCorrectChoice
                          ? "border-[var(--br-success)] bg-[var(--br-success)]/10 text-[var(--br-chart-secondary)]"
                          : isWrongChoice
                          ? "border-[var(--br-danger)] bg-[var(--br-danger)]/10 text-[var(--br-danger)]"
                          : isSelected
                          ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/5 text-[var(--br-chart-primary)]"
                          : "border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] text-[var(--br-dark-card)] hover:bg-surface"
                      }`}
                    >
                      <input
                        type="radio"
                        disabled={isInputsDisabled}
                        name={`skim-${question.id}-${qId}`}
                        checked={isSelected}
                        onChange={() => onChange({ ...matched, [qId]: key })}
                        className="accent-[var(--br-chart-primary)]"
                      />
                      <span>{key}. {String(text)}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ParaphraseId({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const opts = asRecord(question.options) as { passage?: string; choices?: Record<string, unknown> };
  const passage = String(opts.passage ?? "");
  const choices = Object.entries(asRecord(opts.choices as Json));
  return (
    <div className="grid gap-4">
      {passage ? (
        <div className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] p-4 text-sm font-semibold leading-7 text-[var(--br-dark-card)] whitespace-pre-wrap">
          {passage}
        </div>
      ) : null}
      <div className="grid gap-2">
        {choices.map(([key, text]) => {
          const isSelected = value === key;
          const isCorrectChoice = disabled && question.correct_answer === key;
          const isWrongChoice = disabled && isSelected && question.correct_answer !== key;

          return (
            <label
              key={key}
              className={`flex cursor-pointer items-center gap-3 rounded-[14px] border px-3 py-3 text-sm font-semibold transition ${
                isCorrectChoice
                  ? "border-[var(--br-success)] bg-[var(--br-success)]/10 text-[var(--br-chart-secondary)]"
                  : isWrongChoice
                  ? "border-[var(--br-danger)] bg-[var(--br-danger)]/10 text-[var(--br-danger)]"
                  : isSelected
                  ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/5 text-[var(--br-chart-primary)]"
                  : "border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] text-[var(--br-dark-card)] hover:bg-surface"
              }`}
            >
              <input
                type="radio"
                disabled={disabled}
                checked={isSelected}
                onChange={() => onChange(key)}
                className="accent-[var(--br-chart-primary)]"
              />
              <strong className="text-[var(--br-chart-primary)]">{key}.</strong> {String(text)}
            </label>
          );
        })}
      </div>
    </div>
  );
}

function InferenceDetection({ question, value, disabled, onChange }: { question: QuizQuestion; value?: string; disabled: boolean; onChange: (value: string) => void }) {
  const options = asRecord(question.options);
  const passage = String(options.passage ?? "");
  const instruction = String(options.instruction ?? "");
  const choices = (["A", "B", "C", "D"] as const).map((key) => [key, options[key]] as const).filter(([, text]) => String(text ?? "").trim());
  return (
    <div className="grid gap-4">
      {instruction ? <p className="text-sm font-bold leading-6 text-[var(--br-dark-card)]">{instruction}</p> : null}
      {passage ? (
        <div className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] p-4 text-sm leading-6 text-[var(--br-dark-card)] whitespace-pre-wrap">
          {passage}
        </div>
      ) : null}
      <div className="grid gap-2">
        {choices.map(([key, text]) => (
          <label key={key} className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold text-[var(--br-dark-card)] transition hover:bg-surface">
            <input type="radio" disabled={disabled} checked={value === key} onChange={() => onChange(key)} />
            <strong className="text-[var(--br-chart-primary)]">{key}.</strong> {String(text)}
          </label>
        ))}
      </div>
    </div>
  );
}

function MultipleSelect({ question, value, disabled, onChange }: { question: QuizQuestion; value?: string[]; disabled: boolean; onChange: (value: string[]) => void }) {
  const options = asRecord(question.options);
  const selected = value ?? [];
  function toggle(key: string) {
    onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  }
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold text-[var(--br-text-muted)]">Select all that apply.</p>
      {Object.entries(options).map(([key, text]) => (
        <label key={key} className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold text-[var(--br-dark-card)] transition hover:bg-surface">
          <input type="checkbox" disabled={disabled} checked={selected.includes(key)} onChange={() => toggle(key)} />
          <strong className="text-[var(--br-chart-primary)]">{key}.</strong> {String(text)}
        </label>
      ))}
    </div>
  );
}

function TrueFalse({ value, disabled, onChange }: { value?: boolean; disabled: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {([true, false] as const).map((opt) => (
        <label key={String(opt)} className="flex cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-4 py-3 text-sm font-extrabold transition hover:bg-surface">
          <input type="radio" disabled={disabled} checked={value === opt} onChange={() => onChange(opt)} />
          {opt ? "True" : "False"}
        </label>
      ))}
    </div>
  );
}

function Fill({ question, value, disabled, onChange }: { question: QuizQuestion; value?: string[]; disabled: boolean; onChange: (value: string[]) => void }) {
  const correct = Array.isArray(question.correct_answer) ? question.correct_answer : [question.correct_answer];
  const current = value ?? correct.map(() => "");
  const opts = asRecord(question.options) as { text?: string; level?: string; show_clues?: boolean; clues?: unknown[] };
  const text = String(opts.text ?? "");
  const segments = text ? text.split("___") : [];
  const clues = opts.show_clues && Array.isArray(opts.clues) ? opts.clues.map(String).filter(Boolean) : [];
  const [selectedClue, setSelectedClue] = useState<string | null>(null);
  const [activeBlank, setActiveBlank] = useState<number | null>(null);

  function setAnswer(index: number, next: string) {
    const updated = [...current];
    updated[index] = next;
    onChange(updated);
  }

  function placeClue(index: number, clue: string) {
    if (disabled) return;
    setAnswer(index, clue);
    setActiveBlank(index);
    setSelectedClue(null);
  }

  const clueGrid = clues.length ? (
    <div className="mb-4 rounded-[14px] border border-[var(--br-action)]/20 bg-[var(--br-action)]/[0.03] p-3">
      <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.12em] text-[var(--br-action)]">Clues</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {clues.map((clue, index) => { const used = current.includes(clue); return <motion.button key={`${clue}-${index}`} type="button" draggable={!disabled} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={() => setSelectedClue((current) => current === clue ? null : clue)} onDragStart={(event) => { (event as unknown as DragEvent).dataTransfer?.setData("text/plain", clue); setSelectedClue(clue); }} className={`flex min-h-9 items-center justify-center rounded-lg border-2 px-2 py-1 text-center text-xs font-bold leading-4 transition sm:text-sm ${used ? "border-[var(--br-success)] bg-[var(--br-success)]/15 text-[var(--br-text-muted)] opacity-75" : selectedClue === clue ? "border-[var(--br-brand)] bg-[var(--br-brand-soft)] text-[var(--br-dark-card)] shadow-md" : "border-[var(--br-action)] bg-surface text-[var(--br-dark-card)] shadow-sm hover:bg-[var(--br-action)]/10"}`}><span>{clue}</span></motion.button>; })}
      </div>
      <p className="mt-2 text-[11px] font-semibold text-[var(--br-text-muted)]">Drag a clue into a blank, or tap a clue then tap a blank.</p>
    </div>
  ) : null;

  const inputFor = (index: number) => {
    const answer = current[index] ?? "";
    const fallback = String(correct[index] ?? "");
    const widthInCh = Math.max(6, answer.length + 2, fallback.length + 2);
    const isActive = activeBlank === index;
    const hasAnswer = answer.trim().length > 0;
    return <span onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); placeClue(index, event.dataTransfer.getData("text/plain")); }} onClick={() => { setActiveBlank(index); if (selectedClue) placeClue(index, selectedClue); }} className={`mx-1 inline-flex h-9 max-w-full min-w-14 items-center rounded-lg border-2 bg-surface align-middle transition hover:bg-[var(--br-action)]/10 ${hasAnswer || isActive ? "border-[var(--br-action)]" : "border-dashed border-[var(--br-border)]"}`}>
      <input type="text" disabled={disabled} value={answer} onChange={(e) => { setActiveBlank(index); setAnswer(index, e.target.value); }} className="h-full min-w-0 max-w-full flex-1 rounded-lg border-0 bg-transparent px-2 text-center text-sm font-semibold leading-8 outline-none focus:outline-none focus:ring-0" style={{ width: `min(${widthInCh}ch, 100%)` }} />
    </span>;
  };
  // No inline text stored (older sentence-level data may only have the legend text, no options.text) —
  // fall back to the original disconnected answer-input stack so existing activities keep working.
  if (segments.length < 2) {
    return (
      <div className="grid gap-2">{clueGrid}
        {correct.map((_, i) => (
          <input
            key={i}
            type="text"
            disabled={disabled}
            value={current[i] ?? ""}
            onChange={(e) => setAnswer(i, e.target.value)}
            placeholder={`Answer ${correct.length > 1 ? i + 1 : ""}`}
            className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold outline-none focus:border-[var(--br-chart-primary)] focus:bg-surface"
          />
        ))}
      </div>
    );
  }

  return (
    <div className={`${opts.level === "paragraph" ? "rounded-[18px] p-4 text-base leading-[2.15] sm:p-5 sm:text-lg sm:leading-[2.25]" : "rounded-[14px] p-3 text-sm leading-8"} min-w-0 max-w-full overflow-hidden bg-[var(--br-canvas-elevated)] [overflow-wrap:anywhere]`}>{clueGrid}
      {segments.map((segment, i) => (
        <span key={i} className="[overflow-wrap:anywhere]">
          {segment}
          {i < segments.length - 1 ? inputFor(i) : null}
        </span>
      ))}
    </div>
  );
}

function Matching({ question, value, disabled, onChange }: { question: QuizQuestion; value: Record<string, string>; disabled: boolean; onChange: (value: Record<string, string>) => void }) {
  const opts = asRecord(question.options) as { a_items?: unknown[]; b_items?: unknown[]; shuffle_options?: boolean };
  const itemLabel = (item: unknown) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const row = item as Record<string, unknown>;
      return String(row.text ?? row.label ?? row.name ?? "");
    }
    return String(item ?? "");
  };
  const aItems = Array.isArray(opts.a_items) ? opts.a_items.map(itemLabel) : [];
  const bItems = Array.isArray(opts.b_items) ? opts.b_items.map(itemLabel) : [];
  const rows = aItems.map((leftLabel, i) => ({ key: String(i + 1), leftLabel }));
  const letters = bItems.map((_, i) => String.fromCharCode(65 + i));
  const displayOptions = useMemo<Array<{ label: string; letter: string }>>(() => {
    const values = bItems.map((label, index) => ({ label, letter: String.fromCharCode(65 + index) }));
    if (opts.shuffle_options === false || values.length < 2) return values;
    // A new mounted attempt gets a different visual order. Answer values keep
    // their original letters, so saved work and grading remain stable.
    const shuffled = [...values];
    for (let index = shuffled.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
    }
    return shuffled;
  // A question's answer state deliberately does not reshuffle its options.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);
  const [active, setActive] = useState<string | null>(null);
  const matched = value ?? {};

  // Read-only, presentation-only correctness lookup per row — mirrors isCorrect()'s own MATCHING
  // logic in lib/quizScoring.ts but never feeds back into scoring, only into which color a card gets.
  function expectedFor(rowKey: string): string | null {
    if (Array.isArray(question.correct_answer)) {
      const pair = (question.correct_answer as Array<{ a: number; b: string }>).find((p) => String(p.a) === rowKey);
      return pair ? String(pair.b).trim().toUpperCase() : null;
    }
    const correct = asRecord(question.correct_answer);
    return correct[rowKey] != null ? String(correct[rowKey]).trim().toUpperCase() : null;
  }

  function pick(rowKey: string, letter: string) {
    if (disabled) return;
    const next = { ...matched };
    if (next[rowKey] === letter) {
      delete next[rowKey]; // tapping the same letter again clears the match
    } else {
      next[rowKey] = letter;
    }
    onChange(next);
    setActive(null);
  }

  function clearRow(rowKey: string) {
    if (disabled) return;
    const next = { ...matched };
    delete next[rowKey];
    onChange(next);
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">Tap a number, then its match</p>
        {rows.map(({ key, leftLabel }) => {
          const pickedLetter = matched[key];
          const expected = disabled ? expectedFor(key) : null;
          const rowCorrect = disabled && expected ? pickedLetter?.toUpperCase() === expected : false;
          const rowWrong = disabled && Boolean(pickedLetter) && expected !== null && !rowCorrect;
          return (
            <motion.button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => setActive(active === key ? null : key)}
              whileTap={{ scale: disabled ? 1 : 0.97 }}
              className={`flex items-center justify-between gap-2 rounded-[14px] border-2 px-3 py-2.5 text-left text-sm font-semibold shadow-sm transition-colors ${
                rowCorrect
                  ? "border-[var(--br-success)] bg-[var(--br-success)]/10"
                  : rowWrong
                  ? "border-[var(--br-danger)] bg-[var(--br-danger)]/10"
                  : active === key
                  ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/5"
                  : pickedLetter
                  ? "border-[var(--br-chart-primary)]/30 bg-surface"
                  : "border-[var(--br-surface-strong)] bg-surface"
              }`}
            >
              <span>{key}. {leftLabel}</span>
              <span className="flex items-center gap-1">
                {pickedLetter ? (
                  <motion.span
                    key={pickedLetter}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 500, damping: 24 }}
                    className={`grid size-6 place-items-center rounded-full text-xs font-extrabold text-on-dark ${
                      rowCorrect ? "bg-[var(--br-success)]" : rowWrong ? "bg-[var(--br-danger)]" : "bg-[var(--br-chart-primary)]"
                    }`}
                  >
                    {pickedLetter}
                  </motion.span>
                ) : (
                  <span className="grid size-6 place-items-center rounded-full border border-dashed border-[var(--br-text-muted)] text-xs text-[var(--br-text-muted)]">?</span>
                )}
                {pickedLetter && !disabled ? (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); clearRow(key); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); clearRow(key); } }}
                    className="text-[var(--br-text-muted)] hover:text-[var(--br-danger)]"
                    aria-label={`Clear match for ${key}`}
                  >
                    ×
                  </span>
                ) : null}
                {disabled && rowCorrect ? <CheckCircle2 size={16} className="text-[var(--br-success)]" /> : null}
                {disabled && rowWrong ? <XCircle size={16} className="text-[var(--br-danger)]" /> : null}
              </span>
            </motion.button>
          );
        })}
      </div>
      <div className="grid gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--br-text-muted)]">{active ? `Now tap ${bItems.length ? "the match" : ""} for ${active}` : "Options"}</p>
        {displayOptions.map(({ label, letter }) => {
          const linkedRows = rows.filter((r) => matched[r.key] === letter).map((r) => r.key);
          return (
            <motion.button
              key={letter}
              type="button"
              disabled={disabled || !active}
              onClick={() => { if (active) pick(active, letter); }}
              whileTap={{ scale: disabled || !active ? 1 : 0.97 }}
              className={`flex items-center justify-between gap-2 rounded-[14px] border-2 px-3 py-2.5 text-left text-sm shadow-sm transition-colors ${
                linkedRows.length > 0 ? "border-[var(--br-chart-primary)]/30 bg-[var(--br-chart-primary)]/5" : "border-[var(--br-surface-strong)] bg-surface"
              } ${active && !disabled ? "cursor-pointer hover:border-[var(--br-chart-primary)]" : ""} disabled:opacity-60`}
            >
              <span><strong>{letter}.</strong> {label}</span>
              {linkedRows.length > 0 ? (
                <span className="rounded-full bg-[var(--br-chart-primary)]/15 px-2 py-0.5 text-xs font-extrabold text-[var(--br-chart-primary)]">{linkedRows.join(", ")}</span>
              ) : null}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}


function ErrorCorrection({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value: { selected_span?: string; correction?: string };
  disabled: boolean;
  onChange: (value: { selected_span?: string; correction?: string }) => void;
}) {
  const opts = asRecord(question.options) as { mode?: string; text?: string; note?: string };
  const mode = opts.mode === "spot_and_fix" ? "spot_and_fix" : "rewrite";
  const text = String(opts.text ?? "");
  // Word tokens only (no whitespace entries) so indices line up cleanly for contiguous-range selection.
  const words = text.split(/\s+/).filter((w) => w !== "");

  if (mode === "spot_and_fix") {
    const selectedSpan = value.selected_span ?? "";
    // Find which word indices are currently selected by matching the stored phrase back against the word list.
    // (Selection is re-derived from selected_span so this works after a page refresh / saved attempt review too.)
    const selectedIndices = findContiguousIndices(words, selectedSpan);

    function toggleWord(index: number) {
      let next: number[];
      if (selectedIndices.includes(index)) {
        // Clicking an already-selected word shrinks the selection back to before that word.
        next = selectedIndices.filter((i) => i < index);
      } else if (selectedIndices.length === 0) {
        next = [index];
      } else {
        const min = Math.min(...selectedIndices);
        const max = Math.max(...selectedIndices);
        if (index === max + 1) {
          // Extend the selection to the right.
          next = [...selectedIndices, index];
        } else if (index === min - 1) {
          // Extend the selection to the left.
          next = [index, ...selectedIndices];
        } else {
          // Clicked somewhere non-adjacent — start a fresh single-word selection there.
          next = [index];
        }
      }
      const phrase = next.map((i) => words[i].replace(/[.,!?;:]+$/, "")).join(" ");
      onChange({ ...value, selected_span: phrase });
    }

    return (
      <div className="grid gap-3">
        <p className="text-xs text-[var(--br-text-muted)]">
          Click the word or words that are wrong, then type the fix.
        </p>
        <div className="flex flex-wrap gap-1 rounded-[14px] bg-[var(--br-canvas-elevated)] p-3 text-sm leading-7">
          {words.map((word, i) => {
            const selected = selectedIndices.includes(i);
            return (
              <button
                key={i}
                type="button"
                disabled={disabled}
                onClick={() => toggleWord(i)}
                className={`rounded px-1 transition-colors ${
                  selected ? "bg-[var(--br-danger)]/20 font-semibold text-[var(--br-dark-card)]" : "hover:bg-surface"
                }`}
              >
                {word}
              </button>
            );
          })}
        </div>
        {selectedSpan ? (
          <p className="text-xs text-[var(--br-text-muted)]">
            Selected: <span className="font-medium text-[var(--br-dark-card)]">&quot;{selectedSpan}&quot;</span>
          </p>
        ) : null}
        <input
          type="text"
          disabled={disabled}
          value={value.correction ?? ""}
          onChange={(e) => onChange({ ...value, correction: e.target.value })}
          placeholder="Type the correction"
          className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold outline-none focus:border-[var(--br-chart-primary)] focus:bg-surface"
        />
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <p className="rounded-[14px] bg-[var(--br-canvas-elevated)] p-3 text-sm leading-6">{text}</p>
      <input
        type="text"
        disabled={disabled}
        value={value.correction ?? ""}
        onChange={(e) => onChange({ ...value, correction: e.target.value })}
        placeholder="Type the corrected sentence"
        className="rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold outline-none focus:border-[var(--br-chart-primary)] focus:bg-surface"
      />
    </div>
  );
}

// Given the saved selected phrase, figure out which contiguous run of word indices it corresponds to,
// so the click UI can re-highlight the right words (e.g. after loading a saved/reviewed attempt).
function findContiguousIndices(words: string[], selectedSpan: string): number[] {
  if (!selectedSpan) return [];
  const cleanedWords = words.map((w) => w.replace(/[.,!?;:]+$/, "").toLowerCase());
  const spanWords = selectedSpan.toLowerCase().split(/\s+/).filter(Boolean);
  if (spanWords.length === 0) return [];
  for (let start = 0; start <= cleanedWords.length - spanWords.length; start++) {
    let matches = true;
    for (let j = 0; j < spanWords.length; j++) {
      if (cleanedWords[start + j] !== spanWords[j]) {
        matches = false;
        break;
      }
    }
    if (matches) return Array.from({ length: spanWords.length }, (_, j) => start + j);
  }
  return [];
}

function Reordering({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value?: string[];
  disabled: boolean;
  onChange: (value: string[]) => void;
}) {
  const opts = asRecord(question.options) as { items?: unknown[]; level?: string };
  const items = Array.isArray(opts.items) ? opts.items.map((item) => asRecord(item as Json)) : [];
  const byId = new Map(items.map((item) => [String(item.id), String(item.text ?? "")]));
  const order = value && value.length === items.length ? value : items.map((item) => String(item.id));
  const isWordLevel = opts.level === "word";

  function move(from: number, to: number) {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  }

  if (isWordLevel) {
    return (
      <Reorder.Group
        as="div"
        axis="x"
        values={order}
        onReorder={onChange}
        className="flex flex-wrap gap-2 rounded-[14px] bg-[var(--br-canvas-elevated)] p-3"
      >
        {order.map((id, i) => (
          <Reorder.Item
            key={id}
            value={id}
            drag={!disabled}
            dragElastic={0.15}
            whileDrag={{ scale: 1.08, boxShadow: "0 8px 20px rgba(108,59,255,.25)", zIndex: 10 }}
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
            className="flex touch-none select-none items-center gap-1 rounded-[14px] border border-[var(--br-surface-strong)] bg-surface px-2 py-1 text-sm shadow-sm"
          >
            <button type="button" disabled={disabled || i === 0} onClick={() => move(i, i - 1)} className="text-[var(--br-text-muted)] hover:text-[var(--br-dark-card)] disabled:opacity-25" aria-label="Move left">
              ←
            </button>
            <span className={`px-1 ${disabled ? "" : "cursor-grab active:cursor-grabbing"}`}>{byId.get(id) ?? ""}</span>
            <button type="button" disabled={disabled || i === order.length - 1} onClick={() => move(i, i + 1)} className="text-[var(--br-text-muted)] hover:text-[var(--br-dark-card)] disabled:opacity-25" aria-label="Move right">
              →
            </button>
          </Reorder.Item>
        ))}
      </Reorder.Group>
    );
  }

  return (
    <Reorder.Group as="div" axis="y" values={order} onReorder={onChange} className="grid gap-2">
      {order.map((id, i) => (
        <Reorder.Item
          key={id}
          value={id}
          drag={!disabled}
          dragElastic={0.15}
          whileDrag={{ scale: 1.02, boxShadow: "0 8px 20px rgba(108,59,255,.2)", zIndex: 10 }}
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className="flex touch-none items-center gap-3 rounded-[14px] border border-[var(--br-surface-strong)] bg-surface px-3 py-2 text-sm shadow-sm"
        >
          <span className={`select-none text-[var(--br-text-muted)] ${disabled ? "" : "cursor-grab active:cursor-grabbing"}`}>⠿</span>
          <span className="flex-1 select-none">{byId.get(id) ?? ""}</span>
          <div className="flex gap-1">
            <button type="button" disabled={disabled || i === 0} onClick={() => move(i, i - 1)} className="rounded border border-[var(--br-surface-strong)] px-2 py-1 text-xs text-[var(--br-text-muted)] hover:bg-surface disabled:opacity-25" aria-label="Move up">
              ↑
            </button>
            <button type="button" disabled={disabled || i === order.length - 1} onClick={() => move(i, i + 1)} className="rounded border border-[var(--br-surface-strong)] px-2 py-1 text-xs text-[var(--br-text-muted)] hover:bg-surface disabled:opacity-25" aria-label="Move down">
              ↓
            </button>
          </div>
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}

function ShortAnswer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (value: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options) as {
    sample_answer?: string;
    min_words?: number;
    required_words?: string[];
    show_required_words?: boolean;
    allow_self_graded?: boolean;
    allow_ai_feedback?: boolean;
    allow_teacher_review?: boolean;
  };
  const text = value?.text ?? "";
  const minWords = Number(opts.min_words ?? 0);
  const requiredWords = Array.isArray(opts.required_words) ? opts.required_words.filter(Boolean) : [];
  const showRequiredWords = opts.show_required_words !== false;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const lowerText = text.toLowerCase();
  const unmet = {
    lengthOk: minWords === 0 || wordCount >= minWords,
    wordsOk: !showRequiredWords || requiredWords.length === 0 || requiredWords.every((word) => lowerText.includes(word.toLowerCase()))
  };

  // Unified onto the same 3-mode grading system (Self-graded / AI Feedback / Teacher Review) as the
  // other 8 writing types, replacing the old bespoke "Got it / Needs work" self-mark buttons and the
  // separate auto-triggered correction-only AI feedback flow.
  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  if (submitted) {
    return (
      <div className="grid gap-3">
        <div className="rounded-[14px] bg-[var(--br-canvas-elevated)] p-3 text-sm leading-6 whitespace-pre-wrap">
          {text || <span className="text-[var(--br-text-muted)]">(No answer written)</span>}
        </div>

        {!unmet.lengthOk || !unmet.wordsOk ? (
          <p className="rounded-[14px] border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
            {!unmet.lengthOk && !unmet.wordsOk
              ? `You submitted without meeting the ${minWords}-word minimum or using all required words.`
              : !unmet.lengthOk
              ? `You submitted without meeting the ${minWords}-word minimum.`
              : "You submitted without using all the required words."}
          </p>
        ) : null}

        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="SHORT_ANSWER"
          prompt={question.question_text}
          submissionText={text}
          modelAnswer={opts.sample_answer}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <textarea
        rows={5}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Write your answer..."
        className="w-full rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold outline-none focus:border-[var(--br-chart-primary)] focus:bg-surface"
      />
      {minWords > 0 || (requiredWords.length > 0 && showRequiredWords) ? (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {minWords > 0 ? (
            <span className={wordCount >= minWords ? "text-[var(--br-chart-secondary)]" : "text-[var(--br-text-muted)]"}>
              {wordCount} / {minWords} words
            </span>
          ) : null}
          {requiredWords.length > 0 && showRequiredWords ? (
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-[var(--br-text-muted)]">Use:</span>
              {requiredWords.map((word) => (
                <span
                  key={word}
                  className={`rounded-full border px-2 py-0.5 ${
                    lowerText.includes(word.toLowerCase()) ? "border-[var(--br-success)] bg-[var(--br-success)]/10 text-[var(--br-chart-secondary)]" : "border-[var(--br-surface-strong)] text-[var(--br-text-muted)]"
                  }`}
                >
                  {word}
                </span>
              ))}
            </span>
          ) : null}
        </div>
      ) : null}
      {!unmet.lengthOk || !unmet.wordsOk ? (
        <p className="rounded-[14px] border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
          {!unmet.lengthOk && !unmet.wordsOk
            ? `Write at least ${minWords} words and use all the required words above before you can check your answer.`
            : !unmet.lengthOk
            ? `Write at least ${minWords} words before you can check your answer.`
            : "Use all the required words above before you can check your answer."}
        </p>
      ) : null}
    </div>
  );
}

function Summarization({
  question,
  value,
  submitted,
  onChange
}: {
  question: QuizQuestion;
  value?: { text?: string; selfMarked?: boolean };
  submitted: boolean;
  onChange: (value: { text?: string; selfMarked?: boolean }) => void;
}) {
  const opts = asRecord(question.options) as { passage?: string; max_words?: number; sample_answer?: string };
  const text = value?.text ?? "";
  const selfMarked = value?.selfMarked;
  const maxWords = Number(opts.max_words ?? 0);
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const passage = String(opts.passage ?? "");
  const lengthOk = maxWords === 0 || wordCount <= maxWords;

  if (submitted) {
    return (
      <div className="grid gap-4">
        {passage ? (
          <div className="rounded-[14px] bg-[var(--br-canvas-elevated)] border border-[var(--br-surface-strong)] p-4 text-sm leading-6 text-[var(--br-dark-card)]">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--br-text-muted)]">Passage</p>
            <div className="whitespace-pre-wrap font-medium">{passage}</div>
          </div>
        ) : null}

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--br-text-muted)]">Your Summary</p>
          <div className="rounded-[14px] bg-[var(--br-canvas-elevated)] border border-[var(--br-surface-strong)] p-4 text-sm leading-6 whitespace-pre-wrap font-semibold">
            {text || <span className="text-[var(--br-text-muted)]">(No summary written)</span>}
          </div>
          {maxWords > 0 ? (
            <p className="mt-1.5 text-xs text-[var(--br-text-muted)]">
              Word count: <span className={lengthOk ? "text-[var(--br-chart-secondary)] font-bold" : "text-[var(--br-danger)] font-bold"}>{wordCount}</span> / {maxWords} words
            </p>
          ) : null}
        </div>

        {opts.sample_answer ? (
          <div className="rounded-[14px] border border-[var(--br-success)]/30 bg-[var(--br-success)]/5 p-4 text-sm leading-6">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--br-chart-secondary)]">Model Summary</p>
            <div className="font-semibold text-[var(--br-dark-card)]">{opts.sample_answer}</div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--br-surface-strong)] pt-3">
          <span className="text-sm font-semibold text-[var(--br-text-muted)]">How did you do?</span>
          <button
            type="button"
            onClick={() => onChange({ text, selfMarked: true })}
            className={`rounded-[14px] border px-4 py-2 text-sm font-extrabold transition-colors ${
              selfMarked === true ? "border-[var(--br-success)] bg-[var(--br-success)]/10 text-[var(--br-chart-secondary)]" : "border-[var(--br-surface-strong)] text-[var(--br-text-muted)] hover:bg-surface-muted"
            }`}
          >
            Got it
          </button>
          <button
            type="button"
            onClick={() => onChange({ text, selfMarked: false })}
            className={`rounded-[14px] border px-4 py-2 text-sm font-extrabold transition-colors ${
              selfMarked === false ? "border-[var(--br-danger)] bg-[var(--br-danger)]/10 text-[var(--br-danger)]" : "border-[var(--br-surface-strong)] text-[var(--br-text-muted)] hover:bg-surface-muted"
            }`}
          >
            Needs work
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {passage ? (
        <div className="rounded-[14px] bg-[var(--br-canvas-elevated)] border border-[var(--br-surface-strong)] p-4 text-sm leading-6 text-[var(--br-dark-card)]">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--br-text-muted)]">Passage to Summarize</p>
          <div className="whitespace-pre-wrap font-medium">{passage}</div>
        </div>
      ) : null}

      <div className="grid gap-2">
        <textarea
          rows={5}
          value={text}
          onChange={(e) => onChange({ text: e.target.value, selfMarked: undefined })}
          placeholder="Write your summary here..."
          className="w-full rounded-[14px] border border-[var(--br-surface-strong)] bg-[var(--br-canvas-elevated)] px-3 py-3 text-sm font-semibold outline-none focus:border-[var(--br-chart-primary)] focus:bg-surface"
        />
        {maxWords > 0 ? (
          <div className="flex justify-between items-center text-xs">
            <span className={lengthOk ? "text-[var(--br-chart-secondary)] font-semibold" : "text-[var(--br-danger)] font-semibold"}>
              {wordCount} / {maxWords} words maximum
            </span>
            {!lengthOk ? (
              <span className="text-[var(--br-danger)] font-bold">Word limit exceeded!</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const DRAG_TARGET_COLORS = [
  "var(--br-brand)",
  "var(--br-info)",
  "var(--br-success)",
  "var(--br-warning)",
  "var(--br-action)",
  "var(--br-chart-primary)",
  "var(--br-chart-secondary)",
];

function DragDrop({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value: Record<string, string>;
  disabled: boolean;
  onChange: (value: Record<string, string>) => void;
}) {
  const opts = asRecord(question.options) as { items?: unknown[]; targets?: unknown[] };
  const items = Array.isArray(opts.items) ? opts.items.map((item) => asRecord(item as Json)) : [];
  const targets = Array.isArray(opts.targets) ? opts.targets.map(String) : [];
  const correct = asRecord(question.correct_answer);
  const [picked, setPicked] = useState<string | null>(null);
  const dragItemId = useRef<string | null>(null);

  function normalizedTarget(target: unknown) {
    return String(target ?? "").trim().toLocaleLowerCase();
  }
  function targetTone(target: string) {
    const index = targets.findIndex((candidate) => normalizedTarget(candidate) === normalizedTarget(target));
    return DRAG_TARGET_COLORS[(index >= 0 ? index : 0) % DRAG_TARGET_COLORS.length];
  }
  function targetBoxStyle(target: string) {
    const color = targetTone(target);
    return {
      borderColor: `color-mix(in srgb, ${color} 58%, var(--br-border))`,
      backgroundColor: `color-mix(in srgb, ${color} 7%, var(--br-surface))`,
    };
  }
  function itemStyle(target: string, isIncorrect = false) {
    const color = targetTone(target);
    return {
      borderColor: `color-mix(in srgb, ${color} 68%, var(--br-border))`,
      backgroundColor: `color-mix(in srgb, ${color} 13%, var(--br-surface))`,
      boxShadow: isIncorrect ? "inset 0 0 0 1px var(--br-danger)" : undefined,
    };
  }

  function place(itemId: string, target: string) {
    onChange({ ...value, [itemId]: target });
    setPicked(null);
  }
  function unplace(itemId: string) {
    const next = { ...value };
    delete next[itemId];
    onChange(next);
  }

  const unplacedItems = items.filter((item) => !value[String(item.id)]);

  return (
    <div className="grid gap-4">
      {disabled ? (
        <p className="rounded-[12px] bg-[var(--br-info-soft)] px-3 py-2 text-xs font-semibold text-[var(--br-text-muted)]">
          Item colours show the correct box. <span className="text-[var(--br-success)]">✓ Correct</span> · <span className="text-[var(--br-danger)]">× Incorrect</span>
        </p>
      ) : null}
      <motion.div layout className="flex min-h-[3rem] flex-wrap gap-2 rounded-[14px] bg-[var(--br-canvas-elevated)] p-3">
        {unplacedItems.length === 0 ? (
          <span className="text-xs text-[var(--br-text-muted)]">All items placed.</span>
        ) : (
          unplacedItems.map((item) => {
            const id = String(item.id);
            const expectedTarget = String(correct[id] ?? "");
            return (
              <motion.button
                key={id}
                layoutId={`dragdrop-${question.id}-${id}`}
                layout
                type="button"
                disabled={disabled}
                draggable={!disabled}
                whileTap={{ scale: 0.95 }}
                onDragStart={() => { dragItemId.current = id; }}
                onClick={() => setPicked(picked === id ? null : id)}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                style={disabled && expectedTarget ? itemStyle(expectedTarget, true) : undefined}
                className={`rounded-[14px] border px-3 py-1.5 text-left text-sm shadow-sm transition-colors ${
                  picked === id ? "border-[var(--br-success)] bg-[var(--br-success)]/10 text-[var(--br-chart-secondary)]" : "border-[var(--br-surface-strong)] bg-surface hover:bg-surface"
                }`}
              >
                <span className="block font-semibold">{String(item.text ?? "")}</span>
                {disabled ? (
                  <span className="mt-0.5 flex items-center gap-1 text-[10px] font-black text-[var(--br-danger)]">
                    <XCircle size={11} /> Not placed{expectedTarget ? ` · belongs in ${expectedTarget}` : ""}
                  </span>
                ) : null}
              </motion.button>
            );
          })
        )}
      </motion.div>
      {picked ? <p className="text-xs text-[var(--br-text-muted)]">Now tap a box below to place it there.</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {targets.map((target) => {
          const placedItems = items.filter((item) => normalizedTarget(value[String(item.id)]) === normalizedTarget(target));
          const tone = targetTone(target);
          return (
            <motion.div
              key={target}
              layout
              animate={picked ? { scale: [1, 1.015, 1] } : { scale: 1 }}
              transition={{ duration: 1.1, repeat: picked ? Infinity : 0, ease: "easeInOut" }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (dragItemId.current) { place(dragItemId.current, target); dragItemId.current = null; } }}
              onClick={() => { if (picked) place(picked, target); }}
              onKeyDown={(event) => {
                if (picked && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  place(picked, target);
                }
              }}
              role={!disabled && picked ? "button" : undefined}
              tabIndex={!disabled && picked ? 0 : undefined}
              aria-label={!disabled && picked ? `Place selected item in ${target}` : undefined}
              style={targetBoxStyle(target)}
              className={`rounded-[14px] border-2 border-dotted p-3 text-sm transition-all ${picked ? "cursor-pointer brightness-[0.98] hover:brightness-[0.95]" : ""}`}
            >
              <p className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wide text-[var(--br-text-muted)]">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: tone }} />
                {target}
              </p>
              {placedItems.length > 0 ? (
                <motion.div layout className="flex flex-wrap gap-1.5">
                  {placedItems.map((placedItem) => {
                    const itemId = String(placedItem.id);
                    const expectedTarget = String(correct[itemId] ?? "");
                    const isCorrectPlacement = normalizedTarget(target) === normalizedTarget(expectedTarget);
                    const displayToneTarget = disabled && expectedTarget ? expectedTarget : target;
                    return (
                      <motion.button
                        key={itemId}
                        layoutId={`dragdrop-${question.id}-${itemId}`}
                        layout
                        initial={{ scale: 0.7, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        type="button"
                        disabled={disabled}
                        onClick={(e) => { e.stopPropagation(); unplace(itemId); }}
                        style={itemStyle(displayToneTarget, disabled && !isCorrectPlacement)}
                        className="rounded-[14px] border px-3 py-1.5 text-left text-sm text-[var(--br-dark-card)] shadow-sm"
                      >
                        <span className="block font-semibold">{String(placedItem.text ?? "")}{!disabled ? <span className="ml-1 text-[var(--br-text-muted)]">×</span> : null}</span>
                        {disabled ? (
                          <span className={`mt-0.5 flex items-center gap-1 text-[10px] font-black ${isCorrectPlacement ? "text-[var(--br-success)]" : "text-[var(--br-danger)]"}`}>
                            {isCorrectPlacement ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                            {isCorrectPlacement ? "Correct" : `Incorrect · belongs in ${expectedTarget || "another box"}`}
                          </span>
                        ) : null}
                      </motion.button>
                    );
                  })}
                </motion.div>
              ) : (
                <span className="text-xs text-[var(--br-text-muted)]">Empty</span>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

type PronunciationTarget = { id: string; text: string; color: string; audioUrl?: string; accent?: "en-GB" | "en-US"; cefrLevel?: string | null; wordMetadata?: { ipa?: string; syllables?: Array<{ text: string; stress: "primary" | "secondary" | "unstressed" }>; part_of_speech?: string; meaning?: string; example_sentence?: string; common_mistake?: string } };

function OralResponse({
  question,
  value,
  disabled,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: OralResponseValue;
  disabled: boolean;
  submitted: boolean;
  onChange: (value: OralResponseValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const maxSeconds = Math.max(5, Number(opts.max_seconds ?? 60));
  const allowSelfGraded = opts.allow_self_graded !== false;
  const modelAnswer = String(opts.model_answer ?? "").trim();
  const targetPhrases = Array.isArray(opts.target_phrases)
    ? opts.target_phrases.map(String).map((phrase) => phrase.trim()).filter(Boolean)
    : typeof opts.target_phrases === "string"
      ? opts.target_phrases.split(/\r?\n/).map((phrase) => phrase.trim()).filter(Boolean)
      : [];
  // Historical finalized attempts use the shared writing shape (`text`) while
  // live oral answers use the oral-specific `transcript` key. Read both so an
  // older response remains reviewable after later attempts are created.
  const persistedText = (value as (OralResponseValue & { text?: string }) | undefined)?.text;
  const recordedResponse = String(value?.transcript ?? persistedText ?? "").trim();
  const hasRecordedResponse = Boolean(recordedResponse);
  const [supported, setSupported] = useState(true);
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcriptionError, setTranscriptionError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recordingRef = useRef(false);
  const startedAtRef = useRef(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setSupported(Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined");
    return () => {
      recordingRef.current = false;
      mediaRecorderRef.current?.stop();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function startRecording() {
    if (disabled || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return;
    setTranscriptionError(null);
    setProcessing(false);
    recordingRef.current = true;
    startedAtRef.current = Date.now();
    setSeconds(0);
    setRecording(true);
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!recordingRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
        .find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setTranscriptionError("The microphone stopped unexpectedly. Please try again.");
        recordingRef.current = false;
        setRecording(false);
        setProcessing(false);
      };
      recorder.onstop = async () => {
        mediaRecorderRef.current = null;
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        const audio = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        audioChunksRef.current = [];
        if (!audio.size) {
          setProcessing(false);
          setTranscriptionError("No audio was recorded. Please try again.");
          return;
        }
        setProcessing(true);
        const form = new FormData();
        form.append("file", audio, `oral-response.${audio.type.includes("mp4") ? "mp4" : "webm"}`);
        form.append("durationSeconds", String(Math.floor((Date.now() - startedAtRef.current) / 1000)));
        try {
          const response = await fetch("/api/speech/transcribe", { method: "POST", body: form });
          const result = await response.json().catch(() => ({})) as { transcript?: string; error?: string };
          if (!response.ok || !result.transcript) {
            setTranscriptionError(result.error || "Transcription is temporarily unavailable. Please try again later.");
            return;
          }
          onChange({
            transcript: result.transcript,
            duration_seconds: Math.floor((Date.now() - startedAtRef.current) / 1000),
            self_rating: value?.self_rating,
          });
        } catch {
          setTranscriptionError("Transcription is temporarily unavailable. Please try again later.");
        } finally {
          setProcessing(false);
        }
      };
      recorder.start(1000);
      playRecordingStart();
    } catch {
      recordingRef.current = false;
      setRecording(false);
      setProcessing(false);
      setTranscriptionError("Microphone access was blocked. Please allow microphone access and try again.");
    }
  }

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state === "recording") {
      recordingRef.current = false;
      setRecording(false);
      setProcessing(true);
      playRecordingEnd();
      mediaRecorderRef.current.stop();
      return;
    }
    if (recordingRef.current) {
      recordingRef.current = false;
      setRecording(false);
      setProcessing(false);
    }
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setSeconds(elapsed);
      if (elapsed >= maxSeconds) stopRecording();
    }, 250);
    return () => window.clearInterval(timer);
  }, [recording, maxSeconds, stopRecording]);

  if (!supported && !submitted) {
    return <p className="rounded-[14px] border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Audio recording is unavailable in this browser. Try a current version of Chrome, Edge, or Safari.</p>;
  }

  return (
    <div className="relative grid justify-items-center gap-4 overflow-hidden rounded-[24px] border border-violet-200/80 bg-gradient-to-br from-violet-50 via-white to-orange-50 p-6 text-center shadow-sm">
      <div className="pointer-events-none absolute -left-12 -top-14 size-36 rounded-full bg-[var(--br-chart-primary)]/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 -right-10 size-40 rounded-full bg-[var(--br-action)]/15 blur-2xl" />
      {targetPhrases.length > 0 ? (
        <div className="relative z-10 w-full rounded-[16px] border border-violet-200 bg-white/75 p-4 text-left">
          <p className="mb-2 text-xs font-black uppercase tracking-wider text-[var(--br-chart-primary)]">Target phrases</p>
          <div className="flex flex-wrap gap-2">
            {targetPhrases.map((phrase, index) => (
              <span key={`${phrase}-${index}`} className="rounded-full bg-violet-100 px-3 py-1.5 text-sm font-semibold text-violet-800">
                {phrase}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {!submitted ? <>
      <div className="relative grid place-items-center">
        {recording ? (
          <>
            <span className="absolute size-24 animate-ping rounded-full bg-[var(--br-chart-primary)]/20 [animation-duration:1.6s]" />
            <span className="absolute size-28 animate-pulse rounded-full border border-[var(--br-chart-primary)]/25" />
          </>
        ) : !hasRecordedResponse ? (
          <span className="absolute size-24 animate-pulse rounded-full bg-[var(--br-action)]/15" />
        ) : (
          <span className="absolute size-24 rounded-full bg-[var(--br-success)]/15" />
        )}
        <motion.button
          type="button"
          disabled={disabled || processing}
          onClick={recording ? stopRecording : startRecording}
          aria-label={recording ? "Tap to finish speaking" : hasRecordedResponse ? "Record again" : "Start speaking"}
          whileHover={disabled ? undefined : { scale: 1.06 }}
          whileTap={disabled ? undefined : { scale: 0.94 }}
          className={`relative z-10 grid size-20 place-items-center rounded-full text-white shadow-lg transition-colors disabled:opacity-50 ${recording ? "bg-gradient-to-br from-[var(--br-chart-primary)] to-[var(--br-brand)]" : hasRecordedResponse ? "bg-[var(--br-success)]" : "bg-gradient-to-br from-[var(--br-action)] to-[var(--br-action-strong)]"}`}
        >
          {recording ? <MicOff size={30} /> : hasRecordedResponse ? <CheckCircle2 size={31} /> : <Mic size={30} />}
        </motion.button>
      </div>
      {recording ? (
        <div className="relative z-10 space-y-2">
          <div className="flex h-5 items-center justify-center gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((bar) => <span key={bar} className="w-1 animate-pulse rounded-full bg-[var(--br-chart-primary)]" style={{ height: `${10 + (bar % 3) * 5}px`, animationDelay: `${bar * 100}ms` }} />)}
          </div>
          <p className="text-sm font-bold text-[var(--br-chart-primary)]">I&apos;m listening · Tap to finish · {Math.max(0, maxSeconds - seconds)}s</p>
        </div>
      ) : processing ? (
        <p className="relative z-10 flex items-center gap-2 text-sm font-bold text-[var(--br-chart-primary)]"><Loader2 size={16} className="animate-spin" /> Preparing your response…</p>
      ) : hasRecordedResponse ? (
        <p className="relative z-10 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-700">{submitted ? "Response recorded" : "Response recorded · Tap the green button to record again"}</p>
      ) : (
        <p className="relative z-10 text-sm font-bold text-[var(--br-action-strong)]">Tap the microphone and start speaking</p>
      )}
      {transcriptionError ? <p className="relative z-10 w-full rounded-[14px] border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-900">{transcriptionError}</p> : null}
      {targetPhrases.length > 0 && !submitted && !hasRecordedResponse ? <p className="relative z-10 text-xs text-[var(--br-text-muted)]">Speak naturally and try to use the target language.</p> : null}
      </> : null}
      {submitted && recordedResponse ? (
        <>
          <div className="w-full rounded-[14px] bg-[var(--br-canvas-elevated)] p-3 text-left text-sm leading-6 whitespace-pre-wrap">
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Your spoken response</p>
            {recordedResponse}
          </div>
          <WritingEvaluationInterface
            activityId={question.source_activity_id ?? question.id}
            activityType="ORAL_RESPONSE"
            prompt={question.question_text}
            submissionText={recordedResponse}
            modelAnswer={modelAnswer}
            rubricGuidance={targetPhrases.length ? `Target phrases to consider for meaningful spoken use: ${targetPhrases.join(", ")}` : undefined}
            allowSelfGraded={allowSelfGraded}
            allowAiFeedback={opts.allow_ai_feedback !== false}
            allowTeacherReview={opts.allow_teacher_review !== false}
            questionKey={question.id}
            quizId={quizId}
            lessonId={lessonId}
            initialValue={{ ...value, text: recordedResponse, transcript: recordedResponse } as unknown as WritingAnswerValue}
            onGraded={(outcome) => onChange({ ...value, ...outcome, text: recordedResponse, transcript: recordedResponse } as OralResponseValue)}
          />
        </>
      ) : submitted ? <p className="w-full rounded-[14px] bg-[var(--br-canvas-elevated)] p-4 text-sm text-[var(--br-text-muted)]">Your recorded response is unavailable for review.</p> : null}
    </div>
  );
}

function Pronunciation({
  question,
  value,
  disabled,
  onChange
}: {
  question: QuizQuestion;
  value?: PronunciationValue;
  disabled: boolean;
  onChange: (value: PronunciationValue) => void;
}) {
  const opts = asRecord(question.options) as { level?: string; title?: string; passage?: string; targets?: unknown[]; max_attempts?: number; max_recording_seconds?: number; audio_url?: string; score_mode?: string; quota_mode?: string; activity_id?: string };
  const level = opts.level === "sentence" || opts.level === "paragraph" ? "sentence" : "word";
  const recordingLimitSeconds = level === "word" ? 5 : Math.max(5, Math.min(30, Math.round(Number(opts.max_recording_seconds ?? 30) || 30)));
  const targets: PronunciationTarget[] = Array.isArray(opts.targets)
    ? opts.targets.map((t) => {
        const row = asRecord(t as Json);
        return { id: String(row.id ?? ""), text: String(row.text ?? ""), color: String(row.color ?? "var(--br-achievement)"), audioUrl: String(row.audio_url ?? row.audioUrl ?? ""), accent: (row.accent === "en-GB" || row.accent === "en-US" ? row.accent : undefined) as PronunciationTarget["accent"], cefrLevel: typeof row.cefr_level === "string" ? row.cefr_level : null, wordMetadata: row.word_metadata && typeof row.word_metadata === "object" ? row.word_metadata as PronunciationTarget["wordMetadata"] : undefined };
      }).filter((target) => target.text.trim())
    : [];
  const maxAttempts = Math.max(1, Number(opts.max_attempts ?? 3));
  const passage = String(opts.passage ?? "");
  const referenceAudioUrl = String(opts.audio_url ?? "").trim();
  const isSelfGradedTwister = opts.score_mode === "self_grade_3" || opts.score_mode === "reference_audio_similarity";
  const results = value?.results ?? {};
  const targetScores = value?.targetScores ?? {};
  const attemptsUsed = value?.attemptsUsed ?? {};
  const transcripts = value?.transcripts ?? {};
  const assessments = value?.assessments ?? {};
  const [micState, setMicState] = useState<"idle" | "listening" | "transcribing" | "error">("idle");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [activeTargetIndex, setActiveTargetIndex] = useState(() => {
    const firstIncomplete = targets.findIndex((target) => value?.results?.[target.id] !== true);
    return firstIncomplete < 0 ? 0 : firstIncomplete;
  });
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const activeKeyRef = useRef<string | null>(null);
  const activeTargetsRef = useRef<PronunciationTarget[]>([]);
  const startedAtRef = useRef(0);
  const recordingRef = useRef(false);
  const recordingTimeoutRef = useRef<number | null>(null);

  // "Until mastered" quota: the server decides; this only mirrors its answer.
  const quotaActivityId = opts.quota_mode === "until_mastered" && !isSelfGradedTwister ? String(opts.activity_id ?? "") : "";
  const [quotas, setQuotas] = useState<Record<string, { mastered: boolean; used: number; limit: number }>>({});
  const quotaLeft = (key: string) => quotas[key] ? Math.max(0, quotas[key].limit - quotas[key].used) : null;
  const isMastered = (key: string) => quotas[key]?.mastered === true;

  useEffect(() => {
    if (!quotaActivityId) return;
    let cancelled = false;
    void fetch(`/api/speech/pronunciation-assess?activityId=${encodeURIComponent(quotaActivityId)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((body) => { if (!cancelled && body?.quotas) setQuotas(body.quotas); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [quotaActivityId]);

  // Words mastered earlier count as done in this attempt too.
  useEffect(() => {
    if (disabled) return;
    const fresh = targets.map((target) => target.id).filter((id) => quotas[level === "word" ? id : "__passage__"]?.mastered && results[id] !== true);
    if (!fresh.length) return;
    const nextResults = { ...results };
    const nextTargetScores = { ...targetScores };
    const nextAttemptsUsed = { ...attemptsUsed };
    fresh.forEach((id) => {
      nextResults[id] = true;
      nextTargetScores[id] = Math.max(90, nextTargetScores[id] ?? 0);
      const key = level === "word" ? id : "__passage__";
      nextAttemptsUsed[key] = Math.max(1, nextAttemptsUsed[key] ?? 0);
    });
    onChange({ results: nextResults, targetScores: nextTargetScores, attemptsUsed: nextAttemptsUsed, transcripts, assessments });
  }, [quotas, disabled, value]);

  useEffect(() => () => {
    recordingRef.current = false;
    if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current);
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (micState !== "listening") return;
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [micState]);

  async function finishRecording() {
    const key = activeKeyRef.current;
    if (!key || !recorderRef.current || recorderRef.current.state !== "recording") return;
    if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current);
    recordingTimeoutRef.current = null;
    recordingRef.current = false;
    setMicState("transcribing");
    recorderRef.current.stop();
  }

  async function recordFor(key: string, checkTargets: PronunciationTarget[]) {
    if (disabled || (micState !== "idle" && micState !== "error")) return;
    setError(null);
    setMicState("idle");
    const usedSoFar = attemptsUsed[key] ?? 0;
    if (quotaActivityId ? isMastered(key) || quotaLeft(key) === 0 : usedSoFar >= maxAttempts) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Audio recording is unavailable in this browser. Please try Chrome or Edge.");
      setMicState("error");
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
        .find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      activeKeyRef.current = key;
      activeTargetsRef.current = checkTargets;
      startedAtRef.current = Date.now();
      recordingRef.current = true;
      setSeconds(0);
      setActiveKey(key);
      setMicState("listening");
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onerror = () => {
        setError("The microphone stopped unexpectedly. Please try again.");
        setMicState("error");
        recordingRef.current = false;
      };
      recorder.onstop = async () => {
        if (recordingTimeoutRef.current !== null) window.clearTimeout(recordingTimeoutRef.current);
        recordingTimeoutRef.current = null;
        const audio = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const durationSeconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
        const currentKey = activeKeyRef.current;
        const currentTargets = activeTargetsRef.current;
        chunksRef.current = [];
        recorderRef.current = null;
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (!audio.size || !currentKey) {
          setError("No audio was recorded. Please try again.");
          setMicState("error");
          return;
        }
        try {
          const wav = await recordingToWav(audio);
          if (!await hasSpeechLikeActivity(wav)) {
            setError("We didn’t detect speech. Please try again and speak clearly near the microphone.");
            setMicState("error");
            setActiveKey(null);
            activeKeyRef.current = null;
            return;
          }
          const form = new FormData();
          form.append("file", wav, "pronunciation.wav");
          form.append("durationSeconds", String(durationSeconds));
          form.append("referenceText", level === "word" ? currentTargets.map((target) => target.text).join(" ") : passage);
          form.append("locale", currentTargets[0]?.accent ?? "en-US");
          // The server looks up the text from this id; referenceText only serves creator previews.
          if (opts.activity_id) form.append("activityId", opts.activity_id);
          else form.append("questionId", question.id);
          form.append("targetKey", currentKey);
          const response = await fetch("/api/speech/pronunciation-assess", { method: "POST", body: form });
          const body = await response.json().catch(() => ({})) as { transcript?: string; error?: string; overallScore?: number; accuracyScore?: number; fluencyScore?: number; completenessScore?: number; prosodyScore?: number; words?: PronunciationAssessmentSummary["words"]; quota?: { mastered: boolean; used: number; limit: number } };
          if (body.quota) setQuotas((current) => ({ ...current, [currentKey]: body.quota! }));
          if (!response.ok || typeof body.overallScore !== "number") throw new Error(body.error || (response.status === 422 ? "We could not hear clear speech. Please move closer to the microphone and try again." : "Pronunciation feedback is temporarily unavailable."));
          const transcript = String(body.transcript ?? "").trim();
          const overallScore = body.overallScore ?? 0;
          const nextResults = { ...results };
          const nextTargetScores = { ...targetScores };
          const words = body.words ?? [];
          const detailedWords = targetAssessmentWords(words, currentTargets);
          const assessment: PronunciationAssessmentSummary = { overallScore, accuracyScore: body.accuracyScore ?? overallScore, fluencyScore: body.fluencyScore, completenessScore: body.completenessScore, prosodyScore: body.prosodyScore, words: detailedWords };
          currentTargets.forEach((target) => {
            const word = detailedWords.find((item) => normalizePronunciationToken(item.text) === normalizePronunciationToken(target.text));
            const score = word && Number.isFinite(word.score) ? Math.max(0, Math.min(100, word.score)) : 0;
            nextTargetScores[target.id] = score;
            if (score >= 90 && (level !== "word" || transcriptContainsTarget(transcript, target.text))) nextResults[target.id] = true;
          });
          onChange({
            results: nextResults,
            targetScores: nextTargetScores,
            attemptsUsed: { ...attemptsUsed, [currentKey]: usedSoFar + 1 },
            transcripts: { ...transcripts, [currentKey]: transcript },
            assessments: { ...assessments, [currentKey]: assessment },
          });
          setMicState("idle");
          setActiveKey(null);
        } catch (transcriptionError) {
          setError(transcriptionError instanceof Error ? transcriptionError.message : "Transcription is temporarily unavailable. Please try again.");
          setMicState("error");
          setActiveKey(null);
          activeKeyRef.current = null;
        }
      };
      recorder.start(500);
      playRecordingStart();
      // The Azure short-audio endpoint accepts at most 30 seconds.
      recordingTimeoutRef.current = window.setTimeout(() => {
        recordingTimeoutRef.current = null;
        if (recordingRef.current && activeKeyRef.current === key) void finishRecording();
      }, recordingLimitSeconds * 1000);
    } catch {
      setError("Microphone access was blocked. Please allow microphone access and try again.");
      setMicState("error");
      setActiveKey(null);
      activeKeyRef.current = null;
    }
  }

  const passageKey = "__passage__";
  const passageTargets = targets;
  const segments = targets.length > 0
    ? passage.split(new RegExp(`(${targets.map((t) => t.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "i")).filter(Boolean)
    : [passage];

  const overallScores = Object.values(assessments).map((assessment) => assessment.overallScore).filter((score) => Number.isFinite(score));
  const averageScore = overallScores.length ? Math.round(overallScores.reduce((sum, score) => sum + score, 0) / overallScores.length) : null;
  const assessmentWords = Object.values(assessments).flatMap((assessment) => assessment.words ?? []);
  const targetWordRows = targets.map((target) => ({ target, word: assessmentWords.find((word) => normalizePronunciationToken(word.text) === normalizePronunciationToken(target.text)) }));
  const scoreMessage = averageScore == null ? "Ready when you are" : averageScore >= 85 ? "Strong start" : averageScore >= 70 ? "Good progress" : "Let’s focus on one sound";
  const scoreCopy = averageScore == null ? "Listen once, then record your voice for precise word and sound feedback." : averageScore >= 85 ? "Clear and natural overall. Focus on the highlighted sounds to sound even more fluent." : "You’re building a good foundation. A focused retry will help the highlighted sounds land more clearly.";
  const scoreBadge = averageScore == null ? "Not attempted" : averageScore >= 85 ? "Great clarity" : averageScore >= 70 ? "Keep building" : "Focus next";

  if (isSelfGradedTwister) {
    const target = targets[0];
    const targetId = target?.id ?? "twister";
    const score = targetScores[targetId];
    return <TongueTwisterPracticeCard
      item={{ text: passage, audio_path: referenceAudioUrl, highlights: [] }}
      title={String(opts.title ?? "Tongue Twister Challenge")}
      score={Number.isFinite(score) ? score : undefined}
      disabled={disabled}
      onScore={(nextScore) => {
        const nextTargetScores = { ...targetScores };
        const nextResults = { ...results };
        const nextAssessments = { ...assessments };
        if (nextScore === undefined) {
          delete nextTargetScores[targetId];
          delete nextResults[targetId];
          delete nextAssessments.__passage__;
        } else {
          nextTargetScores[targetId] = nextScore;
          nextResults[targetId] = nextScore === 3;
          nextAssessments.__passage__ = { overallScore: nextScore, accuracyScore: nextScore };
        }
        onChange({
          results: nextResults,
          targetScores: nextTargetScores,
          attemptsUsed: nextScore === undefined ? attemptsUsed : { ...attemptsUsed, __passage__: (attemptsUsed.__passage__ ?? 0) + 1 },
          assessments: nextAssessments,
        });
      }}
    />;
  }

  if (level === "word") {
    if (!targets.length) {
      return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No practice words are configured for this activity.</div>;
    }

    const currentIndex = Math.max(0, Math.min(activeTargetIndex, targets.length - 1));
    const currentTarget = targets[currentIndex];
    const currentAssessment = assessments[currentTarget.id];
    const currentWord = currentAssessment?.words?.find((word) => normalizePronunciationToken(word.text) === normalizePronunciationToken(currentTarget.text));
    const currentScoreValue = targetScores[currentTarget.id];
    const currentScore = Number.isFinite(currentScoreValue) ? Math.max(0, Math.min(100, currentScoreValue)) : null;
    const currentPoints = pronunciationTargetPoints(value, currentTarget.id);
    const currentAttempts = attemptsUsed[currentTarget.id] ?? 0;
    const earnedPoints = targets.reduce((sum, target) => sum + pronunciationTargetPoints(value, target.id), 0);
    const currentTranscript = transcripts[currentTarget.id]?.trim();
    const isCurrentListening = activeKey === currentTarget.id && micState === "listening";
    const isCurrentSuccessful = results[currentTarget.id] === true || isMastered(currentTarget.id);
    const hasAttemptsLeft = quotaActivityId ? quotaLeft(currentTarget.id) !== 0 : currentAttempts < maxAttempts;
    const triesLeft = quotaActivityId ? quotaLeft(currentTarget.id) : maxAttempts - currentAttempts;
    const mastered = isMastered(currentTarget.id);
    const canNavigate = micState !== "listening" && micState !== "transcribing";
    const pointLabel = (points: number) => `${points} ${points === 1 ? "point" : "points"}`;
    const phonemeTone = (score: number) => score >= 85
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : score >= 60
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-rose-200 bg-rose-50 text-rose-800";

    return (
      <div className="grid w-full min-w-0 max-w-full gap-4 rounded-[24px] border border-slate-200 bg-white p-3 shadow-sm sm:gap-6 sm:p-5">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {targets.length > 1 ? <nav className="flex max-w-full flex-wrap items-center justify-center" aria-label="Pronunciation word progress">
            {targets.map((target, index) => {
              const isCurrent = currentIndex === index;
              const wasAttempted = (attemptsUsed[target.id] ?? 0) > 0;
              return <button key={target.id} type="button" disabled={!canNavigate} onClick={() => { setActiveTargetIndex(index); setError(null); }} aria-label={`Go to word ${index + 1} of ${targets.length}`} aria-current={isCurrent ? "step" : undefined} title={`Word ${index + 1}`} className="grid size-8 shrink-0 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-50">
                <span className={`h-2.5 rounded-full transition-all ${isCurrent ? "w-6 bg-[var(--br-action)]" : wasAttempted ? "w-2.5 bg-[var(--br-brand)]" : "w-2.5 bg-[var(--br-border-strong)]"}`} />
              </button>;
            })}
          </nav> : null}
          <span className="inline-flex min-h-7 items-center rounded-full border border-[var(--br-brand)]/15 bg-[var(--br-brand)]/[0.06] px-2.5 text-[11px] font-extrabold tabular-nums text-[var(--br-brand)]" aria-label={`${Number(earnedPoints.toFixed(1))} of ${targets.length} points earned`}>
            {Number(earnedPoints.toFixed(1))}/{targets.length} pts
          </span>
        </div>

        <section className="grid min-w-0 justify-items-center gap-4 px-1 py-2 text-center sm:gap-5" aria-label={`${currentTarget.text} pronunciation practice`}>
          <div className="space-y-2">
            {currentTarget.audioUrl ? <AudioTrackPlayer key={`${currentTarget.id}-${currentTarget.audioUrl}`} variant="compact" value={[{ id: currentTarget.id, url: currentTarget.audioUrl, label: `Listen to ${currentTarget.text}` }]} className="justify-center" /> : <button type="button" disabled title="Example audio has not been added yet" aria-label={`Example audio for ${currentTarget.text} is not available yet`} className="mx-auto grid size-12 place-items-center rounded-full bg-orange-100 text-orange-700 opacity-60"><Volume2 size={21} /></button>}
            <h3 className="break-words text-4xl font-black tracking-tight sm:text-5xl" style={{ color: currentTarget.color }}>{currentTarget.text}</h3>
            <p><span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-800">{currentTarget.accent === "en-GB" ? "Say it in British English (UK)" : "Say it in American English (US)"}</span></p>
            {currentTarget.wordMetadata?.ipa || currentTarget.cefrLevel || currentTarget.wordMetadata?.syllables?.length || currentTarget.wordMetadata?.meaning ? <div className="mx-auto max-w-xl space-y-2 text-center">{currentTarget.wordMetadata?.ipa || currentTarget.cefrLevel ? <div className="flex flex-wrap items-center justify-center gap-2">{currentTarget.wordMetadata?.ipa ? <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 font-mono text-sm font-semibold text-violet-800">/{currentTarget.wordMetadata.ipa}/</span> : null}{currentTarget.cefrLevel ? <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-extrabold text-slate-600">{currentTarget.cefrLevel}</span> : null}</div> : null}{currentTarget.wordMetadata?.syllables?.length ? <div className="flex flex-wrap items-center justify-center gap-1 text-sm font-bold text-slate-700" aria-label="Syllables and word stress">{currentTarget.wordMetadata.syllables.map((syllable, index) => <span key={`${syllable.text}-${index}`} className={`rounded-md px-1.5 py-0.5 ${syllable.stress === "primary" ? "bg-orange-100 text-orange-800 underline decoration-2 underline-offset-2" : syllable.stress === "secondary" ? "bg-violet-50 text-violet-800" : "bg-slate-50 text-slate-600"}`}>{syllable.text}</span>)}</div> : null}{currentTarget.wordMetadata?.meaning ? <p className="text-sm text-slate-600">{currentTarget.wordMetadata.meaning}</p> : null}</div> : null}
          </div>

          <div className="relative grid place-items-center">
            {isCurrentListening ? (
              <>
                <span className="absolute size-24 animate-ping rounded-full bg-orange-400/20 [animation-duration:1.6s]" />
                <span className="absolute size-28 animate-pulse rounded-full border border-orange-400/30" />
              </>
            ) : isCurrentSuccessful ? (
              <span className="absolute size-24 rounded-full bg-emerald-500/15" />
            ) : (
              <span className="absolute size-24 rounded-full bg-orange-500/15" />
            )}
            <motion.button
              type="button"
              disabled={disabled || micState === "transcribing" || (isCurrentSuccessful || !hasAttemptsLeft) && !isCurrentListening}
              onClick={() => (isCurrentListening ? void finishRecording() : void recordFor(currentTarget.id, [currentTarget]))}
              aria-label={isCurrentListening ? `Finish recording ${currentTarget.text}` : isCurrentSuccessful ? `${currentTarget.text} completed` : `Record ${currentTarget.text}`}
              whileHover={disabled || isCurrentSuccessful || !hasAttemptsLeft ? undefined : { scale: 1.06 }}
              whileTap={disabled || isCurrentSuccessful || !hasAttemptsLeft ? undefined : { scale: 0.94 }}
              className={`relative z-10 grid size-20 place-items-center rounded-full text-white shadow-lg transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${isCurrentListening ? "bg-gradient-to-br from-orange-500 to-rose-500" : isCurrentSuccessful ? "bg-emerald-600" : "bg-gradient-to-br from-orange-400 to-rose-500"}`}
            >
              {micState === "transcribing" && activeKey === currentTarget.id
                ? <Loader2 size={30} className="animate-spin" />
                : isCurrentListening
                  ? <MicOff size={30} />
                  : isCurrentSuccessful
                    ? <CheckCircle2 size={31} />
                    : <Mic size={30} />}
            </motion.button>
          </div>

          {isCurrentListening ? (
            <div className="space-y-2" role="status" aria-live="polite">
              <div className="flex h-5 items-center justify-center gap-1" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((bar) => <span key={bar} className="w-1 animate-pulse rounded-full bg-orange-500" style={{ height: `${10 + (bar % 3) * 5}px`, animationDelay: `${bar * 100}ms` }} />)}
              </div>
              <p className="text-sm font-bold text-slate-700">Listening · Tap to finish · {Math.max(0, recordingLimitSeconds - seconds)}s left</p>
            </div>
          ) : micState === "transcribing" && activeKey === currentTarget.id ? (
            <p className="flex items-center gap-2 text-sm font-bold text-slate-700" role="status"><Loader2 size={16} className="animate-spin" /> Preparing your feedback…</p>
          ) : isCurrentSuccessful ? (
            <p className="text-sm font-bold text-emerald-700">{mastered ? "Mastered · No more practice needed" : `Word complete · ${pointLabel(currentPoints)} earned`}</p>
          ) : !hasAttemptsLeft ? (
            <p className="text-sm font-semibold text-slate-600">{quotaActivityId ? "Today’s checks are used. Try again tomorrow." : "No attempts left for this word."}</p>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-800">Tap the microphone and say “{currentTarget.text}”</p>
              <p className="text-xs font-medium text-slate-500">{triesLeft === null ? "" : `${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left${quotaActivityId ? " today" : ""} · `}5-second recording limit</p>
            </div>
          )}

          {error ? <div className="flex w-full items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-sm font-medium text-amber-900" role="alert"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div> : null}
        </section>

        {currentScore !== null ? (
          <section className="grid min-w-0 gap-4 border-t border-slate-200 px-1 pt-4" aria-live="polite" aria-label={`${currentTarget.text} pronunciation feedback`}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Your word score</p>
                <p className="mt-1 text-2xl font-black text-slate-900">{Math.round(currentScore)}<span className="ml-1 text-sm font-bold text-slate-500">/100</span></p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-sm font-bold ${currentPoints === 1 ? "bg-emerald-100 text-emerald-800" : currentPoints === 0.5 ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>
                {pointLabel(currentPoints)}
              </span>
            </div>

            {currentTranscript ? <p className="text-sm text-slate-600">Heard: <span className="font-bold text-slate-900">{currentTranscript}</span></p> : null}

            {currentWord?.phonemes.length ? (
              <div className="grid gap-3">
                <h4 className="text-sm font-bold text-slate-900">Sound feedback</h4>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {currentWord.phonemes.map((phoneme, index) => (
                    <div key={`${phoneme.expected}-${index}`} className={`rounded-xl border p-3 ${phonemeTone(phoneme.score)}`}>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-lg font-black">/{phoneme.expected}/</span>
                        <span className="rounded-full bg-white/80 px-2 py-0.5 text-xs font-bold">{Math.round(phoneme.score)}</span>
                      </div>
                      {phoneme.spoken && phoneme.spoken !== phoneme.expected ? <p className="mt-1 text-xs font-semibold">Heard as /{phoneme.spoken}/</p> : <p className="mt-1 text-xs font-medium opacity-80">Expected sound</p>}
                      <p className="mt-2 text-xs font-bold">{phoneme.score >= 85 ? "Clear" : phoneme.score >= 60 ? "Almost there" : "Needs practice"}</p>
                      <PhonemeSoundButtons expected={phoneme.expected} spoken={phoneme.spoken} locale={currentTarget.accent} />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">We couldn’t get sound details from this recording. Try saying just this word clearly.</p>
            )}

            <p className="text-xs text-slate-500">Word points: 90–100 = 1 · 50–89 = 0.5 · Below 50 = 0</p>
          </section>
        ) : null}

        {targets.length > 1 ? (
          <nav className="grid w-full min-w-0 grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:flex sm:items-center sm:justify-between" aria-label="Pronunciation word navigation">
            <button type="button" disabled={currentIndex === 0 || !canNavigate} onClick={() => { setActiveTargetIndex(currentIndex - 1); setError(null); }} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-full border border-slate-200 px-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:px-4">
              <ChevronLeft size={17} /> Previous
            </button>
            {currentIndex < targets.length - 1 ? (
              <button type="button" disabled={!canNavigate} onClick={() => { setActiveTargetIndex(currentIndex + 1); setError(null); }} className="inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-full bg-slate-900 px-2 text-sm font-bold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:px-4">
                {currentAttempts === 0 ? "Skip for now" : "Next word"} <ChevronRight size={17} />
              </button>
            ) : <span className="col-span-2 text-center text-xs font-semibold text-slate-500 sm:col-span-1 sm:text-right">Last word</span>}
          </nav>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative grid w-full min-w-0 max-w-full gap-4 overflow-hidden rounded-[24px] border border-slate-200/80 bg-gradient-to-br from-[#f8f7ff] via-white to-[#fff8f0] p-3 sm:gap-5 sm:rounded-[28px] sm:p-6">
      <div className="pointer-events-none absolute -left-16 -top-16 size-52 rounded-full bg-indigo-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-14 size-64 rounded-full bg-orange-300/15 blur-3xl" />
      <div className="relative z-10 flex min-w-0 flex-col items-center gap-3 px-1 py-1 sm:gap-4">
        {referenceAudioUrl ? <AudioTrackPlayer variant="compact" value={[{ id: "reference", url: referenceAudioUrl, label: "Listen to example" }]} className="shrink-0" /> : null}
        <p className="w-full min-w-0 break-words text-center text-[2rem] font-black leading-[1.4] tracking-tight text-slate-900 sm:text-3xl sm:leading-[1.4]">{segments.map((segment, index) => { const target = targets.find((item) => item.text.toLowerCase() === segment.toLowerCase()); return target ? <span key={index} className="mx-0.5 inline-block align-baseline rounded-md border-b-[3px] px-1 py-0" style={{ color: target.color, borderColor: target.color, backgroundColor: "color-mix(in srgb, currentColor 10%, white)" }}>{segment}</span> : <span key={index}>{segment}</span>; })}</p>
        <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-800">{targets[0]?.accent === "en-GB" ? "Read it in British English (UK)" : "Read it in American English (US)"}</span>
      </div>
      <div className="relative z-10 grid w-full min-w-0 justify-items-center gap-3 py-1">
        <div className={`relative grid size-24 place-items-center rounded-full text-white shadow-xl transition ${micState === "listening" ? "bg-rose-500 ring-8 ring-rose-100" : "bg-gradient-to-br from-orange-400 to-rose-500"}`}><span className="absolute inset-2 rounded-full border border-white/30" /><button type="button" disabled={disabled || micState === "transcribing" || micState !== "listening" && (isMastered(passageKey) || quotaLeft(passageKey) === 0)} onClick={() => (micState === "listening" ? void finishRecording() : void recordFor(passageKey, passageTargets))} className="relative grid size-20 place-items-center rounded-full" aria-label={micState === "listening" ? "Finish recording" : "Start recording"}>{micState === "transcribing" ? <Loader2 size={30} className="animate-spin" /> : micState === "listening" ? <MicOff size={30} /> : <Mic size={30} />}</button></div>
        <div className="flex w-full min-w-0 max-w-xl flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:gap-3"><div className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden rounded-full bg-slate-50 px-3 sm:px-5">{Array.from({ length: 44 }, (_, index) => <span key={index} className={`w-1 shrink-0 rounded-full ${index % 5 === 0 ? "h-7 bg-orange-300" : index % 3 === 0 ? "h-4 bg-blue-200" : "h-2 bg-slate-200"}`} />)}</div><span className="self-end text-xs font-bold text-slate-500 sm:self-auto">{formatPronunciationTime(micState === "listening" ? seconds : 0)} / {formatPronunciationTime(recordingLimitSeconds)}</span></div>
        <p className="w-full min-w-0 break-words text-center text-sm font-black text-slate-800">{micState === "listening" ? "I’m listening · Tap to finish" : micState === "transcribing" ? "Preparing your feedback…" : isMastered(passageKey) ? "Mastered · No more practice needed" : quotaLeft(passageKey) === 0 ? "Today’s checks are used. Try again tomorrow." : "Tap the microphone and start speaking"}</p>
      </div>
      {error ? <div className="relative z-10 flex items-start gap-3 rounded-[16px] border border-amber-200 bg-amber-50 p-4 text-left text-sm font-semibold text-amber-900"><AlertCircle size={18} className="mt-0.5 shrink-0" />{error}</div> : null}
      {averageScore != null ? <div className="relative z-10 grid items-start gap-5 rounded-[24px] border border-slate-200/80 bg-white p-4 text-left shadow-sm sm:grid-cols-[auto_1fr] sm:p-6"><div className="mx-auto grid size-28 place-items-center rounded-full p-2 sm:mx-0 sm:size-32" style={{ background: `conic-gradient(#10b981 0 ${averageScore}%, #e2e8f0 ${averageScore}% 100%)` }}><div className="grid size-full place-items-center rounded-full bg-white"><span className="text-center"><strong className="block text-3xl font-black text-slate-900 sm:text-4xl">{averageScore}</strong><small className="text-xs font-bold text-slate-500">out of 100</small></span></div></div><div className="min-w-0"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-2xl font-black text-slate-900">{scoreMessage}</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">{scoreCopy}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-black ${averageScore >= 85 ? "bg-emerald-100 text-emerald-800" : averageScore >= 70 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>{scoreBadge}</span></div><p className="mt-4 text-xs font-black uppercase tracking-wider text-indigo-600">Recognized sentence</p><div className="mt-2 flex flex-wrap gap-2">{segments.map((segment, index) => <span key={index} className="rounded-lg bg-slate-100 px-2.5 py-1 text-sm font-bold text-slate-700">{segment}</span>)}</div><div className="mt-4 flex flex-wrap gap-4 text-xs font-bold"><span className="text-emerald-700">● Good</span><span className="text-amber-700">● Needs practice</span><span className="text-rose-700">● Try again</span></div></div><div className="sm:col-span-2"><div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="flex items-center gap-2 text-base font-black text-slate-900"><Sparkles size={17} className="text-indigo-600" /> Sound breakdown</p><span className="text-xs font-bold text-indigo-600">Target words only</span></div><div className="mt-3 grid gap-4">{targetWordRows.map(({ target, word }) => <section key={`target-${target.id}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="text-lg font-black" style={{ color: target.color }}>{target.text}</h4><p className="mt-1 text-xs font-semibold text-slate-500">{word ? `${word.phonemes.length} sounds analyzed` : "Azure could not confidently align this target"}</p></div>{word ? <span className={`rounded-full px-2.5 py-1 text-xs font-black ${word.score >= 85 ? "bg-emerald-100 text-emerald-800" : word.score >= 60 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>{Math.round(word.score)}/100</span> : <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-black text-amber-800">Try again</span>}</div>{word ? <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{word.phonemes.map((phoneme, index) => <div key={`${phoneme.expected}-${index}`} className="rounded-xl border border-white bg-white p-3 shadow-sm"><div className="flex items-start justify-between gap-2"><p className="font-mono text-lg font-black text-slate-900">/{phoneme.expected}/</p><span className={`rounded-full px-2 py-1 text-[10px] font-black ${phoneme.score >= 85 ? "bg-emerald-100 text-emerald-800" : phoneme.score >= 60 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>{Math.round(phoneme.score)}</span></div>{phoneme.spoken && phoneme.spoken !== phoneme.expected ? <p className="mt-1 text-[11px] font-semibold text-rose-700">Heard as /{phoneme.spoken}/</p> : <p className="mt-1 text-[11px] font-semibold text-slate-500">Expected sound</p>}<div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full ${phoneme.score >= 85 ? "bg-emerald-500" : phoneme.score >= 60 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${Math.max(6, phoneme.score)}%` }} /></div><p className="mt-1 text-right text-[11px] font-bold text-slate-500">{phoneme.score >= 85 ? "Clear" : phoneme.score >= 60 ? "Almost there" : "Needs practice"}</p><PhonemeSoundButtons expected={phoneme.expected} spoken={phoneme.spoken} locale={targets[0]?.accent} /></div>)}</div> : <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">Try saying “{target.text}” clearly in the next recording so we can score each sound.</p>}</section>)}</div></div></div> : null}
      <p className="relative z-10 text-center text-xs text-slate-400">Your recording is used to generate pronunciation feedback.</p>
    </div>
  );
}

function DictationPlayer({
  question,
  value,
  disabled,
  onChange,
}: {
  question: QuizQuestion;
  value?: string;
  disabled: boolean;
  onChange: (val: string) => void;
}) {
  const opts = asRecord(question.options);
  const audioUrl = String(opts.audio_url ?? "");
  const hint = String(opts.hint ?? "");
  const [speed, setSpeed] = useState<number>(1.0);
  const [playsCount, setPlaysCount] = useState<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function togglePlay() {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      audioRef.current.playbackRate = speed;
      audioRef.current.play();
      setPlaysCount((c) => c + 1);
    } else {
      audioRef.current.pause();
    }
  }

  return (
    <div className="space-y-4">
      {audioUrl ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-moss/20 bg-moss/5 p-3.5">
          <audio ref={audioRef} src={audioUrl} />
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-2 rounded-lg bg-moss px-4 py-2 text-sm font-semibold text-on-dark shadow-xs hover:bg-moss/90"
          >
            <Volume2 size={16} /> Play Audio ({playsCount > 0 ? `${playsCount}x` : "Tap to listen"})
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-[var(--br-border)] bg-surface px-2 py-1 text-xs">
            <span className="text-[var(--br-text-muted)] font-medium mr-1">Speed:</span>
            {[0.75, 1.0, 1.25].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSpeed(s);
                  if (audioRef.current) audioRef.current.playbackRate = s;
                }}
                className={`px-2 py-0.5 rounded font-bold transition ${
                  speed === s ? "bg-moss text-on-dark" : "text-[var(--br-text-muted)] hover:bg-black/5"
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-[var(--br-text-muted)] italic">No audio clip provided.</p>
      )}

      {hint && (
        <p className="text-xs text-[var(--br-text-muted)] bg-black/5 px-3 py-2 rounded-lg border border-[var(--br-border)]">
          <span className="font-bold">Hint:</span> {hint}
        </p>
      )}

      <div>
        <label className="block text-xs font-semibold text-[var(--br-text-muted)] mb-1">Type what you hear:</label>
        <textarea
          rows={3}
          disabled={disabled}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Listen carefully and type the exact sentence..."
          className="w-full rounded-xl border border-[var(--br-border)] bg-surface p-3 text-sm font-medium text-ink focus:border-moss focus:outline-hidden disabled:bg-black/5"
        />
      </div>
    </div>
  );
}

function ListenSelectPlayer({
  question,
  value,
  disabled,
  onChange,
}: {
  question: QuizQuestion;
  value?: string;
  disabled: boolean;
  onChange: (val: string) => void;
}) {
  const opts = asRecord(question.options);
  const audioUrl = String(opts.audio_url ?? "");
  const choices = Array.isArray(opts.choices) ? opts.choices.map((c) => asRecord(c as Json)) : [];
  const audioRef = useRef<HTMLAudioElement | null>(null);

  return (
    <div className="space-y-4">
      {audioUrl && (
        <div className="flex items-center gap-3 rounded-xl border border-moss/20 bg-moss/5 p-3.5">
          <audio ref={audioRef} src={audioUrl} />
          <button
            type="button"
            onClick={() => audioRef.current?.play()}
            className="inline-flex items-center gap-2 rounded-lg bg-moss px-4 py-2 text-sm font-semibold text-on-dark shadow-xs hover:bg-moss/90"
          >
            <Volume2 size={16} /> Listen Prompt Audio
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {choices.map((choice, i) => {
          const id = String(choice.id ?? i);
          const label = String(choice.text ?? choice.label ?? "");
          const imageUrl = String(choice.image_url ?? choice.imageUrl ?? "");
          const isSelected = value === id;

          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(id)}
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 p-3.5 text-center transition ${
                isSelected
                  ? "border-moss bg-moss/10 shadow-xs"
                  : "border-[var(--br-border)] bg-surface hover:border-moss/40 hover:bg-moss/5"
              }`}
            >
              {imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt={label} className="max-h-32 w-full rounded-lg object-cover" />
              )}
              {label && <span className="text-sm font-semibold text-ink">{label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type ShadowingPlayerProps = {
  question: QuizQuestion;
  value?: ShadowingValue;
  disabled: boolean;
  onChange: (val: ShadowingValue) => void;
  onFinish?: () => void;
  finishPending?: boolean;
  questionPosition?: number;
  questionCount?: number;
};

function ShadowingPlayer(props: ShadowingPlayerProps) {
  if (asRecord(props.question.options).layered_flow === true) return <LayeredShadowingPlayer {...props} />;
  return asRecord(props.question.options).shadowing_mode === "CHUNK_AB" || asRecord(props.question.options).shadowing_mode === "SENTENCE_AB"
    ? <SentenceShadowingPlayer {...props} />
    : <LegacyShadowingPlayer {...props} />;
}

function playShadowingWindow(
  url: string,
  startSeconds: number,
  endSeconds: number,
  token: number,
  tokenRef: { current: number },
  audioRef: { current: HTMLAudioElement | null },
  reusableAudio?: HTMLAudioElement | null,
) {
  return new Promise<boolean>((resolve) => {
    const audio = reusableAudio ?? new Audio(url);
    if (reusableAudio && audio.src !== new URL(url, window.location.href).href) audio.src = url;
    audio.preload = "auto";
    audioRef.current = audio;
    let finished = false;
    const finish = (played = false) => {
      if (finished) return;
      finished = true;
      audio.pause();
      audio.removeEventListener("loadedmetadata", onReady);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("pause", onPause);
      if (audioRef.current === audio) audioRef.current = null;
      resolve(played);
    };
    const onEnded = () => finish(true);
    const onError = () => finish();
    const onTimeUpdate = () => {
      if (Number.isFinite(endSeconds) && audio.currentTime >= endSeconds) finish(true);
      if (tokenRef.current !== token) finish();
    };
    const onPause = () => { if (tokenRef.current !== token) finish(); };
    const onReady = () => {
      if (tokenRef.current !== token) return finish();
      const duration = Number.isFinite(audio.duration) ? audio.duration : endSeconds;
      const start = Math.min(Math.max(0, startSeconds), duration);
      const end = Number.isFinite(endSeconds) ? Math.min(Math.max(start, endSeconds), duration) : duration;
      if (!(end > start)) return finish();
      audio.currentTime = start;
      audio.addEventListener("timeupdate", onTimeUpdate);
      audio.addEventListener("ended", onEnded, { once: true });
      void audio.play().catch(() => finish());
    };
    audio.addEventListener("loadedmetadata", onReady, { once: true });
    audio.addEventListener("error", onError, { once: true });
    audio.addEventListener("pause", onPause);
    if (audio.readyState >= 1) onReady();
    else audio.load();
  });
}

function LayeredShadowingPlayer({ question, value, disabled, onChange, onFinish, finishPending = false, questionPosition = 0, questionCount = 1 }: ShadowingPlayerProps) {
  const options = asRecord(question.options);
  const targetText = shadowingSentenceText(options);
  const audioUrl = String(options.audio_url ?? "");
  const accent = String(options.accent ?? "");
  const accentLabel = accent === "en-GB" ? "British English" : accent === "en-US" ? "American English" : "";
  const cefrLevel = String(options.cefr_level ?? "").trim();
  const maxRecordingSeconds = Math.max(5, Math.min(60, Math.round(Number(options.max_recording_seconds ?? 15) || 15)));
  const maxAttempts = Math.max(1, Math.min(100, Number(options.max_attempts ?? 3) || 3));
  const [stage, setStage] = useState<"listen" | "say" | "compare">("listen");
  const [modelDurationSeconds, setModelDurationSeconds] = useState<number | null>(null);
  const [modelListened, setModelListened] = useState(false);
  const [modelLoopEnabled, setModelLoopEnabled] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [recordingSecondsLeft, setRecordingSecondsLeft] = useState(maxRecordingSeconds);
  const [attemptsUsed, setAttemptsUsed] = useState(() => Math.max(0, Number(asRecord(value as Json).attempts_used ?? 0) || 0));
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [learnerAudioUrl, setLearnerAudioUrl] = useState<string | null>(null);
  const [modelPlaying, setModelPlaying] = useState(false);
  const [learnerPlaying, setLearnerPlaying] = useState(false);
  const [comparisonPlaying, setComparisonPlaying] = useState(false);
  const [comparisonLoopEnabled, setComparisonLoopEnabled] = useState(false);
  const [comparisonHeard, setComparisonHeard] = useState(Boolean(asRecord(value as Json).comparison_heard));
  const [wordCoverage, setWordCoverage] = useState<number | null>(() => typeof asRecord(value as Json).word_coverage === "number" ? Number(asRecord(value as Json).word_coverage) : null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const attemptsUsedRef = useRef(attemptsUsed);
  const comparisonHeardRef = useRef(comparisonHeard);
  const wordCoverageRef = useRef<number | null>(wordCoverage);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const loopTokenRef = useRef(0);
  const comparisonLoopRef = useRef(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const modelAudioRef = useRef<HTMLAudioElement | null>(null);
  const learnerAudioRef = useRef<HTMLAudioElement | null>(null);
  const modelCompareHeardRef = useRef(false);
  const learnerCompareHeardRef = useRef(false);
  const readyToRecord = Boolean(audioUrl && targetText.trim());

  const saveProgress = useCallback((next: ShadowingValue) => {
    // Keep fields written by the older phase/repetition workflow when this activity is resumed
    // in the newer Listen → Say it → Compare flow.
    onChange({ ...asRecord(value as Json), ...next } as ShadowingValue);
  }, [onChange, value]);

  const stopComparison = useCallback(() => {
    loopTokenRef.current += 1;
    activeAudioRef.current?.pause();
    activeAudioRef.current = null;
    comparisonLoopRef.current = false;
    setComparisonLoopEnabled(false);
    setComparisonPlaying(false);
  }, []);

  useEffect(() => {
    const modelAudio = modelAudioRef.current;
    const learnerAudio = learnerAudioRef.current;
    return () => {
      loopTokenRef.current += 1;
      activeAudioRef.current?.pause();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        try { recorder.stop(); } catch { /* The browser may already have stopped it. */ }
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      modelAudio?.pause();
      learnerAudio?.pause();
    };
  }, []);

  useEffect(() => {
    if (!learnerAudioUrl) return;
    return () => URL.revokeObjectURL(learnerAudioUrl);
  }, [learnerAudioUrl]);

  function completeComparison() {
    if (comparisonHeardRef.current) return;
    comparisonHeardRef.current = true;
    setComparisonHeard(true);
    saveProgress({ completed: true, comparison_heard: true, word_coverage: wordCoverageRef.current, attempts_used: attemptsUsedRef.current });
  }

  function handleModelEnded() {
    setModelPlaying(false);
    setModelListened(true);
    if (stage === "compare") {
      modelCompareHeardRef.current = true;
      if (learnerCompareHeardRef.current) completeComparison();
    }
  }

  function handleLearnerEnded() {
    setLearnerPlaying(false);
    learnerCompareHeardRef.current = true;
    if (modelCompareHeardRef.current) completeComparison();
  }

  const processRecording = useCallback(async (blob: Blob, durationSeconds: number) => {
    setProcessing(true);
    setError(null);
    setRecordingDuration(durationSeconds);
    comparisonHeardRef.current = false;
    modelCompareHeardRef.current = false;
    learnerCompareHeardRef.current = false;
    setComparisonHeard(false);
    setAutoplayBlocked(false);
    setWordCoverage(null);
    wordCoverageRef.current = null;
    stopComparison();
    const learnerUrl = URL.createObjectURL(blob);
    setLearnerAudioUrl(learnerUrl);
    const nextAttemptsUsed = attemptsUsedRef.current + 1;
    attemptsUsedRef.current = nextAttemptsUsed;
    setAttemptsUsed(nextAttemptsUsed);
    saveProgress({ completed: false, comparison_heard: false, word_coverage: null, attempts_used: nextAttemptsUsed });
    const form = new FormData();
    form.append("file", blob, `shadowing.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
    form.append("durationSeconds", String(durationSeconds));
    try {
      const response = await fetch("/api/speech/transcribe", { method: "POST", body: form });
      const result = await response.json().catch(() => ({})) as { transcript?: string; error?: string };
      if (!response.ok || !result.transcript) throw new Error(result.error || "Transcription is temporarily unavailable.");
      const coverage = shadowingWordCoverage(targetText, result.transcript);
      wordCoverageRef.current = coverage;
      setWordCoverage(coverage);
      saveProgress({ completed: false, comparison_heard: false, word_coverage: coverage, attempts_used: nextAttemptsUsed });
    } catch (caught) {
      wordCoverageRef.current = null;
      setWordCoverage(null);
      saveProgress({ completed: false, comparison_heard: false, word_coverage: null, attempts_used: nextAttemptsUsed });
      setError(caught instanceof Error ? caught.message : "Transcription is temporarily unavailable. Please try again.");
    } finally {
      setProcessing(false);
    }
  }, [saveProgress, stopComparison, targetText]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current?.state !== "recording") return;
    setRecording(false);
    setProcessing(true);
    playRecordingEnd();
    mediaRecorderRef.current.stop();
  }, []);

  const startRecording = useCallback(async () => {
    if (disabled || processing || recording || attemptsUsedRef.current >= maxAttempts || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") setError("Microphone recording is not available in this browser.");
      return;
    }
    setError(null);
    setModelLoopEnabled(false);
    if (modelAudioRef.current) modelAudioRef.current.loop = false;
    saveProgress({ completed: false, comparison_heard: false, word_coverage: null, attempts_used: attemptsUsedRef.current });
    stopComparison();
    modelAudioRef.current?.pause();
    learnerAudioRef.current?.pause();
    chunksRef.current = [];
    startedAtRef.current = Date.now();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onerror = () => {
        recorder.onstop = null;
        try { if (recorder.state !== "inactive") recorder.stop(); } catch { /* Recorder may already have stopped. */ }
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setRecording(false);
        setProcessing(false);
        setError("The microphone stopped unexpectedly. Please try again.");
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (!blob.size) {
          setRecording(false);
          setProcessing(false);
          setError("No audio was recorded. Please try again.");
          return;
        }
        const duration = Math.max(1, Math.ceil((Date.now() - startedAtRef.current) / 1000));
        setRecording(false);
        void processRecording(blob, duration);
      };
      recorder.start(250);
      setRecordingSecondsLeft(maxRecordingSeconds);
      setRecording(true);
      playRecordingStart();
    } catch {
      setRecording(false);
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      setError("Microphone access was blocked. Please allow microphone access and try again.");
    }
  }, [disabled, maxAttempts, maxRecordingSeconds, processRecording, processing, recording, saveProgress, stopComparison]);

  useEffect(() => {
    if (countdown === null) return;
    const timer = window.setTimeout(() => {
      if (countdown === 0) {
        setCountdown(null);
        void startRecording();
      } else {
        setCountdown((current) => current === null ? null : current - 1);
      }
    }, countdown === 0 ? 650 : 850);
    return () => window.clearTimeout(timer);
  }, [countdown, startRecording]);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      const elapsedSeconds = Math.floor((Date.now() - startedAtRef.current) / 1000);
      const remaining = Math.max(0, maxRecordingSeconds - elapsedSeconds);
      setRecordingSecondsLeft(remaining);
      if (remaining <= 0) stopRecording();
    }, 200);
    return () => window.clearInterval(timer);
  }, [maxRecordingSeconds, recording, stopRecording]);

  async function playComparison(keepLooping: boolean) {
    if (!learnerAudioUrl || !audioUrl || comparisonPlaying) return;
    loopTokenRef.current += 1;
    const token = loopTokenRef.current;
    activeAudioRef.current?.pause();
    modelAudioRef.current?.pause();
    learnerAudioRef.current?.pause();
    comparisonLoopRef.current = keepLooping;
    setComparisonLoopEnabled(keepLooping);
    setComparisonPlaying(true);
    setModelPlaying(false);
    setLearnerPlaying(false);
    setAutoplayBlocked(false);
    while (loopTokenRef.current === token) {
      const modelPlayed = await playShadowingWindow(audioUrl, 0, Number.POSITIVE_INFINITY, token, loopTokenRef, activeAudioRef, modelAudioRef.current);
      if (loopTokenRef.current !== token) break;
      if (!modelPlayed) {
        setAutoplayBlocked(true);
        break;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      if (loopTokenRef.current !== token) break;
      const learnerPlayed = await playShadowingWindow(learnerAudioUrl, 0, Number.POSITIVE_INFINITY, token, loopTokenRef, activeAudioRef, learnerAudioRef.current);
      if (loopTokenRef.current !== token) break;
      if (!learnerPlayed) {
        setAutoplayBlocked(true);
        break;
      }
      modelCompareHeardRef.current = true;
      learnerCompareHeardRef.current = true;
      completeComparison();
      if (!keepLooping) break;
      await new Promise((resolve) => window.setTimeout(resolve, 350));
    }
    if (loopTokenRef.current === token) {
      comparisonLoopRef.current = false;
      setComparisonLoopEnabled(false);
      setComparisonPlaying(false);
    }
  }

  function toggleComparisonLoop() {
    if (comparisonLoopRef.current) {
      stopComparison();
      return;
    }
    void playComparison(true);
  }

  function handleListenPlay(loop = modelLoopEnabled) {
    const audio = modelAudioRef.current;
    if (!audio || disabled || processing || recording) return;
    learnerAudioRef.current?.pause();
    audio.loop = loop;
    if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration)) audio.currentTime = 0;
    void audio.play().then(() => setModelPlaying(true)).catch(() => setError("Could not play the model audio. Please try again."));
  }

  function toggleModelLoop() {
    const audio = modelAudioRef.current;
    if (!audio || disabled || processing || recording) return;
    const next = !modelLoopEnabled;
    setModelLoopEnabled(next);
    audio.loop = next;
    if (next) handleListenPlay(true);
    else if (audio) {
      audio.pause();
      setModelPlaying(false);
      setModelListened(true);
    }
  }

  function handleRecordAgain() {
    stopComparison();
    modelAudioRef.current?.pause();
    learnerAudioRef.current?.pause();
    setStage("say");
    setLearnerAudioUrl(null);
    setRecordingDuration(0);
    setWordCoverage(null);
    wordCoverageRef.current = null;
    setComparisonHeard(false);
    comparisonHeardRef.current = false;
    modelCompareHeardRef.current = false;
    learnerCompareHeardRef.current = false;
    setModelPlaying(false);
    setLearnerPlaying(false);
  }

  const stepIndex = stage === "listen" ? 0 : stage === "say" ? 1 : 2;
  const modelDurationLabel = modelDurationSeconds === null ? null : `${modelDurationSeconds} sec`;
  const recordingProgress = maxRecordingSeconds ? (maxRecordingSeconds - recordingSecondsLeft) / maxRecordingSeconds : 0;

  return (
    <div className="w-full overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_18px_60px_-36px_rgba(48,34,96,0.32)]">
      <audio
        ref={modelAudioRef}
        src={audioUrl || undefined}
        preload="metadata"
        className="sr-only"
        onLoadedMetadata={(event) => {
          const duration = event.currentTarget.duration;
          if (Number.isFinite(duration) && duration > 0) setModelDurationSeconds(Math.max(1, Math.ceil(duration)));
        }}
        onEnded={handleModelEnded}
        aria-label="Model sentence audio"
      />
      {learnerAudioUrl ? <audio ref={learnerAudioRef} src={learnerAudioUrl} preload="metadata" className="sr-only" onEnded={handleLearnerEnded} aria-label="Your recorded sentence" /> : null}

      <header className="border-b border-slate-100 px-5 py-5 sm:px-9 sm:py-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PracticeActivityHeading label="Shadowing practice" prompt={question.question_text || "Listen. Say it. Compare."} description={question.description} />
          <div className="flex shrink-0 flex-wrap gap-2" aria-label="Prompt details">
            {accentLabel ? <span className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-violet-800">{accentLabel}</span> : null}
            {cefrLevel ? <span className="inline-flex min-h-9 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-violet-800">{cefrLevel}</span> : null}
          </div>
        </div>

        {questionCount > 1 ? <div className="mt-4 rounded-xl border border-violet-100 bg-violet-50/45 px-3 py-2" aria-label={`Sentence ${questionPosition + 1} of ${questionCount}`}>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="text-violet-800">Sentence {questionPosition + 1} of {questionCount}</span>
            <span className={`rounded-full px-2 py-0.5 tabular-nums ${questionPosition + Number(comparisonHeard) === questionCount ? "bg-emerald-100 text-emerald-800" : "bg-white/80 text-slate-600"}`}>
              {questionPosition + Number(comparisonHeard)} / {questionCount} complete
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-white" role="progressbar" aria-label="Shadowing sentence progress" aria-valuemin={0} aria-valuemax={questionCount} aria-valuenow={questionPosition + Number(comparisonHeard)}>
            <div className={`h-full rounded-full transition-all duration-500 ${questionPosition + Number(comparisonHeard) === questionCount ? "bg-emerald-500" : "bg-gradient-to-r from-violet-600 to-[var(--br-action)]"}`} style={{ width: `${Math.min(100, (questionPosition + Number(comparisonHeard)) / questionCount * 100)}%` }} />
          </div>
        </div> : null}

      <div className="mt-6" aria-label="Shadowing progress">
        <div className="relative grid grid-cols-3 gap-2 sm:gap-5">
        <div className="absolute left-[16.5%] right-[16.5%] top-[18px] h-0.5 bg-slate-200" aria-hidden="true" />
        <div className="absolute left-[16.5%] top-[18px] h-0.5 bg-violet-600 transition-all duration-500" style={{ width: `${stepIndex * 33.5}%` }} aria-hidden="true" />
        {["Listen", "Say it", "Compare"].map((label, index) => {
          const done = index < stepIndex || (index === 2 && comparisonHeard);
          const active = index === stepIndex;
          return <div key={label} className="relative z-10 flex min-w-0 flex-col items-center gap-2 text-center" aria-current={active ? "step" : undefined}>
            <span className={`grid size-9 place-items-center rounded-full border-2 transition sm:size-10 ${done ? "border-violet-700 bg-violet-700 text-white" : active ? "border-violet-700 bg-white text-violet-800 shadow-[0_0_0_5px_rgba(124,58,237,0.10)]" : "border-slate-200 bg-white text-slate-400"}`}>
              {done ? <Check size={17} strokeWidth={3} /> : <span className="text-xs font-extrabold">{index + 1}</span>}
            </span>
            <span className="sr-only">{index + 1}. {label}</span>
          </div>;
        })}
        </div>
      </div>
      </header>

      <div className="px-5 py-6 sm:px-9 sm:py-9">

      {stage === "listen" ? <section className="mx-auto grid w-full max-w-2xl justify-items-center px-1 py-1 text-center sm:px-2">
        <p className="max-w-2xl text-2xl font-extrabold leading-snug tracking-tight text-slate-900 sm:text-4xl">{targetText}</p>
        {modelDurationLabel ? <span className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-violet-800 shadow-sm"><Clock3 size={14} /> Model audio · {modelDurationLabel}</span> : null}
        <p className="mt-3 text-sm text-[var(--br-text-muted)]">Listen to the whole sentence. Replay or loop it as often as you like.</p>
        <button type="button" onClick={() => handleListenPlay()} disabled={!readyToRecord || disabled || processing || recording || modelPlaying} aria-label="Tap to listen" className="mt-6 grid size-24 place-items-center rounded-full bg-[var(--br-action)] text-white shadow-[0_12px_28px_-12px_rgba(217,83,53,0.65)] transition hover:scale-[1.03] hover:brightness-95 disabled:opacity-50">
          {modelPlaying ? <span className="flex items-center gap-1" aria-hidden="true"><i className="h-7 w-1.5 animate-pulse rounded-full bg-white sm:h-6" /><i className="h-10 w-1.5 animate-pulse rounded-full bg-white sm:h-8 [animation-delay:120ms]" /><i className="h-6 w-1.5 animate-pulse rounded-full bg-white sm:h-5 [animation-delay:240ms]" /><i className="h-9 w-1.5 animate-pulse rounded-full bg-white sm:h-7 [animation-delay:360ms]" /></span> : <Volume2 className="size-[37px] sm:size-[33px]" strokeWidth={2.2} />}
        </button>
        <span className="mt-2 text-xs font-extrabold text-[var(--br-action-strong)]">{modelPlaying ? modelLoopEnabled ? "Looping · tap loop to stop" : "Listening…" : "Tap to listen"}</span>
        <button type="button" onClick={toggleModelLoop} disabled={!readyToRecord || disabled || processing || recording} aria-label={modelLoopEnabled ? "Stop looping model audio" : "Loop model audio"} aria-pressed={modelLoopEnabled} title={modelLoopEnabled ? "Stop loop" : "Loop audio"} className={`mt-3 grid size-10 place-items-center rounded-full border border-slate-200 bg-white transition hover:border-violet-300 hover:bg-violet-50 ${modelLoopEnabled ? "text-violet-800 ring-2 ring-violet-100" : "text-violet-700"}`}>
          <Repeat2 size={17} className={modelLoopEnabled ? "animate-spin [animation-duration:1.4s] motion-reduce:animate-none" : ""} />
        </button>
        {modelListened ? <p className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-emerald-700"><CheckCircle2 size={15} /> Listening complete</p> : null}
        {error ? <p role="status" className="mt-3 text-sm font-semibold text-amber-800">{error}</p> : null}
        {modelListened ? <button type="button" onClick={() => { setStage("say"); setModelLoopEnabled(false); if (modelAudioRef.current) modelAudioRef.current.loop = false; }} disabled={disabled} className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--br-action)] px-5 text-sm font-extrabold text-white shadow-sm transition hover:brightness-95 disabled:opacity-50">I’m ready to try <ArrowRight size={17} /></button> : <p className="mt-4 text-xs font-medium text-slate-400">No microphone needed yet</p>}
      </section> : null}

      {stage === "say" ? <section className="mx-auto grid w-full max-w-2xl justify-items-center px-1 py-1 text-center sm:px-2">
        <p className="max-w-2xl text-2xl font-extrabold leading-snug tracking-tight text-slate-900 sm:text-4xl">{targetText}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {modelDurationLabel ? <span className="inline-flex min-h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-violet-800">Model · {modelDurationLabel}</span> : null}
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-violet-800"><Clock3 size={13} /> Your time · up to {maxRecordingSeconds} sec</span>
        </div>
        <p className="mt-3 max-w-md text-sm leading-6 text-[var(--br-text-muted)]">{modelDurationLabel ? `Try to say it in about ${modelDurationSeconds} seconds. ` : "Say the sentence at a steady pace. "}You can take up to {maxRecordingSeconds} seconds to record.</p>
        <p className="mt-2 text-xs font-semibold text-[var(--br-text-muted)]">{Math.min(attemptsUsed + (recording ? 1 : 0), maxAttempts)} of {maxAttempts} attempts used</p>
        {countdown !== null ? <div className="mt-6 grid justify-items-center" role="status" aria-live="assertive">
          <div className="grid size-24 place-items-center rounded-full bg-violet-700 text-4xl font-black text-white shadow-[0_0_0_10px_rgba(124,58,237,0.10)] animate-pulse sm:size-28">{countdown === 0 ? "GO" : countdown}</div>
          <span className="mt-3 text-sm font-extrabold text-violet-800">Get ready…</span>
        </div> : <>
          <button type="button" onClick={recording ? stopRecording : () => setCountdown(3)} disabled={disabled || processing || attemptsUsed >= maxAttempts || (!recording && (recording || Boolean(learnerAudioUrl)))} className={`mt-7 grid size-24 place-items-center rounded-full text-white shadow-lg transition ${recording ? "bg-[var(--br-action-strong)] ring-8 ring-orange-100" : "bg-[var(--br-action)] hover:scale-[1.03] hover:brightness-95"}`} aria-label={recording ? "Stop recording" : "Tap to record"}>
            {recording ? <MicOff className="size-[37px] sm:size-[31px]" /> : processing ? <Loader2 className="size-7 animate-spin sm:size-[26px]" /> : <Mic className="size-[37px] sm:size-[33px]" />}
          </button>
          <span className="mt-2 text-sm font-extrabold text-[var(--br-action-strong)]">{recording ? "Tap to stop early" : processing ? "Preparing your comparison…" : learnerAudioUrl ? "Recording complete" : attemptsUsed >= maxAttempts ? "No attempts remaining" : "Tap to record"}</span>
          {recording ? <div className="mt-4 w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center justify-between text-xs font-extrabold"><span className="text-[var(--br-action-strong)]">Recording</span><span className="tabular-nums text-slate-700">00:{String(recordingSecondsLeft).padStart(2, "0")} <span className="font-semibold text-slate-400">/ 00:{String(maxRecordingSeconds).padStart(2, "0")}</span></span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--br-action)] transition-[width] duration-200" style={{ width: `${Math.min(100, Math.max(0, recordingProgress * 100))}%` }} /></div>
            <p className="mt-2 text-left text-[11px] font-medium text-[var(--br-text-muted)]">Recording stops when the timer ends.</p>
          </div> : null}
          {processing ? <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-violet-700"><Loader2 size={16} className="animate-spin" /> Preparing your comparison…</p> : null}
          {recordingDuration > 0 && !processing && learnerAudioUrl ? <p className="mt-2 text-xs font-medium text-emerald-700">Recorded for {recordingDuration} seconds.</p> : null}
          {error ? <p role="status" className="mt-3 text-sm font-semibold text-amber-800">{error}</p> : null}
          {!recording && !processing && learnerAudioUrl ? <button type="button" onClick={() => setStage("compare")} disabled={disabled} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-extrabold text-white transition hover:bg-violet-800 disabled:opacity-50">Continue to Compare <ArrowRight size={17} /></button> : null}
          {!recording && !processing && !learnerAudioUrl ? <p className="mt-3 max-w-sm text-xs leading-5 text-[var(--br-text-muted)]">A short countdown starts first. You have up to {maxRecordingSeconds} seconds; recording stops automatically.</p> : null}
          {!recording && !processing && !learnerAudioUrl ? <button type="button" onClick={() => setStage("listen")} className="mt-4 text-xs font-bold text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-violet-800">Back to Listening</button> : null}
        </>}
      </section> : null}

      {stage === "compare" && learnerAudioUrl ? <section className="mx-auto grid w-full max-w-3xl gap-4">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-800"><Repeat2 size={15} /> COMPARE</span>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Hear the difference</h2>
          <p className="mt-2 text-sm text-slate-500">Play each version separately, or hear them one after the other.</p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl border border-[var(--br-surface-strong)] bg-white p-4 shadow-sm sm:p-5">
            <span className="absolute inset-y-0 left-0 w-1 bg-violet-500" aria-hidden="true" />
            <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><Volume2 size={20} /></span><div><p className="text-sm font-extrabold text-slate-800">A · Model audio</p><p className="text-xs font-medium text-slate-500">{[accentLabel, modelDurationLabel].filter(Boolean).join(" · ") || "Model recording"}</p></div></div>
            <p className="mt-4 text-sm font-bold leading-6 text-slate-700">{targetText}</p>
            <button type="button" onClick={() => { learnerAudioRef.current?.pause(); const audio = modelAudioRef.current; if (audio) { audio.currentTime = 0; void audio.play().then(() => setModelPlaying(true)).catch(() => setError("Could not play the model audio.")); } }} disabled={modelPlaying || comparisonPlaying} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-extrabold text-violet-800 transition hover:border-violet-200 hover:bg-violet-50 disabled:opacity-60"><Play size={14} fill="currentColor" /> {modelPlaying ? "Playing model…" : "Play model"}</button>
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[var(--br-surface-strong)] bg-white p-4 shadow-sm sm:p-5">
            <span className="absolute inset-y-0 left-0 w-1 bg-[var(--br-action)]" aria-hidden="true" />
            <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-orange-50 text-[var(--br-action-strong)]"><Mic size={20} /></span><div><p className="text-sm font-extrabold text-slate-800">B · Your voice</p><p className="text-xs font-medium text-slate-500">Your recording · {recordingDuration} sec</p></div></div>
            <p className="mt-4 text-sm font-bold leading-6 text-slate-700">{targetText}</p>
            <button type="button" onClick={() => { modelAudioRef.current?.pause(); const audio = learnerAudioRef.current; if (audio) { audio.currentTime = 0; void audio.play().then(() => setLearnerPlaying(true)).catch(() => setError("Could not play your recording.")); } }} disabled={learnerPlaying || comparisonPlaying} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-extrabold text-[var(--br-action-strong)] transition hover:border-orange-200 hover:bg-orange-50 disabled:opacity-60"><Play size={14} fill="currentColor" /> {learnerPlaying ? "Playing your voice…" : "Play your voice"}</button>
          </div>
        </div>
        {comparisonHeard && wordCoverage !== null ? <p className="text-center text-sm font-semibold text-[var(--br-text-muted)]">Word coverage: <span className="font-extrabold text-[var(--br-dark-card)]">{Math.round(wordCoverage * 100)}%</span> recognized by speech-to-text. This is not a pronunciation score.</p> : null}
        {comparisonHeard && wordCoverage === null ? <p className="text-center text-xs text-[var(--br-text-muted)]">Word coverage could not be calculated for this attempt. You can still compare both recordings.</p> : null}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button type="button" onClick={() => void playComparison(false)} disabled={comparisonPlaying || modelPlaying || learnerPlaying} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-extrabold text-white transition hover:bg-violet-800 disabled:opacity-60"><Play size={15} fill="currentColor" /> {comparisonPlaying && !comparisonLoopEnabled ? "Playing both…" : "Play Both in Sequence"}</button>
          <button type="button" onClick={toggleComparisonLoop} disabled={!learnerAudioUrl || modelPlaying || learnerPlaying || (comparisonPlaying && !comparisonLoopEnabled)} aria-label={comparisonLoopEnabled ? "Stop looping comparison" : "Loop comparison"} aria-pressed={comparisonLoopEnabled} title={comparisonLoopEnabled ? "Stop loop" : "Loop both"} className={`grid size-11 place-items-center rounded-xl border border-slate-200 bg-white transition hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50 ${comparisonLoopEnabled ? "text-violet-800 ring-2 ring-violet-100" : "text-violet-700"}`}><Repeat2 size={17} className={comparisonLoopEnabled ? "animate-spin [animation-duration:1.4s] motion-reduce:animate-none" : ""} /></button>
        </div>
        <p className="text-center text-xs text-[var(--br-text-muted)]">Model first, then your recording{comparisonLoopEnabled ? " · repeating" : ""}</p>
        {autoplayBlocked ? <p role="status" className="text-center text-xs font-semibold text-amber-800">Tap each audio button to play it if automatic playback is blocked.</p> : null}
        {error ? <p role="status" className="text-center text-sm font-semibold text-amber-800">{error}</p> : null}
        <div className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between sm:gap-3">
          <button type="button" onClick={handleRecordAgain} disabled={disabled || processing || recording || attemptsUsed >= maxAttempts} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-2 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 sm:gap-2 sm:px-4"><RotateCcw size={15} /> Record Again</button>
          <button type="button" onClick={onFinish} disabled={!comparisonHeard || disabled || finishPending} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-2 text-sm font-extrabold text-white hover:bg-violet-800 disabled:opacity-50 sm:gap-2 sm:px-4">{finishPending ? <Loader2 size={15} className="animate-spin" /> : null}{finishPending ? "Saving…" : questionPosition < questionCount - 1 ? "Next sentence" : "Finish Practice"}<CheckCircle2 size={16} /></button>
        </div>
      </section> : null}
      </div>
    </div>
  );
}

function SentenceShadowingPlayer({ question, value, disabled, onChange }: ShadowingPlayerProps) {
  const options = asRecord(question.options);
  const targetText = shadowingSentenceText(options);
  const audioUrl = String(options.audio_url ?? "");
  const maxAttempts = Math.max(1, Math.min(100, Number(options.max_attempts ?? 3) || 3));
  const [attemptsUsed, setAttemptsUsed] = useState(() => Math.max(0, Number(asRecord(value as Json).attempts_used ?? 0) || 0));
  const [modelListened, setModelListened] = useState(false);
  const [modelLoopEnabled, setModelLoopEnabled] = useState(false);
  const [comparisonHeard, setComparisonHeard] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [wordCoverage, setWordCoverage] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [learnerAudioUrl, setLearnerAudioUrl] = useState<string | null>(null);
  const [sentenceLooping, setSentenceLooping] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const attemptsUsedRef = useRef(attemptsUsed);
  const comparisonHeardRef = useRef(false);
  const wordCoverageRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const loopTokenRef = useRef(0);
  const sentenceLoopingRef = useRef(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const modelPreviewRef = useRef<HTMLAudioElement | null>(null);
  const learnerPreviewRef = useRef<HTMLAudioElement | null>(null);
  const readyToRecord = Boolean(audioUrl && targetText.trim());

  const stopLoop = useCallback(() => {
    loopTokenRef.current += 1;
    activeAudioRef.current?.pause();
    activeAudioRef.current = null;
    sentenceLoopingRef.current = false;
    setSentenceLooping(false);
  }, []);

  useEffect(() => {
    const modelPreview = modelPreviewRef.current;
    const learnerPreview = learnerPreviewRef.current;
    return () => {
      loopTokenRef.current += 1;
      activeAudioRef.current?.pause();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        try { recorder.stop(); } catch { /* The browser may already have stopped it. */ }
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      modelPreview?.pause();
      learnerPreview?.pause();
    };
  }, []);

  useEffect(() => {
    if (!learnerAudioUrl) return;
    return () => URL.revokeObjectURL(learnerAudioUrl);
  }, [learnerAudioUrl]);

  async function loopPair(learnerUrl = learnerAudioUrl) {
    if (!learnerUrl || !audioUrl) return;
    if (sentenceLoopingRef.current) { stopLoop(); return; }
    stopLoop();
    modelPreviewRef.current?.pause();
    learnerPreviewRef.current?.pause();
    const token = loopTokenRef.current + 1;
    loopTokenRef.current = token;
    sentenceLoopingRef.current = true;
    setSentenceLooping(true);
    setAutoplayBlocked(false);
    while (loopTokenRef.current === token) {
      const modelPlayed = await playShadowingWindow(audioUrl, 0, Number.POSITIVE_INFINITY, token, loopTokenRef, activeAudioRef, modelPreviewRef.current);
      if (loopTokenRef.current !== token) break;
      if (!modelPlayed) {
        setAutoplayBlocked(true);
        stopLoop();
        break;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 260));
      if (loopTokenRef.current !== token) break;
      const learnerPlayed = await playShadowingWindow(learnerUrl, 0, Number.POSITIVE_INFINITY, token, loopTokenRef, activeAudioRef, learnerPreviewRef.current);
      if (loopTokenRef.current !== token) break;
      if (!learnerPlayed) {
        setAutoplayBlocked(true);
        stopLoop();
        break;
      }
      if (!comparisonHeardRef.current) {
        comparisonHeardRef.current = true;
        setComparisonHeard(true);
        onChange({
          completed: true,
          comparison_heard: true,
          word_coverage: wordCoverageRef.current,
          attempts_used: attemptsUsedRef.current,
        });
      }
      await new Promise((resolve) => window.setTimeout(resolve, 450));
    }
    if (loopTokenRef.current === token) {
      sentenceLoopingRef.current = false;
      setSentenceLooping(false);
    }
  }

  async function processRecording(blob: Blob, durationSeconds: number) {
    setProcessing(true);
    setError(null);
    setRecordingDuration(durationSeconds);
    comparisonHeardRef.current = false;
    wordCoverageRef.current = null;
    setWordCoverage(null);
    setComparisonHeard(false);
    setAutoplayBlocked(false);
    stopLoop();
    const learnerUrl = URL.createObjectURL(blob);
    setLearnerAudioUrl(learnerUrl);
    const nextAttemptsUsed = attemptsUsed + 1;
    attemptsUsedRef.current = nextAttemptsUsed;
    setAttemptsUsed(nextAttemptsUsed);
    onChange({ completed: false, comparison_heard: false, word_coverage: null, attempts_used: nextAttemptsUsed });
    const form = new FormData();
    form.append("file", blob, `shadowing.${blob.type.includes("mp4") ? "mp4" : "webm"}`);
    form.append("durationSeconds", String(durationSeconds));
    try {
      const response = await fetch("/api/speech/transcribe", { method: "POST", body: form });
      const result = await response.json().catch(() => ({})) as {
        transcript?: string;
        error?: string;
      };
      if (!response.ok || !result.transcript) throw new Error(result.error || "Transcription is temporarily unavailable.");
      const coverage = shadowingWordCoverage(targetText, result.transcript);
      wordCoverageRef.current = coverage;
      setWordCoverage(coverage);
      onChange({ completed: false, comparison_heard: false, word_coverage: coverage, attempts_used: nextAttemptsUsed });
    } catch (caught) {
      wordCoverageRef.current = null;
      setWordCoverage(null);
      onChange({ completed: false, comparison_heard: false, word_coverage: null, attempts_used: nextAttemptsUsed });
      setError(caught instanceof Error ? caught.message : "Transcription is temporarily unavailable. Please try again.");
    } finally {
      setProcessing(false);
      // Try to start the default sentence comparison after transcription. Some
      // browsers and Android WebViews require a fresh tap after an async request.
      void loopPair(learnerUrl);
    }
  }

  async function startRecording() {
    if (disabled || processing || recording || attemptsUsed >= maxAttempts || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return;
    setError(null);
    setModelLoopEnabled(false);
    if (modelPreviewRef.current) modelPreviewRef.current.loop = false;
    onChange({ completed: false, comparison_heard: false, word_coverage: null, attempts_used: attemptsUsedRef.current });
    stopLoop();
    modelPreviewRef.current?.pause();
    learnerPreviewRef.current?.pause();
    chunksRef.current = [];
    startedAtRef.current = Date.now();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onerror = () => {
        recorder.onstop = null;
        try { if (recorder.state !== "inactive") recorder.stop(); } catch { /* Recorder may already have stopped. */ }
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setRecording(false);
        setProcessing(false);
        setError("The microphone stopped unexpectedly. Please try again.");
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (!blob.size) {
          setRecording(false);
          setProcessing(false);
          setError("No audio was recorded. Please try again.");
          return;
        }
        const duration = Math.max(1, Math.ceil((Date.now() - startedAtRef.current) / 1000));
        setRecording(false);
        void processRecording(blob, duration);
      };
      recorder.start(500);
      setRecording(true);
      playRecordingStart();
    } catch {
      setRecording(false);
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
      setError("Microphone access was blocked. Please allow microphone access and try again.");
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state !== "recording") return;
    setRecording(false);
    setProcessing(true);
    playRecordingEnd();
    mediaRecorderRef.current.stop();
  }

  function toggleModelLoop() {
    const audio = modelPreviewRef.current;
    if (!audio || disabled || processing || recording) return;
    const shouldLoop = !modelLoopEnabled;
    setModelLoopEnabled(shouldLoop);
    audio.loop = shouldLoop;
    if (shouldLoop) {
      if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration)) audio.currentTime = 0;
      void audio.play().catch(() => setError("Could not play the model audio. Please use the player controls to start it."));
    }
  }

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border border-violet-200 bg-violet-50/60 p-4">
        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Shadowing steps">
          {[
            { label: "Listen", icon: <Headphones size={16} />, done: modelListened, active: !modelListened },
            { label: "Say it", icon: <Mic size={16} />, done: attemptsUsed > 0, active: modelListened && !learnerAudioUrl },
            { label: "Compare", icon: <RotateCcw size={16} />, done: Boolean(learnerAudioUrl && !processing), active: Boolean(learnerAudioUrl && !processing) },
          ].map((step, index) => <div key={step.label} className={`flex w-full min-w-0 items-center gap-3 rounded-xl border px-3 py-3 sm:px-3 ${step.done ? "border-emerald-200 bg-emerald-50 text-emerald-800" : step.active ? "border-violet-300 bg-white text-[var(--br-chart-primary)] shadow-sm" : "border-white/70 bg-white/60 text-[var(--br-text-muted)]"}`}>
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-current/10">{step.done ? <CheckCircle2 size={16} /> : step.icon}</span>
            <span className="min-w-0 text-sm font-extrabold">{index + 1}. {step.label}</span>
          </div>)}
        </div>
        {audioUrl ? <div className="flex min-w-0 items-center gap-2">
          <audio
            ref={modelPreviewRef}
            controls={!sentenceLooping}
            loop={modelLoopEnabled}
            preload="metadata"
            src={audioUrl}
            onEnded={() => setModelListened(true)}
            onTimeUpdate={(event) => {
              const audio = event.currentTarget;
              if (modelLoopEnabled && Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - Math.max(0.08, audio.duration * 0.02)) setModelListened(true);
            }}
            className="w-full min-w-0 flex-1"
            aria-label="Listen to the model sentence"
          />
          <button
            type="button"
            onClick={toggleModelLoop}
            disabled={disabled || processing || recording}
            aria-pressed={modelLoopEnabled}
            aria-label={modelLoopEnabled ? "Stop looping model audio" : "Loop model audio"}
            title={modelLoopEnabled ? "Stop looping model audio" : "Loop model audio"}
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--br-chart-primary)] disabled:cursor-not-allowed disabled:opacity-45 ${modelLoopEnabled ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)] text-on-dark shadow-sm" : "border-violet-200 bg-white text-[var(--br-chart-primary)] hover:bg-violet-50"}`}
          >
            <Repeat2 size={17} aria-hidden="true" />
            <span className="hidden sm:inline">{modelLoopEnabled ? "Looping" : "Loop"}</span>
          </button>
        </div> : <p className="text-sm text-amber-700">The model sentence audio is not available.</p>}
        <div className="flex flex-col items-center gap-2 py-1">
          <button type="button" onClick={recording ? stopRecording : () => void startRecording()} disabled={!recording && (disabled || processing || !readyToRecord || !modelListened || (Boolean(learnerAudioUrl) && !comparisonHeard) || attemptsUsed >= maxAttempts)} className={`grid size-20 place-items-center rounded-full text-white shadow-lg transition focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[var(--br-chart-primary)] disabled:cursor-not-allowed disabled:opacity-45 ${recording ? "bg-rose-500 ring-8 ring-rose-100" : "bg-gradient-to-br from-orange-400 to-rose-500 hover:scale-105"}`} aria-label={recording ? "Stop recording" : learnerAudioUrl ? "Record again" : "Record the sentence"}>
            {processing ? <Loader2 size={28} className="animate-spin" /> : recording ? <MicOff size={28} /> : learnerAudioUrl ? <RotateCcw size={28} /> : <Mic size={28} />}
          </button>
          <span className="text-sm font-bold text-[var(--br-dark-card)]">{recording ? "Stop recording" : processing ? "Preparing comparison…" : attemptsUsed >= maxAttempts ? "No attempts remaining" : learnerAudioUrl ? comparisonHeard ? "Record again" : "Listen to both first" : modelListened ? "Record the sentence" : "Listen to the model first"}</span>
          <span className="text-xs font-semibold text-[var(--br-text-muted)]">{Math.min(attemptsUsed + (recording ? 1 : 0), maxAttempts)} of {maxAttempts} attempts used</span>
        </div>
        {recording ? <p className="text-xs font-semibold text-[var(--br-action-strong)]">Recording the full sentence…</p> : null}
        {processing ? <p className="flex items-center gap-2 text-sm font-semibold text-[var(--br-chart-primary)]"><Loader2 size={16} className="animate-spin" /> Preparing your comparison…</p> : null}
        {recordingDuration > 0 && !processing ? <p className="text-xs text-[var(--br-text-muted)]">Your recording: {recordingDuration}s</p> : null}
      </section>

      {learnerAudioUrl ? <audio ref={learnerPreviewRef} controls={!sentenceLooping} preload="metadata" src={learnerAudioUrl} className="w-full" aria-label="Your complete sentence recording" /> : null}
      {learnerAudioUrl ? <section className="grid justify-items-center gap-3 rounded-2xl border border-[var(--br-border)] bg-white p-4">
        <p className="text-center text-sm font-semibold text-[var(--br-dark-card)]">Hear the complete model sentence, then your recording.</p>
        {comparisonHeard && wordCoverage !== null ? <p className="text-center text-sm font-semibold text-[var(--br-text-muted)]">Word coverage: <span className="font-extrabold text-[var(--br-dark-card)]">{Math.round(wordCoverage * 100)}%</span> recognized by speech-to-text. This is not a pronunciation score.</p> : null}
        {comparisonHeard && wordCoverage === null ? <p className="text-center text-sm font-medium text-[var(--br-text-muted)]">Word coverage could not be calculated for this attempt. You can still compare the recordings.</p> : null}
        <button type="button" disabled={disabled} aria-pressed={sentenceLooping} onClick={() => void loopPair()} className={`inline-flex min-h-11 min-w-56 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-extrabold text-on-dark shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--br-chart-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${sentenceLooping ? "bg-violet-900" : "bg-[var(--br-chart-primary)] hover:brightness-110"}`}>
          {sentenceLooping ? <Pause size={16} /> : <Repeat2 size={16} />}{sentenceLooping ? "Stop sentence loop" : autoplayBlocked ? "Play comparison" : "Play sentence A/B loop"}
        </button>
        {autoplayBlocked && !comparisonHeard ? <p role="status" className="text-center text-xs font-medium text-[var(--br-text-muted)]">Tap play to hear the model and your recording. “Record again” unlocks after both finish once.</p> : null}
      </section> : null}
      {error ? <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">{error}</p> : null}
      <p className="text-center text-xs font-medium text-[var(--br-text-muted)]">Listen to the model, say it your way, then compare.</p>
    </div>
  );
}

function LegacyShadowingPlayer({
  question,
  value,
  disabled,
  onChange,
}: {
  question: QuizQuestion;
  value?: ShadowingValue;
  disabled: boolean;
  onChange: (val: ShadowingValue) => void;
}) {
  const opts = asRecord(question.options);
  const phases = shadowingPhases(opts);
  const requiredRepeats = Math.max(1, Math.min(20, Number(opts.repeat_count ?? 1) || 1));
  const requireAllGreen = opts.require_all_green !== false;
  const showLiveMatch = opts.show_live_match !== false;

  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [previewTranscript, setPreviewTranscript] = useState(value?.transcript ?? "");
  const [phaseIndex, setPhaseIndex] = useState(() => Math.min(phases.length - 1, Math.max(0, phases.findIndex((phase) => (value?.repetitions ?? []).filter((item) => item.phaseId === phase.id).length < requiredRepeats))));
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);

  function playNativeAudio() {
    if (!audioUrl) return;
    const a = new Audio(audioUrl);
    void a.play().catch(() => setError("Tap Listen again to play the native audio."));
  }

  function startPreviewRecognition() {
    const SpeechConstructor = getSpeechRecognitionConstructor();
    if (!SpeechConstructor) return;
    const rec = new SpeechConstructor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event: any) => {
      let text = "";
      for (let index = 0; index < event.results.length; index += 1) text += `${event.results[index][0].transcript} `;
      setPreviewTranscript(text.trim());
    };
    rec.onerror = () => { /* Groq remains the source of truth when preview recognition is unavailable. */ };
    rec.onend = () => { recognitionRef.current = null; };
    try { rec.start(); } catch { return; }
    recognitionRef.current = rec;
  }

  async function finishRecording(mimeType: string) {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
    const audio = new Blob(chunksRef.current, { type: mimeType });
    chunksRef.current = [];
    if (!audio.size) { setProcessing(false); setError("No audio was recorded. Please try again."); return; }
    const form = new FormData();
    form.append("file", audio, `shadowing.${mimeType.includes("mp4") ? "mp4" : "webm"}`);
    form.append("durationSeconds", String(Math.max(1, Math.floor((Date.now() - startedAtRef.current) / 1000))));
    try {
      const response = await fetch("/api/speech/transcribe", { method: "POST", body: form });
      const result = await response.json().catch(() => ({})) as { transcript?: string; error?: string };
      if (!response.ok || !result.transcript) throw new Error(result.error || "Transcription is temporarily unavailable. Please try again later.");
      const phase = phases[phaseIndex] ?? phases[0];
      const match = matchShadowingPhrase(phase.targetText, result.transcript);
      const repetitions = [...(value?.repetitions ?? []), { phaseId: phase.id, transcript: result.transcript, match }];
      const validRepeats = repetitions.filter((item) => item.phaseId === phase.id && (!requireAllGreen || item.match.allGreen)).length;
      onChange({ phaseId: phase.id, transcript: result.transcript, accuracy: match.accuracy, passed: !requireAllGreen || match.allGreen, repetitions });
      if (validRepeats >= requiredRepeats && phaseIndex < phases.length - 1) setPhaseIndex((current) => current + 1);
      setPreviewTranscript(result.transcript);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Transcription is temporarily unavailable. Please try again later.");
    } finally { setProcessing(false); }
  }

  async function startRecording() {
    if (disabled || processing || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return;
    setError(null);
    setPreviewTranscript("");
    chunksRef.current = [];
    startedAtRef.current = Date.now();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((candidate) => MediaRecorder.isTypeSupported(candidate));
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onerror = () => { setRecording(false); setProcessing(false); setError("The microphone stopped unexpectedly. Please try again."); };
      recorder.onstop = () => { void finishRecording(recorder.mimeType || "audio/webm"); };
      recorder.start(500);
      setRecording(true);
      startPreviewRecognition();
      playRecordingStart();
    } catch { setError("Microphone access was blocked. Please allow microphone access and try again."); }
  }

  function stopRecording() {
    if (mediaRecorderRef.current?.state !== "recording") return;
    setRecording(false);
    setProcessing(true);
    playRecordingEnd();
    mediaRecorderRef.current.stop();
    mediaRecorderRef.current = null;
  }

  useEffect(() => () => {
    recognitionRef.current?.stop();
    mediaRecorderRef.current?.stop();
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const phase = phases[phaseIndex] ?? phases[0];
  const targetText = phase?.targetText ?? "";
  const audioUrl = phase?.audioUrl ?? "";
  const repetitions = (value?.repetitions ?? []).filter((item) => !item.phaseId || item.phaseId === phase?.id);
  const greenRepeats = repetitions.filter((item) => !requireAllGreen || item.match?.allGreen).length;
  const displayMatch = showLiveMatch && previewTranscript ? matchShadowingPhrase(targetText, previewTranscript) : repetitions.at(-1)?.match ?? null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-wider text-[var(--br-text-muted)]">Phase {phaseIndex + 1} of {phases.length}</p><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[var(--br-chart-primary)]">Repeat {Math.min(greenRepeats + 1, requiredRepeats)} of {requiredRepeats} · activity</span></div>
        <div className="flex flex-wrap gap-1.5 text-base font-bold text-ink">{(displayMatch?.words ?? matchShadowingPhrase(targetText, "").words).map((word, index) => <span key={`${word.target}-${index}`} className={`rounded-md px-1.5 py-0.5 ${word.strength === "strong" ? "bg-emerald-100 text-emerald-700" : word.strength === "medium" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700"}`}>{word.target}</span>)}</div>
        {audioUrl && (
          <button
            type="button"
            onClick={playNativeAudio}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--br-chart-primary)] px-3 py-2 text-xs font-semibold text-on-dark hover:opacity-90"
          >
            <Volume2 size={14} /> Listen
          </button>
        )}
        <div className="flex flex-wrap gap-3 text-xs font-semibold text-[var(--br-text-muted)]"><span className="text-emerald-700">● Strong</span><span className="text-amber-700">● Developing</span><span className="text-rose-700">● Needs practice</span></div>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-violet-200 bg-gradient-to-br from-white to-orange-50 p-5 text-center">
        {!recording && !processing ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => void startRecording()}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--br-action)] px-6 py-3 text-sm font-semibold text-on-dark shadow-lg transition hover:scale-[1.02] disabled:opacity-50"
          >
            <Mic size={18} /> Repeat after me
          </button>
        ) : recording ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--br-action-strong)] px-6 py-3 text-sm font-semibold text-on-dark shadow-lg animate-pulse"
            >
              <MicOff size={18} /> Listening… tap to finish
            </button>
            <p className="text-xs font-medium text-[var(--br-action-strong)]">{showLiveMatch ? "Your live match is updating as you speak." : "Keep speaking naturally, then tap to finish."}</p>
          </div>
        ) : <p className="flex items-center gap-2 text-sm font-bold text-[var(--br-chart-primary)]"><Loader2 size={16} className="animate-spin" /> Checking your repeat…</p>}
        {displayMatch ? <div className="w-full space-y-2 rounded-xl bg-white p-3 text-left shadow-sm"><div className="flex flex-wrap gap-1.5">{displayMatch.words.map((word, index) => <span key={`${word.target}-${index}`} className={`rounded-md px-1.5 py-0.5 text-sm font-bold ${word.strength === "strong" ? "bg-emerald-100 text-emerald-700" : word.strength === "medium" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700"}`}>{word.spoken || "…"}</span>)}</div><p className="text-xs font-semibold text-[var(--br-text-muted)]">{displayMatch.allGreen ? "All words matched strongly — repeat completed." : `${displayMatch.strongCount} strong · ${displayMatch.mediumCount} developing · ${displayMatch.weakCount} needs practice`}</p></div> : null}
        {error ? <p className="w-full rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p> : null}
        {greenRepeats < requiredRepeats && !recording && !processing ? <p className="text-xs font-semibold text-[var(--br-text-muted)]">{requireAllGreen ? "Make every word green to complete this repeat." : "Repeat until you are happy with your match."}</p> : null}
        {greenRepeats >= requiredRepeats ? <p className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-700">Practice complete — {requiredRepeats} repeat{requiredRepeats === 1 ? "" : "s"} finished.</p> : null}
      </div>
      {repetitions.length > 0 ? <div className="space-y-2"><p className="text-xs font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Saved repeats</p>{repetitions.map((repeat, index) => <div key={`${index}-${repeat.transcript}`} className="rounded-xl border border-[var(--br-border)] bg-surface p-3 text-sm"><div className="flex items-center justify-between gap-2"><span className="font-bold text-ink">Repeat {index + 1}</span><span className={repeat.match.allGreen ? "font-bold text-emerald-700" : "font-bold text-rose-700"}>{repeat.match.allGreen ? "All green" : "Try again"}</span></div><p className="mt-1 text-[var(--br-text-muted)]">“{repeat.transcript}”</p></div>)}</div> : null}
    </div>
  );
}

function NoteTakingChallengePlayer({
  question,
  value,
  disabled,
  onChange,
}: {
  question: QuizQuestion;
  value: Record<string, string>;
  disabled: boolean;
  onChange: (val: Record<string, string>) => void;
}) {
  const opts = asRecord(question.options);
  const mediaUrl = String(opts.media_url ?? opts.audio_url ?? "");
  const isVideo = mediaUrl.endsWith(".mp4") || mediaUrl.includes("youtube") || mediaUrl.includes("vimeo");
  const maxPlays = Number(opts.max_plays ?? 0);
  const [playsCount, setPlaysCount] = useState(0);
  const subQuestions = Array.isArray(opts.questions) ? opts.questions.map((q) => asRecord(q as Json)) : [];
  const [notes, setNotes] = useState("");
  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);

  const isPlayLimitReached = maxPlays > 0 && playsCount >= maxPlays;

  function handleMediaPlay() {
    if (maxPlays > 0 && playsCount >= maxPlays) {
      if (mediaRef.current) mediaRef.current.pause();
      return;
    }
    setPlaysCount((prev) => prev + 1);
  }

  return (
    <div className="space-y-5">
      {mediaUrl && (
        <div className="rounded-xl border border-[var(--br-border)] bg-black/5 p-3 space-y-2">
          {maxPlays > 0 && (
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--br-text-muted)] px-1">
              <span>Media Play Limit:</span>
              <span className={isPlayLimitReached ? "text-coral font-bold" : "text-moss font-bold"}>
                {playsCount} / {maxPlays} plays used {isPlayLimitReached ? "(Limit Reached)" : ""}
              </span>
            </div>
          )}
          {isPlayLimitReached ? (
            <div className="rounded-lg bg-black/10 p-3 text-center text-xs font-bold text-coral">
              Maximum audio play limit ({maxPlays}) reached for this activity.
            </div>
          ) : isVideo ? (
            <video
              ref={mediaRef as any}
              controls
              onPlay={handleMediaPlay}
              src={mediaUrl}
              className="w-full max-h-64 rounded-lg"
            />
          ) : (
            <audio
              ref={mediaRef as any}
              controls
              onPlay={handleMediaPlay}
              src={mediaUrl}
              className="w-full"
            />
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
            <FileText size={14} /> Scratchpad / Note-Taking Drawer
          </div>
          <textarea
            rows={6}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Jot down notes while listening..."
            className="w-full rounded-lg border border-amber-200 bg-surface p-2.5 text-xs text-ink focus:border-amber-400 focus:outline-hidden"
          />
        </div>

        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-bold text-[var(--br-text-muted)] uppercase tracking-wide">Comprehension Questions:</p>
          {subQuestions.map((subQ, i) => {
            const id = String(subQ.id ?? i);
            const text = String(subQ.text ?? subQ.question ?? "");
            const choices = Array.isArray(subQ.options) ? subQ.options.map(String) : [];

            return (
              <div key={id} className="rounded-xl border border-[var(--br-border)] bg-surface p-3 space-y-2">
                <p className="text-xs font-bold text-ink">
                  {i + 1}. {text}
                </p>
                {choices.length > 0 ? (
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {choices.map((choice) => (
                      <label
                        key={choice}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          value[id] === choice
                            ? "border-moss bg-moss/10 font-bold text-moss"
                            : "border-[var(--br-border)] hover:bg-black/5"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`notetaking-${question.id}-${id}`}
                          disabled={disabled}
                          checked={value[id] === choice}
                          onChange={() => onChange({ ...value, [id]: choice })}
                        />
                        {choice}
                      </label>
                    ))}
                  </div>
                ) : (
                  <input
                    type="text"
                    disabled={disabled}
                    value={value[id] ?? ""}
                    onChange={(e) => onChange({ ...value, [id]: e.target.value })}
                    placeholder="Answer..."
                    className="w-full rounded-lg border border-[var(--br-border)] p-2 text-xs text-ink"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SoundDiscriminationPlayer({
  question,
  value,
  disabled,
  reviewRoundIndex,
  onChange,
}: {
  question: QuizQuestion;
  value?: string;
  disabled: boolean;
  reviewRoundIndex?: number;
  onChange: (val: string) => void;
}) {
  return <SoundDiscriminationLearnerCard options={question.options} value={value} disabled={disabled} reviewRoundIndex={reviewRoundIndex} onChange={onChange} />;
}

function StressPickerPlayer({ question, value, disabled, questionPosition, questionCount, onNavigateQuestion, onChange }: { question: QuizQuestion; value?: number; disabled: boolean; questionPosition?: number; questionCount?: number; onNavigateQuestion?: (index: number) => void; onChange: (value: number) => void }) {
  const options = asRecord(question.options);
  const syllables = Array.isArray(options.syllables) ? options.syllables.map(item => asRecord(item as Json)) : [];
  const audioUrl = String(options.audio_url ?? "");
  const accent = options.accent === "us" ? "us" : "uk";
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setPlaying(false); }, [question.id]);
  return <div style={{ borderColor: "#d3d0ed", background: "linear-gradient(135deg, #f7f6ff 0%, #ffffff 58%, #f4f2ff 100%)" }} className="mx-auto grid w-full min-w-0 max-w-2xl grid-cols-[minmax(0,1fr)] gap-5 rounded-[24px] border p-4 sm:p-6">
    <div className="flex min-w-0 justify-center">
      <span style={{ backgroundColor: accent === "uk" ? "var(--br-chart-primary)" : "#f16a77" }} className="inline-flex min-h-9 items-center gap-2 rounded-full border border-white/70 px-3.5 py-1.5 text-[10px] font-extrabold tracking-wide text-white shadow-md ring-1 ring-[var(--br-brand)]/10 sm:min-h-10 sm:px-4 sm:text-xs">
        <span className="grid size-5 place-items-center rounded-full bg-white/20 text-[8px] font-black tracking-tight sm:size-[22px] sm:text-[9px]">{accent === "uk" ? "UK" : "US"}</span>
        {accent === "uk" ? "British English" : "American English"}
      </span>
    </div>
    <audio ref={audioRef} src={audioUrl} preload="none" onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} />
    <button type="button" disabled={disabled || !audioUrl} onClick={() => { const audio = audioRef.current; if (!audio) return; if (audio.paused) { audio.currentTime = 0; void audio.play(); } else audio.pause(); }} className="mx-auto grid size-[76px] place-items-center rounded-full bg-[var(--br-action)] text-white shadow-lg shadow-orange-200/70 ring-4 ring-white transition hover:scale-[1.03] hover:bg-[var(--br-action-strong)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--br-action)]/25 disabled:opacity-50" aria-label="Play word audio"><span className={`grid size-14 place-items-center rounded-full ${playing ? "animate-pulse bg-white/25" : "bg-white/15"}`}>{playing ? <Pause size={25} fill="currentColor"/> : <Play size={25} fill="currentColor" className="translate-x-0.5"/>}</span></button>
    <p className="-mt-3 px-2 text-center text-xs font-semibold leading-5 text-[var(--br-text-muted)]">Tap play to listen, then select the strongest syllable below.</p>
    <div className={`mx-auto flex h-7 w-full max-w-xs items-center justify-center gap-1.5 rounded-full bg-white/80 px-5 ${playing ? "" : "opacity-60"}`} aria-hidden="true">{Array.from({ length: 27 }, (_, index) => <span key={index} className={`w-1 rounded-full transition-all ${playing ? "animate-pulse bg-[var(--br-brand)]" : "bg-[var(--br-brand)]/30"}`} style={{ height: `${7 + ((index * 17) % 17)}px`, animationDelay: `${index * 25}ms` }}/>)}</div>
    {disabled ? <div className="rounded-xl border border-[var(--br-brand)]/15 bg-white/90 px-4 py-3 text-center"><p className="text-base font-black text-[var(--br-dark-card)]">{String(options.word ?? "")}</p><p className="mt-1 font-mono text-sm text-[var(--br-text-muted)]">/{String(options.ipa ?? "")}/</p></div> : null}
    <div className={`grid min-w-0 gap-2 ${syllables.length <= 2 ? "grid-cols-2" : syllables.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
      {syllables.map((syllable, index) => {
        const selected = value === index;
        const expected = Number(question.correct_answer) === index;
        const statusClass = disabled && expected ? "border-emerald-500 bg-emerald-50 text-emerald-800" : disabled && selected ? "border-rose-500 bg-rose-50 text-rose-800" : selected ? "border-[var(--br-chart-primary)] bg-[var(--br-chart-primary)]/5 text-[var(--br-brand)] ring-2 ring-[var(--br-chart-primary)]/15" : "border-[var(--br-brand)]/35 bg-white text-[var(--br-dark-card)] hover:border-[var(--br-chart-primary)] hover:bg-[var(--br-chart-primary)]/[0.03]";
        return <button key={`${index}-${String(syllable.ipa)}`} type="button" disabled={disabled} aria-pressed={selected} onClick={() => onChange(index)} style={{ borderColor: disabled && expected ? "var(--br-success)" : disabled && selected ? "var(--br-danger)" : selected ? "var(--br-chart-primary)" : "#b7b4dc" }} className={`min-h-[86px] min-w-0 rounded-2xl border-2 px-2 py-3 text-center transition ${statusClass}`}><span className="block text-[10px] font-extrabold uppercase tracking-wider text-[var(--br-brand)]">Syllable {index + 1}</span><span className="mt-1 block font-mono text-2xl font-black">{String(syllable.ipa ?? "")}</span></button>;
      })}
    </div>
    {typeof questionPosition === "number" && typeof questionCount === "number" && questionCount > 1 && onNavigateQuestion ? (
      <nav aria-label="Stress Picker word navigation" className="flex items-center justify-between border-t border-[var(--br-brand)]/10 pt-3">
        <button type="button" onClick={() => onNavigateQuestion(questionPosition - 1)} disabled={questionPosition === 0} aria-label="Previous word" className="grid size-9 place-items-center rounded-full border border-[var(--br-brand)]/15 bg-white text-[var(--br-brand)] shadow-sm transition hover:border-[var(--br-brand)]/35 hover:bg-[var(--br-brand-soft)] disabled:opacity-35"><ChevronLeft size={17} /></button>
        <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--br-text-muted)]">Word <span className="text-[var(--br-brand)]">{questionPosition + 1}</span> of {questionCount}</span>
        <button type="button" onClick={() => onNavigateQuestion(questionPosition + 1)} disabled={questionPosition >= questionCount - 1} aria-label="Next word" className="grid size-9 place-items-center rounded-full bg-[var(--br-brand)] text-white shadow-sm transition hover:bg-[var(--br-brand-strong)] disabled:opacity-35"><ChevronRight size={17} /></button>
      </nav>
    ) : null}
  </div>;
}

function AccentIdentifierPlayer({ question, value, disabled, onChange }: { question: QuizQuestion; value?: string; disabled: boolean; onChange: (value: string) => void }) {
  const options = asRecord(question.options);
  const audioUrl = String(options.audio_url ?? "");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setPlaying(false); }, [question.id]);
  return <div className="mx-auto grid w-full min-w-0 max-w-2xl justify-items-center gap-4 rounded-[24px] border border-[#e6e5f1] bg-white p-3 sm:gap-5 sm:p-7">
    <audio ref={audioRef} src={audioUrl} preload="none" onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} onPlay={() => setPlaying(true)} />
    <button type="button" disabled={disabled || !audioUrl} onClick={() => { const audio = audioRef.current; if (!audio) return; if (audio.paused) { audio.currentTime = 0; void audio.play(); } else audio.pause(); }} className="grid size-[76px] place-items-center rounded-full bg-[var(--br-action)] text-white shadow-md ring-4 ring-[#fff1ed] transition hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--br-action)]/25 disabled:opacity-50" aria-label="Play pronunciation"><span className={`grid size-14 place-items-center rounded-full ${playing ? "animate-pulse bg-white/25" : "bg-white/15"}`}>{playing ? <Pause size={25} fill="currentColor"/> : <Play size={25} fill="currentColor" className="translate-x-0.5"/>}</span></button>
    <div className={`flex h-7 w-full max-w-xs items-center justify-center gap-1.5 rounded-full bg-[#f8f8fc] px-5 ${playing ? "" : "opacity-70"}`} aria-hidden="true">{Array.from({ length: 27 }, (_, index) => <span key={index} className={`w-1 rounded-full transition-all ${playing ? "animate-pulse bg-[var(--br-brand)]" : "bg-[var(--br-brand)]/30"}`} style={{ height: `${7 + ((index * 17) % 17)}px`, animationDelay: `${index * 25}ms` }}/>)}</div>
    <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:gap-3">
      {(["uk", "us"] as const).map(accent => {
        const selected = value === accent;
        const correct = question.correct_answer === accent;
        const status = disabled && correct ? "border-emerald-500 bg-emerald-50 text-emerald-800" : disabled && selected ? "border-rose-500 bg-rose-50 text-rose-800" : selected ? "text-white shadow-sm" : "border-[#e4e2ef] bg-white text-[var(--br-dark-card)] hover:border-[var(--br-chart-primary)]";
        const color = accent === "uk" ? "var(--br-chart-primary)" : "#f16a77";
        return <button key={accent} type="button" disabled={disabled} aria-pressed={selected} onClick={() => onChange(accent)} style={selected && !disabled ? { backgroundColor: color, borderColor: color } : undefined} className={`min-h-12 min-w-0 rounded-xl border-2 px-1.5 py-2 text-xs font-extrabold leading-tight transition [overflow-wrap:anywhere] sm:min-h-14 sm:rounded-2xl sm:px-3 sm:text-sm ${status}`}>{accent === "uk" ? "British English" : "American English"}</button>;
      })}
    </div>
  </div>;
}

function ListenGapFillPlayer({
  question,
  value = [],
  disabled,
  onChange,
}: {
  question: QuizQuestion;
  value?: string[];
  disabled: boolean;
  onChange: (val: string[]) => void;
}) {
  const opts = asRecord(question.options);
  const audioUrl = String(opts.audio_url ?? opts.media_url ?? "");
  const transcriptText = String(opts.transcript ?? opts.sentence ?? question.question_text ?? "");
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Split transcript by blank placeholders: ___ or [blank] or [target]
  const parts = transcriptText.split(/(___|\[[^\]]+\])/g);
  const answers = Array.isArray(question.correct_answer) ? question.correct_answer : [question.correct_answer];
  const blankCount = parts.filter((p) => /^(___|\[[^\]]+\])$/.test(p)).length || Math.max(1, answers.length);

  function handlePlaybackRate(rate: number) {
    setPlaybackSpeed(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }

  function handleInputChange(blankIdx: number, val: string) {
    const next = [...value];
    next[blankIdx] = val;
    onChange(next);
  }

  let currentBlankIdx = 0;

  return (
    <div className="space-y-4">
      {audioUrl && (
        <div className="rounded-xl border border-[var(--br-border)] bg-black/5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--br-text-muted)]">
              <Headphones size={16} className="text-moss" /> Listen & Complete the Transcript
            </div>
            <div className="flex items-center gap-1 text-xs">
              <span className="text-[var(--br-text-muted)] font-medium mr-1">Speed:</span>
              {[0.75, 1.0, 1.25].map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => handlePlaybackRate(speed)}
                  className={`rounded-md px-2 py-0.5 font-bold transition ${
                    playbackSpeed === speed ? "bg-moss text-on-dark" : "bg-black/10 text-[var(--br-text-muted)] hover:bg-black/20"
                  }`}
                >
                  {speed}x
                </button>
              ))}
            </div>
          </div>

          <audio
            ref={audioRef}
            controls
            src={audioUrl}
            onPlay={() => {
              if (audioRef.current) audioRef.current.playbackRate = playbackSpeed;
            }}
            className="w-full"
          />
        </div>
      )}

      <div className="rounded-xl border border-[var(--br-border)] bg-surface p-5 space-y-3 leading-relaxed text-base font-medium text-ink">
        <p className="text-xs font-bold text-[var(--br-text-muted)] uppercase tracking-wider mb-2">Transcript:</p>
        <div className="flex flex-wrap items-center gap-2">
          {parts.map((part, idx) => {
            const isBlank = /^(___|\[[^\]]+\])$/.test(part);
            if (!isBlank) {
              return <span key={idx}>{part}</span>;
            }
            const bIdx = currentBlankIdx++;
            return (
              <span key={idx} className="inline-flex items-center gap-1">
                <span className="text-xs font-bold text-moss">({bIdx + 1})</span>
                <input
                  type="text"
                  disabled={disabled}
                  value={value[bIdx] ?? ""}
                  onChange={(e) => handleInputChange(bIdx, e.target.value)}
                  placeholder="type word..."
                  className="rounded-lg border-2 border-moss/40 bg-moss/5 px-2.5 py-1 text-sm font-bold text-ink focus:border-moss focus:outline-hidden disabled:bg-black/5"
                  style={{ width: `${Math.max(100, (value[bIdx]?.length || 8) * 10)}px` }}
                />
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ─── 8 Writing Activity Players ────────────────────────────────────────── */

function SentenceCompletionPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);

  const rawStem = String(opts.sentence_stem || "").trim();
  const rawText = String(question.question_text || "").trim();
  const isGeneric = !rawText || rawText.toLowerCase().replaceAll(".", "") === "complete the sentence stem";
  
  const stem = rawStem || (!isGeneric ? rawText : "") || String(opts.prompt || "").trim() || "Complete the sentence stem:";
  
  const descriptionContext = question.description || String(opts.description || opts.context || opts.instructions || "").trim();

  const modelAnswer = String(opts.model_answer || "");
  const modelDescription = String(opts.model_description ?? opts.explanation ?? "");
  const connectors = Array.isArray(opts.suggested_connectors) ? opts.suggested_connectors.map(String) : [];
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--br-chart-primary)]/15 bg-[var(--br-chart-primary)]/5 p-5 space-y-3">
        <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Sentence Stem to Complete</p>
        <p className="text-base font-bold text-ink leading-relaxed">{stem}</p>
        {connectors.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--br-chart-primary)]/10">
            <span className="text-[11px] font-bold text-[var(--br-text-muted)] uppercase tracking-wide">Suggested Connectors:</span>
            <div className="flex flex-wrap gap-1.5">
              {connectors.map((c) => (
                <span key={c} className="rounded-xl bg-[var(--br-chart-primary)]/10 border border-[var(--br-chart-primary)]/20 px-2.5 py-1 text-xs font-bold text-[var(--br-chart-primary)]">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <textarea
        rows={4}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Type here to finish or expand the sentence..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="SENTENCE_COMPLETION"
          prompt={question.question_text || stem}
          submissionText={text}
          modelAnswer={modelAnswer}
          modelDescription={modelDescription}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function EssayWritingPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const minWords = Number(opts.min_words ?? 100);
  const maxWords = Number(opts.max_words ?? 250);
  const sampleEssay = String(opts.sample_essay ?? opts.model_answer ?? question.correct_answer ?? "");
  const rubricGuidelines = String(opts.rubric_guidelines ?? opts.explanation ?? "");
  const text = value?.text ?? "";
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  const promptText = String(opts.prompt_body || opts.prompt || "").trim();

  return (
    <div className="space-y-5">
      {promptText && promptText !== question.question_text && (
        <div className="rounded-3xl border border-[var(--br-chart-primary)]/15 bg-[var(--br-chart-primary)]/5 p-5 space-y-2">
          <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Essay Prompt & Task</p>
          <p className="text-base font-bold text-ink leading-relaxed whitespace-pre-wrap">{promptText}</p>
        </div>
      )}

      <div className="flex items-center justify-between rounded-2xl border border-[var(--br-border)] bg-black/5 px-4 py-3 text-xs font-bold shadow-xs">
        <span className="text-[var(--br-text-muted)]">Target Length: {minWords}–{maxWords} words</span>
        <span className={wordCount >= minWords && wordCount <= maxWords ? "text-[var(--br-chart-primary)]" : "text-amber-700"}>
          Current Count: {wordCount} words
        </span>
      </div>

      <textarea
        rows={10}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Begin writing your response essay here..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 leading-relaxed transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="ESSAY_WRITING"
          prompt={question.question_text}
          submissionText={text}
          modelAnswer={sampleEssay}
          modelDescription={rubricGuidelines}
          rubricGuidance={rubricGuidelines}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function EmailLetterWritingPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const recipient = String(opts.recipient_role ?? "Course Manager");
  const tone = String(opts.required_tone ?? "FORMAL");
  const modelEmail = String(opts.model_email ?? question.correct_answer ?? "");
  const modelDescription = String(opts.model_description ?? "");
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  const promptText = String(opts.prompt_body || opts.prompt || "").trim();

  return (
    <div className="space-y-5">
      {promptText && promptText !== question.question_text && (
        <div className="rounded-3xl border border-[var(--br-chart-primary)]/15 bg-[var(--br-chart-primary)]/5 p-5 space-y-2">
          <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Writing Task & Situation</p>
          <p className="text-base font-bold text-ink leading-relaxed whitespace-pre-wrap">{promptText}</p>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--br-border)] bg-surface p-4 space-y-2 text-xs shadow-xs">
        <div className="flex items-center gap-2 border-b border-[var(--br-border)] pb-2">
          <span className="font-bold text-[var(--br-text-muted)] w-16 uppercase">To:</span>
          <span className="font-black text-[var(--br-chart-primary)]">{recipient}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-bold text-[var(--br-text-muted)] w-16 uppercase">Tone:</span>
          <span className="rounded-xl bg-[var(--br-chart-primary)]/10 px-3 py-1 font-black text-[var(--br-chart-primary)] uppercase tracking-wider">{tone}</span>
        </div>
      </div>

      <textarea
        rows={8}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Compose your email/letter here..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="EMAIL_LETTER_WRITING"
          prompt={question.question_text}
          submissionText={text}
          modelAnswer={modelEmail}
          modelDescription={modelDescription}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function TranslationPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const sourceText = String(opts.source_text ?? question.question_text ?? "");
  const sourceLang = String(opts.source_language ?? "Spanish / L1");
  const targetLang = String(opts.target_language ?? "English / L2");
  const acceptable = Array.isArray(opts.acceptable_translations) ? opts.acceptable_translations.map(String) : [String(question.correct_answer ?? "")];
  const grammarNotes = String(opts.grammar_notes ?? "");
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--br-chart-primary)]/15 bg-[var(--br-chart-primary)]/5 p-5 space-y-3">
        <div className="flex items-center justify-between text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">
          <span>Translate to {targetLang}</span>
          <span className="text-[10px] text-[var(--br-text-muted)]">From: {sourceLang}</span>
        </div>
        <p className="text-lg font-bold text-ink leading-relaxed">&quot;{sourceText}&quot;</p>
      </div>

      <textarea
        rows={4}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder={`Write your translation in ${targetLang} here...`}
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="TRANSLATION"
          prompt={question.question_text || sourceText}
          submissionText={text}
          modelAnswer={acceptable[0] || "Target translation"}
          modelDescription={grammarNotes}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function ParaphrasePracticePlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const originalText = String(opts.original_text ?? question.question_text ?? "");
  const modelParaphrase = String(opts.model_paraphrase ?? question.correct_answer ?? "");
  const explanation = String(opts.explanation ?? "");
  const forbidden = Array.isArray(opts.forbidden_phrases) ? opts.forbidden_phrases.map(String) : [];
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--br-border)] bg-black/5 p-5 space-y-3">
        <p className="text-xs font-black text-[var(--br-text-muted)] uppercase tracking-wider">Original Text to Paraphrase</p>
        <p className="text-sm font-semibold text-ink leading-relaxed">&quot;{originalText}&quot;</p>
        {forbidden.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--br-border)] text-xs">
            <span className="font-bold text-rose-600 uppercase tracking-wider text-[10px]">Avoid these words:</span>
            <div className="flex flex-wrap gap-1">
              {forbidden.map((f) => (
                <span key={f} className="rounded-lg bg-rose-50 border border-rose-100 px-2 py-0.5 font-bold text-rose-600">
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <textarea
        rows={5}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Paraphrase the original sentence..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="PARAPHRASE_PRACTICE"
          prompt={question.question_text || originalText}
          submissionText={text}
          modelAnswer={modelParaphrase}
          modelDescription={explanation}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function SentenceCombiningPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const inputSentences = Array.isArray(opts.input_sentences) ? opts.input_sentences.map(String) : [question.question_text];
  const connectorSuggestions = Array.isArray(opts.connector_suggestions) ? opts.connector_suggestions.map(String) : Array.isArray(opts.suggested_connectors) ? opts.suggested_connectors.map(String) : [];
  const modelCombined = String(opts.model_combined_sentence ?? question.correct_answer ?? "");
  const explanation = String(opts.explanation ?? "");
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--br-chart-primary)]/15 bg-[var(--br-chart-primary)]/5 p-5 space-y-3">
        <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Sentences to Combine</p>
        <ul className="list-disc pl-5 space-y-1.5 text-sm font-bold text-ink leading-relaxed">
          {inputSentences.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
        {connectorSuggestions.length > 0 && <div className="border-t border-[var(--br-chart-primary)]/10 pt-3"><p className="text-[11px] font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Connector suggestions</p><div className="mt-2 flex flex-wrap gap-1.5">{connectorSuggestions.map((connector) => <span key={connector} className="rounded-xl border border-[var(--br-chart-primary)]/20 bg-[var(--br-chart-primary)]/10 px-2.5 py-1 text-xs font-bold text-[var(--br-chart-primary)]">{connector}</span>)}</div></div>}
      </div>

      <textarea
        rows={4}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Combine into one elegant complex sentence..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="SENTENCE_COMBINING"
          prompt={`${question.question_text}${inputSentences.length ? `\nSentences to combine: ${inputSentences.join(" | ")}` : ""}${connectorSuggestions.length ? `\nSuggested connectors: ${connectorSuggestions.join(", ")}` : ""}`}
          submissionText={text}
          modelAnswer={modelCombined}
          modelDescription={explanation}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function CreativeWritingPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const imageUrl = String(opts.image_url ?? "");
  const storyStarter = String(opts.story_starter ?? "");
  const requiredVocab = Array.isArray(opts.required_vocabulary) ? opts.required_vocabulary.map(String) : [];
  const modelStory = String(opts.model_story ?? question.correct_answer ?? "");
  const modelDescription = String(opts.model_description ?? "");
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="space-y-5">
      {imageUrl && (
        <div className="rounded-3xl border border-[var(--br-border)] bg-black/5 p-3 text-center overflow-hidden">
          <img src={imageUrl} alt="Creative prompt" className="max-h-64 mx-auto rounded-2xl object-contain shadow-xs transition hover:scale-[1.01]" />
        </div>
      )}

      {storyStarter && (
        <div className="rounded-3xl border border-[var(--br-chart-primary)]/15 bg-[var(--br-chart-primary)]/5 p-5 space-y-1.5 shadow-xs">
          <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Story Starter</p>
          <p className="text-sm font-semibold text-ink italic leading-relaxed">&quot;{storyStarter}&quot;</p>
        </div>
      )}

      {requiredVocab.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[var(--br-text-muted)] uppercase tracking-wide text-[10px]">Required Vocabulary:</span>
          <div className="flex flex-wrap gap-1">
            {requiredVocab.map((word) => {
              const included = text.toLowerCase().includes(word.toLowerCase());
              return (
                <span
                  key={word}
                  className={`rounded-lg px-2.5 py-1 font-bold transition-all duration-300 ${
                    included ? "bg-[var(--br-chart-primary)] text-on-dark shadow-xs" : "bg-black/5 text-[var(--br-text-muted)]"
                  }`}
                >
                  {word} {included ? "✓" : ""}
                </span>
              );
            })}
          </div>
        </div>
      )}

      <textarea
        rows={8}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Continue the story writing response here..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 leading-relaxed transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="CREATIVE_WRITING"
          prompt={question.question_text || storyStarter}
          submissionText={text}
          modelAnswer={modelStory}
          modelDescription={modelDescription}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

function PeerReviewEditingPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const sampleDraft = String(opts.sample_draft ?? question.question_text ?? "");
  const modelEdited = String(opts.model_edited_draft ?? question.correct_answer ?? "");
  const modelFeedback = String(opts.model_feedback_comments ?? opts.explanation ?? "");
  const focusAreas = Array.isArray(opts.error_focus_areas) ? opts.error_focus_areas.map(String) : [];
  const text = value?.text ?? "";

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-[var(--br-border)] bg-black/5 p-5 space-y-3">
        <p className="text-xs font-black text-[var(--br-text-muted)] uppercase tracking-wider">Sample Peer Draft to Edit</p>
        <div className="rounded-2xl bg-surface p-4 border border-[var(--br-border)] text-sm font-medium text-ink leading-relaxed shadow-xs">
          {sampleDraft}
        </div>
        {focusAreas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--br-border)] text-xs">
            <span className="font-bold text-[var(--br-text-muted)] uppercase tracking-wide text-[10px]">Focus Areas:</span>
            <div className="flex flex-wrap gap-1">
              {focusAreas.map((f) => (
                <span key={f} className="rounded-lg bg-[var(--br-chart-primary)]/10 border border-[var(--br-chart-primary)]/20 px-2.5 py-0.5 font-bold text-[var(--br-chart-primary)]">
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <textarea
        rows={6}
        disabled={submitted}
        value={text}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        placeholder="Input your corrected version and constructive comments here..."
        className="w-full rounded-2xl border border-[var(--br-border)] p-4 text-sm font-medium text-ink bg-surface shadow-xs focus:border-[var(--br-chart-primary)] focus:ring-1 focus:ring-[var(--br-chart-primary)] focus:outline-hidden disabled:bg-black/5 leading-relaxed transition"
      />

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="PEER_REVIEW_EDITING"
          prompt={question.question_text}
          submissionText={text}
          modelAnswer={modelEdited}
          modelDescription={modelFeedback}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}

type DialogueTurn = {
  id: string;
  speaker: string;
  text: string;
  isGiven?: boolean;
};

function DialogueWritingPlayer({
  question,
  value,
  submitted,
  onChange,
  quizId,
  lessonId,
}: {
  question: QuizQuestion;
  value?: WritingAnswerValue;
  submitted: boolean;
  onChange: (val: WritingAnswerValue) => void;
  quizId?: string | null;
  lessonId?: string | null;
}) {
  const opts = asRecord(question.options);
  const scenario = String(opts.scenario ?? question.description ?? "");
  const speakerA = String(opts.speaker_a ?? "Speaker A");
  const speakerB = String(opts.speaker_b ?? "Speaker B");
  const minTurns = Number(opts.min_turns ?? 4);
  const modelDialogue = String(opts.model_dialogue ?? question.correct_answer ?? "");
  const rubricGuidelines = String(opts.rubric_guidelines ?? "");

  const targetPhrases: string[] = useMemo(() => {
    if (Array.isArray(opts.target_phrases)) return opts.target_phrases.map(String).filter(Boolean);
    if (typeof opts.target_phrases === "string") return opts.target_phrases.split(",").map((s) => s.trim()).filter(Boolean);
    return [];
  }, [opts.target_phrases]);

  const givenTurns: Array<{ speaker: string; text: string }> = useMemo(() => {
    if (Array.isArray(opts.given_turns)) return opts.given_turns as Array<{ speaker: string; text: string }>;
    return [];
  }, [opts.given_turns]);

  const [turns, setTurns] = useState<DialogueTurn[]>(() => {
    if (value?.text) {
      const lines = value.text.split("\n").map((l) => l.trim()).filter(Boolean);
      return lines.map((line, idx) => {
        const colonIdx = line.indexOf(":");
        if (colonIdx > 0) {
          const spk = line.slice(0, colonIdx).trim();
          const txt = line.slice(colonIdx + 1).trim();
          return { id: `turn-${idx}`, speaker: spk, text: txt };
        }
        return { id: `turn-${idx}`, speaker: idx % 2 === 0 ? speakerA : speakerB, text: line };
      });
    }
    return givenTurns.map((g, idx) => ({
      id: `given-${idx}`,
      speaker: g.speaker,
      text: g.text,
      isGiven: true,
    }));
  });

  const [activeSpeaker, setActiveSpeaker] = useState<string>(speakerA);
  const [newTurnText, setNewTurnText] = useState<string>("");
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);

  const updateParentText = (currentTurns: DialogueTurn[]) => {
    const formatted = currentTurns.map((t) => `${t.speaker}: ${t.text}`).join("\n");
    onChange({ ...value, text: formatted });
  };

  const handleAddTurn = () => {
    if (!newTurnText.trim()) return;
    const nextTurns = [
      ...turns,
      { id: `turn-${Date.now()}`, speaker: activeSpeaker, text: newTurnText.trim() },
    ];
    setTurns(nextTurns);
    setNewTurnText("");
    setActiveSpeaker(activeSpeaker === speakerA ? speakerB : speakerA);
    updateParentText(nextTurns);
  };

  const handleDeleteTurn = (id: string) => {
    const nextTurns = turns.filter((t) => t.id !== id);
    setTurns(nextTurns);
    updateParentText(nextTurns);
  };

  const handleUpdateTurnText = (id: string, text: string) => {
    const nextTurns = turns.map((t) => (t.id === id ? { ...t, text } : t));
    setTurns(nextTurns);
    updateParentText(nextTurns);
  };

  const handleUpdateTurnSpeaker = (id: string, speaker: string) => {
    const nextTurns = turns.map((t) => (t.id === id ? { ...t, speaker } : t));
    setTurns(nextTurns);
    updateParentText(nextTurns);
  };

  const handlePlayAudio = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      return;
    }
    window.speechSynthesis.cancel();
    setIsPlayingAudio(true);

    let currentIdx = 0;
    const speakNext = () => {
      if (currentIdx >= turns.length) {
        setIsPlayingAudio(false);
        return;
      }
      const turn = turns[currentIdx];
      const utterance = new SpeechSynthesisUtterance(`${turn.speaker} says: ${turn.text}`);
      utterance.rate = 0.95;
      utterance.pitch = turn.speaker === speakerA ? 1.0 : 1.2;
      utterance.onend = () => {
        currentIdx++;
        speakNext();
      };
      utterance.onerror = () => {
        setIsPlayingAudio(false);
      };
      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  };

  const allTurnsText = turns.map((t) => t.text).join(" ").toLowerCase();

  const allowSelfGraded = opts.allow_self_graded !== false;
  const allowAiFeedback = opts.allow_ai_feedback !== false;
  const allowTeacherReview = opts.allow_teacher_review !== false;

  return (
    <div className="grid gap-4">
      {scenario ? (
        <div className="rounded-xl border border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-4">
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-[var(--br-chart-primary)]">
            Scenario / Context
          </div>
          <p className="text-sm font-medium leading-relaxed">{scenario}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-muted p-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--br-chart-primary)]/10 px-3 py-1 text-xs font-bold text-[var(--br-chart-primary)]">
            👤 {speakerA}
          </span>
          <span className="text-xs font-semibold text-[var(--br-text-muted)]">vs</span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-700">
            🧑‍💼 {speakerB}
          </span>
        </div>

        {turns.length > 0 && typeof window !== "undefined" && "speechSynthesis" in window ? (
          <button
            type="button"
            onClick={handlePlayAudio}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              isPlayingAudio
                ? "bg-coral/20 text-coral animate-pulse"
                : "bg-surface border border-[var(--br-border)] text-ink hover:bg-black/5"
            }`}
          >
            {isPlayingAudio ? "⏹ Stop Audio" : "🔊 Listen / Play Dialogue"}
          </button>
        ) : null}
      </div>

      {targetPhrases.length > 0 ? (
        <div className="rounded-xl border border-[var(--br-border)] p-3">
          <div className="mb-2 text-xs font-semibold text-[var(--br-text-muted)]">
            Target Vocabulary & Phrases (Try to use all of these):
          </div>
          <div className="flex flex-wrap gap-2">
            {targetPhrases.map((phrase, i) => {
              const isUsed = allTurnsText.includes(phrase.toLowerCase());
              return (
                <span
                  key={i}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition ${
                    isUsed
                      ? "bg-[var(--br-success)]/15 text-[var(--br-success)] border border-[var(--br-success)]/30"
                      : "bg-surface-muted text-[var(--br-text-muted)] border border-[var(--br-border)]"
                  }`}
                >
                  {isUsed ? "✓ " : ""}{phrase}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid gap-3 rounded-2xl border border-[var(--br-border)] bg-surface p-4 min-h-[160px]">
        {turns.length === 0 ? (
          <p className="text-center py-6 text-xs text-[var(--br-text-muted)]">
            No dialogue turns added yet. Start by writing the first turn below!
          </p>
        ) : (
          turns.map((turn, i) => {
            const isSpeakerA = turn.speaker === speakerA;
            return (
              <div
                key={turn.id || i}
                className={`flex flex-col gap-1 max-w-[85%] ${
                  isSpeakerA ? "self-start" : "self-end items-end"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--br-text-muted)]">
                  {!submitted && !turn.isGiven ? (
                    <select
                      value={turn.speaker}
                      onChange={(e) => handleUpdateTurnSpeaker(turn.id, e.target.value)}
                      className="rounded border border-[var(--br-border)] px-1 py-0.5 text-xs bg-surface"
                    >
                      <option value={speakerA}>{speakerA}</option>
                      <option value={speakerB}>{speakerB}</option>
                    </select>
                  ) : (
                    <span>{turn.speaker}</span>
                  )}
                  {turn.isGiven ? (
                    <span className="rounded bg-black/10 px-1.5 py-0.2 text-[10px] uppercase tracking-wide">
                      Given
                    </span>
                  ) : null}
                </div>

                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                    isSpeakerA
                      ? "rounded-tl-xs bg-[var(--br-chart-primary)]/10 text-ink border border-[var(--br-chart-primary)]/20"
                      : "rounded-tr-xs bg-amber-500/10 text-ink border border-amber-500/20"
                  }`}
                >
                  {!submitted && !turn.isGiven ? (
                    <div className="flex items-start gap-2">
                      <textarea
                        rows={2}
                        value={turn.text}
                        onChange={(e) => handleUpdateTurnText(turn.id, e.target.value)}
                        className="w-full bg-transparent text-sm focus:outline-hidden resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteTurn(turn.id)}
                        className="text-xs text-coral hover:opacity-80 p-0.5"
                        title="Delete turn"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap">{turn.text}</p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {!submitted ? (
        <div className="rounded-xl border border-[var(--br-border)] bg-surface p-3 grid gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--br-text-muted)]">Add Turn As:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSpeaker(speakerA)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  activeSpeaker === speakerA
                    ? "bg-[var(--br-chart-primary)] text-white shadow-xs font-bold"
                    : "bg-surface-muted text-[var(--br-text-muted)] hover:bg-black/5"
                }`}
              >
                👤 {speakerA}
              </button>
              <button
                type="button"
                onClick={() => setActiveSpeaker(speakerB)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  activeSpeaker === speakerB
                    ? "bg-amber-600 text-white shadow-xs font-bold"
                    : "bg-surface-muted text-[var(--br-text-muted)] hover:bg-black/5"
                }`}
              >
                🧑‍💼 {speakerB}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newTurnText}
              onChange={(e) => setNewTurnText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleAddTurn();
                }
              }}
              placeholder={`Type line for ${activeSpeaker}...`}
              className="w-full rounded-xl border border-[var(--br-border)] px-3 py-2 text-sm focus:border-[var(--br-chart-primary)] focus:outline-hidden"
            />
            <button
              type="button"
              onClick={handleAddTurn}
              disabled={!newTurnText.trim()}
              className="rounded-xl bg-dark px-4 py-2 text-xs font-bold text-on-dark hover:opacity-90 disabled:opacity-40 shrink-0"
            >
              + Add Line
            </button>
          </div>
        </div>
      ) : null}

      {turns.length < minTurns && !submitted ? (
        <p className="text-xs font-medium text-amber-600">
          💡 Try adding at least {minTurns} turns total ({minTurns - turns.length} more needed).
        </p>
      ) : null}

      {submitted && (
        <WritingEvaluationInterface
          activityId={question.source_activity_id ?? question.id}
          activityType="DIALOGUE_WRITING"
          prompt={question.question_text}
          submissionText={turns.map((t) => `${t.speaker}: ${t.text}`).join("\n")}
          modelAnswer={modelDialogue}
          modelDescription={rubricGuidelines}
          rubricGuidance={rubricGuidelines}
          allowSelfGraded={allowSelfGraded}
          allowAiFeedback={allowAiFeedback}
          allowTeacherReview={allowTeacherReview}
          onGraded={(outcome) => onChange(outcome)}
          initialValue={value}
          questionKey={question.id}
          quizId={quizId}
          lessonId={lessonId}
        />
      )}
    </div>
  );
}
