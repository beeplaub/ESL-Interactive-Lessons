"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, BookOpen, ChevronDown, GripVertical, Plus, Trash2, Volume2 } from "lucide-react";
import { deleteSlideActivity, reorderLessonSlideActivities, updateSlideActivity } from "@/app/admin/lessons/actions";
import type { Json } from "@/types/database.types";
import { useDeleteConfirm } from "@/components/DeleteConfirmModal";
import { MediaRecorderInput } from "@/components/MediaRecorderInput";
import { FlashcardAudioGenerator } from "@/components/FlashcardAudioGenerator";
import { useVoiceGenerationPreferences } from "@/components/voiceGenerationPreferences";
import { shadowingSentenceText } from "@/lib/shadowing";
import { ShadowingSentenceEditor } from "@/components/ShadowingSentenceEditor";
import { lessonActivityDefinition } from "@/lib/lessonActivityCatalog";
import { BuilderModalLayer } from "@/components/BuilderModalLayer";
import { isWritingQuestionType, type EvaluationMode } from "@/lib/writingGrading";
import { IpaPracticeSettings, makeIpaPracticeConfig, type IpaPracticeConfig } from "@/components/ipa/IpaPracticeSettings";
import { ReadingPracticeEditor } from "@/components/ReadingPractice";
import { IpaChartSoundDiscriminationPicker, type SoundDiscriminationChartConfig } from "@/components/ipa/IpaChartSoundDiscriminationPicker";
import { SpeechPracticePromptPicker, type SpeechPromptSnapshot } from "@/components/SpeechPracticePromptPicker";

export type Activity = {
  id: string;
  lesson_id: string;
  slide_id?: string | null;
  slide_number: number;
  activity_type: string;
  activity_data: Json | null;
  needs_review: boolean;
  raw_text: string | null;
  slides?: { title?: string | null; slide_number?: number | null } | null;
};

type McqQuestion = {
  id: string | number;
  text: string;
  options: { A: string; B: string; C: string; D: string };
  answer: string;
};

type MultipleSelectQuestion = {
  id: string | number;
  text: string;
  options: { A: string; B: string; C: string; D: string };
  answers: string[];
};

type ShortAnswerQuestion = {
  id: string | number;
  text: string;
  sampleAnswer: string;
  minWords: number | null;
  requiredWordsText: string;
  showRequiredWords: boolean;
};

type OralResponseQuestion = {
  id: string | number;
  text: string;
  instruction: string;
  modelAnswer: string;
  targetPhrasesText: string;
  maxSeconds: number;
};

type DragDropItem = {
  id: string;
  text: string;
  target: string;
};

type PronunciationTargetItem = {
  id: string;
  text: string;
  color: string;
  audio_url?: string;
  source_prompt_id?: string;
  accent?: "en-GB" | "en-US";
  cefr_level?: string | null;
  target_sounds?: string[];
  word_metadata?: SpeechPromptSnapshot["word_metadata"];
};

type GapItem = {
  level: "sentence" | "paragraph";
  sentence: string;
  answers: string[];
};

type TrueFalseItem = {
  statement: string;
  answer: boolean;
};

type MatchData = {
  prompt: string;
  aItems: string[];
  bItems: string[];
  pairs: Record<string, string>;
  shuffle: boolean;
};

type ErrorCorrectionItem = {
  mode: "spot_and_fix" | "rewrite";
  text: string;
  errorSpan: string;
  correction: string;
  note: string;
};

type ReorderBlock = {
  level: "sentence" | "word";
  questionText: string;
  itemsText: string;
};

type ReorderData = {
  prompt: string;
  blocks: ReorderBlock[];
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function GradingLimitsEditor({ maxAttempts, quotas, onMaxAttemptsChange, onQuotaChange }: { maxAttempts: number; quotas: Record<EvaluationMode, number>; onMaxAttemptsChange: (value: number) => void; onQuotaChange: (mode: EvaluationMode, value: number) => void }) {
  return <div className="rounded-xl border border-[var(--br-border)] bg-surface-muted p-3">
    <p className="text-xs font-bold uppercase tracking-wide text-[var(--br-text-muted)]">Learner limits (0 = unlimited)</p>
    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm">Attempts per learner<input type="number" min={0} max={1000} value={maxAttempts} onChange={(event) => onMaxAttemptsChange(Math.max(0, Math.min(1000, Number(event.target.value) || 0)))} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2" /></label>
      {(["AI_FEEDBACK", "SELF_GRADED", "TEACHER_REVIEW"] as EvaluationMode[]).map((mode) => <label key={mode} className="text-sm">{mode === "AI_FEEDBACK" ? "AI feedback" : mode === "SELF_GRADED" ? "Self-check" : "Teacher review"}<input type="number" min={0} max={1000} value={quotas[mode]} onChange={(event) => onQuotaChange(mode, Math.max(0, Math.min(1000, Number(event.target.value) || 0)))} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2" /></label>)}
    </div>
    <p className="mt-2 text-xs text-[var(--br-text-muted)]">Each quota is counted per learner for this activity. Previous attempts remain available for review.</p>
  </div>;
}

function labelFor(type: string) {
  const catalogLabel = lessonActivityDefinition(type)?.label;
  if (catalogLabel) return `${catalogLabel} Activity`;
  if (type === "MCQ") return "MCQ Activity";
  if (type === "GAP_FILL") return "Gap Fill Activity";
  if (type === "TRUE_FALSE") return "True/False Activity";
  if (type === "MATCHING") return "Matching Activity";
  if (type === "ERROR_CORRECTION") return "Error Correction Activity";
  if (type === "REORDERING") return "Put in Order Activity";
  if (type === "MULTIPLE_SELECT") return "Multiple Select Activity";
  if (type === "SHORT_ANSWER") return "Short Answer Activity";
  if (type === "DRAG_DROP") return "Drag and Drop Activity";
  if (type === "CATEGORIZATION") return "Categorization Activity";
  if (type === "PRONUNCIATION") return "Pronunciation Practice Activity";
  if (type === "ORAL_RESPONSE") return "Oral Response Activity";
  if (type === "SUMMARIZATION") return "Summarization Activity";
  if (type === "INFERENCE_DETECTION") return "Inference Detection Activity";
  if (type === "HEADINGS_MATCHING") return "Headings Matching Activity";
  if (type === "SKIM_CHALLENGE") return "Skimming Challenge Activity";
  if (type === "PARAPHRASE_ID") return "Paraphrase Identification Activity";
  if (type === "DICTATION") return "Dictation (Listen & Type) Activity";
  if (type === "LISTEN_AND_SELECT") return "Listen & Select Activity";
  if (type === "SHADOWING") return "Shadowing / Repeat After Me Activity";
  if (type === "NOTE_TAKING_CHALLENGE") return "Note-Taking Challenge Activity";
  if (type === "LISTEN_AND_GAP_FILL") return "Gap Fill while Listening Activity";
  if (type === "SENTENCE_COMPLETION") return "Sentence Completion / Expansion";
  if (type === "ESSAY_WRITING") return "Essay Writing with Rubric Feedback";
  if (type === "EMAIL_LETTER_WRITING") return "Email / Letter Prompt";
  if (type === "TRANSLATION") return "Translation (L1 ↔ L2)";
  if (type === "PARAPHRASE_PRACTICE") return "Paraphrasing Tool";
  if (type === "SENTENCE_COMBINING") return "Sentence Combining";
  if (type === "CREATIVE_WRITING") return "Prompted Creative Writing";
  if (type === "PEER_REVIEW_EDITING") return "Peer Review / Collaborative Editing";
  if (type === "DIALOGUE_WRITING") return "Dialogue Writing Activity";
  if (type === "AI_ROLEPLAY") return "AI Conversation Roleplay";
  if (type === "AI_INTERVIEW") return "Interview with AI";
  if (type === "LIVE_SPEAK_TRANSLATE") return "Live Bangla to English Speaking";
  return `${type.replaceAll("_", " ")} Activity`;
}

function blankCount(sentence: string) {
  return Math.max(1, sentence.match(/___/g)?.length ?? 1);
}

function normalizeMcq(data: Json | null): { prompt: string; questions: McqQuestion[] } {
  const record = asRecord(data);
  const questions = Array.isArray(record.questions) ? record.questions : [];
  return {
    prompt: String(record.prompt ?? "Choose the best answer."),
    questions: questions.map((item, index) => {
      const question = asRecord(item);
      const options = asRecord(question.options);
      return {
        id: String(question.id ?? index + 1),
        text: String(question.text ?? question.question_text ?? ""),
        options: {
          A: String(options.A ?? ""),
          B: String(options.B ?? ""),
          C: String(options.C ?? ""),
          D: String(options.D ?? "")
        },
        answer: String(question.answer ?? question.correct_answer ?? "A")
      };
    })
  };
}

function normalizeMultipleSelect(data: Json | null): { prompt: string; questions: MultipleSelectQuestion[] } {
  const record = asRecord(data);
  const questions = Array.isArray(record.questions) ? record.questions : [];
  return {
    prompt: String(record.prompt ?? "Choose all correct answers."),
    questions: questions.map((item, index) => {
      const question = asRecord(item);
      const options = asRecord(question.options);
      const rawAnswers = question.answers ?? question.answer ?? question.correct_answer ?? [];
      const answers = Array.isArray(rawAnswers) ? rawAnswers.map((v) => String(v).toUpperCase()) : [String(rawAnswers).toUpperCase()];
      return {
        id: String(question.id ?? index + 1),
        text: String(question.text ?? question.question_text ?? ""),
        options: {
          A: String(options.A ?? ""),
          B: String(options.B ?? ""),
          C: String(options.C ?? ""),
          D: String(options.D ?? "")
        },
        answers: answers.filter(Boolean).sort()
      };
    })
  };
}

function normalizeShortAnswer(data: Json | null): { prompt: string; enableAiFeedback: boolean; allowSelfGraded: boolean; allowAiFeedback: boolean; allowTeacherReview: boolean; questions: ShortAnswerQuestion[] } {
  const record = asRecord(data);
  const questions = Array.isArray(record.questions) ? record.questions : [];
  return {
    prompt: String(record.prompt ?? "Write a short answer."),
    enableAiFeedback: record.enable_ai_feedback === true,
    allowSelfGraded: record.allow_self_graded !== false,
    allowAiFeedback: record.allow_ai_feedback !== undefined ? record.allow_ai_feedback !== false : record.enable_ai_feedback !== false,
    allowTeacherReview: record.allow_teacher_review !== false,
    questions: questions.map((item, index) => {
      const question = asRecord(item);
      const requiredWords = Array.isArray(question.required_words) ? question.required_words.map(String).filter(Boolean) : [];
      const rawMinWords = question.min_words;
      return {
        id: String(question.id ?? index + 1),
        text: String(question.text ?? question.question_text ?? ""),
        sampleAnswer: String(question.sample_answer ?? ""),
        minWords: rawMinWords === null || rawMinWords === undefined || Number(rawMinWords) <= 0 ? null : Number(rawMinWords),
        requiredWordsText: requiredWords.join(", "),
        showRequiredWords: question.show_required_words !== false
      };
    })
  };
}

function normalizeOralResponse(data: Json | null): { prompt: string; maxAttempts: number; evaluationQuotas: { AI_FEEDBACK: number; SELF_GRADED: number; TEACHER_REVIEW: number }; allowSelfGraded: boolean; allowAiFeedback: boolean; allowTeacherReview: boolean; questions: OralResponseQuestion[] } {
  const record = asRecord(data);
  const questions = Array.isArray(record.questions) ? record.questions : [];
  const fallback = questions.length ? questions : [record];
  const rawQuotas = asRecord(record.evaluation_quotas as Json);
  return {
    prompt: String(record.prompt ?? "Speak your answer aloud."),
    maxAttempts: Math.max(0, Math.min(1000, Number(record.max_attempts ?? 0) || 0)),
    evaluationQuotas: {
      AI_FEEDBACK: Math.max(0, Math.min(1000, Number(rawQuotas.AI_FEEDBACK ?? 0) || 0)),
      SELF_GRADED: Math.max(0, Math.min(1000, Number(rawQuotas.SELF_GRADED ?? 0) || 0)),
      TEACHER_REVIEW: Math.max(0, Math.min(1000, Number(rawQuotas.TEACHER_REVIEW ?? 0) || 0)),
    },
    allowSelfGraded: record.allow_self_graded !== false,
    allowAiFeedback: record.allow_ai_feedback !== false,
    allowTeacherReview: record.allow_teacher_review !== false,
    questions: fallback.map((item, index) => {
      const question = asRecord(item);
      const phrases = Array.isArray(question.target_phrases) ? question.target_phrases.map(String) : [];
      return {
        id: String(question.id ?? index + 1),
        text: String(question.text ?? question.question_text ?? question.prompt ?? "Speak about the topic in your own words."),
        instruction: String(question.instruction ?? question.description ?? ""),
        modelAnswer: String(question.model_answer ?? record.model_answer ?? ""),
        targetPhrasesText: phrases.join("\n"),
        maxSeconds: Math.max(5, Number(question.max_seconds ?? record.max_seconds ?? 60))
      };
    })
  };
}

function normalizeInferenceDetection(data: Json | null): { prompt: string; passage: string; questions: McqQuestion[] } {
  const record = asRecord(data);
  const questions = Array.isArray(record.questions) ? record.questions : [];
  return {
    prompt: String(record.prompt ?? "Read the passage. What can we infer?"),
    passage: String(record.passage ?? ""),
    questions: questions.map((item, index) => {
      const question = asRecord(item);
      const options = asRecord(question.options);
      return {
        id: String(question.id ?? index + 1),
        text: String(question.text ?? question.question_text ?? ""),
        options: {
          A: String(options.A ?? ""),
          B: String(options.B ?? ""),
          C: String(options.C ?? ""),
          D: String(options.D ?? "")
        },
        answer: String(question.answer ?? question.correct_answer ?? "A")
      };
    })
  };
}

function normalizeSummarization(data: Json | null) {
  const record = asRecord(data);
  return {
    prompt: String(record.prompt ?? "Summarize the passage in your own words."),
    passage: String(record.passage ?? ""),
    maxWords: record.max_words === null || record.max_words === undefined || Number(record.max_words) <= 0 ? 30 : Number(record.max_words),
    sampleAnswer: String(record.sample_answer ?? "")
  };
}

function normalizeHeadingsMatching(data: Json | null) {
  const record = asRecord(data);
  const rawParagraphs: unknown[] = Array.isArray(record.paragraphs) ? record.paragraphs : [];
  const rawHeadings: unknown[] = Array.isArray(record.headings) ? record.headings : [];
  const correct = asRecord(record.correct_answer);

  return {
    prompt: String(record.prompt ?? "Match the paragraphs to the correct headings."),
    paragraphs: rawParagraphs.map((p, index) => {
      const row = asRecord(p);
      return { id: String(row.id ?? String.fromCharCode(65 + index)), text: String(row.text ?? "") };
    }),
    headings: rawHeadings.map((h, index) => {
      const row = asRecord(h);
      return { id: String(row.id ?? String(index + 1)), text: String(row.text ?? "") };
    }),
    correctAnswer: Object.fromEntries(Object.entries(correct).map(([k, v]) => [k, String(v)])) as Record<string, string>
  };
}

function normalizeSkimChallenge(data: Json | null) {
  const record = asRecord(data);
  const rawQuestions: unknown[] = Array.isArray(record.questions) ? record.questions : [];
  const correct = asRecord(record.correct_answer);

  return {
    prompt: String(record.prompt ?? "Skimming Challenge"),
    passage: String(record.passage ?? ""),
    timeLimitSeconds: Number(record.time_limit_seconds ?? 45),
    allowPassageToggle: record.allow_passage_toggle !== false,
    questionTimeLimitSeconds: Number(record.question_time_limit_seconds ?? 0),
    questions: rawQuestions.map((q, index) => {
      const question = asRecord(q);
      const options = asRecord(question.options);
      return {
        id: String(question.id ?? index + 1),
        text: String(question.text ?? question.question_text ?? ""),
        options: {
          A: String(options.A ?? ""),
          B: String(options.B ?? ""),
          C: String(options.C ?? ""),
          D: String(options.D ?? "")
        },
        answer: String(correct[String(question.id ?? index + 1)] ?? question.answer ?? "A")
      };
    })
  };
}

function normalizeParaphraseId(data: Json | null) {
  const record = asRecord(data);
  const options = asRecord(record.choices);
  return {
    prompt: String(record.prompt ?? "Choose the option that best paraphrases the text."),
    passage: String(record.passage ?? ""),
    choices: {
      A: String(options.A ?? ""),
      B: String(options.B ?? ""),
      C: String(options.C ?? ""),
      D: String(options.D ?? "")
    },
    correctAnswer: String(record.correct_answer ?? "A")
  };
}

function normalizeDragDrop(data: Json | null, activityType: string): { prompt: string; targets: string[]; items: DragDropItem[] } {
  const record = asRecord(data);
  const rawItems: unknown[] = Array.isArray(record.items) ? record.items : [];
  const directItems = rawItems.map((item, index) => {
    const row = asRecord(item);
    return { id: String(row.id ?? index + 1), text: String(row.text ?? ""), target: String(row.target ?? "") };
  });
  const categories = (Array.isArray(record.categories) ? record.categories : []).map((category, categoryIndex) => {
    const row = asRecord(category);
    return {
      name: String(row.name ?? `Category ${categoryIndex + 1}`),
      items: Array.isArray(row.items) ? row.items.map(String) : []
    };
  });
  const categoryItems = categories.flatMap((category, categoryIndex) => category.items.map((text, itemIndex) => ({
    id: `${categoryIndex + 1}-${itemIndex + 1}`,
    text,
    target: category.name
  })));
  const items = directItems.length ? directItems : categoryItems;
  const targets = Array.isArray(record.targets) && record.targets.length > 0
    ? record.targets.map(String)
    : categories.length
      ? categories.map((category) => category.name)
      : Array.from(new Set(items.map((item) => item.target).filter(Boolean)));
  return {
    prompt: String(record.prompt ?? (activityType === "CATEGORIZATION" ? "Sort the items into the correct categories." : "Move each item to the correct place.")),
    targets: targets.length ? targets : [""],
    items: items.length ? items : [{ id: "1", text: "", target: targets[0] ?? "" }]
  };
}

function normalizePronunciation(data: Json | null): { prompt: string; level: "word" | "sentence"; quotaMode: "fixed" | "until_mastered"; firstDayAttempts: number; dailyAttempts: number; maxAttempts: number; maxRecordingSeconds: number; passage: string; audioUrl: string; targets: PronunciationTargetItem[] } {
  const record = asRecord(data);
  const rawTargets: unknown[] = Array.isArray(record.targets) ? record.targets : [];
  const targets = rawTargets.map((item, index) => {
    const row = asRecord(item);
    return {
      id: String(row.id ?? index + 1),
      text: String(row.text ?? ""),
      color: String(row.color ?? "var(--br-achievement)"),
      audio_url: String(row.audio_url ?? row.audioUrl ?? ""),
      source_prompt_id: typeof row.source_prompt_id === "string" ? row.source_prompt_id : undefined,
      accent: (row.accent === "en-US" ? "en-US" : row.accent === "en-GB" ? "en-GB" : undefined) as PronunciationTargetItem["accent"],
      cefr_level: typeof row.cefr_level === "string" ? row.cefr_level : null,
      target_sounds: Array.isArray(row.target_sounds) ? row.target_sounds.filter((sound): sound is string => typeof sound === "string") : [],
      word_metadata: row.word_metadata && typeof row.word_metadata === "object" ? row.word_metadata as SpeechPromptSnapshot["word_metadata"] : undefined
    };
  });
  return {
    prompt: String(record.prompt ?? "Say each highlighted word clearly."),
    level: record.level === "sentence" || record.level === "paragraph" ? "sentence" : "word",
    quotaMode: record.quota_mode === "until_mastered" ? "until_mastered" : "fixed",
    firstDayAttempts: Math.max(1, Math.min(100, Number(record.first_day_attempts ?? 3) || 3)),
    dailyAttempts: Math.max(1, Math.min(100, Number(record.daily_attempts ?? 1) || 1)),
    maxAttempts: Math.max(1, Number(record.max_attempts ?? 3)),
    maxRecordingSeconds: Math.max(5, Math.min(30, Math.round(Number(record.max_recording_seconds ?? 30) || 30))),
    passage: String(record.passage ?? ""),
    audioUrl: String(record.audio_url ?? ""),
    targets: targets.length ? targets : [{ id: "1", text: "", color: "var(--br-achievement)" }]
  };
}

function normalizeGap(data: Json | null): { prompt: string; items: GapItem[]; showClues: boolean; clues: string[] } {
  const record = asRecord(data);
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.questions)
      ? record.questions
      : [];
  return {
    prompt: String(record.prompt ?? "Complete the sentences."),
    showClues: record.show_clues === true,
    clues: Array.isArray(record.clues) ? record.clues.map(String).filter(Boolean) : [],
    items: items.map((item) => {
      const row = asRecord(item);
      const sentence = String(row.sentence ?? row.text ?? row.question_text ?? "");
      const answer = row.answer ?? row.correct_answer ?? "";
      return {
        level: row.level === "paragraph" ? "paragraph" : "sentence",
        sentence,
        answers: Array.isArray(answer) ? answer.map(String) : [String(answer)]
      };
    })
  };
}

function normalizeTrueFalse(data: Json | null): { prompt: string; items: TrueFalseItem[] } {
  const record = asRecord(data);
  const items = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.questions)
      ? record.questions
      : [];
  return {
    prompt: String(record.prompt ?? "True or False?"),
    items: items.map((item) => {
      const row = asRecord(item);
      return {
        statement: String(row.statement ?? row.text ?? row.question_text ?? ""),
        answer: Boolean(row.answer ?? row.correct_answer)
      };
    })
  };
}

function normalizeMatching(data: Json | null): MatchData {
  const record = asRecord(data);
  const question = asRecord(Array.isArray(record.questions) ? record.questions[0] : null);
  const options = asRecord(question.options);
  const rawCorrect = Array.isArray(question.correct_answer) ? question.correct_answer : Array.isArray(record.correct_pairs) ? record.correct_pairs : [];
  const aItems = Array.isArray(options.a_items) ? options.a_items.map(String) : Array.isArray(record.a_items) ? record.a_items.map(String) : [];
  const bItems = Array.isArray(options.b_items) ? options.b_items.map(String) : Array.isArray(record.b_items) ? record.b_items.map(String) : [];
  const pairs: Record<string, string> = {};
  for (const pair of rawCorrect) {
    const row = asRecord(pair);
    const key = String(row.a ?? "").trim();
    const value = String(row.b ?? "").trim().toUpperCase();
    if (key && value) pairs[key] = value;
  }
  return {
    prompt: String(record.prompt ?? question.question_text ?? "Match the items."),
    aItems,
    bItems,
    pairs,
    shuffle: options.shuffle_options === true || record.shuffle_options === true,
  };
}

function normalizeErrorCorrection(data: Json | null): { prompt: string; items: ErrorCorrectionItem[] } {
  const record = asRecord(data);
  const items = Array.isArray(record.items) ? record.items : [];
  return {
    prompt: String(record.prompt ?? "Find and correct the mistake."),
    items: items.map((item) => {
      const row = asRecord(item);
      return {
        mode: row.mode === "spot_and_fix" ? "spot_and_fix" : "rewrite",
        text: String(row.text ?? row.sentence ?? ""),
        errorSpan: String(row.error_span ?? row.incorrect ?? ""),
        correction: String(row.correction ?? row.correct ?? ""),
        note: String(row.note ?? "")
      };
    })
  };
}

function normalizeReordering(data: Json | null): ReorderData {
  const record = asRecord(data);
  // New shape: { prompt, questions: [{ level, question_text?, items, correct_order }, ...] }
  // Old shape (backward-compat): { prompt, level, items, correct_order } — a single block, no array.
  const rawBlocks: unknown[] = Array.isArray(record.questions)
    ? record.questions
    : [{ level: record.level, question_text: record.prompt, items: record.items, correct_order: record.correct_order }];

  const blocks = rawBlocks.map((block) => {
    const row = asRecord(block);
    const rawItems: unknown[] = Array.isArray(row.items) ? row.items : [];
    const items = rawItems.map((item, index) =>
      typeof item === "string"
        ? { id: String(index + 1), text: item }
        : { id: String(asRecord(item).id ?? index + 1), text: String(asRecord(item).text ?? "") }
    );
    const rawCorrectOrder = row.correct_order;
    const orderedTexts = Array.isArray(rawCorrectOrder)
      ? rawCorrectOrder.map((entry) => {
          const match = items.find((item) => item.id === String(entry) || item.text === entry);
          return match ? match.text : String(entry);
        })
      : items.map((item) => item.text);
    return {
      level: row.level === "word" ? "word" as const : "sentence" as const,
      questionText: String(row.question_text ?? ""),
      itemsText: orderedTexts.filter(Boolean).join("\n")
    };
  });

  return {
    prompt: String(record.prompt ?? "Put the items in the correct order."),
    blocks: blocks.length ? blocks : [{ level: "sentence", questionText: "", itemsText: "" }]
  };
}

function normalizeAiRoleplay(data: Json | null) {
  const record = asRecord(data);
  return {
    prompt: String(record.prompt ?? "Practice speaking English with me."),
    learner_instruction: String(record.learner_instruction ?? record.prompt ?? "Practice speaking English with me."),
    ai_instruction: String(record.ai_instruction ?? record.prompt ?? "Practice speaking English with me."),
    // Preserve the explicitly saved mode when the editor reloads. Older
    // activities without a mode continue to default to Gemini Live.
    voice_mode: record.voice_mode === "TURN_BASED" ? "TURN_BASED" : "LIVE",
    character: String(record.character ?? "Shop Assistant"),
    character_image_url: String(record.character_image_url ?? ""),
    voice_name: String(record.voice_name ?? "Achird"),
    first_turn: String(record.first_turn ?? "Hello! How can I help you today?"),
    correction_style: ["GENTLE", "COACH", "CHALLENGE"].includes(String(record.correction_style)) ? String(record.correction_style) : "GENTLE",
    target_phrases: Array.isArray(record.target_phrases) ? record.target_phrases.map(String).filter(Boolean) : [],
    voice_enabled: record.voice_enabled === true,
    save_recordings: record.save_recordings === true,
    recording_retention_days: [7, 30, 90].includes(Number(record.recording_retention_days)) ? Number(record.recording_retention_days) : 30,
    allow_download: record.allow_download === true,
    show_transcript: record.show_transcript !== false,
    max_seconds_per_attempt: Math.max(10, Math.min(600, Number(record.max_seconds_per_attempt) || 120)),
  };
}

function AiRoleplayEditor({ activity, lessonId, onSave }: { activity: Activity; lessonId: string; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeAiRoleplay(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [aiInstruction, setAiInstruction] = useState(initial.ai_instruction);
  const [character, setCharacter] = useState(initial.character);
  const [characterImageUrl, setCharacterImageUrl] = useState(initial.character_image_url);
  const [voiceName, setVoiceName] = useState(initial.voice_name);
  const [firstTurn, setFirstTurn] = useState(initial.first_turn);
  const [correctionStyle, setCorrectionStyle] = useState(initial.correction_style);
  const [targetPhrases, setTargetPhrases] = useState(initial.target_phrases.join("\n"));
  const [voiceEnabled, setVoiceEnabled] = useState(initial.voice_enabled);
  const [voiceMode, setVoiceMode] = useState(initial.voice_mode);
  const [saveRecordings, setSaveRecordings] = useState(initial.save_recordings);
  const [retentionDays, setRetentionDays] = useState(initial.recording_retention_days);
  const [allowDownload, setAllowDownload] = useState(initial.allow_download);
  const [showTranscript, setShowTranscript] = useState(initial.show_transcript);
  const [maxSeconds, setMaxSeconds] = useState(initial.max_seconds_per_attempt);

  const needsReview = !prompt.trim() || !character.trim() || !firstTurn.trim();

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Learner instruction
        <textarea
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 min-h-[80px]"
          placeholder="Tell learners what they should practise and how to begin..."
        />
        <span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">This is visible to learners before they start.</span>
      </label>
      <label className="text-sm font-medium">
        AI instruction <span className="font-normal text-[var(--br-text-muted)]">(creator-only)</span>
        <textarea
          value={aiInstruction}
          onChange={(event) => setAiInstruction(event.target.value)}
          className="mt-1 min-h-[110px] w-full rounded-md border border-[var(--br-border)] px-3 py-2"
          placeholder="Privately guide the AI: role, scenario, boundaries, target behavior, and useful language..."
        />
        <span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">Used by the AI partner but never displayed in the learner interface.</span>
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">
          AI Role Name
          <input
            type="text"
            value={character}
            onChange={(event) => setCharacter(event.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
            placeholder="e.g. Barista"
          />
        </label>
        <label className="text-sm font-medium">
          First Message (AI Turn)
          <input
            type="text"
            value={firstTurn}
            onChange={(event) => setFirstTurn(event.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
            placeholder="e.g. Welcome! What can I make for you today?"
          />
        </label>
        <label className="text-sm font-medium">
          Partner voice
          <select value={voiceName} onChange={(event) => setVoiceName(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2">
            <option value="Achird">Achird · friendly</option>
            <option value="Gacrux">Gacrux · mature</option>
            <option value="Leda">Leda · youthful</option>
            <option value="Charon">Charon · informative</option>
            <option value="Kore">Kore · firm</option>
            <option value="Aoede">Aoede · breezy</option>
            <option value="Puck">Puck · upbeat</option>
            <option value="Sulafat">Sulafat · warm</option>
          </select>
          <span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">The character name does not choose the voice automatically.</span>
        </label>
      </div>
      <MediaRecorderInput value={characterImageUrl} onChange={setCharacterImageUrl} type="image" lessonId={lessonId} label="Partner portrait (optional)" />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">
          Feedback style
          <select value={correctionStyle} onChange={(event) => setCorrectionStyle(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2">
            <option value="GENTLE">Gentle · encourage first</option>
            <option value="COACH">Coach · correct useful errors</option>
            <option value="CHALLENGE">Challenge · give more direct feedback</option>
          </select>
          <span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">The AI always keeps the conversation moving and never corrects every small mistake.</span>
        </label>
        <label className="text-sm font-medium">
          Target phrases (optional)
          <textarea value={targetPhrases} onChange={(event) => setTargetPhrases(event.target.value)} className="mt-1 min-h-20 w-full rounded-md border border-[var(--br-border)] px-3 py-2" placeholder="One useful phrase per line" />
          <span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">The partner will naturally invite the learner to use these phrases.</span>
        </label>
      </div>
      <section className="rounded-xl border border-[var(--br-border)] bg-[var(--br-surface-muted)] p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-sm font-semibold">Voice conversation</p><p className="text-xs text-[var(--br-text-muted)]">Let learners speak with this AI partner instead of typing.</p></div>
          <button type="button" role="switch" aria-checked={voiceEnabled} onClick={() => setVoiceEnabled((value) => !value)} className={`relative h-6 w-11 rounded-full transition ${voiceEnabled ? "bg-moss" : "bg-black/20"}`}><span className={`absolute top-1 size-4 rounded-full bg-surface shadow transition ${voiceEnabled ? "left-6" : "left-1"}`} /></button>
        </div>
        {voiceEnabled ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium sm:col-span-2">Speaking mode<select value={voiceMode} onChange={(event) => setVoiceMode(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2"><option value="TURN_BASED">Turn-based · lower cost, structured practice</option><option value="LIVE">Gemini Live · real-time conversation</option></select><span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">Turn-based mode uses Groq Whisper, BrenUp AI, and Kokoro. Live mode supports natural interruptions.</span></label>
          <label className="text-sm font-medium">Speaking time per attempt (seconds)<input type="number" min={10} max={600} value={maxSeconds} onChange={(event) => setMaxSeconds(Math.max(10, Math.min(600, Number(event.target.value) || 120)))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showTranscript} onChange={(event) => setShowTranscript(event.target.checked)} /> Show conversation transcript</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saveRecordings} onChange={(event) => setSaveRecordings(event.target.checked)} /> Allow learners to save recordings</label>
          {saveRecordings ? <>
            <label className="text-sm font-medium">Auto-delete recordings after<select value={retentionDays} onChange={(event) => setRetentionDays(Number(event.target.value))} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2"><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowDownload} onChange={(event) => setAllowDownload(event.target.checked)} /> Allow learner downloads</label>
          </> : <p className="text-xs text-[var(--br-text-muted)] sm:col-span-2">Recordings stay off by default. Learners will only be able to save audio when you enable it and they consent.</p>}
        </div> : null}
      </section>
      <div className="flex justify-end gap-3 mt-2">
        <SaveButton onClick={() => onSave({ prompt, learner_instruction: prompt, ai_instruction: aiInstruction, character, character_image_url: characterImageUrl, voice_name: voiceName, first_turn: firstTurn, correction_style: correctionStyle, target_phrases: targetPhrases.split("\n").map((value) => value.trim()).filter(Boolean), voice_enabled: voiceEnabled, voice_mode: voiceMode, save_recordings: saveRecordings, recording_retention_days: retentionDays, allow_download: allowDownload, show_transcript: showTranscript, max_seconds_per_attempt: maxSeconds } as Json, needsReview)} />
      </div>
    </div>
  );
}

function IpaPracticeEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Use the chart sounds to complete this IPA practice round."));
  const [config, setConfig] = useState<IpaPracticeConfig>(() => makeIpaPracticeConfig(data as Partial<IpaPracticeConfig>, activity.id));
  return <div className="grid gap-3">
    <label className="text-sm font-bold">Instructions<textarea value={prompt} onChange={event => setPrompt(event.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-[var(--br-border)] px-3 py-2 font-normal" /></label>
    <IpaPracticeSettings value={config} seed={activity.id} onChange={setConfig} />
    <SaveButton disabled={config.items.length === 0} onClick={() => onSave({ prompt, ...config } as unknown as Json, false)} />
  </div>;
}

type ListenBuildPickerWord = { id: string; word: string; ipa_uk: string; ipa_us: string; audio_url_uk: string; audio_url_us: string };
type ListenBuildItem = { id: string; word_id: string; word: string; ipa_uk: string; ipa_us: string; audio_url_uk: string; audio_url_us: string; audio_url?: string; accent: "uk" | "us" };
function IpaListenBuildEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the word and build its IPA."));
  const initialItems = Array.isArray(data.items) ? data.items.map((item, index) => {
    const row = asRecord(item as Json);
    return { id: String(row.id ?? `word-${index + 1}`), word_id: String(row.word_id ?? ""), word: String(row.word ?? ""), ipa_uk: String(row.ipa_uk ?? ""), ipa_us: String(row.ipa_us ?? ""), audio_url_uk: String(row.audio_url_uk ?? ""), audio_url_us: String(row.audio_url_us ?? ""), audio_url: String(row.audio_url ?? ""), accent: (row.accent === "us" || data.accent === "us" ? "us" : "uk") as "uk" | "us" };
  }) : [];
  const [items, setItems] = useState<ListenBuildItem[]>(() => initialItems.length ? initialItems : [{ id: crypto.randomUUID(), word_id: "", word: "", ipa_uk: "", ipa_us: "", audio_url_uk: "", audio_url_us: "", accent: "uk" }]);
  const [availableWords, setAvailableWords] = useState<ListenBuildPickerWord[]>([]);
  const [loadingWords, setLoadingWords] = useState(true);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ipa-chart/listen-build-words").then(response => response.ok ? response.json() : null).then(data => {
      if (!cancelled) setAvailableWords(Array.isArray(data?.words) ? data.words as ListenBuildPickerWord[] : []);
    }).catch(() => undefined).finally(() => { if (!cancelled) setLoadingWords(false); });
    return () => { cancelled = true; };
  }, []);
  const updateItem = (index: number, patch: Partial<ListenBuildItem>) => setItems(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  const selectWord = (index: number, wordId: string) => {
    const selected = availableWords.find(word => word.id === wordId);
    if (!selected) return;
    updateItem(index, { ...selected, word_id: selected.id, accent: items[index]?.accent ?? "uk" });
  };
  const addWord = () => setItems(current => [...current, { id: crypto.randomUUID(), word_id: "", word: "", ipa_uk: "", ipa_us: "", audio_url_uk: "", audio_url_us: "", accent: "uk" }]);
  const removeWord = (index: number) => setItems(current => current.length > 1 ? current.filter((_, itemIndex) => itemIndex !== index) : current);
  const readyItems = items.filter(item => item.word.trim() && item.ipa_uk.trim() && item.ipa_us.trim() && (item.word_id ? item.audio_url_uk.trim() && item.audio_url_us.trim() : item.audio_url?.trim()));
  const complete = readyItems.length === items.length && items.length > 0;
  return <div className="grid gap-3 rounded-2xl border border-[var(--br-border)] bg-[var(--br-surface)] p-3 sm:p-4">
    <label className="text-sm font-bold">Instruction<input value={prompt} onChange={event => setPrompt(event.target.value)} placeholder="Listen to the word and build its IPA." className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2 text-sm font-normal" /></label>
    <p className="text-xs leading-5 text-[var(--br-text-muted)]">Choose words from the IPA chart. Only words with approved British and American recordings appear; their IPA and audio are reused from the chart.</p>
    {items.map((item, index) => <div key={item.id} className="grid gap-3 rounded-xl border border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="grid gap-2">
        <label className="text-xs font-bold">Word {index + 1}<select value={item.word_id || (item.audio_url && item.word ? `legacy:${item.id}` : "")} disabled={loadingWords || availableWords.length === 0} onChange={event => selectWord(index, event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-[var(--br-border)] bg-white px-2.5 text-sm"> <option value="">{loadingWords ? "Loading chart words…" : availableWords.length ? "Choose a recorded chart word" : "No words have both accent recordings yet"}</option>{item.audio_url && item.word && !item.word_id ? <option value={`legacy:${item.id}`}>{item.word} · existing activity audio</option> : null}{availableWords.map(word => <option key={word.id} value={word.id}>{word.word}</option>)}</select></label>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="grid grid-cols-2 gap-2 text-xs"><div className="rounded-lg bg-white p-2"><span className="font-bold text-[var(--br-text-muted)]">British</span><span className="mt-1 block font-data text-base">{item.ipa_uk ? `/${item.ipa_uk}/` : "—"}</span></div><div className="rounded-lg bg-white p-2"><span className="font-bold text-[var(--br-text-muted)]">American</span><span className="mt-1 block font-data text-base">{item.ipa_us ? `/${item.ipa_us}/` : "—"}</span></div></div>
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--br-border)] bg-white p-1" role="group" aria-label={`Starting accent for word ${index + 1}`}><span className="px-1 text-[10px] font-bold text-[var(--br-text-muted)]">Starts in</span>{(["uk", "us"] as const).map(accent => <button key={accent} type="button" aria-pressed={item.accent === accent} onClick={() => updateItem(index, { accent })} className={`min-h-8 rounded-md px-2 text-[10px] font-extrabold transition ${item.accent === accent ? accent === "uk" ? "bg-[var(--br-action)] text-white" : "bg-[var(--br-brand)] text-white" : "text-[var(--br-text-muted)] hover:bg-[var(--br-canvas-elevated)]"}`}>{accent === "uk" ? "British" : "American"}</button>)}</div>
        </div>
      </div>
      <button type="button" onClick={() => removeWord(index)} disabled={items.length <= 1} className="min-h-10 rounded-lg border border-[var(--br-border)] px-3 text-xs font-bold text-[var(--br-text-muted)] hover:border-rose-300 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40">Remove</button>
    </div>)}
    <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" disabled={loadingWords || availableWords.length === 0} onClick={addWord} className="inline-flex min-h-10 items-center rounded-lg border border-[var(--br-border)] bg-white px-3 text-sm font-bold text-[var(--br-brand)] disabled:cursor-not-allowed disabled:opacity-50">Add another word</button><span className="text-xs text-[var(--br-text-muted)]">{items.length} {items.length === 1 ? "word" : "words"}</span></div>
    <SaveButton disabled={!complete} onClick={() => onSave({ prompt: prompt.trim(), accent: readyItems[0]?.accent ?? "uk", items: readyItems } as unknown as Json, false)} />
  </div>;
}

function AiInterviewEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const current = asRecord(activity.activity_data);
  const [context, setContext] = useState(String(current.interview_context ?? ""));
  const [exactQuestions, setExactQuestions] = useState(
    Array.isArray(current.exact_questions) ? current.exact_questions.map(String).join("\n") : "",
  );
  const [level, setLevel] = useState(String(current.level ?? "B1"));
  const [questionCount, setQuestionCount] = useState(Math.max(1, Math.min(20, Number(current.question_count) || 5)));
  const [answerSeconds, setAnswerSeconds] = useState(Math.max(10, Math.min(180, Number(current.answer_seconds) || 45)));
  const [character, setCharacter] = useState(String(current.character ?? "AI interviewer"));
  const [voiceName, setVoiceName] = useState(String(current.voice_name ?? "Achird"));
  const [correctionStyle, setCorrectionStyle] = useState(String(current.correction_style ?? "GENTLE"));
  const [saveRecordings, setSaveRecordings] = useState(current.save_recordings === true);
  const [allowDownload, setAllowDownload] = useState(current.allow_download === true);
  const [attemptQuota, setAttemptQuota] = useState(Math.max(0, Math.min(1000, Number(current.attempt_quota) || 0)));
  const hasExactQuestions = exactQuestions.split("\n").some((value) => value.trim());
  const needsReview = (!context.trim() && !hasExactQuestions) || !character.trim();
  return <div className="grid gap-4">
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><strong>Creator context stays hidden.</strong> The interviewer uses it to create questions, but learners only hear the questions and feedback.</div>
    <label className="text-sm font-medium">Interview context / source material<textarea value={context} onChange={(e) => setContext(e.target.value)} rows={8} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" placeholder="Paste the facts, paragraph, essay, image description, or knowledge the interview must be based on..." /></label>
    <label className="text-sm font-medium">Exact questions <span className="font-normal text-[var(--br-text-muted)]">(optional, one per line)</span><textarea value={exactQuestions} onChange={(e) => setExactQuestions(e.target.value)} rows={5} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" placeholder="What is your name?\nWhere do you live?\nWhat do you enjoy doing?" /><span className="mt-1 block text-xs font-normal text-[var(--br-text-muted)]">When provided, the AI asks only these questions, in this order, one at a time. It will not rewrite or invent questions.</span></label>
    <div className="grid gap-4 md:grid-cols-3">
      <label className="text-sm font-medium">Learner level<select value={level} onChange={(e) => setLevel(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2">{["A1","A2","B1","B2","C1","C2"].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-sm font-medium">Questions<input type="number" min={1} max={20} value={questionCount} onChange={(e) => setQuestionCount(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <label className="text-sm font-medium">Seconds per answer<input type="number" min={10} max={180} value={answerSeconds} onChange={(e) => setAnswerSeconds(Math.max(10, Math.min(180, Number(e.target.value) || 10)))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <label className="text-sm font-medium">Interviewer name<input value={character} onChange={(e) => setCharacter(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <label className="text-sm font-medium">Voice<select value={voiceName} onChange={(e) => setVoiceName(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2">{["Achird","Gacrux","Leda","Charon","Kore","Aoede","Puck","Sulafat"].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-sm font-medium">Correction style<select value={correctionStyle} onChange={(e) => setCorrectionStyle(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2"><option value="GENTLE">Gentle and encouraging</option><option value="COACH">Coach and clarify</option><option value="CHALLENGE">Challenge and extend</option></select></label>
    </div>
    <div className="flex flex-wrap items-end gap-4 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={saveRecordings} onChange={(e) => setSaveRecordings(e.target.checked)} /> Allow saved conversation</label><label className="flex items-center gap-2"><input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} /> Allow download</label><label className="min-w-48 font-medium">Attempts per learner <input type="number" min={0} max={1000} value={attemptQuota} onChange={(e) => setAttemptQuota(Math.max(0, Math.min(1000, Number(e.target.value) || 0)))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /><span className="block text-xs font-normal text-[var(--br-text-muted)]">0 means unlimited.</span></label></div>
    <div className="flex justify-end"><SaveButton onClick={() => { const questions = exactQuestions.split("\n").map((value) => value.trim()).filter(Boolean).slice(0, 20); onSave({ interview_context: context, exact_questions: questions, level, question_count: questions.length || questionCount, answer_seconds: answerSeconds, character, voice_name: voiceName, correction_style: correctionStyle, first_turn: "Welcome. I will ask you a few questions based on what you studied. Take your time.", prompt: "Conduct a spoken interview based only on the hidden context.", voice_enabled: true, show_transcript: true, save_recordings: saveRecordings, allow_download: allowDownload, attempt_quota: attemptQuota, max_seconds_per_attempt: (questions.length || questionCount) * answerSeconds + 60 } as Json, needsReview); }} /></div>
  </div>;
}

export function InLessonActivitiesEditor({
  lessonId,
  initialActivities,
  slideId,
  embedded = false
}: {
  lessonId: string;
  initialActivities: Activity[];
  slideId?: string;
  embedded?: boolean;
}) {
  const [activities, setActivities] = useState(initialActivities);
  const [draggedActivityId, setDraggedActivityId] = useState<string | null>(null);
  const [isReordering, startReordering] = useTransition();
  const activeSlideId = slideId ?? initialActivities[0]?.slide_id ?? undefined;
  useEffect(() => {
    setActivities(initialActivities);
  }, [initialActivities]);
  function reorderActivities(targetId: string, sourceId = draggedActivityId) {
    if (!activeSlideId || !sourceId || sourceId === targetId || isReordering) return;
    const from = activities.findIndex((activity) => activity.id === sourceId);
    const to = activities.findIndex((activity) => activity.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...activities];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setActivities(next);
    startReordering(async () => {
      try {
        await reorderLessonSlideActivities(lessonId, activeSlideId, next.map((activity) => activity.id));
      } catch {
        setActivities(initialActivities);
      }
    });
  }
  function moveActivity(index: number, direction: -1 | 1) {
    const target = activities[index + direction];
    if (!target) return;
    reorderActivities(target.id, activities[index]?.id ?? null);
  }
  if (!activities.length) return null;

  return (
    <section className={embedded ? "space-y-3" : "mb-6 rounded-lg border border-[var(--br-border)] bg-surface p-5 shadow-sm"}>
      {!embedded ? (
        <>
          <h2 className="text-xl font-semibold">In-Lesson Activities</h2>
          <p className="mt-1 text-sm text-[var(--br-text-muted)]">These activities appear beside the slide image for learners.</p>
        </>
      ) : null}
      <div className={embedded ? "space-y-3" : "mt-4 space-y-3"}>
        {activities.map((activity, index) => (
          <div key={activity.id} draggable={Boolean(activeSlideId)} onDragStart={() => setDraggedActivityId(activity.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => { reorderActivities(activity.id); setDraggedActivityId(null); }} onDragEnd={() => setDraggedActivityId(null)} className={`transition ${draggedActivityId === activity.id ? "opacity-45" : ""}`}>
            {activeSlideId ? <div className="mb-1 flex items-center justify-between gap-2 px-1 text-[10px] font-bold uppercase tracking-wide text-[var(--br-text-muted)]"><span className="inline-flex items-center gap-1"><GripVertical size={13} className="cursor-grab" /> Drag to reposition</span><span className="inline-flex items-center gap-1"><button type="button" onClick={() => moveActivity(index, -1)} disabled={index === 0 || isReordering} className="rounded p-1 hover:bg-surface disabled:opacity-30" aria-label={`Move activity ${index + 1} up`}><ArrowUp size={12} /></button><span>{index + 1} of {activities.length}</span><button type="button" onClick={() => moveActivity(index, 1)} disabled={index === activities.length - 1 || isReordering} className="rounded p-1 hover:bg-surface disabled:opacity-30" aria-label={`Move activity ${index + 1} down`}><ArrowDown size={12} /></button></span></div> : null}
            <ActivityPanel
              activity={activity}
              lessonId={lessonId}
              onDelete={() => setActivities((current) => current.filter((item) => item.id !== activity.id))}
              onSaved={(next) => setActivities((current) => current.map((item) => (item.id === activity.id ? next : item)))}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

function ActivityPanel({
  activity,
  lessonId,
  onDelete,
  onSaved
}: {
  activity: Activity;
  lessonId: string;
  onDelete: () => void;
  onSaved: (activity: Activity) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { confirmDelete } = useDeleteConfirm();
  const initialActivityData = asRecord(activity.activity_data);
  const initialQuotaData = asRecord(initialActivityData.evaluation_quotas as Json);
  const [maxAttempts, setMaxAttempts] = useState(Math.max(0, Math.min(1000, Number(initialActivityData.max_attempts ?? 0) || 0)));
  const [evaluationQuotas, setEvaluationQuotas] = useState<Record<EvaluationMode, number>>({
    AI_FEEDBACK: Math.max(0, Math.min(1000, Number(initialQuotaData.AI_FEEDBACK ?? 0) || 0)),
    SELF_GRADED: Math.max(0, Math.min(1000, Number(initialQuotaData.SELF_GRADED ?? 0) || 0)),
    TEACHER_REVIEW: Math.max(0, Math.min(1000, Number(initialQuotaData.TEACHER_REVIEW ?? 0) || 0)),
  });
  const title = activity.slides?.title || `Slide ${activity.slide_number}`;
  const displaySlideNumber = activity.slides?.slide_number ?? activity.slide_number;
  const isShadowingActivity = activity.activity_type === "SHADOWING";

  function save(activityData: Json, needsReview = false) {
    const savedActivityData = isWritingQuestionType(activity.activity_type)
      ? { ...asRecord(activityData), max_attempts: maxAttempts, evaluation_quotas: evaluationQuotas } as Json
      : activityData;
    setStatus("saving");
    setError(null);
    startTransition(async () => {
      const result = await updateSlideActivity({
        activityId: activity.id,
        lessonId,
        activityType: activity.activity_type,
        activityData: savedActivityData,
        needsReview
      });
      if (!result.success) {
        setStatus("error");
        setError(result.error ?? "Could not save activity.");
        return;
      }
      onSaved({ ...activity, activity_data: savedActivityData, needs_review: needsReview });
      setStatus("saved");
      window.setTimeout(() => setStatus("idle"), 2000);
    });
  }

  function remove() {
    confirmDelete({
      title: "Remove this activity?",
      message: "The slide will revert to a plain content slide. This action is permanent.",
      isSoftDelete: false,
      onConfirm: async () => {
        setStatus("saving");
        setError(null);
        startTransition(async () => {
          const result = await deleteSlideActivity({ activityId: activity.id, lessonId });
          if (!result.success) {
            setStatus("error");
            setError(result.error ?? "Could not remove activity.");
            return;
          }
          onDelete();
        });
      },
    });
  }

  return (
    <div className="min-w-0 max-w-full overflow-x-hidden rounded-md border border-[var(--br-border)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Slide {displaySlideNumber}</span>
          <span className="max-w-xs truncate text-sm text-[var(--br-text-muted)]">{title}</span>
          <span className="rounded-full bg-skywash px-3 py-1 text-xs font-semibold text-ink">{activity.activity_type}</span>
          {activity.needs_review ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Needs review</span>
          ) : null}
        </div>
        <button type="button" onClick={() => setIsOpen(true)} className="rounded-md border border-[var(--br-border)] px-3 py-2 text-xs font-semibold hover:bg-black/5">
          Edit activity
        </button>
      </div>
      {isOpen ? (
        <BuilderModalLayer label={`Edit ${labelFor(activity.activity_type)} activity`} scrollable={!isShadowingActivity}>
          <div className={`w-full min-w-0 rounded-2xl bg-white shadow-2xl ${isShadowingActivity ? "flex max-h-[calc(100dvh-1.5rem)] max-w-3xl flex-col overflow-hidden p-4 sm:max-h-[calc(100dvh-3rem)] sm:p-5" : "max-h-[calc(100dvh-1.5rem)] max-w-4xl overflow-auto rounded-xl bg-surface p-4 sm:max-h-[calc(100dvh-3rem)] sm:p-5"}`}>
            <div className={`flex min-w-0 items-start justify-between gap-4 ${isShadowingActivity ? "shrink-0" : ""}`}>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-moss">Activity editor</p>
                <h3 className="mt-1 text-lg font-semibold">{labelFor(activity.activity_type)}</h3>
                <p className="mt-1 text-sm text-[var(--br-text-muted)]">Slide {displaySlideNumber} · {title}</p>
              </div>
              <button type="button" onClick={() => setIsOpen(false)} className="rounded-md border border-[var(--br-border)] p-2 hover:bg-black/5" aria-label="Close activity editor">
                Close
              </button>
            </div>
            <div className={`mt-4 grid min-w-0 ${isShadowingActivity ? "min-h-0 flex-1 overflow-x-hidden overflow-y-auto gap-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "gap-4"}`}>
              {activity.needs_review ? (
                <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  {activity.activity_type === "SHADOWING"
                    ? "This Shadowing activity needs model audio and one complete sentence before it can be published."
                    : activity.activity_type === "READ_ALOUD"
                      ? "Add a passage title and reading text, then save this activity before publishing."
                    : "This activity has missing answers. Please fill them in before publishing."}
                </p>
              ) : null}
              {isWritingQuestionType(activity.activity_type) ? <GradingLimitsEditor maxAttempts={maxAttempts} quotas={evaluationQuotas} onMaxAttemptsChange={setMaxAttempts} onQuotaChange={(mode, value) => setEvaluationQuotas((current) => ({ ...current, [mode]: value }))} /> : null}
              {activity.activity_type === "MCQ" ? <McqEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "GAP_FILL" ? <GapFillEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "TABLE_COMPLETION" ? <TableCompletionEditor activity={activity} onSave={save} lessonId={lessonId} /> : null}
              {activity.activity_type === "TRUE_FALSE" ? <TrueFalseEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "MATCHING" ? <MatchingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "ERROR_CORRECTION" ? <ErrorCorrectionEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "REORDERING" ? <ReorderingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "MULTIPLE_SELECT" ? <MultipleSelectEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SHORT_ANSWER" ? <ShortAnswerEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "DRAG_DROP" || activity.activity_type === "CATEGORIZATION" ? <DragDropEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "PRONUNCIATION" ? <PronunciationEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "TONGUE_TWISTER" ? <TongueTwisterPracticeEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "ORAL_RESPONSE" ? <OralResponseEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SUMMARIZATION" ? <SummarizationEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "INFERENCE_DETECTION" ? <InferenceDetectionEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "HEADINGS_MATCHING" ? <HeadingsMatchingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SKIM_CHALLENGE" ? <SkimChallengeEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "PARAPHRASE_ID" ? <ParaphraseIdEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "DICTATION" ? <DictationEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "LISTEN_AND_SELECT" ? <ListenSelectEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SHADOWING" ? <ShadowingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "READ_ALOUD" ? <ReadingPracticeEditor value={activity.activity_data} onSave={save} /> : null}
              {activity.activity_type === "NOTE_TAKING_CHALLENGE" ? <NoteTakingChallengeEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SOUND_DISCRIMINATION" ? <SoundDiscriminationEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "STRESS_PICKER" ? <StressPickerEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "ACCENT_IDENTIFY" ? <AccentIdentifierEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "IPA_PRACTICE" ? <IpaPracticeEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "IPA_LISTEN_BUILD" ? <IpaListenBuildEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "LISTEN_AND_GAP_FILL" ? <ListenGapFillEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SENTENCE_COMPLETION" ? <SentenceCompletionEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "ESSAY_WRITING" ? <EssayWritingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "EMAIL_LETTER_WRITING" ? <EmailLetterWritingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "TRANSLATION" ? <TranslationEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "PARAPHRASE_PRACTICE" ? <ParaphrasePracticeEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "SENTENCE_COMBINING" ? <SentenceCombiningEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "CREATIVE_WRITING" ? <CreativeWritingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "PEER_REVIEW_EDITING" ? <PeerReviewEditingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "DIALOGUE_WRITING" ? <DialogueWritingEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "AI_ROLEPLAY" ? <AiRoleplayEditor activity={activity} lessonId={lessonId} onSave={save} /> : null}
              {activity.activity_type === "AI_INTERVIEW" ? <AiInterviewEditor activity={activity} onSave={save} /> : null}
              {activity.activity_type === "LIVE_SPEAK_TRANSLATE" ? <LiveSpeakTranslateEditor activity={activity} onSave={save} /> : null}
              {!["MCQ", "GAP_FILL", "TABLE_COMPLETION", "TRUE_FALSE", "MATCHING", "ERROR_CORRECTION", "REORDERING", "MULTIPLE_SELECT", "SHORT_ANSWER", "DRAG_DROP", "CATEGORIZATION", "PRONUNCIATION", "TONGUE_TWISTER", "ORAL_RESPONSE", "SUMMARIZATION", "INFERENCE_DETECTION", "HEADINGS_MATCHING", "SKIM_CHALLENGE", "PARAPHRASE_ID", "DICTATION", "LISTEN_AND_SELECT", "SHADOWING", "READ_ALOUD", "NOTE_TAKING_CHALLENGE", "SOUND_DISCRIMINATION", "STRESS_PICKER", "ACCENT_IDENTIFY", "IPA_PRACTICE", "IPA_LISTEN_BUILD", "LISTEN_AND_GAP_FILL", "SENTENCE_COMPLETION", "ESSAY_WRITING", "EMAIL_LETTER_WRITING", "TRANSLATION", "PARAPHRASE_PRACTICE", "SENTENCE_COMBINING", "CREATIVE_WRITING", "PEER_REVIEW_EDITING", "DIALOGUE_WRITING", "AI_ROLEPLAY", "AI_INTERVIEW"].includes(activity.activity_type) ? (
                <p className="rounded-md bg-surface-muted p-3 text-sm text-[var(--br-text-muted)]">
                  This activity type has starter data and preview support. A detailed visual editor for it will be added in the next activity-builder pass.
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3 border-t border-[var(--br-border)] pt-3">
                <StatusText status={status} error={error} />
                <button
                  type="button"
                  disabled={isPending}
                  onClick={remove}
                  className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm text-[var(--br-text-muted)] hover:bg-black/5 disabled:opacity-50"
                >
                  Remove activity
                </button>
              </div>
              {!isShadowingActivity ? <div className="rounded-md bg-black/[0.03] p-3">
                <h4 className="text-sm font-semibold">Original pasted text</h4>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-xs text-[var(--br-text-muted)]">{activity.raw_text}</pre>
              </div> : null}
            </div>
          </div>
        </BuilderModalLayer>
      ) : null}
    </div>
  );
}

function StatusText({ status, error }: { status: string; error: string | null }) {
  if (status === "saving") return <p className="text-sm text-[var(--br-text-muted)]">Saving...</p>;
  if (status === "saved") return <p className="text-sm font-medium text-moss">Saved</p>;
  if (status === "error") return <p className="text-sm font-medium text-coral">{error}</p>;
  return null;
}

function SaveButton({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="rounded-md bg-dark px-4 py-2 text-sm font-medium text-on-dark disabled:cursor-not-allowed disabled:opacity-50">
      Save activity
    </button>
  );
}

function McqEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeMcq(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [questions, setQuestions] = useState<McqQuestion[]>(initial.questions.length ? initial.questions : [{ id: 1, text: "", options: { A: "", B: "", C: "", D: "" }, answer: "A" }]);
  const needsReview = questions.some((question) => !question.text.trim() || !question.answer || Object.values(question.options).some((option) => !option.trim()));

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">Instruction<input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      {questions.map((question, index) => (
        <div key={String(question.id)} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Question {index + 1}</p>
            <button type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove question</button>
          </div>
          <div className="grid gap-3">
            <label className="text-sm">Question<input value={question.text} onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, text: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
            <div className="grid gap-3 md:grid-cols-2">
              {(["A", "B", "C", "D"] as const).map((letter) => (
                <label key={letter} className="text-sm">Option {letter}<input value={question.options[letter]} onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, options: { ...item.options, [letter]: event.target.value } } : item))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              ))}
            </div>
            <label className="text-sm">Correct answer<select value={question.answer} onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, answer: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2">{["A", "B", "C", "D"].map((letter) => <option key={letter}>{letter}</option>)}</select></label>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setQuestions((current) => [...current, { id: Date.now(), text: "", options: { A: "", B: "", C: "", D: "" }, answer: "A" }])} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm">Add question</button>
        <SaveButton onClick={() => onSave({ prompt, questions: questions.map((question, index) => ({ id: index + 1, text: question.text, options: question.options, answer: question.answer })) } as Json, needsReview)} />
      </div>
    </div>
  );
}

function InferenceDetectionEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeInferenceDetection(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [passage, setPassage] = useState(initial.passage);
  const [questions, setQuestions] = useState<McqQuestion[]>(initial.questions.length ? initial.questions : [{ id: 1, text: "", options: { A: "", B: "", C: "", D: "" }, answer: "A" }]);
  const needsReview = !passage.trim() || questions.some((question) => !question.text.trim() || !question.answer || Object.values(question.options).some((option) => !option.trim()));

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">Instruction<input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <label className="text-sm font-medium">
        Passage
        <textarea
          rows={6}
          value={passage}
          onChange={(event) => setPassage(event.target.value)}
          placeholder="Enter the source passage text..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        />
      </label>
      <p className="text-xs text-[var(--br-text-muted)]">This passage is shown above every inference question in this activity.</p>
      {questions.map((question, index) => (
        <div key={String(question.id)} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Question {index + 1}</p>
            <button type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove question</button>
          </div>
          <div className="grid gap-3">
            <label className="text-sm">Question (e.g. "What can we infer about...?")<input value={question.text} onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, text: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
            <div className="grid gap-3 md:grid-cols-2">
              {(["A", "B", "C", "D"] as const).map((letter) => (
                <label key={letter} className="text-sm">Option {letter}<input value={question.options[letter]} onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, options: { ...item.options, [letter]: event.target.value } } : item))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
              ))}
            </div>
            <label className="text-sm">Correct answer<select value={question.answer} onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, answer: event.target.value } : item))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2">{["A", "B", "C", "D"].map((letter) => <option key={letter}>{letter}</option>)}</select></label>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setQuestions((current) => [...current, { id: Date.now(), text: "", options: { A: "", B: "", C: "", D: "" }, answer: "A" }])} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm">Add question</button>
        <SaveButton onClick={() => onSave({ prompt, passage, questions: questions.map((question, index) => ({ id: index + 1, text: question.text, options: question.options, answer: question.answer })) } as Json, needsReview)} />
      </div>
    </div>
  );
}

function HeadingsMatchingEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeHeadingsMatching(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [paragraphs, setParagraphs] = useState<{ id: string; text: string }[]>(
    initial.paragraphs.length ? initial.paragraphs : [{ id: "A", text: "" }]
  );
  const [headings, setHeadings] = useState<{ id: string; text: string }[]>(
    initial.headings.length ? initial.headings : [{ id: "1", text: "" }]
  );
  const [correctAnswer, setCorrectAnswer] = useState<Record<string, string>>(initial.correctAnswer);

  const needsReview = paragraphs.some((p) => !p.text.trim()) || headings.some((h) => !h.text.trim()) || paragraphs.some((p) => !correctAnswer[p.id]);

  function updateParagraph(index: number, text: string) {
    setParagraphs((current) => current.map((p, i) => (i === index ? { ...p, text } : p)));
  }

  function updateHeading(index: number, text: string) {
    setHeadings((current) => current.map((h, i) => (i === index ? { ...h, text } : h)));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction / Prompt
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Paragraphs Panel */}
        <div className="space-y-3 rounded-md border border-[var(--br-border)] p-4">
          <p className="font-bold text-sm text-slate-700">Paragraphs</p>
          {paragraphs.map((p, index) => (
            <div key={p.id} className="space-y-1 rounded border border-[var(--br-border)] p-2 bg-surface-muted/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-600">Paragraph {p.id}</span>
                <button
                  type="button"
                  onClick={() => {
                    setParagraphs((current) => current.filter((_, i) => i !== index));
                    const nextCorrect = { ...correctAnswer };
                    delete nextCorrect[p.id];
                    setCorrectAnswer(nextCorrect);
                  }}
                  className="text-xs text-coral"
                >
                  Remove
                </button>
              </div>
              <textarea
                rows={3}
                value={p.text}
                onChange={(e) => updateParagraph(index, e.target.value)}
                placeholder="Enter paragraph text..."
                className="w-full rounded border border-[var(--br-border)] p-2 text-xs"
              />
              <div className="flex items-center gap-2 mt-1">
                <label className="text-xs text-[var(--br-text-muted)]">Correct Heading:</label>
                <select
                  value={correctAnswer[p.id] ?? ""}
                  onChange={(e) => setCorrectAnswer((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  className="rounded border px-2 py-0.5 text-xs font-semibold"
                >
                  <option value="">-- Select Heading --</option>
                  {headings.map((h) => (
                    <option key={h.id} value={h.id}>Heading {h.id}</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setParagraphs((current) => [...current, { id: String.fromCharCode(65 + current.length), text: "" }])}
            className="w-full rounded border border-dashed border-[var(--br-border)] py-1.5 text-xs font-semibold text-slate-600 hover:bg-surface-muted"
          >
            + Add Paragraph
          </button>
        </div>

        {/* Headings Panel */}
        <div className="space-y-3 rounded-md border border-[var(--br-border)] p-4">
          <p className="font-bold text-sm text-slate-700">Headings (inc. distractors)</p>
          {headings.map((h, index) => (
            <div key={h.id} className="space-y-1 rounded border border-[var(--br-border)] p-2 bg-surface-muted/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-600">Heading {h.id}</span>
                <button
                  type="button"
                  onClick={() => {
                    setHeadings((current) => current.filter((_, i) => i !== index));
                    // Clean up incorrect answer links
                    const nextCorrect = { ...correctAnswer };
                    Object.entries(nextCorrect).forEach(([pId, hId]) => {
                      if (hId === h.id) delete nextCorrect[pId];
                    });
                    setCorrectAnswer(nextCorrect);
                  }}
                  className="text-xs text-coral"
                >
                  Remove
                </button>
              </div>
              <input
                value={h.text}
                onChange={(e) => updateHeading(index, e.target.value)}
                placeholder="Enter heading text..."
                className="w-full rounded border border-[var(--br-border)] p-2 text-xs"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setHeadings((current) => [...current, { id: String(current.length + 1), text: "" }])}
            className="w-full rounded border border-dashed border-[var(--br-border)] py-1.5 text-xs font-semibold text-slate-600 hover:bg-surface-muted"
          >
            + Add Heading Option
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <SaveButton onClick={() => onSave({
          prompt,
          paragraphs,
          headings,
          correct_answer: correctAnswer
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function SkimChallengeEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeSkimChallenge(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [passage, setPassage] = useState(initial.passage);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(initial.timeLimitSeconds);
  const [allowPassageToggle, setAllowPassageToggle] = useState(initial.allowPassageToggle);
  const [questionTimeLimitSeconds, setQuestionTimeLimitSeconds] = useState(initial.questionTimeLimitSeconds);
  const [questions, setQuestions] = useState<McqQuestion[]>(
    initial.questions.length ? initial.questions : [{ id: 1, text: "", options: { A: "", B: "", C: "", D: "" }, answer: "A" }]
  );

  const needsReview = !passage.trim() || questions.some((q) => !q.text.trim() || !q.answer || Object.values(q.options).some((opt) => !opt.trim()));

  function updateQuestion(index: number, patch: Partial<McqQuestion>) {
    setQuestions((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction / Prompt
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <label className="text-sm font-medium">
        Passage to Skim
        <textarea
          rows={6}
          value={passage}
          onChange={(event) => setPassage(event.target.value)}
          placeholder="Enter the source passage text..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Reading Time Limit (seconds)
          <input
            type="number"
            min={5}
            value={timeLimitSeconds}
            onChange={(event) => setTimeLimitSeconds(Math.max(5, Number(event.target.value) || 45))}
            className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
          />
        </label>

        <label className="text-sm font-medium">
          Questions Time Limit (seconds, 0 for untimed)
          <input
            type="number"
            min={0}
            value={questionTimeLimitSeconds}
            onChange={(event) => setQuestionTimeLimitSeconds(Math.max(0, Number(event.target.value) || 0))}
            className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
          />
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
        <input
          type="checkbox"
          checked={allowPassageToggle}
          onChange={(e) => setAllowPassageToggle(e.target.checked)}
          className="size-4 rounded accent-[var(--br-chart-primary)]"
        />
        Allow learners to re-view passage ("Show/Hide Passage") while answering questions
      </label>

      <div className="space-y-4">
        <p className="font-bold text-sm text-slate-700">Comprehension Questions</p>
        {questions.map((question, index) => (
          <div key={String(question.id)} className="rounded-md border border-[var(--br-border)] p-4 space-y-3 bg-surface">
            <div className="flex items-center justify-between gap-3">
              <p className="font-medium text-xs">Question {index + 1}</p>
              <button
                type="button"
                onClick={() => setQuestions((current) => current.filter((_, i) => i !== index))}
                className="text-xs text-coral"
              >
                Remove
              </button>
            </div>
            <label className="text-xs">
              Question text
              <input
                value={question.text}
                onChange={(e) => updateQuestion(index, { text: e.target.value })}
                className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-1.5 text-xs"
              />
            </label>
            <div className="grid gap-2 md:grid-cols-2">
              {(["A", "B", "C", "D"] as const).map((letter) => (
                <label key={letter} className="text-xs">
                  Option {letter}
                  <input
                    value={question.options[letter]}
                    onChange={(e) => updateQuestion(index, { options: { ...question.options, [letter]: e.target.value } })}
                    className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-1.5 text-xs"
                  />
                </label>
              ))}
            </div>
            <label className="text-xs">
              Correct Answer
              <select
                value={question.answer}
                onChange={(e) => updateQuestion(index, { answer: e.target.value })}
                className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-1.5 text-xs"
              >
                {["A", "B", "C", "D"].map((letter) => (
                  <option key={letter} value={letter}>{letter}</option>
                ))}
              </select>
            </label>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setQuestions((current) => [...current, { id: Date.now(), text: "", options: { A: "", B: "", C: "", D: "" }, answer: "A" }])}
          className="w-full rounded border border-dashed border-[var(--br-border)] py-2 text-xs font-semibold text-slate-600 hover:bg-surface-muted"
        >
          + Add Question
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <SaveButton onClick={() => {
          const ansKey: Record<string, string> = {};
          questions.forEach((q, idx) => {
            ansKey[q.id || String(idx + 1)] = q.answer;
          });
          onSave({
            prompt,
            passage,
            time_limit_seconds: timeLimitSeconds,
            allow_passage_toggle: allowPassageToggle,
            question_time_limit_seconds: questionTimeLimitSeconds,
            questions: questions.map((q, idx) => ({
              id: q.id || String(idx + 1),
              question_text: q.text,
              options: q.options
            })),
            correct_answer: ansKey
          } as Json, needsReview);
        }} />
      </div>
    </div>
  );
}

function ParaphraseIdEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeParaphraseId(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [passage, setPassage] = useState(initial.passage);
  const [choices, setChoices] = useState<Record<string, string>>(initial.choices);
  const [correctAnswer, setCorrectAnswer] = useState(initial.correctAnswer);

  const needsReview = !passage.trim() || !correctAnswer || Object.values(choices).some((val) => !val.trim());

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction / Prompt
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <label className="text-sm font-medium">
        Passage to Paraphrase
        <textarea
          rows={5}
          value={passage}
          onChange={(event) => setPassage(event.target.value)}
          placeholder="Enter the source sentence or paragraph to paraphrase..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        />
      </label>

      <div className="grid gap-3 rounded-md border border-[var(--br-border)] p-4">
        <p className="font-bold text-sm text-slate-700">Paraphrase Options</p>
        {(["A", "B", "C", "D"] as const).map((letter) => (
          <label key={letter} className="text-xs">
            Option {letter}
            <input
              value={choices[letter]}
              onChange={(e) => setChoices((prev) => ({ ...prev, [letter]: e.target.value }))}
              className="mt-1 w-full rounded border border-[var(--br-border)] px-2 py-1.5 text-xs"
            />
          </label>
        ))}

        <label className="text-sm mt-2">
          Correct Paraphrase Option
          <select
            value={correctAnswer}
            onChange={(e) => setCorrectAnswer(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
          >
            {["A", "B", "C", "D"].map((letter) => (
              <option key={letter} value={letter}>{letter}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-3">
        <SaveButton onClick={() => onSave({
          prompt,
          passage,
          choices,
          correct_answer: correctAnswer
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function GapFillEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeGap(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [showClues, setShowClues] = useState(initial.showClues);
  const [clues, setClues] = useState(initial.clues.join("\n"));
  const [items, setItems] = useState<GapItem[]>(initial.items.length ? initial.items : [{ level: "sentence", sentence: "", answers: [""] }]);
  const needsReview = items.some((item) => !item.sentence.trim() || item.answers.some((answer) => !answer.trim()));

  function updateSentence(index: number, sentence: string) {
    setItems((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const count = blankCount(sentence);
      return {
        ...item,
        sentence,
        answers: Array.from({ length: count }, (_, answerIndex) => item.answers[answerIndex] ?? "")
      };
    }));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">Instruction<input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <div className="rounded-xl border border-[var(--br-action)]/20 bg-[var(--br-action)]/5 p-3">
        <label className="flex items-start gap-2 text-sm font-semibold"><input type="checkbox" checked={showClues} onChange={(event) => setShowClues(event.target.checked)} className="mt-0.5 size-4 accent-[var(--br-action)]" /><span>Show clues above the questions<span className="mt-0.5 block text-xs font-normal leading-5 text-[var(--br-text-muted)]">Learners will see compact CTA-bordered clue boxes before the exercise.</span></span></label>
        {showClues ? <label className="mt-3 block text-sm">Clue items <span className="font-normal text-[var(--br-text-muted)]">(one per line; keep within two rows)</span><textarea value={clues} onChange={(event) => setClues(event.target.value)} rows={3} placeholder="although\nhowever\nfor example" className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface px-3 py-2" /></label> : null}
      </div>
      {items.map((item, index) => (
        <div key={index} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">{item.level === "paragraph" ? "Paragraph" : "Sentence"} {index + 1}</p>
            <button type="button" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove</button>
          </div>
          <label className="text-sm">
            Level
            <select
              value={item.level}
              onChange={(event) => setItems((current) => current.map((row, itemIndex) => itemIndex === index ? { ...row, level: event.target.value === "paragraph" ? "paragraph" : "sentence" } : row))}
              className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
            >
              <option value="sentence">Sentence (one short line)</option>
              <option value="paragraph">Paragraph (longer passage)</option>
            </select>
          </label>
          <label className="mt-3 block text-sm">
            {item.level === "paragraph" ? "Paragraph" : "Sentence"}
            {item.level === "paragraph" ? (
              <textarea
                rows={5}
                value={item.sentence}
                onChange={(event) => updateSentence(index, event.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
                placeholder="She said she ___ tired, but she ___ stay up to finish her homework."
              />
            ) : (
              <input
                value={item.sentence}
                onChange={(event) => updateSentence(index, event.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
                placeholder="She said she ___ tired."
              />
            )}
            <span className="mt-1 block text-xs text-[var(--br-text-muted)]">
              Type <code className="rounded bg-black/5 px-1 py-0.5 font-mono">___</code> (three underscores) anywhere you want a blank. Each one becomes its own answer field below.
            </span>
          </label>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {item.answers.map((answer, answerIndex) => (
              <label key={answerIndex} className="text-sm">Answer {answerIndex + 1}<input value={answer} onChange={(event) => setItems((current) => current.map((row, itemIndex) => itemIndex === index ? { ...row, answers: row.answers.map((value, valueIndex) => valueIndex === answerIndex ? event.target.value : value) } : row))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
            ))}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setItems((current) => [...current, { level: "sentence", sentence: "", answers: [""] }])} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm">Add sentence</button>
        <SaveButton onClick={() => onSave({ prompt, show_clues: showClues, clues: clues.split("\n").map((item) => item.trim()).filter(Boolean), items: items.map((item) => ({ level: item.level, sentence: item.sentence, answer: item.answers.length === 1 ? item.answers[0] : item.answers })) } as Json, needsReview)} />
      </div>
    </div>
  );
}

function TrueFalseEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeTrueFalse(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [items, setItems] = useState<TrueFalseItem[]>(initial.items.length ? initial.items : [{ statement: "", answer: true }]);
  const needsReview = items.some((item) => !item.statement.trim());

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">Instruction<input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      {items.map((item, index) => (
        <div key={index} className="grid gap-3 rounded-md border border-[var(--br-border)] p-4 md:grid-cols-[1fr_160px_auto] md:items-end">
          <label className="text-sm">Statement<input value={item.statement} onChange={(event) => setItems((current) => current.map((row, itemIndex) => itemIndex === index ? { ...row, statement: event.target.value } : row))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="text-sm">Answer<select value={String(item.answer)} onChange={(event) => setItems((current) => current.map((row, itemIndex) => itemIndex === index ? { ...row, answer: event.target.value === "true" } : row))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"><option value="true">True</option><option value="false">False</option></select></label>
          <button type="button" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral md:pb-2">Remove</button>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setItems((current) => [...current, { statement: "", answer: true }])} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm">Add statement</button>
        <SaveButton onClick={() => onSave({ prompt, items } as Json, needsReview)} />
      </div>
    </div>
  );
}

function MatchingEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeMatching(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [aItems, setAItems] = useState(initial.aItems.length ? initial.aItems : [""]);
  const [bItems, setBItems] = useState(initial.bItems.length ? initial.bItems : [""]);
  const [pairs, setPairs] = useState<Record<string, string>>(initial.pairs);
  const [shuffle, setShuffle] = useState(initial.shuffle);
  const letters = bItems.map((_, index) => String.fromCharCode(65 + index));
  const needsReview = aItems.some((item) => !item.trim()) || bItems.some((item) => !item.trim()) || aItems.some((_, index) => !pairs[String(index + 1)]);

  function updateA(index: number, value: string) {
    setAItems((current) => current.map((item, itemIndex) => itemIndex === index ? value : item));
  }
  function updateB(index: number, value: string) {
    setBItems((current) => current.map((item, itemIndex) => itemIndex === index ? value : item));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">Instruction<input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={shuffle} onChange={(event) => setShuffle(event.target.checked)} /> Shuffle Column B for every new learner attempt</label>
      <p className="-mt-2 text-xs text-[var(--br-text-muted)]">Letters remain the answer key; only the display order changes, so matching is never obvious.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-[var(--br-border)] p-3"><p className="mb-3 text-sm font-semibold">Column A</p><div className="grid gap-2">{aItems.map((item, index) => <div key={index} className="grid grid-cols-[28px_minmax(0,1fr)_112px_auto] items-center gap-2"><span className="text-sm font-semibold text-[var(--br-text-muted)]">{index + 1}.</span><input value={item} onChange={(event) => updateA(index, event.target.value)} placeholder="Item" className="min-w-0 rounded-md border border-[var(--br-border)] px-2 py-2 text-sm"/><select value={pairs[String(index + 1)] ?? ""} onChange={(event) => setPairs((current) => ({ ...current, [String(index + 1)]: event.target.value }))} className="rounded-md border border-[var(--br-border)] px-2 py-2 text-sm"><option value="">Answer</option>{letters.map((letter) => <option key={letter} value={letter}>{letter}</option>)}</select><button type="button" onClick={() => { setAItems((current) => current.filter((_, itemIndex) => itemIndex !== index)); setPairs((current) => { const next: Record<string,string> = {}; Object.entries(current).forEach(([key, value]) => { const number = Number(key); if (number < index + 1) next[key] = value; if (number > index + 1) next[String(number - 1)] = value; }); return next; }); }} className="text-xs text-coral">Remove</button></div>)}</div><button type="button" onClick={() => setAItems((current) => [...current, ""])} className="mt-3 rounded-md border border-[var(--br-border)] px-3 py-2 text-sm">Add Column A item</button></section>
        <section className="rounded-lg border border-[var(--br-border)] p-3"><p className="mb-3 text-sm font-semibold">Column B</p><div className="grid gap-2">{bItems.map((item, index) => <div key={index} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2"><span className="text-sm font-semibold text-[var(--br-text-muted)]">{String.fromCharCode(65 + index)}.</span><input value={item} onChange={(event) => updateB(index, event.target.value)} placeholder="Match" className="min-w-0 rounded-md border border-[var(--br-border)] px-2 py-2 text-sm"/><button type="button" onClick={() => setBItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-xs text-coral">Remove</button></div>)}</div><button type="button" onClick={() => setBItems((current) => [...current, ""])} className="mt-3 rounded-md border border-[var(--br-border)] px-3 py-2 text-sm">Add Column B item</button></section>
      </div>
      <SaveButton onClick={() => onSave({ prompt, shuffle_options: shuffle, questions: [{ id: "1", question_number: 1, question_type: "MATCHING", question_text: prompt, options: { a_items: aItems.map((item) => item.trim()), b_items: bItems.map((item) => item.trim()), shuffle_options: shuffle }, correct_answer: aItems.map((_, index) => ({ a: index + 1, b: pairs[String(index + 1)] ?? "" })) }] } as Json, needsReview)} />
    </div>
  );
}

function ErrorCorrectionEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeErrorCorrection(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [items, setItems] = useState<ErrorCorrectionItem[]>(
    initial.items.length ? initial.items : [{ mode: "rewrite", text: "", errorSpan: "", correction: "", note: "" }]
  );
  const needsReview = items.some((item) => {
    if (!item.text.trim() || !item.correction.trim()) return true;
    if (item.mode === "spot_and_fix" && !item.errorSpan.trim()) return true;
    return false;
  });

  function updateItem(index: number, patch: Partial<ErrorCorrectionItem>) {
    setItems((current) => current.map((row, itemIndex) => (itemIndex === index ? { ...row, ...patch } : row)));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>
      {items.map((item, index) => (
        <div key={index} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Sentence {index + 1}</p>
            <button type="button" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove</button>
          </div>
          <label className="text-sm">
            Mode
            <select
              value={item.mode}
              onChange={(event) => updateItem(index, { mode: event.target.value === "spot_and_fix" ? "spot_and_fix" : "rewrite" })}
              className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
            >
              <option value="rewrite">Rewrite whole sentence</option>
              <option value="spot_and_fix">Click error, then type fix</option>
            </select>
          </label>
          <label className="mt-3 block text-sm">
            Sentence with the mistake
            <input
              value={item.text}
              onChange={(event) => updateItem(index, { text: event.target.value })}
              className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
              placeholder="She don't like coffee."
            />
          </label>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {item.mode === "spot_and_fix" ? (
              <label className="text-sm">
                Exact wrong word/phrase
                <input
                  value={item.errorSpan}
                  onChange={(event) => updateItem(index, { errorSpan: event.target.value })}
                  className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
                  placeholder="don't"
                />
              </label>
            ) : null}
            <label className="text-sm">
              {item.mode === "spot_and_fix" ? "Correction for that word/phrase" : "Full corrected sentence"}
              <input
                value={item.correction}
                onChange={(event) => updateItem(index, { correction: event.target.value })}
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
                placeholder={item.mode === "spot_and_fix" ? "doesn't" : "She doesn't like coffee."}
              />
            </label>
          </div>
          <label className="mt-3 block text-sm">
            Note for learners (optional)
            <input
              value={item.note}
              onChange={(event) => updateItem(index, { note: event.target.value })}
              className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
              placeholder="subject-verb agreement"
            />
          </label>
          {item.mode === "spot_and_fix" && item.text && item.errorSpan && !item.text.includes(item.errorSpan) ? (
            <p className="mt-2 text-xs text-amber-700">
              The exact wrong word/phrase doesn&apos;t appear in the sentence above — the learner won&apos;t be able to click it.
            </p>
          ) : null}
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setItems((current) => [...current, { mode: "rewrite", text: "", errorSpan: "", correction: "", note: "" }])}
          className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm"
        >
          Add sentence
        </button>
        <SaveButton onClick={() => onSave({
          prompt,
          items: items.map((item) => ({
            mode: item.mode,
            text: item.text,
            error_span: item.errorSpan,
            correction: item.correction,
            note: item.note || null
          }))
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function ReorderingEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeReordering(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [blocks, setBlocks] = useState<ReorderBlock[]>(initial.blocks);

  function blockLines(block: ReorderBlock) {
    return block.itemsText.split("\n").map((line) => line.trim()).filter(Boolean);
  }
  function updateBlock(index: number, patch: Partial<ReorderBlock>) {
    setBlocks((current) => current.map((block, blockIndex) => (blockIndex === index ? { ...block, ...patch } : block)));
  }
  const needsReview = blocks.length === 0 || blocks.some((block) => blockLines(block).length < 2);

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Overall instruction
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>
      {blocks.map((block, index) => {
        const lines = blockLines(block);
        return (
          <div key={index} className="rounded-md border border-[var(--br-border)] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-medium">Question {index + 1}</p>
              {blocks.length > 1 ? (
                <button type="button" onClick={() => setBlocks((current) => current.filter((_, blockIndex) => blockIndex !== index))} className="text-sm text-coral">Remove</button>
              ) : null}
            </div>
            <label className="text-sm">
              Level
              <select value={block.level} onChange={(event) => updateBlock(index, { level: event.target.value === "word" ? "word" : "sentence" })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2">
                <option value="sentence">Sentence / step order (reorder whole lines)</option>
                <option value="word">Word order (reorder words into one sentence)</option>
              </select>
            </label>
            <label className="mt-3 block text-sm">
              Question instruction (optional, shown above this question)
              <input
                value={block.questionText}
                onChange={(event) => updateBlock(index, { questionText: event.target.value })}
                placeholder="Leave blank to use the overall instruction"
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
              />
            </label>
            <label className="mt-3 block text-sm">
              {block.level === "word" ? "Words, one per line, in the CORRECT order" : "Items, one per line, in the CORRECT order"}
              <textarea
                rows={6}
                value={block.itemsText}
                onChange={(event) => updateBlock(index, { itemsText: event.target.value })}
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 font-mono text-sm"
                placeholder={block.level === "word" ? "She\nalways\ndrinks\ncoffee\nin the morning" : "First, boil the water.\nThen, add the pasta.\nFinally, drain it."}
              />
              <span className="mt-1 block text-xs text-[var(--br-text-muted)]">
                Type them in the right order — learners will see them scrambled and have to put them back in this order. The answer key is generated automatically from this order.
              </span>
            </label>
            {lines.length < 2 ? (
              <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">
                Add at least 2 items for this question to make sense.
              </p>
            ) : null}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setBlocks((current) => [...current, { level: "sentence", questionText: "", itemsText: "" }])}
          className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm"
        >
          Add question
        </button>
        <SaveButton onClick={() => {
          const questions = blocks.map((block) => {
            const items = blockLines(block).map((text, index) => ({ id: String(index + 1), text }));
            return {
              level: block.level,
              question_text: block.questionText || null,
              items,
              correct_order: items.map((item) => item.id)
            };
          });
          onSave({ prompt, questions } as Json, needsReview);
        }} />
      </div>
    </div>
  );
}

function MultipleSelectEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeMultipleSelect(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [questions, setQuestions] = useState<MultipleSelectQuestion[]>(
    initial.questions.length ? initial.questions : [{ id: 1, text: "", options: { A: "", B: "", C: "", D: "" }, answers: ["A"] }]
  );
  const needsReview = questions.some((question) => !question.text.trim() || question.answers.length === 0 || Object.values(question.options).some((option) => !option.trim()));

  function toggleAnswer(index: number, letter: "A" | "B" | "C" | "D") {
    setQuestions((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item;
      const answers = item.answers.includes(letter) ? item.answers.filter((a) => a !== letter) : [...item.answers, letter].sort();
      return { ...item, answers };
    }));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>
      {questions.map((question, index) => (
        <div key={String(question.id)} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Question {index + 1}</p>
            <button type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove question</button>
          </div>
          <div className="grid gap-3">
            <label className="text-sm">
              Question
              <input
                value={question.text}
                onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, text: event.target.value } : item))}
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
              />
            </label>
            <p className="text-sm font-medium">Options — check the box for each correct answer</p>
            <div className="grid gap-2 md:grid-cols-2">
              {(["A", "B", "C", "D"] as const).map((letter) => (
                <div key={letter} className="flex items-center gap-2 rounded-md border border-[var(--br-border)] px-3 py-2">
                  <input
                    type="checkbox"
                    checked={question.answers.includes(letter)}
                    onChange={() => toggleAnswer(index, letter)}
                  />
                  <strong className="text-sm">{letter}.</strong>
                  <input
                    value={question.options[letter]}
                    onChange={(event) => setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, options: { ...item.options, [letter]: event.target.value } } : item))}
                    placeholder={`Option ${letter}`}
                    className="flex-1 rounded-md border-0 bg-transparent text-sm outline-none"
                  />
                </div>
              ))}
            </div>
            {question.answers.length === 0 ? (
              <p className="text-xs text-amber-700">Check at least one correct answer.</p>
            ) : null}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setQuestions((current) => [...current, { id: Date.now(), text: "", options: { A: "", B: "", C: "", D: "" }, answers: ["A"] }])}
          className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm"
        >
          Add question
        </button>
        <SaveButton onClick={() => onSave({
          prompt,
          questions: questions.map((question, index) => ({
            id: index + 1,
            text: question.text,
            options: question.options,
            answers: question.answers
          }))
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function ShortAnswerEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeShortAnswer(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [allowSelfGraded, setAllowSelfGraded] = useState(initial.allowSelfGraded);
  const [allowAiFeedback, setAllowAiFeedback] = useState(initial.allowAiFeedback);
  const [allowTeacherReview, setAllowTeacherReview] = useState(initial.allowTeacherReview);
  const [questions, setQuestions] = useState<ShortAnswerQuestion[]>(
    initial.questions.length ? initial.questions : [{ id: 1, text: "", sampleAnswer: "", minWords: null, requiredWordsText: "", showRequiredWords: true }]
  );
  const needsReview = questions.some((question) => !question.text.trim());

  function updateQuestion(index: number, patch: Partial<ShortAnswerQuestion>) {
    setQuestions((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <div className="rounded-2xl border border-[var(--br-chart-primary)]/20 bg-[var(--br-chart-primary)]/5 p-4 space-y-2">
        <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Evaluation Options Allowed for Learner</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={allowAiFeedback}
              onChange={(e) => setAllowAiFeedback(e.target.checked)}
              className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)] focus:ring-[var(--br-chart-primary)]"
            />
            AI Instant Feedback
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={allowSelfGraded}
              onChange={(e) => setAllowSelfGraded(e.target.checked)}
              className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)] focus:ring-[var(--br-chart-primary)]"
            />
            Model Answer / Self Check
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={allowTeacherReview}
              onChange={(e) => setAllowTeacherReview(e.target.checked)}
              className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)] focus:ring-[var(--br-chart-primary)]"
            />
            Teacher Review Queue
          </label>
        </div>
        <p className="text-xs text-[var(--br-text-muted)]">Uses API quota when a learner picks AI Instant Feedback.</p>
      </div>

      {questions.map((question, index) => (
        <div key={String(question.id)} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Question {index + 1}</p>
            <button type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove question</button>
          </div>
          <div className="grid gap-3">
            <label className="text-sm">
              Question
              <input value={question.text} onChange={(event) => updateQuestion(index, { text: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
            </label>
            <label className="text-sm">
              Model / sample answer (shown to learners after they submit, for self-checking)
              <textarea
                rows={3}
                value={question.sampleAnswer}
                onChange={(event) => updateQuestion(index, { sampleAnswer: event.target.value })}
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
              />
            </label>
            <p className="text-xs text-[var(--br-text-muted)]">
              This activity is self-checked, not auto-graded — learners write a free response, then compare it to your sample answer and mark themselves.
            </p>
            <label className="text-sm">
              Minimum word count (optional)
              <input
                type="number"
                min={0}
                value={question.minWords ?? ""}
                onChange={(event) => updateQuestion(index, { minWords: event.target.value === "" ? null : Math.max(0, Number(event.target.value)) })}
                placeholder="Leave blank for no minimum"
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
              />
            </label>
            <label className="text-sm">
              Required words (optional, comma-separated — learners must use all of these)
              <input
                value={question.requiredWordsText}
                onChange={(event) => updateQuestion(index, { requiredWordsText: event.target.value })}
                placeholder="e.g. because, however, therefore"
                className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={question.showRequiredWords}
                onChange={(event) => updateQuestion(index, { showRequiredWords: event.target.checked })}
              />
              Show required words to learners while they write
            </label>
            <p className="-mt-1 text-xs text-[var(--br-text-muted)]">When off, required words still count toward correctness but aren&rsquo;t revealed as a hint.</p>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setQuestions((current) => [...current, { id: Date.now(), text: "", sampleAnswer: "", minWords: null, requiredWordsText: "", showRequiredWords: true }])}
          className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm"
        >
          Add question
        </button>
        <SaveButton onClick={() => onSave({
          prompt,
          allow_self_graded: allowSelfGraded,
          allow_ai_feedback: allowAiFeedback,
          allow_teacher_review: allowTeacherReview,
          questions: questions.map((question, index) => ({
            id: index + 1,
            text: question.text,
            sample_answer: question.sampleAnswer,
            min_words: question.minWords,
            required_words: question.requiredWordsText.split(",").map((w) => w.trim()).filter(Boolean),
            show_required_words: question.showRequiredWords
          }))
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function OralResponseEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeOralResponse(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [allowSelfGraded, setAllowSelfGraded] = useState(initial.allowSelfGraded);
  const [allowAiFeedback, setAllowAiFeedback] = useState(initial.allowAiFeedback);
  const [allowTeacherReview, setAllowTeacherReview] = useState(initial.allowTeacherReview);
  const [questions, setQuestions] = useState<OralResponseQuestion[]>(initial.questions.length ? initial.questions : [{
    id: 1,
    text: "",
    instruction: "",
    modelAnswer: "",
    targetPhrasesText: "",
    maxSeconds: 60
  }]);
  const needsReview = questions.some((question) => !question.text.trim());

  function updateQuestion(index: number, patch: Partial<OralResponseQuestion>) {
    setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" placeholder="Speak about the topic in your own words." />
      </label>
      <div className="rounded-2xl border border-[var(--br-chart-primary)]/20 bg-[var(--br-chart-primary)]/5 p-4">
        <p className="mb-2 text-xs font-black uppercase tracking-wider text-[var(--br-chart-primary)]">Evaluation options</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={allowSelfGraded} onChange={(event) => setAllowSelfGraded(event.target.checked)} /> Self check</label>
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={allowAiFeedback} onChange={(event) => setAllowAiFeedback(event.target.checked)} /> AI feedback</label>
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={allowTeacherReview} onChange={(event) => setAllowTeacherReview(event.target.checked)} /> Teacher review</label>
        </div>
      </div>
      {questions.map((question, index) => (
        <div key={String(question.id)} className="rounded-md border border-[var(--br-border)] p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="font-medium">Speaking prompt {index + 1}</p>
            {questions.length > 1 ? <button type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-coral">Remove prompt</button> : null}
          </div>
          <div className="grid gap-3">
            <label className="text-sm">Question / prompt<input value={question.text} onChange={(event) => updateQuestion(index, { text: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
            <label className="text-sm">Instructions for the learner <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><textarea rows={3} value={question.instruction} onChange={(event) => updateQuestion(index, { instruction: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-[var(--br-brand-soft)]/25 px-3 py-2 text-sm text-ink outline-none focus:border-[var(--br-brand)]" placeholder="Add helpful instructions for this speaking prompt." /><span className="mt-1 block text-xs text-[var(--br-text-muted)]">Learners will see this directly below the question.</span></label>
            <label className="text-sm">Model answer<textarea rows={3} value={question.modelAnswer} onChange={(event) => updateQuestion(index, { modelAnswer: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" placeholder="A natural example learners can compare with after submitting." /></label>
            <label className="text-sm">Target phrases (one per line)<textarea rows={3} value={question.targetPhrasesText} onChange={(event) => updateQuestion(index, { targetPhrasesText: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" placeholder={"In my opinion...\nI have been..."} /></label>
            <label className="text-sm">Speaking time limit (seconds)<input type="number" min={5} max={600} value={question.maxSeconds} onChange={(event) => updateQuestion(index, { maxSeconds: Math.max(5, Number(event.target.value) || 60) })} className="mt-1 w-32 rounded-md border border-[var(--br-border)] px-3 py-2" /></label>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => setQuestions((current) => [...current, { id: Date.now(), text: "", instruction: "", modelAnswer: "", targetPhrasesText: "", maxSeconds: 60 }])} className="rounded-md border border-[var(--br-border)] px-4 py-2 text-sm">Add speaking prompt</button>
        <SaveButton onClick={() => onSave({
          prompt,
          allow_self_graded: allowSelfGraded,
          allow_ai_feedback: allowAiFeedback,
          allow_teacher_review: allowTeacherReview,
          questions: questions.map((question, index) => ({
            id: index + 1,
            text: question.text,
            instruction: question.instruction,
            model_answer: question.modelAnswer,
            target_phrases: question.targetPhrasesText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
            max_seconds: question.maxSeconds,
            allow_self_graded: allowSelfGraded,
            allow_ai_feedback: allowAiFeedback,
            allow_teacher_review: allowTeacherReview
          }))
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function SummarizationEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeSummarization(activity.activity_data), [activity.activity_data]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [passage, setPassage] = useState(initial.passage);
  const [maxWords, setMaxWords] = useState<number>(initial.maxWords);
  const [sampleAnswer, setSampleAnswer] = useState(initial.sampleAnswer);
  
  const needsReview = !prompt.trim() || !passage.trim() || !sampleAnswer.trim();

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction / Prompt
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <label className="text-sm font-medium">
        Passage to Summarize
        <textarea
          rows={6}
          value={passage}
          onChange={(event) => setPassage(event.target.value)}
          placeholder="Enter the source passage text..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        />
      </label>

      <label className="text-sm font-medium">
        Maximum word count (optional)
        <input
          type="number"
          min={1}
          value={maxWords || ""}
          onChange={(event) => setMaxWords(event.target.value === "" ? 0 : Math.max(1, Number(event.target.value)))}
          placeholder="e.g. 30"
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2"
        />
      </label>

      <label className="text-sm font-medium">
        Model / sample summary (shown to learners after they submit, for self-checking)
        <textarea
          rows={3}
          value={sampleAnswer}
          onChange={(event) => setSampleAnswer(event.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        />
      </label>
      <p className="text-xs text-[var(--br-text-muted)]">
        This activity is self-checked — learners write a summary, then compare it to your sample and self-evaluate.
      </p>

      <div className="flex flex-wrap gap-3">
        <SaveButton onClick={() => onSave({
          prompt,
          passage,
          max_words: maxWords || null,
          sample_answer: sampleAnswer
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function DragDropEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizeDragDrop(activity.activity_data, activity.activity_type), [activity.activity_data, activity.activity_type]);
  const [prompt, setPrompt] = useState(initial.prompt);
  const [targets, setTargets] = useState<string[]>(initial.targets);
  const [items, setItems] = useState<DragDropItem[]>(initial.items);
  const needsReview = targets.some((t) => !t.trim()) || items.some((item) => !item.text.trim() || !item.target.trim());

  function renameTarget(index: number, newName: string) {
    const oldName = targets[index];
    setTargets((current) => current.map((t, i) => (i === index ? newName : t)));
    setItems((current) => current.map((item) => (item.target === oldName ? { ...item, target: newName } : item)));
  }
  function removeTarget(index: number) {
    const removed = targets[index];
    setTargets((current) => current.filter((_, i) => i !== index));
    setItems((current) => current.map((item) => (item.target === removed ? { ...item, target: "" } : item)));
  }
  function updateItem(index: number, patch: Partial<DragDropItem>) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <div className="rounded-md border border-[var(--br-border)] p-4">
        <p className="mb-3 font-medium">Target boxes (where items get dropped)</p>
        <div className="grid gap-2">
          {targets.map((target, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                value={target}
                onChange={(event) => renameTarget(index, event.target.value)}
                placeholder={`Target ${index + 1}`}
                className="flex-1 rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
              />
              {targets.length > 1 ? (
                <button type="button" onClick={() => removeTarget(index)} className="text-sm text-coral">Remove</button>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTargets((current) => [...current, ""])}
          className="mt-3 rounded-md border border-[var(--br-border)] px-3 py-1.5 text-sm"
        >
          Add target box
        </button>
      </div>

      <div className="rounded-md border border-[var(--br-border)] p-4">
        <p className="mb-3 font-medium">Items (learners drag each one into its correct target)</p>
        <div className="grid gap-2">
          {items.map((item, index) => (
            <div key={item.id} className="flex flex-wrap items-center gap-2">
              <input
                value={item.text}
                onChange={(event) => updateItem(index, { text: event.target.value })}
                placeholder="Item text"
                className="flex-1 rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
              />
              <select
                value={item.target}
                onChange={(event) => updateItem(index, { target: event.target.value })}
                className="rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
              >
                <option value="">Choose target...</option>
                {targets.map((target, i) => (
                  <option key={i} value={target}>{target || `Target ${i + 1}`}</option>
                ))}
              </select>
              {items.length > 1 ? (
                <button type="button" onClick={() => setItems((current) => current.filter((_, i) => i !== index))} className="text-sm text-coral">Remove</button>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setItems((current) => [...current, { id: String(Date.now()), text: "", target: targets[0] ?? "" }])}
          className="mt-3 rounded-md border border-[var(--br-border)] px-3 py-1.5 text-sm"
        >
          Add item
        </button>
      </div>

      {needsReview ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Fill in every target box and make sure each item has text and a chosen target.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <SaveButton onClick={() => onSave({
          prompt,
          targets,
          items: items.map((item, index) => ({ id: String(index + 1), text: item.text, target: item.target }))
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

const PRONUNCIATION_COLORS = ["var(--br-achievement)", "var(--br-success)", "var(--br-info)", "#f472b6", "#a78bfa", "#fb7185"];

function PronunciationEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = useMemo(() => normalizePronunciation(activity.activity_data), [activity.activity_data]);
  const voiceSettings = useVoiceGenerationPreferences({ provider: "auto", languageCode: "en-US", voiceName: "Aoede", style: "Natural", pace: "Natural", locked: false });
  const [prompt, setPrompt] = useState(initial.prompt);
  const [level, setLevel] = useState<"word" | "sentence">(initial.level);
  const [maxAttempts, setMaxAttempts] = useState(initial.maxAttempts);
  const [quotaMode, setQuotaMode] = useState(initial.quotaMode);
  const [firstDayAttempts, setFirstDayAttempts] = useState(initial.firstDayAttempts);
  const [dailyAttempts, setDailyAttempts] = useState(initial.dailyAttempts);
  const [maxRecordingSeconds, setMaxRecordingSeconds] = useState(initial.maxRecordingSeconds);
  const [passage, setPassage] = useState(initial.passage);
  const [audioUrl, setAudioUrl] = useState(initial.audioUrl);
  const [targets, setTargets] = useState<PronunciationTargetItem[]>(initial.targets);
  const needsReview = targets.some((target) => !target.text.trim()) || (level !== "word" && !passage.trim());
  const passageMissingTargets = level !== "word" && targets.some((target) => target.text && !passage.toLowerCase().includes(target.text.toLowerCase()));
  const passageSegments = targets.length > 0 && passage
    ? passage.split(new RegExp(`(${targets.map((target) => target.text.replace(/[.*+?^${}()|[\\]\\]/g, "\\\\$&")).filter(Boolean).join("|")})`, "i")).filter(Boolean)
    : [passage];

  function updateTarget(index: number, patch: Partial<PronunciationTargetItem>) {
    setTargets((current) => current.map((target, i) => (i === index ? { ...target, ...patch } : target)));
  }

  return (
    <div className="grid gap-4">
      <div className="rounded-[20px] border border-indigo-200/80 bg-gradient-to-br from-indigo-50 via-white to-orange-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-black uppercase tracking-[0.16em] text-indigo-600">Pronunciation activity</p><p className="mt-1 text-sm text-[var(--br-text-muted)]">Create targeted pronunciation practice with instant word and sound feedback.</p></div><span className="rounded-full bg-indigo-100 px-3 py-1.5 text-xs font-black text-indigo-800">Azure Speech feedback</span></div>
        <div className="mt-5 grid grid-cols-2 gap-2 text-center text-[11px] font-black text-[var(--br-text-muted)] sm:grid-cols-4"><span className="rounded-xl bg-indigo-600 px-2 py-2 text-white">1&nbsp; Content</span><span className="rounded-xl border border-[var(--br-border)] bg-white px-2 py-2">2&nbsp; Targets</span><span className="rounded-xl border border-[var(--br-border)] bg-white px-2 py-2">3&nbsp; Feedback</span><span className="rounded-xl border border-[var(--br-border)] bg-white px-2 py-2">4&nbsp; Preview</span></div>
      </div>
      <label className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm font-medium shadow-sm sm:p-5">
        <span className="font-black text-[var(--br-dark-card)]">1. Content · Instruction</span>
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-2 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5" />
      </label>
      <label className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm font-medium shadow-sm sm:p-5">
        <span className="font-black text-[var(--br-dark-card)]">Practice level</span>
        <select
          value={level}
          onChange={(event) => setLevel(event.target.value === "sentence" ? "sentence" : "word")}
          className="mt-2 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5"
        >
          <option value="word">Word list (each word recorded and scored separately)</option>
          <option value="sentence">Sentence text (one or more sentences in one recording)</option>
        </select>
      </label>
      <label className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm font-medium shadow-sm sm:p-5">
        <span className="font-black text-[var(--br-dark-card)]">Quota type</span>
        <select value={quotaMode} onChange={(event) => setQuotaMode(event.target.value === "until_mastered" ? "until_mastered" : "fixed")} className="mt-2 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5">
          <option value="fixed">Fixed number of attempts</option>
          <option value="until_mastered">Until mastered (daily checks until the score is 90 or above)</option>
        </select>
      </label>
      {quotaMode === "until_mastered" ? (
        <div className="grid gap-3 rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm font-medium shadow-sm sm:grid-cols-2 sm:p-5">
          <label><span className="font-black text-[var(--br-dark-card)]">Checks on the first day</span><input type="number" min={1} max={100} value={firstDayAttempts} onChange={(event) => setFirstDayAttempts(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} className="mt-2 block w-32 rounded-xl border border-[var(--br-border)] px-3 py-2.5" /></label>
          <label><span className="font-black text-[var(--br-dark-card)]">Checks on each later day</span><input type="number" min={1} max={100} value={dailyAttempts} onChange={(event) => setDailyAttempts(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} className="mt-2 block w-32 rounded-xl border border-[var(--br-border)] px-3 py-2.5" /></label>
          <p className="text-xs text-[var(--br-text-muted)] sm:col-span-2">Applies per {level === "word" ? "word" : "recording"} and per learner. Unused checks do not carry over. A mastered item is never checked again.</p>
        </div>
      ) : (
      <label className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm font-medium shadow-sm sm:p-5">
        <span className="font-black text-[var(--br-dark-card)]">Attempts allowed per {level === "word" ? "word" : "recording"}</span>
        <input
          type="number"
          min={1}
          value={maxAttempts}
          onChange={(event) => setMaxAttempts(Math.max(1, Number(event.target.value) || 1))}
          className="mt-2 w-32 rounded-xl border border-[var(--br-border)] px-3 py-2.5"
        />
      </label>
      )}
      {level === "word" ? <p className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm font-semibold text-indigo-900">Each word recording stops automatically after 5 seconds.</p> : (
        <label className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm font-medium shadow-sm sm:p-5">
          <span className="flex items-center justify-between gap-3 font-black text-[var(--br-dark-card)]"><span>Recording time limit</span><span>{maxRecordingSeconds} seconds</span></span>
          <input type="range" min={5} max={30} step={1} value={maxRecordingSeconds} onChange={(event) => setMaxRecordingSeconds(Number(event.target.value))} aria-label="Maximum recording time in seconds" className="mt-3 w-full accent-[var(--br-brand)]" />
          <span className="mt-1 block text-xs text-[var(--br-text-muted)]">The microphone stops at this limit. Maximum 30 seconds.</span>
        </label>
      )}
      {level !== "word" ? (
        <div className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 text-sm shadow-sm sm:p-5"><span className="font-black text-[var(--br-dark-card)]">1. Content · Sentence text</span><textarea
            rows={3}
            value={passage}
            onChange={(event) => setPassage(event.target.value)}
            className="mt-2 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5"
            placeholder="Enter one or more sentences for learners to practise."
          />
          <span className="mt-1 block text-xs text-[var(--br-text-muted)]">
            The target words below must appear exactly as spelled here — they&apos;ll be highlighted automatically.
          </span>
          <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3"><p className="text-[10px] font-black uppercase tracking-wider text-indigo-700">Target color preview</p><p className="mt-2 text-base font-black leading-8 text-[var(--br-dark-card)]">{passageSegments.map((segment, index) => { const target = targets.find((item) => item.text.toLowerCase() === segment.toLowerCase()); return target ? <span key={index} className="mx-0.5 rounded-md border-b-4 px-1" style={{ color: target.color, borderColor: target.color, backgroundColor: "color-mix(in srgb, currentColor 10%, white)" }}>{segment}</span> : <span key={index}>{segment}</span>; })}</p></div>
          <div className="mt-4 grid gap-2">
            <p className="text-xs font-black text-[var(--br-dark-card)]">Reference audio (optional)</p>
            <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input type="url" value={audioUrl} onChange={(event) => setAudioUrl(event.target.value)} placeholder="Paste an audio URL" className="w-full min-w-0 rounded-xl border border-[var(--br-border)] px-3 py-2.5 text-sm font-semibold" />
              <FlashcardAudioGenerator lessonId={activity.lesson_id} word={passage} entityLabel="Sentence reference" buttonLabel="Generate audio" settings={voiceSettings} onSaved={setAudioUrl} />
            </div>
            <span className="text-[11px] font-medium text-[var(--br-text-muted)]">Generate the complete sentence text, or paste an existing audio link. Learners can play it before recording.</span>
          </div>
          {audioUrl.trim() ? <audio controls preload="metadata" src={audioUrl.trim()} className="mt-3 w-full" /> : <p className="mt-3 rounded-xl border border-dashed border-[var(--br-border)] bg-slate-50 p-3 text-xs font-semibold text-[var(--br-text-muted)]">No reference audio added yet.</p>}
          </div>
      ) : null}
      <div className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-black text-[var(--br-dark-card)]">2. Targets</h3><p className="mt-1 text-xs text-[var(--br-text-muted)]">Choose the words that learners should focus on.</p></div><span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-black text-indigo-700">{targets.length} selected</span></div>
        {level === "word" ? <div className="mb-4"><SpeechPracticePromptPicker type="WORD" selected={targets.flatMap((target) => target.source_prompt_id && target.accent ? [{ source_prompt_id: target.source_prompt_id, title: target.text, text: target.text, audio_url: target.audio_url ?? "", accent: target.accent, cefr_level: target.cefr_level ?? null, target_sounds: target.target_sounds ?? [], tags: [], word_metadata: target.word_metadata }] : [])} onChange={(selected) => setTargets((current) => {
          const manual = current.filter((target) => !target.source_prompt_id && target.text.trim());
          const library = selected.map((item, index) => ({ id: `library-${item.source_prompt_id}-${item.accent}`, text: item.text, color: current.find((target) => target.source_prompt_id === item.source_prompt_id)?.color ?? PRONUNCIATION_COLORS[index % PRONUNCIATION_COLORS.length], audio_url: item.audio_url, source_prompt_id: item.source_prompt_id, accent: item.accent, cefr_level: item.cefr_level, target_sounds: item.target_sounds, word_metadata: item.word_metadata }));
          return [...library, ...manual];
        })} />
          <p className="mt-2 text-xs text-[var(--br-text-muted)]">Choose approved words to copy their reference audio and pronunciation details into this activity.</p>
        </div> : null}
        <p className="mb-3 text-xs font-black uppercase tracking-wider text-[var(--br-text-muted)]">
          {level === "word" ? "Words to pronounce" : "Words to check (highlighted in the text above)"}
        </p>
        <div className="grid gap-2">
          {targets.map((target, index) => (
            <div key={target.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--br-border)] bg-slate-50/70 p-2">
              <input
                value={target.text}
                disabled={!!target.source_prompt_id}
                onChange={(event) => updateTarget(index, { text: event.target.value })}
                placeholder={level === "word" ? "pronunciation" : "word or phrase from the text above"}
                className="w-full min-w-0 flex-1 rounded-xl border border-[var(--br-border)] bg-white px-3 py-2 text-sm font-semibold sm:min-w-48"
              />
              <div className="flex items-center gap-1">
                {PRONUNCIATION_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => updateTarget(index, { color })}
                    aria-label={`Use color ${color}`}
                    className="size-6 rounded-full border-2"
                    style={{ backgroundColor: color, borderColor: target.color === color ? "var(--br-text)" : "transparent" }}
                  />
                ))}
              </div>
              {target.source_prompt_id ? <span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700">Library · {target.accent === "en-GB" ? "UK" : "US"}</span> : null}{targets.length > 1 ? (
                <button type="button" onClick={() => setTargets((current) => current.filter((_, i) => i !== index))} className="text-sm text-coral">Remove</button>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTargets((current) => [...current, { id: String(Date.now()), text: "", color: PRONUNCIATION_COLORS[current.length % PRONUNCIATION_COLORS.length] }])}
          className="mt-3 rounded-full border border-[var(--br-border)] bg-white px-3 py-2 text-sm font-black"
        >
          Add word
        </button>
      </div>
      {passageMissingTargets ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          One or more target words don&apos;t appear in the text above exactly as spelled — they won&apos;t be highlighted or checked until the spelling matches.
        </p>
      ) : null}
      <div className="rounded-[20px] border border-[var(--br-border)] bg-white p-4 shadow-sm sm:p-5"><div className="mb-2 flex items-center justify-between gap-3"><div><h3 className="font-black text-[var(--br-dark-card)]">3. Automatic feedback</h3><p className="mt-1 text-xs text-[var(--br-text-muted)]">Azure assesses target words after each recording.</p></div><span className="text-xl text-emerald-600">✓</span></div><p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-[var(--br-text-muted)]">Learners see each target word’s score and phoneme details when Azure returns them. Each target word earns 1, 0.5, or 0 points based on its score.</p></div>
      <div className="grid gap-4 rounded-[20px] border border-indigo-200/80 bg-indigo-50/60 p-4 shadow-sm sm:grid-cols-[1fr_220px] sm:p-5"><div><h3 className="font-black text-[var(--br-dark-card)]">4. Preview</h3><p className="mt-1 text-xs leading-5 text-[var(--br-text-muted)]">Learners will see a guided recording flow, score summary, word states, and sound breakdown.</p><div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-indigo-700">Practice mode</span><span className="rounded-full bg-indigo-100 px-3 py-1.5 text-xs font-black text-indigo-800">Feedback preview</span></div></div><div className="rounded-2xl border border-white bg-white p-4 shadow-sm"><p className="text-sm font-black leading-7 text-[var(--br-dark-card)]">{level === "word" ? targets.map((target) => target.text).filter(Boolean).join(" · ") : passageSegments.map((segment, index) => { const target = targets.find((item) => item.text.toLowerCase() === segment.toLowerCase()); return target ? <span key={index} className="mx-0.5 rounded-md border-b-2 px-0.5" style={{ color: target.color, borderColor: target.color }}>{segment}</span> : <span key={index}>{segment}</span>; })}</p>{(level === "word" ? targets.some((target) => target.text.trim()) : passage.trim()) ? <p className="mt-3 text-[11px] font-bold text-indigo-600">Learner feedback appears after recording.</p> : <p className="mt-3 text-xs font-semibold text-[var(--br-text-muted)]">Add content and a target before previewing.</p>}</div></div>
      <p className="rounded-[16px] border border-[var(--br-border)] bg-surface-muted p-3 text-xs leading-5 text-[var(--br-text-muted)]">Learners record their voice and receive Azure Speech feedback at word, syllable, and phoneme level. Keep targets exactly as they appear in the passage so Azure can align the assessment correctly.</p>
      <div className="flex flex-wrap gap-3">
        <SaveButton onClick={() => onSave({
          prompt,
          level,
          max_attempts: maxAttempts,
          quota_mode: quotaMode,
          first_day_attempts: firstDayAttempts,
          daily_attempts: dailyAttempts,
          max_recording_seconds: maxRecordingSeconds,
          passage,
          audio_url: audioUrl.trim() || null,
          targets: targets.map((target) => ({ id: target.id, text: target.text, color: target.color, audio_url: target.audio_url ?? "", source_prompt_id: target.source_prompt_id, accent: target.accent, cefr_level: target.cefr_level, target_sounds: target.target_sounds, word_metadata: target.word_metadata }))
        } as Json, needsReview)} />
      </div>
    </div>
  );
}

function TongueTwisterPracticeEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [title, setTitle] = useState(String(data.title ?? "Tongue Twister Challenge"));
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the model, then try saying it aloud."));
  const [passage, setPassage] = useState(String(data.passage ?? ""));
  const [audioUrl, setAudioUrl] = useState(String(data.audio_url ?? ""));
  const [libraryItems, setLibraryItems] = useState<SpeechPromptSnapshot[]>(Array.isArray(data.library_items) ? data.library_items as SpeechPromptSnapshot[] : []);
  const needsReview = libraryItems.length ? false : !passage.trim() || !audioUrl.trim();
  return <div className="grid gap-4 rounded-2xl border border-[var(--br-brand)]/20 bg-gradient-to-br from-[var(--br-brand-soft)]/40 via-white to-[var(--br-success-soft)]/40 p-4 sm:p-5">
    <div><p className="text-xs font-black uppercase tracking-wide text-[var(--br-brand)]">Learner self-grade</p><p className="mt-1 text-sm text-[var(--br-text-muted)]">Learners listen to their recording and choose a score from 1 to 3. Their audio stays in the browser and is not uploaded.</p></div>
    <label className="text-sm font-bold">Activity title<input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5" /></label>
    <label className="text-sm font-bold">Instruction<input value={prompt} onChange={(event) => setPrompt(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5" /></label>
    <label className="text-sm font-bold">Tongue twister<textarea value={passage} onChange={(event) => { setPassage(event.target.value); setLibraryItems((items) => items.length ? [{ ...items[0], text: event.target.value }, ...items.slice(1)] : items); }} rows={3} className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5" /></label>
    <label className="text-sm font-bold">Model audio URL<input type="url" value={audioUrl} onChange={(event) => { setAudioUrl(event.target.value); setLibraryItems((items) => items.length ? [{ ...items[0], audio_url: event.target.value }, ...items.slice(1)] : items); }} placeholder="Paste or reuse the Learn audio URL" className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2.5" /></label>
    <SpeechPracticePromptPicker type="TONGUE_TWISTER" selected={libraryItems} onChange={(items) => { setLibraryItems(items); if (items[0]) { setPassage(items[0].text); setAudioUrl(items[0].audio_url); } }} />
    {audioUrl.trim() ? <audio controls preload="metadata" src={audioUrl.trim()} className="w-full" /> : null}
    <p className="rounded-xl bg-white/80 p-3 text-xs leading-5 text-[var(--br-text-muted)]">This estimates similarity between the two audio patterns. It does not identify phonemes or certify pronunciation accuracy. The activity is ready to publish when it has both text and model audio.</p>
    <SaveButton onClick={() => onSave({ title, prompt, level: "sentence", max_attempts: 3, max_recording_seconds: 30, passage: libraryItems[0]?.text ?? passage, audio_url: libraryItems[0]?.audio_url ?? audioUrl.trim(), library_items: libraryItems, score_mode: "self_grade_3", targets: libraryItems.length ? libraryItems.map((item, index) => ({ id: `library-${index + 1}`, text: item.text, audio_url: item.audio_url, color: "var(--br-achievement)" })) : [{ id: "twister", text: passage, color: "var(--br-achievement)" }] } as unknown as Json, needsReview)} />
  </div>;
}

type TableColumn = { id: string; label: string };
type TableCell = { value: string; blank: boolean; mode: "WRITE" | "SELECT"; answer: string; accepted_answers: string[]; options: string[] };
type TableRow = { id: string; label: string; cells: Record<string, TableCell> };

function normalizeTableCompletion(value: Json | null): { prompt: string; source_type: "NONE" | "IMAGE" | "AUDIO" | "VIDEO"; source_url: string; source_caption: string; columns: TableColumn[]; rows: TableRow[] } {
  const data = asRecord(value);
  const columns = (Array.isArray(data.columns) ? data.columns : []).map((item, index) => {
    const column = asRecord(item as Json);
    return { id: String(column.id || `column-${index + 1}`), label: String(column.label || `Column ${index + 1}`) };
  });
  const safeColumns = columns.length ? columns : [{ id: "item", label: "Item" }, { id: "detail", label: "Detail" }];
  const rows = (Array.isArray(data.rows) ? data.rows : []).map((item, index) => {
    const row = asRecord(item as Json);
    const rawCells = asRecord(row.cells as Json);
    const cells: Record<string, TableCell> = {};
    safeColumns.forEach((column) => {
      const cell = asRecord(rawCells[column.id] as Json);
      const accepted = Array.isArray(cell.accepted_answers) ? cell.accepted_answers.map(String).filter(Boolean) : [];
      const options = Array.isArray(cell.options) ? cell.options.map(String).filter(Boolean) : Array.isArray(cell.select_options) ? cell.select_options.map(String).filter(Boolean) : [];
      cells[column.id] = {
        value: String(cell.value ?? ""), blank: cell.blank === true, mode: String(cell.mode ?? cell.input_type ?? "").toUpperCase() === "SELECT" || String(cell.input_type ?? "").toUpperCase() === "DROPDOWN" ? "SELECT" : "WRITE",
        answer: String(cell.answer ?? cell.correct_answer ?? accepted[0] ?? options[0] ?? ""), accepted_answers: accepted, options,
      };
    });
    return { id: String(row.id || `row-${index + 1}`), label: String(row.label || `Row ${index + 1}`), cells };
  });
  return { prompt: String(data.prompt || "Complete the missing information in the table."), source_type: data.source_type === "IMAGE" || data.source_type === "AUDIO" || data.source_type === "VIDEO" ? data.source_type : "NONE", source_url: String(data.source_url || data.media_url || ""), source_caption: String(data.source_caption || ""), columns: safeColumns, rows: rows.length ? rows : [{ id: "row-1", label: "Row 1", cells: Object.fromEntries(safeColumns.map((column) => [column.id, { value: "", blank: false, mode: "WRITE", answer: "", accepted_answers: [], options: [] }])) } as TableRow] };
}

function TableCompletionEditor({ activity, onSave, lessonId }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void; lessonId: string }) {
  const initial = useMemo(() => normalizeTableCompletion(activity.activity_data), [activity.activity_data]);
  const [data, setData] = useState(initial);
  const update = (next: Partial<typeof data>) => setData((current) => ({ ...current, ...next }));
  const updateColumn = (columnId: string, label: string) => update({ columns: data.columns.map((column) => column.id === columnId ? { ...column, label } : column) });
  const updateRow = (rowId: string, patch: Partial<TableRow>) => update({ rows: data.rows.map((row) => row.id === rowId ? { ...row, ...patch } : row) });
  const updateCell = (rowId: string, columnId: string, patch: Partial<TableCell>) => update({ rows: data.rows.map((row) => row.id === rowId ? { ...row, cells: { ...row.cells, [columnId]: { ...row.cells[columnId], ...patch } } } : row) });
  const addColumn = () => { const id = `column-${Date.now()}`; update({ columns: [...data.columns, { id, label: "New column" }], rows: data.rows.map((row) => ({ ...row, cells: { ...row.cells, [id]: { value: "", blank: false, mode: "WRITE", answer: "", accepted_answers: [], options: [] } } })) }); };
  const addRow = () => update({ rows: [...data.rows, { id: `row-${Date.now()}`, label: "New row", cells: Object.fromEntries(data.columns.map((column) => [column.id, { value: "", blank: false, mode: "WRITE", answer: "", accepted_answers: [], options: [] }])) }] });
  const removeColumn = (columnId: string) => { if (data.columns.length <= 1) return; update({ columns: data.columns.filter((column) => column.id !== columnId), rows: data.rows.map((row) => { const cells = { ...row.cells }; delete cells[columnId]; return { ...row, cells }; }) }); };
  const removeRow = (rowId: string) => { if (data.rows.length <= 1) return; update({ rows: data.rows.filter((row) => row.id !== rowId) }); };
  const needsReview = !data.prompt.trim() || data.columns.some((column) => !column.label.trim()) || data.rows.length === 0 || data.rows.some((row) => !row.label.trim() || data.columns.some((column) => { const cell = row.cells[column.id]; return cell.blank && (!cell.answer.trim() || (cell.mode === "SELECT" && cell.options.length < 2)); }));
  const save = () => onSave({ prompt: data.prompt, source_type: data.source_type, source_url: data.source_url, source_caption: data.source_caption, columns: data.columns, rows: data.rows }, needsReview);
  return <div className="grid gap-4">
    <label className="text-sm font-semibold">Instruction<input value={data.prompt} onChange={(event) => update({ prompt: event.target.value })} className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2" /></label>
    <div className="rounded-2xl border border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-4"><div className="flex flex-wrap items-end gap-3"><label className="text-sm font-semibold">Learning source<select value={data.source_type} onChange={(event) => update({ source_type: event.target.value as typeof data.source_type })} className="mt-1 block rounded-xl border border-[var(--br-border)] bg-surface px-3 py-2"><option value="NONE">No source</option><option value="IMAGE">Image</option><option value="AUDIO">Audio</option><option value="VIDEO">Video</option></select></label><label className="min-w-[220px] flex-1 text-sm font-semibold">Caption (optional)<input value={data.source_caption} onChange={(event) => update({ source_caption: event.target.value })} className="mt-1 w-full rounded-xl border border-[var(--br-border)] bg-surface px-3 py-2" /></label></div>{data.source_type !== "NONE" ? <div className="mt-3"><MediaRecorderInput value={data.source_url} onChange={(source_url) => update({ source_url })} type={data.source_type.toLowerCase() as "audio" | "image" | "video"} label="Source media" lessonId={lessonId} /></div> : null}</div>
    <div className="rounded-2xl border border-[var(--br-border)] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-bold">Table structure</h4><p className="text-xs text-[var(--br-text-muted)]">Mark only the cells learners must complete. Use Write for free text or Select for a dropdown.</p></div><button type="button" onClick={addColumn} className="rounded-xl border border-[var(--br-border)] px-3 py-2 text-xs font-bold">+ Column</button></div><div className="mt-4 grid gap-3">{data.columns.map((column) => <div key={column.id} className="flex items-center gap-2"><input value={column.label} onChange={(event) => updateColumn(column.id, event.target.value)} className="min-w-0 flex-1 rounded-lg border border-[var(--br-border)] px-3 py-2 text-sm font-semibold" /><button type="button" onClick={() => removeColumn(column.id)} disabled={data.columns.length <= 1} className="rounded-lg px-2 py-2 text-xs text-[var(--br-text-muted)] disabled:opacity-30">Remove</button></div>)}</div></div>
    <div className="overflow-x-auto rounded-2xl border border-[var(--br-border)]"><div className="min-w-[720px] divide-y divide-[var(--br-border)]">{data.rows.map((row) => <div key={row.id} className="grid grid-cols-[150px_repeat(auto-fit,minmax(180px,1fr))] gap-3 p-3"><div><input value={row.label} onChange={(event) => updateRow(row.id, { label: event.target.value })} className="w-full rounded-lg border border-[var(--br-border)] px-2 py-2 text-sm font-bold" /><button type="button" onClick={() => removeRow(row.id)} disabled={data.rows.length <= 1} className="mt-1 text-xs text-[var(--br-text-muted)] disabled:opacity-30">Remove row</button></div>{data.columns.map((column) => { const cell = row.cells[column.id]; return <div key={column.id} className={`rounded-xl border p-3 ${cell.blank ? "border-[var(--br-chart-primary)]/40 bg-[var(--br-chart-primary)]/5" : "border-[var(--br-border)] bg-surface"}`}><p className="mb-2 truncate text-xs font-bold text-[var(--br-text-muted)]">{column.label}</p><input value={cell.value} onChange={(event) => updateCell(row.id, column.id, { value: event.target.value })} placeholder="Visible text" className="w-full rounded-lg border border-[var(--br-border)] px-2 py-2 text-sm" /><label className="mt-2 flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={cell.blank} onChange={(event) => updateCell(row.id, column.id, { blank: event.target.checked })} /> Learner completes this</label>{cell.blank ? <><select value={cell.mode} onChange={(event) => updateCell(row.id, column.id, { mode: event.target.value as TableCell["mode"] })} className="mt-2 w-full rounded-lg border border-[var(--br-border)] px-2 py-2 text-xs"><option value="WRITE">Write an answer</option><option value="SELECT">Choose from dropdown</option></select><input value={cell.answer} onChange={(event) => updateCell(row.id, column.id, { answer: event.target.value, accepted_answers: event.target.value.split("/").map((item) => item.trim()).filter(Boolean) })} placeholder="Correct answer(s), use / between alternatives" className="mt-2 w-full rounded-lg border border-[var(--br-border)] px-2 py-2 text-xs" />{cell.mode === "SELECT" ? <textarea value={cell.options.join("\n")} onChange={(event) => updateCell(row.id, column.id, { options: event.target.value.split("\n").map((item) => item.trim()).filter(Boolean) })} placeholder="Dropdown options, one per line" className="mt-2 min-h-16 w-full rounded-lg border border-[var(--br-border)] px-2 py-2 text-xs" /> : null}</> : null}</div>; })}</div>)}</div><button type="button" onClick={addRow} className="m-3 rounded-xl border border-[var(--br-border)] px-3 py-2 text-xs font-bold">+ Row</button></div>
    <div className="flex items-center justify-between gap-3"><p className={`text-xs font-semibold ${needsReview ? "text-amber-700" : "text-moss"}`}>{needsReview ? "Add a prompt, labels, and answers for every blank cell." : "Ready to save and preview."}</p><SaveButton onClick={save} /></div>
  </div>;
}

function DictationEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the audio and type what you hear."));
  const [audioUrl, setAudioUrl] = useState(String(data.audio_url ?? ""));
  const [correctAnswer, setCorrectAnswer] = useState(String(data.correct_answer ?? ""));
  const [hint, setHint] = useState(String(data.hint ?? ""));
  const [ignorePunctuation, setIgnorePunctuation] = useState(data.ignore_punctuation !== false);

  const needsReview = !correctAnswer.trim();

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction Prompt
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <MediaRecorderInput
        label="Audio Prompt (Record live voice, upload file, or paste URL)"
        value={audioUrl}
        onChange={setAudioUrl}
      />

      <label className="text-sm font-medium">
        Target Sentence / Phrase (Correct Transcript)
        <textarea
          rows={3}
          value={correctAnswer}
          onChange={(e) => setCorrectAnswer(e.target.value)}
          placeholder="e.g. She sells seashells by the seashore."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm font-medium"
        />
      </label>

      <label className="text-sm font-medium">
        Optional Hint for Learners
        <input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="e.g. Pay attention to tongue twister S sound." className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
        <input
          type="checkbox"
          checked={ignorePunctuation}
          onChange={(e) => setIgnorePunctuation(e.target.checked)}
          className="size-4 rounded accent-moss"
        />
        Ignore punctuation differences when scoring
      </label>

      <div className="flex flex-wrap gap-3">
        <SaveButton
          onClick={() =>
            onSave(
              {
                prompt,
                audio_url: audioUrl,
                correct_answer: correctAnswer,
                hint,
                ignore_punctuation: ignorePunctuation,
              } as Json,
              needsReview
            )
          }
        />
      </div>
    </div>
  );
}

function ListenSelectEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the audio clip and select the matching option."));
  const [audioUrl, setAudioUrl] = useState(String(data.audio_url ?? ""));
  const rawChoices = Array.isArray(data.choices) ? data.choices : [];
  const [choices, setChoices] = useState<Array<{ id: string; text: string; image_url: string }>>(
    rawChoices.length
      ? rawChoices.map((c, idx) => {
          const row = asRecord(c as Json);
          return {
            id: String(row.id ?? idx),
            text: String(row.text ?? row.label ?? ""),
            image_url: String(row.image_url ?? row.imageUrl ?? ""),
          };
        })
      : [
          { id: "0", text: "Option A", image_url: "" },
          { id: "1", text: "Option B", image_url: "" },
        ]
  );
  const [correctAnswer, setCorrectAnswer] = useState(String(data.correct_answer ?? "0"));

  const needsReview = choices.some((c) => !c.text.trim() && !c.image_url.trim());

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction Prompt
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <MediaRecorderInput
        label="Audio Prompt (Record, upload file, or paste URL)"
        value={audioUrl}
        onChange={setAudioUrl}
      />

      <div className="rounded-md border border-[var(--br-border)] p-4 space-y-3">
        <p className="font-semibold text-sm">Options / Choice Cards</p>
        {choices.map((choice, i) => (
          <div key={choice.id} className="rounded-lg border border-[var(--br-border)] p-3 space-y-2 bg-surface-muted/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-moss">Choice {i + 1}</span>
              {choices.length > 1 && (
                <button
                  type="button"
                  onClick={() => setChoices((curr) => curr.filter((_, idx) => idx !== i))}
                  className="text-xs text-coral"
                >
                  Remove
                </button>
              )}
            </div>
            <input
              value={choice.text}
              onChange={(e) => {
                const next = [...choices];
                next[i] = { ...choice, text: e.target.value };
                setChoices(next);
              }}
              placeholder="Choice text or phrase"
              className="w-full rounded-md border border-[var(--br-border)] px-3 py-1.5 text-sm"
            />
            <MediaRecorderInput
              type="image"
              label="Choice Image (optional)"
              value={choice.image_url}
              onChange={(url) => {
                const next = [...choices];
                next[i] = { ...choice, image_url: url };
                setChoices(next);
              }}
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() => setChoices((curr) => [...curr, { id: String(curr.length), text: "", image_url: "" }])}
          className="rounded-md border border-dashed border-[var(--br-border)] px-3 py-1.5 text-xs font-semibold text-[var(--br-text-muted)] hover:bg-black/5"
        >
          + Add Choice Card
        </button>
      </div>

      <label className="text-sm font-medium">
        Correct Choice
        <select
          value={correctAnswer}
          onChange={(e) => setCorrectAnswer(e.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        >
          {choices.map((choice, i) => (
            <option key={choice.id} value={choice.id}>
              Choice {i + 1}: {choice.text || `Card ${i + 1}`}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap gap-3">
        <SaveButton
          onClick={() =>
            onSave(
              {
                prompt,
                audio_url: audioUrl,
                choices,
                correct_answer: correctAnswer,
              } as Json,
              needsReview
            )
          }
        />
      </div>
    </div>
  );
}

export function ShadowingEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const voiceSettings = useVoiceGenerationPreferences({ provider: "auto", languageCode: "en-US", voiceName: "Aoede", style: "Natural", pace: "Natural", locked: false });
  const [heading, setHeading] = useState(String(data.title ?? "Listen. Say it. Compare."));
  const [description, setDescription] = useState(String(data.description ?? ""));
  type EditablePrompt = { id: string; text: string; audio_url: string; source_prompt_id?: string; accent?: "en-GB" | "en-US"; cefr_level?: string | null; category_id?: string | null; difficulty?: string | null; target_sounds?: string[]; tags?: string[] };
  const [manualPrompts, setManualPrompts] = useState<EditablePrompt[]>(() => {
    const savedPrompts = Array.isArray(data.prompts) ? data.prompts.map((item) => asRecord(item as Json)).map((item, index) => ({
      ...item,
      id: String(item.id ?? `sentence-${index + 1}`),
      text: String(item.text ?? ""),
      audio_url: String(item.audio_url ?? ""),
      source_prompt_id: item.source_prompt_id ? String(item.source_prompt_id) : undefined,
      accent: item.accent === "en-GB" || item.accent === "en-US" ? String(item.accent) as "en-GB" | "en-US" : undefined,
      cefr_level: item.cefr_level ? String(item.cefr_level) : null,
      category_id: item.category_id ? String(item.category_id) : null,
      difficulty: item.difficulty ? String(item.difficulty) : null,
      target_sounds: Array.isArray(item.target_sounds) ? item.target_sounds.map(String) : [],
      tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    })) : [];
    if (savedPrompts.length) return savedPrompts;
    const oldLibraryItems = Array.isArray(data.library_items) ? data.library_items.map((item) => asRecord(item as Json)).map((item, index) => ({
      id: `library-${String(item.source_prompt_id ?? index + 1)}-${index}`,
      text: String(item.text ?? ""), audio_url: String(item.audio_url ?? ""),
      source_prompt_id: item.source_prompt_id ? String(item.source_prompt_id) : undefined,
      accent: item.accent === "en-GB" || item.accent === "en-US" ? String(item.accent) as "en-GB" | "en-US" : undefined,
      cefr_level: item.cefr_level ? String(item.cefr_level) : null,
      category_id: item.category_id ? String(item.category_id) : null,
      difficulty: item.difficulty ? String(item.difficulty) : null,
      target_sounds: Array.isArray(item.target_sounds) ? item.target_sounds.map(String) : [],
      tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    })) : [];
    if (oldLibraryItems.length) return oldLibraryItems;
    const oldText = shadowingSentenceText(data);
    const oldAudio = String(data.audio_url ?? "");
    return oldText || oldAudio ? [{ id: "manual-1", text: oldText, audio_url: oldAudio }] : [];
  });
  const [expandedManualPromptId, setExpandedManualPromptId] = useState("");
  const [libraryChooserForId, setLibraryChooserForId] = useState("");
  const [maxAttempts, setMaxAttempts] = useState(Math.max(1, Math.min(100, Number(data.max_attempts ?? 3) || 3)));
  const [maxRecordingSeconds, setMaxRecordingSeconds] = useState(Math.max(1, Math.min(600, Number(data.max_recording_seconds ?? 15) || 15)));
  const needsReview = manualPrompts.length === 0 || manualPrompts.some((item) => !item.text.trim() || !item.audio_url.trim());

  function addManualPrompt() {
    const id = crypto.randomUUID();
    setManualPrompts((current) => [...current, { id, text: "", audio_url: "" }]);
    setExpandedManualPromptId(id);
    setLibraryChooserForId("");
  }
  function updateManualPrompt(id: string, patch: Partial<EditablePrompt>) {
    setManualPrompts((current) => current.map((item) => item.id === id ? { ...item, ...patch, ...((patch.text !== undefined || patch.audio_url !== undefined) ? { source_prompt_id: undefined } : {}) } : item));
  }
  function chooseLibraryPrompt(id: string, choice: SpeechPromptSnapshot) {
    setManualPrompts((current) => current.map((item) => item.id === id ? { ...item, text: choice.text, audio_url: choice.audio_url, source_prompt_id: choice.source_prompt_id, accent: choice.accent, cefr_level: choice.cefr_level, category_id: choice.category_id, difficulty: choice.difficulty, target_sounds: choice.target_sounds, tags: choice.tags } : item));
    setLibraryChooserForId("");
    setExpandedManualPromptId("");
  }
  function removeManualPrompt(id: string) {
    setManualPrompts((current) => current.filter((item) => item.id !== id));
    if (expandedManualPromptId === id) setExpandedManualPromptId("");
    if (libraryChooserForId === id) setLibraryChooserForId("");
  }
  function moveManualPrompt(id: string, direction: -1 | 1) {
    setManualPrompts((current) => {
      const index = current.findIndex((item) => item.id === id);
      const targetIndex = index + direction;
      if (index < 0 || targetIndex < 0 || targetIndex >= current.length) return current;
      const reordered = [...current];
      [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
      return reordered;
    });
  }
  const firstPrompt = manualPrompts[0];

  return (
    <div className="grid min-w-0 gap-3">
      <details className="group rounded-xl border border-[var(--br-border)] bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-bold text-[var(--br-dark-card)] [&::-webkit-details-marker]:hidden">
          <span>Learner-facing heading <span className="ml-1 font-normal text-[var(--br-text-muted)]">· optional</span></span>
          <ChevronDown size={16} className="shrink-0 text-[var(--br-text-muted)] transition group-open:rotate-180" />
        </summary>
        <div className="grid gap-3 border-t border-[var(--br-border)] p-3 sm:grid-cols-2">
          <label className="min-w-0 text-sm font-medium">Main heading<input value={heading} onChange={(event) => setHeading(event.target.value)} maxLength={100} className="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-[var(--br-border)] px-3 py-2" /></label>
          <label className="min-w-0 text-sm font-medium">Description <span className="font-normal text-[var(--br-text-muted)]">(optional)</span><input value={description} onChange={(event) => setDescription(event.target.value)} maxLength={240} placeholder="A short note for learners" className="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-[var(--br-border)] px-3 py-2" /></label>
        </div>
      </details>

      <div className="grid min-w-0 grid-cols-2 gap-2">
        <label className="min-w-0 text-xs font-bold text-[var(--br-text-muted)]">Recording time (seconds)<input type="number" min={1} max={600} step={1} value={maxRecordingSeconds} onChange={(event) => setMaxRecordingSeconds(Math.min(600, Math.max(1, Number(event.target.value) || 1)))} className="mt-1 block min-h-10 w-full min-w-0 rounded-xl border border-white/90 bg-white/80 px-3 text-sm font-semibold text-ink shadow-sm ring-1 ring-slate-900/[0.05] backdrop-blur-xl outline-none focus-visible:border-indigo-300 focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-indigo-300" /></label>
        <label className="min-w-0 text-xs font-bold text-[var(--br-text-muted)]">Attempts per learner<input type="number" min={1} max={100} value={maxAttempts} onChange={(event) => setMaxAttempts(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} className="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-[var(--br-border)] bg-white px-2.5 text-sm font-semibold text-ink" /></label>
      </div>
      <p className="-mt-1 text-[11px] text-[var(--br-text-muted)]">The recording stops at the selected time. Each submitted recording uses one attempt.</p>

      <div className="grid min-w-0 gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-extrabold text-[var(--br-dark-card)]">Your sentences</p><p className="text-xs text-[var(--br-text-muted)]">Each sentence gets its own Listen → Say it → Compare flow.</p></div><span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-800">{manualPrompts.length} {manualPrompts.length === 1 ? "sentence" : "sentences"}</span></div>
        {manualPrompts.length ? <ol className="grid min-w-0 gap-2">
          {manualPrompts.map((item, index) => {
            const expanded = expandedManualPromptId === item.id;
            const choosingFromLibrary = libraryChooserForId === item.id;
            const hasAudio = !!item.audio_url.trim();
            const showLibraryAction = choosingFromLibrary || (!item.text.trim() && !item.audio_url.trim() && !item.source_prompt_id);
            return <li key={item.id} className="min-w-0 overflow-hidden rounded-xl border border-[var(--br-border)] bg-white">
              <div className="flex min-w-0 items-center gap-2 p-2.5">
                <button type="button" aria-expanded={expanded} onClick={() => setExpandedManualPromptId(expanded ? "" : item.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-violet-50 text-xs font-extrabold text-violet-800">{index + 1}</span>
                  <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-[var(--br-dark-card)]">Sentence {index + 1}</span>{!choosingFromLibrary ? <span className="block truncate text-xs text-[var(--br-text-muted)]">{item.text.trim() || "Add a sentence and model audio"}</span> : null}</span>
                  <span title={hasAudio ? "Audio added" : "Audio missing"} aria-label={hasAudio ? "Audio added" : "Audio missing"}><Volume2 size={16} className={`shrink-0 ${hasAudio ? "text-emerald-600" : "text-slate-300"}`} /></span>
                  {item.source_prompt_id ? <span title="Chosen from the speech practice library" aria-label="From library" className="hidden shrink-0 rounded-full bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700 sm:inline">Library</span> : null}
                  <ChevronDown size={15} className={`shrink-0 text-[var(--br-text-muted)] transition ${expanded ? "rotate-180" : ""}`} />
                </button>
                {manualPrompts.length > 1 ? <div className="flex shrink-0 items-center"><button type="button" onClick={() => moveManualPrompt(item.id, -1)} disabled={index === 0} aria-label={`Move sentence ${index + 1} up`} className="grid size-7 place-items-center rounded text-[var(--br-text-muted)] hover:bg-slate-100 disabled:opacity-30"><ArrowUp size={14} /></button><button type="button" onClick={() => moveManualPrompt(item.id, 1)} disabled={index === manualPrompts.length - 1} aria-label={`Move sentence ${index + 1} down`} className="grid size-7 place-items-center rounded text-[var(--br-text-muted)] hover:bg-slate-100 disabled:opacity-30"><ArrowDown size={14} /></button></div> : null}
                <button type="button" onClick={() => removeManualPrompt(item.id)} aria-label={`Remove sentence ${index + 1}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--br-text-muted)] hover:bg-rose-50 hover:text-rose-700"><Trash2 size={15} /></button>
              </div>
              {expanded ? <div className="min-w-0 border-t border-[var(--br-border)] p-2.5"><div className="mb-2.5 flex min-w-0 items-center justify-between gap-2"><h3 className="text-sm font-black text-[var(--br-dark-card)]">Sentence {index + 1}</h3>{showLibraryAction ? <button type="button" aria-expanded={choosingFromLibrary} onClick={() => setLibraryChooserForId(choosingFromLibrary ? "" : item.id)} className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-violet-200 bg-white px-2 text-[11px] font-bold text-violet-800 hover:bg-violet-50 sm:gap-1.5 sm:px-2.5 sm:text-xs"><BookOpen size={14} className="shrink-0" /><span>{choosingFromLibrary ? "Add manually" : "Choose from library"}</span></button> : null}</div>{choosingFromLibrary ? <SpeechPracticePromptPicker type="SHADOWING" selected={[]} onChange={() => undefined} selectionMode="single" onChooseItem={(choice) => chooseLibraryPrompt(item.id, choice)} /> : <ShadowingSentenceEditor audioUrl={item.audio_url} targetText={item.text} promptNumber={index + 1} showHeading={false} lessonId={activity.lesson_id} voiceSettings={voiceSettings} onAudioUrlChange={(audio_url) => updateManualPrompt(item.id, { audio_url })} onTargetTextChange={(text) => updateManualPrompt(item.id, { text })} />}</div> : null}
            </li>;
          })}
        </ol> : <p className="rounded-xl border border-dashed border-[var(--br-border)] px-3 py-5 text-center text-sm text-[var(--br-text-muted)]">No sentences added yet.</p>}
        <button type="button" onClick={addManualPrompt} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-dashed border-violet-300 bg-violet-50/50 px-3 text-sm font-bold text-violet-800 transition hover:bg-violet-50"><Plus size={16} /> Add another sentence</button>
      </div>

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap gap-3 border-t border-[var(--br-border)] bg-white/95 px-1 py-2 backdrop-blur-sm">
        <SaveButton onClick={() => onSave({ title: heading.trim() || "Listen. Say it. Compare.", description: description.trim() || null, prompt: heading.trim() || "Listen. Say it. Compare.", shadowing_mode: "SENTENCE_AB", layered_flow: true, max_attempts: maxAttempts, max_recording_seconds: maxRecordingSeconds, audio_url: firstPrompt?.audio_url ?? "", target_text: firstPrompt?.text ?? "", accent: firstPrompt?.accent ?? String(data.accent ?? ""), cefr_level: firstPrompt?.cefr_level ?? String(data.cefr_level ?? ""), library_items: [], prompts: manualPrompts, correct_answer: firstPrompt?.text ?? "" } as unknown as Json, needsReview)} />
      </div>
    </div>
  );
}

function NoteTakingChallengeEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the clip, take notes in the scratchpad, and answer the questions."));
  const [mediaUrl, setMediaUrl] = useState(String(data.media_url ?? data.audio_url ?? ""));
  const [maxPlays, setMaxPlays] = useState<number>(Number(data.max_plays ?? 0));

  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
  const [questions, setQuestions] = useState<Array<{ id: string; text: string; options: string[]; answer: string }>>(
    rawQuestions.length
      ? rawQuestions.map((q, idx) => {
          const row = asRecord(q as Json);
          const opts = Array.isArray(row.options) ? row.options.map(String) : [];
          const correct = asRecord(data.correct_answer as Json);
          const id = String(row.id ?? idx + 1);
          return {
            id,
            text: String(row.text ?? row.question ?? ""),
            options: opts.length ? opts : ["Option A", "Option B"],
            answer: String(correct[id] ?? row.answer ?? ""),
          };
        })
      : [{ id: "1", text: "", options: ["Option A", "Option B"], answer: "" }]
  );

  const needsReview = questions.some((q) => !q.text.trim());

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction Prompt
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <MediaRecorderInput
        label="Main Lecture Audio or Video (Record, upload file, or URL)"
        value={mediaUrl}
        onChange={setMediaUrl}
      />

      <label className="text-sm font-medium">
        Media Play Limit (0 for unlimited plays)
        <input
          type="number"
          min={0}
          value={maxPlays}
          onChange={(e) => setMaxPlays(Math.max(0, Number(e.target.value) || 0))}
          placeholder="e.g. 2"
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm"
        />
        <span className="mt-1 block text-xs text-[var(--br-text-muted)]">
          Set how many times learners are allowed to press play on the audio/video during this challenge (0 = unlimited).
        </span>
      </label>

      <div className="rounded-md border border-[var(--br-border)] p-4 space-y-3">
        <p className="font-semibold text-sm">Comprehension Questions</p>
        {questions.map((q, i) => (
          <div key={q.id} className="rounded-lg border border-[var(--br-border)] p-3 space-y-3 bg-surface-muted/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-moss">Question {i + 1}</span>
              {questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setQuestions((curr) => curr.filter((_, idx) => idx !== i))}
                  className="text-xs text-coral"
                >
                  Remove Question
                </button>
              )}
            </div>
            <input
              value={q.text}
              onChange={(e) => {
                const next = [...questions];
                next[i] = { ...q, text: e.target.value };
                setQuestions(next);
              }}
              placeholder="Question text"
              className="w-full rounded-md border border-[var(--br-border)] px-3 py-1.5 text-sm font-medium bg-surface"
            />

            {/* Discrete Options Fields */}
            <div className="space-y-2 bg-surface p-3 rounded-lg border border-[var(--br-border)]">
              <label className="text-xs font-semibold text-[var(--br-text-muted)] block">Question Options:</label>
              {q.options.map((opt, optIdx) => (
                <div key={optIdx} className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[var(--br-text-muted)] w-4">{String.fromCharCode(65 + optIdx)}.</span>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const nextOpts = [...q.options];
                      nextOpts[optIdx] = e.target.value;
                      const next = [...questions];
                      next[i] = { ...q, options: nextOpts };
                      setQuestions(next);
                    }}
                    placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                    className="flex-1 rounded-md border border-[var(--br-border)] px-2.5 py-1 text-xs"
                  />
                  {q.options.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextOpts = q.options.filter((_, idx) => idx !== optIdx);
                        const next = [...questions];
                        next[i] = { ...q, options: nextOpts };
                        setQuestions(next);
                      }}
                      className="text-xs text-coral hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const nextOpts = [...q.options, ""];
                  const next = [...questions];
                  next[i] = { ...q, options: nextOpts };
                  setQuestions(next);
                }}
                className="rounded border border-dashed border-[var(--br-border)] px-2.5 py-1 text-[11px] font-semibold text-[var(--br-text-muted)] hover:bg-black/5 mt-1"
              >
                + Add Option
              </button>
            </div>

            <label className="text-xs font-semibold text-[var(--br-text-muted)] block">Correct Answer:</label>
            <input
              value={q.answer}
              onChange={(e) => {
                const next = [...questions];
                next[i] = { ...q, answer: e.target.value };
                setQuestions(next);
              }}
              placeholder="Correct answer text (must match one of the options above)"
              className="w-full rounded-md border border-[var(--br-border)] px-3 py-1.5 text-xs bg-surface"
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setQuestions((curr) => [
              ...curr,
              { id: String(curr.length + 1), text: "", options: ["Option A", "Option B"], answer: "" },
            ])
          }
          className="rounded-md border border-dashed border-[var(--br-border)] px-3 py-1.5 text-xs font-semibold text-[var(--br-text-muted)] hover:bg-black/5"
        >
          + Add Question
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <SaveButton
          onClick={() => {
            const correctAnswer: Record<string, string> = {};
            questions.forEach((q) => {
              correctAnswer[q.id] = q.answer;
            });
            onSave(
              {
                prompt,
                media_url: mediaUrl,
                audio_url: mediaUrl,
                max_plays: maxPlays,
                questions: questions.map((q) => ({ id: q.id, text: q.text, options: q.options })),
                correct_answer: correctAnswer,
              } as Json,
              needsReview
            );
          }}
        />
      </div>
    </div>
  );
}

function SoundDiscriminationEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Which word did you hear?"));
  const [chartConfig, setChartConfig] = useState<SoundDiscriminationChartConfig | null>(
    data.source === "ipa-chart" ? data as unknown as SoundDiscriminationChartConfig : null
  );

  return <div className="grid gap-3">
    <label className="text-sm font-medium">Question prompt<input value={prompt} onChange={event => setPrompt(event.target.value)} className="mt-1 w-full rounded-xl border border-[var(--br-border)] px-3 py-2" /></label>
    <IpaChartSoundDiscriminationPicker initialData={data} onChange={setChartConfig} />
    <SaveButton disabled={!chartConfig?.rounds.length} onClick={() => chartConfig && onSave({ prompt, ...chartConfig } as unknown as Json, false)} />
  </div>;
}

type StressAccent = "uk" | "us";
type StressPickerChartWord = { word_id: string; word: string; accent: StressAccent; ipa: string; sound_id: string; audio_url: string; syllables: Array<{ ipa: string; stress: string }> };
type StressPickerWordDraft = StressPickerChartWord & { id: string };
function StressPickerEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the word, then tap its strongest syllable."));
  const [items, setItems] = useState<StressPickerWordDraft[]>(() => {
    const saved = Array.isArray(data.words) ? data.words.map((value, index) => {
      const row = asRecord(value as Json);
      return { id: String(row.id ?? `word-${index + 1}`), word_id: String(row.word_id ?? ""), word: String(row.word ?? ""), accent: (row.accent === "us" ? "us" : "uk") as StressAccent, ipa: String(row.ipa ?? ""), sound_id: String(row.sound_id ?? ""), audio_url: String(row.audio_url ?? ""), syllables: Array.isArray(row.syllables) ? row.syllables as StressPickerChartWord["syllables"] : [] };
    }) : [];
    return saved.length ? saved : [{ id: "word-1", word_id: "", word: "", accent: "uk" as const, ipa: "", sound_id: "", audio_url: "", syllables: [] }];
  });
  const [available, setAvailable] = useState<StressPickerChartWord[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ipa-chart/stress-picker-words").then(response => response.ok ? response.json() : null).then(result => {
      if (!cancelled && Array.isArray(result?.words)) setAvailable(result.words as StressPickerChartWord[]);
    }).catch(() => undefined).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);
  const update = (index: number, patch: Partial<StressPickerWordDraft>) => setItems(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  const selectAccent = (index: number, accent: StressAccent) => {
    const row = items[index];
    const match = available.find(item => item.word_id === row.word_id && item.accent === accent);
    update(index, match ? { ...match, id: row.id } : { accent, word_id: "", word: "", ipa: "", sound_id: "", audio_url: "", syllables: [] });
  };
  const complete = items.length > 0 && items.every(item => Boolean(item.word_id && item.audio_url && item.syllables.length >= 2 && item.syllables.filter(syllable => syllable.stress === "primary").length === 1));
  return <div className="grid gap-4 rounded-2xl border border-[var(--br-border)] bg-[var(--br-surface)] p-3 sm:p-4">
    <label className="text-sm font-bold">Learner instruction<input value={prompt} onChange={event => setPrompt(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 py-2" /></label>
    <div className="grid gap-3">
      {items.map((item, index) => {
        const choices = available.filter(word => word.accent === item.accent);
        return <section key={item.id} className="grid gap-3 rounded-2xl border border-[var(--br-border)] bg-[var(--br-canvas-elevated)] p-3 sm:p-4">
          <header className="flex items-center justify-between gap-3"><h4 className="font-bold text-[var(--br-dark-card)]">Word {index + 1}</h4><button type="button" disabled={items.length <= 1} onClick={() => setItems(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove word ${index + 1}`} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--br-border)] bg-white px-2.5 text-xs font-bold text-[var(--br-text-muted)] disabled:opacity-40"><Trash2 size={14}/>Remove</button></header>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <label className="text-xs font-bold">IPA chart word<select value={item.word_id} disabled={loading || choices.length === 0} onChange={event => { const selected = choices.find(word => word.word_id === event.target.value); if (selected) update(index, { ...selected, id: item.id }); }} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm"> <option value="">{loading ? "Loading chart words…" : choices.length ? "Choose a chart word" : "No eligible words for this accent"}</option>{choices.map(word => <option key={word.word_id} value={word.word_id}>{word.word} · {word.syllables.length} syllables</option>)}</select></label>
            <div className="flex items-center gap-1 rounded-xl border border-[var(--br-border)] bg-white p-1" role="group" aria-label={`Accent for word ${index + 1}`}>{(["uk", "us"] as const).map(accent => <button key={accent} type="button" aria-pressed={item.accent === accent} onClick={() => selectAccent(index, accent)} style={item.accent === accent ? { backgroundColor: accent === "uk" ? "var(--br-chart-primary)" : "#f16a77", color: "white" } : undefined} className={`min-h-9 rounded-lg px-3 text-xs font-extrabold ${item.accent === accent ? "" : "text-[var(--br-text-muted)]"}`}>{accent === "uk" ? "British" : "American"}</button>)}</div>
          </div>
          {item.word ? <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3"><span className="text-lg font-black text-[var(--br-dark-card)]">{item.word}</span><span className="font-mono text-sm text-[var(--br-text-muted)]">/{item.ipa}/</span><span style={{ backgroundColor: item.accent === "uk" ? "var(--br-chart-primary)" : "#f16a77" }} className="rounded-full px-2.5 py-1 text-[10px] font-extrabold text-white">{item.accent === "uk" ? "British English" : "American English"}</span>{item.audio_url ? <audio controls preload="none" src={item.audio_url} aria-label={`Preview ${item.word} audio`} className="ml-auto h-9 max-w-full" /> : <span className="inline-flex items-center gap-1 text-xs text-rose-700"><Volume2 size={14}/>Audio unavailable</span>}</div> : null}
        </section>;
      })}
    </div>
    <button type="button" onClick={() => setItems(current => [...current, { id: crypto.randomUUID(), word_id: "", word: "", accent: "uk", ipa: "", sound_id: "", audio_url: "", syllables: [] }])} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--br-brand)] bg-[var(--br-brand)]/5 px-4 text-sm font-extrabold text-[var(--br-brand)]"><Plus size={16}/>Add another word</button>
    <SaveButton disabled={!complete} onClick={() => onSave({ title: "Stress Picker", prompt, words: items.map(item => ({ ...item, correct_answer: item.syllables.findIndex(syllable => syllable.stress === "primary") })) } as unknown as Json, false)} />
  </div>;
}

type AccentIdentifySourceWord = {
  word_id: string;
  word: string;
  uk: { ipa: string; sound_id: string; audio_url: string };
  us: { ipa: string; sound_id: string; audio_url: string };
};
type AccentIdentifyDraft = AccentIdentifySourceWord & { id: string; target_accent: "uk" | "us" };
function AccentIdentifierEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Which accent did you hear?"));
  const [items, setItems] = useState<AccentIdentifyDraft[]>(() => {
    const saved = Array.isArray(data.items) ? data.items.map((value, index) => {
      const row = asRecord(value as Json);
      const uk = asRecord(row.uk as Json);
      const us = asRecord(row.us as Json);
      return {
        id: String(row.id ?? `clip-${index + 1}`),
        word_id: String(row.word_id ?? ""),
        word: String(row.word ?? ""),
        target_accent: row.target_accent === "us" ? "us" as const : "uk" as const,
        uk: { ipa: String(uk.ipa ?? ""), sound_id: String(uk.sound_id ?? ""), audio_url: String(uk.audio_url ?? "") },
        us: { ipa: String(us.ipa ?? ""), sound_id: String(us.sound_id ?? ""), audio_url: String(us.audio_url ?? "") },
      };
    }) : [];
    return saved.length ? saved : [{ id: "clip-1", word_id: "", word: "", target_accent: "uk", uk: { ipa: "", sound_id: "", audio_url: "" }, us: { ipa: "", sound_id: "", audio_url: "" } }];
  });
  const [available, setAvailable] = useState<AccentIdentifySourceWord[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ipa-chart/accent-identify-words").then(response => response.ok ? response.json() : null).then(result => {
      if (!cancelled && Array.isArray(result?.words)) setAvailable(result.words as AccentIdentifySourceWord[]);
    }).catch(() => undefined).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);
  const complete = items.length > 0 && items.every(item => Boolean(item.word_id && item.uk.audio_url && item.us.audio_url));
  const update = (index: number, patch: Partial<AccentIdentifyDraft>) => setItems(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));
  return <div className="grid gap-4 rounded-2xl border border-[var(--br-border)] bg-white p-3 sm:p-4">
    <label className="text-sm font-bold text-[var(--br-dark-card)]">Learner question<input value={prompt} onChange={event => setPrompt(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 py-2 font-medium" /></label>
    <div className="grid gap-3">
      {items.map((item, index) => {
        const choices = available.filter(word => word.word_id === item.word_id || !items.some((selected, selectedIndex) => selectedIndex !== index && selected.word_id === word.word_id));
        const chosenWord = available.find(word => word.word_id === item.word_id);
        return <section key={item.id} className="grid gap-3 rounded-2xl border border-[var(--br-border)] bg-[#fbfbfe] p-3 sm:p-4">
          <header className="flex items-center justify-between gap-3">
            <h4 className="font-bold text-[var(--br-dark-card)]">Audio {index + 1}</h4>
            <button type="button" disabled={items.length <= 1} onClick={() => setItems(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove audio ${index + 1}`} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--br-border)] bg-white px-2.5 text-xs font-bold text-[var(--br-text-muted)] disabled:opacity-40"><Trash2 size={14}/>Remove</button>
          </header>
          <label className="text-xs font-bold text-[var(--br-text-muted)]">IPA chart word<select value={item.word_id} disabled={loading || choices.length === 0} onChange={event => { const selected = available.find(word => word.word_id === event.target.value); if (selected) update(index, { ...selected, id: item.id }); }} className="mt-1 min-h-11 w-full rounded-xl border border-[var(--br-border)] bg-white px-3 text-sm font-semibold text-[var(--br-dark-card)]">
            <option value="">{loading ? "Loading chart words…" : choices.length ? "Choose a word with an IPA difference and both recordings" : "No IPA-contrast words with approved recordings"}</option>
            {choices.map(word => <option key={word.word_id} value={word.word_id}>{word.word}</option>)}
          </select></label>
          {chosenWord ? <>
            <div className="grid gap-2 sm:grid-cols-2">
              {(["uk", "us"] as const).map(accent => <div key={accent} className="rounded-xl border border-[var(--br-border)] bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold" style={{ color: accent === "uk" ? "var(--br-chart-primary)" : "#f16a77" }}>{accent === "uk" ? "British English" : "American English"}</span>
                  <button type="button" aria-pressed={item.target_accent === accent} onClick={() => update(index, { target_accent: accent })} style={item.target_accent === accent ? { backgroundColor: accent === "uk" ? "var(--br-chart-primary)" : "#f16a77", color: "white" } : undefined} className={`min-h-8 rounded-lg px-3 text-xs font-extrabold ${item.target_accent === accent ? "" : "border border-[var(--br-border)] text-[var(--br-text-muted)]"}`}>{item.target_accent === accent ? "Use this clip" : "Select clip"}</button>
                </div>
                <p className="mt-2 font-mono text-sm text-[var(--br-text-muted)]">/{chosenWord[accent].ipa}/</p>
                <audio controls preload="none" src={chosenWord[accent].audio_url} aria-label={`Preview ${chosenWord.word} in ${accent === "uk" ? "British" : "American"} English`} className="mt-2 h-9 w-full" />
              </div>)}
            </div>
            <p className="text-xs leading-5 text-[var(--br-text-muted)]">Learners hear one recording and choose its accent. The word and IPA stay hidden from them.</p>
          </> : null}
        </section>;
      })}
    </div>
    <button type="button" onClick={() => setItems(current => [...current, { id: crypto.randomUUID(), word_id: "", word: "", target_accent: "uk", uk: { ipa: "", sound_id: "", audio_url: "" }, us: { ipa: "", sound_id: "", audio_url: "" } }])} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--br-brand)] bg-white px-4 text-sm font-extrabold text-[var(--br-brand)]"><Plus size={16}/>Add another word</button>
    <SaveButton disabled={!complete} onClick={() => onSave({ title: "Accent Identifier", prompt, items: items.map(item => ({ ...item, correct_answer: item.target_accent })) } as unknown as Json, false)} />
  </div>;
}

function ListenGapFillEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const data = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(data.prompt ?? "Listen to the audio and fill in the missing blanks in the transcript."));
  const [audioUrl, setAudioUrl] = useState(String(data.audio_url ?? data.media_url ?? ""));
  const [transcript, setTranscript] = useState(String(data.transcript ?? data.sentence ?? "I have been working at this ___ for two years."));

  const rawAnswers = data.answers ?? data.correct_answer ?? ["company"];
  const initialAnswers = Array.isArray(rawAnswers) ? rawAnswers.map(String) : [String(rawAnswers)];
  const [answers, setAnswers] = useState<string[]>(initialAnswers);

  const needsReview = !audioUrl.trim() || !transcript.trim() || answers.some((a) => !a.trim());

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Instruction Prompt
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>

      <MediaRecorderInput
        label="Audio or Video Clip (Record live, upload file, or paste URL)"
        value={audioUrl}
        onChange={setAudioUrl}
      />

      <label className="text-sm font-medium">
        Full Transcript Text with Blanks (Use ___ or [blank] for missing words)
        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="e.g. Yesterday I went to the ___ to buy some ___."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2 text-sm font-mono"
        />
        <span className="mt-1 block text-xs text-[var(--br-text-muted)]">
          Tip: Place triple underscores (___) wherever you want learners to fill in a missing word.
        </span>
      </label>

      <div className="rounded-md border border-[var(--br-border)] p-4 space-y-3 bg-surface-muted/50">
        <p className="font-semibold text-sm">Target Answers for Blanks (in order of appearance)</p>
        {answers.map((ans, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="text-xs font-bold text-moss w-16">Blank ({idx + 1}):</span>
            <input
              type="text"
              value={ans}
              onChange={(e) => {
                const next = [...answers];
                next[idx] = e.target.value;
                setAnswers(next);
              }}
              placeholder={`Correct word for blank ${idx + 1}`}
              className="flex-1 rounded-md border border-[var(--br-border)] px-3 py-1.5 text-sm bg-surface"
            />
            {answers.length > 1 && (
              <button
                type="button"
                onClick={() => setAnswers((curr) => curr.filter((_, i) => i !== idx))}
                className="text-xs text-coral hover:underline"
              >
                Remove
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setAnswers((curr) => [...curr, ""])}
          className="rounded border border-dashed border-[var(--br-border)] px-2.5 py-1 text-xs font-semibold text-[var(--br-text-muted)] hover:bg-black/5"
        >
          + Add Answer Blank
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <SaveButton
          onClick={() =>
            onSave(
              {
                prompt,
                audio_url: audioUrl,
                media_url: audioUrl,
                transcript,
                answers,
                correct_answer: answers,
              } as Json,
              needsReview
            )
          }
        />
      </div>
    </div>
  );
}

/* ─── 8 Writing Activity Editors ───────────────────────────────────────── */

type SentenceCompletionQuestionDraft = { id: string; stem: string; connectors: string; modelAnswer: string; modelDescription: string };

function sentenceCompletionDraft(value: Json | null | undefined, fallbackId: string): SentenceCompletionQuestionDraft {
  const item = asRecord(value);
  return {
    id: String(item.id || fallbackId),
    stem: String(item.sentence_stem || ""),
    connectors: Array.isArray(item.suggested_connectors) ? item.suggested_connectors.join(", ") : "",
    modelAnswer: String(item.model_answer || ""),
    modelDescription: String(item.model_description || ""),
  };
}

function SentenceCompletionEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const initialQuestions = Array.isArray(currentOptions.questions) && currentOptions.questions.length > 0
    ? currentOptions.questions.map((item, index) => sentenceCompletionDraft(item as Json, String(index + 1)))
    : [sentenceCompletionDraft(activity.activity_data, "1")];
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || "Complete the sentence stem below."));
  const [description, setDescription] = useState<string>(String(currentOptions.description || ""));
  const [questions, setQuestions] = useState<SentenceCompletionQuestionDraft[]>(initialQuestions);

  const [allowSelfGraded, setAllowSelfGraded] = useState<boolean>(currentOptions.allow_self_graded !== false);
  const [allowAiFeedback, setAllowAiFeedback] = useState<boolean>(currentOptions.allow_ai_feedback !== false);
  const [allowTeacherReview, setAllowTeacherReview] = useState<boolean>(currentOptions.allow_teacher_review !== false);

  function updateQuestion(id: string, patch: Partial<SentenceCompletionQuestionDraft>) {
    setQuestions((current) => current.map((question) => question.id === id ? { ...question, ...patch } : question));
  }

  function addQuestion() {
    setQuestions((current) => [...current, { id: crypto.randomUUID(), stem: "", connectors: "", modelAnswer: "", modelDescription: "" }]);
  }

  function removeQuestion(id: string) {
    setQuestions((current) => current.length > 1 ? current.filter((question) => question.id !== id) : current);
  }

  function saveQuestions() {
    const serialized = questions.map((question, index) => ({
      id: question.id,
      question_number: index + 1,
      sentence_stem: question.stem,
      suggested_connectors: question.connectors.split(",").map((item) => item.trim()).filter(Boolean),
      model_answer: question.modelAnswer,
      model_description: question.modelDescription,
    }));
    const first = serialized[0];
    const base = {
      prompt,
      description,
      sentence_stem: first?.sentence_stem || "",
      suggested_connectors: first?.suggested_connectors || [],
      model_answer: first?.model_answer || "",
      correct_answer: first?.model_answer || "",
      model_description: first?.model_description || "",
      allow_self_graded: allowSelfGraded,
      allow_ai_feedback: allowAiFeedback,
      allow_teacher_review: allowTeacherReview,
    };
    onSave(questions.length > 1 ? { ...base, questions: serialized } as Json : base as Json, questions.some((question) => !question.stem.trim()));
  }

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Activity Prompt
        <input value={prompt} onChange={(e) => setPrompt(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Context / Instructions (Optional Description)
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Additional context or grammatical rules to guide the learner..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-xs" />
      </label>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><p className="text-sm font-semibold text-ink">Sentence questions</p><p className="text-xs text-[var(--br-text-muted)]">Add several stems so the activity gives learners enough practice.</p></div>
          <button type="button" onClick={addQuestion} className="rounded-lg bg-[var(--br-brand)]/10 px-3 py-2 text-xs font-bold text-[var(--br-brand)]">+ Add question</button>
        </div>
        {questions.map((question, index) => <div key={question.id} className="grid gap-3 rounded-2xl border border-[var(--br-border)] bg-[var(--br-surface-muted)]/35 p-4">
          <div className="flex items-center justify-between gap-2"><p className="text-xs font-black uppercase tracking-wider text-[var(--br-brand)]">Question {index + 1}</p>{questions.length > 1 ? <button type="button" onClick={() => removeQuestion(question.id)} className="text-xs font-bold text-[var(--br-danger)]">Remove</button> : null}</div>
          <label className="text-sm font-medium">Sentence Stem<input value={question.stem} onChange={(e) => updateQuestion(question.id, { stem: e.target.value })} placeholder="e.g. Although it was raining," className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface p-2 text-sm" /></label>
          <label className="text-sm font-medium">Suggested Connectors (comma-separated)<input value={question.connectors} onChange={(e) => updateQuestion(question.id, { connectors: e.target.value })} placeholder="e.g. nevertheless, furthermore" className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface p-2 text-sm" /></label>
          <label className="text-sm font-medium">Model Answer Response<textarea rows={3} value={question.modelAnswer} onChange={(e) => updateQuestion(question.id, { modelAnswer: e.target.value })} placeholder="High-quality sample answer..." className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface p-2 text-sm font-mono" /></label>
          <label className="text-sm font-medium">Model Description / Explanation<textarea rows={2} value={question.modelDescription} onChange={(e) => updateQuestion(question.id, { modelDescription: e.target.value })} placeholder="Explanation of model answer..." className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface p-2 text-xs" /></label>
        </div>)}
      </div>

      <div className="rounded-2xl border border-[var(--br-chart-primary)]/20 bg-[var(--br-chart-primary)]/5 p-4 space-y-2">
        <p className="text-xs font-black text-[var(--br-chart-primary)] uppercase tracking-wider">Evaluation Options Allowed for Learner</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={allowAiFeedback}
              onChange={(e) => setAllowAiFeedback(e.target.checked)}
              className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)] focus:ring-[var(--br-chart-primary)]"
            />
            AI Instant Feedback
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={allowSelfGraded}
              onChange={(e) => setAllowSelfGraded(e.target.checked)}
              className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)] focus:ring-[var(--br-chart-primary)]"
            />
            Model Answer / Self Check
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={allowTeacherReview}
              onChange={(e) => setAllowTeacherReview(e.target.checked)}
              className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)] focus:ring-[var(--br-chart-primary)]"
            />
            Teacher Review Queue
          </label>
        </div>
      </div>

      <SaveButton
        onClick={saveQuestions}
      />
    </div>
  );
}

function EssayWritingEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [instruction, setInstruction] = useState<string>(String(currentOptions.instruction || currentOptions.title || "Write an essay responding to the prompt below."));
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || ""));
  const [minWords, setMinWords] = useState<number>(Number(currentOptions.min_words ?? 100));
  const [maxWords, setMaxWords] = useState<number>(Number(currentOptions.max_words ?? 250));
  const [sampleEssay, setSampleEssay] = useState<string>(String(currentOptions.sample_essay || ""));
  const [rubricGuidelines, setRubricGuidelines] = useState<string>(String(currentOptions.rubric_guidelines || ""));

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Activity Instruction (Heading)
        <input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="e.g. Write an essay responding to the prompt below." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Essay Prompt & Situation
        <textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Full essay prompt description..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Min Words
          <input type="number" value={minWords} onChange={(e) => setMinWords(Number(e.target.value))} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
        </label>

        <label className="text-sm font-medium">
          Max Words
          <input type="number" value={maxWords} onChange={(e) => setMaxWords(Number(e.target.value))} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
        </label>
      </div>

      <label className="text-sm font-medium">
        Sample Model Essay
        <textarea rows={6} value={sampleEssay} onChange={(e) => setSampleEssay(e.target.value)} placeholder="Model essay text..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono" />
      </label>

      <label className="text-sm font-medium">
        Rubric Evaluation Guidelines
        <textarea rows={3} value={rubricGuidelines} onChange={(e) => setRubricGuidelines(e.target.value)} placeholder="Key evaluation points for AI/Teacher review..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-xs" />
      </label>

      <SaveButton
        onClick={() =>
          onSave(
            {
              instruction,
              prompt,
              min_words: minWords,
              max_words: maxWords,
              sample_essay: sampleEssay,
              model_answer: sampleEssay,
              correct_answer: sampleEssay,
              rubric_guidelines: rubricGuidelines,
            } as Json,
            !prompt.trim() && !instruction.trim()
          )
        }
      />
    </div>
  );
}

function EmailLetterWritingEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [instruction, setInstruction] = useState<string>(String(currentOptions.instruction || currentOptions.title || "Write a formal email based on the situation below."));
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || ""));
  const [recipient, setRecipient] = useState<string>(String(currentOptions.recipient_role || "Course Director"));
  const [tone, setTone] = useState<string>(String(currentOptions.required_tone || "FORMAL"));
  const [modelEmail, setModelEmail] = useState<string>(String(currentOptions.model_email || ""));

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Activity Instruction (Heading)
        <input value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="e.g. Write a formal email based on the situation below." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Email Task & Situation Prompt
        <textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Full email prompt description..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Recipient Role
          <input value={recipient} onChange={(e) => setRecipient(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
        </label>
        <label className="text-sm font-medium">
          Required Tone
          <select value={tone} onChange={(e) => setTone(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm">
            <option value="FORMAL">Formal</option>
            <option value="SEMI_FORMAL">Semi-Formal</option>
            <option value="INFORMAL">Informal</option>
          </select>
        </label>
      </div>

      <label className="text-sm font-medium">
        Model Email Answer
        <textarea rows={5} value={modelEmail} onChange={(e) => setModelEmail(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono" />
      </label>

      <SaveButton
        onClick={() =>
          onSave(
            {
              instruction,
              prompt,
              recipient_role: recipient,
              required_tone: tone,
              model_email: modelEmail,
              correct_answer: modelEmail,
            } as Json,
            !prompt.trim() && !instruction.trim()
          )
        }
      />
    </div>
  );
}

function TranslationEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || "Translate the sentence into English."));
  const [sourceText, setSourceText] = useState<string>(String(currentOptions.source_text || ""));
  const [sourceLang, setSourceLang] = useState<string>(String(currentOptions.source_language || "Spanish"));
  const [targetLang, setTargetLang] = useState<string>(String(currentOptions.target_language || "English"));
  const [acceptable, setAcceptable] = useState<string[]>(
    Array.isArray(currentOptions.acceptable_translations) ? currentOptions.acceptable_translations.map(String) : [""]
  );

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Source Language
          <input value={sourceLang} onChange={(e) => setSourceLang(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
        </label>
        <label className="text-sm font-medium">
          Target Language
          <input value={targetLang} onChange={(e) => setTargetLang(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
        </label>
      </div>

      <label className="text-sm font-medium">
        Source Text to Translate
        <textarea rows={2} value={sourceText} onChange={(e) => setSourceText(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <div className="rounded-md border border-[var(--br-border)] p-3 space-y-2 bg-surface-muted/50">
        <p className="font-semibold text-xs text-[var(--br-text-muted)]">Acceptable Target Translations</p>
        {acceptable.map((ans, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={ans}
              onChange={(e) => {
                const next = [...acceptable];
                next[idx] = e.target.value;
                setAcceptable(next);
              }}
              placeholder={`Translation ${idx + 1}`}
              className="flex-1 rounded border border-[var(--br-border)] px-2 py-1 text-xs bg-surface"
            />
            {acceptable.length > 1 && (
              <button type="button" onClick={() => setAcceptable((curr) => curr.filter((_, i) => i !== idx))} className="text-xs text-coral hover:underline">
                Remove
              </button>
            )}
          </div>
        ))}
        <button type="button" onClick={() => setAcceptable((curr) => [...curr, ""])} className="rounded border border-dashed border-[var(--br-border)] px-2.5 py-1 text-xs font-semibold text-[var(--br-text-muted)] hover:bg-black/5">
          + Add Alternative Translation
        </button>
      </div>

      <SaveButton
        onClick={() =>
          onSave(
            {
              prompt,
              source_text: sourceText,
              source_language: sourceLang,
              target_language: targetLang,
              acceptable_translations: acceptable,
              correct_answer: acceptable[0] || "",
            } as Json,
            !sourceText.trim()
          )
        }
      />
    </div>
  );
}

function ParaphrasePracticeEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || "Paraphrase the passage in your own words."));
  const [originalText, setOriginalText] = useState<string>(String(currentOptions.original_text || ""));
  const [forbidden, setForbidden] = useState<string>(
    Array.isArray(currentOptions.forbidden_phrases) ? currentOptions.forbidden_phrases.join(", ") : ""
  );
  const [modelParaphrase, setModelParaphrase] = useState<string>(String(currentOptions.model_paraphrase || ""));

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Original Text
        <textarea rows={3} value={originalText} onChange={(e) => setOriginalText(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Forbidden Phrases (comma-separated)
        <input value={forbidden} onChange={(e) => setForbidden(e.target.value)} placeholder="Phrases learners cannot copy directly..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Model Paraphrase
        <textarea rows={3} value={modelParaphrase} onChange={(e) => setModelParaphrase(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono" />
      </label>

      <SaveButton
        onClick={() =>
          onSave(
            {
              prompt,
              original_text: originalText,
              forbidden_phrases: forbidden.split(",").map((s) => s.trim()).filter(Boolean),
              model_paraphrase: modelParaphrase,
              correct_answer: modelParaphrase,
            } as Json,
            !originalText.trim()
          )
        }
      />
    </div>
  );
}

type SentenceCombiningQuestionDraft = { id: string; inputSentences: string[]; connectors: string; modelCombined: string };

function sentenceCombiningDraft(value: Json | null | undefined, fallbackId: string): SentenceCombiningQuestionDraft {
  const item = asRecord(value);
  return {
    id: String(item.id || fallbackId),
    inputSentences: Array.isArray(item.input_sentences) ? item.input_sentences.map(String) : ["Sentence 1", "Sentence 2"],
    connectors: Array.isArray(item.connector_suggestions) ? item.connector_suggestions.join(", ") : Array.isArray(item.suggested_connectors) ? item.suggested_connectors.join(", ") : "",
    modelCombined: String(item.model_combined_sentence || ""),
  };
}

function SentenceCombiningEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const initialQuestions = Array.isArray(currentOptions.questions) && currentOptions.questions.length > 0
    ? currentOptions.questions.map((item, index) => sentenceCombiningDraft(item as Json, String(index + 1)))
    : [sentenceCombiningDraft(activity.activity_data, "1")];
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || "Combine the simple sentences below into a complex sentence."));
  const [questions, setQuestions] = useState<SentenceCombiningQuestionDraft[]>(initialQuestions);
  const [allowSelfGraded, setAllowSelfGraded] = useState<boolean>(currentOptions.allow_self_graded !== false);
  const [allowAiFeedback, setAllowAiFeedback] = useState<boolean>(currentOptions.allow_ai_feedback !== false);
  const [allowTeacherReview, setAllowTeacherReview] = useState<boolean>(currentOptions.allow_teacher_review !== false);

  function updateQuestion(id: string, patch: Partial<SentenceCombiningQuestionDraft>) {
    setQuestions((current) => current.map((question) => question.id === id ? { ...question, ...patch } : question));
  }

  function updateSentence(id: string, index: number, value: string) {
    setQuestions((current) => current.map((question) => {
      if (question.id !== id) return question;
      const inputSentences = [...question.inputSentences];
      inputSentences[index] = value;
      return { ...question, inputSentences };
    }));
  }

  function addQuestion() {
    setQuestions((current) => [...current, { id: crypto.randomUUID(), inputSentences: ["", ""], connectors: "", modelCombined: "" }]);
  }

  function removeQuestion(id: string) {
    setQuestions((current) => current.length > 1 ? current.filter((question) => question.id !== id) : current);
  }

  function saveQuestions() {
    const serialized = questions.map((question, index) => ({
      id: question.id,
      question_number: index + 1,
      input_sentences: question.inputSentences,
      connector_suggestions: question.connectors.split(",").map((item) => item.trim()).filter(Boolean),
      model_combined_sentence: question.modelCombined,
      correct_answer: question.modelCombined,
    }));
    const first = serialized[0];
    const base = { prompt, input_sentences: first?.input_sentences || [], connector_suggestions: first?.connector_suggestions || [], model_combined_sentence: first?.model_combined_sentence || "", correct_answer: first?.correct_answer || "", allow_self_graded: allowSelfGraded, allow_ai_feedback: allowAiFeedback, allow_teacher_review: allowTeacherReview };
    onSave(questions.length > 1 ? { ...base, questions: serialized } as Json : base as Json, questions.some((question) => question.inputSentences.filter((sentence) => sentence.trim()).length < 2));
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-ink">Combining questions</p><p className="text-xs text-[var(--br-text-muted)]">Add several sentence sets for a fuller practice activity.</p></div><button type="button" onClick={addQuestion} className="rounded-lg bg-[var(--br-brand)]/10 px-3 py-2 text-xs font-bold text-[var(--br-brand)]">+ Add question</button></div>
      {questions.map((question, questionIndex) => <div key={question.id} className="grid gap-3 rounded-2xl border border-[var(--br-border)] bg-[var(--br-surface-muted)]/35 p-4">
        <div className="flex items-center justify-between gap-2"><p className="text-xs font-black uppercase tracking-wider text-[var(--br-brand)]">Question {questionIndex + 1}</p>{questions.length > 1 ? <button type="button" onClick={() => removeQuestion(question.id)} className="text-xs font-bold text-[var(--br-danger)]">Remove</button> : null}</div>
        <div className="grid gap-2"><p className="text-sm font-medium">Simple Sentences to Combine</p>{question.inputSentences.map((sentence, sentenceIndex) => <div key={`${question.id}-${sentenceIndex}`} className="flex items-center gap-2"><span className="text-xs font-bold text-[var(--br-text-muted)]">({sentenceIndex + 1}):</span><input value={sentence} onChange={(event) => updateSentence(question.id, sentenceIndex, event.target.value)} className="min-w-0 flex-1 rounded border border-[var(--br-border)] bg-surface px-2 py-1 text-xs" />{question.inputSentences.length > 2 ? <button type="button" onClick={() => updateQuestion(question.id, { inputSentences: question.inputSentences.filter((_, index) => index !== sentenceIndex) })} className="text-xs text-coral hover:underline">Remove</button> : null}</div>)}<button type="button" onClick={() => updateQuestion(question.id, { inputSentences: [...question.inputSentences, ""] })} className="w-fit rounded border border-dashed border-[var(--br-border)] px-2.5 py-1 text-xs font-semibold text-[var(--br-text-muted)] hover:bg-black/5">+ Add Sentence</button></div>
        <label className="text-sm font-medium">Connector Suggestions (comma-separated)<input value={question.connectors} onChange={(event) => updateQuestion(question.id, { connectors: event.target.value })} placeholder="e.g. although, because, while" className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface p-2 text-sm" /></label>
        <label className="text-sm font-medium">Model Combined Sentence<textarea rows={3} value={question.modelCombined} onChange={(event) => updateQuestion(question.id, { modelCombined: event.target.value })} className="mt-1 w-full rounded-md border border-[var(--br-border)] bg-surface p-2 text-sm font-mono" /></label>
      </div>)}

      <div className="space-y-2 rounded-2xl border border-[var(--br-chart-primary)]/20 bg-[var(--br-chart-primary)]/5 p-4">
        <p className="text-xs font-black uppercase tracking-wider text-[var(--br-chart-primary)]">Evaluation Options Allowed for Learner</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink"><input type="checkbox" checked={allowAiFeedback} onChange={(event) => setAllowAiFeedback(event.target.checked)} className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)]" /> AI Instant Feedback</label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink"><input type="checkbox" checked={allowSelfGraded} onChange={(event) => setAllowSelfGraded(event.target.checked)} className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)]" /> Model Answer / Self Check</label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink"><input type="checkbox" checked={allowTeacherReview} onChange={(event) => setAllowTeacherReview(event.target.checked)} className="rounded border-[var(--br-border)] text-[var(--br-chart-primary)]" /> Teacher Review Queue</label>
        </div>
      </div>

      <SaveButton
        onClick={saveQuestions}
      />
    </div>
  );
}

function CreativeWritingEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || "Write a creative story based on the prompt."));
  const [imageUrl, setImageUrl] = useState<string>(String(currentOptions.image_url || ""));
  const [storyStarter, setStoryStarter] = useState<string>(String(currentOptions.story_starter || ""));
  const [vocab, setVocab] = useState<string>(
    Array.isArray(currentOptions.required_vocabulary) ? currentOptions.required_vocabulary.join(", ") : ""
  );
  const [modelStory, setModelStory] = useState<string>(String(currentOptions.model_story || ""));

  return (
    <div className="grid gap-4">
      <MediaRecorderInput label="Picture Prompt Image (Optional)" value={imageUrl} onChange={setImageUrl} type="image" />

      <label className="text-sm font-medium">
        Story Starter Line
        <input value={storyStarter} onChange={(e) => setStoryStarter(e.target.value)} placeholder="e.g. As the sun set over the quiet town..." className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Required Vocabulary Words (comma-separated)
        <input value={vocab} onChange={(e) => setVocab(e.target.value)} placeholder="e.g. whisper, shadow, discovery" className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Model Story Response
        <textarea rows={5} value={modelStory} onChange={(e) => setModelStory(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono" />
      </label>

      <SaveButton
        onClick={() =>
          onSave(
            {
              prompt,
              image_url: imageUrl,
              story_starter: storyStarter,
              required_vocabulary: vocab.split(",").map((s) => s.trim()).filter(Boolean),
              model_story: modelStory,
              correct_answer: modelStory,
            } as Json,
            !prompt.trim()
          )
        }
      />
    </div>
  );
}

function PeerReviewEditingEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState<string>(String(currentOptions.prompt || "Edit the sample peer text and provide constructive feedback."));
  const [sampleDraft, setSampleDraft] = useState<string>(String(currentOptions.sample_draft || ""));
  const [focusAreas, setFocusAreas] = useState<string>(
    Array.isArray(currentOptions.error_focus_areas) ? currentOptions.error_focus_areas.join(", ") : ""
  );
  const [modelEdited, setModelEdited] = useState<string>(String(currentOptions.model_edited_draft || ""));
  const [modelComments, setModelComments] = useState<string>(String(currentOptions.model_feedback_comments || ""));

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Sample Peer Draft to Edit
        <textarea rows={4} value={sampleDraft} onChange={(e) => setSampleDraft(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono" />
      </label>

      <label className="text-sm font-medium">
        Focus Areas for Correction (comma-separated)
        <input value={focusAreas} onChange={(e) => setFocusAreas(e.target.value)} placeholder="e.g. Past tense verbs, Article usage" className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm" />
      </label>

      <label className="text-sm font-medium">
        Model Corrected Draft
        <textarea rows={4} value={modelEdited} onChange={(e) => setModelEdited(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono" />
      </label>

      <label className="text-sm font-medium">
        Model Peer Feedback Comments
        <textarea rows={3} value={modelComments} onChange={(e) => setModelComments(e.target.value)} className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-xs" />
      </label>

      <SaveButton
        onClick={() =>
          onSave(
            {
              prompt,
              sample_draft: sampleDraft,
              error_focus_areas: focusAreas.split(",").map((s) => s.trim()).filter(Boolean),
              model_edited_draft: modelEdited,
              correct_answer: modelEdited,
              model_feedback_comments: modelComments,
            } as Json,
            !sampleDraft.trim()
          )
        }
      />
    </div>
  );
}

function LiveSpeakTranslateEditor({ activity, onSave }: { activity: Activity; onSave: (data: Json, needsReview?: boolean) => void }) {
  const initial = asRecord(activity.activity_data);
  const [prompt, setPrompt] = useState(String(initial.prompt || "Speak in Bangla. Listen to your English translation."));
  const [perAttempt, setPerAttempt] = useState(Math.max(5, Number(initial.max_seconds_per_attempt) || 30));
  const [total, setTotal] = useState(Math.max(5, Number(initial.total_seconds_per_learner) || 120));
  const [showTranscript, setShowTranscript] = useState(initial.show_transcript !== false);
  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">Instruction
        <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={2} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Seconds per try
          <input type="number" min={5} max={600} value={perAttempt} onChange={(event) => setPerAttempt(Math.max(5, Number(event.target.value) || 5))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
        </label>
        <label className="text-sm font-medium">Total seconds per learner
          <input type="number" min={perAttempt} max={3600} value={total} onChange={(event) => setTotal(Math.max(perAttempt, Number(event.target.value) || perAttempt))} className="mt-1 w-full rounded-md border border-[var(--br-border)] px-3 py-2" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm text-[var(--br-text-muted)]"><input type="checkbox" checked={showTranscript} onChange={(event) => setShowTranscript(event.target.checked)} /> Show the English translation text when available</label>
      <p className="rounded-md border border-violetglow/15 bg-violetglow/[0.04] p-3 text-xs text-[var(--br-text-muted)]">Learners speak in Bangla and hear English audio immediately. Their allowance is checked before every try and updates as they use it.</p>
      <SaveButton onClick={() => onSave({ prompt, max_seconds_per_attempt: perAttempt, total_seconds_per_learner: total, show_transcript: showTranscript } as Json, !prompt.trim())} />
    </div>
  );
}

function DialogueWritingEditor({
  activity,
  onSave,
}: {
  activity: Activity;
  onSave: (options: Json, needsReview: boolean) => void;
}) {
  const currentOptions = asRecord(activity.activity_data);
  const [instruction, setInstruction] = useState<string>(String(currentOptions.instruction || currentOptions.prompt || "Write a dialogue responding to the scenario below."));
  const [scenario, setScenario] = useState<string>(String(currentOptions.scenario || ""));
  const [speakerA, setSpeakerA] = useState<string>(String(currentOptions.speaker_a || "Speaker A"));
  const [speakerB, setSpeakerB] = useState<string>(String(currentOptions.speaker_b || "Speaker B"));
  const [givenTurns, setGivenTurns] = useState<Array<{ speaker: string; text: string }>>(
    Array.isArray(currentOptions.given_turns)
      ? (currentOptions.given_turns as Array<{ speaker: string; text: string }>)
      : []
  );
  const [targetPhrases, setTargetPhrases] = useState<string>(
    Array.isArray(currentOptions.target_phrases)
      ? (currentOptions.target_phrases as string[]).join(", ")
      : String(currentOptions.target_phrases || "")
  );
  const [minTurns, setMinTurns] = useState<number>(Number(currentOptions.min_turns ?? 4));
  const [modelDialogue, setModelDialogue] = useState<string>(String(currentOptions.model_dialogue || currentOptions.model_answer || ""));
  const [rubricGuidelines, setRubricGuidelines] = useState<string>(String(currentOptions.rubric_guidelines || ""));

  const addGivenTurn = () => {
    setGivenTurns((prev) => [...prev, { speaker: speakerA, text: "" }]);
  };

  const removeGivenTurn = (index: number) => {
    setGivenTurns((prev) => prev.filter((_, i) => i !== index));
  };

  const updateGivenTurn = (index: number, field: "speaker" | "text", val: string) => {
    setGivenTurns((prev) => prev.map((t, i) => (i === index ? { ...t, [field]: val } : t)));
  };

  return (
    <div className="grid gap-4">
      <label className="text-sm font-medium">
        Activity Instruction (Heading)
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="e.g. Write a dialogue between a waiter and customer."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm"
        />
      </label>

      <label className="text-sm font-medium">
        Scenario & Context
        <textarea
          rows={3}
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
          placeholder="Describe the context/situation for the dialogue..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm"
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Speaker A Role/Name
          <input
            value={speakerA}
            onChange={(e) => setSpeakerA(e.target.value)}
            placeholder="e.g. Waiter / Receptionist"
            className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm"
          />
        </label>
        <label className="text-sm font-medium">
          Speaker B Role/Name
          <input
            value={speakerB}
            onChange={(e) => setSpeakerB(e.target.value)}
            placeholder="e.g. Customer / Guest"
            className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm"
          />
        </label>
      </div>

      <div className="rounded-lg border border-[var(--br-border)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-semibold">Given Starter Turns (Optional)</span>
          <button
            type="button"
            onClick={addGivenTurn}
            className="rounded-md bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-700 hover:bg-amber-500/20"
          >
            + Add Starter Turn
          </button>
        </div>
        {givenTurns.length === 0 ? (
          <p className="text-xs text-[var(--br-text-muted)]">No starter turns added yet. Learners will write all turns from scratch.</p>
        ) : (
          <div className="grid gap-2">
            {givenTurns.map((turn, i) => (
              <div key={i} className="flex items-center gap-2">
                <select
                  value={turn.speaker}
                  onChange={(e) => updateGivenTurn(i, "speaker", e.target.value)}
                  className="rounded-md border border-[var(--br-border)] p-1.5 text-xs font-medium"
                >
                  <option value={speakerA}>{speakerA}</option>
                  <option value={speakerB}>{speakerB}</option>
                </select>
                <input
                  value={turn.text}
                  onChange={(e) => updateGivenTurn(i, "text", e.target.value)}
                  placeholder="Turn line text..."
                  className="min-w-0 flex-1 rounded-md border border-[var(--br-border)] p-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeGivenTurn(i)}
                  className="text-xs text-coral hover:underline"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Target Phrases (comma separated)
          <input
            value={targetPhrases}
            onChange={(e) => setTargetPhrases(e.target.value)}
            placeholder="e.g. check in, reservation, keycard"
            className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm"
          />
        </label>
        <label className="text-sm font-medium">
          Minimum Turns Required
          <input
            type="number"
            min={1}
            value={minTurns}
            onChange={(e) => setMinTurns(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm"
          />
        </label>
      </div>

      <label className="text-sm font-medium">
        Model / Exemplar Dialogue
        <textarea
          rows={5}
          value={modelDialogue}
          onChange={(e) => setModelDialogue(e.target.value)}
          placeholder="Model answer dialogue..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-sm font-mono"
        />
      </label>

      <label className="text-sm font-medium">
        Rubric / AI Guidelines
        <textarea
          rows={3}
          value={rubricGuidelines}
          onChange={(e) => setRubricGuidelines(e.target.value)}
          placeholder="Evaluation guidelines for AI/Teacher review..."
          className="mt-1 w-full rounded-md border border-[var(--br-border)] p-2 text-xs"
        />
      </label>

      <SaveButton
        onClick={() =>
          onSave(
            {
              instruction,
              prompt: instruction,
              scenario,
              speaker_a: speakerA,
              speaker_b: speakerB,
              given_turns: givenTurns,
              target_phrases: targetPhrases.split(",").map((s) => s.trim()).filter(Boolean),
              min_turns: minTurns,
              model_dialogue: modelDialogue,
              model_answer: modelDialogue,
              correct_answer: modelDialogue,
              rubric_guidelines: rubricGuidelines
            } as Json,
            !scenario.trim() && givenTurns.length === 0
          )
        }
      />
    </div>
  );
}
